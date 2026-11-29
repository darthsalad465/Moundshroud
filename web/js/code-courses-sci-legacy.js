// College-course pack: Scientific & Legacy Track (R, Julia, Fortran, COBOL, Pascal)
// Every course progresses from Beginner (1) -> Intermediate (2) -> Advanced (3) with unit lecture guides,
// syntax cheat sheets, mini projects, boss challenges, and free/open-source textbook references.
(() => {
  const L = (id, lang, lv, t, teach, ex, extra) => Object.assign({ id, lang, lv, t, teach, ex }, extra || {});
  const P = (id, lang, lv, t, teach, ex, extra) => Object.assign(L(id, lang, lv, t, teach, ex, extra), { proj: 1 });

  const meta = {
    r: {
      code: 'STAT 210',
      track: 'Scientific & Data Computing',
      hours: '30–40 hrs',
      prereq: 'Introductory algebra and basic statistics helpful',
      summary: 'A university statistical computing course in R: atomic vectors, vectorized arithmetic, factors, lists, data frames, tidy pipelines, probability distributions, hypothesis testing, linear models, matrices, and S3 dispatch.',
      outcomes: [
        'Manipulate atomic vectors, lists, factors, and data frames using 1-based and logical indexing',
        'Handle missing values (NA) safely and build clean pipelines with the native pipe (|>)',
        'Write vectorized functions and functional transformations with lapply, sapply, and tapply',
        'Compute probabilities, run hypothesis tests, and fit linear regression models with lm()',
        'Understand R lexical scoping, matrix algebra, S3 method dispatch, and reproducible workflows'
      ],
      resources: [
        { name: 'R for Data Science (2e) — Hadley Wickham et al.', kind: 'Free Open Book (CC BY-NC-ND)', url: 'https://r4ds.hadley.nz/' },
        { name: 'Advanced R (2e) — Hadley Wickham', kind: 'Free Open Textbook', url: 'https://adv-r.hadley.nz/' },
        { name: 'An Introduction to R (CRAN Official Manual)', kind: 'Official Free Manual', url: 'https://cran.r-project.org/doc/manuals/r-release/R-intro.html' },
        { name: 'Hands-On Programming with R', kind: 'Free Online Book', url: 'https://rstudio-education.github.io/hopr/' }
      ]
    },
    julia: {
      code: 'CS 340',
      track: 'Scientific & Data Computing',
      hours: '30–40 hrs',
      prereq: 'Basic programming in Python, MATLAB, or C recommended',
      summary: 'High-performance scientific computing in Julia: solving the two-language problem with LLVM JIT compilation, multiple dispatch, parametric types, dot broadcasting, linear algebra, macros, and multi-threading.',
      outcomes: [
        'Write expressive, fast Julia using 1-based arrays, ranges, comprehensions, and dot broadcasting',
        'Design composable scientific libraries with abstract types, parametric structs, and multiple dispatch',
        'Diagnose and eliminate type instability and unnecessary allocations with @code_warntype and @view',
        'Use column-major matrices, LinearAlgebra solvers, and zero-cost C interoperability (ccall)',
        'Build hygienic macros, modular packages, and multi-threaded numerical loops'
      ],
      resources: [
        { name: 'Official Julia Documentation', kind: 'Official Free Manual (MIT)', url: 'https://docs.julialang.org/en/v1/' },
        { name: 'Think Julia: How to Think Like a Computer Scientist', kind: 'Free Open Textbook', url: 'https://benlauwens.github.io/ThinkJulia.jl/latest/book.html' },
        { name: 'MIT 18.S191 Introduction to Computational Thinking', kind: 'Free MIT Course (Julia)', url: 'https://computationalthinking.mit.edu/' },
        { name: 'Julia Data Science', kind: 'Free Open-Source Book', url: 'https://juliadatascience.io/' }
      ]
    },
    fortran: {
      code: 'CS 345',
      track: 'Scientific & HPC Computing',
      hours: '28–38 hrs',
      prereq: 'Basic programming and introductory linear algebra',
      summary: 'Modern Fortran (90/2008/2018) for scientific and high-performance computing: implicit none, whole-array operations, pure/elemental procedures, modules, derived types, cache-friendly column-major kernels, coarrays, and C/BLAS interop.',
      outcomes: [
        'Write safe modern free-form Fortran using implicit none, iso_fortran_env kinds, and intent attributes',
        'Leverage whole-array expressions, array sections, where masks, and allocatable arrays',
        'Structure large numerical codes with modules, derived types, and generic interfaces',
        'Optimize numerical kernels for column-major memory layout, SIMD vectorization, and do concurrent',
        'Use Fortran 2008 coarrays and iso_c_binding to interface with C and BLAS/LAPACK'
      ],
      resources: [
        { name: 'Fortran-lang Official Learn & Quickstart', kind: 'Open-Source Community Guide', url: 'https://fortran-lang.org/learn/' },
        { name: 'Modern Fortran Tutorial (Fortran-lang)', kind: 'Free Interactive Reference', url: 'https://fortran-lang.org/en/learn/quickstart/' },
        { name: 'Introduction to Programming using Fortran 95/2003/2008 (Ed Jorgensen)', kind: 'Free Open Textbook', url: 'https://www.egr.unlv.edu/~ed/fortran.html' },
        { name: 'GNU Fortran (gfortran) Manual', kind: 'Official Free Compiler Manual', url: 'https://gcc.gnu.org/onlinedocs/gfortran/' }
      ]
    },
    cobol: {
      code: 'IS 310',
      track: 'Enterprise & Legacy Systems',
      hours: '25–35 hrs',
      prereq: 'Basic programming concepts helpful',
      summary: 'Enterprise mainframe programming in COBOL: four-division architecture, fixed-format columns, PIC clauses, exact fixed-point decimal arithmetic, COMP-3 packed decimals, structured PERFORM loops, tables, copybooks, and sequential/indexed batch file processing.',
      outcomes: [
        'Read and write fixed-format COBOL across IDENTIFICATION, ENVIRONMENT, DATA, and PROCEDURE divisions',
        'Design exact financial record layouts using level numbers, PIC clauses, 88-level flags, and COMP-3',
        'Perform rounding-safe business arithmetic without IEEE 754 floating-point drift',
        'Implement structured control flow with IF/END-IF, EVALUATE, PERFORM VARYING, and table SEARCH',
        'Process sequential and indexed VSAM batch files and modularize code with COPY and CALL'
      ],
      resources: [
        { name: 'Open Mainframe Project — COBOL Programming Course', kind: 'Free Linux Foundation Course', url: 'https://github.com/openmainframeproject/cobol-programming-course' },
        { name: 'GnuCOBOL Programmer\'s Guide', kind: 'Free Open-Source Manual', url: 'https://gnucobol.sourceforge.io/guides.html' },
        { name: 'IBM Enterprise COBOL Language Reference', kind: 'Official Free Documentation', url: 'https://www.ibm.com/docs/en/cobol-zos' }
      ]
    },
    pascal: {
      code: 'CS 180',
      track: 'Structured & Compiler Foundations',
      hours: '25–35 hrs',
      prereq: 'None — historically designed by Niklaus Wirth as the premier teaching language',
      summary: 'Structured programming and compiler foundations in Pascal & Free Pascal: strong static typing, subranges, enumerations, native sets, records, pass-by-reference var parameters, typed pointers, modular units, Object Pascal classes, and single-pass compilation.',
      outcomes: [
        'Write clean, strongly typed structured programs with clear declaration sections and begin/end blocks',
        'Model domains safely using enumerations, subrange types, native sets, and records',
        'Distinguish value, var (by-reference), and const parameters in procedures and recursive functions',
        'Manage typed pointers, dynamic memory (new/dispose), and text or binary files safely',
        'Organize software into interface/implementation units, Object Pascal classes, and exception blocks'
      ],
      resources: [
        { name: 'Free Pascal Reference Guide', kind: 'Official Free Manual (LGPL/GPL)', url: 'https://www.freepascal.org/docs-html/ref/ref.html' },
        { name: 'Modern Object Pascal Introduction for Programmers (Michalis Kamburelis)', kind: 'Free Open Book', url: 'https://castle-engine.io/modern_pascal' },
        { name: 'Essential Pascal (Marco Cantu)', kind: 'Free Classic Book', url: 'https://www.marcocantu.com/epascal/' }
      ]
    }
  };

  const units = {
    r: [
      ['Foundations, Assignment & Atomic Vectors', 'print(); <- assignment; atomic types; vectorized arithmetic; 1-based indexing; seq() and recycling', 'rr1 rr4 rr5 rr10 rr11', {
        overview: 'In R, even a single number is a length-1 vector. Idiomatic R assigns values with `<-`, indexes starting at 1, and applies arithmetic element-by-element across entire vectors without explicit loops.',
        syntax: 'x <- c(10, 20, 30)\ny <- x * 2 + 1\nseq(0, 10, by = 2)  # 0 2 4 6 8 10\nx[1]                # 10 (1-based)',
        pitfalls: 'When two vectors of different lengths are added, R silently recycles the shorter vector — always check lengths if a warning appears.'
      }],
      ['Indexing, Factors, Lists & Missing Data', 'mean(); NA propagation & na.rm; negative indexing; named vectors; lists [[ ]] vs [ ]; factors', 'rr2 rr6 rr12 rr13 rr14', {
        overview: 'Real-world datasets are messy: missing values are represented by `NA`, heterogeneous records live in `list` objects, and categorical variables are encoded as `factor` vectors with fixed levels.',
        syntax: 'mean(c(2, NA, 8), na.rm = TRUE)  # 5\nx[-1]           # drop first element\nlst <- list(id = 1, scores = c(9, 8))\nlst[["scores"]] # extracts the vector itself',
        pitfalls: 'Using single brackets `lst[1]` returns a 1-element sublist, not the underlying value — use `lst[[1]]` or `lst$name` to extract the element.'
      }],
      ['Data Frames, Filtering & Tidy Pipelines', 'data.frame(); $ column selection; logical filtering; subset(); adding columns; gradebook project', 'rr3 rr7 rr8 rr15 rr16 rrP2', {
        overview: 'A `data.frame` is R\'s tabular workhorse: a list of equal-length column vectors. You can select columns with `$`, filter rows with logical vectors `df[df$score > 80, ]`, and derive new columns cleanly.',
        syntax: 'df <- data.frame(name = c("Ada", "Lin"), score = c(95, 78))\nhigh <- df[df$score >= 90, ]\ndf$passed <- df$score >= 80',
        pitfalls: 'Forgetting the trailing comma in `df[df$score > 80, ]` tells R to select columns instead of rows, causing a confusing error.'
      }],
      ['Control Flow, Functions & Functional Iteration', 'if/else vs ifelse(); functions & implicit return; lapply/sapply/tapply; native pipe |> and \\(x)', 'rr17 rr18 rr19 rr20 rrP1', {
        overview: 'R shines when you replace slow scalar `for` loops with vectorized `ifelse()`, the `apply` family, and readable pipelines using the R 4.1+ native pipe `|>` and shorthand lambdas `\\(x)`.',
        syntax: 'square <- function(x) { x^2 }\nsapply(1:4, \\(n) n * 10)\nc(2, 4, 6) |> mean()',
        pitfalls: 'Standard `if (cond)` only accepts a single length-1 logical value; use vectorized `ifelse(cond, a, b)` when branching over an entire vector.'
      }],
      ['Probability, Hypothesis Testing & Linear Models', 'dnorm/pnorm/qnorm/rnorm; t.test & cor; model formulas y ~ x; lm(), summary(), predict()', 'rr9 rr21 rr22 rr23', {
        overview: 'R was built by statisticians: every probability distribution provides four consistent prefixes (`d` density, `p` CDF, `q` quantile, `r` random), and statistical models share the expressive `y ~ x1 + x2` formula syntax.',
        syntax: 'pnorm(1.96)                 # ~0.975\nfit <- lm(mpg ~ wt + hp, data = mtcars)\nsummary(fit)\npredict(fit, newdata = df)',
        pitfalls: 'In a formula, `+` means "include another predictor", not arithmetic addition — wrap arithmetic inside `I(x1 + x2)`.'
      }],
      ['Matrices, Environments, S3 Dispatch & Reproducibility', 'matrix() & %*%; lexical scoping; S3 UseMethod; set.seed() & reproducible pipelines; z-score project', 'rr24 rr25 rr26 rr27 rrP3', {
        overview: 'Under the hood, R combines matrix linear algebra (`%*%`), lexical scoping over parent environments, and the lightweight S3 object system where `print()` or `summary()` dispatches on an object\'s `class` attribute.',
        syntax: 'M <- matrix(1:4, nrow = 2)\nM %*% t(M)          # matrix product\nset.seed(42)\nclass(obj) <- "metric"',
        pitfalls: 'Using `*` on two matrices performs element-wise multiplication, NOT matrix multiplication — always use `%*%` for linear algebra.'
      }]
    ],
    julia: [
      ['Foundations, Types & String Interpolation', 'println(); 1-based arrays & end; Unicode identifiers; $ interpolation; numeric types; Tuples & Dict', 'jl1 jl4 jl10 jl11 jl12', {
        overview: 'Julia combines Python-like readability with C-like speed. Arrays are 1-indexed with `end` referring to the last index, strings interpolate with `$var`, and rational (`//`) and complex (`im`) numbers are built in.',
        syntax: 'x = 3; println("x^2 = $(x^2)")\na = [10, 20, 30]; a[end]  # 30\nd = Dict("a" => 1, "b" => 2)',
        pitfalls: 'Integer overflow in Julia wraps silently on fixed-width `Int64` (unlike Python\'s arbitrary-precision ints) — use `BigInt` when you need unbounded integers.'
      }],
      ['Control Flow, Ranges & Comprehensions', 'a:step:b ranges; array comprehensions; if/elseif/end; ternary; for/while/zip; dot product project', 'jl2 jl8 jl13 jl14 jlP2', {
        overview: 'Julia blocks close with `end` (no indentation sensitivity or braces). Ranges like `1:2:9` are lazy O(1)-memory iterators, and comprehensions `[f(x) for x in xs if cond]` allocate tightly typed arrays.',
        syntax: 'total = 0\nfor (i, v) in enumerate([10, 20])\n    total += i * v\nend\n[x^2 for x in 1:5 if isodd(x)]',
        pitfalls: 'Global loop variables in scripts have soft-scope nuances; putting performance-critical loops inside functions avoids global scope pitfalls and enables full JIT optimization.'
      }],
      ['Functions, Closures & Dot Broadcasting', 'short-form f(x) = ...; dot broadcasting (.); keyword args (;); mutating ! convention; do blocks', 'jl5 jl6 jl15 jl16 jlP1', {
        overview: 'Functions are first-class in Julia and compile specialized native machine code for each argument type tuple. Appending `.` to any function or operator (`sin.(x)`, `x .+ 1`) fuses element-wise loops without temporary arrays.',
        syntax: 'f(x; scale=1) = scale * x^2\npush!(arr, 99)          # ! means mutates\ny = sin.(x) .+ cos.(x)  # single fused loop',
        pitfalls: 'Forgetting the dot in `x + 1` where `x` is a vector throws a `MethodError` — Julia never silently broadcasts `+` without `.+`.'
      }],
      ['Type System, Structs & Multiple Dispatch', 'multiple dispatch; immutable structs; abstract types & <:; parametric Point{T}; mutable & Union', 'jl7 jl9 jl17 jl18 jl19', {
        overview: 'Multiple dispatch is Julia\'s core design paradigm: instead of attaching methods to one class, a function selects the most specific method based on the runtime types of ALL arguments.',
        syntax: 'abstract type Shape end\nstruct Circle{T<:Real} <: Shape\n    r::T\nend\narea(c::Circle) = pi * c.r^2',
        pitfalls: 'Leaving struct fields untyped (`x::Any`) forces heap boxing and destroys performance — parameterize structs with `T` instead.'
      }],
      ['Scientific Arrays, Linear Algebra & Performance', 'LLVM JIT speed; column-major matrices; type stability & @code_warntype; @view; LinearAlgebra \\', 'jl3 jl20 jl21 jl22 jl23', {
        overview: 'Julia achieves C/Fortran speed by compiling type-stable functions through LLVM. Writing column-major inner loops, avoiding slice copies with `@view`, and using `LinearAlgebra` solvers (`A \\ b`) unlocks peak throughput.',
        syntax: 'using LinearAlgebra\nM = [1 2; 3 4]\n@view M[:, 1]   # zero-allocation column slice\nx = A \\ b       # solve Ax = b',
        pitfalls: 'Returning an `Int` on one branch and a `Float64` on another causes type instability — initialize accumulators to `zero(eltype(x))`.'
      }],
      ['Metaprogramming, Modules & Parallelism', 'Symbols & macros; modules & Pkg; Threads.@threads & Channel; ccall; geometry dispatch project', 'jl24 jl25 jl26 jl27 jlP3', {
        overview: 'Because Julia is homoiconic, code is represented as `Expr` data structures that macros transform before compilation. Built-in multi-threading (`Threads.@threads`) and zero-overhead `ccall` complete the scientific stack.',
        syntax: 'macro twice(ex)\n    return :( $(esc(ex)); $(esc(ex)) )\nend\nThreads.@threads for i in 1:N\n    out[i] = work(i)\nend',
        pitfalls: 'Updating a shared scalar variable inside `Threads.@threads` causes a data race — use per-thread accumulators or `Threads.Atomic`.'
      }]
    ],
    fortran: [
      ['Program Structure, Implicit None & Types', 'print *; program/end program; implicit none; intrinsic types; parameter & real64; ** and integer division', 'fo1 fo4 fo5 fo6 fo7', {
        overview: 'Modern free-form Fortran (90+) pairs crystal-clear mathematical syntax with fierce optimizing compilers. Every modern program starts with `implicit none` so undeclared variables are caught at compile time.',
        syntax: 'program demo\n  use iso_fortran_env, only: dp => real64\n  implicit none\n  real(dp), parameter :: pi = 3.141592653589793_dp\n  print *, pi\nend program demo',
        pitfalls: 'Without `implicit none`, variables starting with I–N silently become integers and all others become single-precision reals — a famous source of subtle bugs.'
      }],
      ['Control Flow, Loops & Formatted I/O', 'do loops; if/then/else if; select case & do while; exit/cycle; formatted write & files; table project', 'fo3 fo8 fo9 fo10 foP1', {
        overview: 'Fortran uses explicit `end if`, `end do`, and `end select` blocks, relational operators (`==`, `/=`, `.and.`, `.or.`), and powerful edit descriptors like `(I4, F8.2)` for aligned scientific tables and file I/O.',
        syntax: 'do i = 1, 10, 2\n  if (i == 5) cycle\n  write(*, "(I3, F8.2)") i, real(i)**2\nend do',
        pitfalls: 'Fortran\'s not-equal operator is `/=` (not `!=`), and logical operators require dots: `.and.`, `.or.`, `.not.`.'
      }],
      ['Whole-Array Operations, Slicing & Column-Major Layout', '1-based arrays; custom bounds; whole-array ops & sections; allocatable; where & matmul/sum', 'fo2 fo11 fo12 fo13 fo14', {
        overview: 'Arrays are first-class mathematical objects in Fortran. You can add entire arrays (`c = a + b`), slice strides (`a(1:10:2)`), apply masked `where` updates, and allocate runtime sizes cleanly with `allocatable`.',
        syntax: 'real, allocatable :: a(:), b(:)\nallocate(a(n), b(n))\na = 2.0 * b + 1.0\nwhere (a < 0.0) a = 0.0',
        pitfalls: 'Remember Fortran stores 2D arrays in column-major order: `A(i, j)` varies fastest along the first index `i`.'
      }],
      ['Subroutines, Functions & Intent Safety', 'subroutine vs function; intent(in/out/inout); assumed-shape (:); recursive/pure/elemental; norm project', 'fo15 fo16 fo17 fo18 foP2', {
        overview: 'Fortran separates `subroutine` (invoked with `call`, may modify multiple outputs) from `function` (returns a value). Declaring `intent(in)`, `pure`, and assumed-shape arrays `x(:)` lets the compiler prove safety and vectorize aggressively.',
        syntax: 'pure real function norm2_custom(x)\n  real, intent(in) :: x(:)\n  norm2_custom = sqrt(sum(x**2))\nend function norm2_custom',
        pitfalls: 'Passing an explicit-shape array without an explicit interface (i.e., outside a `module`) disables compiler shape checking — always place procedures inside modules.'
      }],
      ['Modules, Derived Types & Object-Oriented Fortran', 'module & use; private/public; derived types & %; type-bound procedures; generic interfaces; pointers', 'fo19 fo20 fo21 fo22 fo23', {
        overview: 'Modules are the backbone of modern Fortran software engineering: they bundle derived types (`type`), type-bound methods, `private`/`public` encapsulation, and compile-time interface checking.',
        syntax: 'module geo\n  type :: vec2\n    real :: x, y\n  end type vec2\nend module geo\n! access fields with v%x, v%y',
        pitfalls: 'Fortran uses `%` (not `.`) to access derived-type components (`v%x`), because `.` is reserved for operators like `.and.` and `.true.`.'
      }],
      ['High-Performance Computing, Coarrays & C Interop', 'column-major cache locality; do concurrent & SIMD; Fortran 2008 coarrays; iso_c_binding; matvec project', 'fo24 fo25 fo26 fo27 foP3', {
        overview: 'Fortran powers weather models, astrophysics, and supercomputers because its no-aliasing guarantees, `do concurrent` loops, built-in PGAS coarrays, and `iso_c_binding` C interop map directly onto HPC hardware.',
        syntax: 'do j = 1, n          ! outer: columns\n  do i = 1, m        ! inner: contiguous rows\n    y(i) = y(i) + A(i, j) * x(j)\n  end do\nend do',
        pitfalls: 'Iterating `j` in the inner loop of `A(i, j)` strides across columns, causing cache misses and losing 5–10x performance.'
      }]
    ],
    cobol: [
      ['Program Divisions, Fixed-Format Columns & DISPLAY', 'DISPLAY; four divisions; fixed-format columns (Area A/B, col 7); IDENTIFICATION & STOP RUN; ACCEPT', 'cb1 cb2 cb4 cb5 cb6', {
        overview: 'COBOL (Common Business-Oriented Language) organizes every program into four readable English-like divisions: IDENTIFICATION, ENVIRONMENT, DATA, and PROCEDURE. Classic fixed-format source assigns strict meaning to columns 1–72.',
        syntax: '       IDENTIFICATION DIVISION.\n       PROGRAM-ID. HELLO.\n       PROCEDURE DIVISION.\n           DISPLAY "HELLO WORLD".\n           STOP RUN.',
        pitfalls: 'In fixed-format COBOL, placing a division header outside Area A (cols 8–11) or code before Area B (col 12) causes syntax errors, and column 7 `*` marks a comment.'
      }],
      ['Data Description, PIC Clauses & Hierarchy Levels', 'PIC 9/X/A; level numbers 01/05/77; implied decimal V & edited $Z,ZZ9.99; 88-level flags; REDEFINES', 'cb3 cb7 cb8 cb9 cb10', {
        overview: 'COBOL defines exact byte-level data layouts in the DATA DIVISION. `PIC` (PICTURE) templates specify digits (`9`), characters (`X`), implied decimal points (`V`), signs (`S`), and human-readable currency masks (`$Z,ZZ9.99`).',
        syntax: '01  EMP-RECORD.\n    05  EMP-NAME   PIC X(20).\n    05  EMP-PAY    PIC S9(5)V99 VALUE 0.\n    05  EMP-STATUS PIC X.\n        88  IS-ACTIVE VALUE "A".',
        pitfalls: 'Never confuse `V` (implied decimal for math, takes 0 bytes) with `.` (edited decimal for printing only — you cannot perform arithmetic on an edited PIC field).'
      }],
      ['Data Movement & Fixed-Point Business Arithmetic', 'MOVE padding/truncation; ADD/SUBTRACT/MULTIPLY/DIVIDE; COMPUTE & ROUNDED/ON SIZE ERROR; COMP-3; payroll project', 'cb11 cb12 cb13 cb14 cbP1', {
        overview: 'Banks still trust COBOL for trillions in daily transactions because COBOL uses exact fixed-point base-10 arithmetic (especially `COMP-3` packed decimal) with explicit `ROUNDED` and `ON SIZE ERROR` overflow guards.',
        syntax: 'COMPUTE NET-PAY ROUNDED = GROSS-PAY * (1 - TAX-RATE)\n    ON SIZE ERROR DISPLAY "OVERFLOW"\nEND-COMPUTE.',
        pitfalls: 'Moving a longer string or number into a smaller `PIC` silently truncates — alphanumeric fields truncate on the right, while numeric fields truncate high-order digits on the left!'
      }],
      ['Structured Control Flow & PERFORM Loops', 'IF/ELSE/END-IF; EVALUATE/WHEN/ALSO; PERFORM paragraphs & TIMES; PERFORM UNTIL/VARYING; STRING/INSPECT', 'cb15 cb16 cb17 cb18 cb19', {
        overview: 'Modern structured COBOL avoids `GO TO` by using explicit scope terminators (`END-IF`, `END-EVALUATE`, `END-PERFORM`), multi-dimensional `EVALUATE` decision tables, and `PERFORM VARYING` loops.',
        syntax: 'EVALUATE TRUE\n    WHEN SCORE >= 90 MOVE "A" TO GRADE\n    WHEN SCORE >= 80 MOVE "B" TO GRADE\n    WHEN OTHER       MOVE "C" TO GRADE\nEND-EVALUATE.',
        pitfalls: 'A stray period `.` terminates ALL open `IF` and `PERFORM` blocks at once — use explicit `END-IF` / `END-PERFORM` and reserve periods for the end of paragraphs.'
      }],
      ['Tables (Arrays), Searching & Subprograms', 'OCCURS 1-based tables; INDEXED BY & SEARCH/SEARCH ALL; CALL USING & LINKAGE SECTION; COPY copybooks; lookup project', 'cb20 cb21 cb22 cb23 cbP2', {
        overview: 'COBOL arrays are called tables and are declared with `OCCURS` (1-indexed). Large mainframe systems share record layouts across hundreds of programs with `COPY` copybooks and modularize logic via `CALL ... USING`.',
        syntax: '01  RATE-TABLE.\n    05  RATE-ENTRY OCCURS 10 TIMES\n        INDEXED BY IDX.\n        10  CODE-KEY PIC X(3).\n        10  TAX-PCT  PIC V999.',
        pitfalls: '`SEARCH ALL` performs a fast binary search, but requires `ASCENDING/DESCENDING KEY` on the table and pre-sorted data — otherwise results are silently wrong.'
      }],
      ['Sequential/Indexed Files & Mainframe Batch Architecture', 'SELECT/ASSIGN/FD; OPEN/READ AT END/WRITE/CLOSE; VSAM INDEXED & FILE STATUS; SORT & auditability; batch project', 'cb24 cb25 cb26 cb27 cbP3', {
        overview: 'Nightly batch processing is COBOL\'s signature strength: files are mapped in `ENVIRONMENT DIVISION`, described in `FD` records, read sequentially until `AT END` or randomly by `RECORD KEY` in indexed VSAM datasets, with `FILE STATUS` checked on every I/O.',
        syntax: 'OPEN INPUT TRANS-FILE\nPERFORM UNTIL EOF-FLAG = "Y"\n    READ TRANS-FILE\n        AT END MOVE "Y" TO EOF-FLAG\n        NOT AT END PERFORM PROCESS-REC\n    END-READ\nEND-PERFORM\nCLOSE TRANS-FILE.',
        pitfalls: 'Always check the 2-byte `FILE STATUS` (`"00"` = OK, `"10"` = EOF, `"23"` = key not found) after every `OPEN`, `READ`, and `WRITE` in production jobs.'
      }]
    ],
    pascal: [
      ['Program Structure, Types & Assignments', 'writeln; := assignment; program/var/begin/end.; scalar types & const; div/mod and readln', 'pa1 pa2 pa4 pa5 pa6', {
        overview: 'Niklaus Wirth designed Pascal to teach disciplined, readable structured programming. Every program declares constants and variables up front, uses `:=` for assignment (`=` is equality), and ends its main block with `end.`.',
        syntax: 'program Hello;\nvar\n  n: integer;\nbegin\n  n := 10 div 3;\n  writeln(\'Quotient = \', n);\nend.',
        pitfalls: 'Using `=` instead of `:=` for assignment is a syntax error, and `/` always returns a `real` — use `div` for integer division.'
      }],
      ['Control Flow & Structured Loops', 'for/to/downto loops; if/then/else & begin/end; case..of ranges; while vs repeat..until; countdown project', 'pa3 pa7 pa8 pa9 paP1', {
        overview: 'Pascal enforces clear control flow: compound branches wrap statements in `begin ... end`, `case` supports ranges like `\'a\'..\'z\':`, and `repeat ... until` executes at least once until its condition becomes TRUE.',
        syntax: 'for i := 5 downto 1 do\n  writeln(i);\nrepeat\n  dec(n);\nuntil n = 0;',
        pitfalls: 'Never put a semicolon `;` directly before `else` in `if cond then stmt else stmt2;` — in Pascal, `;` terminates the entire `if` statement!'
      }],
      ['Procedures, Functions & Parameter Passing', 'procedure vs function; value vs var & const params; nested procedures; recursion & forward; short-circuit', 'pa10 pa11 pa12 pa13 pa14', {
        overview: 'Pascal clearly distinguishes `procedure` (performs an action) from `function` (returns a value via `Result` or the function name). Prefixing a parameter with `var` passes by reference so callers see mutations.',
        syntax: 'procedure Swap(var a, b: integer);\nvar t: integer;\nbegin\n  t := a; a := b; b := t;\nend;',
        pitfalls: 'Forgetting `var` passes a copy by value, so changes inside the procedure vanish as soon as it returns.'
      }],
      ['Rich Type System: Subranges, Enumerations, Arrays & Sets', 'enums & subranges; static/dynamic arrays; native set of & in; records & with; char classifier project', 'pa15 pa16 pa17 pa18 paP2', {
        overview: 'Pascal\'s type system pioneered expressive safety: define custom enumerations (`(Mon, Tue, Wed)`), bounded subranges (`1..100`), arrays indexed by any ordinal type (`array[\'a\'..\'z\'] of integer`), and native bitset `set of` types.',
        syntax: 'type\n  TDigit = 0..9;\n  TCharSet = set of char;\nvar\n  vowels: TCharSet;\nbegin\n  vowels := [\'a\', \'e\', \'i\', \'o\', \'u\'];\n  if ch in vowels then writeln(\'vowel\');\nend.',
        pitfalls: 'In `if ch in [\'a\'..\'z\']`, `in` has low precedence — parenthesize boolean comparisons like `(x > 0) and (ch in vowels)`.'
      }],
      ['Pointers, Dynamic Memory & File I/O', 'typed pointers ^T & @; new/dispose & linked lists; text files reset/rewrite/eof; typed binary files; {$R+}', 'pa19 pa20 pa21 pa22 pa23', {
        overview: 'Pascal provides strongly typed pointers (`^T`), explicit heap management (`new`/`dispose`), and both human-readable `text` files and strongly typed binary `file of TRecord` streams — plus optional runtime range checking (`{$R+}`).',
        syntax: 'type PNode = ^TNode;\n     TNode = record val: integer; next: PNode; end;\nvar p: PNode;\nbegin\n  new(p); p^.val := 42; p^.next := nil;\n  dispose(p);\nend.',
        pitfalls: 'Dereferencing a `nil` pointer or forgetting `dispose(p)` causes crashes or memory leaks — always set `p := nil` after `dispose(p)`.'
      }],
      ['Modular Units, Object Pascal & Compiler Heritage', 'unit interface/implementation/uses; Object Pascal class/Create/Free; try/except/finally; single-pass & P-code; unit project', 'pa24 pa25 pa26 pa27 paP3', {
        overview: 'Turbo Pascal and Free Pascal evolved Wirth\'s language into a powerhouse with lightning-fast modular `unit` compilation, Object Pascal classes, structured `try ... finally` resource cleanup, and legendary single-pass recursive-descent compilers.',
        syntax: 'unit MathTools;\ninterface\n  function Square(x: integer): integer;\nimplementation\n  function Square(x: integer): integer;\n  begin Result := x * x; end;\nend.',
        pitfalls: 'Object Pascal class instances are heap references — wrap `obj := TMyClass.Create;` in `try ... finally obj.Free; end;` to prevent leaks on exceptions.'
      }]
    ]
  };

  const lessons = [
    // ==================== R (rr10..rr27, rrP2, rrP3) ====================
    L('rr10', 'r', 1, 'Arrow assignment & atomic types', 'Idiomatic R uses `<-` to bind variables. R\'s core atomic types are `numeric` (double), `integer` (with suffix `L`, e.g. `5L`), `logical` (`TRUE`/`FALSE`), and `character`.', {
      k: 'blank', code: 'count ___ 10L\ntypeof(count)', ans: [['<-']], hint: 'R\'s idiomatic two-character assignment arrow.'
    }, { deep: 'Although `=` also assigns at top level, `<-` is universal in R style guides because `=` is reserved for named function arguments like `mean(x, na.rm = TRUE)`.' }),
    L('rr11', 'r', 1, 'Sequences & vector recycling', 'Create sequences with `a:b` or `seq(from, to, by)`. When adding vectors of unequal length, R recycles the shorter vector from its start.', {
      k: 'predict', code: 'x <- c(10, 20, 30, 40)\ny <- c(1, 2)\nprint(x + y)', ans: ['11 22 31 42', '[1] 11 22 31 42'], hint: 'c(1, 2) recycles to c(1, 2, 1, 2).'
    }, { pitfall: 'If the longer length is not a multiple of the shorter length, R still recycles and only emits a warning.' }),
    L('rr12', 'r', 1, 'Negative indexing & named vectors', 'A negative index drops that element (`x[-1]` drops the first). Vectors can also have names (`c(a = 10, b = 20)`) and be indexed by name.', {
      k: 'predict', code: 'v <- c(a = 10, b = 20, c = 30)\nprint(v[-2])', ans: ['10 30', 'a  c\n10 30', 'a c 10 30'], hint: 'Negative index -2 removes the second element (b = 20).'
    }),
    L('rr13', 'r', 2, 'Lists: [[ ]] vs [ ] extraction', 'Unlike atomic vectors, a `list()` can hold mixed types (numbers, strings, vectors). Single brackets `x[1]` return a sublist, while double brackets `x[[1]]` extract the inner element.', {
      k: 'blank', code: 'rec <- list(id = 7, tags = c("a", "b"))\nrec___"tags"___[2]', ans: [['[['], [']]']], hint: 'Use double brackets to extract the vector itself.'
    }),
    L('rr14', 'r', 2, 'Factors & categorical levels', '`factor()` encodes categorical data as integer codes paired with a `levels` attribute, essential for statistical models and ordered plots.', {
      k: 'choice', q: 'How does R store a `factor` internally?', opts: ['As an integer vector paired with a character vector of levels', 'As a linked list of strings', 'As a JSON dictionary', 'As a binary tree'], a: 0
    }),
    L('rr15', 'r', 2, 'Creating & inspecting data frames', '`data.frame()` combines equal-length vectors into columns. Use `nrow()`, `ncol()`, and `str()` to inspect dimensions and column types.', {
      k: 'blank', code: 'df <- ___(id = 1:3, ok = c(TRUE, FALSE, TRUE))\nnrow(df)', ans: [['data.frame']], hint: 'Constructor for a base R tabular data frame.'
    }),
    L('rr16', 'r', 2, 'Subsetting & deriving columns', 'You can add a derived column with `df$new <- ...` and filter rows cleanly with `subset(df, cond)` or `df[cond, ]`.', {
      k: 'fix', code: 'df <- data.frame(x = c(2, 5, 8))\nhigh <- df[df$x > 4]', line: 2, ans: ['high <- df[df$x > 4, ]', 'high <- df[df$x > 4,]'], hint: 'Add the trailing comma inside brackets to select rows.'
    }),
    P('rrP2', 'r', 2, 'Project: Gradebook filter & mean', 'Filter passing scores (`>= 80`) from a data frame and compute their mean.', {
      k: 'predict', code: 'df <- data.frame(name = c("A", "B", "C"), s = c(70, 80, 100))\npass <- df[df$s >= 80, ]\nprint(mean(pass$s))', ans: ['90', '[1] 90'], hint: 'Passing scores are 80 and 100; mean is 90.'
    }),
    L('rr17', 'r', 2, 'Scalar if/else vs vectorized ifelse()', 'Standard `if (cond)` checks a single TRUE/FALSE value. To branch element-by-element across a vector, use `ifelse(test, yes, no)`.', {
      k: 'blank', code: 'scores <- c(90, 55, 82)\nlabels <- ___(scores >= 60, "Pass", "Fail")', ans: [['ifelse']], hint: 'Vectorized conditional function in base R.'
    }),
    L('rr18', 'r', 2, 'Writing functions & implicit return', 'Functions are created with `function(args) { ... }`. R automatically returns the value of the last evaluated expression without needing `return()`.', {
      k: 'predict', code: 'triple <- function(x) {\n  x * 3\n}\nprint(triple(7))', ans: ['21', '[1] 21'], hint: 'The last expression x * 3 is returned.'
    }),
    L('rr19', 'r', 2, 'Functional iteration: lapply, sapply, tapply', '`lapply(x, fn)` always returns a list, `sapply(x, fn)` simplifies to a vector/matrix when possible, and `tapply(x, group, fn)` aggregates by group.', {
      k: 'choice', q: 'What is the main difference between `lapply()` and `sapply()`?', opts: ['lapply is only for matrices', 'lapply always returns a list; sapply tries to simplify the result to a vector or matrix', 'sapply mutates the input in place', 'lapply only accepts numeric vectors'], a: 1
    }),
    L('rr20', 'r', 2, 'Native pipe |> and \\(x) lambdas', 'Introduced in R 4.1, `|>` passes the left-hand result as the first argument to the right-hand call, and `\\(x)` is compact shorthand for `function(x)`.', {
      k: 'predict', code: 'c(1, 2, 3) |> (\\(v) sum(v * 2))() |> print()', ans: ['12', '[1] 12'], hint: '(1*2) + (2*2) + (3*2) = 12.'
    }),
    L('rr21', 'r', 2, 'Probability distributions: d/p/q/r', 'Every distribution in R follows a 4-letter convention: `dnorm` (density), `pnorm` (CDF probability), `qnorm` (quantile), and `rnorm` (random draws).', {
      k: 'choice', q: 'Which function returns 100 random draws from a standard normal distribution?', opts: ['dnorm(100)', 'pnorm(100)', 'qnorm(100)', 'rnorm(100)'], a: 3
    }),
    L('rr22', 'r', 3, 'Hypothesis testing & correlation', '`t.test(x, y)` runs a Welch two-sample t-test returning the test statistic, confidence interval, and p-value; `cor(x, y)` computes Pearson correlation.', {
      k: 'blank', code: 'res <- ___(group_a, group_b)\nres$p.value', ans: [['t.test']], hint: 'Base R function for a Student/Welch t-test.'
    }),
    L('rr23', 'r', 3, 'Model formulas & predict()', 'In `lm(y ~ x1 + x2, data = df)`, `~` means "modeled as". After fitting, `coef(fit)` extracts coefficients and `predict(fit, newdata)` forecasts new rows.', {
      k: 'choice', q: 'In an R model formula `y ~ x1 + x2`, what does the `+` operator mean?', opts: ['Add the numeric values of x1 and x2 first', 'Include both x1 and x2 as additive predictors in the model', 'Multiply x1 by x2', 'Concatenate strings x1 and x2'], a: 1
    }),
    L('rr24', 'r', 3, 'Matrices & linear algebra (%*%)', '`matrix(data, nrow, ncol)` fills column-by-column by default. Matrix multiplication uses `%*%`, transpose uses `t()`, and matrix inverse/solve uses `solve()`.', {
      k: 'fix', code: 'A <- matrix(c(1, 0, 0, 2), nrow = 2)\nv <- c(3, 4)\nres <- A * v', line: 3, ans: ['res <- A %*% v', 'res <- A%*%v'], hint: 'Use %*% for true matrix multiplication.'
    }),
    L('rr25', 'r', 3, 'Lexical scoping & environments', 'R uses lexical scoping: a function looks up free variables in the environment where it was *defined*, not where it was called.', {
      k: 'predict', code: 'k <- 10\nmake_add <- function(a) {\n  function(b) a + b\n}\nadd5 <- make_add(5)\nprint(add5(3))', ans: ['8', '[1] 8'], hint: 'add5 remembers a = 5 from its defining environment.'
    }),
    L('rr26', 'r', 3, 'S3 object system & UseMethod', 'S3 is R\'s lightweight OOP system. A generic like `summary(x)` calls `UseMethod("summary")`, which dispatches to `summary.lm` if `class(x)` is `"lm"`.', {
      k: 'blank', code: 'describe <- function(x) ___("describe")\ndescribe.default <- function(x) paste("Object of class", class(x))', ans: [['UseMethod']], hint: 'Base R function that triggers S3 method dispatch.'
    }),
    L('rr27', 'r', 3, 'Reproducibility with set.seed()', 'Simulations and train/test splits use pseudo-random generators. Calling `set.seed(n)` fixes the PRNG state so collaborators reproduce identical results.', {
      k: 'blank', code: '___(42)\nsample(1:100, 5)', ans: [['set.seed']], hint: 'Function that initializes R\'s random number generator.'
    }),
    P('rrP3', 'r', 3, 'Project: Z-score normalizer', 'Standardize a vector `x` by subtracting its mean and dividing by `sd(x)`. What is the z-score of the middle element in `c(10, 20, 30)`?', {
      k: 'predict', code: 'zscore <- function(x) (x - mean(x)) / sd(x)\nz <- zscore(c(10, 20, 30))\nprint(z[2])', ans: ['0', '[1] 0'], hint: '20 equals the mean (20), so (20 - 20) / sd = 0.'
    }),

    // ==================== JULIA (jl10..jl27, jlP2, jlP3) ====================
    L('jl10', 'julia', 1, 'String interpolation & Unicode math', 'Julia strings interpolate variables with `$x` and expressions with `$(x + 1)`. You can also use Unicode math symbols like `α` or `π` directly as identifiers.', {
      k: 'predict', code: 'x = 4\nprintln("val = $(x * 3)")', ans: ['val = 12'], hint: '$(x * 3) evaluates to 12 inside the string.'
    }),
    L('jl11', 'julia', 1, 'Numeric types: Rational & Complex', 'Julia has built-in exact rational fractions using `//` (like `1//2 + 1//3`) and complex numbers using `im` (like `3 + 4im`).', {
      k: 'predict', code: 'println(1//2 + 1//4)', ans: ['3//4'], hint: 'Rationals reduce automatically: 1/2 + 1/4 = 3/4.'
    }),
    L('jl12', 'julia', 1, 'Tuples, NamedTuples & Dict', 'Tuples `(1, 2)` are immutable and stack-allocated; NamedTuples `(x=1, y=2)` allow field access `p.x`; `Dict("a" => 1)` maps keys to values with `=>`.', {
      k: 'blank', code: 'scores = ___("Ada" => 98, "Lin" => 92)\nprintln(scores["Ada"])', ans: [['Dict']], hint: 'Julia\'s hash map constructor.'
    }),
    L('jl13', 'julia', 1, 'Conditionals & ternary expressions', 'Julia uses `if / elseif / else / end` (with no colon) and supports the ternary operator `cond ? a : b`. Conditions must be strict `Bool`.', {
      k: 'fix', code: 'x = 5\nif x > 3:\n    println("big")\nend', line: 2, ans: ['if x > 3'], hint: 'Julia does not use a trailing colon after if conditions.'
    }),
    L('jl14', 'julia', 2, 'Loops with enumerate & zip', '`for` loops iterate over any collection cleanly. `enumerate(xs)` yields `(index, value)` pairs, and `zip(a, b)` iterates two collections in lockstep.', {
      k: 'predict', code: 's = 0\nfor (a, b) in zip([1, 2], [10, 20])\n    s += a * b\nend\nprintln(s)', ans: ['50'], hint: '1*10 + 2*20 = 50.'
    }),
    P('jlP2', 'julia', 2, 'Project: Vector dot product', 'Compute the dot product of two equal-length vectors using `sum` and dot broadcasting.', {
      k: 'predict', code: 'a = [1, 2, 3]\nb = [4, 5, 6]\nprintln(sum(a .* b))', ans: ['32'], hint: '1*4 + 2*5 + 3*6 = 4 + 10 + 18 = 32.'
    }),
    L('jl15', 'julia', 2, 'Functions: optional & keyword args', 'Multi-line functions use `function f(x, y=1; scale=1) ... end`. Arguments after `;` are keyword-only arguments.', {
      k: 'blank', code: 'function shift(x___ offset=10)\n    return x + offset\nend\nshift(5; offset=2)', ans: [[';']], hint: 'Punctuation separating positional args from keyword args.'
    }),
    L('jl16', 'julia', 2, 'Mutating ! convention & do blocks', 'By convention, functions that mutate an argument end with `!` (like `push!`, `sort!`). A `do` block passes an anonymous function as the first argument (ideal for `open`).', {
      k: 'predict', code: 'v = [3, 1, 2]\nsort!(v)\nprintln(v[1])', ans: ['1'], hint: 'sort! sorts v in place to [1, 2, 3].'
    }),
    L('jl17', 'julia', 2, 'Abstract types & subtyping (<:)', 'Julia uses single-inheritance abstract types (`abstract type Shape end`) for organizing dispatch hierarchies. Concrete structs subtype them with `<:`.', {
      k: 'blank', code: 'abstract type Animal end\nstruct Dog ___ Animal\n    name::String\nend', ans: [['<:']], hint: 'Julia\'s subtype operator.'
    }),
    L('jl18', 'julia', 2, 'Parametric structs', 'Parametric types like `struct Point{T<:Real}` generate specialized, unboxed machine layouts for `Point{Int}` and `Point{Float64}` with zero runtime overhead.', {
      k: 'choice', q: 'Why is `struct Point{T<:Real}; x::T; y::T; end` faster than `struct Point; x::Real; y::Real; end`?', opts: ['Parametric T specializes to a concrete unboxed type; abstract field Real forces heap boxing', 'Parametric structs skip garbage collection completely', 'Abstract fields cannot store negative numbers', 'Real is deprecated in Julia 1.x'], a: 0
    }),
    L('jl19', 'julia', 3, 'mutable struct & Union{T, Nothing}', 'Default `struct` values are immutable. Use `mutable struct` only when fields must change. Optional values are idiomatic `Union{T, Nothing}` (compiled efficiently via union-splitting).', {
      k: 'blank', code: '___ struct Counter\n    n::Int\nend', ans: [['mutable']], hint: 'Keyword allowing struct fields to be modified after creation.'
    }),
    L('jl20', 'julia', 2, 'Column-major 2D matrices', 'Matrix literals separate columns with spaces and rows with semicolons: `[1 2; 3 4]`. Like Fortran and MATLAB, Julia stores matrices in column-major order.', {
      k: 'predict', code: 'M = [10 20; 30 40]\nprintln(M[2, 1])', ans: ['30'], hint: 'Row 2, column 1 is 30.'
    }),
    L('jl21', 'julia', 3, 'Type stability & @code_warntype', 'A function is type-stable when its return type depends only on its argument *types*, not values. Use `@code_warntype f(x)` to spot yellow/red `Any` or `Union` instabilities.', {
      k: 'choice', q: 'What does `@code_warntype` help you diagnose in Julia?', opts: ['Network latency', 'Type instabilities that prevent LLVM from generating fast native code', 'Syntax formatting errors', 'Missing package versions'], a: 1
    }),
    L('jl22', 'julia', 3, 'Zero-allocation @view & loop fusion', 'Slicing `A[:, 1]` allocates a new copy; `@view A[:, 1]` creates a zero-allocation SubArray view. Chained dot calls like `sin.(x) .+ 1` fuse into a single loop automatically.', {
      k: 'blank', code: 'A = [1 2; 3 4]\ncol = ___ A[:, 1]\nsum(col)', ans: [['@view']], hint: 'Macro that creates a non-allocating array view.'
    }),
    L('jl23', 'julia', 3, 'LinearAlgebra & backslash solver', 'The `LinearAlgebra` stdlib provides `dot`, `norm`, `eigen`, and the backslash operator `A \\ b`, which automatically selects the best factorization (LU, Cholesky, QR) to solve `Ax = b`.', {
      k: 'choice', q: 'What does `x = A \\ b` compute in Julia?', opts: ['Element-wise division of A by b', 'The solution x to the linear system A * x = b', 'The remainder of A divided by b', 'The transpose of A'], a: 1
    }),
    L('jl24', 'julia', 3, 'Metaprogramming: Symbols & macros', 'Julia code is data: `:x` is a `Symbol`, `:(a + b)` is an `Expr`, and `macro name(ex)` transforms ASTs at parse time before compilation.', {
      k: 'blank', code: '___ debug_val(ex)\n    return :( println($(string(ex)), " = ", $(esc(ex))) )\nend', ans: [['macro']], hint: 'Keyword that defines a compile-time AST transformer.'
    }),
    L('jl25', 'julia', 3, 'Modules: using vs import', '`module MyLib ... end` creates a namespace. `using MyLib` brings exported names into scope; `import MyLib` lets you extend functions with new methods.', {
      k: 'choice', q: 'When extending a function `foo` from module `Mod` with a new method, which syntax is required?', opts: ['`using Mod` followed by `foo(x::MyType) = ...`', '`import Mod: foo` (or qualifying `Mod.foo(x::MyType) = ...`)', '`include("Mod")`', '`export Mod.foo`'], a: 1
    }),
    L('jl26', 'julia', 3, 'Multi-threading with Threads.@threads', 'Start Julia with `julia -t auto` and parallelize independent loops with `Threads.@threads for i in ...`. Use `Channel{T}` for safe producer-consumer communication.', {
      k: 'blank', code: 'out = zeros(Int, 100)\nThreads.___ for i in 1:100\n    out[i] = i * i\nend', ans: [['@threads']], hint: 'Macro that distributes loop iterations across OS threads.'
    }),
    L('jl27', 'julia', 3, 'Zero-overhead C interop (ccall)', 'Julia calls shared C/Fortran libraries directly with `ccall((:func, "lib"), RetType, (ArgTypes...), args...)` — no wrapper code or FFI overhead.', {
      k: 'choice', q: 'Why does `ccall` in Julia have virtually zero call overhead?', opts: ['It spawns a C compiler subprocess', 'Julia emits a direct native C ABI call instruction via LLVM', 'It serializes arguments over JSON', 'It translates C into Julia bytecode'], a: 1
    }),
    P('jlP3', 'julia', 3, 'Project: Multiple-dispatch geometry engine', 'Dispatch `area` on concrete subtypes of `Shape`. What does this print?', {
      k: 'predict', code: 'abstract type Shape end\nstruct Square <: Shape; s::Int; end\nstruct Rect <: Shape; w::Int; h::Int; end\narea(x::Square) = x.s^2\narea(x::Rect) = x.w * x.h\nprintln(area(Square(4)) + area(Rect(3, 5)))', ans: ['31'], hint: 'Square(4) -> 16, Rect(3, 5) -> 15; 16 + 15 = 31.'
    }),

    // ==================== FORTRAN (fo4..fo27, foP1..foP3) ====================
    L('fo4', 'fortran', 1, 'program structure & implicit none', 'Every modern Fortran executable is enclosed in `program name ... end program name` and starts with `implicit none` to require explicit variable declarations.', {
      k: 'blank', code: 'program hello\n  ___ none\n  integer :: n = 5\n  print *, n\nend program hello', ans: [['implicit']], hint: 'Statement disabling legacy I-N implicit typing.'
    }, { pitfall: 'Omitting `implicit none` allows typos in variable names to silently create brand-new variables.' }),
    L('fo5', 'fortran', 1, 'Intrinsic types & double colon (::)', 'Fortran\'s five intrinsic types are `integer`, `real`, `complex`, `logical`, and `character(len=...)`. Modern declarations use `::` between attributes and variable names.', {
      k: 'blank', code: '___ :: temp = 36.6\nlogical :: ready = .true.', ans: [['real']], hint: 'Fortran floating-point type keyword.'
    }),
    L('fo6', 'fortran', 1, 'Constants (parameter) & real64 kinds', 'Use the `parameter` attribute for compile-time constants, and import portable precision kinds like `real64` from the standard `iso_fortran_env` module.', {
      k: 'blank', code: 'use iso_fortran_env, only: dp => real64\nreal(dp), ___ :: g = 9.81_dp', ans: [['parameter']], hint: 'Fortran attribute that marks a constant.'
    }),
    L('fo7', 'fortran', 1, 'Exponentiation (**) & integer division', 'Fortran uses `**` for exponentiation (`2**3 == 8`). Dividing two integers truncates toward zero (`7 / 2 == 3`), so use `7.0 / 2.0` for floating-point division.', {
      k: 'predict', code: 'program p\n  implicit none\n  print *, 7 / 2 + 2**3\nend program p', ans: ['11'], hint: '7 / 2 = 3, 2**3 = 8, 3 + 8 = 11.'
    }),
    L('fo8', 'fortran', 1, 'Conditionals & logical operators', 'Block conditionals use `if (cond) then ... else if (cond2) then ... else ... end if`. Not-equal is `/=`, and boolean connectives are `.and.`, `.or.`, `.not.`.', {
      k: 'fix', code: 'if (x != 0) then\n  print *, x\nend if', line: 1, ans: ['if (x /= 0) then'], hint: 'Fortran uses /= instead of != for not-equal.'
    }),
    L('fo9', 'fortran', 2, 'select case, do while, exit & cycle', '`select case (n)` cleanly replaces chained `else if` blocks (no fall-through!). Inside loops, `exit` breaks out and `cycle` skips to the next iteration.', {
      k: 'blank', code: 'do i = 1, 10\n  if (mod(i, 2) == 0) ___\n  print *, i\nend do', ans: [['cycle']], hint: 'Fortran equivalent of C/Python continue.'
    }),
    L('fo10', 'fortran', 2, 'Formatted output & file I/O', '`write(*, "(I4, F6.2)") n, x` formats an integer in 4 columns and a real in 6 columns with 2 decimals. Files use `open(newunit=u, file=...)` and `close(u)`.', {
      k: 'choice', q: 'In a Fortran format string `"(I4, F8.2)"`, what does `F8.2` specify?', opts: ['An 8-bit integer', 'A floating-point number in a field of width 8 with 2 digits after the decimal point', 'A file handle named F8', 'A fixed 8-character string'], a: 1
    }),
    P('foP1', 'fortran', 2, 'Project: Loop accumulation', 'Trace this Fortran `do` loop with a stride of 2.', {
      k: 'predict', code: 'program sum_odd\n  implicit none\n  integer :: i, s\n  s = 0\n  do i = 1, 7, 2\n    s = s + i\n  end do\n  print *, s\nend program sum_odd', ans: ['16'], hint: '1 + 3 + 5 + 7 = 16.'
    }),
    L('fo11', 'fortran', 2, 'Array declarations & custom bounds', 'Arrays default to lower bound 1 (`real :: a(10)`), but Fortran lets you specify any range (`real :: grid(0:10, -5:5)`) to match your math equations directly.', {
      k: 'blank', code: 'integer :: hist(___:9)\nhist(0) = 1', ans: [['0']], hint: 'Lower bound so index 0 is valid.'
    }),
    L('fo12', 'fortran', 2, 'Whole-array operations & slicing', 'Fortran applies arithmetic to whole arrays (`c = a + 2 * b`) and supports slices `a(start:stop:step)` without writing explicit loops.', {
      k: 'predict', code: 'program arr\n  implicit none\n  integer :: a(4) = [1, 2, 3, 4]\n  a = a * 2\n  print *, sum(a(2:3))\nend program arr', ans: ['10'], hint: 'a becomes [2, 4, 6, 8]; elements 2..3 are 4 and 6; sum is 10.'
    }),
    L('fo13', 'fortran', 2, 'Dynamic allocatable arrays', 'Declare runtime-sized arrays with the `allocatable` attribute (`real, allocatable :: v(:)`), size them with `allocate(v(n))`, and free with `deallocate(v)`.', {
      k: 'blank', code: 'real, ___ :: buf(:)\nallocate(buf(100))\ndeallocate(buf)', ans: [['allocatable']], hint: 'Attribute for dynamically sized Fortran arrays.'
    }),
    L('fo14', 'fortran', 2, 'where masks & intrinsic reductions', '`where (a < 0.0) a = 0.0` updates only masked elements. Fortran includes built-in intrinsics `sum`, `product`, `maxval`, `dot_product`, and `matmul`.', {
      k: 'blank', code: '___ (v < 0)\n  v = 0\nend where', ans: [['where']], hint: 'Masked whole-array conditional construct.'
    }),
    L('fo15', 'fortran', 2, 'Subroutines vs functions', 'A `subroutine` is invoked via `call sub(a, b)` and has no return value; a `function` returns a single value (or array) and is used inside expressions.', {
      k: 'blank', code: '___ reset_grid(grid, n)', ans: [['call']], hint: 'Keyword used to invoke a Fortran subroutine.'
    }),
    L('fo16', 'fortran', 2, 'Intent safety: in, out, inout', 'Marking dummy arguments `intent(in)`, `intent(out)`, or `intent(inout)` documents data flow and lets the compiler reject accidental writes to read-only inputs.', {
      k: 'choice', q: 'What happens if a subroutine tries to modify an argument declared `intent(in)`?', opts: ['The compiler reports an error', 'The change is silently ignored at runtime', 'It allocates a copy automatically', 'It converts the variable to a global'], a: 0
    }),
    L('fo17', 'fortran', 2, 'Assumed-shape arrays (:)', 'Inside modules, declare array arguments as `real, intent(in) :: x(:)`. The procedure automatically receives the array\'s size via `size(x)` without passing `n` separately.', {
      k: 'blank', code: 'real function avg(x)\n  real, intent(in) :: x(___)\n  avg = sum(x) / size(x)\nend function avg', ans: [[':']], hint: 'Assumed-shape dimension specifier.'
    }),
    L('fo18', 'fortran', 2, 'pure & elemental procedures', '`pure` guarantees a procedure has no side effects (enabling parallelization). `elemental` makes a scalar pure procedure automatically work on arrays of any rank!', {
      k: 'choice', q: 'What extra capability does an `elemental` function have in Fortran?', opts: ['It can read files in parallel', 'It is written for scalars but automatically applies element-wise to arrays of any shape', 'It disables type checking', 'It runs only on GPUs'], a: 1
    }),
    P('foP2', 'fortran', 2, 'Project: Pure dot-product norm', 'Trace this `pure` Fortran function computing the squared Euclidean norm.', {
      k: 'predict', code: 'pure integer function norm2_sq(v)\n  integer, intent(in) :: v(:)\n  norm2_sq = sum(v**2)\nend function norm2_sq\n! print *, norm2_sq([3, 4])', ans: ['25'], hint: '3^2 + 4^2 = 9 + 16 = 25.'
    }),
    L('fo19', 'fortran', 2, 'Modules, use & encapsulation', 'A `module` groups data, types, and procedures under `contains`. Use `private` as default and `public :: ...` to expose a clean API.', {
      k: 'blank', code: 'module stats\n  implicit none\n  private\n  ___ :: mean\ncontains\n  ! ...\nend module stats', ans: [['public']], hint: 'Visibility keyword exposing a symbol from a module.'
    }),
    L('fo20', 'fortran', 2, 'Derived types & % component access', 'User-defined records use `type :: Name ... end type Name`, and fields are accessed with `%` (for example, `pt%x`).', {
      k: 'fix', code: 'type :: point\n  integer :: x, y\nend type point\ntype(point) :: p = point(3, 4)\nprint *, p.x', line: 5, ans: ['print *, p%x'], hint: 'Fortran accesses derived-type fields with %, not a dot.'
    }),
    L('fo21', 'fortran', 3, 'Type-bound procedures (OOP)', 'Fortran 2003 supports object-oriented methods inside a `type` using `contains` and `procedure :: area => rect_area`, invoked as `r%area()`.', {
      k: 'choice', q: 'How is a type-bound procedure `area` called on a derived-type variable `rect` in Fortran 2003+?', opts: ['rect->area()', 'rect%area()', 'call area::rect()', 'rect.area()'], a: 1
    }),
    L('fo22', 'fortran', 3, 'Generic interfaces & overloading', 'An `interface swap` block maps a single generic name to multiple type-specific `module procedure` implementations resolved at compile time.', {
      k: 'blank', code: '___ swap\n  module procedure swap_int, swap_real\nend interface swap', ans: [['interface']], hint: 'Block keyword for generic procedure overloading.'
    }),
    L('fo23', 'fortran', 3, 'Pointers, target & associated()', 'Fortran pointers (`real, pointer :: p`) may only point to variables declared with `target` (or allocated via `p`). Pointer assignment uses `=>`, and `associated(p)` tests validity.', {
      k: 'blank', code: 'integer, target :: x = 42\ninteger, pointer :: p\np ___ x', ans: [['=>']], hint: 'Fortran pointer-association operator.'
    }),
    L('fo24', 'fortran', 3, 'Column-major cache locality', 'Because `A(i, j)` is contiguous along the first index `i`, putting `i` in the innermost loop maximizes CPU cache hits and SIMD vectorization.', {
      k: 'choice', q: 'For a 2D Fortran array `A(m, n)`, which loop nesting gives contiguous memory access?', opts: ['Outer loop over i (1..m), inner loop over j (1..n)', 'Outer loop over j (1..n), inner loop over i (1..m)', 'Random index order', 'Both orders have identical memory strides'], a: 1
    }),
    L('fo25', 'fortran', 3, 'do concurrent for parallelism', '`do concurrent (i = 1:n)` tells the compiler that loop iterations are independent and may execute in any order, SIMD-vectorized, or on multi-core/GPU targets.', {
      k: 'blank', code: 'do ___ (i = 1:n)\n  y(i) = a * x(i) + y(i)\nend do', ans: [['concurrent']], hint: 'Fortran 2008 loop specifier for order-independent iterations.'
    }),
    L('fo26', 'fortran', 3, 'Coarrays for distributed HPC', 'Fortran 2008 includes built-in Partitioned Global Address Space (PGAS) parallelism: `real :: x[*]` declares a coarray, `this_image()` gives the process ID, and `sync all` synchronizes images.', {
      k: 'choice', q: 'What does `val = a[2]` do when `a` is a Fortran coarray?', opts: ['Reads the 2nd element of a local array', 'Fetches the value of coarray `a` from parallel image 2', 'Allocates 2 megabytes of RAM', 'Declares a 2D matrix'], a: 1
    }),
    L('fo27', 'fortran', 3, 'C interoperability (iso_c_binding)', 'The standard `iso_c_binding` module provides C-compatible types (`c_int`, `c_double`) and `bind(c)` so Fortran and C/BLAS/LAPACK share ABI calls portably.', {
      k: 'blank', code: 'subroutine c_kernel(n) ___(c, name="c_kernel")\n  use iso_c_binding, only: c_int\n  integer(c_int), value :: n\nend subroutine c_kernel', ans: [['bind']], hint: 'Attribute that specifies C calling convention linkage.'
    }),
    P('foP3', 'fortran', 3, 'Project: Column-major matvec kernel', 'Trace this cache-friendly column-major `y = A * x` kernel for `A = [[1, 2], [3, 4]]` and `x = [10, 1]`.', {
      k: 'predict', code: '! A(:,1) = [1, 3], A(:,2) = [2, 4], x = [10, 1]\n! y = 0; do j=1,2; do i=1,2; y(i) = y(i) + A(i,j)*x(j); end do; end do\n! print *, y(1), y(2)', ans: ['12 34', '12, 34'], hint: 'y(1) = 1*10 + 2*1 = 12; y(2) = 3*10 + 4*1 = 34.'
    }),

    // ==================== COBOL (cb4..cb27, cbP1..cbP3) ====================
    L('cb4', 'cobol', 1, 'Fixed-format columns (Area A & B)', 'Classic fixed-format COBOL divides each 80-column line: cols 1–6 sequence numbers, col 7 indicator (`*` comment), cols 8–11 Area A (divisions, sections, paragraphs, `01`), cols 12–72 Area B (statements).', {
      k: 'choice', q: 'In fixed-format COBOL, what does placing an asterisk `*` in column 7 do?', opts: ['Multiplies two variables', 'Marks the entire line as a comment', 'Starts a pointer declaration', 'Ends the program'], a: 1
    }),
    L('cb5', 'cobol', 1, 'IDENTIFICATION DIVISION & STOP RUN', 'Every COBOL program begins with `IDENTIFICATION DIVISION.` and `PROGRAM-ID.` and terminates cleanly back to the OS with `STOP RUN.`.', {
      k: 'blank', code: '       IDENTIFICATION DIVISION.\n       ___ HELLO-APP.\n       PROCEDURE DIVISION.\n           DISPLAY "OK".\n           STOP RUN.', ans: [['PROGRAM-ID.']], hint: 'Required paragraph naming the COBOL program (include the period).'
    }),
    L('cb6', 'cobol', 1, 'WORKING-STORAGE & ACCEPT', 'Program variables live in `WORKING-STORAGE SECTION.` inside the `DATA DIVISION.`. Use `ACCEPT var` to read input from the terminal or system date.', {
      k: 'blank', code: '       DATA DIVISION.\n       ___ SECTION.\n       01  USER-NAME PIC X(20).\n       PROCEDURE DIVISION.\n           ACCEPT USER-NAME.', ans: [['WORKING-STORAGE']], hint: 'Section where in-memory variables are declared.'
    }),
    L('cb7', 'cobol', 1, 'Level numbers (01, 05, 10, 77)', 'Level `01` defines a top-level record; higher numbers (`05`, `10`) define nested subfields. Group items have no `PIC`; elementary items have a `PIC`. Level `77` is an independent scalar.', {
      k: 'choice', q: 'In COBOL DATA DIVISION, which item should NOT have a `PIC` clause?', opts: ['An elementary numeric field at level 05', 'A group item (record) that contains subordinate level-05 fields', 'A level 77 standalone counter', 'An alphanumeric name field'], a: 1
    }),
    L('cb8', 'cobol', 2, 'Implied decimal V, sign S & edited PIC', '`PIC S9(4)V99` stores a signed 6-digit number with an *implied* decimal (0 bytes for `V`). For display only, use edited masks like `PIC $Z,ZZ9.99` (where `Z` suppresses leading zeros).', {
      k: 'choice', q: 'Why does `PIC 9(4)V99` occupy 6 bytes instead of 7 in DISPLAY format?', opts: ['COBOL compresses all numbers with gzip', 'The `V` is an implied decimal point that takes no storage byte', 'The last digit is discarded', 'Spaces are stripped automatically'], a: 1
    }),
    L('cb9', 'cobol', 2, '88-level condition names', 'Level `88` defines readable boolean flags attached to a parent field, e.g. `88 IS-ADULT VALUE 18 THRU 120.`. You can then write `IF IS-ADULT` or `SET IS-ADULT TO TRUE`.', {
      k: 'blank', code: '       01  EOF-SW PIC X VALUE "N".\n           ___ END-OF-FILE VALUE "Y".', ans: [['88']], hint: 'Special level number for COBOL condition names.'
    }),
    L('cb10', 'cobol', 2, 'REDEFINES & FILLER overlays', '`REDEFINES` lets two field definitions share the exact same memory bytes (like a C union). `FILLER` reserves unnamed spacing bytes in print lines or records.', {
      k: 'choice', q: 'What does the `REDEFINES` clause do in a COBOL DATA DIVISION?', opts: ['Creates a new copy of the variable in heap memory', 'Provides an alternate data layout over the same memory storage', 'Renames a paragraph in PROCEDURE DIVISION', 'Deletes a record from a file'], a: 1
    }),
    L('cb11', 'cobol', 1, 'MOVE statement & padding rules', '`MOVE src TO dst` copies data with type-aware formatting: alphanumeric fields left-align and pad with spaces on the right; numeric fields align on the decimal point and zero-pad.', {
      k: 'predict', code: '       01  OUT-NUM PIC 9(4).\n       PROCEDURE DIVISION.\n           MOVE 42 TO OUT-NUM.\n           DISPLAY OUT-NUM.', ans: ['0042'], hint: 'Numeric PIC 9(4) right-aligns and left-pads with zeros.'
    }),
    L('cb12', 'cobol', 2, 'ADD, SUBTRACT, MULTIPLY & DIVIDE', 'COBOL provides English verbs for math: `ADD A TO B`, `SUBTRACT X FROM Y`, `MULTIPLY A BY B GIVING C`, and `DIVIDE A BY B GIVING Q REMAINDER R`.', {
      k: 'predict', code: '       01  Q PIC 9(2).\n       01  R PIC 9(2).\n       PROCEDURE DIVISION.\n           DIVIDE 17 BY 5 GIVING Q REMAINDER R.\n           DISPLAY Q " " R.', ans: ['03 02', '3 2'], hint: '17 / 5 = 3 remainder 2, formatted in PIC 9(2).'
    }),
    L('cb13', 'cobol', 2, 'COMPUTE, ROUNDED & ON SIZE ERROR', '`COMPUTE` evaluates algebraic expressions (`+ - * / **`). Add `ROUNDED` to round half-up instead of truncating, and `ON SIZE ERROR` to catch overflow or divide-by-zero.', {
      k: 'blank', code: '           ___ TOTAL ROUNDED = PRICE * QTY\n               ON SIZE ERROR DISPLAY "OVERFLOW"\n           END-COMPUTE.', ans: [['COMPUTE']], hint: 'COBOL verb for algebraic formulas.'
    }),
    L('cb14', 'cobol', 2, 'Packed decimal (COMP-3) vs COMP', '`USAGE COMP-3` (packed decimal) stores two base-10 digits per byte plus a sign nibble, giving exact financial accuracy with compact mainframe storage and native z/Architecture hardware instructions.', {
      k: 'choice', q: 'Why do banks prefer `COMP-3` (packed decimal) over IEEE 754 floating-point for currency?', opts: ['COMP-3 represents base-10 cents exactly with zero binary rounding drift', 'COMP-3 can store text strings', 'IEEE 754 cannot represent integers', 'COMP-3 is required for HTML output'], a: 0
    }),
    P('cbP1', 'cobol', 2, 'Project: Fixed-point payroll net pay', 'Trace this `COMPUTE` calculation with `PIC 9(4)` fields.', {
      k: 'predict', code: '       01  GROSS PIC 9(4) VALUE 1000.\n       01  TAX   PIC 9(4) VALUE 250.\n       01  NET   PIC 9(4).\n       PROCEDURE DIVISION.\n           COMPUTE NET = GROSS - TAX.\n           DISPLAY NET.', ans: ['0750', '750'], hint: '1000 - 250 = 750, displayed as 0750 in PIC 9(4).'
    }),
    L('cb15', 'cobol', 2, 'Structured IF / ELSE / END-IF', 'Always close conditional blocks with `END-IF` rather than relying on periods, so nested `IF` statements stay clear and bug-free.', {
      k: 'fix', code: '           IF BAL > 0\n               DISPLAY "OK"\n           ELSE\n               DISPLAY "LOW"\n           END IF.', line: 5, ans: ['           END-IF.', 'END-IF.'], hint: 'COBOL scope terminator uses a hyphen: END-IF.'
    }),
    L('cb16', 'cobol', 2, 'EVALUATE multi-way decision tables', '`EVALUATE` is COBOL\'s supercharged switch: it supports ranges (`WHEN 90 THRU 100`), `EVALUATE TRUE`, and multi-variable `ALSO` truth tables.', {
      k: 'blank', code: '           ___ CODE-IN\n               WHEN "A" DISPLAY "ADD"\n               WHEN "D" DISPLAY "DELETE"\n               WHEN OTHER DISPLAY "INVALID"\n           END-EVALUATE.', ans: [['EVALUATE']], hint: 'COBOL\'s structured multi-way branch verb.'
    }),
    L('cb17', 'cobol', 2, 'PERFORM paragraphs & TIMES', '`PERFORM PARA-NAME` executes a paragraph and returns to the next statement. Inline `PERFORM 3 TIMES ... END-PERFORM` repeats a block a fixed count.', {
      k: 'predict', code: '       01  N PIC 9 VALUE 0.\n       PROCEDURE DIVISION.\n           PERFORM 4 TIMES\n               ADD 2 TO N\n           END-PERFORM.\n           DISPLAY N.', ans: ['8'], hint: 'Adding 2 four times gives 8.'
    }),
    L('cb18', 'cobol', 2, 'PERFORM UNTIL & PERFORM VARYING', '`PERFORM UNTIL cond` checks the condition *before* each iteration (like `while`). `PERFORM VARYING I FROM 1 BY 1 UNTIL I > 5` is COBOL\'s `for` loop.', {
      k: 'blank', code: '           PERFORM ___ I FROM 1 BY 1 UNTIL I > 3\n               DISPLAY I\n           END-PERFORM.', ans: [['VARYING']], hint: 'PERFORM clause for counter-controlled loops.'
    }),
    L('cb19', 'cobol', 2, 'STRING, UNSTRING & INSPECT', '`STRING` concatenates delimited fields, `UNSTRING` splits delimited text into variables, and `INSPECT` counts or replaces characters (`TALLYING` / `REPLACING`).', {
      k: 'blank', code: '           ___ LINE-BUF TALLYING CNT FOR ALL ",".', ans: [['INSPECT']], hint: 'COBOL verb for counting or replacing characters in a string.'
    }),
    L('cb20', 'cobol', 2, 'OCCURS tables & 1-based subscripting', 'Arrays in COBOL are declared with `OCCURS n TIMES` and indexed starting at 1 using parentheses: `ITEM-AMT(1)`.', {
      k: 'blank', code: '       01  MONTH-SALES.\n           05  M-AMT PIC 9(5) ___ 12 TIMES.', ans: [['OCCURS']], hint: 'Clause that repeats a field to form a table.'
    }),
    L('cb21', 'cobol', 3, 'INDEXED BY, SEARCH & SEARCH ALL', 'Attach `INDEXED BY IDX` to an `OCCURS` table to use `SET IDX TO 1` and linear `SEARCH` — or `SEARCH ALL` for built-in binary search on keyed, sorted tables.', {
      k: 'choice', q: 'What is required before using `SEARCH ALL` on a COBOL table?', opts: ['The table must be sorted and declare ASCENDING or DESCENDING KEY', 'The table must contain fewer than 10 elements', 'Every field must be COMP-3', 'The table must live in a sequential file'], a: 0
    }),
    L('cb22', 'cobol', 3, 'Subprograms: CALL, USING & LINKAGE', 'Modular COBOL calls external subprograms with `CALL "TAXCALC" USING PAY-IN TAX-OUT`. The callee receives arguments in its `LINKAGE SECTION.` and returns with `EXIT PROGRAM.`.', {
      k: 'blank', code: '           ___ "TAXCALC" USING GROSS-PAY TAX-DUE.', ans: [['CALL']], hint: 'Verb that invokes an external COBOL subprogram.'
    }),
    L('cb23', 'cobol', 3, 'COPY copybooks for shared schemas', '`COPY CUSTREC.` inserts a shared source file (copybook) at compile time so every batch job and online CICS program uses the exact same record layout.', {
      k: 'choice', q: 'Why do enterprise COBOL shops store record layouts in COPY copybooks?', opts: ['To encrypt source code', 'So multiple programs share one single-source-of-truth record layout', 'To convert COBOL to Java', 'To bypass the compiler'], a: 1
    }),
    P('cbP2', 'cobol', 3, 'Project: Table sum with PERFORM VARYING', 'Sum the 3 entries of a 1-based COBOL table using `PERFORM VARYING`.', {
      k: 'predict', code: '       01  TBL. 05 V PIC 9(2) OCCURS 3 TIMES.\n       01  I PIC 9.\n       01  S PIC 9(2) VALUE 0.\n       PROCEDURE DIVISION.\n           MOVE 10 TO V(1). MOVE 20 TO V(2). MOVE 5 TO V(3).\n           PERFORM VARYING I FROM 1 BY 1 UNTIL I > 3\n               ADD V(I) TO S\n           END-PERFORM.\n           DISPLAY S.', ans: ['35'], hint: '10 + 20 + 5 = 35.'
    }),
    L('cb24', 'cobol', 3, 'File declarations: SELECT, ASSIGN & FD', 'Files are bound to external DD names in `ENVIRONMENT DIVISION` (`SELECT IN-FILE ASSIGN TO "IN.DAT"`) and their record structure is declared under `FD IN-FILE.` in `FILE SECTION.`.', {
      k: 'blank', code: '       FILE-CONTROL.\n           ___ LEDGER-FILE ASSIGN TO "LEDGER.DAT"\n               ORGANIZATION IS LINE SEQUENTIAL.', ans: [['SELECT']], hint: 'FILE-CONTROL keyword that names a logical file.'
    }),
    L('cb25', 'cobol', 3, 'Sequential I/O: OPEN, READ AT END, CLOSE', 'Sequential batch processing opens files (`OPEN INPUT` / `OPEN OUTPUT`), loops `READ file AT END ...`, writes records with `WRITE rec`, and finishes with `CLOSE`.', {
      k: 'blank', code: '           READ IN-FILE\n               ___ MOVE "Y" TO EOF-SW\n               NOT AT END PERFORM PROCESS-REC\n           END-READ.', ans: [['AT END']], hint: 'Two-word clause triggered when the file reaches EOF.'
    }),
    L('cb26', 'cobol', 3, 'Indexed VSAM files & FILE STATUS', 'Indexed files (`ORGANIZATION IS INDEXED`, `ACCESS MODE IS DYNAMIC`, `RECORD KEY IS ACCT-ID`) allow O(log n) keyed lookups. Always check the 2-char `FILE STATUS` (`"00"` = success).', {
      k: 'choice', q: 'In COBOL file I/O, what does a `FILE STATUS` value of `"00"` indicate?', opts: ['End of file reached', 'The I/O operation succeeded without error', 'Duplicate key violation', 'File not found'], a: 1
    }),
    L('cb27', 'cobol', 3, 'Batch SORT & mainframe auditability', 'COBOL has a built-in `SORT` verb for multi-gigabyte external merge-sorts. Combined with deterministic fixed-point math and immutable audit trails, it underpins global banking batch runs.', {
      k: 'choice', q: 'Which COBOL verb performs an external sort of a file on specified key fields?', opts: ['ORDER BY', 'SORT', 'ARRANGE', 'INDEX'], a: 1
    }),
    P('cbP3', 'cobol', 3, 'Project: Batch ledger record counter', 'Trace a batch loop that processes 3 ledger transactions of 100 each until EOF.', {
      k: 'predict', code: '       01  REC-CNT PIC 9(2) VALUE 0.\n       01  TOT-AMT PIC 9(4) VALUE 0.\n       PROCEDURE DIVISION.\n           PERFORM 3 TIMES\n               ADD 1 TO REC-CNT\n               ADD 100 TO TOT-AMT\n           END-PERFORM.\n           DISPLAY REC-CNT " " TOT-AMT.', ans: ['03 0300', '3 300'], hint: '3 records, total 300 formatted as PIC 9(2) and PIC 9(4).'
    }),

    // ==================== PASCAL (pa4..pa27, paP1..paP3) ====================
    L('pa4', 'pascal', 1, 'Program structure & case-insensitivity', 'A Pascal program has `program Name;`, optional `const`/`type`/`var` sections, and a main `begin ... end.` block (note the final period). Identifiers and keywords are case-insensitive.', {
      k: 'blank', code: 'program Demo;\nvar\n  x: integer;\n___\n  x := 10;\n  writeln(x);\nend.', ans: [['begin']], hint: 'Keyword opening the executable statement block.'
    }),
    L('pa5', 'pascal', 1, 'Scalar types & const declarations', 'Pascal\'s core types are `integer`, `real`, `boolean` (`true`/`false`), `char` (single quotes `\'A\'`), and `string`. Named constants live in a `const` block using `=`.', {
      k: 'fix', code: 'const\n  MaxUsers := 100;\nvar\n  n: integer;', line: 2, ans: ['  MaxUsers = 100;', 'MaxUsers = 100;'], hint: 'const declarations use =, not :=.'
    }),
    L('pa6', 'pascal', 1, 'div, mod, real / & readln', 'In Pascal, `/` always produces a `real` result. Integer quotient uses `div` (`17 div 5 = 3`) and remainder uses `mod` (`17 mod 5 = 2`). `readln(x)` reads input.', {
      k: 'predict', code: 'program p;\nbegin\n  writeln(17 div 5, \' \', 17 mod 5);\nend.', ans: ['3 2'], hint: '17 div 5 = 3, 17 mod 5 = 2.'
    }),
    L('pa7', 'pascal', 1, 'if/then/else & the semicolon rule', 'Multi-statement branches require `begin ... end`. Crucial Pascal rule: never place a semicolon `;` immediately before `else`!', {
      k: 'fix', code: 'if x > 0 then\n  writeln(\'pos\');\nelse\n  writeln(\'non-pos\');', line: 2, ans: ['  writeln(\'pos\')', 'writeln(\'pos\')'], hint: 'Remove the semicolon immediately before else.'
    }),
    L('pa8', 'pascal', 1, 'case ... of with ranges', 'Pascal\'s `case expr of` branches cleanly on ordinal values and ranges like `1..5:` with no C-style fall-through bugs.', {
      k: 'blank', code: '___ grade of\n  90..100: writeln(\'A\');\n  80..89:  writeln(\'B\');\nelse\n  writeln(\'C\');\nend;', ans: [['case']], hint: 'Pascal\'s multi-way branching keyword.'
    }),
    L('pa9', 'pascal', 2, 'while vs repeat ... until & downto', '`while cond do` tests at the top and runs while TRUE. `repeat ... until cond;` tests at the bottom and stops when `cond` becomes TRUE. `for i := 5 downto 1 do` counts downward.', {
      k: 'predict', code: 'var n: integer;\nbegin\n  n := 1;\n  repeat\n    n := n * 2;\n  until n >= 8;\n  writeln(n);\nend.', ans: ['8'], hint: 'n goes 1 -> 2 -> 4 -> 8, then stops when n >= 8.'
    }),
    P('paP1', 'pascal', 2, 'Project: Countdown sum with downto', 'Use `for ... downto` to sum integers from 4 down to 1.', {
      k: 'predict', code: 'var i, s: integer;\nbegin\n  s := 0;\n  for i := 4 downto 1 do\n    s := s + i;\n  writeln(s);\nend.', ans: ['10'], hint: '4 + 3 + 2 + 1 = 10.'
    }),
    L('pa10', 'pascal', 2, 'Procedures vs functions', 'A `procedure` performs actions without returning a value; a `function` declares a return type and assigns its output to `Result` (Free Pascal/Delphi) or the function\'s own name.', {
      k: 'blank', code: '___ DoubleVal(x: integer): integer;\nbegin\n  Result := x * 2;\nend;', ans: [['function']], hint: 'Keyword for a routine that returns a value.'
    }),
    L('pa11', 'pascal', 2, 'Value, var (by-ref) & const params', 'By default, parameters are passed by value (copy). Prefixing with `var` passes by reference so modifications affect the caller; `const` prevents modification.', {
      k: 'predict', code: 'procedure Bump(var n: integer);\nbegin\n  n := n + 5;\nend;\nvar a: integer;\nbegin\n  a := 10;\n  Bump(a);\n  writeln(a);\nend.', ans: ['15'], hint: 'var passes a by reference, so a becomes 15.'
    }),
    L('pa12', 'pascal', 2, 'Nested procedures & lexical scope', 'Pascal allows declaring helper procedures *inside* another procedure; inner routines can access the enclosing routine\'s local variables directly.', {
      k: 'choice', q: 'What can a nested procedure inside `Outer` access in Pascal?', opts: ['Only global variables', 'Both its own locals and the enclosing Outer procedure\'s variables', 'Nothing outside its parameter list', 'Only const integers'], a: 1
    }),
    L('pa13', 'pascal', 2, 'Recursion & forward declarations', 'Because Pascal is designed for single-pass compilation, mutually recursive routines declare a prototype with `forward;` before they are referenced.', {
      k: 'blank', code: 'procedure B(n: integer); ___;\nprocedure A(n: integer);\nbegin\n  if n > 0 then B(n - 1);\nend;', ans: [['forward']], hint: 'Directive declaring a routine body will appear later.'
    }),
    L('pa14', 'pascal', 2, 'Short-circuit boolean & exit', 'In Free Pascal, `and`/`or` short-circuit by default (safe for `(p <> nil) and (p^.val > 0)`), and `exit(val)` returns early from a routine.', {
      k: 'choice', q: 'In Pascal, why is `(i <= 10) and (arr[i] = 0)` safe when short-circuit evaluation is enabled?', opts: ['Because `arr[i]` is skipped whenever `i <= 10` is false', 'Because Pascal resizes arrays automatically', 'Because `and` evaluates right-to-left', 'Because out-of-bounds reads return 0'], a: 0
    }),
    L('pa15', 'pascal', 2, 'Enumerations & subrange types', 'Pascal lets you define crisp domain types: enumerations `type TColor = (Red, Green, Blue);` and bounded subranges `type TPercent = 0..100;`.', {
      k: 'blank', code: 'type\n  TScore = 0___100;\nvar\n  s: TScore;', ans: [['..']], hint: 'Two-dot range operator for subrange types.'
    }),
    L('pa16', 'pascal', 2, 'Static & dynamic arrays', 'Static arrays can use ANY ordinal index range (`array[1..5] of integer` or `array[\'a\'..\'z\'] of integer`). Dynamic arrays use `array of T` and `SetLength(a, n)` (0-based).', {
      k: 'blank', code: 'var\n  freq: ___ [\'a\'..\'z\'] of integer;', ans: [['array']], hint: 'Keyword declaring an indexed collection.'
    }),
    L('pa17', 'pascal', 2, 'Native sets (set of) & in operator', 'Pascal has first-class bitsets: `set of char` or `set of 0..31` with O(1) membership `in`, union `+`, intersection `*`, and difference `-`.', {
      k: 'predict', code: 'var ch: char;\nbegin\n  ch := \'e\';\n  if ch in [\'a\', \'e\', \'i\', \'o\', \'u\'] then\n    writeln(\'vowel\')\n  else\n    writeln(\'other\');\nend.', ans: ['vowel'], hint: '\'e\' is a member of the vowel set.'
    }),
    L('pa18', 'pascal', 2, 'Records & the with statement', '`record ... end` groups heterogeneous fields like a C struct. Access fields with a dot (`pt.x`), or open a scope with `with pt do`.', {
      k: 'blank', code: 'type\n  TPoint = ___\n    x, y: integer;\n  end;', ans: [['record']], hint: 'Pascal keyword for a composite struct type.'
    }),
    P('paP2', 'pascal', 2, 'Project: Character set classifier', 'Count how many characters in `\'abc12\'` belong to the digit set `[\'0\'..\'9\']`.', {
      k: 'predict', code: 'var s: string; i, c: integer;\nbegin\n  s := \'abc12\'; c := 0;\n  for i := 1 to length(s) do\n    if s[i] in [\'0\'..\'9\'] then inc(c);\n  writeln(c);\nend.', ans: ['2'], hint: '\'1\' and \'2\' are in [\'0\'..\'9\'], so c = 2.'
    }),
    L('pa19', 'pascal', 2, 'Typed pointers (^T), @ & nil', 'Pointer types use caret `^T` (`PInt = ^integer`), `@x` takes the address of `x`, `p^` dereferences `p`, and `nil` is the null pointer.', {
      k: 'predict', code: 'var x: integer; p: ^integer;\nbegin\n  x := 7;\n  p := @x;\n  p^ := 21;\n  writeln(x);\nend.', ans: ['21'], hint: 'p points to x, so p^ := 21 updates x to 21.'
    }),
    L('pa20', 'pascal', 3, 'Heap allocation: new & dispose', '`new(p)` allocates a typed record on the heap and assigns its address to `p`; `dispose(p)` frees it. Set `p := nil` afterward to avoid dangling pointers.', {
      k: 'blank', code: '___(node);\nnode^.val := 42;\ndispose(node);', ans: [['new']], hint: 'Built-in Pascal procedure to allocate a typed pointer on the heap.'
    }),
    L('pa21', 'pascal', 3, 'Text files: assign, reset, rewrite, eof', 'Associate a `text` file variable with `assign(f, name)`, open for reading with `reset(f)` (or writing with `rewrite(f)`), loop `while not eof(f) do`, and `close(f)`.', {
      k: 'choice', q: 'In Pascal file I/O, what is the difference between `reset(f)` and `rewrite(f)`?', opts: ['reset opens an existing file for reading; rewrite creates/truncates a file for writing', 'reset deletes the file; rewrite renames it', 'Both open a file in append mode', 'reset is only for binary files'], a: 0
    }),
    L('pa22', 'pascal', 3, 'Typed binary files (file of T)', 'Unlike raw byte streams, `file of TRecord` reads and writes strongly typed records directly with `read(f, rec)` and `write(f, rec)`.', {
      k: 'blank', code: 'var\n  db: ___ of TStudent;', ans: [['file']], hint: 'Keyword declaring a typed binary stream.'
    }),
    L('pa23', 'pascal', 3, 'Range checking ({$R+}) & safety', 'Enabling compiler directive `{$R+}` inserts runtime bounds checks on subranges and array indices — catching buffer overflows immediately instead of corrupting memory.', {
      k: 'choice', q: 'What does enabling `{$R+}` in Free Pascal protect against?', opts: ['Network timeouts', 'Array out-of-bounds and subrange overflow bugs at runtime', 'Slow disk I/O', 'Missing semicolons'], a: 1
    }),
    L('pa24', 'pascal', 3, 'Modular units: interface & implementation', 'A Pascal `unit` separates its public API (`interface`) from private code (`implementation`). Other programs import it via `uses UnitName;`.', {
      k: 'blank', code: 'unit Geometry;\n___\n  function Area(w, h: integer): integer;\nimplementation\n  function Area(w, h: integer): integer;\n  begin Result := w * h; end;\nend.', ans: [['interface']], hint: 'Public declaration section of a Pascal unit.'
    }),
    L('pa25', 'pascal', 3, 'Object Pascal classes: Create & Free', 'Object Pascal (`{$mode objfpc}`) adds `class` types with `constructor Create`, `destructor Destroy`, and virtual methods. Instances are heap references freed with `.Free`.', {
      k: 'blank', code: 'type\n  TBox = ___\n    Size: integer;\n    constructor Create(s: integer);\n  end;', ans: [['class']], hint: 'Object Pascal keyword for a reference-type OOP class.'
    }),
    L('pa26', 'pascal', 3, 'Exceptions: try/except & try/finally', '`try ... except` catches raised exceptions, while `try ... finally` guarantees cleanup (such as `obj.Free` or `close(f)`) even if an exception occurs.', {
      k: 'blank', code: 'obj := TBox.Create(10);\ntry\n  writeln(obj.Size);\n___\n  obj.Free;\nend;', ans: [['finally']], hint: 'Block that always runs for deterministic cleanup.'
    }),
    L('pa27', 'pascal', 3, 'Single-pass compilers & P-code VM', 'Wirth designed Pascal\'s grammar to be LL(1), enabling ultra-fast single-pass recursive-descent compilers (like Turbo Pascal) and the portable UCSD P-code virtual machine (an ancestor of JVM bytecode).', {
      k: 'choice', q: 'Why were Pascal compilers like Turbo Pascal famously fast to compile?', opts: ['Pascal had no type checking', 'Pascal\'s LL(1) grammar and declare-before-use rules enabled single-pass compilation', 'Pascal compiled directly to JavaScript', 'Turbo Pascal skipped code generation'], a: 1
    }),
    P('paP3', 'pascal', 3, 'Project: Linked-list sum traversal', 'Trace a 2-node linked list traversal using `^` pointer dereferencing.', {
      k: 'predict', code: '// n1^.val = 10, n1^.next = n2; n2^.val = 25, n2^.next = nil\n// cur := n1; s := 0;\n// while cur <> nil do begin s := s + cur^.val; cur := cur^.next; end;\n// writeln(s);', ans: ['35'], hint: '10 + 25 = 35.'
    })
  ];

  const PACK = { meta, units, lessons };
  if (typeof globalThis !== 'undefined') {
    (globalThis._CL_PACKS = globalThis._CL_PACKS || []).push(PACK);
    if (typeof CodeLessons !== 'undefined' && CodeLessons.registerPack) CodeLessons.registerPack(PACK);
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = PACK;
})();
