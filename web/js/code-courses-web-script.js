// College-course pack: Data, Shell & Scripting Track (SQL, Bash, PowerShell, PHP, Ruby, Lua, Scratch)
(() => {
  const L = (id, lang, lv, t, teach, ex, extra) => Object.assign({ id, lang, lv, t, teach, ex }, extra || {});
  const P = (id, lang, lv, t, teach, ex, extra) => Object.assign(L(id, lang, lv, t, teach, ex, extra), { proj: 1 });

  const meta = {
    sql: {
      code: 'CS 230',
      track: 'Data & Databases',
      hours: '30–40 hrs',
      prereq: 'None — essential for backend engineering, data analysis, and cybersecurity',
      summary: 'A full university relational databases course: relational algebra, SELECT/WHERE/NULL three-valued logic, aggregations, JOINs, subqueries & CTEs, window functions, schema design, indexes, ACID transactions, and SQL injection defense.',
      outcomes: [
        'Write fluent analytical and transactional SQL queries across multiple joined tables',
        'Reason accurately about NULL three-valued logic, GROUP BY, HAVING, and execution order',
        'Use CTEs (WITH), subqueries, and window functions (ROW_NUMBER, RANK, OVER)',
        'Design normalized schemas with primary/foreign keys, constraints, B-tree indexes, and ACID transactions',
        'Identify SQL injection flaws and prevent them completely with parameterized queries'
      ],
      resources: [
        { name: 'Software Carpentry — Databases and SQL (Local Ref: data/refs/sql-novice-survey)', kind: 'Open-Source Course (CC-BY)', url: 'https://swcarpentry.github.io/sql-novice-survey/' },
        { name: 'PostgreSQL Official Tutorial & Documentation', kind: 'Free Official Manual', url: 'https://www.postgresql.org/docs/current/tutorial.html' },
        { name: 'CMU 15-445 Intro to Database Systems (Andy Pavlo)', kind: 'Free University Lectures', url: 'https://15445.courses.cs.cmu.edu/' },
        { name: 'SQLBolt Interactive Lessons', kind: 'Free Interactive Tutorial', url: 'https://sqlbolt.com/' }
      ]
    },
    bash: {
      code: 'CS 180',
      track: 'Shell & Automation',
      hours: '25–35 hrs',
      prereq: 'None — foundational for Linux, DevOps, and cybersecurity',
      summary: 'A complete Unix/Linux shell programming course: filesystem navigation, quoting rules, pipelines & redirection, variables, conditionals, loops, arrays, parameter expansion, process control, and hardened shell scripting.',
      outcomes: [
        'Navigate Linux filesystems, permissions, and text streams fluently with pipes and redirection',
        'Write bug-free Bash scripts with proper quoting, exit codes, and `set -euo pipefail`',
        'Process logs and automate tasks with grep, awk, sed, find, and xargs',
        'Use functions, arrays, parameter expansion, traps, and background jobs',
        'Avoid command injection, word-splitting, and globbing vulnerabilities in scripts'
      ],
      resources: [
        { name: 'MIT Missing Semester of Your CS Education (Local Ref: data/refs/missing-semester)', kind: 'Free MIT Course', url: 'https://missing.csail.mit.edu/' },
        { name: 'Greg\'s Wiki — BashGuide', kind: 'Free Open-Source Reference', url: 'https://mywiki.wooledge.org/BashGuide' },
        { name: 'The Linux Command Line (William Shotts)', kind: 'Free Creative Commons Book', url: 'https://linuxcommand.org/tlcl.php' },
        { name: 'ShellCheck Static Analyzer', kind: 'Open-Source Linter', url: 'https://www.shellcheck.net/' }
      ]
    },
    powershell: {
      code: 'CS 185',
      track: 'Shell & Automation',
      hours: '25–35 hrs',
      prereq: 'None — essential for Windows administration and blue-team defense',
      summary: 'A complete Windows & cross-platform PowerShell course: Verb-Noun cmdlets, the .NET object pipeline, filtering & formatting, scripting & functions, filesystem/registry administration, CIM/WMI, and security auditing.',
      outcomes: [
        'Discover and compose Verb-Noun cmdlets using Get-Help, Get-Command, and Get-Member',
        'Harness the .NET object pipeline (Where-Object, Select-Object, ForEach-Object, Sort-Object)',
        'Write reusable functions and modules with typed parameters and error handling',
        'Audit Windows processes, services, event logs, file hashes, and registry keys',
        'Understand Execution Policy, Script Block Logging, and defensive PowerShell practices'
      ],
      resources: [
        { name: 'Microsoft PowerShell Documentation (Local Ref: data/refs/powershell-docs)', kind: 'Official Open-Source Docs', url: 'https://learn.microsoft.com/en-us/powershell/' },
        { name: 'PowerShell 101 (Mike F. Robbins)', kind: 'Free Microsoft eBook', url: 'https://learn.microsoft.com/en-us/powershell/scripting/learn/ps101/00-introduction' }
      ]
    },
    php: {
      code: 'CS 210',
      track: 'Web & Scripting',
      hours: '25–35 hrs',
      prereq: 'Basic HTML helpful',
      summary: 'A modern PHP 8+ server-side engineering course: syntax & strict types, associative arrays, OOP & Composer, HTTP request/session lifecycle, PDO databases, and web application security (XSS, CSRF, SQLi, password hashing).',
      outcomes: [
        'Write clean modern PHP 8 with strict types, match expressions, and nullsafe operators',
        'Master PHP\'s unified arrays, functions, classes, namespaces, and Composer autoloading',
        'Handle HTTP forms, cookies, sessions, and JSON APIs cleanly',
        'Query databases safely with PDO prepared statements',
        'Defend PHP apps against XSS, SQL injection, CSRF, file inclusion, and weak password storage'
      ],
      resources: [
        { name: 'PHP: The Right Way', kind: 'Free Community Reference', url: 'https://phptherightway.com/' },
        { name: 'Official PHP Manual', kind: 'Free Official Documentation', url: 'https://www.php.net/manual/en/' },
        { name: 'OWASP Cheat Sheet Series (Local Ref: data/refs/cheatsheetseries)', kind: 'Open-Source Security Guide', url: 'https://cheatsheetseries.owasp.org/' }
      ]
    },
    ruby: {
      code: 'CS 211',
      track: 'Web & Scripting',
      hours: '25–35 hrs',
      prereq: 'None — famous for developer happiness and expressive syntax',
      summary: 'A full Ruby course from first principles to metaprogramming: pure OOP, strings & symbols, Enumerable power, blocks/Procs/lambdas, classes/modules/mixins, exception handling, and Ruby on Rails foundations.',
      outcomes: [
        'Write idiomatic, expressive Ruby where every value is an object',
        'Transform data effortlessly with Enumerable (map, select, reject, reduce, each_with_object)',
        'Understand blocks, yield, Procs, and lambdas deeply',
        'Structure code cleanly with classes, attr_accessor, modules, and mixins',
        'Grasp Ruby metaprogramming (`method_missing`, `define_method`) and Rails MVC conventions'
      ],
      resources: [
        { name: 'The Odin Project — Full Stack Ruby', kind: 'Free Open-Source Curriculum', url: 'https://www.theodinproject.com/paths/full-stack-ruby-on-rails' },
        { name: 'Ruby Official Documentation', kind: 'Free Official Reference', url: 'https://docs.ruby-lang.org/en/' },
        { name: 'Why\'s (Poignant) Guide to Ruby', kind: 'Free Creative Commons Book', url: 'https://poignant.guide/' }
      ]
    },
    lua: {
      code: 'CS 212',
      track: 'Web & Scripting',
      hours: '20–30 hrs',
      prereq: 'None — lightweight scripting for Roblox, games, Neovim, and embedded systems',
      summary: 'A complete Lua course: lexical scoping, 1-based tables (Lua\'s universal data structure), first-class closures, iterators & coroutines, metatables/metamethods for OOP, and real-world embedding in games and Neovim.',
      outcomes: [
        'Write clean Lua using `local` scoping, strings, and control structures',
        'Master Lua tables as arrays, dictionaries, records, and modules',
        'Use closures, `ipairs`/`pairs`, multiple return values, and cooperative coroutines',
        'Build custom operators and object-oriented classes using metatables (`__index`, `__add`)',
        'Apply Lua confidently in Roblox (Luau), LOVE2D, Neovim, and C-embedded engines'
      ],
      resources: [
        { name: 'Programming in Lua (First Edition — Roberto Ierusalimschy)', kind: 'Free Official Book Online', url: 'https://www.lua.org/pil/' },
        { name: 'Lua 5.4 Reference Manual', kind: 'Free Official Spec', url: 'https://www.lua.org/manual/5.4/' }
      ]
    },
    scratch: {
      code: 'CS 100',
      track: 'Foundations & Visual',
      hours: '10–15 hrs',
      prereq: 'None — inspired by Harvard CS50 Week 0!',
      summary: 'Visual computer science fundamentals in Scratch (modeled on Harvard CS50 Week 0): event-driven hat blocks, coordinate geometry & pen art, loops, conditionals, variables, messaging, clones, and full interactive games.',
      outcomes: [
        'Snap together event-driven scripts using hat, motion, looks, and pen blocks',
        'Understand Cartesian coordinates (x, y), angles, and turtle geometry loops',
        'Build interactive logic with conditionals, sensing, keyboard events, and broadcasts',
        'Track score, health, and physics with variables, operators, and dynamic clones',
        'Design and debug complete arcade games right on the built-in Screen'
      ],
      resources: [
        { name: 'Harvard CS50 — Week 0: Scratch', kind: 'Free Harvard University Lecture', url: 'https://cs50.harvard.edu/x/' },
        { name: 'Scratch Official Ideas & Tutorials (MIT)', kind: 'Free MIT Media Lab Resource', url: 'https://scratch.mit.edu/ideas' }
      ]
    }
  };

  const units = {
    sql: [
      ['Relational Model & SELECT', 'tables/rows/columns; SELECT; aliases AS; DISTINCT; expressions; LIMIT/OFFSET', 's1 s10 s11 s12 s13', {
        overview: 'SQL (Structured Query Language) is declarative: you describe *what* data you want, and the database query planner chooses *how* to fetch it. Every table has rows (records) and typed columns (attributes).',
        syntax: 'SELECT DISTINCT city AS location\nFROM users\nORDER BY city ASC\nLIMIT 10;',
        pitfalls: 'In production code, avoid `SELECT *` — list the exact columns you need so schema changes don\'t break callers or leak sensitive columns.'
      }],
      ['Filtering, Sorting & NULL Logic', 'WHERE; AND/OR/NOT; IN & BETWEEN; LIKE wildcards; ORDER BY; IS NULL vs = NULL', 's2 s5 s14 s15 s16', {
        overview: 'SQL uses three-valued logic: `TRUE`, `FALSE`, and `UNKNOWN` (`NULL`). Because `NULL` means "unknown", `col = NULL` is ALWAYS unknown (falsy) — you must use `IS NULL` or `IS NOT NULL`.',
        syntax: 'SELECT name, age FROM users\nWHERE age BETWEEN 18 AND 30\n  AND email IS NOT NULL\n  AND name LIKE \'A%\';',
        pitfalls: 'Always parenthesize mixed `AND`/`OR` conditions (`WHERE active = 1 AND (role = \'admin\' OR role = \'mod\')`) because `AND` binds tighter than `OR`.'
      }],
      ['Aggregations, GROUP BY & HAVING', 'COUNT/SUM/AVG/MIN/MAX; COUNT(*) vs COUNT(col); GROUP BY; HAVING vs WHERE; COALESCE', 's3 s4 s9 s17 s18 sP1', {
        overview: 'Aggregate functions collapse multiple rows into one summary value. `WHERE` filters individual rows *before* grouping; `HAVING` filters groups *after* aggregation.',
        syntax: 'SELECT dept, COUNT(*) AS headcount, AVG(salary)\nFROM staff\nWHERE active = 1\nGROUP BY dept\nHAVING COUNT(*) >= 5;',
        pitfalls: '`COUNT(*)` counts every row including NULLs, whereas `COUNT(col)` skips rows where `col` is NULL.'
      }],
      ['Joins & Set Operations', 'INNER JOIN; LEFT JOIN; finding unmatched rows (LEFT JOIN + IS NULL); self-joins; UNION vs UNION ALL', 's6 s19 s20 s21 s22', {
        overview: 'Relational databases normalize data across multiple tables linked by Primary Keys and Foreign Keys. `INNER JOIN` keeps only matching pairs; `LEFT JOIN` keeps every row from the left table, filling unmatched right columns with `NULL`.',
        syntax: 'SELECT u.name, o.total\nFROM users u\nLEFT JOIN orders o ON u.id = o.user_id;',
        pitfalls: 'Forgetting the `ON` condition produces a Cartesian product (every row paired with every row — millions of bogus rows!).'
      }],
      ['Subqueries, CTEs & Window Functions', 'scalar & IN subqueries; EXISTS; Common Table Expressions (WITH); OVER (PARTITION BY ... ORDER BY ...); ROW_NUMBER/RANK', 's8 s23 s24 s25 s26 sP2', {
        overview: 'CTEs (`WITH name AS (...)`) break complex queries into readable named steps. Window functions compute rankings and running totals across partitions *without* collapsing rows like `GROUP BY` does.',
        syntax: 'WITH ranked AS (\n    SELECT name, dept, salary,\n           RANK() OVER (PARTITION BY dept ORDER BY salary DESC) AS rnk\n    FROM staff\n)\nSELECT * FROM ranked WHERE rnk = 1;',
        pitfalls: 'You cannot filter on a window function directly in `WHERE` — wrap the query in a CTE and filter in the outer `SELECT`.'
      }],
      ['Schema Design, Indexes & Transactions', 'CREATE TABLE; PRIMARY/FOREIGN KEY; INSERT/UPDATE/DELETE; B-tree indexes; EXPLAIN; ACID transactions (BEGIN/COMMIT/ROLLBACK)', 's27 s28 s29 s30 s31', {
        overview: 'Indexes (usually B-trees) speed up lookups from $O(N)$ full table scans to $O(\\log N)$ at the cost of extra storage and slightly slower writes. Transactions bundle multiple statements into an all-or-nothing atomic unit.',
        syntax: 'BEGIN;\nUPDATE accounts SET bal = bal - 50 WHERE id = 1;\nUPDATE accounts SET bal = bal + 50 WHERE id = 2;\nCOMMIT;',
        pitfalls: 'Running `UPDATE` or `DELETE` without a `WHERE` clause modifies or wipes EVERY row in the table!'
      }],
      ['SQL Injection & Database Security', 'how SQLi works (\' OR 1=1--); UNION-based extraction; parameterized queries; least-privilege DB accounts', 's7 s32 s33 s34 sP3', {
        overview: 'SQL injection happens when untrusted text is concatenated into a SQL string, letting user data become SQL syntax. Parameterized queries (prepared statements) send SQL structure and data separately so injection is structurally impossible.',
        syntax: '-- VULNERABLE: "SELECT * FROM users WHERE name = \'" + input + "\'"\n-- SAFE:       SELECT * FROM users WHERE name = ?   (bound parameter)',
        pitfalls: 'Never "fix" SQLi by stripping quotes with regex — always use bound parameters from your database driver.'
      }]
    ],
    bash: [
      ['Shell Foundations, Paths & Quoting', 'ls/cd/pwd; absolute vs relative paths; single vs double quotes; exit status $?; man & --help', 'b1 b7 b8 b9 b10', {
        overview: 'Bash is both an interactive command interpreter and a scripting language. Every command returns an exit status `$?`: `0` means success, and any non-zero value (1–255) means failure.',
        syntax: 'echo "Hello, $USER"   # double quotes expand $USER\necho \'Hello, $USER\'   # single quotes are 100% literal\necho $?               # exit code of previous command',
        pitfalls: 'Leaving variables unquoted (`rm $file`) breaks on spaces and triggers wildcard globbing — ALWAYS quote `"$var"`!'
      }],
      ['Pipes, Redirection & Text Tools', 'stdin/stdout/stderr (0/1/2); > and >>; 2>&1; pipes |; grep, cut, sort, uniq, wc', 'b5 b11 b12 b13 b14', {
        overview: 'The Unix philosophy chains small single-purpose tools via pipes (`|`). File descriptor `0` is stdin, `1` is stdout, `2` is stderr. `>` overwrites a file; `>>` appends.',
        syntax: 'grep -i "error" app.log | sort | uniq -c | sort -nr | head -n 5\ncmd > out.txt 2>&1',
        pitfalls: '`>` truncates the target file BEFORE the command runs, so `sort file.txt > file.txt` wipes `file.txt` empty!'
      }],
      ['Variables, Conditionals & Loops', 'assignments (no spaces!); command substitution $(); [ ] vs [[ ]]; if/elif/else; for/while loops', 'b2 b3 b4 b6 b15 bP1', {
        overview: 'Variable assignment in Bash MUST have zero spaces around `=` (`name="Ada"`). Modern Bash scripts prefer `[[ ... ]]` over `[ ... ]` because `[[` avoids word-splitting traps and supports `&&`, `||`, and regex `=~`.',
        syntax: 'if [[ -f "$path" && -r "$path" ]]; then\n    echo "Readable file"\nfi\nnow=$(date +%F)',
        pitfalls: '`[ "$a" -eq "$b" ]` compares numbers; `[ "$a" = "$b" ]` compares strings. And `[` is a command, so it requires spaces inside `[ ... ]`!'
      }],
      ['Functions, Arrays & Parameter Expansion', 'functions & $1/$@/$#; local variables; indexed arrays; ${var:-default}; ${var#prefix} / ${var%suffix}', 'b16 b17 b18 b19 b20', {
        overview: 'Bash functions take positional arguments `$1`, `$2`, and all arguments as `"$@"`. Variables are global by default unless declared `local`. Parameter expansion manipulates strings natively without spawning external tools.',
        syntax: 'greet() {\n    local name="${1:-World}"\n    echo "Hi, $name"\n}\nfile="report.tar.gz"; echo "${file%.gz}" # report.tar',
        pitfalls: 'Always use `"$@"` (quoted) instead of `$*` to preserve spaces inside individual arguments.'
      }],
      ['Processes, Signals & Automation', 'shebang #!/usr/bin/env bash; chmod +x; && and ||; background &; ps/kill; trap cleanup; cron', 'b21 b22 b23 b24 bP2', {
        overview: '`cmd1 && cmd2` runs `cmd2` only if `cmd1` succeeded (exit 0); `cmd1 || cmd2` runs `cmd2` only on failure. `trap` registers cleanup code to run on `EXIT` or `SIGINT`.',
        syntax: '#!/usr/bin/env bash\nset -euo pipefail\ntrap \'rm -f "$tmp"\' EXIT',
        pitfalls: 'Without `set -e`, Bash happily continues executing the next lines even after a critical command fails!'
      }],
      ['Shell Security & Defensive Scripting', 'set -euo pipefail; avoiding eval; safe temp files (mktemp); find -print0 | xargs -0; PATH hardening', 'b25 b26 b27 b28 bP3', {
        overview: 'Shell scripts run with the user\'s full privileges (and often root in cron/CI). Never pass untrusted input to `eval`, always use `mktemp` for temp files, and handle weird filenames (spaces/newlines) with `-print0` / `xargs -0`.',
        syntax: 'tmp=$(mktemp)\nfind /var/log -name "*.log" -print0 | xargs -0 grep -l "FAIL"',
        pitfalls: 'Using `eval "$user_input"` gives an attacker instant arbitrary command execution.'
      }]
    ],
    powershell: [
      ['Cmdlets & Discovery', 'Verb-Noun naming; Get-Help; Get-Command; Get-Member; aliases; case-insensitivity', 'ps1 ps7 ps8 ps9 ps10', {
        overview: 'PowerShell commands follow strict `Verb-Noun` naming (`Get-Process`, `Set-Content`, `Test-NetConnection`). Unlike Bash\'s text streams, PowerShell passes live .NET objects through the pipeline — inspect any object\'s properties with `Get-Member`.',
        syntax: 'Get-Command *Hash*\nGet-Help Get-FileHash -Examples\nGet-Process | Get-Member',
        pitfalls: 'Aliases like `ls`, `cat`, and `curl` exist for convenience, but in scripts always write full Verb-Noun names (`Get-ChildItem`, `Invoke-WebRequest`).'
      }],
      ['Variables, Types & Comparison Operators', '$var; strings ("..." vs \'...\'); -eq/-ne/-gt/-lt/-like/-match; arrays @(); hashtables @{}', 'ps2 ps11 ps12 ps13 ps14', {
        overview: 'PowerShell uses `-eq`, `-ne`, `-gt`, `-lt`, `-like` (wildcards), and `-match` (regex) instead of `==` or `>` (because `>` is output redirection!). Comparisons are case-insensitive by default; prefix with `c` (`-ceq`) for case-sensitive.',
        syntax: '$user = @{ Name = "Ada"; Role = "Admin" }\n"$($user.Name) is $($user.Role)"\nif ($count -ge 10) { "high" }',
        pitfalls: 'Writing `if ($x > 5)` does NOT compare `$x` to 5 — it redirects `$x` into a file named `5`!'
      }],
      ['The Object Pipeline', 'Where-Object ($_); Select-Object; Sort-Object; Group-Object; Measure-Object; ForEach-Object; Export-Csv', 'ps3 ps4 ps15 ps16 psP1', {
        overview: 'Because objects keep their typed properties across `|`, you never have to fragilely `awk`/`cut` text columns — just filter with `Where-Object { $_.CPU -gt 10 }` and project with `Select-Object Name, Id`.',
        syntax: 'Get-Process |\n    Where-Object { $_.WorkingSet64 -gt 100MB } |\n    Sort-Object CPU -Descending |\n    Select-Object -First 5 Name, Id, CPU',
        pitfalls: 'Format cmdlets (`Format-Table`, `Format-List`) destroy the object structure for display — only put them at the very END of a pipeline, never before `Export-Csv`.'
      }],
      ['Control Flow, Functions & Error Handling', 'if/elseif/else; switch; foreach; param([string]$Name); try/catch/finally; -ErrorAction Stop', 'ps5 ps17 ps18 ps19 ps20', {
        overview: 'PowerShell distinguishes *terminating* errors (which `catch` catches) from *non-terminating* errors (which print red text and keep going unless you add `-ErrorAction Stop`).',
        syntax: 'function Test-Port {\n    param([string]$HostName, [int]$Port = 443)\n    Test-NetConnection $HostName -Port $Port\n}',
        pitfalls: 'In `try { Get-Item missing.txt } catch { ... }`, the `catch` block will NOT run unless you pass `-ErrorAction Stop` (or set `$ErrorActionPreference = "Stop"`).'
      }],
      ['Windows Admin: Files, Services & Registry', 'Get-ChildItem; Get-Content/Set-Content; Get-Service; HKLM:/HKCU: registry providers; Get-CimInstance', 'ps21 ps22 ps23 ps24 psP2', {
        overview: 'PowerShell exposes the Windows Registry (`HKLM:\`, `HKCU:\`), certificates (`Cert:\`), and environment variables (`Env:\`) as navigable drives using the exact same `Get-ChildItem` / `Get-ItemProperty` cmdlets.',
        syntax: 'Get-ItemProperty HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run\nGet-Service | Where-Object Status -eq "Running"',
        pitfalls: 'Always test destructive commands with `-WhatIf` first (`Remove-Item *.tmp -WhatIf`)!'
      }],
      ['Blue-Team Auditing & Script Security', 'Get-FileHash; Get-WinEvent; Get-NetTCPConnection; ExecutionPolicy; Constrained Language Mode; Script Block Logging', 'ps6 ps25 ps26 ps27 psP3', {
        overview: 'Defenders use PowerShell daily to inspect open sockets (`Get-NetTCPConnection`), verify hashes (`Get-FileHash`), and hunt through Windows Event Logs (`Get-WinEvent`).',
        syntax: 'Get-FileHash .\\setup.exe -Algorithm SHA256\nGet-NetTCPConnection -State Established | Select-Object LocalPort, RemoteAddress, OwningProcess',
        pitfalls: '`ExecutionPolicy` is a safety belt against accidental clicks, NOT a security boundary — rely on Script Block Logging, AMSI, and AppLocker/WDAC for defense.'
      }]
    ],
    php: [
      ['PHP Syntax, Types & Strings', '<?php tags; echo; $variables; single vs double quotes; . concatenation; strict_types', 'ph1 ph2 ph3 ph7 ph8', {
        overview: 'PHP runs on the server and outputs HTML or JSON. Variables always start with `$`. String concatenation uses `.` (dot), NOT `+`. Add `declare(strict_types=1);` at the top of files to prevent sneaky type coercion.',
        syntax: '<?php\ndeclare(strict_types=1);\n$name = "Ada";\necho "Hello, $name!\\n";',
        pitfalls: 'Using `+` to join two strings (`"3" + "4"`) adds them as numbers (`7`) instead of joining them (`"34"`)!'
      }],
      ['Control Flow, Arrays & Comparisons', '=== vs ==; indexed & associative arrays; foreach ($a as $k => $v); match (PHP 8); null coalescing ??', 'ph4 ph5 ph9 ph10 ph11', {
        overview: 'PHP\'s `array` is an ordered hash map that serves as both list and dictionary. Always use strict comparison `===` and `!==` to avoid PHP\'s notorious loose-comparison quirks.',
        syntax: '$user = ["name" => "Ada", "role" => "admin"];\nforeach ($user as $k => $v) { echo "$k=$v\\n"; }\n$role = $user["role"] ?? "guest";',
        pitfalls: 'In older PHP, `"0e123" == "0e456"` was `true` (magic hash bug!) because both parsed as `0` in scientific notation. Always use `===`!'
      }],
      ['Functions, Closures & Modern PHP 8', 'typed parameters & return types; arrow functions fn($x) => ...; array_map/array_filter; spread ...', 'ph12 ph13 ph14 ph15 phP1', {
        overview: 'Modern PHP 8 supports full parameter/return type declarations, union types (`int|string`), named arguments, and concise arrow functions `fn($x) => $x * 2` that automatically capture outer variables.',
        syntax: 'function add(int $a, int $b = 0): int { return $a + $b; }\n$doubled = array_map(fn($n) => $n * 2, [1, 2, 3]);',
        pitfalls: 'Classic `function($x)` closures do NOT see outer variables unless you explicitly list `use ($outer)`.'
      }],
      ['OOP, Namespaces & Composer', 'class & __construct; constructor promotion; $this->prop; namespaces & use; interfaces; Composer autoloading', 'ph16 ph17 ph18 ph19 ph27', {
        overview: 'PHP 8 constructor property promotion (`public function __construct(public string $name)`) removes boilerplate. Object members are accessed with `->` (and static members with `::`). Composer (`composer.json`) manages packages and PSR-4 autoloading.',
        syntax: 'class User {\n    public function __construct(public readonly string $name) {}\n}\n$u = new User("Ada");\necho $u->name;',
        pitfalls: 'Inside a class method, you MUST write `$this->name` (without `$` on `name`), never just `$name`.'
      }],
      ['HTTP, Sessions & PDO Databases', '$_GET/$_POST superglobals; session_start(); json_encode/decode; PDO prepared statements', 'ph20 ph21 ph22 ph23 phP2', {
        overview: 'PHP exposes request inputs via `$_GET`, `$_POST`, and `$_SESSION`. Use PDO (`new PDO(...)`) with `prepare()` and `execute([$val])` for clean, safe database access across MySQL, PostgreSQL, and SQLite.',
        syntax: '$stmt = $pdo->prepare("SELECT id FROM users WHERE email = ?");\n$stmt->execute([$email]);\n$row = $stmt->fetch(PDO::FETCH_ASSOC);',
        pitfalls: 'Call `session_start()` BEFORE sending any output to the browser, or PHP warns "headers already sent".'
      }],
      ['Web Security & Hardening', 'htmlspecialchars (XSS); password_hash/password_verify; CSRF tokens; avoiding LFI/RFI; HttpOnly cookies', 'ph6 ph24 ph25 ph26 phP3', {
        overview: 'Secure PHP apps escape every output in HTML with `htmlspecialchars($s, ENT_QUOTES, "UTF-8")`, hash passwords with `password_hash($pw, PASSWORD_DEFAULT)` (bcrypt/Argon2), and never pass user input to `include`/`require`.',
        syntax: '$hash = password_hash($pw, PASSWORD_DEFAULT);\nif (password_verify($attempt, $hash)) { /* login ok */ }',
        pitfalls: 'Never hash passwords with `md5()` or `sha1()` — they are cracked in milliseconds. Always use `password_hash()`.'
      }]
    ],
    ruby: [
      ['Everything Is an Object', 'puts/p; numbers & methods (5.times); variables; nil; string interpolation "#{}"', 'rb1 rb2 rb7 rb8 rb9', {
        overview: 'In Ruby, literally everything is an object — even integers (`3.even?`), booleans, and `nil`. Methods ending in `?` return a boolean; methods ending in `!` are the "bang" (often mutating or raising) variant.',
        syntax: 'name = "Ruby"\nputs "Hello, #{name.upcase}!"\nputs 4.even? # true',
        pitfalls: 'Single-quoted strings `\'#{x}\'` do NOT interpolate — use double quotes `"#{x}"`.'
      }],
      ['Control Flow, Truthiness & Symbols', 'if/elsif/else/end; unless; only false and nil are falsy; :symbols vs strings; ranges', 'rb10 rb11 rb12 rb13 rb27', {
        overview: 'In Ruby, ONLY `false` and `nil` are falsy — `0` and `""` are TRUTHY! Symbols (`:admin`) are lightweight immutable interned identifiers, ideal as hash keys.',
        syntax: 'puts "ok" unless failed\nrole = :admin\nstatus = score >= 60 ? "pass" : "fail"',
        pitfalls: 'Coming from Python/JS/C, `if 0` is TRUE in Ruby!'
      }],
      ['Arrays, Hashes & Enumerable', 'arrays; hashes { a: 1 }; map/select/reject/reduce; safe navigation &.; tally', 'rb3 rb5 rb14 rb15 rbP1', {
        overview: 'Ruby\'s `Enumerable` module is legendary: `map` transforms, `select` keeps matching items, `reject` drops them, `reduce` folds them, and `tally` counts frequencies in one word.',
        syntax: 'nums = [1, 2, 3, 4]\nevens = nums.select(&:even?)\ncounts = %w[a b a].tally # {"a"=>2, "b"=>1}',
        pitfalls: 'Prefer `hash.fetch(:key, default)` when you want to catch missing keys explicitly instead of silently getting `nil`.'
      }],
      ['Methods, Blocks, Procs & Lambdas', 'def/end implicit return; blocks { |x| ... }; yield; block_given?; Proc vs lambda', 'rb4 rb6 rb16 rb17 rb18', {
        overview: 'Every Ruby method automatically returns the value of its last evaluated expression (no `return` needed). Methods can accept an implicit block and invoke it with `yield`.',
        syntax: 'def twice\n  yield\n  yield\nend\ntwice { puts "hi" }\nsq = ->(x) { x * x }',
        pitfalls: 'A `lambda` checks argument count strictly and returns from itself; a `Proc` ignores extra args and `return` exits the enclosing method!'
      }],
      ['Classes, Modules & Mixins', 'class & initialize; @instance_vars; attr_accessor; inheritance <; module & include mixins', 'rb19 rb20 rb21 rb22 rbP2', {
        overview: 'Instance variables start with `@` (`@name`). `attr_reader` / `attr_accessor` generate getter/setter methods cleanly. Modules provide namespaces and mixins (`include Loggable`) instead of multiple inheritance.',
        syntax: 'class Dog\n  attr_reader :name\n  def initialize(name) = @name = name\n  def bark = "#{@name} says woof"\nend',
        pitfalls: 'An uninitialized `@instance_var` returns `nil` instead of raising `NameError`, so watch out for typos like `@nmae`!'
      }],
      ['Exceptions, Metaprogramming & Rails', 'begin/rescue/ensure; open classes; send & define_method; method_missing; Rails MVC & Bundler', 'rb23 rb24 rb25 rb26 rbP3', {
        overview: 'Ruby\'s dynamic object model powers frameworks like Ruby on Rails: `begin/rescue/ensure` handles exceptions, `define_method` creates methods dynamically, and Bundler (`Gemfile`) locks gem dependencies.',
        syntax: 'begin\n  10 / 0\nrescue ZeroDivisionError => e\n  puts e.message\nensure\n  puts "done"\nend',
        pitfalls: 'Never call `obj.send(user_input)` on untrusted input — it lets attackers invoke arbitrary private methods!'
      }]
    ],
    lua: [
      ['Lua Foundations & Lexical Scope', 'print; .. concatenation; comments --; local vs global; nil; dynamic types', 'lu1 lu2 lu7 lu8 lu9', {
        overview: 'Lua is a tiny, fast, embeddable scripting language (created in Brazil, powering Roblox, WoW, Factorio, and Neovim). Variables are GLOBAL by default — always write `local`!',
        syntax: 'local name = "Lua"\nlocal version = 5.4\nprint(name .. " " .. version)',
        pitfalls: 'Forgetting `local` pollutes the global table `_G` and slows down variable access.'
      }],
      ['Control Flow, Operators & Strings', 'if/elseif/else/end; truthiness (only false & nil); ~= not equal; and/or idioms; for loops; string library', 'lu5 lu6 lu10 lu11 lu12', {
        overview: 'In Lua, ONLY `false` and `nil` are falsy (`0` and `""` are truthy!). Not-equal is `~=` (not `!=`). `x = a or "default"` is the idiomatic default-value pattern.',
        syntax: 'for i = 1, 5 do\n    print(i)\nend\nlocal port = cfg.port or 8080',
        pitfalls: 'Numeric `for i = 1, 5` is INCLUSIVE of 5! And `!=` is a syntax error — use `~=`.'
      }],
      ['Tables: Arrays, Maps & Records', '1-based indexing; # length operator; { key = val }; ipairs vs pairs; table.insert/remove', 'lu3 lu4 lu13 lu14 luP1', {
        overview: 'Lua has ONLY ONE compound data structure: the **table**. A table works as a 1-based array (`{"a", "b"}`), a dictionary (`{ host = "localhost", port = 80 }`), a module, or an object.',
        syntax: 'local t = { 10, 20, 30 }\ntable.insert(t, 40)\nprint(#t, t[1]) -- 4, 10',
        pitfalls: 'Putting `nil` inside an array creates a "hole" that makes `#t` unpredictable — use `table.remove(t, i)` to delete array elements cleanly.'
      }],
      ['Functions, Closures & Multiple Returns', 'first-class functions; multiple return values; varargs ...; closures; pcall error handling', 'lu15 lu16 lu17 lu18 lu27', {
        overview: 'Lua functions are first-class values, can return multiple values (`return q, r`), and form true lexical closures. Protected calls (`local ok, res = pcall(fn)`) catch runtime errors cleanly.',
        syntax: 'local function divmod(a, b)\n    return a // b, a % b\nend\nlocal q, r = divmod(17, 5)',
        pitfalls: 'Lua has no `try/catch` keyword — use `pcall(fn, arg1, ...)` to catch errors safely.'
      }],
      ['Metatables, Metamethods & OOP', 'setmetatable; __index prototype lookup; : colon method syntax (implicit self); __add/__tostring', 'lu19 lu20 lu21 lu22 luP2', {
        overview: 'Metatables let you customize how tables behave: `__index` delegates missing key lookups to a prototype (enabling clean OOP!), `__add` overloads `+`, and `obj:method()` passes `obj` automatically as `self`.',
        syntax: 'local Dog = {}\nDog.__index = Dog\nfunction Dog:bark() return self.name .. " woof" end\nlocal d = setmetatable({ name = "Rex" }, Dog)\nprint(d:bark())',
        pitfalls: 'Calling `d.bark()` (dot) instead of `d:bark()` (colon) forgets to pass `self`, making `self` `nil`!'
      }],
      ['Coroutines & Real-World Embedding', 'coroutine.create/resume/yield; modules (return M); Luau/Roblox & Neovim Lua APIs; C embedding stack', 'lu23 lu24 lu25 lu26 luP3', {
        overview: 'Lua coroutines provide cooperative multitasking (great for game cutscenes and AI state machines). Modules are just files that `return` a table loaded via `require("mod")`.',
        syntax: 'local co = coroutine.create(function()\n    coroutine.yield("step 1")\n    return "step 2"\nend)\nlocal ok, v = coroutine.resume(co)',
        pitfalls: 'Never confuse Lua coroutines with OS threads — only one coroutine runs at a time until it explicitly calls `coroutine.yield()`.'
      }]
    ],
    scratch: [
      ['Sprites, Hats & Motion', 'hat blocks; stacking order; move steps; turn degrees; go to x/y; say bubbles', 'scr1 scr2 scr5 scr6 scr7', {
        overview: 'Every Scratch script starts with a rounded **Hat block** (`when flag clicked`, `when key pressed`). Blocks snapped underneath run top to bottom on the 2D coordinate stage (center is `x=0, y=0`).',
        syntax: 'when flag clicked\ngo to x: 0 y: 0\nsay Hello! for 1\nmove 40 steps',
        pitfalls: 'A stack of blocks with NO hat block on top never runs when you click the green flag!'
      }],
      ['Loops, Pen Art & Geometry', 'repeat N; forever; pen down/up; polygons (360 / sides); nested loops', 'scr3 scr8 scr9 scr10 scrP1', {
        overview: 'To draw any regular polygon with `N` sides, `repeat N` times: move forward and turn `360 / N` degrees! For a square: `360 / 4 = 90`. For a triangle: `360 / 3 = 120`.',
        syntax: 'when flag clicked\npen down\nrepeat 3\n  move 60 steps\n  turn 120 degrees',
        pitfalls: 'Turning 60 degrees draws a hexagon (6 sides), NOT a triangle — exterior turn angle is `360 / sides`!'
      }],
      ['Events, Sensing & Conditionals', 'when key pressed; if/else; touching edge; if on edge bounce; broadcast messages', 'scr4 scr11 scr12 scr13 scr14', {
        overview: 'Interactive games respond to events (`when key pressed`, `broadcast`) and check conditions inside a `forever` loop (`if touching color?`, `if score > 10`).',
        syntax: 'when flag clicked\nforever\n  move 5 steps\n  if on edge, bounce',
        pitfalls: 'Putting an `if` check directly under `when flag clicked` WITHOUT a `forever` loop only checks it ONCE in the first millisecond!'
      }],
      ['Variables, Operators & Clones', 'set/change variable; random numbers; join text; create clone of myself; when I start as a clone', 'scr15 scr16 scr17 scr18 scrP2', {
        overview: 'Variables store game state like `score`, `lives`, and `speed`. Clones let one sprite spawn dozens of bullets, coins, or enemies dynamically without duplicating code.',
        syntax: 'when flag clicked\nset score to 0\nrepeat 5\n  change score by 10',
        pitfalls: 'Always reset `set score to 0` at `when flag clicked`, or the old score carries over into the next game!'
      }],
      ['Game Architecture & Custom Blocks', 'broadcast and wait; custom blocks (My Blocks / procedures); game loop; win/lose states', 'scr19 scr20 scr21 scr22 scrP3', {
        overview: 'Big Scratch games stay organized by splitting repeated patterns into custom blocks (functions), coordinating sprites via `broadcast`, and separating setup from the main game loop.',
        syntax: 'when flag clicked\nset lives to 3\nbroadcast start_game',
        pitfalls: 'Keep one clear controller script for game-over checks so two sprites don\'t fight over changing `lives`.'
      }],
      ['Lists, Sound & Algorithmic Thinking', 'Scratch lists (1-based); add/delete/item of list; sound effects & tempo; binary search & sorting visually', 'scr23 scr24 scr25 scr26 scr27', {
        overview: 'Scratch Lists work just like arrays in Python or JavaScript (indexed starting at 1), letting you build inventories, high-score boards, chatbots, and visual sorting animations.',
        syntax: 'delete all of inventory\nadd "key" to inventory\nsay item 1 of inventory',
        pitfalls: 'Scratch list indices start at `1` (not `0`), and `delete all of list` should run at startup so items don\'t pile up across replays.'
      }]
    ]
  };

  const lessons = [
    /* ==================== SQL (27 new + 9 existing = 36) ==================== */
    L('s10', 'sql', 1, 'Column aliases with AS', '`AS` gives a column or expression a readable name in the query output.', {
      k: 'blank', code: 'SELECT price * qty ___ total FROM orders;', ans: [['AS', 'as']], ci: true, hint: 'Two-letter alias keyword.'
    }),
    L('s11', 'sql', 1, 'Removing duplicates with DISTINCT', '`SELECT DISTINCT country FROM users` returns each unique country only once.', {
      k: 'blank', code: 'SELECT ___ role FROM users;', ans: [['DISTINCT', 'distinct']], ci: true, hint: 'Keyword that drops duplicate rows.'
    }),
    L('s12', 'sql', 1, 'Sorting with ORDER BY', '`ORDER BY col DESC` sorts highest-to-lowest; `ASC` (the default) sorts lowest-to-highest.', {
      k: 'blank', code: 'SELECT name, score FROM players\nORDER BY score ___;', ans: [['DESC', 'desc']], ci: true, hint: 'Descending order (highest first).'
    }),
    L('s13', 'sql', 1, 'LIMIT & pagination', '`LIMIT 5` returns at most 5 rows. Combined with `ORDER BY`, it gives Top-N queries.', {
      k: 'predict', code: '-- Table items has 10 rows\nSELECT id FROM items LIMIT 3;\n-- How many rows are returned?', ans: ['3'], hint: 'LIMIT caps the row count.'
    }),
    L('s14', 'sql', 1, 'IN and BETWEEN', '`WHERE id IN (1, 3, 5)` matches any listed value. `BETWEEN 10 AND 20` matches inclusively (10 through 20).', {
      k: 'blank', code: 'SELECT * FROM logs\nWHERE level ___ (\'ERROR\', \'FATAL\');', ans: [['IN', 'in']], ci: true, hint: 'Two-letter membership operator.'
    }),
    L('s15', 'sql', 1, 'Pattern matching with LIKE', '`%` matches any sequence of characters; `_` matches exactly one character.', {
      k: 'choice', q: 'Which pattern matches any email ending in `@example.com`?', opts: ['\'%@example.com\'', '\'_@example.com\'', '\'*@example.com\'', '\'@example.com%\''], a: 0
    }),
    L('s16', 'sql', 2, 'IS NULL vs = NULL', 'In SQL, `NULL = NULL` evaluates to `UNKNOWN` (not true!). Always test for missing values with `IS NULL` or `IS NOT NULL`.', {
      k: 'fix', code: 'SELECT name FROM users\nWHERE deleted_at = NULL;', line: 2, ans: ['WHERE deleted_at IS NULL;', 'where deleted_at is null;'], ci: true, hint: 'Replace = NULL with IS NULL.'
    }),
    L('s17', 'sql', 2, 'HAVING filters groups', '`WHERE` filters rows BEFORE `GROUP BY`; `HAVING` filters aggregated groups AFTER `GROUP BY`.', {
      k: 'blank', code: 'SELECT dept, COUNT(*) AS n\nFROM staff\nGROUP BY dept\n___ COUNT(*) > 5;', ans: [['HAVING', 'having']], ci: true, hint: 'Clause that filters grouped results.'
    }),
    L('s18', 'sql', 2, 'COALESCE for NULL defaults', '`COALESCE(nickname, username, \'Guest\')` returns the first non-NULL argument.', {
      k: 'predict', code: 'SELECT COALESCE(NULL, NULL, \'Anon\');', ans: ['Anon'], hint: 'First non-NULL value.'
    }),
    P('sP1', 'sql', 2, 'Project: Top-earning departments', 'Complete this analytical query to list departments whose average salary exceeds 80000, highest first.', {
      k: 'blank', code: 'SELECT dept, AVG(salary) AS avg_sal\nFROM employees\n___ BY dept\n___ AVG(salary) > 80000\nORDER BY avg_sal DESC;', ans: [['GROUP', 'group'], ['HAVING', 'having']], ci: true, hint: 'GROUP, then HAVING.'
    }),
    L('s19', 'sql', 2, 'LEFT JOIN keeps unmatched rows', '`LEFT JOIN` returns every row from the left table; if there is no match on the right, the right columns are `NULL`.', {
      k: 'choice', q: 'Users has 10 rows; 3 users have never placed an order. How many users appear in `users LEFT JOIN orders`?', opts: ['All 10 users (the 3 without orders have NULL order columns)', 'Only the 7 with orders', 'Only the 3 without orders', '0 rows'], a: 0
    }),
    L('s20', 'sql', 2, 'Finding orphans (LEFT JOIN + IS NULL)', 'The anti-join pattern `LEFT JOIN ... WHERE right.id IS NULL` finds rows in the left table with NO matching row in the right table.', {
      k: 'blank', code: 'SELECT u.name\nFROM users u\nLEFT JOIN orders o ON u.id = o.user_id\nWHERE o.id ___ NULL;', ans: [['IS', 'is']], ci: true, hint: 'Check that the joined order id is missing.'
    }),
    L('s21', 'sql', 2, 'UNION vs UNION ALL', '`UNION` stacks two result sets and removes duplicate rows (slower); `UNION ALL` keeps all rows without deduplicating (faster).', {
      k: 'choice', q: 'Which operator combines two SELECT results WITHOUT spending time removing duplicates?', opts: ['UNION ALL', 'UNION', 'INNER JOIN', 'INTERSECT'], a: 0
    }),
    L('s22', 'sql', 2, 'Self-joins', 'A table can join to itself using two different aliases — e.g. matching each employee\'s `manager_id` to another row\'s `id` in `employees`.', {
      k: 'blank', code: 'SELECT e.name, m.name AS manager\nFROM employees e\nLEFT JOIN employees m ___ e.manager_id = m.id;', ans: [['ON', 'on']], ci: true, hint: 'Keyword introducing the join condition.'
    }),
    L('s23', 'sql', 2, 'Common Table Expressions (WITH)', 'A CTE defines a temporary named query block at the top of a statement using `WITH name AS (...)`.', {
      k: 'blank', code: '___ active AS (\n    SELECT * FROM users WHERE active = 1\n)\nSELECT COUNT(*) FROM active;', ans: [['WITH', 'with']], ci: true, hint: 'Keyword that starts a CTE.'
    }),
    L('s24', 'sql', 3, 'EXISTS subqueries', '`WHERE EXISTS (SELECT 1 FROM orders o WHERE o.user_id = u.id)` stops scanning as soon as the first matching row is found.', {
      k: 'blank', code: 'SELECT name FROM users u\nWHERE ___ (SELECT 1 FROM orders o WHERE o.user_id = u.id);', ans: [['EXISTS', 'exists']], ci: true, hint: 'Subquery existence predicate.'
    }),
    L('s25', 'sql', 3, 'PARTITION BY in window functions', '`OVER (PARTITION BY dept ORDER BY salary DESC)` restarts the ranking/window calculation separately for each department.', {
      k: 'blank', code: 'SELECT name, dept,\n       ROW_NUMBER() OVER (___ BY dept ORDER BY salary DESC) AS rn\nFROM staff;', ans: [['PARTITION', 'partition']], ci: true, hint: 'Groups rows for a window function without collapsing them.'
    }),
    L('s26', 'sql', 3, 'RANK() vs DENSE_RANK()', 'For scores `100, 100, 90`: `RANK()` gives `1, 1, 3` (skips 2); `DENSE_RANK()` gives `1, 1, 2` (no gaps).', {
      k: 'predict', code: '-- Scores: 100, 100, 90\n-- What rank does 90 get from DENSE_RANK()?', ans: ['2'], hint: 'DENSE_RANK leaves no gaps after ties.'
    }),
    P('sP2', 'sql', 3, 'Project: Running revenue total', 'Compute a cumulative running total ordered by `day` using `SUM(amount) OVER (ORDER BY day)`.', {
      k: 'blank', code: 'SELECT day, amount,\n       SUM(amount) ___ (ORDER BY day) AS running_total\nFROM sales;', ans: [['OVER', 'over']], ci: true, hint: 'Window clause keyword.'
    }),
    L('s27', 'sql', 2, 'Primary & Foreign keys', 'A `PRIMARY KEY` uniquely identifies each row (NOT NULL + UNIQUE). A `FOREIGN KEY` enforces referential integrity to another table\'s primary key.', {
      k: 'choice', q: 'What does a `FOREIGN KEY` constraint guarantee?', opts: ['Every non-null value must match an existing key in the referenced parent table', 'The column is encrypted', 'The table is sorted alphabetically', 'Rows cannot be selected'], a: 0
    }),
    L('s28', 'sql', 2, 'Safe UPDATE with WHERE', 'Never forget `WHERE` in an `UPDATE` or `DELETE` statement!', {
      k: 'blank', code: 'UPDATE users\nSET active = 0\n___ id = 42;', ans: [['WHERE', 'where']], ci: true, hint: 'Restricts the update to row 42.'
    }),
    L('s29', 'sql', 3, 'B-tree Indexes', '`CREATE INDEX idx_users_email ON users(email)` speeds up `WHERE email = ...` from a full table scan to a logarithmic tree lookup.', {
      k: 'blank', code: 'CREATE ___ idx_logs_ts ON logs(created_at);', ans: [['INDEX', 'index']], ci: true, hint: 'Database structure that speeds up lookups.'
    }),
    L('s30', 'sql', 3, 'EXPLAIN query plans', 'Prefixing a query with `EXPLAIN` shows whether the planner uses an Index Scan or a slow Sequential (Full Table) Scan.', {
      k: 'choice', q: 'Which SQL command shows how the database plans to execute a query (e.g. Index Scan vs Seq Scan)?', opts: ['EXPLAIN', 'DESCRIBE TABLE', 'CHECK', 'TRACE'], a: 0
    }),
    L('s31', 'sql', 3, 'ACID Transactions & ROLLBACK', 'A transaction ensures Atomicity, Consistency, Isolation, and Durability. `ROLLBACK` undoes every change since `BEGIN` if any step fails.', {
      k: 'blank', code: 'BEGIN;\nDELETE FROM temp_jobs;\n___; -- undo the delete!', ans: [['ROLLBACK', 'rollback']], ci: true, hint: 'Cancels the open transaction.'
    }),
    L('s32', 'sql', 3, 'Classic tautology SQLi payload', 'If a login query builds `WHERE user=\'$u\' AND pass=\'$p\'`, entering `admin\' --` comments out the password check!', {
      k: 'choice', q: 'In `SELECT * FROM users WHERE user = \'admin\' --\' AND pass = \'x\'`, what does `--` do?', opts: ['Starts a SQL comment, ignoring the password check completely', 'Subtracts two strings', 'Runs a prepared statement', 'Escapes the single quote'], a: 0
    }),
    L('s33', 'sql', 3, 'UNION-based SQL injection', 'An attacker injects `UNION SELECT username, password FROM users` to append data from other tables onto the page\'s normal query result (requires matching column count).', {
      k: 'choice', q: 'What must match between the original query and an injected `UNION SELECT` for it to succeed?', opts: ['The number of columns (and compatible types)', 'The table name', 'The database version', 'The row count'], a: 0
    }),
    L('s34', 'sql', 3, 'Parameterized queries defeat SQLi', 'Prepared statements compile the SQL structure first and send user values strictly as data parameters — quotes inside the parameter can never alter SQL syntax.', {
      k: 'choice', q: 'What is the #1 defense against SQL injection in every programming language?', opts: ['Parameterized queries (prepared statements)', 'Blocking the word SELECT with a regex', 'Hiding SQL errors only', 'Using GET instead of POST'], a: 0
    }),
    P('sP3', 'sql', 3, 'Project: Fix a vulnerable login query', 'Convert this string-concatenated query into a parameterized query using `?` placeholders.', {
      k: 'blank', code: 'SELECT id, password_hash FROM users WHERE username = ___ LIMIT 1;', ans: [['?']], hint: 'Standard SQL parameter placeholder.'
    }),

    /* ==================== BASH (26 new + 6 existing = 32) ==================== */
    L('b7', 'bash', 1, 'Single vs double quotes', 'Double quotes `"$name"` expand variables; single quotes `\'$name\'` keep every character completely literal.', {
      k: 'predict', code: 'name=Ada\necho \'$name\' "$name"', ans: ['$name Ada'], hint: 'Single quotes stay literal; double quotes expand.'
    }),
    L('b8', 'bash', 1, 'Exit status $?', 'Every command sets `$?`: `0` means success, anything non-zero means an error.', {
      k: 'predict', code: 'true\necho $?', ans: ['0'], hint: 'true always succeeds with exit code 0.'
    }),
    L('b9', 'bash', 1, 'Why quoting "$var" matters', 'Unquoted `$file` splits on spaces (`my file.txt` becomes TWO arguments: `my` and `file.txt`). Always quote `"$file"`.', {
      k: 'fix', code: 'file="my notes.txt"\ncat $file', line: 2, ans: ['cat "$file"'], sp: true, hint: 'Wrap $file in double quotes.'
    }),
    L('b10', 'bash', 1, 'Command substitution $(...)', '`$(cmd)` runs `cmd` and substitutes its stdout right into the surrounding command.', {
      k: 'predict', code: 'n=$(echo hello | wc -c)\n# "hello\\n" is 6 bytes\necho "bytes: $n"', ans: ['bytes: 6'], hint: '5 letters + newline = 6.'
    }),
    L('b11', 'bash', 1, 'Overwrite > vs Append >>', '`>` replaces the file\'s entire contents; `>>` appends to the end of the file.', {
      k: 'blank', code: 'echo "line 2" ___ log.txt', ans: [['>>']], hint: 'Append redirection operator.'
    }),
    L('b12', 'bash', 2, 'Redirecting stderr (2>&1)', 'File descriptor `1` is stdout and `2` is stderr. `2>&1` sends stderr to the same place as stdout.', {
      k: 'choice', q: 'In Bash, what does `cmd > out.log 2>&1` do?', opts: ['Saves both stdout and stderr into out.log', 'Runs cmd twice', 'Discards stdout', 'Appends line numbers'], a: 0
    }),
    L('b13', 'bash', 2, 'Counting unique lines (sort | uniq -c)', '`uniq` only collapses *adjacent* duplicates, so you almost always pipe `sort | uniq -c`!', {
      k: 'blank', code: '___ access.log | uniq -c | sort -nr', ans: [['sort']], hint: 'Must sort lines before uniq can count them.'
    }),
    L('b14', 'bash', 2, 'grep flags (-i, -v, -r)', '`grep -i` ignores case, `-v` inverts (prints non-matching lines), and `-r` searches directories recursively.', {
      k: 'choice', q: 'Which `grep` flag prints lines that do NOT match the pattern?', opts: ['-v', '-i', '-n', '-c'], a: 0
    }),
    L('b15', 'bash', 2, 'Numeric vs string comparisons', 'Inside `[ ]` / `[[ ]]`, use `-eq, -ne, -gt, -lt` for integers and `=, !=` for strings.', {
      k: 'blank', code: 'if [[ "$count" ___ 10 ]]; then\n    echo "high"\nfi', ans: [['-gt', '-ge']], hint: 'Numeric greater-than operator in Bash.'
    }),
    P('bP1', 'bash', 2, 'Project: Check if a file exists', 'Test whether `"$1"` is an existing regular file with `-f`.', {
      k: 'blank', code: 'if [[ ___ "$1" ]]; then\n    echo "found"\nfi', ans: [['-f', '-e']], hint: 'File test flag for a regular file.'
    }),
    L('b16', 'bash', 2, 'Positional arguments ($1, $@, $#)', 'Inside a script or function, `$1` is the first argument, `$#` is the count of arguments, and `"$@"` expands each argument safely.', {
      k: 'predict', code: 'greet() { echo "Hi $1 ($#)"; }\ngreet Ada', ans: ['Hi Ada (1)'], hint: '$1 is Ada, $# is 1.'
    }),
    L('b17', 'bash', 2, 'local variables in functions', 'Variables inside a Bash function are GLOBAL unless marked `local`!', {
      k: 'blank', code: 'work() {\n    ___ tmp="inside"\n    echo "$tmp"\n}', ans: [['local']], hint: 'Keyword confining a variable to the function.'
    }),
    L('b18', 'bash', 2, 'Default values ${var:-default}', '`${PORT:-8080}` evaluates to `$PORT` if set and non-empty, otherwise `8080`.', {
      k: 'predict', code: 'PORT=""\necho "${PORT:-8080}"', ans: ['8080'], hint: 'PORT is empty, so default 8080 is used.'
    }),
    L('b19', 'bash', 2, 'Stripping extensions ${f%.ext}', '`${file%.txt}` strips `.txt` from the end of `$file` without spawning `sed` or `basename`.', {
      k: 'predict', code: 'f="notes.txt"\necho "${f%.txt}.bak"', ans: ['notes.bak'], hint: 'Removes .txt and adds .bak.'
    }),
    L('b20', 'bash', 3, 'Bash arrays', '`arr=(a b c)` creates an indexed array; `"${arr[@]}"` expands all elements and `${#arr[@]}` gives the length.', {
      k: 'predict', code: 'arr=(red green blue)\necho "${#arr[@]}"', ans: ['3'], hint: '3 items in arr.'
    }),
    L('b21', 'bash', 2, 'The shebang line', '`#!/usr/bin/env bash` on line 1 tells the OS kernel which interpreter runs the script when executed directly with `./script.sh`.', {
      k: 'blank', code: '___/usr/bin/env bash\necho "running"', ans: [['#!']], hint: 'Two-character shebang prefix.'
    }),
    L('b22', 'bash', 2, 'Short-circuit && and ||', '`cmd1 && cmd2` runs `cmd2` only if `cmd1` exited 0; `cmd1 || cmd2` runs `cmd2` only if `cmd1` failed.', {
      k: 'predict', code: 'false && echo A || echo B', ans: ['B'], hint: 'false fails, so A is skipped and B runs.'
    }),
    L('b23', 'bash', 3, 'Cleanup with trap', '`trap "rm -f $tmp" EXIT` guarantees cleanup runs even when the script exits early or is interrupted.', {
      k: 'blank', code: '___ \'rm -f "$tmp"\' EXIT', ans: [['trap']], hint: 'Built-in that catches signals and EXIT.'
    }),
    L('b24', 'bash', 3, 'Background jobs & wait', 'Appending `&` runs a command in the background; `wait` pauses until background child jobs finish.', {
      k: 'choice', q: 'What does putting `&` at the end of a command do in Bash?', opts: ['Runs the command asynchronously in the background', 'Pipes stderr to stdout', 'Runs the command as root', 'Cancels the command'], a: 0
    }),
    P('bP2', 'bash', 3, 'Project: Safe script header', 'Enable strict mode so errors, unset variables, and failed pipeline stages stop the script immediately.', {
      k: 'blank', code: 'set -euo ___', ans: [['pipefail']], hint: 'Option that catches errors in the middle of a pipe.'
    }),
    L('b25', 'bash', 3, 'Why set -euo pipefail matters', '`-e` exits on error, `-u` fails on unset variables (catching typos!), and `-o pipefail` fails if ANY command in a pipeline fails.', {
      k: 'choice', q: 'What does `set -u` catch in a Bash script?', opts: ['References to unset (or misspelled) variables', 'Syntax errors only', 'Infinite loops', 'Permission denied'], a: 0
    }),
    L('b26', 'bash', 3, 'Safe temp files with mktemp', 'Hardcoding `/tmp/myscript.tmp` is vulnerable to symlink attacks. Always create unique temp files with `mktemp`.', {
      k: 'blank', code: 'tmp=$(___)\ntrap \'rm -f "$tmp"\' EXIT', ans: [['mktemp']], hint: 'Utility that creates a secure unique temporary file.'
    }),
    L('b27', 'bash', 3, 'Safe filenames: -print0 & xargs -0', 'Filenames can contain spaces or newlines. Separating them with NUL bytes (`find ... -print0 | xargs -0 ...`) handles every legal filename safely.', {
      k: 'blank', code: 'find . -name "*.log" -print0 | xargs ___ rm -f', ans: [['-0']], hint: 'Flag telling xargs to split on NUL bytes.'
    }),
    L('b28', 'bash', 3, 'Never eval untrusted input', 'Running `eval "$input"` executes arbitrary shell commands if `$input` contains `; rm -rf /` or `$(...)`.', {
      k: 'choice', q: 'Why is `eval "$user_input"` a critical vulnerability in shell scripts?', opts: ['Shell metacharacters like ; or $() execute arbitrary commands', 'eval only works in zsh', 'eval slows down pipes', 'eval strips quotes'], a: 0
    }),
    P('bP3', 'bash', 3, 'Project: Incident log IP extractor', 'Extract failed SSH lines, sort, count occurrences, and show the top offenders.', {
      k: 'blank', code: 'grep "Failed password" auth.log | ___ | uniq -c | sort -nr | head -n 10', ans: [['sort']], hint: 'Sort before uniq -c.'
    }),

    /* ==================== POWERSHELL (26 new + 6 existing = 32) ==================== */
    L('ps7', 'powershell', 1, 'Discovering cmdlets with Get-Command', '`Get-Command *Service*` searches every available cmdlet matching a wildcard.', {
      k: 'blank', code: '___ *Process*', ans: [['Get-Command', 'gcm']], ci: true, hint: 'Cmdlet that lists available commands.'
    }),
    L('ps8', 'powershell', 1, 'Inspecting objects with Get-Member', 'Pipe any command into `Get-Member` (`gm`) to see its exact .NET type, properties, and methods.', {
      k: 'blank', code: 'Get-Process | ___', ans: [['Get-Member', 'gm']], ci: true, hint: 'Cmdlet that reveals an object\'s properties and methods.'
    }),
    L('ps9', 'powershell', 1, 'Getting built-in examples', '`Get-Help Get-FileHash -Examples` displays offline usage examples right in the terminal.', {
      k: 'choice', q: 'Which switch on `Get-Help` shows ready-to-run usage examples?', opts: ['-Examples', '-Run', '-Demo', '-Verbose'], a: 0
    }),
    L('ps10', 'powershell', 1, 'PowerShell is case-insensitive', 'Cmdlet names, variable names (`$Name` and `$name`), and `-eq` string comparisons are case-insensitive by default.', {
      k: 'predict', code: '$a = "Admin"\n$a -eq "admin"', ans: ['True'], hint: '-eq ignores case by default.'
    }),
    L('ps11', 'powershell', 1, 'Single vs double quotes', 'Double quotes expand `$var` and subexpressions `$($obj.Prop)`. Single quotes stay 100% literal.', {
      k: 'predict', code: '$x = 5\n\'$x\' + " " + "$x"', ans: ['$x 5'], hint: 'Single quote literal, double quote expanded.'
    }),
    L('ps12', 'powershell', 1, 'Comparison operators (-gt, -lt, -ne)', 'PowerShell uses `-eq`, `-ne`, `-gt`, `-ge`, `-lt`, `-le` so `>` stays reserved for file redirection.', {
      k: 'predict', code: '10 -gt 3', ans: ['True'], hint: '10 is greater than 3.'
    }),
    L('ps13', 'powershell', 2, 'Hashtables (@{})', '`@{ Key = Value }` creates a dictionary/hashtable. Access values with `$h["Key"]` or `$h.Key`.', {
      k: 'predict', code: '$h = @{ Port = 443; Host = "db" }\n$h.Port', ans: ['443'], hint: 'Access the Port key.'
    }),
    L('ps14', 'powershell', 2, 'Wildcards (-like) vs Regex (-match)', '`-like "*.log"` uses simple glob wildcards; `-match "^ERR\\d+"` uses full .NET regular expressions.', {
      k: 'predict', code: '"report.pdf" -like "*.pdf"', ans: ['True'], hint: 'Matches *.pdf.'
    }),
    L('ps15', 'powershell', 2, 'Select-Object projections', '`Select-Object Name, Id` creates slim objects with only those properties; `-First 5` keeps the top 5.', {
      k: 'blank', code: 'Get-Process | ___ -First 3 Name, Id', ans: [['Select-Object', 'select']], ci: true, hint: 'Cmdlet that picks specific properties or counts.'
    }),
    L('ps16', 'powershell', 2, 'Sort-Object & Measure-Object', '`Sort-Object CPU -Descending` orders objects; `Measure-Object -Sum -Average` computes statistics.', {
      k: 'predict', code: '(1, 2, 3, 4 | Measure-Object -Sum).Sum', ans: ['10'], hint: '1 + 2 + 3 + 4.'
    }),
    P('psP1', 'powershell', 2, 'Project: Pipeline filter & count', 'Filter numbers greater than 5 using `Where-Object` and `$_`.', {
      k: 'predict', code: '(2, 8, 4, 9 | Where-Object { $_ -gt 5 }).Count', ans: ['2'], hint: '8 and 9 are greater than 5.'
    }),
    L('ps17', 'powershell', 2, 'ForEach-Object', '`ForEach-Object { ... }` runs a script block for every object flowing down the pipeline (`$_` is the current item).', {
      k: 'predict', code: '(1, 2, 3 | ForEach-Object { $_ * 10 }) -join ","', ans: ['10,20,30'], hint: 'Each item multiplied by 10.'
    }),
    L('ps18', 'powershell', 2, 'Functions & param() blocks', 'PowerShell functions declare typed parameters with `param([string]$Name = "World")`.', {
      k: 'blank', code: 'function Greet {\n    ___([string]$Name = "Ada")\n    "Hi $Name"\n}', ans: [['param']], ci: true, hint: 'Block that defines function parameters.'
    }),
    L('ps19', 'powershell', 2, 'try / catch & -ErrorAction Stop', 'Non-terminating errors skip `catch` unless you pass `-ErrorAction Stop`.', {
      k: 'choice', q: 'Why might a `catch` block NOT trigger when `Get-Item missing.txt` fails?', opts: ['Get-Item emits a non-terminating error unless -ErrorAction Stop is set', 'PowerShell has no try/catch', 'catch only handles syntax errors', 'Get-Item never fails'], a: 0
    }),
    L('ps20', 'powershell', 2, 'Safe dry runs with -WhatIf', 'Adding `-WhatIf` to destructive cmdlets (`Remove-Item`, `Stop-Process`, `Set-Item`) prints what *would* happen without making any change.', {
      k: 'blank', code: 'Remove-Item *.tmp ___', ans: [['-WhatIf']], ci: true, hint: 'Safety switch for dry-run previews.'
    }),
    L('ps21', 'powershell', 2, 'Filesystem: Get-ChildItem & Get-Content', '`Get-ChildItem -Recurse -Filter *.log` lists files; `Get-Content` reads lines into an array.', {
      k: 'blank', code: '___ -Path .\\logs -Filter *.txt -Recurse', ans: [['Get-ChildItem', 'gci', 'dir', 'ls']], ci: true, hint: 'Cmdlet that lists files and folders.'
    }),
    L('ps22', 'powershell', 2, 'Managing Windows services', '`Get-Service`, `Start-Service`, `Stop-Service`, and `Restart-Service` control Windows background services.', {
      k: 'choice', q: 'Which cmdlet lists all Windows services and their Running/Stopped status?', opts: ['Get-Service', 'Get-Process', 'Get-Daemon', 'List-Service'], a: 0
    }),
    L('ps23', 'powershell', 3, 'Querying the Windows Registry', 'PowerShell treats `HKLM:\\` and `HKCU:\\` like drives — use `Get-ItemProperty` to read registry values (such as startup Run keys).', {
      k: 'blank', code: '___ -Path "HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run"', ans: [['Get-ItemProperty', 'gp']], ci: true, hint: 'Cmdlet that reads registry values inside a key.'
    }),
    L('ps24', 'powershell', 3, 'CIM / WMI system inventory', '`Get-CimInstance Win32_OperatingSystem` (the modern replacement for `Get-WmiObject`) queries deep hardware and OS metadata.', {
      k: 'choice', q: 'What is the modern PowerShell replacement for the legacy `Get-WmiObject` cmdlet?', opts: ['Get-CimInstance', 'Get-SysInfo', 'Get-WinObj', 'Get-Hardware'], a: 0
    }),
    P('psP2', 'powershell', 3, 'Project: Export running services to CSV', 'Pipeline running services into `Export-Csv` without the extra `.NET` type header line (`-NoTypeInformation`).', {
      k: 'blank', code: 'Get-Service | Where-Object Status -eq "Running" | Select-Object Name, DisplayName | ___-Csv services.csv -NoTypeInformation', ans: [['Export']], ci: true, hint: 'Verb for writing structured data out to a file.'
    }),
    L('ps25', 'powershell', 3, 'Inspecting network sockets', '`Get-NetTCPConnection -State Listen` shows open TCP ports and their `OwningProcess` PID — like a structured `netstat`.', {
      k: 'blank', code: '___ -State Listen | Select-Object LocalPort, OwningProcess', ans: [['Get-NetTCPConnection']], ci: true, hint: 'Cmdlet that inspects active TCP connections.'
    }),
    L('ps26', 'powershell', 3, 'Hunting Windows Event Logs', '`Get-WinEvent -FilterHashtable @{ LogName="Security"; Id=4625 }` queries failed Windows logins (Event ID 4625) rapidly.', {
      k: 'choice', q: 'Which cmdlet is the modern, fast way to query Windows Event Logs (including Security and PowerShell operational logs)?', opts: ['Get-WinEvent', 'Get-TextLog', 'Read-Event', 'Watch-Syslog'], a: 0
    }),
    L('ps27', 'powershell', 3, 'ExecutionPolicy is NOT a security boundary', 'Anyone can bypass `ExecutionPolicy` with `powershell -ExecutionPolicy Bypass` or pasting code into the console. Real defense uses Script Block Logging (Event 4104), AMSI, and Constrained Language Mode.', {
      k: 'choice', q: 'Which Windows feature logs the full de-obfuscated body of PowerShell scripts as they execute?', opts: ['Script Block Logging (Event ID 4104)', 'ExecutionPolicy', 'Notepad', 'ipconfig'], a: 0
    }),
    P('psP3', 'powershell', 3, 'Project: Verify SHA-256 hash in a script', 'Compare a file\'s computed SHA-256 hash against a known good value.', {
      k: 'blank', code: '(Get-FileHash .\\tool.exe -Algorithm ___).Hash -eq $expected', ans: [['SHA256']], ci: true, hint: 'Standard 256-bit cryptographic hash algorithm.'
    }),

    /* ==================== PHP (24 new + 6 existing = 30) ==================== */
    L('ph7', 'php', 1, 'String concatenation with .', 'PHP joins strings with the dot operator `.` (and appends with `.=`), never `+`.', {
      k: 'predict', code: '$a = "Hi";\n$b = "PHP";\necho $a . ", " . $b;', ans: ['Hi, PHP'], hint: 'Joins the three strings.'
    }),
    L('ph8', 'php', 1, 'Strict typing declaration', '`declare(strict_types=1);` at the top of a file makes PHP reject wrong argument types instead of silently converting `"5"` to `5`.', {
      k: 'blank', code: 'declare(___=1);', ans: [['strict_types']], hint: 'Directive name for strict parameter types.'
    }),
    L('ph9', 'php', 1, 'Associative arrays', 'PHP arrays map keys to values with `=>`: `$user = ["name" => "Ada", "age" => 36];`.', {
      k: 'predict', code: '$u = ["name" => "Ada", "age" => 36];\necho $u["name"];', ans: ['Ada'], hint: 'Looks up the "name" key.'
    }),
    L('ph10', 'php', 2, 'foreach over arrays', '`foreach ($arr as $key => $val)` visits every entry cleanly.', {
      k: 'predict', code: '$sum = 0;\nforeach ([2, 4, 6] as $n) { $sum += $n; }\necho $sum;', ans: ['12'], hint: '2 + 4 + 6.'
    }),
    L('ph11', 'php', 2, 'Null coalescing ?? and PHP 8 match', '`$x ?? "default"` returns `"default"` if `$x` is null or unset. PHP 8 `match` uses strict `===` comparison and returns a value.', {
      k: 'predict', code: '$port = null;\necho $port ?? 8080;', ans: ['8080'], hint: '$port is null.'
    }),
    L('ph12', 'php', 2, 'Typed functions', 'Modern PHP functions declare parameter types and a `: returnType` after the closing parenthesis.', {
      k: 'predict', code: 'function double(int $n): int { return $n * 2; }\necho double(9);', ans: ['18'], hint: '9 * 2.'
    }),
    L('ph13', 'php', 2, 'Arrow functions (fn)', 'PHP 7.4+ arrow functions `fn($x) => $x * 2` automatically capture outer variables by value.', {
      k: 'predict', code: '$k = 3;\n$f = fn($x) => $x * $k;\necho $f(4);', ans: ['12'], hint: '4 * 3.'
    }),
    L('ph14', 'php', 2, 'array_map & array_filter', '`array_filter` keeps elements matching a predicate; `array_map` transforms each element.', {
      k: 'predict', code: '$a = array_filter([1, 2, 3, 4], fn($x) => $x > 2);\necho count($a);', ans: ['2'], hint: '3 and 4 match.'
    }),
    L('ph15', 'php', 2, 'implode and explode', '`explode(",", "a,b,c")` splits a string into an array; `implode("-", $arr)` joins an array back into a string.', {
      k: 'predict', code: 'echo implode("-", explode(",", "a,b,c"));', ans: ['a-b-c'], hint: 'Splits on commas, joins with dashes.'
    }),
    P('phP1', 'php', 2, 'Project: Safe strict comparison check', 'Fix this authentication check so it uses strict equality instead of loose `==`.', {
      k: 'fix', code: 'if ($token == $expected) {\n    echo "ok";\n}', line: 1, ans: ['if ($token === $expected) {'], hint: 'Use === for strict comparison.'
    }),
    L('ph16', 'php', 2, 'Classes & $this->', 'Access object properties and methods with `->` (`$this->name`, NOT `$this->$name`).', {
      k: 'predict', code: 'class Box {\n    public function __construct(public int $v) {}\n    public function get(): int { return $this->v; }\n}\necho (new Box(7))->get();', ans: ['7'], hint: 'Constructor promotion sets $this->v = 7.'
    }),
    L('ph17', 'php', 2, 'Static members (::)', 'Static properties, constants, and methods use the double colon `::` (`ClassName::method()`).', {
      k: 'blank', code: 'class Math { public const PI = 3.14; }\necho Math___PI;', ans: [['::']], hint: 'Scope resolution operator.'
    }),
    L('ph18', 'php', 2, 'Namespaces & Composer', '`namespace App\\Models;` organizes classes cleanly, and Composer\'s `vendor/autoload.php` loads classes automatically via PSR-4.', {
      k: 'choice', q: 'What is the standard dependency manager and autoloader for modern PHP projects?', opts: ['Composer', 'npm', 'Cargo', 'pip'], a: 0
    }),
    L('ph19', 'php', 3, 'Nullsafe operator ?->', 'PHP 8\'s `$user?->profile?->city` returns `null` safely if any intermediate object is `null`.', {
      k: 'blank', code: '$city = $user___->address?->city ?? "Unknown";', ans: [['?']], hint: 'Add ? before -> for nullsafe access.'
    }),
    L('ph20', 'php', 2, 'Superglobals: $_GET and $_POST', 'Query string parameters (`?page=2`) arrive in `$_GET["page"]`; form bodies arrive in `$_POST`. Always treat both as untrusted!', {
      k: 'choice', q: 'Where does PHP place URL query parameters from `/search.php?q=cyber`?', opts: ['$_GET["q"]', '$_POST["q"]', '$_ENV["q"]', '$_COOKIE["q"]'], a: 0
    }),
    L('ph21', 'php', 2, 'JSON APIs in PHP', '`json_encode($data)` converts a PHP array to JSON text; `json_decode($json, true)` parses JSON back into an associative array.', {
      k: 'predict', code: '$d = json_decode(\'{"ok":true,"n":5}\', true);\necho $d["n"];', ans: ['5'], hint: 'Reads key "n".'
    }),
    L('ph22', 'php', 2, 'Sessions', '`session_start()` initializes `$_SESSION` to persist user login state across HTTP requests.', {
      k: 'blank', code: '___();\n$_SESSION["user_id"] = 42;', ans: [['session_start']], hint: 'Function that starts or resumes a PHP session.'
    }),
    L('ph23', 'php', 3, 'PDO prepared statements', 'PDO separates SQL structure from data: `$stmt = $pdo->prepare(...)` followed by `$stmt->execute([$val])`.', {
      k: 'blank', code: '$stmt = $pdo->___("SELECT * FROM users WHERE id = ?");\n$stmt->execute([$id]);', ans: [['prepare']], hint: 'PDO method that compiles a parameterized query.'
    }),
    P('phP2', 'php', 3, 'Project: Safe JSON response endpoint', 'Encode an associative array as JSON after setting the `Content-Type` header.', {
      k: 'blank', code: 'header("Content-Type: application/json");\necho ___(\'status\' => \'ok\');', ans: [['json_encode']], hint: 'Fix: wait — json_encode takes an array!'
    }),
    L('ph24', 'php', 3, 'Password hashing', '`password_hash($pw, PASSWORD_DEFAULT)` salts and hashes passwords with bcrypt/Argon2; verify with `password_verify($pw, $hash)`.', {
      k: 'blank', code: 'if (___($inputPassword, $storedHash)) {\n    echo "logged in";\n}', ans: [['password_verify']], hint: 'Built-in constant-time password verification function.'
    }),
    L('ph25', 'php', 3, 'Local File Inclusion (LFI)', 'Writing `include $_GET["page"] . ".php";` lets attackers supply `../../etc/passwd` or PHP wrappers to read files or execute code. Always whitelist allowed page names!', {
      k: 'choice', q: 'Why is `include $_GET["page"] . ".php";` a severe vulnerability?', opts: ['Attackers can use path traversal (../) to include arbitrary local files (LFI)', 'include only works in HTML', '$_GET is read-only', 'It causes a syntax error'], a: 0
    }),
    L('ph26', 'php', 3, 'CSRF protection', 'Cross-Site Request Forgery tricks a logged-in browser into submitting a state-changing request. Defend with unpredictable per-session CSRF tokens checked with `hash_equals()`.', {
      k: 'choice', q: 'Why should you compare CSRF tokens with `hash_equals($a, $b)` instead of `===`?', opts: ['hash_equals runs in constant time, preventing timing side-channel attacks', '=== does not work on strings', 'hash_equals hashes the token twice', '=== ignores uppercase'], a: 0
    }),
    P('phP3', 'php', 3, 'Project: Escape untrusted HTML output', 'Prevent Cross-Site Scripting (XSS) by encoding special HTML characters with `htmlspecialchars`.', {
      k: 'blank', code: 'echo ___($userComment, ENT_QUOTES, "UTF-8");', ans: [['htmlspecialchars']], hint: 'PHP function that escapes <, >, &, and quotes.'
    }),

    /* ==================== RUBY (24 new + 6 existing = 30) ==================== */
    L('rb7', 'ruby', 1, 'String interpolation', 'Double-quoted strings evaluate any Ruby expression inside `#{...}`.', {
      k: 'predict', code: 'x = 6\nputs "Result: #{x * 7}"', ans: ['Result: 42'], hint: '6 * 7 = 42.'
    }),
    L('rb8', 'ruby', 1, 'Predicate methods (?)', 'Methods ending in `?` return `true` or `false` (`empty?`, `even?`, `include?`).', {
      k: 'predict', code: 'puts [1, 2, 3].include?(2)', ans: ['true'], hint: '2 is in the array.'
    }),
    L('rb9', 'ruby', 1, 'Bang methods (!)', '`s.upcase` returns a new string; `s.upcase!` mutates `s` in place.', {
      k: 'predict', code: 's = "ruby"\ns.upcase!\nputs s', ans: ['RUBY'], hint: 'upcase! modifies s directly.'
    }),
    L('rb10', 'ruby', 1, 'Truthiness in Ruby', 'ONLY `false` and `nil` are falsy in Ruby. `0` and `""` are truthy!', {
      k: 'predict', code: 'puts 0 ? "yes" : "no"', ans: ['yes'], hint: '0 is truthy in Ruby!'
    }),
    L('rb11', 'ruby', 1, 'unless statement', '`unless cond` is the readable opposite of `if !cond`.', {
      k: 'predict', code: 'locked = false\nputs "open" unless locked', ans: ['open'], hint: 'locked is false, so unless runs.'
    }),
    L('rb12', 'ruby', 2, 'Ranges (.. vs ...)', '`1..4` includes 4 (1, 2, 3, 4); `1...4` excludes 4 (1, 2, 3).', {
      k: 'predict', code: 'puts (1...4).to_a.join("-")', ans: ['1-2-3'], hint: 'Three dots exclude 4.'
    }),
    L('rb13', 'ruby', 2, 'Symbols vs Strings', '`:ok` is an immutable, interned Symbol — two `:ok` symbols share the exact same object ID in memory.', {
      k: 'choice', q: 'Why are Ruby `:symbols` preferred over strings as hash keys?', opts: ['Symbols are immutable and interned once in memory, making lookup faster', 'Strings cannot be hash keys', 'Symbols are encrypted', 'Symbols hold numbers only'], a: 0
    }),
    L('rb14', 'ruby', 2, 'select and reject', '`select` keeps items where the block is truthy; `reject` removes them.', {
      k: 'predict', code: 'puts [1, 2, 3, 4, 5].select(&:odd?).join(",")', ans: ['1,3,5'], hint: 'Odd numbers in the array.'
    }),
    L('rb15', 'ruby', 2, 'tally for counting', 'Ruby 2.7+ `Enumerable#tally` counts how many times each element appears and returns a Hash.', {
      k: 'predict', code: 'puts %w[a b a a].tally["a"]', ans: ['3'], hint: '"a" appears 3 times.'
    }),
    P('rbP1', 'ruby', 2, 'Project: Enumerable pipeline', 'Square only the even numbers in `[1, 2, 3, 4]` and sum them.', {
      k: 'predict', code: 'puts [1, 2, 3, 4].select(&:even?).map { |n| n * n }.sum', ans: ['20'], hint: '2^2 + 4^2 = 4 + 16.'
    }),
    L('rb16', 'ruby', 2, 'Implicit return', 'Ruby methods return the value of their last expression automatically — no `return` keyword required.', {
      k: 'predict', code: 'def triple(n)\n  n * 3\nend\nputs triple(8)', ans: ['24'], hint: '8 * 3.'
    }),
    L('rb17', 'ruby', 2, 'Safe navigation (&.)', '`user&.name` returns `nil` instead of raising `NoMethodError` if `user` is `nil`.', {
      k: 'predict', code: 's = nil\nputs s&.upcase || "empty"', ans: ['empty'], hint: 's&.upcase is nil, so || gives "empty".'
    }),
    L('rb18', 'ruby', 3, 'Stabby lambdas (->)', '`f = ->(x) { x + 1 }` creates a callable lambda invoked with `f.call(5)` (or `f.(5)`).', {
      k: 'predict', code: 'inc = ->(x) { x + 1 }\nputs inc.call(9)', ans: ['10'], hint: '9 + 1.'
    }),
    L('rb19', 'ruby', 2, 'Classes & initialize', '`initialize` is Ruby\'s constructor, invoked when you call `MyClass.new(...)`.', {
      k: 'blank', code: 'class Pet\n  def ___(name)\n    @name = name\n  end\nend', ans: [['initialize']], hint: 'Ruby\'s constructor method name.'
    }),
    L('rb20', 'ruby', 2, 'attr_accessor', '`attr_reader :name` generates a getter; `attr_accessor :name` generates both getter and setter for `@name`.', {
      k: 'predict', code: 'class Box\n  attr_accessor :v\nend\nb = Box.new\nb.v = 11\nputs b.v', ans: ['11'], hint: 'Getter returns 11.'
    }),
    L('rb21', 'ruby', 2, 'Modules & Mixins (include)', 'Ruby has single inheritance (`class Dog < Animal`), plus `include MyModule` to mix shared methods into any class.', {
      k: 'blank', code: 'module Loud\n  def shout = "HEY!"\nend\nclass Bot\n  ___ Loud\nend', ans: [['include']], hint: 'Keyword that mixes a module into a class.'
    }),
    L('rb22', 'ruby', 3, 'Keyword arguments', '`def connect(host:, port: 443)` makes calls self-documenting and catches missing required args.', {
      k: 'predict', code: 'def url(host:, port: 443)\n  "#{host}:#{port}"\nend\nputs url(host: "api")', ans: ['api:443'], hint: 'port defaults to 443.'
    }),
    P('rbP2', 'ruby', 3, 'Project: Custom class with mixin', 'Predict the output when `User` includes `Greetable`.', {
      k: 'predict', code: 'module Greetable\n  def hi = "Hi, #{name}"\nend\nclass User\n  include Greetable\n  attr_reader :name\n  def initialize(n) = @name = n\nend\nputs User.new("Ada").hi', ans: ['Hi, Ada'], hint: 'Greetable#hi calls User#name.'
    }),
    L('rb23', 'ruby', 2, 'Exceptions: begin / rescue / ensure', '`rescue` catches exceptions (like `catch`/`except`), and `ensure` always runs (like `finally`).', {
      k: 'blank', code: 'begin\n  1 / 0\n___ ZeroDivisionError\n  puts "nope"\nend', ans: [['rescue']], hint: 'Ruby\'s keyword for catching an exception.'
    }),
    L('rb24', 'ruby', 3, 'Dynamic dispatch with public_send', '`obj.public_send(:upcase)` invokes a public method by symbol name — safer than `send` because it respects `private` methods.', {
      k: 'predict', code: 'puts "ruby".public_send(:reverse)', ans: ['ybur'], hint: 'Calls "ruby".reverse.'
    }),
    L('rb25', 'ruby', 3, 'Metaprogramming: define_method', '`define_method` lets a class generate methods dynamically at runtime — the secret behind Rails\' clean DSLs.', {
      k: 'choice', q: 'Which Ruby method dynamically defines a new method on a class at runtime?', opts: ['define_method', 'make_def', 'create_func', 'add_proc'], a: 0
    }),
    L('rb26', 'ruby', 3, 'Ruby on Rails MVC', 'Rails splits web apps into Models (ActiveRecord DB), Views (templates), and Controllers (request routing), guided by Convention over Configuration.', {
      k: 'choice', q: 'In Ruby on Rails MVC, which layer talks to the database via ActiveRecord?', opts: ['Model', 'View', 'Router', 'Asset pipeline'], a: 0
    }),
    P('rbP3', 'ruby', 3, 'Project: Frequency hash with each_with_object', 'Count letters in `"aba"` using `each_with_object(Hash.new(0))`.', {
      k: 'predict', code: 'h = "aba".chars.each_with_object(Hash.new(0)) { |c, acc| acc[c] += 1 }\nputs "#{h["a"]} #{h["b"]}"', ans: ['2 1'], hint: '2 a\'s and 1 b.'
    }),

    /* ==================== LUA (24 new + 6 existing = 30) ==================== */
    L('lu7', 'lua', 1, 'Always use local', 'Variables without `local` become global in `_G`. Use `local x = 10` for clean, fast, scoped variables.', {
      k: 'blank', code: '___ score = 100\nprint(score)', ans: [['local']], hint: 'Keyword for lexically scoped variables.'
    }),
    L('lu8', 'lua', 1, 'nil means absence', 'Uninitialized variables and missing table keys evaluate to `nil`. Setting `t.key = nil` deletes that key from the table.', {
      k: 'predict', code: 'local t = { a = 1 }\nprint(t.b)', ans: ['nil'], hint: 'Missing table key is nil.'
    }),
    L('lu9', 'lua', 1, 'Integer division // (Lua 5.3+)', '`7 / 2` is `3.5`; `7 // 2` is floor integer division `3`.', {
      k: 'predict', code: 'print(7 // 2)', ans: ['3'], hint: 'Floor division drops the remainder.'
    }),
    L('lu10', 'lua', 1, 'if / elseif / then / end', 'Lua blocks use `then ... end` (no braces!), and `elseif` is one word.', {
      k: 'blank', code: 'if x > 10 ___\n    print("big")\nend', ans: [['then']], hint: 'Keyword after an if condition in Lua.'
    }),
    L('lu11', 'lua', 1, 'Numeric for loops', '`for i = 1, 4 do ... end` counts 1, 2, 3, 4 (inclusive!). An optional third number sets the step.', {
      k: 'predict', code: 'local s = 0\nfor i = 1, 4 do s = s + i end\nprint(s)', ans: ['10'], hint: '1 + 2 + 3 + 4.'
    }),
    L('lu12', 'lua', 2, 'Default values with or', 'Because `nil` and `false` are falsy, `local port = cfg.port or 80` picks `80` when `cfg.port` is `nil`.', {
      k: 'predict', code: 'local name = nil\nprint(name or "Guest")', ans: ['Guest'], hint: 'nil or "Guest" evaluates to "Guest".'
    }),
    L('lu13', 'lua', 2, 'Tables as dictionaries', '`local u = { name = "Ada", age = 36 }` supports both `u.name` and `u["name"]`.', {
      k: 'predict', code: 'local u = { name = "Ada", age = 36 }\nprint(u.name .. ":" .. u["age"])', ans: ['Ada:36'], hint: 'Joins name and age with a colon.'
    }),
    L('lu14', 'lua', 2, 'ipairs vs pairs', '`ipairs(t)` iterates sequential integer keys `1, 2, 3...` in order; `pairs(t)` iterates EVERY key-value pair in the table.', {
      k: 'choice', q: 'Which iterator visits sequential array indices `1, 2, 3...` in guaranteed order?', opts: ['ipairs(t)', 'pairs(t)', 'next(t)', 'keys(t)'], a: 0
    }),
    P('luP1', 'lua', 2, 'Project: Table sum with #', 'Sum all elements in a 1-based Lua array using `#nums`.', {
      k: 'predict', code: 'local nums = { 5, 10, 15 }\nlocal s = 0\nfor i = 1, #nums do s = s + nums[i] end\nprint(s)', ans: ['30'], hint: '5 + 10 + 15.'
    }),
    L('lu15', 'lua', 2, 'Multiple return values', 'Lua functions can return several values at once: `local a, b = swap(1, 2)`.', {
      k: 'predict', code: 'local function pair() return 4, 9 end\nlocal a, b = pair()\nprint(a + b)', ans: ['13'], hint: '4 + 9.'
    }),
    L('lu16', 'lua', 2, 'Closures', 'Functions in Lua are first-class values that capture enclosing `local` variables.', {
      k: 'predict', code: 'local function makeAdder(k)\n    return function(x) return x + k end\nend\nlocal add5 = makeAdder(5)\nprint(add5(7))', ans: ['12'], hint: '7 + 5.'
    }),
    L('lu17', 'lua', 2, 'Protected calls with pcall', '`local ok, result = pcall(fn, arg)` calls `fn(arg)` safely: `ok` is `false` and `result` is the error message if `fn` throws.', {
      k: 'blank', code: 'local ok, err = ___(function() error("boom") end)\nprint(ok)', ans: [['pcall']], hint: 'Protected call built-in.'
    }),
    L('lu18', 'lua', 2, 'Variadic functions (...)', '`...` collects any number of arguments; `{...}` packs them into a table.', {
      k: 'predict', code: 'local function count(...) return #{...} end\nprint(count("a", "b", "c"))', ans: ['3'], hint: '3 arguments passed.'
    }),
    L('lu19', 'lua', 2, 'Metatables & __index', 'Setting `mt.__index = defaults` makes Lua look up missing keys in `defaults` automatically.', {
      k: 'predict', code: 'local defaults = { port = 443 }\nlocal cfg = setmetatable({}, { __index = defaults })\nprint(cfg.port)', ans: ['443'], hint: 'cfg has no port, so __index finds defaults.port.'
    }),
    L('lu20', 'lua', 3, 'Method syntax (:) and self', '`function Obj:inc()` is syntactic sugar for `function Obj.inc(self)`, and `o:inc()` passes `o` as `self`.', {
      k: 'predict', code: 'local c = { n = 10 }\nfunction c:add(k) self.n = self.n + k end\nc:add(5)\nprint(c.n)', ans: ['15'], hint: '10 + 5.'
    }),
    L('lu21', 'lua', 3, 'Operator overloading (__add)', 'Defining `__add` in a metatable lets you add custom objects with `+`!', {
      k: 'blank', code: 'local mt = {\n    ___ = function(a, b) return { x = a.x + b.x } end\n}', ans: [['__add']], hint: 'Metamethod name for the + operator.'
    }),
    L('lu22', 'lua', 3, 'Custom printing (__tostring)', 'Defining `__tostring` in a metatable controls what `tostring(obj)` and `print(obj)` display.', {
      k: 'choice', q: 'Which metamethod controls how `print(obj)` formats a custom Lua table?', opts: ['__tostring', '__print', '__str', '__repr'], a: 0
    }),
    P('luP2', 'lua', 3, 'Project: Prototype OOP class', 'Wire up `Player.__index = Player` so instances inherit `Player` methods.', {
      k: 'blank', code: 'local Player = {}\nPlayer.___ = Player\nfunction Player.new(hp)\n    return setmetatable({ hp = hp }, Player)\nend', ans: [['__index']], hint: 'Metamethod that enables prototype inheritance.'
    }),
    L('lu23', 'lua', 3, 'Coroutines (create, resume, yield)', 'Coroutines pause with `coroutine.yield(...)` and continue where they left off on the next `coroutine.resume(co)`.', {
      k: 'predict', code: 'local co = coroutine.create(function()\n    coroutine.yield(10)\n    return 20\nend)\nlocal _, a = coroutine.resume(co)\nlocal _, b = coroutine.resume(co)\nprint(a + b)', ans: ['30'], hint: '10 + 20.'
    }),
    L('lu24', 'lua', 2, 'Lua modules & require', 'A Lua module is simply a `.lua` file that creates a `local M = {}` table, attaches functions, and ends with `return M`.', {
      k: 'blank', code: 'local mathx = ___("mathx")', ans: [['require']], hint: 'Built-in function that loads a module.'
    }),
    L('lu25', 'lua', 3, 'String patterns (not PCRE)', 'Lua uses its own tiny, super-fast pattern engine where `%d` matches a digit, `%a` a letter, and `%s` whitespace (using `%` instead of `\\`).', {
      k: 'predict', code: 'print(string.match("port 443", "%d+"))', ans: ['443'], hint: '%d+ matches one or more digits.'
    }),
    L('lu26', 'lua', 3, 'Embedding Lua in C / Games / Neovim', 'Lua\'s C API communicates via a virtual stack, and LuaJIT compiles Lua to native machine code — which is why Neovim, Redis, Nginx (OpenResty), and game engines embed it.', {
      k: 'choice', q: 'How does the Lua C API exchange values between C code and Lua scripts?', opts: ['Through a virtual LIFO stack', 'Through JSON files on disk', 'Through HTTP sockets', 'Through XML'], a: 0
    }),
    P('luP3', 'lua', 3, 'Project: Safe error wrapper', 'Use `pcall` to catch a division helper error and fall back cleanly.', {
      k: 'predict', code: 'local ok, val = pcall(function() return 21 * 2 end)\nprint(ok and val or 0)', ans: ['42'], hint: 'pcall succeeds with ok=true, val=42.'
    }),

    /* ==================== SCRATCH (21 new + 4 existing = 25) ==================== */
    L('scr5', 'scratch', 1, 'The 2D Stage coordinate system', 'The center of the Scratch stage is `x: 0, y: 0`. Right is positive `x`, up is positive `y`.', {
      k: 'choice', q: 'Where on the Scratch stage is `(x: 0, y: 0)`?', opts: ['The exact center of the screen', 'The top-left corner', 'The bottom-left corner', 'Off screen'], a: 0
    }),
    L('scr6', 'scratch', 1, 'Order of blocks matters', 'Blocks run strictly from top to bottom. Moving 50 steps and THEN turning 90 degrees lands in a different spot than turning first!', {
      k: 'predict', q: 'What are the two lines the cat says, in order?', code: 'when flag clicked\nsay First for 1\nsay Second for 1', ans: ['First\nSecond'], hint: 'Top to bottom.'
    }),
    L('scr7', 'scratch', 1, 'go to x y resets position', 'Putting `go to x: 0 y: 0` right under `when flag clicked` ensures your sprite always starts in the same place every time you replay.', {
      k: 'blank', code: 'when flag clicked\n___ to x: 0 y: 0\nsay Ready! for 1', ans: [['go']], hint: 'Motion block that jumps to coordinates.'
    }),
    L('scr8', 'scratch', 1, 'Pen up and pen down', '`pen down` makes the cat leave a trail as it moves; `pen up` lifts the pen so it can move without drawing.', {
      k: 'blank', code: 'when flag clicked\npen ___\nmove 80 steps', ans: [['down']], hint: 'Put the pen on the paper.'
    }),
    L('scr9', 'scratch', 2, 'Drawing a triangle', 'To complete a closed regular polygon, all turns must add up to 360 degrees. A 3-sided triangle turns `360 / 3 = 120` degrees at each corner.', {
      k: 'predict', q: 'How many degrees must the cat turn at each corner of an equilateral triangle (360 / 3)?', code: 'when flag clicked\npen down\nrepeat 3\n  move 60 steps\n  turn ? degrees', ans: ['120'], hint: '360 divided by 3.'
    }),
    L('scr10', 'scratch', 2, 'Nested loops for patterns', 'Putting a `repeat` inside another `repeat` multiplies the total steps — e.g. 6 squares rotated by 60 degrees make a geometric flower!', {
      k: 'predict', q: 'How many total times does `move 10 steps` run?', code: 'when flag clicked\nrepeat 3\n  repeat 4\n    move 10 steps', ans: ['12'], hint: '3 * 4.'
    }),
    P('scrP1', 'scratch', 2, 'Project: Draw a hexagon', 'Complete the repeat count for a 6-sided hexagon turning 60 degrees each side (`360 / 60`).', {
      k: 'blank', code: 'when flag clicked\npen down\nrepeat ___\n  move 40 steps\n  turn 60 degrees', ans: [['6']], hint: '360 / 60 = 6 sides.'
    }),
    L('scr11', 'scratch', 2, 'Multiple hats run in parallel', 'You can put `when key right arrow pressed` and `when key left arrow pressed` in the same sprite — each hat responds independently.', {
      k: 'choice', q: 'What happens if a sprite has TWO `when flag clicked` hats?', opts: ['Both scripts start running at the same time when the flag is clicked', 'Scratch deletes the second one', 'Only the top one runs', 'It causes a syntax error'], a: 0
    }),
    L('scr12', 'scratch', 2, 'Conditionals (if / then / else)', '`if <condition> then` runs the blocks inside only when the condition is true; `else` runs when it is false.', {
      k: 'predict', q: 'What does the cat say when score is 12?', code: 'set score to 12\nif score > 10 then\n  say You win!\nelse\n  say Keep going!', ans: ['You win!'], hint: '12 > 10 is true.'
    }),
    L('scr13', 'scratch', 2, 'forever + if for continuous checks', 'Wrap `if` inside `forever` so the game checks for collisions or score changes on every frame, not just at startup.', {
      k: 'choice', q: 'Why does `when flag clicked -> if touching edge then say Hit!` almost never trigger?', opts: ['Without a forever loop, it only checks once on the very first frame', 'if blocks cannot check edges', 'say blocks stop loops', 'Edges do not exist'], a: 0
    }),
    L('scr14', 'scratch', 2, 'Broadcast messages', '`broadcast start` sends a named event to EVERY sprite in the project so they can coordinate scene changes or attacks.', {
      k: 'blank', code: 'when flag clicked\n___ game_start', ans: [['broadcast']], hint: 'Event block that sends a message to all sprites.'
    }),
    L('scr15', 'scratch', 2, 'set vs change variable', '`set score to 5` replaces the value with 5. `change score by 5` ADDS 5 to whatever score already is.', {
      k: 'predict', q: 'What is `score` at the end?', code: 'set score to 10\nchange score by 5\nchange score by -3', ans: ['12'], hint: '10 + 5 - 3.'
    }),
    L('scr16', 'scratch', 2, 'Random numbers', '`pick random 1 to 6` acts like rolling a die — essential for unpredictable enemy spawns and loot.', {
      k: 'choice', q: 'Which block simulates rolling a standard 6-sided die in Scratch?', opts: ['pick random 1 to 6', 'repeat 6', 'change die by 6', 'move 6 steps'], a: 0
    }),
    L('scr17', 'scratch', 2, 'Joining text with variables', '`join "Score: " score` combines a label with a live variable for HUD speech bubbles.', {
      k: 'predict', q: 'What does the cat say?', code: 'set pts to 25\nsay join "Pts: " pts', ans: ['Pts: 25'], hint: 'Joins "Pts: " and 25.'
    }),
    L('scr18', 'scratch', 3, 'Clones for dynamic enemies', '`create clone of myself` spawns a copy that runs its own `when I start as a clone` script — delete it when done with `delete this clone` (Scratch caps clones at 300).', {
      k: 'choice', q: 'Why should a bullet clone run `delete this clone` after hitting the edge?', opts: ['To avoid hitting Scratch\'s 300-clone limit and slowing down the game', 'To delete the main sprite', 'To reset the score', 'Clones cannot move otherwise'], a: 0
    }),
    P('scrP2', 'scratch', 2, 'Project: Coin collector counter', 'Trace the score after collecting 4 coins worth 10 points each.', {
      k: 'predict', q: 'What is `score` after this script finishes?', code: 'set score to 0\nrepeat 4\n  change score by 10', ans: ['40'], hint: '4 * 10.'
    }),
    L('scr19', 'scratch', 3, 'Custom blocks (My Blocks)', 'Defining a custom block (like `draw square (size)`) lets you reuse a complex sequence of blocks with different inputs — the exact same idea as functions in Python or JS!', {
      k: 'choice', q: 'What is a Scratch "My Block" equivalent to in text languages like Python and JavaScript?', opts: ['A function / procedure', 'A comment', 'A global variable', 'A file'], a: 0
    }),
    L('scr20', 'scratch', 3, 'broadcast and wait', '`broadcast msg and wait` pauses the sender until every `when I receive msg` script has finished — perfect for cutscenes and level transitions.', {
      k: 'choice', q: 'How does `broadcast intro and wait` differ from plain `broadcast intro`?', opts: ['It pauses the sending script until all receivers finish running', 'It waits 10 seconds before sending', 'It only sends to one sprite', 'It stops all other scripts'], a: 0
    }),
    L('scr21', 'scratch', 3, 'Gravity & velocity physics', 'Smooth jumping uses a `y_vel` variable: each frame, change `y` by `y_vel` and change `y_vel` by `-1` (gravity).', {
      k: 'predict', q: 'If `y_vel` starts at 5 and changes by -1 each frame, what is `y_vel` after 3 frames?', code: 'set y_vel to 5\nrepeat 3\n  change y_vel by -1', ans: ['2'], hint: '5 - 3.'
    }),
    L('scr22', 'scratch', 3, 'Debugging with say & step-by-step', 'When a game behaves strangely, display variable monitors on stage or temporarily add `say` blocks to inspect values as they change.', {
      k: 'choice', q: 'What is the fastest way to watch a variable\'s live value while your Scratch game runs?', opts: ['Check the variable\'s checkbox so its live monitor shows on the stage', 'Restart the computer', 'Delete all hats', 'Turn off the pen'], a: 0
    }),
    P('scrP3', 'scratch', 3, 'Project: Game-over state check', 'Trace what happens when the player starts with 3 lives and takes 3 hits.', {
      k: 'predict', q: 'What does the cat say at the end?', code: 'set lives to 3\nrepeat 3\n  change lives by -1\nif lives = 0 then\n  say Game Over!', ans: ['Game Over!'], hint: '3 - 3 = 0, so the if runs.'
    }),
    L('ph27', 'php', 2, 'Interfaces & Traits', 'PHP supports single class inheritance plus `trait`s for horizontal code reuse via `use TraitName;` inside a class.', {
      k: 'blank', code: 'class Service {\n    ___ LoggerTrait;\n}', ans: [['use']], hint: 'Keyword that includes a trait inside a PHP class.'
    }),
    L('rb27', 'ruby', 2, 'Case / when expressions', 'Ruby\'s `case` uses `===` under the hood, so `when` can match ranges (`1..10`), regexes, and classes directly.', {
      k: 'predict', code: 'n = 7\nputs case n\nwhen 1..5 then "low"\nwhen 6..10 then "mid"\nelse "high"\nend', ans: ['mid'], hint: '7 is in 6..10.'
    }),
    L('lu27', 'lua', 2, 'Tail call optimization', 'When a Lua function ends with `return f(x)`, Lua reuses the current stack frame (proper tail call), enabling infinite state machines with $O(1)$ stack!', {
      k: 'choice', q: 'Which return statement qualifies as a proper tail call in Lua?', opts: ['return f(x)', 'return f(x) + 1', 'return 1, f(x)', 'local r = f(x); return r'], a: 0
    }),
    L('scr23', 'scratch', 2, 'Scratch Lists (1-based arrays)', 'A Scratch List stores an ordered collection of items (like an inventory or leaderboard), indexed starting at 1.', {
      k: 'predict', q: 'What does `item 2 of bag` return?', code: 'delete all of bag\nadd "map" to bag\nadd "key" to bag\nsay item 2 of bag', ans: ['key'], hint: 'Item 1 is map, item 2 is key.'
    }),
    L('scr24', 'scratch', 2, 'List length & contains', '`length of list` counts items; `list contains "key"?` checks membership in one block.', {
      k: 'predict', q: 'What is `length of scores`?', code: 'delete all of scores\nadd 10 to scores\nadd 20 to scores\nadd 30 to scores', ans: ['3'], hint: '3 items were added.'
    }),
    L('scr25', 'scratch', 2, 'Sound: play vs play until done', '`start sound` plays asynchronously while the next blocks keep running; `play sound until done` pauses the script until the sound finishes.', {
      k: 'choice', q: 'Why should background music in a `forever` loop use `play sound until done` instead of `start sound`?', opts: ['start sound restarts the song 30 times a second, making static noise', 'play sound until done is louder', 'start sound only works once', 'forever blocks mute sound'], a: 0
    }),
    L('scr26', 'scratch', 3, 'Local vs global variables (For this sprite only)', 'Making a variable "For this sprite only" gives every clone its own private copy (e.g. each enemy\'s own HP)!', {
      k: 'choice', q: 'How do you give each enemy clone its own independent `hp` variable in Scratch?', opts: ['Create `hp` with "For this sprite only" selected', 'Create `hp` for all sprites', 'Use a broadcast', 'Put hp in the backdrop'], a: 0
    }),
    L('scr27', 'scratch', 3, 'Run without screen refresh', 'Checking "Run without screen refresh" on a custom block executes its entire loop in a single frame — essential for instant pen drawing and raycasters!', {
      k: 'choice', q: 'What does "Run without screen refresh" do on a Scratch custom block?', opts: ['Runs the entire block atomically inside one frame for ultra-fast drawing/math', 'Hides the stage completely', 'Disables keyboard input', 'Saves the project'], a: 0
    })
  ];

  // Fix phP2 valid PHP array syntax inside json_encode
  const php2 = lessons.find(x => x.id === 'phP2');
  if (php2) php2.ex.code = 'header("Content-Type: application/json");\necho ___(["status" => "ok"]);';

  const PACK = { meta, units, lessons };
  if (typeof globalThis !== 'undefined') {
    (globalThis._CL_PACKS = globalThis._CL_PACKS || []).push(PACK);
    if (typeof CodeLessons !== 'undefined' && CodeLessons.registerPack) CodeLessons.registerPack(PACK);
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = PACK;
})();
