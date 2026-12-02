---
title: High-Level Introduction to Static Timing Analysis
date: 2026-12-01
section: digital-design-verification
---
Let's say we have a black box, filled with combinational and sequential circuits. An input is fed into the black box, and an output is outputted. If the data output is coming out at a time period of 5 ns, we expect a particular output. However, what if the output comes out at 10 ns, 20 ns, 30 ns, etc., but not 5 ns? We then assume we have another black box, taking in the first black box's output (at 5 ns), and then outputting it at 2 ns, for example, totalling 7 ns.

![Black box 1 feeding black box 2: 5 ns plus 2 ns gives 7 ns, and 7 ns plus 2 ns gives 9 ns](images/2026-12-01-black-boxes.jpg)

Take, for example, another case, where black box 1 is outputting at 7 ns; then black box 2 will output after 9 ns. This creates even more of a delay. Devices like MOSFETs, CMOS, etc. all inherently introduce delays, depending on the path design for the dataflow.

Static Timing Analysis (STA) helps us analyze these timing delays. STA is a method that is used to evaluate the timing of a digital circuit without simulating the circuit. It checks whether the circuit meets the required timing constraints, ensuring that data is processed correctly and within the clock period.

On the other hand, you have "dynamic timing analysis", which is essentially simulating the circuit with input vectors. STA, however, examines all possible paths in the design to ensure that the circuit will function correctly even under worst-case conditions.

<img src="images/2026-12-01-sta-vs-dta.jpg" alt="Table comparing STA and DTA by method, input vectors and comprehensiveness" style="max-width: min(100%, 640px); margin-bottom: 1.1em">

It should be noted that STA uses mathematical models, while DTA uses specific input vectors, and DTA is quite limited in the paths and scenarios it can cover using the input vectors, while STA can examine ALL paths, including worst-case scenarios.

For example, in Verilog, when you use a tool like Vivado or ModelSim, they have a 'Simulation' option, where after you write your Verilog code, you make a testbench for the design, and you create input vectors in your testbench to test your design. Then you can observe the possible outputs of the design, etc. This is DTA.

To talk further on the differences between STA and DTA: STA has faster analysis, as it doesn't rely on simulations, while DTA is slower and requires running different simulations for the different input vectors. As mentioned many times previously in this blog post, STA also provides worst-case timing analysis and ensures the circuit meets all timing constraints under all conditions, while DTA may miss many cases, as it's only simulating specific given scenarios. In terms of applications, STA is used for timing closure and ensuring the design meets timing requirements, while DTA is usually used for functional verification, to check if the circuit behaves correctly under specific inputs. So, I'd imagine you can't use one or the other, as they are used for different applications; they complement one another.

STA is needed to ensure that all timing constraints, for example *setup and hold times*, are being met. This is crucial for reliable operation of the circuit. STA also allows us to optimize critical paths and ensure all timing requirements are met before fabrication.
