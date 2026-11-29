// College-course pack: Shell, Text & Classic Scripting Track
// Languages: Perl, AWK, sed, Fish, Windows Batch, VBScript, JScript, BASIC
// Every course progresses from Beginner (1) -> Intermediate (2) -> Advanced (3) with unit lecture guides,
// syntax cheat sheets, mini projects, boss challenges, and free/open-source textbook references.
(() => {
  const L = (id, lang, lv, t, teach, ex, extra) => Object.assign({ id, lang, lv, t, teach, ex }, extra || {});
  const P = (id, lang, lv, t, teach, ex, extra) => Object.assign(L(id, lang, lv, t, teach, ex, extra), { proj: 1 });

  const meta = {
    perl: {
      code: 'CS 215',
      track: 'Shell, Text & Classic Scripting',
      hours: '25–35 hrs',
      prereq: 'Basic programming or shell scripting helpful',
      summary: 'A complete course in Perl 5: sigils and context sensitivity, world-class regular expressions, references and nested data structures, system one-liners, CPAN modules, blessed OOP, and taint-mode security.',
      outcomes: [
        'Write strict, warning-clean Perl 5 using scalars, arrays, hashes, and lexical scoping',
        'Reason fluently about scalar vs. list context and default variables ($_ and @_)',
        'Build sophisticated text parsers with Perl regexes, captures, lookarounds, and s///e',
        'Construct nested data structures using references, anonymous containers, and dereferencing',
        'Automate Unix administration with one-liners, filehandles, modules, and taint mode (-T)'
      ],
      resources: [
        { name: 'Modern Perl (chromatic)', kind: 'Free Open-Source Book', url: 'https://modernperlbooks.com/books/modern_perl_2016/' },
        { name: 'Perldoc Official Documentation', kind: 'Official Reference & Tutorials', url: 'https://perldoc.perl.org/' },
        { name: 'Perl Maven Tutorial', kind: 'Free Online Guide', url: 'https://perlmaven.com/perl-tutorial' },
        { name: 'perlre — Perl Regular Expressions', kind: 'Official Regex Spec', url: 'https://perldoc.perl.org/perlre' }
      ]
    },
    awk: {
      code: 'CS 216',
      track: 'Shell, Text & Classic Scripting',
      hours: '20–28 hrs',
      prereq: 'Basic Unix command-line familiarity',
      summary: 'A college-level course in AWK (POSIX & GNU awk): record/field processing, pattern-action pipelines, associative arrays for OLAP-style aggregation, user functions, multi-file joins, and high-speed log forensics.',
      outcomes: [
        'Process structured text streams using FS, OFS, RS, ORS, NR, FNR, and NF',
        'Filter and transform data with regex patterns, range patterns, and BEGIN/END blocks',
        'Compute histograms, sums, averages, and deduplication with associative arrays',
        'Write modular AWK scripts with formatted printf output and user-defined functions',
        'Perform multi-file relational joins and real-time security log analysis in pipelines'
      ],
      resources: [
        { name: 'The GNU Awk User\'s Guide (Effective AWK Programming)', kind: 'Free Official GNU Book', url: 'https://www.gnu.org/software/gawk/manual/gawk.html' },
        { name: 'POSIX awk Specification', kind: 'Official Open Group Standard', url: 'https://pubs.opengroup.org/onlinepubs/9699919799/utilities/awk.html' },
        { name: 'Awk — A Tutorial and Introduction (Bruce Barnett)', kind: 'Free Classic Tutorial', url: 'https://www.grymoire.com/Unix/Awk.html' }
      ]
    },
    sed: {
      code: 'CS 217',
      track: 'Shell, Text & Classic Scripting',
      hours: '18–25 hrs',
      prereq: 'Basic Unix pipelines and regular expressions',
      summary: 'Stream editing from first principles to Turing-complete mastery: the sed execution cycle, line addressing, BRE/ERE captures, in-place edits, multi-line pattern space (N/P/D), hold space (h/H/g/G/x), and branching.',
      outcomes: [
        'Trace the sed execution cycle across pattern space, hold space, and auto-print',
        'Target exact lines with numeric, regex, step, and range addresses',
        'Write safe, readable substitutions with alternate delimiters, backreferences, and -E',
        'Edit multi-line records using N, P, D and the hold buffer (h, H, g, G, x)',
        'Build stateful stream transformations with labels (:), branches (b), and conditional jumps (t)'
      ],
      resources: [
        { name: 'GNU sed Manual', kind: 'Free Official GNU Documentation', url: 'https://www.gnu.org/software/sed/manual/sed.html' },
        { name: 'Sed — An Introduction and Tutorial (Bruce Barnett)', kind: 'Free Classic Tutorial', url: 'https://www.grymoire.com/Unix/Sed.html' },
        { name: 'POSIX sed Specification', kind: 'Official Open Group Standard', url: 'https://pubs.opengroup.org/onlinepubs/9699919799/utilities/sed.html' }
      ]
    },
    fish: {
      code: 'CS 218',
      track: 'Shell, Text & Classic Scripting',
      hours: '18–25 hrs',
      prereq: 'Basic terminal navigation',
      summary: 'Modern interactive and scriptable shell engineering with the Friendly Interactive Shell (fish): universal variables, list-first semantics, clean syntax without quoting traps, autoloaded functions, `string`/`math` builtins, and custom completions.',
      outcomes: [
        'Use fish scopes (-l, -g, -U, -x) and list-native variables without word-splitting bugs',
        'Write clean control flow with if/else, switch, for, while, and end blocks',
        'Create autoloaded functions, abbreviations, and event handlers',
        'Manipulate text and arithmetic natively with fish\'s built-in `string` and `math` commands',
        'Author custom tab completions and responsive prompts for daily developer workflows'
      ],
      resources: [
        { name: 'fish Shell Official Documentation', kind: 'Free Official Manual', url: 'https://fishshell.com/docs/current/' },
        { name: 'fish Tutorial', kind: 'Official Interactive Guide', url: 'https://fishshell.com/docs/current/tutorial.html' },
        { name: 'fish for bash users', kind: 'Official Migration Reference', url: 'https://fishshell.com/docs/current/fish_for_bash_users.html' }
      ]
    },
    batch: {
      code: 'CS 219',
      track: 'Shell, Text & Classic Scripting',
      hours: '18–25 hrs',
      prereq: 'Basic Windows file system familiarity',
      summary: 'Windows Command Processor (cmd.exe) scripting from basics to internals: variable expansion phases, `set /a`, `errorlevel`, `for /f` parsing, delayed expansion (`!var!`), subroutines (`call :label`), redirection, and command-injection defense.',
      outcomes: [
        'Write reliable `.bat` / `.cmd` scripts with `@echo off`, `setlocal`, and argument modifiers (`%~dp0`)',
        'Control execution with `if`, `errorlevel`, `&&`/`||`, and exit codes',
        'Parse files, command output, and directories with `for /f`, `for /r`, and `for /l`',
        'Master parse-time `%var%` vs. runtime `!var!` delayed expansion inside parenthesized blocks',
        'Audit legacy Windows batch scripts for quoting pitfalls and cmd.exe metacharacter injection'
      ],
      resources: [
        { name: 'Windows Commands Reference (Microsoft Learn)', kind: 'Official Microsoft Docs', url: 'https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/windows-commands' },
        { name: 'SS64 Windows CMD Reference', kind: 'Free Command-Line Reference', url: 'https://ss64.com/nt/' },
        { name: 'Rob van der Woude\'s Batch Scripting', kind: 'Free Classic Reference', url: 'https://www.robvanderwoude.com/batchfiles.php' }
      ]
    },
    vbscript: {
      code: 'CS 220',
      track: 'Shell, Text & Classic Scripting',
      hours: '18–26 hrs',
      prereq: 'Basic programming concepts',
      summary: 'Windows Script Host (WSH) automation and legacy security analysis in VBScript: Variant typing, `Option Explicit`, Sub/Function mechanics, COM automation (`FileSystemObject`, `WScript.Shell`), RegExp, WMI queries, and malware deobfuscation.',
      outcomes: [
        'Write strict, maintainable VBScript using `Option Explicit`, Variants, arrays, and control flow',
        'Distinguish `Sub` vs. `Function`, `ByRef` vs. `ByVal`, and `Set` for object references',
        'Automate Windows files, registry, and processes via `Scripting.FileSystemObject` and `WScript.Shell`',
        'Use `Scripting.Dictionary`, `VBScript.RegExp`, custom `Class` definitions, and `On Error Resume Next`',
        'Read WMI queries and analyze obfuscated `.vbs` payloads in incident response'
      ],
      resources: [
        { name: 'VBScript Language Reference (Microsoft Learn)', kind: 'Official Archived Docs', url: 'https://learn.microsoft.com/en-us/previous-versions/t0aew7h6(v=vs.85)' },
        { name: 'SS64 VBScript Reference', kind: 'Free Syntax & COM Guide', url: 'https://ss64.com/vb/' },
        { name: 'Windows Script Host Documentation', kind: 'Official Microsoft Reference', url: 'https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/wscript' }
      ]
    },
    jscript: {
      code: 'CS 221',
      track: 'Shell, Text & Classic Scripting',
      hours: '18–26 hrs',
      prereq: 'Basic JavaScript or programming fundamentals',
      summary: 'Microsoft\'s classic JScript engine under Windows Script Host (cscript/wscript): ES3 semantics, prototypes and closures, `ActiveXObject` COM bridging, `Enumerator`/`VBArray`, conditional compilation (`@cc_on`), WMI/XMLHTTP, and defensive malware analysis.',
      outcomes: [
        'Understand how WSH JScript (ES3/5.8) differs from modern Node.js and browser JavaScript',
        'Write portable ES3 functions, closures, prototype chains, and regexes for WSH',
        'Bridge to Windows COM objects using `ActiveXObject`, `Enumerator`, and `VBArray`',
        'Use conditional compilation directives (`/*@cc_on ... @*/`) and structured `try/catch`',
        'Analyze and defang real-world `.js`/`.jse` WSH scripts in Windows security investigations'
      ],
      resources: [
        { name: 'JScript Language Reference (Microsoft Learn)', kind: 'Official Archived Docs', url: 'https://learn.microsoft.com/en-us/previous-versions/hbxc2t98(v=vs.85)' },
        { name: 'ECMA-262 3rd Edition Specification', kind: 'Historical Language Spec', url: 'https://www-archive.mozilla.org/js/language/E262-3.pdf' },
        { name: 'Windows Script Host (cscript / wscript)', kind: 'Official Microsoft Reference', url: 'https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/cscript' }
      ]
    },
    basic: {
      code: 'CS 115',
      track: 'Shell, Text & Classic Scripting',
      hours: '18–26 hrs',
      prereq: 'None — historically designed as every student\'s first language',
      summary: 'From 1964 Dartmouth BASIC and 8-bit home micros to structured QBasic and FreeBASIC: line numbers, `FOR..NEXT`, `DATA/READ`, `GOSUB`, structured `SUB`/`FUNCTION`, user-defined `TYPE`s, file I/O, retro graphics, and `PEEK`/`POKE` internals.',
      outcomes: [
        'Read and write classic line-numbered BASIC as well as modern structured BASIC (QBasic/FreeBASIC)',
        'Master string slicing (`LEFT$`, `MID$`, `RIGHT$`), arrays (`DIM`), and `DATA`/`READ`/`RESTORE`',
        'Structure programs with `GOSUB`/`RETURN` and modern `SUB`/`FUNCTION` procedures',
        'Perform sequential and random-access file I/O and model records with `TYPE ... END TYPE`',
        'Understand retro computing internals: `PEEK`/`POKE`, screen modes, and classic game loops'
      ],
      resources: [
        { name: 'FreeBASIC Official Manual', kind: 'Free Open-Source Manual', url: 'https://www.freebasic.net/wiki/DocToc' },
        { name: 'QB64 Phoenix Edition Wiki', kind: 'Open-Source QBasic Reference', url: 'https://qb64phoenix.com/qb64wiki/index.php/Main_Page' },
        { name: '101 BASIC Computer Games (David H. Ahl)', kind: 'Classic Historic Collection', url: 'https://www.atariarchives.org/basicgames/' }
      ]
    }
  };

  const units = {
    perl: [
      ['Foundations, Sigils & Strict Perl', 'print; sigils ($ @ %); my lexical scope; chomp; use strict & warnings', 'pl1 pl4 pl5 pl7 pl10', {
        overview: 'Perl 5 uses sigils to indicate how you are accessing a value: `$` for a single scalar, `@` for a whole array, and `%` for a whole hash. Every modern Perl program begins with `use strict; use warnings;` to catch typos and unsafe globals at compile time.',
        syntax: 'use strict;\nuse warnings;\nmy $name = "Ada";\nchomp($name);\nprint "Hello, $name\\n";',
        pitfalls: 'Single quotes `\'$x\'` do NOT interpolate variables or `\\n`, while double quotes `"$x\\n"` do. Also, forgetting `my` under `use strict;` causes a compile error.'
      }],
      ['Arrays, Hashes & Scalar/List Context', 'arrays; hashes; slices; push/pop/shift; scalar vs list context; $_', 'pl2 pl8 pl11 pl12 pl13', {
        overview: 'Perl expressions behave differently depending on context. Evaluating an array in list context yields its elements; evaluating the same array in scalar context yields its element count! The default topic variable `$_` powers concise loops and pipelines.',
        syntax: 'my @nums = (10, 20, 30);\nmy $count = @nums;          # scalar context -> 3\nmy %port = (ssh => 22, http => 80);\nprint $port{ssh};           # 22',
        pitfalls: 'Accessing one element of `@arr` or `%hash` uses `$` (`$arr[0]`, `$hash{key}`), NOT `@` or `%` — the sigil reflects what you get back (a single scalar).'
      }],
      ['Regular Expressions & Text Transformation', 'm//; s///g; =~ and !~; captures $1; modifiers /i /x /e; split & join', 'pl3 pl6 pl14 pl15 plP1', {
        overview: 'Regular expressions are first-class syntax in Perl, bound with `=~` (matches) and `!~` (does not match). Perl pioneered PCRE features like `\\d`, `\\w`, non-greedy `*?`, lookarounds, and `/x` for readable commented regexes.',
        syntax: 'if ($line =~ /^(\\w+):(\\d+)$/) {\n    print "user=$1 uid=$2\\n";\n}\n$text =~ s/foo/bar/gi;',
        pitfalls: 'Using `=` instead of `=~` overwrites your variable with the boolean match result against `$_`! Always use `=~` to bind a regex.'
      }],
      ['Subroutines, References & Nested Data', 'sub & @_; shift; references \\@arr \\%hash; anonymous [] {}; dereferencing ->', 'pl16 pl17 pl18 pl19 plP2', {
        overview: 'Perl flattens all arrays passed to a subroutine into a single `@_` list. To pass multiple arrays or build nested structures (hashes of arrays, arrays of hashes), Perl uses references (`\\@a`, `[...]`, `{...}`) and the arrow operator `->`.',
        syntax: 'sub add {\n    my ($a, $b) = @_;\n    return $a + $b;\n}\nmy $user = { name => "root", roles => ["admin", "audit"] };\nprint $user->{roles}[0];',
        pitfalls: 'Forgetting `my ($x, $y) = @_;` and modifying `$_[0]` directly mutates the caller\'s variable because `@_` elements are aliases.'
      }],
      ['File I/O, One-Liners & System Automation', 'three-arg open; lexical filehandles; -pe / -ne / -i; map & grep; system vs backticks', 'pl9 pl20 pl21 pl22 pl23', {
        overview: 'Perl shines at Unix glue: lexical 3-argument `open(my $fh, "<", $path)` prevents shell injection, `map`/`grep` transform streams functionally, and `-n`/`-p`/`-a` one-liners replace complex shell pipelines.',
        syntax: 'open(my $fh, "<", "access.log") or die "open: $!";\nwhile (my $line = <$fh>) {\n    chomp $line;\n    print "$line\\n" if $line =~ /ERROR/;\n}',
        pitfalls: 'Two-argument `open(FH, $file)` is a classic security vulnerability if `$file` starts with `|` or `>`. Always use 3-argument `open` with a lexical `$fh`.'
      }],
      ['Modules, Blessed OOP & Security (Taint Mode)', 'package; use & @INC; bless OOP; eval error handling; -T taint mode', 'pl24 pl25 pl26 pl27 plP3', {
        overview: 'Perl\'s object system is minimal and explicit: an object is simply a reference (usually a hashref) tagged with a package name via `bless`. For security-critical scripts, `perl -T` enables Taint Mode, refusing to pass untrusted input to `system`, `open`, or `eval` until untainted via regex capture.',
        syntax: 'package Counter;\nsub new { my ($cls, $n) = @_; bless { n => $n // 0 }, $cls }\nsub inc { my ($self) = @_; ++$self->{n} }',
        pitfalls: 'Calling `Counter::inc($obj)` bypasses inheritance; always use arrow method syntax `$obj->inc()` so Perl dispatches through `@ISA`.'
      }]
    ],
    awk: [
      ['Records, Fields & Built-in Variables', '$0 $1..$NF; NF NR FNR; -F and FS; OFS ORS', 'awk1 awk2 awk4 awk9 awk10', {
        overview: 'AWK automatically reads input one record (line) at a time, splits each record into fields `$1, $2, ...` using `FS` (whitespace by default), and runs matching `pattern { action }` rules.',
        syntax: 'awk -F: \'{ print $1, $NF }\' /etc/passwd\nawk \'BEGIN { FS=","; OFS="\\t" } { print NR, $1, $2 }\' data.csv',
        pitfalls: 'In `print $1 $2`, fields are concatenated with NO space! Use a comma `print $1, $2` to insert `OFS` (default single space).'
      }],
      ['Patterns, Conditions & BEGIN/END Blocks', 'counting; BEGIN & END; relational filters; range patterns; arithmetic', 'awk3 awk5 awk6 awk11 awkP1', {
        overview: '`BEGIN` runs once before any input is read (ideal for headers and setting `FS`); `END` runs once after EOF (ideal for totals and summaries). Omitting `{ action }` defaults to `{ print $0 }`.',
        syntax: 'awk \'BEGIN { sum = 0 } $3 > 100 { sum += $3 } END { print "Total:", sum }\' sales.txt',
        pitfalls: 'Putting `NR > 1` inside `BEGIN` never works because `NR` is 0 during `BEGIN`. Put row filters in the main pattern section.'
      }],
      ['Regular Expressions & String Functions', '/regex/; ~ and !~; length substr index; gsub sub split', 'awk7 awk12 awk13 awk14 awk15', {
        overview: 'AWK natively supports Extended Regular Expressions (ERE). Match a specific field with `$2 ~ /^ERR/` or negate with `!~`. Built-ins like `substr`, `split`, `sub`, and `gsub` handle almost all text slicing.',
        syntax: 'awk \'$1 ~ /^[0-9]+$/ { gsub(/,/, "", $2); print substr($2, 1, 4) }\' file.txt',
        pitfalls: 'AWK strings are 1-indexed! `substr("hello", 1, 2)` returns `"he"`, NOT `"el"`.'
      }],
      ['Associative Arrays & Data Aggregation', 'hash tables; grouping; for (k in arr); in operator; delete; multi-key', 'awk8 awk16 awk17 awk18 awkP2', {
        overview: 'Every AWK array is an associative array (hash map) indexed by strings. Uninitialized numeric elements start at `0`, making frequency counting as simple as `count[$1]++`.',
        syntax: 'awk \'{ ip[$1]++ } END { for (k in ip) print ip[k], k }\' access.log',
        pitfalls: 'Testing `if (arr[k])` ACCIDENTALLY inserts `k` into `arr` with an empty value! Always test membership with `if (k in arr)`.'
      }],
      ['Control Flow, User Functions & Formatting', 'if/else; for/while; next/exit; printf; user functions & local vars', 'awk19 awk20 awk21 awk22 awk23', {
        overview: 'AWK provides C-like `if/else`, `for`, `while`, `break`, `continue`, plus `next` (skip to next input line) and `printf` for aligned columnar reports. User functions take parameters — extra unused parameters are AWK\'s idiom for local variables!',
        syntax: 'function clamp(x, lo, hi) {\n    if (x < lo) return lo\n    if (x > hi) return hi\n    return x\n}',
        pitfalls: 'Any variable assigned inside an AWK function that is NOT listed in the parameter list is GLOBAL and can clobber outer state.'
      }],
      ['Multi-File Joins, Pipelines & Log Forensics', 'NR == FNR idiom; ENVIRON & -v; getline & pipes; CSV/log forensics', 'awk24 awk25 awk26 awk27 awkP3', {
        overview: 'The legendary `NR == FNR` idiom lets AWK load a lookup file into an associative array on the first file, then enrich or join rows from the second file in O(1) per row — like an in-memory SQL hash join in one line.',
        syntax: 'awk \'NR == FNR { map[$1] = $2; next } $1 in map { print $1, map[$1], $2 }\' lookup.txt data.txt',
        pitfalls: 'Forgetting `next` at the end of the `NR == FNR` block causes the second rule to also execute on every line of the first file.'
      }]
    ],
    sed: [
      ['Stream Model & Substitution Basics', 's///; g flag; -n and p; alternate delimiters; execution cycle', 'sed1 sed2 sed3 sed4 sed9', {
        overview: 'sed (stream editor) reads one line at a time into the Pattern Space, applies your commands in order, prints the Pattern Space (unless `-n` is active), and moves to the next line without loading the whole file into RAM.',
        syntax: 'sed \'s/old/new/g\' file.txt\nsed -n \'/ERROR/p\' app.log\nsed \'s|/usr/local|/opt|g\' paths.txt',
        pitfalls: 'Without the `g` flag, `s/a/b/` only replaces the FIRST match on each line. And `-n` without `p` prints nothing at all!'
      }],
      ['Addressing, Ranges & Line Editing', 'd delete; line numbers & $; /start/,/end/ ranges; ! negation; multiple -e', 'sed5 sed6 sed10 sed11 sedP1', {
        overview: 'Almost every sed command accepts an optional address or address range before it: a line number (`3d`), last line (`$d`), regex (`/debug/d`), range (`2,5p` or `/BEGIN/,/END/d`), or negated address (`/^#/!p`).',
        syntax: 'sed \'1,3d\' file.txt\nsed \'/^#/d; /^$/d\' config.ini\nsed -n \'/START/,/END/p\' doc.txt',
        pitfalls: '`d` immediately deletes the pattern space and restarts the cycle on the next line — any commands after `d` in the script are skipped for that line.'
      }],
      ['Regex, Captures, Backreferences & In-Place', '& matched text; -E extended regex; \\1 backrefs; -i in-place; q quit', 'sed7 sed8 sed12 sed13 sed14', {
        overview: 'In Basic Regex (BRE, default), capture groups need backslashes `\\(...\\)`. With `-E` (POSIX Extended Regex), you write clean `(...)`, `+`, `?`, and `|`. In the replacement, `&` expands to the entire match and `\\1`..`\\9` expand to capture groups.',
        syntax: 'sed -E \'s/([0-9]+)-([0-9]+)/\\2\\/\\1/g\' dates.txt\nsed -i.bak \'s/http:/https:/g\' urls.txt',
        pitfalls: 'BSD/macOS sed requires an argument after `-i` (use `-i \'\'` or `-i.bak`), whereas GNU sed treats `-i` with no argument as no-backup.'
      }],
      ['Line Insertion, Translation & File I/O', 'a\\ append; i\\ insert; c\\ change; y/// transliterate; r/w file I/O', 'sed15 sed16 sed17 sed18 sedP2', {
        overview: 'Beyond `s///` and `d`, sed can insert text before (`i`), append after (`a`), replace whole lines (`c`), transliterate characters 1-to-1 like `tr` (`y/abc/ABC/`), and read/write external files (`r`/`w`).',
        syntax: 'sed \'1i # Generated Header\' data.txt\nsed \'y/abcdefghijklmnopqrstuvwxyz/ABCDEFGHIJKLMNOPQRSTUVWXYZ/\' names.txt',
        pitfalls: '`y/abc/XYZ/` is character-by-character translation (NOT regex) and both strings MUST have the exact same length.'
      }],
      ['Multi-Line Pattern Space (N, P, D)', 'N append next line; P print first line; D delete first line & restart; sliding window', 'sed19 sed20 sed21 sed22 sed23', {
        overview: 'Uppercase `N`, `P`, and `D` operate on a Pattern Space containing embedded newlines (`\\n`). `N` appends the next input line, `P` prints up to the first `\\n`, and `D` deletes up to the first `\\n` and restarts the script without reading a new line.',
        syntax: 'sed \'$!N; s/\\n/ /\' pairs.txt\nsed \':a; /\\\\$/ { N; s/\\\\\\n//; ba }\' continuations.txt',
        pitfalls: 'Running `N` on the last line of input immediately quits in POSIX sed without printing! Guard it with `$!N`.'
      }],
      ['Hold Space, Branching & Turing-Complete sed', 'h H g G x hold buffer; :label; b branch; t conditional branch; tac/dedup', 'sed24 sed25 sed26 sed27 sedP3', {
        overview: 'sed has a second register called the Hold Space. `h`/`H` copy/append Pattern -> Hold, `g`/`G` copy/append Hold -> Pattern, and `x` swaps them. Combined with labels (`:lbl`), unconditional jumps (`b`), and on-substitution jumps (`t`), sed is Turing-complete.',
        syntax: '# Reverse lines (like tac)\nsed \'1!G; h; $!d\' file.txt',
        pitfalls: '`H` and `G` always insert a `\\n` separator before appending — even when the destination buffer was empty!'
      }]
    ],
    fish: [
      ['Interactive Ergonomics & Variables', 'set; sensible defaults; scopes (-l -g -U -x); erasing (-e); status', 'fi1 fi2 fi4 fi5 fi6', {
        overview: 'fish (Friendly Interactive Shell) trades POSIX sh compatibility for clean, predictable scripting and out-of-the-box autosuggestions, syntax highlighting, and web-based configuration. Variables are set with `set`, never `VAR=val`.',
        syntax: 'set -l temp "local"\nset -gx EDITOR vim\nset -U fish_greeting ""\nset -e temp',
        pitfalls: 'Writing `x=5` in fish is a syntax error! Always use `set x 5` (or `VAR=val cmd` only for per-command environment overrides).'
      }],
      ['Lists, Slicing & Command Substitution', 'all vars are lists; 1-based indexing; Cartesian expansion; (cmd); count', 'fi7 fi8 fi9 fi10 fiP1', {
        overview: 'In fish, EVERY variable is a list of strings (a scalar is a 1-element list). Indexing is 1-based (`$arr[1]`, `$arr[-1]`), ranges use `..` (`$arr[2..4]`), and command substitution uses bare parentheses `(cmd)` instead of `$(cmd)` or backticks.',
        syntax: 'set fruits apple banana cherry\necho $fruits[2]       # banana\necho $fruits[-1]      # cherry\nset files (ls *.txt)',
        pitfalls: 'fish does NOT split unquoted variables on spaces! Double-quoting `"$list"` actually joins list elements with spaces into a single string.'
      }],
      ['Control Flow, Test & Switch', 'for loops; if/else/end; and/or/not; switch/case; while', 'fi3 fi11 fi12 fi13 fi14', {
        overview: 'fish replaces Bash\'s inconsistent `fi`/`done`/`esac` with a single universal `end` keyword. `switch` supports globbing with no fall-through (`break` not needed), and `and`/`or`/`not` chain commands cleanly by exit status.',
        syntax: 'if test -f config.toml\n    echo "Found"\nelse\n    echo "Missing"\nend\nswitch $ext\n    case "*.py"\n        echo Python\nend',
        pitfalls: 'fish has no `[[ ... ]]` syntax; use `test` (or `[ ... ]`) for comparisons and file checks.'
      }],
      ['Functions, Autoloading & Event Handlers', 'function/end; $argv; autoloading ~/.config/fish/functions; abbr; --on-event', 'fi15 fi16 fi17 fi18 fiP2', {
        overview: 'Functions are defined with `function name ... end` and receive arguments in the `$argv` list. Saving a function in `~/.config/fish/functions/name.fish` makes fish lazy-load it on first call. Abbreviations (`abbr`) expand interactively as you type.',
        syntax: 'function greet\n    echo "Hello, $argv[1]!"\nend\nabbr -a gs "git status"',
        pitfalls: 'Unlike Bash, `$1` does not exist in fish — always use `$argv[1]`, `$argv[2]`, or `argparse`.'
      }],
      ['String Builtin, Math & Piping', 'string match/replace/split/join; math; $pipestatus; process substitution (psub)', 'fi19 fi20 fi21 fi22 fi23', {
        overview: 'fish includes a fast C++/Rust built-in `string` command (with PCRE2 regex) and `math` evaluator, eliminating slow subshells to `sed`, `awk`, or `bc` for everyday scripting.',
        syntax: 'string replace -a "-" "_" "my-cool-app"\nstring match -r "\\d+" "port=8080"\nmath "2 ^ 10"',
        pitfalls: '`string match` exits with status 1 when nothing matches — great for `if string match -q ...`, so check exit status rather than empty output.'
      }],
      ['Custom Completions, Prompts & Shell Tooling', 'complete -c; fish_prompt; argparse; fish_add_path; security & hygiene', 'fi24 fi25 fi26 fi27 fiP3', {
        overview: 'fish makes building CLI ergonomics effortless: `complete -c` registers tab completions, `argparse` parses GNU/POSIX flags inside functions, `fish_add_path` safely updates `PATH` without duplicates, and `fish_prompt` renders your prompt.',
        syntax: 'complete -c deploy -s e -l env -xa "dev staging prod" -d "Target env"\nfish_add_path ~/.local/bin',
        pitfalls: 'Never mutate `PATH` with `set -U PATH ...` directly; use `fish_add_path` so you don\'t overwrite system paths or create infinite duplicates.'
      }]
    ],
    batch: [
      ['CMD Basics, Echo & Environment Variables', 'echo & @echo off; set & %VAR%; running .bat/.cmd; rem/:: comments; pause & title', 'bat1 bat2 bat3 bat4 bat5', {
        overview: 'Windows Batch scripts (`.bat` / `.cmd`) are interpreted line-by-line by `cmd.exe`. `@echo off` hides command echoing, `set` creates environment variables, and `%NAME%` expands them.',
        syntax: '@echo off\nset NAME=Admin\necho Hello, %NAME%!\nrem This is a comment',
        pitfalls: 'Spaces around `=` in `set X = 5` become PART OF THE VARIABLE NAME AND VALUE (`"X "` = `" 5"`)! Always write `set X=5` or `set "X=5"`.'
      }],
      ['Arguments, Quoting & Arithmetic (set /a)', '%1..%9 & %*; %~dp0 modifiers; set /a math; set /p input; string slicing', 'bat6 bat7 bat8 bat9 batP1', {
        overview: 'Batch scripts receive arguments in `%1`..`%9` (`%0` is the script itself). Modifiers like `%~dp0` (drive+path of script) and `%~nx1` (filename+ext) are essential for path-safe scripts. `set /a` performs 32-bit signed integer math.',
        syntax: '@echo off\nset /a TOTAL=6 * 7\necho Script dir: %~dp0\necho Slice: %TOTAL:~0,1%',
        pitfalls: '`set /a` treats numbers with a leading `0` as OCTAL! `08` and `09` are syntax errors in `set /a`.'
      }],
      ['Conditionals, Errorlevel & Exit Codes', 'if == / equ; if exist; errorlevel; && and ||; goto & exit /b', 'bat10 bat11 bat12 bat13 bat14', {
        overview: 'Batch `if` supports string comparison (`==`, `/i` for case-insensitive), numeric comparison (`EQU`, `NEQ`, `LSS`, `GTR`), file existence (`if exist`), and exit-code checks (`errorlevel` or `%ERRORLEVEL%`).',
        syntax: 'if /i "%1"=="prod" (\n    echo Deploying PROD\n) else (\n    echo Dev mode\n)\nping -n 1 127.0.0.1 >nul && echo UP || echo DOWN',
        pitfalls: '`if errorlevel 1` means `errorlevel >= 1`, NOT `== 1`! And always quote both sides of string `if "%VAR%"=="foo"` so empty variables don\'t cause syntax errors.'
      }],
      ['FOR Loops & Text Parsing (for /f)', 'for %%i in (...); for /l numeric; for /r recursive; for /f tokens/delims', 'bat15 bat16 bat17 bat18 batP2', {
        overview: 'The `for` command is Batch\'s Swiss Army knife: `for /l` counts numerically, `for /d` iterates directories, `for /r` recurses trees, and `for /f` parses files, strings, or command output into tokens.',
        syntax: 'for /l %%i in (1,1,5) do echo %%i\nfor /f "tokens=1,2 delims=," %%a in (users.csv) do echo %%a - %%b',
        pitfalls: 'Loop variables use ONE `%` at the interactive prompt (`%i`) but MUST use TWO `%%` inside a `.bat` file (`%%i`), and they are strictly single-letter and case-sensitive!'
      }],
      ['Delayed Expansion, Subroutines & Local Scope', 'setlocal/endlocal; enabledelayedexpansion !var!; call :label; shift; return values', 'bat19 bat20 bat21 bat22 bat23', {
        overview: 'Because `cmd.exe` expands `%VAR%` when a parenthesized block `(...)` is PARSED (before running), updating a variable inside a `for` or `if` block requires `setlocal enabledelayedexpansion` and `!VAR!`. `call :sub` invokes reusable subroutines.',
        syntax: 'setlocal enabledelayedexpansion\nset N=0\nfor /l %%i in (1,1,3) do (\n    set /a N+=%%i\n    echo !N!\n)\nendlocal',
        pitfalls: 'Using `%N%` instead of `!N!` inside a `for (...)` block prints the OLD value from before the loop started — the #1 Batch bug!'
      }],
      ['Redirection, Windows Admin & CMD Security', '>, >>, 2>&1, nul; pipes; caret ^ escaping; findstr & tasklist; injection defense', 'bat24 bat25 bat26 bat27 batP3', {
        overview: 'CMD supports standard streams (`0` stdin, `1` stdout, `2` stderr) and `>nul 2>&1` to silence output. Security engineers must understand `^` escaping and metacharacters (`&`, `|`, `>`, `%`) because unquoted user input in `.bat` files leads directly to command injection.',
        syntax: 'dir C:\\Missing 2>nul\nfindstr /i /r "^error" app.log > errors.txt 2>&1',
        pitfalls: 'Never use `::` comments inside parenthesized `( ... )` blocks — `::` is a broken label and crashes blocks! Always use `rem` inside blocks.'
      }]
    ],
    vbscript: [
      ['WSH Basics, Option Explicit & Variants', 'WScript.Echo; Dim; Variant & CInt/CStr; Option Explicit; Const & operators', 'vbs1 vbs2 vbs3 vbs4 vbs5', {
        overview: 'VBScript runs under Windows Script Host (`cscript.exe` for console, `wscript.exe` for GUI dialogs). Every variable has a single underlying type — `Variant` — which holds subtypes like Integer, Double, String, Boolean, Date, or Object.',
        syntax: 'Option Explicit\nDim userName, count\nuserName = "Ada"\ncount = 3\nWScript.Echo userName & ": " & count',
        pitfalls: 'Use `&` for string concatenation, NOT `+`! `"5" + 3` tries numeric addition (`8`), whereas `"5" & 3` reliably produces `"53"`.'
      }],
      ['Strings, Arrays & Control Flow', 'If/Then/Else; Select Case; For/Next & For Each; Arrays & ReDim Preserve; String funcs', 'vbs6 vbs7 vbs8 vbs9 vbsP1', {
        overview: 'VBScript uses English-like blocks (`If ... Then ... End If`, `Select Case`, `For i = 1 To 10 ... Next`). Arrays are 0-based and declared by their UPPER BOUND (`Dim a(2)` has 3 elements: 0, 1, 2!).',
        syntax: 'Dim items(2)\nitems(0) = "A": items(1) = "B": items(2) = "C"\nFor Each x In items\n    WScript.Echo x\nNext',
        pitfalls: '`Dim a(5)` allocates SIX slots (`0` through `5`), not five! And `ReDim` erases existing contents unless you write `ReDim Preserve`.'
      }],
      ['Procedures (Sub/Function) & Scope', 'Sub vs Function; return via function name; ByRef vs ByVal; Exit Function; calling rules', 'vbs10 vbs11 vbs12 vbs13 vbs14', {
        overview: 'A `Sub` performs an action and returns nothing; a `Function` returns a value by assigning to its own name (`Add = a + b`). Parameters default to `ByRef` (pass by reference), so specify `ByVal` when you want a safe copy.',
        syntax: 'Function Square(ByVal n)\n    Square = n * n\nEnd Function\nWScript.Echo Square(6)',
        pitfalls: 'Putting parentheses around a `Sub` call with 2+ arguments (`MySub(a, b)`) is a syntax error unless you use `Call MySub(a, b)`! With 1 arg, `MySub(a)` secretly forces `ByVal`.'
      }],
      ['COM Automation, FileSystemObject & Shell', 'CreateObject & Set; FileSystemObject; WScript.Shell; WScript.Arguments; Registry', 'vbs15 vbs16 vbs17 vbs18 vbsP2', {
        overview: 'VBScript\'s real power is COM automation via `CreateObject`. Object variables MUST be assigned with the `Set` keyword. `Scripting.FileSystemObject` handles files/folders and `WScript.Shell` runs commands, reads environment variables, and accesses the registry.',
        syntax: 'Dim fso, f\nSet fso = CreateObject("Scripting.FileSystemObject")\nIf fso.FileExists("log.txt") Then\n    Set f = fso.OpenTextFile("log.txt", 1)\n    WScript.Echo f.ReadAll()\n    f.Close\nEnd If',
        pitfalls: 'Omitting `Set` when assigning a COM object (`fso = CreateObject(...)`) triggers a runtime error ("Object doesn\'t support this property or method").'
      }],
      ['RegExp, Dictionaries, Classes & Errors', 'Scripting.Dictionary; VBScript.RegExp; Class/Property; On Error Resume Next; Err', 'vbs19 vbs20 vbs21 vbs22 vbs23', {
        overview: 'For associative maps, VBScript instantiates `Scripting.Dictionary`. Regexes come from `New RegExp`. Error handling has no `try/catch` — instead you enable `On Error Resume Next`, inspect `Err.Number`, and restore `On Error GoTo 0`.',
        syntax: 'Dim d : Set d = CreateObject("Scripting.Dictionary")\nd.Add "ssh", 22\nIf d.Exists("ssh") Then WScript.Echo d("ssh")',
        pitfalls: 'Leaving `On Error Resume Next` active globally silently swallows bugs! Always scope it narrowly and reset with `On Error GoTo 0`.'
      }],
      ['WMI Administration & Security Analysis', 'GetObject("winmgmts:"); WQL queries; Execute/Eval; Chr() obfuscation; AMSI/defense', 'vbs24 vbs25 vbs26 vbs27 vbsP3', {
        overview: 'VBScript queries Windows Management Instrumentation (WMI) via `GetObject("winmgmts:")` using SQL-like WQL. Because attackers historically abused `.vbs` droppers with `Chr()` string building and `Execute`, reading VBScript is a vital SOC/DFIR skill.',
        syntax: 'Dim wmi, proc\nSet wmi = GetObject("winmgmts:\\\\.\\root\\cimv2")\nFor Each proc In wmi.ExecQuery("SELECT Name FROM Win32_Process")\n    WScript.Echo proc.Name\nNext',
        pitfalls: 'Dynamic `Execute` / `Eval` on untrusted data allows arbitrary code execution; in incident response, replace `Execute` with `WScript.Echo` in a sandbox to safely dump decoded payloads.'
      }]
    ],
    jscript: [
      ['WSH JScript Engine & ES3 Foundations', 'JScript overview; cscript vs wscript; strings; var & hoisting; types & coercion', 'jsc1 jsc2 jsc3 jsc4 jsc5', {
        overview: 'Microsoft JScript (version 5.8 in Windows Script Host) is an ECMAScript 3-era dialect with COM extensions. There is no `let`, `const`, arrow functions, `console.log`, or `fetch` — output goes through `WScript.Echo()` and declarations use `var`.',
        syntax: 'var name = "WSH";\nWScript.Echo("Hello from " + name);',
        pitfalls: 'Using ES6 syntax (`const`, `let`, `=>`, template literals `` `${x}` ``) causes a compilation error in classic WSH `cscript.exe`!'
      }],
      ['Control Flow, Functions & Closures', 'if/switch/loops; function declarations; arguments; closures & IIFE; strict equality ===', 'jsc6 jsc7 jsc8 jsc9 jscP1', {
        overview: 'Because ES3 only has function scope (`var`), Immediately Invoked Function Expressions (IIFEs) and closures are the core mechanism for encapsulating private state and avoiding global namespace pollution.',
        syntax: 'function makeCounter() {\n    var n = 0;\n    return function () { return ++n; };\n}\nvar c = makeCounter();\nWScript.Echo(c());',
        pitfalls: 'Always prefer `===` over `==`: in ES3, `"" == 0` and `"0" == false` are both `true`.'
      }],
      ['Objects, Prototypes, Arrays & RegExp', 'object literals; constructor & prototype; ES3 Array methods; RegExp; JSON limits', 'jsc10 jsc11 jsc12 jsc13 jsc14', {
        overview: 'JScript uses prototypal inheritance: methods placed on `Constructor.prototype` are shared across all instances. Note that ES5 array helpers like `.map()`, `.filter()`, and `JSON.parse()` do NOT exist in default WSH JScript 5.8!',
        syntax: 'function Host(ip) { this.ip = ip; }\nHost.prototype.label = function () { return "Host:" + this.ip; };\nvar h = new Host("10.0.0.1");\nWScript.Echo(h.label());',
        pitfalls: 'Calling `arr.forEach(...)` or `JSON.parse(...)` in default WSH JScript throws "Object doesn\'t support property or method" unless polyfilled.'
      }],
      ['ActiveXObject, FileSystemObject & Shell', 'new ActiveXObject; FileSystemObject; WScript.Shell; WScript.Arguments; StdIn/StdOut', 'jsc15 jsc16 jsc17 jsc18 jscP2', {
        overview: 'JScript instantiates Windows COM components with `new ActiveXObject("ProgID")`. Just like VBScript, it can automate `Scripting.FileSystemObject`, `WScript.Shell`, and `WScript.Network`, while enjoying C-style syntax and real `try/catch`.',
        syntax: 'var fso = new ActiveXObject("Scripting.FileSystemObject");\nvar f = fso.CreateTextFile("out.txt", true);\nf.WriteLine("Ready");\nf.Close();',
        pitfalls: 'In JScript string literals, backslashes are escape characters — write `"C:\\\\Windows\\\\Temp"` with doubled backslashes!'
      }],
      ['Enumerator, VBArray, @cc_on & Exceptions', 'Enumerator for COM collections; VBArray.toArray(); @cc_on; try/catch/finally; Error', 'jsc19 jsc20 jsc21 jsc22 jsc23', {
        overview: 'COM collections do not support JavaScript `for..in` directly; JScript provides `new Enumerator(collection)` and `new VBArray(safeArr).toArray()` to bridge COM data cleanly. Conditional compilation (`/*@cc_on ... @*/`) detects engine versions.',
        syntax: 'var e = new Enumerator(fso.GetFolder(".").Files);\nfor (; !e.atEnd(); e.moveNext()) {\n    WScript.Echo(e.item().Name);\n}',
        pitfalls: 'Iterating a COM collection with `for (var k in col)` yields nothing in JScript — you MUST wrap it in `new Enumerator(col)`.'
      }],
      ['WMI, XMLHTTP, JScript.NET & Security', 'GetObject WMI; MSXML2.XMLHTTP; JScript.NET; eval/deobfuscation; WSH hardening', 'jsc24 jsc25 jsc26 jsc27 jscP3', {
        overview: 'JScript can query WMI with `GetObject("winmgmts:")` and make HTTP requests with `MSXML2.ServerXMLHTTP`. In blue-team defense, analysts frequently inspect `.js` and encoded `.jse` attachments that chain `ActiveXObject("WScript.Shell")` with `eval`.',
        syntax: 'var wmi = GetObject("winmgmts:\\\\.\\root\\cimv2");\nvar items = new Enumerator(wmi.ExecQuery("SELECT Caption FROM Win32_OperatingSystem"));\nWScript.Echo(items.item().Caption);',
        pitfalls: 'Organizations often disable WSH (`Enabled=0` in registry) or block `.js`/`.jse` execution via AppLocker/WDAC because `wscript.exe` is a top Living-off-the-Land (LOLBin) vector.'
      }]
    ],
    basic: [
      ['Classic Line-Numbered BASIC & I/O', 'PRINT; variables & $ suffix; line numbers; INPUT & LET; REM & expressions', 'basic1 basic2 basic3 basic4 basic5', {
        overview: 'Created at Dartmouth College in 1964 by Kemeny and Kurtz, BASIC brought programming to everyone. Classic dialects numbered lines by 10 (`10`, `20`, `30`) so new lines could be inserted between them, and used `$` to mark string variables (`NAME$`).',
        syntax: '10 REM GREETING PROGRAM\n20 INPUT "YOUR NAME"; N$\n30 PRINT "HELLO, "; N$\n40 END',
        pitfalls: 'In `PRINT`, a semicolon `;` keeps the next item tight together, while a comma `,` jumps to the next tab zone (typically every 14 columns).'
      }],
      ['Branching, Loops & Structured Flow', 'IF/THEN/ELSE; GOTO; FOR..NEXT STEP; WHILE/DO..LOOP; SELECT CASE', 'basic6 basic7 basic8 basic9 basicP1', {
        overview: 'Early BASIC relied on `IF ... THEN 100` and `GOTO`, while structured dialects (QBasic, FreeBASIC) added multi-line `IF ... END IF`, `DO WHILE ... LOOP`, and `SELECT CASE`. `FOR i = 1 TO 10 STEP 2 ... NEXT i` remains universal.',
        syntax: 'FOR I = 10 TO 1 STEP -2\n    PRINT I;\nNEXT I',
        pitfalls: 'Overusing `GOTO` across hundreds of line numbers creates "spaghetti code." Prefer structured `DO..LOOP`, `FOR..NEXT`, and `SUB` blocks.'
      }],
      ['Arrays, Strings & Built-in Functions', 'DIM arrays; LEFT$/MID$/RIGHT$; LEN/INSTR; CHR$/ASC/VAL/STR$; RND/INT', 'basic10 basic11 basic12 basic13 basic14', {
        overview: 'BASIC\'s string functions (`LEFT$`, `MID$`, `RIGHT$`, `LEN`, `INSTR`, `CHR$`, `ASC`) are 1-indexed and expressive. `DIM` allocates 1D or multi-dimensional arrays, and `INT(RND * N) + 1` generates classic dice rolls.',
        syntax: 'DIM SCORES(5) AS INTEGER\nW$ = "CYBER"\nPRINT LEFT$(W$, 2); "-"; MID$(W$, 3, 3)',
        pitfalls: '`STR$(42)` in classic BASIC prepends a leading space (`" 42"`) reserved for the sign! Use `LTRIM$(STR$(42))` if you want `"42"`.'
      }],
      ['Subroutines, Functions & DATA/READ', 'GOSUB/RETURN; DATA/READ/RESTORE; SUB & FUNCTION; STATIC & SHARED; recursion', 'basic15 basic16 basic17 basic18 basicP2', {
        overview: 'Classic BASIC embeds lookup tables directly in source code using `DATA` statements read sequentially by `READ` (and reset with `RESTORE`), and reuses code with `GOSUB`/`RETURN`. Modern BASIC adds true `SUB` and `FUNCTION` procedures with local variables.',
        syntax: 'DATA 10, 20, 30\nFOR I = 1 TO 3\n    READ X\n    S = S + X\nNEXT I\nPRINT S',
        pitfalls: 'Falling through into a `GOSUB` target without an `END` statement before it causes a "RETURN without GOSUB" runtime error!'
      }],
      ['Files, Types & Structured QBasic/FreeBASIC', 'OPEN FOR INPUT/OUTPUT; EOF; TYPE..END TYPE; binary/random files; OPTION EXPLICIT', 'basic19 basic20 basic21 basic22 basic23', {
        overview: 'Structured BASIC supports sequential text files (`OPEN "f.txt" FOR INPUT AS #1`), fixed-length random-access records, and C-struct-like user-defined types (`TYPE Student ... END TYPE`) with dot notation.',
        syntax: 'TYPE Point2D\n    X AS INTEGER\n    Y AS INTEGER\nEND TYPE\nDIM P AS Point2D\nP.X = 10: P.Y = 20',
        pitfalls: 'Always `CLOSE #1` after writing to a file so buffered data is flushed to disk.'
      }],
      ['Graphics, Memory (PEEK/POKE) & Retro Internals', 'SCREEN/PSET/LINE; PEEK & POKE; INKEY$ game loop; bitwise ops; interpreters & algorithms', 'basic24 basic25 basic26 basic27 basicP3', {
        overview: 'On 8-bit machines (C64, Apple II, TRS-80) and DOS QBasic, BASIC talked straight to hardware: `SCREEN` and `PSET`/`LINE`/`CIRCLE` drew graphics, `INKEY$` polled the keyboard without blocking, and `PEEK`/`POKE` read and wrote raw memory addresses.',
        syntax: 'SCREEN 12\nLINE (0, 0)-(100, 100), 15\nDO\n    K$ = INKEY$\nLOOP UNTIL K$ = CHR$(27)',
        pitfalls: 'In BASIC, `AND` and `OR` are BOTH bitwise and logical operators, and `TRUE` is `-1` (all bits set: `11111111...`), NOT `1`!'
      }]
    ]
  };

  const lessons = [
    // ==================== PERL (pl10..pl27, plP2, plP3) ====================
    L('pl10', 'perl', 1, 'use strict and use warnings', 'Modern Perl starts every file with `use strict;` (requiring `my` declarations) and `use warnings;` (flagging typos and uninitialized values at compile or run time).', {
      k: 'blank', code: 'use ___;\nuse warnings;\nmy $x = 42;\nprint "$x\\n";', ans: [['strict']], hint: 'Pragma that enforces lexical declarations and forbids symbolic references.'
    }, { pitfall: 'Without `use strict;`, misspelling `$count` as `$cuont` silently creates a brand-new undef global variable!' }),
    L('pl11', 'perl', 1, 'Scalar vs List Context', 'In Perl, an array evaluated in scalar context returns its element count, while in list context it returns its elements.', {
      k: 'predict', code: 'my @a = (10, 20, 30, 40);\nmy $n = @a;\nprint "$n\\n";', ans: ['4'], hint: 'Assigning @a to a scalar $n puts @a in scalar context.'
    }),
    L('pl12', 'perl', 1, 'push, pop, shift, unshift', '`push`/`pop` operate on the right (end) of an array; `unshift`/`shift` operate on the left (front).', {
      k: 'predict', code: 'my @q = ("a", "b");\npush @q, "c";\nmy $first = shift @q;\nprint "$first-$q[0]\\n";', ans: ['a-b'], hint: 'shift removes "a", leaving ("b", "c").'
    }),
    L('pl13', 'perl', 1, 'The default topic variable $_', 'In loops like `for (@list)` without an explicit loop variable, Perl aliases each element to `$_`, which functions like `print` and `s///` use by default.', {
      k: 'blank', code: 'my @words = ("hi", "perl");\nfor (@words) {\n    print "___\\n";\n}', ans: [['$_']], hint: 'The two-character default scalar topic variable.'
    }),
    L('pl14', 'perl', 2, 'split and join', '`split /pattern/, $str` breaks a string into a list; `join $sep, @list` glues a list back into a string.', {
      k: 'predict', code: 'my @parts = split /:/, "root:x:0";\nprint join("-", @parts[0, 2]), "\\n";', ans: ['root-0'], hint: 'Array slice @parts[0, 2] selects index 0 and index 2.'
    }),
    L('pl15', 'perl', 2, 'Regex modifiers /i, /x, and /e', '`/i` ignores case, `/x` allows whitespace and `#` comments inside complex regexes, and `/e` evaluates the replacement in `s///e` as executable Perl code!', {
      k: 'predict', code: 'my $s = "v2 and v5";\n$s =~ s/(\\d+)/$1 * 10/ge;\nprint "$s\\n";', ans: ['v20 and v50'], hint: 'The /e modifier evaluates $1 * 10 as Perl arithmetic for each match.'
    }),
    L('pl16', 'perl', 2, 'Subroutines and @_', 'Subroutine arguments arrive in the special array `@_`. The idiomatic first line unpacks them into lexical variables with `my ($a, $b) = @_;`.', {
      k: 'blank', code: 'sub triple {\n    my ($n) = ___;\n    return $n * 3;\n}\nprint triple(7), "\\n";', ans: [['@_']], hint: 'The array holding subroutine arguments.'
    }),
    L('pl17', 'perl', 2, 'References (\\) and Dereferencing', 'Prefixing a variable with `\\` takes a reference (a scalar pointer to an array, hash, or sub). Dereference with `@{$ref}` or arrow syntax `$ref->[0]`.', {
      k: 'predict', code: 'my @nums = (5, 10, 15);\nmy $ref = \\@nums;\nprint $ref->[1], "\\n";', ans: ['10'], hint: 'Index 1 of (5, 10, 15).'
    }),
    L('pl18', 'perl', 2, 'Anonymous Arrayrefs [...] and Hashrefs {...}', 'Square brackets `[...]` create an anonymous arrayref and curly braces `{...}` create an anonymous hashref — the building blocks of nested JSON-like data structures in Perl.', {
      k: 'predict', code: 'my $host = { ip => "10.0.0.5", ports => [22, 80, 443] };\nprint $host->{ports}[2], "\\n";', ans: ['443'], hint: 'Access key ports, then index 2.'
    }),
    L('pl19', 'perl', 2, 'Fixing a Hash Sigil Mistake', 'To access a single value in a hash `%cfg`, use the `$` sigil (`$cfg{key}`), never `%cfg{key}`.', {
      k: 'fix', code: 'my %cfg = (mode => "strict");\nprint %cfg{mode}, "\\n";', line: 2, ans: ['print $cfg{mode}, "\\n";', 'print $cfg{"mode"}, "\\n";'], hint: 'A single hash element is a scalar, so use $ instead of %.'
    }),
    P('plP2', 'perl', 2, 'Project: Nested Hash-of-Arrays Log Aggregator', 'Group user login events into a hash of arrayrefs using autovivification: `push @{ $by_user{$u} }, $ip;` automatically creates the arrayref on first sight!', {
      k: 'predict', code: 'my %by_user;\nfor my $row ("ada:10.0.0.1", "bob:10.0.0.2", "ada:10.0.0.9") {\n    my ($u, $ip) = split /:/, $row;\n    push @{ $by_user{$u} }, $ip;\n}\nprint scalar(@{ $by_user{ada} }), "\\n";', ans: ['2'], hint: 'ada appears twice in the input.'
    }, { deep: 'Autovivification automatically allocates intermediate hashrefs/arrayrefs when dereferenced in lvalue context.' }),
    L('pl20', 'perl', 2, 'Safe 3-Argument open and Lexical Filehandles', 'Always use 3-argument `open(my $fh, "<", $path) or die $!;`. Separating the mode `"<"` from `$path` prevents shell/pipe injection.', {
      k: 'blank', code: 'open(my $fh, ___, "data.txt") or die "Cannot open: $!";', ans: [['"<"', "'<'"]], hint: 'Read-only mode string as the second argument.'
    }),
    L('pl21', 'perl', 2, 'Functional Streams with map and grep', '`grep { cond } @list` filters elements where the block is true, and `map { expr } @list` transforms every element — both operate on `$_`.', {
      k: 'predict', code: 'my @res = map { $_ * 2 } grep { $_ > 2 } (1, 2, 3, 4);\nprint join(",", @res), "\\n";', ans: ['6,8'], hint: 'Filter > 2 gives (3, 4), then multiply each by 2.'
    }),
    L('pl22', 'perl', 2, 'Autosplit One-Liners (-a and @F)', 'Running `perl -ane \'print "$F[0]\\n"\'` enables autosplit mode (`-a`), splitting each line on whitespace into `@F` just like AWK!', {
      k: 'choice', q: 'In `perl -ane \'print $F[1]\'`, what does the `-a` flag do?', opts: ['Appends output to the input file', 'Autosplits each input line into the @F array', 'Enables ASCII-only regex matching', 'Aborts on the first warning'], a: 1
    }),
    L('pl23', 'perl', 3, 'system() List Form vs Shell Form', 'Calling `system("ls", $user_dir)` with multiple arguments bypasses `/bin/sh` completely, eliminating command injection vulnerabilities.', {
      k: 'choice', q: 'Why is `system("grep", $pat, $file)` safer than `system("grep $pat $file")`?', opts: ['It runs faster because it uses threads', 'It bypasses the shell so metacharacters in $pat cannot execute commands', 'It automatically encrypts $file', 'It captures stdout into $_'], a: 1
    }),
    L('pl24', 'perl', 3, 'Packages and Modules', 'A `package Name;` declares a namespace. Modules live in `.pm` files matching the package path and MUST end with a truthy value (`1;`) so `use` succeeds.', {
      k: 'blank', code: 'package Math::Util;\nuse strict;\nuse warnings;\nsub double { $_[0] * 2 }\n___;', ans: [['1']], hint: 'Every Perl module must return a true value at the end of the file.'
    }),
    L('pl25', 'perl', 3, 'Blessed OOP (bless)', 'In Perl 5, `bless $hashref, $class` associates a reference with a package so `$obj->method()` dispatches to `Class::method($obj, ...)`.', {
      k: 'predict', code: 'package Box;\nsub new { my ($c, $v) = @_; bless { v => $v }, $c }\nsub get { my ($self) = @_; $self->{v} }\npackage main;\nmy $b = Box->new(99);\nprint $b->get(), "\\n";', ans: ['99'], hint: 'Box->new(99) stores v => 99 and $b->get() retrieves it.'
    }),
    L('pl26', 'perl', 3, 'Exception Handling with eval and $@', 'Wrapping code in `eval { ... };` catches `die` exceptions without crashing the process; the error message is stored in `$@`.', {
      k: 'blank', code: 'eval { die "boom\\n"; };\nif (___) {\n    print "Caught error\\n";\n}', ans: [['$@']], hint: 'Special variable holding the last eval exception message.'
    }),
    L('pl27', 'perl', 3, 'Taint Mode (-T) for Security', 'Running `perl -T` marks all external input (CLI args, env vars, files, sockets) as tainted. Perl refuses to pass tainted data to `system`, `open` for writing, or `eval` until untainted by capturing with a validating regex.', {
      k: 'choice', q: 'Under `perl -T` (Taint Mode), how do you legitimately untaint a validated username `$u`?', opts: ['Call `untaint($u)` from core Perl', 'Assign it to a new `my` variable', 'Match it against a strict regex and use the captured `$1`', 'Pass it through `chomp($u)`'], a: 2
    }),
    P('plP3', 'perl', 3, 'Project: Taint-Safe Validator & Method Dispatch', 'Combine regex validation (untainting into `$1`) with a blessed object method to safely construct a validated hostname record.', {
      k: 'predict', code: 'package Host;\nsub new {\n    my ($cls, $raw) = @_;\n    die "bad" unless $raw =~ /^([a-z0-9.-]+)$/i;\n    bless { name => lc($1) }, $cls;\n}\nsub name { $_[0]->{name} }\npackage main;\nmy $h = Host->new("API.Local");\nprint $h->name(), "\\n";', ans: ['api.local'], hint: '$1 captures "API.Local" and lc() lowercases it.'
    }),

    // ==================== AWK (awk9..awk27, awkP2, awkP3) ====================
    L('awk9', 'awk', 1, 'Last Field ($NF) and Field Count (NF)', '`NF` is the number of fields on the current line, so `$NF` is the last field and `$(NF-1)` is the second-to-last field.', {
      k: 'predict', code: '# Input: alpha beta gamma delta\n{ print NF, $NF }', ans: ['4 delta'], hint: '4 fields; the 4th field is delta.'
    }),
    L('awk10', 'awk', 1, 'Output Field Separator (OFS)', 'Commas in `print $1, $2` output `OFS` (default space). Setting `OFS=","` in `BEGIN` turns space-separated logs into clean CSV!', {
      k: 'blank', code: 'BEGIN { ___ = "," }\n{ print $1, $2 }', ans: [['OFS']], hint: 'Built-in variable for Output Field Separator.'
    }),
    L('awk11', 'awk', 1, 'Range Patterns (/start/,/end/)', 'Two patterns separated by a comma match every record from the line matching the first pattern through the line matching the second.', {
      k: 'choice', q: 'What does `awk \'/BEGIN/,/END/\' file.txt` print?', opts: ['Only lines containing both BEGIN and END', 'Every line from a line matching BEGIN through a line matching END (inclusive)', 'Only the line numbers of BEGIN and END', 'Nothing, because there is no { action } block'], a: 1
    }),
    L('awk12', 'awk', 2, 'Field Regex Matching (~ and !~)', 'To test a regex against a specific column instead of the whole line, use `$2 ~ /pattern/` (matches) or `$2 !~ /pattern/` (does not match).', {
      k: 'blank', code: '$2 ___ /^200$/ { ok++ }\nEND { print ok }', ans: [['~']], hint: 'The regex match operator in AWK.'
    }),
    L('awk13', 'awk', 2, 'String Functions: length, substr, index', 'AWK strings are 1-indexed: `substr(s, start, len)` extracts a slice, `length(s)` returns character count, and `index(s, sub)` returns the 1-based position (or 0 if absent).', {
      k: 'predict', code: 'BEGIN { print substr("security", 1, 3), index("security", "cur") }', ans: ['sec 3'], hint: '1-based: chars 1..3 are "sec", and "cur" starts at position 3.'
    }),
    L('awk14', 'awk', 2, 'In-Place Substitution with sub and gsub', '`sub(/re/, repl, target)` replaces the first match in `target`; `gsub` replaces ALL matches and returns the count of replacements.', {
      k: 'predict', code: 'BEGIN {\n    s = "a-b-c"\n    n = gsub(/-/, ":", s)\n    print s, n\n}', ans: ['a:b:c 2'], hint: 'Two hyphens are replaced by colons.'
    }),
    L('awk15', 'awk', 2, 'Splitting Strings with split()', '`split(str, arr, sep)` breaks `str` into 1-indexed elements `arr[1]`, `arr[2]`, ... and returns the number of pieces.', {
      k: 'predict', code: 'BEGIN {\n    n = split("10.0.4.9", oct, ".")\n    print n, oct[4]\n}', ans: ['4 9'], hint: '4 octets; the 4th element is 9.'
    }),
    L('awk16', 'awk', 2, 'Iterating Arrays with for (k in arr)', 'Loop over all keys of an associative array with `for (k in arr)`. Note that iteration order in POSIX AWK is arbitrary (hash order).', {
      k: 'blank', code: '{ c[$1]++ }\nEND {\n    for (k ___ c) print k, c[k]\n}', ans: [['in']], hint: 'Keyword to iterate keys of an associative array.'
    }),
    L('awk17', 'awk', 2, 'Safe Membership Testing (k in arr)', 'Checking `if (arr[k])` silently creates an empty entry for `k`! Always use `if (k in arr)` to test existence without mutating the array.', {
      k: 'fix', code: 'BEGIN {\n    a["ssh"] = 22\n    if (a["ftp"]) print "found"\n    print length(a)\n}', line: 3, ans: ['if ("ftp" in a) print "found"'], hint: 'Use the `in` operator to avoid inserting "ftp" into array `a`.'
    }, { pitfall: 'In the buggy code, `length(a)` becomes 2 even though `"ftp"` was never assigned!' }),
    L('awk18', 'awk', 2, 'Deleting Entries and Deduplicating Lines', '`delete arr[k]` removes a key. Meanwhile, the famous one-liner `!seen[$0]++` prints only the first occurrence of every unique line while preserving order!', {
      k: 'choice', q: 'Why does `awk \'!seen[$0]++\' file.txt` remove duplicate lines without sorting?', opts: ['Because `seen` is a built-in keyword', 'First time a line appears, `seen[$0]` is 0 (`!0` is true -> prints), then `++` makes it 1 so duplicates are false', 'It sorts the file in RAM first', 'It deletes lines from disk in place'], a: 1
    }),
    P('awkP2', 'awk', 2, 'Project: HTTP Status Code Histogram', 'Aggregate status codes from a web log into an associative array and print the count of 500 errors.', {
      k: 'predict', code: '# Input lines:\n# GET / 200\n# POST /api 500\n# GET /img 200\n# GET /db 500\n{ code[$3]++ }\nEND { print code[200], code[500] }', ans: ['2 2'], hint: 'Two 200 responses and two 500 responses.'
    }),
    L('awk19', 'awk', 2, 'Formatted Output with printf', '`printf` works like C\'s `printf` (`%-10s`, `%5d`, `%.2f`) and does NOT append a newline automatically — include `\\n` explicitly.', {
      k: 'predict', code: 'BEGIN { printf "%s=%.1f\\n", "avg", 7 / 2 }', ans: ['avg=3.5'], hint: '7 / 2 is 3.5 formatted to 1 decimal place.'
    }),
    L('awk20', 'awk', 2, 'Skipping Records with next', '`next` immediately stops processing rules for the current record and reads the next input line — ideal for skipping headers or comments.', {
      k: 'blank', code: '/^#/ { ___ }\n{ count++ }\nEND { print count }', ans: [['next']], hint: 'Statement that skips remaining rules and advances to the next line.'
    }),
    L('awk21', 'awk', 2, 'C-Style Loops in AWK', 'Inside any `{ action }` block, AWK supports `for (i = 1; i <= NF; i++)`, `while`, `break`, and `continue`.', {
      k: 'predict', code: '# Input: 2 4 6\n{ s = 0; for (i = 1; i <= NF; i++) s += $i; print s }', ans: ['12'], hint: '2 + 4 + 6.'
    }),
    L('awk22', 'awk', 3, 'User-Defined Functions & Local Variables', 'AWK functions are declared with `function name(arg1, local1)`. Because AWK has no `local` keyword, extra parameters not passed by callers act as local variables!', {
      k: 'predict', code: 'function sq(x,   tmp) {\n    tmp = x * x\n    return tmp\n}\nBEGIN { tmp = 99; print sq(4), tmp }', ans: ['16 99'], hint: 'Listing tmp in the parameter list keeps it local so outer tmp stays 99.'
    }),
    L('awk23', 'awk', 3, 'Passing Shell Variables Safely with -v', 'Never interpolate shell variables directly into AWK source (`\'$1 == "\'$VAR\'"\'`) — pass them safely with `-v target="$VAR"`.', {
      k: 'choice', q: 'How should you pass a shell variable `$PORT` into an AWK script safely?', opts: ['Use `awk -v p="$PORT" \'$2 == p\' file`', 'Write `$PORT` directly inside single quotes', 'Export `OFS=$PORT`', 'Use `awk -F "$PORT"`'], a: 0
    }),
    L('awk24', 'awk', 3, 'Multi-File Joins with NR == FNR', '`NR` is the global line number across all files; `FNR` resets to 1 for each new file. Therefore `NR == FNR` is true ONLY while reading the FIRST file!', {
      k: 'blank', code: 'NR == ___ { roles[$1] = $2; next }\n$1 in roles { print $1, roles[$1] }', ans: [['FNR']], hint: 'Per-file record number variable.'
    }, { deep: 'This 2-line pattern implements an O(N + M) hash join between two files without loading the second file into memory.' }),
    L('awk25', 'awk', 3, 'Custom Record Separator (RS) for Multi-Line Blocks', 'Setting `RS = ""` (empty string) tells AWK to treat blank-line-separated paragraphs as single records — perfect for parsing INI stanzas or email headers.', {
      k: 'choice', q: 'What does setting `RS = ""` in AWK\'s `BEGIN` block do?', opts: ['Reads the entire file as one giant line', 'Splits input into paragraph records separated by one or more blank lines', 'Disables field splitting', 'Causes a syntax error'], a: 1
    }),
    L('awk26', 'awk', 3, 'Reading Command Output via Pipe & getline', 'AWK can run external commands and read their output line by line using `"cmd" | getline var`, and always closes the pipe with `close("cmd")`.', {
      k: 'choice', q: 'Why should you call `close(cmd)` after using `cmd | getline` in a loop?', opts: ['To flush stdout to disk', 'To avoid exhausting the OS open file-descriptor limit and to re-run the command cleanly', 'Because AWK deletes the file otherwise', 'To sort the output'], a: 1
    }),
    L('awk27', 'awk', 3, 'ENVIRON Array & Exit Codes', 'AWK exposes environment variables via the built-in `ENVIRON["HOME"]` array, and `exit 1` jumps to `END` (if not already in `END`) and sets the process exit status.', {
      k: 'choice', q: 'What happens when `exit 1` is called inside a normal AWK action block?', opts: ['AWK immediately terminates and skips the END block', 'AWK jumps to the END block, then exits with status 1', 'AWK skips to the next line', 'AWK prints "1" and continues'], a: 1
    }),
    P('awkP3', 'awk', 3, 'Project: Security Auth Log Brute-Force Detector', 'Count failed SSH login attempts per IP and alert when an IP reaches 3 or more failures.', {
      k: 'predict', code: '# Input:\n# FAIL 10.0.0.9\n# OK 10.0.0.1\n# FAIL 10.0.0.9\n# FAIL 10.0.0.9\n$1 == "FAIL" { fails[$2]++ }\nEND { for (ip in fails) if (fails[ip] >= 3) print "ALERT", ip, fails[ip] }', ans: ['ALERT 10.0.0.9 3'], hint: '10.0.0.9 fails 3 times.'
    }),
    // ==================== SED (sed9..sed27, sedP2, sedP3) ====================
    L('sed9', 'sed', 1, 'The sed Execution Cycle', 'For each line, sed strips the newline, loads the line into Pattern Space, runs all matching commands in order, prints Pattern Space (unless `-n`), and clears it.', {
      k: 'choice', q: 'Why can `sed` process a 50 GB log file using only a few kilobytes of RAM?', opts: ['It compresses the file automatically', 'It streams one line at a time through Pattern Space instead of loading the entire file', 'It uses a GPU buffer', 'It skips every other line'], a: 1
    }),
    L('sed10', 'sed', 1, 'Negating an Address with !', 'Appending `!` to an address applies the command to every line that does NOT match. For example, `/^#/!s/foo/bar/g` skips comment lines!', {
      k: 'blank', code: '# Substitute only on non-comment lines\nsed \'/^#/___s/http/https/g\' cfg.txt', ans: [['!']], hint: 'Single character that negates a sed address.'
    }),
    L('sed11', 'sed', 1, 'Chaining Multiple Commands (-e or ;)', 'Run multiple sed commands in one pass by separating them with `;` or passing multiple `-e` flags.', {
      k: 'predict', code: '# Input: hello world\nsed -e \'s/hello/hi/\' -e \'s/world/sed/\'', ans: ['hi sed'], hint: 'First command turns hello->hi, second turns world->sed.'
    }),
    L('sed12', 'sed', 2, 'In-Place Editing (-i)', '`-i` edits the file in place instead of printing to stdout. Adding a suffix like `-i.bak` saves a backup copy before modifying.', {
      k: 'choice', q: 'What does `sed -i.bak \'s/dev/prod/g\' app.conf` do?', opts: ['Only edits files ending in .bak', 'Modifies app.conf in place and saves the original as app.conf.bak', 'Deletes app.conf', 'Prints a diff without touching app.conf'], a: 1
    }),
    L('sed13', 'sed', 2, 'Stopping Early with q (Quit)', 'The `q` command prints the current pattern space (unless `-n`) and immediately exits — making `sed 5q file` a fast equivalent of `head -n 5` on huge files.', {
      k: 'blank', code: '# Stop reading after line 10\nsed \'10___\' huge.log', ans: [['q']], hint: 'Single-letter command to quit sed.'
    }),
    L('sed14', 'sed', 2, 'Fixing a BRE Capture Group Error', 'In default Basic Regular Expressions (without `-E`), parentheses must be escaped `\\(...\\)` to capture, OR you must pass `-E`.', {
      k: 'fix', code: 'sed \'s/([0-9]+)/[\\1]/\' nums.txt', line: 1, ans: ['sed -E \'s/([0-9]+)/[\\1]/\' nums.txt', 'sed \'s/\\([0-9]\\+\\)/[\\1]/\' nums.txt', 'sed \'s/\\([0-9]*\\)/[\\1]/\' nums.txt'], hint: 'Add -E to enable Extended Regular Expressions.'
    }),
    L('sed15', 'sed', 2, 'Character Transliteration (y///)', '`y/abc/ABC/` maps each character in the first set to the corresponding character in the second set (like `tr`), with no regex overhead.', {
      k: 'predict', code: '# Input: cab\nsed \'y/abc/123/\'', ans: ['312'], hint: 'c->3, a->1, b->2.'
    }),
    L('sed16', 'sed', 2, 'Inserting (i) and Appending (a) Lines', '`i` inserts a line BEFORE the matched line; `a` appends a line AFTER the matched line; `c` replaces the entire matched line.', {
      k: 'choice', q: 'Which sed command inserts a header line BEFORE line 1 of a file?', opts: ['1a # Header', '1i # Header', '1d # Header', '1y # Header'], a: 1
    }),
    L('sed17', 'sed', 2, 'Combining s/// with the p Flag and -n', '`sed -n \'s/pattern/repl/p\'` prints ONLY lines where a substitution actually occurred — a clean filter + transform in one step!', {
      k: 'blank', code: '# Print only lines where ERROR was replaced\nsed -n \'s/ERROR/ALERT/___\' app.log', ans: [['p']], hint: 'Flag on s/// that prints only when a substitution succeeds.'
    }),
    L('sed18', 'sed', 2, 'Reading (r) and Writing (w) Files', '`w out.txt` writes matching lines to another file, while `/MARKER/r snippet.txt` injects an entire external file right after `/MARKER/`.', {
      k: 'choice', q: 'What does `sed -n \'/CRITICAL/w alerts.log\' sys.log` do?', opts: ['Overwrites sys.log with alerts.log', 'Writes every line matching CRITICAL from sys.log into alerts.log', 'Appends sys.log to the end of alerts.log', 'Counts CRITICAL lines'], a: 1
    }),
    P('sedP2', 'sed', 2, 'Project: Config Sanitizer Pipeline', 'Strip blank lines and `#` comments, then mask any `password=...` value with `password=***`.', {
      k: 'predict', code: '# Input:\n# # comment\n# user=ada\n# password=secret\nsed \'/^#/d; s/password=.*/password=***/\'', ans: ['user=ada\npassword=***'], hint: 'Line 1 is deleted, line 2 is unchanged, line 3 is masked.'
    }),
    L('sed19', 'sed', 2, 'Multi-Line Append with N', 'Uppercase `N` reads the next input line and appends it to Pattern Space separated by a literal `\\n`, allowing patterns to span two lines!', {
      k: 'predict', code: '# Input:\n# foo\n# bar\nsed \'N; s/\\n/:/\'', ans: ['foo:bar'], hint: 'N joins foo and bar with \\n, then s replaces \\n with :.'
    }),
    L('sed20', 'sed', 3, 'Guarding N on the Last Line ($!N)', 'On the final line of input, `N` has nothing left to read and aborts the script in POSIX sed. Guarding with `$!N` prevents losing the last line.', {
      k: 'blank', code: '# Safely pair lines without dropping an odd final line\nsed \'___N; s/\\n/ /\' list.txt', ans: [['$!']], hint: 'Address meaning "not on the last line".'
    }),
    L('sed21', 'sed', 3, 'P (Print First Line) and D (Delete First Line)', '`P` prints only up to the first `\\n` in Pattern Space; `D` deletes up to the first `\\n` and restarts the script on the remaining Pattern Space without reading a new line.', {
      k: 'choice', q: 'How does uppercase `D` differ from lowercase `d` when Pattern Space holds two lines `A\\nB`?', opts: ['`D` deletes the whole file', '`D` deletes only up to the first newline (`A\\n`) and restarts the cycle on `B`', '`D` prints `A` before deleting', 'They are identical'], a: 1
    }),
    L('sed22', 'sed', 3, 'Sliding Window with N; P; D', 'Combining `N`, `P`, and `D` keeps a 2-line sliding window in Pattern Space — enabling cross-line regex searches like collapsing consecutive duplicate lines!', {
      k: 'choice', q: 'In the classic sliding-window idiom `N; /^\\(.*\\)\\n\\1$/!P; D`, what does it emulate?', opts: ['sort -u', 'uniq (collapsing adjacent duplicate lines)', 'wc -l', 'cut -d: -f1'], a: 1
    }),
    L('sed23', 'sed', 3, 'Command Grouping with { ... }', 'Curly braces `{ cmd1; cmd2; }` apply multiple commands to a single address or range without repeating the address.', {
      k: 'blank', code: '/^\\[db\\]/,/^$/ ___ s/localhost/10.0.0.5/; s/5432/6432/ }', ans: [['{']], hint: 'Opening brace for grouping multiple commands under one address.'
    }),
    L('sed24', 'sed', 3, 'Hold Space Basics (h, H, g, G, x)', 'sed\'s second buffer is the Hold Space: `h`/`H` copy/append Pattern -> Hold; `g`/`G` copy/append Hold -> Pattern; `x` exchanges (swaps) them.', {
      k: 'choice', q: 'Which command SWAPS the contents of Pattern Space and Hold Space?', opts: ['h', 'g', 'x', 's'], a: 2
    }),
    L('sed25', 'sed', 3, 'Reversing a File with Hold Space (tac)', 'The legendary 3-command idiom `sed \'1!G; h; $!d\'` builds the reversed file inside Hold Space and prints it only on the last line `$`!', {
      k: 'predict', code: '# Input:\n# A\n# B\n# C\nsed \'1!G; h; $!d\'', ans: ['C\nB\nA'], hint: 'Each new line gets the accumulated Hold Space appended beneath it.'
    }, { deep: 'Line 1: H="A". Line 2: P="B\\nA" -> H="B\\nA". Line 3: P="C\\nB\\nA" -> printed because it is $!' }),
    L('sed26', 'sed', 3, 'Labels (:lbl) and Unconditional Branch (b)', '`:loop` defines a label and `b loop` jumps to it — letting sed loop over multi-line continuations (like lines ending in `\\`).', {
      k: 'blank', code: '# Join lines ending with backslash\nsed \':a; /\\\\$/ { N; s/\\\\\\n//; ___ a }\' script.sh', ans: [['b']], hint: 'Single-letter command to branch unconditionally to label `a`.'
    }),
    L('sed27', 'sed', 3, 'Conditional Branch on Substitution (t)', '`t label` jumps to `label` ONLY if a `s///` command succeeded since the last input line or `t` — powering iterative transformations like adding thousands commas.', {
      k: 'choice', q: 'When does `t again` jump to `:again` in a sed script?', opts: ['Always', 'Only if at least one `s///` substitution succeeded since the last line read or `t`', 'Only on the last line `$`', 'Only when Hold Space is empty'], a: 1
    }),
    P('sedP3', 'sed', 3, 'Project: Iterative Thousand-Separator Formatter', 'Using `:a`, regex capture, and `t a`, `sed -E \':a; s/([0-9])([0-9]{3})\\b/\\1,\\2/; t a\'` inserts commas right-to-left until no more 4-digit runs remain. What does it output for `1234567`?', {
      k: 'predict', code: '# Input: 1234567\nsed -E \':a; s/([0-9])([0-9]{3})\\b/\\1,\\2/; t a\'', ans: ['1,234,567'], hint: 'Pass 1: 1234,567. Pass 2: 1,234,567. Pass 3: no match -> stop.'
    }),

    // ==================== FISH (fi4..fi27, fiP1, fiP2, fiP3) ====================
    L('fi4', 'fish', 1, 'Variable Scopes: -l, -g, -U, -x', 'fish makes variable scoping explicit: `-l` (local to block/function), `-g` (global to session), `-U` (universal — persisted across all fish sessions!), and `-x` (exported to child processes).', {
      k: 'choice', q: 'Which `set` flag persists a variable automatically across all future fish shell sessions?', opts: ['-l (local)', '-g (global)', '-U (universal)', '-e (erase)'], a: 2
    }),
    L('fi5', 'fish', 1, 'Erasing Variables and Checking $status', '`set -e var` erases a variable, and `$status` (not `$?`) holds the exit code of the previous command (`0` = success).', {
      k: 'blank', code: 'ls /nonexistent 2>/dev/null\necho "Exit code:" ___', ans: [['$status']], hint: 'fish\'s built-in variable for the previous command\'s exit code.'
    }),
    L('fi6', 'fish', 1, 'Fixing Bash-Style Assignment in fish', 'fish intentionally rejects `VAR=value` assignments (except as per-command env prefixes). Always use `set VAR value`.', {
      k: 'fix', code: 'GREETING="Hello fish"\necho $GREETING', line: 1, ans: ['set GREETING "Hello fish"', 'set -l GREETING "Hello fish"'], hint: 'Use `set` with spaces instead of `=`.'
    }),
    L('fi7', 'fish', 1, 'Every Variable is a List (1-Based Indexing)', 'In fish, every variable is a list. Elements are space-separated in `set`, indexed starting at `1`, and negative indices count from the end (`-1` is the last element).', {
      k: 'predict', code: 'set colors red green blue\necho $colors[1] $colors[-1]', ans: ['red blue'], hint: 'Index 1 is red; index -1 is the last item (blue).'
    }),
    L('fi8', 'fish', 1, 'List Slicing and count', 'Slice a list with `$list[2..4]` and count its elements with `count $list`.', {
      k: 'predict', code: 'set nums 10 20 30 40\necho (count $nums) $nums[2..3]', ans: ['4 20 30'], hint: '4 elements total; indices 2 and 3 are 20 and 30.'
    }),
    L('fi9', 'fish', 1, 'Command Substitution with (cmd)', 'fish uses clean parentheses `(cmd)` (or `$(cmd)` in fish 3.4+) for command substitution, and splits output strictly on newlines — never on spaces!', {
      k: 'blank', code: 'set today ___\necho "Date: $today"', ans: [['(date +%F)', '$(date +%F)']], hint: 'Wrap `date +%F` in command substitution parentheses.'
    }),
    L('fi10', 'fish', 2, 'Cartesian Product Expansion', 'Concatenating two adjacent lists in fish automatically expands their Cartesian product — great for generating file paths or test matrices!', {
      k: 'predict', code: 'set a x y\nset b 1 2\necho $a$b', ans: ['x1 y1 x2 y2'], hint: 'fish pairs each element of $a with each element of $b (first list varies fastest).'
    }),
    P('fiP1', 'fish', 2, 'Project: Multi-Extension Path Builder', 'Use fish list expansion and `count` to build and count a set of config filenames.', {
      k: 'predict', code: 'set envs dev prod\nset files config_$envs.toml\necho (count $files) $files[2]', ans: ['2 config_prod.toml'], hint: 'config_dev.toml and config_prod.toml.'
    }),
    L('fi11', 'fish', 2, 'if / else if / else / end & test', 'fish conditions run any command (often `test`) and branch on exit status `0`, ending every block uniformly with `end`.', {
      k: 'blank', code: 'set n 10\nif test $n -gt 5\n    echo big\n___', ans: [['end']], hint: 'Universal block-closing keyword in fish.'
    }),
    L('fi12', 'fish', 2, 'Chaining with and, or, not', 'Readable English combinators `and`, `or`, `not` (as well as `&&`, `||`, `!`) chain commands by exit status.', {
      k: 'predict', code: 'false; or echo "fallback"; and echo "ok"', ans: ['fallback\nok'], hint: 'false fails -> `or` runs fallback (succeeds) -> `and` runs ok.'
    }),
    L('fi13', 'fish', 2, 'Pattern Matching with switch / case', 'fish\'s `switch` supports glob wildcards (`*`, `?`) and multiple patterns per `case`, with NO fall-through (`break` is not needed).', {
      k: 'predict', code: 'set f "report.pdf"\nswitch $f\n    case "*.txt" "*.md"\n        echo text\n    case "*.pdf"\n        echo pdf\n    case "*"\n        echo other\nend', ans: ['pdf'], hint: 'Matches the "*.pdf" case.'
    }),
    L('fi14', 'fish', 2, 'while Loops and Reading Lines', 'Use `while read -l line` to stream stdin line-by-line cleanly without losing whitespace.', {
      k: 'choice', q: 'Why is `while read -l line` preferred over `for line in (cat file)` for huge files?', opts: ['`for` cannot read files', '`while read` streams one line at a time without loading the whole file into a list in RAM', '`read` automatically sorts lines', '`for` only works on numbers'], a: 1
    }),
    L('fi15', 'fish', 2, 'Functions and $argv', 'Define functions with `function name ... end`. Arguments arrive in the `$argv` list (`$argv[1]`, `$argv[2]`, ...).', {
      k: 'predict', code: 'function hi\n    echo "Hi $argv[1]"\nend\nhi Ada', ans: ['Hi Ada'], hint: '$argv[1] is Ada.'
    }),
    L('fi16', 'fish', 2, 'Autoloaded Functions (~/.config/fish/functions/)', 'Placing `foo.fish` in `~/.config/fish/functions/` tells fish to load `foo` lazily only the first time you run it — keeping shell startup lightning fast.', {
      k: 'choice', q: 'Where does fish look to autoload a function named `mkcd` on demand?', opts: ['/etc/bashrc', '~/.config/fish/functions/mkcd.fish', '~/.fish_aliases', '/usr/bin/mkcd.sh'], a: 1
    }),
    L('fi17', 'fish', 2, 'Abbreviations (abbr) vs Aliases', 'Unlike aliases, abbreviations (`abbr -a gst "git status"`) expand right on your command line when you press Space or Enter — so your history records the real command!', {
      k: 'blank', code: '# Create an abbreviation that expands `ll` to `ls -la`\n___ -a ll "ls -la"', ans: [['abbr']], hint: 'fish builtin for interactive command abbreviations.'
    }),
    L('fi18', 'fish', 3, 'Event Handlers (--on-event / --on-variable)', 'fish functions can automatically fire when a variable changes (`--on-variable PWD`) or when a process exits (`--on-process-exit`).', {
      k: 'choice', q: 'What does `function show_dir --on-variable PWD; ls; end` do?', opts: ['Runs `ls` only when you log out', 'Automatically runs `ls` every time you change directories (`cd`)', 'Changes `PWD` to `ls`', 'Disables the `cd` command'], a: 1
    }),
    P('fiP2', 'fish', 2, 'Project: Safe Wrapper Function with Argument Guard', 'Write a function that checks `count $argv` and returns exit code `1` if missing an argument.', {
      k: 'predict', code: 'function greet\n    if test (count $argv) -eq 0\n        echo "usage: greet NAME"\n        return 1\n    end\n    echo "Hello $argv[1]"\nend\ngreet', ans: ['usage: greet NAME'], hint: 'Called with 0 args, so count $argv is 0.'
    }),
    L('fi19', 'fish', 2, 'Built-in string Command (replace, split, join)', 'fish\'s built-in `string` handles splitting, joining, trimming, and PCRE2 regexes in-process with zero subshell overhead.', {
      k: 'predict', code: 'string replace -a "-" "_" "a-b-c"', ans: ['a_b_c'], hint: '-a replaces all occurrences of "-" with "_".'
    }),
    L('fi20', 'fish', 2, 'Regex Matching with string match -r', '`string match -r` matches PCRE2 regular expressions and sets exit status `0` on match, `1` on no match.', {
      k: 'predict', code: 'string match -r "[0-9]+" "port=8443"', ans: ['8443'], hint: 'Extracts the first run of digits.'
    }),
    L('fi21', 'fish', 2, 'Floating-Point Math with math', 'fish includes a built-in `math` command supporting floats, powers (`^`), and functions (`sqrt`, `ceil`, `round`).', {
      k: 'predict', code: 'math "2 ^ 8"', ans: ['256'], hint: '2 to the 8th power.'
    }),
    L('fi22', 'fish', 3, 'Pipeline Exit Codes ($pipestatus)', '`$pipestatus` is a list containing the exit status of EVERY command in the last pipeline — just like Bash\'s `${PIPESTATUS[@]}`.', {
      k: 'choice', q: 'After running `false | true`, what does `$pipestatus` contain?', opts: ['0', '1', '1 0', '0 1'], a: 2
    }),
    L('fi23', 'fish', 3, 'Process Substitution with psub', 'Where Bash uses `<(cmd)`, fish uses `(cmd | psub)` to pass a command\'s output as a temporary filename to tools like `diff`.', {
      k: 'blank', code: 'diff (sort a.txt | ___) (sort b.txt | psub)', ans: [['psub']], hint: 'fish builtin that creates a temporary FIFO/file for process substitution.'
    }),
    L('fi24', 'fish', 3, 'Writing Custom Tab Completions (complete -c)', '`complete -c mytool -s v -l verbose -d "Enable verbose logs"` registers instant, self-documenting tab completions for any CLI.', {
      k: 'blank', code: '___ -c deploy -l env -xa "dev prod" -d "Target environment"', ans: [['complete']], hint: 'fish builtin for registering tab completions.'
    }),
    L('fi25', 'fish', 3, 'Parsing CLI Flags with argparse', 'The built-in `argparse` parses short/long flags inside functions and creates `$_flag_name` variables automatically.', {
      k: 'choice', q: 'Inside a fish function, after `argparse "v/verbose" "p/port=" -- $argv`, where is the value of `--port 8080` stored?', opts: ['$port', '$_flag_port', '$argv[port]', '$OPT_PORT'], a: 1
    }),
    L('fi26', 'fish', 3, 'Managing PATH Safely with fish_add_path', '`fish_add_path ~/.local/bin` prepends a directory to `PATH` idempotently (no duplicates!) and persists it cleanly.', {
      k: 'choice', q: 'Why is `fish_add_path ~/bin` preferred over `set -U PATH ~/bin $PATH`?', opts: ['`set -U` cannot store paths', '`fish_add_path` avoids duplicate entries and safely updates `fish_user_paths` without clobbering system `PATH`', '`fish_add_path` compiles binaries', 'They are identical'], a: 1
    }),
    L('fi27', 'fish', 3, 'Customizing Prompts (fish_prompt & set_color)', 'Your prompt is simply a function named `fish_prompt` that prints text using `set_color` and `prompt_pwd`.', {
      k: 'blank', code: 'function ___\n    echo (set_color green)(prompt_pwd)(set_color normal)"> "\nend', ans: [['fish_prompt']], hint: 'Special function name that fish calls to draw the left prompt.'
    }),
    P('fiP3', 'fish', 3, 'Project: Log Filter with string & math', 'Combine `string split` and `math` to compute the percentage of passing checks.', {
      k: 'predict', code: 'set pair (string split "/" "3/4")\nmath "$pair[1] * 100 / $pair[2]"', ans: ['75'], hint: '3 * 100 / 4 = 75.'
    }),
    // ==================== BATCH (bat4..bat27, batP1, batP2, batP3) ====================
    L('bat4', 'batch', 1, 'Comments with rem and Quoting set', '`rem` marks a comment line in Batch (unlike `//` or `#`). When setting variables, wrap the whole assignment in quotes `set "VAR=value"` with no spaces around `=` so trailing spaces never sneak into your value.', {
      k: 'fix', code: '@echo off\n// Configure port\nset "PORT=8080"\necho %PORT%', line: 2, ans: ['rem Configure port', 'REM Configure port'], hint: 'Replace // with the Batch comment keyword `rem`.'
    }, { pitfall: 'In Batch, `set PORT = 8080` literally creates a variable named `"PORT "` with value `" 8080"` — never put spaces around `=`!' }),
    L('bat5', 'batch', 1, 'Hiding Commands with @echo off & Blank Lines', 'Prefixing a command with `@` suppresses echoing that line; `@echo off` at line 1 silences the entire script. Use `echo.` to print a blank line.', {
      k: 'blank', code: '___ off\necho Starting backup...', ans: [['@echo']], hint: 'Suppresses echoing of the command itself and all following commands.'
    }),
    L('bat6', 'batch', 1, 'Script Arguments (%0..%9 and %*)', '`%0` is the script path, `%1` through `%9` are positional arguments, and `%*` expands to all arguments.', {
      k: 'predict', code: '@echo off\nrem Run as: greet.bat Ada Lovelace\necho %2, %1', ans: ['Lovelace, Ada'], hint: '%1 is Ada, %2 is Lovelace.'
    }),
    L('bat7', 'batch', 1, 'Path Modifiers (%~dp0, %~nx1)', 'Argument modifiers extract path parts: `%~dp0` is the drive + directory of the running `.bat` file (with trailing backslash), and `%~nx1` is the filename + extension of `%1`.', {
      k: 'choice', q: 'What does `%~dp0` expand to inside a Windows batch script?', opts: ['The current working directory', 'The drive letter and folder path where the `.bat` script itself lives', 'The Windows System32 directory', 'The first command-line argument without quotes'], a: 1
    }),
    L('bat8', 'batch', 1, 'Integer Arithmetic with set /a', '`set /a` evaluates 32-bit signed integer expressions (`+`, `-`, `*`, `/`, `%`, bitwise `& | ^`). Note that inside `set /a`, variable names do not even need `%`!', {
      k: 'predict', code: '@echo off\nset /a X=5\nset /a Y=X * 4 + 2\necho %Y%', ans: ['22'], hint: '5 * 4 + 2 = 22.'
    }),
    L('bat9', 'batch', 2, 'Substring Slicing & Replace (%VAR:~s,n%)', '`%VAR:~start,len%` extracts a substring (0-indexed), and `%VAR:old=new%` replaces text inside a variable.', {
      k: 'predict', code: '@echo off\nset W=cybersecurity\necho %W:~0,5%', ans: ['cyber'], hint: 'Start at index 0, take 5 characters.'
    }),
    P('batP1', 'batch', 2, 'Project: Date Stamp & Backup Filename Builder', 'Combine `set` replacement and string concatenation to turn `2026/11/28` into a filename-safe stamp `backup_2026-11-28.zip`.', {
      k: 'predict', code: '@echo off\nset D=2026/11/28\nset CLEAN=%D:/=-%\necho backup_%CLEAN%.zip', ans: ['backup_2026-11-28.zip'], hint: '%D:/=-% replaces every / with -.'
    }),
    L('bat10', 'batch', 2, 'String & Numeric Conditionals (if /i, equ, gtr)', 'Quote both sides of string `if`: `if /i "%A%"=="yes"`. For numeric comparisons, use `EQU`, `NEQ`, `LSS`, `LEQ`, `GTR`, `GEQ`.', {
      k: 'blank', code: '@echo off\nset N=12\nif %N% ___ 10 echo big', ans: [['GTR', 'gtr']], hint: '3-letter Batch comparison operator meaning "greater than".'
    }),
    L('bat11', 'batch', 2, 'Checking Files with if exist / if not exist', '`if exist "path"` tests whether a file or directory exists before reading, copying, or deleting.', {
      k: 'blank', code: 'if not ___ "config.ini" echo Missing config!', ans: [['exist', 'EXIST']], hint: 'Keyword to check whether a file or folder exists.'
    }),
    L('bat12', 'batch', 2, 'Exit Codes and errorlevel', 'Every command sets `%ERRORLEVEL%` (`0` = success). Beware: `if errorlevel 1` means `errorlevel >= 1`, so check `if %ERRORLEVEL% neq 0` for exactness.', {
      k: 'choice', q: 'What does `if errorlevel 1 echo FAIL` actually test in Batch?', opts: ['Whether ERRORLEVEL is strictly equal to 1', 'Whether ERRORLEVEL is greater than or equal to 1', 'Whether ERRORLEVEL is 0', 'Whether the previous command printed to stdout'], a: 1
    }),
    L('bat13', 'batch', 2, 'Conditional Chaining (&& and ||)', '`cmd1 && cmd2` runs `cmd2` only if `cmd1` succeeds (`errorlevel == 0`); `cmd1 || cmd2` runs `cmd2` only if `cmd1` fails.', {
      k: 'choice', q: 'In `mkdir logs 2>nul || echo Already exists`, when does `echo Already exists` run?', opts: ['Always', 'Only when `mkdir logs` fails (non-zero exit code)', 'Only when `mkdir logs` succeeds', 'Never'], a: 1
    }),
    L('bat14', 'batch', 2, 'Labels, goto and exit /b', '`:label` marks a jump target for `goto :label`. Use `exit /b 0` to exit only the current script/subroutine without closing the user\'s interactive `cmd.exe` window!', {
      k: 'blank', code: '@echo off\necho Done\nexit ___ 0', ans: [['/b', '/B']], hint: 'Switch that exits only the batch script instead of killing cmd.exe.'
    }),
    L('bat15', 'batch', 2, 'Numeric Loops with for /l', '`for /l %%i in (start,step,end) do ...` counts from `start` to `end` by `step`. Remember: double `%%i` inside `.bat` files!', {
      k: 'predict', code: '@echo off\nfor /l %%i in (2,2,6) do echo %%i', ans: ['2\n4\n6'], hint: 'Start at 2, step by 2, stop at 6.'
    }),
    L('bat16', 'batch', 2, 'File & Recursive Loops (for /r)', '`for %%f in (*.log) do ...` matches files in the current folder; `for /r %%f in (*.log) do ...` walks all subdirectories recursively.', {
      k: 'fix', code: '@echo off\nfor %f in (*.txt) do echo %f', line: 2, ans: ['for %%f in (*.txt) do echo %%f'], hint: 'Inside a .bat script, FOR loop variables require double percent signs (%%f).'
    }),
    L('bat17', 'batch', 2, 'Parsing Text with for /f', '`for /f "tokens=1,2 delims=," %%a in (file.csv) do ...` splits each line by delimiter `,` and assigns token 1 to `%%a` and token 2 to `%%b` automatically!', {
      k: 'predict', code: '@echo off\nrem Line in users.csv: ada,admin\nfor /f "tokens=1,2 delims=," %%a in ("ada,admin") do echo %%b:%%a', ans: ['admin:ada'], hint: '%%a is ada, %%b is admin.'
    }),
    L('bat18', 'batch', 2, 'Capturing Command Output with for /f', 'Wrapping a command in single quotes inside `for /f` runs the command and iterates over its stdout lines: `for /f "delims=" %%L in (\'hostname\') do set HOST=%%L`.', {
      k: 'choice', q: 'In `for /f "delims=" %%L in (\'whoami\') do set U=%%L`, why is `"delims="` specified?', opts: ['To split on spaces', 'To disable splitting so the entire line (including spaces) goes into %%L', 'To delete empty lines', 'To ignore the first token'], a: 1
    }),
    P('batP2', 'batch', 2, 'Project: CSV Port Inventory Parser', 'Use `for /f` with `skip=1` (skip header) and `tokens=1,2 delims=,` to format service/port pairs.', {
      k: 'blank', code: '@echo off\nfor /f "___=1 tokens=1,2 delims=," %%a in (ports.csv) do (\n    echo %%a listens on %%b\n)', ans: [['skip']], hint: 'for /f option to skip the first N lines of a file.'
    }),
    L('bat19', 'batch', 3, 'Local Scope with setlocal / endlocal', '`setlocal` snapshots the current environment variables and working directory; `endlocal` (or script exit) restores them so your script never pollutes the caller\'s shell.', {
      k: 'blank', code: '@echo off\n___\nset TMP_KEY=123\nendlocal', ans: [['setlocal', 'SETLOCAL']], hint: 'Command that begins a localized environment scope.'
    }),
    L('bat20', 'batch', 3, 'Delayed Expansion (!VAR!) Inside Blocks', '`cmd.exe` expands `%VAR%` once when parsing an entire `( ... )` block! Enable `setlocal enabledelayedexpansion` and use `!VAR!` to read values updated inside a `for` or `if` block.', {
      k: 'predict', code: '@echo off\nsetlocal enabledelayedexpansion\nset SUM=0\nfor /l %%i in (1,1,3) do set /a SUM+=%%i\necho !SUM!', ans: ['6'], hint: '1 + 2 + 3 = 6.'
    }, { pitfall: 'If you had echoed `%SUM%` inside the loop without delayed expansion, it would have printed `0` three times!' }),
    L('bat21', 'batch', 3, 'Fixing a Parse-Time Expansion Bug', 'When a variable is modified and read inside the same parenthesized block, `%VAR%` expands too early — switch to `!VAR!` with delayed expansion enabled.', {
      k: 'fix', code: '@echo off\nsetlocal enabledelayedexpansion\nset X=1\nif 1==1 (\n    set X=2\n    echo %X%\n)', line: 6, ans: ['echo !X!', '    echo !X!'], hint: 'Use !X! for runtime delayed expansion inside the parenthesized block.'
    }),
    L('bat22', 'batch', 3, 'Subroutines with call :label', '`call :sub arg1 arg2` jumps to `:sub` with its own `%1`, `%2` and returns to the next line when it hits `goto :eof` or `exit /b`.', {
      k: 'predict', code: '@echo off\ncall :double 9\ngoto :eof\n:double\nset /a R=%1 * 2\necho %R%\nexit /b', ans: ['18'], hint: 'call :double 9 computes 9 * 2.'
    }),
    L('bat23', 'batch', 3, 'Shifting Arguments Beyond %9 (shift)', 'Because Batch only addresses `%1`..`%9`, `shift` slides all arguments down by one (`%2` becomes `%1`) so loops can process arbitrarily many arguments.', {
      k: 'choice', q: 'What does the `shift` command do inside a Batch script?', opts: ['Converts all arguments to uppercase', 'Shifts positional parameters left so %2 becomes %1, %3 becomes %2, etc.', 'Moves the script to the parent directory', 'Clears %ERRORLEVEL%'], a: 1
    }),
    L('bat24', 'batch', 3, 'Stream Redirection (>, >>, 2>&1, nul)', '`>` overwrites stdout, `>>` appends stdout, `2>nul` discards stderr, and `>out.log 2>&1` merges stderr into stdout.', {
      k: 'blank', code: 'rem Discard both stdout and stderr\nping -n 1 127.0.0.1 >nul ___', ans: [['2>&1']], hint: 'Redirects stream 2 (stderr) to stream 1 (stdout).'
    }),
    L('bat25', 'batch', 3, 'Escaping Metacharacters with Caret (^)', 'In `cmd.exe`, the escape character is `^` (NOT backslash `\\`). To echo a literal `&`, `|`, or `>`, escape it as `^&`, `^|`, `^>`.', {
      k: 'blank', code: '@echo off\necho A ___& B', ans: [['^']], hint: 'Windows CMD escape character.'
    }),
    L('bat26', 'batch', 3, 'Built-in Admin Triage (findstr, tasklist)', '`findstr /i /r` is Windows\'s native regex grep, and `tasklist` / `netstat -ano` power rapid incident-response batch scripts.', {
      k: 'choice', q: 'Which native Windows command searches files using regular expressions (like Unix `grep`)?', opts: ['findstr', 'attrib', 'xcopy', 'chkdsk'], a: 0
    }),
    L('bat27', 'batch', 3, 'CMD Command Injection Defense', 'Because `%VAR%` expands BEFORE `cmd.exe` parses `&`, `|`, and `>`, echoing or running unquoted untrusted input like `foo & calc.exe` executes `calc.exe`! Delayed expansion `!VAR!` is safe from metacharacter re-parsing.', {
      k: 'choice', q: 'Why is `echo !USER_INPUT!` (with delayed expansion) safer than `echo %USER_INPUT%`?', opts: ['`!VAR!` encrypts the string', '`!VAR!` expands AFTER command-separator parsing, so `&` or `|` inside the value cannot inject extra commands', '`!VAR!` strips all punctuation', 'There is no security difference'], a: 1
    }),
    P('batP3', 'batch', 3, 'Project: Safe Delayed-Expansion Counter Subroutine', 'Combine `setlocal enabledelayedexpansion`, `for /l`, and `call :inc` to count iterations cleanly.', {
      k: 'predict', code: '@echo off\nsetlocal enabledelayedexpansion\nset C=0\nfor /l %%i in (1,1,4) do call :inc\necho !C!\ngoto :eof\n:inc\nset /a C+=1\nexit /b', ans: ['4'], hint: 'call :inc runs 4 times, incrementing C from 0 to 4.'
    }),

    // ==================== VBSCRIPT (vbs4..vbs27, vbsP1, vbsP2, vbsP3) ====================
    L('vbs4', 'vbscript', 1, 'Option Explicit and Const', 'Putting `Option Explicit` at line 1 forces every variable to be declared with `Dim`, catching typos at compile time. `Const` defines read-only constants.', {
      k: 'blank', code: 'Option ___\nConst MAX_RETRIES = 3\nDim attempts\nattempts = MAX_RETRIES', ans: [['Explicit']], hint: 'Keyword paired with `Option` to require variable declarations.'
    }),
    L('vbs5', 'vbscript', 1, 'String Concatenation (&) vs Addition (+)', 'Always join strings with `&`, NEVER `+` — `"10" + 5` evaluates to `15`, whereas `"10" & 5` reliably evaluates to `"105"`.', {
      k: 'predict', code: 'WScript.Echo "Port " & 443', ans: ['Port 443'], hint: '& concatenates the string and number.'
    }),
    L('vbs6', 'vbscript', 1, 'If / Then / ElseIf / Else / End If', 'VBScript uses `=` for BOTH assignment and equality testing, `<>` for not-equal, and closes multi-line blocks with `End If`.', {
      k: 'predict', code: 'Dim x : x = 7\nIf x > 5 Then\n    WScript.Echo "high"\nElse\n    WScript.Echo "low"\nEnd If', ans: ['high'], hint: '7 > 5 is True.'
    }),
    L('vbs7', 'vbscript', 1, 'Select Case Branching', '`Select Case` compares one expression against multiple values cleanly with no fall-through.', {
      k: 'predict', code: 'Dim code : code = 404\nSelect Case code\n    Case 200\n        WScript.Echo "OK"\n    Case 404\n        WScript.Echo "Not Found"\n    Case Else\n        WScript.Echo "Other"\nEnd Select', ans: ['Not Found'], hint: 'Matches Case 404.'
    }),
    L('vbs8', 'vbscript', 2, 'Arrays, Upper Bounds & ReDim Preserve', '`Dim a(2)` allocates 3 elements: `a(0)`, `a(1)`, `a(2)`! Use `UBound(a)` for the highest index, and `ReDim Preserve a(4)` to resize without erasing existing values.', {
      k: 'choice', q: 'How many elements does `Dim ports(3)` allocate in VBScript?', opts: ['3 elements (indices 1..3)', '4 elements (indices 0..3)', '2 elements (indices 0..1)', 'Dynamic (0 until ReDim)'], a: 1
    }),
    L('vbs9', 'vbscript', 2, 'String Functions: Len, Left, Mid, Split, InStr', 'VBScript strings are 1-indexed: `Mid("cyber", 2, 3)` returns `"ybe"`, `InStr` finds substrings (1-based, 0 if not found), and `Split("a,b", ",")` returns a 0-based array.', {
      k: 'predict', code: 'Dim parts\nparts = Split("root:0:admin", ":")\nWScript.Echo parts(0) & "-" & parts(2)', ans: ['root-admin'], hint: 'Split returns 0-based array: parts(0)="root", parts(2)="admin".'
    }),
    P('vbsP1', 'vbscript', 2, 'Project: For Each Sum & Average', 'Iterate over a `Split` array with `For Each`, convert each item with `CInt()`, and print the total.', {
      k: 'predict', code: 'Dim nums, x, total\nnums = Split("10,20,30", ",")\ntotal = 0\nFor Each x In nums\n    total = total + CInt(x)\nNext\nWScript.Echo total', ans: ['60'], hint: '10 + 20 + 30 = 60.'
    }),
    L('vbs10', 'vbscript', 2, 'Sub vs Function', 'A `Sub` executes statements without returning a value; a `Function` returns a value by assigning to its own function name.', {
      k: 'predict', code: 'Function DoubleIt(n)\n    DoubleIt = n * 2\nEnd Function\nWScript.Echo DoubleIt(11)', ans: ['22'], hint: 'Assigning to DoubleIt sets the return value.'
    }),
    L('vbs11', 'vbscript', 2, 'ByRef vs ByVal Parameters', 'VBScript parameters default to `ByRef` (modifications mutate the caller\'s variable!). Declare `ByVal` when you want pass-by-value safety.', {
      k: 'predict', code: 'Sub Bump(ByRef n)\n    n = n + 5\nEnd Sub\nDim v : v = 10\nBump v\nWScript.Echo v', ans: ['15'], hint: 'ByRef mutates v in the caller from 10 to 15.'
    }),
    L('vbs12', 'vbscript', 2, 'Fixing a Sub Parentheses Syntax Error', 'Calling a `Sub` with 2+ arguments inside parentheses without `Call` is a classic VBScript syntax error! Either omit parentheses or add `Call`.', {
      k: 'fix', code: 'Sub Show(a, b)\n    WScript.Echo a & b\nEnd Sub\nShow("Hi ", "Ada")', line: 4, ans: ['Show "Hi ", "Ada"', 'Call Show("Hi ", "Ada")'], hint: 'Omit parentheses when calling a Sub without `Call`, or prefix with `Call`.'
    }),
    L('vbs13', 'vbscript', 2, 'Early Exit with Exit Function / Exit For', 'Because assigning to the function name does NOT immediately return, use `Exit Function` (or `Exit Sub`, `Exit For`) to leave early.', {
      k: 'blank', code: 'Function SafeDiv(a, b)\n    If b = 0 Then\n        SafeDiv = 0\n        ___ Function\n    End If\n    SafeDiv = a / b\nEnd Function', ans: [['Exit']], hint: 'Keyword to leave a Function early.'
    }),
    L('vbs14', 'vbscript', 2, 'Date & Time Built-ins (Now, DateDiff)', 'VBScript has rich built-in date math: `Now()`, `DateAdd("d", 7, Date)`, and `DateDiff("d", d1, d2)`.', {
      k: 'choice', q: 'What does `DateDiff("h", t1, t2)` compute in VBScript?', opts: ['Formats t1 as hexadecimal', 'Returns the number of hours between t1 and t2', 'Adds hours to t1', 'Converts t1 to UTC'], a: 1
    }),
    L('vbs15', 'vbscript', 2, 'COM Objects: CreateObject and Set', 'Instantiating any COM object uses `CreateObject("ProgID")`, and assigning an object reference MUST use the `Set` keyword.', {
      k: 'fix', code: 'Dim fso\nfso = CreateObject("Scripting.FileSystemObject")', line: 2, ans: ['Set fso = CreateObject("Scripting.FileSystemObject")'], hint: 'Object references in VBScript require the `Set` keyword.'
    }),
    L('vbs16', 'vbscript', 2, 'File I/O with Scripting.FileSystemObject', '`FileSystemObject` (`FSO`) provides `FileExists`, `OpenTextFile(path, mode)` (`1`=Read, `2`=Write, `8`=Append), and `CreateTextFile`.', {
      k: 'choice', q: 'In `fso.OpenTextFile("app.log", 8, True)`, what does mode `8` mean?', opts: ['Read-only', 'Overwrite from byte 0', 'ForAppending (append to the end of the file)', 'Binary read'], a: 2
    }),
    L('vbs17', 'vbscript', 2, 'Running Commands & Reading Env via WScript.Shell', '`CreateObject("WScript.Shell")` runs programs (`.Run` / `.Exec`), expands environment variables (`.ExpandEnvironmentStrings("%TEMP%")`), and reads the Windows registry (`.RegRead`).', {
      k: 'blank', code: 'Dim sh\nSet sh = CreateObject("___")\nWScript.Echo sh.ExpandEnvironmentStrings("%USERNAME%")', ans: [['WScript.Shell']], hint: 'COM ProgID for the Windows Script Host Shell object.'
    }),
    L('vbs18', 'vbscript', 2, 'Command-Line Args (WScript.Arguments)', 'Scripts receive CLI arguments via `WScript.Arguments` (0-based collection with `.Count`) and named flags via `WScript.Arguments.Named`.', {
      k: 'choice', q: 'How do you access the first command-line argument passed to `cscript tool.vbs hello`?', opts: ['WScript.Arguments(0)', 'WScript.Args[1]', 'ARGV(0)', 'Command(1)'], a: 0
    }),
    P('vbsP2', 'vbscript', 2, 'Project: Environment & Argument Audit Script', 'Use `WScript.Arguments.Count` and `If` to guard against missing CLI parameters before reading `WScript.Arguments(0)`.', {
      k: 'blank', code: 'If WScript.Arguments.___ = 0 Then\n    WScript.Echo "Usage: audit.vbs <host>"\n    WScript.Quit 1\nEnd If', ans: [['Count']], hint: 'Property giving the number of CLI arguments.'
    }),
    L('vbs19', 'vbscript', 3, 'Associative Maps with Scripting.Dictionary', 'VBScript has no built-in hash literal; instead instantiate `CreateObject("Scripting.Dictionary")` with `.Add`, `.Exists`, `.Keys`, and `.Item`.', {
      k: 'predict', code: 'Dim d : Set d = CreateObject("Scripting.Dictionary")\nd.Add "http", 80\nd.Add "https", 443\nWScript.Echo d.Exists("https") & ":" & d("https")', ans: ['True:443'], hint: 'Exists returns True and d("https") is 443.'
    }),
    L('vbs20', 'vbscript', 3, 'Regular Expressions (New RegExp)', '`New RegExp` supports `.Pattern`, `.Global`, `.IgnoreCase`, `.Test(str)`, `.Execute(str)`, and `.Replace(str, repl)`.', {
      k: 'predict', code: 'Dim re : Set re = New RegExp\nre.Pattern = "\\d+"\nre.Global = True\nWScript.Echo re.Replace("id=42, port=80", "#")', ans: ['id=#, port=#'], hint: 'Global=True replaces both digit runs with #.'
    }),
    L('vbs21', 'vbscript', 3, 'Custom Classes (Class ... End Class)', 'VBScript supports OOP via `Class Name`, `Private`/`Public` fields, `Property Get`/`Let`, and lifecycle hooks `Class_Initialize` and `Class_Terminate`.', {
      k: 'blank', code: 'Class User\n    Public Name\n    Private Sub Class_Initialize()\n        Name = "guest"\n    End Sub\nEnd ___', ans: [['Class']], hint: 'Closes a VBScript class block.'
    }),
    L('vbs22', 'vbscript', 3, 'Error Handling: On Error Resume Next & Err', 'VBScript has no `try/catch`. Enable `On Error Resume Next`, check `If Err.Number <> 0`, call `Err.Clear`, and restore default error handling with `On Error GoTo 0`.', {
      k: 'blank', code: 'On Error Resume Next\nDim x : x = 1 / 0\nIf Err.___ <> 0 Then\n    WScript.Echo "Error caught"\n    Err.Clear\nEnd If\nOn Error GoTo 0', ans: [['Number']], hint: 'Property of the Err object that is non-zero when an error occurred.'
    }),
    L('vbs23', 'vbscript', 3, 'Checking Empty, Null, and Nothing', '`IsEmpty(v)` tests an uninitialized Variant, `IsNull(v)` tests database-style Null, and `obj Is Nothing` tests an unset object reference (using `Is`, NOT `=`).', {
      k: 'choice', q: 'How do you check whether a COM object variable `obj` has been cleared to `Nothing`?', opts: ['If obj = Nothing Then', 'If obj Is Nothing Then', 'If obj == Nothing Then', 'If IsNull(obj) Then'], a: 1
    }),
    L('vbs24', 'vbscript', 3, 'Querying WMI with GetObject("winmgmts:")', '`GetObject("winmgmts:\\\\.\\root\\cimv2")` connects to Windows Management Instrumentation so `.ExecQuery("SELECT ...")` can inspect processes, services, and hardware.', {
      k: 'blank', code: 'Dim wmi\nSet wmi = ___("winmgmts:\\\\.\\root\\cimv2")', ans: [['GetObject']], hint: 'VBScript function used to bind to an existing COM moniker like winmgmts:.'
    }),
    L('vbs25', 'vbscript', 3, 'Dynamic Code: Execute vs Eval', '`Eval(expr)` evaluates an expression and returns its value; `Execute(stmt)` runs arbitrary VBScript statements in the current scope — a favorite technique of obfuscated `.vbs` malware.', {
      k: 'choice', q: 'In incident response, what is the safest quick way to inspect what an obfuscated VBScript calling `Execute(decodedStr)` is about to run inside an isolated VM?', opts: ['Run it as Administrator', 'Replace `Execute(decodedStr)` with `WScript.Echo decodedStr` so it prints the decoded payload without running it', 'Delete `Option Explicit`', 'Rename the file to `.bat`'], a: 1
    }),
    L('vbs26', 'vbscript', 3, 'Deobfuscating Chr() Chains', 'Malicious `.vbs` droppers often hide strings like `"cmd"` using `Chr(99) & Chr(109) & Chr(100)` to evade naive keyword scanners. Knowing ASCII (`A`=65, `a`=97) lets analysts read them immediately.', {
      k: 'predict', code: 'WScript.Echo Chr(79) & Chr(75)', ans: ['OK'], hint: 'ASCII 79 is O, ASCII 75 is K.'
    }),
    L('vbs27', 'vbscript', 3, 'WSH Hardening & AMSI Integration', 'Windows 10/11 integrates WSH VBScript with AMSI (Antimalware Scan Interface), which inspects decoded buffers right before `Execute`/`Eval` runs — catching obfuscated payloads in memory!', {
      k: 'choice', q: 'Why does AMSI catch obfuscated VBScript payloads even when the `.vbs` file on disk looks scrambled?', opts: ['AMSI blocks all `.vbs` files unconditionally', 'WSH passes the final deobfuscated script buffer to AMSI at runtime right before execution', 'AMSI rewrites the file in C#', 'AMSI only scans network packets'], a: 1
    }),
    P('vbsP3', 'vbscript', 3, 'Project: Safe Deobfuscation & Dictionary Lookup', 'Trace a classic SOC-style snippet that decodes a `Chr()` token and looks up its risk level in a `Scripting.Dictionary`.', {
      k: 'predict', code: 'Dim risk : Set risk = CreateObject("Scripting.Dictionary")\nrisk.Add "CMD", "HIGH"\nDim tok : tok = Chr(67) & Chr(77) & Chr(68)\nWScript.Echo tok & "=" & risk(tok)', ans: ['CMD=HIGH'], hint: 'Chr(67)=C, Chr(77)=M, Chr(68)=D.'
    }),
    // ==================== JSCRIPT (jsc4..jsc27, jscP1, jscP2, jscP3) ====================
    L('jsc4', 'jscript', 1, 'ES3 var Declarations & Hoisting', 'Classic WSH JScript (5.8) targets ES3: variables are declared ONLY with `var` (no `let` or `const`) and are function-scoped, with declarations hoisted to the top of their enclosing function.', {
      k: 'fix', code: 'const host = "localhost";\nWScript.Echo(host);', line: 1, ans: ['var host = "localhost";'], hint: 'Classic WSH JScript 5.8 does not support ES6 `const` — use `var`.'
    }),
    L('jsc5', 'jscript', 1, 'cscript.exe vs wscript.exe', 'Running `cscript //nologo script.js` prints `WScript.Echo()` to the console stdout, while double-clicking (or `wscript.exe`) pops up a modal message box for EVERY `WScript.Echo()` call!', {
      k: 'choice', q: 'Which Windows Script Host executable outputs `WScript.Echo()` cleanly to the terminal console instead of GUI popups?', opts: ['wscript.exe', 'cscript.exe', 'mshta.exe', 'cmd.exe'], a: 1
    }),
    L('jsc6', 'jscript', 1, 'Strict Equality (===) vs Loose Equality (==)', 'Because ES3 `==` performs aggressive type coercion (`0 == ""` is `true`), always prefer `===` and `!==` for predictable comparisons.', {
      k: 'predict', code: 'WScript.Echo((0 == "") + "," + (0 === ""));', ans: ['true,false'], hint: 'Loose == coerces "" to 0 (true), while strict === checks type too (false).'
    }),
    L('jsc7', 'jscript', 1, 'Loops, switch, and break', 'JScript supports C-style `for`, `while`, `do..while`, and `switch`. Remember `break;` in each `case` to avoid fall-through.', {
      k: 'predict', code: 'var s = 0;\nfor (var i = 1; i <= 4; i++) {\n    s += i;\n}\nWScript.Echo(s);', ans: ['10'], hint: '1 + 2 + 3 + 4 = 10.'
    }),
    L('jsc8', 'jscript', 2, 'Functions & the arguments Object', 'Every JScript function receives an array-like `arguments` object holding all passed arguments — enabling variadic functions even without ES6 `...rest` parameters.', {
      k: 'predict', code: 'function sum() {\n    var t = 0;\n    for (var i = 0; i < arguments.length; i++) t += arguments[i];\n    return t;\n}\nWScript.Echo(sum(3, 5, 7));', ans: ['15'], hint: '3 + 5 + 7 = 15.'
    }),
    L('jsc9', 'jscript', 2, 'Closures & IIFE Encapsulation', 'Because ES3 has no block scope or ES modules, wrapping a script in an IIFE `(function () { ... })();` keeps helper variables private.', {
      k: 'predict', code: 'var nextId = (function () {\n    var n = 100;\n    return function () { return ++n; };\n})();\nWScript.Echo(nextId() + "," + nextId());', ans: ['101,102'], hint: 'The closure retains private variable n across calls.'
    }),
    P('jscP1', 'jscript', 2, 'Project: ES3 Array Filter Polyfill', 'Since WSH JScript 5.8 lacks `Array.prototype.filter`, write a clean ES3 helper function `filterArr(arr, fn)` and trace its output.', {
      k: 'predict', code: 'function filterArr(a, fn) {\n    var out = [];\n    for (var i = 0; i < a.length; i++) {\n        if (fn(a[i])) out.push(a[i]);\n    }\n    return out;\n}\nvar evens = filterArr([1, 2, 3, 4], function (x) { return x % 2 === 0; });\nWScript.Echo(evens.join("-"));', ans: ['2-4'], hint: '2 and 4 are even, joined with "-".'
    }),
    L('jsc10', 'jscript', 2, 'Object Literals & Dynamic Properties', 'Plain objects `{ key: value }` serve as hash maps. Access keys via dot notation `obj.key` or bracket notation `obj["key"]`.', {
      k: 'predict', code: 'var ports = { ssh: 22, dns: 53 };\nWScript.Echo(ports["dns"]);', ans: ['53'], hint: 'Lookup key "dns".'
    }),
    L('jsc11', 'jscript', 2, 'Constructors and Prototypes', 'Attaching methods to `Constructor.prototype` shares one function across all instances created with `new Constructor()`.', {
      k: 'blank', code: 'function Node(id) { this.id = id; }\nNode.___.tag = function () { return "N-" + this.id; };\nWScript.Echo(new Node(7).tag());', ans: [['prototype']], hint: 'Property on a constructor function where shared instance methods live.'
    }),
    L('jsc12', 'jscript', 2, 'ES3 Array Methods (push, pop, splice, join)', 'WSH JScript supports ES3 array methods (`push`, `pop`, `shift`, `unshift`, `slice`, `splice`, `sort`, `join`), though not ES5+ `.map()`/`.forEach()`.', {
      k: 'predict', code: 'var a = ["c", "a", "b"];\na.sort();\nWScript.Echo(a.join(":"));', ans: ['a:b:c'], hint: 'Alphabetical sort then join with ":".'
    }),
    L('jsc13', 'jscript', 2, 'Regular Expressions in JScript', 'JScript supports native `/pattern/gi` regex literals with `.test()`, `.exec()`, and `str.replace()`.', {
      k: 'predict', code: 'var s = "user=ada id=42";\nWScript.Echo(s.replace(/\\d+/, "XX"));', ans: ['user=ada id=XX'], hint: 'Replaces 42 with XX.'
    }),
    L('jsc14', 'jscript', 2, 'Why JSON.parse Fails in Classic WSH JScript', 'Classic WSH JScript 5.8 predates ES5 (2009), so `JSON.parse` and `JSON.stringify` are undefined unless you load a polyfill or use an HTMLFile/Chakra host.', {
      k: 'choice', q: 'What happens if you call `JSON.parse(\'{"a":1}\')` in a default WSH `cscript.exe` JScript file?', opts: ['Returns `{ a: 1 }`', 'Throws a runtime error because `JSON` is undefined in ES3 WSH JScript 5.8', 'Returns a VBArray', 'Converts it to XML'], a: 1
    }),
    L('jsc15', 'jscript', 2, 'Instantiating COM via new ActiveXObject()', 'JScript\'s bridge to Windows is `new ActiveXObject("ProgID")`, equivalent to VBScript\'s `CreateObject()`.', {
      k: 'blank', code: 'var fso = new ___("Scripting.FileSystemObject");', ans: [['ActiveXObject']], hint: 'JScript constructor for instantiating Windows COM components.'
    }),
    L('jsc16', 'jscript', 2, 'FileSystemObject in JScript', 'With `fso`, check `fso.FileExists(path)` and open files with `fso.OpenTextFile(path, 1)` — remembering to double backslashes in JScript string literals (`"C:\\\\Temp\\\\a.txt"`).', {
      k: 'fix', code: 'var fso = new ActiveXObject("Scripting.FileSystemObject");\nvar p = "C:\\temp\\log.txt";', line: 2, ans: ['var p = "C:\\\\temp\\\\log.txt";'], hint: 'Escape each backslash in a JScript string literal (\\\\) so \\t is not treated as a tab.'
    }, { pitfall: '`\\t` inside `"C:\\temp"` is interpreted as a TAB character, silently breaking the file path!' }),
    L('jsc17', 'jscript', 2, 'WScript.Shell & Process Execution', '`var sh = new ActiveXObject("WScript.Shell");` lets JScript read environment strings (`sh.ExpandEnvironmentStrings`), edit the registry (`sh.RegRead`), and spawn processes (`sh.Run` / `sh.Exec`).', {
      k: 'choice', q: 'What is the key difference between `sh.Run(cmd)` and `sh.Exec(cmd)` in WScript.Shell?', opts: ['`Exec` returns a WshScriptExec object allowing you to read StdOut/StdErr streams; `Run` returns an exit code and can hide the window', '`Run` only works on Linux', '`Exec` cannot run `.exe` files', 'They are identical'], a: 0
    }),
    L('jsc18', 'jscript', 2, 'WScript.Arguments & StdIn/StdOut', 'In `cscript.exe`, read CLI arguments via `WScript.Arguments(i)` (with `.Length`) and stream pipes via `WScript.StdIn.ReadLine()` / `WScript.StdOut.WriteLine()`.', {
      k: 'blank', code: 'var args = WScript.___;\nfor (var i = 0; i < args.Length; i++) {\n    WScript.Echo(args(i));\n}', ans: [['Arguments']], hint: 'WScript collection holding command-line arguments.'
    }),
    P('jscP2', 'jscript', 2, 'Project: Safe File-Extension Classifier', 'Combine `ActiveXObject("Scripting.FileSystemObject")`\'s `GetExtensionName` idiom with ES3 string normalization to classify script extensions.', {
      k: 'predict', code: 'function classify(ext) {\n    var e = ext.toLowerCase();\n    return (e === "js" || e === "vbs") ? "WSH" : "OTHER";\n}\nWScript.Echo(classify("VBS") + "/" + classify("TXT"));', ans: ['WSH/OTHER'], hint: 'VBS -> WSH, TXT -> OTHER.'
    }),
    L('jsc19', 'jscript', 3, 'Iterating COM Collections with Enumerator', 'COM collections (like `folder.Files` or WMI results) cannot be iterated with `for..in`. Wrap them in `new Enumerator(col)` using `.atEnd()`, `.item()`, and `.moveNext()`.', {
      k: 'blank', code: 'var e = new ___(fso.GetFolder(".").Files);\nfor (; !e.atEnd(); e.moveNext()) {\n    WScript.Echo(e.item().Name);\n}', ans: [['Enumerator']], hint: 'JScript built-in object for iterating COM collections.'
    }),
    L('jsc20', 'jscript', 3, 'Converting COM SafeArrays with VBArray', 'Many Windows COM APIs return VBScript-style SafeArrays that JScript cannot index directly. Convert them with `new VBArray(safeArr).toArray()`.', {
      k: 'choice', q: 'Why does JScript include the built-in `VBArray` object?', opts: ['To run Visual Basic compilers', 'To convert COM/VBScript SafeArrays into standard JScript arrays via `.toArray()`', 'To allocate GPU memory', 'To parse CSV files'], a: 1
    }),
    L('jsc21', 'jscript', 3, 'Conditional Compilation (/*@cc_on ... @*/)', 'JScript supports compiler directives hidden inside comments (`/*@cc_on ... @*/`) that only JScript executes — letting scripts inspect `@_jscript_version` or target Windows exclusively.', {
      k: 'choice', q: 'What does `/*@cc_on WScript.Echo(@_jscript_version); @*/` do in classic JScript?', opts: ['Nothing — it is always ignored as a comment', 'Enables JScript conditional compilation and executes the code inside the `@cc_on` comment', 'Triggers a syntax error', 'Disables ActiveX'], a: 1
    }),
    L('jsc22', 'jscript', 3, 'Structured Error Handling (try / catch / finally)', 'Unlike VBScript\'s `On Error Resume Next`, JScript has real `try / catch (e) / finally` blocks! COM errors expose `e.number` and `e.description`.', {
      k: 'predict', code: 'var msg = "";\ntry {\n    throw new Error("denied");\n} catch (e) {\n    msg = e.message;\n} finally {\n    msg += "!";\n}\nWScript.Echo(msg);', ans: ['denied!'], hint: 'catch sets msg="denied", finally appends "!".'
    }),
    L('jsc23', 'jscript', 3, 'Signed vs Unsigned Error Numbers (e.number & 0xFFFF)', 'In JScript, COM HRESULTs in `e.number` are negative 32-bit integers; masking with `e.number & 0xFFFF` extracts the standard Win32 error code.', {
      k: 'predict', code: 'var hresult = 0x80070005;\nWScript.Echo(hresult & 0xFFFF);', ans: ['5'], hint: 'Low 16 bits of 0x80070005 is 5 (ERROR_ACCESS_DENIED).'
    }),
    L('jsc24', 'jscript', 3, 'WMI Queries via GetObject("winmgmts:")', 'Just like VBScript, JScript can bind to WMI with `GetObject("winmgmts:\\\\.\\root\\cimv2")`, execute WQL, and iterate results with `new Enumerator(...)`.', {
      k: 'blank', code: 'var wmi = ___("winmgmts:\\\\.\\root\\cimv2");\nvar procs = new Enumerator(wmi.ExecQuery("SELECT Name FROM Win32_Process"));', ans: [['GetObject']], hint: 'Global WSH function to bind to a COM moniker.'
    }),
    L('jsc25', 'jscript', 3, 'HTTP Requests with MSXML2.ServerXMLHTTP', 'WSH JScript performs synchronous HTTP requests using `new ActiveXObject("MSXML2.ServerXMLHTTP")` with `.open("GET", url, false)` and `.send()`.', {
      k: 'choice', q: 'In `xhr.open("GET", url, false)`, what does the third argument `false` specify?', opts: ['Disable HTTPS', 'Run synchronously (blocking until the response completes, since WSH has no browser event loop)', 'Ignore HTTP headers', 'Reject 200 OK responses'], a: 1
    }),
    L('jsc26', 'jscript', 3, 'JScript.NET vs Classic WSH JScript', 'JScript.NET (`jsc.exe` in .NET Framework) compiled typed JScript (`var x : int = 5;`) to .NET IL assemblies — distinct from the interpreted WSH `jscript.dll` engine.', {
      k: 'choice', q: 'How does JScript.NET (`jsc.exe`) differ from classic WSH JScript (`cscript.exe`)?', opts: ['JScript.NET compiles to .NET IL assemblies with optional static types and access to the .NET BCL', 'JScript.NET runs only inside Chrome', 'JScript.NET has no functions', 'They are the exact same engine'], a: 0
    }),
    L('jsc27', 'jscript', 3, 'Defensive Analysis of Obfuscated .js / .jse Payloads', 'Attackers frequently deliver `.js` or Windows Script Encoded (`.jse`) files that assemble `"WScript.Shell"` dynamically via string reversal or `String.fromCharCode` and pass it to `eval` or `new Function(...)`.', {
      k: 'predict', code: 'var s = String.fromCharCode(87, 83, 72);\nWScript.Echo(s);', ans: ['WSH'], hint: '87=W, 83=S, 72=H.'
    }),
    P('jscP3', 'jscript', 3, 'Project: String-Reversal Payload Deobfuscator', 'Write an ES3 string reverser (common in JScript malware analysis) to decode an obfuscated ProgID safely without executing it.', {
      k: 'predict', code: 'function rev(s) {\n    return s.split("").reverse().join("");\n}\nWScript.Echo(rev("llehS.tpircSW"));', ans: ['WScript.Shell'], hint: 'Reversing "llehS.tpircSW" reveals "WScript.Shell".'
    }),

    // ==================== BASIC (basic4..basic27, basicP1, basicP2, basicP3) ====================
    L('basic4', 'basic', 1, 'INPUT, LET, and String Sigil ($)', 'Classic BASIC marks string variables with a trailing `$` (`NAME$`). `INPUT` reads from the keyboard, and `LET` (optional in most dialects) assigns variables.', {
      k: 'blank', code: '10 LET A = 6\n20 LET B = 7\n30 ___ A * B', ans: [['PRINT']], hint: 'Classic BASIC output keyword.'
    }),
    L('basic5', 'basic', 1, 'REM Comments and PRINT Separators (; vs ,)', '`REM` (or `\'` in QBasic) starts a comment. In `PRINT`, `;` prints items right next to each other, whereas `,` advances to the next tab column.', {
      k: 'predict', code: '10 REM CONCAT DEMO\n20 PRINT "A"; "B"; "C"', ans: ['ABC'], hint: 'Semicolons print items with no extra spacing.'
    }),
    L('basic6', 'basic', 1, 'IF / THEN / ELSE Branching', 'Classic BASIC used single-line `IF X > 0 THEN PRINT "POS"`; structured BASIC (QBasic/FreeBASIC) supports multi-line `IF ... THEN ... ELSE ... END IF`.', {
      k: 'predict', code: 'X = 12\nIF X >= 10 THEN\n    PRINT "PASS"\nELSE\n    PRINT "FAIL"\nEND IF', ans: ['PASS'], hint: '12 >= 10 is true.'
    }),
    L('basic7', 'basic', 1, 'FOR ... TO ... STEP ... NEXT Loops', '`FOR I = start TO end STEP delta ... NEXT I` is one of BASIC\'s most iconic constructs; `STEP` defaults to `1` and can be negative to count down.', {
      k: 'predict', code: 'S = 0\nFOR I = 1 TO 5 STEP 2\n    S = S + I\nNEXT I\nPRINT S', ans: ['9'], hint: 'I takes values 1, 3, 5 -> 1 + 3 + 5 = 9.'
    }),
    L('basic8', 'basic', 1, 'DO WHILE / LOOP and SELECT CASE', 'Structured BASIC replaces `GOTO` loops with `DO WHILE cond ... LOOP` and multi-way branches with `SELECT CASE`.', {
      k: 'blank', code: 'N = 3\nDO WHILE N > 0\n    PRINT N\n    N = N - 1\n___', ans: [['LOOP']], hint: 'Keyword that closes a `DO` loop.'
    }),
    L('basic9', 'basic', 2, 'Avoiding GOTO Spaghetti Code', 'Classic `GOTO 10` jumps unconditionally to line 10. While historic, unstructured `GOTO` makes large programs hard to reason about — use `FOR..NEXT` or `DO..LOOP` instead.', {
      k: 'choice', q: 'Why did Edsger Dijkstra and structured BASIC authors discourage heavy use of `GOTO`?', opts: ['`GOTO` is slower than `PRINT`', 'Unconstrained jumps across line numbers create tangled control flow ("spaghetti code") that is hard to verify and maintain', '`GOTO` only works with strings', 'CPUs do not have jump instructions'], a: 1
    }),
    P('basicP1', 'basic', 2, 'Project: Classic Countdown Loop', 'Use `FOR ... TO ... STEP -1` to print a rocket countdown from 3 to 1 followed by `GO!`.', {
      k: 'predict', code: 'FOR T = 3 TO 1 STEP -1\n    PRINT T;\nNEXT T\nPRINT "GO!"', ans: ['321GO!'], hint: 'Semicolon keeps all prints on one line: 3, 2, 1, GO!.'
    }),
    L('basic10', 'basic', 2, 'Arrays with DIM', '`DIM A(5)` declares an array. Depending on `OPTION BASE` (0 by default in QBasic), `DIM A(5)` provides slots `0` through `5`.', {
      k: 'predict', code: 'DIM A(3)\nA(1) = 10\nA(2) = 25\nPRINT A(1) + A(2)', ans: ['35'], hint: '10 + 25 = 35.'
    }),
    L('basic11', 'basic', 2, 'String Slicing: LEFT$, MID$, RIGHT$', 'BASIC string functions are 1-indexed: `LEFT$(S$, n)` takes the first `n` chars, `RIGHT$(S$, n)` takes the last `n`, and `MID$(S$, start, len)` extracts a middle slice.', {
      k: 'predict', code: 'W$ = "DARTMOUTH"\nPRINT LEFT$(W$, 4); "-"; RIGHT$(W$, 5)', ans: ['DART-MOUTH'], hint: 'First 4 chars are DART; last 5 chars are MOUTH.'
    }),
    L('basic12', 'basic', 2, 'LEN, INSTR, UCASE$, LCASE$', '`LEN(S$)` returns string length, and `INSTR(S$, SUB$)` returns the 1-based position of `SUB$` inside `S$` (or `0` if not found).', {
      k: 'predict', code: 'PRINT LEN("BASIC"); ","; INSTR("BASIC", "SIC")', ans: ['5,3'], hint: 'Length of BASIC is 5; SIC starts at position 3.'
    }),
    L('basic13', 'basic', 2, 'Converting Characters & Numbers (ASC, CHR$, VAL, STR$)', '`ASC("A")` returns `65`, `CHR$(65)` returns `"A"`, `VAL("42")` converts string to number, and `STR$(42)` converts number to string.', {
      k: 'predict', code: 'PRINT CHR$(66); VAL("12") + 8', ans: ['B20'], hint: 'CHR$(66) is "B", VAL("12") + 8 is 20.'
    }),
    L('basic14', 'basic', 2, 'Random Numbers with RND and INT', '`RND` returns a float in `[0, 1)`. To roll a 6-sided die, the classic BASIC formula is `INT(RND * 6) + 1`. Always seed with `RANDOMIZE TIMER` first!', {
      k: 'blank', code: 'RANDOMIZE TIMER\nDIE = ___(RND * 6) + 1\nPRINT DIE', ans: [['INT']], hint: 'Function that truncates down to the nearest integer.'
    }),
    L('basic15', 'basic', 2, 'Classic Subroutines: GOSUB and RETURN', 'Before named procedures existed, BASIC called line-numbered subroutines with `GOSUB 100` and returned to the caller with `RETURN`.', {
      k: 'predict', code: '10 X = 5\n20 GOSUB 100\n30 PRINT X\n40 END\n100 X = X * 2\n110 RETURN', ans: ['10'], hint: 'GOSUB 100 doubles X to 10, RETURN resumes at line 30.'
    }, { pitfall: 'Forgetting `40 END` lets execution fall into line 100 and crash with "RETURN without GOSUB"!' }),
    L('basic16', 'basic', 2, 'Embedded Tables with DATA, READ, and RESTORE', '`DATA` embeds constant lists right in your code; `READ` pulls the next item in order, and `RESTORE` rewinds the pointer back to the first `DATA` item.', {
      k: 'predict', code: 'DATA 4, 8, 12\nREAD A, B, C\nPRINT A + C', ans: ['16'], hint: 'A=4, B=8, C=12 -> 4 + 12 = 16.'
    }),
    L('basic17', 'basic', 2, 'Structured SUB and FUNCTION Procedures', 'Modern BASIC (QBasic / FreeBASIC) uses named `SUB` and `FUNCTION` blocks with local variables. Like VBScript, a `FUNCTION` returns by assigning to its own name.', {
      k: 'predict', code: 'FUNCTION Cube(N)\n    Cube = N * N * N\nEND FUNCTION\nPRINT Cube(3)', ans: ['27'], hint: '3 * 3 * 3 = 27.'
    }),
    L('basic18', 'basic', 2, 'Fixing a Missing END FUNCTION', 'Every structured `FUNCTION` block in QBasic/FreeBASIC must be closed with `END FUNCTION` (not `RETURN`).', {
      k: 'fix', code: 'FUNCTION Add(A, B)\n    Add = A + B\nRETURN', line: 3, ans: ['END FUNCTION'], hint: 'Close a structured FUNCTION with END FUNCTION.'
    }),
    P('basicP2', 'basic', 2, 'Project: DATA/READ Inventory Sum', 'Read 3 item prices from a `DATA` table inside a `FOR` loop and print the total.', {
      k: 'predict', code: 'DATA 15, 25, 10\nTOTAL = 0\nFOR I = 1 TO 3\n    READ P\n    TOTAL = TOTAL + P\nNEXT I\nPRINT TOTAL', ans: ['50'], hint: '15 + 25 + 10 = 50.'
    }),
    L('basic19', 'basic', 2, 'Sequential File I/O (OPEN, LINE INPUT, CLOSE)', '`OPEN "notes.txt" FOR OUTPUT AS #1` opens a file handle `#1`; write with `PRINT #1, text$`, read with `LINE INPUT #1, line$`, and check `EOF(1)`.', {
      k: 'blank', code: 'OPEN "log.txt" FOR INPUT AS #1\nDO WHILE NOT ___(1)\n    LINE INPUT #1, L$\n    PRINT L$\nLOOP\nCLOSE #1', ans: [['EOF']], hint: 'Built-in function that returns true at End Of File.'
    }),
    L('basic20', 'basic', 3, 'User-Defined Records (TYPE ... END TYPE)', 'QBasic and FreeBASIC let you group related fields into C-struct-like records using `TYPE Name ... END TYPE` and access fields with dot notation.', {
      k: 'predict', code: 'TYPE Player\n    HP AS INTEGER\n    LVL AS INTEGER\nEND TYPE\nDIM Hero AS Player\nHero.HP = 100\nHero.LVL = 5\nPRINT Hero.HP + Hero.LVL', ans: ['105'], hint: '100 + 5 = 105.'
    }),
    L('basic21', 'basic', 3, 'Random-Access Binary Files (GET / PUT)', 'Opening a file `FOR RANDOM AS #1 LEN = LEN(Rec)` lets BASIC seek directly to record `N` in O(1) time using `GET #1, N, Rec` and `PUT #1, N, Rec`.', {
      k: 'choice', q: 'Why were `FOR RANDOM` files with fixed-length `TYPE` records popular in classic BASIC databases?', opts: ['They encrypted data automatically', 'Fixed record sizes allowed O(1) direct seeking to any record number using `GET`/`PUT`', 'They only stored images', 'They required SQL Server'], a: 1
    }),
    L('basic22', 'basic', 3, 'OPTION EXPLICIT & Explicit Types in FreeBASIC', 'Modern FreeBASIC adds `OPTION EXPLICIT`, `INTEGER`, `DOUBLE`, `STRING`, pointers, and native compilation to fast x86/x86-64 machine code.', {
      k: 'choice', q: 'What does `OPTION EXPLICIT` enforce in FreeBASIC and Visual Basic?', opts: ['Every line must have a line number', 'Every variable must be explicitly declared with `DIM` before use', 'All loops must use `GOTO`', 'Output goes to a printer'], a: 1
    }),
    L('basic23', 'basic', 3, 'STATIC Variables and Recursion', 'Declaring `STATIC count AS INTEGER` inside a `SUB` or `FUNCTION` preserves its value between calls — just like `static` locals in C.', {
      k: 'predict', code: 'FUNCTION Tick()\n    STATIC C AS INTEGER\n    C = C + 1\n    Tick = C\nEND FUNCTION\nPRINT Tick(); ","; Tick()', ans: ['1,2'], hint: 'STATIC C persists across calls: 1 then 2.'
    }),
    L('basic24', 'basic', 3, 'Classic Graphics: SCREEN, PSET, LINE, CIRCLE', 'QBasic and FreeBASIC make graphics a one-liner: `SCREEN 12` switches to 640x480 16-color VGA, `PSET (x, y), c` plots a pixel, and `LINE (x1,y1)-(x2,y2), c, B` draws a rectangle!', {
      k: 'blank', code: 'SCREEN 12\n___ (100, 100), 15', ans: [['PSET']], hint: 'BASIC command to plot a single pixel at (x, y).'
    }),
    L('basic25', 'basic', 3, 'Non-Blocking Game Loops with INKEY$', 'Unlike `INPUT` (which pauses until Enter), `INKEY$` returns the currently pressed key immediately (or `""` if none) — powering classic real-time BASIC games.', {
      k: 'choice', q: 'Why do BASIC game loops poll `INKEY$` instead of calling `INPUT`?', opts: ['`INPUT` cannot read letters', '`INKEY$` is non-blocking so the game keeps animating frames while checking for key presses', '`INKEY$` draws sprites', '`INPUT` only works in graphics mode'], a: 1
    }),
    L('basic26', 'basic', 3, 'Direct Memory Access: PEEK and POKE', 'On 8-bit microcomputers (Commodore 64, Apple II), `PEEK(addr)` read a byte directly from RAM/MMIO and `POKE addr, val` wrote a byte — changing screen border colors (`POKE 53280, 0` on C64) or poking machine code directly into RAM!', {
      k: 'choice', q: 'On classic 8-bit BASIC machines like the Commodore 64, what did `POKE 53280, 0` do?', opts: ['Printed 53280 to the screen', 'Wrote byte `0` directly to memory-mapped hardware register 53280 (changing the border color to black)', 'Deleted line 53280', 'Sorted an array'], a: 1
    }),
    L('basic27', 'basic', 3, 'Bitwise Truth: Why TRUE is -1 in BASIC', 'In BASIC, relational operators return `-1` (two\'s complement all-1s `11111111...`) for `TRUE` and `0` for `FALSE`, so a single bitwise `NOT`, `AND`, `OR` works identically for both logic and bitmasks!', {
      k: 'predict', code: 'PRINT (5 = 5); ","; (5 = 6)', ans: ['-1,0'], hint: 'BASIC represents TRUE as -1 and FALSE as 0.'
    }, { deep: 'Because `NOT -1` flips all bits to `0` (FALSE) and `NOT 0` flips all bits to `-1` (TRUE), BASIC needs no separate `&&`/`&` or `!`/`~` operators!' }),
    P('basicP3', 'basic', 3, 'Project: Recursive Factorial Function', 'Trace a structured recursive `FUNCTION Fact(N)` in QBasic/FreeBASIC.', {
      k: 'predict', code: 'FUNCTION Fact(N)\n    IF N <= 1 THEN\n        Fact = 1\n    ELSE\n        Fact = N * Fact(N - 1)\n    END IF\nEND FUNCTION\nPRINT Fact(5)', ans: ['120'], hint: '5 * 4 * 3 * 2 * 1 = 120.'
    })
  ];

  const PACK = { meta, units, lessons };
  if (typeof globalThis !== 'undefined') {
    (globalThis._CL_PACKS = globalThis._CL_PACKS || []).push(PACK);
    if (typeof CodeLessons !== 'undefined' && CodeLessons.registerPack) CodeLessons.registerPack(PACK);
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = PACK;
})();
