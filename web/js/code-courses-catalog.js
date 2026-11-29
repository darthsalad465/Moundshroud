// College-course pack: Syllabi & Study Guides for Python/JS/HTML/C/C++ + Expanded Courses for
// Node.js, Haskell, Zig, Elixir, Scala, Dart, R, Julia, Perl, awk, sed, Scheme, Prolog, Forth, WebAssembly
// + Track/Syllabus metadata for every language in the 85-language catalog.
(() => {
  const L = (id, lang, lv, t, teach, ex, extra) => Object.assign({ id, lang, lv, t, teach, ex }, extra || {});
  const P = (id, lang, lv, t, teach, ex, extra) => Object.assign(L(id, lang, lv, t, teach, ex, extra), { proj: 1 });

  const meta = {
    /* ===== Core 5 (already 34–71 lessons; adding full college syllabi & open-source references) ===== */
    python: {
      code: 'CS 101',
      track: 'Core CS & AI',
      hours: '45–60 hrs',
      prereq: 'None — the #1 university introductory programming course',
      summary: 'A full 10-unit university Python curriculum from first print() to decorators, generators, OOP, error handling, data structures, and security log analysis — with every coding exercise running live in the offline Python sandbox.',
      outcomes: [
        'Master variables, strings, control flow, loops, functions, and recursion',
        'Use Python data structures (lists, tuples, dicts, sets, comprehensions) idiomatically',
        'Design clean object-oriented programs with classes, inheritance, and dataclasses',
        'Handle exceptions, files, JSON, modules, virtual environments, and type hints',
        'Build practical security and automation scripts (password checker, log analyzer)'
      ],
      resources: [
        { name: 'MIT 6.0001 — Intro to CS and Programming in Python', kind: 'Free MIT OpenCourseWare', url: 'https://ocw.mit.edu/courses/6-0001-introduction-to-computer-science-and-programming-in-python-fall-2016/' },
        { name: 'Think Python 3rd Edition (Allen Downey)', kind: 'Free Open Textbook (CC)', url: 'https://allendowney.github.io/ThinkPython/' },
        { name: 'Automate the Boring Stuff with Python (Al Sweigart)', kind: 'Free Online Book (CC)', url: 'https://automatetheboringstuff.com/' },
        { name: 'Official Python 3 Tutorial', kind: 'Official Free Docs', url: 'https://docs.python.org/3/tutorial/' }
      ]
    },
    javascript: {
      code: 'CS 110',
      track: 'Web & Scripting',
      hours: '40–55 hrs',
      prereq: 'None — runs directly in the built-in JS sandbox and Screen',
      summary: 'A complete 10-unit modern JavaScript course from basics to closures, prototypes, Promises/async-await, event loop, DOM/Canvas programming, and security — all executable live offline.',
      outcomes: [
        'Write modern ES2024+ JavaScript with let/const, arrow functions, destructuring, and modules',
        'Master functional array pipelines (map, filter, reduce) and object manipulation',
        'Understand lexical scope, closures, `this`, prototypes, and ES classes deeply',
        'Write non-blocking async code with Promises, async/await, and error handling',
        'Build interactive browser apps, games, and defensive web logic'
      ],
      resources: [
        { name: 'The Modern JavaScript Tutorial (Local Ref: data/refs/en-javascript-info)', kind: 'Open-Source Book (javascript.info)', url: 'https://javascript.info/' },
        { name: 'Eloquent JavaScript 4th Ed. (Marijn Haverbeke)', kind: 'Free Open Textbook (CC)', url: 'https://eloquentjavascript.net/' },
        { name: 'MDN Web Docs — JavaScript (Local Ref: data/refs/content)', kind: 'Open-Source Reference', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript' }
      ]
    },
    html: {
      code: 'CS 105',
      track: 'Web & Scripting',
      hours: '25–35 hrs',
      prereq: 'None — live preview renders every edit instantly offline',
      summary: 'A complete 8-unit Web Design & Frontend Engineering course covering semantic HTML5, accessible forms, CSS Box Model, Flexbox, CSS Grid, responsive media queries, animations, and web security fundamentals.',
      outcomes: [
        'Structure accessible, semantic HTML5 documents with headings, landmarks, tables, and forms',
        'Control layout precisely with the CSS Box Model, Flexbox, and CSS Grid',
        'Build responsive designs with CSS custom properties, fluid typography, and media queries',
        'Understand how browsers parse HTML/CSS and why XSS escaping matters'
      ],
      resources: [
        { name: 'MDN Learn Web Development (Local Ref: data/refs/content)', kind: 'Open-Source Curriculum', url: 'https://developer.mozilla.org/en-US/docs/Learn' },
        { name: 'web.dev — Learn HTML & Learn CSS (Google)', kind: 'Free Official Courses', url: 'https://web.dev/learn/' },
        { name: 'The Odin Project — Foundations', kind: 'Free Open-Source Curriculum', url: 'https://www.theodinproject.com/' }
      ]
    },
    c: {
      code: 'CS 240',
      track: 'Systems & Low-Level',
      hours: '40–55 hrs',
      prereq: 'Basic programming recommended (Harvard CS50 / K&R style)',
      summary: 'A rigorous 7-unit Systems Programming in C course: compilation, memory layout, pointers & pointer arithmetic, strings, structs, manual heap management (malloc/free), preprocessor, and memory corruption security (buffer overflows, format strings, UB).',
      outcomes: [
        'Understand stack vs. heap memory, pointers, dereferencing, and array decay',
        'Manage dynamic memory safely with malloc/calloc/realloc/free without leaks or UAF',
        'Work with C strings, structs, bitfields, file I/O, and header files',
        'Identify and prevent buffer overflows, format-string vulnerabilities, and undefined behavior'
      ],
      resources: [
        { name: 'Beej\'s Guide to C Programming', kind: 'Free Open Book (CC)', url: 'https://beej.us/guide/bgc/' },
        { name: 'Harvard CS50x — C Weeks 1–5', kind: 'Free Harvard University Course', url: 'https://cs50.harvard.edu/x/' },
        { name: 'Modern C (Jens Gustedt)', kind: 'Free Open-Access Textbook', url: 'https://gustedt.gitlabpages.inria.fr/modern-c/' }
      ]
    },
    cpp: {
      code: 'CS 245',
      track: 'Systems & Low-Level',
      hours: '40–55 hrs',
      prereq: 'Basic programming (C helpful but not required)',
      summary: 'A full 6-unit Modern C++ (C++17/20) course: references & const correctness, STL containers & algorithms, OOP & virtual dispatch, RAII & smart pointers (unique_ptr/shared_ptr), move semantics, templates, and safe bounds checking.',
      outcomes: [
        'Write modern, leak-free C++ using RAII, `std::vector`, `std::string`, and smart pointers',
        'Use references, `const` correctness, function overloading, and range-based loops',
        'Design polymorphic hierarchies with virtual functions, constructors, and destructors',
        'Understand templates, lambdas, move semantics, exceptions, and avoiding UB'
      ],
      resources: [
        { name: 'LearnCpp.com', kind: 'Free Comprehensive C++ Course', url: 'https://www.learncpp.com/' },
        { name: 'C++ Core Guidelines (Stroustrup & Sutter)', kind: 'Open-Source Official Guide', url: 'https://isocpp.github.io/CppCoreGuidelines/CppCoreGuidelines' },
        { name: 'cppreference.com', kind: 'Free Community Reference', url: 'https://en.cppreference.com/' }
      ]
    },

    /* ===== 15 Expanded Real Playground Courses ===== */
    nodejs: {
      code: 'CS 216', track: 'Web & Scripting', hours: '20–30 hrs', prereq: 'JavaScript basics',
      summary: 'Server-side JavaScript with Node.js: V8 & libuv event loop, CommonJS vs ES Modules, fs & path, Streams & Buffers, HTTP servers, Express-style middleware, and backend security.',
      outcomes: ['Build CLI tools and HTTP APIs in Node.js', 'Master async fs/promises, streams, buffers, and process/env handling', 'Understand the Node event loop and backend security hygiene'],
      resources: [{ name: 'Node.js Official Learn Guides', kind: 'Official Free Docs', url: 'https://nodejs.org/en/learn/getting-started/introduction-to-nodejs' }]
    },
    haskell: {
      code: 'CS 330', track: 'Functional & Logic', hours: '30–40 hrs', prereq: 'Basic programming',
      summary: 'Pure functional programming in Haskell: Hindley-Milner type inference, currying, recursion & pattern matching, algebraic data types, typeclasses, Functors, Applicatives, and Monads (Maybe, IO).',
      outcomes: ['Think recursively and immutably with pure functions', 'Design rich domain models with algebraic data types and pattern matching', 'Understand typeclasses, laziness, and how Monads isolate side effects'],
      resources: [{ name: 'Learn You a Haskell for Great Good!', kind: 'Free Online Book', url: 'https://learnyouahaskell.com/' }, { name: 'UPenn CIS 194 — Intro to Haskell', kind: 'Free University Course', url: 'https://www.cis.upenn.edu/~cis1940/spring13/' }]
    },
    zig: {
      code: 'CS 325', track: 'Systems & Low-Level', hours: '25–35 hrs', prereq: 'C or Rust basics helpful',
      summary: 'Modern systems programming in Zig: explicit allocators, slices & optionals, error unions (`!T` and `try`), `defer`/`errdefer`, `comptime` metaprogramming, and seamless C interop.',
      outcomes: ['Write fast, predictable systems code with zero hidden allocations', 'Use Zig error unions, optionals, slices, and defer cleanup', 'Leverage comptime for type-safe generics without macros'],
      resources: [{ name: 'Ziglings Exercises', kind: 'Open-Source Interactive Course', url: 'https://codeberg.org/ziglings/exercises' }, { name: 'Zig Official Documentation', kind: 'Free Official Spec', url: 'https://ziglang.org/documentation/master/' }]
    },
    elixir: {
      code: 'CS 335', track: 'Functional & Logic', hours: '25–35 hrs', prereq: 'Basic programming',
      summary: 'Fault-tolerant functional programming on the Erlang BEAM VM: immutability, pattern matching (`=`), the pipe operator `|>`, Enum/Stream, processes & message passing, GenServer, and OTP supervision trees.',
      outcomes: ['Write clean data pipelines with pattern matching and |>', 'Spawn lightweight BEAM processes and pass messages safely', 'Understand "let it crash" fault tolerance with OTP Supervisors'],
      resources: [{ name: 'Elixir School', kind: 'Free Open-Source Curriculum', url: 'https://elixirschool.com/en' }, { name: 'Official Elixir Getting Started Guide', kind: 'Official Free Guide', url: 'https://hexdocs.pm/elixir/introduction.html' }]
    },
    scala: {
      code: 'CS 312', track: 'Application & Enterprise', hours: '25–35 hrs', prereq: 'Java or functional basics',
      summary: 'Functional + Object-Oriented engineering on the JVM in Scala 3: val/var, case classes, pattern matching, Option/Try, collections, traits, and given/using.',
      outcomes: ['Combine OOP and FP cleanly on the JVM', 'Model immutable data with case classes and exhaustive pattern matching', 'Process data with Option, for-comprehensions, and immutable collections'],
      resources: [{ name: 'Official Scala 3 Book', kind: 'Free Official Book', url: 'https://docs.scala-lang.org/scala3/book/introduction.html' }]
    },
    dart: {
      code: 'CS 227', track: 'Application & Enterprise', hours: '20–30 hrs', prereq: 'Basic programming',
      summary: 'Sound null-safe programming in Dart (the language powering Flutter): final/const, null safety, collections, classes & mixins, Futures/Streams, and Flutter widget foundations.',
      outcomes: ['Write sound null-safe Dart with `?`, `??`, and `late`', 'Build asynchronous UI code with Future, async/await, and Stream', 'Understand Dart\'s class/mixin model used throughout Flutter'],
      resources: [{ name: 'Official Dart Language Tour', kind: 'Official Free Guide', url: 'https://dart.dev/language' }]
    },
    r: {
      code: 'STAT 210', track: 'Data & Scientific', hours: '20–30 hrs', prereq: 'None — great for statistics & data science',
      summary: 'Statistical computing and data science in R: vectorized math, 1-based indexing, factors, data frames, tidyverse pipes (`|>`), descriptive statistics, and visualization concepts.',
      outcomes: ['Perform vectorized calculations on R vectors and matrices', 'Clean, filter, and summarize tabular data frames', 'Apply statistical functions (mean, median, sd, lm) cleanly'],
      resources: [{ name: 'R for Data Science (2nd Ed. — Hadley Wickham)', kind: 'Free Open Book (CC)', url: 'https://r4ds.hadley.nz/' }]
    },
    julia: {
      code: 'SCI 220', track: 'Data & Scientific', hours: '20–30 hrs', prereq: 'Basic programming or math',
      summary: 'High-performance scientific computing in Julia: Python-like readability with C-like JIT speed, 1-based arrays, broadcasting (`.`), type annotations, and multiple dispatch.',
      outcomes: ['Write fast numerical code using Julia arrays and dot-broadcasting', 'Understand multiple dispatch and JIT type specialization', 'Structure scientific programs with structs, modules, and comprehensions'],
      resources: [{ name: 'Think Julia (Ben Lauwens & Allen Downey)', kind: 'Free Open Textbook', url: 'https://benlauwens.github.io/ThinkJulia.jl/latest/book.html' }]
    },
    perl: {
      code: 'CS 270', track: 'Shell & Automation', hours: '20–30 hrs', prereq: 'Basic shell or scripting',
      summary: 'Text processing and systems scripting in Perl: sigils (`$`, `@`, `%`), strict/warnings, references, legendary regular expressions (`=~`, `s///`), and classic Unix one-liners.',
      outcomes: ['Read and write Perl scalars, arrays, and hashes fluently', 'Harness Perl-compatible regular expressions (PCRE) for log and text mining', 'Write concise Perl one-liners (`perl -pe`, `perl -ne`) for sysadmin tasks'],
      resources: [{ name: 'Modern Perl (chromatic)', kind: 'Free Open Book', url: 'https://modernperlbooks.com/' }]
    },
    awk: {
      code: 'CS 182', track: 'Shell & Automation', hours: '12–18 hrs', prereq: 'Basic Unix pipes',
      summary: 'Mastering `awk` for log analysis and structured text streams: `pattern { action }` rules, fields (`$1..$NF`), `FS`/`OFS`, `BEGIN`/`END` blocks, and associative arrays for instant aggregations.',
      outcomes: ['Slice and filter column-based logs and CSVs with $1, $NF, and NR', 'Aggregate counts and sums in one-liners using awk associative arrays', 'Combine regex patterns with BEGIN/END summary reports'],
      resources: [{ name: 'The GNU Awk User\'s Guide', kind: 'Free Official Manual (GFDL)', url: 'https://www.gnu.org/software/gawk/manual/' }]
    },
    sed: {
      code: 'CS 183', track: 'Shell & Automation', hours: '10–15 hrs', prereq: 'Basic Unix pipes',
      summary: 'Mastering `sed` (the Unix stream editor): `s/old/new/g` substitutions, alternate delimiters, line addressing, `-n` with `p`, deletion `d`, capture groups, and safe `-i` in-place edits.',
      outcomes: ['Perform global, case-insensitive, and line-addressed substitutions', 'Extract or delete line ranges cleanly with -n, p, and d', 'Use extended regex (-E) and backreferences in automated pipelines'],
      resources: [{ name: 'GNU sed Manual', kind: 'Free Official Manual (GFDL)', url: 'https://www.gnu.org/software/sed/manual/sed.html' }]
    },
    scheme: {
      code: 'CS 301', track: 'Functional & Logic', hours: '25–35 hrs', prereq: 'None — the classic MIT 6.001 SICP curriculum',
      summary: 'A classic computer science foundation in Scheme (inspired by MIT\'s legendary SICP): prefix S-expressions, `define` & `lambda`, `cons`/`car`/`cdr` lists, recursion & tail recursion, and higher-order functions.',
      outcomes: ['Read and evaluate prefix S-expressions effortlessly', 'Build data structures from pairs (cons, car, cdr) and recursive functions', 'Use first-class lambdas, closures, map, and tail recursion'],
      resources: [{ name: 'Structure and Interpretation of Computer Programs (SICP)', kind: 'Free MIT Press Classic (CC)', url: 'https://sarabander.github.io/sicp/' }]
    },
    prolog: {
      code: 'CS 340', track: 'Functional & Logic', hours: '20–30 hrs', prereq: 'Basic logic helpful',
      summary: 'Declarative logic programming in Prolog: knowledge bases of facts & rules (`:-`), unification, backtracking search, recursive relations, lists `[H|T]`, and classic AI puzzle solving.',
      outcomes: ['Model relational knowledge with facts, rules, and logical variables', 'Trace Prolog unification and backtracking search step by step', 'Write recursive rules over graphs and `[Head|Tail]` lists'],
      resources: [{ name: 'Learn Prolog Now!', kind: 'Free University Textbook', url: 'https://www.let.rug.nl/bos/lpn/' }]
    },
    forth: {
      code: 'CS 290', track: 'Systems & Low-Level', hours: '15–20 hrs', prereq: 'None — stack machines & embedded systems',
      summary: 'Stack-oriented programming in Forth: Reverse Polish Notation (RPN), stack manipulation (`DUP`, `SWAP`, `DROP`, `OVER`), defining words (`: name ... ;`), loops, and embedded firmware design.',
      outcomes: ['Trace RPN expressions and stack effects with stack diagrams `( a b -- sum )`', 'Manipulate the data stack cleanly with DUP, DROP, SWAP, and OVER', 'Factor programs into tiny composable Forth words'],
      resources: [{ name: 'Starting FORTH (Leo Brodie)', kind: 'Free Classic Online Book', url: 'https://www.forth.com/starting-forth/' }]
    },
    wat: {
      code: 'CS 350', track: 'Systems & Low-Level', hours: '15–20 hrs', prereq: 'Basic assembly or JS helpful',
      summary: 'WebAssembly Text Format (`.wat`): portable sandboxed stack-machine bytecode running in every browser and WASI runtime — types (`i32`/`f64`), locals, functions, linear memory, and exports.',
      outcomes: ['Read and trace WebAssembly stack instructions (`i32.const`, `i32.add`, `local.get`)', 'Write exported `.wat` functions and understand structured control flow', 'Understand Wasm linear memory sandboxing and JS/WASI interop'],
      resources: [{ name: 'MDN — Understanding WebAssembly Text Format', kind: 'Free Open-Source Guide', url: 'https://developer.mozilla.org/en-US/docs/WebAssembly/Understanding_the_text_format' }]
    }
  };

  /* Study guides for the 5 already-large core courses (Python, JS, HTML, C, C++) */
  const guides = {
    'python-u1': { overview: 'Python uses clean indentation instead of curly braces. `print()` outputs values, variables need no type declaration, and `//` performs integer floor division.', syntax: 'name = "Ada"\nage = 36\nprint(f"{name} is {age}")\nwhole = 7 // 2  # 3', pitfalls: '`input()` ALWAYS returns a `str` — wrap it in `int(...)` before doing math!' },
    'python-u2': { overview: 'Strings are immutable sequences indexed from 0 (`s[-1]` is the last character). Slicing `s[a:b]` stops before `b`. Prefer f-strings (`f"{x}"`) for readable formatting.', syntax: 's = "  hello world  "\nwords = s.strip().upper().split()\nprint("-".join(words))', pitfalls: 'String methods like `.upper()` return a new string — they never mutate the original.' },
    'python-u3': { overview: 'Conditionals use `if / elif / else` with 4-space indentation. Empty values (`""`, `0`, `[]`, `{}`, `None`) are falsy; everything else is truthy.', syntax: 'if score >= 90:\n    grade = "A"\nelif score >= 80:\n    grade = "B"\nelse:\n    grade = "C"', pitfalls: 'Using `=` instead of `==` in an `if` is a `SyntaxError`.' },
    'python-u4': { overview: '`for` iterates over any sequence (`range`, list, string). `enumerate()` gives `(index, value)` pairs; `zip()` walks multiple sequences in parallel.', syntax: 'for i, name in enumerate(["Ann", "Bob"]):\n    print(i, name)', pitfalls: '`range(1, 5)` yields `1, 2, 3, 4` — it stops BEFORE the end number!' },
    'python-u5': { overview: 'Lists (`[...]`) are mutable ordered sequences; tuples (`(...)`) are immutable. List comprehensions `[expr for x in seq if cond]` build filtered/transformed lists concisely.', syntax: 'evens = [x for x in range(10) if x % 2 == 0]\nx, y = y, x  # tuple swap', pitfalls: '`b = a` aliases the SAME list — use `a.copy()` when you want an independent copy.' },
    'python-u6': { overview: 'Dictionaries (`{k: v}`) give $O(1)$ average key lookup; Sets (`{1, 2}`) store unique values and support `&` (intersection), `|` (union), and `-` (difference).', syntax: 'counts = {}\nfor w in words:\n    counts[w] = counts.get(w, 0) + 1', pitfalls: '`d["missing"]` raises `KeyError`; use `d.get("missing", 0)` safely.' },
    'python-u7': { overview: 'Functions use `def`, support default/keyword args, `*args`/`**kwargs`, lexical scoping, lambdas, and recursion.', syntax: 'def greet(name, punct="!"):\n    return f"Hi {name}{punct}"', pitfalls: 'NEVER use a mutable default like `def f(items=[]):` — the list is shared across every call! Use `items=None` instead.' },
    'python-u8': { overview: '`try / except / finally` catches runtime exceptions cleanly. `with open(path) as f:` guarantees files close automatically even on error.', syntax: 'try:\n    n = int(raw)\nexcept ValueError:\n    n = 0', pitfalls: 'Avoid bare `except:` — always catch specific exception classes like `ValueError` or `OSError`.' },
    'python-u9': { overview: 'Classes bundle state (`self.x` in `__init__`) and behavior (methods). `@dataclass` removes boilerplate for data containers.', syntax: 'class Point:\n    def __init__(self, x, y): self.x, self.y = x, y\n    def __str__(self): return f"({self.x}, {self.y})"', pitfalls: 'Attributes defined on the class body (outside `__init__`) are shared by ALL instances!' },
    'python-u10': { overview: 'Advanced Python uses generators (`yield`) for lazy memory-efficient streams, decorators (`@wrap`) for cross-cutting behavior, `collections.Counter`, virtual environments (`venv`), and type hints.', syntax: 'def countdown(n):\n    while n > 0:\n        yield n\n        n -= 1', pitfalls: 'Type hints (`def f(x: int) -> int`) are NOT enforced at runtime by Python — run `mypy` or `pyright` to check them.' },

    'javascript-u1': { overview: 'Use `const` by default and `let` only when reassigning (avoid legacy `var`). Template literals `` `Hi ${name}` `` embed expressions cleanly.', syntax: 'const name = "Ada";\nlet count = 0;\nconsole.log(`${name}: ${count}`);', pitfalls: '`"5" + 3` produces `"53"` (string concatenation), whereas `"5" - 3` produces `2`!' },
    'javascript-u2': { overview: 'Strings are immutable UTF-16 sequences with rich methods (`.slice()`, `.split()`, `.trim()`, `.includes()`, `.replaceAll()`).', syntax: 'const clean = "  Hi World  ".trim().toLowerCase();\nconsole.log(clean.split(" ").join("-"));', pitfalls: 'String methods never mutate the original string — always store or return the result.' },
    'javascript-u3': { overview: 'Always compare with strict equality `===` and `!==`. Falsy values in JS are `false, 0, -0, 0n, "", null, undefined, NaN`.', syntax: 'const label = n > 0 ? "pos" : "non-pos";\nconst port = cfg.port ?? 8080;', pitfalls: 'Loose equality `==` has infamous coercions (`0 == ""`, `null == undefined`). Use `===`!' },
    'javascript-u4': { overview: 'Classic `for`, `while`, and `for...of` loops iterate sequences cleanly. `break` exits early; `continue` skips to the next iteration.', syntax: 'let total = 0;\nfor (const n of [1, 2, 3, 4]) total += n;', pitfalls: 'Use `for...of` for array values — `for...in` iterates object property keys (strings) and should not be used on arrays.' },
    'javascript-u5': { overview: 'Functional array methods (`map`, `filter`, `reduce`, `find`, `some`, `every`) transform data cleanly without mutating the original array.', syntax: 'const sum = [1, 2, 3, 4]\n  .filter(n => n % 2 === 0)\n  .reduce((a, b) => a + b, 0);', pitfalls: '`[10, 2, 1].sort()` sorts lexicographically as strings (`[1, 10, 2]`)! Pass `(a, b) => a - b` for numbers.' },
    'javascript-u6': { overview: 'Objects map string/Symbol keys to values. Destructuring (`const { name } = user`), spread (`{ ...user, age: 37 }`), and optional chaining (`user?.addr?.city`) keep code concise.', syntax: 'const user = { name: "Ada", role: "admin" };\nconst { name } = user;\nconst copy = { ...user, active: true };', pitfalls: 'Property names are case-sensitive (`user.Name` is `undefined`), and `{ ...obj }` is a shallow copy.' },
    'javascript-u7': { overview: 'Functions are first-class values. Arrow functions (`x => x * 2`) inherit lexical `this`, and closures remember variables from their outer scope even after the outer function returns.', syntax: 'const makeAdder = k => x => x + k;\nconst add5 = makeAdder(5);', pitfalls: 'Remember that `() => { a: 1 }` is a block with a label, not an object literal — wrap returned objects in parens: `() => ({ a: 1 })`.' },
    'javascript-u8': { overview: 'ES6 classes (`class`, `constructor`, `extends`, `super`) are clean syntax over JavaScript\'s prototype chain. `try / catch / finally` handles runtime exceptions.', syntax: 'class Point {\n  constructor(x, y) { this.x = x; this.y = y; }\n  toString() { return `(${this.x}, ${this.y})`; }\n}', pitfalls: 'Passing a class method as a bare callback (`setTimeout(obj.fn, 10)`) loses `this` unless wrapped in an arrow function or `.bind(obj)`.' },
    'javascript-u9': { overview: 'JavaScript is single-threaded with an event loop. `async` functions return Promises; `await` pauses the function until a Promise resolves, and `Promise.all` runs tasks concurrently.', syntax: 'async function load(url) {\n  const res = await fetch(url);\n  return res.json();\n}', pitfalls: 'Always wrap `await` in `try { ... } catch (err) { ... }` or attach `.catch()` so rejections don\'t go unhandled.' },
    'javascript-u10': { overview: 'In the browser, JavaScript queries and updates the DOM (`querySelector`, `addEventListener`), persists state in `localStorage`, and guards against XSS by using `textContent` instead of `innerHTML`.', syntax: 'btn.addEventListener("click", () => {\n  out.textContent = "Clicked!";\n});', pitfalls: 'Never inject untrusted user strings into `innerHTML` — use `textContent` to prevent Cross-Site Scripting (XSS).' },

    'html-u1': { overview: 'HTML5 documents wrap content in `<!DOCTYPE html>`, `<html>`, `<head>`, and `<body>`, using semantic tags like `<h1>`, `<p>`, `<a>`, `<img>`, and lists.', syntax: '<h1>Title</h1>\n<p>Hello, <strong>world</strong>!</p>\n<a href="https://example.com">Link</a>', pitfalls: 'Always include descriptive `alt` text on `<img>` elements for screen readers and broken-image fallback.' },
    'html-u2': { overview: 'Semantic landmarks (`<header>`, `<nav>`, `<main>`, `<article>`, `<section>`, `<footer>`) and structured `<table>` markup make pages accessible and easy to maintain.', syntax: '<main>\n  <article><h2>Post</h2><p>Body</p></article>\n</main>', pitfalls: 'Don\'t use `<div>` soup when a semantic landmark or `<button>` element exists.' },
    'html-u3': { overview: 'HTML forms collect user input with `<form>`, `<label for="...">`, `<input type="...">`, `<select>`, and `<textarea>`, plus built-in validation (`required`, `min`, `pattern`).', syntax: '<form>\n  <label for="em">Email</label>\n  <input id="em" type="email" required>\n  <button type="submit">Send</button>\n</form>', pitfalls: 'Client-side HTML validation improves UX, never security — always re-validate on the server!' },
    'html-u4': { overview: 'CSS rules match elements by selectors (type, `.class`, `#id`, pseudo-classes `:hover`). Specificity resolves conflicts, and `box-sizing: border-box` keeps widths predictable.', syntax: '* { box-sizing: border-box; }\n.card { padding: 16px; border: 1px solid #ccc; margin: 12px; }', pitfalls: 'Avoid overusing `!important` or deep `#id` selectors — keep specificity low with clean classes.' },
    'html-u5': { overview: 'Typography, colors, contrast, borders, shadows, and CSS custom properties (`--accent`) build a cohesive, accessible design system.', syntax: ':root { --acc: #2563eb; }\nbody { font-family: system-ui, sans-serif; line-height: 1.6; }', pitfalls: 'Always maintain strong text-to-background contrast (WCAG AA ≥ 4.5:1) for readability.' },
    'html-u6': { overview: 'Flexbox (`display: flex`) excels at 1D rows/columns; CSS Grid (`display: grid`) excels at 2D page and card layouts.', syntax: '.row { display: flex; gap: 12px; align-items: center; }\n.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 12px; }', pitfalls: '`justify-content` aligns along the main axis; `align-items` aligns along the cross axis.' },
    'html-u7': { overview: 'Responsive design adapts cleanly from phones to widescreen monitors using the viewport meta tag, fluid units (`rem`, `%`, `clamp()`), and `@media (max-width: ...)` queries.', syntax: '@media (max-width: 640px) {\n  .sidebar { display: none; }\n}', pitfalls: 'Forgetting `<meta name="viewport" content="width=device-width, initial-scale=1">` makes mobile browsers zoom out to a tiny desktop view.' },
    'html-u8': { overview: 'Transitions, `@keyframes` animations, `:focus-visible` outlines, and `prefers-reduced-motion` add polish without hurting performance or accessibility.', syntax: 'button { transition: transform 150ms ease; }\nbutton:hover { transform: translateY(-1px); }', pitfalls: 'Animate `transform` and `opacity` (GPU-composited) rather than `width`/`top` to avoid janky layout reflows.' },

    'c-u1': { overview: 'C compiles directly to native machine code. Every variable has a fixed static type and size, and `main()` returns `0` to indicate success.', syntax: '#include <stdio.h>\nint main(void) {\n    int x = 42;\n    printf("x = %d\\n", x);\n    return 0;\n}', pitfalls: 'Uninitialized local variables in C hold unpredictable stack garbage — always initialize them!' },
    'c-u2': { overview: 'C control flow (`if/else`, `switch`, `for`, `while`, `do-while`) treats `0` as false and any non-zero integer as true.', syntax: 'for (int i = 0; i < 5; i++) {\n    if (i == 3) continue;\n    printf("%d\\n", i);\n}', pitfalls: 'Forgetting `break;` in a `switch` case causes unintended fall-through into the next case.' },
    'c-u3': { overview: 'C passes all arguments by value (copying them). Declare function prototypes in `.h` headers before calling them, and use `static` for file-private helpers.', syntax: 'int add(int a, int b) {\n    return a + b;\n}', pitfalls: 'Modifying a plain `int` parameter inside a function does NOT change the caller\'s variable — pass a pointer `int *p` to mutate it.' },
    'c-u4': { overview: 'Arrays in C are contiguous memory blocks with zero bounds checking, and C strings are `char` arrays terminated by a `\'\\0\'` null byte.', syntax: 'char msg[] = "Hi"; // 3 bytes: \'H\', \'i\', \'\\0\'\nsize_t n = strlen(msg);', pitfalls: 'Forgetting +1 byte for the `\'\\0\'` null terminator causes classic off-by-one buffer overflows!' },
    'c-u5': { overview: 'A pointer `int *p = &x;` stores the memory address of `x`. Dynamic heap memory comes from `malloc`/`calloc` and MUST be released once with `free(p)`.', syntax: 'int *arr = malloc(10 * sizeof(int));\nif (!arr) return 1;\nfree(arr);\narr = NULL;', pitfalls: 'Always check `malloc` for `NULL`, never `free` the same pointer twice (double-free), and never read freed memory (use-after-free).' },
    'c-u6': { overview: '`struct` groups related fields into a custom type (accessed via `.` or `->` through a pointer). `<stdio.h>` `FILE *` streams (`fopen`/`fgets`/`fclose`) handle file I/O.', syntax: 'typedef struct { int x, y; } Point;\nPoint p = { 3, 4 };\nPoint *ptr = &p;\nprintf("%d\\n", ptr->x);', pitfalls: 'Always check `fopen()` for `NULL` and call `fclose()` when done.' },
    'c-u7': { overview: 'C performs zero bounds checking on arrays or strings. Never use `gets()`, `strcpy()`, or `printf(user_input)` — always use `fgets()`, `snprintf()`, and format literals `printf("%s", s)`.', syntax: 'char buf[64];\nfgets(buf, sizeof(buf), stdin);\nprintf("%s", buf);', pitfalls: 'Passing user input directly as the format string `printf(buf)` lets attackers read or overwrite arbitrary stack memory!' },

    'cpp-u1': { overview: 'Modern C++ builds on C with `std::string`, `std::vector`, namespaces (`std::`), and `auto` type deduction.', syntax: '#include <iostream>\n#include <string>\nint main() {\n    std::string name = "Ada";\n    std::cout << "Hi " << name << "\\n";\n}', pitfalls: 'Avoid `using namespace std;` in header files — it pollutes every file that includes the header.' },
    'cpp-u2': { overview: 'Pass large objects by `const T&` (const reference) to avoid expensive copies while guaranteeing the function won\'t modify them. C++ supports function overloading and default arguments.', syntax: 'void show(const std::string& s) {\n    std::cout << s << "\\n";\n}', pitfalls: 'Never return a reference to a local variable — it becomes a dangling reference the instant the function returns!' },
    'cpp-u3': { overview: 'The C++ Standard Library (STL) provides `std::vector`, `std::map`, `std::unordered_map`, `std::set`, range-based `for`, lambdas, and `<algorithm>` (`std::sort`, `std::find`).', syntax: 'std::vector<int> v = {3, 1, 2};\nstd::sort(v.begin(), v.end());\nfor (int x : v) std::cout << x << " ";', pitfalls: 'Prefer `std::vector` over raw C arrays (`new int[n]`) — it manages memory automatically and knows its `.size()`.' },
    'cpp-u4': { overview: 'C++ classes encapsulate private data with constructors, destructors (`~Class`), inheritance, `virtual` methods (`override`), and operator overloading.', syntax: 'class Base { public: virtual ~Base() = default; virtual void run() const = 0; };', pitfalls: 'Always give any polymorphic base class a `virtual` destructor so deleting through a base pointer cleans up the derived class properly.' },
    'cpp-u5': { overview: 'RAII (Resource Acquisition Is Initialization) ties heap memory and file handles to object lifetimes. Prefer `std::unique_ptr` and `std::vector` over raw `new`/`delete`.', syntax: 'auto p = std::make_unique<int>(42);\nstd::cout << *p << "\\n"; // freed automatically!', pitfalls: 'Never mix raw `new`/`delete` with manual exceptions — a thrown exception skips `delete` and leaks memory. Smart pointers never leak.' },
    'cpp-u6': { overview: 'Use `vec.at(i)` for bounds-checked access (throws `std::out_of_range`), catch exceptions by `const std::exception&`, and compile with `-Wall -Wextra -fsanitize=address,undefined`.', syntax: 'try {\n    std::cout << v.at(99);\n} catch (const std::out_of_range& e) {\n    std::cerr << e.what() << "\\n";\n}', pitfalls: 'Signed integer overflow and out-of-bounds `v[i]` are Undefined Behavior in C++ — test with Sanitizers (`ASan`/`UBSan`)!' }
  };

  /* Expanded units for the 15 major Playground languages (each upgraded from 3 stub lessons to 4 units / 12–13 lessons + project + bosses!) */
  const units = {
    nodejs: [
      ['Node Runtime & Modules', 'node CLI; no DOM/window; CommonJS require vs ES import; process.argv & env', 'nd1 nd2 nd3 nd4', { overview: 'Node.js runs Chrome\'s V8 JavaScript engine outside the browser with libuv for non-blocking I/O.', syntax: 'import fs from "node:fs/promises";\nconsole.log(process.env.PORT ?? 3000);', pitfalls: 'There is no `window` or `document` in Node.js — use `globalThis` or Node built-in modules (`node:fs`, `node:path`).' }],
      ['Filesystem, Paths & Buffers', 'fs.promises; path.join; Buffer binary data; __dirname/import.meta.url', 'nd5 nd6 nd7', { overview: 'Always use `path.join()` instead of hardcoding `/` or `\\` so scripts work on both Windows and Linux. Prefer async `fs/promises` in servers.', syntax: 'const text = await fs.readFile(path.join(dir, "data.txt"), "utf8");', pitfalls: 'Calling `fs.readFileSync()` inside an HTTP handler blocks the entire event loop for every user!' }],
      ['Streams, Events & HTTP Servers', 'EventEmitter; readable/writable streams; pipe; http.createServer; JSON responses', 'nd8 nd9 nd10', { overview: 'Node streams process gigabyte files chunk-by-chunk using tiny RAM. `http.createServer` handles requests asynchronously.', syntax: 'http.createServer((req, res) => {\n  res.writeHead(200, { "Content-Type": "application/json" });\n  res.end(JSON.stringify({ ok: true }));\n});', pitfalls: 'Always handle `"error"` events on EventEmitters and streams, or an unhandled error crashes Node.' }],
      ['Async Event Loop & Backend Security', 'microtasks vs macrotasks; env secrets; path traversal defense; child_process safety', 'nd11 nd12 ndP1', { overview: 'Promises (microtasks) drain before `setTimeout` timers (macrotasks). Never pass untrusted user paths directly to `fs.readFile` without resolving and checking the base directory.', syntax: 'const safe = path.resolve(base, userPath);\nif (!safe.startsWith(base)) throw new Error("Forbidden");', pitfalls: 'Use `execFile(cmd, [arg])` instead of `exec(cmd + " " + arg)` to prevent OS command injection.' }]
    ],
    haskell: [
      ['Pure Functions & Types', 'print; Hindley-Milner types; currying; prefix & infix; immutability', 'hs1 hs3 hs4 hs5', { overview: 'In Haskell every function is pure (same input always yields same output, zero hidden side effects) and takes one argument at a time (currying).', syntax: 'add :: Int -> Int -> Int\nadd x y = x + y\ninc = add 1 -- partial application!', pitfalls: 'Function application uses spaces (`f x y`), NOT `f(x, y)` (which passes a tuple!).' }],
      ['Lists, Recursion & Pattern Matching', 'cons (:); list comprehensions; pattern matching; guards; map/filter/foldr', 'hs2 hs6 hs7 hs8', { overview: 'Haskell has no mutable `for` loops — recursion, pattern matching on `(x:xs)`, and higher-order functions (`map`, `filter`, `foldl`) do everything cleanly.', syntax: 'len [] = 0\nlen (_:xs) = 1 + len xs\nevens = [x | x <- [1..10], even x]', pitfalls: 'Pattern order matters — put the base case `[]` or specific patterns before the catch-all `_`.' }],
      ['Algebraic Data Types & Typeclasses', 'data declarations; Maybe (Just/Nothing); Either; Eq/Ord/Show typeclasses', 'hs9 hs10 hs11', { overview: 'Haskell has no `null` — optional values use `data Maybe a = Nothing | Just a`. Typeclasses like `Eq`, `Ord`, and `Show` define shared interfaces (like Rust traits).', syntax: 'data Shape = Circle Double | Rect Double Double deriving (Show, Eq)', pitfalls: 'Forgetting `deriving Show` prevents GHCi from printing your custom data type.' }],
      ['Laziness, Functors & Monads', 'lazy evaluation & infinite lists; fmap (<$>); do-notation; IO monad', 'hs12 hs13 hsP1', { overview: 'Haskell is lazy: expressions aren\'t evaluated until needed, so `take 5 [1..]` works on an infinite list! `IO` and `Maybe` are Monads sequenced cleanly with `do` notation.', syntax: 'main :: IO ()\nmain = do\n  putStrLn "Name?"\n  n <- getLine\n  putStrLn ("Hi " ++ n)', pitfalls: 'Never mix pure `let x = ...` with monadic `x <- ...` inside `do` blocks.' }]
    ],
    zig: [
      ['Foundations & Explicit Types', 'u8/i32/usize; const vs var; std.debug.print; no hidden control flow', 'zg1 zg2 zg4 zg5', { overview: 'Zig is a modern C replacement with explicit integer widths (`u8`, `i64`), `const` by default, and zero hidden allocations or hidden exceptions.', syntax: 'const std = @import("std");\nconst x: i32 = 42;\nstd.debug.print("{d}\\n", .{x});', pitfalls: 'Unused local variables are compile errors in Zig — assign to `_ = expr;` if intentionally ignored.' }],
      ['Optionals, Slices & Error Unions', '?T optionals; orelse; slices []const u8; error unions !T; try & catch', 'zg6 zg7 zg8', { overview: 'Zig replaces NULL pointers with `?T` optionals and C error codes with `!T` error unions propagated cleanly via `try`.', syntax: 'const port: u16 = maybe_port orelse 443;\nconst file = try std.fs.cwd().openFile("a.txt", .{});', pitfalls: 'Slices carry their length (`slice.len`), eliminating C\'s classic buffer-length mismatch bugs!' }],
      ['Defer, Allocators & Memory Safety', 'defer & errdefer; explicit Allocator parameter; ArenaAllocator; GPA leak detection', 'zg9 zg10 zg11', { overview: 'Zig has no hidden global `malloc` — functions that allocate take an `allocator: std.mem.Allocator` parameter so callers control memory strategy (heap, arena, fixed buffer).', syntax: 'const buf = try allocator.alloc(u8, 64);\ndefer allocator.free(buf);', pitfalls: '`errdefer` runs ONLY when the function returns an error — ideal for rolling back partial allocations!' }],
      ['Comptime & C Interoperability', 'comptime generics; @import("c"); zero-cost abstractions; zig test', 'zg3 zg12 zgP1', { overview: 'Instead of C preprocessor macros or C++ templates, Zig runs ordinary Zig code at compile time with `comptime` — even for generic types!', syntax: 'fn max(comptime T: type, a: T, b: T) T {\n    return if (a > b) a else b;\n}', pitfalls: 'Keep `comptime` functions pure and deterministic so builds stay reproducible.' }]
    ],
    elixir: [
      ['Immutability & Pattern Matching', 'IO.puts; immutable bindings; = match operator; atoms :ok; tuples {:ok, val}', 'ex1 ex4 ex5 ex6', { overview: 'In Elixir, `=` is the **match operator**, not assignment! `{:ok, val} = {:ok, 42}` destructures and asserts the shape in one step.', syntax: '{:ok, user} = {:ok, "Ada"}\nIO.puts("Hi, #{user}")', pitfalls: 'Data is immutable: `list ++ [4]` returns a new list; the old binding is unchanged.' }],
      ['The Pipe Operator & Enum', '|> pipe operator; Enum.map/filter/reduce; anonymous functions fn -> end; capture &', 'ex2 ex7 ex8', { overview: 'The pipe operator `|>` passes the result of one expression as the FIRST argument to the next function, turning nested calls into readable top-to-bottom pipelines.', syntax: '[1, 2, 3, 4]\n|> Enum.filter(&(rem(&1, 2) == 0))\n|> Enum.sum()', pitfalls: 'Always start a pipe with a raw value (not a function call without parens) for clarity.' }],
      ['Modules, Functions & Guards', 'defmodule/def; multi-clause functions; when guards; pattern matching in heads; case', 'ex9 ex10 ex11', { overview: 'Elixir functions can have multiple clauses matched top-to-bottom by pattern and `when` guards — replacing most `if/else` blocks.', syntax: 'defmodule Math do\n  def fact(0), do: 1\n  def fact(n) when n > 0, do: n * fact(n - 1)\nend', pitfalls: 'Put more specific function clauses BEFORE general catch-all clauses.' }],
      ['BEAM Processes & OTP Fault Tolerance', 'BEAM VM; spawn/send/receive; Supervisor "let it crash"; GenServer', 'ex3 ex12 exP1', { overview: 'Elixir runs on Erlang\'s BEAM VM, capable of millions of isolated lightweight processes monitored by OTP Supervisors that restart crashed workers automatically.', syntax: 'pid = spawn(fn -> receive do {:hi, n} -> IO.puts(n) end end)\nsend(pid, {:hi, "world"})', pitfalls: 'Processes share ZERO memory — all state sharing happens via message passing or ETS.' }]
    ],
    scala: [
      ['Foundations & Expressions', 'println; val vs var; type inference; if as expression; string interpolation s""', 'sc1 sc2 sc4', { overview: 'Scala 3 unifies object-oriented and functional programming on the JVM with clean indentation-based syntax and strong type inference.', syntax: 'val name = "Scala"\nval msg = s"Hi $name"\nval label = if 4 % 2 == 0 then "even" else "odd"', pitfalls: 'Prefer `val` (immutable) over `var` everywhere.' }],
      ['Collections & Ranges', 'Range (to vs until); List/Vector/Map; map/filter/foldLeft; for-comprehensions', 'sc3 sc5 sc6', { overview: 'Scala\'s standard collections are immutable by default. `1 to 5` includes 5; `1 until 5` stops at 4.', syntax: 'val sum = (1 to 5).filter(_ % 2 == 1).sum', pitfalls: 'Importing `scala.collection.mutable` is rarely needed — immutable transforms are thread-safe by default.' }],
      ['Case Classes & Pattern Matching', 'case class; match expressions; sealed traits / Scala 3 enum; Option (Some/None)', 'sc7 sc8 sc9', { overview: '`case class` gives structural equality, `copy`, and pattern matching out of the box. `Option[T]` replaces `null`.', syntax: 'case class User(name: String, age: Int)\nval opt: Option[Int] = Some(42)\nopt.getOrElse(0)', pitfalls: 'Avoid calling `.get` on an `Option` — use `.getOrElse()`, `.map()`, or `match`.' }]
    ],
    dart: [
      ['Foundations & Sound Null Safety', 'print; final vs const; var; T? nullable; ?? and ?.', 'da1 da2 da4 da5', { overview: 'Dart has sound null safety: non-nullable types (`String`) can NEVER be `null` at runtime. `final` is assigned once at runtime; `const` is a compile-time constant.', syntax: 'final String? nick = null;\nprint(nick ?? "Guest");', pitfalls: 'Using the null-assertion operator `x!` throws a runtime error if `x` is null.' }],
      ['Collections, Functions & Classes', 'List/Map/Set; collection-if; arrow =>; named parameters {required}; classes & mixins', 'da6 da7 da8', { overview: 'Dart\'s named parameters (`Widget({required this.title, this.color})`) are the backbone of readable Flutter UI trees.', syntax: 'int doubleIt(int x) => x * 2;\nfinal evens = [1, 2, 3, 4].where((x) => x.isEven).toList();', pitfalls: 'Remember `where()` returns a lazy `Iterable`, not a `List` — call `.toList()` when you need indexing.' }],
      ['Async/Await & Flutter Architecture', 'Future<T>; async/await; Stream; Flutter StatelessWidget vs StatefulWidget', 'da3 da9 daP1', { overview: 'Dart runs on a single-threaded event loop (with `Isolate`s for heavy CPU work). `Future` represents one async value; `Stream` represents a sequence of async values.', syntax: 'Future<String> load() async {\n  await Future.delayed(Duration(milliseconds: 10));\n  return "ready";\n}', pitfalls: 'Heavy JSON parsing on the main isolate can drop Flutter frames — offload big CPU jobs with `Isolate.run()`.' }]
    ],
    r: [
      ['Vectors & Vectorized Math', 'print; <- assignment; c() vectors; 1-based indexing; vectorized arithmetic', 'rr1 rr2 rr4 rr5', { overview: 'In R, even a single number is a length-1 vector, indices start at 1, and arithmetic operates element-by-element across whole vectors automatically.', syntax: 'x <- c(10, 20, 30)\nmean(x)      # 20\nx * 2        # 20 40 60', pitfalls: 'R indices start at `1` (NOT `0`!), and `x[-1]` EXCLUDES the first element rather than grabbing the last!' }],
      ['Data Frames & Tidy Pipes', 'data.frame; $ column access; subsetting; |> native pipe; NA handling (na.rm=TRUE)', 'rr3 rr6 rr7', { overview: 'A `data.frame` stores tabular datasets with named typed columns. Missing values are `NA` — statistical functions return `NA` unless you pass `na.rm = TRUE`.', syntax: 'df <- data.frame(name = c("Ada", "Bob"), score = c(95, 88))\nmean(df$score)', pitfalls: '`mean(c(1, 2, NA))` returns `NA` unless you write `mean(c(1, 2, NA), na.rm = TRUE)`!' }],
      ['Statistics, Factors & Modeling', 'summary(); factor(); lm() linear regression; plotting concepts', 'rr8 rr9 rrP1', { overview: 'R\'s formula syntax `y ~ x` powers linear regression (`lm`), ANOVA, and statistical tests concisely.', syntax: 'summary(c(2, 4, 6, 8))\nmodel <- lm(y ~ x, data = df)', pitfalls: 'Check `str(df)` early to verify numeric columns weren\'t accidentally imported as character strings.' }]
    ],
    julia: [
      ['Foundations & Broadcasting', 'println; 1-based arrays; ranges; dot broadcasting f.(x); string interpolation $x', 'jl1 jl2 jl4 jl5', { overview: 'Julia combines Python-like syntax with LLVM JIT speed. Putting a dot `.` before any operator or function broadcasts it element-wise with zero temporary arrays (loop fusion).', syntax: 'xs = [1, 2, 3]\nys = xs .^ 2 .+ 1  # [2, 5, 10]', pitfalls: 'Julia arrays are 1-based (`xs[1]` is first, `xs[end]` is last) and column-major.' }],
      ['Functions & Multiple Dispatch', 'function...end; short f(x)=...; type annotations ::; multiple dispatch', 'jl3 jl6 jl7', { overview: 'Multiple dispatch picks the most specific compiled method based on the runtime types of ALL arguments — making generic scientific libraries compose seamlessly.', syntax: 'area(r::Float64) = pi * r^2\narea(w::Int, h::Int) = w * h', pitfalls: 'Avoid untyped global variables in performance-critical loops — wrap hot code inside functions so LLVM specializes types.' }],
      ['Structs, Comprehensions & Performance', 'struct vs mutable struct; comprehensions; Symbol; @time', 'jl8 jl9 jlP1', { overview: 'Immutable `struct`s stack-allocate with zero GC overhead. Comprehensions `[x^2 for x in 1:5]` match Python\'s readability at native C speed.', syntax: 'struct Point\n    x::Float64\n    y::Float64\nend', pitfalls: 'Remember the first call to a Julia function includes JIT compilation time — benchmark the second call!' }]
    ],
    perl: [
      ['Sigils & Strict Hygiene', 'print; $scalar @array %hash; use strict; use warnings; my scoping', 'pl1 pl2 pl4 pl5', { overview: 'Perl sigils tell you the container type at a glance: `$x` scalar, `@arr` array, `%map` hash. Always start scripts with `use strict; use warnings;` and declare variables with `my`.', syntax: 'use strict;\nuse warnings;\nmy @nums = (10, 20, 30);\nprint scalar(@nums), "\\n";', pitfalls: 'Evaluating an array in scalar context (`my $n = @arr`) returns its length!' }],
      ['Regular Expressions & Substitutions', '=~ match; !~ non-match; s/old/new/g; capture groups $1 $2; chomp', 'pl3 pl6 pl7', { overview: 'Perl invented modern PCRE regexes: `$line =~ /ERROR (\d+)/` matches and captures into `$1`. `chomp($line)` strips trailing newlines cleanly.', syntax: 'my $s = "port=80";\n$s =~ s/80/443/;\nprint $s; # port=443', pitfalls: 'Without `/g`, `s/a/b/` replaces only the FIRST match.' }],
      ['Hashes, References & One-Liners', 'hashes %h; $h{key}; perl -ne / -pe; $_ default variable', 'pl8 pl9 plP1', { overview: 'Perl\'s implicit topic variable `$_` makes one-liners like `perl -pe "s/foo/bar/g" file.txt` extraordinarily concise.', syntax: 'my %ports = (http => 80, https => 443);\nprint $ports{https};', pitfalls: 'Remember `$ports{https}` uses `$` (single scalar lookup) even though the hash is `%ports`!' }]
    ],
    awk: [
      ['Fields, Records & Patterns', '$0 whole line; $1..$NF fields; NR line number; -F delimiter', 'awk1 awk2 awk4', { overview: 'Every `awk` program is a list of `pattern { action }` rules run automatically on every input line.', syntax: 'awk -F: \'$3 == 0 { print $1 }\' /etc/passwd', pitfalls: 'Default field separator is runs of whitespace — pass `-F,` for CSVs or `-F:` for `/etc/passwd`.' }],
      ['BEGIN, END & Aggregations', 'BEGIN setup; END summary; summing columns; associative arrays', 'awk3 awk5 awk6', { overview: '`BEGIN` runs once before line 1; `END` runs once after the last line — ideal for totals and frequency histograms.', syntax: 'awk \'{ sum += $2 } END { print sum }\' data.txt', pitfalls: 'Uninitialized variables in `awk` default to `0` (in math) or `""` (in strings) automatically!' }],
      ['Regex Filtering & Log Reports', '/regex/ patterns; printf formatting; grouping counts by column', 'awk7 awk8 awkP1', { overview: 'Combining `/ERROR/` patterns with associative arrays (`counts[$1]++`) turns `awk` into an instant log-analysis engine.', syntax: 'awk \'/ERROR/ { c[$2]++ } END { for (k in c) print c[k], k }\' app.log', pitfalls: 'In `awk`, string concatenation is just writing expressions side by side (`$1 ":" $2`) — there is no `+` for strings!' }]
    ],
    sed: [
      ['Substitutions & Flags', 's/old/new/; g global flag; i case-insensitive; alternate delimiters s|a|b|', 'sed1 sed2 sed4', { overview: '`sed` edits text streams line by line. When replacing file paths containing `/`, switch delimiters to `s|/old|/new|g` to avoid leaning-toothpick backslashes.', syntax: 'sed \'s|/var/tmp|/tmp|g\' config.txt', pitfalls: 'By default `sed` prints to stdout and does NOT modify the file unless you pass `-i`.' }],
      ['Addressing, Printing & Deleting', '-n quiet mode; p print; d delete; line ranges 1,5p; /regex/d', 'sed3 sed5 sed6', { overview: '`sed -n "10,20p"` prints only lines 10–20. `sed "/^#/d"` strips comment lines cleanly.', syntax: 'sed -n \'1,5p\' file.txt\nsed \'/^$/d\' file.txt  # delete blank lines', pitfalls: 'Without `-n`, `p` prints matching lines TWICE (once from default output, once from `p`)!' }],
      ['Extended Regex & Backreferences', '-E extended regex; capture groups \\1; & matched text; multiple -e edits', 'sed7 sed8 sedP1', { overview: '`&` in the replacement stands for the entire matched text; `\\1` refers to the first `(...)` capture group (with `-E`).', syntax: 'sed -E \'s/([0-9]+)/[\\1]/g\'', pitfalls: 'macOS BSD `sed -i` requires an empty backup suffix `sed -i ""`, whereas GNU `sed` uses `-i` alone.' }]
    ],
    scheme: [
      ['S-Expressions & Prefix Evaluation', 'prefix notation (+ 1 2); define; quote \'; nested expressions', 'scheme1 scheme2 scheme4', { overview: 'In Scheme (Lisp), code and data share the exact same parenthesized list syntax: `(operator arg1 arg2 ...)`.', syntax: '(define (square x) (* x x))\n(square 6) ; => 36', pitfalls: 'Extra parentheses around a number like `((5))` try to CALL `5` as a function — every `(` means a call (unless quoted).' }],
      ['Pairs, Lists & Conditionals', 'cons/car/cdr; list; null?; if & cond', 'scheme5 scheme6 scheme7', { overview: 'Lists are singly linked chains of `cons` pairs ending in `\'()`. `car` takes the first element; `cdr` takes the rest.', syntax: '(car \'(10 20 30)) ; => 10\n(cdr \'(10 20 30)) ; => (20 30)', pitfalls: 'Always quote literal data lists with `\'(1 2 3)` so Scheme doesn\'t try to call `1` as a function.' }],
      ['Recursion, Lambdas & Higher-Order', 'recursion; tail recursion; lambda; map & filter; SICP abstractions', 'scheme3 scheme8 schemeP1', { overview: 'Scheme guarantees proper tail-call optimization (TCO), so tail-recursive functions run in $O(1)$ stack space — just like C loops!', syntax: '(map (lambda (x) (* x 2)) \'(1 2 3)) ; => (2 4 6)', pitfalls: 'Always write the base case (`(null? xs)`) first in recursive list functions.' }]
    ],
    prolog: [
      ['Facts, Atoms & Queries', 'facts ending in .; atoms (lowercase) vs Variables (Uppercase); ?- queries', 'prolog1 prolog2 prolog4', { overview: 'Prolog programs are databases of logical facts and rules. Lowercase identifiers are constants (atoms); Uppercase identifiers (`X`, `Parent`) are logic variables.', syntax: 'parent(ada, bob).\n?- parent(ada, Who).\n% Who = bob.', pitfalls: 'Every fact and rule MUST end with a period `.`!' }],
      ['Rules, Conjunction & Unification', ':- ("if"); comma , ("and"); semicolon ; ("or"); unification', 'prolog3 prolog5 prolog6', { overview: '`grandparent(X, Z) :- parent(X, Y), parent(Y, Z).` reads: "X is grandparent of Z IF X is parent of Y AND Y is parent of Z."', syntax: 'sibling(X, Y) :- parent(P, X), parent(P, Y), X \\= Y.', pitfalls: 'Forgetting `X \\= Y` lets Prolog unify someone as their own sibling!' }],
      ['Recursion, Backtracking & Lists', 'recursive rules (ancestor); [Head|Tail] lists; member/2; append/3; cut !', 'prolog7 prolog8 prologP1', { overview: 'Prolog lists decompose with `[Head|Tail]`, and built-in relations like `append(A, B, C)` work both forwards AND backwards!', syntax: 'ancestor(X, Y) :- parent(X, Y).\nancestor(X, Y) :- parent(X, Z), ancestor(Z, Y).', pitfalls: 'Put the base case before the recursive rule to avoid infinite left-recursion loops.' }]
    ],
    forth: [
      ['The Stack & RPN Arithmetic', 'data stack; RPN (2 3 +); . prints top; .S inspects stack', 'forth1 forth2 forth4', { overview: 'Forth has no operator precedence or parentheses — push numbers onto the stack, then run words that pop inputs and push results.', syntax: '3 4 + 2 * .  \\ prints 14', pitfalls: '`10 3 -` computes `10 - 3 = 7` (second minus top), NOT `3 - 10`.' }],
      ['Stack Manipulation Words', 'DUP; DROP; SWAP; OVER; ROT; stack comments ( a b -- c )', 'forth5 forth6 forth7', { overview: '`DUP` duplicates the top item, `SWAP` swaps the top two, `DROP` discards the top, and `OVER` copies the second item to the top.', syntax: '5 DUP * .  \\ 5 * 5 = 25', pitfalls: 'Popping from an empty stack causes stack underflow — always document stack effects `( before -- after )`.' }],
      ['Defining Words & Control Flow', ': name ... ; definitions; IF...ELSE...THEN; DO...LOOP', 'forth3 forth8 forthP1', { overview: '`: SQUARE DUP * ;` compiles a brand-new Forth word into the dictionary immediately. Note that Forth\'s `THEN` marks the *end* of an `IF` block (like `endif`)!', syntax: ': DOUBLE ( n -- 2n ) DUP + ;\n7 DOUBLE .  \\ prints 14', pitfalls: 'In Forth, `-1` (all bits 1) is TRUE and `0` is FALSE, and `THEN` ends an `IF`!' }]
    ],
    wat: [
      ['WebAssembly Stack Machine', 'S-expression .wat; i32.const; i32.add/sub/mul; stack order', 'wa1 wa2 wa4', { overview: 'WebAssembly is a portable binary instruction format compiled from C, Rust, Zig, or handwritten `.wat` text. Instructions push and pop typed values (`i32`, `i64`, `f32`, `f64`) on an operand stack.', syntax: '(i32.add (i32.const 3) (i32.const 4)) ;; pushes 7', pitfalls: 'WebAssembly is strictly typed: you cannot add an `i32` and an `f64` without an explicit conversion instruction.' }],
      ['Functions, Locals & Exports', '(module ...); (func ... (param) (result)); local.get; (export ...)', 'wa3 wa5 wa6', { overview: 'A `.wat` file contains a `(module ...)`. Functions declare typed `(param ...)` and `(result ...)` and must be `(export "name" ...)`ed for JavaScript or WASI to call them.', syntax: '(module\n  (func (export "add") (param $a i32) (param $b i32) (result i32)\n    (i32.add (local.get $a) (local.get $b))))', pitfalls: 'Forgetting `(export ...)` keeps the function private inside the module.' }],
      ['Linear Memory & Sandboxing', '(memory 1) 64KiB pages; i32.load/store; control flow (if/loop/block); security sandbox', 'wa7 wa8 waP1', { overview: 'Wasm modules run in a strict memory sandbox: linear memory is a bounds-checked array of 64KiB pages, completely isolated from the host process\'s pointers and call stack.', syntax: '(memory 1) ;; 1 page = 65536 bytes\n(i32.load (i32.const 0))', pitfalls: 'Because Wasm cannot touch the host OS directly, all I/O must be explicitly imported from JS or WASI.' }]
    ]
  };

  const lessons = [
    /* Node.js */
    L('nd4', 'nodejs', 1, 'Environment variables (process.env)', 'Node scripts read configuration and secrets from `process.env.PORT` instead of hardcoding them in source files.', { k: 'blank', code: 'const port = ___.env.PORT || 3000;', ans: [['process']], hint: 'Global Node object representing the running process.' }),
    L('nd5', 'nodejs', 2, 'Cross-platform paths with path.join', '`path.join("data", "logs", "app.log")` inserts `\\` on Windows and `/` on Linux automatically.', { k: 'blank', code: 'const path = require("path");\nconst full = path.___("data", "notes.txt");', ans: [['join']], hint: 'Method that joins path segments cleanly.' }),
    L('nd6', 'nodejs', 2, 'Async file reading (fs/promises)', 'Use `await fs.readFile("a.txt", "utf8")` so the event loop stays free for other requests while disk I/O runs.', { k: 'choice', q: 'Why should an Express/Node HTTP server avoid `fs.readFileSync()` inside request handlers?', opts: ['It blocks the single-threaded event loop for all concurrent users', 'It deletes the file after reading', 'It only works in browsers', 'It cannot read UTF-8'], a: 0 }),
    L('nd7', 'nodejs', 2, 'Binary data with Buffer', 'Node\'s `Buffer` handles raw bytes for TCP sockets, file streams, and crypto (`Buffer.from("hi").toString("hex")`).', { k: 'predict', code: 'console.log(Buffer.from("A").toString("hex"));', ans: ['41'], hint: 'ASCII A is 0x41.' }),
    L('nd8', 'nodejs', 2, 'EventEmitter', 'Many Node core classes (streams, servers) inherit from `EventEmitter`, listening with `.on("data", fn)` and firing with `.emit(...)`.', { k: 'blank', code: 'emitter.___("ready", () => console.log("go"));', ans: [['on', 'once']], hint: 'Method that registers an event listener.' }),
    L('nd9', 'nodejs', 2, 'Streaming with .pipe()', '`readStream.pipe(writeStream)` copies huge files with constant tiny memory usage and automatic backpressure.', { k: 'choice', q: 'Why is `fs.createReadStream(src).pipe(fs.createWriteStream(dst))` better than `readFile` for a 5 GB file?', opts: ['It processes small chunks with low RAM instead of loading all 5 GB into memory', 'It skips disk permissions', 'It encrypts the file', 'readFile cannot read binary'], a: 0 }),
    L('nd10', 'nodejs', 2, 'Minimal HTTP server', '`http.createServer((req, res) => { ... }).listen(3000)` starts a native HTTP server with zero dependencies.', { k: 'blank', code: 'const http = require("http");\nhttp.___((req, res) => res.end("ok")).listen(3000);', ans: [['createServer']], hint: 'Method on the http module that creates a server.' }),
    L('nd11', 'nodejs', 3, 'Microtasks vs Timers', 'Resolved Promise `.then()` callbacks (microtasks) ALWAYS run before `setTimeout(..., 0)` callbacks.', { k: 'predict', code: 'setTimeout(() => console.log("A"), 0);\nPromise.resolve().then(() => console.log("B"));\nconsole.log("C");', ans: ['C\nB\nA'], hint: 'Sync C, then microtask B, then timer A.' }),
    L('nd12', 'nodejs', 3, 'Preventing command injection', 'Pass arguments as an array to `execFile("git", ["status"])` instead of building a shell string for `exec(...)`.', { k: 'choice', q: 'Which `child_process` function avoids spawning a shell and prevents shell metacharacter injection?', opts: ['execFile(cmd, argsArray)', 'exec(cmdString)', 'eval(cmdString)', 'spawnShell(cmd)'], a: 0 }),
    P('ndP1', 'nodejs', 3, 'Project: Safe path traversal guard', 'Ensure a resolved file path stays inside `baseDir` before reading it.', { k: 'blank', code: 'const resolved = path.resolve(baseDir, userFile);\nif (!resolved.___(baseDir)) throw new Error("Blocked");', ans: [['startsWith']], hint: 'String method checking the prefix.' }),

    /* Haskell */
    L('hs4', 'haskell', 1, 'Currying & partial application', 'Every Haskell function takes one argument and returns a function: `add 1` is a function that adds 1!', { k: 'predict', code: 'add x y = x + y\ninc = add 1\nmain = print (inc 9)', ans: ['10'], hint: '1 + 9.' }),
    L('hs5', 'haskell', 1, 'Type signatures (::)', '`double :: Int -> Int` declares that `double` maps an `Int` to an `Int`.', { k: 'blank', code: 'square ___ Int -> Int\nsquare x = x * x', ans: [['::']], hint: 'Haskell "has type" operator.' }),
    L('hs6', 'haskell', 2, 'Cons (:) and lists', '`1 : [2, 3]` prepends `1` to `[2, 3]` in $O(1)$ time, producing `[1, 2, 3]`.', { k: 'predict', code: 'main = print (1 : [2, 3])', ans: ['[1,2,3]'], hint: 'Prepends 1 to the list.' }),
    L('hs7', 'haskell', 2, 'Pattern matching on lists', '`(x:xs)` splits a non-empty list into its head `x` and tail `xs`.', { k: 'predict', code: 'first (x:_) = x\nmain = print (first [7, 8, 9])', ans: ['7'], hint: 'Matches head x = 7.' }),
    L('hs8', 'haskell', 2, 'List comprehensions', '`[x * 2 | x <- [1, 2, 3]]` mirrors mathematical set-builder notation.', { k: 'predict', code: 'main = print [x * 2 | x <- [1, 2, 3]]', ans: ['[2,4,6]'], hint: 'Doubles 1, 2, and 3.' }),
    L('hs9', 'haskell', 2, 'Maybe (no null!)', '`Maybe a` is either `Just val` or `Nothing` — eliminating null pointer crashes at compile time.', { k: 'choice', q: 'In Haskell, what represents the absence of a value in `Maybe Int`?', opts: ['Nothing', 'null', 'nil', 'None'], a: 0 }),
    L('hs10', 'haskell', 2, 'Algebraic Data Types (data)', '`data Color = Red | Green | Blue` defines a sum type; variants can carry typed fields too.', { k: 'blank', code: '___ Status = Ok Int | Fail String', ans: [['data']], hint: 'Keyword defining a new algebraic data type.' }),
    L('hs11', 'haskell', 3, 'Typeclasses (Eq, Ord, Show)', 'A constraint like `Eq a => a -> a -> Bool` guarantees type `a` supports `==`.', { k: 'choice', q: 'Which Haskell typeclass lets values be converted to a String with `show`?', opts: ['Show', 'Print', 'Display', 'ToString'], a: 0 }),
    L('hs12', 'haskell', 3, 'Laziness & infinite lists', 'Because Haskell evaluates lazily, `[1..]` is an infinite list and `take 3 [1..]` finishes immediately!', { k: 'predict', code: 'main = print (take 3 [10, 20 ..])', ans: ['[10,20,30]'], hint: 'First 3 elements of 10, 20, 30, ...' }),
    L('hs13', 'haskell', 3, 'Functors (fmap)', '`fmap (+1) (Just 5)` applies `(+1)` inside the `Maybe` container, yielding `Just 6` (and `Nothing` stays `Nothing`).', { k: 'predict', code: 'main = print (fmap (+1) (Just 5))', ans: ['Just 6'], hint: 'Applies +1 inside Just.' }),
    P('hsP1', 'haskell', 3, 'Project: Pure filter + sum pipeline', 'Sum all even numbers from 1 to 6 using `filter` and `sum`.', { k: 'predict', code: 'main = print (sum (filter even [1..6]))', ans: ['12'], hint: '2 + 4 + 6.' }),

    /* Zig */
    L('zg4', 'zig', 1, 'const by default', 'Zig requires `const` for values that do not change (and warns/errors if a `var` is never mutated).', { k: 'blank', code: '___ pi: f64 = 3.14159;', ans: [['const']], hint: 'Immutable binding keyword.' }),
    L('zg5', 'zig', 1, 'Explicit integer widths', 'Zig lets you specify any bit width: `u8`, `i32`, `u64`, even `u7` or `u12` for hardware bitfields!', { k: 'choice', q: 'What is the Zig type for an unsigned 8-bit byte?', opts: ['u8', 'byte', 'uint8_t', 'char'], a: 0 }),
    L('zg6', 'zig', 2, 'Optionals (?T) & orelse', '`const v = maybe orelse 10;` unwraps an optional or uses `10` when it is `null`.', { k: 'blank', code: 'const x: ?i32 = null;\nconst y = x ___ 42;', ans: [['orelse']], hint: 'Zig keyword for optional fallback.' }),
    L('zg7', 'zig', 2, 'Error unions (!T) and try', '`try fn()` unwraps the value if `fn()` succeeded, or immediately returns the error to the caller.', { k: 'blank', code: 'const f = ___ openConfig();', ans: [['try']], hint: 'Keyword that propagates errors.' }),
    L('zg8', 'zig', 2, 'Slices carry their length', 'A Zig slice `[]const u8` bundles a pointer AND `.len`, preventing C\'s buffer-overread mistakes.', { k: 'choice', q: 'What two things does a Zig slice `[]const u8` contain?', opts: ['A pointer and a length (.len)', 'A null terminator only', 'A heap allocator and GC handle', 'A file descriptor'], a: 0 }),
    L('zg9', 'zig', 2, 'defer for cleanup', '`defer` runs right before the enclosing block exits — keeping allocation and `free` right next to each other.', { k: 'blank', code: 'const buf = try alloc.alloc(u8, 32);\n___ alloc.free(buf);', ans: [['defer']], hint: 'Schedules cleanup at scope exit.' }),
    L('zg10', 'zig', 3, 'errdefer for rollback', '`errdefer` runs ONLY if the function exits with an error — preventing partial-init memory leaks.', { k: 'choice', q: 'When does an `errdefer` statement execute in Zig?', opts: ['Only when the surrounding scope returns an error', 'Always on every exit', 'At compile time', 'Never in release mode'], a: 0 }),
    L('zg11', 'zig', 3, 'Explicit Allocators', 'Zig has no hidden global heap allocator — functions accept an `std.mem.Allocator` explicitly.', { k: 'choice', q: 'Why do Zig standard library functions take an `Allocator` parameter?', opts: ['So callers have full control over memory allocation strategy and leak testing', 'Because Zig cannot use RAM', 'To require a garbage collector', 'Only for Windows'], a: 0 }),
    L('zg12', 'zig', 3, 'Built-in unit tests', 'Zig has `test "name" { ... }` blocks built directly into the language and run with `zig test`.', { k: 'blank', code: '___ "addition works" {\n    try std.testing.expectEqual(4, 2 + 2);\n}', ans: [['test']], hint: 'Built-in keyword for a unit test block.' }),
    P('zgP1', 'zig', 3, 'Project: Comptime generic max', 'Fill in the keyword that makes `T: type` resolve at compile time.', { k: 'blank', code: 'fn max(___ T: type, a: T, b: T) T {\n    return if (a > b) a else b;\n}', ans: [['comptime']], hint: 'Zig\'s compile-time evaluation keyword.' }),

    /* Elixir */
    L('ex4', 'elixir', 1, 'Atoms & {:ok, value} tuples', 'Atoms like `:ok` and `:error` are constants whose value is their own name, commonly paired in `{:ok, result}` tuples.', { k: 'blank', code: '{___, val} = {:ok, 42}', ans: [[':ok']], hint: 'The atom matching :ok.' }),
    L('ex5', 'elixir', 1, 'The match operator =', 'In Elixir, `=` matches the left pattern against the right value: `[a, b] = [10, 20]` binds `a=10, b=20`.', { k: 'predict', code: '[a, b] = [3, 7]\nIO.puts(a + b)', ans: ['10'], hint: '3 + 7.' }),
    L('ex6', 'elixir', 1, 'String interpolation', 'Elixir interpolates expressions inside double quotes with `#{...}`.', { k: 'predict', code: 'n = 5\nIO.puts("n=#{n * 2}")', ans: ['n=10'], hint: '5 * 2 = 10.' }),
    L('ex7', 'elixir', 2, 'Enum.map & Enum.filter', '`Enum.filter([1, 2, 3, 4], fn x -> rem(x, 2) == 0 end)` keeps even numbers.', { k: 'predict', code: '[1, 2, 3] |> Enum.map(fn x -> x * 10 end) |> Enum.sum() |> IO.puts()', ans: ['60'], hint: '10 + 20 + 30.' }),
    L('ex8', 'elixir', 2, 'Maps & keyword lists', '`%{name: "Ada", age: 36}` creates a Map; access atom keys cleanly with `user.name`.', { k: 'predict', code: 'u = %{name: "Ada", age: 36}\nIO.puts(u.name)', ans: ['Ada'], hint: 'Reads the :name key.' }),
    L('ex9', 'elixir', 2, 'Modules & functions', 'Functions live inside `defmodule Name do ... end` blocks and return their last expression.', { k: 'blank', code: '___ Math do\n  def add(a, b), do: a + b\nend', ans: [['defmodule']], hint: 'Keyword that defines an Elixir module.' }),
    L('ex10', 'elixir', 2, 'Function guards (when)', 'Guards like `def sign(n) when n > 0, do: :pos` refine pattern matching with pure checks.', { k: 'blank', code: 'def zero?(n) ___ n == 0, do: true', ans: [['when']], hint: 'Keyword introducing a guard clause.' }),
    L('ex11', 'elixir', 2, 'case pattern matching', '`case` matches a value against multiple patterns top to bottom.', { k: 'predict', code: 'res = {:ok, 99}\ncase res do\n  {:ok, v} -> IO.puts(v)\n  _ -> IO.puts(0)\nend', ans: ['99'], hint: 'Matches {:ok, v} with v = 99.' }),
    L('ex12', 'elixir', 3, 'Processes: spawn, send, receive', '`spawn` creates a lightweight BEAM process (~2KB) that communicates only via `send` and `receive`.', { k: 'choice', q: 'How do two Elixir processes communicate on the BEAM VM?', opts: ['By sending immutable messages via send/receive', 'By mutating shared global pointers', 'Via OS shared memory locks', 'Via SQL tables'], a: 0 }),
    P('exP1', 'elixir', 3, 'Project: Pipe transformation', 'Chain `String.trim` and `String.upcase` using the pipe operator.', { k: 'predict', code: '"  elixir  " |> String.trim() |> String.upcase() |> IO.puts()', ans: ['ELIXIR'], hint: 'Trims spaces, then uppercases.' }),

    /* Scala */
    L('sc4', 'scala', 1, 'String interpolation s"..."', 'Prefix a string with `s` to embed `$name` or `${expr}`.', { k: 'predict', code: 'val x = 4\nprintln(s"v=${x * 3}")', ans: ['v=12'], hint: '4 * 3.' }),
    L('sc5', 'scala', 2, 'filter and map', 'Immutable collections chain cleanly with `_` placeholder lambdas: `xs.filter(_ > 2)`.', { k: 'predict', code: 'println(List(1, 2, 3, 4).filter(_ > 2).sum)', ans: ['7'], hint: '3 + 4.' }),
    L('sc6', 'scala', 2, 'Immutable Maps', '`Map("a" -> 1, "b" -> 2)` creates an immutable Map; `.getOrElse("c", 0)` handles missing keys safely.', { k: 'predict', code: 'val m = Map("a" -> 10)\nprintln(m.getOrElse("b", 5))', ans: ['5'], hint: '"b" is absent, so 5.' }),
    L('sc7', 'scala', 2, 'Case classes', '`case class Point(x: Int, y: Int)` provides value equality, `copy`, and pattern matching automatically.', { k: 'predict', code: 'case class Pt(x: Int, y: Int)\nprintln(Pt(1, 2) == Pt(1, 2))', ans: ['true'], hint: 'Case classes compare by value.' }),
    L('sc8', 'scala', 2, 'Option: Some and None', '`Option[T]` replaces `null` with `Some(value)` or `None`.', { k: 'predict', code: 'val o: Option[Int] = None\nprintln(o.getOrElse(42))', ans: ['42'], hint: 'None falls back to 42.' }),
    L('sc9', 'scala', 3, 'Pattern matching with match', '`match` destructures values, types, and case classes exhaustively.', { k: 'blank', code: 'val label = n ___ {\n  case 0 => "zero"\n  case _ => "nonzero"\n}', ans: [['match']], hint: 'Scala pattern matching keyword.' }),

    /* Dart */
    L('da4', 'dart', 1, 'Null safety (? and ??)', '`String? name = null; print(name ?? "Anon");` handles nullable values safely at compile time.', { k: 'predict', code: 'String? s = null;\nprint(s ?? "ok");', ans: ['ok'], hint: 's is null, so ?? gives "ok".' }),
    L('da5', 'dart', 1, 'String interpolation', 'Embed `$name` or `${a + b}` inside Dart strings.', { k: 'predict', code: 'final a = 2, b = 5;\nprint("${a + b}");', ans: ['7'], hint: '2 + 5.' }),
    L('da6', 'dart', 2, 'where and map on Lists', 'Dart uses `.where(...)` (like `filter`) and `.map(...)` on iterables.', { k: 'predict', code: 'final n = [1, 2, 3, 4].where((x) => x > 2).length;\nprint(n);', ans: ['2'], hint: '3 and 4 match.' }),
    L('da7', 'dart', 2, 'Named parameters & required', '`void connect({required String host, int port = 443})` makes call sites self-documenting.', { k: 'blank', code: 'void greet({___ String name}) { print(name); }', ans: [['required']], hint: 'Modifier making a named parameter mandatory.' }),
    L('da8', 'dart', 2, 'const constructors', '`const` objects are canonicalized at compile time — Flutter uses `const Text("Hi")` to skip unnecessary widget rebuilds.', { k: 'choice', q: 'Why does Flutter encourage `const` widgets whenever possible?', opts: ['Compile-time constants avoid unnecessary allocations and widget rebuilds', 'const widgets run on the server', 'const disables null safety', 'Widgets cannot render without const'], a: 0 }),
    L('da9', 'dart', 3, 'Future & async/await', 'Async functions return `Future<T>` and suspend cleanly with `await`.', { k: 'blank', code: '___<int> fetchCode() async {\n  return 200;\n}', ans: [['Future']], hint: 'Dart\'s Promise/Task type.' }),
    P('daP1', 'dart', 3, 'Project: Null-safe getter', 'Safely read `user?.name` with a fallback.', { k: 'blank', code: 'final display = user___.name ?? "Guest";', ans: [['?']], hint: 'Null-aware access operator.' }),

    /* R */
    L('rr4', 'r', 1, 'Vectorized arithmetic', 'Multiplying a vector by 2 multiplies every element at once without writing a loop.', { k: 'predict', code: 'v <- c(2, 4, 6)\nprint(sum(v * 2))', ans: ['24'], hint: '(2+4+6)*2 = 24.' }),
    L('rr5', 'r', 1, '1-based indexing', 'R indices start at 1: `v[1]` is the first element.', { k: 'predict', code: 'v <- c(10, 20, 30)\nprint(v[2])', ans: ['20'], hint: 'Index 2 is 20.' }),
    L('rr6', 'r', 2, 'Handling missing data (NA)', 'Pass `na.rm = TRUE` to `mean()` or `sum()` to ignore `NA` values.', { k: 'blank', code: 'mean(c(2, 4, NA), ___ = TRUE)', ans: [['na.rm']], hint: 'Parameter name to remove NAs.' }),
    L('rr7', 'r', 2, 'Selecting data frame columns ($)', '`df$score` extracts the `score` column as a vector.', { k: 'blank', code: 'df <- data.frame(x = c(1, 2, 3))\nmean(df___x)', ans: [['$']], hint: 'Operator that extracts a named column.' }),
    L('rr8', 'r', 2, 'Logical filtering', '`v[v > 5]` returns only elements greater than 5.', { k: 'predict', code: 'v <- c(3, 8, 2, 9)\nprint(length(v[v > 5]))', ans: ['2'], hint: '8 and 9 are > 5.' }),
    L('rr9', 'r', 3, 'Linear models with lm()', '`lm(y ~ x, data = df)` fits an ordinary least-squares regression model.', { k: 'choice', q: 'In R, what does the formula `price ~ sqft` mean inside `lm(price ~ sqft, data = homes)`?', opts: ['Model price as a function of sqft', 'Divide price by sqft', 'Check if price equals sqft', 'Delete sqft from homes'], a: 0 }),
    P('rrP1', 'r', 3, 'Project: Native pipe summary', 'Pipe a vector into `sum()` using R 4.1\'s native pipe `|>`.', { k: 'predict', code: 'c(5, 10, 15) |> sum() |> print()', ans: ['30'], hint: '5 + 10 + 15.' }),

    /* Julia */
    L('jl4', 'julia', 1, '1-based arrays & end', 'Julia arrays start at index `1` and `arr[end]` gets the last element.', { k: 'predict', code: 'a = [10, 20, 30]\nprintln(a[1] + a[end])', ans: ['40'], hint: '10 + 30.' }),
    L('jl5', 'julia', 2, 'Dot broadcasting (.)', 'Putting `.` before an operator applies it element-wise: `[1, 2, 3] .+ 10` gives `[11, 12, 13]`.', { k: 'predict', code: 'println(sum([1, 2, 3] .* 2))', ans: ['12'], hint: '2 + 4 + 6.' }),
    L('jl6', 'julia', 2, 'Short-form functions', '`f(x) = x^2 + 1` defines a function in one clean mathematical line.', { k: 'predict', code: 'f(x) = x^2 + 1\nprintln(f(4))', ans: ['17'], hint: '16 + 1.' }),
    L('jl7', 'julia', 3, 'Multiple dispatch', 'Defining `g(x::Int)` and `g(x::String)` lets Julia dispatch to the exact specialized method at runtime.', { k: 'choice', q: 'What is Julia\'s core paradigm for choosing which method implementation to call?', opts: ['Multiple dispatch (based on the types of all arguments)', 'Single inheritance only', 'Dynamic prototypes', 'Manual pointers'], a: 0 }),
    L('jl8', 'julia', 2, 'Array comprehensions', '`[x^2 for x in 1:4]` builds `[1, 4, 9, 16]` at native speed.', { k: 'predict', code: 'println(sum([x^2 for x in 1:3]))', ans: ['14'], hint: '1 + 4 + 9.' }),
    L('jl9', 'julia', 3, 'Immutable structs', '`struct Pt; x::Int; y::Int; end` is immutable by default for peak CPU cache performance.', { k: 'blank', code: '___ Vec2\n    x::Float64\n    y::Float64\nend', ans: [['struct']], hint: 'Keyword for a composite type.' }),
    P('jlP1', 'julia', 3, 'Project: Broadcasted transform', 'Use `.^` to square every element of `[2, 3]` and sum them.', { k: 'predict', code: 'println(sum([2, 3] .^ 2))', ans: ['13'], hint: '4 + 9.' }),

    /* Perl */
    L('pl4', 'perl', 1, 'Sigils ($ @ %)', '`$x` is a scalar, `@a` is an array, `%h` is a hash.', { k: 'choice', q: 'Which sigil declares a hash (dictionary) in Perl?', opts: ['%', '@', '$', '&'], a: 0 }),
    L('pl5', 'perl', 1, 'Lexical variables with my', 'Always declare variables with `my $x = 1;` alongside `use strict; use warnings;`.', { k: 'blank', code: '___ $name = "Ada";\nprint "$name\\n";', ans: [['my']], hint: 'Two-letter lexical scoping keyword.' }),
    L('pl6', 'perl', 2, 'Substitution s///g', '`$s =~ s/cat/dog/g;` replaces every `"cat"` with `"dog"` inside `$s`.', { k: 'predict', code: 'my $s = "a-b-c";\n$s =~ s/-/:/g;\nprint $s;', ans: ['a:b:c'], hint: 'Replaces all dashes with colons.' }),
    L('pl7', 'perl', 2, 'chomp removes trailing newline', '`chomp($line)` safely removes the trailing newline character without touching other characters.', { k: 'blank', code: '___($line);', ans: [['chomp']], hint: 'Built-in that strips the trailing newline.' }),
    L('pl8', 'perl', 2, 'Hashes & lookup', 'Look up a single value in `%ports` with `$ports{ssh}`.', { k: 'predict', code: 'my %p = (ssh => 22, http => 80);\nprint $p{ssh};', ans: ['22'], hint: 'Value for key ssh.' }),
    L('pl9', 'perl', 3, 'One-liners (-pe and -ne)', '`perl -ne` loops over every line of input into `$_`; `perl -pe` also prints `$_` automatically after each line.', { k: 'choice', q: 'What is the difference between `perl -ne` and `perl -pe`?', opts: ['-pe automatically prints $_ after each line; -ne does not', '-ne is for numbers only', '-pe disables regex', 'They are identical'], a: 0 }),
    P('plP1', 'perl', 3, 'Project: Regex capture $1', 'Extract the port number using a capture group `(\\d+)` and `$1`.', { k: 'predict', code: 'my $s = "port:443";\n$s =~ /port:(\\d+)/;\nprint $1;', ans: ['443'], hint: '$1 holds the digits captured in ().' }),

    /* awk */
    L('awk4', 'awk', 1, 'Field separator -F', 'Pass `-F,` to split CSV columns on commas instead of whitespace.', { k: 'blank', code: 'awk ___ \'{ print $2 }\' data.csv', ans: [['-F,', '-F","', '-F\',\'']], hint: 'Flag setting comma as field separator.' }),
    L('awk5', 'awk', 2, 'BEGIN and END blocks', '`BEGIN { ... }` runs before any input lines; `END { ... }` runs after the last line.', { k: 'blank', code: 'awk \'{ s += $1 } ___ { print s }\' nums.txt', ans: [['END']], hint: 'Block that runs after all lines are read.' }),
    L('awk6', 'awk', 2, 'Filtering with conditions', '`awk \'$2 > 100 { print $1 }\'` prints column 1 only on rows where column 2 exceeds 100.', { k: 'predict', code: '# Input:\n# a 50\n# b 150\nawk \'$2 > 100 { print $1 }\'', ans: ['b'], hint: 'Only row b has $2 > 100.' }),
    L('awk7', 'awk', 2, 'Regex patterns', '`awk \'/ERROR/ { n++ } END { print n }\'` counts lines matching `ERROR`.', { k: 'predict', code: '# Input:\n# INFO ok\n# ERROR bad\n# ERROR fail\nawk \'/ERROR/ { n++ } END { print n }\'', ans: ['2'], hint: '2 lines match ERROR.' }),
    L('awk8', 'awk', 3, 'Associative arrays for grouping', '`c[$1]++` counts how many times each distinct value appears in column 1.', { k: 'choice', q: 'In `awk \'{ c[$1]++ } END { for (k in c) print k, c[k] }\'`, what is `c`?', opts: ['An associative array (hash map) counting each unique $1 value', 'A fixed 10-element array', 'A file handle', 'A regex flag'], a: 0 }),
    P('awkP1', 'awk', 3, 'Project: Sum a column', 'Complete this `awk` command to sum column 3 and print the total at the end.', { k: 'blank', code: 'awk \'{ total += ___ } END { print total }\' sales.txt', ans: [['$3']], hint: 'Third field on each line.' }),

    /* sed */
    L('sed4', 'sed', 1, 'Alternate delimiters', 'Use `s|/old|/new|g` when your text contains `/` slashes.', { k: 'predict', code: 'echo "/a/b" | sed \'s|/a|/x|\'', ans: ['/x/b'], hint: 'Replaces /a with /x.' }),
    L('sed5', 'sed', 2, 'Deleting lines with d', '`sed \'/^#/d\'` deletes every line starting with `#`.', { k: 'blank', code: 'sed \'/^#/___\' config.ini', ans: [['d']], hint: 'Single-letter sed delete command.' }),
    L('sed6', 'sed', 2, 'Line ranges', '`sed -n \'2,4p\'` prints only lines 2 through 4.', { k: 'predict', code: '# Input lines: a, b, c, d\nsed -n \'2,3p\'', ans: ['b\nc'], hint: 'Lines 2 and 3.' }),
    L('sed7', 'sed', 2, 'Matched text (&)', 'In the replacement string, `&` inserts the whole text that matched the pattern.', { k: 'predict', code: 'echo "42" | sed \'s/[0-9][0-9]/[&]/\'', ans: ['[42]'], hint: '& becomes 42.' }),
    L('sed8', 'sed', 3, 'Extended regex (-E) & capture \\1', '`sed -E \'s/([a-z]+)=([0-9]+)/\\2:\\1/\'` swaps captured groups.', { k: 'predict', code: 'echo "port=80" | sed -E \'s/([a-z]+)=([0-9]+)/\\2:\\1/\'', ans: ['80:port'], hint: '\\2 is 80, \\1 is port.' }),
    P('sedP1', 'sed', 3, 'Project: Global case-insensitive replace', 'Replace every `"error"` regardless of case with `"WARN"` using `gi`.', { k: 'blank', code: 'sed \'s/error/WARN/___\' app.log', ans: [['gi', 'ig']], hint: 'Global + case-insensitive flags.' }),

    /* Scheme */
    L('scheme4', 'scheme', 1, 'define variables & functions', '`(define (double x) (* x 2))` defines a function `double`.', { k: 'predict', code: '(define (double x) (* x 2))\n(display (double 9))', ans: ['18'], hint: '9 * 2.' }),
    L('scheme5', 'scheme', 2, 'cons, car, and cdr', '`car` returns the first element of a list; `cdr` returns the rest.', { k: 'predict', code: '(display (car (cdr \'(10 20 30))))', ans: ['20'], hint: 'cdr is (20 30), car is 20.' }),
    L('scheme6', 'scheme', 2, 'Conditionals (if & cond)', '`(if test then-expr else-expr)` evaluates only the chosen branch.', { k: 'predict', code: '(display (if (> 5 3) "yes" "no"))', ans: ['yes'], hint: '5 > 3 is true.' }),
    L('scheme7', 'scheme', 2, 'Empty list & null?', '`(null? \'())` is `#t` (true); non-empty lists return `#f`.', { k: 'blank', code: '(define (empty-list? xs) (___ xs))', ans: [['null?']], hint: 'Scheme predicate testing for the empty list.' }),
    L('scheme8', 'scheme', 3, 'lambda & map', '`(map (lambda (x) (+ x 1)) \'(1 2 3))` produces `(2 3 4)`.', { k: 'predict', code: '(display (map (lambda (x) (* x x)) \'(2 3)))', ans: ['(4 9)'], hint: 'Squares 2 and 3.' }),
    P('schemeP1', 'scheme', 3, 'Project: Recursive list length', 'Complete the base case for recursive list length.', { k: 'blank', code: '(define (len xs)\n  (if (null? xs) ___ (+ 1 (len (cdr xs)))))', ans: [['0']], hint: 'Length of an empty list.' }),

    /* Prolog */
    L('prolog4', 'prolog', 1, 'Atoms vs Variables', 'Lowercase `ada` is an atom (constant); Uppercase `X` is a logic variable that Prolog tries to unify.', { k: 'choice', q: 'In Prolog, which of these is a logic VARIABLE (not an atom)?', opts: ['Person', 'person', 'ada', '42'], a: 0 }),
    L('prolog5', 'prolog', 2, 'Conjunction (,) in rules', 'A comma `,` inside a rule body means logical AND.', { k: 'blank', code: 'grandparent(X, Z) :- parent(X, Y) ___ parent(Y, Z).', ans: [[',']], hint: 'Logical AND operator in Prolog.' }),
    L('prolog6', 'prolog', 2, 'Unification (=)', '`[H|T] = [1, 2, 3]` unifies `H = 1` and `T = [2, 3]`.', { k: 'predict', code: '?- [H|T] = [10, 20, 30].\n% What does H unify with?', ans: ['10'], hint: 'H is the head of the list.' }),
    L('prolog7', 'prolog', 3, 'Backtracking', 'When a goal fails, Prolog automatically backtracks to the last choice point and tries alternative facts/rules.', { k: 'choice', q: 'What does Prolog do when one branch of a rule fails to unify?', opts: ['Backtracks automatically to try the next matching fact or rule', 'Crashes with an exception', 'Exits the program', 'Skips to main()'], a: 0 }),
    L('prolog8', 'prolog', 3, 'Recursive relations', 'Transitive relations like `ancestor(X, Y)` need a base rule (`parent(X, Y)`) and a recursive rule (`parent(X, Z), ancestor(Z, Y)`).', { k: 'blank', code: 'ancestor(X, Y) :- parent(X, Y).\nancestor(X, Y) :- parent(X, Z), ___(Z, Y).', ans: [['ancestor']], hint: 'Recursive call to ancestor.' }),
    P('prologP1', 'prolog', 3, 'Project: List membership base case', 'An item `X` is a member of `[X|_]` (the head matches `X`).', { k: 'blank', code: 'my_member(X, [___|_]).\nmy_member(X, [_|T]) :- my_member(X, T).', ans: [['X']], hint: 'Variable matching the head element.' }),

    /* Forth */
    L('forth4', 'forth', 1, 'Chaining RPN operations', '`2 3 + 4 * .` computes `(2 + 3) * 4 = 20`.', { k: 'predict', code: '2 3 + 4 * .', ans: ['20'], hint: '5 * 4.' }),
    L('forth5', 'forth', 2, 'DUP duplicates the top', '`DUP` copies the top stack item: `6 DUP * .` prints `36`.', { k: 'predict', code: '6 DUP * .', ans: ['36'], hint: '6 * 6.' }),
    L('forth6', 'forth', 2, 'SWAP exchanges the top two', '`SWAP` reverses the top two items: `3 10 SWAP - .` computes `10 - 3 = 7`.', { k: 'predict', code: '3 10 SWAP - .', ans: ['7'], hint: 'SWAP turns (3 10) into (10 3), then 10 - 3.' }),
    L('forth7', 'forth', 2, 'DROP and OVER', '`DROP` discards the top item; `OVER` copies the second item onto the top.', { k: 'predict', code: '4 9 DROP .', ans: ['4'], hint: '9 is dropped, leaving 4.' }),
    L('forth8', 'forth', 3, 'Conditionals (IF ... THEN)', 'In Forth, `THEN` closes an `IF` block (it does NOT start it!).', { k: 'choice', q: 'In Forth, which keyword marks the END of an `IF` block?', opts: ['THEN', 'ENDIF', 'END', '}'], a: 0 }),
    P('forthP1', 'forth', 3, 'Project: Define a CUBE word', 'Define `CUBE` (`n^3`) using `DUP DUP * *`.', { k: 'predict', code: ': CUBE DUP DUP * * ;\n3 CUBE .', ans: ['27'], hint: '3 * 3 * 3.' }),

    /* WebAssembly (wat) */
    L('wa4', 'wat', 1, 'Stack operations', '`(i32.mul (i32.const 6) (i32.const 7))` pushes 6 and 7, then multiplies them to leave 42.', { k: 'predict', code: '(i32.mul (i32.const 6) (i32.const 7))\n;; top of stack?', ans: ['42'], hint: '6 * 7.' }),
    L('wa5', 'wat', 2, 'Reading parameters with local.get', '`local.get $a` pushes parameter `$a` onto the operand stack.', { k: 'blank', code: '(func (param $x i32) (result i32)\n  (i32.add (___.get $x) (i32.const 1)))', ans: [['local']], hint: 'Instruction prefix for reading a parameter or local.' }),
    L('wa6', 'wat', 2, 'Exporting a function', '`(export "add")` exposes a Wasm function so JavaScript or WASI can call it.', { k: 'blank', code: '(func (___ "double") (param $n i32) (result i32)\n  (i32.mul (local.get $n) (i32.const 2)))', ans: [['export']], hint: 'Keyword making a function visible outside the module.' }),
    L('wa7', 'wat', 3, 'Linear memory pages', 'WebAssembly linear memory grows in fixed 64 KiB (65,536-byte) pages declared with `(memory 1)`.', { k: 'choice', q: 'How large is 1 page of WebAssembly linear memory?', opts: ['64 KiB (65,536 bytes)', '4 KiB', '1 MB', '16 bytes'], a: 0 }),
    L('wa8', 'wat', 3, 'Memory sandboxing', 'Out-of-bounds reads or writes in Wasm linear memory trap immediately instead of corrupting host browser memory.', { k: 'choice', q: 'What happens if a WebAssembly module tries to read past the end of its linear memory?', opts: ['It traps immediately with a runtime error (cannot escape the sandbox)', 'It reads the host OS kernel', 'It silently returns 0', 'It allocates unlimited RAM'], a: 0 }),
    P('waP1', 'wat', 3, 'Project: Trace a Wasm function', 'What does `(i32.sub (i32.const 20) (i32.mul (i32.const 3) (i32.const 4)))` return?', { k: 'predict', code: '(i32.sub (i32.const 20) (i32.mul (i32.const 3) (i32.const 4)))', ans: ['8'], hint: '20 - (3 * 4).' })
  ];

  /* Track metadata for the remaining 48 Playground & Esolang languages so every single language has a track & syllabus */
  const extraTracks = {
    basic: ['Foundations & Visual', 'CS 102', 'Classic home-computer BASIC: line numbers, PRINT, LET, loops, and GOTO.'],
    masm: ['Systems & Low-Level', 'CS 251', 'Microsoft Macro Assembler (x86/x64) with .data/.code sections and Windows ABI.'],
    fsharp: ['Functional & Logic', 'CS 331', 'Functional-first .NET programming: immutable let, |> pipes, discriminated unions, and pattern matching.'],
    vbnet: ['Application & Enterprise', 'CS 203', 'Visual Basic on .NET: readable English-like syntax, Option Strict, and Windows/Office tooling.'],
    batch: ['Shell & Automation', 'CS 186', 'Windows CMD .bat scripting: @echo off, SET, %VAR%, FOR loops, and legacy automation.'],
    vbscript: ['Shell & Automation', 'CS 187', 'Classic Windows Script Host VBScript for legacy admin and security log forensics.'],
    jscript: ['Shell & Automation', 'CS 188', 'Microsoft\'s WSH JScript engine, important for Windows administration and malware analysis.'],
    fish: ['Shell & Automation', 'CS 181', 'The Friendly Interactive Shell: sane quoting, `set` variables, autosuggestions, and clean `for ... end`.'],
    nim: ['Systems & Low-Level', 'CS 326', 'Python-like indentation compiled to fast native C/C++ with macros and memory safety.'],
    commonlisp: ['Functional & Logic', 'CS 302', 'ANSI Common Lisp: homoiconic code-as-data, CLOS, conditions, and hygienic/unhygienic macros.'],
    clojure: ['Functional & Logic', 'CS 303', 'Modern Lisp on the JVM: persistent immutable data structures, atoms, and REPL-driven design.'],
    erlang: ['Functional & Logic', 'CS 334', 'Telecom-grade concurrency on the BEAM VM: actor processes, pattern matching, and 99.9999999% uptime.'],
    ocaml: ['Functional & Logic', 'CS 332', 'Fast industrial ML: algebraic types, exhaustive pattern matching, modules, and native compilation.'],
    fortran: ['Data & Scientific', 'SCI 201', 'The original high-level scientific language powering supercomputers, CFD, and weather models.'],
    cobol: ['Application & Enterprise', 'CS 209', 'COmmon Business-Oriented Language: divisions, PIC clauses, and financial mainframe batch processing.'],
    pascal: ['Foundations & Visual', 'CS 103', 'Niklaus Wirth\'s structured teaching language: `begin`/`end`, `:=`, and strong static typing.'],
    ada: ['Systems & Low-Level', 'CS 360', 'High-integrity safety-critical engineering for aerospace, rail, and defense with range-checked types.'],
    d: ['Systems & Low-Level', 'CS 327', 'Systems power with slices, garbage collection (optional), and compile-time function execution (CTFE).'],
    crystal: ['Web & Scripting', 'CS 213', 'Ruby\'s expressive syntax compiled to fast native LLVM binaries with static type inference.']
  };
  for (const [id, [track, code, summary]] of Object.entries(extraTracks)) {
    meta[id] = { code, track, hours: '8–15 hrs', prereq: 'None', summary, outcomes: ['Understand the core syntax, idioms, and mental model of the language', 'Practice with interactive lessons and AI-guided deep dives'], resources: [{ name: 'Learn X in Y Minutes', kind: 'Free Community Reference (CC)', url: 'https://learnxinyminutes.com/' }] };
  }

  const esolangs = ['bf','ook','cow','befunge93','funge98','malbolge','piet','chicken','intercal','spl','chef','whitespace','unlambda','lolcode','arnoldc','rockstar','emojicode','false','thue','underload','deadfish','slashes','brainflak','hq9','fractran','bct','whenever','hexagony','velato'];
  esolangs.forEach((id, i) => {
    meta[id] = {
      code: 'ESO ' + (101 + i),
      track: 'Esoteric & Theory',
      hours: '2–5 hrs',
      prereq: 'Curiosity and a sense of humor',
      summary: 'An esoteric programming language exploring minimal Turing machines, 2D execution grids, combinatory logic, or artistic syntax.',
      outcomes: ['Understand the computational model behind this esoteric language', 'Read and trace real programs and experiment in the offline Playground'],
      resources: [{ name: 'Esolangs Wiki', kind: 'Free Community Encyclopedia (CC0)', url: 'https://esolangs.org/' }]
    };
  });

  const PACK = { meta, units, guides, lessons };
  if (typeof globalThis !== 'undefined') {
    (globalThis._CL_PACKS = globalThis._CL_PACKS || []).push(PACK);
    if (typeof CodeLessons !== 'undefined' && CodeLessons.registerPack) CodeLessons.registerPack(PACK);
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = PACK;
})();
