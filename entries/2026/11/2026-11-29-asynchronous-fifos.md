---
title: Asynchronous FIFOs
date: 2026-11-29
section: digital-design-verification
---
The asynchronous FIFO is the answer to moving bursts of data between the transmitter and the receiver. It is very useful for beating metastability, as mentioned previously. The asynchronous FIFO is basically a shift register working in a queue (FIFO) fashion. However, normally on FPGAs we use 2-port block RAM to create the FIFO. This ensures there is a port dedicated to writing, and another dedicated to reading. A port is essentially an address bus, where in a 2-port block, there are two address buses: one for reading and one for writing. This FIFO uses 2 clks, one for reading and one for writing, making the FIFO asynchronous. The FIFO block also has a data in and a data out bus. To summarize, asynchronous FIFOs write and read on independent clks.

An issue can arise when the transmitter and receiver try to read/write from the same location at the same time, especially because both are using different clocks. This creates a huge metastability issue.

The FIFO has special control signals, like the full flag and the empty flag. When the full flag is high, the FIFO is full, and when the empty flag is high, the FIFO is empty.

![FIFO block: RAM with a read port and pointer, a write port and pointer, and full/empty flag calculations](images/2026-11-29-fifo-block.jpg)

The write port always writes to the next available position (sequentially). This makes the block a FIFO. It writes over the oldest read location. The read port also reads from the oldest written location. If the full flag is high, the write port stops writing until the full flag falls to low. Similarly, if the empty flag is high, the read port stops reading until the empty flag falls to low.

![Full FIFO: the write pointer has caught up to the read pointer. Empty FIFO: the read pointer has caught up to the write pointer](images/2026-11-29-full-empty-fifo.jpg)

**Recall:** The read pointer always points to the next location to be read, which is the oldest unread data. The write pointer always points to the next location to be written, which is the next free slot.

The read pointer always points to the next location to be read, and the write pointer always points to the next location to be written. In the diagram, assume the third block from the left has been written to via the write pointer, and so now the pointer increments to the fourth block from the left, which happens to be the one the read pointer is currently sitting on too. Both pointers now point to the same location. This tells the FIFO it is full. It doesn't really make sense to me right now, but that's just how it works. So even though the FIFO isn't actually full as we can see, if the write pointer increments (after just writing to a location) and then happens to be at the same location as the read pointer, this is classified as the FIFO being full. To put it in symbol form: if w<sub>p</sub> increments → and w<sub>p</sub> = r<sub>p</sub>, this means the FIFO is full. After some more research, I realized that the rectangle is just showing how the memory is laid out; however, the pointers actually move in a ring shape. Meaning, when a pointer reaches the last block on the right, it doesn't stop; it jumps back to the first block on the left. So in this case, block 4 on the blue diagram on the left shows the writer stops there, because the read pointer is also sitting there. The right edge of the rectangle is just where the addresses wrap back to the left, not a stopping point.

Similarly, if the writer is not writing, and the read port reads from the sixth block on the right, increments the pointer, and hits the same block where the write pointer is sitting, this means this location contains old data. So when r<sub>p</sub> increments → and r<sub>p</sub> = w<sub>p</sub>, this means the block they are both on right now contains old data, and all locations in memory have been read and none of the locations are empty, so the FIFO is empty. So, the read port must stop reading until the FIFO is no longer empty.

This shows the conditions for empty and full are the same: when the read and write pointers point to the same location.

![Receiver on Clk2 and transmitter on Clk1 sharing the FIFO RAM, with synchronizers between the empty and full flag calculations](images/2026-11-29-fifo-two-clocks.jpg)

The write pointer is incremented by the TX, and the read pointer is incremented by the RX. As seen in the diagram above, write is produced on clk1, while read is produced on clk2. Calculating the equality of write and read is done by subtracting the read pointer from the write pointer and seeing if it equates to zero. Meaning, we must compare two pointers coming from two different clock domains. We cannot subtract them directly, as this will lead to metastability. To bypass the metastability, we must synchronize the read pointer to the write pointer, or the write pointer to the read pointer, depending. The write and read pointers are buses, and the synchronization circuits are register synchronizers. It should be noted that register synchronizers cannot be used with buses, because of the uncertainty of when signals will settle.

On the other hand, the read and write pointers are Gray encoded. This means when they count up, only a single bit changes. This means the synchronizers are only synchronizing a single bit, so this lets us get around the issue stated at the end of the last paragraph.

The write pointer may be delayed when calculating the empty flag. This leads to realizing the read pointer = the write pointer, raising the empty flag and stopping the read pointer from reading, when it shouldn't have, as the write pointer should have incremented. However, the next cycle, the write pointer will increment and the empty flag will drop, so it's not the end of the world. This essentially means the empty flag is only raised for one cycle, which is basically fine; it's only bad if it's held high for many cycles. The same goes for the full flag being raised in the alternate scenario shown on the left-hand side of the second figure.

The asynchronous FIFO is preferable in scenarios where bursts of data come and stop. They also work best when the transmitter clk is faster than the receiver clk. This leads to an occasional raising of the full flag, as it's writing faster than reading. However, if the receiver clk is faster than the transmitter clk, the empty flag gets raised very often. The asynchronous FIFO is most useful when the two clks are within range of each other, but still different. This allows the bursts of data to be read smoothly without too many flags.
