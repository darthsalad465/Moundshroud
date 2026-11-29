// College-course pack: Modern Systems & Low-Level Track (Zig, Nim, D, Ada, WebAssembly WAT, MASM, Forth)
// Every course progresses from Beginner (1) -> Intermediate (2) -> Advanced (3) with unit lecture guides,
// syntax cheat sheets, mini projects, boss challenges, and free/open-source textbook references.
(() => {
  const L = (id, lang, lv, t, teach, ex, extra) => Object.assign({ id, lang, lv, t, teach, ex }, extra || {});
  const P = (id, lang, lv, t, teach, ex, extra) => Object.assign(L(id, lang, lv, t, teach, ex, extra), { proj: 1 });

  const meta = {
    zig: {
      code: 'CS 325',
      track: 'Modern Systems & Low-Level',
      hours: '30–40 hrs',
      prereq: 'Basic C or systems programming fundamentals',
      summary: 'A complete systems programming course in Zig: explicit allocators, zero hidden control flow, optionals and error unions, slices, defer/errdefer resource cleanup, compile-time execution (comptime), packed structs, and seamless C interoperability.',
      outcomes: [
        'Write deterministic, memory-conscious Zig with zero hidden allocations or hidden control flow',
        'Handle nullability and failure safely with ?T optionals, !T error unions, try, catch, and errdefer',
        'Manage memory cleanly using explicit std.mem.Allocator interfaces (Arena, GPA, FixedBuffer)',
        'Build type-safe generic data structures and reflection utilities using comptime',
        'Interface directly with C libraries via @cImport, extern structs, and built-in cross-compilation'
      ],
      resources: [
        { name: 'Zig Language Reference', kind: 'Official Free Specification', url: 'https://ziglang.org/documentation/master/' },
        { name: 'zig.guide', kind: 'Open-Source Structured Tutorial', url: 'https://zig.guide/' },
        { name: 'Ziglings Exercises', kind: 'Open-Source Practice Suite', url: 'https://codeberg.org/ziglings/exercises' },
        { name: 'Introduction to Zig (Pedro Duarte Faria)', kind: 'Free Open-Source Book', url: 'https://pedropark99.github.io/zig-book/' }
      ]
    },
    nim: {
      code: 'CS 328',
      track: 'Modern Systems & Low-Level',
      hours: '25–35 hrs',
      prereq: 'Basic programming in Python, C, or similar',
      summary: 'A university-level course in Nim: Python-inspired indentation compiled to native C/C++ machine code, Uniform Function Call Syntax (UFCS), deterministic ARC/ORC memory management, algebraic object variants, hygienic templates, and compile-time AST macros.',
      outcomes: [
        'Write expressive, statically typed Nim that compiles to fast standalone native executables',
        'Chain transformations cleanly using UFCS, iterators, sequences, and slices',
        'Model domains safely with objects, ref objects, distinct types, and case object variants',
        'Reason about Nim\'s ARC/ORC move semantics, sink parameters, and zero-overhead memory safety',
        'Extend the language at compile time using generics, templates, and AST-transforming macros'
      ],
      resources: [
        { name: 'Nim Official Tutorial (Parts I–III)', kind: 'Official Free Guide', url: 'https://nim-lang.org/docs/tut1.html' },
        { name: 'Nim Manual', kind: 'Official Language Specification', url: 'https://nim-lang.org/docs/manual.html' },
        { name: 'Nim by Example', kind: 'Open-Source Annotated Examples', url: 'https://nim-by-example.github.io/' },
        { name: 'Nim Basics (Peter Munch-Ellingsen)', kind: 'Free Online Textbook', url: 'https://narimiran.github.io/nim-basics/' }
      ]
    },
    d: {
      code: 'CS 332',
      track: 'Modern Systems & Low-Level',
      hours: '28–38 hrs',
      prereq: 'Basic C, C++, or Java experience helpful',
      summary: 'A comprehensive systems and generic programming course in D (Dlang): slices and dynamic arrays, UFCS pipelines, lazy ranges, design-by-contract, Compile-Time Function Execution (CTFE), templates, string mixins, @safe/@nogc attributes, and BetterC.',
      outcomes: [
        'Write clean, high-performance D combining C-level control with modern productivity',
        'Build zero-allocation lazy data pipelines using InputRanges and std.algorithm/std.range',
        'Apply D\'s function attributes (@safe, pure, nothrow, @nogc) to enforce guarantees at compile time',
        'Generate optimized code at compile time using templates, static if, CTFE, and string mixins',
        'Develop thread-safe concurrent software using thread-local storage (TLS) and std.concurrency'
      ],
      resources: [
        { name: 'Programming in D (Ali Çehreli)', kind: 'Free Open-Source Textbook', url: 'https://ddili.org/ders/d.en/' },
        { name: 'Tour of D', kind: 'Official Interactive Guide', url: 'https://tour.dlang.org/' },
        { name: 'D Language Specification', kind: 'Official Free Reference', url: 'https://dlang.org/spec/spec.html' },
        { name: 'Phobos Standard Library Docs', kind: 'Official API Reference', url: 'https://dlang.org/phobos/' }
      ]
    },
    ada: {
      code: 'CS 345',
      track: 'High-Integrity & Safety-Critical Systems',
      hours: '30–40 hrs',
      prereq: 'Basic procedural programming experience',
      summary: 'A rigorous engineering course in Ada and SPARK for aerospace, rail, medical, and defense software: strict nominal typing, range-constrained scalars, packages and information hiding, discriminants, design-by-contract (Pre/Post), built-in tasking, protected objects, and formal verification.',
      outcomes: [
        'Prevent entire classes of runtime bugs using Ada\'s nominal types, range constraints, and strong enumerations',
        'Architect modular systems with package specifications (.ads), bodies (.adb), and private types',
        'Enforce behavioral invariants using Ada 2012/2022 Pre, Post, and Type_Invariant contracts',
        'Build deterministic concurrent real-time software with tasks, rendezvous, and protected objects',
        'Understand how the SPARK subset enables mathematical proof of absence of runtime errors'
      ],
      resources: [
        { name: 'learn.adacore.com', kind: 'Free Official Interactive Courses (Ada & SPARK)', url: 'https://learn.adacore.com/' },
        { name: 'Ada 2022 Reference Manual (ISO/IEC 8652)', kind: 'Free Official Standard', url: 'https://www.adaic.org/ada-resources/standards/ada22/' },
        { name: 'Ada Programming (Wikibooks)', kind: 'Open-Source Textbook (GFDL/CC)', url: 'https://en.wikibooks.org/wiki/Ada_Programming' },
        { name: 'SPARK User\'s Guide', kind: 'Free Formal Verification Reference', url: 'https://docs.adacore.com/spark2014-docs/html/ug/' }
      ]
    },
    wat: {
      code: 'CS 342',
      track: 'Virtual Machines & Compilers',
      hours: '20–30 hrs',
      prereq: 'Basic assembly or data structures (stacks, binary numbers)',
      summary: 'A deep dive into WebAssembly Text Format (WAT) and the WebAssembly virtual machine: stack-machine execution, S-expressions, structured control flow (block/loop/br), sandboxed linear memory, indirect call tables, WASI system interfaces, SIMD, and binary bytecode encoding.',
      outcomes: [
        'Hand-write and trace WebAssembly modules directly in WAT S-expression syntax',
        'Implement loops, conditionals, and early exits using structured control flow (block, loop, if, br_if)',
        'Manage sandboxed linear memory safely with i32.load, i32.store, data segments, and memory.grow',
        'Compose host-guest boundaries using imports, exports, globals, and indirect function tables',
        'Understand Wasm validation, LEB128 binary encoding, WASI capabilities, and security sandboxing'
      ],
      resources: [
        { name: 'WebAssembly Core Specification (W3C)', kind: 'Official Free Standard', url: 'https://webassembly.github.io/spec/core/' },
        { name: 'MDN: Understanding WebAssembly Text Format', kind: 'Free Open Documentation', url: 'https://developer.mozilla.org/en-US/docs/WebAssembly/Understanding_the_text_format' },
        { name: 'WABT (WebAssembly Binary Toolkit)', kind: 'Open-Source Tools (wat2wasm / wasm2wat)', url: 'https://github.com/WebAssembly/wabt' },
        { name: 'WASI (WebAssembly System Interface)', kind: 'Open Standard Docs', url: 'https://wasi.dev/' }
      ]
    },
    masm: {
      code: 'CS 352',
      track: 'Systems & Reverse Engineering',
      hours: '30–40 hrs',
      prereq: 'Binary & Hex (CS 150) and basic x86 assembly concepts',
      summary: 'A complete course in Microsoft Macro Assembler (MASM / ml & ml64) for Windows x86 and x64 systems programming: Intel syntax, segments, data directives, memory addressing, PROC/PROTO/INVOKE, calling conventions (stdcall, cdecl, Windows x64 fastcall), structs, macros, Win32/Win64 API calls, and Windows PE reverse engineering.',
      outcomes: [
        'Write and assemble clean MASM programs using .data, .code, PROC, PROTO, and INVOKE directives',
        'Master x86/x64 addressing modes, PTR size overrides, OFFSET, ADDR, and LEA',
        'Implement structured control flow with EFLAGS, conditional jumps, and MASM .IF/.WHILE directives',
        'Apply Windows calling conventions (stdcall on x86, RCX/RDX/R8/R9 + 32-byte shadow space on x64)',
        'Analyze MASM/MSVC disassembly, stack frames, and Win32/Win64 API call boundaries'
      ],
      resources: [
        { name: 'Microsoft Macro Assembler (MASM) Reference', kind: 'Official Free Documentation', url: 'https://learn.microsoft.com/en-us/cpp/assembler/masm/microsoft-macro-assembler-reference' },
        { name: 'x64 Software Conventions (Microsoft Docs)', kind: 'Official ABI Specification', url: 'https://learn.microsoft.com/en-us/cpp/build/x64-software-conventions' },
        { name: 'The Art of Assembly Language (Randall Hyde)', kind: 'Free Classic Textbook', url: 'https://www.plantation-productions.com/Webster/' },
        { name: 'Win32 Assembly Community (Iczelion Tutorials)', kind: 'Free Classic Win32 MASM Guide', url: 'https://www.masm32.com/' }
      ]
    },
    forth: {
      code: 'CS 348',
      track: 'Stack Machines & Embedded Systems',
      hours: '20–30 hrs',
      prereq: 'Basic programming fundamentals',
      summary: 'A complete course in Forth — the ultra-compact, extensible stack language powering spacecraft, bootloaders (Open Firmware), and embedded controllers: Reverse Polish Notation, data and return stack manipulation, word factoring, structured loops, raw memory cells, dictionary internals, CREATE/DOES> defining words, and IMMEDIATE compiler extensions.',
      outcomes: [
        'Think fluently in Reverse Polish Notation and trace stack effects using ( before -- after ) notation',
        'Factor complex logic into tiny, composable Forth words using DUP, SWAP, OVER, ROT, and >R/R>',
        'Write structured conditionals and loops (IF/ELSE/THEN, DO/LOOP, BEGIN/UNTIL, BEGIN/WHILE/REPEAT)',
        'Manage raw memory with VARIABLE, CONSTANT, ALLOT, @ (fetch), ! (store), and C@/C!',
        'Extend the Forth compiler itself using CREATE/DOES>, IMMEDIATE, POSTPONE, and execution tokens'
      ],
      resources: [
        { name: 'Starting Forth (Leo Brodie)', kind: 'Free Classic Book (Forth Inc.)', url: 'https://www.forth.com/starting-forth/' },
        { name: 'Thinking Forth (Leo Brodie)', kind: 'Free Open-Source Design Book', url: 'https://thinking-forth.sourceforge.net/' },
        { name: 'Forth 2012 Standard', kind: 'Official Free Specification', url: 'https://forth-standard.org/' },
        { name: 'Gforth Manual (GNU)', kind: 'Free Official GNU Documentation', url: 'https://gforth.org/manual/' }
      ]
    }
  };

  const units = {
    zig: [
      ['Foundations, Types & Printing', 'const vs var; explicit integer widths; floats & bools; std.debug.print; type coercion; undefined', 'zg1 zg2 zg4 zg5 zg13', {
        overview: 'Zig is a statically typed systems language designed as a safer, clearer successor to C. There is no hidden control flow, no hidden memory allocations, and no implicit integer narrowing. Variables default to `const`, and integer types state their exact bit width (`u8`, `i32`, `u64`, `usize`).',
        syntax: 'const std = @import("std");\nconst port: u16 = 8080;\nvar count: usize = 0;\nstd.debug.print("port={d}\\n", .{port});',
        pitfalls: 'Zig rejects unused variables and unused function parameters as compile errors — assign intentionally unused values to `_ = x;`.'
      }],
      ['Control Flow, Optionals & Error Unions', 'if/else expressions; while/for loops; switch exhaustiveness; ?T optionals & orelse; !T error unions, try & catch', 'zg6 zg7 zg14 zg15 zg16', {
        overview: 'Instead of null pointers and exceptions, Zig encodes absence as `?T` (optionals) and failure as `!T` (error unions). Unwrapping happens explicitly with `if (opt) |val|`, `orelse`, `try`, or `catch`. `switch` is an expression and must cover every possible value.',
        syntax: 'const n = maybe_val orelse 0;\nconst file = try openFile(path);\nconst label = switch (code) { 200 => "OK", 404 => "Not Found", else => "Other" };',
        pitfalls: 'Forgetting to handle an error union is a compile error — you cannot silently ignore a returned `!T` like an errno in C.'
      }],
      ['Arrays, Slices, Structs & Tagged Unions', 'fixed arrays; slices []T & sentinel-terminated [:0]const u8; structs & methods; enums; tagged unions', 'zg8 zg17 zg18 zg19 zg20', {
        overview: 'A Zig slice `[]T` bundles a pointer and a runtime length (`slice.len`), eliminating C\'s length-loss bug. Structs can hold methods and default field values, while `union(enum)` gives you safe, exhaustive algebraic data types.',
        syntax: 'const Point = struct {\n    x: f64, y: f64,\n    pub fn norm2(self: Point) f64 { return self.x * self.x + self.y * self.y; }\n};\nconst Msg = union(enum) { ping: void, data: []const u8 };',
        pitfalls: 'String literals in Zig have type `*const [N:0]u8` (pointer to null-terminated byte array), which coerces cleanly to `[]const u8`.'
      }],
      ['Memory, Allocators, defer & errdefer', 'stack vs heap; explicit std.mem.Allocator; defer LIFO cleanup; errdefer rollback; ArenaAllocator & GPA', 'zg9 zg10 zg11 zg21 zgP2', {
        overview: 'Zig has no global hidden `malloc`. Any function that allocates heap memory accepts an `allocator: std.mem.Allocator` parameter. `defer` runs cleanup unconditionally on scope exit (in LIFO order), and `errdefer` runs only when returning an error.',
        syntax: 'const buf = try allocator.alloc(u8, 64);\ndefer allocator.free(buf);\nconst obj = try allocator.create(Node);\nerrdefer allocator.destroy(obj);',
        pitfalls: 'Never return a slice pointing to a local stack array — the stack frame disappears on return! Allocate with an `Allocator` instead.'
      }],
      ['Comptime, Generics & Reflection', 'comptime parameters; generic functions & types; @TypeOf & @typeInfo; inline for; compile-time validation', 'zg3 zg22 zg23 zg24 zgP1', {
        overview: 'Zig replaces C macros, C++ templates, and build-time code generators with a single mechanism: `comptime`. Regular Zig code runs at compile time, types are first-class values of type `type`, and generic containers are just functions returning a `struct`.',
        syntax: 'fn Stack(comptime T: type) type {\n    return struct { items: []T };\n}\ncomptime { if (@sizeOf(usize) < 4) @compileError("32-bit+ required"); }',
        pitfalls: 'A `comptime` parameter cannot depend on a runtime value — if you need runtime dispatch, pass a normal parameter or tagged union.'
      }],
      ['C Interop, Testing, Packed Structs & Systems', 'test blocks & std.testing; packed structs for wire/register layouts; @cImport & extern; cross-compilation; build.zig', 'zg12 zg25 zg26 zg27 zgP3', {
        overview: 'Zig ships with a built-in unit test runner, bit-exact `packed struct` layouts for hardware registers and network headers, direct C header import via `@cImport`, and zero-setup cross-compilation (`zig build -Dtarget=...`).',
        syntax: 'const Flags = packed struct(u8) { read: bool, write: bool, exec: bool, _pad: u5 = 0 };\ntest "bit size" {\n    try std.testing.expectEqual(@as(usize, 1), @sizeOf(Flags));\n}',
        pitfalls: 'Regular `struct` lets Zig reorder fields for optimal alignment; use `extern struct` for C ABI layout and `packed struct` for exact bit fields.'
      }]
    ],
    nim: [
      ['Foundations, Variables & Control Flow', 'echo; var/let/const; indentation blocks; ranges & for/while loops; case statements; strict typing', 'nm1 nm2 nm3 nm4 nm5', {
        overview: 'Nim combines Python-like indentation and readability with C-level native performance. `var` is mutable, `let` is single-assignment runtime immutable, and `const` is evaluated at compile time.',
        syntax: 'const MaxUsers = 100\nlet name = "Ada"\nvar score = 0\nfor i in 1..5:\n  score += i\necho name, ": ", score',
        pitfalls: 'Nim identifiers are style-insensitive after the first character (`myVar` and `my_var` refer to the same symbol!).'
      }],
      ['Procedures, UFCS & Functional Style', 'proc & result variable; Uniform Function Call Syntax (UFCS); iterators; discard; lambdas & sequtils', 'nm6 nm7 nm8 nm9 nmP1', {
        overview: 'Every Nim `proc` returning a value automatically defines an implicit `result` variable initialized to its type\'s zero value. Uniform Function Call Syntax lets you write `f(x, y)` as `x.f(y)`, enabling clean left-to-right pipelines.',
        syntax: 'proc double(x: int): int =\n  result = x * 2\n\necho 5.double.double  # 20 via UFCS',
        pitfalls: 'Ignoring a non-void return value is a compile error in Nim — explicitly write `discard myProc()` when you intend to drop the result.'
      }],
      ['Data Structures, Sequences & Objects', 'arrays & seq[T]; slices; tables; objects & ref objects; case object variants; distinct types', 'nm10 nm11 nm12 nm13 nm14', {
        overview: 'Fixed-size `array[N, T]` lives on the stack, while `seq[T]` is a resizable heap sequence. Nim\'s `object` is a value type (like a C struct) and `object of RootObj` or `case` variants give you safe, zero-cost tagged unions.',
        syntax: 'type\n  Point = object\n    x, y: float\n  ShapeKind = enum skCircle, skRect\nvar nums = @[10, 20, 30]\nnums.add(40)',
        pitfalls: 'Using `newSeq` or `@[...]` creates a heap `seq`, whereas `[1, 2, 3]` is a fixed-size stack `array`.'
      }],
      ['Memory Management: ARC/ORC, Refs & Pointers', 'ARC/ORC deterministic destructors; move semantics & sink; ref vs ptr; var parameters; zero-GC systems code', 'nm15 nm16 nm17 nm18 nm19', {
        overview: 'Modern Nim uses ARC (Automatic Reference Counting) and ORC (ARC + cycle collector) by default. Instead of stop-the-world GC pauses, Nim inserts deterministic move operations and destructor calls (`=destroy`) at compile time.',
        syntax: 'proc take(s: sink string) = echo s\nvar p: ptr int = addr(x) # untraced raw pointer\nvar r: ref Node = new(Node) # traced reference',
        pitfalls: '`ref T` is managed by ARC/ORC, while `ptr T` is an unmanaged raw C pointer — never confuse the two!'
      }],
      ['Generics, Templates & AST Macros', 'generic procs & types; static[T]; hygienic templates; compile-time AST macros; import macros', 'nm20 nm21 nm22 nm23 nmP2', {
        overview: 'Nim has a three-tier metaprogramming ladder: generics for parametric polymorphism, templates for hygienic AST substitution, and `macro` for full compile-time Nim code that inspects and rewrites the compiler\'s Abstract Syntax Tree.',
        syntax: 'template repeat(n: int, body: untyped) =\n  for _ in 0 ..< n:\n    body\n\nrepeat(3):\n  echo "hi"',
        pitfalls: 'Templates substitute AST nodes, so an `untyped` parameter evaluated twice runs its expression twice unless bound to a local variable.'
      }],
      ['FFI, Async, Pragmas & Systems Engineering', 'importc/exportc C FFI; {.inline.} & {.noSideEffect.} pragmas; asyncdispatch; compile-time staticExec; release builds', 'nm24 nm25 nm26 nm27 nmP3', {
        overview: 'Because Nim compiles to C, C++, or JavaScript, calling C libraries requires only a one-line `{.importc.}` pragma. Pragmas (`{. ... .}`) also control memory layout, side-effect tracking (`func`), and compiler optimizations.',
        syntax: 'proc puts(s: cstring): cint {.importc, header: "<stdio.h>".}\ndiscard puts("Hello from C!")\nfunc pureAdd(a, b: int): int = a + b',
        pitfalls: 'Always compile benchmarks and production binaries with `nim c -d:release` — debug builds include overflow and bounds checks.'
      }]
    ],
    d: [
      ['Foundations, Modules & Slices', 'writeln; import & modules; dynamic arrays & slices; auto type inference; immutable vs const; default init', 'd1 d2 d3 d4 d5', {
        overview: 'D is a multi-paradigm systems language that evolves C++ with clean modules, built-in slices, compile-time reflection, and optional garbage collection. Every variable in D is automatically default-initialized (no uninitialized garbage!).',
        syntax: 'import std.stdio;\nvoid main() {\n    int[] a = [10, 20, 30, 40];\n    auto mid = a[1 .. 3]; // [20, 30]\n    writeln(mid);\n}',
        pitfalls: 'In D, `float` and `double` default-initialize to `NaN` (not `0.0`) so uninitialized math bugs are caught immediately!'
      }],
      ['Functions, UFCS & Control Flow', 'foreach & ref foreach; UFCS chaining; scope(exit/failure); pure & nothrow; default & ref parameters', 'd6 d7 d8 d9 dP1', {
        overview: 'D\'s Uniform Function Call Syntax (UFCS) lets any free function `f(a, b)` be called as `a.f(b)`. Combined with `scope(exit)` for deterministic cleanup and `foreach`, D code reads cleanly without sacrificing speed.',
        syntax: 'import std.algorithm, std.stdio;\nscope(exit) writeln("cleanup");\nforeach (i, val; [10, 20]) writeln(i, ":", val);',
        pitfalls: 'Modifying the loop variable in `foreach (x; arr)` modifies a copy; use `foreach (ref x; arr)` to mutate elements in place.'
      }],
      ['Structs, Classes & Memory Safety', 'value structs vs reference classes; @safe/@trusted/@system; immutable & const; RAII destructors; contracts (in/out)', 'd10 d11 d12 d13 d14', {
        overview: 'D cleanly separates value types (`struct`, stack-allocated, deterministic RAII) from polymorphic reference types (`class`, single inheritance + interfaces). Function attributes `@safe`, `@trusted`, and `@system` enforce memory safety statically.',
        syntax: 'struct Vec2 { double x = 0, y = 0; }\nint div(int a, int b) in (b != 0) {\n    return a / b;\n}',
        pitfalls: 'Unlike C++, `struct` and `class` are NOT interchangeable in D: structs have no inheritance and copy by value; classes are always references.'
      }],
      ['Ranges & Functional Pipelines', 'InputRange (empty/front/popFront); lazy evaluation; map/filter/reduce; iota & take; zero-allocation pipelines', 'd15 d16 d17 d18 d19', {
        overview: 'Instead of C++ iterator pairs, D\'s standard library (Phobos) is built on Ranges — objects exposing `empty`, `front`, and `popFront()`. Ranges compose lazily with UFCS so pipelines allocate zero intermediate arrays.',
        syntax: 'import std.range, std.algorithm;\nauto total = iota(1, 10)\n    .filter!(x => x % 2 == 0)\n    .map!(x => x * x)\n    .sum;',
        pitfalls: 'Lazy ranges compute elements on demand — call `.array` only when you actually need to materialize a slice in memory.'
      }],
      ['Templates, CTFE & String Mixins', 'template syntax !(T); static if; Compile-Time Function Execution (CTFE); mixin() code generation; template constraints', 'd20 d21 d22 d23 dP2', {
        overview: 'D uses `!(...)` for template instantiation (avoiding C++\'s `< >` parsing ambiguities), `static if` for compile-time branching, CTFE to run ordinary D functions at compile time, and `mixin(...)` to compile generated strings as D code.',
        syntax: 'T clamp(T)(T x, T lo, T hi) if (is(T : real)) {\n    return x < lo ? lo : (x > hi ? hi : x);\n}\nenum fact5 = factorial(5); // computed at compile time!',
        pitfalls: '`enum` on a single variable declares a compile-time manifest constant (computed via CTFE), not a runtime global.'
      }],
      ['Concurrency, @nogc, BetterC & C Interop', 'TLS by default & shared; std.concurrency message passing; @nogc; -betterC subset; extern(C) & ImportC', 'd24 d25 d26 d27 dP3', {
        overview: 'Global variables in D are thread-local (TLS) by default, eliminating accidental data races. For kernels, embedded targets, and low-latency code, `@nogc` forbids GC allocations and `-betterC` compiles D without any runtime dependency.',
        syntax: 'extern(C) int puts(const char* s) @nogc nothrow;\nvoid work() @nogc nothrow {\n    puts("Zero GC!");\n}',
        pitfalls: 'Attempting to append to a dynamic array (`arr ~= x`) inside a `@nogc` function is a compile error because resizing uses the GC.'
      }]
    ],
    ada: [
      ['High-Integrity Foundations & Compilation', 'Ada.Text_IO.Put_Line; strong static checks; aerospace/safety-critical domains; with/use clauses; procedure structure', 'ad1 ad2 ad3 ad4 ad5', {
        overview: 'Ada was engineered for mission-critical systems — avionics, satellites, rail signaling, and medical devices — where silent undefined behavior is unacceptable. Readability, explicitness, and compile-time + runtime checks are first-class.',
        syntax: 'with Ada.Text_IO; use Ada.Text_IO;\nprocedure Hello is\n   Count : Integer := 0;\nbegin\n   Put_Line ("Ready");\nend Hello;',
        pitfalls: 'Ada uses `:=` for assignment and `=` for equality comparison — you can never accidentally write `if (x = 5)` like in C!'
      }],
      ['Strong Typing, Ranges & Enumerations', 'nominal types (type X is new ...); range constraints; subtypes; modular wraparound types; enumerations & attributes', 'ad6 ad7 ad8 ad9 adP1', {
        overview: 'In Ada, two distinct numeric types (e.g., `Meters` and `Seconds`) cannot be mixed accidentally even if both are integers. Range constraints like `type Percent is range 0 .. 100;` automatically guard against out-of-bounds values.',
        syntax: 'type Percent is range 0 .. 100;\ntype Color is (Red, Green, Blue);\nsubtype Warm is Color range Red .. Green;',
        pitfalls: 'Exceeding a variable\'s declared range raises `Constraint_Error` immediately rather than silently corrupting adjacent data.'
      }],
      ['Subprograms, Parameter Modes & Packages', 'procedure vs function; in / out / in out parameter modes; package spec (.ads) & body (.adb); private types; control flow', 'ad10 ad11 ad12 ad13 ad14', {
        overview: 'Ada distinguishes `procedure` (performs an action, returns nothing) from `function` (returns a value). Parameters declare their data flow (`in`, `out`, `in out`). Packages separate public interface (`.ads`) from hidden implementation (`.adb`).',
        syntax: 'package Counter is\n   procedure Inc (Value : in out Natural);\n   function Double (X : Integer) return Integer;\nend Counter;',
        pitfalls: 'An `in` parameter is strictly read-only — attempting to assign to it inside a subprogram is rejected at compile time.'
      }],
      ['Arrays, Records, Discriminants & Access Types', 'custom-indexed arrays; unconstrained array types; records; discriminated variant records; access types & not null', 'ad15 ad16 ad17 ad18 ad19', {
        overview: 'Ada arrays can be indexed by any discrete type (including ranges like `1 .. 10` or enumerations like `Day`). Every array carries its `\'First`, `\'Last`, and `\'Range` attributes, eliminating off-by-one and buffer-overflow bugs.',
        syntax: 'type Temps is array (1 .. 7) of Float;\nfor I in T\'Range loop\n   Total := Total + T (I);\nend loop;',
        pitfalls: 'Ada strings are 1-based (`String` is `array (Positive range <>) of Character`) — indexing `S (0)` raises `Constraint_Error`!'
      }],
      ['Generics, Exceptions & Design by Contract', 'generic packages/subprograms; exception handlers (when Constraint_Error =>); Pre/Post contracts; Type_Invariant; Static_Predicate', 'ad20 ad21 ad22 ad23 adP2', {
        overview: 'Ada 2012/2022 builds Design by Contract directly into the language with `Pre`, `Post`, and `Type_Invariant` aspects. Generics provide type-safe parameterization, and structured `exception` blocks handle faults deterministically.',
        syntax: 'function Sqrt_Int (N : Integer) return Natural\n   with Pre  => N >= 0,\n        Post => Sqrt_Int\'Result * Sqrt_Int\'Result <= N;',
        pitfalls: 'Don\'t forget `pragma Assertion_Policy (Check);` (or `-gnata` in GNAT) when you want `Pre`/`Post` contracts checked at runtime.'
      }],
      ['Tasking, Protected Objects, SPARK & Real-Time', 'task types & rendezvous (entry/accept); protected objects; delay until; SPARK formal proof subset; Ravenscar profile', 'ad24 ad25 ad26 ad27 adP3', {
        overview: 'Concurrency is built directly into Ada: `task` defines concurrent threads, `protected` objects provide deadlock-resistant mutual exclusion, and `delay until` gives drift-free real-time scheduling. SPARK adds mathematical proof of zero runtime errors.',
        syntax: 'protected Shared_Count is\n   procedure Increment;\n   function Value return Natural;\nprivate\n   N : Natural := 0;\nend Shared_Count;',
        pitfalls: 'Use `delay until Next_Time;` instead of relative `delay 0.1;` in periodic real-time loops to avoid cumulative timing drift.'
      }]
    ],
    wat: [
      ['Stack Machine & S-Expression Basics', 'stack execution model; i32.const & i32.add; .wat vs .wasm; folded vs flat S-expressions; module structure', 'wa1 wa2 wa3 wa4 wa9', {
        overview: 'WebAssembly (Wasm) is a portable, typed stack-machine bytecode running in browsers, edge runtimes, and WASI hosts. WAT is its human-readable S-expression text format, where instructions push and pop operands on an implicit value stack.',
        syntax: '(module\n  (func (export "add") (param $a i32) (param $b i32) (result i32)\n    local.get $a\n    local.get $b\n    i32.add))',
        pitfalls: 'Every Wasm function is statically validated — leaving extra values on the stack or popping the wrong type fails module validation before execution.'
      }],
      ['Functions, Locals, Exports & Tracing', 'local.get / local.set / local.tee; param & result; export; call; tracing stack depth', 'wa5 wa6 wa10 wa11 waP1', {
        overview: 'Functions declare typed `param`s, `result`s, and `local` variables (default-initialized to zero). `local.set` pops the top of the stack into a local, while `local.tee` stores it AND leaves a copy on the stack.',
        syntax: '(func $sq (param $x i32) (result i32)\n  (local $tmp i32)\n  local.get $x\n  local.tee $tmp\n  local.get $tmp\n  i32.mul)',
        pitfalls: 'All `(local ...)` declarations must appear at the very top of a `(func ...)` body before any executable instructions.'
      }],
      ['Structured Control Flow: block, loop, if, br', 'structured control flow (no arbitrary goto); if/else; block & br; loop backward branches; br_if & br_table', 'wa12 wa13 wa14 wa15 wa16', {
        overview: 'Unlike native x86 assembly, WebAssembly forbids arbitrary `jmp` instructions. All control flow uses structured `block`, `loop`, and `if` constructs. `br` to a `block` jumps to its END; `br` to a `loop` jumps back to its START!',
        syntax: '(loop $again\n  ;; body\n  local.get $i\n  i32.const 10\n  i32.lt_s\n  br_if $again)',
        pitfalls: 'The #1 WAT surprise: `br $blk` exits a `block`, whereas `br $lp` REPEATS a `loop`. Nest a `loop` inside a `block` to get both break and continue.'
      }],
      ['Linear Memory, Load/Store & Sandboxing', '64 KiB memory pages; sandboxing; i32.load / i32.store; data segments; memory.size & memory.grow', 'wa7 wa8 wa17 wa18 wa19', {
        overview: 'WebAssembly linear memory is a contiguous, bounds-checked byte array allocated in 64 KiB pages. Out-of-bounds loads or stores trap immediately instead of leaking host memory, and code lives in a completely separate space from data.',
        syntax: '(memory (export "mem") 1)\n(data (i32.const 0) "Hi!")\n;; store 42 at byte offset 8:\ni32.const 8\ni32.const 42\ni32.store',
        pitfalls: 'WebAssembly linear memory is always little-endian, and `i32.store` expects `[address, value]` on the stack (address pushed FIRST).'
      }],
      ['Globals, Tables, Indirect Calls & Imports', 'import from host; global & mut globals; funcref tables; call_indirect; multi-value returns', 'wa20 wa21 wa22 wa23 waP2', {
        overview: 'Wasm modules are isolated by default: they can only interact with the outside world through explicit `(import ...)` and `(export ...)` declarations. Function pointers work via typed `(table ... funcref)` and `call_indirect`.',
        syntax: '(import "env" "log" (func $log (param i32)))\n(global $counter (mut i32) (i32.const 0))\n(table 2 funcref)',
        pitfalls: 'All `(import ...)` declarations must precede any non-imported function, memory, table, or global definitions in a module.'
      }],
      ['Numeric Types, SIMD, WASI & Binary Encoding', 'i32/i64/f32/f64 signed vs unsigned ops; v128 SIMD; WASI capability security; LEB128 & binary sections; traps & validation', 'wa24 wa25 wa26 wa27 waP3', {
        overview: 'WebAssembly distinguishes signed (`_s`) from unsigned (`_u`) operations at the instruction level (`i32.div_s` vs `i32.div_u`), supports 128-bit SIMD (`v128`), encodes integers in compact LEB128 in `.wasm` binaries, and uses WASI for capability-based OS access.',
        syntax: ';; signed vs unsigned comparison:\nlocal.get $a\nlocal.get $b\ni32.lt_u  ;; unsigned <\n;; magic header of .wasm binary: 00 61 73 6D 01 00 00 00',
        pitfalls: 'Integer division by zero (`i32.div_s`) or signed overflow (`INT32_MIN / -1`) triggers a deterministic Wasm trap.'
      }]
    ],
    masm: [
      ['MASM Syntax, Registers & Memory Segments', 'Intel syntax (dest, src); mov; general-purpose registers; .data/.code/.stack segments; .model flat & comments', 'masm1 masm2 masm3 masm4 masm5', {
        overview: 'Microsoft Macro Assembler (MASM) uses Intel syntax (`instruction destination, source`) and organizes programs into logical segments (`.data`, `.data?`, `.const`, `.code`). Understanding EAX/EBX/ECX/EDX and RAX–R15 is essential for Windows internals and reverse engineering.',
        syntax: '.386\n.model flat, stdcall\n.data\n    msg BYTE "Hello", 0\n.code\nmain PROC\n    mov eax, 42\n    ret\nmain ENDP\nEND main',
        pitfalls: 'In Intel/MASM syntax, the DESTINATION is always on the LEFT (`mov eax, 5` puts 5 into EAX) — the opposite of AT&T/GAS syntax!'
      }],
      ['Data Directives, Addressing & Arithmetic', 'BYTE/WORD/DWORD/QWORD; OFFSET & LEA; PTR size overrides; ADD/SUB/INC/DEC/IMUL/DIV; memory operands', 'masm6 masm7 masm8 masm9 masmP1', {
        overview: 'MASM defines typed storage with `BYTE`, `WORD`, `DWORD`, and `QWORD` (or `DB`/`DW`/`DD`/`DQ`). Unlike NASM, referencing a bare label `mov eax, myVar` loads its VALUE; use `OFFSET myVar` or `lea eax, myVar` to get its address.',
        syntax: 'count DWORD 10\nmov eax, count          ; loads value 10\nmov esi, OFFSET count   ; loads address of count\nmov DWORD PTR [esi], 20 ; explicit size override',
        pitfalls: 'In MASM, `mov eax, var` dereferences `var` (loads the memory contents), whereas in NASM it loads the address! Always use `OFFSET` or `LEA` in MASM when you want an address.'
      }],
      ['Flags, Jumps, Loops & High-Level Directives', 'EFLAGS (ZF, CF, SF, OF); CMP & TEST; signed (JL/JG) vs unsigned (JB/JA) jumps; LOOP; .IF/.WHILE directives', 'masm10 masm11 masm12 masm13 masm14', {
        overview: 'Comparisons (`CMP` and `TEST`) update CPU status flags without storing the arithmetic result. MASM also provides high-level structured directives (`.IF`, `.ELSE`, `.WHILE`) that assemble cleanly into `CMP` and conditional jump instructions.',
        syntax: 'cmp eax, ebx\njg  greater_label   ; signed >\ntest eax, eax\njz  is_zero\n.IF eax == 0\n    inc ecx\n.ENDIF',
        pitfalls: 'Use `JL`/`JG` for signed integers and `JB`/`JA` for unsigned integers — mixing them up causes subtle bugs when the sign bit is set!'
      }],
      ['Stack, PROC, PROTO, INVOKE & Calling Conventions', 'PUSH/POP & ESP/EBP stack frames; PROC & LOCAL; PROTO & INVOKE; stdcall vs cdecl; callee-saved registers', 'masm15 masm16 masm17 masm18 masm19', {
        overview: 'MASM automates stack frame management with `PROC`, `LOCAL`, `PROTO`, and `INVOKE`. `INVOKE` type-checks argument counts and pushes parameters in the exact order required by the calling convention (`stdcall` or `cdecl`).',
        syntax: 'AddNums PROTO :DWORD, :DWORD\nAddNums PROC a:DWORD, b:DWORD\n    mov eax, a\n    add eax, b\n    ret\nAddNums ENDP\nINVOKE AddNums, 3, 4',
        pitfalls: 'In `stdcall` (Win32 API), the CALLEE cleans the stack (`ret 8`); in `cdecl` (C), the CALLER cleans the stack (`add esp, 8`).'
      }],
      ['Structs, Macros, String Ops & Bit Manipulation', 'STRUCT / ENDS; MACRO / ENDM & LOCAL labels; SHL/SHR/SAR/AND/OR/XOR; REP MOVSB/SCASB; bitfields', 'masm20 masm21 masm22 masm23 masmP2', {
        overview: 'MASM\'s macro engine (`MACRO ... ENDM`) and `STRUCT` definitions make large assembly codebases maintainable. Hardware string instructions (`REP MOVSB`, `REPNE SCASB`) and shift/bitwise ops power high-speed memory routines.',
        syntax: 'Point STRUCT\n    x DWORD ?\n    y DWORD ?\nPoint ENDS\nZeroReg MACRO reg\n    xor reg, reg\nENDM',
        pitfalls: 'Always declare internal labels inside a `MACRO` with `LOCAL lbl` — otherwise invoking the macro twice causes a duplicate label error!'
      }],
      ['x64 MASM (ml64), Win32/Win64 API & Reverse Engineering', 'ml64 64-bit mode; Windows x64 ABI (RCX, RDX, R8, R9 + 32-byte shadow space); 16-byte stack alignment; WinAPI; MSVC disassembly', 'masm24 masm25 masm26 masm27 masmP3', {
        overview: '64-bit MASM (`ml64.exe`) drops `.model` and `INVOKE` in favor of the unified Windows x64 fastcall ABI: the first 4 integer/pointer arguments go in `RCX, RDX, R8, R9`, the caller reserves 32 bytes of shadow space, and `RSP` must be 16-byte aligned before `CALL`.',
        syntax: 'sub rsp, 40        ; 32-byte shadow space + 8-byte alignment\nxor rcx, rcx       ; exit code 0\ncall ExitProcess',
        pitfalls: 'Forgetting the 32-byte shadow space (`sub rsp, 20h`) or breaking 16-byte stack alignment crashes Win64 API calls that use SSE/XMM instructions.'
      }]
    ],
    forth: [
      ['RPN, Data Stack & First Words', 'Reverse Polish Notation; data stack; . & .S; colon definitions (: ... ;); comments ( ... ) & \\', 'forth1 forth2 forth3 forth4 forth9', {
        overview: 'Forth is an interactive, extensible stack-based language with almost zero syntax: whitespace separates "words" executed left-to-right against a Last-In-First-Out (LIFO) data stack. New words are defined with `: name ... ;`.',
        syntax: ': SQUARE ( n -- n^2 ) DUP * ;\n5 SQUARE .  \\ prints 25\n.S          \\ inspect stack non-destructively',
        pitfalls: 'Spaces are mandatory around EVERY Forth token — `:SQUARE` or `(n--n)` will fail because Forth parses strictly by whitespace!'
      }],
      ['Stack Gymnastics & Word Factoring', 'DUP, SWAP, DROP, OVER; ROT & NIP/TUCK; 2DUP/2SWAP; stack effect comments ( a b -- c ); factoring', 'forth5 forth6 forth7 forth10 forthP1', {
        overview: 'Mastering Forth means keeping the stack shallow (typically 2–4 items) using standard stack operators (`DUP`, `SWAP`, `OVER`, `ROT`, `DROP`) and factoring logic into tiny, readable words with clear `( before -- after )` stack comments.',
        syntax: ': AVG ( a b -- avg ) + 2 / ;\n: HYPOT2 ( a b -- a^2+b^2 ) DUP * SWAP DUP * + ;',
        pitfalls: 'If you find yourself juggling 6 items deep on the stack, stop and factor the word into smaller helpers or use the return stack.'
      }],
      ['Logic, Comparisons & Conditionals', 'TRUE (-1) & FALSE (0); = < > 0=; AND/OR/INVERT; IF ... ELSE ... THEN; CASE ... ENDCASE', 'forth8 forth11 forth12 forth13 forth14', {
        overview: 'In standard Forth, `FALSE` is `0` and `TRUE` is `-1` (all bits set), so bitwise `AND`, `OR`, and `INVERT` work identically as logical operators! `IF` consumes the top of stack and branches; `THEN` marks where execution rejoins.',
        syntax: ': ABS-VAL ( n -- |n| )\n  DUP 0 < IF NEGATE THEN ;\n: SIGN ( n -- -1|0|1 )\n  DUP 0 < IF DROP -1 ELSE 0 > IF 1 ELSE 0 THEN THEN ;',
        pitfalls: 'In Forth, `THEN` means "what happens AFTER the `IF` finishes" (like `endif`), NOT the true branch! The true branch goes right after `IF`.'
      }],
      ['Loops, Return Stack & Recursion', 'DO ... LOOP & I/J; +LOOP; BEGIN ... UNTIL; BEGIN ... WHILE ... REPEAT; >R / R> / R@; RECURSE', 'forth15 forth16 forth17 forth18 forth19', {
        overview: 'Forth provides definite counted loops (`limit start DO ... LOOP` with index `I`) and indefinite loops (`BEGIN ... UNTIL` and `BEGIN ... WHILE ... REPEAT`). A second stack — the Return Stack (`>R`, `R>`, `R@`) — gives temporary storage and holds return addresses.',
        syntax: ': SUM-TO ( n -- sum )\n  0 SWAP 1+ 1 DO I + LOOP ;\n: FACT ( n -- n! )\n  DUP 2 < IF DROP 1 ELSE DUP 1- RECURSE * THEN ;',
        pitfalls: 'Every `>R` inside a word MUST be balanced by an `R>` before the word exits — otherwise `;` returns to your data instead of the caller address and crashes!'
      }],
      ['Memory, Variables, Constants & Strings', 'VARIABLE & @ / !; CONSTANT; ALLOT & CELLS; C@ / C!; S" strings & TYPE; +!', 'forth20 forth21 forth22 forth23 forthP2', {
        overview: 'A Forth `VARIABLE` pushes its memory address onto the stack; `@` ("fetch") reads a cell from an address and `!` ("store") writes `value addr !`. `ALLOT` reserves contiguous bytes/cells for arrays, and `S" ..."` pushes `( c-addr u )`.',
        syntax: 'VARIABLE COUNTER\n0 COUNTER !\n1 COUNTER +!\nCOUNTER @ .  \\ prints 1\n: GREET S" Hello, Forth!" TYPE CR ;',
        pitfalls: 'Remember the operand order for `!` (store): `( value addr -- )` — value FIRST, address ON TOP!'
      }],
      ['Dictionary Internals, CREATE/DOES>, IMMEDIATE & Compiler', 'dictionary & threaded code; CREATE ... DOES> defining words; IMMEDIATE & [ ]; execution tokens (\' and EXECUTE); metacompilation', 'forth24 forth25 forth26 forth27 forthP3', {
        overview: 'Forth\'s defining superpower is that its compiler is written in Forth and exposed to you. `CREATE ... DOES>` builds custom data-type constructors, `\'` (tick) fetches a word\'s execution token for `EXECUTE`, and `IMMEDIATE` words run at compile time to invent new control structures.',
        syntax: ': ADDER ( n -- ) CREATE , DOES> @ + ;\n10 ADDER ADD10\n5 ADD10 .  \\ prints 15',
        pitfalls: 'Words marked `IMMEDIATE` execute during compilation (`:` ... `;`) instead of being compiled — use `POSTPONE` to compile an immediate word inside another immediate word.'
      }]
    ]
  };

  const lessons = [
    /* ==================== ZIG (17 new + 13 existing = 30) ==================== */
    L('zg13', 'zig', 1, 'Undefined, floats & explicit casts', 'Zig never leaves variables implicitly uninitialized — you must assign a value or explicitly write `undefined`. Numeric conversions that can change representation require explicit builtins like `@intCast` or `@floatFromInt`.', {
      k: 'choice', q: 'How do you convert an `i32` to an `f64` in Zig?', opts: ['(f64)x', '@floatFromInt(x)', 'x as f64', 'float(x)'], a: 1
    }, { deep: 'Explicit builtins starting with `@` make every potentially lossy or ABI-sensitive operation immediately visible in code review.' }),
    L('zg14', 'zig', 1, 'if/else expressions & payload capture', '`if` works both as a statement and an expression (`const x = if (cond) 1 else 2;`). When testing an optional `?T`, `if (opt) |val|` captures the unwrapped value safely.', {
      k: 'predict', code: 'const std = @import("std");\npub fn main() void {\n    const maybe: ?i32 = 42;\n    const out = if (maybe) |v| v + 8 else 0;\n    std.debug.print("{d}", .{out});\n}', ans: ['50'], hint: 'maybe is non-null, so v captures 42 and adds 8.'
    }),
    L('zg15', 'zig', 1, 'while and for loops', 'Zig\'s `for` iterates directly over slices, arrays, and ranges (`0..5`) using `|item|` capture syntax. `while` supports an optional continue expression: `while (i < 5) : (i += 1)`.', {
      k: 'predict', code: 'const std = @import("std");\npub fn main() void {\n    var sum: usize = 0;\n    for (1..5) |i| {\n        sum += i;\n    }\n    std.debug.print("{d}", .{sum});\n}', ans: ['10'], hint: '1..5 iterates over 1, 2, 3, 4.'
    }),
    L('zg16', 'zig', 2, 'Exhaustive switch expressions', 'Zig\'s `switch` is an expression that MUST cover every possible value (or include an `else` prong). Ranges like `1...5` are inclusive.', {
      k: 'blank', code: 'const tier = ___ (score) {\n    90...100 => "A",\n    80...89 => "B",\n    ___ => "C",\n};', ans: [['switch'], ['else']], hint: 'Use switch and the catch-all else prong.'
    }),
    L('zg17', 'zig', 1, 'Fixed-size arrays & sentinel strings', 'An array `[4]u8` has a compile-time known length (`arr.len`). C-compatible null-terminated slices have type `[:0]const u8`.', {
      k: 'predict', code: 'const std = @import("std");\npub fn main() void {\n    const nums = [_]i32{ 3, 6, 9 };\n    std.debug.print("{d}:{d}", .{ nums.len, nums[1] });\n}', ans: ['3:6'], hint: '[_] infers length 3; index 1 is 6.'
    }),
    L('zg18', 'zig', 2, 'Structs & methods', 'A `struct` in Zig can contain fields, default values, and namespaced `pub fn` methods. A method whose first parameter is `self: Self` or `self: *Self` can be called with dot syntax `p.scale(2)`.', {
      k: 'blank', code: 'const Vec2 = ___ {\n    x: i32,\n    y: i32,\n    pub fn sum(self: Vec2) i32 {\n        ___ self.x + self.y;\n    }\n};', ans: [['struct'], ['return']], hint: 'Define a struct and return the sum.'
    }),
    L('zg19', 'zig', 2, 'Enums & switch exhaustiveness', 'Zig enums can have explicit integer backing types (`enum(u8)`) and methods. Switching on an enum requires handling every variant — adding a new variant later causes a compile error everywhere you forgot to update.', {
      k: 'fix', code: 'const Mode = enum { read, write };\nfn isWrite(m: Mode) bool {\n    return switch (m) {\n        .read => false,\n    };\n}', line: 4, ans: ['.read => false, .write => true,', '.read => false, else => true,'], hint: 'Handle the missing .write variant (or add else => true,).'
    }),
    L('zg20', 'zig', 2, 'Tagged unions (union(enum))', 'A `union(enum)` pairs a union with an automatic enum tag so you can safely switch on the active variant and capture its payload `|val|`.', {
      k: 'predict', code: 'const std = @import("std");\nconst Val = union(enum) { int: i32, flag: bool };\npub fn main() void {\n    const v = Val{ .int = 7 };\n    const r: i32 = switch (v) { .int => |n| n * 3, .flag => 0 };\n    std.debug.print("{d}", .{r});\n}', ans: ['21'], hint: 'v holds .int = 7, so n * 3 = 21.'
    }),
    L('zg21', 'zig', 2, 'ArenaAllocator & GeneralPurposeAllocator', 'Zig lets you swap allocators without changing algorithm code: `GeneralPurposeAllocator` detects memory leaks and use-after-free in debug builds, while `ArenaAllocator` frees an entire request\'s allocations in one O(1) `arena.deinit()` call.', {
      k: 'choice', q: 'Which Zig allocator is ideal for freeing many temporary allocations all at once at the end of a request?', opts: ['std.heap.ArenaAllocator', 'std.heap.page_allocator', 'std.heap.c_allocator', 'std.heap.FixedBufferAllocator'], a: 0
    }, { deep: 'Passing `allocator: std.mem.Allocator` into libraries lets callers choose stack buffers, arenas, or leak-checking allocators.' }),
    L('zg22', 'zig', 2, 'Generic types as comptime functions', 'In Zig there is no separate template syntax: a generic container is just a regular function that takes `comptime T: type` and returns a `struct` type.', {
      k: 'blank', code: 'fn Pair(___ T: type) ___ {\n    return struct {\n        first: T,\n        second: T,\n    };\n}', ans: [['comptime'], ['type']], hint: 'Mark T as comptime and set the return type to type.'
    }),
    L('zg23', 'zig', 3, 'Compile-time reflection (@typeInfo)', '`@typeInfo(T)` returns a tagged union describing any type\'s fields, bit width, or enum variants at compile time — powering zero-overhead JSON serializers and CLI parsers without runtime reflection.', {
      k: 'choice', q: 'When does `@typeInfo(MyStruct)` inspect the fields of `MyStruct`?', opts: ['Only inside debug builds', 'At runtime using RTTI tables', 'Only when linked against libc', 'At compile time, with zero runtime overhead'], a: 3
    }),
    L('zg24', 'zig', 3, 'inline for & @compileError', '`inline for` unrolls a loop at compile time so each iteration can have a different type (such as iterating over struct fields). `@compileError` halts compilation with a custom message when an invariant is violated.', {
      k: 'blank', code: 'fn requireInt(comptime T: type) void {\n    if (@typeInfo(T) != .int) {\n        ___("Expected an integer type");\n    }\n}', ans: [['@compileError']], hint: 'Use Zig\'s builtin that fails compilation with a message.'
    }),
    L('zg25', 'zig', 3, 'Packed structs for wire & register layouts', 'A `packed struct(u8)` guarantees exact bit-level layout with zero padding — ideal for hardware control registers, TCP/IP flags, and binary file headers.', {
      k: 'predict', code: 'const std = @import("std");\nconst Bits = packed struct(u8) { a: u4, b: u4 };\npub fn main() void {\n    const raw: u8 = @bitCast(Bits{ .a = 0x5, .b = 0xA });\n    std.debug.print("0x{X}", .{raw});\n}', ans: ['0xA5'], hint: 'On little-endian, low nibble a=5 and high nibble b=A -> 0xA5.'
    }, { pitfall: 'Regular `struct` may reorder fields; only `packed struct` guarantees bit-level order and `extern struct` guarantees C ABI order.' }),
    L('zg26', 'zig', 3, 'C interoperability (@cImport & extern)', 'Zig includes a full C compiler (clang) and can import `.h` headers directly with `@cImport(@cInclude("stdio.h"))`. Use `extern struct` and `export fn` to share data and functions across the C ABI.', {
      k: 'choice', q: 'Which struct qualifier guarantees C ABI field order and alignment in Zig?', opts: ['comptime struct', 'packed struct', 'extern struct', 'static struct'], a: 2
    }),
    L('zg27', 'zig', 3, 'Cross-compilation & build.zig', 'Zig replaces Makefiles and CMake with `build.zig` written in Zig itself, and bundles libc headers for Linux, Windows, macOS, and Wasm so `zig build -Dtarget=x86_64-linux-musl` works out of the box.', {
      k: 'choice', q: 'What file defines targets, dependencies, and build steps in a Zig project?', opts: ['Zigfile.toml', 'build.zig', 'CMakeLists.zig', 'package.zig'], a: 1
    }),
    P('zgP2', 'zig', 2, 'Project: Leak-safe dynamic buffer', 'Complete this allocator-backed buffer helper that allocates `n` bytes, cleans up automatically on error with `errdefer`, and fills the slice.', {
      k: 'blank', code: 'fn makeFilled(alloc: std.mem.Allocator, n: usize, byte: u8) ![]u8 {\n    const buf = ___ alloc.alloc(u8, n);\n    ___ alloc.free(buf);\n    @memset(buf, byte);\n    return buf;\n}', ans: [['try'], ['errdefer']], hint: 'Propagate allocation errors with try and roll back on error with errdefer.'
    }),
    P('zgP3', 'zig', 3, 'Project: Bit-exact IPv4 version/IHL header', 'Complete the `packed struct(u8)` for the first byte of an IPv4 packet (4-bit IHL in the low nibble, 4-bit version in the high nibble) and verify its size is 1 byte.', {
      k: 'blank', code: 'const Ipv4FirstByte = ___ struct(u8) {\n    ihl: u4,\n    version: u4,\n};\ntest "ipv4 header byte" {\n    try std.testing.expectEqual(@as(usize, 1), ___(Ipv4FirstByte));\n}', ans: [['packed'], ['@sizeOf']], hint: 'Use packed for bit-exact layout and @sizeOf to check byte size.'
    }),

    /* ==================== NIM (27 new + 3 existing = 30) ==================== */
    L('nm4', 'nim', 1, 'Indentation blocks & if/elif/else', 'Like Python, Nim groups blocks by indentation (2 spaces by convention) and requires a colon `:` after `if`, `elif`, `else`, `for`, and `while`.', {
      k: 'predict', code: 'let n = 12\nif n > 10:\n  echo "big"\nelse:\n  echo "small"', ans: ['big'], hint: '12 is greater than 10.'
    }),
    L('nm5', 'nim', 1, 'case statements & ranges', 'Nim\'s `case` statement checks discrete values, ranges (`1..5`), or sets, and must be exhaustive (or include an `else:` branch).', {
      k: 'predict', code: 'let code = 404\ncase code\nof 200: echo "OK"\nof 400..499: echo "Client Error"\nelse: echo "Other"', ans: ['Client Error'], hint: '404 falls within 400..499.'
    }),
    L('nm6', 'nim', 1, 'Procedures & the implicit result variable', 'Every Nim `proc` with a return type automatically declares a mutable `result` variable initialized to its zero value — returning it automatically at the end of the proc.', {
      k: 'predict', code: 'proc sumTo(n: int): int =\n  for i in 1..n:\n    result += i\necho sumTo(4)', ans: ['10'], hint: 'result starts at 0 and accumulates 1+2+3+4.'
    }),
    L('nm7', 'nim', 1, 'Uniform Function Call Syntax (UFCS)', 'In Nim, `f(a, b)` can always be written as `a.f(b)` (and `f(a)` as `a.f` or `a.f()`). This turns nested calls into clean left-to-right pipelines.', {
      k: 'predict', code: 'proc add(a, b: int): int = a + b\nproc mul(a, b: int): int = a * b\necho 2.add(3).mul(4)', ans: ['20'], hint: '2.add(3) is 5; 5.mul(4) is 20.'
    }),
    L('nm8', 'nim', 2, 'discard & strict return checking', 'Nim forbids silently ignoring a non-void return value. If you only want a proc\'s side effect, prefix the call with `discard`.', {
      k: 'fix', code: 'proc compute(): int = 42\ncompute()\necho "done"', line: 2, ans: ['discard compute()', 'let _ = compute()'], hint: 'Explicitly discard the unused return value on line 2.'
    }),
    L('nm9', 'nim', 2, 'Iterators & yield', 'Nim `iterator` routines produce values one at a time using `yield`. Inline iterators are inlined directly into the `for` loop with zero heap allocation.', {
      k: 'blank', code: '___ evens(limit: int): int =\n  for i in 0..limit:\n    if i mod 2 == 0:\n      ___ i', ans: [['iterator'], ['yield']], hint: 'Declare an iterator and yield each even number.'
    }),
    L('nm10', 'nim', 1, 'Fixed arrays vs dynamic seq[T]', 'A Nim `array[3, int]` has a fixed compile-time size on the stack. A `seq[int]` (created with `@[1, 2, 3]`) is a dynamically resizable sequence on the heap.', {
      k: 'predict', code: 'var s = @[10, 20]\ns.add(30)\necho s.len, ":", s[2]', ans: ['3:30'], hint: 'Adding 30 makes length 3 and index 2 equal to 30.'
    }),
    L('nm11', 'nim', 1, 'Slices & backwards indexing (^1)', 'Nim slices use `a..b` (inclusive) or `a..<b` (exclusive). The caret operator `^1` means "1 from the end" (the last element).', {
      k: 'predict', code: 'let word = "nimlang"\necho word[0..2], "-", word[^1]', ans: ['nim-g'], hint: '0..2 is "nim" and ^1 is the last character "g".'
    }),
    L('nm12', 'nim', 2, 'Objects & value semantics', 'Nim `object` types are value types (like C structs). Fields marked with `*` are exported to other modules.', {
      k: 'blank', code: '___\n  User* = ___\n    name*: string\n    age*: int', ans: [['type'], ['object']], hint: 'Open a type section and define an object.'
    }),
    L('nm13', 'nim', 2, 'Object variants (tagged unions)', 'A `case` section inside an `object` defines a memory-safe discriminated union whose active fields depend on an enum tag.', {
      k: 'choice', q: 'What happens in Nim if you access a field of an object variant that does not match its current `kind` discriminator?', opts: ['A FieldDefect runtime check catches the invalid access', 'It silently reads raw garbage bytes', 'It automatically converts the field to 0', 'Nim does not support variant objects'], a: 0
    }),
    L('nm14', 'nim', 2, 'Distinct types for domain safety', '`type Meters = distinct float` creates a brand-new incompatible type with zero runtime overhead, preventing unit-mixing bugs at compile time.', {
      k: 'choice', q: 'Why use `type Dollars = distinct int` instead of `type Dollars = int`?', opts: ['It turns off bounds checking', 'It allocates the integer on the heap', 'It enables floating-point division', 'It prevents accidentally adding Dollars to plain ints without explicit conversion'], a: 3
    }),
    L('nm15', 'nim', 2, 'var parameters (pass by mutable reference)', 'Function parameters in Nim are immutable by default. Prefix a parameter\'s type with `var` to mutate the caller\'s variable in place.', {
      k: 'predict', code: 'proc bump(x: var int) =\n  x += 5\nvar n = 10\nbump(n)\necho n', ans: ['15'], hint: 'x is passed by mutable reference, so n becomes 15.'
    }),
    L('nm16', 'nim', 2, 'ARC & ORC deterministic memory management', 'Nim\'s default memory manager (ORC) uses compile-time Automatic Reference Counting plus cycle detection — freeing memory deterministically at scope exit without stop-the-world GC pauses.', {
      k: 'choice', q: 'How does Nim\'s default ORC memory manager free non-cyclic heap objects?', opts: ['Only when the program exits', 'By pausing all threads for a full mark-and-sweep every second', 'Deterministically via compiler-inserted destructors and move semantics', 'Via manual free() calls on every string'], a: 2
    }),
    L('nm17', 'nim', 2, 'ref objects vs raw ptr', '`ref T` is a memory-managed traced reference (allocated with `new`), whereas `ptr T` is an untraced raw C-style pointer obtained with `addr(x)` for low-level/FFI work.', {
      k: 'choice', q: 'Which pointer type in Nim is traced and automatically freed by ARC/ORC?', opts: ['ptr T', 'ref T', 'void*', 'cstring'], a: 1
    }),
    L('nm18', 'nim', 3, 'Move semantics & sink parameters', 'Annotating a parameter with `sink T` tells the compiler the callee takes ownership of the value, allowing Nim to move a `string` or `seq` in O(1) instead of deep-copying it.', {
      k: 'blank', code: 'proc store(buf: ___ seq[byte]) =\n  # takes ownership without copying\n  echo buf.len', ans: [['sink']], hint: 'The keyword that requests ownership transfer.'
    }),
    L('nm19', 'nim', 3, 'Custom destructors (=destroy)', 'Types managing OS resources (file descriptors, sockets) can define a `=destroy` hook that ARC/ORC invokes automatically when the value leaves scope — just like C++ RAII or Rust `Drop`.', {
      k: 'choice', q: 'Which Nim hook runs automatically when an object goes out of scope under ARC/ORC?', opts: ['=destroy', '=free', '~delete', 'finalize'], a: 0
    }),
    L('nm20', 'nim', 2, 'Generics in Nim', 'Generic procs and types place type parameters in square brackets `[T]`, e.g., `proc first[T](s: seq[T]): T`.', {
      k: 'blank', code: 'proc swapVals___(a, b: var T) =\n  let tmp = a\n  a = b\n  b = tmp', ans: [['[T]']], hint: 'Declare the generic type parameter T in brackets.'
    }),
    L('nm21', 'nim', 2, 'Hygienic templates', 'A `template` performs compile-time AST substitution. Unlike C `#define` macros, Nim templates operate on parsed syntax trees and respect lexical scope.', {
      k: 'predict', code: 'template twice(body: untyped) =\n  body\n  body\nvar x = 1\ntwice:\n  x += 2\necho x', ans: ['5'], hint: 'x += 2 executes twice: 1 -> 3 -> 5.'
    }),
    L('nm22', 'nim', 3, 'Compile-time execution (static & const)', 'Nim embeds a full VM inside the compiler: `const` values and `static:` blocks run ordinary Nim code during compilation to precompute tables or validate invariants.', {
      k: 'predict', code: 'proc sq(n: int): int = n * n\nconst Table3 = [sq(1), sq(2), sq(3)]\necho Table3[2]', ans: ['9'], hint: 'sq(3) is evaluated at compile time as 9.'
    }),
    L('nm23', 'nim', 3, 'AST Macros (import macros)', 'A `macro` runs at compile time and receives its arguments as `NimNode` AST trees, letting you build DSLs, ORM queries, or zero-overhead serialization right inside Nim.', {
      k: 'choice', q: 'What data structure does a Nim `macro` inspect and return at compile time?', opts: ['JSON tokens', 'Raw text strings only', 'Compiled x86 machine bytes', 'NimNode (Abstract Syntax Tree)'], a: 3
    }),
    L('nm24', 'nim', 3, 'Pure functions (func & noSideEffect)', '`func` is shorthand for `proc ... {.noSideEffect.}` — the compiler statically verifies the function cannot mutate global state or perform I/O.', {
      k: 'blank', code: '___ clamp0(x: int): int =\n  if x < 0: 0 else: x', ans: [['func']], hint: 'Use Nim\'s keyword for a side-effect-free procedure.'
    }),
    L('nm25', 'nim', 3, 'C FFI with {.importc.} & {.header.}', 'Because Nim compiles to C, calling any C library function takes just a declaration tagged with `{.importc, header: "<...>" .}` — no wrapper glue required.', {
      k: 'blank', code: 'proc abs(x: cint): cint {._____, header: "<stdlib.h>".}', ans: [['importc']], hint: 'The pragma that imports a C symbol.'
    }),
    L('nm26', 'nim', 3, 'Async/await I/O (asyncdispatch)', 'Nim\'s `std/asyncdispatch` uses `{.async.}` procs returning `Future[T]` and `await` to write scalable non-blocking network servers with sequential-looking code.', {
      k: 'choice', q: 'What return type does an `{.async.}` proc producing a `string` have in Nim?', opts: ['Future[string]', 'Promise[string]', 'Task[string]', 'Channel[string]'], a: 0
    }),
    L('nm27', 'nim', 3, 'Release builds & multi-backend compilation', 'Nim compiles to C (`nim c`), C++ (`nim cpp`), or JavaScript (`nim js`). Passing `-d:release` enables C compiler optimizations (`-O3`) and strips debug assertions.', {
      k: 'choice', q: 'Which compiler flag produces an optimized release binary in Nim?', opts: ['-O:prod', '--fast-mode', '-d:release', '--no-gc'], a: 2
    }),
    P('nmP1', 'nim', 2, 'Project: UFCS score pipeline', 'Complete this Nim pipeline that doubles each number using a custom `proc`, chains via UFCS, and prints the final sum.', {
      k: 'blank', code: 'proc sumSeq(s: seq[int]): int =\n  for x in s: ___ += x\n\nproc doubleAll(s: seq[int]): seq[int] =\n  for x in s: result.add(x * 2)\n\necho @[1, 2, 3].doubleAll.___', ans: [['result'], ['sumSeq']], hint: 'Accumulate into implicit result and chain sumSeq via UFCS.'
    }),
    P('nmP2', 'nim', 3, 'Project: Custom benchmark template', 'Complete this hygienic Nim `template` that runs an `untyped` code block a given number of times.', {
      k: 'blank', code: '___ repeatTimes(n: int, body: ___ ) =\n  for _ in 0 ..< n:\n    body\n\nrepeatTimes(3):\n  echo "tick"', ans: [['template'], ['untyped']], hint: 'Declare a template taking an untyped AST body.'
    }),
    P('nmP3', 'nim', 3, 'Project: Zero-overhead C math binding', 'Bind the C `sqrt` function from `<math.h>` using Nim\'s FFI pragmas so it can be called directly with `cdouble`.', {
      k: 'blank', code: 'proc cSqrt(x: cdouble): cdouble {._____: "sqrt", _____: "<math.h>".}', ans: [['importc'], ['header']], hint: 'Use importc for the C symbol name and header for <math.h>.'
    }),

    /* ==================== D (27 new + 3 existing = 30) ==================== */
    L('d4', 'd', 1, 'auto type inference & default initialization', 'D infers local variable types with `auto`, and automatically initializes every variable to a well-defined `.init` value (0 for integers, `NaN` for floats, `null` for pointers).', {
      k: 'predict', code: 'import std.stdio;\nvoid main() {\n    int x;\n    auto y = x + 7;\n    writeln(y);\n}', ans: ['7'], hint: 'int x defaults to 0, so 0 + 7 = 7.'
    }),
    L('d5', 'd', 1, 'immutable vs const', 'In D, `immutable` guarantees data will NEVER change through any reference (transitive and thread-safe), whereas `const` means "I will not modify it through this view." `string` is simply `immutable(char)[]`.', {
      k: 'choice', q: 'What is the actual underlying type of `string` in D?', opts: ['immutable(char)[]', 'char*', 'std::string', 'const(byte)[]'], a: 0
    }),
    L('d6', 'd', 1, 'foreach & ref foreach', '`foreach` iterates cleanly over arrays, slices, ranges, and associative arrays. Add `ref` to mutate elements in place.', {
      k: 'predict', code: 'import std.stdio;\nvoid main() {\n    int[] a = [1, 2, 3];\n    foreach (ref x; a) x *= 2;\n    writeln(a[1]);\n}', ans: ['4'], hint: 'ref x doubles each element in place; index 1 becomes 4.'
    }),
    L('d7', 'd', 2, 'Uniform Function Call Syntax (UFCS)', 'Any free function `f(a, b)` can be invoked as `a.f(b)` in D — letting you chain standard library algorithms directly onto slices and ranges.', {
      k: 'predict', code: 'import std.stdio;\nint inc(int x) { return x + 1; }\nint sq(int x) { return x * x; }\nvoid main() { writeln(3.inc.sq); }', ans: ['16'], hint: '3.inc is 4; 4.sq is 16.'
    }),
    L('d8', 'd', 2, 'scope(exit) & scope(failure)', '`scope(exit)` schedules cleanup right next to resource acquisition, running when leaving the scope whether normally or via exception. `scope(failure)` runs only on exception.', {
      k: 'blank', code: 'void work() {\n    auto f = openLog();\n    ___(exit) f.close();\n}', ans: [['scope']], hint: 'Use D\'s scope guard keyword.'
    }),
    L('d9', 'd', 2, 'pure & nothrow function attributes', '`pure` forbids accessing mutable global state, and `nothrow` guarantees the function will never throw a recoverable `Exception` — enabling compiler optimizations and safer refactoring.', {
      k: 'choice', q: 'What does marking a D function `pure` guarantee?', opts: ['It runs in a separate OS thread', 'It cannot read or mutate mutable global/static state', 'It cannot take parameters', 'It disables garbage collection'], a: 1
    }),
    L('d10', 'd', 2, 'Value structs vs reference classes', 'In D, `struct` is a stack-allocated value type (no inheritance, supports RAII destructors), while `class` is a heap-allocated reference type with single inheritance and interfaces.', {
      k: 'predict', code: 'import std.stdio;\nstruct Box { int v; }\nvoid main() {\n    Box a = Box(5);\n    Box b = a;\n    b.v = 9;\n    writeln(a.v);\n}', ans: ['5'], hint: 'Structs are copied by value, so modifying b does not change a.'
    }),
    L('d11', 'd', 2, 'Associative arrays (built-in hash maps)', 'D has hash maps built directly into the syntax: `int[string] ages;` maps `string` keys to `int` values, with `key in map` returning a pointer to the value (or `null`).', {
      k: 'predict', code: 'import std.stdio;\nvoid main() {\n    int[string] scores = ["ada": 95, "linus": 90];\n    writeln(scores["ada"]);\n}', ans: ['95'], hint: 'Looks up the key "ada" in the associative array.'
    }),
    L('d12', 'd', 2, '@safe, @trusted & @system', 'D partitions code into `@safe` (compiler-verified memory safety, no raw pointer arithmetic), `@trusted` (audited bridge), and `@system` (unrestricted low-level access).', {
      k: 'choice', q: 'Which D attribute instructs the compiler to forbid raw pointer arithmetic and unsafe casts?', opts: ['@safe', '@fast', '@strict', '@managed'], a: 0
    }),
    L('d13', 'd', 2, 'Design by Contract (in / out / invariant)', 'D supports preconditions (`in`), postconditions (`out`), and struct/class `invariant` blocks natively in the language.', {
      k: 'blank', code: 'int divide(int a, int b)\n    ___ (b != 0)\n{\n    return a / b;\n}', ans: [['in']], hint: 'Precondition contract keyword.'
    }),
    L('d14', 'd', 2, 'Built-in unittest blocks', 'Like Zig, D has built-in `unittest { assert(...); }` blocks compiled and run automatically when you pass `-unittest` to `dmd` or `ldc2`.', {
      k: 'blank', code: 'int doubleIt(int x) { return x * 2; }\n___ {\n    assert(doubleIt(4) == 8);\n}', ans: [['unittest']], hint: 'D\'s built-in unit test block keyword.'
    }),
    L('d15', 'd', 2, 'The InputRange protocol', 'Any struct exposing three primitives — `bool empty`, `T front`, and `void popFront()` — is a D InputRange and works automatically with all of `std.algorithm` and `std.range`.', {
      k: 'choice', q: 'Which three methods define a D InputRange?', opts: ['len, index, slice', 'begin, end, next', 'hasNext, get, advance', 'empty, front, popFront'], a: 3
    }),
    L('d16', 'd', 2, 'Lazy pipelines with iota, filter & map', '`iota(1, 6)` produces a lazy range of integers 1..5 without allocating an array. Chaining `.filter!` and `.map!` stays completely lazy.', {
      k: 'predict', code: 'import std.stdio, std.range, std.algorithm;\nvoid main() {\n    auto s = iota(1, 5).map!(x => x * 10).sum;\n    writeln(s);\n}', ans: ['100'], hint: '(1+2+3+4) * 10 = 100.'
    }),
    L('d17', 'd', 2, 'Slicing & copy-on-write append (~=)', 'Slices in D are `(ptr, length)` pairs sharing underlying memory. Appending with `~=` only reallocates when the backing capacity is exhausted, never clobbering other slices.', {
      k: 'fix', code: 'int[] a = [1, 2, 3];\na.push(4);\nwriteln(a.length);', line: 2, ans: ['a ~= 4;'], hint: 'In D, use the append operator ~= to add an element to a slice.'
    }),
    L('d18', 'd', 3, 'std.algorithm.fold & reduce', '`fold` reduces a range to a single value using a compile-time lambda template argument like `fold!((a, b) => a + b)`.', {
      k: 'predict', code: 'import std.stdio, std.algorithm;\nvoid main() {\n    auto p = [2, 3, 4].fold!((a, b) => a * b);\n    writeln(p);\n}', ans: ['24'], hint: '2 * 3 * 4 = 24.'
    }),
    L('d19', 'd', 3, 'Zero-allocation range composition', 'Because `filter`, `map`, `take`, and `zip` return small stack-allocated wrapper structs, complex data pipelines run at C loop speed with zero heap allocations.', {
      k: 'choice', q: 'Why do chained D range calls like `iota(100).filter!(...).take(5)` avoid intermediate heap allocations?', opts: ['The GC pre-allocates all ranges at startup', 'D automatically allocates them in GPU memory', 'Each combinator returns a lazy stack struct evaluated element-by-element', 'Ranges are limited to 16 elements'], a: 2
    }),
    L('d20', 'd', 2, 'Templates & !(T) instantiation', 'D templates use `!(...)` instead of `<...>`, eliminating C++\'s ambiguous angle-bracket parsing. Template constraints (`if (...)`) give clear error messages.', {
      k: 'blank', code: 'T maxOf___(T a, T b) {\n    return a > b ? a : b;\n}\nauto m = maxOf___(3, 9);', ans: [['(T)'], ['!int', '!(int)']], hint: 'Declare template parameter (T) and instantiate with !int or !(int).'
    }),
    L('d21', 'd', 3, 'static if compile-time branching', '`static if` evaluates a condition at compile time and only compiles the chosen branch — without creating a new lexical scope.', {
      k: 'blank', code: 'T zeroOrEmpty(T)() {\n    ___ if (is(T == string)) return "";\n    else return T.init;\n}', ans: [['static']], hint: 'Compile-time conditional keyword.'
    }),
    L('d22', 'd', 3, 'CTFE (Compile-Time Function Execution)', 'Any standard pure-like D function can execute at compile time when used in a compile-time context such as `enum` or `static immutable`, precomputing lookup tables at zero runtime cost.', {
      k: 'predict', code: 'import std.stdio;\nint cube(int n) { return n * n * n; }\nenum c3 = cube(3);\nvoid main() { writeln(c3); }', ans: ['27'], hint: 'cube(3) runs at compile time and binds enum c3 = 27.'
    }),
    L('d23', 'd', 3, 'String mixins (mixin)', '`mixin("int x = 5;")` parses and compiles a compile-time string as real D source code — enabling DSLs, bitfield generators, and boilerplate elimination.', {
      k: 'blank', code: 'string makeVar(string name) { return "int " ~ name ~ " = 10;"; }\nvoid main() {\n    ___(makeVar("score"));\n}', ans: [['mixin']], hint: 'Use D\'s compile-time code injection keyword.'
    }),
    L('d24', 'd', 3, 'Thread-Local Storage (TLS) by default', 'Unlike C/C++, module-level variables in D are thread-local by default! To share mutable data across threads, you must explicitly mark it `shared` or `immutable`.', {
      k: 'choice', q: 'In D, where does a normal module-level variable `int count = 0;` live in a multi-threaded program?', opts: ['All threads share one unsynchronized global', 'Each thread gets its own thread-local copy (TLS)', 'It is placed in read-only ROM', 'It is heap-allocated per function call'], a: 1
    }),
    L('d25', 'd', 3, 'Message-passing concurrency (std.concurrency)', 'D\'s `std.concurrency` encourages actor-style `spawn`, `send`, and `receive` with `immutable` messages so threads never fight over shared mutable memory.', {
      k: 'choice', q: 'Why does `std.concurrency.send` reject mutable slices between threads?', opts: ['To prevent unsynchronized data races across threads', 'Because D cannot pass slices to functions', 'Because slices are always null', 'Only ints can be sent'], a: 0
    }),
    L('d26', 'd', 3, '@nogc deterministic systems code', 'Annotating a function `@nogc` guarantees at compile time that neither it nor anything it calls triggers the garbage collector — essential for audio, games, and kernels.', {
      k: 'blank', code: 'int fastSum(const int[] a) ___ nothrow {\n    int s = 0;\n    foreach (x; a) s += x;\n    return s;\n}', ans: [['@nogc']], hint: 'Attribute that forbids GC allocations.'
    }),
    L('d27', 'd', 3, 'BetterC & ImportC interoperability', 'Compiling with `-betterC` strips the D runtime and GC entirely so D outputs C-compatible object files. Modern D compilers also include ImportC, letting you `import` `.c` files directly.', {
      k: 'choice', q: 'What does the `-betterC` compiler flag do in D?', opts: ['Disables struct support', 'Translates C++ templates into Python', 'Forces all code to use the garbage collector', 'Compiles a subset of D with zero D runtime or GC dependency, targeting the C ABI'], a: 3
    }),
    P('dP1', 'd', 2, 'Project: Safe UFCS pipeline with scope guard', 'Complete this D helper that prints a cleanup message on exit and uses UFCS to sum doubled numbers.', {
      k: 'blank', code: 'import std.stdio, std.algorithm;\nvoid run() {\n    ___(exit) writeln("done");\n    auto total = [1, 2, 3].___!(x => x * 2).sum;\n    writeln(total);\n}', ans: [['scope'], ['map']], hint: 'Use scope(exit) for cleanup and map! to double each element.'
    }),
    P('dP2', 'd', 3, 'Project: Compile-time lookup table via CTFE', 'Complete this CTFE function and `enum` binding so the factorial of 5 is computed entirely at compile time.', {
      k: 'blank', code: 'ulong fact(ulong n) {\n    return n <= 1 ? 1 : n * fact(n - 1);\n}\n___ fact5 = fact(5);\n___ (fact5 == 120, "bad factorial");', ans: [['enum'], ['static assert']], hint: 'Use enum for a compile-time constant and static assert to verify at compile time.'
    }),
    P('dP3', 'd', 3, 'Project: @nogc @safe C-interop checksum', 'Complete this memory-safe, zero-GC XOR checksum function with C ABI linkage.', {
      k: 'blank', code: '___(C) ubyte xorCheck(const ubyte[] data) ___ nothrow {\n    ubyte acc = 0;\n    foreach (b; data) acc ^= b;\n    return acc;\n}', ans: [['extern'], ['@nogc']], hint: 'Use extern(C) linkage and @nogc attribute.'
    }),

    /* ==================== ADA (27 new + 3 existing = 30) ==================== */
    L('ad4', 'ada', 1, 'with & use clauses and procedure structure', 'Ada programs import packages with `with Ada.Text_IO;` (making them visible) and optionally `use Ada.Text_IO;` (allowing unqualified names). Every main program is a `procedure ... is ... begin ... end ...;`.', {
      k: 'blank', code: '___ Ada.Text_IO; use Ada.Text_IO;\n___ Main is\nbegin\n   Put_Line ("Orbit OK");\nend Main;', ans: [['with'], ['procedure']], hint: 'Import the package with `with` and declare a `procedure`.'
    }),
    L('ad5', 'ada', 1, 'Assignment (:=) vs Equality (=)', 'Ada separates assignment (`:=`) from equality (`=`) and uses `/=` for not-equal. Declarations appear between `is` and `begin`.', {
      k: 'predict', code: 'with Ada.Text_IO; use Ada.Text_IO;\nprocedure Demo is\n   X : Integer := 4;\nbegin\n   X := X * 3;\n   if X = 12 then\n      Put_Line ("OK");\n   end if;\nend Demo;', ans: ['OK'], hint: 'X becomes 12, which equals 12.'
    }),
    L('ad6', 'ada', 1, 'Range-constrained scalar types', 'Ada lets you declare exact numeric bounds: `type Percent is range 0 .. 100;`. Assigning 101 raises `Constraint_Error` immediately instead of silently corrupting state.', {
      k: 'blank', code: '___ Percent is ___ 0 .. 100;\nBattery : Percent := 85;', ans: [['type'], ['range']], hint: 'Declare a new type with a range constraint.'
    }, { deep: 'The Ariane 5 Flight 501 failure happened because a 64-bit float overflowed a 16-bit integer conversion where an Ada range check had been explicitly suppressed.' }),
    L('ad7', 'ada', 1, 'Nominal typing prevents unit mix-ups', 'In Ada, `type Meters is new Float;` and `type Seconds is new Float;` are completely incompatible types — adding `Meters + Seconds` fails at compile time!', {
      k: 'choice', q: 'What happens if you try to add a `Meters` value to a `Seconds` value when both are declared with `type ... is new Float;`?', opts: ['Runtime warning only', 'Automatic conversion to Float', 'Compile-time type error', 'Silent truncation to Integer'], a: 2
    }),
    L('ad8', 'ada', 2, 'Subtypes vs derived types', 'A `subtype` (like `Natural` = `Integer range 0 .. Integer\'Last` or `Positive` = `1 .. Integer\'Last`) constrains a base type while remaining assignment-compatible with it.', {
      k: 'choice', q: 'What is the range of Ada\'s standard subtype `Positive`?', opts: ['0 .. Integer\'Last', '1 .. Integer\'Last', '0 .. 255', '-128 .. 127'], a: 1
    }),
    L('ad9', 'ada', 2, 'Enumerations & modular wraparound types', 'Enumerations (`type Mode is (Idle, Armed, Launch);`) are strongly typed, not raw ints. For bit-level wraparound arithmetic (like CRCs or hardware counters), Ada provides `type Byte is mod 256;`.', {
      k: 'predict', code: 'with Ada.Integer_Text_IO; use Ada.Integer_Text_IO;\nprocedure ModDemo is\n   type Byte is mod 256;\n   B : Byte := 255;\nbegin\n   B := B + 2;\n   Put (Integer (B), Width => 0);\nend ModDemo;', ans: ['1'], hint: '(255 + 2) mod 256 wraps cleanly to 1.'
    }),
    L('ad10', 'ada', 1, 'Control flow: if/elsif/else & for loops', 'Ada closes every control block explicitly (`end if;`, `end loop;`). Loop variables in `for I in 1 .. 5 loop` are automatically declared and read-only.', {
      k: 'predict', code: 'with Ada.Integer_Text_IO; use Ada.Integer_Text_IO;\nprocedure SumDemo is\n   S : Integer := 0;\nbegin\n   for I in 1 .. 4 loop\n      S := S + I;\n   end loop;\n   Put (S, Width => 0);\nend SumDemo;', ans: ['10'], hint: '1 + 2 + 3 + 4 = 10.'
    }),
    L('ad11', 'ada', 2, 'procedure vs function', 'A `procedure` executes actions and returns no value; a `function` must return a value via `return Expr;`.', {
      k: 'blank', code: '___ Square (N : Integer) ___ Integer is\nbegin\n   return N * N;\nend Square;', ans: [['function'], ['return']], hint: 'Use function and specify the return type.'
    }),
    L('ad12', 'ada', 2, 'Parameter modes: in, out, in out', 'Every Ada parameter declares its direction: `in` (read-only, default), `out` (write-only), or `in out` (read and modify).', {
      k: 'fix', code: 'procedure Bump (X : in Integer) is\nbegin\n   X := X + 1;\nend Bump;', line: 1, ans: ['procedure Bump (X : in out Integer) is'], hint: 'Change the parameter mode from `in` to `in out` so X can be modified.'
    }),
    L('ad13', 'ada', 2, 'Package specs (.ads) & bodies (.adb)', 'Ada enforces clean modularity by splitting a package into its public specification (`package Foo is ... end Foo;`) and its implementation (`package body Foo is ... end Foo;`).', {
      k: 'choice', q: 'In GNAT Ada projects, what file extension holds a package\'s public specification (interface)?', opts: ['.ads', '.adb', '.adh', '.ada'], a: 0
    }),
    L('ad14', 'ada', 2, 'Private types & encapsulation', 'Declaring `type Stack is private;` in the public part of a package spec and defining its fields after `private` hides the representation from callers while still allowing stack allocation.', {
      k: 'blank', code: 'package Vault is\n   type Key is ___;\n___\n   type Key is new Integer;\nend Vault;', ans: [['private'], ['private']], hint: 'Declare the type private and open the private section.'
    }),
    L('ad15', 'ada', 2, 'Custom-indexed arrays & \'Range', 'Ada arrays can start at any index (`array (1 .. 5) of Integer` or `array (Day) of Float`). Always iterate with `for I in A\'Range loop` so bounds can never drift out of sync.', {
      k: 'predict', code: 'with Ada.Integer_Text_IO; use Ada.Integer_Text_IO;\nprocedure ArrDemo is\n   type Vec is array (1 .. 3) of Integer;\n   V : Vec := (10, 20, 30);\nbegin\n   Put (V (V\'Last), Width => 0);\nend ArrDemo;', ans: ['30'], hint: 'V\'Last is 3, and V(3) is 30.'
    }),
    L('ad16', 'ada', 2, 'Unconstrained arrays & 1-based Strings', '`type Int_Array is array (Positive range <>) of Integer;` lets functions accept arrays of any length while still carrying exact `\'First`, `\'Last`, and `\'Length` attributes.', {
      k: 'choice', q: 'What is the starting index of a standard Ada `String` literal like `"Ada"`?', opts: ['Implementation-defined', '0', '-1', '1'], a: 3
    }),
    L('ad17', 'ada', 2, 'Records & named aggregates', 'Ada `record` types group heterogeneous fields and can be constructed safely using named notation `(X => 3, Y => 4)`, which catches missing or swapped fields at compile time.', {
      k: 'blank', code: 'type Point is ___\n   X : Integer;\n   Y : Integer;\nend ___;', ans: [['record'], ['record']], hint: 'Define and close an Ada record type.'
    }),
    L('ad18', 'ada', 3, 'Discriminated variant records', 'A record with a discriminant (`type Packet (Kind : Msg_Kind) is record ... case Kind is ... end case;`) is a type-safe tagged union checked at runtime and compile time.', {
      k: 'choice', q: 'What does an Ada discriminant on a record allow you to parameterize?', opts: ['CPU clock frequency', 'Only the package name', 'Variant fields or array bounds directly inside the record type', 'Garbage collector intervals'], a: 2
    }),
    L('ad19', 'ada', 3, 'Access types & not null pointers', 'Ada pointers are called `access` types (`type Node_Ptr is access Node;`). Adding `not null access` eliminates null-pointer dereferences statically.', {
      k: 'blank', code: 'type Node_Ptr is ___ null ___ Node;', ans: [['not'], ['access']], hint: 'Use `not null access` for a non-null pointer type.'
    }),
    L('ad20', 'ada', 2, 'Exception handling (when ... =>)', 'Ada exceptions (`Constraint_Error`, `Program_Error`, or custom `My_Error : exception;`) are caught in an `exception` section at the bottom of any block or subprogram.', {
      k: 'blank', code: 'begin\n   X := 200;\n___\n   ___ Constraint_Error =>\n      Put_Line ("Out of range");\nend;', ans: [['exception'], ['when']], hint: 'Start the exception block and match Constraint_Error with `when`.'
    }),
    L('ad21', 'ada', 2, 'Generic packages & subprograms', 'Ada `generic` units parameterize algorithms over types and operations, and are instantiated explicitly (`package Int_Swap is new Swap (Integer);`).', {
      k: 'blank', code: '___\n   type T is private;\nprocedure Swap (A, B : in out T);', ans: [['generic']], hint: 'Keyword that starts a generic formal part.'
    }),
    L('ad22', 'ada', 3, 'Design by Contract: Pre & Post aspects', 'Ada 2012/2022 lets you attach executable specifications directly to subprograms using `with Pre => ...` and `Post => ...`, referencing the return value with `Func\'Result`.', {
      k: 'blank', code: 'function Safe_Div (A, B : Integer) return Integer\n   with ___ => B /= 0;', ans: [['Pre']], hint: 'Attach a precondition aspect ensuring B is not zero.'
    }),
    L('ad23', 'ada', 3, 'Type_Invariant & Static_Predicate', '`Static_Predicate` restricts a subtype to specific disjoint values (e.g., even numbers or valid HTTP status codes), while `Type_Invariant` enforces properties on private types across every public boundary.', {
      k: 'choice', q: 'When is an Ada `Type_Invariant` on a private type checked?', opts: ['Only once at program startup', 'On creation and on exit from public subprograms of its defining package', 'Never — it is a comment', 'On every CPU instruction'], a: 1
    }),
    L('ad24', 'ada', 3, 'Built-in concurrency with task', 'Unlike C or C++, concurrency is part of the core Ada language: a `task` runs concurrently with its enclosing scope and synchronizes cleanly via `entry` / `accept` rendezvous.', {
      k: 'blank', code: '___ Worker;\n___ body Worker is\nbegin\n   Put_Line ("Running");\nend Worker;', ans: [['task'], ['task']], hint: 'Declare a task specification and its task body.'
    }),
    L('ad25', 'ada', 3, 'Protected objects for race-free sharing', 'A `protected` object encapsulates shared data: multiple callers may run `function` readers concurrently, while `procedure` writers and guarded `entry` calls execute with automatic mutual exclusion.', {
      k: 'choice', q: 'In an Ada `protected` object, how do `function` operations differ from `procedure` operations?', opts: ['Functions are read-only and may execute concurrently; procedures have exclusive write access', 'Functions cannot return values', 'Procedures run without locking', 'There is no difference'], a: 0
    }),
    L('ad26', 'ada', 3, 'Real-time scheduling & delay until', 'For periodic hard real-time control loops, Ada provides `Ada.Real_Time` and `delay until Next_Release;` so jitter never accumulates over hours of flight.', {
      k: 'choice', q: 'Why do real-time Ada engineers prefer `delay until Next_Time;` over `delay 0.01;`?', opts: ['`delay until` runs faster than the CPU clock', 'Relative `delay` is illegal in Ada', '`delay until` disables interrupts', 'Absolute `delay until` eliminates cumulative timing drift across loop iterations'], a: 3
    }),
    L('ad27', 'ada', 3, 'SPARK formal verification & Ravenscar', 'SPARK is a formally analyzable subset of Ada (with `SPARK_Mode => On`) whose GNATprove tool mathematically proves absence of buffer overflows, integer overflows, and division by zero before deployment.', {
      k: 'choice', q: 'What does GNATprove verify on SPARK Ada code?', opts: ['JavaScript transpilation', 'Dynamic fuzzing only', 'Mathematical proof of absence of runtime errors (overflows, range violations, uninitialized reads) and contract compliance', 'Automatic garbage collection tuning'], a: 2
    }),
    P('adP1', 'ada', 2, 'Project: Flight-safe altitude & throttle types', 'Define a range-constrained `Throttle` type (0..100) and a safe `Altitude` subtype so invalid telemetry values are rejected immediately.', {
      k: 'blank', code: 'type Throttle is ___ 0 .. 100;\n___ Altitude is Integer range 0 .. 50_000;', ans: [['range'], ['subtype']], hint: 'Use `range` for the new type and `subtype` for the constrained Integer.'
    }),
    P('adP2', 'ada', 3, 'Project: Contract-verified bank withdrawal', 'Complete the `Pre` and `Post` contracts on `Withdraw` so negative amounts and overdrafts are impossible.', {
      k: 'blank', code: 'procedure Withdraw (Balance : in out Natural; Amount : Positive)\n   with ___ => Amount <= Balance,\n        ___ => Balance = Balance\'Old - Amount;', ans: [['Pre'], ['Post']], hint: 'Specify the Precondition and Postcondition aspects.'
    }),
    P('adP3', 'ada', 3, 'Project: Protected sensor buffer', 'Complete this thread-safe Ada `protected` object so multiple telemetry tasks can read and update `Reading` without data races.', {
      k: 'blank', code: '___ Sensor_Data is\n   procedure Update (V : Integer);\n   function Read return Integer;\n___\n   Reading : Integer := 0;\nend Sensor_Data;', ans: [['protected'], ['private']], hint: 'Declare a protected object and hide its state in the private section.'
    }),

    /* ==================== WAT / WebAssembly (21 new + 9 existing = 30) ==================== */
    L('wa9', 'wat', 1, 'Folded S-expressions vs flat instructions', 'WAT allows either flat stack-order instructions (`i32.const 3` then `i32.const 4` then `i32.add`) OR nested folded S-expressions `(i32.add (i32.const 3) (i32.const 4))`. Both compile to identical `.wasm` bytecode.', {
      k: 'predict', code: '(i32.mul\n  (i32.add (i32.const 2) (i32.const 3))\n  (i32.const 4))', ans: ['20'], hint: '(2 + 3) * 4 = 20.'
    }),
    L('wa10', 'wat', 1, 'local.set & local.tee', '`local.set $x` pops the top stack value into `$x`. `local.tee $x` stores the top value into `$x` AND leaves a copy on the stack — saving an extra `local.get`.', {
      k: 'predict', code: ';; $x starts at 0\ni32.const 6\nlocal.tee $x\nlocal.get $x\ni32.mul', ans: ['36'], hint: 'local.tee leaves 6 on the stack and sets $x = 6; 6 * 6 = 36.'
    }),
    L('wa11', 'wat', 2, 'Calling helper functions (call)', 'One Wasm function calls another with `call $name`. Arguments are pushed onto the stack in order; the callee pops them and pushes its `(result ...)`.', {
      k: 'blank', code: '(func $double (param $n i32) (result i32)\n  local.get $n\n  i32.const 2\n  i32.mul)\n(func (export "quad") (param $x i32) (result i32)\n  local.get $x\n  ___ $double\n  ___ $double)', ans: [['call'], ['call']], hint: 'Invoke $double twice using the call instruction.'
    }),
    L('wa12', 'wat', 2, 'Structured if / then / else', 'Wasm `if` pops an `i32` condition (0 = false, non-zero = true). If an `if` produces a value on the stack, declare `(result i32)` and include both `then` and `else`.', {
      k: 'predict', code: '(i32.const 0)\n(if (result i32)\n  (then (i32.const 10))\n  (else (i32.const 99)))', ans: ['99'], hint: '0 is false, so the else branch pushes 99.'
    }),
    L('wa13', 'wat', 2, 'block & br (forward exit)', 'In WebAssembly, branching (`br $label`) to a `block` jumps immediately to the END of that block — just like `break` in C.', {
      k: 'predict', code: '(block $done (result i32)\n  (i32.const 7)\n  (br $done)\n  (drop)\n  (i32.const 99))', ans: ['7'], hint: 'br $done exits the block early with 7 on the stack.'
    }),
    L('wa14', 'wat', 2, 'loop & br_if (backward branch)', 'Unlike `block`, branching to a `loop` label jumps back to the START of the loop! `br_if $lbl` pops an `i32` and branches only if it is non-zero.', {
      k: 'choice', q: 'Where does `br $L` jump when `$L` labels a `(loop $L ...)`?', opts: ['To the instruction right after the loop', 'Back to the beginning of the loop', 'To the start of the module', 'It traps with an error'], a: 1
    }, { pitfall: 'To get BOTH `break` and `continue`, wrap `(block $break (loop $continue ...))`!' }),
    L('wa15', 'wat', 2, 'Comparison operators & i32.eqz', 'Wasm comparisons like `i32.eq`, `i32.lt_s` (signed <), and `i32.gt_u` (unsigned >) push `1` for true or `0` for false. `i32.eqz` pushes `1` if the top value equals zero.', {
      k: 'predict', code: 'i32.const 5\ni32.const 5\ni32.eq', ans: ['1'], hint: '5 == 5 pushes 1 (true).'
    }),
    L('wa16', 'wat', 2, 'br_table jump tables', '`br_table $c0 $c1 $default` pops an `i32` index and jumps in O(1) time to the matching label (or the last default label if out of range) — ideal for compiling `switch` statements.', {
      k: 'choice', q: 'What high-level construct does WebAssembly\'s `br_table` instruction implement in O(1) time?', opts: ['A dense switch / jump table', 'Dynamic heap allocation', 'Recursive function calls', 'Floating-point division'], a: 0
    }),
    L('wa17', 'wat', 2, 'i32.load & i32.store in linear memory', '`i32.store` pops `[addr, value]` (value on top, address below) and writes 4 little-endian bytes to linear memory. `i32.load` pops `[addr]` and pushes the 32-bit integer.', {
      k: 'blank', code: ';; write 42 at memory address 16, then read it back\ni32.const 16\ni32.const 42\n___\ni32.const 16\n___', ans: [['i32.store'], ['i32.load']], hint: 'Store 42 with i32.store, then read it back with i32.load.'
    }),
    L('wa18', 'wat', 2, 'Data segments & static strings', 'A `(data (i32.const 0) "Hello")` section pre-initializes linear memory bytes at module instantiation time — just like `.rodata` in ELF or PE binaries.', {
      k: 'blank', code: '(memory (export "mem") 1)\n(___ (i32.const 0) "WASM")', ans: [['data']], hint: 'The WAT section that initializes linear memory bytes.'
    }),
    L('wa19', 'wat', 2, 'memory.size & memory.grow', '`memory.size` returns the current linear memory size in 64 KiB pages. `memory.grow` requests `N` additional pages, returning the previous page count (or `-1` if denied).', {
      k: 'choice', q: 'What value does `memory.grow` push onto the stack if the host refuses to allocate more pages?', opts: ['It throws a JavaScript exception', '0', '65536', '-1 (0xFFFFFFFF)'], a: 3
    }),
    L('wa20', 'wat', 2, 'Host imports (import)', 'A Wasm module starts completely sandboxed with zero I/O. It accesses host functions, memory, or globals only via explicit `(import "module" "name" ...)` declarations.', {
      k: 'blank', code: '(___ "env" "print" (func $print (param i32)))', ans: [['import']], hint: 'Keyword to bring a host function into the module.'
    }),
    L('wa21', 'wat', 2, 'Module globals (global.get / global.set)', 'Globals live for the lifetime of a module instance and are immutable by default. Wrap the type in `(mut i32)` to allow `global.set`.', {
      k: 'fix', code: '(global $hits i32 (i32.const 0))\n(func $inc\n  global.get $hits\n  i32.const 1\n  i32.add\n  global.set $hits)', line: 1, ans: ['(global $hits (mut i32) (i32.const 0))'], hint: 'Make $hits mutable by wrapping i32 in (mut i32).'
    }),
    L('wa22', 'wat', 3, 'Function tables & call_indirect', 'Because Wasm separates code from linear memory (preventing ROP/code-injection attacks), function pointers are stored as indices into a typed `(table ... funcref)` and invoked via `call_indirect`.', {
      k: 'choice', q: 'Why does WebAssembly use `table` + `call_indirect` instead of raw code-address pointers in linear memory?', opts: ['To allow self-modifying machine code', 'Because Wasm has no integer types', 'To guarantee control-flow integrity and prevent overwriting code pointers via buffer overflows', 'To disable type checking on calls'], a: 2
    }),
    L('wa23', 'wat', 3, 'Multi-value returns', 'Modern WebAssembly allows functions and blocks to return multiple values at once — e.g. `(result i32 i32)` — pushing both onto the stack without allocating a struct in memory.', {
      k: 'predict', code: '(func $swap (param $a i32) (param $b i32) (result i32 i32)\n  local.get $b\n  local.get $a)\n;; calling ($swap 10 20) then i32.sub computes 20 - 10:', ans: ['10'], hint: '$swap pushes 20 then 10; i32.sub computes 20 - 10 = 10.'
    }),
    L('wa24', 'wat', 2, 'Numeric types & signed vs unsigned ops', 'Wasm has four core scalar types: `i32`, `i64`, `f32`, `f64`. Integers have no inherent signedness — instead, instructions specify `_s` (signed) or `_u` (unsigned), such as `i32.div_s` vs `i32.div_u`.', {
      k: 'choice', q: 'Which instruction performs an UNSIGNED 32-bit integer right shift (filling high bits with 0)?', opts: ['i32.shr_s', 'i32.shr_u', 'u32.shr', 'i32.ashr'], a: 1
    }),
    L('wa25', 'wat', 3, 'Wasm SIMD (v128 vector ops)', 'WebAssembly\'s 128-bit SIMD extension adds the `v128` type and lane-wise instructions like `i32x4.add` and `f32x4.mul`, accelerating codecs, crypto, and ML inference at near-native speed.', {
      k: 'choice', q: 'How many 32-bit integer lanes are added in parallel by a single `i32x4.add` instruction?', opts: ['4 lanes (128 bits total)', '2 lanes (64 bits total)', '8 lanes (256 bits total)', '16 lanes (512 bits total)'], a: 0
    }),
    L('wa26', 'wat', 3, 'WASI & capability-based security', 'WASI (WebAssembly System Interface) lets Wasm run outside the browser (CLI, containers, edge). Instead of ambient root/filesystem access, the host grants explicit capability handles (e.g., only `/tmp`).', {
      k: 'choice', q: 'What security model does WASI use for file and network access?', opts: ['Direct x86 INT 0x80 syscalls', 'Unrestricted Ring-0 kernel access', 'Ambient root permissions by default', 'Capability-based security (least privilege via explicit host-granted handles)'], a: 3
    }),
    L('wa27', 'wat', 3, 'Binary format: magic bytes & LEB128', 'Every `.wasm` binary starts with the 4-byte magic header `00 61 73 6D` (`\\0asm`) followed by version `01 00 00 00`, and encodes integers compactly using variable-length LEB128.', {
      k: 'choice', q: 'What ASCII text is hidden inside the `.wasm` binary magic bytes `00 61 73 6D`?', opts: ['ELF\\0', 'WASM', '\\0asm', 'MZ\\0\\0'], a: 2
    }),
    P('waP2', 'wat', 2, 'Project: Countdown loop in WAT', 'Complete this WAT function that sums `1..n` using a `loop`, `local.tee`, and `br_if`.', {
      k: 'blank', code: '(func (export "sumTo") (param $n i32) (result i32)\n  (local $acc i32)\n  (___ $again\n    (local.set $acc (i32.add (local.get $acc) (local.get $n)))\n    (local.tee $n (i32.sub (local.get $n) (i32.const 1)))\n    ___ $again)\n  local.get $acc)', ans: [['loop'], ['br_if']], hint: 'Start a loop named $again and branch back while $n is non-zero with br_if.'
    }),
    P('waP3', 'wat', 3, 'Project: Sandboxed memory checksum', 'Complete this WAT snippet that imports a host logger, loads a 32-bit word from linear memory at `$ptr`, and passes it to `$log`.', {
      k: 'blank', code: '(___ "env" "log" (func $log (param i32)))\n(memory 1)\n(func (export "inspect") (param $ptr i32)\n  local.get $ptr\n  ___\n  call $log)', ans: [['import'], ['i32.load']], hint: 'Import the host log function and read 4 bytes with i32.load.'
    }),

    /* ==================== MASM (27 new + 3 existing = 30) ==================== */
    L('masm4', 'masm', 1, 'General-purpose registers & sub-registers', 'In 32-bit x86 MASM, `EAX`, `EBX`, `ECX`, `EDX` are 32-bit registers. Their lower 16 bits are `AX`, `BX`, `CX`, `DX`, and their low/high bytes are `AL`/`AH`, etc. In 64-bit MASM (`ml64`), they extend to `RAX`..`R15`.', {
      k: 'choice', q: 'Which register refers to the lowest 8 bits of `EAX`?', opts: ['AH', 'AL', 'AX', 'RAX'], a: 1
    }),
    L('masm5', 'masm', 1, '.model, .data, .code & END', 'A 32-bit Windows MASM program declares `.386`, `.model flat, stdcall`, places initialized variables in `.data`, instructions in `.code`, and ends with `END entryPoint`. Comments start with `;`.', {
      k: 'blank', code: '.386\n.model flat, stdcall\n.___\n    msg BYTE "Hi", 0\n.___\nmain PROC\n    ret\nmain ENDP\nEND main', ans: [['data'], ['code']], hint: 'Put initialized variables in .data and instructions in .code.'
    }),
    L('masm6', 'masm', 1, 'Data directives: BYTE, WORD, DWORD, QWORD', 'MASM reserves typed storage with `BYTE` (1B), `WORD` (2B), `DWORD` (4B), and `QWORD` (8B). Use `?` for uninitialized data and `DUP` to repeat values: `buf BYTE 64 DUP(0)`.', {
      k: 'choice', q: 'How many bytes does `arr DWORD 5 DUP(0)` reserve in memory?', opts: ['20 bytes', '10 bytes', '5 bytes', '40 bytes'], a: 0
    }),
    L('masm7', 'masm', 1, 'OFFSET vs direct label dereference', 'In MASM, `mov eax, myVar` loads the VALUE stored in `myVar`. To load the memory ADDRESS of `myVar`, you must use `OFFSET myVar` or `lea eax, myVar`.', {
      k: 'fix', code: '.data\n    val DWORD 99\n.code\n    mov esi, val\n    mov eax, [esi]', line: 4, ans: ['mov esi, OFFSET val', 'lea esi, val'], hint: 'Use OFFSET val (or lea esi, val) to load the address of val into ESI.'
    }, { pitfall: 'This is the biggest difference between MASM and NASM: in MASM, bare variable names dereference memory automatically.' }),
    L('masm8', 'masm', 2, 'PTR size overrides & memory addressing', 'When writing an immediate directly to memory via a pointer register (`[esi]`), MASM cannot guess the width — you must specify `BYTE PTR`, `WORD PTR`, or `DWORD PTR`.', {
      k: 'blank', code: 'mov ___ ___ [esi], 0', ans: [['DWORD'], ['PTR']], hint: 'Specify a 32-bit write using DWORD PTR.'
    }),
    L('masm9', 'masm', 1, 'Arithmetic: ADD, SUB, INC, DEC, IMUL, XOR', '`add eax, 5` adds 5 to EAX; `sub eax, ebx` computes `EAX = EAX - EBX`. `xor eax, eax` is the classic 2-byte zeroing idiom.', {
      k: 'predict', code: 'mov eax, 10\nadd eax, 6\nsub eax, 4\n; value in EAX:', ans: ['12'], hint: '10 + 6 - 4 = 12.'
    }),
    L('masm10', 'masm', 2, 'EFLAGS: ZF, CF, SF, OF', 'CPU arithmetic and comparison instructions update status flags in `EFLAGS`: Zero Flag (`ZF=1` when result is 0), Carry Flag (`CF` for unsigned overflow), Sign Flag (`SF`), and Overflow Flag (`OF` for signed overflow).', {
      k: 'choice', q: 'After `xor eax, eax`, which flag is guaranteed to be set to 1?', opts: ['CF (Carry Flag)', 'OF (Overflow Flag)', 'SF (Sign Flag)', 'ZF (Zero Flag)'], a: 3
    }),
    L('masm11', 'masm', 2, 'CMP, TEST & conditional jumps', '`cmp a, b` computes `a - b` and discards the result, setting flags. `test a, b` computes `a & b` and sets flags — `test eax, eax` followed by `jz` is the fastest check for zero.', {
      k: 'blank', code: '___ eax, eax\n___ is_zero', ans: [['test'], ['jz', 'je']], hint: 'Test EAX against itself and jump if zero (jz/je).'
    }),
    L('masm12', 'masm', 2, 'Signed (JL/JG) vs unsigned (JB/JA) jumps', 'After `cmp a, b`, use `JL`/`JLE`/`JG`/`JGE` (Less/Greater) for SIGNED integers, and `JB`/`JBE`/`JA`/`JAE` (Below/Above) for UNSIGNED integers.', {
      k: 'choice', q: 'Which jump instruction should follow `cmp eax, ebx` when comparing UNSIGNED sizes or addresses for `eax < ebx`?', opts: ['JL (Jump if Less)', 'JS (Jump if Sign)', 'JB (Jump if Below)', 'JO (Jump if Overflow)'], a: 2
    }),
    L('masm13', 'masm', 2, 'Counted loops with ECX & LOOP', 'The `LOOP label` instruction decrements `ECX` and jumps to `label` if `ECX != 0`.', {
      k: 'predict', code: 'xor eax, eax\nmov ecx, 4\nL1:\n    add eax, ecx\n    loop L1\n; value in EAX:', ans: ['10'], hint: 'ECX adds 4 + 3 + 2 + 1 = 10.'
    }),
    L('masm14', 'masm', 2, 'MASM high-level .IF / .WHILE directives', 'MASM provides structured directives (`.IF`, `.ELSE`, `.ENDIF`, `.WHILE`, `.ENDW`) that assemble into optimal `cmp` and conditional jump instructions without manual label clutter.', {
      k: 'blank', code: '.___ eax == 0\n    inc ebx\n.___', ans: [['IF'], ['ENDIF']], hint: 'Use MASM\'s .IF and .ENDIF structured directives.'
    }),
    L('masm15', 'masm', 2, 'Stack frames: PUSH, POP, ESP & EBP', 'The x86 stack grows DOWNWARD toward lower addresses. `PUSH` decrements `ESP` by 4 (or `RSP` by 8) and writes the value; `POP` reads and increments `ESP`.', {
      k: 'predict', code: 'push 10\npush 25\npop eax\npop ebx\n; value in EAX:', ans: ['25'], hint: 'Stacks are LIFO, so the first pop retrieves 25.'
    }),
    L('masm16', 'masm', 2, 'PROC, ENDP & LOCAL stack variables', 'A MASM procedure `Name PROC ... Name ENDP` automatically generates the `push ebp / mov ebp, esp` prologue and epilogue when parameters or `LOCAL` variables are declared.', {
      k: 'blank', code: 'Compute ___ x:DWORD\n    ___ temp:DWORD\n    mov eax, x\n    mov temp, eax\n    ret\nCompute ___', ans: [['PROC'], ['LOCAL'], ['ENDP']], hint: 'Declare PROC, a LOCAL variable, and close with ENDP.'
    }),
    L('masm17', 'masm', 2, 'PROTO & INVOKE', '`PROTO` declares a procedure\'s signature so `INVOKE` can type-check arguments, push them onto the stack in calling-convention order, and emit the `CALL`.', {
      k: 'blank', code: 'AddTwo ___ :DWORD, :DWORD\n; call AddTwo(5, 7):\n___ AddTwo, 5, 7', ans: [['PROTO'], ['INVOKE']], hint: 'Declare the prototype with PROTO and call it with INVOKE.'
    }),
    L('masm18', 'masm', 2, 'stdcall vs cdecl calling conventions', 'In 32-bit Windows, `stdcall` (used by Win32 APIs) pushes args right-to-left and the CALLEE cleans the stack (`ret N`). In `cdecl` (C standard), the CALLER cleans the stack (`add esp, N`) so variadic functions like `printf` work.', {
      k: 'choice', q: 'In 32-bit `cdecl`, who is responsible for cleaning arguments off the stack after a function returns?', opts: ['The operating system kernel', 'The caller via `add esp, N`', 'The callee via `ret N`', 'The linker'], a: 1
    }),
    L('masm19', 'masm', 2, 'Caller-saved vs callee-saved registers (USES)', 'On x86 Windows, `EAX`, `ECX`, `EDX` are volatile (caller-saved), while `EBX`, `ESI`, `EDI`, `EBP` are non-volatile (callee-saved). MASM\'s `USES esi edi` automatically pushes and pops them.', {
      k: 'choice', q: 'What does `MyFunc PROC USES ebx esi` tell MASM to generate automatically?', opts: ['PUSH ebx/esi in the prologue and POP esi/ebx before RET', 'Allocate ebx and esi on the heap', 'Zero ebx and esi before returning', 'Export the function to a DLL'], a: 0
    }),
    L('masm20', 'masm', 2, 'STRUCT & ENDS records', 'MASM `STRUCT ... ENDS` defines memory layouts with automatic field offsets, accessed via `mov eax, (Point PTR [esi]).y`.', {
      k: 'blank', code: 'Point ___\n    x DWORD ?\n    y DWORD ?\nPoint ___', ans: [['STRUCT'], ['ENDS']], hint: 'Open a MASM structure with STRUCT and close with ENDS.'
    }),
    L('masm21', 'masm', 3, 'Macros (MACRO / ENDM) & LOCAL labels', 'MASM macros expand inline at assembly time. Any label inside a macro MUST be declared `LOCAL` so calling the macro multiple times generates unique internal labels.', {
      k: 'blank', code: 'AbsEax ___\n    ___ done\n    test eax, eax\n    jns done\n    neg eax\ndone:\n___', ans: [['MACRO'], ['LOCAL'], ['ENDM']], hint: 'Define MACRO, declare LOCAL label done, and close with ENDM.'
    }),
    L('masm22', 'masm', 2, 'Bitwise & shift instructions (SHL, SHR, SAR)', '`SHL` shifts bits left (multiplying by powers of 2). `SHR` shifts unsigned bits right (inserting 0s), while `SAR` preserves the sign bit for signed division.', {
      k: 'predict', code: 'mov eax, 5\nshl eax, 2\n; value in EAX:', ans: ['20'], hint: 'Shifting 5 left by 2 bits computes 5 * 4 = 20.'
    }),
    L('masm23', 'masm', 3, 'Hardware string ops: REP MOVSB & REPNE SCASB', 'x86 string instructions operate on `[ESI]`/`[EDI]` (or `[RSI]`/`[RDI]`) with `ECX` as the count. `CLD` clears the Direction Flag so pointers increment forward.', {
      k: 'choice', q: 'Which instruction copies `ECX` bytes from `[ESI]` to `[EDI]` in a single hardware loop?', opts: ['REP MOVSB', 'LOOP MOV', 'XCHG ESI, EDI', 'LEA EDI, [ESI]'], a: 0
    }),
    L('masm24', 'masm', 3, '64-bit MASM (ml64) & Windows x64 ABI', 'In 64-bit Windows (`ml64.exe`), the first 4 integer/pointer arguments pass in `RCX`, `RDX`, `R8`, `R9` (in that exact order), and the return value is in `RAX`.', {
      k: 'choice', q: 'In the Windows x64 calling convention, which four registers hold the first four integer arguments?', opts: ['RDI, RSI, RDX, RCX', 'RAX, RBX, RCX, RDX', 'R8, R9, R10, R11', 'RCX, RDX, R8, R9'], a: 3
    }, { deep: 'Notice how Windows x64 (`RCX, RDX, R8, R9`) differs from Linux System V AMD64 (`RDI, RSI, RDX, RCX, R8, R9`)!' }),
    L('masm25', 'masm', 3, 'The 32-byte shadow space & 16-byte stack alignment', 'Before any `CALL` on Windows x64, the caller MUST allocate 32 bytes (`20h`) of "shadow space" (home space) on the stack for the callee and ensure `RSP` is 16-byte aligned.', {
      k: 'choice', q: 'Why does a Windows x64 function commonly begin with `sub rsp, 28h` (40 bytes) before calling a WinAPI function?', opts: ['Because x64 instructions are 40 bytes wide', 'To allocate a 40-character string buffer', '32 bytes of required shadow space + 8 bytes to re-align RSP to a 16-byte boundary after CALL pushed an 8-byte return address', 'To disable DEP'], a: 2
    }),
    L('masm26', 'masm', 3, 'Calling Win32/Win64 APIs (EXTERN / ExitProcess)', 'In `ml64`, external Windows API symbols are declared with `EXTERN ExitProcess:PROC` and linked against `kernel32.lib`.', {
      k: 'blank', code: '___ ExitProcess:PROC\n.code\nmain PROC\n    sub rsp, 28h\n    xor rcx, rcx\n    ___ ExitProcess\nmain ENDP', ans: [['EXTERN'], ['call']], hint: 'Declare the external symbol with EXTERN and invoke it with call.'
    }),
    L('masm27', 'masm', 3, 'Reading MSVC / MASM disassembly for reverse engineering', 'Recognizing compiler idioms — `xor eax, eax` (return 0), `lea eax, [rcx + rcx*2]` (multiply by 3), `sub rsp, 28h` (Win64 leaf/non-leaf frame), and `rip`-relative addressing `[rip + offset]` — lets you read Windows binaries fluently.', {
      k: 'predict', code: '; RCX = 7\nlea rax, [rcx + rcx*4]\n; value in RAX:', ans: ['35'], hint: 'LEA computes RCX + 4*RCX = 5 * 7 = 35 without touching memory!'
    }),
    P('masmP1', 'masm', 2, 'Project: Array sum with pointer addressing', 'Complete this MASM snippet that loads the address of `nums` into `ESI`, sums two `DWORD` elements into `EAX`, and advances by 4 bytes.', {
      k: 'blank', code: '.data\n    nums DWORD 15, 25\n.code\n    mov esi, ___ nums\n    mov eax, [esi]\n    ___ eax, [esi + 4]', ans: [['OFFSET'], ['add']], hint: 'Load the address with OFFSET and add the second DWORD at [esi + 4].'
    }),
    P('masmP2', 'masm', 3, 'Project: Reusable XOR cipher macro', 'Complete this MASM `MACRO` that XOR-encodes a register with a key byte and declares its end.', {
      k: 'blank', code: 'XorByte ___ reg, key\n    ___ reg, key\n___', ans: [['MACRO'], ['xor'], ['ENDM']], hint: 'Define MACRO, emit xor, and close with ENDM.'
    }),
    P('masmP3', 'masm', 3, 'Project: Clean Windows x64 ExitProcess call', 'Complete this 64-bit `ml64` exit sequence with the required 32-byte shadow space + alignment and first argument register `RCX` set to 0.', {
      k: 'blank', code: 'main PROC\n    sub rsp, ___\n    xor ___, rcx\n    call ExitProcess\nmain ENDP', ans: [['28h', '40'], ['rcx']], hint: 'Reserve 28h (40) bytes on RSP and zero RCX for exit code 0.'
    }),

    /* ==================== FORTH (21 new + 9 existing = 30) ==================== */
    L('forth9', 'forth', 1, 'Comments ( ... ) & \\ and inspecting with .S', 'Stack-effect comments use parentheses with a mandatory space after `(`: `( n -- n^2 )`. Line comments start with `\\ `. Use `.S` to print the entire stack without popping anything.', {
      k: 'choice', q: 'Which Forth word prints the current stack contents NON-destructively for debugging?', opts: ['.', '.S', 'DROP', 'EMIT'], a: 1
    }),
    L('forth10', 'forth', 1, 'ROT, NIP, TUCK & 2DUP', '`ROT` rotates the 3rd item to the top: `( a b c -- b c a )`. `NIP` drops the 2nd item `( a b -- b )`, `TUCK` copies top under 2nd `( a b -- b a b )`, and `2DUP` duplicates the top pair.', {
      k: 'predict', code: '1 2 3 ROT . . .', ans: ['1 3 2'], hint: '1 2 3 ROT leaves stack ( 2 3 1 ) with 1 on top; three dots pop 1, 3, 2.'
    }),
    L('forth11', 'forth', 1, 'TRUE (-1), FALSE (0) & comparisons', 'In standard Forth, `FALSE` is `0` and `TRUE` is `-1` (all bits 1). Comparisons like `=`, `<`, `>`, and `0=` pop operands and push `-1` or `0`.', {
      k: 'predict', code: '10 3 > .', ans: ['-1'], hint: '10 > 3 is true, which Forth represents as -1.'
    }),
    L('forth12', 'forth', 2, 'IF ... ELSE ... THEN branching', '`IF` pops the flag: if non-zero it runs the first branch, otherwise the `ELSE` branch; both rejoin at `THEN`.', {
      k: 'predict', code: ': LABEL ( n -- ) 0 < IF 100 ELSE 200 THEN . ;\n5 LABEL', ans: ['200'], hint: '5 < 0 is false (0), so ELSE pushes 200 and prints it.'
    }),
    L('forth13', 'forth', 2, 'AND, OR, XOR & INVERT', 'Because `TRUE` is `-1` (all 1-bits), Forth\'s `AND`, `OR`, `XOR`, and `INVERT` work seamlessly for both boolean logic and bitmasks.', {
      k: 'predict', code: '12 10 AND .', ans: ['8'], hint: '1100 & 1010 = 1000 (8).'
    }),
    L('forth14', 'forth', 2, 'Nested conditionals & CASE ... ENDCASE', 'Forth\'s `CASE ... OF ... ENDOF ... ENDCASE` provides clean multi-way dispatch without deeply nested `IF ... ELSE ... THEN` chains.', {
      k: 'blank', code: ': SIGN ( n -- s )\n  DUP 0 < ___ DROP -1 ___ 0 > IF 1 ELSE 0 THEN ___ ;', ans: [['IF'], ['ELSE'], ['THEN']], hint: 'Use IF, ELSE, and THEN to complete the nested conditional.'
    }),
    L('forth15', 'forth', 2, 'Counted loops: DO ... LOOP and I', '`limit start DO ... LOOP` runs from `start` up to `limit - 1`, exposing the current index via `I` (and outer loop index via `J`).', {
      k: 'predict', code: ': SUM3 0 4 1 DO I + LOOP . ;\nSUM3', ans: ['6'], hint: '4 1 DO runs I = 1, 2, 3; 0 + 1 + 2 + 3 = 6.'
    }),
    L('forth16', 'forth', 2, 'Stepped loops with +LOOP', '`+LOOP` pops a step increment from the stack each iteration (`2 +LOOP` counts by twos, `-1 +LOOP` counts down).', {
      k: 'predict', code: ': EVENS 0 6 0 DO I + 2 +LOOP . ;\nEVENS', ans: ['6'], hint: 'I takes values 0, 2, 4; 0 + 2 + 4 = 6.'
    }),
    L('forth17', 'forth', 2, 'Indefinite loops: BEGIN ... UNTIL & WHILE/REPEAT', '`BEGIN ... flag UNTIL` repeats until `flag` is true (non-zero). `BEGIN ... flag WHILE ... REPEAT` checks the condition at the top of the loop like a C `while`.', {
      k: 'blank', code: ': COUNTDOWN ( n -- )\n  ___ DUP 0 > ___ DUP . 1- ___ DROP ;', ans: [['BEGIN'], ['WHILE'], ['REPEAT']], hint: 'Use BEGIN ... WHILE ... REPEAT.'
    }),
    L('forth18', 'forth', 2, 'The Return Stack: >R, R> and R@', 'Forth has a second stack — the Return Stack. `>R` moves top of data stack to the return stack, `R@` copies it back, and `R>` pops it back to the data stack.', {
      k: 'fix', code: ': BAD-ADD ( a b c -- a+c b )\n  >R + ;', line: 2, ans: ['>R + R>', 'SWAP >R + R>'], hint: 'You must restore the value with R> before `;` exits the word!'
    }, { pitfall: 'Leaving an extra item on the return stack causes `;` to jump to your number as a return address!' }),
    L('forth19', 'forth', 2, 'Recursion with RECURSE', 'Inside a colon definition, the word being defined is not visible yet until `;` finishes — call it recursively using `RECURSE`.', {
      k: 'blank', code: ': FACT ( n -- n! )\n  DUP 2 < IF DROP 1 ELSE DUP 1- ___ * THEN ;', ans: [['RECURSE']], hint: 'Invoke the current word recursively with RECURSE.'
    }),
    L('forth20', 'forth', 2, 'VARIABLE, @ (fetch), ! (store) & +!', '`VARIABLE X` allocates a cell and pushes its address when `X` runs. `42 X !` stores 42 into `X`, `X @` fetches it, and `1 X +!` increments it in place.', {
      k: 'predict', code: 'VARIABLE SCORE\n10 SCORE !\n5 SCORE +!\nSCORE @ .', ans: ['15'], hint: '10 stored, +5 added in place -> 15 fetched.'
    }),
    L('forth21', 'forth', 2, 'CONSTANT & VALUE', '`100 CONSTANT MAX-HP` pushes 100 directly without needing `@`. `VALUE` acts like a fast constant whose value can be updated with `TO`.', {
      k: 'blank', code: '64 ___ BLOCK-SIZE\nBLOCK-SIZE .', ans: [['CONSTANT']], hint: 'Define a named constant with CONSTANT.'
    }),
    L('forth22', 'forth', 2, 'Arrays with CREATE, ALLOT & CELLS', '`CREATE BUF 10 CELLS ALLOT` reserves a 10-cell array in the dictionary. Index element `i` with `BUF SWAP CELLS + @`.', {
      k: 'choice', q: 'Why do portable Forth programs write `3 CELLS +` instead of `3 4 * +` when indexing an array?', opts: ['Cell size varies across 16-bit, 32-bit, and 64-bit Forth systems, and CELLS scales portably', 'Forth has no multiplication operator', 'ALLOT only works with bytes', 'CELLS automatically sorts the array'], a: 0
    }),
    L('forth23', 'forth', 2, 'Strings (S" ... " & TYPE) and byte access (C@ / C!)', '`S" Hello"` pushes `( c-addr u )` (address and byte length). `TYPE` prints `u` characters starting at `c-addr`. `C@` and `C!` fetch and store single bytes.', {
      k: 'blank', code: ': HELLO ( -- )\n  ___ Hello, Forth!" ___ CR ;', ans: [['S"'], ['TYPE']], hint: 'Create a string with S" and print it with TYPE.'
    }),
    L('forth24', 'forth', 3, 'Dictionary & threaded code internals', 'Forth stores every word in a linked-list Dictionary containing its name, flags, code field (CFA), and parameter field (PFA). Compiling a colon definition simply appends execution addresses (threaded code) into the dictionary.', {
      k: 'choice', q: 'What is "threaded code" in a classic Forth implementation?', opts: ['A network socket protocol', 'POSIX pthreads running in parallel', 'Garbage-collected byte arrays', 'A compiled word body consisting of a sequence of pointers/addresses to other words to execute'], a: 3
    }),
    L('forth25', 'forth', 3, 'Execution tokens (\' and EXECUTE)', 'Tick `\'` parses a word name and pushes its execution token (xt) onto the stack, just like a function pointer. `EXECUTE` runs the xt on top of the stack.', {
      k: 'predict', code: ': DOUBLE 2 * ;\n7 \' DOUBLE EXECUTE .', ans: ['14'], hint: '\' DOUBLE pushes DOUBLE\'s xt; EXECUTE applies it to 7 -> 14.'
    }),
    L('forth26', 'forth', 3, 'Defining words: CREATE ... DOES>', '`CREATE` creates a new dictionary entry; `,` compiles a cell into it; `DOES>` defines the runtime behavior shared by EVERY word created by this defining word — building custom data types in one line!', {
      k: 'predict', code: ': SCALE ( n -- ) CREATE , DOES> @ * ;\n3 SCALE TRIPLE\n8 TRIPLE .', ans: ['24'], hint: 'TRIPLE stores 3; running 8 TRIPLE fetches 3 and multiplies: 8 * 3 = 24.'
    }),
    L('forth27', 'forth', 3, 'IMMEDIATE words & extending the compiler', 'Marking a word `IMMEDIATE` tells Forth to execute it *during* compilation instead of compiling it — this is how Forth implements `IF`, `THEN`, `LOOP`, and user-defined syntax extensions right in Forth itself!', {
      k: 'choice', q: 'When does a Forth word marked `IMMEDIATE` run if it appears inside a `: ... ;` definition?', opts: ['Never — it is ignored', 'Only after the program exits', 'At compile time, while the colon definition is being compiled', 'In a background thread'], a: 2
    }),
    P('forthP2', 'forth', 2, 'Project: Variable-backed counter word', 'Complete this Forth counter that defines `TICKS`, initializes it to 0, and defines `TICK` to increment and print the new count.', {
      k: 'blank', code: '___ TICKS\n0 TICKS !\n: TICK ( -- ) 1 TICKS ___ TICKS ___ . ;', ans: [['VARIABLE'], ['+!'], ['@']], hint: 'Declare VARIABLE TICKS, increment with +!, and fetch with @.'
    }),
    P('forthP3', 'forth', 3, 'Project: Custom CONST-ADDER defining word', 'Use `CREATE ... DOES>` to build a defining word `ADDER` that creates specialized addition words like `10 ADDER ADD10`.', {
      k: 'blank', code: ': ADDER ( n -- )\n  ___ ,\n  ___ @ + ;\n10 ADDER ADD10', ans: [['CREATE'], ['DOES>']], hint: 'Use CREATE to make the new word and DOES> to define its runtime action.'
    })
  ];

  const PACK = { meta, units, lessons };
  if (typeof globalThis !== 'undefined') {
    (globalThis._CL_PACKS = globalThis._CL_PACKS || []).push(PACK);
    if (typeof CodeLessons !== 'undefined' && CodeLessons.registerPack) CodeLessons.registerPack(PACK);
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = PACK;
})();

