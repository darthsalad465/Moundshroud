// College-course pack: BEAM, JVM, Cross-Platform & Managed Runtimes Track
// (Elixir, Erlang, Scala, Dart, Crystal, Node.js, VB.NET)
// Every course progresses from Beginner (1) -> Intermediate (2) -> Advanced (3) with unit lecture guides,
// syntax cheat sheets, mini projects, boss challenges, and free/open-source textbook references.
(() => {
  const L = (id, lang, lv, t, teach, ex, extra) => Object.assign({ id, lang, lv, t, teach, ex }, extra || {});
  const P = (id, lang, lv, t, teach, ex, extra) => Object.assign(L(id, lang, lv, t, teach, ex, extra), { proj: 1 });

  const meta = {
    elixir: {
      code: 'CS 340',
      track: 'BEAM, JVM & Managed Runtimes',
      hours: '30–40 hrs',
      prereq: 'Basic programming fundamentals in any language',
      summary: 'A full functional and concurrent systems course in Elixir on the Erlang BEAM VM: immutability, pattern matching, pipelines, structs, protocols, lightweight processes, OTP GenServers, supervision trees, and macros.',
      outcomes: [
        'Write idiomatic, immutable functional Elixir using pattern matching and the pipe operator',
        'Process collections cleanly with Enum, Stream, maps, keyword lists, and comprehensions',
        'Design polymorphic domain models with structs, behaviours, and protocols',
        'Build fault-tolerant concurrent systems with BEAM processes, Tasks, Agents, and GenServers',
        'Architect "let it crash" supervision trees and understand Elixir metaprogramming'
      ],
      resources: [
        { name: 'Elixir Official Getting Started Guides', kind: 'Free Official Documentation', url: 'https://hexdocs.pm/elixir/introduction.html' },
        { name: 'Elixir School', kind: 'Open-Source Community Textbook', url: 'https://elixirschool.com/' },
        { name: 'Joy of Elixir', kind: 'Free Beginner-Friendly Book', url: 'https://joyofelixir.com/' },
        { name: 'Mix & OTP Official Guide', kind: 'Free Official OTP Course', url: 'https://hexdocs.pm/elixir/introduction-to-mix.html' }
      ]
    },
    erlang: {
      code: 'CS 345',
      track: 'BEAM, JVM & Managed Runtimes',
      hours: '30–40 hrs',
      prereq: 'Basic programming experience; helpful alongside concurrency or networking courses',
      summary: 'A university-level course in Erlang and OTP: single-assignment variables, Prolog-inspired pattern matching, tail recursion, actor-model message passing, links and monitors, gen_server, supervisors, ETS, and distributed nodes.',
      outcomes: [
        'Write clean Erlang modules with multi-clause functions, guards, and immutable data terms',
        'Transform lists, binaries, and maps using list comprehensions and tail-recursive accumulators',
        'Implement actor-model concurrency with spawn, ! (send), receive, links, and monitors',
        'Build production fault-tolerant services with OTP gen_server and supervisor trees',
        'Understand BEAM scheduling, hot code loading, ETS tables, and distributed Erlang clusters'
      ],
      resources: [
        { name: 'Learn You Some Erlang for Great Good! (Fred Hebert)', kind: 'Free Online Book', url: 'https://learnyousomeerlang.com/' },
        { name: 'Erlang/OTP Official Reference Manual', kind: 'Free Official Spec', url: 'https://www.erlang.org/doc/reference_manual/users_guide.html' },
        { name: 'Adopting Erlang', kind: 'Free Open-Source Production Guide', url: 'https://adoptingerlang.org/' },
        { name: 'Erlang in Anger (Fred Hebert)', kind: 'Free Operations Handbook', url: 'https://www.erlang-in-anger.com/' }
      ]
    },
    scala: {
      code: 'CS 330',
      track: 'BEAM, JVM & Managed Runtimes',
      hours: '35–45 hrs',
      prereq: 'Introductory programming (Java, Python, or JS helpful)',
      summary: 'A comprehensive functional + object-oriented programming course in Scala 3 on the JVM: expressions, immutability, higher-order functions, algebraic data types, exhaustive pattern matching, Option/Either/Try, type classes with given/using, and Futures.',
      outcomes: [
        'Write concise, expression-oriented Scala using val, type inference, and immutable collections',
        'Model domains safely with case classes, enums (ADTs), traits, and exhaustive match expressions',
        'Eliminate null pointer bugs with Option, Either, Try, and for-comprehensions',
        'Design generic, type-safe abstractions using variance annotations and Scala 3 given/using type classes',
        'Compose asynchronous computations safely with Future and ExecutionContext'
      ],
      resources: [
        { name: 'Scala 3 Book (Official)', kind: 'Free Official Textbook', url: 'https://docs.scala-lang.org/scala3/book/introduction.html' },
        { name: 'Tour of Scala', kind: 'Free Official Interactive Guide', url: 'https://docs.scala-lang.org/tour/tour-of-scala.html' },
        { name: 'Creative Scala (Noel Welsh & Dave Gurnell)', kind: 'Free Open-Source Book', url: 'https://www.creativescala.org/' },
        { name: 'Scala Exercises', kind: 'Open-Source Practice Platform', url: 'https://www.scala-exercises.org/' }
      ]
    },
    dart: {
      code: 'CS 245',
      track: 'BEAM, JVM & Managed Runtimes',
      hours: '25–35 hrs',
      prereq: 'Basic programming fundamentals',
      summary: 'A complete course in modern Dart 3 for Flutter, CLI, and server applications: sound null safety, collection operators, classes and mixins, sealed classes and pattern matching, records, Futures, Streams, and Isolates.',
      outcomes: [
        'Write sound null-safe Dart using ?, ??, ?., !, late, final, and const',
        'Build expressive data pipelines with collection-if, collection-for, spread operators, and Iterable methods',
        'Architect reusable types with classes, named constructors, mixins, extensions, and sealed classes',
        'Use Dart 3 records and switch expressions for exhaustive, concise branching',
        'Handle asynchronous I/O and CPU-bound concurrency with async/await, Streams, and Isolates'
      ],
      resources: [
        { name: 'Dart Language Tour (Official)', kind: 'Free Official Documentation', url: 'https://dart.dev/language' },
        { name: 'Effective Dart Style & Design Guide', kind: 'Free Official Best Practices', url: 'https://dart.dev/effective-dart' },
        { name: 'Dart Asynchronous Programming Codelab', kind: 'Free Interactive Tutorial', url: 'https://dart.dev/codelabs/async-await' },
        { name: 'DartPad Online Playground', kind: 'Free Official Sandbox', url: 'https://dartpad.dev/' }
      ]
    },
    crystal: {
      code: 'CS 315',
      track: 'BEAM, JVM & Managed Runtimes',
      hours: '25–35 hrs',
      prereq: 'Basic programming experience (Ruby or Python helpful)',
      summary: 'A full course in Crystal: Ruby-inspired ergonomics compiled to native LLVM machine code with global type inference, compile-time union and nil safety, value structs, macros, C bindings, and CSP fibers with channels.',
      outcomes: [
        'Write clean, Ruby-like Crystal code backed by static compile-time type checking',
        'Eliminate nil crashes using union types (T | Nil), if-var flow typing, and .try/.not_nil!',
        'Choose appropriately between heap-allocated classes and stack-allocated value structs',
        'Leverage generics, Enumerable blocks, and compile-time macros to eliminate boilerplate',
        'Build high-throughput concurrent network services using fibers, channels, and HTTP::Server'
      ],
      resources: [
        { name: 'Crystal Official Language Reference', kind: 'Free Official Book', url: 'https://crystal-lang.org/reference/' },
        { name: 'Crystal for Rubyists', kind: 'Free Open-Source Guide', url: 'https://www.crystalforrubyists.com/' },
        { name: 'Crystal API Standard Library Docs', kind: 'Free Official Reference', url: 'https://crystal-lang.org/api/' },
        { name: 'Crystal Exercism Track', kind: 'Free Open-Source Exercises', url: 'https://exercism.org/tracks/crystal' }
      ]
    },
    nodejs: {
      code: 'CS 275',
      track: 'BEAM, JVM & Managed Runtimes',
      hours: '30–40 hrs',
      prereq: 'JavaScript fundamentals (ES6+, promises, async/await)',
      summary: 'A practical server-side systems course in Node.js: CommonJS vs ESM modules, process and environment management, async filesystem and binary Buffers, EventEmitter and Streams with backpressure, HTTP APIs, event loop internals, Worker Threads, and backend security.',
      outcomes: [
        'Build modular Node.js CLI tools and backend services using ESM, fs/promises, path, and Buffer',
        'Process large files and network payloads efficiently with EventEmitter and Readable/Writable/Transform streams',
        'Create resilient HTTP servers and clients with proper routing, status codes, and AbortController timeouts',
        'Reason accurately about the V8 + libuv event loop, microtasks, timers, and Worker Threads',
        'Defend Node.js services against path traversal, command injection, timing attacks, and prototype pollution'
      ],
      resources: [
        { name: 'Node.js Official Learn Guides', kind: 'Free Official Course', url: 'https://nodejs.org/en/learn/getting-started/introduction-to-nodejs' },
        { name: 'Node.js API Documentation', kind: 'Free Official Reference', url: 'https://nodejs.org/docs/latest/api/' },
        { name: 'Node.js Security Best Practices', kind: 'Free Official Security Guide', url: 'https://nodejs.org/en/learn/getting-started/security-best-practices' },
        { name: 'The Node.js Event Loop Guide', kind: 'Free Official Internals Guide', url: 'https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick' }
      ]
    },
    vbnet: {
      code: 'CS 215',
      track: 'BEAM, JVM & Managed Runtimes',
      hours: '25–35 hrs',
      prereq: 'None — beginner-friendly introduction to .NET programming',
      summary: 'A complete college course in Visual Basic .NET (VB.NET) on the .NET CLR: Option Strict type safety, structured control flow, Sub vs Function procedures, generic collections, OOP with classes and interfaces, LINQ query syntax, async/await, and secure .NET development.',
      outcomes: [
        'Write strongly typed VB.NET with Option Explicit On and Option Strict On',
        'Structure readable logic using If/ElseIf, Select Case, For/Next, For Each, and Do While loops',
        'Design modular programs with Sub/Function, ByVal/ByRef, Optional parameters, and Modules',
        'Build object-oriented .NET architectures with Classes, Auto-Properties, Inheritance, and Interfaces',
        'Query collections with LINQ, handle errors with Try/Catch/Using, and write async I/O with Async/Await'
      ],
      resources: [
        { name: 'Microsoft Learn: Visual Basic Guide', kind: 'Free Official Documentation', url: 'https://learn.microsoft.com/en-us/dotnet/visual-basic/' },
        { name: 'VB.NET Language Reference', kind: 'Free Official Reference', url: 'https://learn.microsoft.com/en-us/dotnet/visual-basic/language-reference/' },
        { name: 'LINQ in Visual Basic', kind: 'Free Official Guide', url: 'https://learn.microsoft.com/en-us/dotnet/visual-basic/programming-guide/concepts/linq/' },
        { name: '.NET Fundamental Concepts', kind: 'Free Official Platform Guide', url: 'https://learn.microsoft.com/en-us/dotnet/fundamentals/' }
      ]
    }
  };

  const units = {
    elixir: [
      ['Foundations, Data Types & Pattern Matching', 'IO.puts; atoms & tuples; = match operator; string interpolation; pin operator ^ and immutability', 'ex1 ex4 ex5 ex6 ex13', {
        overview: 'Elixir is a dynamic, functional language built on the Erlang VM (BEAM). All data is immutable, and `=` is the match operator rather than assignment — it binds variables to make both sides equal.',
        syntax: '{:ok, val} = {:ok, 42}\nexpected = 42\n^expected = val  # pin operator matches existing value\nIO.puts("Result: #{val}")',
        pitfalls: 'Rebinding `x = 2` creates a new binding rather than mutating memory; use `^x` when you want to match against `x`\'s current value instead of rebinding it.'
      }],
      ['Collections, Enum & Pipe Operator', 'pipe |>; Enum.map & filter; maps & keyword lists; linked lists [h | t]; Enum.reduce; pipe project', 'ex2 ex7 ex8 ex14 ex15 exP1', {
        overview: 'Elixir lists are singly linked lists (`[head | tail]`), maps (`%{k => v}`) provide fast key-value lookup, and keyword lists (`[a: 1]`) are ordered option lists. The pipe operator `|>` passes the result of one expression as the first argument to the next.',
        syntax: '[1, 2, 3, 4]\n|> Enum.filter(&(rem(&1, 2) == 0))\n|> Enum.map(&(&1 * 10))',
        pitfalls: 'Appending to the end of a linked list with `list ++ [x]` is O(n); prepend with `[x | list]` (O(1)) and reverse at the end if needed.'
      }],
      ['Modules, Functions & Control Flow', 'defmodule & def; guards (when); case matching; multi-clause functions; with & cond', 'ex9 ex10 ex11 ex16 ex17', {
        overview: 'Code lives in modules (`defmodule`). Instead of big `if/else` chains, idiomatic Elixir uses multiple function clauses with pattern matching and `when` guards, plus `case`, `cond`, and `with` for chaining `{:ok, _}` steps.',
        syntax: 'def fact(0), do: 1\ndef fact(n) when n > 0, do: n * fact(n - 1)\nwith {:ok, a} <- fetch_a(), {:ok, b} <- fetch_b(a), do: {:ok, b}',
        pitfalls: 'Clause order matters: a catch-all clause like `def f(x)` placed before `def f(0)` will shadow `def f(0)` so it never runs.'
      }],
      ['Structs, Protocols & Idiomatic Elixir', 'defstruct & enforce_keys; Map/Struct updates %{s | k: v}; Protocols; Streams (lazy); struct project', 'ex18 ex19 ex20 ex21 exP2', {
        overview: 'Structs are tagged maps (`%User{name: "Ada"}`) that give compile-time field checks and default values. Protocols provide data-driven polymorphism, and `Stream` enables lazy, constant-memory pipelines over huge or infinite sequences.',
        syntax: 'defmodule User do\n  defstruct [:name, role: :member]\nend\nu = %User{name: "Ada"}\nu2 = %{u | role: :admin}',
        pitfalls: 'The update syntax `%{u | role: :admin}` only works for keys that already exist in the map or struct — it raises `KeyError` on unknown keys.'
      }],
      ['Concurrency on the BEAM', 'BEAM VM; spawn/send/receive; Process links & monitors; Task.async & Task.await', 'ex3 ex12 ex22 ex23', {
        overview: 'BEAM processes are isolated, preemptively scheduled actors costing only ~2 KB of RAM. They share no memory and communicate solely via asynchronous message passing (`send` and `receive`). Links and monitors let processes detect crashes cleanly.',
        syntax: 'task = Task.async(fn -> heavy_work() end)\nresult = Task.await(task, 5_000)',
        pitfalls: 'An unhandled `receive` loop without a timeout or catch-all clause can accumulate unmatched messages in the mailbox and grow memory indefinitely.'
      }],
      ['OTP, GenServer, Supervision & Macros', 'GenServer callbacks; Supervisors & restart strategies; Agent state; quote/unquote macros; OTP project', 'ex24 ex25 ex26 ex27 exP3', {
        overview: 'OTP (Open Telecom Platform) packages battle-tested concurrency patterns: `GenServer` for stateful servers, `Agent` for simple state wrappers, and `Supervisor` trees that automatically restart crashed workers ("let it crash"). Elixir\'s own syntax is built with hygienic macros (`quote`/`unquote`).',
        syntax: 'def handle_call(:get, _from, state), do: {:reply, state, state}\ndef handle_cast({:push, x}, state), do: {:noreply, [x | state]}',
        pitfalls: '`GenServer.call` is synchronous and times out after 5 seconds by default; avoid blocking a single GenServer with slow I/O that starves all callers.'
      }]
    ],
    erlang: [
      ['Foundations, Terms & Pattern Matching', 'io:format; single-assignment matching; atoms & variables; tuples & tagged results; comments & periods', 'er1 er3 er4 er5 er6', {
        overview: 'Erlang was created at Ericsson for 99.9999999% uptime telecom switches. Variables start with an Uppercase letter and are single-assignment; lowercase identifiers are atoms (symbolic constants). Every top-level expression ends with a period `.`.',
        syntax: '{ok, Port} = {ok, 8080}.\nio:format("Listening on ~p~n", [Port]).',
        pitfalls: 'Forgetting that lowercase words are atoms and Uppercase words are variables is the #1 beginner mistake; also remember `,` separates expressions while `.` ends a function or shell statement.'
      }],
      ['Modules, Functions & Guards', '-module and -export; multi-clause functions; guards (when); case/if expressions; funs; calculator project', 'er7 er8 er9 er10 er11 erP1', {
        overview: 'Every Erlang file defines a `-module(name).` and explicitly lists public functions with `-export([func/arity]).`. Functions are identified by both name and arity (`add/2` differs from `add/3`).',
        syntax: '-module(math_util).\n-export([abs_val/1]).\nabs_val(X) when X < 0 -> -X;\nabs_val(X) -> X.',
        pitfalls: 'Erlang\'s `if` has no `else` keyword — you must write a final `true -> ...` guard branch, or it raises `if_clause` when no guard matches.'
      }],
      ['Lists, Tuples, Maps & Comprehensions', '[Head | Tail] lists; maps #{k => v}; list comprehensions; binaries <<...>>; records', 'er12 er13 er14 er15 er16', {
        overview: 'Erlang excels at parsing binary protocols (`<<Ver:4, Len:12, Payload/binary>>`) and transforming lists with mathematical list comprehensions (`[X*2 || X <- List, X > 0]`). Maps (`#{}`) provide O(log n)/hash key-value lookup.',
        syntax: 'Evens = [X || X <- [1,2,3,4,5,6], X rem 2 =:= 0].\nM = #{host => "localhost", port => 8080}.',
        pitfalls: 'Strings in Erlang are lists of integer codepoints (`"hi" =:= [104, 105]`), whereas UTF-8 binary strings use `<<"hi">>`. Use `=:=` for exact equality (`1 =:= 1.0` is `false`, `1 == 1.0` is `true`).'
      }],
      ['Recursion, Higher-Order Functions & Errors', 'tail recursion; lists:map/filter/foldl; try/catch/of; let-it-crash philosophy; accumulator project', 'er17 er18 er19 er20 erP2', {
        overview: 'Erlang has no `for` or `while` loops — iteration is expressed with recursion and `lists` higher-order functions. Tail-recursive functions pass an accumulator so the BEAM reuses the stack frame in O(1) memory.',
        syntax: 'sum(L) -> sum(L, 0).\nsum([], Acc) -> Acc;\nsum([H|T], Acc) -> sum(T, Acc + H).',
        pitfalls: 'Non-tail recursion like `1 + len(T)` must keep stack frames until the base case; for long-running server loops, tail recursion is mandatory to avoid exhausting memory.'
      }],
      ['Concurrency, Processes & Message Passing', 'processes & spawn; ! send and receive; self() & Pid replies; links, trap_exit & monitors', 'er2 er21 er22 er23', {
        overview: 'Erlang\'s actor model spawns isolated processes with `spawn/1` or `spawn/3`, sends messages asynchronously with `Pid ! Msg`, and selectively matches incoming messages in `receive ... end` blocks.',
        syntax: 'Pid = spawn(fun() ->\n  receive {ping, From} -> From ! pong end\nend),\nPid ! {ping, self()}.',
        pitfalls: 'A `link/1` propagates crashes bidirectionally unless a process sets `process_flag(trap_exit, true)`; use `monitor(process, Pid)` when you want one-way `{\'DOWN\', ...}` notifications.'
      }],
      ['OTP Behaviors, Supervision & Distributed Erlang', 'gen_server callbacks; supervisor strategies; ETS in-memory tables; distributed nodes; OTP project', 'er24 er25 er26 er27 erP3', {
        overview: 'OTP standardizes concurrent servers (`gen_server`), finite-state machines (`gen_statem`), and fault-recovery hierarchies (`supervisor`). ETS provides concurrent, off-heap key-value tables, and BEAM nodes form clusters transparently.',
        syntax: 'handle_call(count, _From, State) ->\n  {reply, State, State};\nhandle_cast(inc, State) ->\n  {noreply, State + 1}.',
        pitfalls: 'ETS tables are owned by the process that created them; if the owner crashes, the table is immediately destroyed unless you transfer ownership or use an heir.'
      }]
    ],
    scala: [
      ['Foundations, Expressions & Types', 'println; val vs var; ranges; s"..." interpolation; everything is an expression', 'sc1 sc2 sc3 sc4 sc10', {
        overview: 'Scala 3 fuses object-oriented and functional programming on the JVM with a clean, indentation-friendly syntax. Prefer immutable `val` over mutable `var`, and treat `if`, `match`, and blocks as value-producing expressions.',
        syntax: 'val score = 92\nval grade = if score >= 90 then "A" else "B"\nprintln(s"Grade: $grade")',
        pitfalls: 'Using `var` everywhere fights Scala\'s functional design; default to `val` and immutable data structures unless profiling proves local mutability is needed.'
      }],
      ['Functions, Closures & Control Flow', 'def functions; anonymous lambdas; currying & partial application; for/yield; tailrec; pipeline project', 'sc11 sc12 sc13 sc14 sc15 scP1', {
        overview: 'Functions are first-class values in Scala. Multiple parameter lists enable currying and clean type inference, `for ... yield` builds transformed collections declaratively, and `@tailrec` verifies stack-safe recursion at compile time.',
        syntax: 'def add(a: Int)(b: Int): Int = a + b\nval squares = for x <- 1 to 5 yield x * x',
        pitfalls: 'A `for` loop without `yield` returns `Unit` (side effects only); include `yield` whenever you want a new collection back.'
      }],
      ['Collections & Functional Pipelines', 'filter & map; immutable Maps; List & Vector; foldLeft/reduce; flatMap', 'sc5 sc6 sc16 sc17 sc18', {
        overview: 'Scala\'s standard library defaults to persistent immutable collections (`List`, `Vector`, `Set`, `Map`). Operations like `map`, `filter`, `flatMap`, and `foldLeft` return new collections while structurally sharing unchanged nodes.',
        syntax: 'val nums = List(1, 2, 3, 4)\nval total = nums.filter(_ % 2 == 0).map(_ * 3).foldLeft(0)(_ + _)',
        pitfalls: 'Calling `.reduce` on an empty collection throws `UnsupportedOperationException`; use `.foldLeft(init)` or `.reduceOption` for safety.'
      }],
      ['Case Classes, Traits & ADTs', 'case classes; pattern matching; traits & mixins; Scala 3 enums (ADTs); ADT project', 'sc7 sc9 sc19 sc20 scP2', {
        overview: 'Case classes automatically generate value equality, `toString`, `copy`, and pattern-matching extractors. Scala 3 `enum` defines algebraic data types (sum types) that the compiler checks for exhaustiveness inside `match`.',
        syntax: 'enum Shape:\n  case Circle(r: Double)\n  case Rect(w: Double, h: Double)\ndef area(s: Shape): Double = s match\n  case Shape.Circle(r) => Math.PI * r * r\n  case Shape.Rect(w, h) => w * h',
        pitfalls: 'Non-exhaustive `match` expressions compile with a warning and throw `MatchError` at runtime; always model closed hierarchies with `enum` or `sealed trait`.'
      }],
      ['Safe Error Handling & Generics', 'Option (Some/None); Either[L, R]; Try/Success/Failure; generics & variance (+A/-A)', 'sc8 sc21 sc22 sc23', {
        overview: 'Idiomatic Scala avoids `null` and raw exceptions. `Option[A]` models absence, `Either[E, A]` models typed domain errors (right-biased), and `Try[A]` captures JVM exceptions as values — all composable in `for`-comprehensions.',
        syntax: 'def div(a: Int, b: Int): Either[String, Int] =\n  if b == 0 then Left("divide by zero") else Right(a / b)',
        pitfalls: 'Calling `.get` on `Option` or `Try` defeats type safety and throws on `None`/`Failure`; use `.getOrElse`, `.map`, `.flatMap`, or `match`.'
      }],
      ['Concurrency, Given/Using & Scala 3 Idioms', 'Future & ExecutionContext; given/using type classes; extension methods; opaque types; async project', 'sc24 sc25 sc26 sc27 scP3', {
        overview: 'Scala 3 replaces Scala 2\'s confusing `implicit` keyword with clear contextual abstractions: `given` instances, `using` parameters, `extension` methods, and zero-overhead `opaque type` wrappers, alongside non-blocking `Future` concurrency.',
        syntax: 'extension (s: String)\n  def shout: String = s.toUpperCase + "!"\n"hello".shout // "HELLO!"',
        pitfalls: 'Launching Futures inside a `for`-comprehension (`a <- Future(...); b <- Future(...)`) runs them sequentially! Start independent Futures in `val`s before the `for` block to run them in parallel.'
      }]
    ],
    dart: [
      ['Foundations, Types & Null Safety', 'print; final vs const; Dart ecosystem; sound null safety (? / ??); string interpolation', 'da1 da2 da3 da4 da5', {
        overview: 'Dart is a client-optimized, sound null-safe language compiled to native ARM/x64 (AOT), JIT for hot reload, and JavaScript/Wasm for the web. Non-nullable by default means `String` can never be `null` unless explicitly typed `String?`.',
        syntax: 'String? nick;\nfinal display = nick ?? "Guest";\nprint("Welcome, $display!");',
        pitfalls: 'Overusing the bang operator (`x!`) bypasses null safety and throws a runtime error if `x` is null; prefer `??`, `?.`, or local `if (x != null)` type promotion.'
      }],
      ['Control Flow, Functions & Parameters', 'named & required params; arrow functions =>; positional optional []; loops & switch; null-safe project', 'da7 da10 da11 da12 da13 daP1', {
        overview: 'Dart functions support positional, optional positional (`[int b = 0]`), and named parameters (`{required String host, int port = 80}`). Single-expression functions use concise `=>` arrow syntax.',
        syntax: 'int doubleIt(int n) => n * 2;\nvoid connect({required String host, int port = 443}) { ... }',
        pitfalls: 'In Dart, `final` is set once at runtime, while `const` must be a compile-time constant. Trying to assign `DateTime.now()` to a `const` variable is a compile error.'
      }],
      ['Collections, Spreads & Functional Iteration', 'where & map; List/Set/Map literals; spread ... & null-aware ...?; collection if/for; fold/reduce', 'da6 da14 da15 da16 da17', {
        overview: 'Dart\'s collection literals support inline `if`, `for`, and spread (`...`) operators — a superpower in Flutter UI trees. `Iterable` methods like `.where()` and `.map()` are lazy until materialized with `.toList()`.',
        syntax: 'final items = [\n  "home",\n  if (isAdmin) "admin",\n  for (var i in [1, 2]) "tab_$i",\n];',
        pitfalls: 'Calling `.map()` returns a lazy `Iterable`, not a `List`. If you iterate it multiple times, the mapping function runs again each time unless you call `.toList()`.'
      }],
      ['Classes, Mixins & Const Constructors', 'const constructors; classes & initializer lists; mixins (with); extension methods; class project', 'da8 da18 da19 da20 daP2', {
        overview: 'Dart is single-inheritance with `extends`, supports interfaces with `implements`, and shares reusable behavior horizontally with `mixin` and `with`. `const` constructors canonicalize identical immutable objects at compile time.',
        syntax: 'mixin Loggable { void log(String m) => print("[LOG] $m"); }\nclass Service with Loggable {\n  final String name;\n  const Service(this.name);\n}',
        pitfalls: 'An empty `{}` literal in Dart creates a `Map<dynamic, dynamic>`, NOT a `Set`. Write `<String>{}` or `final s = <int>{};` to create an empty Set.'
      }],
      ['Generics, Patterns & Records (Dart 3)', 'generics <T extends ...>; Dart 3 Records; destructuring & switch expressions; sealed classes', 'da21 da22 da23 da24', {
        overview: 'Dart 3 introduced algebraic data types via `sealed class`, lightweight anonymous tuples called Records (`(int, String)`), and exhaustive `switch` expressions with destructuring patterns.',
        syntax: '(int, int) swap((int, int) p) => (p.$2, p.$1);\nfinal msg = switch (code) { 200 => "OK", 404 => "Missing", _ => "Err" };',
        pitfalls: 'Record positional fields are 1-indexed (`p.$1`, `p.$2`), not 0-indexed!'
      }],
      ['Asynchronous Dart, Streams & Isolates', 'Future & async/await; Future.wait & error handling; Streams & async*; Isolates; async project', 'da9 da25 da26 da27 daP3', {
        overview: 'Dart runs on a single-threaded event loop per Isolate. `Future` represents one async value, `Stream` represents an async sequence of events, and `Isolate.run()` offloads heavy CPU work to a separate memory-isolated worker thread.',
        syntax: 'Stream<int> ticks(int n) async* {\n  for (var i = 1; i <= n; i++) { yield i; }\n}',
        pitfalls: 'Never block the main isolate with heavy synchronous computation (like JSON decoding a 50 MB file) — it freezes Flutter animations; offload it with `Isolate.run`.'
      }]
    ],
    crystal: [
      ['Foundations, Syntax & Type Inference', 'puts; Ruby syntax + LLVM speed; static type checking; variables & string interpolation; symbols & tuples', 'cr1 cr2 cr3 cr4 cr5', {
        overview: 'Crystal pairs Ruby\'s joyful syntax with LLVM native compilation and global type inference. You rarely have to write type annotations on local variables, yet every type error is caught before the binary ever runs.',
        syntax: 'name = "Crystal"\nport = 8080\nputs "#{name} listening on #{port}"',
        pitfalls: 'Unlike Ruby, Crystal has no runtime `eval` or monkey-patching of arbitrary types at runtime; all method dispatch is statically checked at compile time.'
      }],
      ['Control Flow, Union Types & Nil Safety', 'if/unless/case; union types (Int32 | String); nil safety & flow typing; methods & overloading; union project', 'cr6 cr7 cr8 cr9 cr10 crP1', {
        overview: 'Variables in Crystal can hold union types like `Int32 | Nil`. The compiler tracks type narrowing inside `if x` or `if x.is_a?(String)` so you cannot accidentally call a method on `nil`.',
        syntax: 'val : String? = ENV["APP_ENV"]?\nif val\n  puts val.upcase # val is String here, never Nil\nend',
        pitfalls: 'Accessing an array or hash with `[]` raises on missing keys/bounds; use `[]?` (like `hash["k"]?`) to safely receive `V | Nil` instead.'
      }],
      ['Collections, Blocks & Enumerable', 'Array(T) & Hash(K, V); blocks & yield; select/map/reduce; Range & Tuple; NamedTuple', 'cr11 cr12 cr13 cr14 cr15', {
        overview: 'Crystal collections are strongly typed generics (`Array(Int32)`, `Hash(String, Int32)`). Blocks passed with `do ... end` or `{ ... }` are inlined by the compiler with zero closure allocation overhead when yielded.',
        syntax: 'nums = [1, 2, 3, 4]\nevens = nums.select(&.even?).map { |n| n * 10 }',
        pitfalls: 'An empty array `[]` or hash `{}` needs an explicit element type: write `[] of Int32` or `{} of String => Int32`, otherwise the compiler cannot infer the type.'
      }],
      ['Classes, Structs & Modules', 'class & property; value structs; modules & include; abstract types; struct project', 'cr16 cr17 cr18 cr19 crP2', {
        overview: 'Crystal distinguishes heap-allocated reference types (`class`) from stack-allocated value types (`struct`). Use `getter`, `setter`, and `property` macros to generate clean accessors, and `module` for mixins and namespaces.',
        syntax: 'struct Point\n  getter x : Int32, y : Int32\n  def initialize(@x, @y); end\nend',
        pitfalls: 'Mutating a `struct` passed to a method modifies a copy, not the caller\'s original value — keep structs immutable or use a `class` when shared mutable identity is required.'
      }],
      ['Generics, Exceptions & Macros', 'generic types class Box(T); begin/rescue/ensure; compile-time macros; annotations', 'cr20 cr21 cr22 cr23', {
        overview: 'Crystal uses generic types (`Box(T)`) for reusable containers and compile-time `macro` templates (`{{ ... }}`, `{% ... %}`) to generate type-safe code without runtime reflection overhead.',
        syntax: 'macro define_greeter(name)\n  def greet_{{name.id}}\n    "Hello, {{name.id}}!"\n  end\nend',
        pitfalls: 'Use exceptions (`raise`/`rescue`) for truly exceptional failures, not normal control flow — prefer `Nil`-returning `?` methods for expected missing values.'
      }],
      ['Fibers, Channels, C Bindings & HTTP', 'spawn & Fiber; Channel(T) & select; lib C bindings; HTTP::Server; concurrency project', 'cr24 cr25 cr26 cr27 crP3', {
        overview: 'Crystal implements Go-style CSP concurrency: lightweight cooperative `Fiber`s spawned with `spawn` communicate safely over typed `Channel(T)`. It also calls C libraries directly via `lib` declarations with zero FFI glue code.',
        syntax: 'ch = Channel(Int32).new\nspawn { ch.send(42) }\nputs ch.receive',
        pitfalls: 'Fibers switch cooperatively on I/O or channel operations; a tight CPU-bound loop without `Fiber.yield` can starve other fibers on the same thread.'
      }]
    ],
    nodejs: [
      ['Node.js Runtime, Modules & Process', 'JS outside browser; no DOM; CommonJS require; process.env; ESM import/export & process.argv', 'nd1 nd2 nd3 nd4 nd13', {
        overview: 'Node.js embeds Chrome\'s V8 JavaScript engine with libuv for non-blocking I/O on servers and CLIs. Modern Node supports both legacy CommonJS (`require`) and standard ES Modules (`import`/`export`).',
        syntax: 'import { argv, env } from "node:process";\nconst port = Number(env.PORT || 3000);\nconsole.log({ port, args: argv.slice(2) });',
        pitfalls: 'Never hardcode API keys or database passwords in source files — read them from `process.env` and keep `.env` files out of Git.'
      }],
      ['Paths, Filesystem & Buffers', 'path.join; fs/promises; binary Buffer; writeFile & mkdir; fs.stat & readdir; path-guard project', 'nd5 nd6 nd7 nd14 nd15 ndP1', {
        overview: 'Use `node:path` for OS-independent paths, `node:fs/promises` for async file I/O, and `Buffer` for raw binary bytes (UTF-8, hex, Base64, network packets).',
        syntax: 'import { readFile, writeFile } from "node:fs/promises";\nconst raw = await readFile("config.json", "utf8");\nconst buf = Buffer.from(raw, "utf8");',
        pitfalls: 'Avoid `*Sync` filesystem methods (like `readFileSync`) inside HTTP request handlers — they block the entire single-threaded event loop for every connected user.'
      }],
      ['Events, Streams & Backpressure', 'EventEmitter; .pipe() streams; Readable/Writable/Transform; stream/promises pipeline; backpressure', 'nd8 nd9 nd16 nd17 nd18', {
        overview: 'Streams process data chunk-by-chunk in constant memory instead of buffering gigabytes in RAM. Always prefer `stream/promises` `pipeline()` over raw `.pipe()` so errors and stream cleanup propagate reliably.',
        syntax: 'import { pipeline } from "node:stream/promises";\nimport { createReadStream, createWriteStream } from "node:fs";\nimport { createGzip } from "node:zlib";\nawait pipeline(createReadStream("a.log"), createGzip(), createWriteStream("a.log.gz"));',
        pitfalls: 'Raw `a.pipe(b)` does NOT forward errors from `a` to `b` and can leak file descriptors on failure; `pipeline(a, b)` fixes both.'
      }],
      ['HTTP Servers, Routing & Fetch', 'http.createServer; URL & query parsing; JSON request/response; built-in fetch & AbortSignal; API project', 'nd10 nd19 nd20 nd21 ndP2', {
        overview: 'Node\'s built-in `node:http` module powers servers and frameworks alike, while Node 18+ ships standard `fetch()` and `AbortSignal.timeout()` natively with zero external dependencies.',
        syntax: 'const res = await fetch("https://api.example.com/health", {\n  signal: AbortSignal.timeout(3000)\n});\nconst data = await res.json();',
        pitfalls: 'Always set `Content-Type` headers and enforce a request body size limit when reading `req` chunks to prevent memory-exhaustion DoS attacks.'
      }],
      ['Event Loop, Worker Threads & Child Processes', 'microtasks vs timers; libuv threadpool; worker_threads; child_process execFile vs spawn', 'nd11 nd22 nd23 nd24', {
        overview: 'Node runs JavaScript on one main thread while libuv handles async I/O. Microtasks (`Promise.then`, `process.nextTick`) drain before the next timer/I/O phase. Use `node:worker_threads` for CPU-intensive JS and `execFile`/`spawn` for external binaries.',
        syntax: 'import { execFile } from "node:child_process";\nexecFile("git", ["status", "--short"], (err, stdout) => {\n  if (!err) console.log(stdout);\n});',
        pitfalls: 'A recursive `process.nextTick` loop starves the event loop so timers and I/O never fire; use `setImmediate` to yield between ticks.'
      }],
      ['Security, Crypto, Testing & Production Ops', 'preventing command injection; node:crypto hashing & timingSafeEqual; node:test runner; graceful shutdown; security project', 'nd12 nd25 nd26 nd27 ndP3', {
        overview: 'Production Node.js demands defense in depth: parameterized `execFile` instead of shell `exec`, `crypto.timingSafeEqual` for secret comparison, built-in `node:test` suites, and `SIGTERM` handlers that drain in-flight HTTP requests.',
        syntax: 'import { createHash, timingSafeEqual } from "node:crypto";\nconst digest = createHash("sha256").update("data").digest("hex");',
        pitfalls: 'Comparing API tokens or HMAC digests with `===` leaks length/prefix timing info; always compare fixed-length Buffers with `crypto.timingSafeEqual`.'
      }]
    ],
    vbnet: [
      ['Foundations, Types & Console I/O', 'Console.WriteLine; string concatenation &; Dim variables; Option Strict & types; interpolated strings $"..."', 'vb1 vb2 vb3 vb4 vb5', {
        overview: 'Visual Basic .NET is a readable, case-insensitive, strongly typed language targeting the .NET Common Language Runtime (CLR). Turning on `Option Strict On` and `Option Explicit On` catches type bugs at compile time.',
        syntax: 'Option Strict On\nDim name As String = "Ada"\nDim score As Integer = 98\nConsole.WriteLine($"Player {name}: {score}")',
        pitfalls: 'Use `&` (not `+`) to concatenate strings in VB.NET — `+` can attempt numeric addition and fail or behave unexpectedly when mixing strings and numbers.'
      }],
      ['Control Flow, Select Case & Loops', 'If/ElseIf/End If; Select Case; For/Next & Step; For Each; Do While/Loop; grade project', 'vb6 vb7 vb8 vb9 vb10 vbP1', {
        overview: 'VB.NET uses explicit block closers (`End If`, `End Select`, `Next`, `Loop`) instead of curly braces. `Select Case` is unusually expressive, supporting ranges (`Case 90 To 100`) and conditions (`Case Is < 60`).',
        syntax: 'Select Case score\n  Case 90 To 100 : grade = "A"\n  Case 80 To 89  : grade = "B"\n  Case Else      : grade = "C"\nEnd Select',
        pitfalls: 'Logical `And`/`Or` in VB.NET evaluate BOTH sides! Use `AndAlso` and `OrElse` for short-circuit evaluation (crucial before checking `.Length` on a possibly `Nothing` object).'
      }],
      ['Sub, Function, Parameters & Scope', 'Sub vs Function; Return values; ByVal vs ByRef; Optional parameters; Modules & scope', 'vb11 vb12 vb13 vb14 vb15', {
        overview: 'VB.NET separates void procedures (`Sub`) from value-returning procedures (`Function ... As T`). Parameters default to `ByVal` (copy), while `ByRef` allows mutating the caller\'s variable.',
        syntax: 'Function Square(ByVal n As Integer) As Integer\n  Return n * n\nEnd Function',
        pitfalls: 'Forgetting `As ReturnType` on a `Function` under `Option Strict Off` defaults it to `Object`, hiding type errors until runtime.'
      }],
      ['Arrays, Collections & Strings', '1D arrays & upper bound; List(Of T); Dictionary(Of K, V); String methods & StringBuilder; inventory project', 'vb16 vb17 vb18 vb19 vbP2', {
        overview: 'VB.NET arrays are declared with their *upper bound* (`Dim a(4) As Integer` has 5 elements: indices 0..4!). For dynamic sizing, prefer .NET generics like `List(Of T)` and `Dictionary(Of K, V)`.',
        syntax: 'Dim scores As New List(Of Integer) From {10, 20, 30}\nscores.Add(40)\nDim map As New Dictionary(Of String, Integer) From {{"ok", 200}}',
        pitfalls: '`Dim arr(5) As Integer` allocates **6** elements (0 through 5), NOT 5! This is the most famous difference between VB.NET and C#/Java arrays.'
      }],
      ['Object-Oriented VB.NET & Interfaces', 'Class & New constructors; Auto-Properties; Inheritance & Overrides; Interfaces & Implements', 'vb20 vb21 vb22 vb23', {
        overview: 'VB.NET supports full .NET object-oriented programming: `Class`, constructors (`Sub New`), `Property`, single inheritance (`Inherits`), polymorphism (`Overridable`/`Overrides`), and explicit interface implementation (`Implements`).',
        syntax: 'Public Class User\n  Public Property Name As String\n  Public Sub New(name As String)\n    Me.Name = name\n  End Sub\nEnd Class',
        pitfalls: 'Inside a class, `Me` refers to the current instance (like `this` in C#/Java), and `Nothing` is the null/default literal.'
      }],
      ['LINQ, Exceptions, Async/Await & .NET Security', 'Try/Catch/Finally & Using; LINQ query syntax; Async/Await Tasks; parameterized SQL & security; LINQ project', 'vb24 vb25 vb26 vb27 vbP3', {
        overview: 'Modern VB.NET shares the full power of .NET: `Using` blocks deterministically dispose files and connections, integrated LINQ queries filter and project collections, `Async`/`Await` keeps apps responsive, and parameterized queries prevent SQL injection.',
        syntax: 'Dim high = From s In scores\n           Where s >= 80\n           Order By s Descending\n           Select s',
        pitfalls: 'Never concatenate user input into SQL strings (`"SELECT ... WHERE id=" & id`); always use `SqlCommand.Parameters.AddWithValue` or typed `SqlParameter`.'
      }]
    ]
  };

  const lessons = [
    // ===================== ELIXIR (ex13..ex27, exP2, exP3) =====================
    L('ex13', 'elixir', 1, 'The pin operator ^', 'In Elixir, `x = 2` rebinds `x` to `2`. Prefixing a variable with `^` (the pin operator) matches against its *existing* value instead of rebinding it.', {
      k: 'blank', code: 'expected = 200\n{___expected, body} = {200, "OK"}', ans: [['^']], hint: 'Single character that pins a variable in a pattern match.'
    }, { pitfall: 'Without `^`, `{expected, body} = {404, "Not Found"}` would silently rebind `expected` to `404` instead of failing the match.' }),
    L('ex14', 'elixir', 1, 'Linked lists: [head | tail]', 'Elixir lists are singly linked lists. `[head | tail]` both prepends an element in O(1) time and destructures the first element and the rest of the list.', {
      k: 'predict', code: '[first | rest] = [10, 20, 30]\nIO.puts("#{first}:#{length(rest)}")', ans: ['10:2'], hint: 'first is 10, rest is [20, 30] which has length 2.'
    }),
    L('ex15', 'elixir', 2, 'Folding with Enum.reduce', '`Enum.reduce(enum, acc, fn x, acc -> ... end)` collapses a collection into a single value by threading an accumulator through every element.', {
      k: 'blank', code: 'total = Enum.___([1, 2, 3, 4], 0, fn x, acc -> acc + x end)', ans: [['reduce']], hint: 'Enum function that folds elements into an accumulator.'
    }),
    L('ex16', 'elixir', 2, 'Multi-clause functions', 'Instead of branching inside one function body, Elixir lets you define multiple `def` clauses with the same name and arity — the BEAM matches top-to-bottom.', {
      k: 'predict', code: 'defmodule Math do\n  def fact(0), do: 1\n  def fact(n), do: n * fact(n - 1)\nend\nIO.puts(Math.fact(4))', ans: ['24'], hint: '4 * 3 * 2 * 1 * 1.'
    }),
    L('ex17', 'elixir', 2, 'Chaining matches with `with`', 'The `with` special form chains `{:ok, value}` matches sequentially and short-circuits on the first non-matching clause, avoiding deeply nested `case` pyramids.', {
      k: 'blank', code: '___ {:ok, a} <- {:ok, 5},\n     {:ok, b} <- {:ok, a * 2} do\n  b\nend', ans: [['with']], hint: 'Keyword that chains pattern-matching steps cleanly.'
    }),
    L('ex18', 'elixir', 2, 'Structs with defstruct', 'A struct is a map tagged with a module name (`__struct__`) that guarantees a fixed set of keys and default values at compile time.', {
      k: 'blank', code: 'defmodule User do\n  ___ [:name, role: :member]\nend', ans: [['defstruct']], hint: 'Macro that defines a struct inside a module.'
    }),
    L('ex19', 'elixir', 2, 'Updating maps and structs', 'The `%{map | key: new_val}` syntax returns a new map or struct with updated fields while guaranteeing that `key` already exists.', {
      k: 'fix', code: 'user = %{name: "Ada", role: :member}\nadmin = %{user, role: :admin}', line: 2, ans: ['admin = %{user | role: :admin}'], hint: 'Use a pipe `|` between the existing map and the updated key.'
    }),
    L('ex20', 'elixir', 2, 'Polymorphism with Protocols', 'A `defprotocol` defines an interface, and `defimpl` implements it for specific data types (like `Integer`, `BitString`, or your own struct).', {
      k: 'choice', q: 'How does Elixir achieve data-driven polymorphism across different structs and built-in types?', opts: ['Multiple class inheritance', 'Protocols (defprotocol and defimpl)', 'Abstract base classes', 'Global monkey-patching'], a: 1
    }),
    L('ex21', 'elixir', 2, 'Lazy pipelines with Stream', 'Unlike `Enum` (which builds an intermediate list at every step), `Stream` composes lazy transformations and only computes elements when consumed.', {
      k: 'blank', code: 'first3 = 1..1_000_000\n|> ___.map(&(&1 * 2))\n|> Enum.take(3)', ans: [['Stream']], hint: 'Lazy counterpart to Enum.'
    }),
    P('exP2', 'elixir', 2, 'Project: Immutable struct pipeline', 'Trace this struct creation and update pipeline. What does `IO.puts` print?', {
      k: 'predict', code: 'defmodule Ticket do\n  defstruct [:id, status: :open]\nend\nt = %Ticket{id: 7}\nt2 = %{t | status: :closed}\nIO.puts("#{t.status}->#{t2.status}")', ans: ['open->closed'], hint: 'Updating t creates a new struct t2; t itself stays :open.'
    }),
    L('ex22', 'elixir', 3, 'Process links and monitors', '`Process.link/1` creates a bidirectional crash link between two processes; `Process.monitor/1` creates a one-way watch that sends a `{:DOWN, ref, :process, pid, reason}` message.', {
      k: 'choice', q: 'Which mechanism sends a `{:DOWN, ...}` message without killing the watching process when a worker crashes?', opts: ['spawn/1', 'Process.exit/2', 'Process.monitor/1', 'send/2'], a: 2
    }),
    L('ex23', 'elixir', 3, 'Concurrent work with Task.async', '`Task.async/1` spawns a supervised-friendly process for a one-off computation, and `Task.await/2` waits for its return value.', {
      k: 'blank', code: 't = Task.async(fn -> 21 * 2 end)\nIO.puts(Task.___(t))', ans: [['await']], hint: 'Function that waits for a Task result.'
    }),
    L('ex24', 'elixir', 3, 'Stateful servers with GenServer', '`GenServer` separates client API calls (`GenServer.call` / `cast`) from server callbacks (`init`, `handle_call`, `handle_cast`) running in an isolated BEAM process.', {
      k: 'choice', q: 'In a GenServer, what is the difference between `GenServer.call` and `GenServer.cast`?', opts: ['call is synchronous and waits for a reply; cast is asynchronous (fire-and-forget)', 'cast is synchronous; call is asynchronous', 'call only runs on remote nodes', 'cast restarts the GenServer automatically'], a: 0
    }),
    L('ex25', 'elixir', 3, 'Supervisors & restart strategies', 'A `Supervisor` monitors child processes and restarts them according to a strategy: `:one_for_one` (restart only the crashed child), `:one_for_all`, or `:rest_for_one`.', {
      k: 'blank', code: 'Supervisor.start_link(children, strategy: :___)', ans: [['one_for_one', 'one_for_all', 'rest_for_one']], hint: 'Most common strategy: restart only the single crashed child (:one_for_one).'
    }),
    L('ex26', 'elixir', 3, 'Simple state with Agent', '`Agent` wraps a GenServer specifically for holding and updating shared state cleanly with `Agent.get/2` and `Agent.update/2`.', {
      k: 'blank', code: '{:ok, pid} = Agent.start_link(fn -> 0 end)\nAgent.___(pid, fn n -> n + 1 end)', ans: [['update']], hint: 'Agent function that transforms the stored state.'
    }),
    L('ex27', 'elixir', 3, 'Metaprogramming: quote & unquote', 'Elixir code is represented as AST tuples. `quote do ... end` captures an AST, and `unquote(expr)` injects a value into that AST at compile time.', {
      k: 'choice', q: 'What does `quote do 1 + 2 end` return in Elixir?', opts: ['3', '"1 + 2"', 'An AST tuple representing the addition expression', 'A compiled BEAM binary'], a: 2
    }),
    P('exP3', 'elixir', 3, 'Project: GenServer counter callback', 'Complete this `GenServer` `handle_call` callback so `:inc` increments `count` and replies with the new count.', {
      k: 'blank', code: 'def handle_call(:inc, _from, count) do\n  {___, count + 1, count + 1}\nend', ans: [[':reply']], hint: 'Atom tag returned by handle_call to send a response and update state.'
    }),

    // ===================== ERLANG (er4..er27, erP1..erP3) =====================
    L('er4', 'erlang', 1, 'Atoms vs Variables', 'In Erlang, identifiers starting with a **lowercase** letter are atoms (constants like `ok`, `error`), while identifiers starting with an **Uppercase** letter (or `_`) are variables.', {
      k: 'choice', q: 'Which of the following is a valid Erlang variable name?', opts: ['port', 'http_ok', 'PortNumber', '42val'], a: 2
    }),
    L('er5', 'erlang', 1, 'Tuples and tagged results', 'Erlang uses fixed-size tuples `{Tag, Value}` (like `{ok, 42}` or `{error, enoent}`) to return structured results without exceptions.', {
      k: 'blank', code: '{ok, Status} = {___, 200}.', ans: [['ok']], hint: 'Atom tag that matches the left side.'
    }),
    L('er6', 'erlang', 1, 'Comments and statement terminators', 'Line comments start with `%`, expressions inside a function are separated by commas `,`, and top-level clauses end with a period `.`.', {
      k: 'fix', code: 'X = 10;\nY = X + 5.', line: 1, ans: ['X = 10,'], hint: 'Separate sequential expressions with a comma `,`, not a semicolon.'
    }),
    L('er7', 'erlang', 1, 'Modules and -export', 'Every Erlang module declares `-module(name).` and exports public functions as `Name/Arity` pairs inside `-export([...]).`.', {
      k: 'blank', code: '-module(greeter).\n-___([hello/1]).\nhello(Name) -> io:format("Hi ~s~n", [Name]).', ans: [['export']], hint: 'Module attribute listing public functions.'
    }),
    L('er8', 'erlang', 2, 'Multi-clause functions', 'Function clauses are separated by semicolons `;`, and the final clause ends with a period `.`. Erlang tries each clause in order.', {
      k: 'predict', code: 'sign(0) -> zero;\nsign(N) when N > 0 -> pos;\nsign(_) -> neg.\n% What does sign(-3) return?', ans: ['neg'], hint: '-3 skips 0 and N > 0, hitting the wildcard _ clause.'
    }),
    L('er9', 'erlang', 2, 'Guards with when', 'Guards (`when`) restrict pattern matches using side-effect-free BIFs. Inside a guard, `,` means logical AND and `;` means logical OR.', {
      k: 'blank', code: 'adult(Age) ___ Age >= 18 -> true;\nadult(_) -> false.', ans: [['when']], hint: 'Keyword introducing a guard condition.'
    }),
    L('er10', 'erlang', 2, 'case ... of expressions', '`case Expr of ... end` matches any expression against patterns and guards, returning the value of the chosen branch.', {
      k: 'blank', code: 'case Status of\n  200 -> ok;\n  _ -> error\n___', ans: [['end']], hint: 'Keyword that closes case, if, fun, and receive blocks.'
    }),
    L('er11', 'erlang', 2, 'Anonymous functions (fun)', 'Anonymous functions are written `fun(Args) -> Body end` and can be passed to higher-order functions like `lists:map/2`.', {
      k: 'blank', code: 'Double = ___(X) -> X * 2 end,\nDouble(7).', ans: [['fun']], hint: 'Keyword that starts an anonymous function in Erlang.'
    }),
    P('erP1', 'erlang', 2, 'Project: Guarded safe division', 'Fix the missing final clause terminator in this Erlang `safe_div/2` function.', {
      k: 'fix', code: 'safe_div(_, 0) -> {error, zero};\nsafe_div(A, B) -> {ok, A / B};', line: 2, ans: ['safe_div(A, B) -> {ok, A / B}.'], hint: 'The last clause of a function must end with a period `.`, not a semicolon.'
    }),
    L('er12', 'erlang', 2, 'Lists: [Head | Tail]', 'Lists are singly linked chains constructed and destructured with `[H | T]`. `[]` is the empty list.', {
      k: 'predict', code: '[H | T] = [5, 10, 15],\nH + length(T).', ans: ['7'], hint: 'H is 5 and T is [10, 15] with length 2.'
    }),
    L('er13', 'erlang', 2, 'Maps: #{k => v}', 'Erlang maps use `#{k => v}` to create or add keys and `M#{k := NewVal}` to update an existing key (raising `badkey` if missing).', {
      k: 'blank', code: 'User = #{name => "Ada", role => user},\nAdmin = User#{role ___ admin}.', ans: [[':=', '=>']], hint: 'Update operator `:=` requires the key to already exist.'
    }),
    L('er14', 'erlang', 2, 'List comprehensions', '`[Expr || Pattern <- List, Filter]` builds a new list by mapping and filtering in one concise expression.', {
      k: 'predict', code: '[X * 2 || X <- [1, 2, 3, 4], X > 2].', ans: ['[6,8]', '[6, 8]'], hint: 'Only 3 and 4 satisfy X > 2, then each is multiplied by 2.'
    }),
    L('er15', 'erlang', 2, 'Bit syntax and binaries', 'Erlang\'s bit syntax `<<Val:Bits, ...>>` packs and unpacks binary network packets directly by bit width — no bit-shifting boilerplate!', {
      k: 'blank', code: 'Packet = ___4:4, 5:4, 255:8>>.', ans: [['<<']], hint: 'Opening delimiter for an Erlang binary.'
    }),
    L('er16', 'erlang', 2, 'Exact equality =:= vs ==', 'In Erlang, `==` compares numerically (`1 == 1.0` is `true`), while `=:=` checks exact value AND type (`1 =:= 1.0` is `false`).', {
      k: 'choice', q: 'What does `1 =:= 1.0` evaluate to in Erlang?', opts: ['true', 'false', 'error', 'undefined'], a: 1
    }),
    L('er17', 'erlang', 2, 'Tail recursion with accumulators', 'When the recursive call is the very last operation in a clause, the BEAM reuses the current stack frame (Last Call Optimization), running in O(1) stack space.', {
      k: 'blank', code: 'sum([], Acc) -> Acc;\nsum([H | T], Acc) -> sum(T, ___ + H).', ans: [['Acc']], hint: 'Pass the updated accumulator into the tail call.'
    }),
    L('er18', 'erlang', 2, 'Higher-order lists:foldl', '`lists:foldl(Fun, Acc0, List)` folds a list from left to right. Note that the callback signature is `fun(Elem, Acc)`.', {
      k: 'predict', code: 'lists:foldl(fun(X, Acc) -> Acc + X end, 10, [1, 2, 3]).', ans: ['16'], hint: '10 + 1 + 2 + 3.'
    }),
    L('er19', 'erlang', 2, 'try ... catch ... end', 'Erlang distinguishes three exception classes: `error` (runtime bugs), `throw` (non-local returns), and `exit` (process termination).', {
      k: 'blank', code: 'try 1 div 0\n___\n  error:badarith -> 0\nend.', ans: [['catch']], hint: 'Keyword introducing exception pattern handlers.'
    }),
    L('er20', 'erlang', 3, 'The "Let It Crash" philosophy', 'Instead of defensive `try/catch` around every line, Erlang isolates failures inside lightweight processes and lets a Supervisor restart them to a known-good state.', {
      k: 'choice', q: 'Why does Erlang advocate "let it crash" instead of catching every possible error locally?', opts: ['Erlang has no try/catch syntax', 'Isolated processes + Supervisors restore clean state automatically without corrupting shared memory', 'Crashes are ignored by the OS', 'It makes binaries smaller'], a: 1
    }),
    P('erP2', 'erlang', 2, 'Project: Tail-recursive list length', 'Complete this tail-recursive `len/2` helper so it counts elements in O(1) stack space.', {
      k: 'blank', code: 'len([], Acc) -> ___;\nlen([_ | T], Acc) -> len(T, Acc + 1).', ans: [['Acc']], hint: 'Return the accumulated count when the list is empty.'
    }),
    L('er21', 'erlang', 2, 'Sending and receiving messages', 'Send a message asynchronously with `Pid ! Msg` (bang operator) and read from the process mailbox with `receive Pattern -> Body end`.', {
      k: 'blank', code: 'Worker ___ {compute, 42, self()}.', ans: [['!']], hint: 'Erlang message-send operator.'
    }),
    L('er22', 'erlang', 3, 'Selective receive and timeouts', '`receive` scans the mailbox for the first matching pattern. Adding `after Ms -> ...` prevents waiting forever if no message arrives.', {
      k: 'blank', code: 'receive\n  {reply, Val} -> Val\n___ 5000 -> timeout\nend.', ans: [['after']], hint: 'Clause keyword for a receive timeout in milliseconds.'
    }),
    L('er23', 'erlang', 3, 'Links, trap_exit, and monitors', '`spawn_link/1` links parent and child atomically so crashes propagate. Calling `process_flag(trap_exit, true)` converts exit signals into `{\'EXIT\', Pid, Reason}` messages.', {
      k: 'choice', q: 'What happens when a process with `trap_exit` set to `true` receives an exit signal from a linked process?', opts: ['It immediately terminates', 'The exit signal arrives in its mailbox as {\'EXIT\', Pid, Reason}', 'The BEAM VM shuts down', 'The linked process is resurrected'], a: 1
    }),
    L('er24', 'erlang', 3, 'OTP gen_server behavior', 'A `-behaviour(gen_server).` module implements `init/1`, `handle_call/3` (synchronous), `handle_cast/2` (async), and `handle_info/2` (raw messages).', {
      k: 'blank', code: '-behaviour(___).\n-export([init/1, handle_call/3, handle_cast/2]).', ans: [['gen_server']], hint: 'Standard OTP behavior for generic stateful servers.'
    }),
    L('er25', 'erlang', 3, 'OTP Supervisor restart strategies', 'A `supervisor` restarts crashed children based on `strategy` (`one_for_one`, `one_for_all`, `rest_for_one`) and limits crash frequency with `intensity` and `period`.', {
      k: 'choice', q: 'In an OTP supervisor, what does the `rest_for_one` strategy do when child #2 crashes?', opts: ['Restarts only child #2', 'Restarts child #2 and all children started after it', 'Restarts all children including child #1', 'Shuts down the supervisor permanently'], a: 1
    }),
    L('er26', 'erlang', 3, 'In-memory concurrency with ETS', 'Erlang Term Storage (`ets:new/2`) provides constant-time, concurrent key-value tables stored outside a single process heap.', {
      k: 'blank', code: 'Tab = ___:new(cache, [set, public]),\nets:insert(Tab, {key, 99}).', ans: [['ets']], hint: 'Built-in module for Erlang Term Storage.'
    }),
    L('er27', 'erlang', 3, 'Distributed Erlang nodes', 'BEAM nodes started with `-sname` or `-name` and a shared magic cookie can send messages transparently to `{RegisteredName, \'node@host\'}` across the network.', {
      k: 'choice', q: 'What authenticates two Erlang nodes joining the same distributed cluster by default?', opts: ['A shared secret cookie (-setcookie)', 'SSH host keys', 'SQLite passwords', 'Plaintext MAC addresses'], a: 0
    }),
    P('erP3', 'erlang', 3, 'Project: gen_server handle_call', 'Complete this `gen_server` `handle_call/3` clause so `{add, N}` adds `N` to `State` and replies with the new total.', {
      k: 'blank', code: 'handle_call({add, N}, _From, State) ->\n  NewState = State + N,\n  {___, NewState, NewState}.', ans: [['reply']], hint: 'Tuple tag for a synchronous gen_server response.'
    }),

    // ===================== SCALA (sc10..sc27, scP1..scP3) =====================
    L('sc10', 'scala', 1, 'Everything is an expression', 'In Scala, `if/then/else`, `match`, and `{ ... }` blocks all evaluate to values — there is no need for a separate ternary `?:` operator.', {
      k: 'predict', code: 'val n = 7\nval label = if n % 2 == 0 then "even" else "odd"\nprintln(label)', ans: ['odd'], hint: '7 % 2 is 1, so the else branch evaluates.'
    }),
    L('sc11', 'scala', 1, 'Defining functions with def', 'Functions use `def name(param: Type): ReturnType = expr`. The last expression in the body is returned automatically without a `return` keyword.', {
      k: 'blank', code: '___ square(n: Int): Int = n * n', ans: [['def']], hint: 'Scala keyword for defining methods and functions.'
    }),
    L('sc12', 'scala', 2, 'Anonymous lambdas and _', 'Lambdas use `(x: Int) => x * 2`. When the type is inferred and the parameter is used once, you can shorten it to `_ * 2`.', {
      k: 'predict', code: 'val nums = List(2, 3, 4)\nprintln(nums.map(_ * 2).sum)', ans: ['18'], hint: '4 + 6 + 8.'
    }),
    L('sc13', 'scala', 2, 'Multiple parameter lists (currying)', 'Scala functions can take multiple parameter lists (`def add(a: Int)(b: Int)`), enabling partial application and cleaner type inference.', {
      k: 'predict', code: 'def mul(a: Int)(b: Int): Int = a * b\nval triple = mul(3)\nprintln(triple(5))', ans: ['15'], hint: '3 * 5.'
    }),
    L('sc14', 'scala', 2, 'for ... yield comprehensions', 'A `for ... yield` expression transforms collections declaratively and desugars into `map`, `flatMap`, and `withFilter` calls.', {
      k: 'blank', code: 'val evens = for x <- 1 to 6 if x % 2 == 0 ___ x * 10', ans: [['yield']], hint: 'Keyword that collects each iteration result into a new collection.'
    }),
    L('sc15', 'scala', 2, 'Stack-safe recursion with @tailrec', 'Annotating a recursive method with `@scala.annotation.tailrec` asks the compiler to verify and optimize it into a constant-stack JVM loop.', {
      k: 'choice', q: 'What happens if you put `@tailrec` on a function that is NOT tail-recursive?', opts: ['It runs slower at runtime', 'The Scala compiler rejects it with a compile-time error', 'It converts it to a Future', 'It silently ignores the annotation'], a: 1
    }),
    P('scP1', 'scala', 2, 'Project: Functional score pipeline', 'Trace this Scala pipeline. What does `println` output?', {
      k: 'predict', code: 'val scores = List(45, 80, 95, 60)\nval top = scores.filter(_ >= 70).map(_ + 5)\nprintln(top.mkString(","))', ans: ['85,100'], hint: '80 and 95 pass the filter, then +5 gives 85 and 100.'
    }),
    L('sc16', 'scala', 2, 'List vs Vector', '`List` is an immutable singly linked list (O(1) prepend with `::`), while `Vector` is a 32-way trie offering effectively O(1) random indexing and append.', {
      k: 'blank', code: 'val xs = 1 ___ List(2, 3) // prepends 1', ans: [['::']], hint: 'Cons operator that prepends an element to a Scala List.'
    }),
    L('sc17', 'scala', 2, 'Folding with foldLeft', '`foldLeft(init)((acc, x) => ...)` reduces a collection safely even when it is empty, returning `init` for an empty list.', {
      k: 'predict', code: 'val res = List(1, 2, 3).foldLeft(10)(_ + _)\nprintln(res)', ans: ['16'], hint: '10 + 1 + 2 + 3.'
    }),
    L('sc18', 'scala', 2, 'Flattening with flatMap', '`flatMap` maps each element to a collection (or `Option`) and flattens one level — essential for chaining optional or multi-valued steps.', {
      k: 'predict', code: 'val out = List(1, 2).flatMap(x => List(x, x * 10))\nprintln(out.mkString("-"))', ans: ['1-10-2-20'], hint: 'List(1, 10) ++ List(2, 20).'
    }),
    L('sc19', 'scala', 2, 'Traits and mixin composition', 'Traits define reusable interfaces and concrete methods. Classes mix in multiple traits using `extends TraitA with TraitB`.', {
      k: 'blank', code: '___ Greeter:\n  def greet(name: String): String = s"Hi, $name"', ans: [['trait']], hint: 'Scala keyword for reusable interfaces/mixins.'
    }),
    L('sc20', 'scala', 2, 'Scala 3 enums (Algebraic Data Types)', 'Scala 3 `enum` concisely defines sealed Algebraic Data Types whose variants can carry typed fields, enabling exhaustive `match` checks.', {
      k: 'blank', code: '___ Result:\n  case Ok(value: Int)\n  case Err(msg: String)', ans: [['enum']], hint: 'Scala 3 keyword for defining ADTs / sum types.'
    }),
    P('scP2', 'scala', 2, 'Project: Immutable case class copy', 'Case classes generate a `.copy(...)` method for updating fields immutably. What does this print?', {
      k: 'predict', code: 'case class User(name: String, level: Int)\nval u1 = User("Kai", 1)\nval u2 = u1.copy(level = 2)\nprintln(s"${u1.level}->${u2.level}")', ans: ['1->2'], hint: 'u1 stays at level 1; u2 has level 2.'
    }),
    L('sc21', 'scala', 2, 'Typed errors with Either[L, R]', '`Either[E, A]` represents a value of one of two types: by convention `Left(error)` for failure and `Right(value)` for success. In Scala 2.12+/3, `Either` is right-biased.', {
      k: 'predict', code: 'val res: Either[String, Int] = Right(21)\nprintln(res.map(_ * 2))', ans: ['Right(42)'], hint: 'map transforms the Right value and leaves Left untouched.'
    }),
    L('sc22', 'scala', 2, 'Capturing exceptions with Try', '`scala.util.Try { ... }` wraps throwing JVM code into `Success(val)` or `Failure(ex)` so exceptions become composable values.', {
      k: 'blank', code: 'import scala.util.Try\nval n = ___("42".toInt).getOrElse(0)', ans: [['Try']], hint: 'Wrapper type that turns exceptions into Failure values.'
    }),
    L('sc23', 'scala', 3, 'Generics and variance (+A / -A)', 'In Scala generics, `[+A]` is covariant (`List[Dog]` is a subtype of `List[Animal]`), `[-A]` is contravariant (function inputs), and `[A]` is invariant.', {
      k: 'choice', q: 'What does the `+` in `class Box[+A]` mean in Scala?', opts: ['A must be a numeric type', 'Box is covariant: if Dog <: Animal, then Box[Dog] <: Box[Animal]', 'Box is mutable', 'A cannot be null'], a: 1
    }),
    L('sc24', 'scala', 3, 'Asynchronous Future', '`Future { ... }` runs a computation asynchronously on an `ExecutionContext` thread pool and composes non-blockingly with `map`, `flatMap`, and `recover`.', {
      k: 'blank', code: 'import scala.concurrent.Future\nimport scala.concurrent.ExecutionContext.Implicits.global\nval f = ___ { 20 + 22 }', ans: [['Future']], hint: 'Standard library type for asynchronous computations.'
    }),
    L('sc25', 'scala', 3, 'Scala 3 type classes: given & using', 'Scala 3 uses `given` to provide canonical type-class instances and `using` to request them implicitly in a function parameter list.', {
      k: 'blank', code: 'given Ordering[Int] = Ordering.Int.reverse\ndef sortAll[A](xs: List[A])(___ ord: Ordering[A]) = xs.sorted', ans: [['using']], hint: 'Scala 3 keyword for contextual parameters.'
    }),
    L('sc26', 'scala', 3, 'Extension methods', 'Scala 3 `extension` blocks add new methods to existing types (even final JVM classes like `String` or `Int`) without wrapper overhead.', {
      k: 'blank', code: '___ (n: Int)\n  def isEven: Boolean = n % 2 == 0', ans: [['extension']], hint: 'Scala 3 keyword that adds methods to an existing type.'
    }),
    L('sc27', 'scala', 3, 'Zero-cost opaque types', '`opaque type UserId = Int` creates a distinct type at compile time (preventing mixing `UserId` with `OrderId`) while erasing to a raw `Int` at runtime.', {
      k: 'choice', q: 'Why use a Scala 3 `opaque type` instead of a `case class` wrapper around a single `Int`?', opts: ['Opaque types allow null values', 'Opaque types provide compile-time type safety with zero runtime heap allocation', 'Opaque types serialize to JSON automatically', 'Case classes cannot wrap Int'], a: 1
    }),
    P('scP3', 'scala', 3, 'Project: Composing Option with for-yield', 'What does this `Option` for-comprehension print when one step returns `None`?', {
      k: 'predict', code: 'val a: Option[Int] = Some(10)\nval b: Option[Int] = None\nval sum = for x <- a; y <- b yield x + y\nprintln(sum.getOrElse(-1))', ans: ['-1'], hint: 'Any None short-circuits the for-comprehension to None, so getOrElse(-1) returns -1.'
    }),

    // ===================== DART (da10..da27, daP2, daP3) =====================
    L('da10', 'dart', 1, 'Arrow functions (=>)', 'When a Dart function or method body is a single expression, you can replace `{ return expr; }` with `=> expr;`.', {
      k: 'blank', code: 'int triple(int x) ___ x * 3;', ans: [['=>']], hint: 'Fat-arrow syntax for single-expression functions.'
    }),
    L('da11', 'dart', 1, 'Optional positional parameters []', 'Wrapping trailing parameters in `[...]` makes them optional positional parameters with default values.', {
      k: 'predict', code: 'String greet(String name, [String punct = "!"]) => "Hi $name$punct";\nvoid main() {\n  print(greet("Sam"));\n}', ans: ['Hi Sam!'], hint: 'punct defaults to "!".'
    }),
    L('da12', 'dart', 1, 'Loops: for, for-in, and while', 'Dart supports C-style `for (var i = 0; i < n; i++)`, `for (final item in list)`, and `while` loops.', {
      k: 'blank', code: 'for (final x ___ [1, 2, 3]) {\n  print(x);\n}', ans: [['in']], hint: 'Keyword used in a for-in loop.'
    }),
    L('da13', 'dart', 2, 'Null-aware member access (?.) and ??=', '`obj?.prop` evaluates to `null` instead of throwing if `obj` is `null`, and `x ??= val` assigns `val` only when `x` is currently `null`.', {
      k: 'predict', code: 'void main() {\n  String? name;\n  name ??= "Anon";\n  print(name.length);\n}', ans: ['4'], hint: 'name becomes "Anon", whose length is 4.'
    }),
    L('da14', 'dart', 1, 'Lists, Sets, and Maps', 'Dart has literal syntax for `List` (`[1, 2]`), `Set` (`{1, 2}`), and `Map` (`{"a": 1}`). An empty Set requires a type argument: `<int>{}`.', {
      k: 'choice', q: 'In Dart, what type is `final x = {};`?', opts: ['Set<dynamic>', 'Map<dynamic, dynamic>', 'List<dynamic>', 'Null'], a: 1
    }),
    L('da15', 'dart', 2, 'Spread (...) and null-aware spread (...?)', 'The spread operator `...list` inserts all elements of one collection into another; `...?maybeList` safely skips insertion if the list is `null`.', {
      k: 'predict', code: 'void main() {\n  final a = [1, 2];\n  final b = [0, ...a, 3];\n  print(b.length);\n}', ans: ['4'], hint: 'b contains [0, 1, 2, 3].'
    }),
    L('da16', 'dart', 2, 'Collection if and collection for', 'Inside a Dart list, set, or map literal, `if` and `for` dynamically include or generate elements cleanly without `.add()` mutations.', {
      k: 'predict', code: 'void main() {\n  const pro = true;\n  final tabs = ["Home", if (pro) "Analytics"];\n  print(tabs.join(","));\n}', ans: ['Home,Analytics'], hint: 'pro is true so "Analytics" is included.'
    }),
    L('da17', 'dart', 2, 'Reducing collections with fold', '`iterable.fold(initialValue, (acc, elem) => ...)` combines elements into a single value of any type, safely handling empty collections.', {
      k: 'blank', code: 'final sum = [2, 4, 6].___(0, (acc, x) => acc + x);', ans: [['fold']], hint: 'Iterable method that takes an initial accumulator value.'
    }),
    L('da18', 'dart', 2, 'Classes and initializing formals', 'Dart constructors use `this.field` shorthand (`User(this.name)`) to assign parameters directly to instance fields without boilerplate.', {
      k: 'blank', code: 'class Point {\n  final int x, y;\n  Point(___.x, this.y);\n}', ans: [['this']], hint: 'Keyword for initializing formal parameters.'
    }),
    L('da19', 'dart', 2, 'Code reuse with mixins (with)', 'A `mixin` defines reusable methods and state that any class can adopt using the `with` keyword without consuming its single `extends` slot.', {
      k: 'blank', code: 'mixin Timestamped { int ts = 0; }\nclass Note ___ Timestamped {}', ans: [['with']], hint: 'Keyword that attaches a mixin to a class.'
    }),
    L('da20', 'dart', 2, 'Extension methods', '`extension Name on TargetType` adds new helper methods or getters to existing types — including SDK types like `String` or `DateTime`.', {
      k: 'blank', code: '___ IntExtras on int {\n  bool get isEvenNum => this % 2 == 0;\n}', ans: [['extension']], hint: 'Keyword that declares an extension on a type.'
    }),
    P('daP2', 'dart', 2, 'Project: Cascade notation (..)', 'Dart\'s cascade operator (`..`) lets you call multiple methods or set fields on the same object sequentially. What does this print?', {
      k: 'predict', code: 'void main() {\n  final list = <int>[]\n    ..add(10)\n    ..add(20)\n    ..add(30);\n  print(list.last);\n}', ans: ['30'], hint: 'add(10), add(20), add(30) all run on list.'
    }),
    L('da21', 'dart', 2, 'Generic classes and bounds', 'Dart generics are **reified** at runtime (unlike Java type erasure), so `list is List<String>` actually works! Constrain type params with `<T extends Base>`.', {
      k: 'choice', q: 'Unlike Java, what is true about Dart generic type arguments at runtime?', opts: ['They are completely erased at runtime', 'They are reified — runtime `is List<int>` checks know the element type', 'Generics only work on Maps', 'Generics require `dynamic`'], a: 1
    }),
    L('da22', 'dart', 2, 'Dart 3 Records', 'Records are anonymous, immutable, fixed-size aggregate values like `(200, "OK")` or `(code: 200, msg: "OK")`, great for returning multiple values from a function.', {
      k: 'predict', code: 'void main() {\n  final rec = (10, 20);\n  print(rec.$1 + rec.$2);\n}', ans: ['30'], hint: 'Positional record fields are 1-indexed: $1 is 10, $2 is 20.'
    }),
    L('da23', 'dart', 3, 'Dart 3 switch expressions & patterns', 'A `switch` expression returns a value directly using `=>` arms and supports destructuring, relational guards (`>= 90`), and logical patterns.', {
      k: 'predict', code: 'void main() {\n  const code = 404;\n  final msg = switch (code) {\n    200 => "OK",\n    404 => "Not Found",\n    _ => "Other"\n  };\n  print(msg);\n}', ans: ['Not Found'], hint: 'code matches the 404 arm.'
    }),
    L('da24', 'dart', 3, 'Sealed classes for exhaustive matching', 'Marking a class `sealed` restricts its subclasses to the same library, allowing the Dart compiler to verify that `switch` handles every subtype.', {
      k: 'blank', code: '___ class AuthState {}\nclass LoggedIn extends AuthState {}\nclass LoggedOut extends AuthState {}', ans: [['sealed']], hint: 'Dart 3 modifier enabling exhaustive subtype checking.'
    }),
    L('da25', 'dart', 3, 'Parallel futures with Future.wait', 'When two async calls don\'t depend on each other, `await Future.wait([f1, f2])` runs them concurrently instead of waiting one after the other.', {
      k: 'blank', code: 'final results = await Future.___([fetchUser(), fetchPosts()]);', ans: [['wait']], hint: 'Future static method that awaits a list of futures in parallel.'
    }),
    L('da26', 'dart', 3, 'Streams and async* generators', 'A `Stream<T>` delivers a sequence of asynchronous events. Functions marked `async*` emit values with `yield` and are consumed with `await for`.', {
      k: 'blank', code: 'Stream<int> count() ___ {\n  yield 1;\n  yield 2;\n}', ans: [['async*']], hint: 'Modifier for an asynchronous generator function.'
    }),
    L('da27', 'dart', 3, 'CPU concurrency with Isolates', 'Dart Isolates have independent memory heaps (no shared mutable state or data races) and communicate via messages. `Isolate.run(() => ...)` offloads heavy CPU work easily.', {
      k: 'choice', q: 'Why do Dart Isolates avoid traditional mutex/data-race bugs?', opts: ['They share a global lock on every variable', 'Each Isolate has its own private memory heap and communicates via message passing', 'Dart only allows one Isolate per process', 'Isolates disable garbage collection'], a: 1
    }),
    P('daP3', 'dart', 3, 'Project: Safe async try/catch', 'Fix the missing keyword on line 1 so `await` is valid inside this Dart function.', {
      k: 'fix', code: 'Future<String> load() {\n  try {\n    return await Future.value("ready");\n  } catch (e) {\n    return "fallback";\n  }\n}', line: 1, ans: ['Future<String> load() async {'], hint: 'Functions using `await` must be marked `async` before `{`.'
    }),

    // ===================== CRYSTAL (cr4..cr27, crP1..crP3) =====================
    L('cr4', 'crystal', 1, 'Variables & string interpolation', 'Crystal infers local variable types automatically and interpolates any expression inside double-quoted strings with `#{expr}`.', {
      k: 'predict', code: 'lang = "Crystal"\nver = 1\nputs "#{lang} v#{ver}"', ans: ['Crystal v1'], hint: 'Interpolates lang and ver into the string.'
    }),
    L('cr5', 'crystal', 1, 'Symbols and Tuples', 'Symbols (`:ok`, `:error`) are compile-time integer-backed constants, and Tuples (`{1, "hi"}`) are fixed-size, stack-allocated heterogeneous collections.', {
      k: 'blank', code: 'status = ___ok\npair = {status, 200}', ans: [[':']], hint: 'Prefix character for a Crystal Symbol.'
    }),
    L('cr6', 'crystal', 1, 'Control flow: if, unless, case', 'Like Ruby, Crystal supports `if`/`elsif`/`else`/`end`, `unless` (negated `if`), and `case`/`when` — and all of them return values!', {
      k: 'predict', code: 'x = 10\nputs(x > 5 ? "big" : "small")', ans: ['big'], hint: '10 > 5 is true.'
    }),
    L('cr7', 'crystal', 2, 'Union types (T | U)', 'If a variable can hold an `Int32` in one branch and a `String` in another, Crystal automatically gives it the union type `Int32 | String` and ensures every method you call is valid on all union members.', {
      k: 'choice', q: 'In Crystal, what type does `x` have after `x = rand < 0.5 ? 1 : "one"`?', opts: ['Object (checked at runtime)', 'Int32 | String (a compile-time union type)', 'Compile error — branches must match', 'Any'], a: 1
    }),
    L('cr8', 'crystal', 2, 'Compile-time nil safety', 'Crystal has no null-pointer crashes: `String?` is shorthand for `String | Nil`, and inside `if s`, the compiler narrows `s` to `String`.', {
      k: 'blank', code: 'name : String? = "Ada"\nif name\n  puts name.___\nend', ans: [['upcase', 'downcase', 'size']], hint: 'Call a String method like `upcase` safely inside the `if name` block.'
    }),
    L('cr9', 'crystal', 2, 'Safe indexing with []?', 'Indexing an Array or Hash with `[]` raises on missing keys or out-of-bounds indices. Use `[]?` to return `Nil` instead of raising.', {
      k: 'blank', code: 'cfg = {"port" => 8080}\nval = cfg["host"]___ || "localhost"', ans: [['?']], hint: 'Suffix that turns a raising lookup into a nilable lookup.'
    }),
    L('cr10', 'crystal', 2, 'Methods and type-based overloading', 'Crystal methods use `def ... end` and can be overloaded by parameter types (`def show(x : Int32)` vs `def show(x : String)`).', {
      k: 'blank', code: '___ add(a : Int32, b : Int32) : Int32\n  a + b\nend', ans: [['def']], hint: 'Keyword that defines a method in Crystal.'
    }),
    P('crP1', 'crystal', 2, 'Project: Flow-typed union narrowing', 'Using `is_a?`, Crystal narrows a union type inside an `if` branch. What does this print?', {
      k: 'predict', code: 'def describe(x : Int32 | String)\n  if x.is_a?(Int32)\n    puts x * 2\n  else\n    puts x.upcase\n  end\nend\ndescribe("ok")', ans: ['OK'], hint: '"ok" is a String, so the else branch runs x.upcase.'
    }),
    L('cr11', 'crystal', 1, 'Typed Arrays and Hashes', 'Crystal collections are generic (`Array(Int32)`, `Hash(String, Int32)`). Empty literals must specify their type with `of`.', {
      k: 'blank', code: 'scores = [] ___ Int32\nscores << 100', ans: [['of']], hint: 'Keyword specifying the element type of an empty Crystal collection.'
    }),
    L('cr12', 'crystal', 2, 'Blocks and yield', 'Methods can accept a block and invoke it with `yield`. Crystal inlines yielded blocks directly into the caller with zero heap allocation!', {
      k: 'predict', code: 'def twice\n  yield\n  yield\nend\nn = 0\ntwice { n += 3 }\nputs n', ans: ['6'], hint: 'The block runs twice: 0 + 3 + 3.'
    }),
    L('cr13', 'crystal', 2, 'Enumerable: select, map, sum', 'Crystal\'s `Enumerable` module provides `.select`, `.map`, `.reduce`, and `.sum`, plus shorthand `&.method` block syntax.', {
      k: 'predict', code: 'puts [1, 2, 3, 4].select(&.even?).map { |x| x * 5 }.sum', ans: ['30'], hint: '2 and 4 -> 10 and 20 -> sum is 30.'
    }),
    L('cr14', 'crystal', 2, 'Ranges: .. vs ...', '`1..5` is an inclusive range (1, 2, 3, 4, 5), while `1...5` is exclusive of the end (1, 2, 3, 4).', {
      k: 'predict', code: 'puts (1...5).to_a.size', ans: ['4'], hint: '1...5 contains 1, 2, 3, 4.'
    }),
    L('cr15', 'crystal', 2, 'NamedTuple literals', 'A `NamedTuple` (`{host: "localhost", port: 8080}`) is a stack-allocated, immutable record with compile-time checked symbol keys.', {
      k: 'predict', code: 'cfg = {host: "db", port: 5432}\nputs "#{cfg[:host]}:#{cfg[:port]}"', ans: ['db:5432'], hint: 'Reads :host and :port from the NamedTuple.'
    }),
    L('cr16', 'crystal', 2, 'Classes, initialize & @ivars', 'Instance variables start with `@`. Using `@name` directly in `def initialize(@name : String)` assigns it automatically without extra lines.', {
      k: 'blank', code: 'class User\n  getter name : String\n  def ___(@name : String)\n  end\nend', ans: [['initialize']], hint: 'Constructor method name in Crystal.'
    }),
    L('cr17', 'crystal', 2, 'Value types with struct', 'A `struct` in Crystal is allocated on the stack and passed by value, avoiding GC pressure for small data types like `Point` or `Color`.', {
      k: 'choice', q: 'When should you prefer `struct` over `class` in Crystal?', opts: ['When you need heap-allocated shared mutable state', 'For small, immutable value types to avoid heap allocation and GC overhead', 'When inheriting from multiple classes', 'Structs are only for C interop'], a: 1
    }),
    L('cr18', 'crystal', 2, 'Modules and include', '`module` groups reusable methods or acts as a namespace. Classes mix in a module\'s instance methods using `include`.', {
      k: 'blank', code: 'module Loggable\n  def log(m); puts m; end\nend\nclass App\n  ___ Loggable\nend', ans: [['include']], hint: 'Keyword that mixes a module into a class.'
    }),
    L('cr19', 'crystal', 2, 'Abstract classes and methods', '`abstract class` cannot be instantiated directly and can declare `abstract def` methods that subclasses must implement.', {
      k: 'blank', code: '___ class Shape\n  abstract def area : Float64\nend', ans: [['abstract']], hint: 'Modifier marking a class or method as abstract.'
    }),
    P('crP2', 'crystal', 2, 'Project: Property macro & class', 'Fix the missing `@` on the instance variable parameter in `initialize`.', {
      k: 'fix', code: 'class Counter\n  getter value : Int32\n  def initialize(value : Int32)\n  end\nend', line: 3, ans: ['  def initialize(@value : Int32)'], hint: 'Prefix `value` with `@` so Crystal assigns `@value` automatically.'
    }),
    L('cr20', 'crystal', 2, 'Generic types: class Box(T)', 'Generic classes and structs take type parameters in parentheses (`class Box(T)`), instantiated like `Box(Int32).new(42)` or inferred from arguments.', {
      k: 'blank', code: 'class Box(___)\n  getter value : T\n  def initialize(@value : T); end\nend', ans: [['T']], hint: 'Type parameter matching `@value : T`.'
    }),
    L('cr21', 'crystal', 2, 'Exceptions: begin / rescue / ensure', 'Handle runtime exceptions with `begin ... rescue ex : MyError ... ensure ... end` (`ensure` always runs, like `finally`).', {
      k: 'blank', code: 'begin\n  raise "boom"\n___ ex\n  puts ex.message\nend', ans: [['rescue']], hint: 'Crystal keyword for catching an exception.'
    }),
    L('cr22', 'crystal', 3, 'Compile-time macros', 'Crystal macros run at compile time using `{{ ... }}` for AST interpolation and `{% ... %}` for control flow, generating zero-overhead typed code.', {
      k: 'blank', code: '___ say_hi(name)\n  puts "Hi, {{name.id}}!"\nend', ans: [['macro']], hint: 'Keyword that defines a compile-time macro.'
    }),
    L('cr23', 'crystal', 3, 'Annotations and JSON::Serializable', 'Annotations (`@[JSON::Field(key: "user_id")]`) attach compile-time metadata read by macros like `include JSON::Serializable` for blazing-fast serialization.', {
      k: 'choice', q: 'How does Crystal\'s `JSON::Serializable` parse JSON without runtime reflection?', opts: ['It shells out to jq', 'It uses compile-time macros to generate specialized parser code for your fields', 'It converts structs to Hash(String, Any) at runtime', 'It requires manual C bindings'], a: 1
    }),
    L('cr24', 'crystal', 3, 'Lightweight concurrency with spawn', '`spawn { ... }` starts a lightweight cooperative `Fiber` scheduled by Crystal\'s runtime, allowing tens of thousands of concurrent I/O tasks.', {
      k: 'blank', code: '___ do\n  puts "running in a fiber"\nend', ans: [['spawn']], hint: 'Keyword that launches a new Fiber.'
    }),
    L('cr25', 'crystal', 3, 'CSP Channels: send & receive', '`Channel(T)` passes typed values safely between fibers without shared-memory locks. `send` and `receive` synchronize fibers automatically.', {
      k: 'blank', code: 'ch = ___(Int32).new\nspawn { ch.send(7) }\nputs ch.receive', ans: [['Channel']], hint: 'Generic concurrency primitive for fiber communication.'
    }),
    L('cr26', 'crystal', 3, 'Direct C bindings with lib', 'Crystal links directly to C libraries via `lib LibC ... fun ... end` with zero wrapper overhead or runtime FFI cost.', {
      k: 'blank', code: '___ LibM\n  fun cos(value : Float64) : Float64\nend', ans: [['lib']], hint: 'Keyword that declares external C library bindings.'
    }),
    L('cr27', 'crystal', 3, 'Built-in HTTP::Server', 'Crystal\'s standard library includes a fast, fiber-per-connection `HTTP::Server` capable of handling high concurrency out of the box.', {
      k: 'blank', code: 'require "http/server"\nserver = HTTP::___ .new do |ctx|\n  ctx.response.print "OK"\nend', ans: [['Server']], hint: 'Class in the HTTP namespace for serving requests.'
    }),
    P('crP3', 'crystal', 3, 'Project: Fiber & Channel pipeline', 'Trace this fiber + channel snippet. What does `puts` output?', {
      k: 'predict', code: 'ch = Channel(Int32).new\nspawn do\n  ch.send(15)\n  ch.send(27)\nend\nputs ch.receive + ch.receive', ans: ['42'], hint: '15 + 27.'
    }),

    // ===================== NODE.JS (nd13..nd27, ndP2, ndP3) =====================
    L('nd13', 'nodejs', 1, 'ES Modules & node: prefix', 'Modern Node.js supports ES Modules (`import`/`export`) when `"type": "module"` is in `package.json` or files end in `.mjs`. Prefix built-ins with `node:` (e.g. `node:fs`).', {
      k: 'blank', code: 'import { join } from "___:path";', ans: [['node']], hint: 'Protocol prefix for Node.js built-in modules.'
    }),
    L('nd14', 'nodejs', 2, 'Writing files & creating directories', '`fs/promises` provides `writeFile(path, data)` and `mkdir(dir, { recursive: true })` so creating nested directories never fails if parents do not exist yet.', {
      k: 'blank', code: 'await mkdir("logs/2026", { ___: true });', ans: [['recursive']], hint: 'Option that creates missing parent directories.'
    }),
    L('nd15', 'nodejs', 2, 'Inspecting files with stat & readdir', '`fs/promises` `readdir(dir, { withFileTypes: true })` returns `Dirent` objects so you can check `entry.isFile()` or `entry.isDirectory()` without extra `stat` calls.', {
      k: 'blank', code: 'const entries = await ___(dir, { withFileTypes: true });', ans: [['readdir']], hint: 'fs/promises function that lists directory contents.'
    }),
    L('nd16', 'nodejs', 2, 'Readable, Writable & Transform streams', 'Node has four stream types: `Readable` (source), `Writable` (sink), `Duplex` (both, like TCP sockets), and `Transform` (modifies chunks in transit, like gzip).', {
      k: 'choice', q: 'Which Node.js stream type compresses or encrypts chunks as data flows through it?', opts: ['Readable', 'Writable', 'Transform', 'EventEmitter'], a: 2
    }),
    L('nd17', 'nodejs', 2, 'Safe pipelines with stream/promises', 'Prefer `await pipeline(src, transform, dst)` from `node:stream/promises` over `src.pipe(dst)` — `pipeline` propagates errors and closes all streams cleanly.', {
      k: 'blank', code: 'import { ___ } from "node:stream/promises";\nawait pipeline(readStream, gzip, writeStream);', ans: [['pipeline']], hint: 'Promise-based stream chaining function.'
    }),
    L('nd18', 'nodejs', 3, 'Understanding backpressure', 'When a fast `Readable` feeds a slow `Writable`, `writable.write(chunk)` returns `false` to signal backpressure — pause reading until the `"drain"` event fires.', {
      k: 'choice', q: 'What does `writable.write(chunk)` returning `false` signal in Node.js streams?', opts: ['The write permanently failed', 'The internal buffer is full — wait for the "drain" event before writing more', 'The file does not exist', 'The stream is already closed'], a: 1
    }),
    L('nd19', 'nodejs', 2, 'Parsing URLs and query strings', 'Use the standard `new URL(req.url, "http://localhost")` and `url.searchParams.get("key")` to parse routes and query parameters safely.', {
      k: 'predict', code: 'const u = new URL("/items?page=3&sort=asc", "http://localhost");\nconsole.log(u.searchParams.get("page"));', ans: ['3'], hint: 'Reads the value of the `page` query parameter.'
    }),
    L('nd20', 'nodejs', 2, 'Sending JSON responses', 'In `node:http`, set `Content-Type: application/json` with `res.writeHead(200, ...)` and serialize the payload with `JSON.stringify`.', {
      k: 'blank', code: 'res.writeHead(200, { "Content-Type": "application/___" });\nres.end(JSON.stringify({ ok: true }));', ans: [['json']], hint: 'MIME subtype for JSON payloads.'
    }),
    L('nd21', 'nodejs', 2, 'Built-in fetch & AbortSignal.timeout', 'Node.js 18+ ships the standard `fetch()` API natively. Pass `AbortSignal.timeout(ms)` so slow upstream servers cannot hang your service forever.', {
      k: 'blank', code: 'const res = await fetch(url, {\n  signal: AbortSignal.___(3000)\n});', ans: [['timeout']], hint: 'Static helper on AbortSignal that aborts after N milliseconds.'
    }),
    P('ndP2', 'nodejs', 2, 'Project: HTTP status & method router', 'Fix the bug on line 2 so this handler only accepts `GET` requests to `/health`.', {
      k: 'fix', code: 'function handle(req, res) {\n  if (req.method === "POST" && req.url === "/health") {\n    res.writeHead(200);\n    return res.end("OK");\n  }\n  res.writeHead(404); res.end();\n}', line: 2, ans: ['  if (req.method === "GET" && req.url === "/health") {'], hint: 'Change `"POST"` to `"GET"`.'
    }),
    L('nd22', 'nodejs', 3, 'libuv threadpool & blocking I/O', 'While network sockets use OS non-blocking pollers (epoll/kqueue/IOCP), `fs`, `crypto.scrypt`, and `zlib` run on libuv\'s worker threadpool (default size 4, tunable via `UV_THREADPOOL_SIZE`).', {
      k: 'choice', q: 'Which Node.js operations run on the libuv threadpool rather than the OS async socket poller?', opts: ['TCP sockets and HTTP connections', 'Filesystem I/O, DNS lookup, zlib, and async crypto', 'setTimeout and setInterval', 'JSON.parse'], a: 1
    }),
    L('nd23', 'nodejs', 3, 'CPU parallelism with worker_threads', 'Because JS executes on one thread per event loop, heavy CPU work (image processing, crypto, parsing) should run in `node:worker_threads` so HTTP requests stay responsive.', {
      k: 'blank', code: 'import { Worker } from "node:___";\nconst w = new Worker("./heavy.js");', ans: [['worker_threads']], hint: 'Built-in module for multi-threaded JS in Node.'
    }),
    L('nd24', 'nodejs', 3, 'Spawning child processes safely', '`execFile(cmd, args)` executes a binary directly without invoking a shell, avoiding shell-injection bugs and overhead compared to `exec`.', {
      k: 'blank', code: 'import { ___ } from "node:child_process";\nexecFile("node", ["-v"], (err, out) => console.log(out));', ans: [['execFile']], hint: 'Safe child_process function that takes an argument array without a shell.'
    }),
    L('nd25', 'nodejs', 3, 'Cryptography & timingSafeEqual', 'Use `node:crypto` for SHA-256 hashing, `randomBytes` for tokens, and `timingSafeEqual(bufA, bufB)` to compare secrets without leaking timing side channels.', {
      k: 'blank', code: 'import { ___ } from "node:crypto";\nconst match = timingSafeEqual(bufA, bufB);', ans: [['timingSafeEqual']], hint: 'Constant-time Buffer comparison function in node:crypto.'
    }),
    L('nd26', 'nodejs', 3, 'Built-in test runner (node:test)', 'Modern Node.js includes a zero-dependency test runner (`node --test`) using `node:test` and `node:assert/strict`.', {
      k: 'blank', code: 'import test from "node:___";\nimport assert from "node:assert/strict";\ntest("adds", () => assert.equal(2 + 2, 4));', ans: [['test']], hint: 'Built-in Node.js testing module.'
    }),
    L('nd27', 'nodejs', 3, 'Graceful shutdown on SIGTERM', 'In containers and cloud hosts, listen for `SIGTERM`, call `server.close()` to stop accepting new connections while finishing in-flight requests, then close DB pools.', {
      k: 'blank', code: 'process.on("___", () => {\n  server.close(() => process.exit(0));\n});', ans: [['SIGTERM']], hint: 'Standard POSIX termination signal sent by Docker/Kubernetes.'
    }),
    P('ndP3', 'nodejs', 3, 'Project: Event loop execution order', 'Predict the exact 3-character output (no spaces) of this Node.js event loop ordering test.', {
      k: 'predict', code: 'setTimeout(() => console.log("T"), 0);\nPromise.resolve().then(() => console.log("P"));\nconsole.log("S");', ans: ['S\nP\nT', 'SPT', 'S P T'], hint: 'Synchronous (S) runs first, then Promise microtask (P), then Timer (T).'
    }),

    // ===================== VB.NET (vb4..vb27, vbP1..vbP3) =====================
    L('vb4', 'vbnet', 1, 'Option Strict On & strong types', 'Always place `Option Strict On` and `Option Explicit On` at the top of VB.NET files so the compiler catches implicit narrowing conversions and undeclared variables.', {
      k: 'blank', code: 'Option ___ On\nDim count As Integer = 42', ans: [['Strict']], hint: 'Option directive that enforces strict compile-time typing.'
    }),
    L('vb5', 'vbnet', 1, 'Interpolated strings ($"...")', 'Prefix a string literal with `$` to embed variables and expressions directly inside `{...}` braces cleanly.', {
      k: 'predict', code: 'Dim lang As String = "VB"\nDim ver As Integer = 17\nConsole.WriteLine($"{lang}.NET {ver}")', ans: ['VB.NET 17'], hint: 'Substitutes lang and ver inside the braces.'
    }),
    L('vb6', 'vbnet', 1, 'If / ElseIf / End If', 'VB.NET conditionals use `If cond Then ... ElseIf ... Else ... End If` — no parentheses or braces required, and `=` tests equality (not `==`).', {
      k: 'blank', code: 'If score >= 60 ___\n  Console.WriteLine("Pass")\nEnd If', ans: [['Then']], hint: 'Keyword required at the end of an If condition in VB.NET.'
    }),
    L('vb7', 'vbnet', 1, 'Short-circuit AndAlso / OrElse', 'In VB.NET, `And` and `Or` evaluate BOTH operands! Always use `AndAlso` and `OrElse` for short-circuit boolean logic.', {
      k: 'fix', code: 'If name IsNot Nothing And name.Length > 0 Then\n  Console.WriteLine(name)\nEnd If', line: 1, ans: ['If name IsNot Nothing AndAlso name.Length > 0 Then'], hint: 'Replace `And` with short-circuiting `AndAlso` to avoid NullReferenceException.'
    }),
    L('vb8', 'vbnet', 1, 'Select Case with ranges', 'VB.NET\'s `Select Case` cleanly matches values, lists (`Case 1, 2`), ranges (`Case 90 To 100`), and comparisons (`Case Is < 0`) with no fallthrough bugs.', {
      k: 'predict', code: 'Dim n As Integer = 85\nSelect Case n\n  Case 90 To 100 : Console.WriteLine("A")\n  Case 80 To 89  : Console.WriteLine("B")\n  Case Else      : Console.WriteLine("C")\nEnd Select', ans: ['B'], hint: '85 falls in the 80 To 89 range.'
    }),
    L('vb9', 'vbnet', 1, 'For ... Next and Step', '`For i As Integer = start To finish Step delta ... Next` is inclusive of `finish` and supports negative steps for counting down.', {
      k: 'predict', code: 'Dim s As Integer = 0\nFor i As Integer = 2 To 6 Step 2\n  s += i\nNext\nConsole.WriteLine(s)', ans: ['12'], hint: '2 + 4 + 6.'
    }),
    L('vb10', 'vbnet', 1, 'For Each and Do While loops', 'Use `For Each item In collection ... Next` to iterate collections cleanly, and `Do While cond ... Loop` for condition-driven loops.', {
      k: 'blank', code: 'For ___ name As String In names\n  Console.WriteLine(name)\nNext', ans: [['Each']], hint: 'Second keyword of a VB.NET foreach loop.'
    }),
    P('vbP1', 'vbnet', 1, 'Project: Countdown with Step -1', 'Complete the `Step` value so this loop counts down from 3 to 1.', {
      k: 'blank', code: 'For i As Integer = 3 To 1 Step ___\n  Console.WriteLine(i)\nNext', ans: [['-1']], hint: 'Negative step to count downward.'
    }),
    L('vb11', 'vbnet', 1, 'Sub vs Function', 'A `Sub` performs an action and returns nothing (`void`), while a `Function` declares a return type (`As Type`) and returns a value with `Return`.', {
      k: 'choice', q: 'In VB.NET, what is the difference between a `Sub` and a `Function`?', opts: ['A Function returns a value; a Sub does not', 'A Sub can only run once', 'A Function cannot take parameters', 'A Sub is always Private'], a: 0
    }),
    L('vb12', 'vbnet', 2, 'Returning values from a Function', 'Declare a function with `Function Name(params) As ReturnType` and exit with `Return expr`.', {
      k: 'blank', code: '___ DoubleIt(n As Integer) As Integer\n  Return n * 2\nEnd Function', ans: [['Function']], hint: 'Keyword for a value-returning procedure.'
    }),
    L('vb13', 'vbnet', 2, 'ByVal vs ByRef parameters', '`ByVal` (the default) passes a copy of the argument; `ByRef` passes a reference to the caller\'s variable so the procedure can modify it.', {
      k: 'predict', code: 'Sub Bump(ByRef x As Integer)\n  x += 10\nEnd Sub\nDim v As Integer = 5\nBump(v)\nConsole.WriteLine(v)', ans: ['15'], hint: 'ByRef modifies v directly: 5 + 10.'
    }),
    L('vb14', 'vbnet', 2, 'Optional parameters & defaults', 'Mark trailing parameters `Optional` and supply a compile-time default value so callers can omit them.', {
      k: 'blank', code: 'Function Greet(name As String, ___ title As String = "Dr.") As String\n  Return $"{title} {name}"\nEnd Function', ans: [['Optional']], hint: 'Keyword that makes a parameter optional in VB.NET.'
    }),
    L('vb15', 'vbnet', 2, 'Modules and access modifiers', 'A `Module` is a static container (like a `static class` in C#) whose `Public` members are callable directly without `New`. Use `Private` to hide internal helpers.', {
      k: 'blank', code: '___ MathTools\n  Public Function Cube(n As Integer) As Integer\n    Return n * n * n\n  End Function\nEnd Module', ans: [['Module']], hint: 'Keyword defining a static container in VB.NET.'
    }),
    L('vb16', 'vbnet', 2, 'Arrays and the upper-bound quirk', 'In VB.NET, `Dim nums(3) As Integer` specifies the **upper bound** (index 3), so the array holds **4** elements: indices 0, 1, 2, 3!', {
      k: 'choice', q: 'How many elements does `Dim arr(4) As Integer` hold in VB.NET?', opts: ['4 elements (indices 0 to 3)', '5 elements (indices 0 to 4)', '3 elements', 'It fails to compile'], a: 1
    }),
    L('vb17', 'vbnet', 2, 'Generic List(Of T)', '`System.Collections.Generic.List(Of T)` is a dynamically resizable, strongly typed list using `(Of T)` instead of `<T>`.', {
      k: 'blank', code: 'Dim items As New List(___ String) From {"a", "b"}\nitems.Add("c")', ans: [['Of']], hint: 'VB.NET keyword inside generic type parameters.'
    }),
    L('vb18', 'vbnet', 2, 'Dictionary(Of K, V) & TryGetValue', '`Dictionary(Of TKey, TValue)` maps keys to values in O(1) average time. Use `TryGetValue` to look up keys safely without throwing `KeyNotFoundException`.', {
      k: 'blank', code: 'Dim ports As New Dictionary(Of String, Integer) From {{"http", 80}}\nDim p As Integer\nIf ports.___("http", p) Then Console.WriteLine(p)', ans: [['TryGetValue']], hint: 'Safe lookup method on .NET Dictionary.'
    }),
    L('vb19', 'vbnet', 2, 'String immutability & StringBuilder', 'Strings in .NET are immutable; concatenating inside a large loop creates many temporary copies. Use `System.Text.StringBuilder` for O(n) string building.', {
      k: 'choice', q: 'Why should you use `StringBuilder` instead of `&=` inside a loop of 50,000 iterations?', opts: ['`&=` does not work inside loops', 'Strings are immutable, so repeated `&=` reallocates and copies on every iteration (O(n^2))', 'StringBuilder encrypts strings automatically', 'Strings have a 256-character limit'], a: 1
    }),
    P('vbP2', 'vbnet', 2, 'Project: List sum accumulator', 'Trace this `List(Of Integer)` loop. What does `Console.WriteLine` print?', {
      k: 'predict', code: 'Dim nums As New List(Of Integer) From {4, 7, 9}\nDim total As Integer = 0\nFor Each n In nums\n  total += n\nNext\nConsole.WriteLine(total)', ans: ['20'], hint: '4 + 7 + 9.'
    }),
    L('vb20', 'vbnet', 2, 'Classes, Sub New & Me', 'A VB.NET `Class` defines constructors with `Sub New(...)` and references the current instance with `Me` (equivalent to `this` in C#).', {
      k: 'blank', code: 'Public Class User\n  Public Property Name As String\n  Public Sub ___(name As String)\n    Me.Name = name\n  End Sub\nEnd Class', ans: [['New']], hint: 'Constructor name in VB.NET.'
    }),
    L('vb21', 'vbnet', 2, 'Auto-Implemented & ReadOnly Properties', '`Public Property Name As String` generates a private backing field automatically. Add `ReadOnly` for properties set only in `Sub New`.', {
      k: 'blank', code: 'Public ___ Property Id As Integer', ans: [['ReadOnly']], hint: 'Modifier for a property that cannot be reassigned after construction.'
    }),
    L('vb22', 'vbnet', 2, 'Inheritance: Inherits & Overrides', 'A subclass extends a base class with `Inherits BaseClass`. Base methods marked `Overridable` can be specialized with `Overrides`.', {
      k: 'blank', code: 'Public Class Admin\n  ___ User\nEnd Class', ans: [['Inherits']], hint: 'VB.NET keyword for class inheritance.'
    }),
    L('vb23', 'vbnet', 3, 'Interfaces & Implements', 'An `Interface` defines a contract of methods/properties. Implementing classes declare `Implements IName` and explicitly map each member with `Implements IName.Method`.', {
      k: 'blank', code: 'Public Interface ILogger\n  Sub Log(msg As String)\nEnd Interface\nPublic Class ConsoleLog\n  ___ ILogger\n  Public Sub Log(msg As String) Implements ILogger.Log\n    Console.WriteLine(msg)\n  End Sub\nEnd Class', ans: [['Implements']], hint: 'Keyword that declares interface implementation.'
    }),
    L('vb24', 'vbnet', 3, 'Try / Catch / Finally & Using', 'Catch specific exceptions with `Catch ex As IOException`, and wrap `IDisposable` resources (files, DB connections) in `Using ... End Using` so they always close cleanly.', {
      k: 'blank', code: '___ reader As New StreamReader("data.txt")\n  Console.WriteLine(reader.ReadToEnd())\nEnd Using', ans: [['Using']], hint: 'Block keyword that deterministically disposes resources.'
    }),
    L('vb25', 'vbnet', 3, 'Integrated LINQ queries', 'LINQ is built directly into VB.NET syntax: `From x In seq Where ... Order By ... Select ...` compiles into lazy, strongly typed .NET queries.', {
      k: 'blank', code: 'Dim big = ___ n In nums\n          Where n > 10\n          Select n * 2', ans: [['From']], hint: 'Keyword that starts a VB.NET LINQ query expression.'
    }),
    L('vb26', 'vbnet', 3, 'Async and Await with Task(Of T)', 'Mark asynchronous methods `Async Function ... As Task(Of T)` and `Await` I/O operations so UI threads and web servers stay responsive without blocking.', {
      k: 'blank', code: 'Async Function LoadTextAsync(url As String) As Task(Of String)\n  Return ___ client.GetStringAsync(url)\nEnd Function', ans: [['Await']], hint: 'Keyword that suspends until the Task completes.'
    }),
    L('vb27', 'vbnet', 3, '.NET Security: Parameterized SQL', 'Never build SQL queries by concatenating user input with `&` — that enables SQL injection. Always pass user values via `cmd.Parameters.AddWithValue("@id", userId)` or typed `SqlParameter`.', {
      k: 'choice', q: 'Why is `"SELECT * FROM Users WHERE Name = \'" & input & "\'"` dangerous in VB.NET?', opts: ['`&` cannot join SQL strings', 'It is vulnerable to SQL injection if `input` contains SQL syntax', 'SQL Server rejects double quotes', 'It causes a compile error under Option Strict'], a: 1
    }),
    P('vbP3', 'vbnet', 3, 'Project: LINQ filter and count', 'Trace this VB.NET LINQ query. What does `Console.WriteLine` print?', {
      k: 'predict', code: 'Dim scores = {55, 82, 91, 68, 95}\nDim honors = From s In scores Where s >= 90 Select s\nConsole.WriteLine(honors.Count())', ans: ['2'], hint: 'Only 91 and 95 are >= 90.'
    })
  ];

  const PACK = { meta, units, lessons };
  if (typeof globalThis !== 'undefined') {
    (globalThis._CL_PACKS = globalThis._CL_PACKS || []).push(PACK);
    if (typeof CodeLessons !== 'undefined' && CodeLessons.registerPack) CodeLessons.registerPack(PACK);
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = PACK;
})();
