// Compact, high-density "Under the Hood" architectural mental models for all 85 languages.
// Teaches *why* each language works the way it does: execution pipeline, memory model, type/evaluation rules,
// design philosophy, and the core mental shifts required to truly understand the language (~60 KB total).
(() => {
  // Compact tuple format: [execution, memory, types, whyItExists, mentalShift]
  const M = {
    python: [
      'CPython compiles source to bytecode (.pyc) and runs it on a stack-based virtual machine with a Global Interpreter Lock (GIL, optional free-threading in 3.13+).',
      'Everything is a heap-allocated PyObject managed by reference counting plus a cyclic garbage collector. Variables are name-to-object bindings, never raw memory boxes.',
      'Dynamic and strong: objects carry their types at runtime, variables do not. Indentation defines block structure directly in the lexer via INDENT/DEDENT tokens.',
      'Designed by Guido van Rossum for human readability and rapid glue scripting — trading raw CPU speed for clarity and a huge "batteries included" standard library.',
      'Assignment never copies data (`b = a` binds two names to the same object). Understand mutability (list/dict) vs. immutability (int/str/tuple) and Python stops surprising you.'
    ],
    javascript: [
      'Engines like V8 parse JS to bytecode and JIT-compile hot paths to native machine code. Execution is single-threaded with an event loop: call stack -> microtasks (Promises) -> macrotasks (timers/I/O).',
      'Primitives copy by value; objects, arrays, and functions live on a garbage-collected heap (generational mark-and-sweep).',
      'Dynamic and weak with prototypal inheritance: every object links to a prototype chain (`[[Prototype]]`). `class` is syntactic sugar over prototypes.',
      'Created in 10 days to make web pages interactive without blocking the browser UI thread — which is why non-blocking callbacks and Promises are fundamental.',
      'Functions are closures that carry their lexical scope wherever they go, `this` depends on *how* a function is called (except arrow functions), and `===` avoids type-coercion traps.'
    ],
    html: [
      'Browsers stream HTML bytes into a DOM tree, parse CSS into a CSSOM tree, merge them into a Render Tree, compute Layout (box geometry), Paint pixels, and Composite GPU layers.',
      'Each DOM node is a live C++/JS object in the browser. CSS cascade resolves conflicts by origin, specificity (inline > ID > class > tag), and source order.',
      'Declarative markup + rule-based styling: HTML defines semantic meaning and accessibility; CSS defines visual presentation.',
      'Separating structure (HTML), style (CSS), and behavior (JS) lets documents remain accessible to screen readers, search engines, and every screen size.',
      'Think in boxes (Box Model with `border-box`) and layout algorithms (Normal Flow, Flexbox for 1D, Grid for 2D) — never fight the cascade with `!important`.'
    ],
    scratch: [
      'Event-driven block interpreter running at ~30 frames per second: each hat block spawns a cooperative script thread that yields at loop boundaries so animations stay smooth.',
      'Sprites hold their own position, direction, costume, and local ("for this sprite only") variables; clones duplicate state up to a 300-clone safety cap.',
      'Block shapes enforce syntax and types visually — rounded ovals report values, hexagonal diamonds report booleans, C-blocks wrap loops/branches, and hats start events.',
      'Built at MIT Media Lab to teach core computer science concepts (events, loops, conditionals, state, procedures) with zero syntax-error friction.',
      'Every game is a state machine updated inside a `forever` loop: initialize state under `when flag clicked`, sense inputs each frame, and coordinate sprites with `broadcast`.'
    ],
    sql: [
      'Declarative query engine: you state *what* result set you want, and the optimizer chooses *how* (index scan vs. sequential scan, hash join vs. nested loop) using table statistics.',
      'Data lives in fixed-size disk pages cached in a buffer pool, organized into B-tree indexes and heap tables with Write-Ahead Logging (WAL) for ACID crash recovery.',
      'Relational set/bag algebra with static column schemas and three-valued logic (`TRUE`, `FALSE`, `UNKNOWN`/`NULL`).',
      'Invented at IBM from E.F. Codd\'s relational algebra so applications can query and mutate structured data safely under concurrency without writing custom file-search code.',
      'SQL executes logically as `FROM/JOIN -> WHERE -> GROUP BY -> HAVING -> SELECT -> ORDER BY -> LIMIT` — knowing that order explains why `WHERE` cannot filter aggregates or window functions.'
    ],
    bash: [
      'Line-oriented command interpreter: each line undergoes brace expansion, tilde/variable expansion, command substitution, word splitting, and globbing BEFORE the command runs.',
      'Every external command runs in a forked child process with its own memory and file descriptors (`0` stdin, `1` stdout, `2` stderr); pipes connect stdout of one process to stdin of the next.',
      'Everything is a text string (even numbers, until inside `$((...))`). Exit status (`$?`: 0 = success, non-zero = failure) drives control flow (`if`, `&&`, `||`).',
      'Built as the GNU Bourne-Again Shell to interactively control Unix/Linux and glue small single-purpose tools together into pipelines.',
      'Master quoting (`"$var"` preserves spaces; `\'$var\'` stops all expansion) and exit codes (`set -euo pipefail`) — 90% of shell bugs come from unquoted word splitting.'
    ],
    powershell: [
      'Built on .NET: cmdlets compile to .NET classes and pass live, strongly typed .NET objects (not raw text!) directly from one pipeline stage to the next.',
      'Managed .NET garbage-collected heap with provider drives (`HKLM:`, `Env:`, `Cert:`) exposing Windows internals through uniform filesystem cmdlets.',
      'Dynamic by default with full .NET static type annotations (`[int]`, `[string]`). Comparisons use `-eq/-gt/-like` because `>` is file redirection.',
      'Created by Jeffrey Snover to replace fragile text-scraping admin scripts with structured, discoverable `Verb-Noun` automation over Windows and .NET.',
      'Stop thinking in text columns — think in objects! Pipe anything into `Get-Member` to inspect its properties, then filter with `Where-Object` and project with `Select-Object`.'
    ],
    c: [
      'Preprocessed (`#include`, `#define`), compiled directly to native CPU machine code, and linked into an executable with virtually zero runtime overhead.',
      'Manual memory layout: local variables sit on the fixed call stack (freed on return); dynamic allocations (`malloc`/`free`) sit on the heap. Pointers are raw numeric memory addresses.',
      'Static, weak typing with no runtime bounds checking: arrays decay to pointers, strings are `char` arrays ending in `\'\\0\'`, and invalid operations trigger Undefined Behavior (UB).',
      'Created by Dennis Ritchie to write Unix portably without assembly — giving programmers direct hardware control with minimal abstraction.',
      'Always visualize memory addresses, sizes (`sizeof`), lifetimes, and null terminators — C trusts *you* completely to enforce safety.'
    ],
    cpp: [
      'Ahead-of-time compiled to native machine code with zero-overhead abstractions: templates are monomorphized at compile time and inlined just like hand-written C.',
      'Deterministic stack lifetimes via RAII (Resource Acquisition Is Initialization): constructors acquire resources and destructors automatically release them on scope exit — no GC pauses.',
      'Static, strong, multi-paradigm (procedural, OOP, generic templates, functional lambdas) with explicit value vs. reference (`&`) vs. move (`&&`) semantics.',
      'Built by Bjarne Stroustrup to combine C\'s bare-metal speed with high-level type-safe abstractions for games, browsers, databases, and embedded systems.',
      'Never manage raw `new`/`delete` by hand in modern C++ — bind every resource to an owning object (`std::vector`, `std::string`, `std::unique_ptr`) and let RAII clean up.'
    ],
    java: [
      '`javac` compiles `.java` into platform-independent `.class` bytecode; the JVM interprets it first and then JIT-compiles hot methods to native machine code.',
      'Primitives live on the stack (or inline in objects); all objects live on a generational garbage-collected heap accessed via references.',
      'Static, nominal, object-oriented with erased generics and checked vs. unchecked exceptions. Everything lives inside a class, interface, enum, or record.',
      'Created for "Write Once, Run Anywhere" portability, memory safety, and large-team enterprise reliability.',
      'Separate interface from implementation (`List<T>` not `ArrayList<T>`), compare objects with `.equals()` (never `==`), and respect the `equals()`/`hashCode()` contract.'
    ],
    csharp: [
      'Roslyn compiles C# to .NET Intermediate Language (IL), which the CLR JIT-compiles to native code (or AOT-compiles with NativeAOT) with generational GC.',
      'Clear split between value types (`int`, `struct`, copied inline) and reference types (`class`, `string`, heap-allocated). `IDisposable` + `using` handles non-memory resources deterministically.',
      'Static, strong, with reified generics (preserved at runtime!), nullable reference analysis (`string?`), LINQ expression trees, and state-machine `async`/`await`.',
      'Designed by Anders Hejlsberg for .NET to combine high productivity, strong safety, and native-class performance across web APIs, Windows apps, and Unity games.',
      'Think in composable LINQ pipelines (deferred execution!), immutable `record`s, nullable safety, and `async Task<T>` all the way up.'
    ],
    go: [
      'Fast ahead-of-time compiler producing a single self-contained native static binary with a built-in M:N goroutine scheduler and low-latency concurrent garbage collector.',
      'Escape analysis automatically decides whether a variable lives on the stack or heap. Slices are 3-word headers `(ptr, len, cap)` over backing arrays.',
      'Static, strong, and deliberately simple: no class inheritance, implicit structural interfaces, explicit `(value, error)` returns, and deterministic zero values.',
      'Designed at Google to keep huge codebases fast to compile, easy for any teammate to read, and effortless to scale across multi-core networked servers.',
      'Compose small structs and implicit interfaces, handle every error explicitly, and synchronize goroutines by passing values over channels rather than locking shared memory.'
    ],
    rust: [
      'Compiles via LLVM to native machine code with zero garbage collector and zero runtime overhead — safety checks happen entirely at compile time.',
      'Affine ownership model: every value has one owner; moving transfers ownership; borrowing enforces "many shared `&T` OR one exclusive `&mut T`" so dangling pointers and data races cannot compile.',
      'Static, strong, expression-oriented with algebraic data types (`enum` + `match`), traits (typeclasses), explicit `Option`/`Result` (no `null`, no exceptions), and compile-time lifetimes (`\'a`).',
      'Created at Mozilla to give C/C++ bare-metal performance while eliminating memory-corruption vulnerabilities (70% of critical CVEs) at compile time.',
      'Don\'t fight the borrow checker — design data ownership as a clear tree, prefer borrowing slices (`&str`, `&[T]`), and make invalid states unrepresentable with enums.'
    ],
    typescript: [
      'A compile-time structural type checker that erases all type annotations and emits standard JavaScript — zero runtime overhead.',
      'Identical to JavaScript at runtime (V8/Node/browser heap & event loop); types exist purely to prove correctness before execution.',
      'Structural (shape-based) static type system with union/intersection types, control-flow narrowing, generics, mapped types, and conditional types.',
      'Built by Microsoft to make large JavaScript codebases refactorable and catch null/shape bugs in the editor before shipping.',
      'Model states with discriminated unions (`{ ok: true, data } | { ok: false, err }`), narrow `unknown` instead of using `any`, and remember types vanish at runtime so validate external JSON.'
    ],
    kotlin: [
      'Compiles to JVM bytecode (100% Java-interoperable), JS, or native binaries via LLVM. Coroutines compile `suspend` functions into lightweight continuation state machines.',
      'Same managed JVM heap and GC as Java, with zero-overhead `inline` functions and value classes to avoid wrapper allocations.',
      'Static, strong, expression-oriented with first-class nullable types (`T?` vs `T`), smart casts, data/sealed classes, and extension functions.',
      'Created by JetBrains to eliminate Java\'s boilerplate and `NullPointerException` bugs while keeping the entire Java/Android ecosystem.',
      'Embrace immutability (`val`, read-only collections), let the type system enforce nullability (`?.`, `?:`), and use `sealed class` + `when` for exhaustive state handling.'
    ],
    swift: [
      'Compiles via LLVM to fast native machine code for Apple platforms, Linux, and Windows.',
      'Uses Automatic Reference Counting (ARC) instead of a tracing garbage collector — objects free deterministically when their strong reference count hits zero (no GC pauses, watch for retain cycles with `weak`).',
      'Static, strong, with value semantics (`struct`/`enum` copied with copy-on-write), `Optional<T>`, Protocol-Oriented Programming, and actor-isolated `async`/`await`.',
      'Built by Apple to replace Objective-C with a modern, memory-safe, fast language that scales from scripting to OS frameworks.',
      'Reach for `struct` and `protocol` before `class`, unwrap optionals cleanly with `guard let`, and use `[weak self]` in escaping closures to prevent ARC leaks.'
    ],
    php: [
      'Compiles scripts to Zend Engine opcodes (cached in memory by OPcache) using a share-nothing request lifecycle: each HTTP request starts clean and tears down on completion.',
      'Reference-counted copy-on-write memory per request — mutating a copied array only duplicates memory when written.',
      'Dynamic by default with optional strict parameter/return types (`declare(strict_types=1)`), union types, and PHP 8 `match` expressions.',
      'Born to embed dynamic logic directly into web servers and now powers a massive share of the web (WordPress, Laravel, Symfony).',
      'Always use strict `===`, PDO prepared statements, `htmlspecialchars` for HTML output, and `password_hash` — modern PHP 8 is clean and safe when you avoid legacy quirks.'
    ],
    ruby: [
      'YARV compiles Ruby to bytecode (with YJIT compiling hot methods to native code in Ruby 3+). Every operation — even `1 + 2` — is a method call sent to an object.',
      'Garbage-collected object heap with interned `:symbols` and open classes that can be extended at runtime.',
      'Dynamic, strong, pure object-oriented (duck typing): only `false` and `nil` are falsy (`0` and `""` are truthy!).',
      'Designed by Yukihiro "Matz" Matsumoto to optimize for programmer happiness, expressiveness, and clean DSLs (powering Ruby on Rails).',
      'Think in message passing, `Enumerable` pipelines (`select`, `map`, `tally`), blocks/yield, and modules as mixins rather than rigid class hierarchies.'
    ],
    lua: [
      'Ultra-small (~250 KB) register-based bytecode VM (or LuaJIT\'s blazing-fast tracing JIT) designed to embed directly inside C/C++ host applications.',
      'Incremental mark-and-sweep garbage collector. A single universal data structure — the **table** (hybrid array + hash map) — powers arrays, dicts, modules, and objects.',
      'Dynamic, 1-based indexing, lexically scoped (`local`), with metatables (`__index`, `__add`) customizing every operation.',
      'Created in Brazil as a lightweight, fast, safe configuration and scripting language embedded into games (Roblox, WoW, Factorio), Neovim, Redis, and Nginx.',
      'Always declare `local`, master tables and metatables (`__index` + `:` colon syntax), and remember only `false` and `nil` are falsy.'
    ],
    binary: [
      'Digital hardware switches (transistors) have only two reliable voltage states: OFF (`0`) and ON (`1`). Every CPU instruction, number, letter, and pixel is built from combinations of bits.',
      'Memory is a flat array of 8-bit bytes addressed sequentially; multi-byte integers follow little-endian (x86/ARM) or big-endian (network) byte order.',
      'Bits have no inherent type — the exact same byte `0x41` means `65` (uint8), `\'A\'` (ASCII), or part of a float/instruction depending on how code interprets it.',
      'Understanding binary, hex, two\'s complement, bitwise algebra, and IEEE 754 is the bedrock of systems programming, networking, and cybersecurity.',
      'Group binary in 4s for hex (`0xF = 1111`) and 3s for octal (`chmod 755`), remember `2^N - 1` max values, and see bitwise masks as parallel boolean operations.'
    ],
    asm: [
      'Direct 1-to-1 human-readable mnemonics for CPU machine opcodes: Fetch instruction at `EIP/RIP` -> Decode -> Execute on registers/ALU -> Update `EFLAGS` -> Repeat.',
      'No variables or types exist — only CPU registers, flat virtual memory `[base + index*scale + disp]`, and the downward-growing hardware call stack (`ESP/RSP`, `EBP/RBP`).',
      'Untyped bit-width operations (`AL` 8-bit, `AX` 16-bit, `EAX` 32-bit, `RAX` 64-bit). Signed vs. unsigned meaning exists ONLY in the instruction you choose (`jg/jl` vs `ja/jb`, `sar` vs `shr`).',
      'Every compiled language ultimately runs as machine code; reading assembly is how systems engineers optimize hot loops and security researchers reverse-engineer binaries.',
      'Trace register state, `EFLAGS` (`ZF/CF/SF/OF`), and stack balance (`push`/`pop`/`call`/`ret`) instruction by instruction — `if` and `while` are just `cmp` + conditional jumps.'
    ],
    holyc: [
      'Single-pass JIT compiler built straight into TempleOS: every file and even every command-line prompt compiles immediately to 64-bit x86-64 machine code in RAM.',
      'Single flat, identity-mapped Ring-0 address space shared by all tasks (`MAlloc`/`Free`) with zero virtual memory protection between user code and kernel.',
      'C-like static typing with explicit bit-width names (`I64`, `U8`, `F64`, `U0` void), string statements, chained range checks (`1 <= x <= 10`), and `#exe` compile-time execution.',
      'Written by Terry Davis as a unified OS + compiler + shell language where the programmer has direct, unmediated control over the 64-bit hardware.',
      'Think of HolyC as "C redesigned for live interactive Ring-0 hacking": bare strings print, `()` is optional for zero-arg calls, and bitwise ops bind tighter than `==`.'
    ],
    scheme: [
      'Minimal Lisp dialect evaluated by applying the first element of every parenthesized list `(fn arg1 arg2)` to its evaluated arguments, with guaranteed Tail-Call Optimization (TCO).',
      'Garbage-collected heap of `cons` pairs (linked lists) and closures. Code and data share the exact same S-expression representation (homoiconicity).',
      'Dynamic, strong, lexically scoped, first-class functions and continuations (`call/cc`).',
      'Created at MIT (and immortalized by SICP) to prove that a tiny core of lambda calculus + lexical scope can express every programming paradigm cleanly.',
      'Stop thinking in mutable loops — express iteration as tail recursion over `(car xs)` and `(cdr xs)`, and treat functions as ordinary data.'
    ],
    prolog: [
      'Declarative logic engine using **unification** and depth-first **backtracking search** (SLD resolution): you state facts and logical rules (`:-`), and the engine searches for all variable bindings that satisfy your query.',
      'Logic terms (atoms, numbers, compound structures, `[Head|Tail]` lists) live on a managed trail/heap that automatically rewinds bindings whenever a branch backtracks.',
      'Untyped symbolic terms: lowercase identifiers are constant atoms; Uppercase identifiers are logic variables that can unify once per branch.',
      'Invented for AI, natural language processing, theorem proving, and constraint solving — where describing the *rules* is far cleaner than coding the search.',
      'Think relationally instead of imperatively: a single predicate like `append(A, B, C)` works forwards (joining) AND backwards (splitting) through unification!'
    ],
    forth: [
      'Threaded-code interpreter/compiler built around two stacks (Data Stack and Return Stack): space-separated words execute left to right, popping inputs and pushing outputs.',
      'Tiny dictionary of compiled word definitions in flat memory — a complete interactive compiler + OS fits in a few kilobytes of ROM.',
      'Untyped machine cells on the stack; Reverse Polish Notation (`3 4 +`) eliminates parentheses and operator precedence rules completely.',
      'Created by Charles Moore for controlling telescopes and embedded hardware with extreme minimalism and interactive speed.',
      'Track the stack diagram `( before -- after )` for every word and factor programs into tiny, 2-to-5-word definitions.'
    ],
    basic: [
      'Classic line-numbered interpreter (or bytecode compiler in QuickBASIC/FreeBASIC) executing statements in ascending line-number order.',
      'Simple global/scoped variable table and fixed arrays (`DIM`), originally fitting inside 4 KB–64 KB of 8-bit home-computer RAM.',
      'Simple scalar types (`$` suffix for strings, `%` for integers) with explicit `LET`, `PRINT`, `INPUT`, `FOR...NEXT`, and `GOSUB/RETURN`.',
      'Invented at Dartmouth in 1964 (Beginner\'s All-purpose Symbolic Instruction Code) to make computing accessible to non-specialists — sparking the 1980s home-computer revolution.',
      'Understand structured flow (`GOSUB/RETURN` vs. `GOTO`) and how classic BASIC maps directly onto early microcomputer memory and state.'
    ],
    masm: [
      'Microsoft Macro Assembler translates Intel-syntax x86/x64 assembly with high-level directives (`PROC`, `INVOKE`, `.IF`, macros) into COFF `.obj` files linked into Windows PE executables.',
      'Explicit `.DATA`, `.DATA?` (BSS), `.CODE`, and `.STACK` segments mapped by the Windows PE loader into virtual memory.',
      'Typed memory labels (`BYTE`, `WORD`, `DWORD`, `QWORD`) let MASM verify operand sizes at assembly time.',
      'Microsoft\'s flagship assembler for Windows drivers, low-level Win32/Win64 internals, shellcode research, and performance kernels.',
      'Combine raw x86 register/stack mastery with Windows calling conventions (`stdcall` on x86; `RCX, RDX, R8, R9` + 32-byte shadow space on Win64).'
    ],
    fsharp: [
      'Compiles to .NET IL running on the CLR with full C#/.NET interoperability, tail-call optimization, and lightweight async workflows.',
      'Managed .NET garbage-collected heap favoring immutable values and persistent collections.',
      'Static Hindley-Milner type inference (almost zero type annotations needed!), discriminated unions, records, units of measure, and `|>` forward piping.',
      'Functional-first .NET language designed for concise, bug-resistant domain modeling, finance, and data pipelines.',
      'Model domains with discriminated unions + exhaustive `match`, flow data left-to-right with `|>`, and isolate side effects cleanly.'
    ],
    vbnet: [
      'Compiles via Roslyn to the exact same .NET IL as C# and executes on the CLR with full access to the .NET Base Class Library.',
      'Managed .NET heap with value types (`Structure`) vs. reference types (`Class`) and deterministic `Using` disposal.',
      'Static typing (enforce `Option Strict On` to prevent accidental late binding!), case-insensitive keywords, and readable English-style blocks (`End If`, `End Sub`).',
      'Evolution of Visual Basic onto .NET, widely used in enterprise Windows desktop apps, Excel/Office automation, and legacy business systems.',
      'Turn `Option Strict On` and `Option Explicit On` first — underneath the English keywords, VB.NET has the exact same .NET power, LINQ, and `Async/Await` as C#.'
    ],
    nodejs: [
      'Embeds Chrome\'s V8 JavaScript engine with `libuv` (C event loop + thread pool for file/DNS I/O) to run JS outside the browser.',
      'V8 garbage-collected heap plus off-heap `Buffer` binary chunks and backpressured `Stream` pipelines for large files/sockets.',
      'Same dynamic JS language, extended with server APIs (`node:fs`, `node:http`, `node:path`, `process.env`) and CommonJS (`require`) / ESM (`import`) modules.',
      'Created by Ryan Dahl so web developers could write high-concurrency, non-blocking servers and CLI tools in JavaScript.',
      'Never block the single-threaded event loop with `*Sync` calls in a server — use `async`/`await` + streams, and validate paths/args against traversal and command injection.'
    ],
    batch: [
      'Interpreted line-by-line by `cmd.exe` with two-phase variable expansion: `%VAR%` expands at parse time (before a whole `(...)` block runs!), whereas `!VAR!` with `EnableDelayedExpansion` expands at execution time.',
      'Everything lives in process environment variables and exit codes (`%ERRORLEVEL%`); no native arrays or heap structures.',
      'Pure string substitution with `/A` enabling 32-bit signed integer arithmetic (`SET /A`).',
      'Windows\' built-in legacy shell scripting language from MS-DOS, still ubiquitous in installers, enterprise login scripts, and Windows incident response.',
      'Understanding parse-time `%VAR%` vs. delayed `!VAR!` expansion explains 90% of mysterious `.bat` loop bugs.'
    ],
    vbscript: [
      'Interpreted by Windows Script Host (`wscript.exe` / `cscript.exe`) with direct access to Windows COM automation objects (`WScript.Shell`, `Scripting.FileSystemObject`).',
      'Reference-counted COM objects (`Set obj = CreateObject(...)`) and dynamic `Variant` values.',
      'Every variable is a `Variant` that morphs subtype at runtime; `On Error Resume Next` silently skips errors if misused.',
      'Built for classic Windows admin scripting and still crucial for blue-team analysts reverse-engineering malicious `.vbs` scripts.',
      'Remember `Set` is required for object references, `&` joins strings, and always use `Option Explicit` to catch typos.'
    ],
    jscript: [
      'Microsoft\'s ES3-era JavaScript engine running inside Windows Script Host (`cscript`/`wscript`) and legacy IE/HTA with full ActiveX/COM access (`ActiveXObject`).',
      'Classic JS garbage-collected heap bridged directly to Windows COM objects.',
      'Dynamic ES3 JavaScript (`var`, `function`, `WScript.Echo`) without modern `let`/`const`/arrow functions.',
      'Used historically for Windows administration and heavily encountered in Windows security forensics (de-obfuscating `.js`/`.jse` droppers).',
      'Recognize it as pre-Node ES3 JavaScript wired directly into Windows COM (`WScript.Shell`, `ADODB.Stream`, `MSXML2.XMLHTTP`).'
    ],
    perl: [
      'Compiles source to an internal syntax/opcode tree in one fast pass and executes it on the Perl VM with an ultra-optimized C regex engine.',
      'Reference-counted memory with explicit sigils (`$scalar`, `@array`, `%hash`) and references (`\\@arr`, `$ref->[0]`).',
      'Context-sensitive dynamic typing: the exact same expression behaves differently in scalar context (`my $n = @arr` -> length) vs. list context!',
      'Created by Larry Wall for Unix text reporting and sysadmin glue ("There\'s More Than One Way To Do It") — inventing PCRE regexes used everywhere today.',
      'Always enable `use strict; use warnings;`, learn scalar vs. list context, and embrace `$_` and `=~` for effortless log processing.'
    ],
    awk: [
      'Pattern-action stream engine: automatically reads input record-by-record (line-by-line), splits each line into fields (`$1..$NF`), and runs every matching `pattern { action }` block.',
      'Auto-initializing variables (`0` or `""`) and built-in hash tables (associative arrays) for instant grouping/counting.',
      'Dynamic dual-nature string/number values; juxtaposition concatenates strings (`$1 ":" $2`).',
      'Created by Aho, Weinberger, and Kernighan at Bell Labs to slice, filter, and aggregate tabular logs and CSVs in one line.',
      'Think of `awk` as an implicit `while (read_line)` loop wrapped around your code, with `BEGIN` before line 1 and `END` after the last line.'
    ],
    sed: [
      'Line-by-line stream editor with two buffers: the **Pattern Space** (current line) and the **Hold Space** (scratchpad), applying editing commands (`s`, `d`, `p`, `q`) in order.',
      'Streams one line at a time using almost zero RAM even on multi-gigabyte log files.',
      'Pure text + regular expressions (`-E` for extended regex, `&` for full match, `\\1` for capture groups).',
      'The Unix workhorse for automated find-and-replace and line extraction inside shell pipelines.',
      'Master `s|old|new|g` (alternate delimiters), `-n` + `p` (quiet printing), and `/pattern/d` (deletion) and you can reshape any text stream in seconds.'
    ],
    fish: [
      'Modern interactive Unix shell designed with sane defaults: commands run without implicit word-splitting on variables, and completions/syntax highlighting work out of the box.',
      'Scoped variables (`set -l` local, `set -g` global, `set -U` universal persisted across all sessions!) where EVERY variable is a list.',
      'List-based strings with clean `if ... end`, `for ... end`, and `(cmd)` command substitution (no `$()` needed in classic fish, though supported in modern fish).',
      'Built to fix decades of POSIX/Bash quoting traps and give users an immediately productive interactive shell.',
      'Every variable is a list and never splits on spaces — learn `set` flags (`-l`, `-g`, `-x`, `-U`) and `string` built-ins.'
    ],
    haskell: [
      'GHC compiles Haskell via Core and STG to native machine code using **lazy (call-by-need) evaluation** — expressions build thunks and compute only when demanded.',
      'Generational garbage-collected heap with purely immutable values; sharing and fusion eliminate intermediate allocations.',
      'Static Hindley-Milner type inference, curried pure functions, algebraic data types, typeclasses (`Eq`, `Functor`, `Monad`), and `IO` isolating side effects in the type system.',
      'Created by a committee of researchers as a standard pure functional language for mathematically sound, refactorable software.',
      'Values never mutate, every function takes one argument, infinite lists work naturally via laziness, and Monads (`Maybe`, `Either`, `IO`) sequence effects cleanly.'
    ],
    zig: [
      'Compiles via LLVM (or its own self-hosted backend) to native code with `comptime` executing arbitrary Zig at compile time instead of C macros or C++ templates.',
      'Zero hidden allocations: functions that need heap memory take an explicit `std.mem.Allocator`, paired with `defer` and `errdefer` for leak-proof cleanup.',
      'Static, strong, with explicit bit-width integers (`u8`, `u12`), length-checked slices (`[]const u8`), optionals (`?T`), and error unions (`!T`).',
      'Created by Andrew Kelley as a simpler, safer modern C replacement with seamless C interoperability and cross-compilation out of the box.',
      'No hidden control flow, no hidden allocations — pass allocators explicitly, handle errors with `try`/`catch`, and use `comptime` for zero-cost generics.'
    ],
    nim: [
      'Compiles Python-like source to C, C++, or JavaScript, then invokes a native C compiler for full native speed — with hygienic compile-time macros operating directly on the AST.',
      'Deterministic ORC/ARC reference counting with cycle collection (no stop-the-world GC pauses) and stack value types.',
      'Static, strong, with UFCS (`a.f(b)` == `f(a, b)`), style-insensitive identifiers, generics, and `distinct` types.',
      'Designed to deliver Python\'s clean readability, C\'s native speed, and Lisp\'s macro power in one language.',
      'Use `let`/`const` for immutability, enjoy UFCS chaining, and remember Nim compiles straight to fast native binaries.'
    ],
    commonlisp: [
      'Interactive image-based runtime (SBCL compiles every function directly to native machine code on the fly!) with full live debugging and restarts.',
      'Garbage-collected heap of cons cells, vectors, structs, and CLOS objects.',
      'Dynamic, strong, multi-paradigm with homoiconic S-expressions, full `defmacro` syntax extension, and CLOS multiple-dispatch OOP.',
      'Standardized ANSI Lisp ("the programmable programming language") where you can extend the language itself to fit your problem domain.',
      'Code is literally nested lists (`(op arg1 arg2)`), macros rewrite code at compile time, and the condition/restart system lets you fix errors without unwinding the stack.'
    ],
    clojure: [
      'Compiles to JVM bytecode (or JS via ClojureScript) with interactive REPL-driven development and full Java interoperability.',
      'Persistent immutable data structures (vectors, maps, sets) using structural sharing — "modifying" returns a new version in $O(\\log_{32} N)$ while old versions stay untouched.',
      'Dynamic, strong, functional Lisp with explicit concurrency primitives (`atom`, `ref`, `agent`) separating identity from immutable value.',
      'Created by Rich Hickey to tame state and concurrency complexity on the JVM by making immutability the effortless default.',
      'Model data with plain immutable maps and vectors, transform them through `->>` / `->` pipelines, and isolate changing state inside `atom`s.'
    ],
    erlang: [
      'Compiles to BEAM VM bytecode: preemptive scheduler runs millions of isolated ~2KB processes across all CPU cores with soft real-time latency.',
      'Every process has its own private heap and GC — zero shared mutable state, so one crashing process never corrupts another.',
      'Dynamic, functional, immutable single-assignment variables (`=` pattern matching) and message passing (`!` / `receive`).',
      'Created at Ericsson for telephone switches requiring 99.9999999% uptime, hot code upgrades, and distributed fault tolerance.',
      'Embrace "let it crash": isolate work in tiny processes, pass immutable messages, and let OTP Supervisors restart failures cleanly.'
    ],
    elixir: [
      'Compiles to the exact same BEAM VM bytecode as Erlang, inheriting millions of lightweight processes, OTP supervision, and hot-reloading, plus hygienic Lisp-style macros.',
      'Per-process isolated heaps with immutable data structures and copy-on-send message passing.',
      'Dynamic, functional, pattern-matching (`=`) with `|>` pipelines, `when` guards, and protocols for polymorphism.',
      'Created by José Valim to bring Erlang\'s battle-tested distributed fault tolerance together with Ruby-inspired readability and modern tooling (`mix`, Phoenix).',
      'Think in immutable data transformations (`|>`), multi-clause pattern-matched functions, and isolated OTP processes (`GenServer`, `Supervisor`).'
    ],
    ocaml: [
      'Compiles to both fast bytecode and blazingly fast native machine code in milliseconds — famous for powering compilers, static analyzers, and high-frequency trading.',
      'Low-latency generational GC with uniform tagged word representation and immutable-by-default records/lists.',
      'Static Hindley-Milner type inference (no `null`!), algebraic variant types, exhaustive pattern matching, and a powerful functorized module system.',
      'Industrial-strength ML dialect proving that strong functional typing can compile instantaneously and run at near-C speed.',
      'Let the type checker guide your design: encode invariants in variants (`option`, `result`), match exhaustively, and compose modules cleanly.'
    ],
    r: [
      'Vectorized statistical interpreter (with C/Fortran BLAS/LAPACK underneath) where mathematical operations loop in compiled C across entire arrays automatically.',
      'Copy-on-modify vectors, matrices, lists, and `data.frame`s in an interactive analytical workspace.',
      'Dynamic, 1-based indexing, first-class missing values (`NA`), categorical `factor`s, and formula expressions (`y ~ x`).',
      'Built by statisticians for data analysis, biostatistics, econometrics, and publication-grade visualization (`ggplot2`).',
      'Never write scalar `for` loops when vectorized math works — think in whole columns/vectors and always check how `NA` propagates.'
    ],
    julia: [
      'Uses LLVM Just-In-Time (JIT) type specialization: the first call compiles machine code tailored to the exact argument types, matching C/Fortran speed on subsequent calls.',
      'Garbage-collected heap for mutable objects, with stack-allocated immutable `struct`s and column-major contiguous numeric arrays.',
      'Dynamic syntax with optional type annotations (`::Float64`) and **multiple dispatch** as its core organizing principle.',
      'Built at MIT to solve the "two-language problem" (prototyping in Python/R then rewriting in C/Fortran for speed).',
      'Write small type-stable functions, use dot broadcasting (`.+`, `.^`) for fused loops, and harness multiple dispatch instead of class inheritance.'
    ],
    fortran: [
      'Ahead-of-time compiled to highly vectorized native machine code; strict non-aliasing rules let compilers auto-vectorize loops even more aggressively than C.',
      'Contiguous column-major multi-dimensional arrays (1-based by default) with explicit `allocatable` arrays and minimal pointer aliasing.',
      'Static, strong (always write `implicit none`!), built-in complex numbers, whole-array slicing, and `do concurrent` parallelism.',
      'The first high-level language (1957, IBM) — still the backbone of climate modeling, computational fluid dynamics, and supercomputing.',
      'Always declare `implicit none`, think in whole-array operations, and iterate column-major (innermost index first) for peak cache speed.'
    ],
    cobol: [
      'Compiled to native mainframe/server code with fixed-point decimal arithmetic (`COMP-3` packed BCD) so pennies NEVER suffer IEEE 754 binary float rounding errors.',
      'Static, pre-allocated record layouts (`DATA DIVISION` with `PIC` pictures) designed for high-throughput batch file and database processing.',
      'Fixed-width picture types (`PIC 9(5)V99` for exact currency, `PIC X(20)` for text) organized into four mandatory Divisions (`IDENTIFICATION`, `ENVIRONMENT`, `DATA`, `PROCEDURE`).',
      'Designed in 1959 (guided by Grace Hopper) for self-documenting business, banking, payroll, and government transaction systems still running worldwide.',
      'Read COBOL from top to bottom as structured business records + English verbs (`MOVE`, `COMPUTE`, `PERFORM`), paying close attention to exact `PIC` widths and periods.'
    ],
    pascal: [
      'Single-pass compiled to fast native code (Free Pascal / Delphi) with clean top-down declaration order.',
      'Strong stack/heap separation (`new`/`dispose`), fixed/dynamic arrays with optional runtime bounds checking, and length-prefixed strings.',
      'Static, strict typing with `:=` assignment vs `=` comparison, subrange types (`1..100`), sets, records, and `begin ... end` blocks.',
      'Created by Niklaus Wirth to teach disciplined structured programming and compiler construction cleanly.',
      'Declare types and variables upfront before `begin`, respect `:=` vs `=`, and leverage subranges and sets to catch invalid data early.'
    ],
    ada: [
      'Compiled (GNAT/GCC) to native machine code with runtime range, index, and overflow checks (provable statically with SPARK formal verification).',
      'Deterministic stack/pool allocation with controlled types, explicit `access` pointers, and built-in concurrency (`task`, `protected` objects).',
      'Ultra-strong nominal typing: `type Meters is new Float` and `type Feet is new Float` CANNOT be accidentally added without explicit conversion!',
      'Commissioned for avionics, satellites, railways, and defense systems where a software bug can cost lives.',
      'Encode physical units and legal ranges directly into distinct types so the compiler — not a flight test — catches mismatches.'
    ],
    d: [
      'Compiles (DMD/LDC/GDC) to native machine code with Compile-Time Function Execution (CTFE) and `@safe`/`@nogc`/`pure` function attributes.',
      'Optional garbage collector alongside manual/RAII stack structs, and fat-pointer slices (`T[]`) carrying pointer + length.',
      'Static, strong, combining C-like syntax with ranges (lazy pipelines), templates, mixins, and UFCS chaining.',
      'Created by Walter Bright and Andrei Alexandrescu to modernize C++ with faster builds, slices, ranges, and cleaner metaprogramming.',
      'Think in Ranges (`filter`, `map`, `reduce`), use slices instead of raw pointers, and leverage CTFE to compute tables at compile time.'
    ],
    crystal: [
      'Compiles Ruby-like syntax directly through LLVM into fast, standalone native machine code with lightweight CSP concurrency (fibers + channels).',
      'Boehm garbage collector with stack-allocated `struct` value types and zero-overhead generics.',
      'Global static type inference with union types (`Int32 | String`) and compile-time nil safety — no `NoMethodError` on `nil` in production!',
      'Designed to give developers Ruby\'s joy and readability with C/Go-level compiled speed and static type checking.',
      'Write clean Ruby-style code while respecting union types (`if x.is_a?(String)` or `x.not_nil!`) so the compiler proves every call is valid.'
    ],
    scala: [
      'Compiles to JVM bytecode (or JS/Native) unifying full object-oriented classes/traits with deep functional programming.',
      'JVM garbage-collected heap favoring immutable persistent collections (`List`, `Vector`, `Map`) and structural `case class` values.',
      'Static, expressive type system with variance, `Option`/`Either`/`Try`, exhaustive `match`, `for`-comprehensions, and Scala 3 `given`/`using` contextual abstractions.',
      'Created by Martin Odersky to scale seamlessly from concise scripts to massive distributed data platforms (Apache Spark, Kafka).',
      'Prefer `val`, `case class`, `Option`, and immutable collection pipelines — treat `null` as forbidden.'
    ],
    dart: [
      'Dual-mode compiler: fast JIT with stateful Hot Reload during development, and AOT native ARM/x64 machine code (or JS/Wasm) in production.',
      'Single-threaded event loop per `Isolate` (no shared mutable memory between isolates!) with fast generational GC tuned for 60–120fps UI frames.',
      'Sound null safety (`String` can NEVER be null; `String?` is explicit), `final`/`const` immutability, mixins, and `Future`/`Stream` async.',
      'Built by Google for client UI engineering — powering Flutter across iOS, Android, web, and desktop from one codebase.',
      'Embrace sound null safety, named `{required ...}` parameters, `const` constructors, and `async`/`await` without blocking the UI isolate.'
    ],
    wat: [
      'Human-readable S-expression text format for WebAssembly (`.wasm`) binary bytecode, executed by a sandboxed stack-machine JIT inside every browser and WASI runtime.',
      'Strictly isolated Linear Memory: a bounds-checked flat array of 64 KiB pages — out-of-bounds access traps immediately and can NEVER touch host RAM.',
      'Minimal static value types (`i32`, `i64`, `f32`, `f64`), typed locals/globals, and structured control flow (`block`/`loop`/`if` — no arbitrary `goto`).',
      'Designed as a portable, near-native, capability-sandboxed compilation target for C, Rust, Zig, and Go on the web and edge.',
      'Trace the operand stack: arguments push first, operations pop them and push the result, and every host interaction must be explicitly imported/exported.'
    ],
    bf: [
      'Minimalist Turing machine interpreter with only 8 single-character instructions (`> < + - . , [ ]`); every other character is a comment.',
      'An array (tape) of byte cells initialized to 0 and a single movable data pointer (`>` right, `<` left).',
      'Untyped 8-bit wrapping integers (0–255); `.` outputs the current cell as an ASCII character and `,` reads one byte.',
      'Created by Urban Müller in 1993 to achieve Turing completeness with the smallest possible compiler (~240 bytes!).',
      'Because there are no variables, plan a tape map (cell 0 = counter, cell 1 = accumulator) and build idioms like `[-]` (zero cell) and `[- > + <]` (move/add).'
    ],
    ook: [
      'Direct 1-to-1 lexical isomorphism of Brainfuck: pairs of `Ook.`, `Ook?`, and `Ook!` map cleanly onto the exact 8 Brainfuck commands.',
      'Identical byte-cell tape and movable data pointer as Brainfuck.',
      'Only three tokens (`Ook.`, `Ook?`, `Ook!`) grouped in pairs (`Ook. Ook?` = `>`, `Ook? Ook.` = `<`, etc.).',
      'Created by David Morgan-Mar for orangutans (referencing Terry Pratchett\'s Librarian), proving syntax is completely separable from computational power.',
      'Read tokens strictly in pairs and mentally translate each pair to its Brainfuck equivalent (`>`, `<`, `+`, `-`, `.`, `,`, `[`, `]`).'
    ],
    cow: [
      'Brainfuck-inspired tape machine expanded to 12 `moo`-variant instructions, adding an internal single-cell register (`MMM`) and indirect instruction execution (`mOO`).',
      'Unbounded integer tape cells + one temporary register cell (`MMM`) that copies to/from the current cell.',
      'Case-sensitive `moo` spellings (`MoO` = +1, `MOo` = -1, `moO` = right, `mOo` = left, `MOO`/`moo` = loop, `OOM`/`oom` = integer I/O).',
      'Created by Sean Heber as a humorous Turing-complete tape language with extra conveniences like native integer printing and a register.',
      'Watch capitalization closely (`MoO` vs `MOo` vs `MOO` vs `moo`) and use `MMM` to carry values across the tape without destructively moving them.'
    ],
    befunge93: [
      '2D execution grid (80×25 torus that wraps around edges): the Instruction Pointer moves in 4 directions (`> < ^ v`, or `?` random) until it hits `@`.',
      'Unbounded LIFO integer stack PLUS the 2D code grid itself, which can be read (`g`) and overwritten (`p`) at runtime for self-modifying code!',
      'Signed integers on the stack (characters are pushed as ASCII codes inside `"..."` stringmode); popping an empty stack safely yields `0`.',
      'Created by Chris Pressey in 1993 to be as difficult to compile as possible — pioneering the entire family of 2D esoteric languages.',
      'Think spatially like laying train tracks: route the IP with arrows, branch with `_` (horizontal if) and `|` (vertical if), and use `#` to jump over obstacles.'
    ],
    funge98: [
      'Generalized N-dimensional Befunge (Unefunge 1D, Befunge 2D, Trefunge 3D+) with unbounded coordinate Funge-Space, arbitrary delta vectors, and multi-threaded `t` IP splitting.',
      'Stack-of-stacks (`{` / `}`), unbounded sparse Funge-Space memory, and dynamic extension libraries called **fingerprints** (`(` / `)`).',
      'Signed integers + vector coordinates; `r` reverses delta, `k` repeats the next instruction N times, and `\'` fetches a single character.',
      'Standardized successor to Befunge-93 lifting the 80×25 grid cap and adding concurrency, stack frames, and modular fingerprints.',
      'Think in `(position, delta)` vectors across infinite space rather than a fixed 80×25 box, and use `{ ... }` stack frames for clean subroutines.'
    ],
    malbolge: [
      'Virtual ternary machine specifically engineered to resist human programming: instructions decode via `(mem[C] + C) % 94` and self-encrypt via a permutation table after EVERY execution!',
      '59,049 (`3^10`) 10-trit ternary memory cells shared by code and data, plus three registers: `A` (accumulator), `C` (code pointer), and `D` (data pointer).',
      'Base-3 (ternary) numbers with a bizarre tritwise `crz` (crazy) operator and right-trit-rotation (`rotr`) instead of normal addition.',
      'Created by Ben Olmstead in 1998 (named after Dante\'s 8th circle of Hell) to be nearly impossible to program — the first Hello World took 2 years using AI beam search!',
      'Every instruction mutates after running, so real Malbolge programs rely on carefully crafted encryption cycles (`crazy` + `rotr`) and automated search tools.'
    ],
    piet: [
      'Visual 2D interpreter that reads bitmap images divided into colored pixel blocks (**codels**); commands are encoded NOT by colors themselves, but by the **hue & lightness change** between adjacent blocks!',
      'LIFO integer stack plus two state pointers: Direction Pointer (`DP`: right/down/left/up) and Codel Chooser (`CC`: left/right).',
      '18 chromatic colors (6 hues × 3 lightnesses) plus white (slides straight through with no-op) and black (impassable wall that rotates DP/CC).',
      'Created by David Morgan-Mar so programs look like Piet Mondrian abstract paintings — proving computation needs no text at all.',
      'To push a number `N`, paint a color block of area `N` codels and step into a block 1 lightness step darker (`push`). Every transition is a `(Δhue, Δlightness)` opcode.'
    ],
    chicken: [
      'Stack-based bytecode VM where the ONLY valid word is `chicken` — each line\'s **count** of the word `chicken` selects the opcode (0=exit, 1=push "chicken", 2=add, 3=sub, 4=mul, 5=eq, 6=load, 7=store, 8=jump, 9=char, 10+=push `N-10`).',
      'Unified stack/memory array: slot 0 holds self-reference, slot 1 holds user input, and the program\'s own opcodes sit right above the stack.',
      'Dynamic numbers and strings (`add` concatenates strings or adds numbers; `9` converts an integer to its ASCII character).',
      'Created by Torbjörn Söderstedt as a parody of Doug Zongker\'s "Chicken" scientific paper, yet it is genuinely Turing-complete!',
      'Count `chicken`s per line: `N >= 10` pushes the literal `N - 10`, and opcodes `2..9` pop operands just like a compact assembly stack machine.'
    ],
    intercal: [
      'Parody imperative language famous for inventing `COME FROM` (the inverse of `GOTO`), `ABSTAIN`/`REINSTATE` (dynamically disabling statements), and requiring `PLEASE` on ~1/5 to 1/3 of lines!',
      '16-bit spots (`.1`), 32-bit two-spots (`:1`), arrays (`,1`, `;1`), and per-variable stacks (`STASH` / `RETRIEVE`).',
      'Unsigned 16/32-bit integers with bizarre bit operators: mingle (`$`, interleaves bits), select (`~`, compresses masked bits), and unary `&`/`V`/`?` (rolling AND/OR/XOR).',
      'Created in 1972 by Don Woods and James Lyon to satirize FORTRAN/COBOL/PL/I by having nothing in common with any other major language.',
      'Balance `DO` and `PLEASE DO` politeness, remember `COME FROM` hijacks execution remotely, and read output in Roman numerals!'
    ],
    spl: [
      'Compiles (via `spl2c`) a Shakespearean play into C: characters on stage are integer stacks (`[Enter Romeo and Juliet]`), and spoken lines modify the OTHER character\'s value!',
      'Each character in the Dramatis Personae holds a signed integer stack (`Remember` pushes, `Recall` pops).',
      'Numbers are constructed as powers of 2: positive/neutral nouns = `+1`, negative nouns = `-1`, and each preceding adjective multiplies by `2` (`2^k`)!',
      'Created by Jon Åslund and Karl Hasselström to make source code read like Elizabethan drama.',
      'Count adjectives to compute `±2^k`, combine values with `the sum of ... and ...`, speak to the other character on stage, and jump between Scenes with `Let us proceed to Scene ...`.'
    ],
    chef: [
      'Executes a cooking recipe top-to-bottom: Ingredients initialize values, Method steps manipulate Mixing Bowls (stacks), and Baking Dishes collect final output (`Serves N`).',
      'Multiple numbered Mixing Bowls (LIFO stacks) and Baking Dishes (output stacks).',
      'Dry ingredients (`g`, `kg`) represent numeric integers; liquid ingredients (`ml`, `l`) represent Unicode characters (`Liquefy` converts numbers to chars!).',
      'Created by David Morgan-Mar so programs are valid (and sometimes actually edible!) cooking recipes.',
      'Track which Mixing Bowl is active, watch dry vs. liquid types for output formatting, and remember `Verb the ingredient until verbed` is Chef\'s loop.'
    ],
    whitespace: [
      'Stack-and-heap VM where ONLY Space (` `), Tab (`\\t`), and Linefeed (`\\n`) are tokens — every visible letter or symbol is completely ignored as a comment!',
      'LIFO integer stack, random-access integer heap (`store`/`retrieve`), and call stack for subroutines.',
      'Signed integers encoded in binary using Space = `0`, Tab = `1` (first bit is sign: Space = `+`, Tab = `-`), terminated by Linefeed.',
      'Created by Edwin Brady and Chris Morris on April Fools\' Day 2003 — famous for hiding invisible programs inside ordinary Python/C/Java source files (polyglots!).',
      'Read commands hierarchically: first the IMP (Instruction Modification Parameter: Space=Stack, Tab+Space=Math, Tab+Tab=Heap, LF=Flow, Tab+LF=I/O), then the specific opcode.'
    ],
    unlambda: [
      'Pure functional combinatory-logic interpreter with ZERO variables and ZERO `lambda` — every expression is built by prefix function application `` ` `` of `s`, `k`, `i`, and special combinators.',
      'Graph/tree reduction of combinator terms with eager (call-by-value) evaluation unless explicitly delayed with `d`.',
      'Everything is a 1-argument function: `i` is identity, `k` builds constants, `s` distributes arguments, `.x` prints `x` and acts like `i`, and `c` captures continuations (`call/cc`).',
      'Created by David Madore to explore pure SKI combinatory calculus and first-class continuations without named variables.',
      'Trace `` ` `` left-to-right (prefix binary tree): ``` ``kxy -> x ``` and ``` ```sxyz -> ``xz`yz ``` — any lambda expression can be mechanically compiled into SKI!'
    ],
    lolcode: [
      'Imperative scripting interpreter bracketed by `HAI 1.2` and `KTHXBYE`, where every statement updates an implicit accumulator variable `IT` used by conditionals (`O RLY?`).',
      'Scoped variable table (`I HAS A name ITZ val`) with dynamic reassignment (`name R newval`).',
      'Five types: `NOOB` (untyped), `TROOF` (boolean), `NUMBR` (int), `NUMBAR` (float), and `YARN` (string), with explicit casting via `MAEK`.',
      'Created by Adam Lindsay in 2007 from lolcat internet memes — yet designed cleanly enough to support loops, switches (`WTF?`), and functions (`HOW IZ I`).',
      'Think of LOLCODE as clean imperative prefix-math code (`SUM OF a AN b`) where `IT` holds the last expression\'s result for `O RLY? / YA RLY / NO WAI / OIC`.'
    ],
    arnoldc: [
      'Compiles Arnold Schwarzenegger movie-quote programs directly to Java Virtual Machine (`.class`) bytecode!',
      'Integer local variables declared with `HEY CHRISTMAS TREE` and manipulated inside `GET TO THE CHOPPER ... ENOUGH TALK` assignment blocks.',
      '16-bit/32-bit signed integers (`@NO PROBLEMO` = 1/true, `@I LIED` = 0/false); operations execute sequentially left-to-right without operator precedence.',
      'Created by Lauri Hartikka to prove you can build a real JVM-targeting compiler whose entire keyword table is 1980s action-movie one-liners.',
      'Map each quote to its imperative role (`GET TO THE CHOPPER` = assign, `BECAUSE I\'M GOING TO SAY PLEASE` = if, `STICK AROUND` = while) and remember math runs strictly top-to-bottom.'
    ],
    rockstar: [
      'Dynamically typed imperative language designed so valid programs read like 1980s power-ballad rock lyrics.',
      'Common (`my soul`), proper (`Tommy`), and pronoun (`it`, `she`, `they` — refers to the last named variable!) variables.',
      'Numbers can be written as **poetic literals**: each word\'s letter count mod 10 becomes a digit (`Tommy was a lovestruck ladykiller` -> `100`!).',
      'Created by Dylan Beattie as a tongue-in-cheek response to "rockstar developer" job ads — with a surprisingly clean, readable grammar.',
      'Remember blank lines close `If`/`While`/function blocks, pronouns track the last-mentioned variable, and poetic numbers count letters per word mod 10.'
    ],
    emojicode: [
      'A real compiled, statically typed, object-oriented language using LLVM whose keywords and standard library names are emojis (`🏁`, `🐇`, `🔁`, `😀`).',
      'Automatic reference counting (ARC) with value types (`🔢`, `👌`, `💯`) and heap classes (`🐇`).',
      'Static, strong, with explicit optionals (`🍬` / `🍺` unwrap), generics, protocols (`🐊`), and closures — remarkably similar in rigor to Swift!',
      'Created by Theo Weidmann to combine modern static OOP + LLVM native performance with universal emoji tokens.',
      'Ignore the novelty of the symbols and read the structure like Swift: `🍇 ... 🍉` are `{ ... }` braces, `➡️` binds immutable values, and `🖍🆕` declares mutable variables.'
    ],
    false: [
      'Stack-based postfix language whose original Amiga 68000 compiler was just **1,024 bytes** — inspiring both Brainfuck and Befunge!',
      'Integer data stack + 26 single-letter global variables (`a`..`z`), stored with `a:` and fetched with `a;`.',
      '32-bit signed integers where `-1` (all bits 1) is TRUE and `0` is FALSE, plus first-class lambdas `[...]` executed with `!`.',
      'Created by Wouter van Oortmerssen in 1993 to pack a genuinely usable, obfuscated, Turing-complete compiler into 1 KB.',
      'Master stack shuffling (`$` dup, `%` drop, `\\` swap, `@` rot), remember `-1` is true, and build `if` (`?`) and `while` (`#`) out of `[...]` lambdas.'
    ],
    underload: [
      'Pure string-stack concatenative language with only 8 commands (`:`, `!`, `~`, `*`, `(...)`, `a`, `^`, `S`) — where code strings on the stack are evaluated directly via `^`!',
      'A single LIFO stack whose elements are all strings (which double as both data and executable code blocks).',
      'Everything is a string; `a` wraps a string in parentheses `(s)` to quote it, `*` concatenates two strings, and `^` pops and executes a string as Underload code.',
      'Created by Alex Smith as a minimalist bridge between stack languages and lambda calculus (enabling tiny Church numerals and 1-line quines).',
      'Think of `(...)` as quoting a lambda, `a` as re-quoting, `*` as composing programs, and `^` as calling them — `(:a*~^)` is a famous self-duplicating engine.'
    ],
    brainflak: [
      'Pure balanced-bracket stack language where ONLY four bracket pairs exist: `()`, `[]`, `{}`, `<>`. Every bracket pair evaluates to an integer AND may have a stack side effect!',
      'Two LIFO integer stacks (active and inactive, swapped by `<>`); popping an empty stack returns `0`.',
      'Signed integers only: nilads (empty pairs like `()` = +1, `[]` = stack height) return values; monads (non-empty pairs) sum everything inside them and push/negate/loop.',
      'Created by DJMcMayhem to explore how far pure nested-expression evaluation can go using nothing but balanced brackets.',
      'Every monad evaluates to the **sum** of its contents: `(()())` pushes `2` (and returns `2`), `[...]` negates, and `{...}` repeats while top-of-stack != 0.'
    ],
    bct: [
      'Binary Combinatory Logic (BCL) & Bitwise Cyclic Tag (BCT) encode entire universal computers as pure bitstreams of `0`s and `1`s (`00` = K, `01` = S, `1` = apply in BCL; `0`/`1b` queue rewrites in BCT).',
      'In BCL, pure binary trees of SK combinators; in BCT, a FIFO bit-queue rewritten cyclically by the program bitstring.',
      'Nothing but bits (`0` and `1`) — proving universal computation needs no characters, numbers, or variables.',
      'Developed by John Tromp (BCL) and Matthew Cook (BCT, used to prove Rule 110 Turing-complete!) to measure the absolute minimum size of universal computers (Kolmogorov complexity).',
      'Read BCL prefix-free bitcodes (`00`=K, `01`=S, `1`=apply) or trace BCT\'s front bit (`0` deletes head, `1b` appends `b` if head is `1`).'
    ],
    fractran: [
      'Conway\'s ultra-simple register machine: a program is just a list of positive fractions; repeatedly multiply the current integer `n` by the FIRST fraction that yields an integer, halting when none does.',
      'The single integer `n` encodes an unlimited number of registers as its prime-factor exponents: `n = 2^a * 3^b * 5^c * ...`!',
      'Positive rational numbers (`p/q`) acting as simultaneous "if registers >= denominator exponents, subtract denominator exponents and add numerator exponents."',
      'Invented by mathematician John Conway (creator of Game of Life) to show that simple arithmetic on fractions is Turing-complete — including a 14-fraction prime generator (PRIMEGAME)!',
      'Factor `n` into primes immediately: multiplying by `3/2` simply means "decrement register `2`, increment register `3`."'
    ],
    whenever: [
      'Non-deterministic multiset scheduler: a program is a bag of numbered lines, each with a count; at each step, the runtime picks ONE available line **at random**, runs it, and decrements its count.',
      'No variables and no stacks — the ONLY state in the entire computer is the count `N(line)` of how many copies of each numbered line remain in the bag!',
      'Line-count mutations (`1#3` adds 3 copies of line 1, `-2` removes 1 copy of line 2) plus `defer(cond)` and `again(cond)` synchronization guards.',
      'Created by David Morgan-Mar to explore whether deterministic, Turing-complete computation is still possible when execution order is completely randomized.',
      'Use `defer(N(step1))` to force ordering despite random picking, and represent integer variables as the copy counts of dummy lines!'
    ],
    deadfish: [
      'Tiny 4-command accumulator interpreter (`i` +1, `d` -1, `s` square, `o` output) with one infamous quirk: if the accumulator ever hits `-1` or `256`, it silently resets to `0`!',
      'A single integer accumulator initialized to `0` — zero loops, zero memory tape, zero input.',
      'Single integer state; NOT Turing-complete (intentionally a minimalist toy language).',
      'Created by Jonathan Todd Skinner as a joke about overly restrictive languages — now a classic benchmark for writing your very first interpreter in any language.',
      'Plan shortest paths to target numbers using `s` (squaring: `0->1->2->4->16->256` resets!) and avoid hitting `256` or `-1` accidentally.'
    ],
    slashes: [
      'Pure string-rewriting engine: `/pattern/replacement/` repeatedly replaces the first occurrence of `pattern` with `replacement` until no matches remain, then outputs remaining literal text.',
      'A single mutable program/data string — replacements can even rewrite later `/.../` commands for self-modifying code!',
      'Plain strings with `\\` escaping `/` and `\\`; no numbers, no variables, no explicit loops.',
      'Created by Ørjan Johansen to prove that simple search-and-replace alone (with self-rewriting) is Turing-complete.',
      'Remember each `/a/b/` rule loops until `a` disappears completely — so `/a/aa/` is an infinite loop, and escaping `\\/` lets one rule generate another rule!'
    ],
    thue: [
      'Non-deterministic Semi-Thue string-rewriting grammar: rules `lhs::=rhs` fire in arbitrary order on matching substrings of the state string until no rule matches.',
      'A single mutable state string separated from the rule list by an empty `::=` line.',
      'Symbolic string patterns with `~text` emitting output and `:::` reading a line of input.',
      'Created by John Colagioia in 2000, directly implementing Axel Thue\'s 1914 formal string-rewriting system from computability theory.',
      'To force deterministic execution in a non-deterministic grammar, pass a single unique "cursor" symbol across the string so only one rule can match at a time!'
    ],
    hq9: [
      '4-command joke language (`H` prints "Hello, world!", `Q` prints the program\'s own source code [a quine!], `9` prints "99 Bottles of Beer", `+` increments an unreadable accumulator).',
      'One hidden integer accumulator that can be incremented by `+` but never read or printed.',
      'Four single-character commands; intentionally NOT Turing-complete.',
      'Created by Cliff Biffle to satirize trivial programming benchmarks ("Hello World", quines, 99 Bottles) by making each a single character.',
      'Recognize why HQ9+ is NOT Turing-complete (no branching, no unbounded state I/O) and why implementing an HQ9+ interpreter is a great 10-line warmup.'
    ],
    hexagony: [
      '2D hexagonal grid with 6 Instruction Pointers (one at each corner) and 6 movement directions, guided by mirrors (`/ \\ _ | < >`) and edge-wrapping rules.',
      'A separate infinite **hexagonal memory grid** of signed arbitrary-precision integers navigated by a Memory Pointer (`MP`) that moves and turns across hex edges!',
      'Arbitrary-precision signed integers; conditional branches inspect the current memory edge (`<= 0` turns left, `> 0` turns right).',
      'Created by Martin Ender to push 2D code-golf and spatial geometry to the limit.',
      'Visualize two hexagons simultaneously: the code hexagon (where the IP bounces off mirrors) and the memory hexagon (where the MP reads/writes edges).'
    ],
    velato: [
      'Compiles standard `.mid` MIDI music files into .NET executables: commands are encoded by the **musical interval** (semitones) between each note and the current **Command Root Note**!',
      'Typed variables (`let` int/double/char/string) plus stack/expression evaluation driven by note sequences.',
      'Intervals relative to the root note select keywords (e.g., Major 2nd = `let`, Major 6th = `print`, Minor 3rd = `if`, Perfect 4th = `while`); harmonies/chords can decorate without breaking logic.',
      'Created by Daniel Temkin so programs can be composed as genuinely listenable jazz or classical MIDI pieces.',
      'Always track the current Command Root Note — changing the root note changes the musical key while keeping the exact same interval-based grammar!'
    ]
  };

  function getModel(langId) {
    const r = M[langId];
    if (!r) return null;
    return { exec: r[0], mem: r[1], types: r[2], why: r[3], shift: r[4] };
  }

  /* Deterministic, zero-bloat per-lesson "Why this works" breakdown for every exercise kind */
  function explainLesson(l, langName) {
    if (!l || !l.ex) return '';
    const ex = l.ex, m = getModel(l.lang);
    const parts = [];
    if (ex.k === 'run') {
      parts.push('Your code runs live in the offline ' + langName + ' sandbox. The checker verifies both the exact stdout (`' + String(ex.expect || '').replace(/\n/g, ' ↵ ') + '`) and that you used the language feature this lesson teaches rather than hardcoding the answer.');
    } else if (ex.k === 'html') {
      parts.push('The browser parses your HTML/CSS directly into the sandboxed preview iframe (with scripts off for safety) so you can see how the DOM and CSS box model react to every edit.');
    } else if (ex.k === 'predict') {
      parts.push('Tracing output in your head forces you to simulate ' + langName + '\'s exact evaluation order, variable bindings, and edge cases — the single fastest way to build an accurate mental model.');
    } else if (ex.k === 'fix') {
      parts.push('Line ' + ex.line + ' violates ' + langName + '\'s rules or semantics. Spotting *why* that exact token fails (syntax, type, scope, or operator precedence) trains real debugging intuition.');
    } else if (ex.k === 'blank') {
      parts.push('Each blank tests the exact keyword, operator, or idiom ' + langName + ' expects in that syntactic slot — pay attention to punctuation, casing, and evaluation context.');
    } else if (ex.k === 'choice') {
      parts.push('This conceptual check isolates a core design rule of ' + langName + ' — focus on *why* the wrong options contradict how the language\'s runtime or compiler actually behaves.');
    }
    if (m) {
      if (l.lv === 1) parts.push('How ' + langName + ' executes this: ' + m.exec);
      else if (l.lv === 2) parts.push('Types & semantics at play: ' + m.types);
      else parts.push('Memory & deeper architecture: ' + m.mem);
    }
    return parts.join(' ');
  }

  const API = { M, getModel, explainLesson };
  if (typeof globalThis !== 'undefined') globalThis.CodeMentalModels = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})();
