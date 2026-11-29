// College-course pack: Application, Enterprise & Mobile Track (Java, C#, TypeScript, Kotlin, Swift)
(() => {
  const L = (id, lang, lv, t, teach, ex, extra) => Object.assign({ id, lang, lv, t, teach, ex }, extra || {});
  const P = (id, lang, lv, t, teach, ex, extra) => Object.assign(L(id, lang, lv, t, teach, ex, extra), { proj: 1 });

  const meta = {
    java: {
      code: 'CS 201',
      track: 'Application & Enterprise',
      hours: '35–45 hrs',
      prereq: 'None — classic AP CS / University CS1+CS2 track',
      summary: 'A complete university object-oriented programming and software engineering course in Java: JVM bytecode, types, classes, inheritance, interfaces, Collections & Generics, Streams, exceptions, and concurrency.',
      outcomes: [
        'Write clean, strongly typed Java programs and understand JVM compilation & garbage collection',
        'Design maintainable OOP hierarchies using encapsulation, inheritance, polymorphism, and interfaces',
        'Use Java Collections (List, Set, Map), Generics, and functional Streams/Lambdas',
        'Handle checked vs. unchecked exceptions, try-with-resources, and modern records',
        'Understand threads, synchronization, and common JVM security pitfalls'
      ],
      resources: [
        { name: 'University of Helsinki MOOC.fi — Java Programming I & II', kind: 'Free University Course', url: 'https://java-programming.mooc.fi/' },
        { name: 'Dev.java — Official Java Tutorials', kind: 'Official Free Guide', url: 'https://dev.java/learn/' },
        { name: 'Think Java (Allen Downey & Chris Mayfield)', kind: 'Free Open Textbook (CC)', url: 'https://greenteapress.com/wp/think-java-2e/' }
      ]
    },
    csharp: {
      code: 'CS 202',
      track: 'Application & Enterprise',
      hours: '35–45 hrs',
      prereq: 'None — great for Windows, Unity games, and backend services',
      summary: 'A complete .NET and C# college course: CLR & type system, properties & records, generics, LINQ queries, nullable reference types, pattern matching, async/await concurrency, and modern C# architecture.',
      outcomes: [
        'Build strongly typed .NET console, game, and web applications in modern C#',
        'Master value types (struct) vs. reference types (class), properties, and immutable records',
        'Query and transform collections expressively using LINQ and lambda expressions',
        'Eliminate null crashes with nullable reference types, `?.`, `??`, and pattern matching',
        'Write scalable asynchronous code with `async`, `await`, `Task<T>`, and `CancellationToken`'
      ],
      resources: [
        { name: 'Microsoft Learn — C# & .NET Documentation', kind: 'Official Free Course (CC-BY)', url: 'https://learn.microsoft.com/en-us/dotnet/csharp/' },
        { name: 'freeCodeCamp + Microsoft Foundational C#', kind: 'Free Certification Course', url: 'https://www.freecodecamp.org/learn/foundational-c-sharp-with-microsoft/' },
        { name: 'The C# Yellow Book (Rob Miles)', kind: 'Free University Textbook', url: 'https://www.csharpcourse.com/' }
      ]
    },
    typescript: {
      code: 'CS 215',
      track: 'Web & Scripting',
      hours: '25–35 hrs',
      prereq: 'JavaScript basics recommended',
      summary: 'A thorough type-theory and software engineering course in TypeScript: structural typing, unions & discriminated unions, type narrowing, generics & constraints, utility/mapped/conditional types, and production architecture.',
      outcomes: [
        'Eliminate entire classes of runtime JavaScript bugs with strict static typing',
        'Model complex state machines cleanly using discriminated unions and exhaustive checks',
        'Write reusable, type-safe libraries with generics, `keyof`, and type constraints',
        'Transform types programmatically with `Partial`, `Pick`, `Omit`, `Record`, and mapped types',
        'Configure `strict` TypeScript for Node.js, React, and full-stack applications'
      ],
      resources: [
        { name: 'The TypeScript Handbook', kind: 'Official Free Book (Apache-2.0)', url: 'https://www.typescriptlang.org/docs/handbook/intro.html' },
        { name: 'TypeScript Deep Dive (Basarat)', kind: 'Free Open-Source Book', url: 'https://basarat.gitbook.io/typescript/' },
        { name: 'Type Challenges', kind: 'Open-Source Practice Suite', url: 'https://github.com/type-challenges/type-challenges' }
      ]
    },
    kotlin: {
      code: 'CS 225',
      track: 'Application & Enterprise',
      hours: '25–35 hrs',
      prereq: 'Basic programming (Java helpful but not required)',
      summary: 'A full modern Kotlin course for JVM and Android engineering: null safety, smart casts, functional collections, data & sealed classes, extension functions, scope functions, and structured coroutines.',
      outcomes: [
        'Write concise, expressive Kotlin with compile-time null safety (`?`, `?.`, `?:`)',
        'Use `when` expressions, ranges, destructuring, and smart casts cleanly',
        'Model immutable data and closed hierarchies with `data class` and `sealed class`',
        'Master Kotlin\'s functional collections, lambdas, and scope functions (`let`, `apply`, `also`)',
        'Build non-blocking concurrent apps using Kotlin Coroutines and `suspend` functions'
      ],
      resources: [
        { name: 'Official Kotlin Tour & Docs', kind: 'Official Free Course (Apache-2.0)', url: 'https://kotlinlang.org/docs/kotlin-tour-welcome.html' },
        { name: 'Kotlin Koans', kind: 'Official Open-Source Exercises', url: 'https://play.kotlinlang.org/koans/overview' },
        { name: 'Android Basics with Compose (Google)', kind: 'Free Official Course', url: 'https://developer.android.com/courses/android-basics-compose/course' }
      ]
    },
    swift: {
      code: 'CS 226',
      track: 'Application & Enterprise',
      hours: '25–35 hrs',
      prereq: 'Basic programming fundamentals',
      summary: 'A complete Apple platforms and Swift programming course: type safety, optionals & guard, value semantics (structs vs. classes), closures, protocol-oriented programming, generics, ARC, and structured async/await.',
      outcomes: [
        'Write safe, fast Swift using `let` immutability and strict type inference',
        'Handle absence cleanly with Optionals, `if let`, `guard let`, and `??`',
        'Understand value types (structs/enums) vs. reference types (classes) and ARC memory management',
        'Design flexible architectures with Protocol-Oriented Programming, extensions, and generics',
        'Handle errors with `throws`/`do-catch` and write concurrent code with `async`/`await` and `actor`'
      ],
      resources: [
        { name: 'The Swift Programming Language (Official Book)', kind: 'Free Open-Source Book (Apache-2.0)', url: 'https://docs.swift.org/swift-book/' },
        { name: 'Stanford CS193p — Developing Apps with SwiftUI', kind: 'Free Stanford University Course', url: 'https://cs193p.sites.stanford.edu/' },
        { name: '100 Days of Swift (Paul Hudson)', kind: 'Free Structured Curriculum', url: 'https://www.hackingwithswift.com/100' }
      ]
    }
  };

  const units = {
    java: [
      ['JVM, Syntax & Primitive Types', 'main method; System.out.println; primitives vs objects; integer division; casting; Scanner', 'j1 j2 j7 j8 j9', {
        overview: 'Java compiles `.java` source into platform-independent `.class` bytecode that runs on the JVM. Primitive types (`int`, `double`, `boolean`, `char`) live directly on the stack; everything else is an object reference on the heap.',
        syntax: 'public class Main {\n    public static void main(String[] args) {\n        int x = 10;\n        double ratio = (double) x / 4; // 2.5\n        System.out.println(ratio);\n    }\n}',
        pitfalls: 'Integer division `5 / 2` truncates to `2`. Cast at least one operand to `double` when you need a decimal.'
      }],
      ['Control Flow, Strings & Arrays', 'if/else; switch expressions; loops; String immutability; .equals() vs ==; fixed arrays', 'j3 j10 j11 j12 j13', {
        overview: '`String` in Java is immutable — methods like `.toUpperCase()` return a new string. Always compare strings with `.equals()`, never `==` (which compares memory addresses).',
        syntax: 'int[] nums = {10, 20, 30};\nfor (int n : nums) System.out.println(n);\nif (name.equals("Ada")) { ... }',
        pitfalls: 'Using `==` on two `new String("hi")` objects returns `false` even though their text is identical!'
      }],
      ['Object-Oriented Programming', 'classes & fields; constructors; this; encapsulation (private/public); static vs instance; final', 'j5 j6 j14 j15 j16 jP1', {
        overview: 'Classes bundle private state (`fields`) with public behavior (`methods`). `static` members belong to the class itself rather than any single instance. Objects are accessed through references.',
        syntax: 'public class Account {\n    private int balance;\n    public Account(int start) { this.balance = start; }\n    public int getBalance() { return balance; }\n}',
        pitfalls: 'Forgetting `this.` when a constructor parameter shadows a field (`balance = balance;`) leaves the field at 0!'
      }],
      ['Inheritance, Interfaces & Polymorphism', 'extends; super; @Override; abstract classes; interfaces; dynamic dispatch; records', 'j17 j18 j19 j20 j21', {
        overview: 'Java supports single class inheritance (`extends`) and multiple interface implementation (`implements`). Polymorphism dispatches method calls at runtime based on the actual object type.',
        syntax: 'interface Speakable { String speak(); }\nclass Dog implements Speakable {\n    @Override public String speak() { return "woof"; }\n}',
        pitfalls: 'Always annotate overridden methods with `@Override` so the compiler catches typos in the method name or parameter types.'
      }],
      ['Collections Framework & Generics', 'ArrayList; HashMap; HashSet; generics <T>; wrapper classes & autoboxing; Comparable', 'j4 j22 j23 j24 j25 jP2', {
        overview: 'Java Collections cannot hold raw primitives like `int` — use wrapper classes (`Integer`, `Double`) with Generics (`List<Integer>`, `Map<String, Integer>`). Code to interfaces (`List<T>`) rather than implementations.',
        syntax: 'Map<String, Integer> scores = new HashMap<>();\nscores.put("Ada", 99);\nint s = scores.getOrDefault("Bob", 0);',
        pitfalls: 'Removing items from a `List` inside a `for-each` loop throws `ConcurrentModificationException` — use `removeIf(...)` or an `Iterator`.'
      }],
      ['Exceptions, I/O & Functional Streams', 'try/catch/finally; checked vs unchecked; try-with-resources; lambdas; Stream map/filter/reduce; Optional', 'j26 j27 j28 j29 j30', {
        overview: 'Checked exceptions (like `IOException`) must be caught or declared with `throws`. `try-with-resources` closes files automatically. Java 8+ Streams let you process collections declaratively with lambdas.',
        syntax: 'List<Integer> evens = nums.stream()\n    .filter(n -> n % 2 == 0)\n    .toList();\ntry (var br = Files.newBufferedReader(path)) { ... }',
        pitfalls: 'Catching `Exception` and leaving the catch block empty silently swallows bugs.'
      }],
      ['Concurrency, Memory & Security', 'Runnable & Thread; ExecutorService; synchronized; volatile; SQL PreparedStatement; deserialization safety', 'j31 j32 j33 j34 jP3', {
        overview: 'Modern Java runs concurrent tasks via `ExecutorService` (or Java 21 Virtual Threads) rather than raw `new Thread()`. Protect shared mutable state with `synchronized` or `java.util.concurrent` classes.',
        syntax: 'AtomicInteger count = new AtomicInteger(0);\ncount.incrementAndGet();\nPreparedStatement ps = conn.prepareStatement("SELECT * FROM users WHERE id = ?");',
        pitfalls: 'Never deserialize untrusted byte streams with `ObjectInputStream` — Java deserialization gadgets are a classic critical RCE vector.'
      }]
    ],
    csharp: [
      ['.NET Foundations & Types', 'Console.WriteLine; var; value vs reference types; string interpolation; verbatim strings; top-level statements', 'cs1 cs2 cs6 cs7 cs8', {
        overview: 'C# compiles to Intermediate Language (IL) executed by the .NET CLR with JIT compilation and garbage collection. Value types (`int`, `double`, `struct`) copy on assignment; reference types (`class`, `string`, arrays) pass references.',
        syntax: 'string name = "Ada";\nvar score = 98;\nConsole.WriteLine($"{name}: {score}%");',
        pitfalls: '`var` in C# is still 100% statically typed at compile time — it is NOT dynamic like JavaScript `var`.'
      }],
      ['Control Flow, Methods & Parameters', 'switch expressions; foreach; out and ref parameters; default/named args; expression-bodied methods', 'cs9 cs10 cs11 cs12 cs13', {
        overview: 'Modern C# features concise `switch` expressions, `out` parameters (used in `int.TryParse(s, out int n)`), and `=>` expression-bodied members.',
        syntax: 'if (int.TryParse("42", out int n)) Console.WriteLine(n * 2);\nstring grade = score switch { >= 90 => "A", >= 80 => "B", _ => "C" };',
        pitfalls: '`int.Parse("abc")` throws `FormatException`; use `int.TryParse` for untrusted user input.'
      }],
      ['OOP, Properties, Structs & Records', 'auto-properties { get; set; }; init-only; constructors; inheritance; interfaces; records', 'cs14 cs15 cs16 cs17 cs18 csP1', {
        overview: 'C# replaces Java-style `getX()`/`setX()` boilerplate with first-class Properties (`public string Name { get; set; }`). `record` types provide concise immutable data classes with value-based equality.',
        syntax: 'public record Point(int X, int Y);\nvar p1 = new Point(1, 2);\nvar p2 = p1 with { X = 9 };',
        pitfalls: 'Normal `class` equality (`==`) compares references by default; `record` equality compares field values!'
      }],
      ['Collections, Generics & LINQ', 'List<T>; Dictionary<K,V>; Generics; LINQ Where/Select/OrderBy/Aggregate; deferred execution', 'cs3 cs4 cs19 cs20 cs21 csP2', {
        overview: 'LINQ (Language Integrated Query) provides a unified, composable, lazy query pipeline over arrays, lists, databases (EF Core), and XML using methods like `.Where()`, `.Select()`, `.GroupBy()`, and `.FirstOrDefault()`.',
        syntax: 'var top = scores.Where(s => s >= 80).OrderByDescending(s => s).ToList();',
        pitfalls: 'LINQ queries use *deferred execution* — they do not run until you iterate or call `.ToList()` / `.Count()`.'
      }],
      ['Null Safety, Pattern Matching & Exceptions', 'nullable types int? / string?; ?. null-conditional; ?? null-coalescing; is patterns; try/catch/using', 'cs22 cs23 cs24 cs25 cs26', {
        overview: 'C# protects against `NullReferenceException` using nullable annotations (`string?`), null-conditional navigation (`user?.Name`), and null-coalescing defaults (`name ?? "Guest"`). `using` disposes resources deterministically via `IDisposable`.',
        syntax: 'string display = user?.Name ?? "Anonymous";\nusing var stream = File.OpenRead("log.txt");',
        pitfalls: 'Never ignore compiler nullability warnings (`CS8602`) — they pinpoint real runtime crash sites.'
      }],
      ['Async/Await & Concurrency', 'Task and Task<T>; async/await; Task.WhenAll; CancellationToken; lock and ConcurrentDictionary', 'cs5 cs27 cs28 cs29 cs30', {
        overview: 'C# pioneered `async`/`await`. `await` suspends the current method without blocking the thread until the `Task` finishes. `Task.WhenAll` runs independent I/O operations concurrently.',
        syntax: 'async Task<string> FetchAsync(HttpClient http) {\n    return await http.GetStringAsync("https://example.com");\n}',
        pitfalls: 'Avoid `async void` (except for UI event handlers) because exceptions in `async void` methods cannot be caught and crash the process!'
      }],
      ['Architecture, DI & Real-World .NET', 'Dependency Injection; IEnumerable vs IQueryable; Unity MonoBehaviour basics; ASP.NET Minimal APIs', 'cs31 cs32 cs33 cs34 csP3', {
        overview: 'Modern .NET (ASP.NET Core) has Dependency Injection built directly into the framework. Interfaces decouple services for easy unit testing, and Minimal APIs map HTTP endpoints in one line.',
        syntax: 'app.MapGet("/api/ping", () => Results.Ok(new { status = "ok" }));',
        pitfalls: 'Blocking on async code with `.Result` or `.Wait()` can cause thread-pool starvation and deadlocks — keep async all the way up.'
      }]
    ],
    typescript: [
      ['Type System Foundations', 'type annotations; primitives; arrays & tuples; type inference; any vs unknown; strict mode', 'ts1 ts4 ts5 ts6 ts7', {
        overview: 'TypeScript is a structural static type system that compiles away to plain JavaScript. Enable `"strict": true` in `tsconfig.json` so `null`, `undefined`, and implicit `any` are caught before code ever runs.',
        syntax: 'let count: number = 0;\nconst pair: [string, number] = ["port", 443];\nfunction parse(raw: unknown): string { ... }',
        pitfalls: '`any` disables type checking completely; prefer `unknown`, which forces you to narrow the type before using it.'
      }],
      ['Interfaces, Type Aliases & Unions', 'interface vs type; optional ?; readonly; union types A | B; literal types; intersection A & B', 'ts2 ts8 ts9 ts10 ts11', {
        overview: 'TypeScript uses *structural typing* (duck typing at compile time): if an object has the required properties, it matches the interface. Union types (`"ok" | "err"`) let you restrict values to exact valid states.',
        syntax: 'type Role = "admin" | "user" | "guest";\ninterface Account { readonly id: number; name: string; bio?: string; }',
        pitfalls: 'Reading an optional property `acc.bio.length` is a compile error under `strictNullChecks` — check `acc.bio?.length`.'
      }],
      ['Functions, Narrowing & Type Guards', 'function types; optional/default params; typeof/in narrowing; discriminated unions; custom type predicates (x is T)', 'ts12 ts13 ts14 ts15 ts16 tsP1', {
        overview: 'TypeScript\'s control-flow analysis narrows union types automatically inside `if (typeof x === "string")`, `if ("id" in obj)`, or `switch (msg.kind)`. Discriminated unions pair a shared literal tag with payload fields.',
        syntax: 'type Res = { ok: true; data: string } | { ok: false; err: string };\nfunction show(r: Res) {\n    return r.ok ? r.data : r.err;\n}',
        pitfalls: 'Type assertions (`x as User`) lie to the compiler without checking at runtime — use real narrowing or runtime validation (like Zod) for external JSON!'
      }],
      ['Generics & Constraints', 'generic functions <T>; generic interfaces; extends constraints; keyof; indexed access T[K]', 'ts3 ts17 ts18 ts19 ts20', {
        overview: 'Generics preserve type relationships between inputs and outputs without losing type safety. Constraints (`<T extends { length: number }>`) require specific capabilities, and `keyof T` produces the union of `T`\'s property names.',
        syntax: 'function getProp<T, K extends keyof T>(obj: T, key: K): T[K] {\n    return obj[key];\n}',
        pitfalls: 'Don\'t add a generic `<T>` if it only appears once in the signature — it usually adds noise without connecting types.'
      }],
      ['Utility, Mapped & Conditional Types', 'Partial/Required/Readonly; Pick/Omit; Record<K,V>; ReturnType; mapped types; conditional types & infer', 'ts21 ts22 ts23 ts24 ts25 tsP2', {
        overview: 'TypeScript includes built-in type-level functions (`Partial<T>`, `Pick<T, K>`, `Omit<T, K>`, `Record<K, V>`) built on mapped types (`{ [P in keyof T]: ... }`) and conditional types (`T extends U ? X : Y`).',
        syntax: 'type UserPatch = Partial<Omit<User, "id">>;\ntype Flags = Record<"dark" | "beta", boolean>;',
        pitfalls: 'Keep type-level gymnastics readable — if a conditional type takes 20 lines to decipher, simplify the data model.'
      }],
      ['Classes, Modules, Async & Architecture', 'access modifiers (public/private/protected); parameter properties; Promise<T>; satisfies; declaration files .d.ts', 'ts26 ts27 ts28 ts29 tsP3', {
        overview: 'TypeScript adds `private`/`protected`/`readonly` to ES classes, types async functions as `Promise<T>`, and offers `satisfies` to validate a value against a type without widening away its specific literal keys.',
        syntax: 'async function fetchUser(id: number): Promise<User> { ... }\nconst ports = { http: 80, https: 443 } satisfies Record<string, number>;',
        pitfalls: 'TypeScript types vanish at runtime! Validate API payloads and user inputs with runtime checks, not just interfaces.'
      }]
    ],
    kotlin: [
      ['Kotlin Foundations & Expressions', 'fun main; println; val vs var; type inference; string templates; basic types', 'k1 k2 k3 k7 k8', {
        overview: 'Kotlin is a concise, statically typed language running on the JVM (and Android, JS, Native). Prefer `val` (read-only) over `var` (mutable) everywhere.',
        syntax: 'val name = "Kotlin"\nval len = name.length\nprintln("$name has $len letters")',
        pitfalls: 'Semicolons are optional in Kotlin, and `val` means the reference cannot be reassigned (though a mutable list inside it can still change).'
      }],
      ['Null Safety & Smart Casts', 'nullable T?; safe call ?.; Elvis operator ?:; not-null !!; is smart casts; safe cast as?', 'k4 k9 k10 k11 k12', {
        overview: 'Kotlin separates nullable (`String?`) from non-null (`String`) types in the type system, preventing most `NullPointerException` bugs at compile time. After `if (x != null)` or `if (x is String)`, the compiler automatically smart-casts `x`.',
        syntax: 'val len = name?.length ?: 0\nif (obj is String) println(obj.uppercase())',
        pitfalls: 'Avoid `!!` (the double-bang operator) — it throws `NullPointerException` if null, defeating Kotlin\'s null safety.'
      }],
      ['Control Flow, Ranges & Functions', 'if/when expressions; ranges 1..5 and downTo/step; default & named args; single-expression functions', 'k13 k14 k15 k16 kP1', {
        overview: 'Both `if` and `when` are expressions that return values. Functions support default parameters, named arguments, and concise `=` single-expression syntax.',
        syntax: 'fun label(n: Int) = when (n) {\n    0 -> "zero"\n    in 1..9 -> "single digit"\n    else -> "big"\n}',
        pitfalls: 'When using `when` as an expression, it must be exhaustive (usually requiring an `else` branch unless matching an enum or `sealed class`).'
      }],
      ['Classes, Data Classes & Sealed Hierarchies', 'primary constructors; init; data class (equals/hashCode/copy); object singletons; sealed class; companion object', 'k6 k17 k18 k19 k20', {
        overview: '`data class` auto-generates `equals`, `hashCode`, `toString`, `copy`, and destructuring. `sealed class` restricts subclasses to the same package so `when` can check every case exhaustively.',
        syntax: 'data class User(val name: String, val age: Int)\nval older = User("Ada", 36).copy(age = 37)',
        pitfalls: 'Classes in Kotlin are `final` by default! You must mark a class `open` (or `abstract`/`sealed`) before subclassing it.'
      }],
      ['Collections, Lambdas & Scope Functions', 'listOf vs mutableListOf; map/filter/fold; it implicit parameter; extension functions; let/apply/also/run', 'k5 k21 k22 k23 kP2', {
        overview: 'Kotlin distinguishes read-only (`List`, `Map`) from mutable (`MutableList`, `MutableMap`) collections. Extension functions add methods to existing classes without inheritance, and scope functions (`let`, `apply`) keep object setup clean.',
        syntax: 'fun String.shout() = this.uppercase() + "!"\nval evens = listOf(1, 2, 3, 4).filter { it % 2 == 0 }',
        pitfalls: 'Trailing lambda syntax lets you write `nums.filter { it > 0 }` without parentheses — `it` is only available when the lambda has exactly one parameter.'
      }],
      ['Coroutines & Modern Architecture', 'suspend functions; launch vs async/await; Dispatchers; structured concurrency; Flow', 'k24 k25 k26 k27 kP3', {
        overview: 'Coroutines are lightweight suspendable computations — thousands can run on a handful of threads. Structured concurrency guarantees child coroutines cancel automatically if their parent scope cancels.',
        syntax: 'suspend fun loadUser(): User = withContext(Dispatchers.IO) {\n    api.fetchUser()\n}',
        pitfalls: 'Never block a coroutine with `Thread.sleep()` — use `delay()`, which suspends without tying up the thread.'
      }]
    ],
    swift: [
      ['Swift Foundations & Type Safety', 'let vs var; type inference; print; string interpolation \\(); numeric types; tuples', 'sw1 sw2 sw3 sw7 sw8', {
        overview: 'Swift is Apple\'s compiled, memory-safe, strongly typed language. Prefer `let` constants by default. Swift never performs implicit numeric conversions — you explicitly convert `Double(n)`.',
        syntax: 'let name = "Swift"\nvar score = 10\nprint("\\(name): \\(score)")',
        pitfalls: 'Adding an `Int` and a `Double` (`3 + 2.5` is fine for literals, but `let a: Int = 3; let b: Double = 2.5; a + b`) is a compile error — convert explicitly with `Double(a) + b`.'
      }],
      ['Optionals, Binding & Guard', 'Optional T?; if let; guard let early exit; nil-coalescing ??; optional chaining ?.', 'sw4 sw5 sw9 sw10 sw11', {
        overview: 'An Optional (`Int?`) is actually an enum with `.none` (`nil`) and `.some(value)`. Unwrap safely with `if let`, `guard let` (which keeps the unwrapped variable in scope for the rest of the function), or `??`.',
        syntax: 'func greet(_ name: String?) {\n    guard let n = name else { return }\n    print("Hi, \\(n)")\n}',
        pitfalls: 'Force-unwrapping with `!` (`user!`) crashes immediately if the value is `nil`.'
      }],
      ['Collections, Control Flow & Closures', 'Array; Dictionary; Set; switch exhaustiveness; ranges ... and ..<; closures & trailing syntax', 'sw12 sw13 sw14 sw15 swP1', {
        overview: 'Swift collections (`Array`, `Dictionary`, `Set`) are value types with copy-on-write optimization. `switch` is exhaustive, never falls through by default, and matches ranges and tuples.',
        syntax: 'let nums = [1, 2, 3, 4]\nlet doubled = nums.map { $0 * 2 }',
        pitfalls: 'Half-open range `0..<5` stops at 4; closed range `0...5` includes 5.'
      }],
      ['Structs, Classes, Enums & Value Semantics', 'struct (value) vs class (reference); mutating methods; computed properties; enums with associated values', 'sw6 sw16 sw17 sw18 sw19', {
        overview: 'Swift encourages `struct` and `enum` (value types copied on assignment) over `class` (reference types). Enums can carry associated values per case, just like Rust.',
        syntax: 'struct Counter {\n    var count = 0\n    mutating func inc() { count += 1 }\n}',
        pitfalls: 'A method on a `struct` that modifies `self` MUST be marked `mutating`, and cannot be called on a `let` constant.'
      }],
      ['Protocols, Extensions & Generics', 'protocol; extensions; protocol extensions (default impls); generics <T: Equatable>; opaque some View', 'sw20 sw21 sw22 sw23 swP2', {
        overview: 'Protocol-Oriented Programming (POP) uses `protocol` + `extension` to share behavior across structs, enums, and classes without deep class inheritance trees.',
        syntax: 'protocol Describable { var label: String { get } }\nextension Int: Describable { var label: String { "#\\(self)" } }',
        pitfalls: 'Remember that `struct` cannot inherit from another `struct` — use protocols for shared capabilities.'
      }],
      ['Error Handling, ARC & Concurrency', 'throws / try / do-catch; defer; ARC & weak/unowned references; async/await; actors', 'sw24 sw25 sw26 sw27 swP3', {
        overview: 'Swift manages class memory with ARC (Automatic Reference Counting) — no stop-the-world GC pauses. Use `weak` references in closures (`[weak self]`) to avoid retain cycles. `actor` protects mutable state across `async`/`await` tasks.',
        syntax: 'func load() async throws -> String {\n    let (data, _) = try await URLSession.shared.data(from: url)\n    return String(decoding: data, as: UTF8.self)\n}',
        pitfalls: 'Two classes holding strong references to each other create a memory leak (retain cycle) under ARC — mark one side `weak`.'
      }]
    ]
  };

  const lessons = [
    /* ==================== JAVA (29 new + 6 existing = 35) ==================== */
    L('j7', 'java', 1, 'Primitive types vs objects', 'Java has 8 primitives (`byte, short, int, long, float, double, boolean, char`). `String` starts with a capital letter because it is a class.', {
      k: 'choice', q: 'Which of these is a Java primitive type (not a class)?', opts: ['boolean', 'String', 'Integer', 'ArrayList'], a: 0
    }),
    L('j8', 'java', 1, 'Explicit type casting', 'To divide two `int` values and keep the decimal part, cast at least one to `double`: `(double) 5 / 2`.', {
      k: 'predict', code: 'int a = 5, b = 2;\nSystem.out.println((double) a / b);', ans: ['2.5'], hint: '5.0 / 2.'
    }),
    L('j9', 'java', 1, 'Strings are immutable', 'Calling `s.toUpperCase()` returns a *new* String; it does not change `s` unless you reassign it.', {
      k: 'predict', code: 'String s = "java";\ns.toUpperCase();\nSystem.out.println(s);', ans: ['java'], hint: 'The result of toUpperCase() was not saved.'
    }),
    L('j10', 'java', 1, 'Enhanced for-each loop', '`for (int n : nums)` visits every element of an array or collection without managing an index variable.', {
      k: 'predict', code: 'int[] nums = {2, 4, 6};\nint sum = 0;\nfor (int n : nums) sum += n;\nSystem.out.println(sum);', ans: ['12'], hint: '2 + 4 + 6.'
    }),
    L('j11', 'java', 1, 'Fixed-length arrays', 'Arrays have a fixed `.length` field (no parentheses!). Strings use `.length()` with parentheses.', {
      k: 'fix', code: 'int[] arr = {10, 20, 30};\nSystem.out.println(arr.length());', line: 2, ans: ['System.out.println(arr.length);'], hint: 'Array length is a field, not a method — remove ().'
    }),
    L('j12', 'java', 2, 'Modern switch expressions', 'Java 14+ `switch` expressions use `->` arrows, never fall through, and return a value directly.', {
      k: 'predict', code: 'int code = 404;\nString msg = switch (code) {\n    case 200 -> "OK";\n    case 404 -> "Not Found";\n    default -> "Other";\n};\nSystem.out.println(msg);', ans: ['Not Found'], hint: 'Matches case 404.'
    }),
    L('j13', 'java', 2, 'StringBuilder for loops', 'Concatenating strings with `+` inside a large loop creates a new String object every iteration ($O(n^2)$). `StringBuilder` mutates a buffer in $O(n)$ time.', {
      k: 'choice', q: 'Why should you use `StringBuilder` instead of `s += part` inside a 100,000-iteration loop?', opts: ['String is immutable, so += copies the entire string each time (O(n^2))', 'StringBuilder encrypts text', '+ is not allowed on Strings', 'StringBuilder uses less syntax'], a: 0
    }),
    L('j14', 'java', 2, 'Constructors & this', 'A constructor has the exact same name as its class and no return type. `this.x` refers to the object\'s field when a parameter has the same name.', {
      k: 'blank', code: 'class Box {\n    int size;\n    Box(int size) {\n        ___.size = size;\n    }\n}', ans: [['this']], hint: 'Keyword referring to the current object.'
    }),
    L('j15', 'java', 2, 'Encapsulation (private fields)', 'Marking fields `private` hides internal representation so callers must go through validated getter/setter methods.', {
      k: 'choice', q: 'Which access modifier restricts a field so ONLY code inside the same class can access it?', opts: ['private', 'public', 'protected', 'static'], a: 0
    }),
    L('j16', 'java', 2, 'static vs instance members', 'A `static` field is shared across ALL instances of the class (only one copy exists in memory).', {
      k: 'predict', code: 'class Counter {\n    static int n = 0;\n    Counter() { n++; }\n}\nnew Counter();\nnew Counter();\nSystem.out.println(Counter.n);', ans: ['2'], hint: 'Each constructor increments the shared static n.'
    }),
    P('jP1', 'java', 2, 'Project: Immutable BankAccount class', 'Inspect this encapsulated class and predict the final balance after deposit and guarded withdraw.', {
      k: 'predict', code: 'class Account {\n    private int bal = 100;\n    void withdraw(int amt) { if (amt <= bal) bal -= amt; }\n    int get() { return bal; }\n}\nAccount a = new Account();\na.withdraw(40);\na.withdraw(90);\nSystem.out.println(a.get());', ans: ['60'], hint: '100 - 40 = 60; 90 > 60 so the second withdraw is ignored.'
    }),
    L('j17', 'java', 2, 'Inheritance with extends', 'A subclass inherits non-private fields and methods with `extends`, and calls the parent constructor with `super(...)`.', {
      k: 'blank', code: 'class Dog ___ Animal {\n    Dog(String name) { super(name); }\n}', ans: [['extends']], hint: 'Keyword for class inheritance in Java.'
    }),
    L('j18', 'java', 2, 'Polymorphism & dynamic dispatch', 'When a parent reference holds a child object (`Animal a = new Cat()`), calling an overridden method runs the *child\'s* version at runtime.', {
      k: 'predict', code: 'class Animal { String say() { return "..."; } }\nclass Cat extends Animal { String say() { return "meow"; } }\nAnimal a = new Cat();\nSystem.out.println(a.say());', ans: ['meow'], hint: 'Runtime dispatch calls Cat.say().'
    }),
    L('j19', 'java', 2, 'Interfaces', 'An `interface` defines a contract of methods. A class can `implements` any number of interfaces.', {
      k: 'blank', code: 'class FileLogger ___ Logger {\n    public void log(String m) { System.out.println(m); }\n}', ans: [['implements']], hint: 'Keyword for fulfilling an interface.'
    }),
    L('j20', 'java', 2, 'Java Records (Java 16+)', '`record Point(int x, int y) {}` generates final fields, constructor, accessors (`p.x()`), `equals`, `hashCode`, and `toString` in one line.', {
      k: 'predict', code: 'record Point(int x, int y) {}\nPoint p = new Point(3, 4);\nSystem.out.println(p.x() + p.y());', ans: ['7'], hint: '3 + 4.'
    }),
    L('j21', 'java', 3, 'equals() and hashCode() contract', 'If two objects are equal according to `.equals()`, they MUST return the exact same `.hashCode()`, or `HashMap`/`HashSet` lookups will silently fail.', {
      k: 'choice', q: 'If you override `equals()` on a class used as a `HashMap` key, what else MUST you override?', opts: ['hashCode()', 'toString()', 'finalize()', 'clone()'], a: 0
    }),
    L('j22', 'java', 2, 'HashMap & getOrDefault', '`HashMap<K, V>` stores key-value pairs with $O(1)$ average lookup. `getOrDefault(k, 0)` avoids null checks.', {
      k: 'predict', code: 'Map<String, Integer> m = new HashMap<>();\nm.put("a", 5);\nSystem.out.println(m.getOrDefault("b", 1));', ans: ['1'], hint: '"b" is absent, so default 1 is returned.'
    }),
    L('j23', 'java', 2, 'HashSet for uniqueness', 'A `HashSet<T>` stores each unique element at most once.', {
      k: 'predict', code: 'Set<String> s = new HashSet<>(List.of("a", "b", "a", "c"));\nSystem.out.println(s.size());', ans: ['3'], hint: 'Duplicates are ignored.'
    }),
    L('j24', 'java', 3, 'Generics & type safety', 'Generics (`Box<T>`) let one class work with any reference type while catching type mistakes at compile time.', {
      k: 'blank', code: 'class Box<___> {\n    T value;\n    Box(T v) { this.value = v; }\n}', ans: [['T']], hint: 'Type parameter name used inside the class.'
    }),
    L('j25', 'java', 3, 'Autoboxing & Integer cache trap', '`Integer` objects compared with `==` compare references (not values!) outside the `-128..127` cache. Always use `.equals()`.', {
      k: 'choice', q: 'Why should you compare two `Integer` objects with `.equals()` instead of `==`?', opts: ['== compares object references, which fails for numbers outside -128..127', '== is a syntax error on Integer', 'Integer does not support ==', '.equals() is faster for ints'], a: 0
    }),
    P('jP2', 'java', 3, 'Project: Generic frequency counter', 'Count word frequencies in a `List<String>` using `HashMap.merge`.', {
      k: 'predict', code: 'Map<String, Integer> c = new HashMap<>();\nfor (String w : List.of("go", "py", "go")) c.merge(w, 1, Integer::sum);\nSystem.out.println(c.get("go"));', ans: ['2'], hint: '"go" appears twice.'
    }),
    L('j26', 'java', 2, 'Checked vs unchecked exceptions', '`RuntimeException` subclasses (like `NullPointerException`) are unchecked; `IOException` is checked and must be caught or declared with `throws`.', {
      k: 'choice', q: 'Which exception MUST be either caught in a try/catch or declared with `throws`?', opts: ['IOException (checked)', 'NullPointerException', 'ArithmeticException', 'IndexOutOfBoundsException'], a: 0
    }),
    L('j27', 'java', 2, 'try-with-resources', '`try (Scanner sc = new Scanner(file)) { ... }` guarantees `sc.close()` runs automatically even if an exception is thrown.', {
      k: 'choice', q: 'Which interface must a class implement to be used in a `try-with-resources` header?', opts: ['AutoCloseable', 'Serializable', 'Comparable', 'Runnable'], a: 0
    }),
    L('j28', 'java', 3, 'Streams: filter and map', 'Streams transform collections cleanly without mutating the original list.', {
      k: 'predict', code: 'int sum = List.of(1, 2, 3, 4).stream()\n    .filter(n -> n % 2 == 0)\n    .mapToInt(n -> n * 10)\n    .sum();\nSystem.out.println(sum);', ans: ['60'], hint: 'Evens are 2 and 4 -> 20 + 40.'
    }),
    L('j29', 'java', 3, 'Optional<T>', '`Optional<T>` explicitly signals that a method might return no value, replacing error-prone `null` returns.', {
      k: 'predict', code: 'Optional<String> opt = Optional.empty();\nSystem.out.println(opt.orElse("none"));', ans: ['none'], hint: 'Empty optional falls back to "none".'
    }),
    L('j30', 'java', 3, 'Method references (::)', '`String::toUpperCase` is shorthand for the lambda `s -> s.toUpperCase()`.', {
      k: 'blank', code: 'List.of("a", "b").forEach(System.out___println);', ans: [['::']], hint: 'Double colon method reference operator.'
    }),
    L('j31', 'java', 3, 'Threads & Runnable', 'Always start a thread with `t.start()` (creates a new OS/virtual thread), NEVER `t.run()` (runs synchronously on the current thread!).', {
      k: 'fix', code: 'Thread t = new Thread(() -> System.out.println("hi"));\nt.run();', line: 2, ans: ['t.start();'], hint: 'Call start() to actually spawn the thread.'
    }),
    L('j32', 'java', 3, 'synchronized & race conditions', 'Two threads running `count++` without synchronization can lose updates because read-modify-write is not atomic. Use `synchronized` or `AtomicInteger`.', {
      k: 'choice', q: 'Which class provides lock-free thread-safe integer increments in `java.util.concurrent.atomic`?', opts: ['AtomicInteger', 'SafeInt', 'VolatileInt', 'LockedInt'], a: 0
    }),
    L('j33', 'java', 3, 'JDBC PreparedStatement (SQLi defense)', 'Concatenating user input into a JDBC `Statement` allows SQL injection. `PreparedStatement` with `?` placeholders binds parameters safely.', {
      k: 'blank', code: 'PreparedStatement ps = conn.prepareStatement("SELECT * FROM users WHERE name = ___");\nps.setString(1, userInput);', ans: [['?']], hint: 'JDBC parameter placeholder.'
    }),
    L('j34', 'java', 3, 'Deserialization security', '`ObjectInputStream.readObject()` on untrusted bytes can instantiate dangerous "gadget chains" leading to Remote Code Execution. Use JSON or an `ObjectInputFilter`.', {
      k: 'choice', q: 'Why is calling `ObjectInputStream.readObject()` on untrusted network data dangerous?', opts: ['Crafted gadget chains can trigger arbitrary code execution (RCE)', 'It slows down DNS', 'It deletes the JVM', 'It only works on Windows'], a: 0
    }),
    P('jP3', 'java', 3, 'Project: Stream log-error counter', 'Count how many lines start with `"ERROR"` using Java Streams.', {
      k: 'blank', code: 'long errs = logs.stream()\n    .___(line -> line.startsWith("ERROR"))\n    .count();', ans: [['filter']], hint: 'Stream operation that keeps matching elements.'
    }),

    /* ==================== C# (29 new + 5 existing = 34) ==================== */
    L('cs6', 'csharp', 1, 'var & static typing', '`var x = 42;` infers `int` at compile time. Reassigning `x = "hi"` is a compile error.', {
      k: 'choice', q: 'What is the compile-time type of `x` in `var x = 3.14;`?', opts: ['double', 'dynamic', 'object', 'decimal'], a: 0
    }),
    L('cs7', 'csharp', 1, 'Value types vs reference types', '`int`, `bool`, and `struct` are value types (copied when assigned). `class` and arrays are reference types (variables point to the same heap object).', {
      k: 'predict', code: 'int a = 5;\nint b = a;\nb = 9;\nConsole.WriteLine(a);', ans: ['5'], hint: 'int is a value type, so b is an independent copy.'
    }),
    L('cs8', 'csharp', 1, 'Verbatim strings (@"...")', 'In an ordinary C# string, type `"C:\\\\Catalog\\\\Books"` to represent that Windows path. Prefix it with `@` to write `@"C:\\Catalog\\Books"` with one backslash per separator.', {
      k: 'blank', code: 'string path = ___"C:\\Windows\\System32";', ans: [['@']], hint: 'The verbatim string prefix symbol.'
    }),
    L('cs9', 'csharp', 1, 'foreach loops', '`foreach (var item in items)` iterates any `IEnumerable<T>` cleanly.', {
      k: 'predict', code: 'int sum = 0;\nforeach (var n in new[] { 3, 5, 2 }) sum += n;\nConsole.WriteLine(sum);', ans: ['10'], hint: '3 + 5 + 2.'
    }),
    L('cs10', 'csharp', 2, 'TryParse & out parameters', '`int.TryParse(text, out int n)` returns `true` on success and writes the number into `n` without throwing an exception.', {
      k: 'blank', code: 'if (int.TryParse("99", ___ int n)) {\n    Console.WriteLine(n + 1);\n}', ans: [['out']], hint: 'Parameter modifier for output values.'
    }),
    L('cs11', 'csharp', 2, 'Switch expressions', 'C# 8+ `switch` expressions map values cleanly with `=>` and `_` for default.', {
      k: 'predict', code: 'int n = 2;\nstring s = n switch { 1 => "one", 2 => "two", _ => "other" };\nConsole.WriteLine(s);', ans: ['two'], hint: 'n is 2.'
    }),
    L('cs12', 'csharp', 2, 'Expression-bodied methods', 'Single-expression methods can use `=>` instead of braces and `return`.', {
      k: 'predict', code: 'int Square(int x) => x * x;\nConsole.WriteLine(Square(6));', ans: ['36'], hint: '6 * 6.'
    }),
    L('cs13', 'csharp', 2, 'Default & named arguments', 'Parameters can have default values, and callers can pass arguments by name: `Connect(port: 443, host: "localhost")`.', {
      k: 'predict', code: 'int Add(int a, int b = 10) => a + b;\nConsole.WriteLine(Add(5));', ans: ['15'], hint: 'b defaults to 10.'
    }),
    L('cs14', 'csharp', 2, 'Auto-properties', '`public string Name { get; set; }` creates a property with a compiler-generated backing field.', {
      k: 'blank', code: 'public class User {\n    public string Name { ___; set; } = "";\n}', ans: [['get']], hint: 'Property accessor that reads the value.'
    }),
    L('cs15', 'csharp', 2, 'Immutable records & with', 'A `record` compares by value, and `with` creates a copy with specific properties changed.', {
      k: 'predict', code: 'record Point(int X, int Y);\nvar a = new Point(1, 2);\nvar b = new Point(1, 2);\nConsole.WriteLine(a == b);', ans: ['True'], hint: 'Records use value equality.'
    }),
    L('cs16', 'csharp', 2, 'Interfaces & naming convention', 'By .NET convention, interface names start with `I` (e.g. `IDisposable`, `IEnumerable`, `ILogger`).', {
      k: 'blank', code: 'public ___ IGreeter {\n    string Greet(string name);\n}', ans: [['interface']], hint: 'Keyword declaring a contract.'
    }),
    L('cs17', 'csharp', 2, 'virtual and override', 'In C#, methods are NOT overridable unless the base method is marked `virtual` (or `abstract`) and the child uses `override`.', {
      k: 'fix', code: 'class Base { public void Say() {} }\nclass Child : Base { public override void Say() {} }', line: 1, ans: ['class Base { public virtual void Say() {} }'], hint: 'Mark Say() as virtual in Base.'
    }),
    L('cs18', 'csharp', 2, 'Structs vs Classes', '`struct` is a value type stored inline (great for tiny coordinates like `Vector3` in Unity); `class` is a heap-allocated reference type.', {
      k: 'choice', q: 'Why does Unity make `Vector3` a `struct` instead of a `class`?', opts: ['Value types avoid heap allocation and garbage collection pressure in frame loops', 'Structs can inherit from multiple classes', 'Classes cannot hold floats', 'Structs are automatically async'], a: 0
    }),
    P('csP1', 'csharp', 2, 'Project: Record copy with mutation', 'Use a C# `record` and `with` expression to produce a modified copy without mutating the original.', {
      k: 'predict', code: 'record Config(string Host, int Port);\nvar c1 = new Config("localhost", 80);\nvar c2 = c1 with { Port = 443 };\nConsole.WriteLine($"{c1.Port} {c2.Port}");', ans: ['80 443'], hint: 'c1 is unchanged; c2 has Port 443.'
    }),
    L('cs19', 'csharp', 2, 'Dictionary<TKey, TValue>', '`TryGetValue(key, out var val)` safely looks up a dictionary key in one hash lookup without throwing `KeyNotFoundException`.', {
      k: 'predict', code: 'var d = new Dictionary<string, int> { ["http"] = 80 };\nConsole.WriteLine(d.TryGetValue("ssh", out var p) ? p : -1);', ans: ['-1'], hint: '"ssh" is not in d.'
    }),
    L('cs20', 'csharp', 2, 'LINQ Select & Where', '`Where` filters elements; `Select` transforms each element (like `map`).', {
      k: 'predict', code: 'var r = new[] { 1, 2, 3, 4 }.Where(x => x > 2).Select(x => x * 2);\nConsole.WriteLine(string.Join(",", r));', ans: ['6,8'], hint: '3*2=6, 4*2=8.'
    }),
    L('cs21', 'csharp', 3, 'LINQ deferred execution', 'A LINQ query executes when enumerated (e.g. `.ToList()` or `foreach`), so changes to the source list before enumeration are reflected!', {
      k: 'predict', code: 'var list = new List<int> { 1, 2 };\nvar q = list.Where(x => x > 0);\nlist.Add(3);\nConsole.WriteLine(q.Count());', ans: ['3'], hint: 'q runs when Count() is called, after 3 was added.'
    }),
    P('csP2', 'csharp', 3, 'Project: LINQ log aggregator', 'Sum the values of all positive entries using LINQ `Where` and `Sum`.', {
      k: 'blank', code: 'int total = nums.___(x => x > 0).___();', ans: [['Where'], ['Sum']], hint: 'LINQ filter, then total.'
    }),
    L('cs22', 'csharp', 2, 'Null-coalescing operator ??', '`a ?? b` returns `a` if it is non-null, otherwise `b`.', {
      k: 'predict', code: 'string? name = null;\nConsole.WriteLine(name ?? "Guest");', ans: ['Guest'], hint: 'name is null, so "Guest" is used.'
    }),
    L('cs23', 'csharp', 2, 'Null-conditional operator ?.', '`user?.Name` evaluates to `null` instead of throwing `NullReferenceException` when `user` is `null`.', {
      k: 'blank', code: 'string? s = null;\nint len = s___.Length ?? 0;', ans: [['?']], hint: 'Put ? before the dot.'
    }),
    L('cs24', 'csharp', 2, 'using declaration & IDisposable', '`using var f = File.OpenRead(p);` disposes `f` automatically when the current scope ends.', {
      k: 'blank', code: '___ var reader = new StreamReader("data.txt");\nstring text = reader.ReadToEnd();', ans: [['using']], hint: 'Ensures Dispose() runs at scope exit.'
    }),
    L('cs25', 'csharp', 3, 'Pattern matching with is', '`if (obj is string s && s.Length > 0)` checks the type and binds `s` in one step.', {
      k: 'predict', code: 'object x = "hello";\nif (x is string s) Console.WriteLine(s.Length);', ans: ['5'], hint: 'x is a string of length 5.'
    }),
    L('cs26', 'csharp', 3, 'Exception filters (when)', '`catch (HttpRequestException ex) when (ex.StatusCode == 404)` catches only matching exceptions without unwinding the stack for others.', {
      k: 'blank', code: 'catch (IOException ex) ___ (ex.HResult == 1) {\n    Console.WriteLine("handled");\n}', ans: [['when']], hint: 'Keyword for a catch filter.'
    }),
    L('cs27', 'csharp', 3, 'Task<T> & await', 'An `async` method returning a value has return type `Task<T>`; callers unwrap it with `await`.', {
      k: 'blank', code: 'async Task<int> GetCodeAsync() {\n    ___ Task.Delay(10);\n    return 200;\n}', ans: [['await']], hint: 'Asynchronously wait for Task.Delay.'
    }),
    L('cs28', 'csharp', 3, 'Task.WhenAll concurrency', '`await Task.WhenAll(t1, t2)` runs `t1` and `t2` concurrently instead of waiting for `t1` before starting `t2`.', {
      k: 'choice', q: 'How do you await two independent HTTP `Task`s concurrently in C#?', opts: ['await Task.WhenAll(t1, t2)', 'await t1; await t2;', 't1.Wait(); t2.Wait();', 'Task.Sleep(t1, t2)'], a: 0
    }),
    L('cs29', 'csharp', 3, 'CancellationToken', 'Pass `CancellationToken ct` to async methods so callers can abort slow I/O cleanly when a user cancels or a request times out.', {
      k: 'choice', q: 'What is the idiomatic .NET type for cooperative cancellation of async operations?', opts: ['CancellationToken', 'ThreadAbort', 'StopFlag', 'BreakHandle'], a: 0
    }),
    L('cs30', 'csharp', 3, 'Avoid async void', 'Always return `Task` (not `void`) from async methods so exceptions propagate to callers and can be awaited.', {
      k: 'fix', code: 'public async void SaveAsync() {\n    await Task.Delay(10);\n}', line: 1, ans: ['public async Task SaveAsync() {'], hint: 'Change void to Task.'
    }),
    L('cs31', 'csharp', 3, 'Dependency Injection lifetimes', 'ASP.NET Core DI provides three service lifetimes: `Singleton` (app lifetime), `Scoped` (per HTTP request), and `Transient` (new instance every injection).', {
      k: 'choice', q: 'In ASP.NET Core DI, which lifetime creates one instance per HTTP request?', opts: ['Scoped', 'Singleton', 'Transient', 'Static'], a: 0
    }),
    L('cs32', 'csharp', 3, 'IEnumerable vs IQueryable', '`IEnumerable<T>` filters in memory (C#); `IQueryable<T>` translates expression trees into SQL on the database server!', {
      k: 'choice', q: 'What is the key difference between `IQueryable<T>` and `IEnumerable<T>` in Entity Framework?', opts: ['IQueryable translates filters into SQL executed on the database', 'IEnumerable runs on the GPU', 'IQueryable cannot use Where()', 'They are identical'], a: 0
    }),
    L('cs33', 'csharp', 3, 'Generics with constraints', '`where T : class, new()` restricts a generic type parameter to reference types with a parameterless constructor.', {
      k: 'blank', code: 'T Create<T>() ___ T : new() {\n    return new T();\n}', ans: [['where']], hint: 'Keyword introducing a generic constraint.'
    }),
    L('cs34', 'csharp', 3, 'Span<T> zero-allocation slicing', '`ReadOnlySpan<char>` slices strings and arrays without allocating new heap objects — a major reason modern .NET is blazing fast.', {
      k: 'choice', q: 'Why is `ReadOnlySpan<char>` faster than `string.Substring()` in hot loops?', opts: ['It views the existing memory without allocating a new string on the heap', 'It skips UTF-16 encoding', 'It runs in Python', 'It compresses the string'], a: 0
    }),
    P('csP3', 'csharp', 3, 'Project: Minimal API route', 'Map a GET endpoint returning an anonymous JSON object in ASP.NET Core.', {
      k: 'blank', code: 'app.___("/health", () => new { ok = true });', ans: [['MapGet']], hint: 'Minimal API method for HTTP GET routes.'
    }),

    /* ==================== TYPESCRIPT (29 new + 3 existing = 32) ==================== */
    L('ts4', 'typescript', 1, 'Type inference', 'TypeScript infers `let x = 5` as `number` automatically — you only need explicit annotations when TypeScript cannot infer the type (such as function parameters).', {
      k: 'choice', q: 'In `let port = 8080; port = "8080";`, what does TypeScript do?', opts: ['Compile error: Type string is not assignable to type number', 'Converts "8080" to 8080', 'Runs silently', 'Throws a runtime SyntaxError'], a: 0
    }),
    L('ts5', 'typescript', 1, 'Arrays & Tuples', '`number[]` is a variable-length array of numbers. `[string, number]` is a fixed-length tuple with specific types at each position.', {
      k: 'blank', code: 'const entry: [___, number] = ["Alice", 95];', ans: [['string']], hint: 'Type of the first element.'
    }),
    L('ts6', 'typescript', 1, 'any vs unknown', '`any` turns off type checking. `unknown` accepts any value safely, forcing you to check its type before calling methods on it.', {
      k: 'choice', q: 'Why should you prefer `unknown` over `any` for untrusted JSON input?', opts: ['unknown forces you to narrow/validate the type before using it', 'unknown is faster at runtime', 'any is deprecated in ES2024', 'unknown automatically parses JSON'], a: 0
    }),
    L('ts7', 'typescript', 1, 'Return type annotations', 'Annotate function parameters and return types: `function add(a: number, b: number): number`.', {
      k: 'fix', code: 'function greet(name: string): number {\n    return "Hi " + name;\n}', line: 1, ans: ['function greet(name: string): string {'], hint: 'The function returns a string, not a number.'
    }),
    L('ts8', 'typescript', 1, 'Union types (|)', '`string | number` accepts either a string or a number. Literal unions like `"GET" | "POST"` restrict to exact allowed strings.', {
      k: 'blank', code: 'type Method = "GET" ___ "POST";', ans: [['|']], hint: 'The union operator.'
    }),
    L('ts9', 'typescript', 2, 'Optional & readonly properties', '`bio?: string` makes a property optional; `readonly id: number` prevents reassignment after creation.', {
      k: 'blank', code: 'interface User {\n    ___ id: number;\n    email?: string;\n}', ans: [['readonly']], hint: 'Modifier preventing modification of id.'
    }),
    L('ts10', 'typescript', 2, 'Structural typing', 'TypeScript checks the *shape* of objects, not their class name. Any object with `{ x: number; y: number }` satisfies `interface Point { x: number; y: number }`.', {
      k: 'choice', q: 'If `interface Point { x: number; y: number }` and `const p = { x: 1, y: 2, z: 3 }`, can you pass `p` to `fn(pt: Point)`?', opts: ['Yes — TypeScript is structurally typed and p has x and y', 'No — p must be created with new Point()', 'Only if Point is a class', 'Only in non-strict mode'], a: 0
    }),
    L('ts11', 'typescript', 2, 'Intersection types (&)', '`type AdminUser = User & { role: "admin" }` combines all properties from both types.', {
      k: 'blank', code: 'type Named = { name: string };\ntype Aged = { age: number };\ntype Person = Named ___ Aged;', ans: [['&']], hint: 'The intersection operator.'
    }),
    L('ts12', 'typescript', 2, 'typeof narrowing', 'Checking `if (typeof x === "string")` narrows `string | number` down to `string` inside that branch.', {
      k: 'blank', code: 'function fmt(x: string | number) {\n    if (___ x === "string") return x.toUpperCase();\n    return x.toFixed(2);\n}', ans: [['typeof']], hint: 'JavaScript operator that checks primitive types.'
    }),
    L('ts13', 'typescript', 2, 'Discriminated unions', 'Give every variant in a union a shared literal tag field (like `kind` or `status`) so `switch` narrows every branch automatically.', {
      k: 'choice', q: 'In `type Result = { ok: true; val: number } | { ok: false; err: string }`, what is `ok` called?', opts: ['A discriminant (tag) property', 'A generic constraint', 'A decorator', 'A mixin'], a: 0
    }),
    L('ts14', 'typescript', 2, 'The in operator narrowing', '`if ("bark" in pet)` narrows a union of object types by checking whether a property exists.', {
      k: 'blank', code: 'function move(a: Fish | Bird) {\n    if ("swim" ___ a) a.swim();\n    else a.fly();\n}', ans: [['in']], hint: 'Operator that tests property presence.'
    }),
    L('ts15', 'typescript', 2, 'Custom type predicates (x is T)', 'A function returning `x is User` tells TypeScript that when it returns `true`, `x` is narrowed to `User`.', {
      k: 'blank', code: 'function isString(x: unknown): x ___ string {\n    return typeof x === "string";\n}', ans: [['is']], hint: 'Two-letter type predicate keyword.'
    }),
    L('ts16', 'typescript', 3, 'Exhaustiveness checking with never', 'Assigning the default branch of a switch to `const _: never = x` causes a compile error if someone adds a new union variant and forgets to handle it!', {
      k: 'blank', code: 'default: {\n    const exhaustive: ___ = action;\n    throw new Error(String(exhaustive));\n}', ans: [['never']], hint: 'The bottom type representing impossible values.'
    }),
    P('tsP1', 'typescript', 2, 'Project: Safe API Result union', 'Narrow a discriminated union to safely extract `data` or `error`.', {
      k: 'blank', code: 'type ApiRes = { status: "ok"; data: string } | { status: "err"; msg: string };\nfunction read(r: ApiRes): string {\n    if (r.___ === "ok") return r.data;\n    return r.msg;\n}', ans: [['status']], hint: 'The discriminant property name.'
    }),
    L('ts17', 'typescript', 2, 'Generic constraints (extends)', '`function longest<T extends { length: number }>(a: T, b: T): T` lets you access `.length` safely on any string, array, or custom object.', {
      k: 'blank', code: 'function len<T ___ { length: number }>(x: T): number {\n    return x.length;\n}', ans: [['extends']], hint: 'Keyword that constrains a generic type parameter.'
    }),
    L('ts18', 'typescript', 2, 'keyof operator', '`keyof User` produces the union of all property keys of `User`, e.g. `"id" | "name"`.', {
      k: 'blank', code: 'type User = { id: number; name: string };\ntype UserKey = ___ User;', ans: [['keyof']], hint: 'Operator that extracts the union of keys.'
    }),
    L('ts19', 'typescript', 3, 'Indexed access types (T[K])', '`User["id"]` resolves to `number`. Combined with `K extends keyof T`, `T[K]` types property getters with 100% precision.', {
      k: 'choice', q: 'Given `type Config = { host: string; port: number }`, what type is `Config["port"]`?', opts: ['number', 'string', '"port"', 'unknown'], a: 0
    }),
    L('ts20', 'typescript', 3, 'Generic interfaces & defaults', 'Interfaces like `interface ApiResponse<T = unknown> { data: T; ok: boolean }` can provide default type arguments.', {
      k: 'blank', code: 'interface Box<T ___ string> {\n    value: T;\n}', ans: [['=']], hint: 'Symbol used for default generic type parameters.'
    }),
    L('ts21', 'typescript', 2, 'Partial<T> & Required<T>', '`Partial<User>` makes every property of `User` optional — ideal for `updateUser(id, patch: Partial<User>)`.', {
      k: 'choice', q: 'Which utility type makes all properties of `User` optional?', opts: ['Partial<User>', 'Optional<User>', 'Nullable<User>', 'Pick<User>'], a: 0
    }),
    L('ts22', 'typescript', 2, 'Pick<T, K> & Omit<T, K>', '`Pick<User, "id" | "name">` keeps only listed properties; `Omit<User, "password">` removes sensitive fields.', {
      k: 'blank', code: 'type PublicUser = ___<User, "passwordHash">;', ans: [['Omit']], hint: 'Utility type that excludes specific keys.'
    }),
    L('ts23', 'typescript', 2, 'Record<K, V>', '`Record<string, number>` types a dictionary mapping string keys to number values.', {
      k: 'blank', code: 'const ports: ___<string, number> = { http: 80, https: 443 };', ans: [['Record']], hint: 'Built-in utility type for key-value maps.'
    }),
    L('ts24', 'typescript', 3, 'Mapped types', '`type ReadonlyAll<T> = { readonly [K in keyof T]: T[K] }` transforms every property of an existing type programmatically.', {
      k: 'blank', code: 'type Flags<T> = { [K ___ keyof T]: boolean };', ans: [['in']], hint: 'Keyword iterating over keys in a mapped type.'
    }),
    L('ts25', 'typescript', 3, 'Conditional types & infer', '`T extends Promise<infer U> ? U : T` unwraps a Promise\'s resolved type at the type level (just like built-in `Awaited<T>`).', {
      k: 'blank', code: 'type Unwrap<T> = T extends Array<___ U> ? U : T;', ans: [['infer']], hint: 'Keyword that captures a matched type variable.'
    }),
    P('tsP2', 'typescript', 3, 'Project: Type-safe patch function', 'Use `Omit` and `Partial` so callers can update any field of `User` except `id`.', {
      k: 'blank', code: 'type User = { id: number; name: string; email: string };\ntype UserUpdate = ___<Omit<User, "id">>;', ans: [['Partial']], hint: 'Wrap Omit<User, "id"> so every remaining field is optional.'
    }),
    L('ts26', 'typescript', 2, 'Async functions return Promise<T>', 'An `async` function always returns a `Promise<T>`, so `async function load(): Promise<User>` is the right return annotation.', {
      k: 'fix', code: 'async function getPort(): number {\n    return 443;\n}', line: 1, ans: ['async function getPort(): Promise<number> {'], hint: 'Wrap number in Promise<...>.'
    }),
    L('ts27', 'typescript', 2, 'Parameter properties in classes', 'Writing `constructor(public readonly id: number)` declares and assigns `this.id` in one concise line.', {
      k: 'blank', code: 'class Token {\n    constructor(public ___ value: string) {}\n}', ans: [['readonly']], hint: 'Modifier making value immutable.'
    }),
    L('ts28', 'typescript', 3, 'The satisfies operator', '`const cfg = { port: 443 } satisfies Record<string, number>` validates the shape while keeping the exact type `{ port: number }` instead of widening.', {
      k: 'blank', code: 'const palette = { red: "#f00" } ___ Record<string, string>;', ans: [['satisfies']], hint: 'TypeScript 4.9+ operator that checks without widening.'
    }),
    L('ts29', 'typescript', 3, 'Type erasure at runtime', 'All interfaces, type aliases, and generics are stripped when compiling to JavaScript — never rely on TypeScript types alone to validate untrusted network input.', {
      k: 'choice', q: 'What happens to TypeScript `interface` declarations when compiled to JavaScript?', opts: ['They are completely erased (zero bytes in the output JS)', 'They become ES6 classes', 'They turn into JSON Schema validators', 'They throw runtime errors on mismatch'], a: 0
    }),
    P('tsP3', 'typescript', 3, 'Project: Typed event bus signature', 'Constrain `emit` so the payload type automatically matches the event name in `EventMap`.', {
      k: 'blank', code: 'type Events = { login: { user: string }; logout: void };\nfunction emit<K extends ___ Events>(name: K, payload: Events[K]) {}', ans: [['keyof']], hint: 'Constrain K to keys of Events.'
    }),

    /* ==================== KOTLIN (24 new + 6 existing = 30) ==================== */
    L('k7', 'kotlin', 1, 'String template expressions', 'Use `$name` for a simple variable and `${expr}` for any expression inside a Kotlin string.', {
      k: 'predict', code: 'val a = 3\nval b = 4\nprintln("${a + b}")', ans: ['7'], hint: '3 + 4.'
    }),
    L('k8', 'kotlin', 1, 'Immutability with val', '`val` is read-only (like `const`/`final`); `var` is mutable. Reassigning a `val` is a compile error.', {
      k: 'fix', code: 'val count = 0\ncount = 1', line: 1, ans: ['var count = 0'], hint: 'Change val to var so count can be reassigned.'
    }),
    L('k9', 'kotlin', 2, 'Safe call operator ?.', '`s?.length` returns the length if `s` is non-null, or `null` if `s` is `null` — never throwing NPE.', {
      k: 'predict', code: 'val s: String? = null\nprintln(s?.length)', ans: ['null'], hint: 'Safe call returns null.'
    }),
    L('k10', 'kotlin', 2, 'Elvis operator ?:', '`expr ?: fallback` returns `fallback` whenever `expr` is `null`.', {
      k: 'predict', code: 'val name: String? = null\nprintln(name ?: "anon")', ans: ['anon'], hint: 'Falls back to "anon".'
    }),
    L('k11', 'kotlin', 2, 'Smart casts with is', 'Inside `if (x is String)`, Kotlin automatically casts `x` to `String` so you can call `.length` directly.', {
      k: 'blank', code: 'fun len(x: Any): Int =\n    if (x ___ String) x.length else 0', ans: [['is']], hint: 'Kotlin type-check operator.'
    }),
    L('k12', 'kotlin', 2, 'Safe cast as?', '`x as? Int` returns `null` instead of throwing `ClassCastException` if `x` is not an `Int`.', {
      k: 'predict', code: 'val x: Any = "hello"\nval n: Int? = x as? Int\nprintln(n ?: -1)', ans: ['-1'], hint: 'as? returns null, so ?: gives -1.'
    }),
    L('k13', 'kotlin', 1, 'when expressions', '`when` replaces `switch` and can match values, ranges (`in 1..5`), and types.', {
      k: 'predict', code: 'val n = 4\nval r = when (n) {\n    in 1..5 -> "small"\n    else -> "big"\n}\nprintln(r)', ans: ['small'], hint: '4 is in 1..5.'
    }),
    L('k14', 'kotlin', 1, 'Ranges & step', '`1..5` includes 5; `1 until 5` stops at 4; `5 downTo 1` counts backward.', {
      k: 'predict', code: 'var s = 0\nfor (i in 1..6 step 2) s += i\nprintln(s)', ans: ['9'], hint: '1 + 3 + 5.'
    }),
    L('k15', 'kotlin', 2, 'Single-expression functions', '`fun double(n: Int) = n * 2` infers the return type automatically.', {
      k: 'predict', code: 'fun double(n: Int) = n * 2\nprintln(double(7))', ans: ['14'], hint: '7 * 2.'
    }),
    L('k16', 'kotlin', 2, 'Default & named parameters', 'Parameters can have defaults, and callers can pass arguments in any order by name.', {
      k: 'predict', code: 'fun tag(t: String, wrap: String = "[]") = "${wrap[0]}$t${wrap[1]}"\nprintln(tag("ok"))', ans: ['[ok]'], hint: 'wrap defaults to "[]".'
    }),
    P('kP1', 'kotlin', 2, 'Project: Safe port parser', 'Combine `toIntOrNull()`, `when`, and the Elvis operator.', {
      k: 'predict', code: 'val raw = "abc"\nval port = raw.toIntOrNull() ?: 8080\nprintln(port)', ans: ['8080'], hint: '"abc".toIntOrNull() is null.'
    }),
    L('k17', 'kotlin', 2, 'Classes are final by default', 'You must mark a class `open` to allow inheritance (`class Dog : Animal()`).', {
      k: 'blank', code: '___ class Animal(val name: String)\nclass Dog(name: String) : Animal(name)', ans: [['open']], hint: 'Keyword allowing a class to be subclassed.'
    }),
    L('k18', 'kotlin', 2, 'object singletons', '`object Config { val port = 443 }` creates a thread-safe singleton in one line.', {
      k: 'blank', code: '___ AppConfig {\n    const val VERSION = "1.0"\n}', ans: [['object']], hint: 'Kotlin singleton declaration keyword.'
    }),
    L('k19', 'kotlin', 3, 'data class copy & destructuring', '`val (x, y) = point` unpacks a `data class`, and `.copy(x = 9)` clones it with modified fields.', {
      k: 'predict', code: 'data class Pt(val x: Int, val y: Int)\nval p = Pt(2, 5).copy(x = 10)\nprintln(p.x + p.y)', ans: ['15'], hint: '10 + 5.'
    }),
    L('k20', 'kotlin', 3, 'Sealed classes', 'A `sealed class` restricts all subclasses to a known set, so `when` needs no `else` branch and catches missing cases at compile time.', {
      k: 'blank', code: '___ class Result\nclass Ok(val v: Int) : Result()\nclass Err(val m: String) : Result()', ans: [['sealed']], hint: 'Keyword for a closed class hierarchy.'
    }),
    L('k21', 'kotlin', 2, 'Read-only vs mutable collections', '`listOf(1, 2)` is read-only; use `mutableListOf(1, 2)` when you need `.add()`.', {
      k: 'fix', code: 'val xs = listOf(1, 2)\nxs.add(3)', line: 1, ans: ['val xs = mutableListOf(1, 2)'], hint: 'Use mutableListOf so add() is allowed.'
    }),
    L('k22', 'kotlin', 2, 'Extension functions', 'Add methods to any class (even `String` or `Int`) without modifying or subclassing it.', {
      k: 'predict', code: 'fun Int.isEven() = this % 2 == 0\nprintln(8.isEven())', ans: ['true'], hint: '8 % 2 == 0.'
    }),
    L('k23', 'kotlin', 3, 'Scope functions: let & apply', '`x?.let { ... }` runs a block only when `x` is non-null. `obj.apply { ... }` configures `this` and returns `obj`.', {
      k: 'predict', code: 'val name: String? = "Ada"\nval len = name?.let { it.length } ?: 0\nprintln(len)', ans: ['3'], hint: '"Ada" has 3 letters.'
    }),
    P('kP2', 'kotlin', 3, 'Project: Collection pipeline', 'Filter and sum positive numbers using Kotlin\'s trailing lambda syntax.', {
      k: 'predict', code: 'val total = listOf(-2, 3, -1, 5).filter { it > 0 }.sum()\nprintln(total)', ans: ['8'], hint: '3 + 5.'
    }),
    L('k24', 'kotlin', 3, 'suspend functions', 'A `suspend` function can pause execution (e.g. during network I/O) without blocking the underlying thread, and can only be called from a coroutine or another `suspend` function.', {
      k: 'blank', code: '___ fun fetchProfile(): String {\n    delay(100)\n    return "Ada"\n}', ans: [['suspend']], hint: 'Modifier for coroutine-pausing functions.'
    }),
    L('k25', 'kotlin', 3, 'launch vs async', '`launch` starts a fire-and-forget coroutine returning `Job`; `async` returns a `Deferred<T>` whose result you get with `.await()`.', {
      k: 'choice', q: 'Which coroutine builder returns a `Deferred<T>` result you can `.await()`?', opts: ['async', 'launch', 'run', 'apply'], a: 0
    }),
    L('k26', 'kotlin', 3, 'Dispatchers', '`Dispatchers.Main` runs on the UI thread, `Dispatchers.IO` handles blocking disk/network calls, and `Dispatchers.Default` handles CPU-heavy work.', {
      k: 'choice', q: 'Which Kotlin Coroutines dispatcher is designed for blocking file or network I/O?', opts: ['Dispatchers.IO', 'Dispatchers.Main', 'Dispatchers.Unconfined', 'Dispatchers.UI'], a: 0
    }),
    L('k27', 'kotlin', 3, 'Kotlin Flow', '`Flow<T>` is a cold asynchronous stream that emits values over time and only starts computing when `.collect { ... }` is called.', {
      k: 'choice', q: 'When does a cold Kotlin `Flow` start executing its builder block?', opts: ['When a collector calls .collect() on it', 'Immediately at creation time', 'At compile time', 'Only on Android'], a: 0
    }),
    P('kP3', 'kotlin', 3, 'Project: Structured async/await', 'Run two `suspend` calls concurrently inside `coroutineScope` and combine their results.', {
      k: 'blank', code: 'val a = async { loadA() }\nval b = async { loadB() }\nval sum = a.___() + b.___()', ans: [['await'], ['await']], hint: 'Call await on both Deferred values.'
    }),

    /* ==================== SWIFT (24 new + 6 existing = 30) ==================== */
    L('sw7', 'swift', 1, 'Strict numeric types', 'Swift never implicitly converts `Int` to `Double`. Convert explicitly with `Double(n)`.', {
      k: 'predict', code: 'let a = 3\nlet b = 2.5\nprint(Double(a) + b)', ans: ['5.5'], hint: '3.0 + 2.5.'
    }),
    L('sw8', 'swift', 1, 'Tuples & named elements', 'Tuples group values and can even name their elements: `let res = (code: 200, msg: "OK")`.', {
      k: 'predict', code: 'let res = (code: 200, msg: "OK")\nprint(res.code)', ans: ['200'], hint: 'Access the named element .code.'
    }),
    L('sw9', 'swift', 2, 'if let optional binding', '`if let name = optName` safely unwraps an optional inside the `if` block.', {
      k: 'predict', code: 'let nick: String? = "Ada"\nif let n = nick {\n    print(n)\n}', ans: ['Ada'], hint: 'nick is non-nil.'
    }),
    L('sw10', 'swift', 2, 'Nil-coalescing operator ??', '`opt ?? defaultVal` unwraps `opt` or returns `defaultVal` when `opt` is `nil`.', {
      k: 'predict', code: 'let port: Int? = nil\nprint(port ?? 443)', ans: ['443'], hint: 'port is nil, so 443 is used.'
    }),
    L('sw11', 'swift', 2, 'Optional chaining ?.', '`user?.address?.city` safely returns `nil` if any link in the chain is `nil`.', {
      k: 'choice', q: 'If `user` is `nil`, what does `user?.name` evaluate to in Swift?', opts: ['nil (of type String?)', 'A fatal crash', 'An empty string ""', 'A compile error'], a: 0
    }),
    L('sw12', 'swift', 1, 'Closed vs half-open ranges', '`1...4` includes 4 (1, 2, 3, 4). `1..<4` stops before 4 (1, 2, 3).', {
      k: 'predict', code: 'var total = 0\nfor i in 1..<4 { total += i }\nprint(total)', ans: ['6'], hint: '1 + 2 + 3.'
    }),
    L('sw13', 'swift', 2, 'Dictionaries return Optionals', 'Looking up a key in a Swift `Dictionary` always returns an Optional (`V?`) because the key might not exist.', {
      k: 'predict', code: 'let ports = ["ssh": 22]\nprint(ports["http"] ?? 80)', ans: ['80'], hint: '"http" is missing, so nil ?? 80.'
    }),
    L('sw14', 'swift', 2, 'Exhaustive switch without fallthrough', 'Swift `switch` cases break automatically and can match ranges (`case 90...100:`).', {
      k: 'predict', code: 'let score = 85\nswitch score {\ncase 90...100: print("A")\ncase 80..<90: print("B")\ndefault: print("C")\n}', ans: ['B'], hint: '85 is in 80..<90.'
    }),
    L('sw15', 'swift', 2, 'Closures & shorthand $0', 'Swift closures can omit parameter names and use `$0`, `$1` for arguments.', {
      k: 'predict', code: 'let nums = [1, 2, 3]\nlet out = nums.map { $0 * 10 }\nprint(out[1])', ans: ['20'], hint: 'Index 1 is 2 * 10.'
    }),
    P('swP1', 'swift', 2, 'Project: Filter & reduce pipeline', 'Filter even numbers and sum them with `reduce(0, +)`.', {
      k: 'predict', code: 'let sum = [1, 2, 3, 4, 5, 6].filter { $0 % 2 == 0 }.reduce(0, +)\nprint(sum)', ans: ['12'], hint: '2 + 4 + 6.'
    }),
    L('sw16', 'swift', 2, 'mutating methods on structs', 'Because structs are value types, any method that modifies a struct\'s properties must be marked `mutating`.', {
      k: 'blank', code: 'struct Counter {\n    var n = 0\n    ___ func inc() { n += 1 }\n}', ans: [['mutating']], hint: 'Keyword allowing a struct method to modify self.'
    }),
    L('sw17', 'swift', 2, 'Computed properties', 'A computed property calculates its value on the fly without storing a field.', {
      k: 'predict', code: 'struct Rect {\n    var w: Int, h: Int\n    var area: Int { w * h }\n}\nprint(Rect(w: 3, h: 5).area)', ans: ['15'], hint: '3 * 5.'
    }),
    L('sw18', 'swift', 2, 'Enums with associated values', 'Swift enums can attach typed payloads to each case and extract them with `switch`.', {
      k: 'predict', code: 'enum Status { case ok(Int), fail }\nlet s = Status.ok(200)\nswitch s {\ncase .ok(let code): print(code)\ncase .fail: print(0)\n}', ans: ['200'], hint: 'Extracts 200 from .ok(200).'
    }),
    L('sw19', 'swift', 2, 'Classes are reference types', 'Unlike `struct`, assigning a `class` instance copies the reference — both variables point to the same object.', {
      k: 'predict', code: 'class Box { var n = 1 }\nlet a = Box()\nlet b = a\nb.n = 9\nprint(a.n)', ans: ['9'], hint: 'a and b reference the same Box.'
    }),
    L('sw20', 'swift', 2, 'Protocols', 'A `protocol` defines a blueprint of properties and methods that structs, classes, and enums can adopt.', {
      k: 'blank', code: '___ Named {\n    var name: String { get }\n}', ans: [['protocol']], hint: 'Swift\'s equivalent of an interface.'
    }),
    L('sw21', 'swift', 2, 'Extensions', '`extension` adds new methods or computed properties to any existing type — even standard library types like `Int` or `String`.', {
      k: 'predict', code: 'extension Int { var doubled: Int { self * 2 } }\nprint(6.doubled)', ans: ['12'], hint: '6 * 2.'
    }),
    L('sw22', 'swift', 3, 'Generics & constraints', '`func swapValues<T>(_ a: inout T, _ b: inout T)` works for any type; `<T: Comparable>` requires comparison support.', {
      k: 'blank', code: 'func biggest<T: ___>(_ a: T, _ b: T) -> T {\n    return a > b ? a : b\n}', ans: [['Comparable']], hint: 'Standard protocol for < and >.'
    }),
    L('sw23', 'swift', 3, 'Protocol extensions (default implementations)', 'Adding a method inside `extension MyProtocol` gives every conforming type a default implementation automatically.', {
      k: 'choice', q: 'What does an `extension` on a `protocol` let you provide in Swift?', opts: ['Default method implementations shared by all conforming types', 'Stored instance variables', 'C++ multiple class inheritance', 'Global mutable state'], a: 0
    }),
    P('swP2', 'swift', 3, 'Project: Protocol-oriented formatter', 'Conform a `struct` to a protocol and call its method.', {
      k: 'predict', code: 'protocol Tag { var tag: String { get } }\nstruct Host: Tag { let ip: String; var tag: String { "host:" + ip } }\nprint(Host(ip: "10.0.0.1").tag)', ans: ['host:10.0.0.1'], hint: '"host:" + "10.0.0.1".'
    }),
    L('sw24', 'swift', 3, 'throws, try, and do-catch', 'Functions that can fail are marked `throws`. Callers mark calls with `try` inside `do { ... } catch { ... }` (or `try?` to turn an error into `nil`).', {
      k: 'blank', code: 'do {\n    let data = ___ loadFile()\n} catch {\n    print(error)\n}', ans: [['try']], hint: 'Keyword required before calling a throwing function.'
    }),
    L('sw25', 'swift', 3, 'defer cleanup', '`defer { ... }` runs right before the current scope exits — whether it exits normally or throws an error.', {
      k: 'predict', code: 'func demo() {\n    defer { print("end") }\n    print("work")\n}\ndemo()', ans: ['work\nend'], hint: 'work prints first, defer runs on exit.'
    }),
    L('sw26', 'swift', 3, 'ARC & weak references', 'Swift uses Automatic Reference Counting (ARC). Marking delegate or closure captures `weak` prevents retain cycles (memory leaks).', {
      k: 'choice', q: 'Why do you write `[weak self]` in a long-lived escaping closure in Swift?', opts: ['To break strong reference cycles so self can be deallocated by ARC', 'To make the closure run on a background thread', 'To prevent compiler optimization', 'Because structs require weak'], a: 0
    }),
    L('sw27', 'swift', 3, 'async/await & Actors', 'An `actor` is like a class that serializes access to its mutable state automatically, preventing data races across `async` tasks.', {
      k: 'blank', code: '___ Counter {\n    var value = 0\n    func inc() { value += 1 }\n}', ans: [['actor']], hint: 'Swift concurrency type that isolates mutable state.'
    }),
    P('swP3', 'swift', 3, 'Project: Safe throwing parser with try?', 'Use `try?` and `??` to handle a throwing function in one clean expression.', {
      k: 'blank', code: 'let cfg = (___? parseConfig(raw)) ?? defaultConfig', ans: [['try']], hint: 'Optional try turns thrown errors into nil.'
    })
  ];

  const PACK = { meta, units, lessons };
  if (typeof globalThis !== 'undefined') {
    (globalThis._CL_PACKS = globalThis._CL_PACKS || []).push(PACK);
    if (typeof CodeLessons !== 'undefined' && CodeLessons.registerPack) CodeLessons.registerPack(PACK);
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = PACK;
})();
