// Quantum > Course content (written for Moundshroud): 8 modules, 24 lessons. Each lesson has takeaways, circuits that
// open in the Composer ("Try it"), and a short quiz. Every circuit claim here is checked by tests/quantum-test.js.
(() => {
  const Q = (q, a, c, e) => ({ q, a, c, e });
  const T = (label, circuit) => ({ label, circuit });
  const L = (id, title, min, html, take, tryit, quiz) => ({ id, title, min, html, take, tryit: tryit || [], quiz });
  const M = (id, icon, title, blurb, lessons) => ({ id, icon, title, blurb, lessons });
  window.QUANTUM_COURSE = { title: 'Moundshroud Quantum Computing Course', modules: [

    M('q1', '🌍', 'What quantum computing is', 'Bits versus qubits, what quantum computers are good for, and what the machines look like today.', [
      L('q1l1', 'Bits and qubits', 8, `<p>An ordinary computer stores everything as <b>bits</b>. A bit is always exactly 0 or exactly 1.</p>
<p>A quantum computer uses <b>qubits</b>. Before you look at a qubit, it can be in a <b>superposition</b>: a blend of 0 and 1 at the same time. The blend is described by two numbers called <b>amplitudes</b>, one for 0 and one for 1.</p>
<p>When you <b>measure</b> a qubit you always get a plain 0 or 1. The chance of each result is the amplitude <b>squared</b>. A qubit with amplitude 0.707 for 0 and 0.707 for 1 gives 0 half the time and 1 half the time, because 0.707² = 0.5.</p>
<p>So a qubit is not "secretly 0 or 1 and we don't know which". The amplitudes are real and they can add up or cancel out, which ordinary probabilities never do. That cancelling, called <b>interference</b>, is where quantum computers get their power.</p>`,
        ['A bit is 0 or 1. A qubit can be in a superposition of both.', 'Measuring gives 0 or 1, with probability equal to the amplitude squared.', 'Amplitudes can cancel each other out (interference); probabilities cannot.'],
        [T('A quantum coin flip', 'qubits 1\nh 0\nmeasure 0')],
        [Q('What do you get when you measure a qubit?', ['Always exactly 0 or 1', 'A number between 0 and 1', 'Both 0 and 1 at once', 'Nothing until it is measured twice'], 0, 'Measurement always gives a single classical bit. The superposition only decides the odds.'),
         Q('A qubit has amplitude 0.6 for 0 and 0.8 for 1. How often do you measure 1?', ['64% of the time', '80% of the time', '20% of the time', '40% of the time'], 0, 'The probability is the amplitude squared: 0.8² = 0.64.'),
         Q('What can amplitudes do that ordinary probabilities cannot?', ['Cancel each other out', 'Be larger than 100%', 'Change after you measure', 'Store infinite data you can read'], 0, 'Amplitudes can be negative or complex, so two paths can cancel. That is interference.')]),
      L('q1l2', 'What quantum computers are good for', 9, `<p>A system of <b>n</b> qubits is described by 2ⁿ amplitudes. Ten qubits need 1,024 numbers; 50 qubits need about a million billion. That is why classical computers struggle to simulate big quantum systems.</p>
<p>It does <b>not</b> mean a quantum computer tries every answer at once and hands you the best one. A measurement gives you only one result. A good quantum algorithm arranges interference so that <b>wrong answers cancel</b> and the right answer becomes likely.</p>
<p>Problems where this is known to help:</p><ul><li><b>Simulating molecules and materials</b> (chemistry, batteries, drugs): nature itself is quantum.</li><li><b>Factoring large numbers</b> with Shor's algorithm, which would break RSA encryption on a large enough machine.</li><li><b>Unstructured search</b> with Grover's algorithm: about √N steps in place of N.</li></ul>
<p>For everyday jobs such as email, games and spreadsheets a quantum computer is no faster. It is a special-purpose accelerator, like a graphics card.</p>`,
        ['n qubits are described by 2ⁿ amplitudes.', 'A quantum computer does not read out every answer; interference makes the right one likely.', 'Known wins: chemistry simulation, factoring (Shor), search (Grover).'],
        [T('Eight fair coins: 256 results', 'qubits 8\nh 0\nh 1\nh 2\nh 3\nh 4\nh 5\nh 6\nh 7')],
        [Q('How many amplitudes describe 10 qubits?', ['1,024', '10', '20', '100'], 0, '2¹⁰ = 1,024.'),
         Q('Which statement is true?', ['Quantum algorithms use interference to make the right answer likely', 'A quantum computer measures all answers at once and prints them', 'Quantum computers are faster at every task', 'Qubits store unlimited readable data'], 0, 'One measurement gives one result, so the trick is to steer the odds with interference.'),
         Q('Which job is a quantum computer expected to help with?', ['Simulating molecules', 'Writing email', 'Playing video', 'Storing photos'], 0, 'Nature is quantum, so simulating molecules is a natural fit.')]),
      L('q1l3', 'Real machines today', 8, `<p>Several technologies make physical qubits:</p><ul><li><b>Superconducting circuits</b> (IBM, Google): tiny electrical circuits cooled to about −273 °C, just above absolute zero.</li><li><b>Trapped ions</b> (Quantinuum, IonQ): single atoms held by electric fields and controlled with lasers.</li><li><b>Neutral atoms</b> and <b>photons</b> (particles of light).</li></ul>
<p>All of them are <b>noisy</b>. Qubits slowly lose their quantum state (<b>decoherence</b>), gates are slightly imperfect, and readout sometimes reports the wrong bit. Today's machines are often called <b>NISQ</b>: Noisy Intermediate-Scale Quantum.</p>
<p>The long-term fix is <b>quantum error correction</b>: many physical qubits work together as one reliable "logical" qubit. Building enough of them is the main engineering race.</p>
<p><b>Qiskit</b>, the toolkit this tab uses, is IBM's open-source Python library for writing quantum programs. Here it runs a simulator called <b>Qiskit Aer</b> on your own PC, so nothing goes online.</p>`,
        ['Qubits are built from superconducting circuits, ions, atoms or light.', 'Real qubits are noisy; decoherence destroys quantum states over time.', 'Error correction combines many physical qubits into one logical qubit.', 'Qiskit is IBM\'s open-source toolkit; Aer is its simulator.'],
        [T('A Bell pair (try it with Heavy noise)', 'qubits 2\nh 0\ncx 0 1')],
        [Q('What does decoherence mean?', ['A qubit losing its quantum state to its surroundings', 'Two qubits becoming entangled', 'A measurement giving 1', 'Turning a classical bit into a qubit'], 0, 'Heat, stray fields and vibrations leak the quantum information away.'),
         Q('What does quantum error correction do?', ['Uses many physical qubits to make one reliable logical qubit', 'Copies a qubit many times', 'Measures every qubit after each gate', 'Lowers the temperature'], 0, 'Copying is impossible (no-cloning), so the information is spread across many qubits.'),
         Q('What is Qiskit Aer?', ['A simulator that runs quantum circuits on an ordinary computer', 'A type of superconducting chip', 'A cooling system', 'A quantum programming language unrelated to Python'], 0, 'Aer simulates circuits on a normal PC, with optional noise.')]),
    ]),

    M('q2', '🎲', 'Superposition and measurement', 'The Hadamard gate, why we run circuits many times, and how to read Qiskit results.', [
      L('q2l1', 'The Hadamard gate', 8, `<p>Every qubit starts as <b>|0⟩</b> (read "ket zero"). The <b>Hadamard gate</b>, <b>H</b>, turns |0⟩ into an even superposition called <b>|+⟩</b>: amplitude 1/√2 ≈ 0.707 for both 0 and 1.</p>
<p>Apply H a second time and the qubit goes back to |0⟩ exactly. A coin flipped twice would still be random, so this already shows quantum is different: the two paths to "1" have opposite signs and cancel.</p>
<p>H is its own undo. Gates like this are called <b>reversible</b>: every quantum gate can be undone, which ordinary AND and OR gates cannot.</p>
<p>In the Composer, put an H on q0 and look at the probabilities, then add a second H after it.</p>`,
        ['Qubits start in |0⟩.', 'H makes an even superposition |+⟩ (50/50).', 'H twice returns to |0⟩: the paths to 1 cancel.', 'Every quantum gate is reversible.'],
        [T('One H: 50/50', 'qubits 1\nh 0'), T('Two H: back to 0', 'qubits 1\nh 0\nh 0')],
        [Q('Measuring H|0⟩ gives:', ['0 or 1, each half the time', 'Always 0', 'Always 1', '0 three times out of four'], 0, 'H gives equal amplitudes 1/√2, so 50% each.'),
         Q('What does H followed by H do to |0⟩?', ['Returns it to |0⟩ every time', 'Gives a 50/50 result', 'Gives |1⟩', 'Destroys the qubit'], 0, 'The second H undoes the first; the amplitudes for 1 cancel.'),
         Q('Which is true of quantum gates?', ['They can always be undone', 'They erase information', 'They work only on one qubit', 'They measure the qubit'], 0, 'Quantum gates are reversible (unitary).')]),
      L('q2l2', 'Shots and statistics', 8, `<p>One run of a circuit gives one result. To learn the probabilities you run it many times; each run is called a <b>shot</b>. Qiskit's default is 1,024 shots.</p>
<p>With 1,024 shots of a fair 50/50 qubit you will rarely see exactly 512 and 512. Results like 498 and 526 are normal. The spread shrinks as shots grow: the typical error is about 1/√shots, so 10,000 shots are about ten times steadier than 100.</p>
<p>In the Composer's results the bars are what was measured and the yellow tick is the exact ideal probability. Run the coin flip with 100 shots, then with 20,000, and watch the bars settle on the ticks.</p>
<p>A measurement also <b>collapses</b> the qubit: afterwards it really is the 0 or 1 you saw. Measuring again straight away gives the same answer.</p>`,
        ['A shot is one run; many shots estimate the probabilities.', 'Statistical error shrinks like 1/√shots.', 'Measurement collapses the qubit to the result you saw.'],
        [T('Coin flip (try 100 then 20000 shots)', 'qubits 1\nh 0\nmeasure 0')],
        [Q('Why do we run a circuit many times?', ['Each run gives one random result; many runs reveal the probabilities', 'To warm up the qubits', 'Because the first run is always wrong', 'To make the result more random'], 0, 'One shot gives one sample of the probability distribution.'),
         Q('You run a 50/50 qubit 1,024 times and get 530 zeros. What does this mean?', ['Normal random variation', 'The simulator is broken', 'The qubit is biased towards 0', 'You need to restart Qiskit'], 0, 'About ±16 (√1024 / 2) is the typical spread.'),
         Q('What happens if you measure a qubit twice in a row?', ['You get the same result both times', 'The second result is random again', 'The second measurement always gives 0', 'It is not allowed'], 0, 'The first measurement collapsed the qubit.')]),
      L('q2l3', 'Reading results in Qiskit', 7, `<p>Qiskit reports results as bit strings such as <code>01</code> with a count for each. The order catches everyone out: <b>qubit 0 is the rightmost bit</b>.</p>
<p>So in a two-qubit circuit, <code>01</code> means q0 = 1 and q1 = 0. This is called <b>little-endian</b> order, the same way the rightmost digit of a number is the ones place.</p>
<p>Try it: an X on qubit 0 of a two-qubit circuit gives <code>01</code>, not <code>10</code>.</p>
<p>If your circuit has no measure gates, the Composer and Qiskit measure every qubit at the end for you. If you measure only some qubits, the bits you did not measure show as 0.</p>`,
        ['Qiskit writes qubit 0 as the rightmost bit.', '"01" means q0 = 1, q1 = 0.', 'Unmeasured qubits read as 0 in the result.'],
        [T('X on qubit 0 reads as 01', 'qubits 2\nx 0')],
        [Q('In a 3-qubit result "100", which qubit is 1?', ['q2', 'q0', 'q1', 'All of them'], 0, 'The leftmost bit is the highest qubit, q2.'),
         Q('You apply X to q1 in a 2-qubit circuit. What does Qiskit report?', ['10', '01', '11', '00'], 0, 'q1 is the left bit, so "10".'),
         Q('A circuit has no measure gates. What does Qiskit Aer report in this tab?', ['Every qubit is measured at the end', 'An error', 'Nothing', 'Only qubit 0'], 0, 'The Composer adds a final measurement of every qubit.')]),
    ]),

    M('q3', '🌐', 'The Bloch sphere and phase', 'A picture of one qubit, the hidden ingredient called phase, and rotation gates.', [
      L('q3l1', 'The Bloch sphere', 9, `<p>One qubit can be drawn as an arrow from the centre of a ball, the <b>Bloch sphere</b>. The north pole is |0⟩ and the south pole is |1⟩.</p>
<p>The height of the arrow sets the odds: at the equator, 0 and 1 are 50/50. Going round the equator changes something you cannot see in a single measurement, the <b>phase</b>.</p>
<p>Important points: <b>|+⟩</b> (after H) points along +x; <b>|−⟩</b> (after X then H) points along −x; <b>|+i⟩</b> (after H then S) points along +y.</p>
<p>The Composer shows one sphere per qubit. If a qubit is entangled with others its arrow gets <b>shorter</b>, because no single arrow can describe it on its own.</p>`,
        ['North pole = |0⟩, south pole = |1⟩.', 'Height sets the 0/1 odds; the direction around the equator is the phase.', 'An entangled qubit has an arrow shorter than the sphere.'],
        [T('|+⟩ points along x', 'qubits 1\nh 0'), T('|+i⟩ points along y', 'qubits 1\nh 0\ns 0')],
        [Q('Where is |1⟩ on the Bloch sphere?', ['The south pole', 'The north pole', 'The equator', 'The centre'], 0, '|0⟩ is north, |1⟩ is south.'),
         Q('An arrow on the equator gives what measurement odds?', ['50% 0 and 50% 1', 'Always 0', 'Always 1', 'It depends on the phase'], 0, 'Every point on the equator is a 50/50 superposition; they differ only in phase.'),
         Q('Why can a qubit\'s Bloch arrow be shorter than the sphere?', ['It is entangled with other qubits', 'It has been measured twice', 'It has too much phase', 'The simulator rounded it'], 0, 'An entangled qubit has no pure state of its own, so its arrow shrinks.')]),
      L('q3l2', 'Phase: Z, S and T', 9, `<p>The <b>Z</b> gate flips the sign of the 1 part: |+⟩ becomes |−⟩. Measured straight away, both give 50/50, so phase seems invisible.</p>
<p>It is not. Put H before and after: <b>H Z H</b> always gives 1, while <b>H H</b> always gives 0. The phase changed how the paths interfered. In fact H Z H is exactly the X gate.</p>
<p><b>S</b> is a quarter turn of phase (90°) and <b>T</b> an eighth turn (45°). Two T gates make an S, and two S gates make a Z. <b>P(θ)</b> adds any phase angle θ.</p>
<p>Phase is the steering wheel of quantum algorithms: it decides which answers cancel and which add up.</p>`,
        ['Z flips the sign of the 1 part (a phase flip).', 'Phase does not change single-measurement odds but changes interference.', 'H Z H = X.', 'T·T = S, S·S = Z.'],
        [T('H Z H always gives 1', 'qubits 1\nh 0\nz 0\nh 0'), T('H T T T T H also gives 1', 'qubits 1\nh 0\nt 0\nt 0\nt 0\nt 0\nh 0')],
        [Q('What does Z do to |+⟩?', ['Turns it into |−⟩', 'Turns it into |0⟩', 'Measures it', 'Nothing at all'], 0, 'Z flips the sign of the |1⟩ amplitude.'),
         Q('Which single gate equals H Z H?', ['X', 'Z', 'H', 'S'], 0, 'Conjugating Z by H swaps the X and Z axes.'),
         Q('How many T gates make one Z?', ['4', '2', '8', '1'], 0, 'T is 45°, Z is 180°, so four T gates.')]),
      L('q3l3', 'Rotation gates', 8, `<p><b>RX(θ)</b>, <b>RY(θ)</b> and <b>RZ(θ)</b> rotate the Bloch arrow by an angle θ (in radians; π = 180°) around the x, y or z axis.</p>
<p>RY is handy for setting odds: <b>RY(θ)</b> on |0⟩ gives a 1 with probability <b>sin²(θ/2)</b>. RY(π/2) gives 50/50, RY(π) gives 1 for sure, and RY(π/3) gives 1 a quarter of the time.</p>
<p>RZ only changes phase, so on its own it does not change the measured odds of |0⟩ or |1⟩.</p>
<p>The general gate <b>U(θ, φ, λ)</b> can make any single-qubit gate. Real chips build everything out of a few native rotations, as you will see in module 8.</p>`,
        ['RX, RY, RZ rotate the Bloch arrow around an axis.', 'RY(θ)|0⟩ measures 1 with probability sin²(θ/2).', 'Angles are in radians: π = 180°.'],
        [T('RY(π/3): 1 a quarter of the time', 'qubits 1\nry(pi/3) 0'), T('RY(π): always 1', 'qubits 1\nry(pi) 0')],
        [Q('What does RY(π) do to |0⟩?', ['Turns it into |1⟩', 'Makes a 50/50 superposition', 'Nothing', 'Adds a phase only'], 0, 'A half turn about y moves the arrow from north to south.'),
         Q('RY(π/2) on |0⟩ gives 1 how often?', ['50%', '25%', '100%', '0%'], 0, 'sin²(π/4) = 0.5.'),
         Q('Which rotation never changes the 0/1 odds of a qubit on its own?', ['RZ', 'RX', 'RY', 'All of them do'], 0, 'RZ turns the arrow around the vertical axis, so its height stays the same.')]),
    ]),

    M('q4', '🔗', 'Entanglement', 'Two-qubit gates, Bell pairs and states that cannot be described one qubit at a time.', [
      L('q4l1', 'The CNOT gate', 7, `<p>The <b>CNOT</b> (controlled-NOT, <b>CX</b>) acts on two qubits. If the <b>control</b> is 1 it flips the <b>target</b>; if the control is 0 it does nothing.</p>
<p>On plain 0s and 1s it is just a classical gate. With q0 as the control, 00 stays 00, but 01 (q0 = 1, in Qiskit's order) becomes 11. In the Composer the control is the dot and the target the ⊕.</p>
<p>The magic starts when the control is in a superposition. Then "flip" and "don't flip" both happen in superposition, and the two qubits become linked.</p>
<p>Related gates: <b>CZ</b> flips the sign when both qubits are 1 (it is symmetric: either can be called the control), <b>SWAP</b> swaps two qubits, and the <b>Toffoli</b> (CCX) flips a target when two controls are both 1.</p>`,
        ['CX flips the target when the control is 1.', 'With a control in superposition, CX creates entanglement.', 'CZ, SWAP and CCX (Toffoli) are other multi-qubit gates.'],
        [T('Control is 1: the target flips', 'qubits 2\nx 0\ncx 0 1'), T('Toffoli: 1 AND 1', 'qubits 3\nx 0\nx 1\nccx 0 1 2')],
        [Q('CX with control q0 = 1 and target q1 = 0 gives:', ['q1 becomes 1', 'q0 becomes 0', 'Nothing changes', 'Both become 0'], 0, 'The control is 1, so the target flips.'),
         Q('What does the Toffoli (CCX) gate compute on its target?', ['The AND of the two controls (added with XOR)', 'The OR of the controls', 'A random bit', 'The NOT of the target only'], 0, 'It flips the target only when both controls are 1.'),
         Q('Which gate is symmetric in its two qubits?', ['CZ', 'CX', 'CRX', 'CH'], 0, 'CZ adds a minus sign only to |11⟩, which treats both qubits the same.')]),
      L('q4l2', 'Bell pairs', 9, `<p>H on q0 then CX from q0 to q1 makes a <b>Bell pair</b>: (|00⟩ + |11⟩)/√2. Measure it and you get 00 or 11, each half the time, and never 01 or 10.</p>
<p>Each qubit on its own looks like a fair coin. Together they always agree. This is <b>entanglement</b>: the pair has a definite joint state but neither qubit has a state of its own (look at the short Bloch arrows).</p>
<p>The agreement holds even if the qubits are carried far apart. It still cannot send a message: each side alone sees only random results, and only comparing notes later shows the link.</p>
<p>There are four Bell states. Add X or Z before the CX to make the others, such as (|01⟩ + |10⟩)/√2 where the qubits always disagree.</p>`,
        ['H then CX makes the Bell pair (|00⟩ + |11⟩)/√2.', 'Entangled qubits have correlated results but no state of their own.', 'Entanglement cannot send messages faster than light.'],
        [T('Bell pair: always agree', 'qubits 2\nh 0\ncx 0 1'), T('Bell pair: always disagree', 'qubits 2\nh 0\nx 1\ncx 0 1')],
        [Q('Measuring the Bell pair (|00⟩ + |11⟩)/√2 can give:', ['00 or 11', '01 or 10', 'Any of the four', 'Only 00'], 0, 'Only the two terms in the state can appear.'),
         Q('Why can\'t entanglement send a message?', ['Each side alone sees only random results', 'The qubits stop being entangled when moved', 'It is too slow', 'Messages need three qubits'], 0, 'The correlation is only visible when results are compared over a normal channel.'),
         Q('In the Composer, what shows that a qubit is entangled?', ['Its Bloch arrow is shorter than the sphere', 'Its gate turns red', 'Its probability is 100%', 'It cannot be measured'], 0, 'An entangled qubit alone is mixed, so its Bloch vector shrinks; for a Bell pair it shrinks to zero.')]),
      L('q4l3', 'GHZ states and phase kickback', 8, `<p>Chain more CX gates and you can entangle many qubits: H on q0, then CX 0→1 and CX 1→2 gives the <b>GHZ state</b> (|000⟩ + |111⟩)/√2. All three always agree.</p>
<p>A surprising effect hides in controlled gates: <b>phase kickback</b>. If the target is already in a state the gate only multiplies by a phase, that phase lands on the <b>control</b>. Put the target in |−⟩ (X then H): now CX adds a minus sign to the control's |1⟩ part, so the control turns from |+⟩ into |−⟩ while the target stays put.</p>
<p>Phase kickback is the engine inside Deutsch-Jozsa, Bernstein-Vazirani, Grover and Shor, which you meet next.</p>`,
        ['A GHZ state entangles many qubits so they all agree.', 'Phase kickback: a controlled gate can change the control instead of the target.', 'Kickback drives most famous quantum algorithms.'],
        [T('GHZ: three qubits that agree', 'qubits 3\nh 0\ncx 0 1\ncx 1 2'), T('Phase kickback: q0 ends as 1', 'qubits 2\nx 1\nh 1\nh 0\ncx 0 1\nh 0')],
        [Q('What does a 3-qubit GHZ state measure as?', ['000 or 111', 'Any 3-bit string', '010 or 101', 'Always 000'], 0, '(|000⟩ + |111⟩)/√2 has only those two terms.'),
         Q('In phase kickback, which qubit changes?', ['The control', 'The target', 'Neither', 'Both flip'], 0, 'The target is an eigenstate, so only a phase appears, and it attaches to the control.'),
         Q('Which target state makes CX kick back a minus sign?', ['|−⟩', '|0⟩', '|+⟩', '|1⟩'], 0, 'X|−⟩ = −|−⟩, so the minus sign kicks back.')]),
    ]),

    M('q5', '🌀', 'Interference and first algorithms', 'How cancelling amplitudes beat classical computers on oracle problems.', [
      L('q5l1', 'Interference', 8, `<p>Amplitudes add like waves. When two paths lead to the same result with the <b>same</b> sign they reinforce (<b>constructive interference</b>); with <b>opposite</b> signs they cancel (<b>destructive interference</b>).</p>
<p>H then H is the simplest example: the two ways to reach 1 cancel, so the result is always 0. Add a Z in the middle and the signs swap, so the result is always 1.</p>
<p>The recipe of almost every quantum algorithm is: <b>1.</b> spread into a superposition with H gates, <b>2.</b> mark the answers with phases, <b>3.</b> interfere again with H gates so the marked answer stands out.</p>`,
        ['Same-sign amplitudes add; opposite signs cancel.', 'Algorithm recipe: superpose, mark with phase, interfere.'],
        [T('H H: always 0', 'qubits 1\nh 0\nh 0'), T('H Z H: always 1', 'qubits 1\nh 0\nz 0\nh 0')],
        [Q('What is destructive interference?', ['Amplitudes with opposite signs cancelling', 'A measurement destroying the state', 'Noise breaking a qubit', 'Two qubits swapping'], 0, 'Opposite signs add to zero.'),
         Q('What is the usual first step of a quantum algorithm?', ['Put the qubits in superposition with H gates', 'Measure every qubit', 'Reset the qubits to 1', 'Copy the input'], 0, 'The superposition lets the oracle act on every input at once.'),
         Q('Why does H Z H give 1 when H H gives 0?', ['Z flipped a sign, so a different result reinforced', 'Z measured the qubit', 'Z made a new qubit', 'It is random'], 0, 'The phase from Z decides which path cancels.')]),
      L('q5l2', 'The Deutsch-Jozsa algorithm', 10, `<p>Someone gives you a black box (an <b>oracle</b>) computing a function f of n bits. You are promised it is either <b>constant</b> (same output for every input) or <b>balanced</b> (0 for exactly half the inputs). Which is it?</p>
<p>A classical computer may need 2ⁿ⁻¹ + 1 questions in the worst case. Deutsch-Jozsa needs <b>one</b>.</p>
<p>How: put the inputs in superposition with H, put a helper qubit in |−⟩, call the oracle once (phase kickback marks each input with (−1)^f(x)), then H the inputs again and measure. All zeros means <b>constant</b>; anything else means <b>balanced</b>.</p>
<p>The example oracle computes f(x) = x0 XOR x1 XOR x2 with three CX gates. It is balanced, so you never see 000; the inputs read 111.</p>`,
        ['The oracle is either constant or balanced.', 'Deutsch-Jozsa decides with one oracle call.', 'All-zero inputs means constant; anything else means balanced.'],
        [T('Balanced oracle: inputs read 111', 'qubits 4\nx 3\nh 0\nh 1\nh 2\nh 3\ncx 0 3\ncx 1 3\ncx 2 3\nh 0\nh 1\nh 2\nmeasure 0\nmeasure 1\nmeasure 2'), T('Constant oracle: inputs read 000', 'qubits 4\nx 3\nh 0\nh 1\nh 2\nh 3\nh 0\nh 1\nh 2\nmeasure 0\nmeasure 1\nmeasure 2')],
        [Q('How many oracle calls does Deutsch-Jozsa need?', ['One', 'n', '2ⁿ', 'Two'], 0, 'One call in superposition, thanks to phase kickback.'),
         Q('After Deutsch-Jozsa you measure the inputs as 000. The function is:', ['Constant', 'Balanced', 'Random', 'Unknown'], 0, 'All zeros means constant.'),
         Q('What is the helper qubit prepared in?', ['|−⟩', '|0⟩', '|+⟩', '|1⟩ measured'], 0, 'In |−⟩ the oracle\'s flip turns into a phase on the inputs.')]),
      L('q5l3', 'The Bernstein-Vazirani algorithm', 8, `<p>A black box hides a secret bit string s. Asked about x, it answers the parity of the bits that x and s have in common (s·x mod 2). Classically you need n questions, one per bit.</p>
<p>The quantum circuit is the same shape as Deutsch-Jozsa: H everywhere, helper in |−⟩, one oracle call, H on the inputs. The measurement reads out <b>s itself</b>, every bit at once, every time.</p>
<p>In the example the secret is 101: the oracle has a CX from q0 and from q2 into the helper. The result shows <code>0101</code>: the leftmost 0 is the unmeasured helper, then q2 q1 q0 = 101.</p>`,
        ['The oracle hides a secret string s.', 'One quantum query reveals all of s; classical needs n.', 'The circuit is H, oracle, H.'],
        [T('Secret 101 in one query', 'qubits 4\nx 3\nh 0\nh 1\nh 2\nh 3\ncx 0 3\ncx 2 3\nh 0\nh 1\nh 2\nmeasure 0\nmeasure 1\nmeasure 2')],
        [Q('How many queries does Bernstein-Vazirani need to find an n-bit secret?', ['1', 'n', '2ⁿ', 'n²'], 0, 'One query reveals all n bits.'),
         Q('In the example, where does each CX into the helper come from?', ['The qubits where the secret has a 1', 'Every qubit', 'The helper itself', 'Random qubits'], 0, 'The secret 101 has 1s at q0 and q2.'),
         Q('How many classical queries does the same problem need?', ['n, one per bit', '1', '√n', 'None'], 0, 'Each classical query reveals one bit at best.')]),
    ]),

    M('q6', '🔍', 'Grover, the QFT and Shor', 'Searching faster, the quantum Fourier transform, and why encryption experts care.', [
      L('q6l1', 'Grover\'s search', 10, `<p>Searching N unsorted items for one marked item takes about N/2 looks on average. <b>Grover's algorithm</b> needs only about <b>(π/4)·√N</b> steps: about 785 in place of 500,000 for a million items.</p>
<p>Each Grover step has two parts: the <b>oracle</b> flips the sign of the marked item, and the <b>diffuser</b> reflects every amplitude about the average. Together they pump amplitude into the marked item a little each round.</p>
<p>With 2 qubits (4 items) one step is exactly enough. The example marks 11 with a CZ, then the diffuser (H, X, CZ, X, H) brings 11 to 100%.</p>
<p>Too many rounds overshoots and the odds fall again, so the number of steps must be chosen carefully.</p>`,
        ['Grover needs about √N steps in place of N.', 'Oracle flips the sign of the answer; diffuser amplifies it.', 'For 4 items, one step finds the answer with certainty.'],
        [T('Grover finds 11', 'qubits 2\nh 0\nh 1\ncz 0 1\nh 0\nh 1\nx 0\nx 1\ncz 0 1\nx 0\nx 1\nh 0\nh 1'), T('Grover finds 01', 'qubits 2\nh 0\nh 1\nx 1\ncz 0 1\nx 1\nh 0\nh 1\nx 0\nx 1\ncz 0 1\nx 0\nx 1\nh 0\nh 1')],
        [Q('Roughly how many Grover steps search a million items?', ['About 800', 'About 500,000', 'About 20', 'One'], 0, '(π/4)·√1,000,000 ≈ 785.'),
         Q('What does the oracle do in Grover\'s algorithm?', ['Flips the sign of the marked item', 'Measures the answer', 'Copies the answer', 'Sorts the list'], 0, 'It marks with a phase; the diffuser turns that into probability.'),
         Q('What happens with too many Grover steps?', ['The chance of the right answer falls again', 'It stays at 100%', 'The circuit crashes', 'It finds every item'], 0, 'The amplitude keeps rotating and overshoots.')]),
      L('q6l2', 'The quantum Fourier transform', 10, `<p>The <b>quantum Fourier transform</b> (QFT) is the quantum version of the tool that splits a sound into its notes. It turns a number stored in the qubits into a pattern of <b>phases</b>.</p>
<p>It is built from H gates and <b>controlled phase</b> gates (CP) with angles π/2, π/4, π/8…, then a SWAP to reverse the qubit order. On n qubits it needs about n² gates, while the classical fast Fourier transform on 2ⁿ numbers needs about n·2ⁿ steps.</p>
<p>In the example the input is 5 (101). After the QFT every result is equally likely; the information is entirely in the phases. Open the amplitudes table: the phases step evenly around the circle.</p>
<p>You cannot read all those phases out directly, so the QFT is useful only inside a bigger algorithm such as Shor's.</p>`,
        ['The QFT stores a number as a pattern of phases.', 'It uses H, controlled-phase gates and swaps.', 'It is a building block, mainly for Shor\'s algorithm.'],
        [T('QFT of 5', 'qubits 3\nx 0\nx 2\nbarrier\nh 2\ncp(pi/2) 1 2\ncp(pi/4) 0 2\nh 1\ncp(pi/2) 0 1\nh 0\nswap 0 2')],
        [Q('Where does the QFT put the information?', ['In the phases', 'In the probabilities', 'In a classical register', 'Nowhere'], 0, 'After the QFT all results are equally likely; the phases carry the number.'),
         Q('Which gates make up the QFT?', ['H, controlled phase and swap', 'Only X gates', 'Measurements', 'Toffoli gates'], 0, 'H plus CP gates with halving angles, then swaps.'),
         Q('Which famous algorithm uses the QFT?', ['Shor\'s factoring algorithm', 'Grover\'s search', 'Bubble sort', 'Deutsch-Jozsa'], 0, 'Shor uses the QFT to find a period.')]),
      L('q6l3', 'Shor\'s algorithm and encryption', 9, `<p>Much of the internet's older encryption (RSA) is safe because factoring a huge number into its two primes would take classical computers longer than the age of the universe.</p>
<p><b>Shor's algorithm</b> (1994) turns factoring into finding the <b>period</b> of a repeating pattern, and finds that period with the QFT. On a large, error-corrected quantum computer it would factor RSA numbers in hours.</p>
<p>That machine does not exist yet. Published estimates for breaking 2048-bit RSA range from roughly a million to tens of millions of noisy physical qubits, far beyond today's chips. Even so, governments are already moving to <b>post-quantum cryptography</b>: new classical methods believed safe against quantum attacks, such as the NIST standards ML-KEM and ML-DSA published in 2024.</p>`,
        ['Shor\'s algorithm factors numbers by finding a period with the QFT.', 'It would break RSA on a large error-corrected machine.', 'Post-quantum cryptography is the classical defence.'],
        [T('The QFT again (Shor\'s core)', 'qubits 3\nx 0\nx 2\nbarrier\nh 2\ncp(pi/2) 1 2\ncp(pi/4) 0 2\nh 1\ncp(pi/2) 0 1\nh 0\nswap 0 2')],
        [Q('Shor\'s algorithm turns factoring into:', ['Finding the period of a repeating pattern', 'Searching a list', 'Sorting numbers', 'Measuring one qubit'], 0, 'Period finding is the quantum part; the rest is classical maths.'),
         Q('Can today\'s quantum computers break 2048-bit RSA?', ['No, they are far too small and noisy', 'Yes, in minutes', 'Yes, but only on Mondays', 'Only with Qiskit Aer'], 0, 'Estimates need about a million or more physical qubits with error correction.'),
         Q('What is post-quantum cryptography?', ['Classical encryption designed to resist quantum attacks', 'Encryption that runs on a quantum computer', 'Encryption broken by Shor', 'A type of qubit'], 0, 'It runs on normal computers; NIST published ML-KEM and ML-DSA in 2024.')]),
    ]),

    M('q7', '📡', 'Quantum communication', 'Why qubits cannot be copied, teleportation, superdense coding and quantum keys.', [
      L('q7l1', 'The no-cloning theorem', 7, `<p>You can copy a file as often as you like. You <b>cannot</b> copy an unknown qubit. This is the <b>no-cloning theorem</b>, and it follows directly from the maths of quantum mechanics.</p>
<p>A CX looks like a copier: it copies 0 and 1 onto a fresh qubit. But on a superposition it makes an entangled Bell pair, not two independent copies of |+⟩. Compare the Bloch spheres: two copies would show two full arrows along x; the Bell pair shows two empty spheres.</p>
<p>No-cloning is why quantum error correction is clever, and why quantum key distribution is secure: an eavesdropper cannot copy the qubits to read them later.</p>`,
        ['An unknown quantum state cannot be copied.', 'CX "copies" 0 and 1 but entangles superpositions.', 'No-cloning protects quantum key distribution.'],
        [T('CX on |+⟩ entangles, it does not copy', 'qubits 2\nh 0\ncx 0 1')],
        [Q('What does the no-cloning theorem say?', ['An unknown qubit state cannot be copied', 'Qubits cannot be measured', 'Two qubits cannot be entangled', 'Gates cannot be undone'], 0, 'Copying an arbitrary state is impossible.'),
         Q('What does CX do to |+⟩ and a fresh |0⟩?', ['Makes an entangled Bell pair', 'Makes two copies of |+⟩', 'Measures the first qubit', 'Nothing'], 0, 'The result is (|00⟩ + |11⟩)/√2.'),
         Q('Why does no-cloning help security?', ['An eavesdropper cannot copy qubits to read later', 'It makes qubits faster', 'It hides the keys in phases', 'It stops measurement'], 0, 'Any attempt to read them disturbs them.')]),
      L('q7l2', 'Quantum teleportation', 10, `<p><b>Teleportation</b> moves a qubit's state from Alice to Bob using a shared Bell pair and two ordinary bits. Nothing travels faster than light and no matter moves; the state is rebuilt at Bob's end and destroyed at Alice's, so no-cloning is respected.</p>
<p>Steps: <b>1.</b> Alice and Bob share a Bell pair (q1, q2). <b>2.</b> Alice entangles her message qubit q0 with q1 (CX, then H). <b>3.</b> She measures q0 and q1 and phones Bob the two bits. <b>4.</b> Bob applies X and/or Z depending on the bits.</p>
<p>The example uses the <b>deferred measurement</b> version: Bob's corrections are a CX and a CZ controlled by Alice's qubits, which has the same effect. Step through it and compare q2's Bloch sphere at the end with q0's after the first gate.</p>`,
        ['Teleportation moves a state using a Bell pair plus two classical bits.', 'It is not faster than light and does not copy the state.', 'Bob fixes the state with X and Z depending on Alice\'s bits.'],
        [T('Teleport RY(1.2)|0⟩ to q2', 'qubits 3\nry(1.2) 0\nbarrier\nh 1\ncx 1 2\nbarrier\ncx 0 1\nh 0\nbarrier\ncx 1 2\ncz 0 2')],
        [Q('What resources does teleportation need?', ['A shared Bell pair and two classical bits', 'A copy of the qubit', 'A faster-than-light link', 'Three measurements of the message'], 0, 'The Bell pair plus two bits carry the state.'),
         Q('After teleportation, what is left at Alice\'s end?', ['Nothing of the original state', 'A perfect copy', 'The same state', 'A Bell pair'], 0, 'Her measurement destroys it, so there is never a copy.'),
         Q('Why is teleportation not faster than light?', ['Bob needs Alice\'s two classical bits', 'The qubits travel slowly', 'It only works in labs', 'It is'], 0, 'Without the bits Bob\'s qubit looks random.')]),
      L('q7l3', 'Superdense coding and quantum keys', 9, `<p><b>Superdense coding</b> is teleportation backwards: with a shared Bell pair, Alice sends <b>two</b> classical bits by sending Bob just <b>one</b> qubit. She encodes 00, 01, 10 or 11 with nothing, X, Z or ZX on her half, and Bob undoes the Bell pair (CX, H) to read both bits.</p>
<p><b>Quantum key distribution</b> (the BB84 protocol, 1984) lets two people agree a secret key. Alice sends qubits in randomly chosen bases; Bob measures in random bases; they publicly compare bases (not results) and keep the matches. An eavesdropper who measures disturbs the qubits and shows up as errors.</p>
<p>QKD networks already run over fibre and satellite links in several countries.</p>`,
        ['Superdense coding: one qubit + a Bell pair carries two bits.', 'BB84 detects eavesdroppers because measuring disturbs qubits.', 'QKD is in real use over fibre and satellites.'],
        [T('Superdense coding sends 11', 'qubits 2\nh 0\ncx 0 1\nbarrier\nz 0\nx 0\nbarrier\ncx 0 1\nh 0')],
        [Q('How many classical bits does superdense coding send per qubit?', ['Two', 'One', 'Four', 'Unlimited'], 0, 'With a shared Bell pair, one qubit carries two bits.'),
         Q('How does BB84 detect an eavesdropper?', ['Measuring the qubits disturbs them and causes errors', 'The qubits refuse to be measured', 'It uses a password', 'It cannot'], 0, 'Wrong-basis measurements change the qubits.'),
         Q('In BB84, what do Alice and Bob compare publicly?', ['Which bases they used', 'The key bits themselves', 'Their passwords', 'Nothing'], 0, 'They keep only results where the bases matched.')]),
    ]),

    M('q8', '🛠', 'Real hardware with Qiskit', 'Reading Qiskit code, noise, and what a real chip actually runs.', [
      L('q8l1', 'Writing Qiskit code', 9, `<p>Every circuit you build here has a <b>🐍 Python</b> view after you run it. It is real Qiskit code you can run in any Python with <code>pip install qiskit qiskit-aer</code>:</p>
<pre class="qc-pre">from qiskit import QuantumCircuit, transpile
from qiskit_aer import AerSimulator

qc = QuantumCircuit(2, 2)      # 2 qubits, 2 classical bits
qc.h(0)
qc.cx(0, 1)
qc.measure(range(2), range(2))

sim = AerSimulator()
counts = sim.run(transpile(qc, sim), shots=1024).result().get_counts()
print(counts)                  # e.g. {'00': 515, '11': 509}</pre>
<p><b>QuantumCircuit</b> holds the gates, <b>transpile</b> prepares it for a backend, and <b>run</b> returns counts. The <b>📄 OpenQASM</b> view is the same circuit in the standard text format many tools share.</p>`,
        ['QuantumCircuit(n, n) makes n qubits and n classical bits.', 'transpile prepares a circuit for a backend; run(...).result().get_counts() gives counts.', 'OpenQASM is a shared text format for circuits.'],
        [T('A Bell pair (run it, then open 🐍 Python)', 'qubits 2\nh 0\ncx 0 1')],
        [Q('In Qiskit, what does qc.cx(0, 1) do?', ['Adds a CNOT with control 0 and target 1', 'Measures qubits 0 and 1', 'Swaps qubits 0 and 1', 'Creates two new qubits'], 0, 'The first argument is the control.'),
         Q('What does get_counts() return?', ['How many times each bit string was measured', 'The statevector', 'The circuit drawing', 'The number of gates'], 0, 'A dictionary such as {\'00\': 515, \'11\': 509}.'),
         Q('What is OpenQASM?', ['A standard text format for quantum circuits', 'A quantum chip', 'A noise model', 'A Python package for plotting'], 0, 'Most quantum tools can read and write it.')]),
      L('q8l2', 'Noise and decoherence', 9, `<p>Real qubits make mistakes. Three kinds matter most:</p><ul><li><b>Gate errors</b>: each gate is slightly off. Two-qubit gates are typically about ten times worse than one-qubit gates.</li><li><b>Decoherence</b>: a qubit relaxes from 1 to 0 over time (called T1) and loses its phase (T2), often within a fraction of a millisecond.</li><li><b>Readout errors</b>: the measurement reports the wrong bit a few percent of the time.</li></ul>
<p>The Composer's <b>noise</b> menu adds these to Qiskit Aer. Run a Bell pair with <b>Heavy noise</b>: 01 and 10 appear even though the ideal circuit never makes them.</p>
<p>Deeper circuits collect more errors, so on today's hardware short circuits win. <b>Error mitigation</b> tricks reduce the damage in software; <b>error correction</b> removes it but needs many more qubits.</p>`,
        ['Errors come from gates, decoherence (T1, T2) and readout.', 'Two-qubit gates are the noisiest.', 'Deeper circuits collect more errors.'],
        [T('GHZ on 5 qubits (try Heavy noise)', 'qubits 5\nh 0\ncx 0 1\ncx 1 2\ncx 2 3\ncx 3 4')],
        [Q('Which gates are usually the noisiest?', ['Two-qubit gates', 'Measurements of qubit 0', 'Barriers', 'Single X gates'], 0, 'Two-qubit gates need qubits to interact, which is harder to control.'),
         Q('What is T1?', ['How long a qubit takes to relax from 1 to 0', 'The name of a gate', 'The number of shots', 'A type of qubit'], 0, 'T1 is the energy relaxation time.'),
         Q('With noise, a Bell pair sometimes gives 01. Why?', ['Gate and readout errors', 'Entanglement failed on purpose', 'Qiskit rounds numbers', 'Bit order is reversed'], 0, 'Ideal Bell pairs never give 01; errors do.')]),
      L('q8l3', 'Transpiling for a real chip', 9, `<p>A chip only knows a few <b>native gates</b>. IBM-style chips use <b>rz, sx, x</b> and a two-qubit gate (cx or a close relative), and each qubit can only interact with a few <b>neighbours</b>.</p>
<p>The <b>transpiler</b> rewrites your circuit: it breaks gates such as H into rz and sx, inserts SWAPs to bring distant qubits together, and optimises away waste. The <b>🔧 Real chip</b> view after a run shows the result: how many operations and how deep the circuit becomes.</p>
<p>Try a CX between q0 and q3 on four qubits: the chip in the view wires qubits in a line, so the transpiler must add swaps, and the depth grows.</p>
<p>To run on real IBM hardware you need an IBM Quantum account and an internet connection. Moundshroud stays offline, but the Python it gives you is the starting point.</p>`,
        ['Chips have a few native gates and limited wiring.', 'The transpiler rewrites circuits into native gates and adds swaps.', 'Real hardware needs an IBM Quantum account and internet.'],
        [T('A long-range CX (see 🔧 Real chip)', 'qubits 4\nh 0\ncx 0 3')],
        [Q('What does the transpiler do?', ['Rewrites a circuit into the chip\'s native gates and wiring', 'Measures the circuit', 'Adds noise', 'Translates Qiskit into English'], 0, 'It maps and optimises for the target hardware.'),
         Q('Why might a CX between distant qubits get longer on a chip?', ['The transpiler must add SWAPs to bring them together', 'Distant qubits are slower', 'CX only works on qubit 0', 'It does not get longer'], 0, 'Limited connectivity forces extra swaps.'),
         Q('Which is a native gate on IBM-style chips?', ['sx', 'h', 'ccx', 'swap'], 0, 'Native sets are rz, sx, x plus a two-qubit gate; H is built from them.')]),
    ]),
  ] };
})();
