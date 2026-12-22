---
title: Timing Analysis in Specifically Intel FPGAs
date: 2026-12-21
section: digital-design-verification
---
Sorry for the break, I've been studying for final exams. I will continue the one post a day starting again today.

The goal of timing analysis is to ensure data can reliably be transferred within registers in the FPGA, or between registers in devices on the board. In timing analysis, every reg-to-reg path, io-to-input path, control signal path, etc. is checked to make sure all their times are properly working. This is quicker than an in-depth simulation. For this analysis, as a designer we must set timing constraints into Intel Quartus Prime, and the software essentially tries to find a layout where all timing constraints are met.

Timing closure is when it can be determined if datapaths are too long, or if the timing requirements are too short (incorrect constraints), or that a large clock skew is involved, so some changes in layout must be made.

Each register-to-register path is checked to see if it meets its required timing constraints. To do this, there are 3 path types to find.

1. The clock path, which goes from the clock to the two registers.
2. The data path, from the Q of the first register into the second (destination) register's D input.
3. The asynchronous path (it can change the Q output of a register by itself, without the clock).
   - The asynchronous path connects a control signal (like a reset) straight to a flip-flop (its preset, or CLR pin), which forces a 1 or 0 onto the Q output immediately, without any dependence on the clk.

![Async paths into the PRE and CLR pins, the data path from REG1's Q to REG2's D, and the clock paths to both registers](images/2026-12-21-async-path.png)

There are two types of timing analyses, synchronous and asynchronous.

1. **Synchronous analysis** compares the clk vs the data path. It checks to make sure the data arrives at D at the right time around the clock edge. It does this through setup and hold times, which we talked about extensively previously.
2. **Asynchronous analysis** compares the clock vs the async path. It checks that the PRE/CLR signal is released at a safe time around the clock edge, using recovery and removal. Recovery is similar to setup time, and removal is similar to hold time.

In synchronous analysis, we make sure the clock and data signals aren't arriving at the same time, taking into account the routing path delays, and we do this via setup/hold times. This makes sure the registers are working in a normal behaviour (no metastability).

![The data must be valid from t_su before the clock edge until t_h after it](images/2026-12-21-setup-hold-window.png)

![Launch edge, which launches the data from the source register, and latch edge, which latches it at the destination register](images/2026-12-21-launch-latch-edges.png)

The latch and launch edges are derived from the clk constraints entered by the designer. For most paths of the design, the source and destination registers are driven by the same clk. So the difference in time between the launch and latch edges is simply the clk period. However, if the two edges are driven by different clks, it can be less than one clk period.

The data arrival time is how long it takes for data launched from the source register (reg 1) to arrive at the D input of the destination register (reg 2). Note t<sub>co</sub> is the clock-to-output time of register 1.

![Data arrival time = launch edge + T_clk1 + t_co + T_data](images/2026-12-21-data-arrival-time.png)

Depending on the scenario, the longest or shortest data arrival time may be calculated.

The clock arrival time is how long it takes for the clock to arrive at the destination register's input. The clock arrival time starts from the latch edge, and includes the delay to register 2. Essentially, the clock arrival time is the difference in time between the 2 edges, usually the clock period + the clock delay to reg 2.

![Clock arrival time = latch edge + T_clk2](images/2026-12-21-clock-arrival-time.png)

The data required time for setup is the minimum time required for the data to be valid before the latch edge, so the data can be successfully latched into the destination register (reg 2). It's basically the actual deadline for data to arrive at D:

**Data required time (setup) = clock arrival time − setup time − setup uncertainty**

The clock arrival time here is the time when the latch edge reaches the destination register.

Just for myself: a launch edge is the clock edge that makes the first (source) register send data out of Q, and the latch edge is the clock edge where the second (destination) flip-flop captures that data at D. So the difference between them is the time available for the trip, not exactly the time the trip actually takes.

![Data required time (setup) = clock arrival time − t_su − setup uncertainty](images/2026-12-21-data-required-setup.png)

The data required time for hold is the minimum time required after the latch edge for the data to remain valid, for successful latching into the destination register (reg 2). The equation for the data required hold time is:

**Data required time (hold) = clock arrival time + hold uncertainty + the register's hold time**

Hold uncertainty means that the clock signal may arrive later than expected, so the point up to which data must remain valid may actually be later as well. Accounting for hold uncertainty and setup uncertainty in constraints and analysis is extremely crucial.

![After the latch edge reaches REG2, the data must remain valid for t_h](images/2026-12-21-data-required-hold.png)

Setup slack tells us the margin by which the setup timing requirement is met. This tells us if the data is arriving in time to meet the register's setup, and even more importantly, by how much it is arriving early or late. Knowing how late data is arriving can let us figure out what the issue is, and maybe how we can solve it. Calculating setup slack is done by comparing the data arrival time against the data required time for setup. The difference in time between these two points is the setup slack. If data arrives before the setup point, as shown in the waveform below, the data transfer is successful.

![Data arrives at REG2's D before the setup point, leaving positive setup slack](images/2026-12-21-setup-slack-met.png)

If data arrives after the setup point, as shown in red below, then the setup will be violated.

![Data arrives at REG2's D after the setup point, shown in red: the setup is violated](images/2026-12-21-setup-slack-violated.png)

**Setup slack = minimum data required time (setup) − maximum data arrival time**

FPGA paths and board traces have timing delays that vary over voltage, process and temperature, so this equation compares the earliest required time and the latest arrival time. This variation is also accounted for via the timing constraints we as designers would enter. A positive slack means the timing requirements are met; if it comes out negative, the timing requirement isn't being met.

Hold slack is the margin by which the hold timing requirement is being met or not. This tells us if data is arriving too quickly, and by how much it's arriving early. Calculating the hold slack is the time difference between the launch edge of the clk and the next pos-edge of the reg 2 clk, as seen below.

![Hold slack: the time from the end of REG2's hold window to when the next data launched from REG1 arrives](images/2026-12-21-hold-slack.png)

If the data delay is too short, or if the hold requirement is too long, and the data from reg 1 arrives before reg 2 has finished latching, then the hold is violated.

**Hold slack = minimum data arrival time − maximum data required time (hold)**

## Asynchronous analysis

Synchronous analysis focuses on checking setup/hold times; asynchronous analysis checks recovery/removal times. Asynchronous signals cannot arrive at a register input at the same time as the clk, or the output may end up becoming metastable.

Recovery time is the minimum time an asynchronous signal must be de-asserted before a clock edge. Removal time is the minimum time an asynchronous signal must be de-asserted after a clock edge. Together they form a window around the clk edge during which the signal must not be de-asserting. De-asserting here means releasing the signal, so it switches from its active state back to inactive.

**Recovery slack = minimum required time (recovery) − maximum arrival time**

**Removal slack = minimum arrival time − maximum required time (removal)**

If the slack is positive, the timing requirement is met; if not, the timing requirement is not met, same as before.

It should be noted that timing analysis assumes that the source of a control signal is a register somewhere. So essentially an asynchronous control signal is assumed synchronous; the slack equations still apply, but external device and board timing parameters may be needed.
