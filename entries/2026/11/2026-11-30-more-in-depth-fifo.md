---
title: More In-Depth Post on the FIFO
date: 2026-11-30
section: digital-design-verification
---
If two modules want to send data to one another, they can use a FIFO. Whatever is sent first through the FIFO from the first module comes out to the second module first as well (queue). Let's say the modules have different clock speeds, say 17 MHz and 73 MHz. A FIFO helps us transfer data between different independent clock speeds with no issue. Clk1 writes into the FIFO at its own speed, while clk2 reads from the FIFO at its own speed.

As indirectly explained in yesterday's blog post, the circular buffer is the most common implementation of the FIFO concept. Once again, if the FIFO is empty, the tail/head or read/write pointers both point at the same element, say element 0. How the FIFO's read and write pointers increment was discussed in yesterday's blog post.

**Brief overview:** Let's say both the read and write pointers start at index 0 of the circular buffer FIFO. As elements are passed through module 1 (at clk1 speed) into the FIFO, the write pointer increments through the buffer, adding each respective element passed through into its own index. Some time later, when module 2 (at clk2 speed) wants to read out elements from the FIFO, it starts incrementing from index 0, where it was positioned, and increments forward one every time it reads out an element to module 2. Think of a cat and mouse, where the write pointer (the mouse) increments, and the cat (the read pointer) chases after it, incrementing. When the cat reaches the mouse, the FIFO is empty. Yes, I just came up with this analogy by myself, and I am quite proud of it.

It should be noted that the count of a circular buffer (FIFO) is the write pointer index minus the read pointer index, assuming the head pointer is the write pointer and the read pointer is the tail pointer: w<sub>p</sub> − r<sub>p</sub> = count.

Shorter post tonight; I don't have enough time for a longer one.
