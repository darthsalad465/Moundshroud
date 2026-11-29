// College-course pack: Esoteric & 2D/Grid Languages Track
// (Befunge-93, Funge-98, Hexagony, Piet, Malbolge, INTERCAL, Velato)
// Every course progresses from Beginner (1) -> Intermediate (2) -> Advanced (3) with unit lecture guides,
// syntax cheat sheets, mini projects, boss challenges, and free/open-source references.
(() => {
  const L = (id, lang, lv, t, teach, ex, extra) => Object.assign({ id, lang, lv, t, teach, ex }, extra || {});
  const P = (id, lang, lv, t, teach, ex, extra) => Object.assign(L(id, lang, lv, t, teach, ex, extra), { proj: 1 });

  const meta = {
    befunge93: {
      code: 'CS 381',
      track: 'Esoteric & 2D/Grid Languages',
      hours: '15–20 hrs',
      prereq: 'Basic stack-machine or imperative programming concepts',
      summary: 'A complete course in Chris Pressey\'s Befunge-93: two-dimensional 80×25 torus execution, directional routing, stack manipulation, stringmode, 2D control flow, and self-modifying playfield memory with g and p.',
      outcomes: [
        'Trace and design 2D instruction-pointer trajectories across an 80×25 wrapping torus',
        'Manipulate the integer stack using :, \\, $, arithmetic, and comparison operators',
        'Construct 2D loops and branches with _, |, ?, and # trampoline bridges',
        'Encode ASCII output via stringmode (") and numeric/character I/O (., ,, &, ~)',
        'Write self-modifying programs and playfield-as-RAM algorithms using g and p'
      ],
      resources: [
        { name: 'Befunge-93 Specification (Cat\'s Eye Technologies)', kind: 'Official Spec', url: 'https://github.com/catseye/Befunge-93/blob/master/doc/Befunge-93.markdown' },
        { name: 'Esolangs Wiki — Befunge', kind: 'Open-Source Community Wiki', url: 'https://esolangs.org/wiki/Befunge' },
        { name: 'Befunge-93 Online Visualizer', kind: 'Interactive Reference', url: 'https://esolangs.org/wiki/Befunge#Implementations' }
      ]
    },
    funge98: {
      code: 'CS 382',
      track: 'Esoteric & 2D/Grid Languages',
      hours: '18–24 hrs',
      prereq: 'Befunge-93 (CS 381) recommended',
      summary: 'A deep dive into the Funge-98 standard: arbitrary-dimensional Funge-Space (Unefunge, Befunge-98, Trefunge), delta vectors, stack-of-stacks blocks, loadable semantic fingerprints, and concurrent IP splitting.',
      outcomes: [
        'Reason about arbitrary-dimensional unbounded Funge-Space and Lahey-space wrapping',
        'Steer instruction pointers with delta vectors, turns ([ / ]), reflection (r), and x',
        'Use Funge-98 extensions: hex digits (a–f), iterate (k), jump (j), and fetch/store (\' / s)',
        'Manage scoped stack frames with {, }, u, and storage offset vectors',
        'Load dynamic semantic fingerprints with ( and ) and spawn concurrent IPs with t'
      ],
      resources: [
        { name: 'Funge-98 Final Specification (Chris Pressey)', kind: 'Official Spec', url: 'https://github.com/catseye/Funge-98/blob/master/doc/funge98.markdown' },
        { name: 'Esolangs Wiki — Funge-98', kind: 'Open-Source Community Wiki', url: 'https://esolangs.org/wiki/Funge-98' },
        { name: 'RC/Funge-98 Fingerprint Registry', kind: 'Open-Source Reference', url: 'https://esolangs.org/wiki/Funge-98_fingerprint' }
      ]
    },
    hexagony: {
      code: 'CS 383',
      track: 'Esoteric & 2D/Grid Languages',
      hours: '16–22 hrs',
      prereq: 'Comfort with 2D grids and basic geometry',
      summary: 'A rigorous exploration of Martin Ender\'s Hexagony: regular hexagonal source layouts, six independent instruction pointers, mirror/branch reflection physics, and an infinite hexagonal edge-memory grid.',
      outcomes: [
        'Calculate hexagonal grid dimensions (3s² − 3s + 1) and trace six-way IP movement',
        'Route control flow with mirrors (/, \\, _, |), branches (<, >), and edge/corner wrapping',
        'Coordinate up to six concurrent instruction pointers using [, ], and #',
        'Navigate and manipulate the infinite hexagonal memory grid with {, }, ", \', and =',
        'Design compact hexagonal algorithms combining digit literals, arithmetic, and I/O'
      ],
      resources: [
        { name: 'Hexagony Official Repository & Spec (Martin Ender)', kind: 'Official Spec (MIT)', url: 'https://github.com/m-ender/hexagony' },
        { name: 'Esolangs Wiki — Hexagony', kind: 'Open-Source Community Wiki', url: 'https://esolangs.org/wiki/Hexagony' }
      ]
    },
    piet: {
      code: 'CS 384',
      track: 'Esoteric & 2D/Grid Languages',
      hours: '16–22 hrs',
      prereq: 'Basic stack machine concepts and color/grid intuition',
      summary: 'A full course in David Morgan-Mar\'s Piet: Mondrian-inspired image-as-code programming using 18 chromatic colors, codel blocks, Direction Pointer (DP) and Codel Chooser (CC) rules, and hue/lightness delta opcodes.',
      outcomes: [
        'Map 2D pixel art into codel blocks across Piet\'s 6-hue × 3-lightness chromatic palette',
        'Trace Direction Pointer (DP) and Codel Chooser (CC) transitions, black blocking, and white sliding',
        'Decode and encode all 17 Piet opcodes from (hue delta, lightness delta) color transitions',
        'Build stack algorithms, loops, and conditional branches with roll, pointer, and switch',
        'Architect aesthetically intentional Piet paintings that execute real programs'
      ],
      resources: [
        { name: 'Piet Official Language Specification (David Morgan-Mar)', kind: 'Official Spec', url: 'https://www.dangermouse.net/esoteric/piet.html' },
        { name: 'Esolangs Wiki — Piet', kind: 'Open-Source Community Wiki', url: 'https://esolangs.org/wiki/Piet' },
        { name: 'npiet — Open-Source Piet Interpreter & Tracer', kind: 'Open-Source Tool', url: 'https://www.bertnase.de/npiet/' }
      ]
    },
    malbolge: {
      code: 'CS 385',
      track: 'Esoteric & 2D/Grid Languages',
      hours: '20–26 hrs',
      prereq: 'Strong base-conversion and computer architecture fundamentals',
      summary: 'A cryptanalytic study of Ben Olmstead\'s Malbolge: unsigned 10-trit ternary architecture (59,049 words), registers A/C/D, trit rotation (rotr), the nonlinear crazy operation (crz), modular opcode decoding, and post-execution encryption.',
      outcomes: [
        'Convert between decimal and 10-trit unsigned base-3 ternary (0 to 59,048)',
        'Trace the fetch-decode cycle using (mem[C] + C) % 94 across Malbolge\'s 8 active opcodes',
        'Compute trit-wise crazy operations (crz) and 10-trit right rotations (rotr) by hand',
        'Analyze post-execution encryption cycles and explain why loops require cycle alignment',
        'Understand how beam search and cryptanalysis produced the first Hello World and Lisp in Malbolge'
      ],
      resources: [
        { name: 'Malbolge Official Specification (Ben Olmstead, 1998)', kind: 'Official Spec', url: 'https://lutter.cc/malbolge/specification.html' },
        { name: 'Lou Scheffer — Introduction to Malbolge Cryptanalysis', kind: 'Classic Paper', url: 'https://www.lscheffer.com/malbolge.shtml' },
        { name: 'Esolangs Wiki — Malbolge', kind: 'Open-Source Community Wiki', url: 'https://esolangs.org/wiki/Malbolge' }
      ]
    },
    intercal: {
      code: 'CS 386',
      track: 'Esoteric & 2D/Grid Languages',
      hours: '15–20 hrs',
      prereq: 'Basic bitwise logic and imperative programming',
      summary: 'A scholarly tour of the first esoteric language (Woods & Lyon, 1972): mandatory compiler politeness ratios, COME FROM control flow, 16-bit spots and 32-bit two-spots, mingle/select bitwise algebra, ABSTAIN/REINSTATE, and Roman numeral I/O.',
      outcomes: [
        'Write syntactically polite INTERCAL programs satisfying the 1/5 to 1/3 PLEASE ratio',
        'Declare and manipulate 16-bit spots (.1), 32-bit two-spots (:1), and arrays (,1 and ;1)',
        'Compute bit-level expressions with mingle ($), select (~), and unary &, V, ?',
        'Control execution with COME FROM, NEXT, RESUME, FORGET, ABSTAIN, and REINSTATE',
        'Decode INTERCAL\'s Roman numeral output and C-INTERCAL\'s Turing Text Model'
      ],
      resources: [
        { name: 'The INTERCAL Programming Language Revised Reference Manual', kind: 'Official Classic Manual', url: 'http://www.catb.org/~esr/intercal/' },
        { name: 'Esolangs Wiki — INTERCAL', kind: 'Open-Source Community Wiki', url: 'https://esolangs.org/wiki/INTERCAL' }
      ]
    },
    velato: {
      code: 'CS 387',
      track: 'Esoteric & 2D/Grid Languages',
      hours: '15–20 hrs',
      prereq: 'Basic programming; basic familiarity with musical intervals helpful',
      summary: 'A dual-discipline course in Daniel Temkin\'s Velato: encoding imperative programs as MIDI scores where harmonic intervals from a dynamic command root note dictate commands, types, expressions, and control flow.',
      outcomes: [
        'Decode MIDI pitch-class intervals relative to Velato\'s dynamic command root note',
        'Map harmonic intervals (m2 through m7) to Change Root, Let, While, Declare, If, Else, Print',
        'Construct variable names, typed literals, and prefix arithmetic expressions from note sequences',
        'Design loops and conditionals that double as coherent jazz or classical musical phrases',
        'Use root-note modulations and rhythmic freedom to compose artistic musical polyglots'
      ],
      resources: [
        { name: 'Velato Official Language Specification (Daniel Temkin)', kind: 'Official Spec', url: 'https://velato.net/' },
        { name: 'Esolangs Wiki — Velato', kind: 'Open-Source Community Wiki', url: 'https://esolangs.org/wiki/Velato' },
        { name: 'Velato Compiler Source (GitHub)', kind: 'Open-Source Compiler', url: 'https://github.com/rottytooth/Velato' }
      ]
    }
  };

  const units = {
    befunge93: [
      ['2D Playfield, Arrows & Torus Wrapping', '80x25 torus grid; > < ^ v arrows; @ halt; space NOP; wrap-around', 'bg1 bg2 bg3 bg4 bg5', {
        overview: 'Befunge-93 programs live on a fixed 80-column by 25-row toroidal grid. The Instruction Pointer (IP) begins at (0, 0) heading right and wraps seamlessly from the right edge to the left edge and bottom to top.',
        syntax: '> v\n^ <  (infinite clockwise loop)\n@    (halt program immediately)',
        pitfalls: 'Forgetting `@` causes the IP to wrap around the 80×25 torus forever in an infinite loop.'
      }],
      ['Digits, Arithmetic & Stack Discipline', '0-9 literals; + - * / %; ! and `; stack ops : \\ $', 'bg6 bg7 bg8 bg9 bgP1', {
        overview: 'Befunge-93 is a stack machine. Single digits `0`–`9` push their numeric value onto the stack. Binary operators pop `a` (top) then `b` (second) and compute `b op a` — order matters for `-`, `/`, `%`, and `` ` ``!',
        syntax: '52- .@   // pushes 5, pushes 2, computes 5-2=3, prints 3\n: dup   \\ swap   $ drop',
        pitfalls: 'Popping from an empty stack in Befunge-93 does NOT crash — it silently returns `0`.'
      }],
      ['Conditionals, Randomness & Bridges', '_ horizontal if; | vertical if; ? random; # bridge; 2D loops', 'bg10 bg11 bg12 bg13 bg14', {
        overview: 'Branching in 2D redirects the IP instead of jumping to labels. `_` pops a value and sends the IP right if 0 or left if nonzero; `|` sends the IP down if 0 or up if nonzero. `#` skips the next cell like a bridge.',
        syntax: '>_@  (if top==0 go right to @, else go left)\n#1   (skips pushing 1)',
        pitfalls: 'Remember the polarity: `0` goes RIGHT (`_`) or DOWN (`|`), while nonzero goes LEFT (`_`) or UP (`|`).'
      }],
      ['Stringmode & Character/Numeric I/O', '" stringmode; . int out; , char out; & int in; ~ char in', 'bg15 bg16 bg17 bg18 bgP2', {
        overview: 'Toggling `"` enters stringmode, pushing the ASCII code of every cell encountered until the next `"`. Because the stack is LIFO, strings are typically written backwards in source so they pop forwards!',
        syntax: '"!iH",,,@   // pushes !, i, H -> pops H, i, !\n. print int   , print char   & read int   ~ read char',
        pitfalls: 'In stringmode, arrows like `>` and `@` are pushed as ASCII characters rather than executed — never forget the closing `"`!'
      }],
      ['Self-Modification with g and p', '(x,y) coordinates; g get cell; p put cell; playfield as RAM', 'bg19 bg20 bg21 bg22 bg23', {
        overview: 'Befunge-93 has no named variables — the 80×25 grid itself is readable and writable memory. `g` pops `y` then `x` and pushes the ASCII value at `(x, y)`. `p` pops `y`, `x`, and `v`, writing `v` into `(x, y)`.',
        syntax: '00g      // push ASCII value of cell (0, 0)\n65 0 0 p // write \'A\' (65) into cell (0, 0)',
        pitfalls: '`g` and `p` pop `y` FIRST (top of stack) and `x` SECOND — push `x` before `y`!'
      }],
      ['Quines, Routing & Befunge-93 Theory', 'bounded 80x25 state; shared tracks; compact quines; debugging 2D flow', 'bg24 bg25 bg26 bg27 bgP3', {
        overview: 'Because Befunge-93 restricts the playfield to 80×25 cells (while keeping an unbounded stack), its Turing-completeness is subtle. Advanced Befunge relies on bidirectional shared tracks, self-reading quines, and dynamic `p`-patched routers.',
        syntax: '01->1# +# :# 0# g# ,# :# 5# 8# *# 4# +# -# _@  (classic quine pattern)',
        pitfalls: 'Overwriting a cell on your own active path with `p` changes what executes on the next pass — powerful when intentional, chaotic when accidental.'
      }]
    ],
    funge98: [
      ['Arbitrary Dimensions & Unbounded Funge-Space', 'Unefunge 1D; Befunge-98 2D; Trefunge 3D; negative coords; Lahey-space', 'fg1 fg2 fg3 fg4 fg5', {
        overview: 'Funge-98 generalizes Befunge-93 into any number of dimensions (`d`): Unefunge (1D), Befunge-98 (2D), Trefunge (3D), and beyond. Funge-Space is unbounded in both positive and negative directions and wraps using Lahey-space back-projection.',
        syntax: '> 1 2 + . @    (2D Befunge-98)\nh / l          (3D Trefunge z-axis arrows)',
        pitfalls: 'In Funge-98, unknown instructions reflect the IP (`r`) instead of being silently ignored.'
      }],
      ['Delta Vectors, Turning & Reflection', 'delta vector (dx,dy); [ turn left; ] turn right; r reflect; x absolute delta', 'fg6 fg7 fg8 fg9 fgP1', {
        overview: 'Instead of just 4 cardinal directions, a Funge-98 IP carries an arbitrary integer delta vector `(dx, dy)`. You can rotate 90° with `[` and `]`, reverse with `r`, or jump diagonally with `x` (which pops `dy` then `dx`).',
        syntax: '1 1 x   // move diagonally (+1, +1) each tick!\nr       // negate delta vector: (dx, dy) -> (-dx, -dy)',
        pitfalls: 'Setting delta to `(0, 0)` with `0 0 x` freezes the IP on the `x` cell forever — an instant infinite loop!'
      }],
      ['Extended Stack, Hex & Iteration', 'a-f hex digits; \' fetch char; s store char; k iterate; j jump; n clear', 'fg10 fg11 fg12 fg13 fg14', {
        overview: 'Funge-98 adds compact primitives: `a`–`f` push 10–15, `\'` pushes the next cell\'s ASCII value and skips it, `s` writes the top of stack to the next cell, `k` repeats the next instruction `n` times, `j` jumps `n` cells forward (or backward if negative), and `n` clears the stack.',
        syntax: '\'A,     // pushes 65 and prints A without stringmode\n3k:     // duplicates top of stack 3 times',
        pitfalls: '`0k` does NOT execute the next instruction once — it executes it ZERO times and skips over it!'
      }],
      ['Stack-of-Stacks & Storage Offset', '{ begin block; } end block; u stack under stack; storage offset vector', 'fg15 fg16 fg17 fg18 fgP2', {
        overview: 'Funge-98 replaces the single stack with a stack of stacks (TOSS = Top Of Stack Stack, SOSS = Second On Stack Stack). `{` pushes a new stack frame and updates the storage offset so `g`/`p` work relative to the block!',
        syntax: '2{ ... 1}   // move 2 items into new TOSS, return 1 item on exit\nu           // transfer n items between SOSS and TOSS',
        pitfalls: '`g` and `p` in Funge-98 address `(x + ox, y + oy)` where `(ox, oy)` is the current storage offset saved by `{`.'
      }],
      ['Fingerprints & Semantic Extensions', '( load fingerprint; ) unload; 4-byte base-256 ID; ROMA/NULL/MODE/ORTH', 'fg19 fg20 fg21 fg22 fg23', {
        overview: 'Fingerprints are dynamically loadable libraries that temporarily bind uppercase letters `A`–`Z` to custom opcodes. `(` pops a count `n` and `n` characters, computes a base-256 fingerprint ID, and pushes its semantics onto the A–Z stack.',
        syntax: '"AMOR"4( X . )@   // loads ROMA fingerprint, X pushes 10, prints 10',
        pitfalls: 'If an interpreter does not support the requested fingerprint, `(` acts as `r` (reflects the IP!) — programs can detect missing extensions by placing fallback code behind `(`.'
      }],
      ['Concurrency, System Info & Metaprogramming', 't split IP; q quit exit code; y sysinfo; = system exec; i/o file I/O', 'fg24 fg25 fg26 fg27 fgP3', {
        overview: 'Concurrent Funge-98 lets a single IP fork into two independent threads with `t`: the child gets a reversed delta vector and a cloned stack, running in lockstep ticks with the parent. `y` inspects interpreter capabilities, time, and stack sizes.',
        syntax: 't   // parent continues forward, child spawns moving in -delta\n0q  // terminate entire program with exit code 0',
        pitfalls: '`@` only terminates the *current* IP in Concurrent Funge-98 — use `q` to halt all running threads immediately.'
      }]
    ],
    hexagony: [
      ['Hexagonal Grid Layout & Six Directions', 'side length s; 3s^2-3s+1 cells; 6 directions; . NOP; @ halt', 'hx1 hx2 hx3 hx4 hx5', {
        overview: 'Hexagony arranges source code into the smallest regular hexagon that fits all non-whitespace characters, padding empty trailing slots with `.` (NOP). An IP starts at the top-left corner heading East and can travel in 6 hexagonal directions.',
        syntax: '  a b     (side s=2 -> 7 cells)\n c d e\n  f g',
        pitfalls: 'Adding even one extra character past `3s² − 3s + 1` increases the hexagon side length `s` by 1, shifting every subsequent row!'
      }],
      ['Mirrors, Branches & Corner Wrapping', '/ \\ _ | mirrors; < > branches; edge and corner wrapping', 'hx6 hx7 hx8 hx9 hxP1', {
        overview: 'Four static mirrors (`/`, `\\`, `_`, `|`) reflect the IP deterministically along the 6 hexagonal axes. Two conditional branches (`<` and `>`) inspect the current memory edge: positive turns one way, zero or negative turns the other.',
        syntax: '_  horizontal mirror (flips N/S component)\n|  vertical mirror (flips E/W component)\n>  branch when heading E: mem > 0 -> SE, mem <= 0 -> NE',
        pitfalls: 'Leaving a hexagon edge wraps to the opposite edge — EXCEPT at the 6 corners, where wrapping depends on whether the current memory value is positive (> 0) or non-positive (<= 0)!'
      }],
      ['Six Instruction Pointers & Switching', '6 corner IPs; [ prev IP; ] next IP; # switch by mem % 6', 'hx10 hx11 hx12 hx13 hx14', {
        overview: 'Hexagony maintains 6 independent Instruction Pointers (numbered 0–5), initialized at the 6 corners pointing clockwise along the perimeter. Only one IP executes at a time; `[`, `]`, and `#` hand control to another IP.',
        syntax: ']   // switch to IP (active + 1) % 6\n[   // switch to IP (active + 5) % 6\n#   // switch to IP (mem % 6)',
        pitfalls: 'Switching IPs saves the old IP\'s position and direction right after the switch command — it does NOT reset it to its starting corner.'
      }],
      ['Hexagonal Memory Grid & MP Navigation', 'infinite hex memory edges; MP direction; { } " \' = movement', 'hx15 hx16 hx17 hx18 hxP2', {
        overview: 'Hexagony stores arbitrary-precision signed integers on the *edges* of an infinite hexagonal tiling. A Memory Pointer (MP) sits on an edge pointing toward one of its two vertices and moves left (`{`), right (`}`), backward-left (`"`), backward-right (`\'`), or flips 180° (`=`).',
        syntax: '{  move MP forward-left\n}  move MP forward-right\n=  reverse MP direction on current edge',
        pitfalls: 'The memory grid is made of *edges*, not faces — moving `{` three times does NOT return to your starting edge; it takes 6 left turns to trace a full hexagonal face!'
      }],
      ['Arithmetic, Digits & Memory Operations', '0-9 append digit; + - * : %; ~ negate; ( ) dec/inc; & copy; ^ v', 'hx19 hx20 hx21 hx22 hx23', {
        overview: 'Digits `0`–`9` multiply the current memory edge by 10 and add (or subtract if negative) the digit. Binary operators (`+`, `-`, `*`, `:`, `%`) read the two edges directly ahead-left and ahead-right of the MP and write the result to the current edge!',
        syntax: '42   // sets 0 -> 4 -> 42\n+    // current = left_neighbor + right_neighbor\n:    // integer division (left / right)',
        pitfalls: 'In Hexagony, `/` is a MIRROR — integer division is `:` (colon)!'
      }],
      ['I/O, Compact Golfing & Layout Engineering', '? read int; , read byte; ! print int; ; print byte; $ jump over', 'hx24 hx25 hx26 hx27 hxP3', {
        overview: 'Hexagony provides integer I/O (`?` read, `!` print) and single-byte I/O (`,` read, `;` print). `$` jumps over the next grid cell (like Befunge\'s `#`), allowing tightly packed overlapping paths inside small hexagons.',
        syntax: '?!@   // read integer, print it back, halt\n$     // skip the very next instruction cell',
        pitfalls: 'Remember that `?` reads a signed decimal integer and leaves 0 on EOF, whereas `,` reads one raw byte and leaves -1 on EOF.'
      }]
    ],
    piet: [
      ['Mondrian Canvas, Codels & Color Palette', 'codels vs pixels; 4-connected blocks; 18 chromatic colors; white & black', 'pi1 pi2 pi3 pi4 pi5', {
        overview: 'Piet programs are bitmap images divided into square units called codels. Adjacent codels of the same color form a color block whose area (codel count) acts as a numeric value. Piet uses 18 chromatic colors (6 hues × 3 lightnesses) plus white and black.',
        syntax: 'Hue cycle:       Red -> Yellow -> Green -> Cyan -> Blue -> Magenta -> Red\nLightness cycle: Light -> Normal -> Dark -> Light',
        pitfalls: 'Two codels touching only diagonally are NOT in the same color block — Piet uses strict 4-way (orthogonal) adjacency.'
      }],
      ['Direction Pointer (DP) & Codel Chooser (CC)', 'DP right/down/left/up; CC left/right; black blocking; 8-try halt', 'pi6 pi7 pi8 pi9 piP1', {
        overview: 'Execution moves from block to block using a Direction Pointer (DP, starts Right) and a Codel Chooser (CC, starts Left). The interpreter finds the edge furthest in DP, picks the codel furthest in CC along that edge, and steps into the adjacent block.',
        syntax: 'Blocked by black/edge?\n  1. Toggle CC (Left <-> Right)\n  2. Still blocked? Rotate DP 90° clockwise\n  3. Repeat up to 8 total attempts -> else HALT',
        pitfalls: 'The CC is relative to the DP\'s facing direction! When DP points Down, CC=Left points to the image\'s *right*.'
      }],
      ['Hue & Lightness Delta Opcodes', '(hue delta, lightness delta) table; push/pop; add/sub/mul/div/mod; not/greater', 'pi10 pi11 pi12 pi13 pi14', {
        overview: 'Every transition between two chromatic blocks executes one opcode determined solely by `(hue_change, lightness_change)` modulo (6, 3). For example, same hue + 1 step darker `(0, 1)` executes `push`, pushing the *previous* block\'s codel count!',
        syntax: '(0,1) push   (0,2) pop\n(1,0) add    (1,1) sub    (1,2) mul\n(2,0) div    (2,1) mod    (2,2) not\n(3,0) greater (3,1) pointer (3,2) switch',
        pitfalls: '`push` pushes the size of the block you just EXITED, not the block you entered!'
      }],
      ['Stack Manipulation, Roll & Control Flow', 'duplicate; roll (depth, rolls); pointer; switch; white sliding', 'pi15 pi16 pi17 pi18 piP2', {
        overview: 'Piet controls loops and branches by rotating the DP (`pointer`, delta 3,1) or toggling the CC (`switch`, delta 3,2) based on values popped from the stack. White blocks act as frictionless ice: the IP slides straight across them without executing any opcode.',
        syntax: '(4,0) duplicate   (4,1) roll\nroll pops #rolls (top), then depth (second) and buries top depth items',
        pitfalls: 'Passing through white into a new chromatic block executes NO command — white erases the color delta between blocks.'
      }],
      ['Input, Output & Multi-Block Layouts', 'in(num) (4,2); in(char) (5,0); out(num) (5,1); out(char) (5,2); ASCII art encoding', 'pi19 pi20 pi21 pi22 pi23', {
        overview: 'I/O lives in the final two hue deltas: `(4,2)` reads a number, `(5,0)` reads a character, `(5,1)` prints a number, and `(5,2)` prints a character. Large ASCII values like 72 (`H`) are usually factored (e.g., 8 × 9) rather than drawing a 72-codel blob.',
        syntax: '(4,2) in(number)   (5,0) in(char)\n(5,1) out(number)  (5,2) out(char)',
        pitfalls: 'If an arithmetic or I/O command is attempted with insufficient stack items, Piet ignores the command and continues executing.'
      }],
      ['Image-as-Code & Aesthetic Engineering', 'codel scaling; white corridors; black walls; artistic paintings; debugging', 'pi24 pi25 pi26 pi27 piP3', {
        overview: 'Because codels can be any uniform N×N pixel size and non-reachable regions are ignored, programmers embed Piet logic inside portraits, logos, and Mondrian canvases using black borders to isolate decorative regions from active code paths.',
        syntax: 'Active code = connected path from (0,0)\nDecorative art = sealed behind black (0x000000) walls',
        pitfalls: 'Saving a Piet program as JPEG destroys exact RGB palette values via lossy compression — always use PNG, GIF, or PPM!'
      }]
    ],
    malbolge: [
      ['Origins, Base-3 Ternary & Memory Space', 'Ben Olmstead 1998; 10-trit unsigned ternary; 59049 cells; crz memory fill', 'mb1 mb2 mb3 mb4 mb5', {
        overview: 'Created by Ben Olmstead in 1998 and named after Dante\'s eighth circle of Hell, Malbolge runs on an unsigned 10-trit ternary machine with 3¹⁰ = 59,049 memory cells. Remaining memory after the loaded source is auto-filled via `mem[i] = crz(mem[i-1], mem[i-2])`.',
        syntax: '3^10 = 59,049 words (0 .. 59,048)\nEach word holds 10 trits (base-3 digits: 0, 1, 2)',
        pitfalls: 'Malbolge uses UNSIGNED ternary (trits 0, 1, 2), NOT balanced ternary (-1, 0, +1)!'
      }],
      ['The Three Registers & Fetch-Decode Cycle', 'A, C, D registers; (mem[C] + C) % 94 decoding; 8 active opcodes; NOP', 'mb6 mb7 mb8 mb9 mbP1', {
        overview: 'Malbolge has only three 10-trit registers — `A` (accumulator), `C` (code pointer), and `D` (data pointer) — all starting at 0. Each step decodes `(mem[C] + C) % 94`: only 8 values (`4, 5, 23, 39, 40, 62, 68, 81`) are meaningful; all others are NOP.',
        syntax: '4: jump (C=mem[D])   5: out(A%256)   23: A=in()\n39: rotr(mem[D])     40: D=mem[D]    62: crz(A,mem[D])\n68: NOP              81: HALT',
        pitfalls: 'Because `C` is added to `mem[C]` before `% 94`, moving the exact same instruction one cell to the right changes what opcode it executes!'
      }],
      ['Trit Rotation (rotr) & The Crazy Operation (crz)', 'rotr opcode 39; crz opcode 62; 3x3 trit truth table; D=mem[D]', 'mb10 mb11 mb12 mb13 mb14', {
        overview: 'Malbolge has NO addition, subtraction, or multiplication. Its only data-modifying operations are `rotr` (rotate 10 trits right by 1, moving the least-significant trit to the 3⁹ place) and `crz` (a deliberately asymmetric trit-wise operation).',
        syntax: 'crz(a, d) per trit:\n  a\\d | 0 1 2\n  ----+------\n   0  | 1 1 2\n   1  | 0 0 2\n   2  | 0 2 1',
        pitfalls: '`crz(a, d)` is NOT commutative — `crz(0, 1) = 1`, whereas `crz(1, 0) = 0`!'
      }],
      ['Control Flow, I/O & Post-Execution Encryption', 'jump C=mem[D]; I/O opcodes 5 and 23; halt 81; xlat2 encryption table', 'mb15 mb16 mb17 mb18 mbP2', {
        overview: 'Immediately after executing the instruction at `C`, Malbolge encrypts `mem[C]` in-place by mapping `mem[C] % 94` through a fixed 94-character substitution table, and then increments both `C` and `D` modulo 59,049.',
        syntax: '1. Decode (mem[C] + C) % 94 and execute\n2. Encrypt mem[C] = xlat2[mem[C] % 94]\n3. C = (C + 1) % 59049; D = (D + 1) % 59049',
        pitfalls: 'Jumping with opcode `4` sets `C = mem[D]`, and THEN `C` is incremented by 1 at the end of the cycle — so you actually land at `mem[D] + 1`!'
      }],
      ['Encryption Cycles & Loop Construction', 'xlat2 permutation cycles; cycle-aligned loops; Lou Scheffer cryptanalysis', 'mb19 mb20 mb21 mb22 mb23', {
        overview: 'In 2000, Lou Scheffer proved Malbolge was crackable by decomposing the 94-character encryption table into disjoint permutation cycles. If a loop body uses only characters from small cycles (like length 2 or 4), repeating the loop restores the original instructions!',
        syntax: 'Cycle example: char -> xlat2(char) -> ... -> char\nShort cycles (period 2 or 4) make self-restoring loops possible',
        pitfalls: 'A single instruction outside a compatible cycle mutates into garbage on the second pass and derails the entire loop.'
      }],
      ['Automated Search, Hello World & Malbolge Unshackled', 'Andrew Cooke 2000 beam search; Malbolge Lisp; finite-state vs Unshackled', 'mb24 mb25 mb26 mb27 mbP3', {
        overview: 'It took two full years after Malbolge\'s release for Andrew Cooke to produce the first Hello World using a Lisp beam-search program. Later researchers built a full Lisp interpreter in Malbolge and defined Malbolge Unshackled to remove the 59,049-cell finite-memory bound.',
        syntax: 'Hello World (2000): generated via heuristic beam search\nMalbolge Unshackled: unbounded trit width -> Turing complete',
        pitfalls: 'Standard Malbolge has strictly finite memory (59,049 cells of 10 trits), making it technically a Linear Bounded Automaton rather than strictly Turing complete.'
      }]
    ],
    intercal: [
      ['Parody Origins, Politeness & Statement Labels', 'Woods & Lyon 1972; DO/PLEASE ratio; (n) labels; DO NOT', 'ic1 ic2 ic3 ic4 ic5', {
        overview: 'Designed in 1972 as a parody of Fortran, COBOL, and assembly, INTERCAL ("Compiler Language With No Pronounceable Acronym") requires every statement to start with `DO`, `PLEASE`, or `PLEASE DO` — and rejects programs that are either too rude or too polite.',
        syntax: '(1) PLEASE DO .1 <- #5\n    DO READ OUT .1\n    PLEASE GIVE UP',
        pitfalls: 'For programs of 5+ statements, `PLEASE` must appear on at least 1/5 (20%) and at most 1/3 (33.3%) of statements, or the compiler throws an error!'
      }],
      ['Spots, Two-Spots, Tails & Hybrids', '.1 16-bit spot; :1 32-bit two-spot; ,1 and ;1 arrays; #n mesh; <- gets', 'ic6 ic7 ic8 ic9 icP1', {
        overview: 'INTERCAL has no named variables — only numbered containers prefixed by punctuation: `.1` (16-bit spot), `:1` (32-bit two-spot), `,1` (16-bit tail array), and `;1` (32-bit hybrid array). Constants use `#` (mesh), and assignment uses `<-` (gets).',
        syntax: 'DO .1 <- #42      // 16-bit spot .1 = 42\nDO :1 <- #65535   // 32-bit two-spot :1 = 65535',
        pitfalls: 'Mesh constants `#n` can only hold 16-bit values (0 to 65,535). Larger 32-bit values must be built by mingling two 16-bit values!'
      }],
      ['Mingle, Select & Unary Bitwise Operators', '$ mingle; ~ select; unary & V ?; sparks \' and rabbit ears "', 'ic10 ic11 ic12 ic13 ic14', {
        overview: 'INTERCAL intentionally omits `+`, `-`, `*`, and `/`. Its only two binary operators are `$` (mingle: interleaves bits of two 16-bit values into a 32-bit result) and `~` (select: extracts bits where the right operand has 1s and packs them right).',
        syntax: 'DO :1 <- #1$#0     // interleaves bits -> 2\nDO .2 <- .1~#255   // low 8 bits of .1\nDO .3 <- .&1       // unary AND on adjacent bits of .1',
        pitfalls: 'Unary operators (`&`, `V`, `?`) go BETWEEN the type symbol and the number (`.&1`, `V` is `.V1`), NOT before `.1`!'
      }],
      ['COME FROM, NEXT & Control Flow', 'COME FROM (n); NEXT; RESUME; FORGET; 80-deep nexting stack', 'ic15 ic16 ic17 ic18 icP2', {
        overview: 'Rejecting `GOTO` as too mainstream, INTERCAL introduced `COME FROM (label)`: whenever execution finishes the statement labeled `(label)`, it silently teleports to the `COME FROM`! Subroutines use `NEXT` (push return point) and `RESUME` (pop N frames and return).',
        syntax: '(10) DO .1 <- #1\n     DO COME FROM (10)  // jumps here right after (10)!',
        pitfalls: '`DO RESUME #0` causes an error, and overflowing the 79-entry `NEXT` stack crashes with E123 (PROGRAM HAS DISAPPEARED INTO THE BLACK LAGOON).'
      }],
      ['ABSTAIN, REINSTATE, STASH & RETRIEVE', 'ABSTAIN FROM label/gerund; REINSTATE; IGNORE/REMEMBER; STASH/RETRIEVE; GIVE UP', 'ic19 ic20 ic21 ic22 ic23', {
        overview: 'INTERCAL lets you dynamically disable lines or entire classes of statements with `ABSTAIN FROM` and re-enable them with `REINSTATE`. Variables can be frozen with `IGNORE`/`REMEMBER` or pushed onto per-variable stacks with `STASH`/`RETRIEVE`.',
        syntax: 'DO ABSTAIN FROM (10)\nDO ABSTAIN FROM CALCULATING\nDO STASH .1 + :2\nDO RETRIEVE .1',
        pitfalls: '`DO ABSTAIN FROM REINSTATING` permanently prevents you from reinstating anything — unless you reinstate the abstain statement itself!'
      }],
      ['Roman Numeral I/O, Turing Tape & C-INTERCAL', 'WRITE IN English digits; READ OUT Roman numerals; Turing Text Model; syslib.i', 'ic24 ic25 ic26 ic27 icP3', {
        overview: 'Standard INTERCAL reads numbers spelled out in English words (`WRITE IN`, e.g., `ONE TWO THREE`) and prints numbers in extended Roman numerals (`READ OUT`, with overlines for ×1000). C-INTERCAL adds binary byte I/O via the Turing Text Model.',
        syntax: 'DO WRITE IN .1    // input: FOUR TWO -> .1 = 42\nDO READ OUT .1    // output: XLII',
        pitfalls: '`READ OUT` prints `0` as a blank overline/nothing rather than `0`, because ancient Roman numerals had no zero.'
      }]
    ],
    velato: [
      ['MIDI as Source Code & Command Root Notes', '.mid files; 12-tone chromatic scale; command root note; ignoring rhythm', 've1 ve2 ve3 ve4 ve5', {
        overview: 'Created by Daniel Temkin in 2009, Velato compiles standard MIDI files into executable programs. The very first note establishes the **command root note**; rhythm, tempo, dynamics, and instrument timbre are completely ignored by the compiler.',
        syntax: 'First note = Command Root (e.g., C4)\nIntervals measured in semitones mod 12 above Command Root',
        pitfalls: 'Octave does not matter for Velato pitch classes — C3, C4, and C5 are all pitch class C!'
      }],
      ['Harmonic Intervals & Core Commands', 'm2 Change Root; m3 Let; M3 While; P4 End While; d5 Declare; P5 If; m6 Else; M6 Print; m7 End If', 've6 ve7 ve8 ve9 veP1', {
        overview: 'Each top-level command is chosen by the chromatic interval from the current command root note: minor 2nd (1) changes the root, minor 3rd (3) is `Let`, major 3rd (4) is `While`, perfect 5th (7) is `If`, and major 6th (9) is `Print`.',
        syntax: 'Root=C:\n  C# (1) Change Root   Eb (3) Let       E  (4) While\n  F  (5) End While     F# (6) Declare   G  (7) If\n  Ab (8) Else          A  (9) Print     Bb (10) End If',
        pitfalls: 'Forgetting to update your mental interval table after a Change Root (`m2`) note causes every subsequent command to decode to the wrong opcode!'
      }],
      ['Variables, Types & Literal Notes', 'variable note sequences; Int/Double/Char/String; interval literals; pitch classes', 've10 ve11 ve12 ve13 ve14', {
        overview: 'Variables in Velato are named by sequences of notes, declared with `Declare` (tritone / 6 semitones) followed by a type interval (`Int`, `Double`, `Char`, `String`). Literal values are likewise encoded as sequences of harmonic intervals.',
        syntax: 'Declare (6) -> Type interval -> Variable note(s)\nLet (3) -> Variable -> Expression notes',
        pitfalls: 'In MIDI chords (simultaneous notes), Velato orders notes from lowest pitch to highest pitch at the same timestamp.'
      }],
      ['Expressions, Arithmetic & Comparisons', 'prefix expressions; + - * / %; comparisons; boolean logic', 've15 ve16 ve17 ve18 veP2', {
        overview: 'Velato expressions use prefix (Polish) notation encoded as intervals from the command root. An operator interval (such as `+`, `-`, `*`, `=`, `>`) is followed immediately by its left and right operand expressions.',
        syntax: 'Let x = (+ 2 3)\n  [m3 Let] [var x] [expr +] [lit 2] [lit 3]',
        pitfalls: 'Missing an operand in a prefix expression causes the compiler to swallow the next command\'s starting note as an argument!'
      }],
      ['Control Flow, Loops & Musical Structure', 'While/End While refrains; If/Else/End If; chord arpeggiation; clean phrasing', 've19 ve20 ve21 ve22 ve23', {
        overview: 'Loops (`While` / `End While`) and conditionals (`If` / `Else` / `End If`) naturally map to repeating musical motifs and contrasting B-sections. Composers shape melody by choosing octaves, note durations, and rests freely without altering program semantics.',
        syntax: 'M3 (While) [cond] ... P4 (End While)\nP5 (If) [cond] ... m6 (Else) ... m7 (End If)',
        pitfalls: 'Every `While` must be closed by `End While` (P4) and every `If` by `End If` (m7) — mismatched blocks fail compilation.'
      }],
      ['Jazz & Classical Composition Patterns', 'why Velato sounds jazzy; key modulations; accompaniment tracks; musical polyglots', 've24 ve25 ve26 ve27 veP3', {
        overview: 'Because Velato\'s most frequent commands sit on 3rds, 5ths, 6ths, and 7ths, raw Velato programs naturally evoke jazz harmony. By inserting `Change Root` (m2) notes to modulate keys and adding rhythm or non-compiled accompaniment tracks, programmers compose genuine concert pieces that execute code.',
        syntax: 'Key modulation: [m2 Change Root] + [New Root Note]\nRhythm, velocity, rests & octaves = 100% artistic freedom',
        pitfalls: 'Adding extra decorative notes to the *active* MIDI track changes the program — decorative harmony must live on uncompiled tracks or be woven into valid expressions.'
      }]
    ]
  };

  const lessons = [
    /* ==================== BEFUNGE-93 (27 new + 3 existing = 30) ==================== */
    L('bg4', 'befunge93', 1, 'The 80x25 torus grid', 'Befunge-93 runs on a fixed 80-column by 25-row torus. When the Instruction Pointer (IP) moves past column 79 going right, it wraps around to column 0 on the same row.', {
      k: 'choice', q: 'In Befunge-93, what happens if the IP moves right past column 79?', opts: ['It crashes with an out-of-bounds error', 'It wraps around to column 0 on the same row', 'It bounces backward going left', 'It halts the program'], a: 1
    }, { deep: 'A torus connects the left/right edges AND the top/bottom edges, just like the classic arcade game Asteroids.' }),
    L('bg5', 'befunge93', 1, 'Steering with arrows & space NOP', 'The four arrow instructions `>`, `<`, `^`, and `v` change the IP\'s direction. Spaces (` `) do nothing (NOP) and let the IP glide smoothly across empty cells.', {
      k: 'blank', code: '> v\n  ___\n  @', ans: [['v']], hint: 'The IP starts going right, turns down at v, and needs to keep heading down to @.'
    }),
    L('bg6', 'befunge93', 1, 'Pushing digits 0–9', 'Every digit `0` through `9` pushes its numeric value onto the stack. The `.` instruction pops the top integer and prints it followed by a space.', {
      k: 'predict', code: '37.@', ans: ['7'], hint: '3 is pushed first, then 7 is pushed on top; `.` pops and prints the top value.'
    }),
    L('bg7', 'befunge93', 1, 'Stack arithmetic & pop order', 'Arithmetic operators `+`, `-`, `*`, `/`, and `%` pop `a` (top) then `b` (second) and push `b op a`. So `83-` computes `8 - 3 = 5`.', {
      k: 'predict', code: '94-.@', ans: ['5'], hint: 'Push 9, push 4, compute 9 - 4, then print.'
    }, { pitfall: 'A common mistake is computing `top - second` instead of `second - top`.' }),
    L('bg8', 'befunge93', 1, 'Stack ops: duplicate, swap, drop', 'Befunge-93 provides three core stack manipulators: `:` duplicates the top value, `\\` swaps the top two values, and `$` discards (pops) the top value.', {
      k: 'predict', code: '4:* .@', ans: ['16'], hint: 'Push 4, duplicate it (4, 4), multiply (16), print.'
    }),
    L('bg9', 'befunge93', 1, 'Logical NOT (!) & Greater-Than (`)', '`!` pops a value and pushes `1` if it was `0`, else `0`. Backtick (`` ` ``) pops `a` then `b` and pushes `1` if `b > a`, else `0`.', {
      k: 'predict', code: '52`.@', ans: ['1'], hint: 'Is 5 > 2? Yes, so ` pushes 1.'
    }),
    P('bgP1', 'befunge93', 1, 'Mini Project: 2D Square-Plus-One Calculator', 'Combine 2D arrows, stack duplication (`:`), multiplication (`*`), addition (`+`), and output (`.`) to compute `6² + 1 = 37` on a two-row Befunge-93 grid.', {
      k: 'blank', code: '6:*v\n@.+1___', ans: [['<']], hint: 'After moving down at `v`, turn left with `<` to run `1`, `+`, `.`, `@`.'
    }),
    L('bg10', 'befunge93', 2, 'Horizontal conditional (_)', '`_` pops the top value: if it is `0`, the IP moves RIGHT (`>`); if it is nonzero, the IP moves LEFT (`<`).', {
      k: 'predict', code: '0_9.@\n@', ans: ['9'], hint: '0 is popped by _, sending the IP right to push 9, print it, and halt.'
    }),
    L('bg11', 'befunge93', 2, 'Vertical conditional (|)', '`|` pops the top value: if it is `0`, the IP moves DOWN (`v`); if it is nonzero, the IP moves UP (`^`).', {
      k: 'choice', q: 'Which direction does `|` send the IP when the popped value is 5 (nonzero)?', opts: ['Down', 'Right', 'Up', 'Left'], a: 2
    }),
    L('bg12', 'befunge93', 2, 'The trampoline bridge (#)', '`#` skips the very next cell in the IP\'s current direction. It is essential for jumping over instructions or crossing another track.', {
      k: 'predict', code: '3#9.@', ans: ['3'], hint: '# jumps over the 9, so 3 remains on top when `.` prints.'
    }),
    L('bg13', 'befunge93', 2, 'Random direction (?)', '`?` sends the IP in a uniformly random cardinal direction (up, down, left, or right) — making Befunge-93 one of the few languages with built-in nondeterminism.', {
      k: 'blank', code: '> ___  // choose random cardinal direction', ans: [['?']], hint: 'The question-mark instruction picks a random direction.'
    }),
    L('bg14', 'befunge93', 2, 'Building a 2D countdown loop', 'Loops in Befunge-93 are literal rectangles on the grid. Duplicate the counter before `_` so you can test whether it reached 0 without losing the value.', {
      k: 'predict', code: '3>:.1-:_\n ^     <\n       @', ans: ['3 2 1'], hint: 'Each pass prints the counter, subtracts 1, duplicates for `_`: nonzero goes left into `<` (or loops back), and 0 goes right to exit!'
    }),
    L('bg15', 'befunge93', 2, 'Stringmode (")', 'A double quote `"` toggles stringmode. While active, every character the IP crosses has its ASCII code pushed onto the stack until the next `"` turns stringmode off.', {
      k: 'choice', q: 'Why are strings like "olleH" usually written backwards in Befunge-93?', opts: ['Befunge-93 reads right-to-left by default', 'Because the stack is LIFO, so the last pushed char pops first', 'Because ASCII codes are reversed in Befunge', 'Stringmode only works when moving left'], a: 1
    }),
    L('bg16', 'befunge93', 2, 'Character output (,)', '`,` pops an integer from the stack and prints the corresponding ASCII character (e.g., 65 prints `A`).', {
      k: 'predict', code: '"iH",,@', ans: ['Hi'], hint: 'Pushes i then H; two commas pop H then i.'
    }),
    L('bg17', 'befunge93', 2, 'Numeric (&) & character (~) input', '`&` reads a decimal integer from input and pushes it. `~` reads a single character and pushes its ASCII value (or -1 on EOF).', {
      k: 'blank', code: '___2*.@  // read an integer, double it, and print', ans: [['&']], hint: 'The ampersand reads an integer.'
    }),
    L('bg18', 'befunge93', 2, 'Empty-stack zero semantics', 'Unlike most stack machines, popping from an empty Befunge-93 stack never throws an error — it simply returns `0`. Programmers exploit this as a free sentinel.', {
      k: 'predict', code: '5+.@', ans: ['5'], hint: '5 is popped, then popping the empty stack yields 0; 0 + 5 = 5.'
    }),
    P('bgP2', 'befunge93', 2, 'Mini Project: Stringmode Greeting Printer', 'Write a stringmode loop that pushes a null terminator `0`, pushes `"OK"` backwards, and prints characters until `0` triggers `_` to halt.', {
      k: 'blank', code: '0"KO">:#,____', ans: [['@']], hint: 'When 0 is popped by `_`, the IP moves right to the halt instruction.'
    }),
    L('bg19', 'befunge93', 2, 'Reading the grid with g (get)', '`g` pops `y` (top) then `x` (second) and pushes the ASCII code of the cell at `(x, y)`.', {
      k: 'predict', code: 'A00g,@', ans: ['A'], hint: 'Wait: A is a NOP in Befunge-93, and cell (0,0) holds ASCII 65 (\'A\'). 00g reads (0,0) and , prints A!'
    }, { pitfall: 'Always push `x` first and `y` second before `g` — `y` is popped from the top of the stack.' }),
    L('bg20', 'befunge93', 3, 'Self-modification with p (put)', '`p` pops `y`, then `x`, then `v`, and writes character `v` into grid cell `(x, y)` at runtime.', {
      k: 'choice', q: 'In `65 2 3 p`, which grid coordinate is overwritten with \'A\' (65)?', opts: ['(65, 2)', '(3, 2)', '(2, 3)', '(0, 0)'], a: 2
    }),
    L('bg21', 'befunge93', 3, 'Using the playfield as RAM', 'Since Befunge-93 has no named variables, programs reserve an unused row (like row 24) as random-access memory, reading and writing cells with `g` and `p`.', {
      k: 'blank', code: '9 0 5 ___ 0 5 g .@  // store 9 at (0,5), then read it back', ans: [['p']], hint: 'Use `p` to put value 9 at x=0, y=5.'
    }),
    L('bg22', 'befunge93', 3, 'Dynamic control flow via p', 'Because code and data share the same 80×25 grid, `p` can overwrite a space with `@` or flip `>` into `<`, dynamically rewiring the program while it runs.', {
      k: 'fix', code: '64 9 0 g  // intended: write @ (64) at (9,0)\n@', line: 1, ans: ['64 9 0 p  // intended: write @ (64) at (9,0)', '64 9 0 p'], hint: '`g` reads a cell; use `p` to write `@` into `(9, 0)`.'
    }),
    L('bg23', 'befunge93', 3, 'Bidirectional shared tracks', 'Skilled Befunge programmers run the IP forward AND backward through the same row of instructions, placing `#` bridges so each direction sees a different subset of commands.', {
      k: 'choice', q: 'What is the purpose of alternating `#` bridges along a shared Befunge track?', opts: ['To double execution speed', 'To let opposite-direction passes execute completely different instructions', 'To clear the stack automatically', 'To prevent torus wrapping'], a: 1
    }),
    L('bg24', 'befunge93', 3, 'How Befunge-93 quines work', 'A quine outputs its own source code. In Befunge-93, `"` stringmode pushes the source line itself onto the stack, and a tiny loop pops and prints each character — or `g` reads row 0 directly!', {
      k: 'choice', q: 'Which Befunge-93 instruction makes self-reading quines dramatically shorter than in most languages?', opts: ['?', 'g (get cell from playfield)', '\\ (swap)', '% (modulo)'], a: 1
    }),
    L('bg25', 'befunge93', 3, 'Bounded playfield & Turing completeness', 'Because Befunge-93 restricts the playfield to 80×25 cells (2,000 cells), is it Turing complete? Yes — ONLY if the stack has unbounded depth and arbitrary-precision integers (or if stack-as-tape is used), whereas with fixed-width cells and finite grid it is bounded.', {
      k: 'choice', q: 'Why did Chris Pressey later design Funge-98 to succeed Befunge-93?', opts: ['To remove the 80×25 grid limit and make Turing-completeness clean and extensible', 'Because Befunge-93 had too many keywords', 'To replace 2D grids with 1D lists', 'To remove the stack'], a: 0
    }),
    L('bg26', 'befunge93', 3, 'Division by zero in Befunge-93', 'In the Befunge-93 spec, dividing or taking modulo by zero asks the user what result they want (or returns 0 in modern non-interactive interpreters). Guarding divisors with `_` prevents surprises.', {
      k: 'fix', code: '80/.@  // divides by zero! Change divisor to 2', line: 1, ans: ['82/.@  // divides by zero! Change divisor to 2', '82/.@'], hint: 'Replace 0 with 2 so it computes 8 / 2.'
    }),
    L('bg27', 'befunge93', 3, 'Multi-row wrapping & edge alignment', 'When routing vertically across the top/bottom torus seam, column alignment is critical: shifting a row by a single space can send an IP straight into empty space forever.', {
      k: 'predict', code: 'v\n5\n.\n@', ans: ['5'], hint: 'The IP starts at (0,0) on v, goes straight down through 5, ., and @.'
    }),
    P('bgP3', 'befunge93', 3, 'Mini Project: Self-Modifying Counter', 'Write a self-modifying Befunge-93 snippet that reads cell `(0,0)`, increments its value by 1, writes it back with `p`, and prints the new value.', {
      k: 'blank', code: '100g+00___00g.@', ans: [['p']], hint: 'After adding 1 to the value at (0,0), write it back to (0,0) with `p`.'
    }),

    /* ==================== FUNGE-98 (27 new + 3 existing = 30) ==================== */
    L('fg4', 'funge98', 1, 'Unefunge, Befunge-98 & Trefunge', 'Funge-98 defines a whole family of languages by dimension `d`: Unefunge (`d=1`, a 1D line), Befunge-98 (`d=2`, a 2D plane), and Trefunge (`d=3`, a 3D cube with `h` high and `l` low z-axis arrows).', {
      k: 'choice', q: 'What is the 3-dimensional member of the Funge-98 family called?', opts: ['Cubefunge', 'Trefunge', 'Hexfunge', 'Unefunge'], a: 1
    }),
    L('fg5', 'funge98', 1, 'Unbounded Funge-Space & Lahey-space', 'Funge-98 removes the 80×25 ceiling: coordinates can be arbitrarily large or negative. When an IP leaves the bounding box of active code, Lahey-space wrapping projects it backwards along its delta vector to the opposite edge.', {
      k: 'choice', q: 'How does Funge-98 wrap an IP that leaves the active code region?', opts: ['It always wraps at column 80', 'It crashes with a segmentation fault', 'It back-projects along the reverse delta vector (Lahey-space)', 'It teleports to (0, 0)'], a: 2
    }),
    L('fg6', 'funge98', 1, 'Delta vectors (dx, dy)', 'Every Funge-98 IP stores a velocity vector called the **delta** `(dx, dy)`. Standard arrows set unit deltas: `>` sets `(1, 0)`, `v` sets `(0, 1)`, `<` sets `(-1, 0)`, and `^` sets `(0, -1)`.', {
      k: 'blank', code: '// Setting delta to (0, 1) corresponds to which arrow?\n___', ans: [['v']], hint: 'Positive y points downward in Funge-Space.'
    }),
    L('fg7', 'funge98', 1, 'Turning left ([) and right (])', 'In 2D+ Funge-98, `[` rotates the IP\'s delta vector 90° left (counter-clockwise) and `]` rotates it 90° right (clockwise), relative to its current heading.', {
      k: 'predict', code: '>]\n 5\n .\n @', ans: ['5'], hint: 'Going right into `]` rotates 90° clockwise to go down through `5`, `.`, and `@`.'
    }),
    L('fg8', 'funge98', 1, 'Reflection (r) & unknown opcodes', '`r` negates the IP\'s delta vector: `(dx, dy)` becomes `(-dx, -dy)`. In Funge-98, any unimplemented instruction ALSO reflects the IP instead of acting as a NOP.', {
      k: 'choice', q: 'What does an unimplemented instruction do in Funge-98?', opts: ['Acts as a NOP', 'Halts the program', 'Reflects the IP (reverses its delta vector)', 'Pushes 0 onto the stack'], a: 2
    }),
    L('fg9', 'funge98', 1, 'Absolute delta (x) & diagonal flight', '`x` pops `dy` then `dx` and sets the IP\'s delta vector to `(dx, dy)`. With `1 1 x`, the IP flies diagonally across the grid, visiting `(x+1, y+1)` each tick!', {
      k: 'blank', code: '1 1 ___  // set delta vector to (+1, +1) diagonal', ans: [['x']], hint: 'Use `x` to set an arbitrary delta vector.'
    }),
    P('fgP1', 'funge98', 1, 'Mini Project: Diagonal Vector Launcher', 'Use `2 0 x` to double the IP\'s horizontal speed so it leaps over every odd-numbered cell and lands directly on `9`, `.`, and `@`.', {
      k: 'predict', code: '20x798.7@', ans: ['9'], hint: 'At `x` (col 2), delta becomes (2,0): hits col 4 (`9`), col 6 (`.`), col 8 (`@`)!'
    }),
    L('fg10', 'funge98', 2, 'Hexadecimal digits (a–f)', 'Funge-98 extends `0`–`9` with lowercase `a` through `f`, pushing values 10 through 15 in a single cell — hugely compact for ASCII math and bitmasks.', {
      k: 'predict', code: 'af+.@', ans: ['25'], hint: '`a` pushes 10, `f` pushes 15, `+` adds them to 25.'
    }),
    L('fg11', 'funge98', 2, 'Fetch character (\') & store character (s)', '`\'` (single quote) pushes the ASCII value of the *next* cell and skips over it — no need for `"X"` stringmode! `s` pops a value and writes it into the next cell.', {
      k: 'predict', code: '\'A,@', ans: ['A'], hint: '`\'` fetches the ASCII code of `A` (65), skips `A`, then `,` prints it.'
    }),
    L('fg12', 'funge98', 2, 'Iterate (k) instruction', '`k` pops `n` and executes the very next instruction `n` times in a single tick! If `n` is 0, the next instruction is skipped completely.', {
      k: 'predict', code: '13k:.@', ans: ['1'], hint: 'Push 1, push 3, `k` runs `:` 3 times (stack has four 1s), `.` prints 1.'
    }, { pitfall: '`0k` executes the next instruction ZERO times and hops over it — a compact conditional skip!' }),
    L('fg13', 'funge98', 2, 'Jump forward/backward (j)', '`j` pops `n` and jumps `n` cells forward along the current delta vector (or backward if `n` is negative).', {
      k: 'predict', code: '5 2j98.@', ans: ['5'], hint: '`2j` skips over `9` and `8`, landing on `.` which prints 5.'
    }),
    L('fg14', 'funge98', 2, 'Clear stack (n) & compare (w)', '`n` empties the entire top stack in one step. `w` pops `b` then `a`: if `a < b` it turns left (`[`), if `a > b` it turns right (`]`), and if `a == b` it goes straight!', {
      k: 'choice', q: 'In Funge-98, what does `w` (compare) do if the two popped values are equal?', opts: ['Reflects backward', 'Turns left', 'Continues straight ahead', 'Halts'], a: 2
    }),
    L('fg15', 'funge98', 2, 'The stack of stacks (TOSS & SOSS)', 'Funge-98 maintains a stack of stacks. Normal ops act on the Top Of Stack Stack (TOSS); the stack directly underneath is called the Second On Stack Stack (SOSS).', {
      k: 'choice', q: 'What do TOSS and SOSS stand for in the Funge-98 specification?', opts: ['Top/Second On Stack Stack', 'Total/Sub Offset Storage Space', 'Thread Output/Source Stream', 'Ternary Opcode State System'], a: 0
    }),
    L('fg16', 'funge98', 2, 'Begin block ({) & End block (})', '`{` pops `n`, pushes a fresh stack frame onto the stack-stack, copies `n` items from SOSS to TOSS, and pushes the old storage offset onto SOSS. `}` pops `n`, transfers `n` return values back to SOSS, and restores the storage offset.', {
      k: 'blank', code: '5 1___ :+ 1}@  // open block taking 1 arg, double it, return 1 result', ans: [['{']], hint: 'Use `{` to begin a new stack frame.'
    }),
    L('fg17', 'funge98', 2, 'Stack under stack (u)', '`u` transfers `n` items directly between SOSS and TOSS without opening or closing a block: positive `n` moves from SOSS to TOSS; negative `n` moves from TOSS to SOSS.', {
      k: 'choice', q: 'What happens when `u` pops a negative number `-2`?', opts: ['It deletes 2 stacks', 'It moves 2 values from TOSS down to SOSS', 'It moves 2 values from SOSS up to TOSS', 'It reflects the IP'], a: 1
    }),
    L('fg18', 'funge98', 2, 'Storage offset vectors', 'When `{` executes, the IP\'s storage offset vector is set to the cell right after `{`. All `g` and `p` calls are automatically shifted by this offset, enabling relocatable subroutines!', {
      k: 'choice', q: 'Why do `{` and `}` save and restore a storage offset vector?', opts: ['So `g` and `p` can use local coordinates relative to the subroutine', 'To speed up rendering', 'To prevent division by zero', 'To disable Lahey-space wrapping'], a: 0
    }),
    P('fgP2', 'funge98', 2, 'Mini Project: Scoped Doubler Block', 'Trace a Funge-98 block that isolates a subroutine using `{` and `}`, passes 1 argument (`7`), doubles it, returns 1 value, and prints it.', {
      k: 'predict', code: '7 1{: + 1}.@', ans: ['14'], hint: '7 is moved into the new TOSS, duplicated and added to 14, returned to SOSS by `1}`, and printed.'
    }),
    L('fg19', 'funge98', 2, 'Loading fingerprints with (', 'Fingerprints are loadable extensions that bind semantics to `A`–`Z`. `(` pops a count `n` and `n` ASCII codes, computes a base-256 ID, and loads that fingerprint.', {
      k: 'blank', code: '"AMOR"4___ X . )@  // load ROMA fingerprint', ans: [['(']], hint: 'Opening parenthesis `(` loads a fingerprint.'
    }),
    L('fg20', 'funge98', 3, 'Unloading fingerprints with )', '`)` pops a count and fingerprint ID in the same format as `(` and unloads its bindings from the A–Z semantics stack, restoring any previous meanings.', {
      k: 'choice', q: 'Why does Funge-98 push fingerprint bindings onto a stack per letter A–Z?', opts: ['So multiple fingerprints can overload the same letter and cleanly restore previous bindings on unload', 'Because Funge-98 has no memory grid', 'To sort letters alphabetically', 'To make fingerprints permanent'], a: 0
    }),
    L('fg21', 'funge98', 3, 'Classic fingerprints: ROMA, NULL & MODE', '`ROMA` binds Roman numerals (`I`=1, `V`=5, `X`=10, `L`=50, `C`=100, `D`=500, `M`=1000). `NULL` makes all `A`–`Z` reflect. `MODE` enables hover/invert/switch modes.', {
      k: 'predict', code: '// With ROMA loaded:\n// X L + . @', ans: ['60'], hint: 'In ROMA, X pushes 10 and L pushes 50; 10 + 50 = 60.'
    }),
    L('fg22', 'funge98', 3, 'Fingerprint reflection fallback', 'If an interpreter does not implement a requested fingerprint, `(` acts like `r` and reflects the IP backward! Programs use this to test for optional extensions at runtime.', {
      k: 'choice', q: 'How does a Funge-98 program detect that a fingerprint is unavailable?', opts: ['It catches a try/except block', '`(` reflects the IP backward into fallback code', 'The interpreter prints a warning and halts', '`(` pushes -1 onto the stack'], a: 1
    }),
    L('fg23', 'funge98', 3, 'System information (y)', '`y` pushes a massive snapshot of system info onto the stack: flags, cell bytes, version, dimension count, IP position, delta, storage offset, date/time, stack sizes, and command-line args.', {
      k: 'blank', code: '0___  // push full sysinfo snapshot onto TOSS', ans: [['y']], hint: '`y` is the sysinfo instruction.'
    }),
    L('fg24', 'funge98', 3, 'Concurrent IP splitting (t)', 'In Concurrent Funge-98, `t` forks the current IP into two: the parent keeps moving forward, while the child gets a cloned stack and a *reversed* delta vector (`-delta`).', {
      k: 'choice', q: 'When `t` splits an IP moving right `(1, 0)`, which direction does the newly spawned child IP move?', opts: ['Right (1, 0)', 'Down (0, 1)', 'Left (-1, 0)', 'Up (0, -1)'], a: 2
    }),
    L('fg25', 'funge98', 3, 'Thread termination (@) vs global quit (q)', 'In Concurrent Funge-98, `@` only terminates the single IP that hits it. To shut down the entire program with an exit code, pop a status code into `q`.', {
      k: 'fix', code: '0@  // intended: quit ALL threads with exit code 0', line: 1, ans: ['0q  // intended: quit ALL threads with exit code 0', '0q'], hint: 'Use `q` instead of `@` to quit all threads with exit code 0.'
    }),
    L('fg26', 'funge98', 3, 'File I/O (i / o) & system execution (=)', '`i` reads a file directly into Funge-Space at a given vector; `o` writes a rectangular region of Funge-Space to a file; `=` executes a null-terminated shell command string.', {
      k: 'choice', q: 'Which Funge-98 instruction loads an external file directly into Funge-Space as live cells?', opts: ['g', 'i', 'f', 'y'], a: 1
    }),
    L('fg27', 'funge98', 3, 'Stringmode space compression', 'In Funge-98 stringmode, consecutive runs of multiple spaces are collapsed into a *single* space push (SGML-style) — unlike Befunge-93 which pushes every space!', {
      k: 'choice', q: 'In Funge-98 stringmode, how many spaces does `"A   B"` push between A and B?', opts: ['0', '1', '3', '2'], a: 1
    }),
    P('fgP3', 'funge98', 3, 'Mini Project: Concurrent Dual-IP Fork', 'Complete a Concurrent Funge-98 snippet that forks with `t`: the parent goes right to print `1`, while the child goes left to print `2`, and both terminate.', {
      k: 'blank', code: '@.2< ___ >1.@', ans: [['t']], hint: '`t` sends the parent right to `>1.@` and spawns the child moving left into `<2.@`.'
    }),

    /* ==================== HEXAGONY (27 new + 3 existing = 30) ==================== */
    L('hx4', 'hexagony', 1, 'Hexagon side length & cell count', 'Hexagony packs all non-whitespace characters into the smallest regular hexagon of side length `s`. A hexagon of side `s` holds `3s² − 3s + 1` cells (s=1 -> 1, s=2 -> 7, s=3 -> 19, s=4 -> 37).', {
      k: 'predict', code: '// How many cells are in a Hexagony grid of side length s = 3?\n// Formula: 3*s^2 - 3*s + 1', ans: ['19'], hint: '3*(9) - 3*(3) + 1 = 27 - 9 + 1.'
    }),
    L('hx5', 'hexagony', 1, 'Starting corner, NOP (.) & halt (@)', 'IP 0 always begins at the top-left corner heading East. Periods `.` are no-ops used to pad out the hexagon, and `@` halts the program immediately.', {
      k: 'blank', code: '  4 2\n . . !\n  . ___', ans: [['@']], hint: 'Place the halt command at the end of the path.'
    }),
    L('hx6', 'hexagony', 1, 'Horizontal (_) and vertical (|) mirrors', '`_` acts like a flat horizontal mirror (reflecting NE <-> SE and NW <-> SW, while E and W pass straight through). `|` acts like a vertical mirror (reflecting E <-> W, NE <-> NW, and SE <-> SW).', {
      k: 'choice', q: 'An IP heading East hits a vertical mirror `|`. Which direction does it travel next?', opts: ['West', 'North-East', 'South-East', 'It halts'], a: 0
    }),
    L('hx7', 'hexagony', 1, 'Diagonal mirrors (/ and \\)', '`/` and `\\` are tilted 60° mirrors. For example, heading East into `/` reflects North-West (up-left), whereas heading East into `\\` reflects South-West (down-left)!', {
      k: 'choice', q: 'An IP heading East hits `\\`. Which hexagonal direction does it reflect toward?', opts: ['North-East', 'South-West', 'South-East', 'West'], a: 1
    }, { pitfall: 'Hexagony\'s `/` and `\\` sit at 60° angles, NOT 45° like Befunge — East into `/` goes NW, not North!' }),
    L('hx8', 'hexagony', 1, 'Conditional branches (< and >)', '`>` and `<` act as switches when entered from their flat side: heading East into `>`, the IP turns SE if the current memory edge is `> 0`, or NE if it is `<= 0`!', {
      k: 'choice', q: 'An IP heads East into `>` while the current memory edge holds `0`. Which way does it go?', opts: ['South-East', 'North-East', 'Straight East', 'West'], a: 1
    }),
    L('hx9', 'hexagony', 1, 'Edge wrapping & corner wrapping', 'Crossing a non-corner edge wraps to the matching cell on the opposite edge. Crossing one of the 6 *corners* chooses between the two adjacent parallel rows depending on whether `mem > 0` or `mem <= 0`!', {
      k: 'choice', q: 'What determines which row an IP wraps into when it exits a Hexagony corner?', opts: ['Random chance', 'The sign of the current memory edge (> 0 vs <= 0)', 'The active IP number', 'The hexagon side length'], a: 1
    }),
    P('hxP1', 'hexagony', 1, 'Mini Project: Hexagonal Bounce Printer', 'In this side-2 Hexagony grid, IP 0 starts at top-left (`5`), moves East to `!` (printing `5`), then wraps to row 2. Replace the `.` on row 2 column 1 with `@` so the program halts cleanly!', {
      k: 'fix', code: '  5 !\n . . .\n  . .', line: 2, ans: [' @ . .', '@..', '@ . .'], hint: 'Put `@` at the first cell of row 2 so the IP halts immediately after wrapping from row 1.'
    }),
    L('hx10', 'hexagony', 2, 'Six independent Instruction Pointers', 'Hexagony has 6 IPs (0 through 5) starting at the 6 corners of the hexagon, each pointing clockwise along the perimeter. Only IP 0 starts active.', {
      k: 'choice', q: 'How many independent Instruction Pointers exist in a Hexagony program?', opts: ['1', '2', '4', '6'], a: 3
    }),
    L('hx11', 'hexagony', 2, 'Switching IPs with [ and ]', '`]` pauses the current IP and activates the next IP `(i + 1) % 6`. `[` pauses the current IP and activates the previous IP `(i + 5) % 6`.', {
      k: 'blank', code: '// Switch from IP 0 to IP 1:\n___', ans: [[']']], hint: 'Closing bracket advances to the next IP.'
    }),
    L('hx12', 'hexagony', 2, 'Dynamic IP dispatch with #', '`#` switches to IP `mem % 6` (using the current memory edge\'s value modulo 6), enabling 6-way computed jump tables!', {
      k: 'predict', code: '// If current memory edge is 8, which IP (0..5) does `#` activate?\n// 8 % 6 = ?', ans: ['2'], hint: '8 mod 6 is 2.'
    }),
    L('hx13', 'hexagony', 2, 'IP state persistence', 'When you switch away from IP 0 and later switch back to it, IP 0 resumes from the exact cell and direction where it paused — acting like a coroutine!', {
      k: 'choice', q: 'Where does IP 0 resume when control switches back to it later?', opts: ['At the top-left corner', 'At the center cell', 'Right where it left off, keeping its saved direction', 'At the last cell executed by IP 1'], a: 2
    }),
    L('hx14', 'hexagony', 2, 'Using multiple IPs to share code', 'Because all 6 IPs share the same hexagonal source grid AND the same memory pointer (MP), you can dedicate IP 0 to main logic and IP 1 to a reusable helper routine.', {
      k: 'choice', q: 'Do the 6 Instruction Pointers in Hexagony share the same Memory Pointer (MP)?', opts: ['Yes — there is one shared MP and memory grid', 'No — each IP has its own separate memory grid', 'Only IP 0 can access memory', 'Only when `#` is used'], a: 0
    }),
    L('hx15', 'hexagony', 2, 'The infinite hexagonal memory grid', 'Hexagony stores unbounded signed integers (all initialized to 0) on the **edges** of an infinite hexagonal tiling. The Memory Pointer (MP) sits on one edge facing one of its two endpoints.', {
      k: 'choice', q: 'Where are values stored in Hexagony\'s memory model?', opts: ['On a 1D tape', 'On a stack', 'On the edges of an infinite hexagonal grid', 'Inside the source code cells'], a: 2
    }),
    L('hx16', 'hexagony', 2, 'Moving the MP forward: { and }', '`{` moves the MP to the edge ahead and to the left. `}` moves the MP to the edge ahead and to the right.', {
      k: 'blank', code: '5___3  // put 5 on current edge, move MP ahead-left, put 3', ans: [['{']], hint: 'Opening brace `{` steps forward-left.'
    }),
    L('hx17', 'hexagony', 2, 'Reversing (=) & backward MP steps (" and \')', '`=` flips the MP 180° in place on the same edge. `"` moves backward-left and `\'` moves backward-right (the inverses of `{` and `}`).', {
      k: 'choice', q: 'Which command reverses the Memory Pointer\'s direction without leaving the current edge?', opts: ['r', '=', '|', '~'], a: 1
    }),
    L('hx18', 'hexagony', 2, 'Conditional MP turns (^ and v)', '`^` moves the MP like `}` if `mem > 0`, or `{` if `mem <= 0`. `v` moves backward-right (`\'`) if `mem > 0`, or backward-left (`"`) if `mem <= 0`.', {
      k: 'choice', q: 'When `mem > 0`, how does `^` move the Memory Pointer?', opts: ['Forward-right (like })', 'Forward-left (like {)', 'Reverses in place', 'Resets to origin'], a: 0
    }),
    P('hxP2', 'hexagony', 2, 'Mini Project: Hex Memory Triangle Add', 'In Hexagony, `+` sets the current edge to `left_edge + right_edge`. Put `4` on the left neighbor (`{4`), `6` on the right neighbor, return to the parent edge, and add them!', {
      k: 'predict', code: '// Left neighbor = 4, right neighbor = 6\n// Parent edge executes `+` then `!`', ans: ['10'], hint: '4 + 6 = 10.'
    }),
    L('hx19', 'hexagony', 2, 'Multi-digit literals (0–9)', 'Executing a digit `d` updates the current memory edge to `mem * 10 + d` (or `mem * 10 - d` if `mem < 0`). So `42` turns `0` into `42`!', {
      k: 'predict', code: '// Starting from mem = 0, execute: 1 2 3 ! @', ans: ['123'], hint: '0 -> 1 -> 12 -> 123.'
    }),
    L('hx20', 'hexagony', 3, 'Unary memory ops: (, ), ~, &', '`)` increments the current edge by 1, `(` decrements by 1, `~` negates it, and `&` copies the left neighbor (if `mem <= 0`) or right neighbor (if `mem > 0`) into the current edge.', {
      k: 'predict', code: '// Starting from mem = 0, execute: 5 ) ~ ! @', ans: ['-6'], hint: '0 -> 5 -> 6 (via `)`) -> -6 (via `~`).'
    }),
    L('hx21', 'hexagony', 3, 'Binary arithmetic: +, -, *, :, %', 'All binary arithmetic reads the two edges directly ahead of the MP (left operand, right operand) and stores the result in the *current* edge. Integer division is `:` (because `/` is a mirror!).', {
      k: 'fix', code: '// Divide left neighbor by right neighbor:\n/', line: 1, ans: [':'], hint: '`/` is a mirror in Hexagony; use `:` for integer division.'
    }),
    L('hx22', 'hexagony', 3, 'Letter literals (a–z, A–Z)', 'Any ASCII letter `a`–`z` or `A`–`Z` simply sets the current memory edge to its ASCII character code! For instance, `A` sets the edge directly to `65`.', {
      k: 'predict', code: '// Execute: A ! @', ans: ['65'], hint: 'A sets mem to ASCII 65, and `!` prints it as an integer.'
    }),
    L('hx23', 'hexagony', 3, 'Skipping a cell with $', '`$` leaps over the very next cell in the IP\'s current direction, just like `#` in Befunge-93 — essential for crossing tracks inside tight hexagons.', {
      k: 'predict', code: '// Linear trace: 7 $ 9 ! @', ans: ['7'], hint: '`$` skips the `9`, so `7` is printed by `!`.'
    }),
    L('hx24', 'hexagony', 3, 'Integer I/O (? and !)', '`?` reads a signed decimal integer from stdin into the current memory edge (0 on EOF). `!` prints the current memory edge as a decimal integer.', {
      k: 'blank', code: '? ) ___ @  // read int, add 1, print int, halt', ans: [['!']], hint: '`!` prints the current memory edge as a decimal number.'
    }),
    L('hx25', 'hexagony', 3, 'Byte I/O (, and ;)', '`,` reads one raw byte from stdin into the current memory edge (`-1` on EOF). `;` prints the current memory edge modulo 256 as a single byte.', {
      k: 'predict', code: '// Execute: H ; i ; @', ans: ['Hi'], hint: '`H` sets mem to 72, `;` prints H, `i` sets mem to 105, `;` prints i.'
    }),
    L('hx26', 'hexagony', 3, 'Minimizing hexagon side length', 'In Hexagony code golf, fitting a program into side `s=3` (19 cells) instead of `s=4` (37 cells) nearly halves the grid. Programmers reuse cells along multiple axes and exploit automatic corner wrapping.', {
      k: 'choice', q: 'What is the maximum number of instructions that fit in a side-4 Hexagony grid?', opts: ['19', '28', '37', '48'], a: 2
    }),
    L('hx27', 'hexagony', 3, 'Hexagonal memory parity & 6-step cycles', 'Because the memory grid is a hexagonal tiling, taking 6 consecutive `{` (forward-left) steps traces all 6 edges of one hexagonal face and returns to the starting edge!', {
      k: 'predict', code: '// How many consecutive `{` moves return the MP to its starting edge?', ans: ['6'], hint: 'A hexagon has 6 edges.'
    }),
    P('hxP3', 'hexagony', 3, 'Mini Project: Hexagonal Letter Printer', 'Complete this compact Hexagony program that prints `"OK"` using letter literals (`O`, `K`), byte output (`;`), and halt (`@`).', {
      k: 'blank', code: '  O ;\n K ; ___\n  . .', ans: [['@']], hint: 'Halt right after printing K.'
    }),

    /* ==================== PIET (27 new + 3 existing = 30) ==================== */
    L('pi4', 'piet', 1, 'Codels vs pixels', 'A Piet program is an image made of square units called **codels**. A codel can be 1×1 pixel or 10×10 pixels — scaling every codel uniformly lets you view crisp Mondrian-style art without changing program behavior.', {
      k: 'choice', q: 'What is a "codel" in Piet?', opts: ['A single binary instruction word', 'A square unit of pixels acting as one grid cell in a Piet image', 'A color palette index', 'A variable on the stack'], a: 1
    }),
    L('pi5', 'piet', 1, 'The 18 chromatic colors + white & black', 'Piet\'s palette has 18 chromatic colors arranged in a 6-hue cycle (Red -> Yellow -> Green -> Cyan -> Blue -> Magenta) and a 3-lightness cycle (Light -> Normal -> Dark), plus white (slide) and black (wall).', {
      k: 'predict', code: '// Piet chromatic palette = 6 hues * 3 lightness levels\n// How many chromatic colors (excluding white and black) exist?', ans: ['18'], hint: '6 × 3 = 18.'
    }),
    L('pi6', 'piet', 1, 'Color blocks & 4-way connectivity', 'Adjacent codels of the same chromatic color form a **color block**. Connectivity is strictly 4-way (up, down, left, right) — diagonal codels are NOT connected.', {
      k: 'choice', q: 'Two light-red codels touch only at their corners (diagonally). Are they in the same color block?', opts: ['Yes, diagonal adjacency counts', 'No, Piet uses strict 4-way orthogonal adjacency', 'Only if separated by white', 'Only when CC is Right'], a: 1
    }),
    L('pi7', 'piet', 1, 'Direction Pointer (DP) & Codel Chooser (CC)', 'Execution tracks a **Direction Pointer** (DP: Right, Down, Left, Up; starts Right) and a **Codel Chooser** (CC: Left or Right relative to DP; starts Left). The IP exits the current block from the furthest edge in DP, picking the furthest codel in CC along that edge.', {
      k: 'choice', q: 'At the start of a Piet program, what are the initial values of DP and CC?', opts: ['DP = Right, CC = Left', 'DP = Down, CC = Right', 'DP = Up, CC = Left', 'DP = Right, CC = Right'], a: 0
    }),
    L('pi8', 'piet', 1, 'Black blocking & the 8-try halt rule', 'When the chosen exit leads into a black codel or the image edge, Piet alternates: first toggle CC, then rotate DP 90° clockwise, repeating up to 8 total attempts. If all 8 are blocked, the program **halts**!', {
      k: 'predict', code: '// How many blocked attempts (toggling CC and rotating DP) cause a Piet program to halt?', ans: ['8'], hint: '4 DP directions × 2 CC states = 8 attempts.'
    }),
    L('pi9', 'piet', 1, 'White blocks: frictionless sliding', 'Entering a white block executes NO opcode. Instead, the IP slides straight in the DP direction across white codels until it hits a chromatic block (or bounces off black/edge by toggling CC and rotating DP).', {
      k: 'choice', q: 'What opcode executes when transitioning from a chromatic block into white, and then from white into another chromatic block?', opts: ['push', 'pop', 'No opcode executes', 'duplicate'], a: 2
    }),
    P('piP1', 'piet', 1, 'Mini Project: Corner-Turning Codel Path', 'A Piet IP starts at (0,0) with DP=Right, CC=Left, hits the right edge of the image, toggles CC to Right (still blocked by the edge), and rotates DP 90° clockwise. Which direction does DP point now?', {
      k: 'choice', q: 'After rotating DP 90° clockwise from Right, which direction does DP point?', opts: ['Up', 'Left', 'Down', 'North-East'], a: 2
    }),
    L('pi10', 'piet', 2, 'Hue delta & lightness delta opcodes', 'Every chromatic-to-chromatic transition computes `hue_delta = (new_hue - old_hue) % 6` and `light_delta = (new_light - old_light) % 3`. That `(hue_delta, light_delta)` pair selects one of 17 opcodes!', {
      k: 'predict', code: '// Hue cycle: Red(0) Yellow(1) Green(2) Cyan(3) Blue(4) Magenta(5)\n// Transition: Red -> Green gives hue_delta = ?', ans: ['2'], hint: '(2 - 0) % 6 = 2.'
    }),
    L('pi11', 'piet', 2, 'Push (0, 1) & Pop (0, 2)', 'Moving to the **same hue, 1 step darker** `(0, 1)` executes `push`, pushing the number of codels in the block you just *left*! Same hue, 2 steps darker `(0, 2)` executes `pop`.', {
      k: 'choice', q: 'When a 7-codel Light Red block transitions into a 3-codel Normal Red block (delta 0, 1), what value is pushed onto the stack?', opts: ['3', '7', '10', '1'], a: 1
    }, { pitfall: '`push` ALWAYS pushes the area of the block you EXITED, never the block you entered!' }),
    L('pi12', 'piet', 2, 'Arithmetic opcodes: Hue delta 1', 'Advancing the hue by 1 step selects arithmetic: `(1, 0)` = `add`, `(1, 1)` = `subtract` (second - top), and `(1, 2)` = `multiply`.', {
      k: 'blank', code: '// Transition: Red -> Yellow (hue_delta = 1), same lightness (light_delta = 0)\n// Opcode: ___', ans: [['add']], hint: '(1, 0) is addition.'
    }),
    L('pi13', 'piet', 2, 'Divide, Mod & Not: Hue delta 2', 'Hue delta 2 gives `(2, 0)` = `divide` (second / top), `(2, 1)` = `mod`, and `(2, 2)` = `not` (replaces 0 with 1, nonzero with 0).', {
      k: 'predict', code: '// Stack top is 0. Execute Piet opcode `not` (delta 2, 2).\n// New stack top:', ans: ['1'], hint: '`not` turns 0 into 1 and any nonzero value into 0.'
    }),
    L('pi14', 'piet', 2, 'Greater (3, 0) comparisons', 'Hue delta 3, lightness delta 0 `(3, 0)` executes `greater`: it pops top (`a`) and second (`b`), pushing `1` if `b > a` else `0`.', {
      k: 'predict', code: '// Stack (bottom -> top): [10, 4]\n// Execute `greater` (3, 0). Result pushed:', ans: ['1'], hint: 'Is second (10) > top (4)? Yes -> 1.'
    }),
    L('pi15', 'piet', 2, 'Control flow with pointer (3, 1)', '`pointer` `(3, 1)` pops the top integer `n` and rotates the DP clockwise `n` times (or counter-clockwise if `n < 0`). Combined with `greater` or `not`, this creates `if` branches!', {
      k: 'choice', q: 'If DP is Right and `pointer` pops `2`, which direction does DP face?', opts: ['Down', 'Left', 'Up', 'Right'], a: 1
    }),
    L('pi16', 'piet', 2, 'Toggling CC with switch (3, 2)', '`switch` `(3, 2)` pops `n` and toggles the Codel Chooser `|n|` times (odd `n` flips Left <-> Right; even `n` leaves CC unchanged), letting a single rectangular block exit from two different corners!', {
      k: 'predict', code: '// CC is Left. `switch` pops 3.\n// New CC (Left or Right):', ans: ['Right'], hint: '3 toggles: Left -> Right -> Left -> Right.'
    }),
    L('pi17', 'piet', 2, 'Duplicate (4, 0) & Roll (4, 1)', '`duplicate` `(4, 0)` clones the top of the stack. `roll` `(4, 1)` pops `rolls` (top) then `depth` (second) and rotates the top `depth` stack items by `rolls` positions — Piet\'s swiss-army stack reshaper!', {
      k: 'choice', q: 'Which Piet opcode rearranges deep stack elements using a `depth` and a `rolls` count?', opts: ['switch', 'roll', 'pointer', 'duplicate'], a: 1
    }),
    L('pi18', 'piet', 2, 'Stack underflow behavior', 'If an opcode needs more values than are currently on the stack (e.g., `add` with only 1 item), Piet silently **ignores** the opcode and continues moving without crashing.', {
      k: 'choice', q: 'What does a Piet interpreter do if `add` executes when the stack has only 1 value?', opts: ['Crashes with StackUnderflow', 'Pushes 0 and adds', 'Ignores the command and continues', 'Halts the program'], a: 2
    }),
    P('piP2', 'piet', 2, 'Mini Project: Piet Branch Router', 'Design a conditional branch: after `greater` pushes `1` (true) or `0` (false), which opcode should immediately follow to turn DP 90° clockwise ONLY when true?', {
      k: 'blank', code: '// greater -> stack top is 1 (true) or 0 (false)\n// Next opcode to rotate DP by top-of-stack: ___', ans: [['pointer']], hint: '`pointer` rotates DP clockwise by the popped value (1 -> 90° turn, 0 -> straight).'
    }),
    L('pi19', 'piet', 2, 'Numeric & character input: (4, 2) and (5, 0)', '`(4, 2)` executes `in(number)` (reads a decimal integer onto the stack), and `(5, 0)` executes `in(char)` (reads one character\'s ASCII code onto the stack).', {
      k: 'blank', code: '// Hue delta 5, lightness delta 0 -> reads a single character:\n// Opcode: ___', ans: [['in(char)', 'in char']], hint: '(5, 0) is `in(char)`.'
    }),
    L('pi20', 'piet', 3, 'Numeric & character output: (5, 1) and (5, 2)', '`(5, 1)` executes `out(number)` (pops and prints an integer), while `(5, 2)` executes `out(char)` (pops and prints an ASCII character).', {
      k: 'choice', q: 'Which `(hue_delta, light_delta)` pair prints the top stack value as an ASCII character?', opts: ['(4, 2)', '(5, 0)', '(5, 1)', '(5, 2)'], a: 3
    }),
    L('pi21', 'piet', 3, 'Factoring ASCII codes for compact art', 'Drawing a 72-codel block just to push `\'H\'` wastes space. Instead, Piet authors push `8` and `9` and `multiply`, or `duplicate` and `add` to build strings compactly.', {
      k: 'predict', code: '// Block A (8 codels) -> push -> Block B (9 codels) -> push -> multiply -> out(char)\n// ASCII 72 prints:', ans: ['H'], hint: '8 × 9 = 72, which is uppercase H in ASCII.'
    }),
    L('pi22', 'piet', 3, 'Wrapping lightness & hue cycles', 'Deltas wrap modulo 6 for hue and modulo 3 for lightness! Going from Dark Red (lightness 2) to Light Red (lightness 0) is `(0 - 2) % 3 = 1` — which is STILL `push`!', {
      k: 'predict', code: '// Magenta (hue 5) -> Red (hue 0), same lightness (0)\n// hue_delta = (0 - 5) mod 6 = ?', ans: ['1'], hint: 'Moving one step forward from Magenta wraps around to Red: delta 1 (`add`).'
    }),
    L('pi23', 'piet', 3, 'Non-standard colors & portability', 'The Piet specification lets interpreters treat colors outside the 20 standard RGB values as either white OR black. Portable Piet programs strictly use the exact 20 hex palette values.', {
      k: 'choice', q: 'Why should you NEVER save a Piet program as a JPEG?', opts: ['JPEG does not support black', 'Lossy compression alters exact RGB values, breaking color blocks and opcodes', 'JPEG flips the image horizontally', 'Piet only runs on SVG files'], a: 1
    }),
    L('pi24', 'piet', 3, 'White corridors & black walls', 'Complex Piet programs use 1-codel-wide **white corridors** as wiring buses to connect distant subroutines, bordered by **black walls** that both steer the IP and isolate decorative art.', {
      k: 'choice', q: 'Why do large Piet paintings surround decorative regions with black codels?', opts: ['To increase the stack size', 'To seal decorative pixels off so the IP can never accidentally enter them', 'To make `push` push larger numbers', 'To enable multithreading'], a: 1
    }),
    L('pi25', 'piet', 3, 'Reusing blocks from multiple directions', 'A single chromatic block can be entered from the left during one step and from the top during a later loop iteration — letting one block serve as both a constant and a transition target!', {
      k: 'choice', q: 'How can one color block execute two different opcodes at different times?', opts: ['By changing its RGB color at runtime', 'By being entered from two different neighbor blocks with different hues/lightnesses', 'By resizing itself', 'By using a second stack'], a: 1
    }),
    L('pi26', 'piet', 3, 'Tracing Piet with npiet & debuggers', 'Because reading raw pixel art by eye is error-prone, Piet engineers use tracers like `npiet -t` to log every `(x, y)`, DP, CC, opcode, and stack snapshot step by step.', {
      k: 'choice', q: 'Which information does a Piet execution tracer display at each block transition?', opts: ['Only the final PNG size', 'Coordinates, DP, CC, decoded opcode, and current stack contents', 'Only the hue names', 'CPU register EAX'], a: 1
    }),
    L('pi27', 'piet', 3, 'Artistic Piet & Mondrian aesthetics', 'Named after Dutch abstract painter Piet Mondrian, the language invites dual-purpose engineering: famous Piet programs look like Mondrian grids, portraits, or the word "Piet" itself while computing Hello World or Fibonacci.', {
      k: 'choice', q: 'Who was the Piet programming language named after?', opts: ['Piet Hein', 'Piet Mondrian', 'Peter Naur', 'Pierre de Fermat'], a: 1
    }),
    P('piP3', 'piet', 3, 'Mini Project: Trace a 5-Block Piet Program', 'Trace these four chromatic transitions: Light Red (9 codels) -> Normal Red (3 codels) executes `push 9`; Normal Red -> Dark Red (1 codel) executes `push 3`; Dark Red -> Dark Yellow (1 codel) executes `add`; Dark Yellow -> Light Red executes `out(number)` (hue delta 5, light delta 1). What prints?', {
      k: 'predict', code: '// Block 1: Light Red (9 codels) -> Block 2: Normal Red (3 codels) => push 9\n// Block 2 -> Block 3: Dark Red (1 codel) => push 3\n// Block 3 -> Block 4: Dark Yellow (1 codel) => add (9+3)\n// Block 4 -> Block 5: Light Red => out(number)\n// Output:', ans: ['12'], hint: '9 + 3 = 12.'
    }),

    /* ==================== MALBOLGE (27 new + 3 existing = 30) ==================== */
    L('mb4', 'malbolge', 1, 'Unsigned 10-trit ternary (59,049 words)', 'Malbolge runs on an unsigned base-3 (ternary) machine where every word has 10 trits (digits `0`, `1`, `2`). The address space holds `3^10 = 59,049` words (`0` through `59,048`).', {
      k: 'predict', code: '// Convert base-3 ternary `210` to decimal:\n// 2*9 + 1*3 + 0*1 = ?', ans: ['21'], hint: '18 + 3 + 0 = 21.'
    }, { pitfall: 'Malbolge uses UNSIGNED ternary (0, 1, 2), NOT balanced ternary (-1, 0, +1).' }),
    L('mb5', 'malbolge', 1, 'Source loading & crz memory fill', 'When a Malbolge program loads, non-whitespace printable ASCII characters (33–126) are placed into `mem[0..n-1]`. Every remaining cell up to `59,048` is automatically filled using `mem[i] = crz(mem[i-1], mem[i-2])`!', {
      k: 'choice', q: 'How does Malbolge initialize memory cells beyond the end of the source code?', opts: ['All zeros', 'Random numbers', 'Each cell is set to crz(mem[i-1], mem[i-2])', 'Repeating the source code'], a: 2
    }),
    L('mb6', 'malbolge', 1, 'The three registers: A, C, and D', 'Malbolge has only three 10-trit registers, all initialized to `0`: `A` (accumulator), `C` (code pointer), and `D` (data pointer).', {
      k: 'blank', code: '// The three Malbolge registers are A (accumulator), ___ (code pointer), and D (data pointer).', ans: [['C']], hint: 'C is the code pointer.'
    }),
    L('mb7', 'malbolge', 1, 'Modular instruction decoding: (mem[C] + C) % 94', 'Instead of fixed opcodes, Malbolge decodes the current instruction by computing `(mem[C] + C) % 94`. Because `C` is added in, shifting a character by one position completely changes what instruction it executes!', {
      k: 'predict', code: '// Suppose mem[2] = 79 and C = 2.\n// Decoded opcode = (79 + 2) % 94 = ?', ans: ['81'], hint: '79 + 2 = 81 (which is the HALT opcode!).'
    }),
    L('mb8', 'malbolge', 1, 'The 8 active opcodes', 'Out of 94 possible remainders, only 8 perform actions: `4` (jump), `5` (output), `23` (input), `39` (rotr), `40` (D=mem[D]), `62` (crz), `68` (NOP), and `81` (halt). All other remainders act as NOP.', {
      k: 'choice', q: 'Which decoded value `(mem[C] + C) % 94` halts a Malbolge program?', opts: ['0', '4', '68', '81'], a: 3
    }),
    L('mb9', 'malbolge', 1, 'Why ASCII 33..126 is required at load time', 'Malbolge rejects any source file containing non-whitespace characters whose initial `(char + pos) % 94` is not one of the 8 valid opcodes (4, 5, 23, 39, 40, 62, 68, 81) — making even writing a valid no-op nontrivial!', {
      k: 'choice', q: 'Why are there 94 values in `% 94`?', opts: ['There are 94 printable non-space ASCII characters (33 through 126)', '94 is a power of 3', 'Malbolge has 94 registers', 'Dante\'s Inferno has 94 cantos'], a: 0
    }),
    P('mbP1', 'malbolge', 1, 'Mini Project: Hand-Decode a 1-Byte Halt', 'To halt immediately at `C = 0`, we need `(mem[0] + 0) % 94 = 81`. What ASCII code (between 33 and 126) satisfies `code % 94 == 81`?', {
      k: 'predict', code: '// Solve: (code + 0) % 94 == 81, with 33 <= code <= 126\n// ASCII code:', ans: ['81'], hint: '81 is ASCII \'Q\' — so the 1-character program `Q` halts immediately!'
    }),
    L('mb10', 'malbolge', 2, 'Trit rotation (rotr, opcode 39)', 'Opcode `39` (`*`) rotates the 10-trit word at `mem[D]` right by 1 trit (the least-significant trit moves to the most-significant 3⁹ position) and stores the result in both `mem[D]` and `A`.', {
      k: 'predict', code: '// In base-3, `mem[D]` is `0000000001` (decimal 1).\n// After 1 right-rotation (rotr), the `1` moves to the 3^9 place.\n// What is 3^9 in decimal? (Hint: 59049 / 3)', ans: ['19683'], hint: '59049 / 3 = 19683.'
    }),
    L('mb11', 'malbolge', 2, 'The crazy operation (crz, opcode 62)', 'Opcode `62` (`p`) applies the trit-wise crazy operation `crz(A, mem[D])` across all 10 trits and stores the result in both `A` and `mem[D]`. For each trit: `crz(0,0)=1, crz(0,1)=1, crz(0,2)=2, crz(1,0)=0, crz(1,1)=0, crz(1,2)=2, crz(2,0)=0, crz(2,1)=2, crz(2,2)=1`.', {
      k: 'predict', code: '// Compute single-trit crz(a=2, d=1):', ans: ['2'], hint: 'From the crz table: row a=2, col d=1 gives 2.'
    }),
    L('mb12', 'malbolge', 2, 'Asymmetry & nonlinearity of crz', 'Unlike XOR or AND, `crz` is deliberately non-commutative (`crz(0,1)=1` while `crz(1,0)=0`) and has no simple inverse, making arithmetic synthesis a puzzle.', {
      k: 'choice', q: 'Is Malbolge\'s `crz(a, d)` operation commutative (`crz(a, d) == crz(d, a)`)?', opts: ['Yes, always', 'No — for example crz(0, 1) = 1 while crz(1, 0) = 0', 'Only for even numbers', 'Only when D = 0'], a: 1
    }),
    L('mb13', 'malbolge', 2, 'Computing multi-trit crz by hand', 'Because `crz` operates independently on each of the 10 trits with zero carry propagation, you simply apply the 3×3 table column by column.', {
      k: 'predict', code: '// Compute 2-trit crz(a = 01_3, d = 12_3) in base 3:\n// High trit: crz(0,1)=1; Low trit: crz(1,2)=2\n// 2-trit base-3 result:', ans: ['12'], hint: 'High trit is 1, low trit is 2 -> `12`.'
    }),
    L('mb14', 'malbolge', 2, 'Pointer dereference (opcode 40)', 'Opcode `40` (`j`) sets `D = mem[D]`. Since `D` is normally only incremented by 1 each cycle, opcode `40` is the ONLY way to move `D` to an arbitrary memory address!', {
      k: 'blank', code: '// Opcode 40 performs: D = ___[D]', ans: [['mem']], hint: 'It dereferences memory at D.'
    }),
    L('mb15', 'malbolge', 2, 'Unconditional jump (opcode 4)', 'Opcode `4` (`i`) sets `C = mem[D]`. Remember: at the end of EVERY cycle, Malbolge still increments `C` by 1 — so execution actually continues at `mem[D] + 1`!', {
      k: 'predict', code: '// Opcode 4 executes when mem[D] = 100.\n// After the cycle\'s automatic C++ increment, what address executes next?', ans: ['101'], hint: 'C is set to 100, then incremented to 101.'
    }),
    L('mb16', 'malbolge', 2, 'Character I/O (opcodes 5 and 23)', 'Opcode `5` (`<`) outputs `A % 256` as an ASCII character. Opcode `23` (`/`) reads one character into `A` (storing `59048` on EOF and `10` on newline).', {
      k: 'choice', q: 'What value does Malbolge store in register `A` when opcode `23` (input) encounters EOF?', opts: ['-1', '0', '255', '59048'], a: 3
    }),
    L('mb17', 'malbolge', 2, 'Post-execution encryption (xlat2)', 'Immediately after executing the instruction at `C`, Malbolge mutates `mem[C]` in-place by looking up `mem[C] % 94` in a fixed 94-character cipher table (`xlat2`). Every instruction literally encrypts itself as soon as it runs!', {
      k: 'choice', q: 'When does Malbolge encrypt `mem[C]` using its 94-character substitution table?', opts: ['Before decoding the instruction', 'Immediately after executing the instruction, before incrementing C and D', 'Only when opcode 62 runs', 'Only at program startup'], a: 1
    }),
    L('mb18', 'malbolge', 2, 'The complete Malbolge execution cycle', 'Every step of the VM follows four rigid phases: (1) fetch & decode `(mem[C]+C)%94`, (2) execute opcode, (3) encrypt `mem[C] = xlat2[mem[C]%94]`, (4) increment `C` and `D` mod 59,049.', {
      k: 'fix', code: '1. Decode (mem[C] + C) % 94\n2. Encrypt mem[C]\n3. Execute opcode\n4. Increment C and D', line: 2, ans: ['2. Execute opcode', '2. Execute'], hint: 'Execution happens BEFORE post-execution encryption!'
    }),
    P('mbP2', 'malbolge', 2, 'Mini Project: Trace a 2-Step Cycle', 'Suppose at `C=0, D=0`, `mem[0]=68` (NOP) and `mem[1]=80`. Step 0 decodes `(68+0)%94=68` (NOP), encrypts `mem[0]`, and increments `C` to `1`. What opcode decodes at `C=1`?', {
      k: 'predict', code: '// At C = 1, mem[1] = 80.\n// Decoded opcode = (80 + 1) % 94 = ?', ans: ['81'], hint: '80 + 1 = 81 (HALT!).'
    }),
    L('mb19', 'malbolge', 2, 'Permutation cycles of the encryption table', 'Because `xlat2` is a permutation (bijection) of 94 characters, repeatedly encrypting a cell eventually loops back to the original character! Its cycle decomposition contains tiny cycles (lengths 2, 4, 6) alongside longer ones.', {
      k: 'choice', q: 'Why does repeatedly applying Malbolge\'s `xlat2` table eventually return to the starting character?', opts: ['Because xlat2 is a bijection (permutation) on a finite set of 94 values', 'Because 94 is prime', 'Because C wraps around', 'Because crz undoes xlat2'], a: 0
    }),
    L('mb20', 'malbolge', 3, 'Lou Scheffer\'s 2000 cryptanalysis', 'In 2000, Lou Scheffer broke Malbolge\'s "unprogrammable" reputation by mapping out `xlat2`\'s cycle structure and showing how to build self-restoring loops and arbitrary data pointers.', {
      k: 'choice', q: 'What mathematical structure did Lou Scheffer exploit to build the first reliable Malbolge loops?', opts: ['Prime factorization of 59,049', 'Short disjoint permutation cycles in the encryption table', 'Floating-point rounding errors', 'Buffer overflows in C'], a: 1
    }),
    L('mb21', 'malbolge', 3, 'Self-restoring loop bodies', 'If every instruction inside a loop sits in a cycle whose period divides `k`, then executing the loop body `k` times restores every single instruction back to its exact original opcode!', {
      k: 'predict', code: '// A loop contains instructions with encryption periods 2 and 4.\n// After how many executions is every instruction simultaneously restored?', ans: ['4'], hint: 'lcm(2, 4) = 4.'
    }),
    L('mb22', 'malbolge', 3, 'The "crazy" constant synthesis problem', 'Because Malbolge has no literal-loading instruction, programmers synthesize target ASCII bytes in `A` by chaining `rotr` and `crz` against carefully chosen data words stored in the `crz`-filled tail of memory.', {
      k: 'choice', q: 'How does a Malbolge program load a specific ASCII value like `72` (\'H\') into register `A`?', opts: ['Using a PUSH 72 opcode', 'By chaining `rotr` and `crz` on pre-positioned memory words', 'By writing ASCII directly into A', 'By reading from C'], a: 1
    }),
    L('mb23', 'malbolge', 3, 'Why the first Hello World took 2 years', 'Ben Olmstead never wrote a single Malbolge program himself. It took two years (1998–2000) until Andrew Cooke used a heuristic **beam search** written in Lisp to discover the first working Hello World!', {
      k: 'choice', q: 'What algorithm did Andrew Cooke use in 2000 to generate the first Malbolge Hello World?', opts: ['Dynamic programming', 'Beam search (written in Lisp)', 'Simulated annealing in Fortran', 'Hand assembly'], a: 1
    }),
    L('mb24', 'malbolge', 3, 'Building a Lisp interpreter in Malbolge', 'In 2020, Matthias Ernst (using a custom high-level assembler called HeLL / LAL) compiled a complete, working **Lisp interpreter** into Malbolge — proving structured software engineering is possible even in Dante\'s 8th circle.', {
      k: 'choice', q: 'How are large modern Malbolge programs (like a Lisp interpreter) actually authored?', opts: ['Typed directly in raw encrypted ASCII', 'Compiled from intermediate assembly languages (like HeLL) that manage cycles automatically', 'Generated by Piet images', 'Written in INTERCAL'], a: 1
    }),
    L('mb25', 'malbolge', 3, 'Finite state vs Turing completeness', 'Because standard Malbolge has strictly finite memory (`59,049` words of 10 trits each), it has a finite number of total states — making it technically a **Linear Bounded Automaton** (finite-state machine), not strictly Turing complete.', {
      k: 'choice', q: 'Why is standard Malbolge technically NOT strictly Turing complete?', opts: ['It lacks a jump instruction', 'It has a fixed finite memory of 59,049 10-trit cells', 'It uses base 3 instead of base 2', 'It cannot do output'], a: 1
    }),
    L('mb26', 'malbolge', 3, 'Malbolge Unshackled', 'To achieve true Turing completeness, researchers defined **Malbolge Unshackled**, which generalizes the word width from 10 trits to unbounded ternary words and infinite addressable memory.', {
      k: 'blank', code: '// The unbounded, Turing-complete extension of Malbolge is called Malbolge ___.', ans: [['Unshackled']], hint: 'Malbolge Unshackled.'
    }),
    L('mb27', 'malbolge', 3, 'Security lesson: obscurity is not impossibility', 'Malbolge is a classic computer-science case study in **security through obscurity**: even a VM engineered explicitly to be impossible to program was systematically analyzed, automated, and tamed with cryptanalysis and compilers.', {
      k: 'choice', q: 'What broader CS/security lesson does the history of Malbolge illustrate?', opts: ['Base-3 CPUs are faster than base-2', 'Obfuscation and obscurity delay analysis, but systematic cryptanalysis and tooling always break through', 'Self-modifying code is impossible to execute', 'Lisp cannot be compiled'], a: 1
    }),
    P('mbP3', 'malbolge', 3, 'Mini Project: Opcode-Offset Alignment', 'You want to place a `HALT` (`81`) instruction at address `C = 10`. Solve `(mem[10] + 10) % 94 == 81` for the required ASCII code `mem[10]` (between 33 and 126).', {
      k: 'predict', code: '// Solve: (code + 10) % 94 == 81, with 33 <= code <= 126\n// Required ASCII code:', ans: ['71'], hint: '81 - 10 = 71 (ASCII \'G\').'
    }),

    /* ==================== INTERCAL (27 new + 3 existing = 30) ==================== */
    L('ic4', 'intercal', 1, 'Politeness ratio (1/5 to 1/3)', 'Every INTERCAL statement begins with `DO`, `PLEASE`, or `PLEASE DO`. For programs with 5+ lines, at least 1/5 (20%) and at most 1/3 (33.3%) of statements must include `PLEASE` — otherwise the compiler rejects you as insufficiently or overly polite!', {
      k: 'choice', q: 'In a 10-line INTERCAL program, how many `PLEASE` statements are valid (between 1/5 and 1/3)?', opts: ['0 or 1', '2 or 3', '5 or 6', '10'], a: 1
    }),
    L('ic5', 'intercal', 1, 'Statement labels (n) & DO NOT', 'Statements can be labeled with an integer in parentheses `(1)` through `(65535)`. Adding `NOT` or `N\'T` after `DO` (`DO NOT`) marks a statement as initially abstained (commented out until reinstated!).', {
      k: 'blank', code: '(1) ___ NOT .1 <- #5  // initially abstained statement', ans: [['DO', 'PLEASE', 'PLEASE DO']], hint: 'Start the statement with DO (or PLEASE).'
    }),
    L('ic6', 'intercal', 1, 'Spots (.1) & Two-Spots (:1)', 'INTERCAL has no named variables — only numbered registers! A **spot** (`.1`..`.65535`) holds a 16-bit unsigned integer; a **two-spot** (`:1`..`:65535`) holds a 32-bit unsigned integer.', {
      k: 'choice', q: 'What is the bit width of an INTERCAL two-spot variable like `:1`?', opts: ['8-bit', '16-bit', '32-bit', '64-bit'], a: 2
    }),
    L('ic7', 'intercal', 1, 'Tails (,1) & Hybrids (;1)', 'Arrays use `,1` (**tail**, 16-bit array) and `;1` (**hybrid**, 32-bit array). You dimension an array by assigning a size with `BY`, e.g., `DO ,1 <- #10`.', {
      k: 'blank', code: 'DO ___1 <- #5  // dimension 16-bit tail array #1 with 5 elements', ans: [[',']], hint: 'A comma (tail) denotes a 16-bit array.'
    }),
    L('ic8', 'intercal', 1, 'Mesh constants (#n) & Gets (<-)', 'Integer literals are prefixed with `#` (called **mesh**) and range from `#0` to `#65535`. Assignment uses the left-arrow `<-` (called **gets**).', {
      k: 'fix', code: 'DO .1 = #42', line: 1, ans: ['DO .1 <- #42'], hint: 'INTERCAL uses `<-` (gets) instead of `=` for assignment.'
    }),
    L('ic9', 'intercal', 1, 'Sparks (\') and Rabbit Ears (") for grouping', 'INTERCAL forbids parentheses `()` for expression grouping (those are strictly for line labels!). Instead, you group expressions with matching pairs of single quotes `\'...\'` (**sparks**) and double quotes `\"...\"` (**rabbit ears**).', {
      k: 'choice', q: 'Why can\'t you use `(` and `)` to group arithmetic expressions in INTERCAL?', opts: ['Parentheses are reserved for statement labels like (10)', 'INTERCAL has no expressions', 'Parentheses mean multiplication', 'They were not on 1972 keyboards'], a: 0
    }),
    P('icP1', 'intercal', 1, 'Mini Project: Polite 5-Line Assignment', 'In this 5-line program, 1 out of 5 lines uses `PLEASE` (exact 1/5 = 20% politeness!). Complete line 5 to end the program cleanly with INTERCAL\'s halt command.', {
      k: 'blank', code: 'PLEASE .1 <- #10\nDO .2 <- #20\nDO .3 <- #30\nDO READ OUT .1\nDO ___ UP', ans: [['GIVE']], hint: 'INTERCAL programs terminate with `GIVE UP`.'
    }),
    L('ic10', 'intercal', 2, 'The Mingle operator ($)', 'INTERCAL has NO `+`, `-`, `*`, or `/`. Its first binary operator is **mingle** (`$`), which takes two 16-bit values and interleaves their bits into a 32-bit result (left operand in odd bits, right in even bits)!', {
      k: 'predict', code: '// Binary: #1 = 01_2, #0 = 00_2\n// Interleaving #1 $ #0 puts 1 in bit 1 and 0 in bit 0 => 10_2\n// Decimal value of #1$#0:', ans: ['2'], hint: 'Interleaving bit `1` (left) with bit `0` (right) produces binary `10` = 2.'
    }),
    L('ic11', 'intercal', 2, 'The Select operator (~)', '**Select** (`~`) keeps only the bits of the left operand where the right operand has `1` bits, and packs them tightly to the right!', {
      k: 'predict', code: '// #5 is 101_2, #5 is 101_2.\n// Selecting bits of 101_2 where mask 101_2 has 1s packs `1` and `1` -> 11_2\n// Decimal value of #5~#5:', ans: ['3'], hint: 'The two 1-bits pack together into binary `11` = 3.'
    }),
    L('ic12', 'intercal', 2, 'Unary bitwise operators: &, V, ?', 'INTERCAL\'s three unary operators (`&` AND, `V` OR, `?` XOR) combine every bit with its right-rotated neighbor across the 16- or 32-bit word — and must be placed *between* the punctuation and variable number (e.g., `.&1`, `.V1`, `.?1`)!', {
      k: 'fix', code: 'DO .2 <- &.1  // unary AND on spot .1', line: 1, ans: ['DO .2 <- .&1  // unary AND on spot .1', 'DO .2 <- .&1'], hint: 'Place `&` right AFTER the spot `.` -> `.&1`!'
    }),
    L('ic13', 'intercal', 2, 'No operator precedence!', 'INTERCAL has NO operator precedence rules at all — any expression with more than one binary operator must be explicitly grouped using alternating sparks `\'...\'` and rabbit ears `\"...\"`.', {
      k: 'choice', q: 'How does INTERCAL resolve ambiguity when two binary operators appear in one expression?', opts: ['Select has higher precedence than mingle', 'Left-to-right automatically', 'It has no precedence; you must explicitly group with sparks \' and rabbit ears "', 'Right-to-left automatically'], a: 2
    }),
    L('ic14', 'intercal', 2, 'Building 32-bit constants with mingle', 'Since mesh `#n` only reaches 65,535, you construct 32-bit values in `:1` by mingling two 16-bit values (e.g., `#65535$#65535` yields `4,294,967,295`).', {
      k: 'predict', code: '// #1 = 01_2, #1 = 01_2\n// Interleaving #1 $ #1 yields binary 11_2.\n// Decimal value:', ans: ['3'], hint: 'Binary `11` is 3.'
    }),
    L('ic15', 'intercal', 2, 'COME FROM (label)', 'Mocking `GOTO`, INTERCAL introduced `COME FROM (n)`: execution flows normally until line `(n)` finishes, at which point control invisibly teleports to the `COME FROM (n)` statement!', {
      k: 'choice', q: 'When does `DO COME FROM (10)` cause a jump?', opts: ['When execution reaches the COME FROM line itself', 'Immediately after the statement labeled (10) finishes executing', 'Before line (10) executes', 'Only on program exit'], a: 1
    }),
    L('ic16', 'intercal', 2, 'Subroutines with NEXT & RESUME', '`DO (label) NEXT` pushes the return address onto the 79-entry NEXT stack and jumps to `(label)`. `DO RESUME #1` pops 1 return address and jumps back (and `RESUME #2` pops 2 frames at once!).', {
      k: 'blank', code: 'DO (100) ___  // call subroutine at label (100)', ans: [['NEXT']], hint: 'Subroutine calls use `NEXT`.'
    }),
    L('ic17', 'intercal', 2, 'FORGET & the Black Lagoon', '`DO FORGET #n` pops and discards `n` entries from the NEXT stack without returning — vital for preventing the infamous 80-entry stack overflow error (`E123: PROGRAM HAS DISAPPEARED INTO THE BLACK LAGOON`).', {
      k: 'choice', q: 'What does `DO FORGET #1` do?', opts: ['Deletes variable .1', 'Pops and discards 1 return address from the NEXT stack without jumping', 'Clears all abstentions', 'Halts the program'], a: 1
    }),
    L('ic18', 'intercal', 2, 'Computed COME FROM', 'C-INTERCAL even supports computed `COME FROM .1`, dynamically intercepting whichever line label currently matches the value of `.1`!', {
      k: 'choice', q: 'Why is `COME FROM` famous in programming-language history?', opts: ['It is faster than GOTO', 'It is the ultimate anti-pattern for readability because you cannot tell from line (10) alone that control jumps away after it', 'It was adopted by ISO C99', 'It eliminates the need for variables'], a: 1
    }),
    P('icP2', 'intercal', 2, 'Mini Project: Infinite Loop via COME FROM', 'Fill in the missing label so that right after `(20)` executes, control jumps back up to `(10)` via `COME FROM`.', {
      k: 'blank', code: '(10) DO COME FROM (___)\n     PLEASE .1 <- #1\n(20) DO READ OUT .1', ans: [['20']], hint: 'To loop back right after line (20) runs, COME FROM (20).'
    }),
    L('ic19', 'intercal', 2, 'ABSTAIN FROM (label) & REINSTATE', '`DO ABSTAIN FROM (10)` dynamically disables statement `(10)` so execution skips right over it until `DO REINSTATE (10)` turns it back on.', {
      k: 'blank', code: 'DO ABSTAIN FROM (10)\nDO ___ (10)  // re-enable statement (10)', ans: [['REINSTATE']], hint: 'Use `REINSTATE` to re-enable an abstained line.'
    }),
    L('ic20', 'intercal', 3, 'Abstaining from gerunds', 'You can abstain from entire *classes* of instructions using English gerunds: `DO ABSTAIN FROM CALCULATING` disables all assignments, and `DO ABSTAIN FROM READING OUT` silences all output!', {
      k: 'choice', q: 'What does `DO ABSTAIN FROM CALCULATING` disable?', opts: ['Only division', 'All assignment (`<-`) statements until reinstated', 'Only COME FROM', 'Only loops'], a: 1
    }),
    L('ic21', 'intercal', 3, 'IGNORE & REMEMBER variables', '`DO IGNORE .1` makes spot `.1` read-only — any assignment to `.1` is silently dropped until `DO REMEMBER .1` restores write access.', {
      k: 'choice', q: 'What happens if you run `DO .1 <- #99` while `.1` is being IGNORED?', opts: ['Compiler error', 'The assignment is silently ignored and .1 keeps its old value', '.1 becomes 0', 'The program halts'], a: 1
    }),
    L('ic22', 'intercal', 3, 'STASH & RETRIEVE stacks', 'Every INTERCAL variable has its own private LIFO stack! `DO STASH .1` pushes `.1`\'s current value onto its stack; `DO RETRIEVE .1` pops it back.', {
      k: 'predict', code: '// DO .1 <- #5\n// DO STASH .1\n// DO .1 <- #99\n// DO RETRIEVE .1\n// Value of .1 now:', ans: ['5'], hint: 'RETRIEVE restores the stashed value 5.'
    }),
    L('ic23', 'intercal', 3, 'GIVE UP & Classic Error Codes', 'Every INTERCAL program ends with `DO GIVE UP` (or `PLEASE GIVE UP`). Its error messages are legendary — from `E079 PROGRAMMER IS INSUFFICIENTLY POLITE` to `E774 RANDOM COMPILER BUG`.', {
      k: 'choice', q: 'Which statement cleanly terminates an INTERCAL program?', opts: ['DO EXIT', 'DO HALT', 'DO GIVE UP', 'DO STOP'], a: 2
    }),
    L('ic24', 'intercal', 3, 'WRITE IN: Spelled-out English input', '`DO WRITE IN .1` reads a number typed out as English words for each digit (e.g., `FOUR TWO` sets `.1` to `42`; `OH` or `ZERO` means `0`).', {
      k: 'predict', code: '// Input typed to `DO WRITE IN .1`: ONE ZERO FIVE\n// Integer stored in .1:', ans: ['105'], hint: 'ONE (1), ZERO (0), FIVE (5) -> 105.'
    }),
    L('ic25', 'intercal', 3, 'READ OUT: Extended Roman numeral output', '`DO READ OUT .1` prints `.1` in Roman numerals (with overlines representing ×1,000 for numbers >= 4,000). So `#42` prints `XLII`!', {
      k: 'predict', code: '// DO .1 <- #14\n// DO READ OUT .1\n// Output:', ans: ['XIV'], hint: '14 in Roman numerals is XIV.'
    }),
    L('ic26', 'intercal', 3, 'C-INTERCAL & the Turing Text Model', 'To print arbitrary ASCII text (like "Hello, world!"), C-INTERCAL reads/writes 8-bit arrays using the **Turing Text Model**, where each printed byte is computed from the bit-reversed difference with the previous byte mod 256!', {
      k: 'choice', q: 'How does C-INTERCAL print standard ASCII strings via `READ OUT ,1`?', opts: ['Direct ASCII codes in the array', 'Bit-reversed modular differences between consecutive bytes (Turing Text Model)', 'Base-3 ternary encoding', 'MIDI pitch intervals'], a: 1
    }),
    L('ic27', 'intercal', 3, 'syslib.i: Arithmetic without + or -', 'Because INTERCAL lacks `+`, `-`, `*`, and `/`, real INTERCAL programs import `syslib.i`, which implements 16-bit and 32-bit addition and multiplication purely via `$`, `~`, `&`, `V`, `?`, and `NEXT` calls!', {
      k: 'choice', q: 'How do INTERCAL programmers perform standard addition without a `+` operator?', opts: ['Using inline C', 'Calling bitwise-built subroutines in `syslib.i` via NEXT', 'Using Roman numeral concatenation', 'Addition is impossible in INTERCAL'], a: 1
    }),
    P('icP3', 'intercal', 3, 'Mini Project: Polite Roman Numeral Printer', 'Trace this polite 5-line INTERCAL program and predict the exact Roman numeral printed by `READ OUT .1`.', {
      k: 'predict', code: 'PLEASE .1 <- #1\nDO .2 <- #1\nDO :1 <- .1$.2\nDO READ OUT :1\nDO GIVE UP', ans: ['III'], hint: '#1 $ #1 = binary 11 = 3, and 3 in Roman numerals is III!'
    }),

    /* ==================== VELATO (27 new + 3 existing = 30) ==================== */
    L('ve4', 'velato', 1, 'MIDI files & the 12-tone chromatic scale', 'Velato compiles standard `.mid` MIDI files. Every note is reduced to its 12-tone chromatic pitch class (C, C#, D, D#, E, F, F#, G, G#, A, A#, B) modulo 12.', {
      k: 'choice', q: 'How many distinct pitch classes exist in Velato\'s chromatic interval system?', opts: ['7', '8', '12', '88'], a: 2
    }),
    L('ve5', 'velato', 1, 'The Command Root Note', 'The very first note of a Velato score sets the **command root note**. All subsequent commands are measured as chromatic semitone intervals above that root note!', {
      k: 'choice', q: 'What is the sole purpose of the very first note in a Velato program?', opts: ['It always prints a space', 'It establishes the initial command root note', 'It sets the program tempo', 'It declares an integer'], a: 1
    }),
    L('ve6', 'velato', 1, 'Octave, rhythm & velocity freedom', 'Velato ignores octave, note duration, rests, tempo, and loudness (velocity). C3 played as a soft quarter note and C5 played as a loud whole note have the exact same meaning!', {
      k: 'choice', q: 'Which musical property actually determines program semantics in Velato?', opts: ['Tempo (BPM)', 'Note duration', 'Pitch-class interval relative to the command root note', 'Instrument timbre'], a: 2
    }),
    L('ve7', 'velato', 1, 'Changing the Command Root (minor 2nd)', 'Playing a **minor 2nd** (1 semitone above the current command root) triggers `Change Root`: the very next note becomes the new command root, letting composers modulate into new musical keys!', {
      k: 'predict', code: '// Current command root = C.\n// Minor 2nd (1 semitone up) = C# -> triggers Change Root.\n// Next note is G. What is the new command root?', ans: ['G'], hint: 'The note immediately after the minor 2nd becomes the new root: G.'
    }),
    L('ve8', 'velato', 1, 'Core command intervals: Let (m3) & Print (M6)', 'Above the command root: a **minor 3rd** (3 semitones, e.g. Eb above C) starts a `Let` assignment, and a **major 6th** (9 semitones, e.g. A above C) starts a `Print` statement!', {
      k: 'blank', code: '// Command root = C.\n// Interval of 9 semitones (A) executes which command? ___', ans: [['Print']], hint: 'Major 6th (9 semitones) is `Print`.'
    }),
    L('ve9', 'velato', 1, 'Loop & branch command intervals', 'Control flow uses familiar harmonic intervals: **major 3rd** (4) = `While`, **perfect 4th** (5) = `End While`, **tritone** (6) = `Declare`, **perfect 5th** (7) = `If`, **minor 6th** (8) = `Else`, and **minor 7th** (10) = `End If`.', {
      k: 'choice', q: 'With command root C, which note (7 semitones / perfect 5th above C) begins an `If` statement?', opts: ['E', 'F', 'G', 'A'], a: 2
    }),
    P('veP1', 'velato', 1, 'Mini Project: Decode a 3-Command Motif', 'With command root = C, decode this sequence of top-level command notes: `F#` (6), `Eb` (3), `A` (9). What three commands do they represent in order?', {
      k: 'choice', q: 'Root = C: F# (6), Eb (3), A (9) decodes to:', opts: ['Declare, Let, Print', 'If, While, Print', 'Let, Declare, Else', 'Print, Let, End If'], a: 0
    }),
    L('ve10', 'velato', 2, 'Declaring variables & types (tritone)', '`Declare` (6 semitones / tritone) is followed by a type interval (`Int`, `Double`, `Char`, or `String`) and a note sequence naming the variable.', {
      k: 'choice', q: 'Which interval from the command root introduces a variable declaration (`Declare`)?', opts: ['Minor 2nd (1)', 'Minor 3rd (3)', 'Tritone / Diminished 5th (6)', 'Major 6th (9)'], a: 2
    }),
    L('ve11', 'velato', 2, 'Naming variables with note sequences', 'Velato has no ASCII identifiers — variables are named by intervals/note sequences! Reusing the same pitch-class motif refers to the same variable throughout the piece.', {
      k: 'choice', q: 'How are variable names represented in a Velato MIDI file?', opts: ['Embedded MIDI text lyrics', 'Sequences of note pitch classes', 'Track numbers', 'Velocity values'], a: 1
    }),
    L('ve12', 'velato', 2, 'Encoding integer & character literals', 'Numeric and character values are encoded as sequences of chromatic intervals (each interval supplying digits or value components) terminated by the root note.', {
      k: 'choice', q: 'How does Velato represent literal integers and characters in MIDI?', opts: ['By note duration in milliseconds', 'By sequences of chromatic pitch intervals relative to the root', 'By MIDI channel volume', 'By pitch bend'], a: 1
    }),
    L('ve13', 'velato', 2, 'Pitch-class arithmetic (mod 12)', 'Intervals always wrap modulo 12: if the command root is `G` (pitch 7) and you play `D` (pitch 2), the interval is `(2 - 7 + 12) % 12 = 7` semitones — a perfect 5th (`If`)!', {
      k: 'predict', code: '// Pitch classes: C=0, C#=1, D=2, Eb=3, E=4, F=5, F#=6, G=7, Ab=8, A=9, Bb=10, B=11\n// Root = G (7), Note = E (4).\n// Interval = (4 - 7 + 12) % 12 = ?', ans: ['9'], hint: '(4 - 7 + 12) = 9 semitones (Major 6th = Print!).'
    }),
    L('ve14', 'velato', 2, 'Chord ordering in MIDI files', 'When a composer writes a simultaneous chord (multiple notes at the exact same MIDI tick), Velato reads those notes in order from **lowest pitch to highest pitch**.', {
      k: 'choice', q: 'When three notes sound simultaneously in a Velato chord, in what order does the compiler read them?', opts: ['Highest pitch to lowest pitch', 'Lowest pitch to highest pitch', 'Random order', 'Chords are forbidden'], a: 1
    }),
    L('ve15', 'velato', 2, 'Prefix (Polish) expression syntax', 'Inside `Let`, `Print`, `If`, or `While`, Velato expressions use prefix notation: the operator interval comes *first*, followed by its left operand and right operand.', {
      k: 'choice', q: 'In Velato\'s prefix expression syntax, how is `2 + 3` ordered?', opts: ['2, 3, +', '2, +, 3', '+, 2, 3', '(2 + 3)'], a: 2
    }),
    L('ve16', 'velato', 2, 'Arithmetic operator intervals', 'Inside an expression, specific harmonic intervals select `+`, `-`, `*`, `/`, and `%`, turning nested arithmetic into flowing melodic arpeggios.', {
      k: 'choice', q: 'Why do nested prefix expressions in Velato naturally form long melodic phrases?', opts: ['Each operator and operand emits additional pitch intervals before the statement ends', 'Because MIDI requires 4/4 time', 'Because operators repeat 4 times', 'Because Velato adds automatic trills'], a: 0
    }),
    L('ve17', 'velato', 2, 'Comparison & boolean expressions', 'Conditional expressions for `If` and `While` encode equality (`=`), inequality (`!=`), `<`, `>`, and boolean `And`/`Or`/`Not` using dedicated expression intervals.', {
      k: 'blank', code: '// Which two control-flow commands in Velato require a boolean condition expression?\n// `If` and `___`', ans: [['While']], hint: '`While` takes a boolean condition.'
    }),
    L('ve18', 'velato', 2, 'Avoiding accidental command swallows', 'Because Velato has no semicolons, every expression must supply the exact number of operand notes expected by its operators — otherwise the compiler consumes the next command\'s note as an operand!', {
      k: 'choice', q: 'What happens if a prefix `+` expression in Velato is missing its second operand note?', opts: ['The compiler defaults the second operand to 0', 'The compiler swallows the next statement\'s starting note as the second operand, desynchronizing the score', 'The MIDI player stops', 'It triggers Change Root'], a: 1
    }),
    P('veP2', 'velato', 2, 'Mini Project: Key-Transposed Print', 'You modulate the command root from `C` (0) to `D` (2). Which note (pitch class 0..11) now triggers `Print` (major 6th = 9 semitones above the new root)?', {
      k: 'predict', code: '// New root = D (2). Print = +9 semitones.\n// (2 + 9) % 12 = 11 -> which note name (C, D, E, F, G, A, B)?', ans: ['B'], hint: 'Pitch class 11 is B (9 semitones above D).'
    }),
    L('ve19', 'velato', 2, 'While / End While as musical refrains', '`While` (M3, 4 semitones) opens a loop body and `End While` (P4, 5 semitones) closes it. Musically, composers often give the loop body a distinct rhythmic ostinato.', {
      k: 'predict', code: '// Root = C (0). End While is a Perfect 4th (+5 semitones).\n// Which note closes a While loop when Root = C?', ans: ['F'], hint: '5 semitones above C is F.'
    }),
    L('ve20', 'velato', 3, 'If / Else / End If harmonic blocks', '`If` (P5, 7), optional `Else` (m6, 8), and `End If` (m7, 10) form a rising chromatic cadence (G -> Ab -> Bb in key of C) that mirrors classical tension and resolution.', {
      k: 'fix', code: '// Root = C: closing an If block with F (End While)\nEnd While (F)', line: 2, ans: ['End If (Bb)', 'Bb', 'End If'], hint: 'An `If` block must be closed by `End If` (minor 7th = Bb), not `End While` (F).'
    }),
    L('ve21', 'velato', 3, 'Why Velato naturally sounds like jazz', 'Notice Velato\'s command set in key of C: Eb (m3), E (M3), F (P4), F# (b5), G (P5), Ab (b6), A (M6), Bb (b7). Those blue notes (m3, b5, b7) plus 6ths naturally form a **jazz / blues** harmonic vocabulary!', {
      k: 'choice', q: 'Why do raw Velato programs famously sound like jazz improvisations?', opts: ['The compiler injects swing rhythm automatically', 'Its command intervals heavily favor 3rds, 6ths, tritones (b5), and minor 7ths', 'It only allows saxophone MIDI patches', 'It runs at 120 BPM'], a: 1
    }),
    L('ve22', 'velato', 3, 'Modulating keys with Change Root', 'By inserting a minor 2nd (`Change Root`) followed by a new tonic, a Velato composer can shift from C major to G major or Eb minor mid-program — turning control flow into real harmonic modulation!', {
      k: 'choice', q: 'Why do Velato composers deliberately insert `Change Root` (m2) notes even when not required by logic?', opts: ['To free memory', 'To modulate into new musical keys and shape aesthetic harmony', 'To speed up execution', 'To declare arrays'], a: 1
    }),
    L('ve23', 'velato', 3, 'Rhythmic & octave sculpting', 'Once the pitch classes are locked in by program logic, the composer has 100% creative freedom over rhythm, syncopation, rests, tempo, dynamics, and octave leaps to make the code genuinely musical.', {
      k: 'choice', q: 'If you move a Velato note up by 2 octaves and double its duration, how does the compiled program change?', opts: ['Numeric literals double', 'It does not change at all — compiled semantics are identical', 'Loops run twice as fast', 'Compilation fails'], a: 1
    }),
    L('ve24', 'velato', 3, 'Accompaniment & multi-track MIDI files', 'Standard Velato compiles the primary melody/lead track, allowing composers to layer basslines, percussion, or pad harmonies on separate accompaniment tracks (or craft chord voicings carefully) without breaking the code.', {
      k: 'choice', q: 'How can a composer add drums or bass accompaniment to a Velato piece without corrupting the code?', opts: ['Put accompaniment on non-compiled MIDI tracks/channels outside the active program track', 'Set their volume to 0', 'Use only C notes', 'Put them after End If'], a: 0
    }),
    L('ve25', 'velato', 3, 'Arpeggiating chords cleanly', 'Because simultaneous notes are read bottom-to-top, a composer can turn a 3-note command sequence (like `Print` + variable) into a lush piano chord simply by placing the first note lowest and the last note highest!', {
      k: 'predict', code: '// You want Velato to read notes in order: A, then C, then E.\n// Which note must be placed at the LOWEST octave in a simultaneous chord?', ans: ['A'], hint: 'Velato reads simultaneous chord notes from lowest pitch to highest pitch.'
    }),
    L('ve26', 'velato', 3, 'Musical polyglots & esoteric art', 'Velato belongs to the **esoteric art-language** movement (alongside Piet and Shakespeare), where the source artifact is simultaneously an executable algorithm and a standalone aesthetic work.', {
      k: 'choice', q: 'Which pair of esoteric languages BOTH treat an artistic medium directly as executable source code?', opts: ['C and Assembly', 'Piet (visual art) and Velato (MIDI music)', 'SQL and JSON', 'INTERCAL and Bash'], a: 1
    }),
    L('ve27', 'velato', 3, 'Compiler target & .NET IL heritage', 'Daniel Temkin\'s original Velato compiler parses `.mid` files into an AST and emits `.NET` CIL executables — proving even a musical interval language compiles cleanly through standard compiler phases (lexer -> parser -> codegen)!', {
      k: 'choice', q: 'What standard compiler architecture does the official Velato compiler use?', opts: ['MIDI note stream -> Lexer/Parser (intervals to AST) -> Code Generator (.NET executable)', 'Audio FFT spectrogram -> Neural Network', 'Direct x86 machine code inside MIDI headers', 'Transpiling to Piet PNGs'], a: 0
    }),
    P('veP3', 'velato', 3, 'Mini Project: Key-Modulating Loop Score', 'Start with Root = `C` (0). Play `C#` (Change Root) -> `F` (5, new root). Next, play `A` (9) to start a `While` loop (`(9 - 5) % 12 = 4` = M3!). Which note closes that `While` loop (`End While` = +5 semitones above `F`)?', {
      k: 'predict', code: '// New root = F (pitch 5). End While = +5 semitones.\n// (5 + 5) % 12 = 10 -> note name (Bb or A#):', ans: ['Bb', 'A#'], hint: '5 semitones above F is Bb (or A#).'
    })
  ];

  const PACK = { meta, units, lessons };
  if (typeof globalThis !== 'undefined') {
    (globalThis._CL_PACKS = globalThis._CL_PACKS || []).push(PACK);
    if (typeof CodeLessons !== 'undefined' && CodeLessons.registerPack) CodeLessons.registerPack(PACK);
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = PACK;
})();
