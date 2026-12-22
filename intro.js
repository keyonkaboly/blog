(() => {
  'use strict';

  // The opening screen's shower: red bills and hearts falling past the figure and onto the letters,
  // where they land like snow: they slide down slanted tops, tip off edges and pile up on each other.
  // Everything is measured in pixels of the artwork image (intro/cover.png, 622 x 1367),
  // so the shower scales with the art on every screen.
  const ART_W = 622, ART_H = 1367;
  const FIGURE_X = 196;        // where the figure stands, across the artwork
  const SOLID_FROM = 395;      // above this row is the figure: pieces fall in front of her
  const CELL = 2;              // collision grid resolution, artwork px
  const GRAVITY = 1400;        // for sliding, artwork px per second²
  const SIZE = 1.25;           // how large the pieces are drawn (1 is the original size)
  const MAX_SETTLED = 170;
  const MAX_DEPTH = 11 * SIZE; // loose pieces stack only a few deep before the pile slumps

  const normal = rand => (rand() + rand() + rand() + rand() - 2) / 0.58; // ~ standard normal

  // ---------- the collision grid: the letters (and her feet), plus whatever has piled up ----------
  function makeGrid(img) {
    const gw = Math.ceil(ART_W / CELL), gh = Math.ceil(ART_H / CELL);
    const solid = new Uint8Array(gw * gh), pile = new Uint8Array(gw * gh);
    try {
      const c = document.createElement('canvas');
      c.width = gw; c.height = gh;
      const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(img, 0, 0, gw, gh);
      const d = x.getImageData(0, 0, gw, gh).data;
      for (let j = Math.floor(SOLID_FROM / CELL); j < gh; j++) {
        for (let i = 0; i < gw; i++) solid[j * gw + i] = d[(j * gw + i) * 4] > 120 ? 1 : 0;
      }
    } catch (err) {
      // the image couldn't be read (opened as a file?): things just fall straight through
    }
    const at = (x, y) => {
      const i = Math.floor(x / CELL), j = Math.floor(y / CELL);
      if (i < 0 || i >= gw || j < 0 || j >= gh) return 0;
      return solid[j * gw + i] | pile[j * gw + i];
    };
    // the top of whatever is under (or around) the point x, y: climbs out if inside, looks down if not
    const ground = (x, y) => {
      let j = Math.floor(y / CELL);
      const i = Math.floor(x / CELL);
      if (i < 0 || i >= gw) return null;
      if (at(x, y)) {
        for (let k = 0; k < 14 && j > 0 && at(x, (j - 1) * CELL); k++) j--;
        return at(x, (j - 1) * CELL) ? null : j * CELL;
      }
      for (let k = 0; k < 22; k++) { j++; if (at(x, j * CELL)) return j * CELL; }
      return null;
    };
    // how high x, y is above the letter beneath it (anything in between is loose pile)
    const depth = (x, y) => {
      const i = Math.floor(x / CELL);
      if (i < 0 || i >= gw) return 99;
      for (let j = Math.floor(y / CELL), n = 0; n < 40; j++, n++) {
        if (j >= gh) return 99;
        if (solid[j * gw + i]) return n * CELL;
      }
      return 99;
    };
    const stamp = (x, y) => {
      const i = Math.floor(x / CELL), j = Math.floor(y / CELL);
      if (i >= 0 && i < gw && j >= 0 && j < gh) pile[j * gw + i] = 1;
    };
    return { at, ground, depth, stamp };
  }

  // ---------- the pieces ----------
  function makePiece(rand, y) {
    // what falls: chips and transistors (intro/chip.png, intro/transistor.png), both
    // moving like paper: gliding side to side, tilting into each swing, now and then turning over
    // chips move exactly as the paper notes did; transistors exactly as the hearts did
    const heart = rand() < 0.5, kind = heart ? 'transistor' : 'chip';
    // a few fall right over her; most drift down anywhere across (and a little beyond) the letters
    const x = rand() < 0.3 ? FIGURE_X + normal(rand) * 150 : -220 + rand() * (ART_W + 440);
    const p = {
      heart, kind, x, y, vx: 0, vy: 60 + rand() * 60, t: rand() * 10,
      state: 'fall', still: 0,
      // a falling note glides from side to side, tilting into each swing; a heart drops more directly
      vt: heart ? 68 + rand() * 30 : 36 + rand() * 24,
      glide: heart ? 10 + rand() * 18 : 40 + rand() * 50, wind: (rand() - 0.5) * 22,
      w: heart ? 1.6 + rand() * 1.2 : 1.4 + rand() * 1.3, phase: rand() * 6.283,
      th0: (rand() - 0.5) * 0.8, tilt: heart ? 0.25 : 0.45 + rand() * 0.35,
      spin: rand() < 0.3 ? (rand() - 0.5) * 6 : 0, th: 0,
      flipA: rand() * 6.283, flipRate: heart ? 1.5 + rand() * 2.5 : (rand() < 0.65 ? 1.5 : 5) + rand() * 4,
      tumble: !heart && rand() < 0.35,
      flip: 1, rest: 1, lie: 1, air: 0, side: 0, pinned: 0, ghost: 0, blocked: 0,
      mu: heart ? 0.3 + rand() * 0.25 : 0.5 + rand() * 0.4,
      v: 0, alpha: 0,
      // a second, slower sway on top of the first, so no path down repeats itself
      sway: rand() * 26, swayW: 0.3 + rand() * 0.6, swayPhase: rand() * 6.283,
    };
    // most flutter down as above; the others take a wide slow swoop, a long slant, or a quick wobble
    const path = rand();
    if (path < 0.22) {
      p.glide = 150 + rand() * 130; p.w = 0.7 + rand() * 0.5;
    } else if (path < 0.44) {
      p.wind = (rand() < 0.5 ? -1 : 1) * (28 + rand() * 45); p.glide *= 0.5;
    } else if (path < 0.58) {
      p.glide = 14 + rand() * 14; p.w = 3 + rand() * 1.4; p.tilt *= 0.7;
    }
    if (heart) {
      p.r = (10 + rand() * 4.5) * SIZE;
    } else {
      p.s = (1.2 + rand() * 0.35) * SIZE;
      p.L = 14 * p.s;          // half width, artwork px
      p.H = 14 * p.s;          // half height of the picture (chip.png is square)
    }
    return p;
  }

  // the half-thickness a piece shows below its middle line
  const halfThick = p => p.heart ? p.r * 0.95 * p.lie : Math.max(1.5, 5.5 * p.s * Math.abs(p.flip));
  const halfLen = p => p.heart ? p.r * Math.max(Math.abs(p.flip), 0.3) : p.L;

  // does the piece, placed at x, y, touch anything?
  function touches(grid, p, x, y) {
    const c = Math.cos(p.th), s = Math.sin(p.th), L = halfLen(p) * 0.92, h = halfThick(p);
    for (const k of [-1, 0, 1]) {
      const px = x + k * L * c - s * h, py = y + k * L * s + c * h;
      if (grid.at(px, py)) return true;
    }
    return false;
  }

  // the surface under a piece: its slope and height, or null if nothing holds it up
  function support(grid, p) {
    const h = halfThick(p), Lx = p.heart ? p.r * 0.6 : p.L * 0.85, yb = p.y + h;
    const gl = grid.ground(p.x - Lx, yb), gr = grid.ground(p.x + Lx, yb), gc = grid.ground(p.x, yb);
    // close enough to stand on: a small step down is followed, not fallen from
    const near = g => g !== null && g - yb < 16 * SIZE && yb - g < 18 * SIZE;
    const nl = near(gl), nr = near(gr), nc = near(gc);
    if (nl && nr) {
      let y = (gl + gr) / 2;
      if (nc && gc < y) y = gc; // resting on a bump in the middle
      return { alpha: Math.atan2(gr - gl, 2 * Lx), y, h, edge: 0 };
    }
    // hanging over an edge: it tips toward the open side
    if (nc && (nl || nr)) return { alpha: nl ? 0.9 : -0.9, y: gc, h, edge: nl ? 1 : -1 };
    return null;
  }

  function fallStep(grid, p, dt, breeze) {
    p.t += dt;
    const ph = p.w * p.t + p.phase;
    const targetVx = p.wind + breeze - p.glide * p.w * Math.sin(ph) * 0.5 + p.sway * Math.sin(p.swayW * p.t + p.swayPhase);
    p.vx += (targetVx - p.vx) * Math.min(1, dt * 3);
    const targetVy = p.vt * (p.heart ? 1 : 0.55 + 0.45 * Math.abs(Math.cos(ph)));
    p.vy += (targetVy - p.vy) * Math.min(1, dt * 2.5);
    p.th = p.th0 + p.tilt * Math.sin(ph) + p.spin * p.t;
    p.flipA += p.flipRate * dt;
    // tumbling notes turn right over; the rest rock between face-on and a steep angle
    const flip = p.heart || p.tumble ? Math.cos(p.flipA) : 0.68 + 0.3 * Math.cos(p.flipA);
    p.flip += (flip - p.flip) * Math.min(1, dt * 8);
    p.lie += (1 - p.lie) * Math.min(1, dt * 6);

    // slipping free after being pinned: it passes in front of the letters for a moment
    if (p.ghost > 0) { p.ghost -= dt; p.x += p.vx * dt; p.y += p.vy * dt; return; }
    const nx = p.x + p.vx * dt;
    let hit = false;
    if (touches(grid, p, nx, p.y)) { p.vx *= -0.3; p.wind *= -1; hit = true; } else p.x = nx;
    const ny = p.y + p.vy * dt;
    if (!touches(grid, p, p.x, ny)) {
      p.y = ny;
      p.pinned = hit ? p.pinned + dt : 0;
      if (p.pinned > 0.25) { p.ghost = 0.6; p.pinned = 0; }
      return;
    }
    // touched something: creep down to it
    for (let k = 0; k < 6 && !touches(grid, p, p.x, p.y + 1); k++) p.y += 1;
    const sup = support(grid, p);
    if (!sup) {
      // caught on a corner by one tip: it's knocked aside and keeps falling
      const side = p.x < FIGURE_X ? -1 : 1;
      p.vx = side * 45; p.vy *= 0.4; p.wind = side * Math.abs(p.wind);
      p.pinned += dt;
      if (p.pinned > 0.25) { p.ghost = 0.6; p.pinned = 0; p.vy = Math.max(p.vy, 40); }
      return;
    }
    p.state = 'ground';
    p.pinned = 0; p.blocked = 0;
    // take the nearest way round to lying flat (a note looks the same turned half over), so it doesn't unwind its spin
    const turn = p.heart ? 2 * Math.PI : Math.PI;
    p.th = sup.alpha + (((p.th - sup.alpha) % turn) + turn * 1.5) % turn - turn / 2;
    p.alpha = p.th;
    p.v = 0.25 * p.vx;
    p.still = 0; p.air = 0; p.side = 0;
    // it comes to lie on its face: a note shows foreshortened, a heart lies down
    p.rest = p.heart ? 0.5 + Math.random() * 0.2 : 0;
    p.restFlip = (p.flip < 0 ? -1 : 1) * (0.35 + Math.random() * 0.3);
  }

  function dropOff(p, ghost) {
    p.state = 'fall';
    p.vx = (p.side || Math.sign(p.alpha) || 1) * 35;
    p.vy = 40;
    p.t = 0; p.spin = 0;
    p.th0 = p.th - p.tilt * Math.sin(p.phase);
    p.ghost = ghost;
  }

  function groundStep(grid, p, dt) {
    const sup = support(grid, p);
    if (!sup) {
      // nothing under it for a few frames running: it drops off, carrying on from how it was lying
      if (++p.air < 6) return;
      p.state = 'fall';
      p.vx = p.v * Math.cos(p.alpha);
      p.vy = Math.max(p.v * Math.sin(p.alpha), 30);
      p.t = 0; p.spin = 0;
      p.th0 = p.th - p.tilt * Math.sin(p.phase);
      return;
    }
    p.air = 0;
    let alpha = sup.alpha, mu = p.mu;
    if (sup.edge) { p.side = p.side || sup.edge; alpha = p.side * 0.9; }
    // too deep a heap: the top layer slips off, always the same way once it has started
    if (grid.depth(p.x, sup.y + 1) > MAX_DEPTH) {
      p.side = p.side || (sup.alpha > 0.05 ? 1 : sup.alpha < -0.05 ? -1 : (p.x < FIGURE_X ? -1 : 1));
      alpha = p.side * 0.9; mu = 0.2;
    }
    p.alpha += (alpha - p.alpha) * Math.min(1, dt * 8);
    const sin = Math.sin(p.alpha), cos = Math.cos(p.alpha);
    if (p.v === 0 && Math.abs(sin) <= mu * cos) {
      p.still += dt;
    } else {
      p.v += GRAVITY * sin * dt;
      const fr = mu * GRAVITY * cos * dt;
      p.v = Math.abs(p.v) <= fr ? 0 : p.v - fr * Math.sign(p.v);
      const ox = p.x;
      p.x += p.v * cos * dt;
      // never climb: if the way ahead is higher than a small step, it stops there
      const ahead = support(grid, p);
      if (ahead && ahead.y < sup.y - 3) {
        p.x = ox; p.v = 0;
        // jammed against a rise: on gentle ground it simply stays; on a steep or edge spot it drops off
        p.blocked += dt;
        if (p.blocked > 0.3) {
          if (!sup.edge && Math.abs(sup.alpha) < 0.5) { p.side = 0; p.alpha = sup.alpha; p.mu = 2; }
          else { dropOff(p, 0.6); return; }
        }
      } else p.blocked = 0;
      p.still = 0;
    }
    // ease onto the surface instead of snapping
    const target = sup.y - sup.h, ease = Math.min(1, dt * 14);
    p.y += (target - p.y) * ease;
    p.th += (p.alpha - p.th) * Math.min(1, dt * 7);
    if (p.heart) { p.flip += (1 - p.flip) * ease; p.lie += (p.rest - p.lie) * ease; }
    else p.flip += (p.restFlip - p.flip) * ease;
  }

  // ---------- drawing ----------
  // The pieces are pictures: each is drawn squashed by flip as it turns over, showing a darker back
  // past edge-on. SPRITES is filled in once the pictures have loaded.
  const SPRITES = {};
  function loadSprites(ready) {
    for (const kind of ['chip', 'transistor']) {
      const img = new Image();
      img.onload = () => {
        const back = document.createElement('canvas');
        back.width = img.naturalWidth; back.height = img.naturalHeight;
        const b = back.getContext('2d');
        b.filter = 'brightness(0.6)';
        b.drawImage(img, 0, 0);
        SPRITES[kind] = { front: img, back };
        ready();
      };
      img.src = `intro/${kind}.png?v=5`; // bump when a picture changes
    }
  }

  // how squashed a picture looks for a given flip: it stays near its true shape and only
  // flattens in the moment it actually turns edge-on
  const look = f => Math.sign(f) * (Math.abs(f) < 0.3 ? Math.abs(f) / 0.3 * 0.79 : 0.7 + 0.3 * Math.abs(f));

  function drawSprite(ctx, p) {
    const sp = SPRITES[p.kind];
    if (!sp) return;
    const f = look(p.flip);
    if (p.heart) {
      // a transistor turns about its upright axis like the hearts did, and lies down when it lands
      const r = p.r * 1.3, w = r * 0.5, h = r * 1.25;
      ctx.scale(Math.max(Math.abs(f), 0.2), Math.max(p.lie, 0.8));
      ctx.drawImage(f > 0 || p.state !== 'fall' ? sp.front : sp.back, -w, -h, 2 * w, 2 * h);
      return;
    }
    // a chip moves like a note: squashed by flip as it turns over, darker on its back.
    // It's taller than a note, so it's drawn raised by the difference: its bottom edge stays where
    // the note's was, and it rests on the same surfaces without sinking into the letters.
    ctx.translate(0, -(p.H - 5.5 * p.s) * Math.abs(f));
    ctx.scale(1, f || 0.001);
    ctx.drawImage(f > 0 ? sp.front : sp.back, -p.L, -p.H, 2 * p.L, 2 * p.H);
  }


  function drawPiece(ctx, p, place, dpr) {
    const s = place.s * dpr;
    ctx.setTransform(s, 0, 0, s, dpr * (place.left + p.x * place.s), dpr * (place.top + p.y * place.s));
    ctx.rotate(p.th);
    drawSprite(ctx, p);
  }

  // ---------- the shower ----------
  // canvas: covers the window. art: the artwork <img>. still: show one settled moment instead of animating.
  window.startShower = function (canvas, art, still) {
    const ctx = canvas.getContext('2d');
    const settledCanvas = document.createElement('canvas');
    const sctx = settledCanvas.getContext('2d');
    const rand = Math.random; // a different shower on every visit
    const gust = [rand() * 6.283, rand() * 6.283];
    const grid = makeGrid(art);
    // once a picture arrives, redraw (anything that settled before it loaded is baked again)
    loadSprites(() => { if (canvas.width) { fit(); draw(); } });
    let active = [], settled = [], frame = 0, last = 0, clock = 0, owed = 0, dpr = 1;

    const place = () => {
      const r = art.getBoundingClientRect();
      return { left: r.left, top: r.top, s: r.height / ART_H };
    };
    let where = place();

    function fit() {
      dpr = Math.min(window.devicePixelRatio || 1, 3);
      canvas.width = settledCanvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = settledCanvas.height = Math.round(canvas.clientHeight * dpr);
      where = place();
      sctx.setTransform(1, 0, 0, 1, 0, 0);
      sctx.clearRect(0, 0, settledCanvas.width, settledCanvas.height);
      for (const p of settled) drawPiece(sctx, p, where, dpr);
    }

    // once a piece has stopped, it's baked into the settled layer and becomes something to land on
    function settle(p) {
      const c = Math.cos(p.th), s = Math.sin(p.th), L = halfLen(p) * 0.95, h = halfThick(p);
      for (let u = -L; u <= L; u += 1) {
        for (let v = -h; v <= h; v += 1) grid.stamp(p.x + u * c - v * s, p.y + u * s + v * c);
      }
      settled.push(p);
      drawPiece(sctx, p, where, dpr);
    }

    const aboveWindow = () => -where.top / where.s - 30;

    function step(dt) {
      clock += dt;
      // a light breeze that shifts back and forth, carrying everything in the air with it
      const breeze = 11 * (Math.sin(clock * 0.31 + gust[0]) + Math.sin(clock * 0.13 + gust[1]));
      const bottom = (canvas.clientHeight - where.top) / where.s + 40;
      const next = [];
      for (const p of active) {
        if (p.state === 'fall') fallStep(grid, p, dt, breeze); else groundStep(grid, p, dt);
        if (p.state === 'ground' && p.still > 0.6 && Math.abs(p.th - p.alpha) < 0.02) {
          if (Math.abs(p.alpha) < 0.6) { settle(p); continue; }
          dropOff(p, 0.6); // never left propped up at a steep angle
        }
        if (p.y < bottom) next.push(p);
      }
      active = next;
      // a heavy shower to start, then it eases off; it stops once the letters are well covered
      const rate = clock < 20 ? 3 : 1.8;
      owed += dt * rate;
      while (owed >= 1) {
        owed--;
        if (settled.length < MAX_SETTLED && active.length < 220) active.push(makePiece(rand, aboveWindow() - rand() * 40));
      }
    }

    function draw() {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(settledCanvas, 0, 0);
      for (const p of active) drawPiece(ctx, p, where, dpr);
    }

    function tick(now) {
      // a late frame is caught up in small steps, so the shower keeps its speed instead of slowing down
      let behind = Math.min((now - (last || now)) / 1000, 0.15);
      last = now;
      where = place();
      for (; behind > 0; behind -= 1 / 30) step(Math.min(behind, 1 / 30));
      draw();
      frame = requestAnimationFrame(tick);
    }

    const onResize = () => { fit(); draw(); };
    fit();
    // it opens with a burst already falling onto the figure
    const top = aboveWindow();
    for (let k = 0; k < 18; k++) active.push(makePiece(rand, top - rand() * 420 + rand() * Math.max(0, 300 - top)));
    if (still) {
      // no motion: run the shower for a while out of sight and show where everything ended up
      for (let k = 0; k < 20 * 60; k++) step(1 / 60);
    }
    draw();
    window.addEventListener('resize', onResize);
    if (!still) frame = requestAnimationFrame(tick);
    return {
      stop() {
        cancelAnimationFrame(frame);
        window.removeEventListener('resize', onResize);
      },
    };
  };
})();
