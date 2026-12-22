/* Holiday header: coloured lights behind glass lettering, all drawn on one canvas.
   About a third of the lights blink, in three groups that take turns: each group
   fades up, stays lit for a moment, then dims as the next group comes on
   (a 4 second cycle, the same rhythm as this season's search page doodle).
   The glass shows the lights behind it, blurred and brightened, so the letters
   pick up colour as the lights change.

   Everything is sized from the title: the lights and background from its font
   size, and the glass details from the thickness of its strokes. */
(function () {
  "use strict";

  const canvas = document.getElementById("lights");
  const label = document.querySelector(".brand-text");
  if (!canvas || !canvas.getContext || !label) return;
  const header = canvas.parentElement;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // A small seeded random number generator, so everything sits in the same place on every visit.
  function seeded(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
    return c;
  }

  /* ---------- the lights ---------- */

  // Colours sampled from the doodle: amber, orange, red, teal, aqua, deep green, dusty blue, sage.
  const COLORS = [
    [239, 178, 35], [233, 129, 51], [198, 58, 57], [31, 188, 189],
    [129, 205, 208], [42, 126, 101], [72, 142, 171], [144, 152, 116],
  ];
  const WEIGHTS = [3, 3, 2, 2, 1, 2, 1, 1];

  // One flat disc per colour, with a crisp or a softer edge, scaled when drawn.
  const SPRITE = 96;
  const sprites = COLORS.map((rgb) => [disc(rgb, 0.9), disc(rgb, 0.76)]);
  function disc([r, g, b], solidTo) {
    const c = makeCanvas(SPRITE, SPRITE);
    const x = c.getContext("2d");
    const R = SPRITE / 2;
    const grad = x.createRadialGradient(R, R, 0, R, R, R);
    grad.addColorStop(0, `rgba(${r},${g},${b},1)`);
    grad.addColorStop(solidTo, `rgba(${r},${g},${b},0.96)`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    x.fillStyle = grad;
    x.fillRect(0, 0, SPRITE, SPRITE);
    return c;
  }
  function pickColor(rand) {
    const total = WEIGHTS.reduce((a, b) => a + b, 0);
    let n = rand() * total;
    for (let i = 0; i < WEIGHTS.length; i++) { n -= WEIGHTS[i]; if (n < 0) return i; }
    return 0;
  }

  const ctx = canvas.getContext("2d");
  let W = 0, H = 0, dpr = 1, F = 44;
  let lights = [], backdrop = null, lightLayer = null, title = null, fontReady = false;

  // The dark backdrop with its patches of red and warm orange brown, drawn once per layout.
  // The bar is laid out in fixed-width strips counted out from its centre, each with its own
  // seeded lights and colour patch. Zooming or resizing only adds or removes strips at the
  // ends; nothing that is already showing moves.
  function strips() {
    const width = F * 1.5, half = Math.ceil(W / 2 / width) + 1, list = [];
    for (let i = -half; i < half; i++) list.push({ i, x0: W / 2 + i * width, width });
    return list;
  }

  // The dark backdrop with its patches of red and warm orange brown, drawn once per layout.
  function buildBackdrop() {
    const B = makeCanvas(W * dpr, H * dpr), b = B.getContext("2d");
    b.scale(dpr, dpr);
    b.fillStyle = "#180506";
    b.fillRect(0, 0, W, H);
    const washes = [[128, 44, 44], [112, 22, 20], [128, 74, 44], [98, 20, 24], [120, 34, 30]];
    for (const { i, x0, width } of strips()) {
      const rand = seeded(1712 + i * 7919);
      const [r, g, bl] = washes[Math.floor(rand() * washes.length)];
      const x = x0 + rand() * width;
      const y = rand() < 0.5 ? rand() * H * 0.25 : H - rand() * H * 0.25;
      const rad = F * (0.55 + rand() * 0.6);
      const grad = b.createRadialGradient(x, y, 0, x, y, rad);
      grad.addColorStop(0, `rgba(${r},${g},${bl},${0.55 + rand() * 0.3})`);
      grad.addColorStop(1, `rgba(${r},${g},${bl},0)`);
      b.fillStyle = grad;
      b.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    backdrop = B;
  }

  function layoutLights() {
    lights = [];
    for (const { i, x0, width } of strips()) {
      const rand = seeded(20261225 + i * 104729);
      // about sixteen lights for every square of the font size, as dense as in the doodle
      const n = Math.round((width * H) / ((F * F) / 16));
      for (let j = 0; j < n; j++) {
        // every light uses the same amount of randomness, so each one's look never depends on another's
        const v = Array.from({ length: 11 }, rand);
        const r = F * (v[0] < 0.45 ? 0.05 + v[1] * 0.035 : v[0] < 0.85 ? 0.085 + v[1] * 0.04 : 0.125 + v[1] * 0.045);
        const blinks = v[2] < 0.36;
        const group = Math.floor(v[3] * 3);
        const far = !blinks && v[9] < 0.35; // far away: fainter and softer, which gives the scene depth
        lights.push({
          x: x0 + v[4] * width,
          y: -r + v[5] * (H + 2 * r),
          r,
          color: pickColor(() => v[6]),
          soft: far || r > F * 0.12 || v[7] < 0.5 ? 1 : 0,
          blinks,
          // a few of the blinking lights stay on for two turns in a row
          groups: blinks ? (v[8] < 0.15 ? [group, (group + 1) % 3] : [group]) : [],
          dim: blinks ? 0.38 + v[10] * 0.12 : 0,
          lit: blinks ? 0.95 : far ? 0.16 + v[10] * 0.16 : 0.42 + v[10] * 0.45,
        });
      }
    }
    // big soft ones first, so the small crisp ones sit on top
    lights.sort((a, b) => b.r - a.r || a.x - b.x);
  }

  // How lit a group is at a given time: fade up, hold, fade down as the next group comes on.
  const CYCLE = 4, TURN = CYCLE / 3, FADE = 0.35;
  const smooth = (x) => x * x * (3 - 2 * x);
  function groupLevel(g, t) {
    const p = (((t - g * TURN) % CYCLE) + CYCLE) % CYCLE;
    if (p < FADE) return smooth(p / FADE);
    if (p < TURN) return 1;
    if (p < TURN + FADE) return 1 - smooth((p - TURN) / FADE);
    return 0;
  }

  // The lights go on their own layer first, so the glass can look through to them.
  function drawLights(t) {
    const l = lightLayer.getContext("2d");
    l.setTransform(dpr, 0, 0, dpr, 0, 0);
    l.globalCompositeOperation = "source-over";
    l.clearRect(0, 0, W, H);
    for (const L of lights) {
      let a = L.lit;
      if (L.blinks) {
        const level = t === null ? 0.5 : Math.max(...L.groups.map((g) => groupLevel(g, t)));
        a = L.dim + (L.lit - L.dim) * level;
      }
      l.globalAlpha = a;
      l.drawImage(sprites[L.color][L.soft], L.x - L.r, L.y - L.r, L.r * 2, L.r * 2);
    }
    l.globalAlpha = 1;
  }

  /* ---------- the glass title ---------- */

  // The glass is drawn once, at a high resolution of its own (ms pixels per CSS pixel): a soft
  // dark shadow, a halo, and the body with its frosted edges, rims, highlights and glitter.
  // Zooming only rescales these finished images, so the letters never change shape.
  function buildTitle(ms) {
    title = null;
    if (!fontReady) return;
    const cs = getComputedStyle(label);
    const text = label.textContent.replace("'", "’");
    const f = parseFloat(cs.fontSize) * ms;
    const font = `${cs.fontStyle} ${cs.fontWeight} ${f}px ${cs.fontFamily}`;
    const spacing = (parseFloat(cs.letterSpacing) || 0) * ms;
    const puff = (parseFloat(cs.getPropertyValue("--glass-puff")) || 0) * f;
    const setup = (c) => {
      const x = c.getContext("2d");
      x.font = font;
      if ("letterSpacing" in x) x.letterSpacing = `${spacing}px`;
      x.textAlign = "center";
      x.textBaseline = "alphabetic";
      x.lineJoin = "round";
      return x;
    };
    const m = setup(makeCanvas(1, 1)).measureText(text);
    const left = m.actualBoundingBoxLeft, right = m.actualBoundingBoxRight;
    const asc = m.actualBoundingBoxAscent, desc = m.actualBoundingBoxDescent;
    const pad = Math.round(f * 0.4);
    const w = Math.ceil(left + right + puff) + pad * 2, h = Math.ceil(asc + desc + puff) + pad * 2;
    const tx = left + pad + puff / 2, ty = asc + pad + puff / 2;


    const withText = (c, fn) => { // draws the text (and its puff) with whatever fn sets up
      const x = setup(c);
      fn(x);
      return x;
    };

    // the letter shapes
    const M = makeCanvas(w, h);
    withText(M, (x) => {
      x.fillStyle = "#fff"; x.fillText(text, tx, ty);
      if (puff) { x.strokeStyle = "#fff"; x.lineWidth = puff; x.strokeText(text, tx, ty); }
    });

    // how thick the strokes are: twice the area over the outline length
    const data = M.getContext("2d").getImageData(0, 0, w, h).data;
    const on = (x, y) => data[(y * w + x) * 4 + 3] > 128;
    let area = 0, edge = 0;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      if (!on(x, y)) continue;
      area++;
      if (!on(x - 1, y) || !on(x + 1, y) || !on(x, y - 1) || !on(x, y + 1)) edge++;
    }
    const sw = edge ? Math.max(2 * ms, (2 * area) / edge) : f * 0.12;

    // shadow and halo: only the shadow of text drawn off to the side lands on the canvas
    const away = w + 200;
    const shadowOf = (color, blur, dy) => {
      const C = makeCanvas(w, h);
      withText(C, (x) => {
        x.fillStyle = "#fff"; x.strokeStyle = "#fff";
        x.shadowColor = color; x.shadowBlur = blur; x.shadowOffsetX = away; x.shadowOffsetY = dy;
        x.fillText(text, tx - away, ty);
        if (puff) { x.lineWidth = puff; x.strokeText(text, tx - away, ty); }
        x.shadowColor = "transparent";
        x.globalCompositeOperation = "destination-out"; x.drawImage(M, 0, 0); // keep the glass itself clear
      });
      return C;
    };
    const S = shadowOf("rgba(4, 0, 1, 0.95)", f * 0.16, f * 0.03);
    const U = shadowOf("rgba(120, 186, 220, 0.38)", f * 0.12, 0);
    const U2 = shadowOf("rgba(175, 228, 242, 0.32)", f * 0.03, 0);
    U.getContext("2d").globalCompositeOperation = "screen";
    U.getContext("2d").drawImage(U2, 0, 0);

    const O = makeCanvas(w, h), ox = O.getContext("2d");
    const inMask = (draw) => { // draw something, then keep only the part inside the letters
      const C = makeCanvas(w, h), c = C.getContext("2d");
      draw(C);
      c.globalCompositeOperation = "destination-in"; c.drawImage(M, 0, 0);
      return C;
    };
    // a glow just inside the edges, made from the letter shapes alone (the font's own outlines
    // overlap inside some letters, which would show up as stray lines)
    const innerGlow = (color, width, strength) => {
      const C = makeCanvas(w, h), c = C.getContext("2d");
      c.drawImage(M, 0, 0);
      c.globalCompositeOperation = "destination-out";
      c.filter = `blur(${width}px)`;
      c.drawImage(M, 0, 0);
      c.filter = "none";
      c.globalCompositeOperation = "source-in";
      c.fillStyle = color; c.fillRect(0, 0, w, h);
      for (let i = 0; i < strength; i++) ox.drawImage(C, 0, 0);
    };

    // the body: steel blue, see-through, lighter toward the top left
    ox.drawImage(inMask((C) => {
      const c = C.getContext("2d");
      const g = c.createLinearGradient(0, 0, w * 0.35, h);
      g.addColorStop(0, "rgba(126, 176, 204, 0.5)");
      g.addColorStop(0.55, "rgba(60, 108, 146, 0.36)");
      g.addColorStop(1, "rgba(84, 140, 172, 0.46)");
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    }), 0, 0);
    // frosted bands along both edges of every stroke, and a thin bright rim right at the edge
    innerGlow("rgba(150, 216, 236, 0.62)", Math.max(sw * 0.22, 1.2 * ms), 1);
    // a thin bright rim right at the edge, kept sharp at any zoom: the letter shapes minus a
    // copy shrunk by a few pixels
    {
      const k = Math.max(1, Math.round(sw * 0.07));
      const a = new Uint8ClampedArray(w * h), tmp = new Uint8ClampedArray(w * h), inner = new Uint8ClampedArray(w * h);
      for (let i = 0; i < w * h; i++) a[i] = data[i * 4 + 3];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let m = 255;
        for (let d = -k; d <= k && m; d++) { const xx = x + d; m = Math.min(m, xx < 0 || xx >= w ? 0 : a[y * w + xx]); }
        tmp[y * w + x] = m;
      }
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let m = 255;
        for (let d = -k; d <= k && m; d++) { const yy = y + d; m = Math.min(m, yy < 0 || yy >= h ? 0 : tmp[yy * w + x]); }
        inner[y * w + x] = m;
      }
      const rim = new ImageData(w, h);
      for (let i = 0; i < w * h; i++) {
        rim.data[i * 4] = 204; rim.data[i * 4 + 1] = 245; rim.data[i * 4 + 2] = 252;
        rim.data[i * 4 + 3] = (a[i] - inner[i]) * 0.95;
      }
      const C = makeCanvas(w, h);
      C.getContext("2d").putImageData(rim, 0, 0);
      ox.drawImage(C, 0, 0);
    }
    // light catching the top left edges, and a cool reflection on the bottom right ones
    const crescent = (dx, dy, color, alpha) => {
      const C = makeCanvas(w, h), c = C.getContext("2d");
      c.drawImage(M, 0, 0);
      c.globalCompositeOperation = "destination-out"; c.drawImage(M, dx, dy);
      c.globalCompositeOperation = "source-in"; c.fillStyle = color; c.fillRect(0, 0, w, h);
      ox.globalAlpha = alpha; ox.drawImage(C, 0, 0); ox.globalAlpha = 1;
    };
    crescent(sw * 0.12, sw * 0.16, "#effcff", 0.95);
    crescent(-sw * 0.1, -sw * 0.13, "#8fcbd6", 0.7);

    // glitter specks inside the glass, at fixed spots on the letters whatever the zoom
    const rand = seeded(1225), d = Math.max(1, Math.round(sw * 0.28));
    const deep = (x, y) => x >= d && y >= d && x < w - d && y < h - d &&
      on(x, y) && on(x - d, y) && on(x + d, y) && on(x, y - d) && on(x, y + d);
    const count = Math.round(((left + right) / f) * 34);
    ox.fillStyle = "#fff";
    for (let placed = 0, tries = 0; placed < count && tries < count * 400; tries++) {
      const u = rand(), v = rand(), size = rand(), shine = rand();
      const x = Math.floor(tx - left + u * (left + right)), y = Math.floor(ty - asc + v * (asc + desc));
      if (!deep(x, y)) continue;
      // specks too small to see are drawn half a CSS pixel wide but fainter, as they'd blend in
      const rad = sw * (0.03 + size * 0.035), shown = Math.max(0.5 * ms, rad);
      ox.globalAlpha = (0.5 + shine * 0.5) * Math.min(1, (rad / shown) ** 2);
      ox.beginPath(); ox.arc(x + 0.5, y + 0.5, shown, 0, Math.PI * 2); ox.fill();
      placed++;
    }
    ox.globalAlpha = 1;

    // where the letters' ink sits, in CSS pixels from the text's anchor point
    title = { ms, F, tx: tx / ms, ty: ty / ms, inkMid: (asc - desc) / 2 / ms, w, h, sw, M, S, U, O };
    header.classList.add("glass-on");
  }

  // The glass at the current zoom: the finished images scaled to fit, placed in the bar.
  let view = null;
  function placeTitle() {
    view = null;
    if (!title) return;
    const T = title, k = dpr / T.ms;
    const w = Math.ceil(T.w * k), h = Math.ceil(T.h * k);
    const scaled = (src) => {
      const c = makeCanvas(w, h), x = c.getContext("2d");
      x.imageSmoothingQuality = "high";
      x.drawImage(src, 0, 0, T.w * k, T.h * k);
      return c;
    };
    const lr = label.getBoundingClientRect(), cr = canvas.getBoundingClientRect();
    const centerX = lr.left + lr.width / 2 - cr.left;
    const baseline = H / 2 + T.inkMid + T.F * 0.03; // the letters' ink centred in the bar
    view = {
      x: Math.round((centerX - T.tx) * dpr), y: Math.round((baseline - T.ty) * dpr), w, h, sw: T.sw * k,
      M: scaled(T.M), S: scaled(T.S), U: scaled(T.U), O: scaled(T.O), R: makeCanvas(w, h),
    };
  }

  /* ---------- drawing a frame ---------- */

  function draw(t) {
    drawLights(t);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(backdrop, 0, 0);
    ctx.drawImage(lightLayer, 0, 0);
    drawGlass();
    drawGrain();
  }

  function drawGlass() {
    const T = view;
    if (!T) return;

    // what the glass sees: the lights right behind it, blurred, brightened, nudged as if refracted
    const r = T.R.getContext("2d");
    r.globalCompositeOperation = "source-over";
    r.clearRect(0, 0, T.w, T.h);
    r.filter = `blur(${T.sw * 0.4}px) brightness(1.35)`;
    r.drawImage(lightLayer, T.x, T.y - T.sw * 0.3, T.w, T.h, 0, 0, T.w, T.h);
    r.filter = "none";
    r.globalCompositeOperation = "destination-in";
    r.drawImage(T.M, 0, 0);

    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(T.S, T.x, T.y); // the soft shadow around the letters
    ctx.globalCompositeOperation = "screen";
    ctx.drawImage(T.U, T.x, T.y); // the blue-white halo
    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(T.O, T.x, T.y); // the glass
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = 0.55;
    ctx.drawImage(T.R, T.x, T.y); // the lights seen through it
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  // Film grain, one screen pixel per speck so it stays fine at any zoom.
  let grain = null;
  function buildGrain() {
    const G = makeCanvas(256, 256), g = G.getContext("2d");
    const img = g.createImageData(256, 256), rand = seeded(99);
    for (let i = 0; i < 256 * 256; i++) {
      const v = 128 + (rand() - 0.5) * 150;
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    grain = ctx.createPattern(G, "repeat");
  }
  function drawGrain() {
    if (!grain) buildGrain();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "overlay";
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = grain;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  /* ---------- running it ---------- */

  // When a zoom needs a sharper redraw, the old picture (which the browser has been stretching)
  // stays on top for a moment and fades out, so the change is never a sudden swap.
  const fade = document.createElement("canvas");
  fade.className = "lights lights-fade";
  fade.setAttribute("aria-hidden", "true");
  canvas.after(fade);
  let fadeTimer = 0;
  function crossfade() {
    if (!canvas.width || reduceMotion) return;
    fade.width = canvas.width; fade.height = canvas.height;
    fade.getContext("2d").drawImage(canvas, 0, 0);
    fade.style.transition = "none";
    fade.style.opacity = "1";
    fade.getBoundingClientRect(); // start the fade from fully shown
    fade.style.transition = "opacity 0.35s ease";
    fade.style.opacity = "0";
    clearTimeout(fadeTimer);
    fadeTimer = setTimeout(() => { fade.width = fade.height = 1; }, 400);
  }

  // While the opening screen covers the bar nothing here is built or drawn: making the glass takes
  // long enough to freeze whatever is falling on that screen.
  const covered = () => document.body.classList.contains("intro-on");

  let laidOut = "";
  function layout() {
    if (covered()) return;
    // screen sharpness, times any pinch zoom (pinching magnifies the page without changing
    // devicePixelRatio, so the canvas would otherwise just be stretched)
    const pinch = window.visualViewport ? Math.max(1, window.visualViewport.scale || 1) : 1;
    const newDpr = Math.min((window.devicePixelRatio || 1) * pinch, 6);
    const newW = canvas.clientWidth, newH = canvas.clientHeight;
    const newF = parseFloat(getComputedStyle(label).fontSize) || 44;
    const key = [newDpr, newW, newH, newF, fontReady].join();
    if (key === laidOut) return; // nothing changed, leave it alone
    // only a sharpness change (a pinch) can fade smoothly; a new size has to redraw at once
    if (laidOut && newW === W && newH === H && newF === F) crossfade();
    laidOut = key;
    dpr = newDpr; W = newW; H = newH; F = newF;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    lightLayer = makeCanvas(canvas.width, canvas.height);
    buildBackdrop();
    layoutLights();
    // build the glass once; only again if the text size changes, or zooming goes past its detail
    const wanted = Math.min(6, Math.max(4, Math.ceil(dpr)));
    if (fontReady && (!title || title.F !== F || title.ms < Math.min(6, dpr))) buildTitle(wanted);
    placeTitle();
    // draw straight away, so the resized canvas never shows a blank frame
    draw(reduceMotion ? null : performance.now() / 1000);
  }

  layout();
  if (window.ResizeObserver) new ResizeObserver(layout).observe(canvas);
  else window.addEventListener("resize", layout);
  // pinch zooming: redraw sharp once the fingers settle
  if (window.visualViewport) {
    let timer = 0, lastScale = window.visualViewport.scale;
    window.visualViewport.addEventListener("resize", () => {
      if (window.visualViewport.scale === lastScale) return;
      lastScale = window.visualViewport.scale;
      clearTimeout(timer);
      timer = setTimeout(layout, 150);
    });
  }
  // zooming with the keyboard changes the pixel ratio; redraw sharp at the new one
  (function watchZoom() {
    if (!window.matchMedia) return;
    const q = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    const again = () => { q.removeEventListener("change", again); layout(); watchZoom(); };
    if (q.addEventListener) q.addEventListener("change", again);
  })();

  const cs = getComputedStyle(label);
  const fontLoaded = document.fonts && document.fonts.load
    ? document.fonts.load(`${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`, label.textContent)
    : Promise.resolve();
  fontLoaded.catch(() => {}).then(() => { fontReady = true; layout(); });

  if (covered()) {
    new MutationObserver((_, watch) => {
      if (covered()) return;
      watch.disconnect();
      // two frames later, so the opening screen has begun to fade before the glass is made
      requestAnimationFrame(() => requestAnimationFrame(layout));
    }).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  }

  if (reduceMotion) return;
  function frame(now) {
    if (backdrop && !covered()) draw(now / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
