// College-course pack: Esoteric Languages & Computational Theory Track
// (Brainfuck, Ook!, Cow, Whitespace, Deadfish, Slashes ///, Thue, HQ9+)
// Every course progresses from Beginner (1) -> Intermediate (2) -> Advanced (3) with unit lecture guides,
// syntax cheat sheets, mini projects, boss challenges, and open-source theory references.
(() => {
  const L = (id, lang, lv, t, teach, ex, extra) => Object.assign({ id, lang, lv, t, teach, ex }, extra || {});
  const P = (id, lang, lv, t, teach, ex, extra) => Object.assign(L(id, lang, lv, t, teach, ex, extra), { proj: 1 });

  const meta = {
    bf: {
      code: 'CS 410',
      track: 'Esoteric & Computability',
      hours: '15–22 hrs',
      prereq: 'Basic loops and ASCII encoding helpful',
      summary: 'A computational theory and low-level programming course in Urban Müller\'s Brainfuck: Turing tape memory, 8-symbol instruction set, cell arithmetic, zeroing and copying idioms, conditionals, multiplication, optimizing compilers, and formal Turing completeness.',
      outcomes: [
        'Trace Brainfuck tape states, data pointer movement, and 8-bit wrapping cell arithmetic by hand',
        'Construct canonical idioms: zeroing loops [-], destructive moves, non-destructive copies, and if/else guards',
        'Generate arbitrary ASCII strings efficiently using factorized multiplication loops',
        'Design multi-cell algorithms for addition, subtraction, multiplication, and comparison',
        'Prove Brainfuck\'s Turing completeness via reduction from P\'\' and build optimizing BF-to-C/IR compilers'
      ],
      resources: [
        { name: 'Esolangs Wiki — Brainfuck', kind: 'Open Community Reference', url: 'https://esolangs.org/wiki/Brainfuck' },
        { name: 'Brainfuck Algorithms Guide (Esolangs)', kind: 'Open Algorithm Compendium', url: 'https://esolangs.org/wiki/Brainfuck_algorithms' },
        { name: 'Corrado Böhm — On a Family of Turing Machines (P\'\')', kind: 'Foundational CS Paper (1964)', url: 'https://en.wikipedia.org/wiki/P%E2%80%B2%E2%80%B2' },
        { name: 'Eli Bendersky — Adventures in JIT Compilation (Brainfuck)', kind: 'Free Technical Series', url: 'https://eli.thegreenplace.net/2017/adventures-in-jit-compilation-part-1-an-interpreter/' }
      ]
    },
    ook: {
      code: 'CS 411',
      track: 'Esoteric & Computability',
      hours: '10–15 hrs',
      prereq: 'Brainfuck (CS 410) helpful but not required',
      summary: 'A study of lexical isomorphism and minimalist Turing machines through David Morgan-Mar\'s Ook!: encoding all 8 Brainfuck operations as pairs of orangutan punctuation tokens, tape manipulation, ASCII generation, and formal language equivalence.',
      outcomes: [
        'Decode and encode all 8 Ook! two-word commands without a lookup table',
        'Write loops, cell clears, moves, and ASCII output routines directly in Ook!',
        'Verify token-pair parity and diagnose malformed odd-token Ook! programs',
        'Prove exact 1-to-1 lexical isomorphism between Ook! and Brainfuck',
        'Build a bidirectional Ook! <-> Brainfuck transpiler and lexer'
      ],
      resources: [
        { name: 'DM\'s Esoteric Programming Languages — Ook!', kind: 'Official Language Spec', url: 'https://www.dangermouse.net/esoteric/ook.html' },
        { name: 'Esolangs Wiki — Ook!', kind: 'Open Community Reference', url: 'https://esolangs.org/wiki/Ook!' },
        { name: 'Esolangs Wiki — Trivial Brainfuck Substitution', kind: 'Open Theory Article', url: 'https://esolangs.org/wiki/Trivial_brainfuck_substitution' }
      ]
    },
    cow: {
      code: 'CS 412',
      track: 'Esoteric & Computability',
      hours: '12–18 hrs',
      prereq: 'Basic familiarity with tape machines or Brainfuck',
      summary: 'A deep dive into Sean Heber\'s COW programming language: its 12 case-sensitive moo instructions, auxiliary register (MMM), instant zeroing (OOO), dual numeric/ASCII I/O, and self-referential dynamic instruction execution via mOO.',
      outcomes: [
        'Distinguish all 12 case-sensitive COW commands and their exact numeric opcodes (0–11)',
        'Use the MMM register and OOO clear instruction to simplify data movement compared to Brainfuck',
        'Control execution with MOO/moo loops and choose between character (Moo) and integer (OOM/oom) I/O',
        'Trace dynamic opcode dispatch with mOO and avoid infinite self-execution loops (opcode 3)',
        'Compare COW\'s expressiveness and computational equivalence with standard Turing machines'
      ],
      resources: [
        { name: 'Esolangs Wiki — COW', kind: 'Open Community Reference', url: 'https://esolangs.org/wiki/COW' },
        { name: 'COW Official Specification Mirror', kind: 'Language Specification', url: 'https://bigzaphod.github.io/COW/' },
        { name: 'Turing Machine Equivalence & Tape Models', kind: 'Open Theory Reference', url: 'https://en.wikipedia.org/wiki/Turing_machine_equivalents' }
      ]
    },
    whitespace: {
      code: 'CS 413',
      track: 'Esoteric & Computability',
      hours: '14–20 hrs',
      prereq: 'Binary representation (CS 150) recommended',
      summary: 'Stack-based virtual machines and invisible syntax in Edwin Brady and Chris Morris\'s Whitespace: prefix-free IMP encoding using Space, Tab, and Line Feed, signed binary literals, stack/heap architecture, subroutines, and polyglot steganography.',
      outcomes: [
        'Decode Instruction Modification Parameters (IMPs) from Space (S), Tab (T), and Line Feed (L)',
        'Encode and decode arbitrary signed integers and jump labels in Space/Tab binary',
        'Program stack operations, integer arithmetic, and random-access heap load/store routines',
        'Implement conditionals, loops, and call-stack subroutines with proper program termination (LLL)',
        'Construct valid polyglot files embedding Whitespace programs invisibly inside host languages'
      ],
      resources: [
        { name: 'Esolangs Wiki — Whitespace', kind: 'Open Community Reference', url: 'https://esolangs.org/wiki/Whitespace' },
        { name: 'Whitespace Tutorial & Specification Archive', kind: 'Original Language Spec', url: 'https://web.archive.org/web/20150618184706/http://compsoc.dur.ac.uk/whitespace/tutorial.php' },
        { name: 'Huffman & Prefix-Free Codes (Open Textbook)', kind: 'Free Theory Reference', url: 'https://en.wikipedia.org/wiki/Prefix_code' }
      ]
    },
    deadfish: {
      code: 'CS 414',
      track: 'Esoteric & Computability',
      hours: '8–12 hrs',
      prereq: 'None — great introduction to computability boundaries',
      summary: 'A focused study of Jonathan Todd Skinner\'s Deadfish: its 4 commands (i, d, s, o), single accumulator, notorious -1/256 reset rule, shortest-path integer synthesis via squaring, non-Turing-completeness, and clean interpreter implementation.',
      outcomes: [
        'Trace Deadfish accumulator states including the exact post-command reset at -1 and 256',
        'Synthesize target integers in minimal instruction count using squaring (s) and decrements (d)',
        'Understand why Deadfish lacks branching, memory, and loops and therefore is not Turing-complete',
        'Compare Deadfish with extensions like Deadfish~ (ASCII printing and bounded loops)',
        'Implement a spec-compliant Deadfish interpreter and BFS shortest-program generator'
      ],
      resources: [
        { name: 'Esolangs Wiki — Deadfish', kind: 'Open Community Reference', url: 'https://esolangs.org/wiki/Deadfish' },
        { name: 'Esolangs Wiki — Deadfish~', kind: 'Extension Specification', url: 'https://esolangs.org/wiki/Deadfish~' },
        { name: 'Finite Automata & Non-Turing-Complete Models', kind: 'Open CS Reference', url: 'https://en.wikipedia.org/wiki/Finite-state_machine' }
      ]
    },
    slashes: {
      code: 'CS 415',
      track: 'Esoteric & Computability',
      hours: '14–20 hrs',
      prereq: 'Basic familiarity with string replacement or regex helpful',
      summary: 'Minimalist string-rewriting computation in Tanner Swett\'s Slashes (///): literal emission, /pattern/replacement/ rules, backslash escaping, repeated substitution loops, self-modifying code, and Turing completeness via Bitwise Cyclic Tag.',
      outcomes: [
        'Trace /// execution step-by-step from left to right across literals and substitution rules',
        'Escape slashes and backslashes accurately to construct nested, self-modifying rewrite rules',
        'Build loops, counters, and unary arithmetic purely through repeated pattern replacement',
        'Construct programs that synthesize new /pattern/replacement/ instructions at runtime',
        'Explain how /// achieves Turing completeness by simulating Bitwise Cyclic Tag (BCT)'
      ],
      resources: [
        { name: 'Esolangs Wiki — /// (Slashes)', kind: 'Open Community Reference', url: 'https://esolangs.org/wiki////' },
        { name: 'Esolangs Wiki — Bitwise Cyclic Tag', kind: 'Open Computability Reference', url: 'https://esolangs.org/wiki/Bitwise_Cyclic_Tag' },
        { name: 'String Rewriting Systems Overview', kind: 'Formal Language Theory', url: 'https://en.wikipedia.org/wiki/Semi-Thue_system' }
      ]
    },
    thue: {
      code: 'CS 416',
      track: 'Esoteric & Computability',
      hours: '14–20 hrs',
      prereq: 'Basic exposure to grammars or state machines helpful',
      summary: 'Formal language theory in action with John Colagioia\'s Thue: semi-Thue string-rewriting grammars, ::= production rules, non-deterministic execution, ~ output and ::: input side effects, deterministic state encoding, and the Chomsky hierarchy.',
      outcomes: [
        'Write valid Thue rule sections, ::= separators, and initial dataspace strings',
        'Analyze non-deterministic rule selection, confluence, and termination conditions',
        'Perform I/O using ~ output rules and ::: stdin substitution rules',
        'Engineer deterministic algorithms (like binary incrementers) using traveling marker symbols',
        'Connect Thue to Type-0 unrestricted grammars, Markov algorithms, and the Post correspondence / word problem'
      ],
      resources: [
        { name: 'Esolangs Wiki — Thue', kind: 'Open Community Reference', url: 'https://esolangs.org/wiki/Thue' },
        { name: 'Semi-Thue Systems & Word Problem', kind: 'Formal Theory Reference', url: 'https://en.wikipedia.org/wiki/Semi-Thue_system' },
        { name: 'Chomsky Hierarchy (Unrestricted Type-0 Grammars)', kind: 'CS Theory Reference', url: 'https://en.wikipedia.org/wiki/Chomsky_hierarchy' }
      ]
    },
    hq9: {
      code: 'CS 417',
      track: 'Esoteric & Computability',
      hours: '6–10 hrs',
      prereq: 'None — lighthearted gateway to computability & quines',
      summary: 'A sharp, rigorous look at Cliff L. Biffle\'s joke language HQ9+: its four commands (H, Q, 9, +), quine theory and Kleene\'s recursion theorem, hidden accumulator semantics, formal non-Turing-completeness, HQ9++ extensions, and interpreter design.',
      outcomes: [
        'Predict exact output for any combination of H, Q, 9, and + including mixed-case and ignored characters',
        'Explain what a quine is, why Q trivializes it, and how real quines work in Turing-complete languages',
        'Prove why HQ9+ cannot compute general functions, read input, or branch on its accumulator',
        'Survey HQ9+ derivatives including HQ9++ (object creation) and HQ9+B',
        'Build a clean, spec-compliant HQ9+ interpreter in under 20 lines of code'
      ],
      resources: [
        { name: 'Esolangs Wiki — HQ9+', kind: 'Open Community Reference', url: 'https://esolangs.org/wiki/HQ9%2B' },
        { name: 'Esolangs Wiki — Joke Languages', kind: 'Esoteric Taxonomy', url: 'https://esolangs.org/wiki/Joke_language_list' },
        { name: 'Quines (Self-Reproducing Programs) — David Madore', kind: 'Classic CS Essay', url: 'http://www.madore.org/~david/computers/quine.html' }
      ]
    }
  };

  const units = {
    bf: [
      ['Tape Architecture & The 8 Commands', 'tape model; data pointer; 8-bit wrapping cells; > < + -; ignored comments', 'bf1 bf4 bf5 bf6 bf7', {
        overview: 'Brainfuck operates on a linear array (tape) of at least 30,000 byte cells initialized to 0, with a movable data pointer starting at cell 0. Only 8 characters (`> < + - . , [ ]`) are commands; every other character is ignored as a comment.',
        syntax: '>  move pointer right    <  move pointer left\n+  increment cell        -  decrement cell\n.  output ASCII byte     ,  read 1 byte\n[  jump past ] if 0      ]  jump back to [ if != 0',
        pitfalls: 'Forgetting which cell the pointer currently rests on is the #1 bug in Brainfuck. Always track pointer offsets with inline comments.'
      }],
      ['Cell Arithmetic & Zeroing Idioms', '8-bit wrap-around; 0 - 1 = 255; zeroing loop [-]; fast clearing; pointer hygiene', 'bf8 bf9 bf10 bf11 bfP1', {
        overview: 'Standard Brainfuck cells are unsigned 8-bit bytes (0–255) that wrap modulo 256: decrementing 0 yields 255, and incrementing 255 yields 0. Clearing a cell to 0 without knowing its value uses the universal idiom `[-]`.',
        syntax: '[-]          set current cell to 0\n[+]          also sets 8-bit wrapping cell to 0 (slower for small values)\n+++++[-]     add 5 then clear back to 0',
        pitfalls: 'Leaving non-zero garbage in temporary cells breaks subsequent `[...]` loops and addition routines.'
      }],
      ['Loops, Moving & Copying Cells', 'destructive move [->+<]; non-destructive copy with temp cell; addition; subtraction; loop invariants', 'bf2 bf12 bf13 bf14 bf15', {
        overview: 'Because Brainfuck has no assignment operator, you move a value by decrementing the source cell while incrementing a target cell in a loop: `[->+<]`. To copy without destroying the source, pour it into two targets and pour one back.',
        syntax: '[->+<]             add cell 0 into cell 1 (zeros cell 0)\n[->+>+<<]>>[-<<+>>]<<   copy cell 0 into cell 1 using cell 2 as temp',
        pitfalls: 'A loop `[...]` whose net pointer shift is non-zero will march across the tape until it hits a 0 cell — useful for scanning, fatal if unintended.'
      }],
      ['ASCII I/O & Character Generation', 'ASCII codes; printing with .; reading with ,; EOF conventions; factorized string loops', 'bf3 bf16 bf17 bf18 bfP2', {
        overview: '`.` prints the current cell as an ASCII character (e.g., 65 is `A`, 48 is `0`, 10 is newline). Instead of writing 65 `+` signs, Brainfuck programmers factor numbers like `8 * 8 + 1` using a counter loop.',
        syntax: '++++++++[>++++++++<-]>+.   // 8*8 + 1 = 65 -> prints "A"\n,[.,]                      // cat program: echo input until 0/EOF',
        pitfalls: 'Different BF interpreters handle EOF on `,` differently: setting cell to 0, setting cell to 255 (-1), or leaving the cell unchanged.'
      }],
      ['Conditionals, Comparisons & Multiplication', 'if-nonzero guards; if/else flags; logical NOT; multiplication loops; division by repeated subtraction', 'bf19 bf20 bf21 bf22 bf23', {
        overview: 'An `if (x != 0)` block is simply a loop that zeroes its own condition cell before `]`: `[ ... [-] ]`. Combining an else-flag initialized to 1 gives full `if / else` branching, and nested loops implement multiplication.',
        syntax: 'if x != 0 (destructive):  [ ... [-] ]\nmultiply c0*c1 -> c2:     [>[->+>+<<]>>[-<<+>>]<<<-]',
        pitfalls: 'If an `if` guard forgets to zero its condition cell (or leaves the pointer on a non-zero cell at `]`), it turns into an infinite loop.'
      }],
      ['Turing Completeness, Compilers & Optimizers', 'P\'\' reduction; Turing equivalence; run-length contraction; clear-loop optimization; JIT compilation', 'bf24 bf25 bf26 bf27 bfP3', {
        overview: 'Brainfuck is formally Turing-complete (with an unbounded tape) because it maps directly onto Corrado Böhm\'s P\'\' language. Modern BF compilers collapse runs like `+++++` into `add *p, 5`, recognize `[-]` as `*p = 0`, and fuse multiply-add loops into O(1) instructions.',
        syntax: '+++++       -> *ptr += 5;\n[-]         -> *ptr = 0;\n[->+++<]    -> ptr[1] += ptr[0] * 3; ptr[0] = 0;',
        pitfalls: 'Optimizing `[->+<]` into `ptr[1] += ptr[0]; ptr[0] = 0` is only valid when the loop body has net pointer offset 0 and decrements cell 0 by 1 (not 2, which could infinite-loop on odd numbers).'
      }]
    ],
    ook: [
      ['Orangutan Lexicon & Syntax Pairs', '3 tokens (Ook. Ook? Ook!); 2-word instruction pairs; comment filtering; Terry Pratchett origin', 'ok1 ok2 ok4 ok5 ok6', {
        overview: 'Ook! was designed by David Morgan-Mar so orangutans (specifically the Librarian from Discworld) can read and write Turing-complete code. It uses only three words — `Ook.`, `Ook?`, and `Ook!` — combined into two-word pairs.',
        syntax: 'Ook. Ook?  (>)   Ook? Ook.  (<)\nOok. Ook.  (+)   Ook! Ook!  (-)\nOok! Ook.  (.)   Ook. Ook!  (,)\nOok! Ook?  ([)   Ook? Ook!  (])',
        pitfalls: 'An Ook! program must contain an EVEN number of `Ook` tokens; a stray extra `Ook.` causes a syntax error.'
      }],
      ['Pointer Movement & Cell Arithmetic', 'tape cells; Ook. Ook. increments; Ook! Ook! decrements; pointer navigation; wrapping', 'ok3 ok7 ok8 ok9 okP1', {
        overview: 'Beneath its humorous syntax, Ook! shares the exact same tape memory model as Brainfuck: cells start at 0, `Ook. Ook.` increments, `Ook! Ook!` decrements, `Ook. Ook?` moves right, and `Ook? Ook.` moves left.',
        syntax: 'Ook. Ook. Ook. Ook.   // cell[0] = 2\nOok. Ook? Ook. Ook.   // move right, cell[1] = 1',
        pitfalls: 'Confusing `Ook. Ook?` (`>`, move right) with `Ook? Ook.` (`<`, move left) reverses all tape offsets.'
      }],
      ['Loops & Cell Clearing in Ook!', 'Ook! Ook? ([); Ook? Ook! (]); zeroing loop; nested loops; bracket matching', 'ok10 ok11 ok12 ok13 ok14', {
        overview: 'Loops open with `Ook! Ook?` (skip forward if current cell is 0) and close with `Ook? Ook!` (jump back if current cell is non-zero). Clearing a cell to 0 is `Ook! Ook? Ook! Ook! Ook? Ook!`.',
        syntax: 'Ook! Ook? Ook! Ook! Ook? Ook!   // [-] zero current cell',
        pitfalls: 'Because every command looks visually similar, mismatched `Ook! Ook?` and `Ook? Ook!` pairs are easy to miss without indentation.'
      }],
      ['I/O, ASCII & Phrase Translation', 'Ook! Ook. output; Ook. Ook! input; ASCII synthesis; cat loop; verbosity factor', 'ok15 ok16 ok17 ok18 okP2', {
        overview: '`Ook! Ook.` outputs the current cell as an ASCII character, and `Ook. Ook!` reads one byte from input. Every single Brainfuck character expands to 9–10 characters in Ook!, giving a ~10x source size blowup.',
        syntax: 'Ook. Ook! Ook! Ook? Ook! Ook. Ook. Ook! Ook? Ook!   // ,[.,] cat loop',
        pitfalls: 'Swapping `Ook! Ook.` (print) and `Ook. Ook!` (read) makes a program hang waiting for input instead of printing.'
      }],
      ['Multi-Cell Algorithms & Copying', 'cell moves; addition; subtraction; non-destructive copy; multiplication in Ook!', 'ok19 ok20 ok21 ok22 ok23', {
        overview: 'Every Brainfuck algorithm translates directly into Ook! instruction-for-instruction. Moving cell 0 into cell 1 (`[->+<]`) becomes six Ook! pairs.',
        syntax: '// [->+<]\nOok! Ook? Ook! Ook! Ook. Ook? Ook. Ook. Ook? Ook. Ook? Ook!',
        pitfalls: 'Forgetting the final `Ook? Ook.` inside a move loop shifts the pointer right on every iteration instead of returning to the counter cell.'
      }],
      ['Isomorphism, Transpilation & Turing Equivalence', 'trivial Brainfuck substitution; bijection; lexer design; token pairing; computability', 'ok24 ok25 ok26 ok27 okP3', {
        overview: 'Ook! is the classic example of a Trivial Brainfuck Substitution (TBS): a 1-to-1 bijection between 8 syntax tokens and Brainfuck\'s 8 commands. Because the bijection is computable in linear time, Ook! is trivially Turing-complete.',
        syntax: 'Map = { ".?": ">", "?.": "<", "..": "+", "!!": "-", "!.": ".", ".!": ",", "!?": "[", "?!": "]" }',
        pitfalls: 'A naive parser that splits on spaces fails when Ook! tokens are separated by newlines or tabs; always tokenize with regex `/Ook[.?!]/g`.'
      }]
    ],
    cow: [
      ['The 12-Instruction Bovine Lexicon', 'case sensitivity; 12 moo variants; opcodes 0-11; comment ignoring; COW vs BF', 'cw1 cw2 cw3 cw4 cw5', {
        overview: 'Created by Sean Heber in 2003, COW expands Brainfuck\'s 8 commands to 12 case-sensitive variations of the word "moo", each numbered 0–11. Any text not matching one of the 12 exact spellings is ignored.',
        syntax: '0:moo  1:mOo  2:moO  3:mOO  4:Moo  5:MOo\n6:MoO  7:MOO  8:OOO  9:MMM  10:OOM 11:oom',
        pitfalls: 'COW is strictly case-sensitive: `MoO` increments the cell, `MOo` decrements it, `moO` moves right, and `mOo` moves left.'
      }],
      ['Tape Navigation & Cell Arithmetic', 'moO right; mOo left; MoO +1; MOo -1; unbounded integer cells', 'cw6 cw7 cw8 cw9 cwP1', {
        overview: 'COW uses an unbounded array of integer memory cells starting at 0. Movement (`moO`/`mOo`) and arithmetic (`MoO`/`MOo`) mirror Brainfuck\'s `> < + -`, though COW cells are typically signed integers rather than 8-bit bytes.',
        syntax: 'MoO MoO MoO   // cell[0] = 3\nmoO MoO       // cell[1] = 1\nmOo MOo       // back to cell[0], now 2',
        pitfalls: 'Mixing up `mOo` (pointer left) and `MOo` (decrement cell) is the most common typo in COW.'
      }],
      ['The Register (MMM) & Zeroing (OOO)', 'MMM toggle copy/paste; OOO instant clear; register state; swapping cells', 'cw10 cw11 cw12 cw13 cw14', {
        overview: 'COW adds two huge conveniences over Brainfuck: `OOO` zeroes the current cell in a single instruction (no `[-]` loop needed), and `MMM` toggles a single auxiliary register — copying the current cell into the register if empty, or pasting and clearing the register if full.',
        syntax: 'MMM      // register empty -> reg = cell[p]\nmoO MMM  // register full  -> cell[p+1] = reg, reg = empty\nOOO      // cell[p+1] = 0',
        pitfalls: 'Calling `MMM` twice on the same cell copies and immediately pastes back; forgetting whether the register is currently full or empty corrupts later copies.'
      }],
      ['Loops (MOO/moo) & Dual-Mode I/O', 'MOO loop start; moo loop end; Moo smart ASCII I/O; OOM integer print; oom integer read', 'cw15 cw16 cw17 cw18 cwP2', {
        overview: '`MOO` starts a while-non-zero loop and `moo` closes it. COW also features dual-mode I/O: `OOM` prints a decimal integer, `oom` reads an integer, and `Moo` reads an ASCII char if the cell is 0 OR prints the cell as ASCII if non-zero!',
        syntax: 'MOO ... moo   // while (cell[p] != 0) { ... }\nOOM           // print cell[p] as integer\nMoo           // if cell==0 read char, else print ASCII char',
        pitfalls: '`Moo` behaves differently depending on whether the current cell is 0 or non-zero — trying to print NUL (0) with `Moo` instead blocks waiting for input!'
      }],
      ['Self-Execution (mOO) & Dynamic Dispatch', 'opcode table 0-11; mOO indirect execute; opcode 3 infinite loop trap; computed dispatch', 'cw19 cw20 cw21 cw22 cw23', {
        overview: '`mOO` executes the current cell\'s integer value as a COW instruction (0=`moo`, 1=`mOo`, ..., 11=`oom`). Invalid values outside 0–11 halt the program, while executing `mOO` when the cell holds `3` triggers an infinite recursion/trap.',
        syntax: 'MoO MoO MoO MoO MoO MoO MoO MoO MoO MoO   // cell = 10\nmOO                                       // executes opcode 10 (OOM) -> prints 10',
        pitfalls: 'Executing `mOO` with cell value `3` (`mOO` itself) causes an immediate infinite self-call; interpreters must guard or halt on opcode 3.'
      }],
      ['Control Flow, Optimization & Computability', 'BF-to-COW translation; register-assisted algorithms; conditionals; Turing completeness', 'cw24 cw25 cw26 cw27 cwP3', {
        overview: 'Because COW contains a strict superset of Brainfuck\'s capabilities (`moO`, `mOo`, `MoO`, `MOo`, `MOO`, `moo`, plus I/O), it is trivially Turing-complete — and its `OOO` and `MMM` instructions allow much shorter programs.',
        syntax: 'BF [-]  ==> COW OOO\nBF copy ==> COW MMM moO MMM',
        pitfalls: 'When translating BF `.` to COW, `Moo` fails if the cell is 0 (reads input instead of printing NUL), so exact NUL printing requires care.'
      }]
    ],
    whitespace: [
      ['Invisible Tokens & IMP Prefix Codes', 'Space (S) Tab (T) LF (L); ignored non-whitespace; IMP prefix-free tree; 5 IMP categories', 'ws1 ws2 ws4 ws5 ws6', {
        overview: 'Whitespace ignores every visible character and reads ONLY Space (`S`), Tab (`T`), and Line Feed (`L`). Every instruction begins with an Instruction Modification Parameter (IMP) forming a prefix-free code tree.',
        syntax: '[S]     Stack Manipulation\n[T][S]  Arithmetic\n[T][T]  Heap Access\n[L]     Flow Control\n[T][L]  I/O',
        pitfalls: 'Editors that convert Tabs to Spaces or strip trailing whitespace silently destroy Whitespace programs!'
      }],
      ['Signed Binary Numbers & Labels', 'sign bit (S=+, T=-); binary bits (S=0, T=1); LF terminator; label encoding', 'ws7 ws8 ws9 ws10 wsP1', {
        overview: 'Numeric literals begin with a sign bit (`S` for positive, `T` for negative), followed by binary digits (`S`=0, `T`=1), and end with `L`. Labels omit the sign bit and are simply `S`/`T` strings terminated by `L`.',
        syntax: '+5  = S T S T L   (sign +, binary 101, end L)\n-3  = T T T L     (sign -, binary 11, end L)\n0   = S S L       (sign +, binary 0, end L)',
        pitfalls: 'Forgetting the leading sign bit shifts every binary digit left by one and flips negative/positive interpretation.'
      }],
      ['Stack Manipulation ([Space])', 'push (SS); dup (SLS); copy n (STS); swap (SLT); discard (SLL); slide n (STL)', 'ws11 ws12 ws13 ws14 ws15', {
        overview: 'All computation in Whitespace centers on a LIFO value stack. Under the `[S]` IMP, you push numbers (`SS`), duplicate the top (`SLS`), swap the top two (`SLT`), discard (`SLL`), copy the nth item (`STS`), or slide `n` items off beneath the top (`STL`).',
        syntax: 'S S <num>  push      S L S      duplicate top\nS L T      swap      S L L      discard top\nS T S <n>  copy nth  S T L <n>  slide n items',
        pitfalls: 'Stack underflow (popping or swapping with too few items) crashes the Whitespace VM.'
      }],
      ['Arithmetic & Heap Memory ([Tab][Space] / [Tab][Tab])', 'add/sub/mul/div/mod; operand order; heap store (TTS); heap retrieve (TTT); random-access memory', 'ws16 ws17 ws18 ws19 wsP2', {
        overview: 'Arithmetic (`[T][S]`) pops two values (first popped is right operand, second popped is left operand) and pushes the result. Heap access (`[T][T]`) provides random-access key-value storage using address/value pairs on the stack.',
        syntax: 'TS SS add   TS ST sub   TS SL mul\nTS TS div   TS TT mod\nTT S  store (addr, val -> heap[addr]=val)\nTT T  retrieve (addr -> push heap[addr])',
        pitfalls: 'For subtraction (`TS ST`) and division (`TS TS`), the TOP of the stack is the SECOND operand (`second_from_top - top`).'
      }],
      ['Flow Control, Subroutines & I/O', 'labels (LSS); call (LST); jmp (LSL); jz (LTS); jn (LTT); ret (LTL); exit (LLL); char/num I/O', 'ws20 ws21 ws22 ws23 ws24', {
        overview: 'Flow control (`[L]`) supports labels, unconditional jumps, conditional jumps on zero (`LTS`) or negative (`LTT`), subroutine calls (`LST`) with a separate call stack, return (`LTL`), and program exit (`LLL`). I/O (`[T][L]`) outputs or reads chars and integers.',
        syntax: 'L S S <lbl>  mark label    L S L <lbl>  jump\nL T S <lbl>  jump if 0     L T T <lbl>  jump if < 0\nL L L        end program   T L S S      print char\nT L S T      print int',
        pitfalls: 'Every Whitespace program MUST end cleanly with `LLL`; falling off the end of the file is a runtime error in strict interpreters.'
      }],
      ['Steganography, Polyglots & Stack Machines', 'polyglot embedding; invisible payloads; CRLF vs LF bugs; Turing completeness of stack+heap VM', 'ws3 ws25 ws26 ws27 wsP3', {
        overview: 'Because Whitespace ignores all non-whitespace characters, a valid Whitespace program can be hidden inside the indentation and trailing spaces of C, Python, or HTML source code — creating a polyglot file that runs as two different programs.',
        syntax: 'Host language sees:  print("Hello")\nWhitespace VM sees:  only the Spaces, Tabs, and LFs around it!',
        pitfalls: 'Windows CRLF (`\\r\\n`) line endings leave `\\r` ignored by Whitespace, which is fine, whereas auto-formatters like Prettier or Black obliterate hidden Whitespace payloads.'
      }]
    ],
    deadfish: [
      ['The Four Commands & Single Accumulator', 'i increment; d decrement; s square; o output; ignored characters; initial 0', 'df1 df2 df3 df4 df5', {
        overview: 'Deadfish was invented by Jonathan Todd Skinner as a minimal joke language with a single integer accumulator initialized to `0` and only four commands: `i` (+1), `d` (-1), `s` (square), and `o` (print decimal).',
        syntax: 'i  x = x + 1\nd  x = x - 1\ns  x = x * x\no  print(x)',
        pitfalls: 'Deadfish has NO variables, NO loops, NO conditionals, and NO input — only a single accumulator `x`.'
      }],
      ['The -1 and 256 Reset Rule', 'post-command check; x == -1 -> 0; x == 256 -> 0; values > 256 allowed; quirk history', 'df6 df7 df8 df9 dfP1', {
        overview: 'After EVERY command, Deadfish checks: if `x == -1` OR `x == 256`, reset `x = 0`. Crucially, values GREATER than 256 (like 289 from `17^2`) are completely legal and do NOT reset!',
        syntax: 'd          // 0 -> -1 -> reset to 0!\niisiso     // 0->1->2->4->5->25 -> prints 25\niisss      // 0->1->2->4->16->256 -> reset to 0!',
        pitfalls: 'Many beginners mistakenly think Deadfish wraps modulo 256 or caps at 255. In fact, ONLY the exact values `-1` and `256` trigger the reset to `0`.'
      }],
      ['Squaring & Shortest-Path Number Generation', 'squaring leaps; overshoot-then-decrement; BFS shortest path; reaching >256 safely', 'df10 df11 df12 df13 df14', {
        overview: 'Writing 65 `i` commands works, but squaring (`s`) reaches large numbers exponentially faster: `iisiisdo` goes `0→1→2→4→5→6→36` or `iiisdso` goes `0→3→9→8→64`. Finding the shortest Deadfish program for `N` is a classic BFS shortest-path problem.',
        syntax: '65: iiisdsio   (3->9->8->64->65, 8 chars vs 66!)\n257: iiisdsd... wait: 16^2=256 resets! Use 17^2=289 then 32 d\'s.',
        pitfalls: 'Trying to reach 257 via `16^2 + 1` fails because `16^2 = 256` immediately resets the accumulator to `0`!'
      }],
      ['ASCII Output, Extensions & Deadfish~', 'decimal vs ASCII; Deadfish~ c command; { ... } 10x loop; w hello world; h halt', 'df15 df16 df17 df18 dfP2', {
        overview: 'Standard Deadfish can only output decimal integers (`o`). Popular extension Deadfish~ adds `c` (output ASCII character), `h` (halt), `w` (print "Hello, World!"), and `{...}` (repeat enclosed block 10 times).',
        syntax: '// Deadfish~ print "A" (65)\niiisdsic   // 3->9->8->64->65 -> ASCII "A"',
        pitfalls: 'Standard Deadfish does NOT have `c` or `{}` — always check whether a challenge targets pure Deadfish or Deadfish~.'
      }],
      ['Computational Power & Non-Turing-Completeness', 'finite-state vs unbounded; no input; no branching; no unbounded loops; Chomsky classification', 'df19 df20 df21 df22 df23', {
        overview: 'Deadfish is strictly non-Turing-complete: it has no input mechanism, no conditional branching, and no loops, so every Deadfish program of length `n` terminates in exactly `n` steps and produces a fixed constant output.',
        syntax: 'Time complexity of any Deadfish program P:  O(|P|) — always halts!',
        pitfalls: 'Having an unbounded accumulator (values > 256) does NOT make Deadfish Turing-complete — without control flow or input, it can only compute constant functions.'
      }],
      ['Interpreter Architecture & Code Golf', 'REPL vs batch interpreter; state transition table; BFS optimizer; Python/JS implementation', 'df24 df25 df26 df27 dfP3', {
        overview: 'A complete Deadfish interpreter is ~10 lines in any language: maintain `x = 0`, dispatch `i/d/s/o`, and enforce `if (x === -1 || x === 256) x = 0` after each command. Deadfish is also a classic benchmark in code golf.',
        syntax: 'for (const c of code) {\n  if (c==="i") x++; else if (c==="d") x--; else if (c==="s") x*=x; else if (c==="o") out.push(x);\n  if (x === -1 || x === 256) x = 0;\n}',
        pitfalls: 'Checking the `-1 / 256` reset BEFORE executing the command instead of AFTER allows `o` to print `256` or `-1` on the command that produced it.'
      }]
    ],
    slashes: [
      ['Literal Output & Substitution Syntax', 'literal printing; /pattern/replacement/; greedy left-to-right scan; non-slash chars', 'sl1 sl2 sl3 sl4 sl5', {
        overview: 'Slashes (`///`), invented by Tanner Swett, has only ONE active operation: `/pattern/replacement/`. Any character outside a substitution rule is immediately printed as output; when `/` is encountered, the interpreter parses `pattern` and `replacement` and repeatedly replaces `pattern` with `replacement` in the rest of the program!',
        syntax: 'Hello!                  // prints "Hello!"\n/a/b/cat                // replaces "a" with "b" in "cat" -> prints "cbt"',
        pitfalls: 'A substitution rule modifies the REMAINING source code string after its closing `/`, not previously printed output.'
      }],
      ['Backslash Escaping & Meta-Characters', 'escaping / with \\/; escaping \\ with \\\\; literal slashes in output; double escaping', 'sl6 sl7 sl8 sl9 slP1', {
        overview: 'Because `/` starts a rule and `\\` escapes the next character, printing a literal `/` requires `\\/`, and printing a literal `\\` requires `\\\\`. Inside patterns and replacements, `\\/` represents a literal slash character.',
        syntax: 'a\\/b       // prints "a/b"\na\\\\b       // prints "a\\b"\n/\\//-/a/b   // replaces "/" with "-" in "a/b" -> prints "a-b"',
        pitfalls: 'Forgetting to double-escape backslashes inside nested rules causes the outer rule to eat the escape before the inner rule ever sees it.'
      }],
      ['Repeated Replacement & Looping Dynamics', 'while-found loop; infinite loops /a/aa/a; termination; pattern order; deletion rules /x//', 'sl10 sl11 sl12 sl13 sl14', {
        overview: 'Each `/pat/rep/` rule does NOT run just once — it loops, replacing the leftmost occurrence of `pat` in the remaining program string until NO occurrences of `pat` remain! An empty replacement `/x//` deletes every `x`.',
        syntax: '/ab/ba/aaab   // loops: aaba -> abaa -> baaa -> prints "baaa"\n/x//axbxc     // deletes all x -> prints "abc"\n/a/aa/a       // INFINITE LOOP!',
        pitfalls: 'If `rep` contains `pat` (like `/a/ba/a`), the replacement loop never terminates because `pat` keeps reappearing.'
      }],
      ['Unary Arithmetic & String Data Structures', 'unary tally marks; unary addition; unary multiplication; string reversal; bubble sorting', 'sl15 sl16 sl17 sl18 slP2', {
        overview: 'Without numbers or variables, `///` represents integers in unary (e.g., `111` = 3) and performs arithmetic by string rewriting: multiplication `3 * 2` is just `/1/xx/111` (turning each `1` into two `x`s)!',
        syntax: '/1/xx/111      // 3 * 2 = 6 -> prints "xxxxxx"\n/+-//+++--     // unary subtraction 3 - 2 -> prints "+"',
        pitfalls: 'When rewriting unary symbols, use a distinct output symbol (`1` -> `xx`) so the replacement doesn\'t trigger an infinite loop on itself.'
      }],
      ['Self-Modifying Rules & Code Generation', 'emitting /pat/rep/ at runtime; escaping slashes in replacement; dynamic rule synthesis; quines', 'sl19 sl20 sl21 sl22 sl23', {
        overview: 'Because rules rewrite the remaining source code itself, a rule\'s replacement text can contain escaped slashes (`\\/`) that turn into brand-new `/pat/rep/` rules! This self-modifying power is what makes `///` far stronger than static find-and-replace.',
        syntax: '/X/\\/a\\/b\\//Xcat   // rewrites "Xcat" into "/a/b/cat" -> prints "cbt"',
        pitfalls: 'Every level of rule generation requires an extra layer of backslash escaping (`/` -> `\\/` -> `\\\\\\/`).'
      }],
      ['Bitwise Cyclic Tag & Turing Completeness', 'no input limitation; BCT simulation; cyclic queue rewriting; halting problem; computability', 'sl24 sl25 sl26 sl27 slP3', {
        overview: 'Even though `///` has no input command, it is proven Turing-complete (for pre-encoded inputs) because self-modifying `///` rules can simulate Bitwise Cyclic Tag (BCT), a minimal Turing-complete tag system.',
        syntax: 'BCT commands: 0 (delete leftmost data bit), 1x (append bit x if leftmost bit is 1)',
        pitfalls: 'Non-self-modifying `///` (without escaped slashes creating new rules) is NOT enough for general BCT simulation — dynamic rule generation is essential.'
      }]
    ],
    thue: [
      ['Semi-Thue Systems & Production Rules', 'Axel Thue 1914; lhs::=rhs; rulebase vs dataspace; ::= separator; substring replacement', 'th1 th2 th3 th4 th5', {
        overview: 'John Colagioia\'s Thue directly implements Axel Thue\'s 1914 semi-Thue string-rewriting system. A program has two parts separated by a blank `::=` line: a list of `lhs::=rhs` rewrite rules, followed by the initial dataspace string.',
        syntax: 'a::=b\n::=\naaa\n// rewrites each "a" to "b" -> final state "bbb"',
        pitfalls: 'Every rule MUST use `::=` (two colons and equals), and the separator line between rules and initial state is a standalone `::=`.'
      }],
      ['Initial State, Termination & Matching', 'substring matching; fixed-point halting; empty rhs deletion; infinite rewriting; rule order', 'th6 th7 th8 th9 thP1', {
        overview: 'Thue repeatedly searches the current dataspace string for any rule whose left-hand side (`lhs`) appears as a substring, replaces one matching occurrence with `rhs`, and halts when NO rule matches anymore.',
        syntax: 'ab::=\n::=\naabb\n// aabb -> ab -> "" (halts on empty string)',
        pitfalls: 'An empty `lhs` is invalid (it would match everywhere infinitely); an empty `rhs` is valid and deletes the matched `lhs`.'
      }],
      ['Non-Determinism & Confluence', 'arbitrary rule choice; arbitrary position choice; Church-Rosser confluence; race conditions', 'th10 th11 th12 th13 th14', {
        overview: 'Unlike Markov algorithms (which always pick the first matching rule), Thue is NON-DETERMINISTIC: when multiple rules or multiple positions match, the interpreter may pick ANY of them! Reliable Thue programs must be confluent or serialize execution.',
        syntax: 'x::=A\nx::=B\n::=\nx\n// valid outputs: either "A" OR "B"!',
        pitfalls: 'Assuming rules execute top-to-bottom is a fatal misconception in Thue — the spec explicitly allows random selection among all matching rules.'
      }],
      ['Side Effects: Output (~) & Input (:::)', '~text print rule; empty ~ newline; ::: stdin rule; side effects erase lhs', 'th15 th16 th17 th18 thP2', {
        overview: 'Thue adds two I/O extensions to pure semi-Thue systems: a rule `lhs::=~text` deletes `lhs` from the dataspace and prints `text` (`lhs::=~` prints a newline), while `lhs::=:::` replaces `lhs` with a line read from standard input.',
        syntax: 'h::=~Hello, World!\n::=\nh\n// deletes "h" and prints "Hello, World!"',
        pitfalls: 'In `lhs::=~text`, `text` is printed to stdout and NOTHING (empty string) is left in the dataspace where `lhs` used to be.'
      }],
      ['Binary Counters, Markers & Deterministic State', 'single active head marker; simulating determinism; binary incrementer; carry propagation; barriers', 'th19 th20 th21 th22 th23', {
        overview: 'To write deterministic algorithms in non-deterministic Thue, place ONE unique "head" or "cursor" symbol in the dataspace so only ONE rule can ever match at a time — effectively simulating a Turing machine head!',
        syntax: '1_::=1++\n0_::=1\n01++::=10\n11++::=1++0\n_0::=_0\n// Single cursor ++ propagates binary carry cleanly',
        pitfalls: 'If two rules can match simultaneously on different parts of the dataspace, output ordering (`~`) becomes unpredictable.'
      }],
      ['Chomsky Hierarchy, Undecidability & Markov Algorithms', 'Type-0 unrestricted grammars; Turing equivalence; undecidable word problem; Markov vs Thue', 'th24 th25 th26 th27 thP3', {
        overview: 'Semi-Thue systems are mathematically equivalent to Type-0 unrestricted grammars in the Chomsky hierarchy and to Turing machines. Consequently, the "word problem" (can string A be rewritten into string B?) is formally undecidable.',
        syntax: 'Chomsky Type-0 (unrestricted) == Semi-Thue == Turing Machines',
        pitfalls: 'Unlike context-free grammars (Type-2) where `lhs` is a single non-terminal, Thue allows arbitrary multi-character context on `lhs`, unlocking full Turing power.'
      }]
    ],
    hq9: [
      ['The Four Joke Commands', 'H Hello World; Q quine; 9 99 Bottles; + accumulator; Cliff L. Biffle', 'hq1 hq2 hq3 hq4 hq5', {
        overview: 'HQ9+ was created by Cliff L. Biffle in 2001 to poke fun at programming benchmarks: it makes the three most common beginner/esolang benchmarks trivial single-character programs (`H`, `Q`, `9`) and adds `+` solely to increment an unreadable accumulator.',
        syntax: 'H  print "Hello, world!"\nQ  print the program\'s own source code (quine)\n9  print lyrics to "99 Bottles of Beer"\n+  increment hidden accumulator by 1',
        pitfalls: 'The `+` command produces NO output and its accumulator can NEVER be printed or inspected!'
      }],
      ['Quines & Self-Referential Programs', 'definition of a quine; cheating quines; Q command; multi-Q output; Kleene recursion theorem', 'hq6 hq7 hq8 hq9 hqP1', {
        overview: 'A quine is a non-empty program that prints its own exact source code without reading its source file. In HQ9+, `Q` is a 1-byte quine — and `QQ` prints `QQ` twice (one copy per `Q`), which is NOT a quine!',
        syntax: 'Q    -> prints "Q"       (true quine!)\nQQ   -> prints "QQ\\nQQ"  (not a quine — prints source twice)\nHQ   -> prints "Hello, world!" then "HQ"',
        pitfalls: 'A common mistake is thinking `QQ` prints `QQ` once — each `Q` prints the ENTIRE source code.'
      }],
      ['Case Insensitivity, Accumulator & Execution Order', 'case-insensitive h/q; ignored characters; left-to-right sequential execution; accumulator state', 'hq10 hq11 hq12 hq13 hq14', {
        overview: 'HQ9+ executes characters strictly left-to-right. `h` and `q` are typically case-insensitive aliases for `H` and `Q`, while non-command characters are either ignored or skipped depending on the dialect. Crucially, `Q` prints the exact original source case!',
        syntax: 'h+q  -> prints "Hello, world!", acc=1, prints "h+q"',
        pitfalls: 'Assuming `+` prints the accumulator or affects `H`/`9` is a trap — the accumulator is completely write-only.'
      }],
      ['Why HQ9+ Is Not Turing-Complete', 'no input; no loops; no conditionals; no memory readout; finite output; computability proof', 'hq15 hq16 hq17 hq18 hqP2', {
        overview: 'HQ9+ is famously NOT Turing-complete (and not even capable of computing `2 + 2`!). It has no input, no branching, no loops, and no way to observe its accumulator, so every program halts in O(n) steps.',
        syntax: 'Can HQ9+ add two numbers? NO.\nCan HQ9+ loop infinitely? NO.\nCan HQ9+ read stdin? NO.',
        pitfalls: 'Adding `+` (an unbounded counter) does NOT add computational power if no instruction can ever branch on or output its value.'
      }],
      ['Extensions: HQ9++, HQ9+B & Joke Language Taxonomy', 'HQ9++ object-oriented ++; HQ9+B Brainfuck hybrid; CHIQRSX9+; joke vs Turing tarpit', 'hq19 hq20 hq21 hq22 hq23', {
        overview: 'To satirize object-oriented programming, David Morgan-Mar created HQ9++, where `++` increments the accumulator twice AND instantiates a generic object (which also cannot be accessed!). HQ9+B adds Brainfuck commands, actually making it Turing-complete.',
        syntax: 'HQ9++:  ++  increments accumulator by 2 and creates an inaccessible object\nHQ9+B:  HQ9+ combined with Brainfuck\'s > < + - . , [ ]',
        pitfalls: 'Don\'t confuse a "joke language" (like HQ9+, designed to be useless) with a "Turing tarpit" (like Brainfuck, hard to use but fully Turing-complete).'
      }],
      ['Designing & Implementing an HQ9+ Interpreter', 'loop over chars; source preservation for Q; 99 bottles generator; edge cases (1 bottle / 0 bottles)', 'hq24 hq25 hq26 hq27 hqP3', {
        overview: 'Writing a clean HQ9+ interpreter is a great 15-line exercise: keep the raw `src` string intact for `Q`, maintain `acc = 0` for `+`, and handle the singular/plural grammar edge cases ("1 bottle" vs "2 bottles") in `9`.',
        syntax: 'for (const ch of src.toUpperCase()) {\n  if (ch==="H") out("Hello, world!");\n  else if (ch==="Q") out(src);\n  else if (ch==="9") out(bottles99());\n  else if (ch==="+") acc++;\n}',
        pitfalls: 'Converting `src` to uppercase BEFORE saving it for `Q` breaks `Q` on lowercase input like `hq` (it would print `HQ` instead of `hq`).'
      }]
    ]
  };

  const lessons = [
    /* ===================== BRAINFUCK (bf4..bf27, bfP1..bfP3) ===================== */
    L('bf4', 'bf', 1, 'The Tape and Data Pointer', 'Brainfuck\'s memory is a 1D tape of byte cells initialized to `0`, with a data pointer starting at cell `0`. `>` shifts the pointer one cell right; `<` shifts it one cell left.', {
      k: 'choice', q: 'Starting at cell 0, which cell does `>>><<>` leave the data pointer on?', opts: ['Cell 1', 'Cell 2', 'Cell 3', 'Cell 0'], a: 1
    }, { deep: 'Classical Brainfuck provides at least 30,000 cells; moving left of cell 0 is undefined behavior in strict interpreters.' }),
    L('bf5', 'bf', 1, 'Incrementing and Decrementing Cells', '`+` adds 1 to the cell under the pointer, and `-` subtracts 1. All other characters (spaces, letters, newlines) are completely ignored as comments.', {
      k: 'predict', code: '+++>++<+ (what is cell 0?)', ans: ['4'], hint: 'Cell 0 gets +++ (3), then moves right, then back left and gets + (4).'
    }),
    L('bf6', 'bf', 1, 'Comments in Brainfuck', 'Because Brainfuck ignores every character except `> < + - . , [ ]`, you can write prose comments anywhere — as long as your comment text never contains one of those 8 symbols!', {
      k: 'choice', q: 'Which comment text will ACCIDENTALLY execute Brainfuck instructions?', opts: ['Add five to cell zero', 'Loop until done', 'Move right -> then add 1', 'Store result in temp'], a: 2
    }, { pitfall: 'Periods (`.`) at the end of English comment sentences accidentally print characters, and hyphens (`-`) decrement cells!' }),
    L('bf7', 'bf', 1, 'Reading a Tape Trace', 'Fill in the missing pointer command so cell 0 ends with `2` and cell 1 ends with `3`.', {
      k: 'blank', code: '++___+++', ans: [['>']], hint: 'Move the pointer one cell to the right before adding 3.'
    }),
    L('bf8', 'bf', 1, '8-Bit Unsigned Wrap-Around', 'Standard Brainfuck cells hold unsigned 8-bit values (`0` to `255`). Subtracting 1 from `0` wraps around to `255`, and adding 1 to `255` wraps to `0`.', {
      k: 'predict', code: '-- (starting from 0, 8-bit unsigned cell)', ans: ['254'], hint: '0 - 1 = 255, 255 - 1 = 254.'
    }),
    L('bf9', 'bf', 1, 'The Zeroing Loop [-]', 'To reset any cell to `0` regardless of its current value, wrap `-` in a loop: `[-]`. If the cell is already `0`, `[` skips straight past `]`; otherwise it decrements until `0`.', {
      k: 'blank', code: '+++++___', ans: [['[-]']], hint: 'Canonical 3-character loop that zeros the current cell.'
    }),
    L('bf10', 'bf', 1, 'Why [+] Also Zeros an 8-Bit Cell', 'Because 8-bit cells wrap from `255` back to `0`, `[+]` also eventually reaches `0` — though for small values like `5` it takes 251 iterations instead of 5.', {
      k: 'choice', q: 'What happens if you run `[+]` on a cell holding `5` in an interpreter with UNBOUNDED (non-wrapping) integers?', opts: ['It sets the cell to 0 in 5 steps', 'It loops forever (infinite loop)', 'It prints 5', 'It sets the cell to -5'], a: 1
    }),
    L('bf11', 'bf', 1, 'Clearing Two Adjacent Cells', 'Fix the bug so this snippet clears both cell 0 and cell 1 and returns the pointer to cell 0.', {
      k: 'fix', code: '[-]\n>[-]\n>', line: 3, ans: ['<'], hint: 'Line 3 moves right again instead of returning left to cell 0.'
    }),
    P('bfP1', 'bf', 1, 'Project: Build and Clear a 3-Cell Pattern', 'Complete the snippet to set cell 0 = 2, cell 1 = 4, clear cell 1 back to 0, and return to cell 0.', {
      k: 'blank', code: '++>++++___<', ans: [['[-]']], hint: 'Use the zeroing loop on cell 1 before moving left.'
    }),
    L('bf12', 'bf', 2, 'Destructive Move: [->+<]', 'Brainfuck has no `=` assignment. To add cell 0\'s value into cell 1 (destroying cell 0), decrement cell 0 and increment cell 1 on each loop iteration: `[->+<]`.', {
      k: 'predict', code: '++++[->+<]> (value of cell 1?)', ans: ['4'], hint: 'All 4 units from cell 0 are transferred to cell 1.'
    }),
    L('bf13', 'bf', 2, 'Multiplying During a Move', 'Putting multiple `+` commands inside the move loop multiplies as it moves! `[->+++<]` adds `3 * cell[0]` into `cell[1]`.', {
      k: 'predict', code: '++++[->+++<]> (value of cell 1?)', ans: ['12'], hint: '4 iterations * 3 increments = 12.'
    }),
    L('bf14', 'bf', 2, 'Non-Destructive Copy Using a Temp Cell', 'To copy cell 0 into cell 1 WITHOUT losing cell 0, pour cell 0 into BOTH cell 1 and a temporary cell 2 (`[->+>+<<]`), then pour cell 2 back into cell 0.', {
      k: 'blank', code: '[->+>+<<]>>[-___+>>]<<', ans: [['<<']], hint: 'Move two cells left from cell 2 back to cell 0.'
    }),
    L('bf15', 'bf', 2, 'Scanning to the Next Zero Cell', 'A loop with only pointer movement like `[>]` walks right across non-zero cells until it stops on the first `0` cell — acting like `strlen` on a null-terminated string!', {
      k: 'choice', q: 'Given tape `[5, 9, 3, 0, 7]` with pointer at index 0, where does `[>]` stop?', opts: ['Index 0', 'Index 2', 'Index 3', 'Index 4'], a: 2
    }),
    L('bf16', 'bf', 2, 'Printing ASCII Characters with `.`', '`.` outputs the current cell as an ASCII character. Since ASCII `65` is `A` and `48` is `0`, `++++++++[>++++++<-]>.` computes `8 * 6 = 48` and prints `0`.', {
      k: 'predict', code: '++++++++[>++++++<-]>+.', ans: ['1'], hint: '8 * 6 + 1 = 49, which is ASCII "1".'
    }),
    L('bf17', 'bf', 2, 'The Cat Program: ,[.,]', '`,` reads one byte of input into the current cell. Assuming EOF sets the cell to `0`, `,[.,]` reads a byte, prints it, reads the next, and halts at EOF.', {
      k: 'blank', code: ',[___,]', ans: [['.']], hint: 'Inside the loop, output the byte that was just read.'
    }),
    L('bf18', 'bf', 2, 'Fixing an Off-by-One ASCII Print', 'This program intends to print `A` (ASCII 65 = 8*8 + 1), but prints `@` (ASCII 64). Fix line 2.', {
      k: 'fix', code: '++++++++[>++++++++<-]\n>.', line: 2, ans: ['>+.'], hint: 'Increment cell 1 once after the loop before printing.'
    }),
    P('bfP2', 'bf', 2, 'Project: Print "Hi" Efficiently', '`H` is ASCII 72 (`8 * 9`) and `i` is ASCII 105 (`72 + 33`). Fill in the inner loop count to reach 72 for `H`.', {
      k: 'blank', code: '++++++++[>___<-]>.', ans: [['+++++++++']], hint: '9 plus signs so 8 * 9 = 72 ("H").'
    }),
    L('bf19', 'bf', 2, 'Destructive If-Non-Zero Guard', 'Brainfuck has no `if`, so we emulate `if (x != 0)` by running a loop `[ ... ]` and ensuring the condition cell is zeroed (`[-]`) right before `]`.', {
      k: 'choice', q: 'What happens if you write an `if` block `[ >+< ]` but forget to clear cell 0 before `]`?', opts: ['It runs once and exits', 'It becomes an infinite loop when cell 0 is non-zero', 'It skips the block', 'It clears cell 1'], a: 1
    }),
    L('bf20', 'bf', 2, 'Logical NOT (Zero Test)', 'To compute `cell1 = (cell0 == 0 ? 1 : 0)`, start by setting `cell1 = 1`; then if `cell0` is non-zero, enter `[ >-< [-] ]` to knock `cell1` back down to `0`!', {
      k: 'predict', code: 'cell0=0; >+< [>-<[-]] > (value of cell 1?)', ans: ['1'], hint: 'Since cell0 is 0, the [...] block is skipped, leaving cell1 = 1.'
    }),
    L('bf21', 'bf', 3, 'Subtraction and Underflow', 'Subtracting `cell1` from `cell0` is `[<->-]` (starting on `cell1`). If `cell1 > cell0`, 8-bit unsigned subtraction wraps around modulo 256.', {
      k: 'predict', code: '+++++>++[<->-]< (value of cell 0?)', ans: ['3'], hint: '5 - 2 = 3.'
    }),
    L('bf22', 'bf', 3, 'General Multiplication (c0 * c1)', 'To multiply two runtime variables `c0` and `c1` into `c2`, loop `c0` times; on each iteration, non-destructively add `c1` into `c2` using `c3` as a temp cell.', {
      k: 'choice', q: 'How many tape cells are minimally needed to multiply two runtime values `a` and `b` into a product cell without losing `b` during the outer loop?', opts: ['1 cell', '2 cells', '4 cells (a, b, product, temp)', '10 cells'], a: 2
    }),
    L('bf23', 'bf', 3, 'Equality Testing (a == b)', 'To test whether `cell0 == cell1`, first subtract `cell1` from `cell0` (`[<->-]`): they were equal if and only if `cell0` is now `0`, which you then test with a logical NOT!', {
      k: 'choice', q: 'After running `[<->-]` on `cell0` and `cell1`, what indicates that `cell0` and `cell1` were originally equal?', opts: ['cell0 is 255', 'cell0 is 0', 'cell1 is 1', 'cell0 is 1'], a: 1
    }),
    L('bf24', 'bf', 3, 'Brainfuck and Corrado Böhm\'s P\'\'', 'In 1964, Corrado Böhm proved that P\'\' — a 4-instruction language without GOTO — is Turing-complete. Brainfuck\'s `> < + - [ ]` is a direct syntactic cousin of P\'\', immediately proving Brainfuck\'s Turing completeness (on an unbounded tape).', {
      k: 'choice', q: 'Why is an UNBOUNDED tape technically required for Brainfuck to be formally Turing-complete?', opts: ['A finite 30,000-byte tape is strictly a Finite State Machine (huge, but finite)', 'Loops cannot run on 30,000 bytes', 'ASCII requires infinite cells', 'Pointer left `<` fails on finite tapes'], a: 0
    }),
    L('bf25', 'bf', 3, 'Compiler Optimization: Run-Length Contraction', 'Naive BF interpreters execute `++++++++` in 8 separate steps. Optimizing compilers contract consecutive `+`, `-`, `>`, `<` into single IR instructions like `ADD(8)` or `MOVE(4)`.', {
      k: 'choice', q: 'What IR instruction replaces `>>>>>` in a run-length optimizing Brainfuck compiler?', opts: ['ADD(5)', 'PTR_ADD(5)', 'CLEAR()', 'LOOP_END(5)'], a: 1
    }),
    L('bf26', 'bf', 3, 'Compiler Optimization: Multiply-Add Fusion', 'An optimizing JIT recognizes simple balanced loops like `[->+++<]` (net pointer shift 0, cell 0 changes by -1) and compiles them to a single O(1) multiply-add: `tape[p+1] += tape[p] * 3; tape[p] = 0;`.', {
      k: 'choice', q: 'Why is it UNSAFE to fuse `[-->+<]` into `tape[p+1] += tape[p]/2; tape[p] = 0;` on an 8-bit wrapping tape?', opts: ['If tape[p] is odd, subtracting 2 wraps past 0 and runs many extra iterations (or loops forever on unbounded cells)', 'It uses too much memory', 'The pointer moves left', 'Multiply-add cannot divide by 2'], a: 0
    }),
    L('bf27', 'bf', 3, 'Bracket Jump Tables in Interpreters', 'Rather than scanning forward/backward on every `[` and `]` (O(n) per jump), fast BF interpreters precompute a matching-bracket jump table in one O(n) pass using a stack.', {
      k: 'choice', q: 'What data structure is used during parsing to precompute matching `[` and `]` jump targets in O(n) time?', opts: ['A hash set', 'A stack', 'A binary heap', 'A bloom filter'], a: 1
    }),
    P('bfP3', 'bf', 3, 'Project: Optimize a BF Loop to C', 'Translate the Brainfuck multiply-add loop `[->++>+++<<]` (assuming balanced tape at pointer `p`) into its O(1) C equivalent by filling in the multiplier for `p[2]`.', {
      k: 'blank', code: 'p[1] += p[0] * 2;\np[2] += p[0] * ___;\np[0] = 0;', ans: [['3']], hint: 'Cell +2 receives +++ (3 increments) per iteration.'
    }),

    /* ===================== OOK! (ok4..ok27, okP1..okP3) ===================== */
    L('ok4', 'ook', 1, 'The Three Orangutan Words', 'Ook! has only three legal tokens: `Ook.`, `Ook?`, and `Ook!`. Every instruction is formed by pairing two of these tokens together.', {
      k: 'choice', q: 'How many distinct 2-word pairs can be formed from the 3 tokens `Ook.`, `Ook?`, and `Ook!`?', opts: ['6', '8', '9 (of which 8 are valid commands)', '12'], a: 2
    }, { deep: 'The 9th pair (`Ook? Ook?`) is unused, leaving exactly 8 commands matching Brainfuck.' }),
    L('ok5', 'ook', 1, 'Decoding Ook. Ook. and Ook! Ook!', 'Matching punctuation pairs modify the current cell\'s value: `Ook. Ook.` increments (`+`), while `Ook! Ook!` decrements (`-`).', {
      k: 'blank', code: '___ ___  // Brainfuck: +', ans: [['Ook.'], ['Ook.']], hint: 'Two period-ending Ook tokens increment the cell.'
    }),
    L('ok6', 'ook', 1, 'Decoding Pointer Moves', 'Mixing `.` and `?` moves the tape pointer: `Ook. Ook?` moves right (`>`), and `Ook? Ook.` moves left (`<`).', {
      k: 'choice', q: 'Which Ook! instruction moves the data pointer one cell to the RIGHT (`>`)?', opts: ['Ook? Ook.', 'Ook. Ook?', 'Ook! Ook?', 'Ook. Ook!'], a: 1
    }),
    L('ok7', 'ook', 1, 'Even Token Parity Rule', 'Because every Ook! instruction consumes exactly two `Ook` tokens, any valid program must have an even total number of `Ook` tokens.', {
      k: 'choice', q: 'What is wrong with the Ook! program `Ook. Ook. Ook.`?', opts: ['It has an odd number of tokens (incomplete final command)', 'It is missing a semicolon', 'It causes an infinite loop', 'Ook. cannot appear twice in a row'], a: 0
    }),
    L('ok8', 'ook', 1, 'Tracing Simple Cell Arithmetic', 'Evaluate the value of cell 0 after executing this Ook! snippet (cells start at 0).', {
      k: 'predict', code: 'Ook. Ook. Ook. Ook. Ook. Ook. Ook! Ook!', ans: ['2'], hint: 'Three increments (+3) followed by one decrement (-1) = 2.'
    }),
    L('ok9', 'ook', 1, 'Multi-Cell Tape Movement', 'Trace the pointer and values: what is the value of cell 1 after this program finishes?', {
      k: 'predict', code: 'Ook. Ook. Ook. Ook? Ook. Ook. Ook. Ook.', ans: ['2'], hint: 'Cell 0 becomes 1, move right (Ook. Ook?), then cell 1 gets +1, +1 = 2.'
    }),
    P('okP1', 'ook', 1, 'Project: Translate `>+<-` to Ook!', 'Fill in the missing two-token instruction for `<` (move pointer left).', {
      k: 'blank', code: 'Ook. Ook? Ook. Ook. ___ ___ Ook! Ook!', ans: [['Ook?'], ['Ook.']], hint: 'Moving left is the reverse of Ook. Ook?.'
    }),
    L('ok10', 'ook', 2, 'Loop Brackets: Ook! Ook? and Ook? Ook!', 'Loops in Ook! use `!` and `?`: `Ook! Ook?` is `[` (enter loop if cell != 0), and `Ook? Ook!` is `]` (repeat loop if cell != 0).', {
      k: 'choice', q: 'Which Ook! pair corresponds to the closing loop bracket `]`?', opts: ['Ook! Ook?', 'Ook? Ook!', 'Ook. Ook?', 'Ook! Ook.'], a: 1
    }),
    L('ok11', 'ook', 2, 'Zeroing a Cell in Ook!', 'Just like Brainfuck\'s `[-]`, clearing a cell in Ook! is `Ook! Ook? Ook! Ook! Ook? Ook!`.', {
      k: 'blank', code: 'Ook! Ook? ___ ___ Ook? Ook!  // [-]', ans: [['Ook!'], ['Ook!']], hint: 'Decrement inside the loop using two exclamation marks.'
    }),
    L('ok12', 'ook', 2, 'Fixing a Mismatched Loop', 'This Ook! loop intends to zero the current cell, but its closing bracket is wrong. Fix line 3.', {
      k: 'fix', code: 'Ook! Ook?\nOok! Ook!\nOok! Ook?', line: 3, ans: ['Ook? Ook!'], hint: 'Close the loop with Ook? Ook! instead of opening another one.'
    }),
    L('ok13', 'ook', 2, 'Counting Loop Iterations', 'How many times does the body (`Ook! Ook!`) execute when cell 0 starts at `3`?', {
      k: 'predict', code: 'cell0=3: Ook! Ook? Ook! Ook! Ook? Ook!', ans: ['3'], hint: 'Decrements 3 -> 2 -> 1 -> 0 (3 iterations).'
    }),
    L('ok14', 'ook', 2, 'Skipping a Zero-Condition Loop', 'If the current cell is already `0` when execution hits `Ook! Ook?`, the interpreter jumps directly past the matching `Ook? Ook!`.', {
      k: 'predict', code: 'Ook! Ook? Ook. Ook. Ook? Ook! (cell 0 starts at 0; final value?)', ans: ['0'], hint: 'Loop body is skipped completely when cell 0 is 0.'
    }),
    L('ok15', 'ook', 2, 'Printing ASCII with Ook! Ook.', 'I/O uses `!` and `.`: `Ook! Ook.` prints the current cell as an ASCII character (`.`), while `Ook. Ook!` reads one byte (`,`).', {
      k: 'choice', q: 'Which pair outputs the current cell as an ASCII character?', opts: ['Ook. Ook!', 'Ook! Ook.', 'Ook. Ook.', 'Ook! Ook!'], a: 1
    }),
    L('ok16', 'ook', 2, 'Reading Input with Ook. Ook!', 'Complete the Ook! cat program (`,[.,]`) by filling in the read-byte instruction at the start.', {
      k: 'blank', code: '___ ___ Ook! Ook? Ook! Ook. Ook. Ook! Ook? Ook!', ans: [['Ook.'], ['Ook!']], hint: 'Read input is Ook. followed by Ook!.'
    }),
    L('ok17', 'ook', 2, 'Why Ook! Programs Are 10x Larger', 'Each 1-byte Brainfuck command becomes 9 bytes of Ook! (`Ook. Ook.`) plus a separator space (10 bytes total).', {
      k: 'choice', q: 'Approximately how many characters is an Ook! translation of a 100-command Brainfuck program (with single spaces)?', opts: ['100 characters', '200 characters', '999 characters (~10x)', '10,000 characters'], a: 2
    }),
    L('ok18', 'ook', 2, 'Unused Pair: Ook? Ook?', 'Out of the 9 possible pairs of `{Ook., Ook?, Ook!}`, `Ook? Ook?` is the only pair not assigned to any Brainfuck command.', {
      k: 'choice', q: 'Which 2-token Ook! pair is UNDEFINED / unused in the standard specification?', opts: ['Ook. Ook.', 'Ook! Ook!', 'Ook? Ook?', 'Ook! Ook?'], a: 2
    }),
    P('okP2', 'ook', 2, 'Project: Translate `+[.]` to Ook!', 'Complete this infinite-print loop by filling in the print instruction inside the brackets.', {
      k: 'blank', code: 'Ook. Ook. Ook! Ook? ___ ___ Ook? Ook!', ans: [['Ook!'], ['Ook.']], hint: 'Print ASCII character is Ook! Ook.'
    }),
    L('ok19', 'ook', 3, 'Moving a Cell in Ook!', 'Translating `[->+<]` into Ook! gives `Ook! Ook? Ook! Ook! Ook. Ook? Ook. Ook. Ook? Ook. Ook? Ook!`. What is the value of cell 1 if cell 0 starts at `5`?', {
      k: 'predict', code: 'cell0=5: Ook! Ook? Ook! Ook! Ook. Ook? Ook. Ook. Ook? Ook. Ook? Ook!', ans: ['5'], hint: 'Moves all 5 units from cell 0 to cell 1.'
    }),
    L('ok20', 'ook', 3, 'Doubling a Cell in Ook!', 'If you put TWO `Ook. Ook.` pairs inside the move loop (`[->++<]`), cell 1 receives `2 * cell0`.', {
      k: 'predict', code: 'cell0=4: [->++<] in Ook! (value of cell 1?)', ans: ['8'], hint: '4 * 2 = 8.'
    }),
    L('ok21', 'ook', 3, 'Non-Whitespace Comments in Ook!', 'Most Ook! interpreters extract only `Ook.`, `Ook?`, and `Ook!` tokens and ignore other words, allowing readable annotations between instructions.', {
      k: 'choice', q: 'Which regular expression cleanly tokenizes all valid Ook! words from a source string?', opts: ['/Ook[.?!]/g', '/Ook+/g', '/[.?!]/g', '/\\w+/g'], a: 0
    }),
    L('ok22', 'ook', 3, 'Pointer Drift Bug in Ook!', 'Fix line 4 so this Ook! move loop (`[->+<]`) returns the pointer to cell 0 before closing.', {
      k: 'fix', code: 'Ook! Ook?\nOok! Ook!\nOok. Ook? Ook. Ook.\nOok. Ook?\nOok? Ook!', line: 4, ans: ['Ook? Ook.'], hint: 'Line 4 moved right again instead of moving left (< = Ook? Ook.).'
    }),
    L('ok23', 'ook', 3, 'Mnemonic for All 8 Pairs', 'A fast way to remember Ook! pairs: identical punctuation = value (`..` +, `!!` -); dot+question = pointer (`.?` >, `?.` <); bang+dot = I/O (`!.` ., `.!` ,); bang+question = loop (`!?` [, `?!` ]).', {
      k: 'choice', q: 'Using the mnemonic, which category do `Ook! Ook.` and `Ook. Ook!` belong to?', opts: ['Pointer movement', 'Cell arithmetic', 'Input / Output', 'Loop brackets'], a: 2
    }),
    L('ok24', 'ook', 3, 'Trivial Brainfuck Substitution (TBS)', 'A Trivial Brainfuck Substitution replaces Brainfuck\'s 8 symbols with 8 distinct fixed tokens. Ook!, Spoon, and Blub are all TBS languages.', {
      k: 'choice', q: 'What mathematical property guarantees that every Trivial Brainfuck Substitution is Turing-complete?', opts: ['It has a computable 1-to-1 bijection with Brainfuck', 'It runs faster than C', 'It uses Unicode', 'It has more than 16 commands'], a: 0
    }),
    L('ok25', 'ook', 3, 'Bidirectional Transpiler Design', 'Because the mapping between Ook! pairs and Brainfuck chars is bijective, a transpiler only needs a dictionary of 8 entries and a 2-token stride loop.', {
      k: 'blank', code: 'const OOK_TO_BF = { ".?": ">", "?.": "<", "..": "+", "!!": "-", "!.": ".", ".!": ",", "!?": "[", "?!": "___" };', ans: [[']']], hint: 'Ook? Ook! maps to the closing bracket.'
    }),
    L('ok26', 'ook', 3, 'ShortOok Compression', 'A popular shorthand called ShortOok drops the word `Ook` and writes only the punctuation pairs (e.g., `..?..!!`). It is still 2x the length of Brainfuck.', {
      k: 'predict', code: 'ShortOok: .... (equivalent Brainfuck?)', ans: ['++'], hint: 'Two pairs of `..` = `++`.'
    }),
    L('ok27', 'ook', 3, 'Discworld Origin & Esolang Design', 'Ook! was inspired by the Librarian of Unseen University in Terry Pratchett\'s Discworld, who speaks only in "Ook." — demonstrating how syntax is completely separable from computational power.', {
      k: 'choice', q: 'What key computer science lesson does Ook! illustrate?', opts: ['Syntax readability is orthogonal to Turing completeness', 'Longer keywords run faster', 'Loops require English words', 'Turing machines require 9 commands'], a: 0
    }),
    P('okP3', 'ook', 3, 'Project: Ook! to Brainfuck Transpiler', 'Complete this JavaScript transpiler loop that pairs consecutive punctuation marks (`toks[i] + toks[i+1]`) into Brainfuck commands.', {
      k: 'blank', code: 'for (let i = 0; i < toks.length; i += ___) {\n  bf += OOK_TO_BF[toks[i] + toks[i + 1]] || "";\n}', ans: [['2']], hint: 'Each Ook! command consumes 2 tokens.'
    }),

    /* ===================== COW (cw4..cw27, cwP1..cwP3) ===================== */
    L('cw4', 'cow', 1, 'Case Sensitivity in COW', 'COW has 12 distinct instructions formed solely by varying the capitalization of `moo`, `ooo`, and `mmm`. Even a single letter\'s case completely changes the instruction.', {
      k: 'choice', q: 'Which two COW instructions increment (`+1`) and decrement (`-1`) the current memory cell?', opts: ['moO and mOo', 'MoO and MOo', 'MOO and moo', 'OOM and oom'], a: 1
    }),
    L('cw5', 'cow', 1, 'Comments & Unknown Words', 'Any characters or words in a COW source file that do not match one of the 12 exact spellings (`moo mOo moO mOO Moo MOo MoO MOO OOO MMM OOM oom`) are ignored.', {
      k: 'choice', q: 'How does a COW interpreter treat the word `Moooo` or `hello`?', opts: ['Syntax error', 'Ignored as a comment', 'Treated as MoO', 'Halts the program'], a: 1
    }),
    L('cw6', 'cow', 1, 'Moving Left and Right (mOo / moO)', '`moO` moves the memory pointer one cell to the right (`>`), while `mOo` moves it one cell to the left (`<`). Notice the uppercase `O` points in the direction of movement!', {
      k: 'blank', code: 'MoO ___ MoO  // set cell 0 = 1, move right, set cell 1 = 1', ans: [['moO']], hint: 'Uppercase O on the right moves right.'
    }),
    L('cw7', 'cow', 1, 'Cell Arithmetic: MoO and MOo', '`MoO` adds 1 to the current cell, and `MOo` subtracts 1. Unlike standard 8-bit Brainfuck, COW cells are unbounded (or 32-bit signed) integers.', {
      k: 'predict', code: 'MoO MoO MoO MoO MOo (value of cell 0?)', ans: ['3'], hint: '4 increments minus 1 decrement = 3.'
    }),
    L('cw8', 'cow', 1, 'Fixing a Case Typo', 'This program intends to set cell 0 to `2` and print it as an integer (`OOM`), but line 1 moves right instead of incrementing. Fix line 1.', {
      k: 'fix', code: 'MoO moO\nOOM', line: 1, ans: ['MoO MoO'], hint: 'Replace moO (move right) with MoO (increment).'
    }),
    L('cw9', 'cow', 1, 'Negative Cell Values in COW', 'Because COW cells are signed integers rather than unsigned 8-bit bytes, decrementing `0` with `MOo` produces `-1` instead of wrapping to `255`.', {
      k: 'predict', code: 'MOo MOo OOM', ans: ['-2'], hint: '0 - 1 - 1 = -2, printed as an integer by OOM.'
    }),
    P('cwP1', 'cow', 1, 'Project: Build [2, 3] and Print Both', 'Fill in the missing instruction to move right to cell 1 after printing cell 0.', {
      k: 'blank', code: 'MoO MoO OOM ___ MoO MoO MoO OOM', ans: [['moO']], hint: 'Move pointer right from cell 0 to cell 1.'
    }),
    L('cw10', 'cow', 2, 'Instant Zeroing with OOO', 'In Brainfuck, clearing a cell takes a 3-command loop `[-]`. COW provides a dedicated O(1) instruction `OOO` that immediately sets the current cell to `0`.', {
      k: 'predict', code: 'MoO MoO MoO OOO MoO OOM', ans: ['1'], hint: '3 -> cleared to 0 by OOO -> incremented to 1 -> printed.'
    }),
    L('cw11', 'cow', 2, 'The Auxiliary Register: MMM', 'COW has a single hidden register that starts EMPTY. Calling `MMM` when the register is empty copies the current cell into the register; calling `MMM` when full pastes it into the current cell and empties the register.', {
      k: 'choice', q: 'If cell 0 is `7`, cell 1 is `0`, and the register is empty, what does `MMM moO MMM` leave in cell 0 and cell 1?', opts: ['cell 0 = 0, cell 1 = 7', 'cell 0 = 7, cell 1 = 7', 'cell 0 = 7, cell 1 = 0', 'cell 0 = 0, cell 1 = 0'], a: 1
    }, { deep: 'Unlike Brainfuck\'s destructive move, COW\'s MMM performs a non-destructive copy in just 3 instructions!' }),
    L('cw12', 'cow', 2, 'Register Toggle State', 'After `MMM moO MMM`, the register is EMPTY again. Calling `MMM` a third time loads from the current cell again — so always track whether the register is empty or full.', {
      k: 'predict', code: 'MoO MoO MoO MMM moO MMM MoO OOM', ans: ['4'], hint: 'Cell 0=3 copied to cell 1=3, then +1 = 4, printed by OOM.'
    }),
    L('cw13', 'cow', 2, 'Swapping Two Cells Using MMM', 'Because COW only has ONE register, swapping cell 0 and cell 1 cleanly requires a temporary cell (cell 2): copy cell 0 to cell 2, copy cell 1 to cell 0, copy cell 2 to cell 1.', {
      k: 'blank', code: 'MMM moO moO ___  // copy cell 0 into temp cell 2', ans: [['MMM']], hint: 'Paste from register into cell 2 using MMM.'
    }),
    L('cw14', 'cow', 2, 'Comparing OOO vs Loop Clearing', 'Why is `OOO` strictly safer than a Brainfuck-style `MOO MOo moo` clear loop in COW?', {
      k: 'choice', q: 'What happens if you run `MOO MOo moo` on a COW cell holding `-5`?', opts: ['It reaches 0 in 5 steps', 'It decrements forever (-6, -7, ...) in an infinite loop', 'It sets the cell to 5', 'It halts cleanly'], a: 1
    }),
    L('cw15', 'cow', 2, 'While-Non-Zero Loops: MOO and moo', '`MOO` marks the start of a loop (if current cell is 0, skip past matching `moo`), and `moo` marks the end (jump back to matching `MOO` to re-test).', {
      k: 'blank', code: 'MoO MoO MoO ___ OOM MOo moo  // prints 3, 2, 1', ans: [['MOO']], hint: 'All-caps MOO opens a loop.'
    }),
    L('cw16', 'cow', 2, 'Integer I/O: OOM and oom', '`OOM` prints the current cell as a base-10 integer (no ASCII conversion needed!), and `oom` reads a base-10 integer from standard input into the current cell.', {
      k: 'choice', q: 'Which COW command reads an integer from standard input into the current memory cell?', opts: ['OOM', 'oom', 'OOO', 'Moo'], a: 1
    }),
    L('cw17', 'cow', 2, 'Dual-Mode ASCII I/O: Moo', '`Moo` is context-sensitive: if the current cell is `0`, `Moo` reads one ASCII character from input; if the current cell is NON-ZERO, `Moo` prints it as an ASCII character!', {
      k: 'choice', q: 'What does `Moo` do when the current cell holds `65`?', opts: ['Reads a character from stdin', 'Prints ASCII character "A"', 'Prints the number 65', 'Sets the cell to 0'], a: 1
    }),
    L('cw18', 'cow', 2, 'The Moo Zero-Trap', 'Fix line 2 so this program prints the integer `0` instead of blocking for ASCII character input.', {
      k: 'fix', code: 'OOO\nMoo', line: 2, ans: ['OOM'], hint: 'OOM prints 0 as an integer; Moo on 0 waits for input.'
    }),
    P('cwP2', 'cow', 2, 'Project: Countdown Loop in COW', 'Trace what this COW program prints (numbers separated by spaces).', {
      k: 'predict', code: 'MoO MoO MoO MOO OOM MOo moo', ans: ['3 2 1', '321', '3\n2\n1'], hint: 'Starts at 3, prints and decrements while non-zero: 3, 2, 1.'
    }),
    L('cw19', 'cow', 3, 'The 12 Numeric Opcodes (0–11)', 'Every COW instruction has a numeric opcode from `0` to `11`: `0:moo, 1:mOo, 2:moO, 3:mOO, 4:Moo, 5:MOo, 6:MoO, 7:MOO, 8:OOO, 9:MMM, 10:OOM, 11:oom`.', {
      k: 'choice', q: 'Which instruction corresponds to opcode `10` in COW?', opts: ['OOO', 'MMM', 'OOM', 'oom'], a: 2
    }),
    L('cw20', 'cow', 3, 'Self-Execution with mOO', '`mOO` (opcode 3) reads the integer stored in the current cell and executes the COW instruction with that opcode! For example, if cell 0 is `10`, `mOO` executes `OOM` (printing `10`).', {
      k: 'predict', code: 'cell0=8; mOO OOM (what does OOM print?)', ans: ['0'], hint: 'Opcode 8 is OOO, which zeroes cell 0! Then OOM prints 0.'
    }),
    L('cw21', 'cow', 3, 'The Opcode 3 Infinite Trap', 'What happens if `mOO` executes while the current cell holds `3`? Opcode 3 is `mOO` itself, so it attempts to execute `mOO` again forever — an infinite self-recursion trap (strict interpreters halt with an error).', {
      k: 'choice', q: 'Which cell value causes `mOO` to trigger an invalid self-execution loop?', opts: ['0', '3', '8', '11'], a: 1
    }),
    L('cw22', 'cow', 3, 'Halting on Out-of-Range mOO', 'If `mOO` executes when the current cell is `< 0` or `> 11`, the COW specification states that the program immediately halts — making `mOO` a computed conditional exit!', {
      k: 'choice', q: 'What happens when `mOO` runs on a cell containing `-1` or `12`?', opts: ['It wraps modulo 12', 'It acts as a no-op', 'The program terminates immediately', 'It prints an error message and continues'], a: 2
    }),
    L('cw23', 'cow', 3, 'Dynamic Dispatch Using mOO', 'Because `mOO` turns data into code, you can compute an opcode at runtime (e.g., `6` for `MoO` or `5` for `MOo`) and execute it without writing an `if` branch.', {
      k: 'predict', code: 'cell0=6; mOO OOM (what does OOM print?)', ans: ['7'], hint: 'Opcode 6 is MoO (+1), so cell 0 increments from 6 to 7, then OOM prints 7.'
    }),
    L('cw24', 'cow', 3, 'Adding Two Cells in COW', 'Just like Brainfuck, adding cell 0 into cell 1 uses a loop: `MOO MOo moO MoO mOo moo`. What is cell 1 if cell 0 starts at `4` and cell 1 starts at `5`?', {
      k: 'predict', code: 'c0=4, c1=5: MOO MOo moO MoO mOo moo', ans: ['9'], hint: 'Transfers all 4 from cell 0 into cell 1: 5 + 4 = 9.'
    }),
    L('cw25', 'cow', 3, 'Doubling a Value Using MMM', 'With `MMM`, doubling cell 0 into cell 1 without a temp cell is short: copy cell 0 to cell 1 via `MMM moO MMM`, then move cell 0 into cell 1 with `mOo MOO MOo moO MoO mOo moo`.', {
      k: 'choice', q: 'Why does `MMM` make copying cells faster in COW than in Brainfuck?', opts: ['MMM copies in O(1) time instead of O(value) loop iterations', 'MMM compresses the tape', 'MMM runs on the GPU', 'MMM avoids using memory cells'], a: 0
    }),
    L('cw26', 'cow', 3, 'Proving COW Is Turing-Complete', 'Every Brainfuck instruction except exact NUL output has a direct 1-to-1 COW equivalent (`> < + - [ ]` -> `moO mOo MoO MOo MOO moo`), so COW directly simulates any Brainfuck computation and is Turing-complete.', {
      k: 'choice', q: 'Which subset of COW instructions alone is sufficient for Turing completeness (given an unbounded tape)?', opts: ['OOM, oom, Moo', 'moO, mOo, MoO, MOo, MOO, moo', 'MMM, OOO, mOO', 'MoO, MOo, OOM'], a: 1
    }),
    L('cw27', 'cow', 3, 'Translating Brainfuck `[-]` to COW', 'When compiling Brainfuck to COW, the idiom `[-]` can always be optimized into a single O(1) COW instruction.', {
      k: 'blank', code: 'BF: [-]   ==>   COW: ___', ans: [['OOO']], hint: 'Single COW command that zeroes the current cell.'
    }),
    P('cwP3', 'cow', 3, 'Project: Self-Executing Print via mOO', 'Cell 0 holds `10`. Fill in the single COW instruction that dynamically executes opcode 10 (`OOM`) to print `10`.', {
      k: 'blank', code: '// cell 0 is already 10\n___', ans: [['mOO']], hint: 'Indirect execute command (opcode 3).'
    }),

    /* ===================== WHITESPACE (ws4..ws27, wsP1..wsP3) ===================== */
    L('ws4', 'whitespace', 1, 'The Three Legal Characters (S, T, L)', 'Whitespace recognizes ONLY three ASCII characters: Space (ASCII 32, written `S`), Tab (ASCII 9, written `T`), and Line Feed (ASCII 10, written `L`). Everything else is ignored.', {
      k: 'choice', q: 'Which three ASCII byte values are significant in Whitespace?', opts: ['32 (Space), 9 (Tab), 10 (LF)', '32 (Space), 13 (CR), 0 (NUL)', '9 (Tab), 10 (LF), 13 (CR)', '32 (Space), 48 (0), 49 (1)'], a: 0
    }),
    L('ws5', 'whitespace', 1, 'Instruction Modification Parameters (IMPs)', 'Every Whitespace command begins with a prefix-free IMP code: `[S]` = Stack, `[T][S]` = Arithmetic, `[T][T]` = Heap, `[L]` = Flow Control, `[T][L]` = I/O.', {
      k: 'choice', q: 'Which IMP prefix introduces Arithmetic instructions in Whitespace?', opts: ['[S]', '[T][S]', '[T][T]', '[T][L]'], a: 1
    }, { deep: 'Because no IMP is a prefix of another, the lexer can decode instructions unambiguously without delimiters — just like Huffman codes!' }),
    L('ws6', 'whitespace', 1, 'Prefix-Free Coding Property', 'Notice why `[T]` alone cannot be an IMP: because `[T][S]`, `[T][T]`, and `[T][L]` all start with `[T]`. This makes the IMP set a prefix-free code.', {
      k: 'blank', code: 'IMP [L] = Flow Control, IMP [T][T] = ___, IMP [T][L] = I/O', ans: [['Heap', 'Heap Access']], hint: 'Random-access memory area in Whitespace.'
    }),
    L('ws7', 'whitespace', 1, 'Signed Binary Number Encoding', 'Whitespace numbers start with a sign bit (`S` = positive `+`, `T` = negative `-`), followed by binary bits (`S` = `0`, `T` = `1`), terminated by `L`.', {
      k: 'predict', code: 'S T S T L  (decode signed integer)', ans: ['5', '+5'], hint: 'Sign S (+), bits TST = 101 in binary = 5.'
    }),
    L('ws8', 'whitespace', 1, 'Encoding Negative Numbers', 'A leading `T` means negative. So `T T T S L` has sign `-` and binary bits `110` = `-6`.', {
      k: 'predict', code: 'T T S S T L  (decode signed integer)', ans: ['-9'], hint: 'Sign T (-), bits TSST = 1001 in binary = 9 -> -9.'
    }),
    L('ws9', 'whitespace', 1, 'Encoding Zero and Label Syntax', 'Zero is encoded as `S S L` (sign `+`, bit `0`, terminator `L`). Labels, unlike numbers, have NO sign bit — they are just arbitrary strings of `S` and `T` ended by `L`.', {
      k: 'blank', code: 'Encode +4 in Whitespace (sign + 100 + L): S ___ L', ans: [['TSS', 'T S S']], hint: '4 in binary is 100 -> T S S.'
    }),
    L('ws10', 'whitespace', 1, 'Fixing a Missing Sign Bit', 'This literal intends to encode `+3` (`+` followed by binary `11`), but forgot the sign bit so it actually encodes `-1`! Fix line 1.', {
      k: 'fix', code: 'T T L', line: 1, ans: ['S T T L', 'STTL'], hint: 'Prepend S for positive sign before T T L.'
    }),
    P('wsP1', 'whitespace', 1, 'Project: Encode ASCII "A" (65)', '65 in binary is `1000001`. Encode `+65` in Whitespace using `S` (0/+) and `T` (1/-), ending with `L`.', {
      k: 'blank', code: 'S ___ L', ans: [['TSSSSST', 'T S S S S S T']], hint: '1000001 -> T S S S S S T.'
    }),
    L('ws11', 'whitespace', 2, 'Pushing Numbers onto the Stack (SS)', 'Under the `[S]` Stack IMP, `S` (`[S][S] <num>`) pushes a signed integer onto the value stack.', {
      k: 'predict', code: 'S S S T T L  (what value is pushed onto the stack?)', ans: ['3'], hint: 'SS = push; S T T L = +3.'
    }),
    L('ws12', 'whitespace', 2, 'Duplicate (SLS), Swap (SLT), Discard (SLL)', 'Stack manipulation without arguments: `SLS` duplicates the top item, `SLT` swaps the top two items, and `SLL` pops and discards the top item.', {
      k: 'predict', code: 'Push 2, Push 5, SLT, SLL  (what remains on top of stack?)', ans: ['5'], hint: 'Stack [2, 5] -> SLT swaps to [5, 2] -> SLL discards top (2) -> 5 remains.'
    }),
    L('ws13', 'whitespace', 2, 'Copy Nth (STS) and Slide N (STL)', 'Whitespace 0.3 added two indexed stack commands: `STS <n>` copies the `n`-th item from the top (0-indexed) onto the top, and `STL <n>` slides `n` items off just below the top item (keeping the top!).', {
      k: 'choice', q: 'Given stack `[10, 20, 30, 99]` (99 on top), what does `STL 2` (slide 2) leave on the stack?', opts: ['[10, 99]', '[10, 20]', '[30, 99]', '[99]'], a: 0
    }),
    L('ws14', 'whitespace', 2, 'Stack Underflow Errors', 'Because stack operations pop fixed numbers of operands, calling `SLT` (swap) on a stack with fewer than 2 items causes a runtime stack underflow.', {
      k: 'choice', q: 'What is the minimum number of items required on the stack before executing `SLT` (swap)?', opts: ['0', '1', '2', '3'], a: 2
    }),
    L('ws15', 'whitespace', 2, 'Building a Stack Sequence', 'Fill in the command to duplicate the top of the stack after pushing `4`.', {
      k: 'blank', code: 'S S S T S S L  // push 4\n___            // duplicate top', ans: [['SLS', 'S L S']], hint: 'Stack IMP [S] + L S duplicates top.'
    }),
    L('ws16', 'whitespace', 2, 'Arithmetic Commands ([T][S])', 'Under IMP `[T][S]`: `SS` adds, `ST` subtracts, `SL` multiplies, `TS` integer-divides, and `TT` computes modulo. All pop two items and push one result.', {
      k: 'choice', q: 'Which full token sequence performs integer multiplication in Whitespace?', opts: ['TS SS', 'TS ST', 'TS SL', 'TS TS'], a: 2
    }),
    L('ws17', 'whitespace', 2, 'Operand Order in Subtraction & Division', 'When you push `A` then push `B`, `B` is on top. Arithmetic pops `B` (right operand) then `A` (left operand) and computes `A op B`.', {
      k: 'predict', code: 'Push 10, Push 3, TS ST (subtract)  -> top of stack?', ans: ['7'], hint: '10 - 3 = 7 (second-from-top minus top).'
    }),
    L('ws18', 'whitespace', 2, 'Heap Store (TTS) and Retrieve (TTT)', 'The heap is an unbounded map from integer addresses to integer values. `TTS` pops `value` then `address` and stores `heap[address] = value`. `TTT` pops `address` and pushes `heap[address]`.', {
      k: 'predict', code: 'Push 0 (addr), Push 42 (val), TTS, Push 0, TTT -> top?', ans: ['42'], hint: 'Stores 42 at heap[0], then retrieves heap[0] = 42.'
    }),
    L('ws19', 'whitespace', 2, 'Fixing Heap Store Argument Order', 'To store value `9` at address `1`, you must push the ADDRESS first, then the VALUE. Fix line 2 (swap the top two before `TTS`).', {
      k: 'fix', code: 'Push 9; Push 1\nSLL\nTTS', line: 2, ans: ['SLT', 'S L T'], hint: 'SLL discards the top; SLT swaps value and address into the right order.'
    }),
    P('wsP2', 'whitespace', 2, 'Project: Compute (6 + 4) * 3 on the Stack', 'Trace the stack and predict the final value left on top.', {
      k: 'predict', code: 'Push 6, Push 4, TS SS (add), Push 3, TS SL (mul)', ans: ['30'], hint: '(6 + 4) * 3 = 30.'
    }),
    L('ws20', 'whitespace', 3, 'Labels (LSS) and Unconditional Jump (LSL)', 'Under IMP `[L]`: `LSS <label>` defines a jump target, and `LSL <label>` jumps unconditionally to `<label>`.', {
      k: 'blank', code: 'L S S S L   // define label S\n___ S L     // jump unconditionally to label S', ans: [['LSL', 'L S L']], hint: 'Flow IMP [L] + S L jumps unconditionally.'
    }),
    L('ws21', 'whitespace', 3, 'Conditional Jumps: JZ (LTS) and JN (LTT)', '`LTS <label>` pops the top of the stack and jumps if it equals `0`. `LTT <label>` pops the top and jumps if it is strictly negative (`< 0`).', {
      k: 'choice', q: 'What does `LTT <label>` do if the popped stack value is `0`?', opts: ['Jumps to <label>', 'Does NOT jump (continues to next instruction)', 'Halts the program', 'Pushes 0 back onto the stack'], a: 1
    }),
    L('ws22', 'whitespace', 3, 'Subroutines (LST / LTL) & Program Exit (LLL)', '`LST <label>` pushes the return address onto a separate call stack and jumps; `LTL` returns from the subroutine. Every Whitespace program must end with `LLL` (exit).', {
      k: 'choice', q: 'Which 3-token sequence cleanly terminates a Whitespace program?', opts: ['SSS', 'TTT', 'LLL', 'STL'], a: 2
    }),
    L('ws23', 'whitespace', 3, 'Character and Integer I/O ([T][L])', 'Under IMP `[T][L]`: `SS` prints the top as an ASCII character, `ST` prints it as a decimal integer, `TS` reads a char into `heap[top]`, and `TT` reads an integer into `heap[top]`.', {
      k: 'choice', q: 'Where does `TL TT` (read integer) store the integer read from standard input?', opts: ['Directly onto the top of the stack', 'Into the heap at the address popped from the top of the stack', 'Into register A', 'Into label 0'], a: 1
    }, { pitfall: 'Input in Whitespace writes to the HEAP at a popped address — you must push a target heap address before calling `TL TS` or `TL TT`!' }),
    L('ws24', 'whitespace', 3, 'Printing a Number Directly', 'Predict what this Whitespace program outputs.', {
      k: 'predict', code: 'SS S T S T S L  (push 10)\nTL ST           (output number)\nLLL             (exit)', ans: ['10'], hint: 'S T S T S L = +1010_2 = 10, printed as integer by TL ST.'
    }),
    L('ws25', 'whitespace', 3, 'Polyglots & Invisible Steganography', 'Because Whitespace ignores all printable characters, you can embed a complete Whitespace program inside the indentation and trailing spaces of a C or Python file — a dual-language polyglot!', {
      k: 'choice', q: 'Why does embedding Whitespace inside a Python file require extra care compared to C or JavaScript?', opts: ['Python does not allow spaces', 'Python uses leading indentation for syntax, so Spaces/Tabs affect both languages', 'Python strips all newlines', 'Whitespace cannot run on Linux'], a: 1
    }),
    L('ws26', 'whitespace', 3, 'Why Auto-Formatters Destroy Whitespace', 'Tools like `prettier`, `gofmt`, or editors configured with "convert tabs to spaces" and "trim trailing whitespace" silently rewrite `T` into `S`s and delete spaces, corrupting every Whitespace opcode.', {
      k: 'choice', q: 'What happens to a Whitespace program if your editor replaces every Tab (`T`) with 4 Spaces (`SSSS`)?', opts: ['It runs 4x slower', 'Its IMPs and binary literals are completely corrupted', 'Nothing — Tabs and Spaces are equivalent', 'It only affects comments'], a: 1
    }),
    L('ws27', 'whitespace', 3, 'Turing Completeness of Stack + Heap VMs', 'Whitespace combines an unbounded value stack, random-access integer heap, arithmetic, and conditional jumps — making it not just Turing-complete, but a full virtual machine comparable to the JVM or WebAssembly.', {
      k: 'choice', q: 'Which feature allows Whitespace to simulate arbitrary RAM arrays directly without shuffling the entire stack?', opts: ['The random-access Heap ([T][T])', 'The LLL exit instruction', 'Ignoring visible characters', 'Signed binary literals'], a: 0
    }),
    P('wsP3', 'whitespace', 3, 'Project: Complete a Print-42 Program', 'Fill in the final termination instruction so this Whitespace program prints `42` and exits cleanly.', {
      k: 'blank', code: 'S S S T S T S T S L   // push 42\nT L S T               // print int\n___                   // end program', ans: [['LLL', 'L L L']], hint: 'Three Line Feeds terminate a Whitespace program.'
    }),

    /* ===================== DEADFISH (df4..df27, dfP1..dfP3) ===================== */
    L('df4', 'deadfish', 1, 'Tracing i, d, s, and o', 'Deadfish starts with a single accumulator `x = 0`. `i` adds 1, `d` subtracts 1, `s` squares `x`, and `o` outputs `x` as a decimal number.', {
      k: 'predict', code: 'iiiso', ans: ['9'], hint: '0 -> 1 -> 2 -> 3 -> 3^2 = 9 -> print 9.'
    }),
    L('df5', 'deadfish', 1, 'Ignored Characters in Deadfish', 'Any character other than `i`, `d`, `s`, or `o` is ignored (or prints a blank newline in the original C REPL). In standard batch Deadfish, `hello` only executes `o`!', {
      k: 'predict', code: 'iihello', ans: ['2'], hint: 'Only i, i, and the o in "hello" are commands -> prints 2.'
    }),
    L('df6', 'deadfish', 1, 'The -1 Reset Rule', 'After every command, if the accumulator equals `-1`, Deadfish resets it to `0`! So you can never reach negative numbers like `-2`.', {
      k: 'predict', code: 'dddo', ans: ['0'], hint: 'Each d takes 0 -> -1 -> reset to 0! So o prints 0.'
    }),
    L('df7', 'deadfish', 1, 'The 256 Reset Rule', 'After every command, if the accumulator equals `256`, Deadfish ALSO resets it to `0`! For example, `iisss` computes `2 -> 4 -> 16 -> 256 -> 0`.', {
      k: 'predict', code: 'iissso', ans: ['0'], hint: '0->1->2->4->16->256 -> resets to 0 -> prints 0.'
    }),
    L('df8', 'deadfish', 1, 'Values Greater Than 256 Are Legal!', 'A famous quirk of Deadfish: ONLY the exact values `-1` and `256` reset to `0`. Squaring `17` produces `289`, which does NOT reset!', {
      k: 'choice', q: 'What happens if the accumulator is `17` and you execute `s` (square)?', opts: ['It wraps to 33 (289 mod 256)', 'It resets to 0', 'It becomes 289 and stays 289', 'It crashes with overflow'], a: 2
    }, { deep: 'Jonathan Todd Skinner originally wrote `if (x == -1 || x == 256) x = 0;` instead of `>= 256`, and the quirky behavior became official spec!' }),
    L('df9', 'deadfish', 1, 'Fixing an Accidental 256 Reset', 'This program tries to print `257`, but hits `256` first and resets to `0`. Fix line 1 by squaring `16`? No — reach `16` via `iiss`, add `1` to `17`, square to `289`! Better: fix this `15^2` snippet to print `225` (15*15) instead of `256`.', {
      k: 'fix', code: 'iissso', line: 1, ans: ['iissdso'], hint: 'After iiss (16), decrement to 15 (d), square to 225 (s), then output (o).'
    }),
    P('dfP1', 'deadfish', 1, 'Project: Print 0, 1, 4, 16', 'Fill in the missing squaring command so this Deadfish program prints `0`, `1`, `4`, and `16`.', {
      k: 'blank', code: 'oioiso___o', ans: [['s']], hint: 'Square 4 to get 16 before printing.'
    }),
    L('df10', 'deadfish', 2, 'Squaring Leaps for Fast Number Synthesis', 'Instead of writing 16 `i` commands (`iiiiiiiiiiiiiiiio`), you can reach `16` in just 4 commands: `iiss` (`0->1->2->4->16`).', {
      k: 'predict', code: 'iissio', ans: ['17'], hint: '0->1->2->4->16->17.'
    }),
    L('df11', 'deadfish', 2, 'Overshoot-and-Decrement Strategy', 'To reach `63`, squaring to `64` and decrementing once (`iiisdsdo`: `3->9->8->64->63`) is far shorter than building up from `49`.', {
      k: 'predict', code: 'iiisdsdo', ans: ['63'], hint: '3 -> 9 -> 8 -> 64 -> 63.'
    }),
    L('df12', 'deadfish', 2, 'Reaching 257 Without Hitting 256', 'Since `16^2 = 256` resets to `0`, how do you reach `257`? Jump OVER `256` by squaring `17` (`17^2 = 289`) and decrementing `32` times!', {
      k: 'choice', q: 'Why can\'t a Deadfish program reach `257` by computing `256` and then running `i`?', opts: ['`i` does not work above 255', 'Reaching 256 immediately resets the accumulator to 0 before `i` runs', '257 is not representable in Deadfish', 'Squaring stops at 255'], a: 1
    }),
    L('df13', 'deadfish', 2, 'Multiple Outputs in One Program', 'Each `o` prints the current accumulator without clearing it, so you can emit a whole sequence by chaining operations.', {
      k: 'predict', code: 'iioiso', ans: ['2 9', '2\n9', '29'], hint: 'ii -> 2 (print 2), i -> 3, s -> 9 (print 9).'
    }),
    L('df14', 'deadfish', 2, 'Shortest-Path Search with BFS', 'Because every Deadfish command is a directed edge in a state graph (`x -> x+1`, `x -> x-1`, `x -> x*x`), finding the shortest Deadfish program for any target `N` is solved optimally by Breadth-First Search (BFS).', {
      k: 'choice', q: 'Which graph algorithm guarantees finding the SHORTEST Deadfish instruction sequence from `0` to target integer `N`?', opts: ['Depth-First Search (DFS)', 'Breadth-First Search (BFS)', 'Binary Search', 'Quicksort'], a: 1
    }),
    L('df15', 'deadfish', 2, 'ASCII Printing in Deadfish~', 'Pure Deadfish only prints decimal integers (`o`). The popular extension **Deadfish~** adds `c` to output the accumulator as an ASCII character!', {
      k: 'predict', code: '// Deadfish~: iiisdsic (ASCII 65?)', ans: ['A'], hint: '3 -> 9 -> 8 -> 64 -> 65 -> ASCII "A".'
    }),
    L('df16', 'deadfish', 2, 'Bounded Loops in Deadfish~', 'Deadfish~ adds `{ ... }` which repeats the enclosed commands exactly 10 times — useful for shortening code, though still bounded.', {
      k: 'predict', code: '// Deadfish~: {i}o', ans: ['10'], hint: 'Repeats `i` 10 times -> accumulator = 10 -> prints 10.'
    }),
    L('df17', 'deadfish', 2, 'Halt (`h`) and Hello World (`w`) in Deadfish~', 'Deadfish~ also adds `h` (halt execution immediately) and `w` (print `"Hello, World!"`), making it even more expressive for joke tasks.', {
      k: 'choice', q: 'In Deadfish~, what does the `h` command do?', opts: ['Prints "Hello, World!"', 'Halves the accumulator', 'Halts program execution immediately', 'Prints the accumulator in hex'], a: 2
    }),
    L('df18', 'deadfish', 2, 'Comparing Pure Deadfish vs Deadfish~', 'Fill in the Deadfish~ command that outputs ASCII character `66` (`B`) after computing `66`.', {
      k: 'blank', code: 'iiisdsii___', ans: [['c']], hint: 'Character output command in Deadfish~.'
    }),
    P('dfP2', 'deadfish', 2, 'Project: Shortest Sequence for 100', 'Complete this 7-command Deadfish program that prints `100` (`3 -> 9 -> 10 -> 100`).', {
      k: 'blank', code: 'iiisi___o', ans: [['s']], hint: 'Square 10 to get 100 before printing.'
    }),
    L('df19', 'deadfish', 3, 'Why Deadfish Is Not Turing-Complete', 'A Turing-complete language must be able to simulate arbitrary conditional loops and unbounded computation. Deadfish has NO conditionals, NO loops, and NO input.', {
      k: 'choice', q: 'Which of the following is true of EVERY valid Deadfish program of length `n`?', opts: ['It may run forever', 'It always terminates in exactly `n` steps with constant output', 'It can compute any primitive recursive function', 'It can read arbitrary stdin'], a: 1
    }),
    L('df20', 'deadfish', 3, 'Even Deadfish~ Is Not Turing-Complete', 'Adding fixed 10x loops `{...}` in Deadfish~ lets programs run up to `10^k` steps, but because loops are statically bounded and there is no conditional branching, Deadfish~ is STILL not Turing-complete.', {
      k: 'choice', q: 'Why does adding `{...}` (repeat 10 times) to Deadfish~ NOT make it Turing-complete?', opts: ['10 is too small; it needs 100', 'Every loop has a fixed finite iteration count and there is no conditional branch or input', 'It only prints ASCII', 'It lacks division'], a: 1
    }),
    L('df21', 'deadfish', 3, 'Halting Problem for Deadfish', 'For Turing-complete languages like Brainfuck, the Halting Problem is undecidable. For Deadfish, the Halting Problem is trivially decidable: the answer is ALWAYS "yes, it halts"!', {
      k: 'choice', q: 'What is the complexity of deciding whether an arbitrary Deadfish program halts?', opts: ['Undecidable', 'NP-complete', 'O(1) — every Deadfish program halts', 'Exponential'], a: 2
    }),
    L('df22', 'deadfish', 3, 'Unbounded Accumulator Reachability', 'Can Deadfish reach EVERY non-negative integer except `256`? Yes — even `256` can be skipped over via `17^2 = 289`, and any `N > 256` is reachable by squaring past `N` and decrementing (or incrementing from `257`).', {
      k: 'choice', q: 'Which non-negative integer can NEVER be printed by a spec-compliant Deadfish interpreter?', opts: ['0', '255', '256', '257'], a: 2
    }),
    L('df23', 'deadfish', 3, 'Negative Numbers Are Unreachable', 'Because `-1` immediately resets to `0` after every command, the accumulator can never become `-1`, `-2`, or any negative integer.', {
      k: 'choice', q: 'What is the set of all integers that a Deadfish program can ever output?', opts: ['All integers Z', '0 to 255 only', 'All non-negative integers EXCEPT 256', 'Only squares of integers'], a: 2
    }),
    L('df24', 'deadfish', 3, 'Interpreter Implementation Order', 'In a Deadfish interpreter, the reset check `if (x == -1 || x == 256) x = 0;` must run AFTER executing `i`, `d`, or `s` (or before `o`) so `256` is never printed.', {
      k: 'fix', code: 'if (c === "s") x = x * x;\nif (c === "o") out.push(x);\nif (x === -1 || x >= 256) x = 0;', line: 3, ans: ['if (x === -1 || x === 256) x = 0;'], hint: 'Only exact 256 resets to 0, not >= 256!'
    }),
    L('df25', 'deadfish', 3, 'The Deadfish Shell Prompt (`>> `)', 'The original Deadfish implementation was an interactive shell printing `>> ` and reading one command at a time, resetting `x` on `-1` or `256`.', {
      k: 'choice', q: 'What does Deadfish\'s name refer to?', opts: ['A C compiler bug', 'Originally intended to be named "fishheads" (a jokingly unpleasant name), shortened to "Deadfish"', 'A cryptography cipher', 'A Lisp macro'], a: 1
    }),
    L('df26', 'deadfish', 3, 'Big-Integer Squaring Overflow', 'In 32-bit or 64-bit interpreters, repeated squaring (`iisssss`) overflows fixed-width integers rapidly (`2 -> 4 -> 16 -> 256` resets, whereas `3 -> 9 -> 81 -> 6561 -> 43046721 -> 1.85e15`). Arbitrary-precision BigInt avoids overflow.', {
      k: 'predict', code: 'iiiss (value of accumulator?)', ans: ['81'], hint: '3 -> 9 -> 81.'
    }),
    L('df27', 'deadfish', 3, 'Deadfish as a Minimal Benchmark', 'Because a Deadfish interpreter takes ~10 lines of code, writing a Deadfish interpreter is a standard "Hello World" benchmark for testing a brand-new programming language!', {
      k: 'choice', q: 'Why do esolang authors frequently implement a Deadfish interpreter in their own new language?', opts: ['Deadfish is faster than assembly', 'It is a tiny, well-specified test of loops, conditionals, integer math, and I/O in the host language', 'Deadfish is required by POSIX', 'It proves the host language is non-Turing-complete'], a: 1
    }),
    P('dfP3', 'deadfish', 3, 'Project: Complete a JS Deadfish Interpreter', 'Fill in the missing reset condition in this JavaScript Deadfish interpreter.', {
      k: 'blank', code: 'let x = 0;\nfor (const c of code) {\n  if (c === "i") x++;\n  else if (c === "d") x--;\n  else if (c === "s") x *= x;\n  else if (c === "o") console.log(x);\n  if (x === -1 || x === ___) x = 0;\n}', ans: [['256']], hint: 'The exact positive value that resets Deadfish to 0.'
    }),

    /* ===================== SLASHES /// (sl4..sl27, slP1..slP3) ===================== */
    L('sl4', 'slashes', 1, 'Direct Literal Output', 'Any character in a `///` program that is not `/` or `\\` is immediately printed to standard output as-is. A program with no slashes is simply a literal print statement!', {
      k: 'predict', code: 'Hello, ///!', ans: ['Hello, '], hint: 'Prints "Hello, ", then encounters /// which is an empty rule and stops.'
    }),
    L('sl5', 'slashes', 1, 'Basic Substitution: /pattern/replacement/', 'When `///` sees `/`, it reads `pattern` up to the next `/`, then `replacement` up to the third `/`, and replaces every occurrence of `pattern` with `replacement` in the REST of the program.', {
      k: 'predict', code: '/world/slashes/Hello, world!', ans: ['Hello, slashes!'], hint: 'Replaces "world" with "slashes" in "Hello, world!".'
    }),
    L('sl6', 'slashes', 1, 'Escaping a Literal Slash with \\/', 'Because `/` starts a substitution rule, you must write `\\/` to print a literal `/` character.', {
      k: 'predict', code: 'http:\\/\\/esolangs.org', ans: ['http://esolangs.org'], hint: 'Each \\/ outputs a literal /.'
    }),
    L('sl7', 'slashes', 1, 'Escaping a Literal Backslash with \\\\', 'To print a literal `\\`, escape it with another backslash: `\\\\`.', {
      k: 'blank', code: 'C:___Users  // prints C:\\Users', ans: [['\\\\']], hint: 'Two backslashes print one literal backslash.'
    }),
    L('sl8', 'slashes', 1, 'Escaping Inside Patterns and Replacements', 'Inside `/pat/rep/`, `\\/` represents a literal slash character in either the pattern or the replacement.', {
      k: 'predict', code: '/-/\\//2026-11-28', ans: ['2026/11/28'], hint: 'Replaces every "-" with "/" in "2026-11-28".'
    }),
    L('sl9', 'slashes', 1, 'Fixing an Unescaped Slash', 'This program intends to print `a/b`, but `/` accidentally starts an incomplete rule. Fix line 1.', {
      k: 'fix', code: 'a/b', line: 1, ans: ['a\\/b'], hint: 'Escape the slash with a backslash: \\/.'
    }),
    P('slP1', 'slashes', 1, 'Project: Swap Two Words via Chained Rules', 'Predict what this chained substitution program prints.', {
      k: 'predict', code: '/a/x//b/a//x/b/ab', ans: ['ba'], hint: 'ab -> xb -> xa -> ba (classic temp-symbol swap!).'
    }),
    L('sl10', 'slashes', 2, 'Repeated Replacement Until Exhausted', 'Each `/pat/rep/` rule loops repeatedly on the remaining program text, replacing the leftmost match of `pat` until NO occurrences of `pat` remain.', {
      k: 'predict', code: '/aa/a/aaaaa', ans: ['a'], hint: 'aaaaa -> aaaa -> aaa -> aa -> a.'
    }),
    L('sl11', 'slashes', 2, 'Deletion Rules: /pattern//', 'Leaving the replacement empty (`/x//`) deletes every occurrence of `pattern` from the rest of the program!', {
      k: 'predict', code: '/x//hxexlxlxox', ans: ['hello'], hint: 'Deletes every "x" from "hxexlxlxox".'
    }),
    L('sl12', 'slashes', 2, 'Sorting Characters with /ba/ab/', 'Because `/ba/ab/` repeats until no `"ba"` remains anywhere, it acts as a complete bubble sort on a string of `a`s and `b`s!', {
      k: 'predict', code: '/ba/ab/bbaba', ans: ['aabbb'], hint: 'Repeatedly swaps adjacent "ba" -> "ab" until sorted: aabbb.'
    }),
    L('sl13', 'slashes', 2, 'Infinite Loops in ///', 'If `replacement` contains `pattern` (or generates a new copy of `pattern`), the substitution loop never terminates.', {
      k: 'choice', q: 'Which `///` program enters an infinite loop?', opts: ['/a/b/aaa', '/ab/ba/baba', '/a/aa/a', '/a//aaa'], a: 2
    }),
    L('sl14', 'slashes', 2, 'Rules Only Affect Remaining Source', 'Once characters to the left have been printed to output, later rules CANNOT modify them — rules only rewrite the unread suffix of the program.', {
      k: 'predict', code: 'cat/a/o/cat', ans: ['catcot'], hint: 'First "cat" prints immediately; then /a/o/ rewrites the second "cat" to "cot".'
    }),
    L('sl15', 'slashes', 2, 'Unary Addition in ///', 'Represent numbers as strings of `1`s (`111` = 3). Unary addition `3 + 2` is just deleting the `+` separator!', {
      k: 'predict', code: '/+//111+11', ans: ['11111'], hint: 'Deleting "+" merges 111 and 11 into 11111 (5).'
    }),
    L('sl16', 'slashes', 2, 'Unary Subtraction by Cancellation', 'Represent `+3 - 2` as `+++--`. The rule `/+-//` cancels adjacent `+-` pairs until only the difference remains!', {
      k: 'predict', code: '/+-//++++--', ans: ['++'], hint: '++++-- -> +++- -> ++ (4 - 2 = 2).'
    }),
    L('sl17', 'slashes', 2, 'Unary Multiplication via Expansion', 'To multiply `n` by `3`, replace each `1` with three `x`s (`/1/xxx/`). Using a different symbol (`x`) prevents an infinite loop!', {
      k: 'predict', code: '/1/xxx/11', ans: ['xxxxxx'], hint: 'Each of the two 1s becomes xxx -> 6 x\'s.'
    }),
    L('sl18', 'slashes', 2, 'Unary Modulo (Remainder)', 'Deleting chunks of `111` (`/111//`) computes unary `n mod 3` directly!', {
      k: 'predict', code: '/111//1111111', ans: ['1'], hint: '7 mod 3 = 1 (removes two groups of 111, leaving 1).'
    }),
    P('slP2', 'slashes', 2, 'Project: Unary Div-by-2 (Floor)', 'Complete the rule that converts every pair `11` into `q` (quotient) and deletes any leftover `1`, computing `floor(5 / 2) = 2` as `qq`.', {
      k: 'blank', code: '/11/q//___//11111', ans: [['1']], hint: 'Delete any single remaining 1 after pairing 11 -> q.'
    }),
    L('sl19', 'slashes', 3, 'Self-Modifying Rules (Generating New /pat/rep/)', 'Because replacements write directly into the remaining program, putting escaped slashes `\\/` in a replacement creates brand-new executable rules at runtime!', {
      k: 'predict', code: '/R/\\/a\\/b\\//Raaa', ans: ['bbb'], hint: 'Raaa becomes /a/b/aaa, which then executes and prints bbb!'
    }),
    L('sl20', 'slashes', 3, 'Double-Escaping Backslashes for 2-Stage Code', 'When a rule generates a rule that prints a literal slash, you must escape BOTH the backslash and the slash (`\\\\\\/`), because each execution strips one layer of escaping.', {
      k: 'choice', q: 'Why does generating nested `///` rules require doubling backslashes at each meta-level?', opts: ['Each pass of the `///` parser unescapes one layer of `\\`', 'Backslashes are deleted randomly', 'Slashes uses UTF-16', 'To prevent syntax highlighting'], a: 0
    }),
    L('sl21', 'slashes', 3, 'Order of Rule Parsing vs Execution', 'A rule `/pat/rep/` is NOT parsed until execution reaches its leading `/`. That is why earlier rules can rewrite the text of later rules before those later rules ever run!', {
      k: 'predict', code: '/X/o//a/X/cat', ans: ['cot'], hint: 'First rule /X/o/ rewrites "/a/X/cat" into "/a/o/cat", which then prints "cot"!'
    }),
    L('sl22', 'slashes', 3, 'Looping Across Multiple Rules', 'A single `/pat/rep/` rule only repeats one pattern, so how does `///` build a multi-step `while` loop? By having a rule regenerate BOTH the next step AND a fresh copy of the loop rule itself!', {
      k: 'choice', q: 'How do Turing-complete `///` programs achieve multi-rule loops?', opts: ['With a `while` keyword', 'By self-modifying the remaining source to emit new copies of the rules', 'Using `goto` labels', 'By reading from stdin'], a: 1
    }),
    L('sl23', 'slashes', 3, 'Incomplete Rule Termination', 'If `/` is reached without two more unescaped `/` delimiters before EOF, the `///` interpreter simply halts without error.', {
      k: 'predict', code: 'ok/unclosed', ans: ['ok'], hint: 'Prints "ok", then hits an unclosed rule and halts.'
    }),
    L('sl24', 'slashes', 3, 'No Input Channel in ///', '`///` has NO stdin command — inputs must be baked into the initial program string (just like lambda calculus or combinatory logic).', {
      k: 'choice', q: 'How are inputs supplied to a `///` algorithm (such as a `///` prime-tester or BCT simulator)?', opts: ['Via stdin `,` command', 'Encoded directly into the initial program string before execution', 'Via environment variables', 'Via command-line flags'], a: 1
    }),
    L('sl25', 'slashes', 3, 'Bitwise Cyclic Tag (BCT) Simulation', 'Ørjan Johansen proved `///` is Turing-complete by constructing a `///` compiler for Bitwise Cyclic Tag (BCT), a 2-command cyclic queue rewriting system known to be Turing-complete.', {
      k: 'choice', q: 'Which minimal Turing-complete computational model was used to prove `///` is Turing-complete?', opts: ['Bitwise Cyclic Tag (BCT)', 'SQL queries', 'Deadfish', 'Regular expressions'], a: 0
    }),
    L('sl26', 'slashes', 3, 'Why Static /// (No Self-Modification) Is Weaker', 'Without escaped slashes generating new rules, a `///` program has only a fixed finite sequence of single-rule passes — it is self-modifying rule generation that unlocks full Turing completeness.', {
      k: 'choice', q: 'Which single feature elevates `///` from simple sequential find-and-replace to full Turing completeness?', opts: ['Literal printing', 'Ability to emit escaped slashes (`\\/`) that become new rules at runtime', 'Ignoring whitespace', 'Empty deletion rules'], a: 1
    }),
    L('sl27', 'slashes', 3, 'Comparing /// with Semi-Thue Systems', 'Unlike Thue (which applies a fixed rule table non-deterministically), `///` consumes its rules left-to-right deterministically — yet can still simulate arbitrary rewriting by regenerating rules.', {
      k: 'choice', q: 'Is execution of a `///` program deterministic or non-deterministic?', opts: ['Non-deterministic (random match)', 'Strictly deterministic (leftmost match, left-to-right rule scan)', 'Depends on CPU core count', 'Probabilistic'], a: 1
    }),
    P('slP3', 'slashes', 3, 'Project: Self-Modifying Rule Synthesis', 'Complete the replacement so `T` expands into `/x/y/` and turns `Txxx` into `yyy`.', {
      k: 'blank', code: '/T/\\/x\\/___\\//Txxx', ans: [['y']], hint: 'The generated rule should replace x with y.'
    }),

    /* ===================== THUE (th4..th27, thP1..thP3) ===================== */
    L('th4', 'thue', 1, 'Anatomy of a Thue Program', 'Every Thue program has two sections separated by a standalone `::=` line: first the **rulebase** (lines of `lhs::=rhs`), then the **initial dataspace** string.', {
      k: 'blank', code: 'a::=b\n___\naaa', ans: [['::=']], hint: 'Standalone 3-character separator between rules and initial string.'
    }),
    L('th5', 'thue', 1, 'Axel Thue and Semi-Thue Systems (1914)', 'Named after Norwegian mathematician Axel Thue, a semi-Thue system rewrites substrings using unidirectional `lhs -> rhs` rules. Unlike symmetric Thue systems, rules cannot be applied backward unless you write the reverse rule.', {
      k: 'choice', q: 'In a Thue program with only the rule `ab::=c`, can `c` be rewritten back to `ab`?', opts: ['Yes, rules are bidirectional', 'No — semi-Thue rules apply strictly left-to-right (`lhs` to `rhs`)', 'Only on odd steps', 'Only at the end of the string'], a: 1
    }),
    L('th6', 'thue', 1, 'Tracing a Simple Rewrite', 'What is the final dataspace string when this Thue program halts?', {
      k: 'predict', code: 'oo::=u\n::=\nboook', ans: ['buok', 'bouk'], hint: 'Either the first "oo" or second "oo" becomes "u" (non-deterministic: buok or bouk!).'
    }),
    L('th7', 'thue', 1, 'Deleting Substrings with Empty RHS', 'Leaving the right-hand side blank (`x::=`) deletes every occurrence of `x` from the dataspace.', {
      k: 'predict', code: '0::=\n::=\n10101', ans: ['111'], hint: 'Removes all zeros, leaving 111.'
    }),
    L('th8', 'thue', 1, 'When Does a Thue Program Halt?', 'Thue halts as soon as NO rule\'s `lhs` appears as a substring anywhere in the current dataspace (a normal form / fixed point).', {
      k: 'choice', q: 'What causes a Thue program to terminate?', opts: ['Reaching an `end` keyword', 'No rule\'s left-hand side matches any substring of the dataspace', 'Running 100 steps', 'The dataspace becoming shorter than 2 characters'], a: 1
    }),
    L('th9', 'thue', 1, 'Fixing a Missing Separator', 'This Thue program fails to parse because the rulebase and initial dataspace are not separated by `::=`. Fix line 2.', {
      k: 'fix', code: 'hi::=bye\n---\nhi', line: 2, ans: ['::='], hint: 'Replace --- with the Thue section separator ::=.'
    }),
    P('thP1', 'thue', 1, 'Project: Unary Addition in Thue', 'Write the rule that merges `1+1` (or deletes `+`) so `11+111` halts as `11111`.', {
      k: 'blank', code: '___::=\n::=\n11+111', ans: [['+']], hint: 'Match and delete the + symbol.'
    }),
    L('th10', 'thue', 2, 'Non-Determinism: Multiple Matching Rules', 'When two or more rules match the current dataspace simultaneously, the Thue specification allows the interpreter to choose ANY matching rule at ANY matching position.', {
      k: 'choice', q: 'Given rules `x::=A` and `x::=B` with dataspace `x`, what is the guaranteed output?', opts: ['Always A (first rule wins)', 'Always B (last rule wins)', 'Either A or B — non-deterministic!', 'AB'], a: 2
    }),
    L('th11', 'thue', 2, 'Confluence (Church-Rosser Property)', 'A rewriting system is **confluent** if, no matter which order you apply matching rules, every path eventually reaches the EXACT same final string! For example, `ba::=ab` always sorts any `a`/`b` string to `a...ab...b`.', {
      k: 'predict', code: 'ba::=ab\n::=\nbaba', ans: ['aabb'], hint: 'Confluent bubble sort: every path ends at aabb.'
    }),
    L('th12', 'thue', 2, 'Non-Confluent Race Conditions', 'With rules `ab::=x` and `bc::=y` on dataspace `abc`, applying the first yields `xc` (halts), while applying the second yields `ay` (halts) — a classic non-confluent critical pair!', {
      k: 'choice', q: 'Why do `ab::=x` and `bc::=y` on `abc` fail confluence?', opts: ['They overlap on `b`, producing two different terminal strings (`xc` vs `ay`)', 'They loop infinitely', 'They require input', 'They have empty RHS'], a: 0
    }),
    L('th13', 'thue', 2, 'Infinite Non-Terminating Rewrites', 'Just like `///`, if a rule expands a string in a cycle (`a::=b` and `b::=a`, or `a::=aa`), the dataspace never reaches a normal form.', {
      k: 'choice', q: 'Which Thue rulebase is guaranteed to loop forever on dataspace `a`?', opts: ['a::=b and b::=c', 'a::=b and b::=a', 'a::=', 'b::=a'], a: 1
    }),
    L('th14', 'thue', 2, 'Empty LHS Is Forbidden', 'A rule with an empty left-hand side (`::=foo`) is invalid in Thue (in fact, `::=` by itself ends the rulebase!).', {
      k: 'choice', q: 'Why does Thue forbid rules with an empty left-hand side?', opts: ['`::=` is the section terminator, and an empty substring matches infinitely everywhere', 'Strings cannot grow in Thue', 'Rules must be 3 characters long', 'Only digits are allowed on LHS'], a: 0
    }),
    L('th15', 'thue', 2, 'Printing Output with `~`', 'A rule whose RHS starts with `~` (like `h::=~Hello!`) deletes `lhs` from the dataspace and prints everything after `~` to standard output.', {
      k: 'predict', code: 'greet::=~Hi there!\n::=\ngreet', ans: ['Hi there!'], hint: 'Deletes "greet" and prints "Hi there!".'
    }),
    L('th16', 'thue', 2, 'Printing a Newline with Empty `~`', 'In Thue, `lhs::=~` (with nothing after `~`) deletes `lhs` and outputs a newline character.', {
      k: 'blank', code: 'nl::=___\n::=\nnl', ans: [['~']], hint: 'Tilde with nothing after it prints a newline.'
    }),
    L('th17', 'thue', 2, 'Reading Standard Input with `:::`', 'A rule `lhs::=:::` replaces `lhs` in the dataspace with a line of text read from standard input.', {
      k: 'choice', q: 'What does the Thue rule `in::=:::` do when `in` is matched?', opts: ['Prints ":::" to stdout', 'Replaces `in` in the dataspace with a line read from stdin', 'Halts the program', 'Deletes the entire dataspace'], a: 1
    }),
    L('th18', 'thue', 2, 'Side Effects Consume LHS', 'Remember: `a::=~X` does NOT leave `X` in the dataspace — it prints `X` to stdout and replaces `a` with the empty string `""`!', {
      k: 'choice', q: 'After `a::=~hello` fires on dataspace `a`, what remains in the dataspace?', opts: ['"hello"', '"~hello"', 'Empty string ""', '"a"'], a: 2
    }),
    P('thP2', 'thue', 2, 'Project: Output Rule with Side Effect', 'Complete this Thue program so `hi` is deleted from the dataspace and prints `"Hello, Thue!"` to standard output.', {
      k: 'blank', code: 'hi::=___Hello, Thue!\n::=\nhi', ans: [['~']], hint: 'Prefix the RHS with ~ to print output.'
    }),
    L('th19', 'thue', 3, 'Simulating Determinism with a Single Cursor', 'To force deterministic execution in non-deterministic Thue, keep exactly ONE unique active marker (cursor) in the dataspace so at most ONE rule can match at any moment.', {
      k: 'choice', q: 'How do programmers make a Thue program strictly deterministic despite non-deterministic rule selection?', opts: ['Sort rules alphabetically', 'Maintain a single unique state/head marker so only one rule matches at each step', 'Use only 1-character rules', 'Add semicolons'], a: 1
    }),
    L('th20', 'thue', 3, 'Binary Incrementer: Carry Propagation', 'John Colagioia\'s classic Thue binary incrementer uses a carry marker `++` moving right-to-left: `0++::=1` (carry absorbed) and `1++::=++0` (carry propagates left!).', {
      k: 'predict', code: '0++::=1\n1++::=++0\n::=\n101++', ans: ['110'], hint: '101++ -> 10++0 -> 110 (binary 5 + 1 = 6!).'
    }),
    L('th21', 'thue', 3, 'Handling Overflow in a Binary Incrementer', 'What if the binary number is all `1`s (`_11++`, with `_` as left boundary)? Adding `_++::=_1` handles the carry out of the most significant bit!', {
      k: 'predict', code: '0++::=1\n1++::=++0\n_++::=_1\n::=\n_11++', ans: ['_100'], hint: '_11++ -> _1++0 -> _++00 -> _100 (binary 3 + 1 = 4).'
    }),
    L('th22', 'thue', 3, 'Simulating a Turing Machine Head', 'Encode a Turing machine tape as `_...<state><cell>..._`. Each transition `(state, read) -> (newState, write, dir)` becomes a single Thue rule matching `<state><cell>`!', {
      k: 'choice', q: 'In a Thue simulation of a Turing machine, how is the tape head\'s current state and position represented?', opts: ['As a special state symbol embedded directly inside the dataspace string next to the current tape cell', 'In a separate integer register', 'In the line number of the rule', 'In stdout'], a: 0
    }),
    L('th23', 'thue', 3, 'Fixing a Binary Incrementer Rule', 'Fix line 2 so `1++` propagates the carry to the left instead of turning into `10`.', {
      k: 'fix', code: '0++::=1\n1++::=10\n::=\n101++', line: 2, ans: ['1++::=++0'], hint: '1 + carry = 0 with carry moving left: ++0.'
    }),
    L('th24', 'thue', 3, 'Chomsky Type-0 Unrestricted Grammars', 'In Noam Chomsky\'s hierarchy, Type-0 (unrestricted) grammars allow arbitrary strings on both `lhs` and `rhs` — making them mathematically identical to semi-Thue systems and Turing machines.', {
      k: 'choice', q: 'Which level of the Chomsky hierarchy corresponds to semi-Thue systems (Thue)?', opts: ['Type-3 (Regular)', 'Type-2 (Context-Free)', 'Type-1 (Context-Sensitive)', 'Type-0 (Unrestricted / Recursively Enumerable)'], a: 3
    }),
    L('th25', 'thue', 3, 'The Undecidable Word Problem', 'In 1947, Emil Post and Andrey Markov independently proved that the **word problem for semi-Thue systems** — deciding whether string `A` can be rewritten into string `B` — is undecidable!', {
      k: 'choice', q: 'Why is the word problem ("can Thue program P rewrite string A into string B?") undecidable?', opts: ['Because strings can be too long for RAM', 'Because Thue can simulate any Turing machine, reducing the Halting Problem to the word problem', 'Because Thue uses `::=`', 'Because of ASCII encoding'], a: 1
    }),
    L('th26', 'thue', 3, 'Thue vs. Markov Algorithms', 'Andrey Markov\'s normal algorithms use the exact same `lhs -> rhs` string-rewriting rules, EXCEPT Markov algorithms are deterministic (always apply the FIRST matching rule at the LEFTMOST position) and support terminal (`.`) rules.', {
      k: 'choice', q: 'What is the main operational difference between a Markov algorithm and Thue?', opts: ['Markov algorithms are deterministic (first matching rule, leftmost match); Thue is non-deterministic', 'Markov algorithms are not Turing-complete', 'Thue cannot delete characters', 'Markov algorithms only work on numbers'], a: 0
    }),
    L('th27', 'thue', 3, 'Why Thue Is Called a "Matrioshka" Language', 'Thue sits at the intersection of formal language theory and esolangs: it is simultaneously a practical interpreter and a textbook-pure implementation of 1914 mathematical logic.', {
      k: 'choice', q: 'Which mathematical construct does Thue directly expose as a programming language?', opts: ['Lambda calculus', 'Semi-Thue string-rewriting systems', 'Relational algebra', 'Cellular automata'], a: 1
    }),
    P('thP3', 'thue', 3, 'Project: Complete a Binary Decrementer', 'Complete the borrow-propagation rule (`0--`) so `_100--` decrements to `_011` (`1--::=0` absorbs the borrow).', {
      k: 'blank', code: '1--::=0\n0--::=___\n::=\n_100--', ans: [['--1']], hint: '0 minus borrow becomes 1 with borrow propagating left: --1.'
    }),

    /* ===================== HQ9+ (hq4..hq27, hqP1..hqP3) ===================== */
    L('hq4', 'hq9', 1, 'The Four Commands of HQ9+', 'Cliff L. Biffle created HQ9+ in 2001 with exactly four commands: `H` ("Hello, world!"), `Q` (quine — prints own source), `9` ("99 Bottles of Beer"), and `+` (increments a hidden accumulator).', {
      k: 'choice', q: 'Which HQ9+ command prints the full lyrics to "99 Bottles of Beer on the Wall"?', opts: ['H', 'Q', '9', '+'], a: 2
    }),
    L('hq5', 'hq9', 1, 'Combining Multiple Commands', 'Commands execute strictly from left to right. Running `HH` prints `"Hello, world!"` twice!', {
      k: 'predict', code: 'HH (how many times is "Hello, world!" printed?)', ans: ['2'], hint: 'Each H prints "Hello, world!" once.'
    }),
    L('hq6', 'hq9', 1, 'What Is a Quine?', 'A **quine** (named after logician Willard Van Orman Quine) is a non-empty computer program that takes no input and outputs an exact copy of its own source code.', {
      k: 'choice', q: 'Which of the following is the ONLY true 1-character quine in HQ9+?', opts: ['H', 'Q', '9', '+'], a: 1
    }),
    L('hq7', 'hq9', 1, 'Why `QQ` Is NOT a Quine', 'Each `Q` prints the ENTIRE source code of the program. Therefore, `QQ` prints `QQ` TWICE (`QQ` followed by `QQ`), which does not equal its own source (`QQ`)!', {
      k: 'predict', code: 'QQ (what does it print, separated by newline?)', ans: ['QQ\nQQ', 'QQQQ'], hint: 'First Q prints "QQ", second Q prints "QQ".'
    }),
    L('hq8', 'hq9', 1, 'Tracing `HQ`', 'In `HQ`, `H` prints `"Hello, world!"` first, and then `Q` prints the full source code `"HQ"`.', {
      k: 'predict', code: 'HQ', ans: ['Hello, world!\nHQ', 'Hello, world!HQ'], hint: 'H prints Hello, world!, then Q prints the whole source "HQ".'
    }),
    L('hq9', 'hq9', 1, 'Kleene\'s Recursion Theorem & Real Quines', 'In real Turing-complete languages, writing a quine is a fun challenge guaranteed possible by Kleene\'s Recursion Theorem. HQ9+ satirizes quine benchmarks by hardcoding `Q` as a primitive.', {
      k: 'choice', q: 'Which theorem in computability theory guarantees that a quine exists in EVERY Turing-complete language?', opts: ['Pythagorean Theorem', 'Kleene\'s Recursion Theorem', 'Central Limit Theorem', 'CAP Theorem'], a: 1
    }),
    P('hqP1', 'hq9', 1, 'Project: Shortest Quine with Side Effect', 'Write the 1-character HQ9+ program that is a true quine.', {
      k: 'blank', code: '___', ans: [['Q', 'q']], hint: 'A single Q prints its own source "Q".'
    }),
    L('hq10', 'hq9', 2, 'Case Insensitivity of H and Q', 'Standard HQ9+ treats lowercase `h` and `q` identically to uppercase `H` and `Q` — EXCEPT `q` still prints the exact original source case!', {
      k: 'predict', code: 'q', ans: ['q'], hint: 'Lowercase q executes the Q command and prints the exact source "q".'
    }),
    L('hq11', 'hq9', 2, 'The Write-Only Accumulator (`+`)', '`+` increments an internal integer accumulator by 1. However, HQ9+ has NO command to print, read, or test the accumulator — making `+` completely unobservable!', {
      k: 'predict', code: '+++H+++', ans: ['Hello, world!'], hint: 'The six + commands increment the hidden accumulator silently; only H produces output.'
    }),
    L('hq12', 'hq9', 2, 'Source Preservation with `+` and `Q`', 'Even though `+` produces no output of its own, it IS part of the source code — so `Q` prints the `+` characters too!', {
      k: 'predict', code: '+Q+', ans: ['+Q+'], hint: 'First + is silent, Q prints the entire source "+Q+", second + is silent.'
    }),
    L('hq13', 'hq9', 2, 'Ignored Characters and Comments', 'Most HQ9+ interpreters ignore any character other than `H`, `Q`, `9`, and `+` (though `Q` still includes them when printing the source!).', {
      k: 'predict', code: 'hi! Q', ans: ['Hello, world!\nhi! Q', 'Hello, world!hi! Q'], hint: 'Watch out! The "h" in "hi!" executes H, then Q prints "hi! Q"!'
    }, { pitfall: 'Because `h` and `q` are case-insensitive commands, writing English words containing `h`, `q`, `9`, or `+` triggers those commands!' }),
    L('hq14', 'hq9', 2, 'Execution Order Is Strictly Sequential', 'HQ9+ has no jumps, loops, or functions — a program of `k` characters simply executes character `0`, `1`, ..., `k-1` in order and halts.', {
      k: 'choice', q: 'How many times does `Q` run in `Q+Q+Q`?', opts: ['1', '2', '3', '5'], a: 2
    }),
    L('hq15', 'hq9', 2, 'Why HQ9+ Cannot Compute 2 + 2', 'Despite having a `+` command, HQ9+ cannot output `4`, cannot accept input, and cannot branch. Its only possible outputs are concatenations of `"Hello, world!"`, its own source, and `"99 Bottles of Beer"`.', {
      k: 'choice', q: 'Can you write an HQ9+ program that prints `"4"` without `"4"` already appearing in its source code?', opts: ['Yes, using ++++', 'Yes, using 9', 'No — the accumulator cannot be printed and neither H nor 9 prints just "4"', 'Yes, using H+++'], a: 2
    }),
    L('hq16', 'hq9', 2, 'Formal Proof: HQ9+ Is Not Turing-Complete', 'Every HQ9+ program of length `n` executes in `O(n)` steps and always halts. A Turing-complete language must be able to express non-terminating computations (infinite loops) and arbitrary computable functions.', {
      k: 'choice', q: 'Which property immediately proves HQ9+ is NOT Turing-complete?', opts: ['It only has 4 commands', 'Every HQ9+ program halts in linear time with no input, loops, or branching', 'It prints 99 Bottles of Beer', 'It is case-insensitive'], a: 1
    }),
    L('hq17', 'hq9', 2, 'Comparing HQ9+ and Deadfish', 'Both HQ9+ and Deadfish are non-Turing-complete and always halt in `O(n)` steps — yet Deadfish can at least print arbitrary decimal integers (`o`), whereas HQ9+ cannot even inspect its own accumulator!', {
      k: 'choice', q: 'What can Deadfish do that HQ9+ cannot?', opts: ['Print "Hello, world!"', 'Compute and print arbitrary target integers (except 256) from its accumulator', 'Print its own source code in 1 byte', 'Run infinite loops'], a: 1
    }),
    L('hq18', 'hq9', 2, 'Fixing a Broken Quine Attempt', 'This program was meant to be a true quine (printing its exact source once), but prints twice. Fix line 1.', {
      k: 'fix', code: 'QQ', line: 1, ans: ['Q'], hint: 'A single Q prints "Q" once, matching its own source.'
    }),
    P('hqP2', 'hq9', 2, 'Project: Predict Output of `++H+Q`', 'Trace all 5 characters and predict the output (lines separated by newline).', {
      k: 'predict', code: '++H+Q', ans: ['Hello, world!\n++H+Q', 'Hello, world!++H+Q'], hint: 'The + commands are silent; H prints "Hello, world!", then Q prints "++H+Q".'
    }),
    L('hq19', 'hq9', 3, 'HQ9++: Object-Oriented Satire', 'David Morgan-Mar extended HQ9+ into **HQ9++**, adding `++` which increments the accumulator by 2 AND instantiates a generic object of a new subclass — which, in true HQ9+ spirit, can never be accessed!', {
      k: 'choice', q: 'What does `++` do in David Morgan-Mar\'s HQ9++?', opts: ['Prints the accumulator', 'Increments the accumulator twice and instantiates an inaccessible object', 'Starts a loop', 'Makes HQ9++ Turing-complete'], a: 1
    }),
    L('hq20', 'hq9', 3, 'HQ9+B: Adding Brainfuck for Turing Completeness', '**HQ9+B** merges HQ9+ with Brainfuck\'s tape commands (`> < + - . , [ ]`), keeping `H`, `Q`, `9` as shortcuts while actually achieving Turing completeness!', {
      k: 'choice', q: 'Why IS HQ9+B Turing-complete whereas HQ9+ and HQ9++ are not?', opts: ['HQ9+B includes Brainfuck\'s tape, conditional loops `[ ]`, and I/O', 'HQ9+B has more letters', 'HQ9+B prints 100 bottles', 'HQ9+B is compiled to C'], a: 0
    }),
    L('hq21', 'hq9', 3, 'Joke Languages vs. Turing Tarpits', 'In esolang taxonomy, a **Turing tarpit** (like Brainfuck or `///`) is painful to use yet Turing-complete. A **joke language** (like HQ9+) is intentionally useless as a general computing model.', {
      k: 'choice', q: 'Which pair correctly classifies Brainfuck and HQ9+?', opts: ['Both are joke languages', 'Brainfuck is a Turing tarpit; HQ9+ is a joke language', 'HQ9+ is a Turing tarpit; Brainfuck is a joke language', 'Both are non-Turing-complete'], a: 1
    }),
    L('hq22', 'hq9', 3, 'The 99 Bottles Grammar Edge Cases', 'Implementing `9` cleanly requires handling three English grammar edge cases: `2 bottles -> 1 bottle` (singular), `1 bottle -> no more bottles`, and the final verse (`Go to the store and buy some more, 99 bottles...`).', {
      k: 'choice', q: 'In the lyrics printed by `9`, what is the grammatical form when 1 bottle remains?', opts: ['"1 bottles of beer"', '"1 bottle of beer" (singular)', '"01 bottles of beer"', '"a bottle of beer"'], a: 1
    }),
    L('hq23', 'hq9', 3, 'CHIQRSX9+ and Other Extensions', 'Other humorous extensions add `C` (cat — echo stdin), `I` (interpret stdin as the same language), `R` (ROT13), and `S` (sort lines), turning the joke into a mini Unix toolkit.', {
      k: 'choice', q: 'In the joke extension CHIQRSX9+, what does the `C` command typically stand for?', opts: ['Compile', 'Cat (copy stdin to stdout)', 'Clear screen', 'Create class'], a: 1
    }),
    L('hq24', 'hq9', 3, 'Preserving Raw Source for `Q` in an Interpreter', 'A classic bug when implementing HQ9+ is doing `src = src.toUpperCase()` before the loop — which breaks `q` by printing `"Q"` instead of `"q"`! Always uppercase only the individual character `ch`, never `src`.', {
      k: 'fix', code: 'src = src.toUpperCase();\nfor (const ch of src) {\n  if (ch === "Q") out.push(src);\n}', line: 1, ans: ['const raw = src;'], hint: 'Keep the original source unmodified (or uppercase ch inside the loop) so Q prints exact original case.'
    }),
    L('hq25', 'hq9', 3, 'Memory Complexity of an HQ9+ Interpreter', 'An HQ9+ interpreter needs `O(|src|)` memory to hold the source string (for `Q`) and `O(1)` memory for the accumulator — plus output streaming.', {
      k: 'choice', q: 'Why must an HQ9+ interpreter store the entire input program in memory rather than streaming it 1 character at a time?', opts: ['To support the `Q` command, which prints the full source code', 'To support `+`', 'To support `H`', 'To support `9`'], a: 0
    }),
    L('hq26', 'hq9', 3, 'Writing a 99-Bottles Helper Function', 'Complete the pluralization expression for `n` bottles in JavaScript.', {
      k: 'blank', code: 'const b = n => n === 1 ? "1 bottle" : `${n} ___`;', ans: [['bottles']], hint: 'Plural word for 0 or 2+ bottles.'
    }),
    L('hq27', 'hq9', 3, 'Pedagogical Value of HQ9+', 'Though written as a joke, HQ9+ is frequently taught in Theory of Computation courses to show students why syntax sugar and built-in library commands cannot substitute for control flow and memory.', {
      k: 'choice', q: 'What core CS theory lesson does HQ9+ demonstrate?', opts: ['Powerful built-in commands (`H`, `Q`, `9`) do not confer Turing completeness without branching and unbounded state', 'Shorter languages are always more powerful', 'Every language with `+` can do arithmetic', 'Quines require at least 100 bytes'], a: 0
    }),
    P('hqP3', 'hq9', 3, 'Project: Complete an HQ9+ Interpreter Loop', 'Fill in the missing branch for the `Q` command so it preserves exact source case.', {
      k: 'blank', code: 'let acc = 0, out = [];\nfor (const ch of src) {\n  const u = ch.toUpperCase();\n  if (u === "H") out.push("Hello, world!");\n  else if (u === "Q") out.push(___);\n  else if (u === "9") out.push(bottles99());\n  else if (u === "+") acc++;\n}', ans: [['src']], hint: 'Push the original unmodified source string.'
    })
  ];

  const PACK = { meta, units, lessons };
  if (typeof globalThis !== 'undefined') {
    (globalThis._CL_PACKS = globalThis._CL_PACKS || []).push(PACK);
    if (typeof CodeLessons !== 'undefined' && CodeLessons.registerPack) CodeLessons.registerPack(PACK);
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = PACK;
})();
