// College-course pack: Systems & Low-Level Track (Rust, Go, Assembly x86, Binary & Hex, HolyC)
// Every course progresses from Beginner (1) -> Intermediate (2) -> Advanced (3) with unit lecture guides,
// syntax cheat sheets, mini projects, boss challenges, and free/open-source textbook references.
(() => {
  const L = (id, lang, lv, t, teach, ex, extra) => Object.assign({ id, lang, lv, t, teach, ex }, extra || {});
  const P = (id, lang, lv, t, teach, ex, extra) => Object.assign(L(id, lang, lv, t, teach, ex, extra), { proj: 1 });

  const meta = {
    rust: {
      code: 'CS 320',
      track: 'Systems & Low-Level',
      hours: '35–45 hrs',
      prereq: 'Basic programming in any language (C or Python helpful)',
      summary: 'A complete systems programming course in Rust: ownership, borrowing, lifetimes, algebraic data types, traits, zero-cost abstractions, fearless concurrency, and memory-safe security engineering.',
      outcomes: [
        'Write idiomatic, memory-safe Rust without a garbage collector',
        'Reason about ownership, moves, borrows, slices, and explicit lifetimes',
        'Model domains cleanly with structs, enums, Option, Result, and pattern matching',
        'Build generic APIs with traits, iterators, and smart pointers (Box, Rc, Arc)',
        'Write race-free concurrent programs using threads, channels, and Mutex'
      ],
      resources: [
        { name: 'The Rust Programming Language ("The Book")', kind: 'Free Official Book (MIT/Apache)', url: 'https://doc.rust-lang.org/book/' },
        { name: 'Rust by Example', kind: 'Open-Source Interactive Guide', url: 'https://doc.rust-lang.org/rust-by-example/' },
        { name: 'Rustlings Exercises', kind: 'Open-Source Practice Suite', url: 'https://github.com/rust-lang/rustlings' },
        { name: 'The Rustonomicon (Unsafe Rust)', kind: 'Free Advanced Reference', url: 'https://doc.rust-lang.org/nomicon/' }
      ]
    },
    go: {
      code: 'CS 260',
      track: 'Systems & Low-Level',
      hours: '30–40 hrs',
      prereq: 'Basic programming fundamentals',
      summary: 'A full university course in Go: clean syntax, slices and maps, composition over inheritance, explicit error handling, CSP concurrency with goroutines and channels, and production HTTP/CLI tooling.',
      outcomes: [
        'Write clean, idiomatic Go modules using gofmt, go test, and the standard library',
        'Master slices, backing arrays, maps, structs, pointers, and value vs. pointer receivers',
        'Design decoupled software with implicit interfaces and explicit error wrapping',
        'Build concurrent pipelines with goroutines, channels, select, context, and sync primitives',
        'Create production-ready HTTP services and command-line security tools'
      ],
      resources: [
        { name: 'A Tour of Go', kind: 'Official Free Interactive Course', url: 'https://go.dev/tour/' },
        { name: 'Effective Go', kind: 'Official Style & Architecture Guide', url: 'https://go.dev/doc/effective_go' },
        { name: 'Go by Example', kind: 'Open-Source Annotated Examples', url: 'https://gobyexample.com/' },
        { name: 'Learn Go with Tests', kind: 'Free Open-Source TDD Book', url: 'https://quii.gitbook.io/learn-go-with-tests/' }
      ]
    },
    asm: {
      code: 'CS 250',
      track: 'Systems & Low-Level',
      hours: '30–40 hrs',
      prereq: 'Binary & Hex (CS 150) and basic C pointers recommended',
      summary: 'Computer organization and x86/x86-64 assembly from the ground up: CPU registers, flags, memory addressing, the call stack, calling conventions, syscalls, and reading disassembly for reverse engineering.',
      outcomes: [
        'Trace x86 instructions across general-purpose registers, EIP/RIP, and EFLAGS',
        'Understand stack frames, push/pop, call/ret, and cdecl vs. System V AMD64 calling conventions',
        'Read compiler-generated loops, branches, and pointer arithmetic in disassembly',
        'Recognize common reverse-engineering idioms (xor reg,reg, lea arithmetic, prologue/epilogue)',
        'Analyze basic shellcode and Linux/Windows syscall boundaries'
      ],
      resources: [
        { name: 'PC Assembly Language (Paul Carter)', kind: 'Free University Textbook', url: 'https://pacman128.github.io/pcasm/' },
        { name: 'x86-64 Assembly Language Programming with Ubuntu (Ed Jorgensen)', kind: 'Free Open Textbook', url: 'https://www.egr.unlv.edu/~ed/assembly64.pdf' },
        { name: 'Compiler Explorer (Godbolt)', kind: 'Open-Source Live Disassembler', url: 'https://godbolt.org/' },
        { name: 'Intel 64 and IA-32 Software Developer Manuals', kind: 'Official Free Reference', url: 'https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html' }
      ]
    },
    binary: {
      code: 'CS 150',
      track: 'Systems & Low-Level',
      hours: '15–25 hrs',
      prereq: 'None — ideal first foundation for systems and cybersecurity',
      summary: 'How computers actually represent every number, character, image, instruction, and network packet in bits: base conversion, two\'s complement, bitwise algebra, ASCII/UTF-8, IEEE 754 floats, and endianness.',
      outcomes: [
        'Convert fluently between binary, octal, decimal, and hexadecimal',
        'Perform binary addition, detect overflow, and decode two\'s complement signed integers',
        'Apply AND, OR, XOR, NOT, bitmasks, and shifts for flags, permissions, and crypto',
        'Decode ASCII, UTF-8 byte sequences, RGB hex colors, and IEEE 754 floating-point bits',
        'Read real hex dumps, magic bytes, and little-endian vs. big-endian network packets'
      ],
      resources: [
        { name: 'From Nand to Tetris (Part I)', kind: 'Free University Course', url: 'https://www.nand2tetris.org/' },
        { name: 'MIT 6.004 Computation Structures', kind: 'Free MIT OpenCourseWare', url: 'https://ocw.mit.edu/courses/6-004-computation-structures-spring-2017/' },
        { name: 'The Art of Assembly — Data Representation', kind: 'Free Online Chapter', url: 'https://www.plantation-productions.com/Webster/' }
      ]
    },
    holyc: {
      code: 'CS 295',
      track: 'Systems & Low-Level',
      hours: '12–18 hrs',
      prereq: 'Basic C syntax helpful',
      summary: 'A deep dive into Terry Davis\'s HolyC language and TempleOS: JIT-compiled C dialect, string statements, fixed-width types, chained comparisons, ring-0 execution, and 64-bit OS internals.',
      outcomes: [
        'Read and write HolyC using its exact type system (I64, U8, F64, U0)',
        'Understand HolyC\'s unique idioms: string statements, optional parentheses, and range comparisons',
        'Use HolyC classes, pointers, switch ranges, and default arguments',
        'Grasp how TempleOS runs JIT-compiled HolyC directly in x86-64 Ring 0'
      ],
      resources: [
        { name: 'TempleOS Official Documentation Mirror', kind: 'Public Domain Reference', url: 'https://templeos.holyc.xyz/' },
        { name: 'HolyC Language Specification', kind: 'Public Domain Docs', url: 'https://holyc-lang.com/docs/intro' }
      ]
    }
  };

  const units = {
    rust: [
      ['Foundations, Types & Expressions', 'println!; let and mut; shadowing; scalar types; tuples; expressions vs statements; Cargo', 'r1 r2 r7 r8 r9 r10', {
        overview: 'Rust is statically typed, compiled with LLVM, and immutable by default. Almost everything in Rust is an expression that evaluates to a value — including blocks, if/else, and match.',
        syntax: 'let x: i32 = 5;\nlet mut count = 0;\ncount += 1;\nfn add(a: i32, b: i32) -> i32 { a + b } // no semicolon = return value',
        pitfalls: 'Putting a semicolon after the last expression in a function turns it into a statement returning () (unit), causing a type mismatch error.'
      }],
      ['Control Flow & Functions', 'if as expression; loop/while/for; ranges; functions; statements vs expressions', 'r11 r12 r13 r14 r15 rP1', {
        overview: 'Rust loops include infinite `loop` (which can `break value;` to return a result), `while`, and `for x in a..b` (exclusive) or `a..=b` (inclusive). Conditions in `if` must be strict `bool` — integers are never truthy.',
        syntax: 'let label = if n % 2 == 0 { "even" } else { "odd" };\nfor i in 1..=5 { println!("{}", i); }',
        pitfalls: 'Both branches of an `if` expression must return the exact same type, and Rust never auto-converts `1` to `true`.'
      }],
      ['Ownership, Moves & Borrowing', 'ownership rules; move semantics; Copy vs Clone; shared &T and mutable &mut T references; slices', 'r4 r16 r17 r18 r19 r20', {
        overview: 'Every value in Rust has a single owner. Assigning a heap value like `String` or `Vec` moves ownership instead of shallow-copying. Borrowing (`&T` or `&mut T`) lets you use data without taking ownership, enforced at compile time: either many `&T` OR one `&mut T`, never both simultaneously.',
        syntax: 'let s1 = String::from("hi");\nlet len = calc(&s1); // immutable borrow\nlet slice: &str = &s1[0..2];',
        pitfalls: 'Using a `String` after moving it into another variable or function is a compile-time error (`borrow of moved value`). Borrow with `&` or explicitly `.clone()`.'
      }],
      ['Structs, Enums & Pattern Matching', 'struct definitions; impl methods; associated functions; enums with data; match exhaustiveness; if let', 'r21 r22 r23 r24 r25 rP2', {
        overview: 'Rust replaces class inheritance with structs (product types) and enums (sum types / tagged unions). `match` is exhaustive: the compiler guarantees you handled every possible variant.',
        syntax: 'enum Msg { Quit, Move { x: i32, y: i32 }, Text(String) }\nimpl Msg {\n    fn is_quit(&self) -> bool { matches!(self, Msg::Quit) }\n}',
        pitfalls: 'Forgetting a variant in `match` refuses to compile. Use `_ => ...` only when you intentionally want a catch-all.'
      }],
      ['Collections, Strings & Iterators', 'Vec<T>; String vs &str; HashMap; iterators; map/filter/fold/collect; zero-cost abstractions', 'r3 r26 r27 r28 r29', {
        overview: 'Heap collections (`Vec<T>`, `String`, `HashMap<K, V>`) grow dynamically and free their memory automatically when dropped. Rust iterators are lazy and compile down to tight machine loops with zero heap overhead.',
        syntax: 'let sum: i32 = (1..=5).filter(|x| x % 2 == 1).map(|x| x * x).sum();\nlet mut map = HashMap::new();\n*map.entry("a").or_insert(0) += 1;',
        pitfalls: 'You cannot index a Rust `String` with `s[0]` because UTF-8 characters vary in byte length; iterate with `.chars()` or `.bytes()` instead.'
      }],
      ['Error Handling, Traits & Generics', 'Option<T>; Result<T, E>; ? operator; generics; trait bounds; lifetimes', 'r5 r6 r30 r31 r32', {
        overview: 'Rust has no `null` and no exceptions. Recoverable errors use `Result<T, E>` and optional values use `Option<T>`. Traits define shared behavior (like interfaces/typeclasses) and enable both static dispatch (`impl Trait` / `<T: Trait>`) and dynamic dispatch (`&dyn Trait`).',
        syntax: 'fn first_word<\'a>(s: &\'a str) -> &\'a str { s.split(\' \').next().unwrap_or("") }\ntrait Summary { fn summarize(&self) -> String; }',
        pitfalls: 'Overusing `.unwrap()` in production code causes panics; propagate errors cleanly with `?` or handle them with `match` / `unwrap_or`.'
      }],
      ['Smart Pointers, Concurrency & Safety', 'Box<T>; Rc<T> vs Arc<T>; threads and move closures; mpsc channels; Mutex<T>; unsafe Rust', 'r33 r34 r35 rP3', {
        overview: 'Rust\'s ownership rules extend to concurrency: `Send` and `Sync` traits prevent data races at compile time. `Arc<Mutex<T>>` shares mutable state safely across threads, while `unsafe` isolates raw-pointer FFI or low-level invariants into tiny audited blocks.',
        syntax: 'let data = Arc::new(Mutex::new(0));\nlet d2 = Arc::clone(&data);\nlet h = std::thread::spawn(move || { *d2.lock().unwrap() += 1; });\nh.join().unwrap();',
        pitfalls: '`Rc<T>` is not thread-safe (not `Send`); use `Arc<T>` across threads. `unsafe` does NOT turn off the borrow checker — it only unlocks 5 specific superpowers.'
      }]
    ],
    go: [
      ['Foundations, Packages & Variables', 'package main; fmt.Println; := short declarations; zero values; constants; basic types', 'g1 g2 g7 g8 g9 g10', {
        overview: 'Go was designed at Google for clarity, fast compilation, and large-scale systems. Every declared variable has a deterministic zero value (0, "", false, nil), and unused variables or imports are compile errors.',
        syntax: 'package main\nimport "fmt"\nfunc main() {\n    name := "Go"\n    var count int // zero value is 0\n    fmt.Printf("%s %d\\n", name, count)\n}',
        pitfalls: 'Short variable declaration `:=` only works inside functions, never at package level (use `var` there).'
      }],
      ['Control Flow & Functions', 'for (the only loop); if with init statement; switch without fallthrough; multiple returns; variadic funcs', 'g11 g12 g13 g14 g15 r_go_skip', {
        overview: 'Go keeps keywords minimal: `for` handles C-style loops, while loops, infinite loops, and `range` iteration. `switch` does NOT fall through by default. Functions commonly return `(value, error)`.',
        syntax: 'if v, err := parse(s); err == nil {\n    fmt.Println(v)\n}\nfunc swap(a, b int) (int, int) { return b, a }',
        pitfalls: 'Go has no `while` keyword — write `for cond { ... }`. And opening braces `{` must be on the same line due to automatic semicolon insertion.'
      }],
      ['Arrays, Slices & Maps', 'fixed arrays; slices (ptr/len/cap); append; make; maps; comma-ok idiom; range', 'g3 g4 g16 g17 g18 gP1', {
        overview: 'Slices are lightweight headers (pointer, length, capacity) over an underlying array. Maps are built-in hash tables; reading a missing key returns the zero value unless you check the second boolean (`v, ok := m[k]`).',
        syntax: 'nums := []int{1, 2, 3}\nnums = append(nums, 4)\nm := make(map[string]int)\nv, ok := m["key"]',
        pitfalls: 'Writing to a `nil` map (`var m map[string]int; m["a"] = 1`) panics at runtime! Always initialize with `make` or a literal `{}`.'
      }],
      ['Structs, Pointers & Interfaces', 'struct types; pointer receivers vs value receivers; embedding; implicit interfaces; empty interface any', 'g19 g20 g21 g22 g23 gP2', {
        overview: 'Go has no classes or inheritance. You attach methods to structs, compose types via embedding, and satisfy interfaces *implicitly* — if a type implements the methods, it implements the interface automatically.',
        syntax: 'type Reader interface { Read(p []byte) (int, error) }\nfunc (u *User) Rename(n string) { u.Name = n }',
        pitfalls: 'A value receiver `(u User)` mutates a *copy* of the struct, not the original. Use a pointer receiver `(u *User)` to modify fields.'
      }],
      ['Errors, Defer, Panic & Packages', 'error interface; errors.Is/As; fmt.Errorf %w; defer LIFO order; panic/recover; exported capitalization', 'g6 g24 g25 g26 g27', {
        overview: 'Go treats errors as ordinary values rather than exceptions. Capitalized identifiers are exported outside a package; lowercase ones are package-private. `defer` schedules cleanup in LIFO order when the surrounding function returns.',
        syntax: 'f, err := os.Open(path)\nif err != nil { return fmt.Errorf("open %s: %w", path, err) }\ndefer f.Close()',
        pitfalls: '`defer` evaluates its arguments immediately when the `defer` statement runs, even though the call executes when the function exits.'
      }],
      ['Concurrency: Goroutines & Channels', 'go keyword; unbuffered vs buffered channels; close and range; select; sync.WaitGroup; Mutex', 'g5 g28 g29 g30 g31', {
        overview: 'Go\'s concurrency motto is "Do not communicate by sharing memory; instead, share memory by communicating." Goroutines are lightweight multiplexed threads (~2KB stack), and channels synchronize them safely.',
        syntax: 'ch := make(chan int, 1)\ngo func() { ch <- 42 }()\nval := <-ch',
        pitfalls: 'Sending on an unbuffered channel with no receiver deadlocks. Never send on a closed channel (it panics); only the sender should close.'
      }],
      ['Testing, HTTP & Systems Tooling', 'testing.T table-driven tests; net/http handlers; encoding/json struct tags; context.Context', 'g32 g33 g34 gP3', {
        overview: 'Go\'s standard library includes production-grade HTTP servers, JSON marshaling, cryptography, and a built-in test runner (`go test ./...`). Struct tags like `` `json:"user_id"` `` control serialization.',
        syntax: 'type Item struct {\n    ID int `json:"id"`\n}\nfunc handler(w http.ResponseWriter, r *http.Request) { fmt.Fprintln(w, "ok") }',
        pitfalls: 'Unexported (lowercase) struct fields are silently ignored by `encoding/json`!'
      }]
    ],
    asm: [
      ['CPU Architecture & Registers', 'x86 registers (EAX/RAX..ESP/RSP); mov; register sizes (AL/AX/EAX/RAX); immediate vs register operands', 'as1 as2 as8 as9 as10', {
        overview: 'The CPU executes instructions sequentially from memory using the instruction pointer (EIP/RIP), operating directly on ultra-fast on-chip registers (`EAX`, `EBX`, `ECX`, `EDX`, `ESI`, `EDI`, `ESP`, `EBP`).',
        syntax: 'mov eax, 42      ; Intel syntax: dest, src\nadd eax, ebx     ; eax = eax + ebx\nsub ecx, 1       ; ecx = ecx - 1',
        pitfalls: 'Intel syntax is `dest, src` (`mov eax, 5`), while AT&T syntax (used by GNU `as`) reverses it to `src, dest` (`movl $5, %eax`). Know which syntax your disassembler uses!'
      }],
      ['Arithmetic, Flags & Bitwise Logic', 'add/sub/inc/dec; mul/imul; xor/and/or/not; shifts shl/shr; EFLAGS (ZF, SF, CF, OF)', 'as3 as4 as11 as12 as13', {
        overview: 'Arithmetic and logic instructions update the CPU\'s `EFLAGS` register: Zero Flag (`ZF`), Sign Flag (`SF`), Carry Flag (`CF`), and Overflow Flag (`OF`). Compilers use `xor eax, eax` to zero a register in 2 bytes instead of 5.',
        syntax: 'xor eax, eax     ; eax = 0, sets ZF=1\nshl eax, 3       ; eax = eax * 8\ntest eax, eax    ; sets ZF=1 if eax == 0 without changing eax',
        pitfalls: '`shr` shifts unsigned (fills left with 0), while `sar` shifts signed (preserves the sign bit). Using the wrong one corrupts negative numbers.'
      }],
      ['Control Flow, Comparisons & Loops', 'cmp; test; jmp; je/jne/jg/jl/ja/jb; loop construction; branch tables', 'as5 as14 as15 as16 asP1', {
        overview: 'There is no `if` or `while` in machine code — only `cmp` / `test` followed by conditional jumps (`je`, `jne`, `jg`, `jl` for signed; `ja`, `jb` for unsigned).',
        syntax: 'cmp eax, 10\njge done         ; jump if signed eax >= 10\ninc eax\njmp loop_start',
        pitfalls: 'Signed jumps (`jg`/`jl`) check SF/OF, while unsigned jumps (`ja`/`jb` = above/below) check CF. Confusing them causes classic security bugs!'
      }],
      ['The Stack & Calling Conventions', 'ESP/RSP and EBP/RBP; push and pop; call and ret; stack frames; cdecl vs System V AMD64', 'as6 as7 as17 as18 as19', {
        overview: 'The x86 stack grows *downward* toward lower memory addresses. `call fn` pushes the return address onto the stack and jumps to `fn`; `ret` pops it back into EIP/RIP. Return values go in `EAX`/`RAX`.',
        syntax: 'push ebp\nmov ebp, esp     ; prologue\nsub esp, 16      ; allocate 16 bytes of locals\n...\nmov esp, ebp\npop ebp\nret',
        pitfalls: 'Every `push` must be balanced by a `pop` (or stack adjustment) before `ret`, otherwise `ret` jumps to garbage data and crashes (or enables ROP exploits!).'
      }],
      ['Memory Addressing, LEA & Syscalls', 'square-bracket dereferencing; [base + index*scale + disp]; lea vs mov; Linux int 0x80 / syscall', 'as20 as21 as22 as23 asP2', {
        overview: 'Square brackets `[ebx + 4]` read or write memory at that address. `lea` (Load Effective Address) computes the address arithmetic *without* touching memory — compilers love it for fast `a + b*4 + c` math.',
        syntax: 'mov eax, [ebx+4]        ; load 32-bit int from memory\nlea eax, [ebx + ecx*4]  ; eax = ebx + ecx*4 (no memory read!)\nsyscall                 ; x86-64 Linux kernel call (number in RAX)',
        pitfalls: '`mov eax, [ebx]` reads memory; `lea eax, [ebx]` copies the address itself. Mixing them up causes immediate segfaults.'
      }],
      ['Reverse Engineering & Security', 'reading compiler output; NOP sleds; buffer overflows on stack; PIE/ASLR; anti-analysis patterns', 'as24 as25 as26 as27 asP3', {
        overview: 'Reverse engineers read disassembly to understand binaries without source code. Recognizing function prologues, local variable offsets (`[ebp-8]`), argument offsets (`[ebp+8]`), and standard idioms lets you reconstruct C logic rapidly.',
        syntax: '90               nop             ; 1-byte do-nothing instruction\n31 c0            xor eax, eax    ; null-free zeroing (shellcode idiom)\ncc               int3            ; software debugger breakpoint',
        pitfalls: 'In shellcode, raw `0x00` bytes terminate C strings (`strcpy`). That is why shellcode avoids `mov eax, 0` (contains nulls) and uses `xor eax, eax` instead.'
      }]
    ],
    binary: [
      ['Bits, Bytes & Positional Binary', 'bits and powers of 2; nibbles and bytes; 0..255 range; KB vs KiB', 'bn1 bn2 bn3 bn13 bn14', {
        overview: 'Every digit in base-2 (a bit) represents a power of 2 from right to left: 1, 2, 4, 8, 16, 32, 64, 128. Eight bits form a byte (0 to 255, or 256 distinct values).',
        syntax: 'Bit positions:  128  64  32  16   8   4   2   1\n0b00101010   =    0 + 0 +32 + 0 + 8 + 0 + 2 + 0 = 42',
        pitfalls: 'N bits hold 2^N distinct values, so the maximum unsigned value is (2^N) - 1 (e.g., 8 bits max out at 255, not 256).'
      }],
      ['Hexadecimal, Octal & Base Conversion', 'decimal to binary; hex digits 0-F; 4 bits = 1 hex digit; octal Unix permissions', 'bn4 bn5 bn15 bn16 bnP1', {
        overview: 'Hexadecimal (base 16) is compact shorthand for binary because 16 = 2^4: every hex digit maps cleanly to exactly 4 bits (a nibble). Octal (base 8) maps 1 digit to 3 bits — the exact reason Unix `chmod 755` works!',
        syntax: '0xA = 10 = 1010  |  0xF = 15 = 1111  |  0xFF = 255 = 11111111\nchmod 755 => 111 101 101 (rwx r-x r-x)',
        pitfalls: 'Always group binary into 4-bit chunks from the RIGHT when converting to hex (`10110` -> `0001 0110` -> `0x16`).'
      }],
      ['Binary Arithmetic & Two\'s Complement', 'binary addition and carry; unsigned overflow; two\'s complement negative numbers; sign extension', 'bn6 bn7 bn11 bn17 bn18', {
        overview: 'Computers represent negative integers using two\'s complement: invert all bits and add 1. This allows the exact same hardware adder circuit to add both positive and negative numbers seamlessly.',
        syntax: '8-bit signed range: -128 (0x80) to +127 (0x7F)\n-1 in 8-bit two\'s complement = 11111111 (0xFF)\nTo negate: flip bits + 1',
        pitfalls: 'In 8-bit signed math, `127 + 1` wraps around to `-128` (signed integer overflow) — a major source of real-world vulnerabilities.'
      }],
      ['Bitwise Algebra, Masks & Shifts', 'AND, OR, XOR, NOT; bitmasks; setting/clearing/toggling bits; left/right shifts; XOR swap & crypto', 'bn8 bn9 bn10 bn19 bn20 bnP2', {
        overview: 'Bitwise operators work on every bit in parallel. AND extracts/clears bits, OR sets bits, XOR toggles bits (and is its own inverse: `(A ^ K) ^ K == A`), left-shift multiplies by 2^n, right-shift divides by 2^n.',
        syntax: 'Set bit k:    x |= (1 << k)\nClear bit k:  x &= ~(1 << k)\nToggle bit k: x ^= (1 << k)\nTest bit k:   (x & (1 << k)) != 0',
        pitfalls: 'Don\'t confuse bitwise `&` / `|` with logical `&&` / `||`. `5 & 2` is `0`, while `5 && 2` is `true`.'
      }],
      ['Text Encodings: ASCII & UTF-8', 'ASCII table (0x20..0x7E); uppercase/lowercase bit 5 trick; UTF-8 variable-length encoding; Base64', 'bn12 bn21 bn22 bn23', {
        overview: 'ASCII assigns 7-bit codes to English letters, digits (`\'0\'` = 48 = 0x30, `\'A\'` = 65 = 0x41, `\'a\'` = 97 = 0x61), and control codes. UTF-8 is backwards-compatible with ASCII (0xxxxxxx) and encodes all Unicode characters in 1 to 4 bytes.',
        syntax: '\'A\' = 65 (0x41 = 01000001)\n\'a\' = 97 (0x61 = 01100001)  // differs by bit 5 (32 = 0x20)!',
        pitfalls: 'ASCII digits `\'0\'`..`\'9\'` are values 48..57, NOT 0..9. Subtract `\'0\'` (48) to convert a digit character to its integer value.'
      }],
      ['Floats, Endianness & Hex Dumps', 'IEEE 754 sign/exponent/mantissa; 0.1 + 0.2 quirk; little-endian vs big-endian; file magic bytes; hex dumps', 'bn24 bn25 bn26 bn27 bnP3', {
        overview: 'Floating-point numbers follow IEEE 754 (sign bit, biased exponent, fraction). Multi-byte integers are stored least-significant byte first on x86 (little-endian), while network protocols use big-endian ("network byte order").',
        syntax: '0x12345678 in memory:\n  Big-endian:    12 34 56 78\n  Little-endian: 78 56 34 12\nMagic bytes: ELF = 7F 45 4C 46 | PNG = 89 50 4E 47 | ZIP = 50 4B 03 04',
        pitfalls: 'Because 0.1 has no exact finite binary representation (like 1/3 in base 10), never compare floats with `==` for money — use integer cents!'
      }]
    ],
    holyc: [
      ['TempleOS & First Steps', 'string statements; Print; format specifiers; comments; REPL/JIT workflow', 'hc1 hc2 hc3 hc9 hc10', {
        overview: 'HolyC is Terry Davis\'s C-like language built specifically for TempleOS. Unlike C, a standalone string literal is automatically a `Print(...)` statement, and every file is JIT-compiled directly to 64-bit x86 machine code.',
        syntax: '"Hello, TempleOS!\\n";\nI64 x = 42;\n"x is %d\\n", x;',
        pitfalls: 'HolyC has no `printf` needed for basic output — a bare string statement with trailing comma-separated arguments prints directly.'
      }],
      ['HolyC Types & Calling Quirks', 'I64/U64/I32/U8/F64/U0; no int or void; calling without parentheses; default arguments', 'hc4 hc5 hc11 hc12 hc13', {
        overview: 'HolyC replaces C\'s ambiguous `int`/`long`/`void` with explicit bit-width names: `I8`, `U8`, `I16`, `U16`, `I32`, `U32`, `I64`, `U64`, `F64`, and `U0` (void). Functions with no arguments (or all defaults) can be called without `()`.',
        syntax: 'U0 Greet(U8 *name="World") {\n    "Hi, %s!\\n", name;\n}\nGreet; // valid! calls Greet("World")',
        pitfalls: 'Writing `int main()` or `void foo()` will NOT compile in HolyC — use `I64` and `U0`.'
      }],
      ['Control Flow, Chained Ranges & Pointers', 'chained comparisons a < b < c; switch ranges; loops; pointers; DolDoc', 'hc6 hc7 hc14 hc15 hcP1', {
        overview: 'HolyC fixes one of C\'s famous traps: `if (1 <= x <= 10)` actually checks that `x` is between 1 and 10! `switch` supports case ranges (`case 1...5:`) and `start:`/`end:` sub-switch blocks.',
        syntax: 'if (0 <= score <= 100) "Valid\\n";\nswitch (n) {\n    case 1...5: "Low\\n"; break;\n    default: "Other\\n";\n}',
        pitfalls: 'In standard C, `1 < x < 5` evaluates `(1 < x) < 5` (always true!). HolyC specifically changed this to mathematical range checking.'
      }],
      ['Classes, Memory & JIT Compilation', 'class instead of struct; MAlloc/Free; function pointers; #exe compile-time execution', 'hc16 hc17 hc18 hc19', {
        overview: 'HolyC uses `class` (with all fields public) instead of `struct`, supports single inheritance, and lets you run arbitrary HolyC *during compilation* with `#exe { ... }` — a built-in metaprogramming engine.',
        syntax: 'class Vec2 { F64 x, y; };\nVec2 *v = MAlloc(sizeof(Vec2));\nv->x = 3.0;\nFree(v);',
        pitfalls: 'TempleOS runs everything in a single flat address space with no memory protection — a bad pointer overwrites OS memory immediately!'
      }],
      ['Ring 0, Graphics & OS Internals', 'Ring 0 architecture; no virtual memory separation; GrLine/GrPlot; cooperative multitasking', 'hc8 hc20 hc21 hc22 hcP2', {
        overview: 'TempleOS is a 64-bit, non-preemptive, single-address-space, Ring-0-only operating system. Every user program has direct kernel privileges and can draw straight to the 640x480 16-color VGA framebuffer.',
        syntax: 'DC *dc = DCAlias;\ndc->color = RED;\nGrLine(dc, 0, 0, 100, 100);\nDCDel(dc);',
        pitfalls: 'Ring 0 means zero privilege boundary between apps and kernel — TempleOS intentionally prioritizes direct hardware control and simplicity over multi-user security.'
      }],
      ['DolDoc, Inline Assembly & Metaprogramming', 'DolDoc hypertext source files; inline asm {} blocks; StreamPrint; RedSea filesystem; HolyC compiler design', 'hc23 hc24 hc25 hc26 hc27 hcP3', {
        overview: 'TempleOS source files are DolDoc documents that can embed clickable links, sprites, and 3D meshes right inside HolyC code. HolyC also supports native x86-64 `asm { ... }` blocks and direct hardware port I/O (`InU8`/`OutU8`).',
        syntax: 'asm {\n_MY_ADD::\n    MOV RAX, SF_ARG1[RBP]\n    ADD RAX, SF_ARG2[RBP]\n    RET\n}',
        pitfalls: 'DolDoc uses `$...$` control tags inside files — escape a literal dollar sign as `$$` inside DolDoc strings.'
      }]
    ]
  };

  // Fix typo placeholder in go unit 2 cleanly
  units.go[1][2] = 'g11 g12 g13 g14 g15';

  const lessons = [
    /* ==================== RUST (29 new + 6 existing = 35) ==================== */
    L('r7', 'rust', 1, 'Shadowing vs mut', 'In Rust, `let x = x + 1;` creates a brand-new variable with the same name (shadowing). Unlike `mut`, shadowing can even change the variable\'s type.', {
      k: 'predict', code: 'let x = "hello";\nlet x = x.len();\nprintln!("{}", x);', ans: ['5'], hint: 'The second let shadows x with the length of "hello".'
    }, { deep: 'Shadowing avoids ugly names like `spaces_str` and `spaces_num` while keeping the final binding immutable.' }),
    L('r8', 'rust', 1, 'Scalar types & overflow', 'Rust has explicit signed (`i8`..`i128`, `isize`) and unsigned (`u8`..`u128`, `usize`) integers, `f32`/`f64` floats, `bool`, and 4-byte Unicode `char` in single quotes.', {
      k: 'choice', q: 'Which Rust type represents a single 4-byte Unicode scalar value like \'🦀\'?', opts: ['char', 'u8', 'str', 'byte'], a: 0
    }),
    L('r9', 'rust', 1, 'Tuples & destructuring', 'A tuple groups values of different types: `let p = ("Ada", 36);`. You can unpack it with `let (name, age) = p;` or access fields with `p.0` and `p.1`.', {
      k: 'predict', code: 'let pair = (10, 20);\nlet (a, b) = pair;\nprintln!("{}", a + pair.1);', ans: ['30'], hint: 'a is 10 and pair.1 is 20.'
    }),
    L('r10', 'rust', 1, 'Expressions vs statements', 'A block `{ ... }` evaluates to its final expression when there is NO trailing semicolon. Adding a semicolon turns it into a statement evaluating to `()`.', {
      k: 'fix', code: 'fn double(n: i32) -> i32 {\n    n * 2;\n}', line: 2, ans: ['n * 2', 'return n * 2;'], hint: 'Remove the semicolon on line 2 (or add return).'
    }, { pitfall: 'The #1 Rust beginner compiler error is accidentally putting a `;` on the return expression.' }),
    L('r11', 'rust', 1, 'if is an expression', 'Because `if` returns a value, you can bind its result directly with `let`. Both branches must produce the same type.', {
      k: 'predict', code: 'let n = 7;\nlet kind = if n % 2 == 0 { "even" } else { "odd" };\nprintln!("{}", kind);', ans: ['odd'], hint: '7 % 2 is 1.'
    }),
    L('r12', 'rust', 1, 'loop with a return value', '`loop` repeats forever until `break`. You can pass a value to `break` so the entire `loop` expression evaluates to that value.', {
      k: 'predict', code: 'let mut n = 1;\nlet res = loop {\n    n *= 2;\n    if n >= 10 { break n; }\n};\nprintln!("{}", res);', ans: ['16'], hint: '1 -> 2 -> 4 -> 8 -> 16.'
    }),
    L('r13', 'rust', 1, 'Ranges in for loops', '`1..4` is exclusive (1, 2, 3). `1..=4` is inclusive (1, 2, 3, 4).', {
      k: 'predict', code: 'let mut s = 0;\nfor i in 1..=4 {\n    s += i;\n}\nprintln!("{}", s);', ans: ['10'], hint: '1 + 2 + 3 + 4.'
    }),
    L('r14', 'rust', 1, 'while loops & bool strictness', 'Rust never coerces integers to booleans. `while n > 0` works; `while n` is a compile error.', {
      k: 'fix', code: 'let mut n = 3;\nwhile n {\n    n -= 1;\n}', line: 2, ans: ['while n > 0 {', 'while n != 0 {'], hint: 'Compare n to 0 so the condition is a bool.'
    }),
    L('r15', 'rust', 2, 'Functions & return types', 'Every function parameter must declare its type. The return type follows `->`.', {
      k: 'blank', code: 'fn area(w: i32, h: i32) ___ i32 {\n    w * h\n}', ans: [['->']], hint: 'The arrow before the return type.'
    }),
    P('rP1', 'rust', 2, 'Project: FizzBuzz expression', 'Combine `for`, inclusive ranges, and tuple `match` to print clean, idiomatic Rust FizzBuzz.', {
      k: 'blank', code: 'for n in 1..=15 {\n    match (n % 3, n % 5) {\n        (0, 0) => println!("FizzBuzz"),\n        (0, _) => println!("Fizz"),\n        (_, 0) => println!("Buzz"),\n        ___ => println!("{}", n),\n    }\n}', ans: [['_'], ['(_, _)']], hint: 'The catch-all wildcard pattern.'
    }, { deep: 'Matching on a tuple `(n % 3, n % 5)` is a classic Rust idiom that eliminates nested `if/else` chains.' }),
    // Fix rP1 ans shape: blankCount is 1, so ans must be [['_', '(_, _)']]
    L('r16', 'rust', 2, 'Copy types vs Move types', 'Stack-only fixed-size types like `i32`, `bool`, and `f64` implement `Copy`, so assigning them duplicates the bits. Heap types like `String` move instead.', {
      k: 'choice', q: 'let a = 5; let b = a; println!("{} {}", a, b); — what happens?', opts: ['Prints 5 5 because i32 implements Copy', 'Compile error: a was moved', 'Prints 5 0', 'Runtime panic'], a: 0
    }),
    L('r17', 'rust', 2, 'Immutable borrowing (&T)', 'Passing `&s` lends read-only access without moving ownership. You can have as many immutable borrows at once as you want.', {
      k: 'blank', code: 'fn length(s: ___String) -> usize {\n    s.len()\n}\nlet word = String::from("rust");\nlet n = length(___word);', ans: [['&'], ['&']], hint: 'Use & for both the parameter type and the argument.'
    }),
    L('r18', 'rust', 2, 'Mutable borrowing (&mut T)', 'To modify a borrowed value, both the variable and the reference must be `mut`. Only ONE `&mut` reference to a value may exist at a time — preventing aliasing bugs and data races.', {
      k: 'choice', q: 'Why does Rust forbid having two `&mut` references to the same variable at the same time?', opts: ['To prevent data races and invalidated pointers at compile time', 'Because CPUs only have one pointer register', 'To make compilation slower', 'Only for String types'], a: 0
    }),
    L('r19', 'rust', 2, 'String slices (&str)', 'A string slice `&str` borrows a contiguous view of UTF-8 bytes without allocating on the heap. String literals like `"hi"` have type `&\'static str`.', {
      k: 'predict', code: 'let s = String::from("cybersec");\nlet part = &s[0..5];\nprintln!("{}", part);', ans: ['cyber'], hint: 'Bytes 0, 1, 2, 3, 4.'
    }),
    L('r20', 'rust', 2, 'Fixing a borrow error', 'You cannot mutate a value while an immutable borrow is still being used later in the same scope.', {
      k: 'fix', code: 'let mut v = vec![1, 2, 3];\nlet first = &v[0];\nv.push(4);\nprintln!("{}", first);', line: 2, ans: ['let first = v[0];', 'let first = *&v[0];'], hint: 'Copy the i32 value instead of borrowing v[0].'
    }, { pitfall: 'Pushing to a `Vec` can reallocate its buffer, which would leave `&v[0]` dangling! Rust catches this at compile time.' }),
    L('r21', 'rust', 2, 'Structs & field init shorthand', 'Structs bundle named fields. When a variable has the same name as a field, you can omit `: name`.', {
      k: 'blank', code: '___ User {\n    name: String,\n    active: bool,\n}', ans: [['struct']], hint: 'Keyword to define a custom data structure.'
    }),
    L('r22', 'rust', 2, 'Methods with impl', 'Methods live in an `impl` block. `&self` borrows the struct read-only, `&mut self` mutates it, and `self` consumes it.', {
      k: 'predict', code: 'struct Rect { w: u32, h: u32 }\nimpl Rect {\n    fn area(&self) -> u32 { self.w * self.h }\n}\nlet r = Rect { w: 4, h: 5 };\nprintln!("{}", r.area());', ans: ['20'], hint: '4 * 5.'
    }),
    L('r23', 'rust', 2, 'Enums carrying data', 'Unlike C enums, every Rust enum variant can carry its own typed payload — making illegal states unrepresentable.', {
      k: 'choice', q: 'In `enum Ip { V4(u8, u8, u8, u8), V6(String) }`, what is `Ip`?', opts: ['A tagged union (sum type) where each variant holds different data', 'An array of 4 strings', 'A class hierarchy', 'A raw C integer constant'], a: 0
    }),
    L('r24', 'rust', 2, 'if let for one variant', 'When you only care about one `Option` or `enum` variant, `if let Some(x) = opt` is shorter than a full `match`.', {
      k: 'blank', code: 'let port = Some(443);\n___ let Some(p) = port {\n    println!("{}", p);\n}', ans: [['if']], hint: 'Two-letter conditional keyword.'
    }),
    L('r25', 'rust', 3, 'Exhaustive match', 'Every `match` must cover every possible value of the matched type; the compiler rejects incomplete matches.', {
      k: 'predict', code: 'enum State { Up, Down }\nlet s = State::Up;\nlet code = match s {\n    State::Up => 200,\n    State::Down => 503,\n};\nprintln!("{}", code);', ans: ['200'], hint: 's is State::Up.'
    }),
    P('rP2', 'rust', 3, 'Project: Safe packet parser enum', 'Model a network packet result as an enum and extract its payload safely without panics.', {
      k: 'predict', code: 'enum Packet { Ping, Data(usize) }\nfn size(p: &Packet) -> usize {\n    match p {\n        Packet::Ping => 0,\n        Packet::Data(n) => *n,\n    }\n}\nprintln!("{}", size(&Packet::Data(64)));', ans: ['64'], hint: 'Matches Packet::Data(n) with n = 64.'
    }),
    L('r26', 'rust', 2, 'Vectors (Vec<T>)', '`vec![1, 2, 3]` creates a growable heap array. `.get(i)` returns `Option<&T>` instead of panicking on out-of-bounds indices.', {
      k: 'predict', code: 'let mut v = vec![10, 20];\nv.push(30);\nprintln!("{}", v.len());', ans: ['3'], hint: 'Started with 2, pushed 1.'
    }),
    L('r27', 'rust', 2, 'HashMap entry API', '`map.entry(key).or_insert(0)` inserts a default value only if the key is absent and returns a `&mut` reference to it.', {
      k: 'predict', code: 'use std::collections::HashMap;\nlet mut m = HashMap::new();\nfor w in ["a", "b", "a"] {\n    *m.entry(w).or_insert(0) += 1;\n}\nprintln!("{}", m["a"]);', ans: ['2'], hint: '"a" appears twice.'
    }),
    L('r28', 'rust', 2, 'Closures & capturing', 'Closures are anonymous functions written `|x| x + 1`. They infer parameter types and capture variables from the surrounding scope.', {
      k: 'predict', code: 'let offset = 10;\nlet add = |x| x + offset;\nprintln!("{}", add(5));', ans: ['15'], hint: '5 + 10.'
    }),
    L('r29', 'rust', 3, 'Iterator adapters & collect', 'Iterators are lazy: `.map()` and `.filter()` do nothing until a consumer like `.collect()`, `.sum()`, or `.count()` drives them.', {
      k: 'predict', code: 'let n: i32 = [1, 2, 3, 4].iter().filter(|&&x| x > 2).sum();\nprintln!("{}", n);', ans: ['7'], hint: '3 + 4.'
    }),
    L('r30', 'rust', 3, 'Result<T, E>', 'Functions that can fail return `Result<T, E>` with `Ok(value)` or `Err(error)`. Nothing fails silently.', {
      k: 'predict', code: 'let r: Result<i32, &str> = Ok(42);\nprintln!("{}", r.unwrap_or(0));', ans: ['42'], hint: 'r is Ok(42).'
    }),
    L('r31', 'rust', 3, 'Traits & bounds', 'A `trait` declares methods that types can implement. Generic bounds like `fn show<T: Display>(x: T)` guarantee the type supports those methods at compile time.', {
      k: 'blank', code: '___ Speak {\n    fn say(&self) -> &str;\n}', ans: [['trait']], hint: 'Rust\'s equivalent of an interface.'
    }),
    L('r32', 'rust', 3, 'Lifetimes (\'a)', 'Lifetime annotations like `\'a` never change how long a value lives — they tell the borrow checker how the lifetimes of input and output references relate so no dangling reference can escape.', {
      k: 'choice', q: 'In `fn longest<\'a>(x: &\'a str, y: &\'a str) -> &\'a str`, what does `\'a` guarantee?', opts: ['The returned reference is valid for at least the shorter of x and y\'s lifetimes', 'Both strings are allocated on the heap', 'x and y are copied into static memory', 'The function runs asynchronously'], a: 0
    }),
    L('r33', 'rust', 3, 'Smart pointers: Box, Rc, Arc', '`Box<T>` puts a value on the heap (essential for recursive types). `Rc<T>` adds single-threaded reference counting; `Arc<T>` adds atomic thread-safe reference counting.', {
      k: 'choice', q: 'Which smart pointer allows shared ownership across multiple threads?', opts: ['Arc<T>', 'Rc<T>', 'Box<T>', 'Cell<T>'], a: 0
    }),
    L('r34', 'rust', 3, 'Threads & move closures', '`std::thread::spawn(move || ...)` transfers ownership of captured variables into the new thread so the parent cannot drop them early.', {
      k: 'blank', code: 'let msg = String::from("hi");\nlet h = std::thread::spawn(___ || {\n    println!("{}", msg);\n});\nh.join().unwrap();', ans: [['move']], hint: 'Keyword that forces the closure to take ownership.'
    }),
    L('r35', 'rust', 3, 'What unsafe actually unlocks', 'An `unsafe` block does NOT disable the borrow checker. It only allows dereferencing raw pointers, calling unsafe/FFI functions, accessing mutable statics, implementing unsafe traits, and reading union fields.', {
      k: 'choice', q: 'Does `unsafe { ... }` turn off Rust\'s borrow checker?', opts: ['No — references inside unsafe are still borrow-checked', 'Yes — all safety checks are disabled', 'Only for integers', 'It disables the compiler'], a: 0
    }),
    P('rP3', 'rust', 3, 'Project: Thread-safe counter with Arc<Mutex<T>>', 'Share a counter safely across worker threads using `Arc` (atomic reference count) and `Mutex` (mutual exclusion).', {
      k: 'blank', code: 'use std::sync::{Arc, ___};\nlet counter = Arc::new(Mutex::new(0));\nlet mut num = counter.___().unwrap();\n*num += 1;', ans: [['Mutex'], ['lock']], hint: 'Mutex, then lock.'
    }),

    /* ==================== GO (28 new + 6 existing = 34) ==================== */
    L('g7', 'go', 1, 'Zero values', 'In Go, uninitialized variables are never garbage — `int` is `0`, `string` is `""`, `bool` is `false`, and pointers/slices/maps are `nil`.', {
      k: 'predict', code: 'var n int\nvar ok bool\nfmt.Println(n, ok)', ans: ['0 false'], hint: 'Zero values of int and bool.'
    }),
    L('g8', 'go', 1, 'Short declaration :=', 'Inside a function, `x := 10` declares and initializes `x` with inferred type. At least one variable on the left must be new.', {
      k: 'blank', code: 'name ___ "Ada"\nfmt.Println(name)', ans: [[':=']], hint: 'Colon-equals declares and assigns.'
    }),
    L('g9', 'go', 1, 'Constants & iota', '`const` values are untyped until used. `iota` increments by 1 on each line in a `const` block, perfect for enums and bit flags.', {
      k: 'predict', code: 'const (\n    A = iota\n    B\n    C\n)\nfmt.Println(A, B, C)', ans: ['0 1 2'], hint: 'iota starts at 0.'
    }),
    L('g10', 'go', 1, 'fmt.Printf verbs', '`%d` formats integers, `%s` strings, `%v` any value in default format, and `%T` prints the Go type name.', {
      k: 'predict', code: 'fmt.Printf("%T", 42)', ans: ['int'], hint: '%T prints the type.'
    }),
    L('g11', 'go', 1, 'for is the only loop', 'Go has no `while` or `do-while` keyword — `for cond { ... }` is a while loop, and `for { ... }` is an infinite loop.', {
      k: 'predict', code: 'n := 1\nfor n < 10 {\n    n *= 2\n}\nfmt.Println(n)', ans: ['16'], hint: '1 -> 2 -> 4 -> 8 -> 16.'
    }),
    L('g12', 'go', 1, 'if with an init statement', '`if v := compute(); v > 0 { ... }` scopes `v` tightly to the `if`/`else` block so it does not leak into the rest of the function.', {
      k: 'predict', code: 'if x := 3 * 4; x > 10 {\n    fmt.Println(x)\n}', ans: ['12'], hint: '3 * 4 is 12.'
    }),
    L('g13', 'go', 2, 'switch does not fall through', 'Unlike C and Java, Go `switch` cases break automatically! You do not need `break` after every case.', {
      k: 'predict', code: 'day := 2\nswitch day {\ncase 1:\n    fmt.Println("Mon")\ncase 2:\n    fmt.Println("Tue")\ndefault:\n    fmt.Println("Other")\n}', ans: ['Tue'], hint: 'Only case 2 runs.'
    }),
    L('g14', 'go', 2, 'Multiple return values', 'Go functions can return multiple values directly — the foundation of Go\'s `(result, error)` idiom.', {
      k: 'predict', code: 'func divmod(a, b int) (int, int) {\n    return a / b, a % b\n}\nq, r := divmod(17, 5)\nfmt.Println(q, r)', ans: ['3 2'], hint: '17 / 5 is 3 remainder 2.'
    }),
    L('g15', 'go', 2, 'Variadic functions', '`func sum(nums ...int)` accepts any number of `int` arguments and receives them as a slice `[]int`.', {
      k: 'blank', code: 'func total(nums ___int) int {\n    s := 0\n    for _, n := range nums { s += n }\n    return s\n}', ans: [['...']], hint: 'Three dots before the type.'
    }),
    L('g16', 'go', 2, 'Slices share backing arrays', 'Slicing `b := a[1:3]` does NOT copy elements — `b` points into the same backing array as `a`, so mutating `b[0]` mutates `a[1]`.', {
      k: 'predict', code: 'a := []int{10, 20, 30}\nb := a[1:3]\nb[0] = 99\nfmt.Println(a[1])', ans: ['99'], hint: 'b[0] and a[1] are the same element.'
    }, { pitfall: 'Use `copy()` or `slices.Clone()` when you need an independent slice.' }),
    L('g17', 'go', 2, 'append and capacity', '`append(s, x)` returns a (possibly reallocated) slice. Always assign the result back: `s = append(s, x)`.', {
      k: 'predict', code: 's := []int{1, 2}\ns = append(s, 3, 4)\nfmt.Println(len(s))', ans: ['4'], hint: '2 + 2 elements.'
    }),
    L('g18', 'go', 2, 'Maps & the comma-ok idiom', 'Reading a missing map key returns the zero value. Use `v, ok := m[k]` to distinguish a missing key from a stored zero.', {
      k: 'predict', code: 'm := map[string]int{"a": 1}\nv, ok := m["b"]\nfmt.Println(v, ok)', ans: ['0 false'], hint: '"b" is not in the map.'
    }),
    P('gP1', 'go', 2, 'Project: Word frequency map', 'Count occurrences of words in a slice using a Go map and `range`.', {
      k: 'blank', code: 'counts := ___(map[string]int)\nfor _, w := ___ words {\n    counts[w]++\n}', ans: [['make'], ['range']], hint: 'make initializes the map; range iterates the slice.'
    }),
    L('g19', 'go', 2, 'Structs & literals', 'Structs group fields by name. Unspecified fields receive their zero value.', {
      k: 'predict', code: 'type Host struct { IP string; Port int }\nh := Host{IP: "127.0.0.1"}\nfmt.Println(h.Port)', ans: ['0'], hint: 'Unspecified int field gets zero value.'
    }),
    L('g20', 'go', 2, 'Pointer receivers vs value receivers', 'A method with `(c *Counter)` modifies the original struct; `(c Counter)` only modifies a local copy.', {
      k: 'fix', code: 'type Counter struct { N int }\nfunc (c Counter) Inc() { c.N++ }', line: 2, ans: ['func (c *Counter) Inc() { c.N++ }'], hint: 'Add * to make c a pointer receiver.'
    }),
    L('g21', 'go', 2, 'Implicit interfaces', 'A type implements a Go interface simply by having all its methods — there is no `implements` keyword.', {
      k: 'choice', q: 'How does a struct `File` implement `io.Reader` in Go?', opts: ['By defining a matching Read([]byte) (int, error) method — no keyword needed', 'By writing `struct File implements io.Reader`', 'By inheriting from `io.Reader`', 'By registering it in main()'], a: 0
    }),
    L('g22', 'go', 3, 'Struct embedding (composition)', 'Embedding one struct inside another promotes its fields and methods, giving clean composition without inheritance hierarchies.', {
      k: 'predict', code: 'type Base struct { ID int }\ntype User struct { Base; Name string }\nu := User{Base: Base{ID: 7}, Name: "Ada"}\nfmt.Println(u.ID)', ans: ['7'], hint: 'ID is promoted from Base to User.'
    }),
    L('g23', 'go', 3, 'Type assertions', '`s, ok := x.(string)` safely checks whether an `any` (`interface{}`) value holds a `string`.', {
      k: 'predict', code: 'var x any = "go"\ns, ok := x.(string)\nfmt.Println(s, ok)', ans: ['go true'], hint: 'x really holds a string.'
    }),
    P('gP2', 'go', 3, 'Project: Stringer interface', 'Implementing `String() string` lets `fmt.Println` format your custom struct automatically.', {
      k: 'blank', code: 'type Port int\nfunc (p Port) ___() string {\n    return fmt.Sprintf(":%d", p)\n}', ans: [['String']], hint: 'Method name of the fmt.Stringer interface.'
    }),
    L('g24', 'go', 2, 'Explicit error handling', 'In Go, errors are values implementing `Error() string`. Idiomatic code checks `if err != nil` immediately.', {
      k: 'blank', code: 'data, err := os.ReadFile("cfg.json")\nif err ___ nil {\n    return err\n}', ans: [['!=']], hint: 'Check that err is not nil.'
    }),
    L('g25', 'go', 3, 'Wrapping errors with %w', '`fmt.Errorf("load config: %w", err)` wraps the original error so callers can still inspect it with `errors.Is` and `errors.As`.', {
      k: 'choice', q: 'Which format verb wraps an error so `errors.Is` can unwrap it later?', opts: ['%w', '%s', '%v', '%e'], a: 0
    }),
    L('g26', 'go', 2, 'Exported vs unexported names', 'Any identifier starting with a Capital letter is exported from its package; lowercase identifiers are private to the package.', {
      k: 'choice', q: 'Inside package `auth`, which function can other packages call?', opts: ['VerifyToken()', 'verifyToken()', '_verifyToken()', 'private_verify()'], a: 0
    }),
    L('g27', 'go', 3, 'defer runs in LIFO order', 'Multiple `defer` statements execute in Last-In, First-Out (stack) order when the function returns.', {
      k: 'predict', code: 'defer fmt.Print("1")\ndefer fmt.Print("2")\nfmt.Print("0")', ans: ['021'], hint: '0 prints first, then 2, then 1.'
    }),
    L('g28', 'go', 3, 'Buffered channels', '`make(chan int, 2)` holds up to 2 values without blocking the sender until the buffer is full.', {
      k: 'predict', code: 'ch := make(chan int, 2)\nch <- 10\nch <- 20\nfmt.Println(<-ch)', ans: ['10'], hint: 'Channels are FIFO (first in, first out).'
    }),
    L('g29', 'go', 3, 'select across channels', '`select` waits until one of multiple channel send/receive operations is ready — the cornerstone of timeouts and cancellation.', {
      k: 'blank', code: '___ {\ncase msg := <-ch:\n    fmt.Println(msg)\ncase <-time.After(time.Second):\n    fmt.Println("timeout")\n}', ans: [['select']], hint: 'Go\'s channel multiplexer statement.'
    }),
    L('g30', 'go', 3, 'sync.WaitGroup', '`wg.Add(1)`, `defer wg.Done()`, and `wg.Wait()` let a parent wait cleanly for a group of goroutines to finish.', {
      k: 'choice', q: 'Which `sync.WaitGroup` method blocks until the counter reaches zero?', opts: ['wg.Wait()', 'wg.Done()', 'wg.Join()', 'wg.Close()'], a: 0
    }),
    L('g31', 'go', 3, 'Race detector & Mutex', '`go test -race` detects concurrent memory races dynamically. Protect shared state with `sync.Mutex` (`mu.Lock()` / `defer mu.Unlock()`).', {
      k: 'blank', code: 'mu.Lock()\n___ mu.Unlock()\ncount++', ans: [['defer']], hint: 'Guarantees Unlock runs even if the function returns early.'
    }),
    L('g32', 'go', 2, 'Table-driven unit tests', 'Go tests live in `*_test.go` files with functions named `TestXxx(t *testing.T)` and run with `go test ./...`.', {
      k: 'blank', code: 'func TestAdd(t *testing.___) {\n    if add(2, 3) != 5 { t.Fatal("wrong") }\n}', ans: [['T']], hint: 'Single capital letter type in package testing.'
    }),
    L('g33', 'go', 3, 'JSON struct tags', 'Struct tags control JSON field names, and fields MUST be exported (capitalized) for `encoding/json` to see them.', {
      k: 'fix', code: 'type User struct {\n    name string `json:"name"`\n}', line: 2, ans: ['Name string `json:"name"`'], hint: 'Capitalize the field name so encoding/json can export it.'
    }),
    L('g34', 'go', 3, 'context.Context cancellation', 'Pass `ctx context.Context` as the first parameter to propagate deadlines, cancellation signals, and request-scoped values across API boundaries.', {
      k: 'choice', q: 'By Go convention, where should `ctx context.Context` be placed?', opts: ['As the first parameter of functions, never stored inside a struct', 'As a global variable', 'As the last parameter', 'Inside a JSON tag'], a: 0
    }),
    P('gP3', 'go', 3, 'Project: Minimal HTTP health endpoint', 'Wire up a standard-library HTTP handler with `net/http`.', {
      k: 'blank', code: 'http.HandleFunc("/health", func(w http.ResponseWriter, r *http.___) {\n    fmt.Fprintln(w, "ok")\n})', ans: [['Request']], hint: 'The HTTP request struct type.'
    }),

    /* ==================== ASSEMBLY x86 (23 new + 7 existing = 30) ==================== */
    L('as8', 'asm', 1, 'Register widths (64/32/16/8-bit)', 'In x86-64, `RAX` is 64 bits, `EAX` is its lower 32 bits, `AX` is 16 bits, and `AL`/`AH` are the low/high 8 bits of `AX`.', {
      k: 'choice', q: 'Which register is the lowest 8 bits of EAX?', opts: ['AL', 'AX', 'RAX', 'EIP'], a: 0
    }),
    L('as9', 'asm', 1, 'sub and dec', '`sub eax, 3` subtracts 3 from `eax`. `dec eax` subtracts 1 (and `inc eax` adds 1).', {
      k: 'predict', code: 'mov eax, 10\nsub eax, 4\ndec eax\n; value of eax?', ans: ['5'], hint: '10 - 4 - 1.'
    }),
    L('as10', 'asm', 1, 'The Instruction Pointer (EIP/RIP)', 'EIP (32-bit) / RIP (64-bit) holds the memory address of the *next* instruction the CPU will execute. You cannot `mov` into it directly — jumps and `call`/`ret` change it.', {
      k: 'choice', q: 'What does RIP (or EIP on 32-bit x86) hold?', opts: ['The address of the next instruction to execute', 'The return value of the last function', 'The top of the stack', 'The CPU clock speed'], a: 0
    }),
    L('as11', 'asm', 2, 'Bitwise AND, OR, XOR', '`and`, `or`, and `xor` operate bit-by-bit on registers and update ZF/SF. `and eax, 1` tests whether `eax` is odd.', {
      k: 'predict', code: 'mov eax, 0x0F\nand eax, 0x06\n; value of eax in decimal?', ans: ['6'], hint: '1111 AND 0110 = 0110 (6).'
    }),
    L('as12', 'asm', 2, 'Shifts: shl and shr', '`shl eax, 1` shifts left by 1 bit (multiplying by 2). `shr eax, 1` shifts right unsigned (dividing by 2).', {
      k: 'predict', code: 'mov eax, 5\nshl eax, 2\n; value of eax?', ans: ['20'], hint: '5 * 2^2 = 5 * 4.'
    }),
    L('as13', 'asm', 2, 'EFLAGS & the Zero Flag (ZF)', '`cmp a, b` computes `a - b` and discards the result, keeping only the flags. If `a == b`, `ZF` becomes `1`.', {
      k: 'choice', q: 'After `cmp eax, ebx` when `eax` and `ebx` are equal, which flag is set to 1?', opts: ['ZF (Zero Flag)', 'CF (Carry Flag)', 'OF (Overflow Flag)', 'DF (Direction Flag)'], a: 0
    }),
    L('as14', 'asm', 2, 'test reg, reg idiom', 'Compilers emit `test eax, eax` followed by `jz` instead of `cmp eax, 0` because `test` performs `eax & eax` in fewer bytes and sets ZF=1 iff `eax == 0`.', {
      k: 'blank', code: '___ eax, eax\njz is_zero', ans: [['test']], hint: 'Bitwise AND that only sets flags.'
    }),
    L('as15', 'asm', 2, 'Signed vs unsigned jumps', '`jg`/`jl` (greater/less) compare signed integers; `ja`/`jb` (above/below) compare unsigned integers.', {
      k: 'choice', q: 'Which jump instruction checks if an UNSIGNED value is less than another?', opts: ['jb (jump if below)', 'jl (jump if less)', 'jg (jump if greater)', 'js (jump if sign)'], a: 0
    }),
    L('as16', 'asm', 2, 'Conditional branching trace', 'Trace `cmp` and `je` (jump if equal) step by step.', {
      k: 'predict', code: 'mov eax, 3\ncmp eax, 3\nje equal\nmov ebx, 1\njmp done\nequal:\nmov ebx, 9\ndone:\n; value of ebx?', ans: ['9'], hint: 'eax == 3, so je jumps to equal:.'
    }),
    P('asP1', 'asm', 2, 'Project: Countdown sum loop', 'Trace a classic x86 loop that sums `ecx` down to 0 into `eax`.', {
      k: 'predict', code: 'xor eax, eax\nmov ecx, 4\ntop:\nadd eax, ecx\ndec ecx\njnz top\n; value of eax?', ans: ['10'], hint: '4 + 3 + 2 + 1.'
    }),
    L('as17', 'asm', 2, 'Stack growth direction', 'On x86, the stack grows DOWNWARD toward lower addresses. `push eax` subtracts 4 (or 8 on x64) from `esp`/`rsp`, then stores `eax` at `[esp]`.', {
      k: 'choice', q: 'When `push eax` runs on 32-bit x86, how does `esp` change?', opts: ['esp decreases by 4', 'esp increases by 4', 'esp stays unchanged', 'esp becomes 0'], a: 0
    }),
    L('as18', 'asm', 2, 'call and ret', '`call target` pushes the address of the next instruction onto the stack and jumps to `target`. `ret` pops that address back into EIP/RIP.', {
      k: 'blank', code: 'my_fn:\n    mov eax, 7\n    ___', ans: [['ret']], hint: 'Instruction that returns from a function.'
    }),
    L('as19', 'asm', 3, 'System V AMD64 calling convention', 'On 64-bit Linux/macOS, the first six integer arguments are passed in registers: `RDI, RSI, RDX, RCX, R8, R9` (not on the stack!).', {
      k: 'choice', q: 'In Linux x86-64 (System V ABI), which register holds the FIRST integer argument to a function?', opts: ['RDI', 'EAX', 'RSP', 'RBP'], a: 0
    }),
    L('as20', 'asm', 2, 'Memory dereferencing [reg]', 'Square brackets mean "the memory at this address". `mov eax, [ebx]` loads the value stored at address `ebx`.', {
      k: 'choice', q: 'What is the difference between `mov eax, ebx` and `mov eax, [ebx]`?', opts: ['[ebx] reads from the memory address held in ebx', '[ebx] adds 1 to ebx', 'They are identical', '[ebx] pushes ebx to the stack'], a: 0
    }),
    L('as21', 'asm', 3, 'LEA (Load Effective Address)', '`lea eax, [ebx + ecx*4 + 8]` computes `ebx + ecx*4 + 8` and puts the result in `eax` WITHOUT reading memory.', {
      k: 'predict', code: 'mov ebx, 10\nmov ecx, 3\nlea eax, [ebx + ecx*4]\n; value of eax?', ans: ['22'], hint: '10 + 3 * 4.'
    }),
    L('as22', 'asm', 3, 'Function prologue & locals', 'Standard stack frames save the caller\'s base pointer (`push ebp; mov ebp, esp`), then subtract from `esp` to reserve space for local variables at `[ebp - offset]`.', {
      k: 'blank', code: 'push ebp\nmov ebp, ___\nsub esp, 16', ans: [['esp']], hint: 'Copy the stack pointer into ebp.'
    }),
    L('as23', 'asm', 3, 'Linux x86-64 syscalls', 'On x86-64 Linux, user programs invoke the kernel with `syscall`: syscall number in `rax` (1 = write, 60 = exit), arguments in `rdi, rsi, rdx`.', {
      k: 'blank', code: 'mov rax, 60      ; sys_exit\nxor rdi, rdi     ; status 0\n___', ans: [['syscall']], hint: 'The x86-64 kernel trap instruction.'
    }),
    P('asP2', 'asm', 3, 'Project: Disassemble a C function', 'Read this x86-64 function (System V ABI: args in `edi`, `esi`; return in `eax`) and determine what it returns for `f(6, 7)`.', {
      k: 'predict', code: 'f:\n    lea eax, [rdi + rsi*2]\n    ret\n; f(6, 7) returns?', ans: ['20'], hint: '6 + 7 * 2.'
    }),
    L('as24', 'asm', 3, 'NOP instructions (0x90)', '`nop` (opcode `0x90`, actually `xchg eax, eax`) does nothing except advance EIP/RIP by 1 byte. Used for alignment, patching out checks, and NOP sleds.', {
      k: 'choice', q: 'What is the x86 machine-code byte for `nop`?', opts: ['0x90', '0x00', '0xCC', '0xC3'], a: 0
    }),
    L('as25', 'asm', 3, 'Software breakpoints (INT3)', 'Debuggers set breakpoints by temporarily overwriting the first byte of an instruction with `0xCC` (`int3`), which traps to the debugger.', {
      k: 'choice', q: 'Which single-byte x86 instruction triggers a debugger breakpoint?', opts: ['int3 (0xCC)', 'nop (0x90)', 'ret (0xC3)', 'hlt (0xF4)'], a: 0
    }),
    L('as26', 'asm', 3, 'Stack buffer overflow mechanics', 'When a local buffer on the stack overflows past saved `EBP`, it overwrites the saved **return address** — so when `ret` executes, the CPU jumps to attacker-controlled memory.', {
      k: 'choice', q: 'In a classic stack buffer overflow, what does overwriting past saved EBP hijack when `ret` executes?', opts: ['The saved return address (EIP/RIP)', 'The CPU cache size', 'The BIOS firmware', 'The hard drive partition table'], a: 0
    }),
    L('as27', 'asm', 3, 'Null-free shellcode idioms', 'Because C string functions stop at `0x00`, shellcode avoids immediate zeros and uses instructions like `xor eax, eax` or `sub al, al`.', {
      k: 'choice', q: 'Why do exploit developers write `xor eax, eax` instead of `mov eax, 0` in shellcode?', opts: ['mov eax, 0 contains 0x00 null bytes that terminate C strings', 'mov eax, 0 is illegal on x86', 'xor eax, eax is slower', 'mov eax, 0 requires Ring 0'], a: 0
    }),
    P('asP3', 'asm', 3, 'Project: Reverse-engineer a key check', 'A crackme checks a serial number in `edi` before jumping to `win`. What decimal value of `edi` passes the check?', {
      k: 'predict', code: 'check:\n    xor edi, 0x10\n    cmp edi, 0x35\n    je win\n; decimal value of edi that reaches win?', ans: ['37'], hint: '0x35 XOR 0x10 = 0x25 = 2*16 + 5.'
    }),

    /* ==================== BINARY & HEX (18 new + 12 existing = 30) ==================== */
    L('bn13', 'binary', 1, 'Nibbles & powers of 2', '4 bits make a nibble (0–15). Memorizing powers of 2 up to 2^10 = 1024 makes systems math effortless.', {
      k: 'predict', code: 'What is 2^10 (1 KiB in bytes)?', ans: ['1024'], hint: '2 * 2 * 2 * 2 * 2 * 2 * 2 * 2 * 2 * 2.'
    }),
    L('bn14', 'binary', 1, 'Maximum unsigned value', 'An N-bit unsigned integer ranges from `0` to `2^N - 1`. A 16-bit TCP/UDP port number ranges from 0 to 65535.', {
      k: 'choice', q: 'Why is 65535 the highest TCP port number?', opts: ['Port numbers are 16-bit unsigned integers (2^16 - 1 = 65535)', 'It is an arbitrary RFC guess', 'Ports are stored in 8 bits', 'IPv4 only allows 65535 hosts'], a: 0
    }),
    L('bn15', 'binary', 1, 'Binary to Hex shortcut', 'Split binary into 4-bit groups from the right and replace each group with one hex digit: `1100 1010` -> `CA`.', {
      k: 'predict', code: 'Convert binary 1111 0000 to hexadecimal (without 0x):', ans: ['F0', 'f0'], hint: '1111 = F, 0000 = 0.'
    }),
    L('bn16', 'binary', 2, 'Octal & Unix permissions', 'Each octal digit is 3 bits: `r=4, w=2, x=1`. So `7` (`111`) = `rwx`, `5` (`101`) = `r-x`, `4` (`100`) = `r--`.', {
      k: 'predict', code: 'What 3-digit octal mode gives owner rwx, group r-x, others r--?', ans: ['754'], hint: '4+2+1=7, 4+0+1=5, 4+0+0=4.'
    }),
    P('bnP1', 'binary', 2, 'Project: Decode an RGB hex color', 'Web colors like `#FF8000` pack three 8-bit bytes: Red, Green, Blue. What is the decimal value of the Green channel in `#FF8000`?', {
      k: 'predict', code: 'Color: #FF8000\nRed = 0xFF (255)\nGreen = 0x80 (?)\nBlue = 0x00 (0)', ans: ['128'], hint: '8 * 16 + 0.'
    }),
    L('bn17', 'binary', 2, 'Computing two\'s complement', 'To find `-n` in 8-bit two\'s complement: write `n` in binary, flip every bit, and add 1.', {
      k: 'predict', code: 'Write -5 in 8-bit two\'s complement binary (5 = 00000101):', ans: ['11111011'], hint: 'Flip 00000101 -> 11111010, then add 1.'
    }),
    L('bn18', 'binary', 2, 'Unsigned wrap-around overflow', 'In 8-bit unsigned arithmetic, `255 + 1` wraps around to `0` because the 9th carry bit does not fit in 8 bits.', {
      k: 'predict', code: 'uint8_t x = 250;\nx = x + 10;\n// value of x?', ans: ['4'], hint: '(250 + 10) mod 256.'
    }),
    L('bn19', 'binary', 2, 'XOR is its own inverse', 'Because `A ^ B ^ B == A`, XOR is the building block of stream ciphers, RAID parity, and one-time pads.', {
      k: 'predict', code: '42 ^ 99 ^ 99 = ?', ans: ['42'], hint: 'XORing with the same key twice cancels out.'
    }),
    L('bn20', 'binary', 2, 'Setting & clearing bits', 'Use `x | (1 << k)` to turn bit `k` ON, and `x & ~(1 << k)` to turn bit `k` OFF (counting from bit 0 on the right).', {
      k: 'predict', code: 'What is 8 | (1 << 1)?', ans: ['10'], hint: '1000 OR 0010 = 1010.'
    }),
    P('bnP2', 'binary', 3, 'Project: IPv4 subnet mask', 'Apply a subnet mask with bitwise AND to find the network address of `192.168.1.130` with mask `255.255.255.128` (what is the last octet?).', {
      k: 'predict', code: '130 = 10000010\n128 = 10000000\n130 & 128 = ?', ans: ['128'], hint: 'Only the top bit (128) is 1 in both.'
    }),
    L('bn21', 'binary', 2, 'ASCII case-flipping bit', 'In ASCII, `\'A\'` is `0x41` and `\'a\'` is `0x61` — every lowercase letter is just its uppercase letter with bit 5 (`0x20` = 32) set!', {
      k: 'predict', code: 'If \'C\' is 67, what is the ASCII code of \'c\'?', ans: ['99'], hint: '67 + 32.'
    }),
    L('bn22', 'binary', 3, 'UTF-8 encoding', 'UTF-8 uses 1 byte (`0xxxxxxx`) for ASCII (0–127) and 2–4 bytes with leading `1` bits for non-ASCII characters like `é` or `🦀`.', {
      k: 'choice', q: 'Why is valid ASCII text automatically valid UTF-8?', opts: ['UTF-8 encodes code points 0–127 as the exact same single bytes as ASCII', 'ASCII uses 4 bytes per character', 'UTF-8 ignores English letters', 'ASCII is encrypted UTF-8'], a: 0
    }),
    L('bn23', 'binary', 3, 'Base64 encoding', 'Base64 packs every 3 raw bytes (24 bits) into 4 printable 6-bit characters (`A-Z, a-z, 0-9, +, /`), padding with `=` when needed.', {
      k: 'choice', q: 'Why does Base64 increase data size by about 33%?', opts: ['It maps 3 bytes (24 bits) into 4 characters (32 bits)', 'It adds encryption keys to every byte', 'It compresses text poorly', 'It doubles every byte'], a: 0
    }),
    L('bn24', 'binary', 3, 'IEEE 754 floating point', 'A 32-bit `float` has 1 sign bit, 8 exponent bits, and 23 fraction (mantissa) bits. Values like `0.1` repeat infinitely in binary, causing tiny rounding errors.', {
      k: 'choice', q: 'Why does `0.1 + 0.2 == 0.3` evaluate to false in IEEE 754 floating point?', opts: ['0.1 and 0.2 have repeating binary fractions that must be rounded', 'CPUs cannot add decimals', '0.3 is too large for 64 bits', 'IEEE 754 only supports integers'], a: 0
    }),
    L('bn25', 'binary', 3, 'Little-endian vs big-endian', 'Little-endian (x86/ARM) stores the least-significant byte at the lowest memory address. Big-endian (network byte order) stores the most-significant byte first.', {
      k: 'predict', code: 'How is the 16-bit value 0x1234 stored as two bytes in little-endian? (e.g. AA BB)', ans: ['34 12'], hint: 'Low byte first, high byte second.'
    }),
    L('bn26', 'binary', 3, 'File magic bytes', 'Operating systems and forensics tools identify file formats by their leading "magic bytes" rather than their filename extension.', {
      k: 'choice', q: 'A file starts with the hex bytes `7F 45 4C 46` (`.ELF`). What is it?', opts: ['A Linux ELF executable', 'A PNG image', 'A ZIP archive', 'A Windows PE executable'], a: 0
    }),
    L('bn27', 'binary', 3, 'Reading a hex dump', 'Hex dumps show 16 bytes per line: offset on the left, hex bytes in the middle, and printable ASCII on the right (`.` for non-printable bytes).', {
      k: 'predict', code: '00000000: 48 69 21 0a\nDecode the first three hex bytes (0x48=\'H\', 0x69=\'i\', 0x21=\'!\'):', ans: ['Hi!'], hint: 'Put the three characters together.'
    }),
    P('bnP3', 'binary', 3, 'Project: Decode a little-endian uint32 from a packet', 'A hex dump contains the 4-byte little-endian integer `01 00 01 00`. What is its value in hexadecimal (with 0x)?', {
      k: 'predict', code: 'Little-endian bytes: 01 00 01 00\nReverse the bytes to read the uint32 in hex (e.g. 0x00000000):', ans: ['0x00010001', '0x10001'], hint: 'Reverse byte order: 00 01 00 01.'
    }),

    /* ==================== HOLYC (17 new + 8 existing = 25) ==================== */
    L('hc9', 'holyc', 1, 'String statements & format codes', 'In HolyC, any string literal followed by `;` prints to the terminal automatically, and `%d`, `%s`, `%X` format following comma-separated arguments.', {
      k: 'predict', code: 'I64 n = 15;\n"Hex: %X\\n", n;', ans: ['Hex: F'], hint: '%X formats 15 as uppercase hex.'
    }),
    L('hc10', 'holyc', 1, 'Single-line and block comments', 'HolyC uses `//` for single-line comments and `/* ... */` for multi-line comments, just like C99.', {
      k: 'blank', code: '___ this is a HolyC comment\n"OK\\n";', ans: [['//']], hint: 'Double slash.'
    }),
    L('hc11', 'holyc', 1, 'The U0 void type', 'HolyC has no `void` keyword — a function that returns nothing has return type `U0` (unsigned 0-bit).', {
      k: 'blank', code: '___ SayHi() {\n    "Hi\\n";\n}', ans: [['U0']], hint: 'Unsigned zero-bit type.'
    }),
    L('hc12', 'holyc', 2, 'Default arguments', 'HolyC functions can specify default parameter values, and callers can even skip middle arguments with empty commas `Foo(, 5);`.', {
      k: 'predict', code: 'I64 Add(I64 a=2, I64 b=3) { return a + b; }\n"%d\\n", Add(10);', ans: ['13'], hint: 'a=10, b uses default 3.'
    }),
    L('hc13', 'holyc', 2, 'Signed vs unsigned width types', '`I8, I16, I32, I64` are signed integers; `U8, U16, U32, U64` are unsigned; `F64` is a 64-bit float (`U8 *` is a C-style string).', {
      k: 'choice', q: 'What is the HolyC type for a null-terminated string pointer?', opts: ['U8 *', 'char *', 'String', 'str'], a: 0
    }),
    L('hc14', 'holyc', 2, 'Loops in HolyC', 'HolyC supports `for`, `while`, and `do ... while` loops just like C, using `I64` counters.', {
      k: 'predict', code: 'I64 i, s = 0;\nfor (i = 1; i <= 3; i++) s += i;\n"%d\\n", s;', ans: ['6'], hint: '1 + 2 + 3.'
    }),
    L('hc15', 'holyc', 2, 'Pointers & dereferencing', 'Pointers work like C: `&x` takes the address, `*p` dereferences it, and `p->field` accesses struct/class fields.', {
      k: 'predict', code: 'I64 x = 7;\nI64 *p = &x;\n*p = 21;\n"%d\\n", x;', ans: ['21'], hint: '*p modifies x directly.'
    }),
    P('hcP1', 'holyc', 2, 'Project: HolyC range classifier', 'Use HolyC\'s chained range comparison to classify a temperature.', {
      k: 'predict', code: 'I64 t = 22;\nif (18 <= t <= 25) "Mild\\n";\nelse "Other\\n";', ans: ['Mild'], hint: '22 is between 18 and 25.'
    }),
    L('hc16', 'holyc', 2, 'Classes instead of structs', 'HolyC uses `class` for data structures (all members are public) and supports inheritance with `class Child : Parent`.', {
      k: 'blank', code: '___ Point {\n    I64 x, y;\n};', ans: [['class']], hint: 'HolyC keyword replacing C\'s struct.'
    }),
    L('hc17', 'holyc', 2, 'Heap memory: MAlloc & Free', 'Dynamic allocation uses `MAlloc(bytes)` (or `CAlloc` for zeroed memory) and `Free(ptr)`.', {
      k: 'blank', code: 'U8 *buf = ___(64);\nFree(buf);', ans: [['MAlloc', 'CAlloc']], hint: 'HolyC\'s capitalized malloc.'
    }),
    L('hc18', 'holyc', 3, 'Compile-time #exe blocks', '`#exe { ... }` executes HolyC code *at compile time* and can emit source code directly into the stream with `StreamPrint`.', {
      k: 'choice', q: 'When does code inside a `#exe { ... }` block run in HolyC?', opts: ['At compile time, before the program runs', 'Only on system shutdown', 'Inside a web browser', 'At garbage collection time'], a: 0
    }),
    L('hc19', 'holyc', 3, 'JIT vs AOT compilation', 'TempleOS compiles HolyC files Just-In-Time directly into RAM when you `#include` them from the command line, making the shell itself a live HolyC REPL.', {
      k: 'choice', q: 'How does the TempleOS command line run commands?', opts: ['It JIT-compiles every line you type as HolyC code', 'It runs Bash scripts', 'It interprets Python bytecode', 'It calls PowerShell'], a: 0
    }),
    L('hc20', 'holyc', 3, 'Single flat address space', 'TempleOS identity-maps physical RAM into a single 64-bit address space shared by all tasks — no per-process page tables.', {
      k: 'choice', q: 'Why can two tasks in TempleOS share pointers directly without IPC?', opts: ['All tasks share one flat identity-mapped address space', 'TempleOS serializes pointers over TCP', 'It runs inside a JVM', 'Pointers are encrypted'], a: 0
    }),
    L('hc21', 'holyc', 3, 'Drawing with Device Contexts (DC)', 'Graphics draw onto a Device Context (`DC`) using `GrLine`, `GrCircle`, and `GrPlot` in 640x480 16-color VGA mode.', {
      k: 'blank', code: 'DC *dc = DCAlias;\ndc->color = BLUE;\n___(dc, 0, 0, 50, 50);', ans: [['GrLine']], hint: 'Graphics function that draws a line.'
    }),
    L('hc22', 'holyc', 3, 'try / catch / throw in HolyC', 'Unlike C, HolyC has built-in exceptions using `try`, `catch`, and `throw` with 8-byte character codes like `throw(\'MyErr\')`.', {
      k: 'blank', code: 'try {\n    ___(\'Fail\');\n} catch {\n    Fs->catch_except = TRUE;\n}', ans: [['throw']], hint: 'Keyword to raise an exception.'
    }),
    P('hcP2', 'holyc', 3, 'Project: Sub-switch with start/end', 'HolyC\'s `switch` lets `start:` and `end:` wrap shared prefix/suffix code around a group of cases. What does this print?', {
      k: 'predict', code: 'I64 n = 2;\nswitch (n) {\n    start:\n        "[";\n        case 1: "one"; break;\n        case 2: "two"; break;\n    end:\n        "]\\n";\n        break;\n}', ans: ['[two]'], hint: 'start prints "[", case 2 prints "two", end prints "]".'
    }),
    L('hc23', 'holyc', 2, 'DolDoc rich source files', 'TempleOS stores HolyC code in DolDoc format, allowing clickable buttons, colors, and inline sprites directly inside source code.', {
      k: 'choice', q: 'What is DolDoc in TempleOS?', opts: ['A hypertext document format used for both docs and HolyC source files', 'A Linux package manager', 'A SQL database engine', 'A network protocol'], a: 0
    }),
    L('hc24', 'holyc', 3, 'Inline x86-64 assembly', 'HolyC embeds 64-bit x86 assembly directly via `asm { ... }` blocks, with `::` exporting a global assembly label.', {
      k: 'blank', code: '___ {\n_FAST_ZERO::\n    XOR RAX, RAX\n    RET\n}', ans: [['asm']], hint: 'Keyword starting an inline assembly block.'
    }),
    L('hc25', 'holyc', 3, 'Compile-time code generation (StreamPrint)', 'Inside `#exe { ... }`, `StreamPrint(...)` injects generated HolyC source text directly into the compiler\'s input stream.', {
      k: 'choice', q: 'What does `StreamPrint` do inside a HolyC `#exe` block?', opts: ['Emits generated HolyC source code into the compiler stream at compile time', 'Prints to a network socket', 'Streams audio to the PC speaker', 'Saves a BMP image'], a: 0
    }),
    L('hc26', 'holyc', 3, 'Operator precedence differences', 'HolyC changes C\'s notorious bitwise precedence: `&`, `^`, and `|` have HIGHER precedence than `==` and `!=`, so `a & 1 == 0` works as expected!', {
      k: 'predict', code: 'I64 a = 4;\nif (a & 1 == 0) "even\\n";\nelse "odd\\n";', ans: ['even'], hint: 'In HolyC, a & 1 is evaluated before == 0.'
    }),
    L('hc27', 'holyc', 3, 'Task local storage (Fs)', 'In TempleOS, the x86 `FS` segment register always points to the current task\'s `CTask` struct (`Fs->...`).', {
      k: 'choice', q: 'What does `Fs` point to in every TempleOS HolyC program?', opts: ['The current task\'s CTask control block', 'The FAT32 boot sector', 'The GPU shader cache', 'The TCP socket table'], a: 0
    }),
    P('hcP3', 'holyc', 3, 'Project: Variadic function with argc/argv', 'HolyC variadic functions (`...`) receive `argc` and `argv` automatically without `<stdarg.h>`! What does `Sum(3, 10, 20, 30)` print?', {
      k: 'predict', code: 'I64 Sum(...) {\n    I64 i, s = 0;\n    for (i = 0; i < argc; i++) s += argv[i];\n    return s;\n}\n"%d\\n", Sum(10, 20, 30);', ans: ['60'], hint: '10 + 20 + 30.'
    })
  ];

  // Fix rP1 blank answer (1 blank accepting '_' or '(_, _)')
  const rp1 = lessons.find(x => x.id === 'rP1');
  if (rp1) rp1.ex.ans = [['_', '(_, _)']];

  const PACK = { meta, units, lessons };
  if (typeof globalThis !== 'undefined') {
    (globalThis._CL_PACKS = globalThis._CL_PACKS || []).push(PACK);
    if (typeof CodeLessons !== 'undefined' && CodeLessons.registerPack) CodeLessons.registerPack(PACK);
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = PACK;
})();
