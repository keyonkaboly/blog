---
title: Crossing Clock Domains in an FPGA
date: 2026-11-28
section: digital-design-verification
---
A clock domain refers to all sequential logic (flip-flops, block RAM) that runs at any particular clk frequency (100 MHz, 10 GHz, etc.). Occasionally you will design a system with multiple clock domains in one FPGA. If you are doing this, you must be careful crossing clock domain boundaries. Setup and hold times are not guaranteed across clock boundaries. Incorrectly crossing clock boundaries will lead to corrupt data and timing errors.

Recall from the previous blog posts: if D is changing within the setup or hold time around a clk edge, this can lead to metastability.

### 1. Crossing from a Slow to a Fast Clock Domain (e.g. 10 MHz to 20 MHz)

This solution is called **double flopping** the data. You basically have your D flip flop with your slower clock outputting Q into another flip flop running on the faster clock. The output of that flip flop will be metastable, and the way to fix that is to put another flip flop right after, also running on the faster clock. This flip flop will output a stable Q, running on the faster clock speed now.

![Double flopping: a flip flop on the slower clock feeds two flip flops on the faster clock; the first output is metastable, the second is stable](images/2026-11-28-double-flopping.jpg)

Double flopping is also useful for applications like bringing data into your FPGA from external sources. For example, if you want to bring in data from a pin that can be changing in the slow clk domain, you double flop it, and then you can guarantee it will be stable. This means that we can bring asynchronous inputs into a clock domain using double flopping.

### 2. Crossing from a Fast to a Slow Clock Domain (e.g. 100 MHz to 25 MHz)

This solution is called **stretching**, which stretches the faster clk pulse enough so that the slow clk has time to see it. This requires knowledge of both the fast and slow clock domains, so you know how much to stretch it by (roughly (fast/slow) × 2), which gives the slow clk enough time to see the fast one. It should also be noted that you MUST double flop after this. Once the slow clock pulse has latched on, it has a metastable output, so it must be double flopped to be brought to a stable state.

![A 100 MHz pulse stretched long enough for the 25 MHz clock to catch it](images/2026-11-28-pulse-stretching.jpg)

Opposingly, if you did not stretch your faster clock pulse, the slow clock would have a much harder time latching onto it, as it needs to catch a quick High before it goes Low. Stretching the faster clock pulse fixes this issue, as there's more time to latch on.

Also, ideally, when designing these systems, an edge detector should be added after, so that the stretched (fast clk) pulse turns back into a single one-cycle pulse, so the logic doesn't see it high for several cycles.

### 3. Crossing Clock Boundaries with Streaming Data

The most common way to cross clock domains uses a FIFO. Recall that a FIFO is a small memory buffer, which is usually built from block RAM. For clock domain crossing, a dual-clock asynchronous FIFO is best to be used. These FIFOs have one side that writes on the source clock, and the other side reads on the destination clock, and the full/empty flags are synchronized safely between the two domains so no issues occur. A FIFO is usually a block we can use for this purpose, and the two rules to recall are: never write to a full FIFO, and never read from an empty FIFO (so no overflow/underflow).

When crossing clock domains, you will most likely get timing errors. This is because the system/tools are not sure if you pulse stretched or double flopped correctly. So if you know why you are getting errors, that is probably best, because you know you stretched or double flopped, etc. The solution for this is to create constraints to ignore errors (ignore this problem, etc.).
