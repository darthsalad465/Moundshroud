// College-course pack: Functional & Logic Programming Track
// Languages: Haskell, OCaml, F#, Scheme, Common Lisp, Clojure, Prolog
// Every course progresses from Beginner (1) -> Intermediate (2) -> Advanced (3) with unit lecture guides,
// syntax cheat sheets, mini projects, boss challenges, and free/open-source textbook references.
(() => {
  const L = (id, lang, lv, t, teach, ex, extra) => Object.assign({ id, lang, lv, t, teach, ex }, extra || {});
  const P = (id, lang, lv, t, teach, ex, extra) => Object.assign(L(id, lang, lv, t, teach, ex, extra), { proj: 1 });

  const meta = {
    haskell: {
      code: 'CS 340',
      track: 'Functional & Logic',
      hours: '35–45 hrs',
      prereq: 'Introductory programming; basic discrete math helpful',
      summary: 'Purely functional programming in Haskell: Hindley-Milner type inference, currying, algebraic data types, laziness, typeclasses, Functors, Applicatives, Monads, and type-safe parser combinators.',
      outcomes: [
        'Write pure, referentially transparent functions using recursion, guards, and pattern matching',
        'Design expressive domains with algebraic data types (ADTs), Maybe, and Either',
        'Compose data pipelines with higher-order functions, folds, and point-free style',
        'Understand non-strict (lazy) evaluation, thunks, infinite streams, and space leaks',
        'Abstract effects cleanly using Functor, Applicative, Monad, and IO'
      ],
      resources: [
        { name: 'Learn You a Haskell for Great Good! (Miran Lipovača)', kind: 'Free Online Book (CC)', url: 'https://learnyouahaskell.github.io/' },
        { name: 'Real World Haskell (O\'Sullivan, Stewart, Goerzen)', kind: 'Free Online Book (CC)', url: 'https://book.realworldhaskell.org/' },
        { name: 'CIS 194: Introduction to Haskell (UPenn)', kind: 'Free University Course', url: 'https://www.seas.upenn.edu/~cis1940/spring13/' },
        { name: 'Haskell 2010 Language Report', kind: 'Official Free Specification', url: 'https://www.haskell.org/onlinereport/haskell2010/' }
      ]
    },
    ocaml: {
      code: 'CS 341',
      track: 'Functional & Logic',
      hours: '30–40 hrs',
      prereq: 'Basic programming fundamentals in any language',
      summary: 'Industrial-strength ML programming in OCaml: strong static type inference, exhaustive pattern matching, algebraic variants, a first-class module & functor system, and OCaml 5 multicore effects.',
      outcomes: [
        'Write concise, strongly typed OCaml using Hindley-Milner type inference',
        'Model compilers, ASTs, and protocols with records, variants, and exhaustive pattern matching',
        'Architect large systems with OCaml modules, signatures (.mli), abstract types, and functors',
        'Use tail recursion, higher-order list combinators, and Option/Result error handling',
        'Combine pure functional cores with controlled mutability (ref, arrays) and OCaml 5 Domains'
      ],
      resources: [
        { name: 'OCaml Programming: Correct + Efficient + Beautiful (Cornell CS 3110)', kind: 'Free University Textbook', url: 'https://cs3110.github.io/textbook/' },
        { name: 'Real World OCaml (2nd Ed., Minsky & Madhavapeddy)', kind: 'Free Online Book', url: 'https://dev.realworldocaml.org/' },
        { name: 'Official OCaml Documentation & Manual', kind: 'Official Free Docs', url: 'https://ocaml.org/docs' }
      ]
    },
    fsharp: {
      code: 'CS 342',
      track: 'Functional & Logic',
      hours: '30–38 hrs',
      prereq: 'Basic programming experience (.NET familiarity optional)',
      summary: 'Pragmatic functional-first programming on .NET with F#: indentation-sensitive ML syntax, pipelines, discriminated unions, units of measure, railway-oriented error handling, and async computation expressions.',
      outcomes: [
        'Write idiomatic F# using let bindings, pipe-forward (|>), and function composition (>>)',
        'Make illegal states unrepresentable with records, discriminated unions, and active patterns',
        'Build resilient pipelines using Option, Result, and railway-oriented programming',
        'Work efficiently with immutable Lists, .NET Arrays, and lazy Sequences (seq)',
        'Write non-blocking concurrent code with async/task computation expressions and MailboxProcessor'
      ],
      resources: [
        { name: 'F# for Fun and Profit (Scott Wlaschin)', kind: 'Free Comprehensive Guide', url: 'https://fsharpforfunandprofit.com/' },
        { name: 'Microsoft Official F# Language Reference', kind: 'Official Free Docs', url: 'https://learn.microsoft.com/en-us/dotnet/fsharp/' },
        { name: 'F# Cheatsheet & Style Guide', kind: 'Open-Source Reference', url: 'https://fsharp.org/learn/' }
      ]
    },
    scheme: {
      code: 'CS 345',
      track: 'Functional & Logic',
      hours: '30–40 hrs',
      prereq: 'Introductory programming',
      summary: 'Classic computer science through Scheme (SICP tradition): homoiconic S-expressions, lexical closures, proper tail recursion, hygienic macros (syntax-rules), streams, first-class continuations, and metacircular interpreters.',
      outcomes: [
        'Reason fluently with prefix S-expressions, cons pairs, and structural list recursion',
        'Use lexical closures, higher-order procedures, and proper tail calls to build abstractions',
        'Manipulate code as data with quote, quasiquote, and hygienic syntax-rules macros',
        'Build lazy infinite streams using delay and force',
        'Understand first-class continuations (call/cc) and how an eval/apply interpreter works'
      ],
      resources: [
        { name: 'Structure and Interpretation of Computer Programs (SICP)', kind: 'Free MIT Classic (CC BY-SA)', url: 'https://mitp-content-server.mit.edu/books/content/sectbyfn/books_pres_0/6515/sicp.zip/index.html' },
        { name: 'The Scheme Programming Language (4th Ed., R. Kent Dybvig)', kind: 'Free Online Book', url: 'https://www.scheme.com/tspl4/' },
        { name: 'R7RS-small Scheme Specification', kind: 'Official Standard PDF', url: 'https://small.r7rs.org/' }
      ]
    },
    commonlisp: {
      code: 'CS 346',
      track: 'Functional & Logic',
      hours: '35–45 hrs',
      prereq: 'Prior programming experience in any language',
      summary: 'ANSI Common Lisp as a programmable programming language: Lisp-2 namespaces, dynamic vs. lexical bindings, compile-time defmacro metaprogramming, CLOS multimethods, and the resumable Condition & Restart system.',
      outcomes: [
        'Write idiomatic ANSI Common Lisp with defun, let/let*, keyword arguments, and multiple values',
        'Understand Lisp-2 (function vs. value cells), funcall/apply, and lexical vs. special variables',
        'Design domain-specific syntax safely with defmacro, backquote, and gensym hygiene',
        'Architect extensible object systems with CLOS classes, generic functions, and :before/:after/:around methods',
        'Handle runtime errors without unwinding the stack using handler-bind and restart-case'
      ],
      resources: [
        { name: 'Practical Common Lisp (Peter Seibel)', kind: 'Free Online Book', url: 'https://gigamonkeys.com/book/' },
        { name: 'Common Lisp the Language, 2nd Ed. (Guy Steele)', kind: 'Free Classic Reference', url: 'https://www.cs.cmu.edu/Groups/AI/html/cltl/cltl2.html' },
        { name: 'Common Lisp HyperSpec (CLHS)', kind: 'Official ANSI Standard Reference', url: 'http://www.lispworks.com/documentation/HyperSpec/Front/' },
        { name: 'The Common Lisp Cookbook', kind: 'Open-Source Community Guide', url: 'https://lispcookbook.github.io/cl-cookbook/' }
      ]
    },
    clojure: {
      code: 'CS 347',
      track: 'Functional & Logic',
      hours: '30–40 hrs',
      prereq: 'Basic programming; JVM basics helpful but not required',
      summary: 'Modern hosted Lisp on the JVM: persistent immutable data structures, the uniform sequence abstraction, lazy pipelines, transducers, software transactional memory (STM), core.async, and seamless Java interop.',
      outcomes: [
        'Write idiomatic Clojure with immutable vectors, maps, sets, keywords, and destructuring',
        'Compose readable transformations using ->, ->>, lazy sequences, and transducers',
        'Manage identity and state safely with atoms, refs (STM), agents, and watches',
        'Extend polymorphism cleanly with protocols, records, and dispatch-based multimethods',
        'Write compile-time macros and interoperate directly with Java libraries'
      ],
      resources: [
        { name: 'Clojure for the Brave and True (Daniel Higginbotham)', kind: 'Free Online Book', url: 'https://www.braveclojure.com/' },
        { name: 'Official Clojure Guides & Reference', kind: 'Official Free Docs', url: 'https://clojure.org/guides/getting_started' },
        { name: 'ClojureDocs (Community Examples)', kind: 'Open-Source API Examples', url: 'https://clojuredocs.org/' }
      ]
    },
    prolog: {
      code: 'CS 348',
      track: 'Functional & Logic',
      hours: '28–36 hrs',
      prereq: 'Discrete logic (predicates, implication) helpful',
      summary: 'Declarative logic programming in Prolog: Horn clauses, Robinson unification, SLD resolution and backtracking, difference lists, cut and negation-as-failure, Definite Clause Grammars (DCGs), and constraint solving (CLPFD).',
      outcomes: [
        'Model knowledge bases and relational queries using facts, rules, and logical variables',
        'Trace unification, choice points, and depth-first backtracking across SLD search trees',
        'Write reversible list predicates, tail-recursive accumulators, and graph traversals',
        'Control search safely with green vs. red cuts (!) and understand negation-as-failure (\\+)',
        'Build parsers with Definite Clause Grammars (DCGs) and solve combinatorial puzzles with CLP(FD)'
      ],
      resources: [
        { name: 'Learn Prolog Now! (Blackburn, Bos & Striegnitz)', kind: 'Free University Textbook', url: 'http://www.learnprolognow.org/' },
        { name: 'The Power of Prolog (Markus Triska)', kind: 'Free Modern Prolog Book', url: 'https://www.metalevel.at/prolog' },
        { name: 'SWI-Prolog Official Manual', kind: 'Open-Source Reference', url: 'https://www.swi-prolog.org/pldoc/index.html' }
      ]
    }
  };

  const units = {
    haskell: [
      ['Foundations, Pure Functions & Currying', 'print; pure functions; currying & partial application; type signatures (::); guards & where', 'hs1 hs3 hs4 hs5 hs14', {
        overview: 'Haskell is a purely functional, statically typed language with Hindley-Milner type inference. Every function takes one argument and returns a function (currying), and pure functions always produce the same output for the same input with zero side effects.',
        syntax: 'add :: Int -> Int -> Int\nadd x y = x + y\nabsVal n | n < 0     = -n\n         | otherwise = n',
        pitfalls: 'Function application has the highest precedence: `f x + 1` means `(f x) + 1`, not `f (x + 1)`. Negative numbers often need parentheses like `f (-3)`.'
      }],
      ['Lists, Pattern Matching & Recursion', 'map; cons (:) and lists; pattern matching; list comprehensions; let..in; recursion & accumulators', 'hs2 hs6 hs7 hs8 hs15 hs16', {
        overview: 'Haskell lists are singly linked immutable chains built from `[]` (empty) and `(:)` (cons). Instead of loops, Haskell traverses lists with pattern matching (`x:xs`), structural recursion, and list comprehensions.',
        syntax: 'len :: [a] -> Int\nlen []     = 0\nlen (_:xs) = 1 + len xs\n[x*x | x <- [1..5], odd x]',
        pitfalls: 'Appending to the end of a list with `xs ++ [x]` is O(n). Prefer prepending with `x : xs` (O(1)) and reversing once if needed.'
      }],
      ['Higher-Order Functions, Folds & Composition', 'filter; lambdas; foldl\' vs foldr; composition (.) and ($); pipeline project', 'hs17 hs18 hs19 hs20 hsP1', {
        overview: 'Functions are first-class values. Most list loops collapse into `map`, `filter`, and folds (`foldr` for right-associative/lazy structures, strict `foldl\'` for numeric accumulation). Composition `(.)` and application `($)` eliminate nested parentheses.',
        syntax: 'process = sum . map (*2) . filter even\nresult = print $ process [1..10]',
        pitfalls: 'Lazy `foldl` builds a giant chain of unevaluated thunks and causes stack/heap overflows on large lists — always use strict `foldl\'` from `Data.List` for numeric sums.'
      }],
      ['Algebraic Data Types, Maybe & Either', 'Maybe; data declarations; records; Either error handling; newtype', 'hs9 hs10 hs21 hs22 hs23', {
        overview: 'Algebraic Data Types (ADTs) combine sum types (`A | B`) and product types (fields). `Maybe a` replaces `null`, `Either e a` carries typed error messages, and `newtype` creates zero-cost type wrappers.',
        syntax: 'data Shape = Circle Double | Rect Double Double\ndata User = User { userName :: String, userAge :: Int }\nnewtype Port = Port Int',
        pitfalls: 'Using partial functions like `head` or `fromJust` crashes on empty input. Always pattern match on `Nothing`/`Just` or `Left`/`Right`.'
      }],
      ['Typeclasses, Laziness & Functors', 'Eq/Ord/Show; infinite lazy lists; Functor fmap; custom instances; lazy stream project', 'hs11 hs12 hs13 hs24 hsP2', {
        overview: 'Typeclasses provide ad-hoc polymorphism (like interfaces with laws). Haskell\'s non-strict evaluation only computes values when demanded, allowing infinite lists like `[1..]`. `Functor` lifts functions into containers via `fmap` (`<$>`).',
        syntax: 'class Describable a where\n  describe :: a -> String\ntake 5 [1..]\nfmap (+1) (Just 4) -- Just 5',
        pitfalls: 'Evaluating `length [1..]` never terminates because `length` must walk the entire spine. Always bound infinite lists with `take` or `takeWhile`.'
      }],
      ['Applicatives, Monads, IO & Parsing', 'Applicative (<*>); Monad (>>=); do notation; IO isolation; monadic parser project', 'hs25 hs26 hs27 hs28 hsP3', {
        overview: 'Applicative (`<*>`) applies wrapped functions to wrapped values, while Monad (`>>=`) sequences computations where later steps depend on earlier results. `do` notation is clean syntactic sugar for `>>=`, and `IO` isolates side effects in the type system.',
        syntax: 'Just (+) <*> Just 2 <*> Just 3 -- Just 5\nsafeDiv a b = if b == 0 then Nothing else Just (a `div` b)\nmain = do\n  name <- getLine\n  putStrLn ("Hi " ++ name)',
        pitfalls: 'Inside `do`, `<-` unwraps a monadic value (`m a -> a`), whereas `let x = ...` binds a pure expression without `in`. Mixing them up is the #1 beginner Monad error.'
      }]
    ],
    ocaml: [
      ['Expressions, Let-Bindings & Types', 'print_int; let bindings; primitive types & float operators; if/else expressions; local let..in', 'oc1 oc2 oc4 oc5 oc6', {
        overview: 'OCaml is a strict, statically typed ML language with full Hindley-Milner type inference. Everything is an expression, values are immutable by default, and integer vs. floating-point arithmetic use distinct operators (`+` vs `+.`).',
        syntax: 'let x = 10 in\nlet area = 3.14 *. 2.0 *. 2.0 in\nif x > 5 then "big" else "small"',
        pitfalls: 'OCaml never implicitly converts `int` to `float`: writing `1 + 2.5` is a compile-time type error. Use `float_of_int` and `+.`, `-.`, `*.`, `/.`.'
      }],
      ['Functions, Recursion & Higher-Order Idioms', 'curried functions; let rec; pipe operator (|>); anonymous fun; recursive pipeline project', 'oc7 oc8 oc9 oc10 ocP1', {
        overview: 'Functions are curried values defined with `let f x y = ...`. Recursive functions MUST be marked `let rec`. The pipe operator `|>` feeds the left expression as the last argument to the right function.',
        syntax: 'let rec fact n = if n <= 1 then 1 else n * fact (n - 1)\n[1; 2; 3] |> List.map (fun x -> x * 2)',
        pitfalls: 'Forgetting `rec` in `let rec` causes OCaml to look for an earlier binding of the same name (or fail with "Unbound value").'
      }],
      ['Lists, Tuples & Pattern Matching', 'lists with semicolons; cons (::); tuples; match..with exhaustiveness; List.fold_left', 'oc3 oc11 oc12 oc13 oc14', {
        overview: 'OCaml lists use semicolons `[1; 2; 3]` (commas create tuples!). Pattern matching with `match ... with` is checked by the compiler for exhaustiveness and redundant branches.',
        syntax: 'let rec sum = function\n  | [] -> 0\n  | h :: t -> h + sum t',
        pitfalls: 'Writing `[1, 2, 3]` creates a 1-element list containing a 3-tuple `(1, 2, 3)` — NOT a list of three ints!'
      }],
      ['Records, Variants & Option/Result', 'records & with update; sum variants; Option & Result; polymorphic AST; evaluator project', 'oc15 oc16 oc17 oc18 ocP2', {
        overview: 'Records bundle named fields (updated immutably via `{ r with field = v }`), and variant types (`type t = A | B of int`) express tagged unions. `option` (`Some`/`None`) and `result` (`Ok`/`Error`) replace nulls and unchecked exceptions.',
        syntax: 'type expr = Int of int | Add of expr * expr\ntype user = { name : string; age : int }\nlet older u = { u with age = u.age + 1 }',
        pitfalls: 'Variant constructor names MUST start with an uppercase letter; type names and variables MUST start with a lowercase letter.'
      }],
      ['Modules, Signatures & Functors', 'struct modules; sig signatures; abstract types; functors (parameterized modules); open & local open', 'oc19 oc20 oc21 oc22 oc23', {
        overview: 'OCaml\'s module system is a language of its own: `struct` holds implementations, `sig` (or `.mli` files) defines interfaces and hides representation via abstract types, and functors are functions from modules to modules (e.g., `Set.Make`).',
        syntax: 'module type STACK = sig\n  type \'a t\n  val empty : \'a t\n  val push : \'a -> \'a t -> \'a t\nend',
        pitfalls: 'Global `open Module` can silently shadow standard names. Prefer local opens `Module.(expr)` or `let open Module in expr`.'
      }],
      ['Mutability, Imperative Escape Hatches & OCaml 5', 'ref cells (! and :=); mutable arrays; exceptions & try..with; OCaml 5 Domains & effects; stateful cache project', 'oc24 oc25 oc26 oc27 ocP3', {
        overview: 'OCaml is pragmatic: when performance or state demands it, you can use `ref` cells (`!r`, `r := v`), mutable record fields, and O(1) `array`s. OCaml 5 adds true multicore parallelism via `Domain.spawn` and algebraic effect handlers.',
        syntax: 'let count = ref 0 in\ncount := !count + 1;\nprint_int !count',
        pitfalls: 'In OCaml, `=` is structural equality and `:=` is reference assignment; `!r` dereferences a ref cell (NOT boolean negation, which is `not`).'
      }]
    ],
    fsharp: [
      ['Expressions, Immutability & Type Inference', 'printfn; immutable let; indentation scoping; scalar types & tuples; if/elif/else expressions', 'fs1 fs3 fs4 fs5 fs6', {
        overview: 'F# is a functional-first .NET language descended from OCaml. It uses clean indentation-sensitive syntax, Hindley-Milner type inference, and immutable `let` bindings by default.',
        syntax: 'let x = 10\nlet label = if x > 5 then "high" else "low"\nprintfn "%s: %d" label x',
        pitfalls: 'Tabs are forbidden in F# source files — always indent with spaces. Also `=` is equality comparison; mutable assignment uses `<-`.'
      }],
      ['Functions, Pipelines & Composition', 'pipe operator (|>); currying & partial application; forward composition (>>); recursive let rec; text pipeline project', 'fs2 fs7 fs8 fs9 fsP1', {
        overview: 'F# shines at left-to-right data pipelines. `|>` passes a value into a function, while `>>` composes two functions into a new function without naming the argument.',
        syntax: 'let double x = x * 2\nlet addOne x = x + 1\nlet f = double >> addOne\n5 |> f |> printfn "%d"',
        pitfalls: 'When piping into a multi-argument function, remember `|>` supplies the LAST parameter — matching how `List.map` and `List.filter` order their arguments.'
      }],
      ['Collections: Lists, Arrays & Sequences', 'immutable lists; cons (::) & @; arrays [| |]; lazy seq { }; list comprehensions & fold', 'fs10 fs11 fs12 fs13 fs14', {
        overview: 'F# provides three core collection types: immutable singly linked `list` (`[1; 2; 3]`), mutable contiguous .NET `array` (`[| 1; 2; 3 |]`), and lazy `seq` (`seq { 1 .. 100 }`, which is `IEnumerable<T>`).',
        syntax: 'let evens = [ for i in 1..10 do if i % 2 = 0 then yield i ]\nlet total = [1; 2; 3] |> List.fold (+) 0',
        pitfalls: 'Just like OCaml, `[1, 2, 3]` is a 1-element list of a tuple! Always use semicolons `[1; 2; 3]` or newlines.'
      }],
      ['Algebraic Types: Records, DUs & Pattern Matching', 'records & copy-and-update; discriminated unions; match with guards; active patterns; expression evaluator project', 'fs15 fs16 fs17 fs18 fsP2', {
        overview: 'Records model AND-data (product types) and Discriminated Unions (DUs) model OR-data (sum types). Exhaustive `match` expressions and Active Patterns (`(|Even|Odd|)`) turn domain rules into compiler-checked code.',
        syntax: 'type Shape = Circle of float | Rect of float * float\ntype User = { Name: string; Role: string }\nlet admin = { user with Role = "Admin" }',
        pitfalls: 'A single-case DU like `type Email = Email of string` prevents accidentally passing a raw `string` where a validated email is required.'
      }],
      ['Option, Result & Domain Modeling', 'Option (Some/None); Result (Ok/Error); Result.bind railway pattern; Units of Measure; immutability vs mutable', 'fs19 fs20 fs21 fs22 fs23', {
        overview: 'F# eliminates null-reference bugs with `Option<\'T>` and models recoverable failures with `Result<\'T, \'E>`. Units of Measure (`[<Measure>] type m`) catch unit mismatches like meters + seconds at compile time.',
        syntax: '[<Measure>] type km\n[<Measure>] type hr\nlet speed = 100.0<km> / 2.0<hr>',
        pitfalls: 'Calling `Option.get` on `None` throws an exception. Prefer `Option.map`, `Option.bind`, `Option.defaultValue`, or `match`.'
      }],
      ['Computation Expressions, Async & .NET Interop', 'computation expressions; async { } & let!; Async.Parallel; MailboxProcessor actors; .NET interop project', 'fs24 fs25 fs26 fs27 fsP3', {
        overview: 'Computation expressions (`seq {}`, `async {}`, `task {}`, custom builders) unify monadic workflows. `async { let! x = ... }` writes non-blocking I/O cleanly, and `MailboxProcessor` gives lock-free actor concurrency.',
        syntax: 'let fetch url = async {\n    do! Async.Sleep 100\n    return url\n}\nAsync.RunSynchronously (fetch "https://fsharp.org")',
        pitfalls: 'Inside `async { }`, `let` binds a synchronous value while `let!` awaits an `Async<\'T>` workflow; `return` wraps a plain value into `Async`.'
      }]
    ],
    scheme: [
      ['S-Expressions, Prefix Notation & Evaluation', 'prefix notation; lists are code; define; if & cond; boolean truthiness (#f vs everything else)', 'scheme1 scheme2 scheme4 scheme6 scheme9', {
        overview: 'Scheme is a minimalist Lisp dialect famous from MIT\'s SICP. Both code and data share the same parenthesized S-expression syntax `(operator arg1 arg2 ...)`, making the language remarkably uniform.',
        syntax: '(define (square x) (* x x))\n(cond ((< x 0) -1)\n      ((= x 0) 0)\n      (else 1))',
        pitfalls: 'In Scheme, ONLY `#f` is false! `0`, `""`, and the empty list `\'()` are all truthy.'
      }],
      ['Pairs, Lists & Structural Recursion', 'recursion instead of loops; cons/car/cdr; empty list & null?; list & append; recursive length project', 'scheme3 scheme5 scheme7 scheme10 schemeP1', {
        overview: 'Lists are chains of `cons` pairs ending in `\'()`. `car` extracts the first element, `cdr` extracts the rest, and `null?` tests for the empty list. Structural recursion walks a list by handling `null?` and recurring on `(cdr xs)`.',
        syntax: '(cons 1 (cons 2 \'())) ; => (1 2)\n(car \'(10 20 30))      ; => 10\n(cdr \'(10 20 30))      ; => (20 30)',
        pitfalls: 'Calling `(car \'())` or `(cdr \'())` is an error — always check `(null? xs)` before taking `car` or `cdr`.'
      }],
      ['Lexical Scope, Closures & Higher-Order Functions', 'lambda & map; let/let*/letrec; lexical closures; filter & fold; returning functions', 'scheme8 scheme11 scheme12 scheme13 scheme14', {
        overview: 'Scheme is lexically scoped and Lisp-1 (functions and variables share one namespace). A `lambda` captures its defining environment into a closure, enabling function factories, currying, and private state.',
        syntax: '(define (make-adder n)\n  (lambda (x) (+ x n)))\n(define add5 (make-adder 5))\n(add5 10) ; => 15',
        pitfalls: 'In `(let ((a 1) (b (+ a 1))) ...)`, `b` CANNOT see `a` because bindings evaluate in parallel. Use `let*` for sequential bindings and `letrec` for mutually recursive ones.'
      }],
      ['Tail Recursion, Accumulators & Named Let', 'proper tail calls; accumulator-passing style; named let loops; tree recursion vs iteration; tail-recursive reverse project', 'scheme15 scheme16 scheme17 scheme18 schemeP2', {
        overview: 'The Scheme standard REQUIRES proper tail-call optimization (TCO): a recursive call in tail position reuses the current stack frame and runs in O(1) space. Named `let` is Scheme\'s idiomatic loop construct.',
        syntax: '(let loop ((i 1) (acc 0))\n  (if (> i 5)\n      acc\n      (loop (+ i 1) (+ acc i))))',
        pitfalls: 'In `(+ 1 (len (cdr xs)))`, the recursive call is NOT in tail position because `+` still has to run after it returns. Pass an accumulator to make it tail-recursive.'
      }],
      ['Symbolic Data, Quoting & Hygienic Macros', 'quote (\') & symbols; quasiquote (`) & unquote (,); eq? vs equal?; syntax-rules hygienic macros; apply', 'scheme19 scheme20 scheme21 scheme22 scheme23', {
        overview: 'Because code is lists, quoting (`\'(a b c)`) prevents evaluation and turns code into data. Quasiquote (`` ` ``) with unquote (`,`) templates lists selectively. `define-syntax` with `syntax-rules` writes hygienic macros that never suffer variable capture.',
        syntax: '(define-syntax when\n  (syntax-rules ()\n    ((when test body ...)\n     (if test (begin body ...)))))',
        pitfalls: '`eq?` compares pointer identity (fast for symbols), whereas `equal?` compares structural equality of lists and strings.'
      }],
      ['Streams, Continuations & Metacircular Interpreters', 'delay & force streams; infinite streams; call/cc continuations; eval/apply metacircular core; mini-evaluator project', 'scheme24 scheme25 scheme26 scheme27 schemeP3', {
        overview: 'Scheme\'s minimal core lets you implement lazy infinite streams with `delay`/`force`, capture the "rest of the computation" as a first-class function via `call/cc`, and write a complete Scheme interpreter (`eval`/`apply`) in ~50 lines.',
        syntax: '(call/cc (lambda (exit)\n  (for-each (lambda (x)\n    (when (< x 0) (exit x)))\n    \'(1 2 -5 4)))) ; => -5',
        pitfalls: 'A naive stream without memoization recomputes earlier elements exponentially; `delay` in R5RS/R7RS memoizes its forced result automatically.'
      }]
    ],
    commonlisp: [
      ['S-Expressions, Evaluation & Variables', 'prefix calls; lists; defun & defparameter; nil/t truthiness; let & let*', 'cl1 cl2 cl4 cl5 cl6', {
        overview: 'ANSI Common Lisp is a multi-paradigm, compiled, interactive Lisp. `nil` represents both false AND the empty list `()`. `defparameter` defines dynamic special variables (earmuffed `*like-this*`), while `let` creates lexical bindings.',
        syntax: '(defun square (x) (* x x))\n(defparameter *port* 8080)\n(let* ((a 3) (b (* a 2))) (+ a b))',
        pitfalls: 'Unlike Scheme, `nil` and `\'()` are identical in Common Lisp, and `t` is canonical true.'
      }],
      ['Functions, Lisp-2 & Higher-Order Programming', 'Lisp-2 (#\' and funcall); apply & mapcar; &optional/&key/&rest; multiple-value-bind; higher-order pipeline project', 'cl7 cl8 cl9 cl10 clP1', {
        overview: 'Common Lisp is a Lisp-2: every symbol has separate value and function slots. Use `#\'fn` (function quote) to pass a function as a value, and `(funcall f x)` to invoke a function held in a variable.',
        syntax: '(defun greet (name &key (punct "!"))\n  (format nil "Hi ~a~a" name punct))\n(mapcar #\'1+ \'(1 2 3)) ; => (2 3 4)',
        pitfalls: 'Calling `(f x)` when `f` is a local parameter holding a function fails in Common Lisp — you MUST write `(funcall f x)`!'
      }],
      ['Cons Cells, Sequences, Hash Tables & LOOP', 'cons/car/cdr & dotted pairs; vectors & sequence API; hash tables (gethash); property & association lists; LOOP macro', 'cl11 cl12 cl13 cl14 cl15', {
        overview: 'Common Lisp provides rich built-in data structures: cons lists, O(1) vectors, generic sequence functions (`map`, `remove-if`, `find`, `reduce`), hash tables returning `(values val found-p)`, and the expressive `loop` DSL.',
        syntax: '(loop for x from 1 to 10\n      when (evenp x) sum x) ; => 30',
        pitfalls: '`gethash` returns `nil` both when a key is missing AND when its stored value is `nil` — inspect the second return value (`found-p`) with `multiple-value-bind`.'
      }],
      ['Macros, Quasiquote & Compile-Time Metaprogramming', 'macros basics; defmacro & macroexpand-1; backquote (`), comma (,), splice (,@); gensym hygiene; with-timing macro project', 'cl3 cl16 cl17 cl18 clP2', {
        overview: 'Common Lisp macros are full Lisp functions executed at compile time that transform code lists into new code lists. Backquote templates build output forms, and `(gensym)` generates unique symbols to prevent variable capture.',
        syntax: '(defmacro my-when (test &body body)\n  `(if ,test (progn ,@body)))',
        pitfalls: 'A macro that evaluates an argument form twice (e.g. `(defmacro sq (x) `(* ,x ,x))`) breaks when passed `(sq (incf i))`! Bind arguments once to a `gensym`.'
      }],
      ['CLOS: Classes, Generic Functions & Multimethods', 'defclass & slots; defgeneric & defmethod; multiple dispatch; :before/:after/:around qualifiers; inheritance & EQL specializers', 'cl19 cl20 cl21 cl22 cl23', {
        overview: 'The Common Lisp Object System (CLOS) separates data (`defclass`) from behavior (`defgeneric`/`defmethod`). Methods dispatch on ALL arguments (multiple dispatch) and compose declaratively with `:before`, `:after`, and `:around` qualifiers.',
        syntax: '(defclass point () ((x :initarg :x :accessor pt-x)))\n(defmethod describe-obj ((p point))\n  (format nil "x=~a" (pt-x p)))',
        pitfalls: 'Methods in CLOS do not live inside a class body — they belong to generic functions, making it easy to extend third-party classes without modifying them.'
      }],
      ['Conditions, Restarts, Packages & Performance', 'handler-case & error; restart-case & invoke-restart; packages & exports; type declarations & optimize; resilient parser project', 'cl24 cl25 cl26 cl27 clP3', {
        overview: 'Common Lisp\'s Condition System goes far beyond `try/catch`: low-level code offers named `restart`s, and high-level callers choose a recovery strategy via `handler-bind` BEFORE the stack unwinds.',
        syntax: '(handler-case (/ 10 0)\n  (division-by-zero () :infinity))',
        pitfalls: '`handler-case` unwinds the stack like Java/Python `try/catch`; to invoke a restart in place without losing stack context, use `handler-bind`.'
      }]
    ],
    clojure: [
      ['Forms, Immutability & Core Data Literals', 'println; immutable values; vectors/maps/sets/keywords; def & let; truthiness (nil & false only)', 'cj1 cj2 cj4 cj5 cj6', {
        overview: 'Clojure is a modern, functional Lisp hosted on the JVM. It emphasizes immutable values, concise literal syntax for vectors `[1 2]`, maps `{:a 1}`, sets `#{1 2}`, and keywords `:name` that double as lookup functions.',
        syntax: '(def user {:name "Ada" :role :admin})\n(:name user) ; => "Ada"\n(let [x 10 y 20] (+ x y))',
        pitfalls: 'In Clojure, `0`, `""`, `[]`, and `{}` are ALL truthy — only `false` and `nil` are falsy!'
      }],
      ['Functions, Destructuring & Threading Macros', 'defn & multi-arity; anonymous #() functions; sequential & map destructuring; -> and ->> threading; data pipeline project', 'cj7 cj8 cj9 cj10 cjP1', {
        overview: 'Functions support multiple arities and concise anonymous syntax `#(* % 2)`. Destructuring unpacks nested vectors and maps right in parameter lists. Thread-first (`->`) and thread-last (`->>`) eliminate deeply nested calls.',
        syntax: '(->> (range 1 11)\n     (filter even?)\n     (map #(* % %))\n     (reduce +))',
        pitfalls: 'Use `->` for map/object operations (`assoc`, `update`, `get`) where the target is the FIRST argument, and `->>` for sequence operations (`map`, `filter`, `reduce`) where the collection is LAST.'
      }],
      ['Sequence Abstraction & Lazy Pipelines', 'map and inc; filter & reduce; lazy-seq & take; for comprehensions; loop/recur tail recursion', 'cj3 cj11 cj12 cj13 cj14', {
        overview: 'All Clojure collections implement the `ISeq` abstraction (`first`, `rest`, `cons`), so `map`, `filter`, and `reduce` work identically on lists, vectors, sets, maps, and strings. Because the JVM lacks native TCO, Clojure uses explicit `recur`.',
        syntax: '(loop [n 5 acc 1]\n  (if (zero? n) acc (recur (dec n) (* acc n))))',
        pitfalls: 'Calling `recur` anywhere other than strict tail position is a compile-time error — guaranteeing constant stack space.'
      }],
      ['Persistent Data Structures & Transducers', 'assoc/dissoc/update; update-in nested maps; structural sharing; transducers (comp + transduce); log-aggregator project', 'cj15 cj16 cj17 cj18 cjP2', {
        overview: 'Clojure\'s persistent hash array mapped tries (HAMTs) share structure across versions in effectively O(1) time without copying whole collections. Transducers (`(comp (filter even?) (map inc))`) fuse pipelines without intermediate allocations.',
        syntax: '(update-in {:a {:b 1}} [:a :b] inc) ; => {:a {:b 2}}\n(transduce (comp (filter odd?) (map #(* % 10))) + [1 2 3 4])',
        pitfalls: 'Remember that `assoc` and `conj` never mutate in place — they return a NEW persistent value while leaving the old one intact.'
      }],
      ['State & Concurrency: Atoms, Refs, Agents & core.async', 'atoms (swap!/reset!); refs & dosync STM; agents & send; futures & promises; core.async channels', 'cj19 cj20 cj21 cj22 cj23', {
        overview: 'Clojure separates identity from immutable state. `atom` gives lock-free single-value updates (`swap!`), `ref` + `dosync` provides coordinated Software Transactional Memory (STM), and `core.async` brings Go-style CSP channels.',
        syntax: '(def counter (atom 0))\n(swap! counter inc)\n@counter ; => 1',
        pitfalls: 'Because `swap!` may retry its update function under contention, the function passed to `swap!` MUST be pure and free of side effects.'
      }],
      ['Protocols, Multimethods, Macros & JVM Interop', 'defprotocol & defrecord; defmulti/defmethod; defmacro & syntax-quote; Java interop (.method / Class.); DSL macro project', 'cj24 cj25 cj26 cj27 cjP3', {
        overview: 'Protocols give fast type-based polymorphism without the Expression Problem; multimethods dispatch on arbitrary functions. Clojure compiles to JVM bytecode and calls Java directly with `(.toUpperCase "hi")` and `(Math/sqrt 16)`.',
        syntax: '(defprotocol Greet (hello [this]))\n(defrecord Person [name]\n  Greet (hello [_] (str "Hi " name)))\n(.toUpperCase "clojure")',
        pitfalls: 'In Clojure macros, syntax-quote `` ` `` auto-qualifies symbols with their namespace and appends `#` (`x#`) for automatic gensyms — preventing accidental capture.'
      }]
    ],
    prolog: [
      ['Facts, Rules, Queries & Terms', 'facts; queries; rules (:-); atoms vs variables; conjunction (,) & disjunction (;)', 'prolog1 prolog2 prolog3 prolog4 prolog5', {
        overview: 'Prolog is a declarative logic language: you state facts and Horn-clause rules (`Head :- Body.`), then ask queries. Prolog searches for variable bindings that logically prove your query.',
        syntax: 'parent(alice, bob).\nparent(bob, carol).\ngrandparent(X, Z) :- parent(X, Y), parent(Y, Z).',
        pitfalls: 'Uppercase identifiers (like `Bob` or `X`) are VARIABLES; lowercase identifiers (`bob`) are ATOMS. Also every clause MUST end with a period `.`.'
      }],
      ['Unification, Backtracking & Search Trees', 'unification (=); backtracking; anonymous variable (_); compound terms & functors; bidirectional predicates', 'prolog6 prolog7 prolog9 prolog10 prolog11', {
        overview: 'Unification (`=`) is two-way pattern matching that finds the most general substitution making two terms identical. When a branch fails, Prolog automatically backtracks to the most recent choice point.',
        syntax: 'point(X, 4) = point(3, Y). % X = 3, Y = 4\nparent(alice, _).          % _ ignores the child name',
        pitfalls: '`=` performs structural unification, NOT arithmetic evaluation: `X = 2 + 3` binds `X` to the compound term `+(2, 3)`, not `5`!'
      }],
      ['Lists, Recursion & Accumulators', 'recursive relations; [H|T] list syntax; append/3 reversibility; tail-recursive accumulators; list membership project', 'prolog8 prolog12 prolog13 prolog14 prologP1', {
        overview: 'Prolog lists are linked `[Head | Tail]` terms ending in `[]`. A single pure predicate like `append/3` works forward (concatenating), backward (splitting), and relationally (finding prefixes/suffixes).',
        syntax: 'my_len([], 0).\nmy_len([_|T], N) :- my_len(T, N1), N is N1 + 1.',
        pitfalls: 'Left-recursive rules like `path(X, Y) :- path(X, Z), edge(Z, Y).` cause infinite recursion in Prolog\'s depth-first search. Put the base/step goal `edge(X, Z)` first!'
      }],
      ['Arithmetic, Cut & Negation as Failure', 'arithmetic (is); comparisons (=:= vs =); green & red cut (!); negation as failure (\\+); safe max predicate project', 'prolog15 prolog16 prolog17 prolog18 prologP2', {
        overview: 'Numeric evaluation requires `is` (`X is 2 + 3`) and numeric comparison uses `=:=`, `=\\=`, `<`, `>=`. The cut (`!`) prunes backtracking choice points, and `\\+ Goal` succeeds iff `Goal` cannot be proved.',
        syntax: 'max(X, Y, X) :- X >= Y, !.\nmax(_, Y, Y).',
        pitfalls: 'The right side of `is` must be fully instantiated (no unbound variables). Also `\\+ p(X)` with an unbound `X` can give unsound results if used before grounding `X`.'
      }],
      ['Higher-Order Predicates, Meta-Predicates & Graphs', 'findall/3; maplist/2-3; assertz/retract; cycle-safe graph DFS; relational database queries', 'prolog19 prolog20 prolog21 prolog22 prolog23', {
        overview: 'All-solutions predicates like `findall(Template, Goal, List)` collect every backtracking answer into a list. `maplist` applies predicates across lists, and visited-list tracking enables cycle-safe graph search.',
        syntax: 'findall(C, parent(alice, C), Children).\npath(A, B, Visited, [A,B]) :- edge(A, B), \\+ member(B, Visited).',
        pitfalls: 'When searching cyclic graphs, failing to track `Visited` nodes sends depth-first search into an infinite loop.'
      }],
      ['DCGs, Difference Lists & Constraint Logic Programming', 'difference lists O(1) append; DCG grammar rules (-->); DCG with arguments; CLP(FD) constraints (#=, all_distinct); DCG parser project', 'prolog24 prolog25 prolog26 prolog27 prologP3', {
        overview: 'Difference lists (`List - Tail`) append in O(1) time via unification. Definite Clause Grammars (`-->`) compile directly to difference lists for elegant parsing, and CLP(FD) (`#=`, `ins`, `all_distinct`, `label`) solves Sudoku, scheduling, and crypto puzzles declaratively.',
        syntax: 'sentence --> noun_phrase, verb_phrase.\n:- use_module(library(clpfd)).\nX in 1..9, Y in 1..9, X + Y #= 10, X #< Y.',
        pitfalls: 'Standard `is` fails when variables are unbound, whereas CLP(FD) `#=` propagates constraints in any direction before calling `label/1`.'
      }]
    ]
  };

  const lessons = [
    /* ==================== HASKELL (17 new + 14 existing = 31) ==================== */
    L('hs14', 'haskell', 1, 'Guards (|) & where clauses', 'Guards test boolean conditions cleanly without nested `if/else`, and `where` introduces local helper bindings scoped to the whole function.', {
      k: 'blank', code: 'grade :: Int -> String\ngrade n\n  | n >= 90   = "A"\n  | n >= 80   = "B"\n  | ___       = "C"', ans: [['otherwise', 'True']], hint: 'Catch-all guard keyword (an alias for True).'
    }),
    L('hs15', 'haskell', 1, 'Local bindings with let..in', '`let x = expr in body` is an expression that binds local names before evaluating `body`. Unlike `where`, `let..in` can appear anywhere an expression is expected.', {
      k: 'predict', code: 'let a = 3\n    b = a * 4\nin a + b', ans: ['15'], hint: 'a = 3, b = 12, so a + b = 15.'
    }),
    L('hs16', 'haskell', 2, 'Structural recursion & accumulators', 'Passing an accumulator parameter lets recursive functions build results in a single pass without deep deferred additions.', {
      k: 'predict', code: 'rev :: [a] -> [a] -> [a]\nrev [] acc     = acc\nrev (x:xs) acc = rev xs (x:acc)\nrev [1, 2, 3] []', ans: ['[3,2,1]', '[3, 2, 1]'], hint: 'Each head is prepended to acc.'
    }),
    L('hs17', 'haskell', 2, 'Filtering lists with filter', '`filter :: (a -> Bool) -> [a] -> [a]` keeps only elements for which the predicate returns `True`.', {
      k: 'predict', code: 'filter even [1, 2, 3, 4, 5, 6]', ans: ['[2,4,6]', '[2, 4, 6]'], hint: 'Keep only even numbers.'
    }),
    L('hs18', 'haskell', 2, 'Anonymous lambdas (\\x -> ...)', 'A backslash `\\` introduces an anonymous function (chosen because it looks like the Greek letter λ).', {
      k: 'blank', code: 'map (___x -> x * 3) [1, 2, 3]', ans: [['\\']], hint: 'Single character that starts a Haskell lambda.'
    }),
    L('hs19', 'haskell', 2, 'Folds: foldr vs strict foldl\'', '`foldr` associates to the right (working even on infinite lists), while strict `foldl\'` from `Data.List` accumulates left-to-right in constant space.', {
      k: 'predict', code: 'foldl (+) 10 [1, 2, 3]', ans: ['16'], hint: '((10 + 1) + 2) + 3.'
    }, { pitfall: 'In production Haskell, always prefer `foldl\'` over lazy `foldl` for sums and counts to avoid thunk space leaks.' }),
    L('hs20', 'haskell', 2, 'Function composition (.) and ($)', '`(f . g) x` equals `f (g x)`. The low-precedence application operator `($)` avoids wrapping the right side in parentheses.', {
      k: 'predict', code: '((+1) . (*2)) 5', ans: ['11'], hint: 'First (*2) gives 10, then (+1) gives 11.'
    }),
    L('hs21', 'haskell', 2, 'Record syntax', 'Record syntax names fields of a `data` type and automatically generates accessor functions and immutable update syntax `u { field = val }`.', {
      k: 'predict', code: 'data User = User { name :: String, score :: Int }\nu = User "Ada" 95\nscore u', ans: ['95'], hint: 'Field names act as getter functions.'
    }),
    L('hs22', 'haskell', 2, 'Either for typed error handling', 'Unlike `Maybe`, `Either e a` carries an error value in `Left e` or a success value in `Right a` ("right is right").', {
      k: 'choice', q: 'By convention in Haskell\'s `Either String Int`, which constructor holds the success result?', opts: ['Left', 'Right', 'Just', 'Ok'], a: 1
    }),
    L('hs23', 'haskell', 2, 'Zero-cost wrappers with newtype', '`newtype` wraps a single constructor with a single field. The compiler erases the wrapper at runtime, giving type safety with zero overhead.', {
      k: 'blank', code: '___ UserId = UserId Int deriving (Eq, Show)', ans: [['newtype']], hint: 'Keyword for a zero-overhead single-field type wrapper.'
    }),
    L('hs24', 'haskell', 3, 'Custom typeclass instances', 'Writing `instance Class Type where ...` lets your custom data types work with polymorphic functions across the entire standard library.', {
      k: 'blank', code: 'data Light = Red | Green\n___ Eq Light where\n  Red == Red     = True\n  Green == Green = True\n  _ == _         = False', ans: [['instance']], hint: 'Keyword that implements a typeclass for a type.'
    }),
    P('hsP2', 'haskell', 3, 'Project: Infinite Fibonacci stream', 'Use Haskell\'s laziness and `zipWith` to define the infinite Fibonacci sequence in one self-referential line.', {
      k: 'predict', code: 'fibs :: [Integer]\nfibs = 0 : 1 : zipWith (+) fibs (tail fibs)\ntake 6 fibs', ans: ['[0,1,1,2,3,5]', '[0, 1, 1, 2, 3, 5]'], hint: 'First 6 Fibonacci numbers starting at 0.'
    }, { deep: 'Because lists are lazy, `fibs` only computes each element when `take 6` demands it, caching previous elements in memory (O(n) time).' }),
    L('hs25', 'haskell', 3, 'Applicative functors (<$> and <*>)', 'Applicative lifts multi-argument functions over wrapped values: `pure f <*> x <*> y`, commonly written `f <$> x <*> y`.', {
      k: 'predict', code: '(+) <$> Just 4 <*> Just 6', ans: ['Just 10'], hint: 'Applies (+) inside Maybe.'
    }),
    L('hs26', 'haskell', 3, 'Monad bind (>>=)', '`(>>=) :: Monad m => m a -> (a -> m b) -> m b` chains computations where the next step returns a wrapped value and can short-circuit (e.g. `Nothing`).', {
      k: 'predict', code: 'safeHalf n = if even n then Just (n `div` 2) else Nothing\nJust 12 >>= safeHalf >>= safeHalf', ans: ['Just 3'], hint: '12 -> 6 -> 3.'
    }),
    L('hs27', 'haskell', 3, 'do notation desugaring', '`do` notation is pure syntactic sugar for `(>>=)` and `(>>)`. Every `x <- action` line binds the unwrapped result for the lines below.', {
      k: 'fix', code: 'addMaybe :: Maybe Int -> Maybe Int -> Maybe Int\naddMaybe mx my = do\n  x = mx\n  y <- my\n  return (x + y)', line: 3, ans: ['x <- mx', '  x <- mx'], hint: 'Use <- (not =) to unwrap a Maybe inside a do block.'
    }),
    L('hs28', 'haskell', 3, 'Pure core, IO shell', '`IO a` is a description of an effectful action, not the value `a` itself. Pure functions cannot secretly perform `IO`, making side effects visible in type signatures.', {
      k: 'choice', q: 'What is the type of `getLine` in Haskell?', opts: ['String', 'Maybe String', 'IO String', 'Either IO String'], a: 2
    }),
    P('hsP3', 'haskell', 3, 'Project: Safe monadic config lookup', 'Chain dictionary lookups inside `Maybe` using `do` notation so any missing key cleanly short-circuits to `Nothing`.', {
      k: 'blank', code: 'getHostPort :: [(String, String)] -> Maybe String\ngetHostPort cfg = do\n  h ___ lookup "host" cfg\n  p <- lookup "port" cfg\n  ___ (h ++ ":" ++ p)', ans: [['<-'], ['return', 'pure']], hint: 'Bind with <-, then wrap the result with return or pure.'
    }),

    /* ==================== OCAML (27 new + 3 existing = 30) ==================== */
    L('oc4', 'ocaml', 1, 'Strict float vs int arithmetic', 'OCaml never silently coerces integers to floats. Float arithmetic uses dotted operators: `+.`, `-.`, `*.`, `/.`.', {
      k: 'fix', code: 'let area r =\n  3.14 * r * r', line: 2, ans: ['3.14 *. r *. r', '  3.14 *. r *. r'], hint: 'Use *. for floating-point multiplication.'
    }),
    L('oc5', 'ocaml', 1, 'if/then/else is an expression', 'Because `if/then/else` returns a value, both branches must have the exact same type and `else` is required whenever the result is not `unit`.', {
      k: 'predict', code: 'let n = 7 in\nprint_string (if n mod 2 = 0 then "even" else "odd")', ans: ['odd'], hint: '7 mod 2 is 1.'
    }),
    L('oc6', 'ocaml', 1, 'Local scope with let..in', '`let x = 5 in expr` binds `x` only inside `expr`. Shadowing a name creates a new binding without mutating the old one.', {
      k: 'predict', code: 'let x = 4 in\nlet y = x * 3 in\nprint_int (x + y)', ans: ['16'], hint: '4 + 12.'
    }),
    L('oc7', 'ocaml', 1, 'Curried functions', 'Every multi-argument OCaml function is curried by default, so supplying fewer arguments returns a specialized function.', {
      k: 'predict', code: 'let add x y = x + y\nlet add10 = add 10\nlet () = print_int (add10 5)', ans: ['15'], hint: 'add10 5 evaluates add 10 5.'
    }),
    L('oc8', 'ocaml', 1, 'Recursive functions (let rec)', 'OCaml requires the explicit `rec` keyword for a function to call itself.', {
      k: 'blank', code: 'let ___ fact n =\n  if n <= 1 then 1 else n * fact (n - 1)', ans: [['rec']], hint: 'Three-letter keyword enabling recursion.'
    }),
    L('oc9', 'ocaml', 2, 'The pipe operator (|>)', '`x |> f` means `f x`, letting you read transformations left-to-right instead of inside-out.', {
      k: 'predict', code: 'let double x = x * 2\nlet inc x = x + 1\nlet () = 4 |> double |> inc |> print_int', ans: ['9'], hint: '4 -> 8 -> 9.'
    }),
    L('oc10', 'ocaml', 2, 'Anonymous functions (fun ->)', '`fun x -> x + 1` creates an inline lambda, ideal for passing to `List.map` or `List.filter`.', {
      k: 'blank', code: 'List.map (___ x -> x * 2) [1; 2; 3]', ans: [['fun']], hint: 'Keyword for an anonymous function in OCaml.'
    }),
    P('ocP1', 'ocaml', 2, 'Project: Tail-recursive sum pipeline', 'Write a tail-recursive helper with an accumulator so summing millions of numbers uses O(1) stack space.', {
      k: 'predict', code: 'let sum_to n =\n  let rec aux i acc =\n    if i > n then acc else aux (i + 1) (acc + i)\n  in aux 1 0\nlet () = print_int (sum_to 5)', ans: ['15'], hint: '1 + 2 + 3 + 4 + 5.'
    }),
    L('oc11', 'ocaml', 2, 'Cons (::) and list construction', '`h :: t` prepends element `h` to list `t` in O(1) time without copying `t`.', {
      k: 'predict', code: 'let xs = 1 :: 2 :: [3]\nlet () = print_int (List.length xs)', ans: ['3'], hint: 'The list is [1; 2; 3].'
    }),
    L('oc12', 'ocaml', 2, 'Tuples vs Lists', 'Tuples `(1, "ok")` have fixed length and can hold mixed types; lists `[1; 2; 3]` have arbitrary length and must be homogeneous.', {
      k: 'choice', q: 'What is the type of `[1, 2, 3]` in OCaml?', opts: ['int list', '(int * int * int) list', 'int * int * int', 'Syntax error'], a: 1
    }, { pitfall: 'Commas build tuples; semicolons separate list elements!' }),
    L('oc13', 'ocaml', 2, 'Exhaustive pattern matching', '`match expr with` checks every case at compile time and warns if any constructor or list shape is missed.', {
      k: 'blank', code: 'let head_or_zero xs =\n  ___ xs with\n  | [] -> 0\n  | h :: _ -> h', ans: [['match']], hint: 'Keyword to pattern-match an expression.'
    }),
    L('oc14', 'ocaml', 2, 'Folding with List.fold_left', '`List.fold_left f init xs` threads an accumulator across every element of `xs` in tail-recursive O(1) stack space.', {
      k: 'predict', code: 'let total = List.fold_left (+) 0 [10; 20; 30]\nlet () = print_int total', ans: ['60'], hint: '0 + 10 + 20 + 30.'
    }),
    L('oc15', 'ocaml', 2, 'Records & functional update (with)', 'Records are immutable by default. `{ r with field = new_val }` creates a new record copying all other fields.', {
      k: 'predict', code: 'type pt = { x : int; y : int }\nlet p1 = { x = 2; y = 5 }\nlet p2 = { p1 with x = 9 }\nlet () = print_int (p2.x + p2.y)', ans: ['14'], hint: '9 + 5.'
    }),
    L('oc16', 'ocaml', 2, 'Algebraic variant types', 'Variants define closed sets of tagged constructors, each optionally carrying typed payloads.', {
      k: 'blank', code: '___ shape =\n  | Circle of float\n  | Rect of float * float', ans: [['type']], hint: 'Keyword to define a new type.'
    }),
    L('oc17', 'ocaml', 2, 'Option & Result types', '`option` (`Some v | None`) eliminates null pointers, and `result` (`Ok v | Error e`) makes error paths explicit in the type signature.', {
      k: 'predict', code: 'let safe_div a b = if b = 0 then None else Some (a / b)\nlet () = match safe_div 10 2 with\n  | Some v -> print_int v\n  | None -> print_int (-1)', ans: ['5'], hint: '10 / 2 is Some 5.'
    }),
    L('oc18', 'ocaml', 3, 'Recursive AST types', 'OCaml was built for compilers and theorem provers: recursive variants express abstract syntax trees cleanly.', {
      k: 'predict', code: 'type expr = Num of int | Add of expr * expr\nlet rec eval = function\n  | Num n -> n\n  | Add (a, b) -> eval a + eval b\nlet () = print_int (eval (Add (Num 3, Num 4)))', ans: ['7'], hint: '3 + 4.'
    }),
    P('ocP2', 'ocaml', 3, 'Project: Safe expression evaluator', 'Extend an AST evaluator with `Div` returning `int option` so division by zero never crashes.', {
      k: 'blank', code: 'let safe_div a b =\n  if b = 0 then ___ else Some (a / b)', ans: [['None']], hint: 'The empty option constructor.'
    }),
    L('oc19', 'ocaml', 2, 'Modules (struct .. end)', 'Modules group related types and functions into a namespace with zero runtime overhead.', {
      k: 'predict', code: 'module Math =\n  struct\n    let sq x = x * x\n  end\nlet () = print_int (Math.sq 6)', ans: ['36'], hint: '6 * 6.'
    }),
    L('oc20', 'ocaml', 3, 'Module signatures (sig .. end)', 'A `module type` (signature) specifies the public interface of a module, hiding helper functions and internal details.', {
      k: 'blank', code: 'module type COUNTER = ___\n  val start : int\n  val next : int -> int\nend', ans: [['sig']], hint: 'Keyword that starts a module signature.'
    }),
    L('oc21', 'ocaml', 3, 'Abstract types & encapsulation', 'Exposing `type t` in a signature without its definition prevents callers from constructing invalid values directly.', {
      k: 'choice', q: 'If a `.mli` file declares `type t` without `= int`, what can outside modules do?', opts: ['Only manipulate values of type t through the module\'s public functions', 'Add t values directly with (+)', 'Cast t freely to string', 'Nothing — type t is a compile error'], a: 0
    }),
    L('oc22', 'ocaml', 3, 'Functors (parameterized modules)', 'A functor takes a module as input and produces a new module as output — e.g., `Set.Make(Int)` creates an integer set module.', {
      k: 'choice', q: 'In OCaml, what is a functor (such as `Map.Make(String)`)?', opts: ['A function from modules to modules', 'A typeclass like Haskell\'s Functor', 'A C++ function object', 'A runtime reflection hook'], a: 0
    }),
    L('oc23', 'ocaml', 3, 'Local opens', '`Module.(expr)` opens a module only for a single expression, avoiding namespace pollution.', {
      k: 'predict', code: 'module M = struct let k = 7 end\nlet () = print_int M.(k * 2)', ans: ['14'], hint: 'k is 7 inside M.(...).'
    }),
    L('oc24', 'ocaml', 2, 'Mutable references (ref, !, :=)', '`let r = ref 0` allocates a mutable cell. Read it with `!r` and update it with `r := new_val`.', {
      k: 'predict', code: 'let c = ref 10 in\nc := !c + 5;\nprint_int !c', ans: ['15'], hint: '10 + 5.'
    }),
    L('oc25', 'ocaml', 2, 'Mutable arrays [| ... |]', 'Arrays offer O(1) indexed access `arr.(i)` and in-place mutation `arr.(i) <- v`.', {
      k: 'predict', code: 'let a = [| 10; 20; 30 |] in\na.(1) <- 99;\nprint_int a.(1)', ans: ['99'], hint: 'Index 1 was updated to 99.'
    }),
    L('oc26', 'ocaml', 3, 'Exceptions & try..with', 'OCaml supports fast exceptions (`raise Not_found`) caught by pattern matching in `try ... with`.', {
      k: 'blank', code: '___ List.assoc "k" []\nwith Not_found -> 0', ans: [['try']], hint: 'Keyword that begins an exception handler.'
    }),
    L('oc27', 'ocaml', 3, 'OCaml 5 Multicore Domains & Effects', 'OCaml 5 removed the global runtime lock, adding `Domain.spawn` for true parallel threads and algebraic effect handlers for user-defined control flow (like async I/O).', {
      k: 'choice', q: 'What major capability did OCaml 5 introduce to the runtime?', opts: ['Shared-memory multicore parallelism (Domains) and algebraic effect handlers', 'Dynamic typing by default', 'Removal of pattern matching', 'Replacing garbage collection with manual free()'], a: 0
    }),
    P('ocP3', 'ocaml', 3, 'Project: Memoized cache with Hashtbl', 'Combine a pure function with a hidden `Hashtbl` inside a closure to cache expensive computations.', {
      k: 'blank', code: 'let memo f =\n  let tbl = Hashtbl.create 16 in\n  fun x ->\n    ___ Hashtbl.find_opt tbl x with\n    | Some v -> v\n    | None -> let v = f x in Hashtbl.add tbl x v; v', ans: [['match']], hint: 'Pattern match the option returned by find_opt.'
    }),

    /* ==================== F# (27 new + 3 existing = 30) ==================== */
    L('fs4', 'fsharp', 1, 'Indentation-sensitive scoping', 'F# uses indentation (spaces, never tabs) instead of curly braces to delimit function bodies and blocks.', {
      k: 'predict', code: 'let add x y =\n    let sum = x + y\n    sum * 2\nprintfn "%d" (add 3 4)', ans: ['14'], hint: '(3 + 4) * 2.'
    }),
    L('fs5', 'fsharp', 1, 'Tuples & pattern unpacking', 'Tuples group values with commas `(1, "ok")` and unpack directly in `let (a, b) = pair`.', {
      k: 'predict', code: 'let pair = (10, 25)\nlet (a, b) = pair\nprintfn "%d" (b - a)', ans: ['15'], hint: '25 - 10.'
    }),
    L('fs6', 'fsharp', 1, 'if / elif / else expressions', '`if` is an expression that returns a value; every branch must return the same type.', {
      k: 'blank', code: 'let sign n =\n    if n > 0 then 1\n    ___ n < 0 then -1\n    else 0', ans: [['elif']], hint: 'F# keyword for else-if.'
    }),
    L('fs7', 'fsharp', 1, 'Currying & partial application', 'Supplying the first argument to a multi-parameter F# function creates a reusable specialized function.', {
      k: 'predict', code: 'let mul a b = a * b\nlet triple = mul 3\nprintfn "%d" (triple 7)', ans: ['21'], hint: '3 * 7.'
    }),
    L('fs8', 'fsharp', 2, 'Forward function composition (>>)', '`(f >> g) x` runs `f x` first, then passes the result to `g` — building pipelines without naming the input parameter.', {
      k: 'predict', code: 'let inc x = x + 1\nlet sq x = x * x\nlet f = inc >> sq\nprintfn "%d" (f 4)', ans: ['25'], hint: '(4 + 1)^2 = 25.'
    }),
    L('fs9', 'fsharp', 2, 'Recursive functions (let rec)', 'Like OCaml, F# requires `let rec` for self-recursive functions.', {
      k: 'blank', code: 'let ___ fib n =\n    if n <= 1 then n else fib (n - 1) + fib (n - 2)', ans: [['rec']], hint: 'Keyword that enables recursion.'
    }),
    P('fsP1', 'fsharp', 2, 'Project: Pipeline data cleaner', 'Chain `List.filter`, `List.map`, and `List.sum` with `|>` to compute a clean aggregate.', {
      k: 'predict', code: '[1; 2; 3; 4; 5]\n|> List.filter (fun x -> x > 2)\n|> List.map (fun x -> x * 10)\n|> List.sum\n|> printfn "%d"', ans: ['120'], hint: '(3 + 4 + 5) * 10 = 120.'
    }),
    L('fs10', 'fsharp', 2, 'Immutable lists & ranges', '`[1 .. 5]` builds `[1; 2; 3; 4; 5]`, and `::` prepends an item in O(1) time.', {
      k: 'predict', code: 'let xs = 0 :: [1; 2; 3]\nprintfn "%d" xs.Length', ans: ['4'], hint: '0 prepended to a 3-element list.'
    }),
    L('fs11', 'fsharp', 2, 'Arrays [| ... |]', 'F# arrays map directly to contiguous .NET arrays with fast O(1) indexing `arr.[i]` (or `arr[i]` in F# 6+).', {
      k: 'predict', code: 'let arr = [| 5; 10; 15 |]\nprintfn "%d" arr[2]', ans: ['15'], hint: 'Zero-indexed element 2.'
    }),
    L('fs12', 'fsharp', 2, 'Lazy sequences (seq { })', '`seq` wraps .NET `IEnumerable<\'T>` and computes elements on demand, supporting even infinite streams.', {
      k: 'predict', code: 'let s = seq { for i in 1..1000 -> i * i }\ns |> Seq.take 3 |> Seq.sum |> printfn "%d"', ans: ['14'], hint: '1 + 4 + 9 = 14.'
    }),
    L('fs13', 'fsharp', 2, 'List comprehensions', '`[ for x in xs do if cond then yield expr ]` builds transformed lists declaratively.', {
      k: 'predict', code: 'let evens = [ for i in 1..6 do if i % 2 = 0 then yield i ]\nprintfn "%d" (List.sum evens)', ans: ['12'], hint: '2 + 4 + 6.'
    }),
    L('fs14', 'fsharp', 2, 'Folding collections (List.fold)', '`List.fold folder state list` reduces a list into any summary value.', {
      k: 'blank', code: 'let prod = [2; 3; 4] |> List.___ (fun acc x -> acc * x) 1', ans: [['fold']], hint: 'Higher-order reduction function.'
    }),
    L('fs15', 'fsharp', 2, 'Records & copy-and-update', 'Records compare by structural equality automatically and update immutably with `{ r with Field = val }`.', {
      k: 'predict', code: 'type Config = { Host: string; Port: int }\nlet c1 = { Host = "localhost"; Port = 80 }\nlet c2 = { c1 with Port = 443 }\nprintfn "%d" c2.Port', ans: ['443'], hint: 'Port was updated to 443.'
    }),
    L('fs16', 'fsharp', 2, 'Discriminated Unions (DUs)', 'Discriminated unions represent a fixed set of tagged cases, making illegal domain states impossible to construct.', {
      k: 'blank', code: '___ Payment =\n    | Cash\n    | Card of number: string', ans: [['type']], hint: 'Keyword to declare a discriminated union.'
    }),
    L('fs17', 'fsharp', 2, 'Pattern matching with when guards', 'Adding `when condition` to a `match` branch refines patterns cleanly.', {
      k: 'predict', code: 'let classify n =\n    match n with\n    | x when x < 0 -> "neg"\n    | 0 -> "zero"\n    | _ -> "pos"\nprintfn "%s" (classify (-3))', ans: ['neg'], hint: '-3 < 0.'
    }),
    L('fs18', 'fsharp', 3, 'Active Patterns', 'Active patterns `let (|Even|Odd|) n = ...` let you define custom named partitions that plug directly into `match` expressions.', {
      k: 'predict', code: 'let (|Even|Odd|) n = if n % 2 = 0 then Even else Odd\nmatch 8 with\n| Even -> printfn "E"\n| Odd  -> printfn "O"', ans: ['E'], hint: '8 is even.'
    }),
    P('fsP2', 'fsharp', 3, 'Project: Domain-safe AST evaluator', 'Model arithmetic expressions as a discriminated union and evaluate them with exhaustive pattern matching.', {
      k: 'predict', code: 'type Expr = Val of int | Mul of Expr * Expr\nlet rec eval = function\n    | Val n -> n\n    | Mul (a, b) -> eval a * eval b\nprintfn "%d" (eval (Mul (Val 6, Val 7)))', ans: ['42'], hint: '6 * 7.'
    }),
    L('fs19', 'fsharp', 2, 'Option: Some and None', 'F# types cannot be `null` by default. Optional values use `Some x` or `None` with helpers like `Option.defaultValue`.', {
      k: 'predict', code: 'let x: int option = None\nprintfn "%d" (Option.defaultValue 99 x)', ans: ['99'], hint: 'None falls back to 99.'
    }),
    L('fs20', 'fsharp', 2, 'Result<\'T, \'E> for error handling', '`Result` carries either `Ok value` or `Error msg`, letting you handle expected failures without throwing exceptions.', {
      k: 'blank', code: 'let parseAge n =\n    if n >= 0 then ___ n else Error "negative"', ans: [['Ok']], hint: 'Success constructor of Result.'
    }),
    L('fs21', 'fsharp', 3, 'Railway-Oriented Programming (Result.bind)', '`Result.bind` chains fallible steps: if an earlier step returned `Error`, later steps are automatically bypassed.', {
      k: 'choice', q: 'In Railway-Oriented Programming, what happens when `Result.bind f (Error "bad")` runs?', opts: ['f is skipped and Error "bad" propagates unchanged', 'f is called with "bad"', 'An exception is thrown', 'It returns Ok ()'], a: 0
    }),
    L('fs22', 'fsharp', 3, 'Units of Measure', 'F# checks physical units (`<m>`, `<s>`, `<kg>`) at compile time with zero runtime cost — preventing Mars-orbiter unit bugs.', {
      k: 'choice', q: 'What happens if you write `10.0<m> + 5.0<s>` in F#?', opts: ['Compile-time type error because <m> and <s> do not match', 'Returns 15.0<m>', 'Converts seconds to meters', 'Runtime exception'], a: 0
    }),
    L('fs23', 'fsharp', 2, 'Controlled mutability (mutable & <-)', 'When local mutation is needed, mark a binding `let mutable` and assign with `<-`.', {
      k: 'fix', code: 'let mutable count = 0\ncount = count + 1\nprintfn "%d" count', line: 2, ans: ['count <- count + 1'], hint: 'Use <- (not =) to assign to a mutable variable in F#.'
    }),
    L('fs24', 'fsharp', 3, 'Computation expressions', 'Computation expressions (`seq {}`, `async {}`, `task {}`) provide uniform syntax (`let!`, `return`) for monadic workflows.', {
      k: 'choice', q: 'Inside an `async { ... }` block, what does `let! x = work` do?', opts: ['Asynchronously awaits `work` and binds its unwrapped result to `x`', 'Declares a mutable variable', 'Negates boolean `x`', 'Blocks the OS thread with a spinlock'], a: 0
    }),
    L('fs25', 'fsharp', 3, 'Async workflows & Async.Parallel', '`Async.Parallel` runs a sequence of `async` workflows concurrently on the .NET thread pool and collects all results.', {
      k: 'blank', code: 'let job n = async { ___ n * 2 }\nlet res = [job 3; job 4] |> Async.Parallel |> Async.RunSynchronously', ans: [['return']], hint: 'Keyword to return a value from an async block.'
    }),
    L('fs26', 'fsharp', 3, 'Actor concurrency with MailboxProcessor', '`MailboxProcessor` implements an in-process message-passing actor that processes messages sequentially with no shared-memory locks.', {
      k: 'choice', q: 'Why does `MailboxProcessor` avoid race conditions without explicit locks?', opts: ['Its receive loop processes one queued message at a time', 'It disables multithreading globally', 'It stores state in SQLite', 'It copies the entire .NET heap'], a: 0
    }),
    L('fs27', 'fsharp', 3, '.NET interoperability', 'F# can directly call any C# / .NET library class, method, or `Task<T>` with full type safety.', {
      k: 'predict', code: 'open System\nlet s = "fsharp".ToUpper()\nprintfn "%s" s', ans: ['FSHARP'], hint: 'Calls .NET String.ToUpper().'
    }),
    P('fsP3', 'fsharp', 3, 'Project: Async workflow pipeline', 'Build a non-blocking async workflow that doubles an input and runs synchronously at the program boundary.', {
      k: 'predict', code: 'let compute x = async {\n    return x * x\n}\ncompute 9 |> Async.RunSynchronously |> printfn "%d"', ans: ['81'], hint: '9 * 9.'
    }),

    /* ==================== SCHEME (21 new + 9 existing = 30) ==================== */
    L('scheme9', 'scheme', 1, 'Truthiness: only #f is false', 'In Scheme, `#f` is the ONLY falsy value. `0`, `""`, and the empty list `\'()` all evaluate as true in `if` and `cond`.', {
      k: 'predict', code: '(if 0 "yes" "no")', ans: ['"yes"', 'yes'], hint: '0 is truthy in Scheme!'
    }),
    L('scheme10', 'scheme', 1, 'Building and joining lists (list & append)', '`(list 1 2 3)` builds a proper list, while `(append \'(1 2) \'(3 4))` concatenates two lists into `(1 2 3 4)`.', {
      k: 'predict', code: '(append \'(1 2) \'(3 4))', ans: ['(1 2 3 4)'], hint: 'Joins the two lists.'
    }),
    L('scheme11', 'scheme', 2, 'Local bindings: let vs let*', '`let` evaluates all right-hand sides in parallel before binding; `let*` evaluates them sequentially so later bindings can reference earlier ones.', {
      k: 'predict', code: '(let* ((a 4)\n       (b (* a 3)))\n  (+ a b))', ans: ['16'], hint: 'a = 4, b = 12, sum = 16.'
    }),
    L('scheme12', 'scheme', 2, 'Lexical closures', 'A `lambda` captures the bindings in its surrounding lexical environment, allowing functions to manufacture customized functions.', {
      k: 'predict', code: '(define (make-mul k)\n  (lambda (x) (* k x)))\n(define triple (make-mul 3))\n(triple 7)', ans: ['21'], hint: 'k is captured as 3; 3 * 7 = 21.'
    }),
    L('scheme13', 'scheme', 2, 'filter & fold-left', 'Higher-order list combinators abstract common recursion patterns: `filter` selects matching elements and `fold-left` reduces a list with an accumulator.', {
      k: 'predict', code: '(filter even? \'(1 2 3 4 5 6))', ans: ['(2 4 6)'], hint: 'Keeps only even numbers.'
    }),
    L('scheme14', 'scheme', 2, 'Lisp-1: functions as ordinary values', 'Scheme is a Lisp-1: variables and functions share one namespace, so you can pass `+` directly or call a function stored in a parameter with `(f x)`.', {
      k: 'predict', code: '(define (apply-twice f x) (f (f x)))\n(apply-twice (lambda (n) (+ n 3)) 10)', ans: ['16'], hint: '10 -> 13 -> 16.'
    }),
    L('scheme15', 'scheme', 2, 'Proper tail calls (TCO)', 'The Scheme standard guarantees that a function call in tail position reuses the current stack frame, so tail recursion runs in O(1) memory — just like a loop.', {
      k: 'choice', q: 'Why does `(define (len xs) (if (null? xs) 0 (+ 1 (len (cdr xs)))))` NOT run in constant stack space?', opts: ['Because `null?` allocates memory', 'Because `(+ 1 ...)` still waits for the recursive call to return', 'Because Scheme lacks recursion', 'Because `cdr` copies the list'], a: 1
    }),
    L('scheme16', 'scheme', 2, 'Accumulator-passing style', 'Moving the pending work into an accumulator parameter puts the recursive call in strict tail position.', {
      k: 'predict', code: '(define (sum-iter xs acc)\n  (if (null? xs)\n      acc\n      (sum-iter (cdr xs) (+ acc (car xs)))))\n(sum-iter \'(2 4 6) 0)', ans: ['12'], hint: '0 + 2 + 4 + 6.'
    }),
    L('scheme17', 'scheme', 2, 'Named let loops', '`(let loop ((i 1) (acc 0)) ...)` defines and immediately invokes a local tail-recursive procedure — Scheme\'s idiomatic loop.', {
      k: 'blank', code: '(___ loop ((n 4) (acc 1))\n  (if (= n 0)\n      acc\n      (loop (- n 1) (* acc n))))', ans: [['let']], hint: 'Three-letter binding form that supports a loop name.'
    }),
    L('scheme18', 'scheme', 2, 'Tree recursion vs linear iteration', 'Naive Fibonacci calls itself twice per step (exponential O(2^n)), whereas an iterative accumulator tracking `(a b)` computes `fib(n)` in O(n) time and O(1) space.', {
      k: 'predict', code: '(let fib ((n 6) (a 0) (b 1))\n  (if (= n 0) a (fib (- n 1) b (+ a b))))', ans: ['8'], hint: '0, 1, 1, 2, 3, 5, 8.'
    }),
    P('schemeP2', 'scheme', 2, 'Project: Tail-recursive list reverse', 'Reverse a list in O(n) time and O(1) stack space by consing each `car` onto an accumulator.', {
      k: 'blank', code: '(define (rev xs)\n  (let loop ((rest xs) (acc \'()))\n    (if (null? rest)\n        acc\n        (loop (cdr rest) (___ (car rest) acc)))))', ans: [['cons']], hint: 'Pair constructor that prepends an item to acc.'
    }),
    L('scheme19', 'scheme', 2, 'Quote (\') and symbolic data', 'Quoting `\'(+ 1 2)` prevents evaluation and yields the literal 3-element list `(+ 1 2)` whose `car` is the symbol `+`.', {
      k: 'predict', code: '(car \'(+ 1 2))', ans: ['+'], hint: 'The first element of the quoted list is the symbol +.'
    }),
    L('scheme20', 'scheme', 3, 'Quasiquote (`) and unquote (,)', 'Backquote (`` ` ``) quotes a template list while `,expr` evaluates `expr` inside it and `,@list` splices elements inline.', {
      k: 'predict', code: '(let ((x 5))\n  `(a ,x ,(* x 2)))', ans: ['(a 5 10)'], hint: 'x becomes 5 and (* x 2) becomes 10.'
    }),
    L('scheme21', 'scheme', 2, 'Equality: eq? vs equal?', '`eq?` checks pointer/symbol identity (O(1)), `=` compares numbers, and `equal?` compares nested lists and strings structurally.', {
      k: 'choice', q: 'Which predicate reliably tests whether two freshly built lists `\'(1 2)` and `(list 1 2)` have identical contents?', opts: ['=', 'eq?', 'equal?', 'null?'], a: 2
    }),
    L('scheme22', 'scheme', 3, 'Hygienic macros (syntax-rules)', '`define-syntax` with `syntax-rules` transforms syntax by pattern matching while automatically renaming macro-introduced identifiers so they never clash with caller variables.', {
      k: 'blank', code: '(define-syntax my-when\n  (___ ()\n    ((my-when test body ...)\n     (if test (begin body ...)))))', ans: [['syntax-rules']], hint: 'Pattern-based hygienic macro transformer keyword.'
    }),
    L('scheme23', 'scheme', 3, 'Dynamic invocation with apply', '`(apply proc arg-list)` calls `proc` with the elements of `arg-list` unpacked as individual arguments.', {
      k: 'predict', code: '(apply + \'(10 20 30))', ans: ['60'], hint: 'Equivalent to (+ 10 20 30).'
    }),
    L('scheme24', 'scheme', 3, 'Delayed evaluation: delay & force', '`(delay expr)` wraps an expression in a promise without running it yet; `(force p)` evaluates it once and memoizes the result.', {
      k: 'predict', code: '(define p (delay (+ 20 22)))\n(force p)', ans: ['42'], hint: 'Forcing the promise evaluates (+ 20 22).'
    }),
    L('scheme25', 'scheme', 3, 'Infinite streams (SICP)', 'A stream is a pair `(cons head (delay tail))` whose tail is only computed on demand — letting you represent all primes or integers lazily.', {
      k: 'choice', q: 'Why must `cons-stream` be a macro (special form) instead of a regular function in Scheme?', opts: ['Scheme functions evaluate all arguments eagerly, which would cause infinite recursion on the tail', 'Functions cannot return pairs', 'Macros run faster than car', 'Streams only work with strings'], a: 0
    }),
    L('scheme26', 'scheme', 3, 'First-class continuations (call/cc)', '`call/cc` captures the entire remaining computation as a callable function `k`. Calling `(k val)` immediately jumps out to the `call/cc` site with `val`.', {
      k: 'predict', code: '(+ 10 (call/cc (lambda (exit) (+ 1 (exit 5)))))', ans: ['15'], hint: '(exit 5) aborts (+ 1 ...) and returns 5 to (+ 10 ...).'
    }),
    L('scheme27', 'scheme', 3, 'The Metacircular Evaluator (eval & apply)', 'In SICP Chapter 4, a complete Scheme interpreter boils down to two mutually recursive functions: `eval` (analyzes expressions in an environment) and `apply` (invokes procedures on evaluated arguments).', {
      k: 'choice', q: 'In a metacircular Lisp evaluator, what are the two mutually recursive core procedures?', opts: ['car and cdr', 'eval and apply', 'delay and force', 'read and write'], a: 1
    }),
    P('schemeP3', 'scheme', 3, 'Project: Mini arithmetic eval', 'Write the core dispatch of a tiny S-expression evaluator that handles numbers and `(+ a b)` forms.', {
      k: 'blank', code: '(define (mini-eval exp)\n  (cond ((number? exp) exp)\n        ((eq? (___ exp) \'+)\n         (+ (mini-eval (cadr exp)) (mini-eval (caddr exp))))))', ans: [['car']], hint: 'Extracts the operator symbol at the head of the list.'
    }),

    /* ==================== COMMON LISP (27 new + 3 existing = 30) ==================== */
    L('cl4', 'commonlisp', 1, 'Defining functions (defun) & specials (defparameter)', '`defun` defines a named function; `defparameter` defines a dynamic global variable written with earmuffs like `*limit*`.', {
      k: 'predict', code: '(defun double (x) (* x 2))\n(double 9)', ans: ['18'], hint: '9 * 2.'
    }),
    L('cl5', 'commonlisp', 1, 'Truthiness: nil and t', 'In Common Lisp, `nil` is BOTH boolean false AND the empty list `()`. Everything else (including `0` and `""`) is true, with `t` as canonical true.', {
      k: 'choice', q: 'In Common Lisp, what does `(equal nil \'())` evaluate to?', opts: ['NIL', 'T', '0', 'An error'], a: 1
    }),
    L('cl6', 'commonlisp', 1, 'Lexical binding with let & let*', '`let` binds local variables in parallel; `let*` binds them sequentially so each binding can use earlier ones.', {
      k: 'predict', code: '(let* ((x 5)\n       (y (+ x 3)))\n  (* x y))', ans: ['40'], hint: 'x = 5, y = 8, 5 * 8 = 40.'
    }),
    L('cl7', 'commonlisp', 2, 'Lisp-2: #\' (function) and funcall', 'Common Lisp keeps separate namespaces for values and functions. Pass a function with `#\'name` and invoke a function variable with `(funcall fn arg)`.', {
      k: 'fix', code: '(defun run-twice (fn x)\n  (fn (fn x)))', line: 2, ans: ['(funcall fn (funcall fn x))', '  (funcall fn (funcall fn x))'], hint: 'In a Lisp-2, invoke a function variable with funcall.'
    }, { pitfall: 'Forgetting `funcall` when calling a function held in a parameter is the most classic Scheme-to-Common-Lisp mistake.' }),
    L('cl8', 'commonlisp', 2, 'mapcar and apply', '`(mapcar fn list)` applies `fn` to every element and returns a new list; `(apply fn list)` unpacks a list as arguments.', {
      k: 'predict', code: '(mapcar #\'1+ \'(10 20 30))', ans: ['(11 21 31)'], hint: '1+ adds 1 to each element.'
    }),
    L('cl9', 'commonlisp', 2, 'Lambda lists: &optional, &key, &rest', 'Common Lisp functions support rich parameter lists with optional defaults, named keyword arguments, and variadic `&rest` lists.', {
      k: 'predict', code: '(defun power (x &key (exp 2)) (expt x exp))\n(power 3 :exp 3)', ans: ['27'], hint: '3^3 = 27.'
    }),
    L('cl10', 'commonlisp', 2, 'Multiple return values', 'Functions can return multiple values via `(values a b)` without allocating a list or tuple, unpacked with `multiple-value-bind`.', {
      k: 'predict', code: '(multiple-value-bind (q r) (floor 17 5)\n  (+ q r))', ans: ['5'], hint: '17 / 5 gives quotient 3 and remainder 2; 3 + 2 = 5.'
    }),
    P('clP1', 'commonlisp', 2, 'Project: Higher-order filter & reduce', 'Combine `remove-if-not` and `reduce` to sum only the even numbers in a list.', {
      k: 'predict', code: '(reduce #\'+ (remove-if-not #\'evenp \'(1 2 3 4 5 6)))', ans: ['12'], hint: '2 + 4 + 6.'
    }),
    L('cl11', 'commonlisp', 2, 'Cons cells & dotted pairs', '`cons` allocates a 2-slot cell `(car . cdr)`. A proper list ends in `nil`; a dotted pair `(cons 1 2)` prints as `(1 . 2)`.', {
      k: 'predict', code: '(cdr (cons \'a \'b))', ans: ['B', 'b'], hint: 'The second slot of (A . B).'
    }),
    L('cl12', 'commonlisp', 2, 'Vectors & generic sequence functions', 'Vectors `#(10 20 30)` provide O(1) random access via `aref`, and share generic sequence functions like `length`, `elt`, `subseq`, and `reverse`.', {
      k: 'predict', code: '(aref #(10 20 30) 1)', ans: ['20'], hint: 'Zero-indexed element 1.'
    }),
    L('cl13', 'commonlisp', 2, 'Hash tables & gethash', '`(make-hash-table :test #\'equal)` creates a hash map supporting string keys; `(gethash key tbl)` returns both the value and a `found-p` boolean.', {
      k: 'blank', code: '(let ((ht (make-hash-table)))\n  (setf (___ :score ht) 99)\n  (gethash :score ht))', ans: [['gethash']], hint: 'Hash-table lookup form used as a setf place.'
    }),
    L('cl14', 'commonlisp', 2, 'Plists and Alists', 'Property lists `(:a 1 :b 2)` are queried with `getf`, while association lists `((:a . 1) (:b . 2))` are queried with `assoc`.', {
      k: 'predict', code: '(getf \'(:host "localhost" :port 8080) :port)', ans: ['8080'], hint: 'Looks up :port in the property list.'
    }),
    L('cl15', 'commonlisp', 2, 'The LOOP macro DSL', 'Common Lisp\'s `loop` macro compiles readable iteration clauses (`for`, `when`, `collect`, `sum`) directly into fast native machine loops.', {
      k: 'predict', code: '(loop for i from 1 to 5 sum i)', ans: ['15'], hint: '1 + 2 + 3 + 4 + 5.'
    }),
    L('cl16', 'commonlisp', 3, 'Writing macros with defmacro', '`defmacro` receives its arguments UNEVALUATED as Lisp data and returns a new code form to be compiled.', {
      k: 'blank', code: '(___ my-unless (test &body body)\n  `(if (not ,test) (progn ,@body)))', ans: [['defmacro']], hint: 'Form that defines a compile-time macro.'
    }),
    L('cl17', 'commonlisp', 3, 'Backquote (`), comma (,), and splice (,@)', 'In a backquoted template, `,x` inserts `x`\'s value as one item, while `,@xs` splices a list\'s elements directly into the enclosing list.', {
      k: 'predict', code: '(let ((xs \'(2 3)))\n  `(1 ,@xs 4))', ans: ['(1 2 3 4)'], hint: ',@ splices 2 and 3 into the list.'
    }),
    L('cl18', 'commonlisp', 3, 'Macro hygiene with gensym', 'Because `defmacro` is unhygienic by default, bind macro-internal variables to `(gensym)` so they can never collide with caller variables or double-evaluate arguments.', {
      k: 'choice', q: 'Why do Common Lisp macros call `(gensym)` when introducing temporary local variables?', opts: ['To generate a guaranteed-unique uninterned symbol that prevents variable capture', 'To allocate memory on the stack', 'To make symbols lowercase', 'To disable garbage collection'], a: 0
    }),
    P('clP2', 'commonlisp', 3, 'Project: Hygienic once-only square macro', 'Avoid double evaluation of `(square (incf x))` by binding the argument once to a `gensym` inside a `defmacro`.', {
      k: 'blank', code: '(defmacro square (x)\n  (let ((g (___)))\n    `(let ((,g ,x)) (* ,g ,g))))', ans: [['gensym']], hint: 'Function that creates a unique uninterned symbol.'
    }),
    L('cl19', 'commonlisp', 2, 'CLOS: defclass & slots', 'The Common Lisp Object System defines classes with `defclass`, where each slot can specify `:initarg`, `:initform`, and `:accessor`.', {
      k: 'blank', code: '(___ user ()\n  ((name :initarg :name :accessor user-name)))', ans: [['defclass']], hint: 'CLOS form for defining a class.'
    }),
    L('cl20', 'commonlisp', 3, 'Generic functions & defmethod', 'In CLOS, methods belong to generic functions (`defgeneric` / `defmethod`), not inside class bodies — enabling clean separation of data and behavior.', {
      k: 'predict', code: '(defmethod area ((r number)) (* r r))\n(area 5)', ans: ['25'], hint: 'Dispatches on number and computes 5 * 5.'
    }),
    L('cl21', 'commonlisp', 3, 'Multiple dispatch (multimethods)', 'CLOS dispatches on the runtime types of ALL specialized arguments, solving binary operations like `collide(asteroid, ship)` without visitor-pattern boilerplate.', {
      k: 'choice', q: 'What distinguishes CLOS multimethods from single-dispatch OOP methods in Java or Python?', opts: ['CLOS selects methods based on the classes of all specialized arguments, not just the first receiver', 'CLOS classes cannot have fields', 'CLOS methods cannot be overloaded', 'CLOS only works on integers'], a: 0
    }),
    L('cl22', 'commonlisp', 3, 'Method qualifiers: :before, :after, :around', 'Auxiliary methods run automatically before, after, or wrapping (`call-next-method`) the primary method — built-in aspect-oriented composition.', {
      k: 'choice', q: 'Inside an `:around` method in CLOS, which function invokes the next most specific method?', opts: ['super()', 'call-next-method', 'invoke-restart', 'funcall-next'], a: 1
    }),
    L('cl23', 'commonlisp', 3, 'EQL specializers', 'A CLOS method can specialize on a specific value like `(op (eql :add))`, giving extensible dispatch on keywords or symbols.', {
      k: 'predict', code: '(defmethod calc ((op (eql :add)) a b) (+ a b))\n(calc :add 7 8)', ans: ['15'], hint: 'Matches the :add eql specializer.'
    }),
    L('cl24', 'commonlisp', 3, 'Conditions & handler-case', '`handler-case` catches signaled conditions by type, similar to `try/catch` in other languages.', {
      k: 'predict', code: '(handler-case (/ 10 0)\n  (division-by-zero () -1))', ans: ['-1'], hint: 'Catches division-by-zero and returns -1.'
    }),
    L('cl25', 'commonlisp', 3, 'Restarts & handler-bind', 'Unlike exceptions in Java/Python, `handler-bind` runs BEFORE the stack unwinds and can invoke a low-level `restart-case` strategy to resume execution in place.', {
      k: 'choice', q: 'What makes Common Lisp\'s Condition/Restart system more powerful than standard `try/catch`?', opts: ['High-level callers can choose a recovery restart without unwinding the call stack', 'It ignores all runtime errors', 'It only runs at compile time', 'It replaces the garbage collector'], a: 0
    }),
    L('cl26', 'commonlisp', 3, 'Packages & symbol namespaces', '`defpackage` isolates symbol tables into modules and explicitly lists `:export`ed public symbols (`pkg:sym`).', {
      k: 'blank', code: '(___ :my-app\n  (:use :cl)\n  (:export #:main))', ans: [['defpackage']], hint: 'Form that declares a Common Lisp package.'
    }),
    L('cl27', 'commonlisp', 3, 'Compiler declarations & (optimize (speed 3))', 'Native compilers like SBCL compile Common Lisp to fast machine code; optional `(declare (type fixnum x) (optimize (speed 3)))` unlocks C-like tight loops.', {
      k: 'choice', q: 'What is the purpose of `(declare (type fixnum n))` inside a hot Common Lisp function?', opts: ['Gives the native compiler type information to emit unboxed machine instructions', 'Converts n into a string', 'Exports n from the package', 'Turns off recursion'], a: 0
    }),
    P('clP3', 'commonlisp', 3, 'Project: Resilient parser with restart-case', 'Offer a `:use-value` restart when parsing a malformed number so callers can recover cleanly.', {
      k: 'blank', code: '(defun parse-or-recover (s)\n  (___ (parse-integer s)\n    (use-value (v) v)))', ans: [['restart-case']], hint: 'Form that establishes named recovery restarts around an expression.'
    }),

    /* ==================== CLOJURE (27 new + 3 existing = 30) ==================== */
    L('cj4', 'clojure', 1, 'Core literals: vectors, maps, sets & keywords', 'Clojure has first-class immutable literals: vectors `[1 2]`, maps `{:a 1}`, sets `#{1 2}`, and keywords `:a` that act as lookup functions.', {
      k: 'predict', code: '(:role {:name "Ada" :role :admin})', ans: [':admin'], hint: 'Keywords can look themselves up in a map.'
    }),
    L('cj5', 'clojure', 1, 'def and local let bindings', '`def` creates a namespace Var; `let [x 1 y 2]` binds local immutable names inside a vector (commas are whitespace in Clojure).', {
      k: 'predict', code: '(let [a 6 b 7]\n  (* a b))', ans: ['42'], hint: '6 * 7.'
    }),
    L('cj6', 'clojure', 1, 'Truthiness: only false and nil are falsy', 'Every value except `false` and `nil` is truthy — including `0`, `""`, and empty collections `[]`.', {
      k: 'predict', code: '(if [] "truthy" "falsy")', ans: ['"truthy"', 'truthy'], hint: 'An empty vector [] is truthy in Clojure.'
    }),
    L('cj7', 'clojure', 1, 'defn & multi-arity functions', '`defn` defines named functions and can overload on argument count cleanly.', {
      k: 'predict', code: '(defn greet\n  ([name] (greet "Hi" name))\n  ([prefix name] (str prefix " " name)))\n(greet "Cy")', ans: ['"Hi Cy"', 'Hi Cy'], hint: '1-arity delegates to 2-arity with "Hi".'
    }),
    L('cj8', 'clojure', 2, 'Short anonymous functions #(...)', '`#(* % 2)` is shorthand for `(fn [x] (* x 2))`. Multi-arg shorthands use `%1`, `%2`, etc.', {
      k: 'predict', code: '(map #(* % 10) [1 2 3])', ans: ['(10 20 30)'], hint: 'Multiplies each element by 10.'
    }),
    L('cj9', 'clojure', 2, 'Vector & map destructuring', 'Destructuring unpacks nested data right inside `let` or function parameter lists: `{:keys [x y]}` binds `x` and `y` from a map.', {
      k: 'predict', code: '(let [{:keys [w h]} {:w 4 :h 5}]\n  (* w h))', ans: ['20'], hint: 'w = 4, h = 5.'
    }),
    L('cj10', 'clojure', 2, 'Threading macros: -> and ->>', '`->` threads a value as the FIRST argument through each form (ideal for maps); `->>` threads as the LAST argument (ideal for sequences).', {
      k: 'predict', code: '(->> [1 2 3 4]\n     (filter even?)\n     (map inc)\n     (reduce +))', ans: ['8'], hint: 'Evens [2 4] -> inc [3 5] -> sum 8.'
    }),
    P('cjP1', 'clojure', 2, 'Project: Thread-first user profile update', 'Use `->` with `assoc` and `update` to transform an immutable map cleanly.', {
      k: 'blank', code: '(___ {:name "Ada" :score 10}\n     (update :score + 5)\n     (assoc :rank :gold))', ans: [['->']], hint: 'Thread-first macro for map transformations.'
    }),
    L('cj11', 'clojure', 2, 'filter and reduce', '`filter` keeps items matching a predicate, and `reduce` folds any sequence into a single value.', {
      k: 'predict', code: '(reduce + 10 [1 2 3])', ans: ['16'], hint: '10 + 1 + 2 + 3.'
    }),
    L('cj12', 'clojure', 2, 'Lazy sequences & infinite ranges', '`(range)` produces an infinite lazy sequence of integers; `(take n ...)` realizes only the elements needed.', {
      k: 'predict', code: '(take 4 (filter odd? (range)))', ans: ['(1 3 5 7)'], hint: 'First 4 odd numbers.'
    }),
    L('cj13', 'clojure', 2, 'for list comprehensions', '`for` builds lazy sequences from one or more bindings with `:when` filters and `:let` helpers.', {
      k: 'predict', code: '(for [x [1 2 3] :when (odd? x)] (* x x))', ans: ['(1 9)'], hint: 'Squares of 1 and 3.'
    }),
    L('cj14', 'clojure', 2, 'Tail recursion with loop / recur', 'Because the JVM does not provide automatic tail-call optimization, Clojure uses explicit `recur` to jump back to `loop` or `defn` in O(1) stack space.', {
      k: 'blank', code: '(loop [n 4 acc 1]\n  (if (zero? n)\n    acc\n    (___ (dec n) (* acc n))))', ans: [['recur']], hint: 'Explicit tail-recursion jump form.'
    }),
    L('cj15', 'clojure', 2, 'Persistent map ops: assoc, dissoc, update', '`assoc` returns a new map with a key set, `dissoc` removes a key, and `update` applies a function to an existing key\'s value.', {
      k: 'predict', code: '(:n (update {:n 5} :n inc))', ans: ['6'], hint: 'inc increments 5 to 6.'
    }),
    L('cj16', 'clojure', 2, 'Nested updates: get-in, assoc-in, update-in', 'Path-based functions navigate arbitrarily deep immutable maps using a vector of keys like `[:user :stats :xp]`.', {
      k: 'predict', code: '(get-in (assoc-in {:a {:b 1}} [:a :b] 9) [:a :b])', ans: ['9'], hint: 'Updates nested :b to 9.'
    }),
    L('cj17', 'clojure', 3, 'Structural sharing in persistent collections', 'Clojure\'s persistent vectors and maps use 32-way hash array mapped tries (HAMTs), sharing almost all internal tree nodes between old and new versions.', {
      k: 'choice', q: 'How do Clojure\'s persistent data structures stay fast without mutating in place?', opts: ['They share unchanged tree nodes between old and new versions (structural sharing)', 'They copy the entire array on every write', 'They store everything in SQLite', 'They mutate in place secretly'], a: 0
    }),
    L('cj18', 'clojure', 3, 'Transducers (comp + transduce)', 'Calling `(filter even?)` or `(map inc)` with NO collection returns a transducer — a composable transformation that runs in a single pass with zero intermediate sequences.', {
      k: 'predict', code: '(transduce (comp (filter odd?) (map #(* % 2))) + [1 2 3 4])', ans: ['8'], hint: 'Odds 1, 3 -> doubled 2, 6 -> sum 8.'
    }),
    P('cjP2', 'clojure', 3, 'Project: Zero-allocation transducer pipeline', 'Compose a `filter` and `map` transducer with `comp` and execute it with `transduce`.', {
      k: 'blank', code: '(def xf (___ (filter pos?) (map inc)))\n(transduce xf + [-2 1 3])', ans: [['comp']], hint: 'Function composition operator.'
    }),
    L('cj19', 'clojure', 2, 'Atoms: swap! and @deref', 'An `atom` holds a single mutable reference to an immutable value. `(swap! a fn)` updates it atomically via compare-and-swap (CAS), and `@a` reads it.', {
      k: 'predict', code: '(def c (atom 10))\n(swap! c + 5)\n@c', ans: ['15'], hint: '10 + 5.'
    }),
    L('cj20', 'clojure', 3, 'Refs & Software Transactional Memory (dosync)', 'When multiple values must change together atomically (like transferring bank funds), `ref` + `dosync` + `alter` provide ACID-like in-memory transactions with no deadlocks.', {
      k: 'blank', code: '(def a (ref 100))\n(def b (ref 50))\n(___\n  (alter a - 20)\n  (alter b + 20))', ans: [['dosync']], hint: 'Macro that runs a coordinated STM transaction.'
    }),
    L('cj21', 'clojure', 3, 'Agents & asynchronous send', 'An `agent` updates its state asynchronously on a thread pool via `send` (CPU-bound) or `send-off` (I/O-bound), serializing actions per agent.', {
      k: 'choice', q: 'Which Clojure reference type is designed for independent, asynchronous state updates?', opts: ['atom', 'ref', 'agent', 'volatile!'], a: 2
    }),
    L('cj22', 'clojure', 3, 'Futures and Promises', '`(future expr)` runs `expr` immediately on another thread; `(promise)` creates a write-once value delivered with `deliver` and read with `@p`.', {
      k: 'predict', code: '(let [p (promise)]\n  (deliver p 42)\n  @p)', ans: ['42'], hint: 'Dereferencing a delivered promise returns 42.'
    }),
    L('cj23', 'clojure', 3, 'CSP concurrency with core.async', '`clojure.core.async` brings Go-style channels (`chan`, `>!`, `<!`, `go` blocks), decoupling concurrent producers and consumers without shared mutable state.', {
      k: 'choice', q: 'What concurrency model does `clojure.core.async` implement?', opts: ['Communicating Sequential Processes (CSP) with channels and go blocks', 'Manual pthread mutexes', 'Single-threaded callbacks only', 'Hardware interrupts'], a: 0
    }),
    L('cj24', 'clojure', 3, 'Protocols & Records', '`defprotocol` defines a high-speed polymorphic interface; `defrecord` creates a typed map-like JVM class that implements protocols without wrapper overhead.', {
      k: 'blank', code: '(___ Printable\n  (to-text [this]))', ans: [['defprotocol']], hint: 'Form that declares a Clojure protocol.'
    }),
    L('cj25', 'clojure', 3, 'Multimethods (defmulti / defmethod)', '`defmulti` dispatches on ANY function of its arguments (not just class type), enabling open, value-based polymorphism.', {
      k: 'predict', code: '(defmulti area :shape)\n(defmethod area :square [{:keys [s]}] (* s s))\n(area {:shape :square :s 6})', ans: ['36'], hint: 'Dispatches on :shape -> :square, computes 6 * 6.'
    }),
    L('cj26', 'clojure', 3, 'Macros & syntax-quote (`)', 'Clojure macros transform code at compile time; syntax-quote `` ` `` auto-qualifies symbols and `x#` generates automatic gensyms.', {
      k: 'choice', q: 'Inside a Clojure syntax-quoted macro `` ` ``, what does appending `#` to a symbol like `res#` do?', opts: ['Creates an auto-gensym unique to that syntax-quote to avoid variable capture', 'Comments out the rest of the line', 'Forces JVM reflection', 'Converts the symbol to a keyword'], a: 0
    }),
    L('cj27', 'clojure', 3, 'JVM Interop (.method and Class/static)', 'Clojure calls Java methods directly with `(.method obj args)` and static methods with `(Class/method args)` with zero bridge layer.', {
      k: 'predict', code: '(.toUpperCase "jvm")', ans: ['"JVM"', 'JVM'], hint: 'Calls Java String.toUpperCase().'
    }),
    P('cjP3', 'clojure', 3, 'Project: Compile-time infix macro', 'Write a tiny `defmacro` that rewrites `(infix (3 + 4))` into `(+ 3 4)` at compile time.', {
      k: 'blank', code: '(___ infix [[a op b]]\n  (list op a b))', ans: [['defmacro']], hint: 'Form that defines a compile-time macro.'
    }),

    /* ==================== PROLOG (21 new + 9 existing = 30) ==================== */
    L('prolog9', 'prolog', 1, 'The anonymous variable (_)', '`_` matches any term without binding a named variable. Multiple `_` in the same clause are independent and do NOT have to match the same value.', {
      k: 'choice', q: 'In `pair(_, _) = pair(1, 2).`, does unification succeed?', opts: ['No, because 1 and 2 differ', 'Yes, because each _ is a separate anonymous variable', 'Only if 1 and 2 are atoms', 'Syntax error'], a: 1
    }),
    L('prolog10', 'prolog', 2, 'Compound terms & functors', 'Structured data in Prolog is built from compound terms like `date(2026, 11, 29)` with functor `date` and arity `3` (`date/3`).', {
      k: 'predict', code: '?- point(X, 9) = point(4, Y).', ans: ['X = 4, Y = 9', 'X=4, Y=9'], hint: 'Unification matches arguments position by position.'
    }),
    L('prolog11', 'prolog', 2, 'Bidirectional relational queries', 'Because Prolog predicates express relations rather than one-way functions, the same predicate can often compute outputs from inputs OR inputs from outputs.', {
      k: 'choice', q: 'If `parent(alice, bob).` is in the database, what does `?- parent(X, bob).` find?', opts: ['X = alice', 'false', 'bob = alice', 'Syntax error'], a: 0
    }),
    L('prolog12', 'prolog', 2, 'Head and Tail list pattern [H|T]', '`[H|T]` splits a non-empty list into its first element `H` and remaining list `T`. `[1, 2, 3]` unifies with `[H|T]` giving `H = 1, T = [2, 3]`.', {
      k: 'predict', code: '?- [H|T] = [10, 20, 30].', ans: ['H = 10, T = [20, 30]', 'H = 10, T = [20,30]'], hint: 'H is 10, T is the remaining list.'
    }),
    L('prolog13', 'prolog', 2, 'Reversible append/3', '`append(L1, L2, L3)` not only joins `L1` and `L2` — calling `append(X, [3], [1, 2, 3])` solves backward for `X = [1, 2]`!', {
      k: 'predict', code: '?- append(X, [3, 4], [1, 2, 3, 4]).', ans: ['X = [1, 2]', 'X = [1,2]'], hint: 'What prefix followed by [3, 4] gives [1, 2, 3, 4]?'
    }),
    L('prolog14', 'prolog', 2, 'Tail-recursive accumulators', 'Passing an accumulator lets Prolog perform last-call optimization (LCO), turning list reversal from O(n^2) with `append` into O(n) time and O(1) stack.', {
      k: 'blank', code: 'rev([], Acc, Acc).\nrev([H|T], Acc, Res) :- rev(T, [H|___], Res).', ans: [['Acc']], hint: 'Prepend H onto the accumulator.'
    }),
    L('prolog15', 'prolog', 2, 'Arithmetic evaluation with is', '`=` only unifies terms structurally. To actually compute math, use `is`: `X is 2 + 3 * 4` binds `X = 14`.', {
      k: 'fix', code: 'double(X, Y) :-\n    Y = X * 2.', line: 2, ans: ['Y is X * 2.', '    Y is X * 2.'], hint: 'Use is (not =) to evaluate arithmetic.'
    }, { pitfall: 'The right-hand side of `is` must contain only bound numbers — unbound variables raise an instantiation error.' }),
    L('prolog16', 'prolog', 2, 'Numeric comparison (=:= vs =)', '`=:=` evaluates both sides as arithmetic and compares values (`2+2 =:= 4` is true), whereas `=` checks structural term identity (`2+2 = 4` is false).', {
      k: 'choice', q: 'Which query succeeds in Prolog?', opts: ['?- 2 + 3 = 5.', '?- 2 + 3 =:= 5.', '?- 5 is X + 1.', '?- 2 + 3 == 5.'], a: 1
    }),
    L('prolog17', 'prolog', 3, 'The cut (!) operator', '`!` commits Prolog to all choices made so far in the current clause, pruning backtracking. A "green cut" only improves efficiency; a "red cut" changes declarative meaning.', {
      k: 'blank', code: 'abs_val(X, X) :- X >= 0, ___.\nabs_val(X, Y) :- Y is -X.', ans: [['!']], hint: 'Single-character cut operator.'
    }),
    L('prolog18', 'prolog', 3, 'Negation as failure (\\+)', '`\\+ Goal` succeeds if Prolog fails to prove `Goal` under the closed-world assumption. Always ground variables before negating them.', {
      k: 'choice', q: 'What does `\\+ bird(rock)` mean in Prolog?', opts: ['Prolog cannot prove `bird(rock)` from the current knowledge base', 'Prolog mathematically proves `rock` is not a bird in all worlds', 'Deletes `bird(rock)` from memory', 'Syntax error'], a: 0
    }),
    P('prologP2', 'prolog', 3, 'Project: Deterministic max/3 with cut', 'Use a comparison guard and cut `!` so `max(X, Y, M)` binds `M` to the larger number without leaving spurious choice points.', {
      k: 'blank', code: 'max(X, Y, X) :- X >= Y, ___.\nmax(_, Y, Y).', ans: [['!']], hint: 'Cut so Prolog does not backtrack into the second clause.'
    }),
    L('prolog19', 'prolog', 2, 'Collecting all solutions (findall/3)', '`findall(Template, Goal, List)` runs `Goal` through all backtracking branches and collects every instantiation of `Template` into `List`.', {
      k: 'blank', code: '?- ___(X, member(X, [1, 2, 3]), L).', ans: [['findall']], hint: 'Built-in all-solutions predicate.'
    }),
    L('prolog20', 'prolog', 3, 'Higher-order maplist/2 and maplist/3', '`maplist(Pred, List)` checks that `Pred` succeeds for every element, and `maplist(Pred, In, Out)` transforms a list element-by-element.', {
      k: 'predict', code: 'inc(X, Y) :- Y is X + 1.\n?- maplist(inc, [1, 2, 3], R).', ans: ['R = [2, 3, 4]', 'R = [2,3,4]'], hint: 'Applies inc to 1, 2, and 3.'
    }),
    L('prolog21', 'prolog', 3, 'Dynamic knowledge base (assertz & retract)', 'Predicates declared `:- dynamic p/1.` can be updated at runtime with `assertz(Fact)` (add) and `retract(Fact)` (remove).', {
      k: 'choice', q: 'Which directive is required before modifying a predicate `cache/2` at runtime with `assertz/1`?', opts: [':- dynamic cache/2.', ':- mutable cache/2.', ':- static cache/2.', ':- public cache/2.'], a: 0
    }),
    L('prolog22', 'prolog', 3, 'Cycle-safe graph search', 'To find paths in graphs that may contain cycles, pass a `Visited` list and guard each step with `\\+ member(Next, Visited)`.', {
      k: 'choice', q: 'Why does naive `path(A, B) :- edge(A, C), path(C, B).` loop forever on a graph with a cycle `a -> b -> a`?', opts: ['Because depth-first search revisits `a` and `b` endlessly without a Visited check', 'Because Prolog cannot represent graphs', 'Because `edge/2` is not tail recursive', 'Because atoms cannot be compared'], a: 0
    }),
    L('prolog23', 'prolog', 2, 'Relational database queries', 'Prolog facts act like relational database tables, and conjunctions with shared variables act as natural SQL JOINs.', {
      k: 'predict', code: 'dept(ada, sec).\nsalary(ada, 120).\n?- dept(Who, sec), salary(Who, S).', ans: ['Who = ada, S = 120', 'Who=ada, S=120'], hint: 'Shared variable Who joins both facts.'
    }),
    L('prolog24', 'prolog', 3, 'Difference lists for O(1) append', 'A difference list represents `[1, 2]` as `[1, 2 | T] - T` with an open tail variable `T`, allowing two lists to be concatenated in O(1) time by unifying the tail.', {
      k: 'choice', q: 'What is the time complexity of appending two difference lists in Prolog?', opts: ['O(n^2)', 'O(n)', 'O(1)', 'O(log n)'], a: 2
    }),
    L('prolog25', 'prolog', 3, 'Definite Clause Grammars (DCGs: -->)', 'DCG rules (`s --> [a], [b].`) compile directly into difference-list predicates, letting you write clean context-free parsers and generators using `phrase/2`.', {
      k: 'blank', code: 'greeting ___ [hello], [world].\n?- phrase(greeting, [hello, world]).', ans: [['-->']], hint: 'Three-character DCG rule arrow.'
    }),
    L('prolog26', 'prolog', 3, 'DCGs with arguments & AST building', 'DCG non-terminals can take extra arguments to construct parse trees or carry context while parsing.', {
      k: 'predict', code: 'num(N) --> [N], { integer(N) }.\n?- phrase(num(X), [42]).', ans: ['X = 42'], hint: 'Matches [42] and checks integer(42).'
    }),
    L('prolog27', 'prolog', 3, 'Constraint Logic Programming: CLP(FD)', '`library(clpfd)` replaces one-way `is` with declarative integer constraints (`in`, `#=`, `#<`, `all_distinct`, `label`) that solve scheduling and Sudoku puzzles automatically.', {
      k: 'blank', code: ':- use_module(library(clpfd)).\n?- X in 1..5, Y in 1..5, X + Y ___ 9, X #< Y, label([X, Y]).', ans: [['#=']], hint: 'CLP(FD) arithmetic equality constraint operator.'
    }),
    P('prologP3', 'prolog', 3, 'Project: Balanced parentheses DCG parser', 'Write a 2-line Definite Clause Grammar that recognizes balanced parentheses `()`, `(())`, `()()` using `phrase/2`.', {
      k: 'blank', code: 'parens --> [].\nparens ___ [\'(\'], parens, [\')\'], parens.', ans: [['-->']], hint: 'DCG arrow operator.'
    })
  ];

  const PACK = { meta, units, lessons };
  if (typeof globalThis !== 'undefined') {
    (globalThis._CL_PACKS = globalThis._CL_PACKS || []).push(PACK);
    if (typeof CodeLessons !== 'undefined' && CodeLessons.registerPack) CodeLessons.registerPack(PACK);
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = PACK;
})();
