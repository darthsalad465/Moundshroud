// Cyber › 💻 Coding: the lessons and the checking logic. No page code here, so tests/lessons-test.js runs it in Node
// (it also runs every JavaScript answer, and every Python answer when Python is installed, to prove the stored answers are right).
// Exercise kinds:
//   run     Python or JavaScript: edit the code, run it in the sandbox (A.interp), and the output must match `expect` (and the code `must` patterns)
//   html    HTML/CSS: edit, see a live preview, and the code must match every `must` pattern
//   predict read the code and type what it prints (`ans`)
//   fix     one line has a bug (`line`, counted from 1): type the corrected line, checked against `ans`
//   blank   fill each ___ in the code, checked against `ans` (a list of accepted words per blank)
//   choice  pick one of `opts`; `a` is the right one
// `ci` makes a check ignore capitals; `sp` keeps spaces meaningful (shell code), otherwise spaces are ignored.
const CodeLessons = (() => {
  const LANGS = [
    { id: 'python', n: 'Python', ic: '🐍', run: true, about: 'Easy to read and used everywhere: scripts, data, security tools and AI.' },
    { id: 'javascript', n: 'JavaScript', ic: '🟨', run: true, about: 'The language of web pages, and of servers with Node.' },
    { id: 'html', n: 'HTML & CSS', ic: '🌐', run: true, about: 'The structure (HTML) and the look (CSS) of every web page.' },
    { id: 'scratch', n: 'Scratch', ic: '🐱', run: true, about: 'Blocks instead of typing: snap a hat, motion, looks and pen blocks together and watch the cat do it on the screen.' },
    { id: 'sql', n: 'SQL', ic: '🗃️', about: 'Ask questions of a database. Also how SQL injection works.' },
    { id: 'bash', n: 'Bash', ic: '🐚', about: 'The Linux and macOS command line, and shell scripts.' },
    { id: 'powershell', n: 'PowerShell', ic: '💠', about: 'The Windows command line and automation language.' },
    { id: 'c', n: 'C', ic: '⚙️', about: 'Close to the machine: memory, pointers, and why buffer overflows happen.' },
    { id: 'java', n: 'Java', ic: '☕', about: 'Big business software and Android apps, strictly typed.' },
    { id: 'csharp', n: 'C#', ic: '🎯', about: 'Windows programs, games with Unity, and web services.' },
    { id: 'go', n: 'Go', ic: '🐹', about: 'Simple, fast servers and command-line tools, with easy concurrency.' },
    { id: 'rust', n: 'Rust', ic: '🦀', about: 'Fast like C, but the compiler stops memory bugs before they run.' },
    { id: 'typescript', n: 'TypeScript', ic: '🔷', about: 'JavaScript with types, so mistakes show before the code runs.' },
    { id: 'cpp', n: 'C++', ic: '➕', about: 'C with classes and a big library: games, browsers, and fast programs.' },
    { id: 'holyc', n: 'HolyC', ic: '✝️', about: 'Terry Davis\'s language for TempleOS: C-like, with its own types and a few odd tricks.' },
    { id: 'kotlin', n: 'Kotlin', ic: '🟪', about: 'The main language for Android apps, shorter and safer than Java.' },
    { id: 'swift', n: 'Swift', ic: '🐦', about: 'Apple\'s language for iPhone, iPad and Mac apps.' },
    { id: 'php', n: 'PHP', ic: '🐘', about: 'Runs a huge share of web sites, WordPress included.' },
    { id: 'ruby', n: 'Ruby', ic: '💎', about: 'Friendly to read, and the language behind Ruby on Rails web apps.' },
    { id: 'lua', n: 'Lua', ic: '🌙', about: 'A tiny language built into games and apps: Roblox, World of Warcraft add-ons, Neovim.' },
    { id: 'binary', n: 'Binary & Hex', ic: '🔢', about: 'How computers store every number, letter and colour as 0s and 1s, and how to read it.' },
    { id: 'asm', n: 'Assembly (x86)', ic: '🔩', about: 'The processor\'s own instructions, as people read them when they reverse-engineer malware.' },
    /* ---------- the rest of the Playground's languages: one course each, first steps to a real idea ---------- */
    { id: 'scheme', n: 'Scheme', ic: 'λ', about: 'A tiny Lisp: everything is a list, and recursion does the work loops do elsewhere.' },
    { id: 'prolog', n: 'Prolog', ic: '🧩', about: 'Facts and rules instead of steps: you ask a question and the engine finds the answers.' },
    { id: 'forth', n: 'Forth', ic: '🗂️', about: 'A stack language: push numbers, then words that consume them. It runs on tiny machines.' },
    { id: 'basic', n: 'BASIC', ic: '🕹️', about: 'The beginner\'s language of the home computers, with line numbers and PRINT.' },
    { id: 'masm', n: 'MASM (x86)', ic: '🧱', about: 'Microsoft\'s assembler: x86 instructions with named data and sections.' },
    { id: 'fsharp', n: 'F#', ic: '🟦', about: 'Functional .NET: immutable values, pipes, and types that catch mistakes.' },
    { id: 'vbnet', n: 'VB.NET', ic: '🟪', about: 'Visual Basic on .NET: friendly words for Windows programs and office tools.' },
    { id: 'nodejs', n: 'Node.js', ic: '🟩', about: 'JavaScript outside the browser: files, servers and command-line tools.' },
    { id: 'batch', n: 'Batch', ic: '🪟', about: 'Windows .bat scripts: the oldest way to automate a PC.' },
    { id: 'vbscript', n: 'VBScript', ic: '🧾', about: 'The little scripting language Windows used for login scripts and automation.' },
    { id: 'jscript', n: 'JScript', ic: '🧷', about: 'Microsoft\'s own JavaScript, used by Windows scripting before Node existed.' },
    { id: 'perl', n: 'Perl', ic: '🐪', about: 'The text-processing workhorse: regular expressions and one-liners for logs.' },
    { id: 'awk', n: 'awk', ic: '🧰', about: 'Reads a file line by line and acts on fields: the classic log tool.' },
    { id: 'sed', n: 'sed', ic: '✂️', about: 'A stream editor: find and replace text in a pipe or a file.' },
    { id: 'fish', n: 'fish', ic: '🐟', about: 'A friendly Unix shell with sensible defaults and colour as you type.' },
    { id: 'haskell', n: 'Haskell', ic: '🎓', about: 'A pure functional language: no side effects unless the type says so.' },
    { id: 'zig', n: 'Zig', ic: '⚡', about: 'A modern C replacement: no hidden allocations, and compile-time code.' },
    { id: 'nim', n: 'Nim', ic: '🪶', about: 'Python-like syntax that compiles to fast native code.' },
    { id: 'commonlisp', n: 'Common Lisp', ic: '🌀', about: 'The programmable programming language: macros change the language itself.' },
    { id: 'clojure', n: 'Clojure', ic: '♻️', about: 'A Lisp on the JVM with immutable data by default.' },
    { id: 'erlang', n: 'Erlang', ic: '☎️', about: 'Built for telephone switches: millions of tiny processes that never stop.' },
    { id: 'elixir', n: 'Elixir', ic: '💧', about: 'Erlang\'s power with a friendly syntax and the Phoenix web framework.' },
    { id: 'ocaml', n: 'OCaml', ic: '🐫', about: 'Fast functional code with a type checker that finds the bugs before you run it.' },
    { id: 'r', n: 'R', ic: '📊', about: 'Statistics and graphs: the language of data science papers.' },
    { id: 'julia', n: 'Julia', ic: '🔬', about: 'Fast maths and science, with Python-like syntax and real speed.' },
    { id: 'fortran', n: 'Fortran', ic: '📐', about: 'The first high-level language, still running weather models and physics.' },
    { id: 'cobol', n: 'COBOL', ic: '🏦', about: 'The language of banks and payroll: still moving money every day.' },
    { id: 'pascal', n: 'Pascal', ic: '🅿️', about: 'A teaching language of clear structure: begin, end, and strong typing.' },
    { id: 'ada', n: 'Ada', ic: '🚀', about: 'Safety-critical software: aircraft, trains and satellites.' },
    { id: 'd', n: 'D', ic: '🟥', about: 'C++ done differently: garbage collection, slices and compile-time functions.' },
    { id: 'crystal', n: 'Crystal', ic: '🔮', about: 'Ruby-like code that compiles to fast native programs.' },
    { id: 'scala', n: 'Scala', ic: '🧬', about: 'Functional and object-oriented at once, on the Java virtual machine.' },
    { id: 'dart', n: 'Dart', ic: '🎪', about: 'The language behind Flutter apps, with null safety built in.' },
    { id: 'wat', n: 'WebAssembly (wat)', ic: '🧱', about: 'The text form of WebAssembly: a stack machine every browser can run.' },
    { id: 'bf', n: 'Brainfuck', ic: '🧠', about: 'Eight symbols and a tape of cells: the smallest useful programming language.' },
    { id: 'ook', n: 'Ook!', ic: '🐒', about: 'Brainfuck written in Orangutan: pairs of Ook words replace the symbols.' },
    { id: 'cow', n: 'Cow', ic: '🐄', about: 'Brainfuck made of mooing, with a few extra words.' },
    { id: 'befunge93', n: 'Befunge-93', ic: '🗺️', about: 'A two-dimensional program: the pointer walks the grid up, down, left or right.' },
    { id: 'funge98', n: 'Funge-98', ic: '🧿', about: 'Befunge grown up: any number of dimensions and fingerprints.' },
    { id: 'malbolge', n: 'Malbolge', ic: '😈', about: 'Designed to be almost impossible to program, on purpose.' },
    { id: 'piet', n: 'Piet', ic: '🎨', about: 'Programs are abstract paintings, and colours are the instructions.' },
    { id: 'chicken', n: 'Chicken', ic: '🐔', about: 'Every instruction is the word chicken, one per line.' },
    { id: 'intercal', n: 'INTERCAL', ic: '🙃', about: 'The joke language that invented COME FROM and requires polite politeness.' },
    { id: 'spl', n: 'SPL (Shakespeare)', ic: '🎭', about: 'Programs are plays: characters are variables and speeches do the work.' },
    { id: 'chef', n: 'Chef', ic: '👨‍🍳', about: 'Programs are recipes: ingredients, mixing bowls and baking.' },
    { id: 'whitespace', n: 'Whitespace', ic: '⬜', about: 'Only spaces, tabs and newlines count; visible characters are comments.' },
    { id: 'unlambda', n: 'Unlambda', ic: '🖤', about: 'A functional language with no lambda: s, k and i do everything.' },
    { id: 'lolcode', n: 'LOLCODE', ic: '😂', about: 'Programs in lolspeak: HAI starts and KTHXBYE ends.' },
    { id: 'arnoldc', n: 'ArnoldC', ic: '💪', about: 'Arnold Schwarzenegger film quotes are the keywords.' },
    { id: 'rockstar', n: 'Rockstar', ic: '🎸', about: 'Programs that read like 1980s rock lyrics, but really run.' },
    { id: 'emojicode', n: 'Emojicode', ic: '😀', about: 'Emoji are the keywords of this small object-oriented language.' },
    { id: 'false', n: 'FALSE', ic: '🧮', about: 'A stack language of single characters, named for its only value.' },
    { id: 'thue', n: 'Thue', ic: '🔁', about: 'No steps at all: the program is a set of rewrite rules and runs by chance.' },
    { id: 'underload', n: 'Underload', ic: '🪜', about: 'A stack language that runs on six symbols.' },
    { id: 'deadfish', n: 'Deadfish', ic: '🐠', about: 'Four commands: increment, decrement, square, output.' },
    { id: 'slashes', n: 'Slashes (///)', ic: '➗', about: 'A language of string substitution, where backslashes escape the slashes.' },
    { id: 'brainflak', n: 'Brain-Flak', ic: '🏀', about: 'A stack language in which every instruction is a bracket.' },
    { id: 'hq9', n: 'HQ9+', ic: '🍺', about: 'Four commands: Hello, Quine, 99 bottles and a counter.' },
    { id: 'fractran', n: 'FRACTRAN', ic: '⅗', about: 'A program is a list of fractions; multiplying by them is the whole language.' },
    { id: 'bct', n: 'BCT', ic: '🧩', about: 'Binary combinatory logic: s and k written in nothing but 0s and 1s.' },
    { id: 'whenever', n: 'Whenever', ic: '🎲', about: 'Statements run in any order at all, which is the whole joke.' },
    { id: 'hexagony', n: 'Hexagony', ic: '⬡', about: 'The program is a hexagon and the pointer has six ways to go.' },
    { id: 'velato', n: 'Velato', ic: '🎹', about: 'Programs are MIDI tunes: the notes are the instructions.' },
  ];
  const LEVELS = ['', 'Beginner', 'Intermediate', 'Advanced'];
  const L = (id, lang, lv, t, teach, ex) => ({ id, lang, lv, t, teach, ex });
  /* a mini project: a bigger exercise that builds a small real program (shown with 🛠, worth extra points) */
  const P = (id, lang, lv, t, teach, ex) => Object.assign(L(id, lang, lv, t, teach, ex), { proj: 1 });
  const LESSONS = [
    /* ---------- Scratch (blocks) ---------- */
    L('scr1', 'scratch', 1, 'Your first script', 'A Scratch script is a stack of blocks under a hat. The hat says when the script starts; the blocks under it run in order, top to bottom, one after the other.', { k: 'blank', code: 'when flag clicked\nmove 10 steps\n___ 4\n  turn 90 degrees\n  move 50 steps', ans: [['repeat']], hint: 'The block that runs the blocks inside it four times.' }),
    L('scr2', 'scratch', 1, 'What will it say?', 'say puts a speech bubble on the screen and prints the words in the output. Only the blocks the script reaches run, so a hat that is never pressed says nothing.', { k: 'predict', q: 'What does the cat say when you press the flag?', code: 'when flag clicked\nsay Ready! for 1\nrepeat 3\n  move 20 steps', ans: ['Ready!'], hint: 'The cat only says one thing.' }),
    L('scr3', 'scratch', 2, 'A square in four moves', 'repeat 4 with turn 90 degrees goes forward, turns, and after four turns is facing the way it started. With the pen down, the four sides join up into a square.', { k: 'choice', q: 'What does this script draw, with the pen down?', code: 'when flag clicked\npen down\nrepeat 4\n  move 50 steps\n  turn 90 degrees', opts: ['A square', 'A triangle', 'A straight line', 'A circle'], a: 0 }),
    L('scr4', 'scratch', 3, 'Keys and forever', 'when key pressed is a second hat: pressing that key starts its own script, even while the flag script is still going. forever repeats its blocks until you press ■ Stop, so it draws and answers keys for ever.', { k: 'predict', q: 'Right after you press the flag, before touching any key, what does the cat say?', code: 'when flag clicked\nsay Hello! for 1\nwhen key space pressed\nsay Jump! for 0.5', ans: ['Hello!'], hint: 'Only the flag script starts by itself.' }),
    /* ---------- Python ---------- */
    L('py1', 'python', 1, 'Say hello', 'print() shows text on the screen. Text goes in quotes: print("Hi").', { k: 'run', code: '# Make this print exactly: Hello, world!\n', expect: 'Hello, world!', must: ['print\\s*\\('], sol: 'print("Hello, world!")', hint: 'print("Hello, world!")' }),
    L('py2', 'python', 1, 'Variables', 'A variable is a name for a value: age = 36. You can do maths with it, and print() can show several things separated by commas.', { k: 'run', code: 'name = "Ada"\nage = 36\n# Print: Ada will be 37   (use the variables, and age + 1)\n', expect: 'Ada will be 37', must: ['age\\s*\\+\\s*1'], sol: 'name = "Ada"\nage = 36\nprint(name, "will be", age + 1)', hint: 'print(name, "will be", age + 1)' }),
    L('py3', 'python', 1, 'Division', 'Python has two kinds of division. 7 / 2 gives 3.5. 7 // 2 drops the remainder and gives a whole number. 7 % 2 gives the remainder.', { k: 'predict', code: 'x = 7 // 2\nprint(x)', ans: ['3'], hint: '// keeps only the whole part.' }),
    L('py4', 'python', 1, 'Loops', 'for repeats a block. range(1, 6) gives 1, 2, 3, 4, 5 (it stops before 6). The block under the for is indented by four spaces.', { k: 'run', code: '# Print the numbers 1 to 5, one per line, with a for loop\n', expect: '1\n2\n3\n4\n5', must: ['for\\s', 'range'], sol: 'for i in range(1, 6):\n    print(i)', hint: 'for i in range(1, 6):\n    print(i)' }),
    L('py5', 'python', 2, 'Functions', 'def makes a function. return sends a value back to whoever called it.', { k: 'run', code: 'def square(n):\n    # return n times n\n    pass\n\nprint(square(9))\n', expect: '81', must: ['return'], sol: 'def square(n):\n    return n * n\n\nprint(square(9))', hint: 'Replace pass with: return n * n' }),
    L('py6', 'python', 2, 'List comprehensions', 'A list comprehension builds a list in one line: [x * 2 for x in nums]. Add "if" to keep only some: [x for x in nums if x > 0].', { k: 'run', code: '# Make a list of the even numbers from 1 to 10 with a list comprehension, then print it\n', expect: '[2, 4, 6, 8, 10]', must: ['\\[.*\\bfor\\b.*\\bin\\b.*\\]'], sol: 'evens = [x for x in range(1, 11) if x % 2 == 0]\nprint(evens)', hint: '[x for x in range(1, 11) if x % 2 == 0]' }),
    L('py7', 'python', 2, 'Find the bug', 'Python stops with a NameError when you use a name that does not exist. A typo in a variable name is the most common cause.', { k: 'fix', code: 'def average(nums):\n    return sum(nums) / len(num)\n\nprint(average([2, 4, 6]))', line: 2, ans: ['return sum(nums) / len(nums)'], hint: 'Look at the name inside len().' }),
    L('py8', 'python', 2, 'Dictionaries', 'A dictionary maps keys to values: counts = {}. counts.get(w, 0) gives the value, or 0 when the key is new.', { k: 'run', code: 'text = "the cat and the hat"\ncounts = {}\n# Count each word in text into counts, then print how many times "the" appears\n', expect: '2', must: ['counts\\s*\\['], sol: 'text = "the cat and the hat"\ncounts = {}\nfor w in text.split():\n    counts[w] = counts.get(w, 0) + 1\nprint(counts["the"])', hint: 'for w in text.split():\n    counts[w] = counts.get(w, 0) + 1' }),
    L('py9', 'python', 3, 'Generators', 'yield turns a function into a generator: it hands out one value at a time and pauses until the next one is asked for. list() collects them all.', { k: 'run', code: 'def countdown(n):\n    # yield n, n-1, ... down to 1\n    pass\n\nprint(list(countdown(3)))\n', expect: '[3, 2, 1]', must: ['yield'], sol: 'def countdown(n):\n    while n > 0:\n        yield n\n        n -= 1\n\nprint(list(countdown(3)))', hint: 'while n > 0:\n    yield n\n    n -= 1' }),
    L('py10', 'python', 3, 'The default argument trap', 'A default value like items=[] is made once, when the function is defined, and then shared by every call.', { k: 'predict', code: 'def add(x, items=[]):\n    items.append(x)\n    return items\n\nadd(1)\nprint(add(2))', ans: ['[1, 2]'], hint: 'The same list is used by both calls.' }),
    L('py11', 'python', 3, 'Classes', 'A class bundles data and functions. __init__ sets up a new object; __str__ decides what print() shows for it.', { k: 'run', code: 'class Point:\n    def __init__(self, x, y):\n        self.x = x\n        self.y = y\n    # add __str__ so print shows (2, 3)\n\nprint(Point(2, 3))\n', expect: '(2, 3)', must: ['__str__|__repr__'], sol: 'class Point:\n    def __init__(self, x, y):\n        self.x = x\n        self.y = y\n    def __str__(self):\n        return f"({self.x}, {self.y})"\n\nprint(Point(2, 3))', hint: 'def __str__(self):\n    return f"({self.x}, {self.y})"' }),
    L('py12', 'python', 3, 'Handling errors', 'try runs code that might fail. The matching except block runs instead of crashing. int("abc") raises a ValueError.', { k: 'blank', code: 'try:\n    n = int("abc")\n___ ValueError:\n    print("not a number")', ans: [['except']], hint: 'The word that catches the error.' }),
    // Python: the full course (units are in UNITS below)
    L('py13', 'python', 1, 'Comments', 'A # starts a comment: a note for people. Python skips everything after # on that line.', { k: 'blank', code: '___ this line is a note for people\nprint("hi")', ans: [['#']], hint: 'The hash sign.' }),
    L('py14', 'python', 1, 'Text into numbers', '"4" in quotes is text. int() turns text into a whole number, float() into a decimal and str() turns a number into text.', { k: 'predict', code: 'print(int("4") + 2)', ans: ['6'], hint: '4 + 2' }),
    L('py15', 'python', 1, 'Repeating text', '* with text and a number repeats the text. + joins two pieces of text.', { k: 'predict', code: 'print("ha" * 3)', ans: ['hahaha'], hint: 'ha, three times.' }),
    L('py16', 'python', 1, 'input()', 'input("Your name? ") waits for the user to type and gives back what they typed, always as text.', { k: 'choice', q: 'age = input("Age? ") and the user types 30. What type is age?', opts: ['str (text)', 'int (a whole number)', 'float', 'bool'], a: 0 }),
    P('pyP1', 'python', 1, 'Project: tip calculator', 'Your first small program. A 15% tip is the bill times 0.15.', { k: 'run', code: 'bill = 50\n# Work out a 15% tip and print exactly: Tip: 7.5\n', expect: 'Tip: 7.5', must: ['\\*'], sol: 'bill = 50\ntip = bill * 0.15\nprint("Tip:", tip)', hint: 'print("Tip:", bill * 0.15)' }),
    L('py17', 'python', 1, 'Indexing', 'Each letter of a string has a number, starting at 0. s[0] is the first letter and s[-1] the last.', { k: 'predict', code: 's = "python"\nprint(s[0], s[-1])', ans: ['p n'], hint: 'First letter, last letter.' }),
    L('py18', 'python', 2, 'Slicing', 's[a:b] gives the letters from place a up to, but not including, place b.', { k: 'predict', code: 'print("hello world"[0:5])', ans: ['hello'], hint: 'Places 0, 1, 2, 3 and 4.' }),
    L('py19', 'python', 1, 'f-strings', 'Put f before the quotes and write values inside {}: f"I am {age}". It is the easiest way to build text.', { k: 'run', code: 'name = "Ada"\nscore = 97\n# Print exactly: Ada scored 97%   (use an f-string)\n', expect: 'Ada scored 97%', must: ['f["\']'], sol: 'name = "Ada"\nscore = 97\nprint(f"{name} scored {score}%")', hint: 'print(f"{name} scored {score}%")' }),
    L('py20', 'python', 2, 'String methods', 'Strings have methods: strip() trims spaces from the ends, upper() makes capitals, lower() small letters, replace(a, b) swaps text. They can be chained.', { k: 'predict', code: 'print(" Hi ".strip().upper())', ans: ['HI'], hint: 'Trim, then capitals.' }),
    L('py21', 'python', 2, 'split and join', 'split(",") cuts text into a list at each comma. "-".join(list) glues a list back together with dashes.', { k: 'run', code: 'letters = "a,b,c"\n# Print exactly: a-b-c   (split on the commas, then join with dashes)\n', expect: 'a-b-c', must: ['split', 'join'], sol: 'letters = "a,b,c"\nprint("-".join(letters.split(",")))', hint: '"-".join(letters.split(","))' }),
    L('py22', 'python', 2, 'Find the bug', 'Python will not add text and a number with +. Turn the number into text with str(), or let print() join them with a comma.', { k: 'fix', code: 'age = 5\nprint("Age: " + age)', line: 2, ans: ['print("Age: " + str(age))', 'print("Age:", age)', 'print(f"Age: {age}")'], hint: 'Wrap age in str().' }),
    L('py23', 'python', 1, 'if, elif, else', 'if runs a block when its test is true. elif tests again when the first was false. else catches everything left. The block is indented.', { k: 'run', code: 'temp = 30\n# Print hot if temp is over 25, warm if over 15, otherwise cold\n', expect: 'hot', must: ['\\bif\\b', '\\belif\\b|\\belse\\b'], sol: 'temp = 30\nif temp > 25:\n    print("hot")\nelif temp > 15:\n    print("warm")\nelse:\n    print("cold")', hint: 'if temp > 25:\n    print("hot")\nelif temp > 15:' }),
    L('py24', 'python', 1, 'and, or, not', 'and is true only when both sides are true. or is true when either side is. not flips True and False.', { k: 'predict', code: 'print(5 > 3 and 2 > 4)', ans: ['False'], hint: 'Is 2 bigger than 4?' }),
    L('py25', 'python', 2, 'Truthy and falsy', 'In an if, empty things count as False: "", 0, [], {} and None. Anything else counts as True, even the text "0".', { k: 'predict', code: 'print(bool(""), bool("0"), bool([]))', ans: ['False True False'], hint: 'Only "0" has something in it.' }),
    L('py26', 'python', 1, 'Find the bug', '= stores a value. == asks "are these equal?". An if needs ==.', { k: 'fix', code: 'x = 5\nif x = 5:\n    print("five")', line: 2, ans: ['if x == 5:'], hint: 'Two equals signs to compare.' }),
    L('py27', 'python', 3, 'match and case', 'match (Python 3.10 and later) compares one value against several patterns. case _ catches anything that did not match.', { k: 'blank', code: 'cmd = "go"\nmatch cmd:\n    ___ "go":\n        print("going")\n    ___ _:\n        print("unknown")', ans: [['case'], ['case']], hint: 'The same word twice.' }),
    P('pyP2', 'python', 2, 'Project: grade machine', 'Turn a score into a letter grade: 90 and up is A, 80 and up B, 70 and up C, anything else F.', { k: 'run', code: 'score = 83\n# Print the letter grade for score\n', expect: 'B', must: ['\\belif\\b'], sol: 'score = 83\nif score >= 90:\n    print("A")\nelif score >= 80:\n    print("B")\nelif score >= 70:\n    print("C")\nelse:\n    print("F")', hint: 'if score >= 90: ... elif score >= 80: ...' }),
    L('py28', 'python', 2, 'while loops', 'while repeats its block as long as the test is true. Make sure something in the block changes, or it loops for ever.', { k: 'predict', code: 'n = 1\nwhile n < 50:\n    n *= 3\nprint(n)', ans: ['81'], hint: '1, 3, 9, 27, then once more.' }),
    L('py29', 'python', 2, 'break', 'break leaves the loop at once. print(x, end=" ") prints a space instead of a new line.', { k: 'predict', code: 'for i in range(10):\n    if i == 3:\n        break\n    print(i, end=" ")', ans: ['0 1 2'], hint: 'It stops when i reaches 3.' }),
    L('py30', 'python', 2, 'continue', 'continue skips the rest of this turn of the loop and goes on to the next one.', { k: 'blank', code: '# print only the odd numbers below 5\nfor i in range(5):\n    if i % 2 == 0:\n        ___\n    print(i)', ans: [['continue']], hint: 'Skip to the next turn.' }),
    L('py31', 'python', 2, 'enumerate', 'enumerate(items) gives each item together with its position, so you do not have to count yourself.', { k: 'predict', code: 'for i, c in enumerate("ab"):\n    print(i, c)', ans: ['0 a\n1 b'], hint: 'Positions start at 0.' }),
    L('py32', 'python', 2, 'zip', 'zip(a, b) walks two lists side by side, giving one item from each at a time.', { k: 'run', code: 'names = ["Ann", "Bob"]\nages = [31, 25]\n# Print each name with its age, one per line: Ann 31\n', expect: 'Ann 31\nBob 25', must: ['zip'], sol: 'names = ["Ann", "Bob"]\nages = [31, 25]\nfor n, a in zip(names, ages):\n    print(n, a)', hint: 'for n, a in zip(names, ages):' }),
    P('pyP3', 'python', 2, 'Project: FizzBuzz', 'The classic interview test. Print 1 to 15, but Fizz for multiples of 3, Buzz for multiples of 5 and FizzBuzz for multiples of both.', { k: 'run', code: '# FizzBuzz from 1 to 15, one per line\n', expect: '1\n2\nFizz\n4\nBuzz\nFizz\n7\n8\nFizz\nBuzz\n11\nFizz\n13\n14\nFizzBuzz', must: ['\\bfor\\b|\\bwhile\\b'], sol: 'for i in range(1, 16):\n    if i % 15 == 0:\n        print("FizzBuzz")\n    elif i % 3 == 0:\n        print("Fizz")\n    elif i % 5 == 0:\n        print("Buzz")\n    else:\n        print(i)', hint: 'Test i % 15 first, then 3, then 5.' }),
    L('py33', 'python', 1, 'Lists', 'A list holds items in order: [3, 1, 2]. append(x) adds to the end and sort() puts them in order.', { k: 'run', code: 'nums = [3, 1, 2]\n# Add 4 with append, sort the list, then print it\n', expect: '[1, 2, 3, 4]', must: ['append'], sol: 'nums = [3, 1, 2]\nnums.append(4)\nnums.sort()\nprint(nums)', hint: 'nums.append(4)\nnums.sort()' }),
    L('py34', 'python', 2, 'pop', 'pop() takes the last item out of a list and hands it back. pop(0) takes the first.', { k: 'predict', code: 'a = [1, 2, 3]\nx = a.pop()\nprint(x, a)', ans: ['3 [1, 2]'], hint: 'The last item leaves the list.' }),
    L('py35', 'python', 3, 'Two names, one list', 'b = a does not copy a list. Both names point at the same list. Use a.copy() or a[:] for a real copy.', { k: 'predict', code: 'a = [1, 2]\nb = a\nb.append(3)\nprint(a)', ans: ['[1, 2, 3]'], hint: 'a and b are the same list.' }),
    L('py36', 'python', 2, 'Tuples and unpacking', 'x, y = 1, 2 sets two names at once. x, y = y, x swaps them without a spare variable.', { k: 'predict', code: 'x, y = 1, 2\nx, y = y, x\nprint(x, y)', ans: ['2 1'], hint: 'They swap.' }),
    L('py37', 'python', 2, 'Tuples cannot change', 'A tuple is like a list in round brackets, (1, 2, 3), but it can never be changed after it is made.', { k: 'choice', q: 't = (1, 2, 3) and then t[0] = 9. What happens?', opts: ['t becomes (9, 2, 3)', 'TypeError: tuples cannot be changed', 'A second tuple is made', 'Nothing happens'], a: 1 }),
    L('py38', 'python', 2, 'Sorting with a key', 'sorted(items, key=len) sorts by whatever the key function returns, here the length.', { k: 'run', code: 'words = ["ccc", "a", "bb"]\n# Print the words sorted from shortest to longest\n', expect: "['a', 'bb', 'ccc']", must: ['key\\s*='], sol: 'words = ["ccc", "a", "bb"]\nprint(sorted(words, key=len))', hint: 'sorted(words, key=len)' }),
    P('pyP4', 'python', 2, 'Project: shopping total', 'sum() adds up a list and max() finds the biggest item.', { k: 'run', code: 'prices = [2.5, 4, 1.25]\n# Print exactly two lines:\n# Total: 7.75\n# Most expensive: 4\n', expect: 'Total: 7.75\nMost expensive: 4', must: ['sum|for', 'max|sort'], sol: 'prices = [2.5, 4, 1.25]\nprint("Total:", sum(prices))\nprint("Most expensive:", max(prices))', hint: 'print("Total:", sum(prices))' }),
    L('py39', 'python', 2, 'Looping over a dictionary', 'd.items() gives each key and value together. d.keys() gives the keys, d.values() the values.', { k: 'run', code: 'prices = {"apple": 1, "pear": 2}\n# Print one line per fruit: apple costs 1\n', expect: 'apple costs 1\npear costs 2', must: ['items'], sol: 'prices = {"apple": 1, "pear": 2}\nfor fruit, cost in prices.items():\n    print(fruit, "costs", cost)', hint: 'for fruit, cost in prices.items():' }),
    L('py40', 'python', 2, 'Sets', 'A set keeps only one copy of each value: {1, 2, 2} is {1, 2}. It is the fastest way to remove duplicates.', { k: 'predict', code: 'print(len({1, 2, 2, 3, 3, 3}))', ans: ['3'], hint: 'Count the different numbers.' }),
    L('py41', 'python', 3, 'Set maths', 'a & b gives what is in both sets, a | b what is in either, a - b what is in a but not in b.', { k: 'predict', code: 'a = {1, 2, 3}\nb = {2, 3, 4}\nprint(a & b)', ans: ['{2, 3}'], hint: 'In both.' }),
    L('py42', 'python', 2, 'Find the bug', 'd["key"] stops with a KeyError when the key is missing. d.get("key") gives None instead, or a default: d.get("key", 0).', { k: 'fix', code: 'ages = {"Ann": 31}\nprint(ages["Cy"])', line: 2, ans: ['print(ages.get("Cy"))', 'print(ages.get("Cy", 0))', 'print(ages.get("Cy", "unknown"))'], hint: 'Use .get()' }),
    L('py43', 'python', 3, 'Dictionary comprehensions', '{k: v for ...} builds a dictionary in one line, like a list comprehension with a key and a value.', { k: 'run', code: '# Make a dictionary of 1, 2, 3 and their squares with a dictionary comprehension, then print it\n', expect: '{1: 1, 2: 4, 3: 9}', must: ['\\{[^}]*\\bfor\\b'], sol: 'squares = {n: n * n for n in range(1, 4)}\nprint(squares)', hint: '{n: n * n for n in range(1, 4)}' }),
    P('pyP5', 'python', 2, 'Project: most common word', 'Count words with a dictionary, then find the biggest count.', { k: 'run', code: 'text = "the cat saw the dog and the bird"\n# Print the most common word and how often it appears: the 3\n', expect: 'the 3', must: ['split'], sol: 'text = "the cat saw the dog and the bird"\ncounts = {}\nfor w in text.split():\n    counts[w] = counts.get(w, 0) + 1\nbest = max(counts, key=counts.get)\nprint(best, counts[best])', hint: 'max(counts, key=counts.get) finds the word with the biggest count.' }),
    L('py44', 'python', 2, 'Keyword arguments', 'You can name arguments when you call: f(1, c=10). Any you leave out keep their default.', { k: 'predict', code: 'def f(a, b=2, c=3):\n    return a + b * c\n\nprint(f(1, c=10))', ans: ['21'], hint: 'a=1, b=2, c=10' }),
    L('py45', 'python', 3, '*args', '*nums collects any number of arguments into a tuple. **opts does the same for named arguments, into a dictionary.', { k: 'run', code: 'def total(*nums):\n    # add up all the numbers passed in\n    pass\n\nprint(total(1, 2, 3))\n', expect: '6', must: ['sum|for'], sol: 'def total(*nums):\n    return sum(nums)\n\nprint(total(1, 2, 3))', hint: 'return sum(nums)' }),
    L('py46', 'python', 2, 'Scope', 'A variable set inside a function is local: it is a new name that disappears when the function ends. The outside one is untouched.', { k: 'predict', code: 'x = 1\ndef f():\n    x = 5\nf()\nprint(x)', ans: ['1'], hint: 'The x inside f is a different x.' }),
    L('py47', 'python', 3, 'lambda', 'lambda makes a tiny unnamed function: lambda p: p[1] takes p and returns its second item. It is handy as a sort key.', { k: 'run', code: 'pets = [("Rex", 5), ("Tom", 2), ("Fido", 9)]\n# Sort pets by age with sorted and a lambda, then print the names youngest first, one per line\n', expect: 'Tom\nRex\nFido', must: ['lambda'], sol: 'pets = [("Rex", 5), ("Tom", 2), ("Fido", 9)]\nfor name, age in sorted(pets, key=lambda p: p[1]):\n    print(name)', hint: 'sorted(pets, key=lambda p: p[1])' }),
    L('py48', 'python', 3, 'Recursion', 'A recursive function calls itself on a smaller problem, and stops at a simple case. 5! = 5 × 4!.', { k: 'run', code: 'def factorial(n):\n    # return 1 when n is 0 or 1, otherwise n * factorial(n - 1)\n    pass\n\nprint(factorial(5))\n', expect: '120', must: ['factorial\\s*\\(\\s*n\\s*-\\s*1\\s*\\)'], sol: 'def factorial(n):\n    if n <= 1:\n        return 1\n    return n * factorial(n - 1)\n\nprint(factorial(5))', hint: 'if n <= 1:\n    return 1\nreturn n * factorial(n - 1)' }),
    P('pyP6', 'python', 3, 'Project: password checker', 'A real security tool. weak: under 8 characters. strong: 12 or more with a digit and a symbol. Otherwise ok. any() is true when at least one item passes.', { k: 'run', code: 'def strength(p):\n    # return "weak", "ok" or "strong"\n    return "?"\n\nfor p in ["cat", "sunshine2024", "Correct-Horse-9-Battery"]:\n    print(p + ":", strength(p))\n', expect: 'cat: weak\nsunshine2024: ok\nCorrect-Horse-9-Battery: strong', must: ['def strength'], sol: 'def strength(p):\n    if len(p) < 8:\n        return "weak"\n    digit = any(c.isdigit() for c in p)\n    symbol = any(not c.isalnum() for c in p)\n    if len(p) >= 12 and digit and symbol:\n        return "strong"\n    return "ok"\n\nfor p in ["cat", "sunshine2024", "Correct-Horse-9-Battery"]:\n    print(p + ":", strength(p))', hint: 'any(c.isdigit() for c in p) and any(not c.isalnum() for c in p)' }),
    L('py49', 'python', 2, 'finally', 'finally runs at the end whether there was an error or not. It is used to close files and connections.', { k: 'predict', code: 'try:\n    print("a")\n    1 / 0\nexcept ZeroDivisionError:\n    print("b")\nfinally:\n    print("c")', ans: ['a\nb\nc'], hint: 'All three lines print.' }),
    L('py50', 'python', 3, 'Raising errors', 'raise ValueError("message") stops a function and reports a problem. Whoever called it can catch it with except.', { k: 'run', code: 'def check_age(age):\n    # raise a ValueError("age cannot be negative") when age is below 0\n    return age\n\ntry:\n    check_age(-5)\nexcept ValueError as e:\n    print("Problem:", e)\n', expect: 'Problem: age cannot be negative', must: ['raise'], sol: 'def check_age(age):\n    if age < 0:\n        raise ValueError("age cannot be negative")\n    return age\n\ntry:\n    check_age(-5)\nexcept ValueError as e:\n    print("Problem:", e)', hint: 'if age < 0:\n    raise ValueError("age cannot be negative")' }),
    L('py51', 'python', 2, 'Common errors', 'Reading past the end of a list gives an IndexError. A missing dictionary key gives a KeyError. int("abc") gives a ValueError. "a" + 1 gives a TypeError.', { k: 'choice', q: 'Which error does [1, 2][5] give?', opts: ['KeyError', 'IndexError', 'ValueError', 'TypeError'], a: 1 }),
    L('py52', 'python', 2, 'Reading files', 'with open("file") as f: opens a file and closes it again by itself at the end of the block. f.read() reads all of it.', { k: 'blank', code: '___ open("notes.txt") as f:\n    text = f.___()', ans: [['with'], ['read']], hint: 'with, then read' }),
    L('py53', 'python', 3, 'JSON', 'JSON is the text format web services use. json.dumps turns Python data into JSON text; json.loads turns it back.', { k: 'run', code: 'import json\ndata = {"name": "Ada", "age": 36}\n# Turn data into JSON text with json.dumps and print it\n', expect: '{"name": "Ada", "age": 36}', must: ['json\\.dumps'], sol: 'import json\ndata = {"name": "Ada", "age": 36}\nprint(json.dumps(data))', hint: 'print(json.dumps(data))' }),
    L('py54', 'python', 2, 'Methods', 'A method is a function inside a class. Its first parameter, self, is the object it was called on.', { k: 'run', code: 'class Dog:\n    def __init__(self, name):\n        self.name = name\n    # add a method bark that returns "Rex says woof" using self.name\n\nprint(Dog("Rex").bark())\n', expect: 'Rex says woof', must: ['def\\s+bark'], sol: 'class Dog:\n    def __init__(self, name):\n        self.name = name\n    def bark(self):\n        return f"{self.name} says woof"\n\nprint(Dog("Rex").bark())', hint: 'def bark(self):\n    return f"{self.name} says woof"' }),
    L('py55', 'python', 3, 'Inheritance and super()', 'class Cat(Animal) makes Cat a kind of Animal. super().__init__(name) runs the Animal set-up first.', { k: 'run', code: 'class Animal:\n    def __init__(self, name):\n        self.name = name\n\nclass Cat(Animal):\n    def __init__(self, name, lives):\n        # call Animal\'s __init__ with super(), then store lives\n        pass\n\nc = Cat("Tom", 9)\nprint(c.name, c.lives)\n', expect: 'Tom 9', must: ['super\\(\\)'], sol: 'class Animal:\n    def __init__(self, name):\n        self.name = name\n\nclass Cat(Animal):\n    def __init__(self, name, lives):\n        super().__init__(name)\n        self.lives = lives\n\nc = Cat("Tom", 9)\nprint(c.name, c.lives)', hint: 'super().__init__(name)\nself.lives = lives' }),
    L('py56', 'python', 3, 'Shared class attributes', 'A variable set in the class body, outside any method, is shared by every object. Set per-object data in __init__ with self.', { k: 'predict', code: 'class Dog:\n    tricks = []\n    def add(self, t):\n        self.tricks.append(t)\n\na = Dog()\nb = Dog()\na.add("sit")\nprint(b.tricks)', ans: ["['sit']"], hint: 'There is only one tricks list.' }),
    L('py57', 'python', 3, 'Dataclasses', '@dataclass writes __init__, __repr__ and == for you from the fields you list.', { k: 'predict', code: 'from dataclasses import dataclass\n\n@dataclass\nclass P:\n    x: int\n    y: int\n\nprint(P(1, 2))', ans: ['P(x=1, y=2)'], hint: 'The class name and its fields.' }),
    P('pyP7', 'python', 3, 'Project: bank account', 'A class that guards its own data. withdraw must refuse to go below zero by raising ValueError("not enough money").', { k: 'run', code: 'class Account:\n    def __init__(self, owner):\n        self.owner = owner\n        self.balance = 0\n    def deposit(self, amount):\n        self.balance += amount\n    def withdraw(self, amount):\n        # take amount off, but raise ValueError("not enough money") if it is more than the balance\n        pass\n\nacct = Account("Ada")\nacct.deposit(100)\nacct.withdraw(30)\ntry:\n    acct.withdraw(500)\nexcept ValueError as e:\n    print("Error:", e)\nprint("Balance:", acct.balance)\n', expect: 'Error: not enough money\nBalance: 70', must: ['raise'], sol: 'class Account:\n    def __init__(self, owner):\n        self.owner = owner\n        self.balance = 0\n    def deposit(self, amount):\n        self.balance += amount\n    def withdraw(self, amount):\n        if amount > self.balance:\n            raise ValueError("not enough money")\n        self.balance -= amount\n\nacct = Account("Ada")\nacct.deposit(100)\nacct.withdraw(30)\ntry:\n    acct.withdraw(500)\nexcept ValueError as e:\n    print("Error:", e)\nprint("Balance:", acct.balance)', hint: 'if amount > self.balance:\n    raise ValueError("not enough money")\nself.balance -= amount' }),
    L('py58', 'python', 3, 'Decorators', 'A decorator wraps a function in another one. @shout above def hi means hi = shout(hi).', { k: 'predict', code: 'def shout(f):\n    def wrap():\n        return f().upper() + "!"\n    return wrap\n\n@shout\ndef hi():\n    return "hi"\n\nprint(hi())', ans: ['HI!'], hint: 'The wrapper changes what hi returns.' }),
    L('py59', 'python', 2, 'Imports', 'import brings in a module from Python\'s standard library. from collections import Counter brings in just one name.', { k: 'blank', code: 'from collections import ___\nc = Counter("banana")', ans: [['Counter']], hint: 'The name used on the next line.' }),
    L('py60', 'python', 3, 'Counter', 'Counter counts things for you. most_common(1) gives the top item and its count.', { k: 'run', code: 'from collections import Counter\n# Print the most common letter in "banana" with Counter(...).most_common(1)\n', expect: "[('a', 3)]", must: ['most_common'], sol: 'from collections import Counter\nprint(Counter("banana").most_common(1))', hint: 'print(Counter("banana").most_common(1))' }),
    L('py61', 'python', 2, 'pip and virtual environments', 'pip install name downloads a package from PyPI. python -m venv env makes a private folder of packages for one project, so projects do not clash.', { k: 'choice', q: 'What does python -m venv env make?', opts: ['A separate folder of packages for one project', 'A virus scan', 'A new Python version', 'A backup of your code'], a: 0 }),
    L('py62', 'python', 3, 'Type hints', 'def add(a: int, b: int) -> int: says what types are expected. Tools like mypy check them, but Python itself does not when it runs.', { k: 'choice', q: 'def add(a: int, b: int) -> int: return a + b. What does add("x", "y") do?', opts: ['A TypeError', 'Returns "xy": hints are not checked when it runs', 'Returns 0', 'It does not start'], a: 1 }),
    L('py63', 'python', 3, 'any and all', 'all(...) is True when every item passes, any(...) when at least one does.', { k: 'predict', code: 'nums = [2, 4, 7]\nprint(all(n % 2 == 0 for n in nums), any(n > 5 for n in nums))', ans: ['False True'], hint: '7 is odd and bigger than 5.' }),
    P('pyP8', 'python', 3, 'Project: log analyzer', 'Security staff read logs all day. Count each kind of ERROR with Counter and list the most common first. split(" ", 1) cuts at the first space only.', { k: 'run', code: 'from collections import Counter\nlogs = ["ERROR disk full", "INFO started", "ERROR disk full", "WARN slow", "ERROR timeout"]\n# Print each error message with its count, most common first:\n# 2 disk full\n# 1 timeout\n', expect: '2 disk full\n1 timeout', must: ['Counter\\s*\\('], sol: 'from collections import Counter\nlogs = ["ERROR disk full", "INFO started", "ERROR disk full", "WARN slow", "ERROR timeout"]\nerrors = Counter(line.split(" ", 1)[1] for line in logs if line.startswith("ERROR"))\nfor msg, n in errors.most_common():\n    print(n, msg)', hint: 'Counter(line.split(" ", 1)[1] for line in logs if line.startswith("ERROR"))' }),

    /* ---------- JavaScript ---------- */
    L('js1', 'javascript', 1, 'Say hello', 'console.log() prints a line. Text goes in quotes.', { k: 'run', code: '// Make this print exactly: Hello, world!\n', expect: 'Hello, world!', must: ['console\\.log'], sol: 'console.log("Hello, world!");', hint: 'console.log("Hello, world!");' }),
    L('js2', 'javascript', 1, 'Variables and template strings', 'const makes a name that cannot be reassigned; let one that can. Backticks build text with values inside: `I am ${age}`.', { k: 'run', code: 'const name = "Ada";\nconst age = 36;\n// Print: Ada is 36   (use backticks and ${...})\n', expect: 'Ada is 36', must: ['`'], sol: 'const name = "Ada";\nconst age = 36;\nconsole.log(`${name} is ${age}`);', hint: 'console.log(`${name} is ${age}`);' }),
    L('js3', 'javascript', 1, 'Text plus number', 'When + has a string on one side, JavaScript joins text instead of adding numbers.', { k: 'predict', code: 'console.log("5" + 3);', ans: ['53'], hint: '"5" is text, so 3 is joined to it.' }),
    L('js4', 'javascript', 1, 'Loops', 'for (let i = 1; i <= 10; i++) runs the block with i = 1, 2, ... 10.', { k: 'run', code: '// Add up the numbers 1 to 10 with a loop and print the total\nlet total = 0;\n', expect: '55', must: ['for|while|reduce'], sol: 'let total = 0;\nfor (let i = 1; i <= 10; i++) total += i;\nconsole.log(total);', hint: 'for (let i = 1; i <= 10; i++) total += i;' }),
    L('js5', 'javascript', 2, 'map and arrow functions', 'An arrow function is a short function: n => n * 2. arr.map(fn) makes a new array with fn applied to every item.', { k: 'run', code: 'const nums = [1, 2, 3];\n// Double every number with map, then print them joined by commas: 2,4,6\n', expect: '2,4,6', must: ['\\.map\\s*\\('], sol: 'const nums = [1, 2, 3];\nconst doubled = nums.map(n => n * 2);\nconsole.log(doubled.join(","));', hint: 'nums.map(n => n * 2).join(",")' }),
    L('js6', 'javascript', 2, 'Sorting surprise', 'sort() with no function compares items as text, so "10" comes before "3".', { k: 'predict', code: 'console.log([10, 1, 3].sort().join(" "));', ans: ['1 10 3'], hint: 'Compare them as words: "1", "10", "3".' }),
    L('js7', 'javascript', 2, 'Find the bug', 'Property names are case-sensitive. A missing property gives undefined, not an error.', { k: 'fix', code: 'const user = { name: "Ada" };\nconsole.log(user.Name);', line: 2, ans: ['console.log(user.name);', 'console.log(user.name)', 'console.log(user["name"]);', 'console.log(user["name"])'], hint: 'Check the capital letter.' }),
    L('js8', 'javascript', 2, 'filter', 'arr.filter(fn) keeps the items where fn returns true.', { k: 'run', code: 'const people = [{ n: "Ann", age: 17 }, { n: "Bob", age: 20 }, { n: "Cy", age: 31 }];\n// Print the names of people 18 or older, joined by ", "   ->  Bob, Cy\n', expect: 'Bob, Cy', must: ['\\.filter\\s*\\('], sol: 'const people = [{ n: "Ann", age: 17 }, { n: "Bob", age: 20 }, { n: "Cy", age: 31 }];\nconsole.log(people.filter(p => p.age >= 18).map(p => p.n).join(", "));', hint: 'people.filter(p => p.age >= 18).map(p => p.n)' }),
    L('js9', 'javascript', 3, 'async and await', 'A Promise is a value that arrives later. await waits for it without freezing the page. Code here can use await at the top level.', { k: 'run', code: 'const later = v => new Promise(r => setTimeout(() => r(v), 50));\n// await later(40) and later(2), then print their sum\n', expect: '42', must: ['await'], sol: 'const later = v => new Promise(r => setTimeout(() => r(v), 50));\nconst a = await later(40);\nconst b = await later(2);\nconsole.log(a + b);', hint: 'const a = await later(40);' }),
    L('js10', 'javascript', 3, 'Closures and var', 'var belongs to the whole function, not to each loop turn, so every arrow function below sees the same i. let would make a new i per turn.', { k: 'predict', code: 'var fs = [];\nfor (var i = 0; i < 3; i++) fs.push(() => i);\nconsole.log(fs.map(f => f()).join(","));', ans: ['3,3,3'], hint: 'What is i after the loop ends?' }),
    L('js11', 'javascript', 3, 'Classes and inheritance', 'class Dog extends Animal makes Dog a kind of Animal. A method with the same name in Dog replaces the Animal one.', { k: 'run', code: 'class Animal {\n  constructor(name) { this.name = name; }\n  speak() { return `${this.name} makes a sound`; }\n}\n// Write class Dog that extends Animal so this prints: Rex barks\n\nconsole.log(new Dog("Rex").speak());\n', expect: 'Rex barks', must: ['extends\\s+Animal'], sol: 'class Animal {\n  constructor(name) { this.name = name; }\n  speak() { return `${this.name} makes a sound`; }\n}\nclass Dog extends Animal {\n  speak() { return `${this.name} barks`; }\n}\nconsole.log(new Dog("Rex").speak());', hint: 'class Dog extends Animal { speak() { return `${this.name} barks`; } }' }),
    L('js12', 'javascript', 3, 'Spread', 'Three dots spread an array into its items, so [...a, ...b] makes one new array with all of them.', { k: 'blank', code: 'const a = [1, 2], b = [3];\nconst all = [___a, ___b];\nconsole.log(all); // [1, 2, 3]', ans: [['...'], ['...']], hint: 'Three dots.' }),
    // JavaScript: the full course
    L('js13', 'javascript', 1, 'typeof', 'typeof tells you what kind of value you have: "number", "string", "boolean", "object", "undefined" or "function".', { k: 'predict', code: 'console.log(typeof 42, typeof "hi");', ans: ['number string'], hint: 'A number, then text.' }),
    L('js14', 'javascript', 1, 'const means fixed', 'A name made with const can never be pointed at a new value. Use let when it must change.', { k: 'choice', q: 'const x = 1; x = 2;  What happens?', opts: ['x becomes 2', 'TypeError: Assignment to constant variable', 'x becomes 3', 'Nothing'], a: 1 }),
    L('js15', 'javascript', 1, 'Maths operators', '% gives the remainder of a division. ** raises to a power: 2 ** 3 is 2 × 2 × 2.', { k: 'predict', code: 'console.log(10 % 3, 2 ** 3);', ans: ['1 8'], hint: '10 = 3 × 3 + 1' }),
    P('jsP1', 'javascript', 1, 'Project: temperature converter', 'Fahrenheit is Celsius × 9 ÷ 5 + 32.', { k: 'run', code: 'const c = 20;\n// Convert c to Fahrenheit and print exactly: 20°C is 68°F\n', expect: '20°C is 68°F', must: ['\\*\\s*9|9\\s*\\*'], sol: 'const c = 20;\nconst f = c * 9 / 5 + 32;\nconsole.log(`${c}°C is ${f}°F`);', hint: 'const f = c * 9 / 5 + 32;' }),
    L('js16', 'javascript', 1, 'slice', 'str.slice(a, b) gives the letters from place a up to, but not including, place b. Places start at 0.', { k: 'predict', code: 'console.log("JavaScript".slice(0, 4));', ans: ['Java'], hint: 'Places 0 to 3.' }),
    L('js17', 'javascript', 2, 'split', 'split("-") cuts a string into an array at each dash. .length counts the items.', { k: 'predict', code: 'console.log("a-b-c".split("-").length);', ans: ['3'], hint: 'How many pieces?' }),
    L('js18', 'javascript', 1, 'String methods', 'trim() removes spaces from both ends. toUpperCase() makes capitals. Methods can be chained: s.trim().toUpperCase().', { k: 'run', code: 'const s = "  hello  ";\n// Print it trimmed and in capitals: HELLO\n', expect: 'HELLO', must: ['trim'], sol: 'const s = "  hello  ";\nconsole.log(s.trim().toUpperCase());', hint: 's.trim().toUpperCase()' }),
    L('js19', 'javascript', 1, 'includes', 'includes("x") answers true or false: is this text inside?', { k: 'predict', code: 'console.log("security".includes("cur"));', ans: ['true'], hint: 'se-cur-ity' }),
    L('js20', 'javascript', 2, '== and ===', '== converts types before comparing, so 0 == "0" is true. === also checks the type. Always use ===.', { k: 'predict', code: 'console.log(0 == "0", 0 === "0");', ans: ['true false'], hint: 'One converts, one does not.' }),
    L('js21', 'javascript', 3, '|| and ??', 'a || b gives b when a is any falsy value (0, "", null, undefined, false). a ?? b gives b only when a is null or undefined.', { k: 'predict', code: 'console.log(null ?? "default", 0 || "x", 0 ?? "y");', ans: ['default x 0'], hint: '?? keeps the 0.' }),
    L('js22', 'javascript', 2, 'The ? : operator', 'test ? a : b gives a when the test is true and b otherwise. It is a one-line if.', { k: 'run', code: 'const age = 20;\n// Print adult if age is 18 or more, otherwise minor. Use the ? : operator\n', expect: 'adult', must: ['\\?[^?]*:'], sol: 'const age = 20;\nconsole.log(age >= 18 ? "adult" : "minor");', hint: 'age >= 18 ? "adult" : "minor"' }),
    L('js23', 'javascript', 1, 'Find the bug', '= stores a value, so if (x = 5) sets x to 5 and is always true. Compare with ===.', { k: 'fix', code: 'let x = 3;\nif (x = 5) {\n  console.log("five");\n}', line: 2, ans: ['if (x === 5) {', 'if (x == 5) {'], hint: 'Compare, do not store.' }),
    L('js24', 'javascript', 2, 'switch', 'switch jumps to the matching case. break stops it running on into the next case. default catches anything else.', { k: 'blank', code: 'switch (day) {\n  ___ "sat":\n  case "sun":\n    console.log("weekend");\n    ___;\n  default:\n    console.log("weekday");\n}', ans: [['case'], ['break']], hint: 'case, then break' }),
    P('jsP2', 'javascript', 2, 'Project: grade machine', '90 and up is A, 80 and up B, 70 and up C, anything else F.', { k: 'run', code: 'const score = 83;\n// Print the letter grade for score\n', expect: 'B', must: ['else\\s+if|switch'], sol: 'const score = 83;\nif (score >= 90) console.log("A");\nelse if (score >= 80) console.log("B");\nelse if (score >= 70) console.log("C");\nelse console.log("F");', hint: 'if (score >= 90) ... else if (score >= 80) ...' }),
    L('js25', 'javascript', 1, 'for...of', 'for (const n of nums) visits every item of an array. It is the easiest loop over a list.', { k: 'run', code: 'const nums = [4, 8, 15];\nlet sum = 0;\n// Add every number with a for...of loop, then print sum\n', expect: '27', must: ['for\\s*\\(\\s*(const|let)\\s+\\w+\\s+of'], sol: 'const nums = [4, 8, 15];\nlet sum = 0;\nfor (const n of nums) sum += n;\nconsole.log(sum);', hint: 'for (const n of nums) sum += n;' }),
    L('js26', 'javascript', 2, 'for...in', 'for (const k in obj) visits every key of an object.', { k: 'predict', code: 'const o = { a: 1, b: 2 };\nconst keys = [];\nfor (const k in o) keys.push(k);\nconsole.log(keys.join(" "));', ans: ['a b'], hint: 'The keys, not the values.' }),
    L('js27', 'javascript', 2, 'do...while', 'do { } while (test) runs the block first and tests afterwards, so it always runs at least once.', { k: 'predict', code: 'let n = 10;\ndo { n++; } while (n < 5);\nconsole.log(n);', ans: ['11'], hint: 'It runs once before the test.' }),
    P('jsP3', 'javascript', 2, 'Project: FizzBuzz', 'Print 1 to 15, but Fizz for multiples of 3, Buzz for 5 and FizzBuzz for both.', { k: 'run', code: '// FizzBuzz from 1 to 15, one per line\n', expect: '1\n2\nFizz\n4\nBuzz\nFizz\n7\n8\nFizz\nBuzz\n11\nFizz\n13\n14\nFizzBuzz', must: ['for|while'], sol: 'for (let i = 1; i <= 15; i++) {\n  if (i % 15 === 0) console.log("FizzBuzz");\n  else if (i % 3 === 0) console.log("Fizz");\n  else if (i % 5 === 0) console.log("Buzz");\n  else console.log(i);\n}', hint: 'Test i % 15 first.' }),
    L('js28', 'javascript', 2, 'reduce', 'arr.reduce((total, n) => total + n, 0) walks the array and builds one result, starting from 0.', { k: 'run', code: 'const nums = [1, 2, 3, 4];\n// Add them up with reduce and print the total\n', expect: '10', must: ['\\.reduce\\s*\\('], sol: 'const nums = [1, 2, 3, 4];\nconsole.log(nums.reduce((t, n) => t + n, 0));', hint: 'nums.reduce((t, n) => t + n, 0)' }),
    L('js29', 'javascript', 2, 'find', 'find(fn) gives the first item where fn returns true, or undefined when there is none.', { k: 'predict', code: 'const users = [{ n: "Ann", age: 17 }, { n: "Bob", age: 20 }];\nconsole.log(users.find(u => u.age >= 18).n);', ans: ['Bob'], hint: 'The first adult.' }),
    L('js30', 'javascript', 2, 'Sorting numbers', 'Give sort a compare function: (a, b) => a - b sorts numbers from small to large.', { k: 'predict', code: 'console.log([10, 1, 3].sort((a, b) => a - b).join(" "));', ans: ['1 3 10'], hint: 'Real number order this time.' }),
    L('js31', 'javascript', 3, 'splice', 'arr.splice(start, count) removes count items from place start, changing the array itself.', { k: 'predict', code: 'const a = ["x", "y", "z"];\na.splice(1, 1);\nconsole.log(a.join(""));', ans: ['xz'], hint: 'One item goes from place 1.' }),
    P('jsP4', 'javascript', 2, 'Project: shopping cart', 'Real shops add up price × quantity for every line.', { k: 'run', code: 'const cart = [{ item: "pen", price: 2, qty: 3 }, { item: "book", price: 12, qty: 1 }, { item: "bag", price: 30, qty: 0 }];\n// Print the total cost (price times qty for each line) using reduce\n', expect: '18', must: ['\\.reduce\\s*\\('], sol: 'const cart = [{ item: "pen", price: 2, qty: 3 }, { item: "book", price: 12, qty: 1 }, { item: "bag", price: 30, qty: 0 }];\nconsole.log(cart.reduce((t, l) => t + l.price * l.qty, 0));', hint: 'cart.reduce((t, l) => t + l.price * l.qty, 0)' }),
    L('js32', 'javascript', 2, 'Destructuring', 'const { name, age = 30 } = obj takes properties out into variables, with a default when one is missing.', { k: 'predict', code: 'const { name, age = 30 } = { name: "Ada" };\nconsole.log(name, age);', ans: ['Ada 30'], hint: 'age is missing, so the default is used.' }),
    L('js33', 'javascript', 2, 'Object.entries', 'Object.entries(obj) gives [key, value] pairs, ready for a for...of loop.', { k: 'run', code: 'const stock = { apples: 5, pears: 2 };\n// Print one line per fruit with Object.entries: apples: 5\n', expect: 'apples: 5\npears: 2', must: ['Object\\.entries'], sol: 'const stock = { apples: 5, pears: 2 };\nfor (const [k, v] of Object.entries(stock)) console.log(`${k}: ${v}`);', hint: 'for (const [k, v] of Object.entries(stock))' }),
    L('js34', 'javascript', 2, 'JSON', 'JSON.stringify turns data into JSON text with no spaces. JSON.parse turns the text back into data.', { k: 'predict', code: 'console.log(JSON.stringify({ a: 1, b: [true, null] }));', ans: ['{"a":1,"b":[true,null]}'], hint: 'Keys get double quotes.' }),
    L('js35', 'javascript', 3, 'Optional chaining', 'a?.b gives undefined instead of crashing when a is null or undefined. Pair it with ?? for a fallback.', { k: 'predict', code: 'const user = { name: "Ada" };\nconsole.log(user.address?.city ?? "no city");', ans: ['no city'], hint: 'There is no address.' }),
    L('js36', 'javascript', 3, 'Closures', 'A function made inside another keeps the outer variables alive. That is how a counter keeps a private count.', { k: 'run', code: 'function makeCounter() {\n  // keep a count here, and return a function that adds 1 to it and returns it\n}\nconst next = makeCounter();\nnext();\nnext();\nconsole.log(next());\n', expect: '3', must: ['return'], sol: 'function makeCounter() {\n  let count = 0;\n  return () => ++count;\n}\nconst next = makeCounter();\nnext();\nnext();\nconsole.log(next());', hint: 'let count = 0;\nreturn () => ++count;' }),
    L('js37', 'javascript', 2, 'Rest parameters', '...nums in a parameter list gathers all the arguments into an array.', { k: 'run', code: 'function sum(...nums) {\n  // return the total of all the numbers\n}\nconsole.log(sum(1, 2, 3, 4));\n', expect: '10', must: ['reduce|for'], sol: 'function sum(...nums) {\n  return nums.reduce((t, n) => t + n, 0);\n}\nconsole.log(sum(1, 2, 3, 4));', hint: 'return nums.reduce((t, n) => t + n, 0);' }),
    L('js38', 'javascript', 1, 'Default parameters', 'function greet(name = "friend") uses "friend" when no name is passed.', { k: 'predict', code: 'function greet(name = "friend") {\n  return "Hi, " + name;\n}\nconsole.log(greet());', ans: ['Hi, friend'], hint: 'No name was passed.' }),
    L('js39', 'javascript', 3, 'Using a name too early', 'let and const names exist from the top of their block, but using them before the line that sets them is an error. function declarations can be called before they appear.', { k: 'choice', q: 'console.log(x); let x = 5;  What happens?', opts: ['Prints 5', 'Prints undefined', 'ReferenceError: x is used before it is set', 'Prints null'], a: 2 }),
    P('jsP5', 'javascript', 3, 'Project: password checker', 'weak: under 8 characters. strong: 12 or more with a digit and a symbol. Otherwise ok. /\\d/.test(p) checks for a digit and /[^A-Za-z0-9]/.test(p) for a symbol.', { k: 'run', code: 'function strength(p) {\n  // return "weak", "ok" or "strong"\n  return "?";\n}\nfor (const p of ["cat", "sunshine2024", "Correct-Horse-9-Battery"]) console.log(p + ": " + strength(p));\n', expect: 'cat: weak\nsunshine2024: ok\nCorrect-Horse-9-Battery: strong', must: ['function strength'], sol: 'function strength(p) {\n  if (p.length < 8) return "weak";\n  if (p.length >= 12 && /\\d/.test(p) && /[^A-Za-z0-9]/.test(p)) return "strong";\n  return "ok";\n}\nfor (const p of ["cat", "sunshine2024", "Correct-Horse-9-Battery"]) console.log(p + ": " + strength(p));', hint: 'if (p.length < 8) return "weak";' }),
    L('js40', 'javascript', 3, 'Getters', 'get diameter() { ... } makes a property that is worked out each time you read it, with no brackets.', { k: 'predict', code: 'class Circle {\n  constructor(r) { this.r = r; }\n  get diameter() { return this.r * 2; }\n}\nconsole.log(new Circle(4).diameter);', ans: ['8'], hint: '4 × 2' }),
    L('js41', 'javascript', 3, 'static', 'A static method belongs to the class itself, not to each object made from it.', { k: 'choice', q: 'class MathX { static double(n) { return n * 2; } }  How do you call double?', opts: ['MathX.double(4)', 'new MathX().double(4)', 'double(4)', 'MathX().double(4)'], a: 0 }),
    L('js42', 'javascript', 2, 'Modules', 'export makes something in a file usable by other files. import brings it in.', { k: 'blank', code: '// in math.js\n___ function add(a, b) { return a + b; }\n\n// in main.js\n___ { add } from "./math.js";', ans: [['export'], ['import']], hint: 'Send it out, bring it in.' }),
    L('js43', 'javascript', 3, 'The event loop', 'JavaScript finishes the code it is running first, then runs promise callbacks, then timers, even a timer of 0 ms.', { k: 'choice', q: 'console.log(1); setTimeout(() => console.log(2)); Promise.resolve().then(() => console.log(3)); console.log(4);  In what order do they print?', opts: ['1 2 3 4', '1 4 3 2', '1 4 2 3', '1 3 4 2'], a: 1 }),
    L('js44', 'javascript', 3, 'Promise.all', 'Promise.all([...]) waits for several promises at once and gives all their results in an array.', { k: 'run', code: 'const later = v => new Promise(r => setTimeout(() => r(v), 50));\n// Wait for later(1), later(2) and later(3) together with Promise.all, then print their sum\n', expect: '6', must: ['Promise\\.all'], sol: 'const later = v => new Promise(r => setTimeout(() => r(v), 50));\nconst [a, b, c] = await Promise.all([later(1), later(2), later(3)]);\nconsole.log(a + b + c);', hint: 'const [a, b, c] = await Promise.all([later(1), later(2), later(3)]);' }),
    L('js45', 'javascript', 3, 'Catching async errors', 'A rejected promise behaves like a thrown error after await, so try and catch handle it.', { k: 'run', code: 'const fail = () => Promise.reject(new Error("offline"));\n// Call fail() with await inside try, and in catch print: Failed: offline\n', expect: 'Failed: offline', must: ['try', 'catch', 'await'], sol: 'const fail = () => Promise.reject(new Error("offline"));\ntry {\n  await fail();\n} catch (e) {\n  console.log("Failed: " + e.message);\n}', hint: 'try { await fail(); } catch (e) { console.log("Failed: " + e.message); }' }),
    L('js46', 'javascript', 2, 'Find the bug', 'An async function always gives back a Promise. Without await you get the Promise itself, which prints as [object Promise].', { k: 'fix', code: 'async function getName() { return "Ada"; }\nconst name = getName();\nconsole.log("Hi " + name);', line: 2, ans: ['const name = await getName();'], hint: 'Wait for it.' }),
    L('js47', 'javascript', 1, 'Finding page elements', 'document.querySelector takes a CSS selector and gives the first matching element: "#id", ".class" or a tag name.', { k: 'choice', q: 'Which line finds the element with id="title"?', opts: ['document.querySelector("#title")', 'document.querySelector(".title")', 'document.querySelector("title")', 'document.find("title")'], a: 0 }),
    L('js48', 'javascript', 2, 'Events', 'addEventListener("click", fn) runs fn every time the element is clicked.', { k: 'blank', code: 'const btn = document.querySelector("button");\nbtn.___("click", () => {\n  alert("Clicked!");\n});', ans: [['addEventListener']], hint: 'add, event, listener' }),
    L('js49', 'javascript', 2, 'Set', 'A Set keeps one copy of each value. .size counts them.', { k: 'predict', code: 'const s = new Set([1, 2, 2, 3]);\nconsole.log(s.size);', ans: ['3'], hint: 'The second 2 is dropped.' }),
    L('js50', 'javascript', 2, 'Map', 'A Map stores key and value pairs, with any kind of key. set(k, v) stores, get(k) reads.', { k: 'run', code: 'const ages = new Map();\n// Store 31 under "Ann" with ages.set, then print ages.get("Ann")\n', expect: '31', must: ['\\.set\\s*\\('], sol: 'const ages = new Map();\nages.set("Ann", 31);\nconsole.log(ages.get("Ann"));', hint: 'ages.set("Ann", 31);' }),
    L('js51', 'javascript', 3, 'Regular expressions', 'A regular expression is a search pattern between slashes. \\d means a digit and + means one or more.', { k: 'predict', code: 'console.log("abc123def".match(/\\d+/)[0]);', ans: ['123'], hint: 'The run of digits.' }),
    L('js52', 'javascript', 3, 'fetch', 'fetch(url) asks a server for something. await fetch gives a Response; await res.json() then reads the data.', { k: 'choice', q: 'What does await fetch(url) give you first?', opts: ['The page text', 'A Response object; then call .json() or .text()', 'A number', 'Nothing until the page reloads'], a: 1 }),
    P('jsP6', 'javascript', 3, 'Project: to-do list', 'Every app is data plus functions that change it. Store to-dos as objects in an array.', { k: 'run', code: 'const todos = [];\nfunction add(text) {\n  // add { text, done: false } to todos\n}\nfunction finish(text) {\n  // find the to-do with this text and set done to true\n}\nadd("buy milk");\nadd("walk dog");\nfinish("buy milk");\nfor (const t of todos) console.log((t.done ? "[x] " : "[ ] ") + t.text);\n', expect: '[x] buy milk\n[ ] walk dog', must: ['push'], sol: 'const todos = [];\nfunction add(text) {\n  todos.push({ text, done: false });\n}\nfunction finish(text) {\n  const t = todos.find(t => t.text === text);\n  if (t) t.done = true;\n}\nadd("buy milk");\nadd("walk dog");\nfinish("buy milk");\nfor (const t of todos) console.log((t.done ? "[x] " : "[ ] ") + t.text);', hint: 'todos.push({ text, done: false });' }),

    /* ---------- HTML & CSS ---------- */
    L('h1', 'html', 1, 'Headings and paragraphs', 'HTML marks up text with tags. <h1> is the main heading, <p> a paragraph. Most tags come in pairs: <p>text</p>.', { k: 'html', code: '<!-- Add a heading that says My page, then a paragraph with any text -->\n', must: ['<h1>\\s*My page\\s*</h1>', '<p>[\\s\\S]+?</p>'], sol: '<h1>My page</h1>\n<p>Welcome to my page.</p>', hint: '<h1>My page</h1>\n<p>Hello!</p>' }),
    L('h2', 'html', 1, 'Links', 'A link is an <a> tag. href says where it goes: <a href="https://...">text</a>.', { k: 'html', code: '<!-- Make a link to https://example.org with the text Example -->\n', must: ['<a\\s[^>]*href\\s*=\\s*["\']https://example\\.org/?["\']', '>\\s*Example\\s*</a>'], sol: '<a href="https://example.org">Example</a>', hint: '<a href="https://example.org">Example</a>' }),
    L('h3', 'html', 1, 'Lists', '<ul> is a bulleted list and <ol> a numbered one. Each item is an <li>.', { k: 'choice', q: 'Which tag starts a bulleted list?', opts: ['<ol>', '<ul>', '<li>', '<list>'], a: 1 }),
    L('h4', 'html', 2, 'Your first CSS', 'CSS styles HTML. A rule picks elements and sets properties: p { color: blue; }. It goes inside a <style> tag.', { k: 'html', code: '<style>\n  /* make every paragraph red */\n</style>\n<p>I should be red.</p>\n', must: ['p\\s*\\{[^}]*color\\s*:\\s*(red|#f00\\b|#ff0000)'], sol: '<style>\n  p { color: red; }\n</style>\n<p>I should be red.</p>', hint: 'p { color: red; }' }),
    L('h5', 'html', 2, 'Centering with flexbox', 'display: flex lines up the children of a box. justify-content: center centers them along the row; align-items: center centers them up and down.', { k: 'blank', code: '.box {\n  display: ___;\n  justify-content: ___;\n}', ans: [['flex'], ['center']], ci: true, hint: 'flex, then center.' }),
    L('h6', 'html', 2, 'Forms', 'A form collects input. <label> names a field; <input type="email"> asks for an email address; <button> sends it.', { k: 'html', code: '<form>\n  <!-- add a label, an email input and a button -->\n</form>\n', must: ['<label', '<input[^>]*type\\s*=\\s*["\']?email', '<button'], sol: '<form>\n  <label for="e">Email</label>\n  <input id="e" type="email">\n  <button>Join</button>\n</form>', hint: '<input type="email">' }),
    L('h7', 'html', 3, 'CSS grid', 'display: grid makes a grid. grid-template-columns: repeat(3, 1fr) gives three equal columns.', { k: 'html', code: '<style>\n  .grid { /* three equal columns */ gap: 8px; }\n  .grid div { background: #9cf; padding: 10px; }\n</style>\n<div class="grid"><div>1</div><div>2</div><div>3</div><div>4</div><div>5</div><div>6</div></div>\n', must: ['display\\s*:\\s*grid', 'grid-template-columns\\s*:\\s*(repeat\\(\\s*3\\s*,\\s*1fr\\s*\\)|1fr\\s+1fr\\s+1fr)'], sol: '<style>\n  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }\n  .grid div { background: #9cf; padding: 10px; }\n</style>\n<div class="grid"><div>1</div><div>2</div><div>3</div><div>4</div><div>5</div><div>6</div></div>', hint: 'display: grid; grid-template-columns: repeat(3, 1fr);' }),
    L('h8', 'html', 3, 'Which rule wins?', 'When rules clash, the more specific one wins: an id (#title) beats a class (.big), which beats a tag name (h1).', { k: 'choice', q: '<h1 id="title" class="big"> has three rules: h1 {color: red}, .big {color: green}, #title {color: blue}. What colour is it?', opts: ['Red', 'Green', 'Blue', 'Black'], a: 2 }),
    L('h9', 'html', 3, 'Phones: media queries', '@media (max-width: 600px) { ... } applies rules only on screens 600 pixels wide or less.', { k: 'html', code: '<style>\n  .side { background: #fc9; padding: 10px; }\n  /* hide .side on screens up to 600px wide */\n</style>\n<div class="side">Sidebar</div>\n', must: ['@media[^{]*max-width\\s*:\\s*600px', '\\.side\\s*\\{[^}]*display\\s*:\\s*none'], sol: '<style>\n  .side { background: #fc9; padding: 10px; }\n  @media (max-width: 600px) { .side { display: none; } }\n</style>\n<div class="side">Sidebar</div>', hint: '@media (max-width: 600px) { .side { display: none; } }' }),
    // HTML & CSS: the full course
    L('h10', 'html', 1, 'The shape of a page', 'Every page has <!DOCTYPE html>, then <html>. Inside it, <head> holds the title and settings, and <body> holds everything you see.', { k: 'choice', q: 'Which tag holds the visible content of a page?', opts: ['<head>', '<body>', '<title>', '<meta>'], a: 1 }),
    L('h11', 'html', 1, 'Images', '<img src="file" alt="description"> shows a picture. It has no closing tag.', { k: 'html', code: '<!-- Show the picture cat.jpg with the alt text: A sleeping cat -->\n', must: ['<img[^>]*src\\s*=\\s*["\']cat\\.jpg["\']', '<img[^>]*alt\\s*=\\s*["\']A sleeping cat["\']'], sol: '<img src="cat.jpg" alt="A sleeping cat">', hint: '<img src="cat.jpg" alt="A sleeping cat">' }),
    L('h12', 'html', 1, 'Why alt text matters', 'Screen readers read alt text out loud to blind users, and browsers show it when a picture fails to load.', { k: 'choice', q: 'What is alt text for?', opts: ['Screen readers read it, and it shows if the image fails', 'It makes the image load faster', 'It adds a border', 'It sets the colour'], a: 0 }),
    L('h13', 'html', 2, 'Tables', '<table> holds rows (<tr>). Header cells are <th>, normal cells <td>.', { k: 'html', code: '<!-- Make a table with a header row (Name, Age) and one row (Ada, 36) -->\n', must: ['<table', '<tr', '<th>\\s*Name\\s*</th>', '<td>\\s*Ada\\s*</td>'], sol: '<table>\n  <tr><th>Name</th><th>Age</th></tr>\n  <tr><td>Ada</td><td>36</td></tr>\n</table>', hint: '<tr><th>Name</th><th>Age</th></tr>' }),
    L('h14', 'html', 2, 'Tags with meaning', 'Semantic tags say what a part is: <header>, <nav>, <main>, <article>, <aside>, <footer>. Screen readers and search engines use them.', { k: 'choice', q: 'Which tag is for the main navigation links?', opts: ['<nav>', '<div>', '<span>', '<links>'], a: 0 }),
    L('h15', 'html', 2, 'Page layout tags', 'A typical page is a header at the top, the main content, and a footer at the bottom, each in its own tag.', { k: 'html', code: '<!-- Build a page with a header, a main part and a footer, each in its own semantic tag, with any text inside -->\n', must: ['<header[\\s>][\\s\\S]*</header>', '<main[\\s>][\\s\\S]*</main>', '<footer[\\s>][\\s\\S]*</footer>'], sol: '<header>My site</header>\n<main>Welcome!</main>\n<footer>Made by me</footer>', hint: '<header>...</header>\n<main>...</main>\n<footer>...</footer>' }),
    L('h16', 'html', 2, 'Drop-down lists', '<select name="..."> makes a drop-down list. Each choice is an <option>.', { k: 'html', code: '<!-- Make a drop-down list named size with the choices Small, Medium and Large -->\n', must: ['<select[^>]*name\\s*=\\s*["\']?size', '<option[^>]*>\\s*Small', '<option[^>]*>\\s*Medium', '<option[^>]*>\\s*Large'], sol: '<select name="size">\n  <option>Small</option>\n  <option>Medium</option>\n  <option>Large</option>\n</select>', hint: '<select name="size"><option>Small</option>...</select>' }),
    L('h17', 'html', 2, 'Required fields', 'Adding required to an input makes the browser refuse to send the form until it is filled in.', { k: 'choice', q: 'What does <input required> do?', opts: ['The form will not send until the box is filled in', 'It makes the box bigger', 'It hides the box', 'It fills the box in for you'], a: 0 }),
    L('h18', 'html', 2, 'Labels', 'A label is joined to its box by giving the label for="x" and the input id="x". Clicking the label then selects the box.', { k: 'blank', code: '<label ___="email">Email</label>\n<input ___="email" type="email">', ans: [['for'], ['id']], ci: true, hint: 'for, then id' }),
    L('h19', 'html', 1, 'Classes', 'A class names a group of elements: class="warn". In CSS, .warn picks them. An id is for one element: #title.', { k: 'html', code: '<style>\n  /* make elements with the class warn orange and bold */\n</style>\n<p class="warn">Careful!</p>\n<p>Normal text</p>\n', must: ['\\.warn\\s*\\{[^}]*color\\s*:\\s*(orange|#ffa500|#f80\\b|#ff8800)', '\\.warn\\s*\\{[^}]*font-weight\\s*:\\s*(bold|[6-9]00)'], sol: '<style>\n  .warn { color: orange; font-weight: bold; }\n</style>\n<p class="warn">Careful!</p>\n<p>Normal text</p>', hint: '.warn { color: orange; font-weight: bold; }' }),
    L('h20', 'html', 2, 'Units', 'px is a fixed size. rem is a multiple of the user\'s chosen text size, so it grows when they zoom text. % is a share of the parent.', { k: 'choice', q: 'Which unit follows the user\'s chosen text size?', opts: ['px', 'rem', 'cm', 'pt'], a: 1 }),
    L('h21', 'html', 1, 'Fonts', 'font-family picks the typeface, with fallbacks after commas. font-size sets the size.', { k: 'html', code: '<style>\n  /* set the body text to the Arial font (sans-serif as a fallback) at 18px */\n</style>\n<p>Hello</p>\n', must: ['body\\s*\\{[^}]*font-family\\s*:[^;}]*arial', 'body\\s*\\{[^}]*font-size\\s*:\\s*18px'], sol: '<style>\n  body { font-family: Arial, sans-serif; font-size: 18px; }\n</style>\n<p>Hello</p>', hint: 'body { font-family: Arial, sans-serif; font-size: 18px; }' }),
    L('h22', 'html', 1, 'The box model', 'Every element is a box. padding is the space inside its border; margin is the space outside it.', { k: 'blank', code: '.card {\n  ___: 20px;   /* space inside the border */\n  ___: 10px;   /* space outside the border */\n}', ans: [['padding'], ['margin']], ci: true, hint: 'Inside: padding. Outside: margin.' }),
    L('h23', 'html', 2, 'box-sizing', 'Normally width does not include padding. box-sizing: border-box makes the padding and border fit inside the width you set.', { k: 'choice', q: 'width: 200px; padding: 20px; box-sizing: border-box. How wide is the box on screen?', opts: ['200px', '240px', '220px', '160px'], a: 0 }),
    L('h24', 'html', 1, 'Borders', 'border: 2px solid gray sets the width, the style and the colour in one line.', { k: 'html', code: '<style>\n  .box { /* give it a 2px solid border and 12px of space inside */ }\n</style>\n<div class="box">Boxed</div>\n', must: ['border\\s*:\\s*2px\\s+solid', 'padding\\s*:\\s*12px'], sol: '<style>\n  .box { border: 2px solid gray; padding: 12px; }\n</style>\n<div class="box">Boxed</div>', hint: 'border: 2px solid gray; padding: 12px;' }),
    L('h25', 'html', 2, 'Flexbox columns', 'flex-direction: column stacks the children top to bottom. gap sets the space between them.', { k: 'html', code: '<style>\n  .stack { /* stack the children in a column with 10px between them */ }\n  .stack div { background: #9cf; padding: 8px; }\n</style>\n<div class="stack"><div>A</div><div>B</div><div>C</div></div>\n', must: ['display\\s*:\\s*flex', 'flex-direction\\s*:\\s*column', 'gap\\s*:\\s*10px'], sol: '<style>\n  .stack { display: flex; flex-direction: column; gap: 10px; }\n  .stack div { background: #9cf; padding: 8px; }\n</style>\n<div class="stack"><div>A</div><div>B</div><div>C</div></div>', hint: 'display: flex; flex-direction: column; gap: 10px;' }),
    L('h26', 'html', 3, 'position', 'position: relative leaves an element in place but lets you nudge it. position: absolute takes it out of the flow and places it inside the nearest parent that has a position set.', { k: 'choice', q: 'position: absolute places an element relative to what?', opts: ['The nearest parent with a position set (not static)', 'The bottom of the page', 'The mouse', 'The element before it'], a: 0 }),
    L('h27', 'html', 2, 'The viewport tag', 'Without the viewport meta tag, phones show a shrunk desktop page. This one line makes the page use the phone\'s real width.', { k: 'choice', q: 'Which line makes a page fit phone screens?', opts: ['<meta name="viewport" content="width=device-width, initial-scale=1">', '<meta charset="utf-8">', '<link rel="phone">', '<body mobile>'], a: 0 }),
    L('h28', 'html', 2, ':hover', 'a:hover styles a link only while the mouse is over it. Other states: :focus, :active, :visited.', { k: 'html', code: '<style>\n  a { color: blue; }\n  /* make links turn red when the mouse is over them */\n</style>\n<a href="#">Point at me</a>\n', must: ['a:hover\\s*\\{[^}]*color\\s*:\\s*(red|#f00\\b|#ff0000)'], sol: '<style>\n  a { color: blue; }\n  a:hover { color: red; }\n</style>\n<a href="#">Point at me</a>', hint: 'a:hover { color: red; }' }),
    L('h29', 'html', 3, 'CSS variables', 'Set a value once on :root, like --brand: purple, and use it anywhere with var(--brand). Change one line to restyle a whole site.', { k: 'html', code: '<style>\n  :root { --brand: purple; }\n  /* make h1 use the brand colour */\n</style>\n<h1>Brand</h1>\n', must: ['h1\\s*\\{[^}]*color\\s*:\\s*var\\(\\s*--brand\\s*\\)'], sol: '<style>\n  :root { --brand: purple; }\n  h1 { color: var(--brand); }\n</style>\n<h1>Brand</h1>', hint: 'h1 { color: var(--brand); }' }),
    L('h30', 'html', 3, 'Transitions', 'transition: background 0.3s makes a change happen smoothly over 0.3 seconds.', { k: 'html', code: '<style>\n  button { background: #369; color: #fff; padding: 10px; }\n  button:hover { background: #c33; }\n  /* make the colour change take 0.3 seconds */\n</style>\n<button>Hover me</button>\n', must: ['transition\\s*:[^;}]*(0?\\.3s|300ms)'], sol: '<style>\n  button { background: #369; color: #fff; padding: 10px; transition: background 0.3s; }\n  button:hover { background: #c33; }\n</style>\n<button>Hover me</button>', hint: 'transition: background 0.3s;' }),
    L('h31', 'html', 3, 'Accessibility', 'Good pages work for everyone: strong colour contrast, real text, labels on every field, and everything usable with the keyboard.', { k: 'choice', q: 'Which helps people with poor sight most?', opts: ['Strong contrast between text and background', 'Grey text on a light grey background', 'Tiny text', 'Text only inside pictures'], a: 0 }),
    P('hP1', 'html', 1, 'Project: profile card', 'Put the basics together into a small card about you.', { k: 'html', code: '<!-- Build a profile card: a heading with a name, a picture (any src) with alt text, a short paragraph, and a link -->\n', must: ['<h[1-3][^>]*>[^<]+</h[1-3]>', '<img[^>]*alt\\s*=\\s*["\'][^"\']+["\']', '<p[^>]*>[^<]+</p>', '<a\\s[^>]*href\\s*='], sol: '<h2>Ada Lovelace</h2>\n<img src="ada.jpg" alt="Portrait of Ada">\n<p>I write programs.</p>\n<a href="https://example.org">My site</a>', hint: '<h2>Name</h2> <img src="me.jpg" alt="Me"> <p>About me</p> <a href="...">Link</a>' }),
    P('hP2', 'html', 2, 'Project: navigation bar', 'Almost every site has a bar of links across the top.', { k: 'html', code: '<style>\n  nav { background: #222; padding: 10px; }\n  nav a { color: #fff; }\n  /* put the links in a row with flexbox, 20px apart */\n</style>\n<!-- add a nav with three links: Home, About, Contact -->\n', must: ['<nav[\\s>]', '(<a[\\s>][\\s\\S]*){3}', 'display\\s*:\\s*flex', 'gap\\s*:\\s*20px'], sol: '<style>\n  nav { background: #222; padding: 10px; display: flex; gap: 20px; }\n  nav a { color: #fff; }\n</style>\n<nav>\n  <a href="#">Home</a>\n  <a href="#">About</a>\n  <a href="#">Contact</a>\n</nav>', hint: 'nav { display: flex; gap: 20px; }' }),
    P('hP3', 'html', 3, 'Project: pricing table', 'Three plans side by side, the way software sites show prices.', { k: 'html', code: '<style>\n  .plan { border: 1px solid #ccc; padding: 12px; border-radius: 8px; }\n  /* make the plans box a grid of 3 equal columns with 12px gaps */\n</style>\n<div class="plans">\n  <div class="plan"><h3>Free</h3><p>£0</p></div>\n  <div class="plan"><h3>Pro</h3><p>£5</p></div>\n  <div class="plan"><h3>Team</h3><p>£20</p></div>\n</div>\n', must: ['\\.plans\\s*\\{[^}]*display\\s*:\\s*grid', 'grid-template-columns\\s*:\\s*(repeat\\(\\s*3\\s*,\\s*1fr\\s*\\)|1fr\\s+1fr\\s+1fr)', 'gap\\s*:\\s*12px'], sol: '<style>\n  .plan { border: 1px solid #ccc; padding: 12px; border-radius: 8px; }\n  .plans { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }\n</style>\n<div class="plans">\n  <div class="plan"><h3>Free</h3><p>£0</p></div>\n  <div class="plan"><h3>Pro</h3><p>£5</p></div>\n  <div class="plan"><h3>Team</h3><p>£20</p></div>\n</div>', hint: '.plans { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }' }),

    /* ---------- SQL ---------- */
    L('s1', 'sql', 1, 'SELECT', 'SELECT picks columns, FROM names the table: SELECT name FROM users;', { k: 'blank', code: 'SELECT name ___ users;', ans: [['FROM']], ci: true, hint: 'Which table? ___ users.' }),
    L('s2', 'sql', 1, 'Filtering', 'WHERE keeps only the rows that match a condition: WHERE age > 18.', { k: 'choice', q: 'Which part of a query keeps only some rows?', opts: ['ORDER BY', 'WHERE', 'SELECT', 'LIMIT'], a: 1 }),
    L('s3', 'sql', 1, 'Counting', 'COUNT(*) counts rows. Table pets has three rows: (Rex, dog), (Tom, cat), (Fido, dog).', { k: 'predict', q: 'What number comes back?', code: "SELECT COUNT(*) FROM pets WHERE kind = 'dog';", ans: ['2'], hint: 'How many rows are dogs?' }),
    L('s4', 'sql', 2, 'GROUP BY', 'GROUP BY makes one row per value, so COUNT(*) counts inside each group: how many dogs, how many cats.', { k: 'blank', code: 'SELECT kind, COUNT(*) FROM pets ___ ___ kind;', ans: [['GROUP'], ['BY']], ci: true, hint: 'Two words: group by.' }),
    L('s5', 'sql', 2, 'Find the bug', 'Sorting needs two words: ORDER BY. Add DESC for largest first.', { k: 'fix', code: 'SELECT name FROM users WHERE age > 18 ORDER age;', line: 1, ans: ['SELECT name FROM users WHERE age > 18 ORDER BY age;', 'SELECT name FROM users WHERE age > 18 ORDER BY age', 'SELECT name FROM users WHERE age > 18 ORDER BY age ASC;', 'SELECT name FROM users WHERE age > 18 ORDER BY age ASC'], ci: true, hint: 'ORDER needs a second word.' }),
    L('s6', 'sql', 2, 'JOIN', 'JOIN lines up rows from two tables. customers: (1, Ann), (2, Bob). orders: (o1, customer 1), (o2, customer 1), (o3, customer 2).', { k: 'predict', q: 'How many rows come back?', code: "SELECT o.id FROM customers c\nJOIN orders o ON o.cust = c.id\nWHERE c.name = 'Ann';", ans: ['2'], hint: 'Count Ann\'s orders.' }),
    L('s7', 'sql', 3, 'SQL injection', 'Gluing user input into a query lets an attacker type SQL of their own, such as \' OR 1=1 --. A parameterised query sends the input apart from the SQL, so it is only ever data.', { k: 'choice', q: 'Which way of looking up a user is safe from SQL injection?', opts: ['"SELECT * FROM users WHERE name = \'" + name + "\'"', 'db.query("SELECT * FROM users WHERE name = ?", [name])', 'Removing spaces from name first', 'Using UPPER(name)'], a: 1 }),
    L('s8', 'sql', 3, 'Window functions', 'A window function computes over a set of rows but keeps every row: RANK() OVER (ORDER BY salary DESC) numbers staff from the highest pay.', { k: 'blank', code: 'SELECT name, salary,\n  RANK() ___ (ORDER BY salary DESC) AS pos\nFROM staff;', ans: [['OVER']], ci: true, hint: 'The word that opens the window.' }),
    L('s9', 'sql', 3, 'NULL and COUNT', 'COUNT(column) skips NULL values; COUNT(*) counts every row. users has 3 rows, and one of them has no email (NULL).', { k: 'predict', q: 'What number comes back?', code: 'SELECT COUNT(email) FROM users;', ans: ['2'], hint: 'NULLs are not counted.' }),

    /* ---------- Bash ---------- */
    L('b1', 'bash', 1, 'Listing files', 'ls lists files, cd changes folder, pwd shows where you are.', { k: 'choice', q: 'Which command lists the files in the current folder?', opts: ['cd', 'pwd', 'ls', 'cat'], a: 2 }),
    L('b2', 'bash', 1, 'Variables', 'Set a variable with no spaces round =: name="Ada". Read it with a dollar sign: $name.', { k: 'blank', code: 'name="Ada"\necho "Hello, ___name"', ans: [['$']], sp: true, hint: 'The sign that reads a variable.' }),
    L('b3', 'bash', 2, 'Loops', 'for x in a b c; do ...; done runs once per word. echo -n prints without a new line.', { k: 'predict', code: 'for i in 1 2 3; do echo -n "$i-"; done; echo', ans: ['1-2-3-'], hint: 'Each turn prints the number and a dash.' }),
    L('b4', 'bash', 2, 'Find the bug', 'In Bash, if needs a ; (or a new line) before then, and spaces inside the [ ].', { k: 'fix', code: 'count=7\nif [ "$count" -gt 5 ] then\n  echo "big"\nfi', line: 2, ans: ['if [ "$count" -gt 5 ]; then', 'if [ $count -gt 5 ]; then', 'if [[ "$count" -gt 5 ]]; then', 'if [[ $count -gt 5 ]]; then'], sp: true, hint: 'Something is missing before then.' }),
    L('b5', 'bash', 3, 'Pipes', 'A pipe | sends one command\'s output into the next. grep finds lines; wc -l counts lines.', { k: 'blank', code: '# count the lines of log.txt that contain "error"\ngrep "error" log.txt ___ wc -l', ans: [['|']], sp: true, hint: 'The pipe sign.' }),
    L('b6', 'bash', 3, 'Arithmetic', '$(( ... )) does whole-number maths in Bash.', { k: 'predict', code: 'x=5\necho $((x * 2 + 1))', ans: ['11'], hint: '5 times 2, plus 1.' }),

    /* ---------- PowerShell ---------- */
    L('ps1', 'powershell', 1, 'Cmdlets', 'PowerShell commands are named Verb-Noun. Get-ChildItem lists files (ls and dir also work).', { k: 'choice', q: 'Which cmdlet lists the files in a folder?', opts: ['Get-ChildItem', 'Set-Location', 'Get-Process', 'Write-Output'], a: 0 }),
    L('ps2', 'powershell', 1, 'Variables', 'Variables start with $: $name = "Ada". Inside double quotes the variable is filled in.', { k: 'blank', code: '$name = "Ada"\nWrite-Output "Hello, ___"', ans: [['$name']], ci: true, hint: 'The variable, with its $.' }),
    L('ps3', 'powershell', 2, 'The pipeline', '1..4 makes 1, 2, 3, 4. ForEach-Object runs a block for each item, where $_ is the item. Measure-Object -Sum adds them up.', { k: 'predict', code: '1..4 | ForEach-Object { $_ * 2 } | Measure-Object -Sum | Select-Object -ExpandProperty Sum', ans: ['20'], hint: '2 + 4 + 6 + 8.' }),
    L('ps4', 'powershell', 2, 'Filtering', 'Where-Object keeps items that match. PowerShell compares with -eq, -ne, -gt, -lt, not with = or >.', { k: 'blank', code: '# processes that used more than 100 seconds of CPU\nGet-Process | Where-Object { $_.CPU ___ 100 }', ans: [['-gt']], ci: true, hint: 'greater than' }),
    L('ps5', 'powershell', 3, 'Find the bug', 'In PowerShell > means "send output to a file", even inside if. This line quietly makes a file named 5.', { k: 'fix', code: '$a = 9\nif ($a > 5) { "big" }', line: 2, ans: ['if ($a -gt 5) { "big" }', 'if ($a -ge 6) { "big" }'], ci: true, hint: 'Use the comparison operator for greater than.' }),
    L('ps6', 'powershell', 3, 'Checking a download', 'Get-FileHash fingerprints a file so you can compare it with the publisher\'s hash. A changed file gives a different hash.', { k: 'choice', q: 'Which algorithm does Get-FileHash use when you do not choose one?', opts: ['MD5', 'SHA1', 'SHA256', 'CRC32'], a: 2 }),

    /* ---------- C ---------- */
    L('c1', 'c', 1, 'Hello in C', 'Every C program starts in main. printf prints text; \\n is a new line. #include <stdio.h> brings in printf.', { k: 'blank', code: '#include <stdio.h>\n\nint main(void) {\n    ___("Hello\\n");\n    return 0;\n}', ans: [['printf']], hint: 'print, formatted' }),
    L('c2', 'c', 1, 'Whole-number division', 'Dividing two ints gives an int: the fraction is dropped. %d prints an int.', { k: 'predict', code: 'int a = 7, b = 2;\nprintf("%d\\n", a / b);', ans: ['3'], hint: '7 / 2 without the .5' }),
    L('c3', 'c', 2, 'Off by one', 'An array of 5 has places 0 to 4. Reading arr[5] reads memory that is not yours: a classic bug and a security hole.', { k: 'fix', code: 'int arr[5] = {1, 2, 3, 4, 5};\nint sum = 0;\nfor (int i = 0; i <= 5; i++) sum += arr[i];\nprintf("%d\\n", sum);', line: 3, ans: ['for (int i = 0; i < 5; i++) sum += arr[i];', 'for (int i = 0; i <= 4; i++) sum += arr[i];'], hint: 'The last index is 4.' }),
    L('c4', 'c', 2, 'Pointers', '&x is the address of x. A pointer holds an address; *p reaches the value stored there.', { k: 'predict', code: 'int x = 10;\nint *p = &x;\n*p = 20;\nprintf("%d\\n", x);', ans: ['20'], hint: 'p points at x.' }),
    L('c5', 'c', 3, 'Buffer overflows', 'gets() reads a line with no limit, so long input overwrites memory after the buffer. It was removed from C for that reason. fgets() takes the buffer size.', { k: 'choice', q: 'Which is the safe way to read a line into char buf[64]?', opts: ['gets(buf);', 'scanf("%s", buf);', 'fgets(buf, sizeof buf, stdin);', 'strcpy(buf, stdin);'], a: 2 }),
    // C: the full course (node tests/c-verify.js compiles and runs every C and C++ answer with Visual Studio's compiler)
    L('c7', 'c', 1, 'Comments', 'C has two kinds of comment: /* ... */ can cover many lines, and // runs to the end of one line.', { k: 'blank', code: '/* this is a comment */\n___ this is also a comment\nint x = 1;', ans: [['//']], hint: 'Two slashes.' }),
    L('c8', 'c', 1, 'Format codes', 'printf fills in values: %d for an int, %f for a double (%.1f keeps one decimal place), %c for a char, %s for a string.', { k: 'predict', code: 'int age = 36;\ndouble h = 1.82;\nprintf("%d %.1f\\n", age, h);', ans: ['36 1.8'], hint: 'One decimal place.' }),
    L('c9', 'c', 1, 'Types', 'int holds whole numbers, double holds decimals, char holds one character, and bool (from <stdbool.h>) holds true or false.', { k: 'choice', q: 'Which type should hold a price like 4.99?', opts: ['int', 'double', 'char', 'void'], a: 1 }),
    L('c10', 'c', 1, 'Changing a variable', 'x += 5 is short for x = x + 5. There are also -=, *=, /= and %=.', { k: 'predict', code: 'int x = 10;\nx += 5;\nx *= 2;\nprintf("%d\\n", x);', ans: ['30'], hint: '(10 + 5) × 2' }),
    L('c11', 'c', 1, 'if and else', 'if runs a block when its test is true; else runs when it is false. In C, 0 means false and anything else means true.', { k: 'predict', code: 'int n = 7;\nif (n % 2 == 0) printf("even\\n");\nelse printf("odd\\n");', ans: ['odd'], hint: '7 % 2 is 1.' }),
    L('c12', 'c', 1, 'for loops', 'for (start; test; step) runs while the test is true. i++ adds 1 after each turn.', { k: 'predict', code: 'for (int i = 0; i < 3; i++) printf("%d ", i);', ans: ['0 1 2'], hint: 'It stops before 3.' }),
    L('c13', 'c', 2, 'while loops', 'while repeats a block as long as its test is true.', { k: 'predict', code: 'int n = 1;\nwhile (n < 100) n *= 2;\nprintf("%d\\n", n);', ans: ['128'], hint: '1, 2, 4 ... until it reaches 100 or more.' }),
    L('c14', 'c', 2, 'switch falls through', 'switch jumps to the matching case and keeps running into the next cases until it meets break. A missing break is a classic bug.', { k: 'predict', code: 'int x = 1;\nswitch (x) {\n    case 1: printf("one ");\n    case 2: printf("two ");\n        break;\n    case 3: printf("three ");\n}', ans: ['one two'], hint: 'There is no break after case 1.' }),
    L('c15', 'c', 2, 'Find the bug', '= stores a value, == compares. if (x = 0) stores 0, which counts as false, so the block never runs.', { k: 'fix', code: 'int x = 0;\nif (x = 0) {\n    printf("zero\\n");\n}', line: 2, ans: ['if (x == 0) {'], hint: 'Compare with two equals signs.' }),
    L('c16', 'c', 2, 'do...while', 'do { } while (test); runs the block once before it tests, so it always runs at least once.', { k: 'predict', code: 'int i = 5;\ndo { printf("%d", i); } while (i < 3);', ans: ['5'], hint: 'One run before the test.' }),
    P('cP1', 'c', 1, 'Project: temperature table', 'A program that prints a small Celsius to Fahrenheit table. F = C × 9 ÷ 5 + 32. Writing 9.0 makes the sum use decimals.', { k: 'blank', code: '#include <stdio.h>\n\nint main(void) {\n    for (int c = 0; c <= 30; c += 10) {\n        double f = c * 9.0 / 5 ___ 32;\n        printf("%d C = %.0f F\\n", c, ___);\n    }\n    return 0;\n}', ans: [['+'], ['f']], hint: 'Add 32, then print f.' }),
    L('c17', 'c', 1, 'Functions', 'A function has a return type, a name and parameters: int square(int n). return sends the answer back.', { k: 'blank', code: '___ square(int n) {\n    return n * n;\n}', ans: [['int']], hint: 'It returns a whole number.' }),
    L('c18', 'c', 2, 'Copies of arguments', 'C passes a copy of each argument. Changing the copy inside a function does not change the caller\'s variable.', { k: 'predict', code: '#include <stdio.h>\n\nvoid add_one(int n) {\n    n = n + 1;\n}\n\nint main(void) {\n    int x = 5;\n    add_one(x);\n    printf("%d\\n", x);\n    return 0;\n}', ans: ['5'], hint: 'add_one changed its own copy.' }),
    L('c19', 'c', 2, 'Prototypes', 'C reads a file from top to bottom. A prototype, int square(int n); near the top, tells the compiler a function exists before its full definition appears.', { k: 'choice', q: 'Why write int square(int n); at the top of a file?', opts: ['It tells the compiler the function exists before it is defined', 'It makes the function faster', 'It runs the function once', 'It is a comment'], a: 0 }),
    L('c20', 'c', 3, 'static variables', 'A static variable inside a function keeps its value between calls. It is set up only once.', { k: 'predict', code: '#include <stdio.h>\n\nint counter(void) {\n    static int count = 0;\n    count++;\n    return count;\n}\n\nint main(void) {\n    counter();\n    counter();\n    printf("%d\\n", counter());\n    return 0;\n}', ans: ['3'], hint: 'count remembers 1, then 2.' }),
    L('c21', 'c', 3, 'Recursion', 'A function can call itself on a smaller problem. It needs a case where it stops.', { k: 'predict', code: '#include <stdio.h>\n\nint fact(int n) {\n    return n <= 1 ? 1 : n * fact(n - 1);\n}\n\nint main(void) {\n    printf("%d\\n", fact(5));\n    return 0;\n}', ans: ['120'], hint: '5 × 4 × 3 × 2 × 1' }),
    P('cP2', 'c', 2, 'Project: prime finder', 'A prime has no divisor except 1 and itself. Testing divisors up to the square root is enough. In C, functions often return 1 for yes and 0 for no.', { k: 'blank', code: '#include <stdio.h>\n\nint is_prime(int n) {\n    if (n < 2) return 0;\n    for (int d = 2; d * d <= n; d++)\n        if (n % d == ___) return 0;\n    return ___;\n}\n\nint main(void) {\n    for (int n = 1; n <= 20; n++)\n        if (is_prime(n)) printf("%d ", n);\n    return 0;\n}', ans: [['0'], ['1']], hint: 'No remainder means it divides. Then return yes.' }),
    L('c22', 'c', 1, 'Arrays', 'An array is a row of values of one type: int a[] = {10, 20, 30}. a[0] is the first.', { k: 'predict', code: 'int a[] = {10, 20, 30};\nprintf("%d\\n", a[1] + a[2]);', ans: ['50'], hint: '20 + 30' }),
    L('c23', 'c', 2, 'strlen and sizeof', 'strlen counts the letters before the \\0. sizeof gives the whole array\'s size in bytes, used or not.', { k: 'predict', code: 'char s[20] = "cat";\nprintf("%zu %zu\\n", strlen(s), sizeof(s));', ans: ['3 20'], hint: 'Three letters; twenty bytes.' }),
    L('c24', 'c', 2, 'Comparing strings', 'A string variable is really the address of its first letter. == compares addresses. strcmp(a, b) compares the letters and gives 0 when they match.', { k: 'choice', q: 'Why is if (a == b) wrong for checking that two C strings hold the same text?', opts: ['It compares where they are in memory, not the letters', 'It only checks the first letter', 'It changes a', 'It is fine'], a: 0 }),
    L('c25', 'c', 2, 'Find the bug', 'Use strcmp to compare text. It returns 0 when both strings are the same.', { k: 'fix', code: 'char pw[] = "secret";\nif (pw == "secret") {\n    printf("ok\\n");\n}', line: 2, ans: ['if (strcmp(pw, "secret") == 0) {', 'if (!strcmp(pw, "secret")) {'], hint: 'strcmp(...) == 0' }),
    L('c26', 'c', 3, '2D arrays', 'int g[2][3] is 2 rows of 3. g[row][column] picks one cell, counting from 0.', { k: 'predict', code: 'int g[2][3] = {{1, 2, 3}, {4, 5, 6}};\nprintf("%d\\n", g[1][2]);', ans: ['6'], hint: 'Second row, third column.' }),
    L('c27', 'c', 3, 'Copying strings safely', 'strcpy copies until the \\0 with no limit, so long text overflows the buffer. snprintf takes the buffer size and always stops in time.', { k: 'choice', q: 'Which safely copies src into char buf[8]?', opts: ['strcpy(buf, src);', 'snprintf(buf, sizeof buf, "%s", src);', 'buf = src;', 'memcpy(buf, src, 100);'], a: 1 }),
    L('c28', 'c', 2, 'Pointer maths', 'Adding 1 to a pointer moves it to the next item, not the next byte. *p reads the item it points at.', { k: 'predict', code: 'int a[] = {5, 6, 7};\nint *p = a;\np++;\nprintf("%d\\n", *p);', ans: ['6'], hint: 'p moved to the second item.' }),
    L('c29', 'c', 2, 'malloc and free', 'malloc(bytes) asks for memory while the program runs. Every malloc needs a matching free when you are done, or memory leaks.', { k: 'blank', code: 'int *nums = ___(10 * sizeof(int));\n/* ... use nums ... */\n___(nums);', ans: [['malloc'], ['free']], hint: 'Ask for memory, then give it back.' }),
    L('c30', 'c', 2, 'NULL', 'NULL is a pointer to nothing. malloc gives NULL when there is no memory left, so check before using the result.', { k: 'choice', q: 'What does malloc return when it cannot get the memory?', opts: ['0 bytes of memory', 'NULL', 'A random address', 'It stops the program'], a: 1 }),
    L('c31', 'c', 3, 'Pointers as parameters', 'Pass the address of a variable (&x) and the function can change the original through the pointer.', { k: 'predict', code: '#include <stdio.h>\n\nvoid swap(int *a, int *b) {\n    int t = *a;\n    *a = *b;\n    *b = t;\n}\n\nint main(void) {\n    int x = 1, y = 2;\n    swap(&x, &y);\n    printf("%d %d\\n", x, y);\n    return 0;\n}', ans: ['2 1'], hint: 'The originals swap.' }),
    L('c32', 'c', 3, 'Use after free', 'After free(p), the memory may be handed to something else. Using p again is undefined behaviour, and attackers use it to take over programs. Set p = NULL after freeing.', { k: 'choice', q: 'free(p); *p = 5;  What is this?', opts: ['Fine, p still works', 'A use-after-free bug: undefined behaviour', 'A compile error', 'It frees p twice'], a: 1 }),
    L('c33', 'c', 3, 'Find the bug', 'An array of 10 has places 0 to 9. Writing p[10] goes past the end of the heap block: a heap overflow.', { k: 'fix', code: 'int *p = malloc(10 * sizeof(int));\nfor (int i = 0; i <= 10; i++) p[i] = i;\nfree(p);', line: 2, ans: ['for (int i = 0; i < 10; i++) p[i] = i;', 'for (int i = 0; i <= 9; i++) p[i] = i;'], hint: 'The last place is 9.' }),
    L('c34', 'c', 2, 'Structs', 'A struct groups related values: struct Point { int x; int y; }. A dot reaches a field: p.x.', { k: 'predict', code: 'struct Point { int x; int y; };\nstruct Point p = {3, 4};\nprintf("%d\\n", p.x + p.y);', ans: ['7'], hint: '3 + 4' }),
    L('c35', 'c', 2, 'The arrow', 'With a pointer to a struct, q->y is short for (*q).y.', { k: 'predict', code: 'struct Point { int x; int y; };\nstruct Point p = {3, 4};\nstruct Point *q = &p;\nq->y = 10;\nprintf("%d\\n", p.y);', ans: ['10'], hint: 'q points at p.' }),
    L('c36', 'c', 2, 'typedef', 'typedef gives a type a new name, so you can write Person in place of struct { ... }.', { k: 'blank', code: '___ struct {\n    char name[20];\n    int age;\n} Person;\n\nPerson p = {"Ada", 36};', ans: [['typedef']], hint: 'type + def' }),
    L('c37', 'c', 2, 'enum', 'An enum names a set of whole numbers. They count from 0 unless you set them.', { k: 'predict', code: 'enum Color { RED, GREEN, BLUE };\nprintf("%d\\n", BLUE);', ans: ['2'], hint: 'RED is 0.' }),
    L('c38', 'c', 2, 'Files', 'fopen("name", "w") opens a file for writing ("r" reads, "a" adds to the end). It gives NULL on failure. fclose closes it.', { k: 'blank', code: 'FILE *f = ___("log.txt", "w");\nif (f == NULL) return 1;\nfprintf(f, "hello\\n");\n___(f);', ans: [['fopen'], ['fclose']], hint: 'Open, then close.' }),
    L('c39', 'c', 3, 'Header files', 'A .h file holds declarations (prototypes, structs, constants) so other .c files can #include it and use them. The code itself lives in a .c file.', { k: 'choice', q: 'What normally goes in a header (.h) file?', opts: ['Declarations that other files need, like prototypes and structs', 'The main function', 'Compiled machine code', 'Passwords'], a: 0 }),
    P('cP3', 'c', 3, 'Project: student records', 'An array of structs is how C programs keep records. Add up the scores, then divide by how many students there are.', { k: 'blank', code: '#include <stdio.h>\n\ntypedef struct {\n    char name[20];\n    int score;\n} Student;\n\nint main(void) {\n    Student s[3] = {{"Ann", 80}, {"Bob", 70}, {"Cy", 90}};\n    int total = 0;\n    for (int i = 0; i < 3; i++)\n        total += s[i].___;\n    printf("Average: %d\\n", total / ___);\n    return 0;\n}', ans: [['score'], ['3']], hint: 'The score field, divided by the number of students.' }),
    L('c40', 'c', 3, 'Format string bugs', 'printf(name) treats the user\'s text as a format. Typing %x or %n then reads or writes memory. Always give the format yourself: printf("%s", name).', { k: 'choice', q: 'Which line safely prints text a user typed?', opts: ['printf(name);', 'printf("%s", name);', 'printf(name, "%s");', 'printf("%n", name);'], a: 1 }),
    L('c41', 'c', 3, 'Unsigned wrap-around', 'An unsigned char holds 0 to 255. Going past 255 wraps round to 0, like a car\'s mileage counter.', { k: 'predict', code: 'unsigned char c = 250;\nc = c + 10;\nprintf("%d\\n", c);', ans: ['4'], hint: '260 − 256' }),
    L('c42', 'c', 3, 'Undefined behaviour', 'Some mistakes in C, like signed integer overflow or reading past an array, are "undefined behaviour": the compiler may do anything, and the result can change between builds.', { k: 'choice', q: 'What is INT_MAX + 1 for a signed int in C?', opts: ['Always INT_MIN', 'Undefined behaviour: anything may happen', 'A compile error every time', '0'], a: 1 }),
    L('c43', 'c', 3, 'Tools that find bugs', 'Compile with warnings on (-Wall -Wextra) and test with AddressSanitizer (-fsanitize=address). It stops the program at the exact line of a memory bug.', { k: 'choice', q: 'What does AddressSanitizer find?', opts: ['Spelling mistakes', 'Out-of-bounds reads and writes, and use after free, while the program runs', 'Slow code', 'Missing comments'], a: 1 }),
    P('cP4', 'c', 3, 'Project: safe input', 'Fix the most dangerous line in this greeting program. fgets takes the buffer size and stops in time.', { k: 'fix', code: '#include <stdio.h>\n#include <string.h>\n\nint main(void) {\n    char name[16];\n    printf("Name? ");\n    gets(name);\n    name[strcspn(name, "\\n")] = 0;\n    printf("Hello, %s\\n", name);\n    return 0;\n}', line: 7, ans: ['fgets(name, sizeof name, stdin);', 'fgets(name, sizeof(name), stdin);', 'fgets(name, 16, stdin);'], hint: 'fgets(name, sizeof name, stdin);' }),
    L('c6', 'c', 3, 'Strings end in zero', 'A C string ends with a hidden \\0 byte, so "hello" takes 6 bytes. sizeof gives the size in bytes.', { k: 'predict', code: 'char s[] = "hello";\nprintf("%zu\\n", sizeof(s));', ans: ['6'], hint: '5 letters plus one.' }),

    /* ---------- Java ---------- */
    L('j1', 'java', 1, 'The main method', 'A Java program starts in public static void main(String[] args).', { k: 'blank', code: 'public class Hello {\n    public static void ___(String[] args) {\n        System.out.println("Hello");\n    }\n}', ans: [['main']], hint: 'Where every program starts.' }),
    L('j2', 'java', 1, 'Integer division', 'Two ints divide to an int, dropping the fraction.', { k: 'predict', code: 'System.out.println(10 / 4);', ans: ['2'], hint: '2.5 without the fraction.' }),
    L('j3', 'java', 2, 'Comparing strings', '== asks "is this the same object?". .equals() asks "is it the same text?". Use equals for strings.', { k: 'fix', code: 'String a = "hi";\nString b = new String("hi");\nif (a == b) {\n    System.out.println("same");\n}', line: 3, ans: ['if (a.equals(b)) {', 'if (b.equals(a)) {', 'if (Objects.equals(a, b)) {'], hint: 'Compare the text, not the object.' }),
    L('j4', 'java', 2, 'Lists', 'List is the interface; ArrayList is the usual class behind it. <> lets Java fill in the type.', { k: 'blank', code: 'List<String> names = new ___<>();\nnames.add("Ada");', ans: [['ArrayList', 'LinkedList']], hint: 'The common list class.' }),
    L('j5', 'java', 3, 'References', 'An array variable holds a reference. b = a makes both names point at the same array.', { k: 'predict', code: 'int[] a = {1, 2, 3};\nint[] b = a;\nb[0] = 9;\nSystem.out.println(a[0]);', ans: ['9'], hint: 'One array, two names.' }),
    L('j6', 'java', 3, 'final', 'final on a variable means it can be given a value only once.', { k: 'choice', q: 'What does final int x = 5; stop you from doing?', opts: ['Reading x', 'Assigning a new value to x', 'Printing x', 'Using x in a loop'], a: 1 }),

    /* ---------- C# ---------- */
    L('cs1', 'csharp', 1, 'Printing', 'Console.WriteLine prints a line.', { k: 'blank', code: 'Console.___("Hello");', ans: [['WriteLine', 'Write']], hint: 'Write a line.' }),
    L('cs2', 'csharp', 1, 'String interpolation', 'Put $ before a string to fill in values: $"I am {age}".', { k: 'predict', code: 'int age = 36;\nConsole.WriteLine($"Age: {age + 1}");', ans: ['Age: 37'], hint: 'The sum is worked out inside the braces.' }),
    L('cs3', 'csharp', 2, 'Lists and sorting', 'List<int> grows as you add. Sort() sorts it in place. string.Join glues items with a separator.', { k: 'predict', code: 'var list = new List<int> { 3, 1, 2 };\nlist.Sort();\nConsole.WriteLine(string.Join(",", list));', ans: ['1,2,3'], hint: 'Smallest first.' }),
    L('cs4', 'csharp', 2, 'LINQ', 'LINQ queries collections: nums.Where(n => n > 2) keeps the big ones, .Count() counts them.', { k: 'predict', code: 'int[] nums = { 1, 5, 2, 8 };\nConsole.WriteLine(nums.Where(n => n > 2).Count());', ans: ['2'], hint: 'Which numbers are bigger than 2?' }),
    L('cs5', 'csharp', 3, 'async and await', 'await waits for a Task without blocking the thread, so a window stays responsive while a download runs.', { k: 'choice', q: 'What does await do in an async method?', opts: ['Blocks the thread until the task ends', 'Pauses the method until the task ends, freeing the thread', 'Starts a new process', 'Cancels the task'], a: 1 }),

    /* ---------- Go ---------- */
    L('g1', 'go', 1, 'Hello in Go', 'Go programs start in func main in package main. fmt.Println prints a line.', { k: 'blank', code: 'package main\n\nimport "fmt"\n\nfunc main() {\n    fmt.___("Hello")\n}', ans: [['Println', 'Print']], hint: 'Print a line.' }),
    L('g2', 'go', 1, 'Remainder', '% gives the remainder of a division. := declares a variable and guesses its type.', { k: 'predict', code: 'x := 7\ny := 2\nfmt.Println(x % y)', ans: ['1'], hint: '7 = 3 × 2 + ?' }),
    L('g3', 'go', 2, 'Find the bug', 'Go refuses to compile when a variable is declared but never used. _ is the blank name for a value you do not want.', { k: 'fix', code: 'nums := []int{1, 2, 3}\nfor i, n := range nums {\n    fmt.Println(n)\n}', line: 2, ans: ['for _, n := range nums {'], hint: 'i is never used.' }),
    L('g4', 'go', 2, 'Slices', 'A slice is a list that can grow. append adds to the end and returns the new slice.', { k: 'predict', code: 's := []int{1, 2, 3}\ns = append(s, 4)\nfmt.Println(len(s))', ans: ['4'], hint: 'Three, plus one.' }),
    L('g5', 'go', 3, 'Goroutines and channels', 'go f() runs f at the same time as the rest. A channel passes values between them: ch <- v sends, v := <-ch receives.', { k: 'blank', code: 'ch := make(chan int)\n___ worker(ch)\nv := ___ch\nfmt.Println(v)', ans: [['go'], ['<-']], hint: 'Start it with go; receive with an arrow.' }),
    L('g6', 'go', 3, 'defer', 'defer puts a call on hold until the surrounding function returns. It is used to close files.', { k: 'choice', q: 'When does a deferred call run?', opts: ['At once', 'When the surrounding function returns', 'When the program exits', 'Never, unless there is an error'], a: 1 }),

    /* ---------- Rust ---------- */
    L('r1', 'rust', 1, 'Hello in Rust', 'println! is a macro (the ! says so). {} is where a value goes.', { k: 'blank', code: 'fn main() {\n    println___("Hello");\n}', ans: [['!']], hint: 'Macros end with this mark.' }),
    L('r2', 'rust', 1, 'Find the bug', 'Variables are fixed by default. Add mut to allow a new value: let mut x = 5;', { k: 'fix', code: 'fn main() {\n    let x = 5;\n    x = 6;\n    println!("{}", x);\n}', line: 2, ans: ['let mut x = 5;'], hint: 'Make x changeable.' }),
    L('r3', 'rust', 2, 'Iterators', 'iter() walks a vector, map changes each item, sum adds them.', { k: 'predict', code: 'let v = vec![1, 2, 3];\nlet s: i32 = v.iter().map(|x| x * 2).sum();\nprintln!("{}", s);', ans: ['12'], hint: '2 + 4 + 6' }),
    L('r4', 'rust', 2, 'Ownership', 'Each value has one owner. let b = a; moves a String into b, and a can no longer be used. That rule is how Rust avoids double frees.', { k: 'choice', q: 'let a = String::from("hi"); let b = a; println!("{}", a);  What happens?', opts: ['Prints hi', 'Prints nothing', 'It does not compile: a was moved', 'It crashes when run'], a: 2 }),
    L('r5', 'rust', 3, 'match and Option', 'Option is Some(value) or None. match must handle every case.', { k: 'blank', code: 'match maybe {\n    Some(n) => println!("{}", n),\n    ___ => println!("none"),\n}', ans: [['None', '_']], hint: 'The other case of Option.' }),
    L('r6', 'rust', 3, 'The ? operator', 'In a function that returns Result, ? after a call hands back its error at once, or unwraps the value when it worked.', { k: 'choice', q: 'What does let text = read_file()?; do when read_file fails?', opts: ['Panics', 'Returns the error from the current function', 'Sets text to an empty string', 'Retries'], a: 1 }),

    /* ---------- TypeScript ---------- */
    L('ts1', 'typescript', 1, 'Type annotations', 'A colon after a name gives its type: let age: number = 36.', { k: 'blank', code: 'let age: ___ = 36;', ans: [['number']], hint: 'The type of 36.' }),
    L('ts2', 'typescript', 2, 'Interfaces', 'An interface describes the shape of an object: which properties it has and their types.', { k: 'choice', q: 'What does interface User { name: string } describe?', opts: ['A class with code', 'The shape an object must have', 'A database table', 'A function'], a: 1 }),
    L('ts3', 'typescript', 3, 'Generics', 'A generic <T> is a type to be filled in later, so one function works for numbers, strings or anything, and keeps the type.', { k: 'blank', code: 'function first<___>(items: T[]): T {\n  return items[0];\n}', ans: [['T']], hint: 'The same letter used below.' }),

    /* ---------- C++ ---------- */
    L('cp1', 'cpp', 1, 'Hello in C++', 'std::cout is the screen. << pushes text into it, one piece after another. std::endl ends the line.', { k: 'blank', code: '#include <iostream>\n\nint main() {\n    std::cout ___ "Hello" << std::endl;\n}', ans: [['<<']], hint: 'Two "less than" signs.' }),
    L('cp2', 'cpp', 1, 'Division and remainder', 'As in C, two ints divide to an int and drop the fraction. % gives the remainder.', { k: 'predict', code: 'int a = 7, b = 2;\nstd::cout << a / b << " " << a % b;', ans: ['3 1'], hint: '7 = 3 × 2 + 1' }),
    L('cp3', 'cpp', 2, 'Find the bug', 'Every C++ statement ends with a semicolon. A missing one gives an error on the next line, which confuses beginners.', { k: 'fix', code: 'std::string name = "Ada"\nstd::cout << name;', line: 1, ans: ['std::string name = "Ada";'], hint: 'Something is missing at the end.' }),
    L('cp4', 'cpp', 2, 'References', 'int &x makes x a second name for the caller\'s variable. Changing x changes the original.', { k: 'predict', code: 'void add(int &x) { x += 5; }\n\nint n = 1;\nadd(n);\nstd::cout << n;', ans: ['6'], hint: 'x is n under another name.' }),
    L('cp5', 'cpp', 2, 'Vectors', 'std::vector is a list that grows. push_back adds to the end; size() says how many items it holds.', { k: 'predict', code: 'std::vector<int> v = {4, 8};\nv.push_back(15);\nstd::cout << v.size();', ans: ['3'], hint: 'Two, plus one.' }),
    L('cp6', 'cpp', 3, 'Range-based for', 'for (auto x : v) walks every item of v. auto lets the compiler work out the type.', { k: 'blank', code: 'std::vector<int> v = {1, 2, 3};\nfor (___ x : v) {\n    std::cout << x;\n}', ans: [['auto', 'int', 'auto&', 'const auto&', 'const int&', 'int&']], hint: 'Let the compiler pick the type.' }),
    L('cp7', 'cpp', 3, 'Smart pointers', 'new without delete leaks memory; delete twice corrupts it. std::unique_ptr owns the memory and frees it once, by itself, when it goes out of scope.', { k: 'choice', q: 'When does a std::unique_ptr free its memory?', opts: ['Never, you must call delete', 'When it goes out of scope', 'When the program ends', 'Every second, by a garbage collector'], a: 1 }),

    // C++: the full course
    L('cp8', 'cpp', 1, 'std::string', 'std::string is text that can grow. += adds to the end and size() counts the characters.', { k: 'predict', code: 'std::string s = "Hi";\ns += " there";\nstd::cout << s << " " << s.size();', ans: ['Hi there 8'], hint: 'Count the space too.' }),
    L('cp9', 'cpp', 1, 'Reading input', 'std::cin >> x reads what the user types into x. The arrows point the way the data flows.', { k: 'blank', code: 'int age;\nstd::___ >> age;', ans: [['cin']], hint: 'c + in' }),
    L('cp10', 'cpp', 1, 'auto', 'auto lets the compiler pick the type from the value. 7 / 2.0 is a double, so it keeps the .5.', { k: 'predict', code: 'auto x = 7 / 2.0;\nstd::cout << x;', ans: ['3.5'], hint: 'One side is a decimal.' }),
    L('cp11', 'cpp', 1, 'Namespaces', 'Standard names live in the std namespace, so you write std::cout. using namespace std; lets you drop the std::, but big programs avoid it to prevent name clashes.', { k: 'choice', q: 'What does using namespace std; do?', opts: ['Lets you write cout in place of std::cout', 'Makes the program faster', 'Turns on C++17', 'Includes every header'], a: 0 }),
    L('cp12', 'cpp', 1, 'Counting down', 'for loops can count down: i-- takes 1 away after each turn.', { k: 'predict', code: 'for (int i = 3; i > 0; i--) std::cout << i << " ";\nstd::cout << "go!";', ans: ['3 2 1 go!'], hint: '3, 2, 1, then go!' }),
    L('cp13', 'cpp', 2, 'Overloading', 'Two functions can share a name if their parameters differ. C++ picks the one that fits the arguments.', { k: 'predict', code: '#include <iostream>\n#include <string>\n\nint twice(int n) { return n * 2; }\nstd::string twice(std::string s) { return s + s; }\n\nint main() {\n    std::cout << twice(4) << " " << twice(std::string("ab"));\n}', ans: ['8 abab'], hint: 'One doubles a number, one repeats text.' }),
    L('cp14', 'cpp', 2, 'Default arguments', 'int power(int base, int exp = 2) uses 2 when exp is left out.', { k: 'predict', code: '#include <iostream>\n\nint power(int base, int exp = 2) {\n    int r = 1;\n    for (int i = 0; i < exp; i++) r *= base;\n    return r;\n}\n\nint main() {\n    std::cout << power(3) << " " << power(2, 5);\n}', ans: ['9 32'], hint: '3² and 2⁵' }),
    L('cp15', 'cpp', 2, 'const references', 'const std::string& s passes the original without copying it, and const stops the function from changing it. It is the usual way to pass big objects.', { k: 'choice', q: 'Why write void print(const std::string& s)?', opts: ['No copy is made, and print cannot change s', 'It makes s a number', 'It copies s twice', 'It deletes s afterwards'], a: 0 }),
    L('cp16', 'cpp', 2, 'Find the bug', '"Total: " + total adds a number to the address of the text, which prints garbage. Use << to print each piece.', { k: 'fix', code: 'int total = 5;\nstd::cout << "Total: " + total;', line: 2, ans: ['std::cout << "Total: " << total;'], hint: 'Use << between the pieces.' }),
    L('cp17', 'cpp', 2, 'std::map', 'std::map stores key and value pairs, kept in key order. m[key] reads or creates an entry.', { k: 'predict', code: 'std::map<std::string, int> ages;\nages["Ann"] = 31;\nages["Bob"] = 25;\nstd::cout << ages.size() << " " << ages["Ann"];', ans: ['2 31'], hint: 'Two entries; Ann is 31.' }),
    L('cp18', 'cpp', 2, 'Sorting', 'std::sort(v.begin(), v.end()) sorts a vector in place, smallest first.', { k: 'predict', code: 'std::vector<int> v = {5, 2, 9, 1};\nstd::sort(v.begin(), v.end());\nfor (int x : v) std::cout << x << " ";', ans: ['1 2 5 9'], hint: 'Smallest first.' }),
    L('cp19', 'cpp', 2, 'std::set', 'A std::set keeps one copy of each value, in order.', { k: 'predict', code: 'std::set<int> s = {3, 1, 3, 2, 1};\nstd::cout << s.size();', ans: ['3'], hint: 'Count the different values.' }),
    L('cp20', 'cpp', 3, 'Algorithms with lambdas', 'std::count_if counts the items where a lambda returns true. [](int x) { ... } is a lambda: a function written in place.', { k: 'predict', code: 'std::vector<int> v = {1, 4, 6, 7, 10};\nstd::cout << std::count_if(v.begin(), v.end(), [](int x) { return x % 2 == 0; });', ans: ['3'], hint: 'How many are even?' }),
    L('cp21', 'cpp', 3, 'accumulate', 'std::accumulate (from <numeric>) adds up a range, starting from the value you give.', { k: 'predict', code: 'std::vector<int> v = {1, 2, 3, 4};\nstd::cout << std::accumulate(v.begin(), v.end(), 0);', ans: ['10'], hint: '1 + 2 + 3 + 4' }),
    P('cpP1', 'cpp', 2, 'Project: word counter', 'Read words one by one with a string stream and count them in a map. counts[w] starts at 0 for a new word.', { k: 'blank', code: '#include <iostream>\n#include <map>\n#include <sstream>\n#include <string>\n\nint main() {\n    std::string text = "the cat and the hat";\n    std::map<std::string, int> counts;\n    std::istringstream in(text);\n    std::string w;\n    while (in >> w) counts[w]___;\n    for (auto& [word, n] : counts) std::cout << word << ": " << n << "\\n";\n}', ans: [['++', '+=1']], hint: 'Add one.' }),
    L('cp22', 'cpp', 2, 'public and private', 'In a class, private members can only be used by the class itself. public members are the ones the rest of the program may use.', { k: 'blank', code: 'class Account {\n___:\n    double balance = 0;\n___:\n    void deposit(double a) { balance += a; }\n};', ans: [['private'], ['public']], hint: 'Hide the balance; share the method.' }),
    L('cp23', 'cpp', 2, 'Constructors', 'A constructor has the class\'s name and sets up a new object. : name(n) fills in a member before the body runs.', { k: 'predict', code: '#include <iostream>\n#include <string>\n\nclass Dog {\npublic:\n    std::string name;\n    Dog(std::string n) : name(n) {}\n    void bark() { std::cout << name << " says woof"; }\n};\n\nint main() {\n    Dog d("Rex");\n    d.bark();\n}', ans: ['Rex says woof'], hint: 'The name given to the constructor.' }),
    L('cp24', 'cpp', 3, 'Destructors', '~Name() is the destructor. It runs by itself when an object goes away, in the reverse order they were made.', { k: 'predict', code: '#include <iostream>\n\nstruct Noisy {\n    char c;\n    Noisy(char x) : c(x) { std::cout << "+" << c; }\n    ~Noisy() { std::cout << "-" << c; }\n};\n\nint main() {\n    Noisy a(\'a\');\n    Noisy b(\'b\');\n}', ans: ['+a+b-b-a'], hint: 'Last made, first destroyed.' }),
    L('cp25', 'cpp', 3, 'virtual', 'A virtual method is chosen by the real type of the object, even through a pointer to the base class.', { k: 'predict', code: '#include <iostream>\n\nstruct Animal {\n    virtual void speak() { std::cout << "..."; }\n    virtual ~Animal() = default;\n};\nstruct Cat : Animal {\n    void speak() override { std::cout << "meow"; }\n};\n\nint main() {\n    Animal* a = new Cat();\n    a->speak();\n    delete a;\n}', ans: ['meow'], hint: 'The object is really a Cat.' }),
    L('cp26', 'cpp', 3, 'Without virtual', 'Without virtual, C++ picks the method from the pointer\'s type, not the object\'s.', { k: 'choice', q: 'If speak() in Animal were not virtual, what would a->speak() print for an Animal* that points at a Cat?', opts: ['meow', '...', 'Nothing', 'It does not compile'], a: 1 }),
    L('cp27', 'cpp', 3, 'Operator overloading', 'You can define what + means for your own types by writing operator+.', { k: 'predict', code: '#include <iostream>\n\nstruct Vec {\n    int x, y;\n    Vec operator+(const Vec& o) const { return {x + o.x, y + o.y}; }\n};\n\nint main() {\n    Vec v = Vec{1, 2} + Vec{3, 4};\n    std::cout << v.x << "," << v.y;\n}', ans: ['4,6'], hint: 'Add x to x and y to y.' }),
    P('cpP2', 'cpp', 3, 'Project: bank account', 'A class guards its data: withdraw must refuse when there is not enough money. One comparison is the wrong way round.', { k: 'fix', code: 'class Account {\n    double balance = 0;\npublic:\n    void deposit(double a) { balance += a; }\n    bool withdraw(double a) {\n        if (a < balance) return false;\n        balance -= a;\n        return true;\n    }\n    double get() const { return balance; }\n};', line: 6, ans: ['if (a > balance) return false;', 'if (balance < a) return false;'], hint: 'Refuse when the amount is more than the balance.' }),
    L('cp28', 'cpp', 2, 'Lambda captures', '[bonus] copies bonus into the lambda so it can use it. [&] would use the outside variables directly.', { k: 'predict', code: 'int bonus = 10;\nauto add = [bonus](int x) { return x + bonus; };\nstd::cout << add(5);', ans: ['15'], hint: '5 + 10' }),
    L('cp29', 'cpp', 3, 'make_unique', 'std::make_unique<T>(...) makes an object owned by a unique_ptr. It is freed by itself; you never write delete.', { k: 'blank', code: 'auto p = std::___<int>(42);\nstd::cout << *p;', ans: [['make_unique']], hint: 'make + unique' }),
    L('cp30', 'cpp', 3, 'Templates', 'template <typename T> writes a function once for any type. The compiler makes a copy for each type you use.', { k: 'predict', code: '#include <iostream>\n\ntemplate <typename T>\nT biggest(T a, T b) { return a > b ? a : b; }\n\nint main() {\n    std::cout << biggest(3, 9) << " " << biggest(2.5, 1.5);\n}', ans: ['9 2.5'], hint: 'The bigger of each pair.' }),
    L('cp31', 'cpp', 3, 'RAII', 'RAII ties a resource (memory, a file, a lock) to an object. The destructor releases it, so it is freed even when an error happens.', { k: 'choice', q: 'With RAII, when is a file closed?', opts: ['When the object that owns it is destroyed', 'Never', 'Only when you call close() yourself', 'When the computer restarts'], a: 0 }),
    L('cp32', 'cpp', 3, 'Move semantics', 'std::move lets an object hand its contents to another instead of copying them. The old one is left valid but with unspecified contents.', { k: 'predict', code: 'std::string a = "hello";\nstd::string b = std::move(a);\nstd::cout << b.size();', ans: ['5'], hint: 'b now holds hello.' }),
    L('cp33', 'cpp', 3, 'std::optional', 'std::optional<int> holds a value or nothing. value_or(x) gives the value, or x when there is none.', { k: 'predict', code: '#include <iostream>\n#include <optional>\n\nstd::optional<int> age(bool known) {\n    if (known) return 36;\n    return std::nullopt;\n}\n\nint main() {\n    std::cout << age(true).value_or(-1) << " " << age(false).value_or(-1);\n}', ans: ['36 -1'], hint: 'The second has no value.' }),
    L('cp34', 'cpp', 2, 'Exceptions', 'throw reports an error. The nearest matching catch block handles it. e.what() gives the message.', { k: 'blank', code: 'try {\n    throw std::runtime_error("disk full");\n} ___ (const std::exception& e) {\n    std::cout << e.what();\n}', ans: [['catch']], hint: 'The word that handles it.' }),
    L('cp35', 'cpp', 3, 'at() checks the index', 'v.at(i) checks the index and throws std::out_of_range when it is too big.', { k: 'predict', code: 'std::vector<int> v = {1, 2, 3};\ntry {\n    std::cout << v.at(5);\n} catch (const std::out_of_range&) {\n    std::cout << "out of range";\n}', ans: ['out of range'], hint: 'There is no place 5.' }),
    L('cp36', 'cpp', 3, '[ ] versus at()', 'v[i] does no check: a bad index is undefined behaviour, a security hole. v.at(i) checks and throws.', { k: 'choice', q: 'std::vector<int> v(3); what does v[5] do?', opts: ['Throws std::out_of_range', 'Undefined behaviour: it reads memory past the end', 'Returns 0', 'Grows the vector'], a: 1 }),
    P('cpP3', 'cpp', 3, 'Project: inventory', 'Modern C++ keeps objects in smart pointers. Make each item with make_unique, then reach its fields through the pointer with ->.', { k: 'blank', code: '#include <iostream>\n#include <memory>\n#include <string>\n#include <vector>\n\nstruct Item {\n    std::string name;\n    int qty;\n};\n\nint main() {\n    std::vector<std::unique_ptr<Item>> stock;\n    stock.push_back(std::___<Item>(Item{"pen", 3}));\n    stock.push_back(std::make_unique<Item>(Item{"book", 1}));\n    int total = 0;\n    for (const auto& it : stock) total += it___qty;\n    std::cout << total;\n}', ans: [['make_unique'], ['->']], hint: 'make_unique, then the arrow.' }),

    /* ---------- HolyC ---------- */
    L('hc1', 'holyc', 1, 'Hello in HolyC', 'Terry Davis wrote HolyC for TempleOS. A string on its own as a statement prints it. There is no main: code outside functions runs straight away.', { k: 'predict', code: '"Hello, world!\\n";', ans: ['Hello, world!'], hint: 'The string itself is printed.' }),
    L('hc2', 'holyc', 1, 'Types', 'HolyC names its types by size: I64 is a 64-bit whole number, U8 a byte, F64 a decimal number. U0 means "nothing", like void in C.', { k: 'blank', code: '___ SayHi()\n{\n  "Hi\\n";\n}', ans: [['U0']], hint: 'The "nothing" type: a letter and a zero.' }),
    L('hc3', 'holyc', 1, 'Printing values', 'A string statement works like printf: "x is %d\\n", x; fills %d with x. Print("...", x); does the same as a function call.', { k: 'predict', code: 'I64 x = 6;\n"x is %d\\n", x * 7;', ans: ['x is 42'], hint: '6 times 7 goes where %d is.' }),
    L('hc4', 'holyc', 2, 'Find the bug', 'HolyC has no int. Whole numbers use I64 (or I32, I16, I8, and U for unsigned).', { k: 'fix', code: 'int count = 5;\n"%d\\n", count;', line: 1, ans: ['I64 count = 5;', 'I32 count = 5;', 'U64 count = 5;'], hint: 'Use the 64-bit integer type.' }),
    L('hc5', 'holyc', 2, 'Calls without brackets', 'A function that needs no arguments can be called by its name alone: Hi; runs Hi(). Default arguments can be skipped with a comma: Box(,5);', { k: 'predict', code: 'U0 Box(I64 w=2, I64 h=3)\n{\n  "%d\\n", w * h;\n}\nBox(,5);', ans: ['10'], hint: 'w keeps its default of 2; h is 5.' }),
    L('hc6', 'holyc', 2, 'Range checks', 'HolyC reads 5 < x < 10 as "x is between 5 and 10". C reads it as (5 < x) < 10, which is always true, because 5 < x gives 0 or 1.', { k: 'predict', code: 'I64 x = 20;\nif (5 < x < 10) "in\\n";\nelse "out\\n";', ans: ['out'], hint: 'Is 20 between 5 and 10?' }),
    L('hc7', 'holyc', 3, 'Switch with ranges', 'A case can cover a range of numbers: case 4...9:. break leaves the switch.', { k: 'predict', code: 'I64 n = 5;\nswitch (n) {\n  case 0...3: "low\\n"; break;\n  case 4...9: "mid\\n"; break;\n}', ans: ['mid'], hint: 'Which range holds 5?' }),
    L('hc8', 'holyc', 3, 'Ring 0', 'TempleOS runs every program in ring 0, the processor\'s most trusted mode, in one shared memory space, with no networking. Terry Davis chose this on purpose to keep it simple, like a 1980s home computer.', { k: 'choice', q: 'What does running everything in ring 0 mean for a buggy program on TempleOS?', opts: ['The system stops it safely', 'It can overwrite any memory, even the system\'s', 'It is sent to the internet for checking', 'It only slows down'], a: 1 }),

    /* ---------- Kotlin ---------- */
    L('k1', 'kotlin', 1, 'Hello in Kotlin', 'fun starts a function. A program starts in fun main(). println prints a line, and no semicolons are needed.', { k: 'blank', code: '___ main() {\n    println("Hello")\n}', ans: [['fun']], hint: 'Short for function.' }),
    L('k2', 'kotlin', 1, 'val and var', 'val makes a name that cannot get a new value. var makes one that can. Use val unless you need to change it.', { k: 'choice', q: 'val x = 5 and later x = 6. What happens?', opts: ['x becomes 6', 'It does not compile', 'x becomes 11', 'It crashes when run'], a: 1 }),
    L('k3', 'kotlin', 2, 'String templates', '$name puts a value in a string. ${...} puts in the result of any expression.', { k: 'predict', code: 'val n = 3\nprintln("${n * 2} cats")', ans: ['6 cats'], hint: 'The sum is worked out inside ${}.' }),
    L('k4', 'kotlin', 2, 'Null safety', 'A String can never be null in Kotlin. Add ? to allow it: String? may be null, and Kotlin makes you check before using it.', { k: 'fix', code: 'var name: String = null\nprintln(name ?: "nobody")', line: 1, ans: ['var name: String? = null'], hint: 'Mark the type as "may be null".' }),
    L('k5', 'kotlin', 3, 'Lambdas', 'filter { ... } keeps items where the block is true. it is the item when the block has one parameter.', { k: 'predict', code: 'val nums = listOf(1, 2, 3, 4)\nprintln(nums.filter { it % 2 == 0 }.sum())', ans: ['6'], hint: '2 + 4' }),
    L('k6', 'kotlin', 3, 'Data classes', 'data class Point(val x: Int, val y: Int) writes equals, hashCode, toString and copy for you.', { k: 'predict', code: 'data class Point(val x: Int, val y: Int)\nprintln(Point(1, 2) == Point(1, 2))', ans: ['true'], hint: 'Data classes compare their values.' }),

    /* ---------- Swift ---------- */
    L('sw1', 'swift', 1, 'Constants', 'let makes a constant, var a variable. print() shows a line.', { k: 'blank', code: '___ greeting = "Hi"\nprint(greeting)', ans: [['let']], hint: 'The word for a constant.' }),
    L('sw2', 'swift', 1, 'Whole-number division', 'Two Ints divide to an Int and drop the fraction.', { k: 'predict', code: 'let a = 7\nlet b = 2\nprint(a / b)', ans: ['3'], hint: '3.5 without the .5' }),
    L('sw3', 'swift', 2, 'String interpolation', '\\( ... ) inside a string puts in a value.', { k: 'predict', code: 'let x = 4\nprint("x squared is \\(x * x)")', ans: ['x squared is 16'], hint: '4 × 4' }),
    L('sw4', 'swift', 2, 'Optionals', 'Int("42") might fail (Int("abc") cannot be a number), so it gives an Int?: a number or nil. An Int? cannot go straight into an Int.', { k: 'fix', code: 'let n: Int = Int("42")\nprint(n ?? 0)', line: 1, ans: ['let n: Int? = Int("42")', 'let n = Int("42")'], hint: 'Make the type optional.' }),
    L('sw5', 'swift', 3, 'guard', 'guard let unwraps an optional or leaves the function early. After it, the value is safe to use.', { k: 'blank', code: 'func greet(_ name: String?) {\n    ___ let n = name else { return }\n    print("Hi, \\(n)")\n}', ans: [['guard']], hint: 'The early-exit word.' }),
    L('sw6', 'swift', 3, 'Structs are copied', 'A struct is a value: b = a makes a copy. A class is shared: both names point at one object.', { k: 'predict', code: 'struct P { var x = 1 }\nvar a = P()\nvar b = a\nb.x = 5\nprint(a.x)', ans: ['1'], hint: 'b is a copy.' }),

    /* ---------- PHP ---------- */
    L('ph1', 'php', 1, 'Hello in PHP', 'PHP code sits inside <?php. echo sends text to the page.', { k: 'blank', code: '<?php\n___ "Hello";', ans: [['echo', 'print']], ci: true, hint: 'Four letters, like a sound coming back.' }),
    L('ph2', 'php', 1, 'Variables', 'Variables start with $. Double quotes fill variables in.', { k: 'predict', code: '$name = "Ada";\necho "Hi $name";', ans: ['Hi Ada'], hint: '$name is filled in.' }),
    L('ph3', 'php', 2, 'Single quotes', 'Single quotes keep the text exactly as typed. They do not fill in variables.', { k: 'predict', code: '$name = "Ada";\necho \'Hi $name\';', ans: ['Hi $name'], hint: 'Nothing is filled in.' }),
    L('ph4', 'php', 2, 'Find the bug', '= stores a value; == compares. if ($age = 18) stores 18 and is always true.', { k: 'fix', code: '$age = 30;\nif ($age = 18) {\n    echo "Just an adult";\n}', line: 2, ans: ['if ($age == 18) {', 'if ($age === 18) {'], hint: 'Compare, do not store.' }),
    L('ph5', 'php', 3, 'Loose comparison', '== converts types first, so two number-like strings compare as numbers. "1e1" is 1 × 10¹ = 10. === also checks the type and the exact text.', { k: 'predict', code: 'var_dump("10" == "1e1");', ans: ['bool(true)'], hint: 'Both are the number 10.' }),
    L('ph6', 'php', 3, 'Escaping output', 'Printing user text straight into a page lets an attacker add <script> tags (cross-site scripting). htmlspecialchars turns < and > into harmless text.', { k: 'choice', q: 'Which line safely shows a comment a visitor typed?', opts: ['echo $comment;', 'echo htmlspecialchars($comment);', 'echo strtoupper($comment);', 'echo trim($comment);'], a: 1 }),

    /* ---------- Ruby ---------- */
    L('rb1', 'ruby', 1, 'Hello in Ruby', 'puts prints a line. No brackets or semicolons are needed.', { k: 'blank', code: '___ "Hello"', ans: [['puts', 'print']], hint: 'put string' }),
    L('rb2', 'ruby', 1, 'times', 'Numbers have methods. 3.times { ... } runs the block three times. print does not add a new line.', { k: 'predict', code: '3.times { print "Hi " }', ans: ['Hi Hi Hi'], hint: 'Three times, on one line.' }),
    L('rb3', 'ruby', 2, 'map and sum', 'map makes a new list from a block. |n| names the item. sum adds them up.', { k: 'predict', code: 'nums = [1, 2, 3]\nputs nums.map { |n| n * 10 }.sum', ans: ['60'], hint: '10 + 20 + 30' }),
    L('rb4', 'ruby', 2, 'Find the bug', '#{...} inside double quotes puts a value in a string. It needs curly braces.', { k: 'fix', code: 'def greet(name)\n  puts "Hi, #(name)"\nend', line: 2, ans: ['puts "Hi, #{name}"'], hint: 'Use curly braces.' }),
    L('rb5', 'ruby', 3, 'Hashes and symbols', 'A hash maps keys to values. :b is a symbol, a light name used as a key. { b: 2 } is short for { :b => 2 }.', { k: 'predict', code: 'h = { a: 1, b: 2 }\nputs h[:b]', ans: ['2'], hint: 'The value stored under b.' }),
    L('rb6', 'ruby', 3, 'Blocks and yield', 'yield runs the block that was passed to the method.', { k: 'blank', code: 'def twice\n  ___\n  ___\nend\n\ntwice { puts "go" }', ans: [['yield'], ['yield']], hint: 'The same word on both lines.' }),

    /* ---------- Lua ---------- */
    L('lu1', 'lua', 1, 'Joining text', 'print shows a line. Two dots join text: "a" .. "b" gives "ab".', { k: 'predict', code: 'print("Hi " .. "there")', ans: ['Hi there'], hint: 'The two pieces are joined.' }),
    L('lu2', 'lua', 1, 'Comments', 'Two dashes start a comment in Lua. Lua ignores the rest of the line.', { k: 'choice', q: 'Which line is a Lua comment?', opts: ['// note', '# note', '-- note', '/* note'], a: 2 }),
    L('lu3', 'lua', 2, 'Tables start at 1', 'A table holds a list. Lua counts from 1, so t[1] is the first item. #t gives the length.', { k: 'predict', code: 'local t = {"a", "b", "c"}\nprint(t[1], #t)', ans: ['a 3', 'a\t3'], hint: 'The first item, then the count.' }),
    L('lu4', 'lua', 2, 'Find the bug', 'Lua closes if, for, while and function with end, not with curly braces.', { k: 'fix', code: 'local x = 9\nif x > 5 then\n  print("big")\n}', line: 4, ans: ['end'], hint: 'The Lua word that closes a block.' }),
    L('lu5', 'lua', 3, 'What counts as true', 'Only nil and false count as false in Lua. 0 and "" count as true, unlike C or Python.', { k: 'predict', code: 'if 0 then print("yes") else print("no") end', ans: ['yes'], hint: '0 is not nil or false.' }),
    L('lu6', 'lua', 3, 'Not equal', 'Lua writes "not equal" as ~=. A variable is global unless you write local before it.', { k: 'blank', code: 'local a, b = 1, 2\nif a ___ b then\n  print("different")\nend', ans: [['~=']], hint: 'A wave and an equals sign.' }),

    /* ---------- Assembly (x86) ---------- */
    L('as1', 'asm', 1, 'mov', 'Registers are tiny stores inside the processor: eax, ebx, ecx, edx. In Intel syntax mov eax, 5 copies 5 into eax (the target comes first).', { k: 'choice', q: 'What does mov eax, 5 do?', opts: ['Puts 5 into eax', 'Adds 5 to eax', 'Copies eax to memory address 5', 'Moves the program 5 steps on'], a: 0 }),
    L('as2', 'asm', 1, 'add', 'add eax, 3 adds 3 to eax and keeps the result in eax. sub takes away the same way.', { k: 'blank', code: 'mov eax, 2\n___ eax, 3   ; now eax is 5', ans: [['add']], ci: true, hint: 'The instruction for plus.' }),
    L('as3', 'asm', 2, 'Following the steps', 'Read assembly one line at a time and keep track of each register.', { k: 'predict', q: 'What number is in eax at the end?', code: 'mov eax, 10\nsub eax, 4\nadd eax, eax', ans: ['12'], hint: '10 - 4 = 6, then 6 + 6.' }),
    L('as4', 'asm', 2, 'Zeroing a register', 'xor of a value with itself is 0. Compilers write xor eax, eax to set eax to 0 because it is shorter than mov eax, 0.', { k: 'choice', q: 'What does xor eax, eax leave in eax?', opts: ['Its old value', '0', '1', '-1'], a: 1 }),
    L('as5', 'asm', 3, 'Loops with jumps', 'dec ecx takes 1 from ecx. jnz jumps back while the result is not zero. Loops in assembly are built from jumps.', { k: 'predict', q: 'What number is in eax when the loop ends?', code: 'mov ecx, 3\nmov eax, 0\ntop:\n  add eax, 2\n  dec ecx\n  jnz top', ans: ['6'], hint: 'The loop runs 3 times.' }),
    L('as6', 'asm', 3, 'The stack', 'push puts a value on top of the stack; pop takes the top one off. Last in, first out.', { k: 'predict', q: 'What number is in eax at the end?', code: 'push 1\npush 2\npop eax', ans: ['2'], hint: 'The last one pushed comes off first.' }),
    L('as7', 'asm', 3, 'Return values', 'On x86 the usual calling conventions return a function\'s result in eax (rax on 64-bit). Reverse engineers read eax after a call to see what it returned.', { k: 'choice', q: 'Where does a function usually leave its return value on x86?', opts: ['ebx', 'esp', 'eax', 'the stack top'], a: 2 }),

    /* ---------- Binary & Hex ---------- */
    L('bn1', 'binary', 1, 'Bits and place values', 'Binary uses only 0 and 1. Each 0 or 1 is a bit. Reading from the right, the places are worth 1, 2, 4, 8, 16 and so on: each one doubles. Add up the places that hold a 1.', { k: 'predict', q: 'What is this binary number in decimal?', code: '1011', ans: ['11'], hint: '8 + 0 + 2 + 1' }),
    L('bn2', 'binary', 1, 'Counting in binary', 'Counting in binary works like a car\'s mileage counter with only 0 and 1. When a place passes 1, it goes back to 0 and carries 1 to the left.', { k: 'blank', code: '0001 = 1\n0010 = 2\n0011 = 3\n___ = 4', ans: [['0100', '100']], hint: '4 is the third place from the right.' }),
    L('bn3', 'binary', 1, 'Bytes', '8 bits make a byte. Each extra bit doubles the number of patterns, so 8 bits give 2 × 2 × 2 × 2 × 2 × 2 × 2 × 2 patterns: 0 up to 255.', { k: 'choice', q: 'How many different values can one byte hold?', opts: ['8', '255', '256', '1024'], a: 2 }),
    L('bn4', 'binary', 2, 'Decimal to binary', 'To turn a number into binary, take the biggest place value that fits (8, 4, 2, 1), write 1 there, take it away, and repeat. 13 = 8 + 4 + 1.', { k: 'predict', q: 'Write 13 in binary, with 4 bits.', code: '13 = 8 + 4 + 1', ans: ['1101'], hint: '8 yes, 4 yes, 2 no, 1 yes.' }),
    L('bn5', 'binary', 2, 'Hexadecimal', 'Hex counts in 16s: 0 to 9, then A=10, B=11, C=12, D=13, E=14, F=15. One hex digit is exactly 4 bits, so hex is a short way to write binary. 0x marks a hex number.', { k: 'predict', q: 'What is 0x2F in decimal?', code: '0x2F', ans: ['47'], hint: '2 × 16 + 15' }),
    L('bn6', 'binary', 2, 'Adding in binary', 'Add from the right like normal sums. 1 + 1 = 10 in binary: write 0 and carry 1.', { k: 'predict', q: 'What is the sum, in binary (4 bits)?', code: '  0110\n+ 0011', ans: ['1001'], hint: '6 + 3 = 9' }),
    L('bn7', 'binary', 2, 'Find the mistake', 'One of these conversions is wrong. Check each line by adding the place values 8, 4, 2, 1.', { k: 'fix', code: '5 = 0101\n6 = 0110\n7 = 0110\n8 = 1000', line: 3, ans: ['7 = 0111'], hint: '7 = 4 + 2 + 1' }),
    L('bn8', 'binary', 3, 'AND, OR and XOR', 'These work bit by bit. AND gives 1 when both bits are 1. OR gives 1 when either is 1. XOR gives 1 when the bits differ. Programs use AND with a "mask" to keep only some bits.', { k: 'predict', q: 'What is 1100 XOR 1010?', code: '    1100\nXOR 1010', ans: ['0110', '110'], hint: '1 where the bits differ.' }),
    L('bn9', 'binary', 3, 'Masks', '0x0F is 00001111. x AND 0x0F keeps the low 4 bits of x and clears the top 4, because anything AND 0 is 0.', { k: 'choice', q: 'Which operation keeps only the low 4 bits of a byte x?', opts: ['x AND 0x0F', 'x OR 0x0F', 'x XOR 0xFF', 'x << 4'], a: 0 }),
    L('bn10', 'binary', 3, 'Shifts', 'x << 1 moves every bit one place left, which doubles x. x >> 1 moves them right, which halves it and drops any remainder.', { k: 'predict', q: 'What number is in x?', code: 'x = 3 << 2', ans: ['12'], hint: '3 doubled twice.' }),
    L('bn11', 'binary', 3, 'Negative numbers', 'Computers store negative whole numbers in "two\'s complement": flip every bit, then add 1. In 8 bits, 1 is 00000001, so -1 is 11111110 + 1 = 11111111.', { k: 'choice', q: 'In 8-bit two\'s complement, what is 11111111?', opts: ['255', '-1', '-127', '0'], a: 1 }),
    L('bn12', 'binary', 3, 'Text is numbers', 'Letters are stored as numbers. In ASCII, A is 65 (01000001), B is 66, C is 67 and so on.', { k: 'predict', q: 'Which letter is 01000010 in ASCII?', code: '01000010', ans: ['B'], hint: '64 + 2 = 66' }),

    /* ---------- Scheme ---------- */
    L('scheme1', 'scheme', 1, 'The function comes first', 'Scheme is a Lisp: you call a function by putting its name first, then the arguments in brackets. (display (+ 2 3)) works out 2 + 3 and prints it.', { k: 'predict', q: 'What does this print?', code: '(display (+ 2 3))', ans: ['5'], hint: 'It is just 2 + 3.' }),
    L('scheme2', 'scheme', 2, 'Lists are code', 'A quoted list is data. car gives the first item, cdr gives the rest, cons puts one back on the front.', { k: 'predict', q: 'What does this print?', code: "(display (car '(a b c)))", ans: ['a'], hint: 'car means first.' }),
    L('scheme3', 'scheme', 3, 'Recursion instead of loops', 'Scheme has no for loop in its core. A function calls itself on a smaller piece of the problem until nothing is left.', { k: 'choice', q: 'How does Scheme usually repeat work?', opts: ['With a for loop', 'A function calls itself on a smaller problem', 'With goto', 'With while'], a: 1 }),

    /* ---------- Prolog ---------- */
    L('prolog1', 'prolog', 1, 'Facts', 'Prolog starts with facts. parent(tom, bob). means tom is the parent of bob. The line itself is true, so the program says so.', { k: 'choice', q: 'In parent(tom, bob). who is the parent?', opts: ['bob', 'tom', 'both', 'neither'], a: 1 }),
    L('prolog2', 'prolog', 2, 'Asking questions', 'You ask the engine to fill in a variable. A name starting with a capital letter is a variable; lowercase names are fixed atoms.', { k: 'choice', q: 'What does ?- parent(tom, X). ask for?', opts: ['Every X that tom is a parent of', 'Whether tom exists', 'The parent of X', 'Nothing, it is a comment'], a: 0 }),
    L('prolog3', 'prolog', 3, 'Rules', 'A rule is a head, then :- (which means if), then the conditions. grandparent(X, Z) :- parent(X, Y), parent(Y, Z). says: X is a grandparent of Z if X is a parent of Y and Y is a parent of Z.', { k: 'choice', q: 'What does :- mean in a rule?', opts: ['if', 'equals', 'the result is', 'a comment'], a: 0 }),

    /* ---------- Forth ---------- */
    L('forth1', 'forth', 1, 'The stack', 'Forth words act on a stack. 2 3 + pushes 2, pushes 3, then + takes both and pushes 5. The dot prints and removes the top value.', { k: 'predict', q: 'What does this print?', code: '2 3 + .', ans: ['5'], hint: 'Add the two numbers on top.' }),
    L('forth2', 'forth', 2, 'Order matters', 'In Forth the order you push decides the sum: 10 3 - is 10 minus 3, while 3 10 - is 3 minus 10.', { k: 'predict', q: 'What does this print?', code: '10 3 - .', ans: ['7'], hint: 'The second value is taken from the first.' }),
    L('forth3', 'forth', 3, 'Defining your own words', 'A colon starts a new word and a semicolon ends it. : double 2 * ; makes double, and then 5 double . prints 10.', { k: 'predict', q: 'What does this print?', code: ': double 2 * ;\n5 double .', ans: ['10'], hint: 'double multiplies by 2.' }),

    /* ---------- BASIC ---------- */
    L('basic1', 'basic', 1, 'PRINT', 'BASIC prints with PRINT. Text goes in speech marks; numbers are worked out first.', { k: 'predict', q: 'What does this print?', code: 'PRINT 2 + 3', ans: ['5'], hint: 'PRINT works out the sum.' }),
    L('basic2', 'basic', 2, 'Variables', 'LET stores a value under a name. A name is a letter, sometimes with a number after it, and is not case sensitive.', { k: 'predict', q: 'What does this print?', code: 'LET A = 4\nPRINT A * 2', ans: ['8'], hint: 'A is 4, so 4 × 2.' }),
    L('basic3', 'basic', 3, 'Line numbers', 'Classic BASIC programs were written with a number at the start of every line. The numbers kept the lines in order and gave GOTO somewhere to jump to.', { k: 'choice', q: 'What did the line numbers do?', opts: ['They ordered the lines and gave GOTO a target', 'They were comments', 'They printed a number', 'They counted loops'], a: 0 }),

    /* ---------- MASM ---------- */
    L('masm1', 'masm', 1, 'mov', 'MASM is Microsoft\'s x86 assembler. mov puts a value into a register or a memory slot; the target comes first.', { k: 'choice', q: 'What does mov eax, 5 do?', opts: ['Puts 5 into eax', 'Adds 5 to eax', 'Copies eax to address 5', 'Moves the program on 5 bytes'], a: 0 }),
    L('masm2', 'masm', 2, 'Working on a register', 'Each instruction changes the register it names. add ecx, ecx doubles ecx.', { k: 'predict', q: 'What number is in ecx at the end?', code: 'mov ecx, 4\nadd ecx, ecx', ans: ['8'], hint: '4 + 4.' }),
    L('masm3', 'masm', 3, 'Segments', 'A MASM file is split into segments: .code holds the instructions, .data holds the values used, and .stack reserves stack space.', { k: 'choice', q: 'Which segment holds the instructions?', opts: ['.data', '.code', '.stack', '.model'], a: 1 }),

    /* ---------- F# ---------- */
    L('fs1', 'fsharp', 1, 'printfn', 'F# prints with printfn. The %d in the text is a place for a whole number, and the value comes after the string.', { k: 'predict', q: 'What does this print?', code: 'printfn "%d" (2 + 3)', ans: ['5'], hint: '2 + 3 goes where %d is.' }),
    L('fs2', 'fsharp', 2, 'The pipe operator', 'x |> f means "give x to f". It reads left to right, which makes long chains easy to follow.', { k: 'predict', q: 'What does this print?', code: 'let double x = x * 2\nprintfn "%d" (5 |> double)', ans: ['10'], hint: '5 is given to double.' }),
    L('fs3', 'fsharp', 3, 'Values do not change', 'let binds a name to a value and that is that; there is no reassignment. To change something you make a new value from the old one.', { k: 'choice', q: 'What is a value bound with let like?', opts: ['It is immutable', 'It can be reassigned any time', 'It is a global variable', 'It only exists inside printfn'], a: 0 }),

    /* ---------- VB.NET ---------- */
    L('vb1', 'vbnet', 1, 'Console.WriteLine', 'VB.NET prints a line with Console.WriteLine. Its words are long and readable on purpose.', { k: 'predict', q: 'What does this print?', code: 'Console.WriteLine(2 + 3)', ans: ['5'], hint: 'It works out the sum first.' }),
    L('vb2', 'vbnet', 2, 'Joining text', 'The & operator joins two pieces of text together.', { k: 'predict', q: 'What does this print?', code: 'Dim name = "Ada"\nConsole.WriteLine("Hi " & name)', ans: ['Hi Ada'], hint: 'The two strings are joined.' }),
    L('vb3', 'vbnet', 3, 'Declaring a variable', 'Dim declares a variable. Option Strict can insist on a type for everything.', { k: 'choice', q: 'Which keyword declares a variable in VB.NET?', opts: ['Dim', 'var', 'let', 'declare'], a: 0 }),

    /* ---------- Node.js ---------- */
    L('nd1', 'nodejs', 1, 'JavaScript on the computer', 'Node.js runs the same JavaScript you know from web pages, but on the computer, so it can read files and run servers.', { k: 'predict', q: 'What does this print?', code: 'console.log([1, 2, 3].map(n => n * 2).join())', ans: ['2,4,6'], hint: 'Each number is doubled, then joined with commas.' }),
    L('nd2', 'nodejs', 2, 'No page, no browser', 'In Node there is no window and no document: those belong to browsers. Instead you get process, fs and require.', { k: 'choice', q: 'Where does Node.js run JavaScript?', opts: ['On the computer, outside a browser', 'Only inside a web page', 'Inside the database', 'In the graphics card'], a: 0 }),
    L('nd3', 'nodejs', 3, 'require', 'require loads another module and gives you back what it exports. The built-in fs module is for files.', { k: 'predict', q: 'What does this print?', code: 'const fs = require("fs");\nconsole.log(typeof fs.readFileSync)', ans: ['function'], hint: 'readFileSync is a function.' }),

    /* ---------- Batch ---------- */
    L('bat1', 'batch', 1, 'echo', 'Batch files are plain text with a .bat ending that cmd.exe runs line by line. @echo off stops it printing each command before running it.', { k: 'predict', q: 'What does this print?', code: '@echo off\necho Hello', ans: ['Hello'], hint: 'echo prints what follows it.' }),
    L('bat2', 'batch', 2, 'Variables', 'set makes a variable. %NAME% puts its value into a line.', { k: 'predict', q: 'What does this print?', code: 'set X=5\necho %X%', ans: ['5'], hint: 'X holds 5.' }),
    L('bat3', 'batch', 3, 'Running it', 'Double-clicking a .bat file opens a command window and runs it. Task Scheduler and login scripts use them too.', { k: 'choice', q: 'Which ending marks a Batch script?', opts: ['.bat', '.sh', '.ps1', '.cmdlet'], a: 0 }),

    /* ---------- VBScript ---------- */
    L('vbs1', 'vbscript', 1, 'Echo', 'VBScript is the little scripting language Windows used for automation and login scripts. WScript.Echo prints a line.', { k: 'predict', q: 'What does this print?', code: 'WScript.Echo "Hi"', ans: ['Hi'], hint: 'Echo prints the text as it is.' }),
    L('vbs2', 'vbscript', 2, 'Dim', 'Variables are declared with Dim. Without Option Explicit they appear when first used, which hides typing mistakes.', { k: 'choice', q: 'Which keyword declares a variable?', opts: ['Dim', 'var', 'let', 'set'], a: 0 }),
    L('vbs3', 'vbscript', 3, 'Numbers as text and numbers', 'A mathematical expression is worked out before it is printed; text in speech marks is printed as it is.', { k: 'predict', q: 'What does this print?', code: 'WScript.Echo 2 + 3', ans: ['5'], hint: 'It adds before echoing.' }),

    /* ---------- JScript ---------- */
    L('jsc1', 'jscript', 1, 'Microsoft\'s JavaScript', 'JScript is Microsoft\'s own implementation of JavaScript, used by Windows scripting and old versions of Internet Explorer.', { k: 'predict', q: 'What does this print?', code: 'WScript.Echo(2 + 3)', ans: ['5'], hint: 'The brackets work out the sum.' }),
    L('jsc2', 'jscript', 2, 'What it is', 'The language is the same family as JavaScript: objects, functions and the same operators, with Windows objects added.', { k: 'choice', q: 'JScript is Microsoft\'s version of which language?', opts: ['JavaScript', 'Java', 'Python', 'C#'], a: 0 }),
    L('jsc3', 'jscript', 3, 'Strings', 'Strings are objects with methods, exactly as in JavaScript.', { k: 'predict', q: 'What does this print?', code: 'WScript.Echo("a".toUpperCase())', ans: ['A'], hint: 'toUpperCase makes letters capitals.' }),

    /* ---------- Perl ---------- */
    L('pl1', 'perl', 1, 'print', 'Perl prints with print. Statements end with a semicolon.', { k: 'predict', q: 'What does this print?', code: 'print 2 + 3;', ans: ['5'], hint: 'The sum is printed.' }),
    L('pl2', 'perl', 2, 'Arrays', 'An array is written with @ and holds a list. scalar @a gives how many things are in it.', { k: 'predict', q: 'What does this print?', code: 'my @a = (1, 2, 3);\nprint scalar @a;', ans: ['3'], hint: 'Count the items.' }),
    L('pl3', 'perl', 3, 'Regular expressions', 'Perl made regular expressions famous. The =~ operator matches a string against a pattern, and s/a/b/ replaces.', { k: 'choice', q: 'What is =~ used for?', opts: ['Matching a string against a pattern', 'Adding two numbers', 'Comparing file names', 'Starting a loop'], a: 0 }),

    /* ---------- awk ---------- */
    L('awk1', 'awk', 1, 'Fields', 'awk reads a file one line at a time and splits each line into fields. $1 is the first field, $2 the second.', { k: 'predict', q: 'What does this print?', code: "one two three\n$ awk '{ print $2 }'", ans: ['two'], hint: '$2 is the second word.' }),
    L('awk2', 'awk', 2, 'Records and fields', 'NR is the number of the line being read, and NF is how many fields it has. END runs once after the last line.', { k: 'choice', q: 'What is $1?', opts: ['The first field of the current line', 'The first line of the file', 'The first file name', 'The first variable'], a: 0 }),
    L('awk3', 'awk', 3, 'Counting', 'NR grows with every line, so END { print NR } prints how many lines the file had.', { k: 'predict', q: 'The file has 3 lines. What does this print?', code: "$ awk 'END { print NR }' file.txt", ans: ['3'], hint: 'NR counts lines.' }),

    /* ---------- sed ---------- */
    L('sed1', 'sed', 1, 'Substitute', 'sed\'s s/a/b/ replaces the first a on each line with b. It never changes the file unless you ask it to write.', { k: 'predict', q: 'What does this print?', code: "echo 'cat' | sed 's/c/b/'", ans: ['bat'], hint: 'The c becomes a b.' }),
    L('sed2', 'sed', 2, 'Every match', 'By default only the first match on a line is replaced. The g flag means all of them.', { k: 'choice', q: 'Which flag replaces every match on a line?', opts: ['g', 'a', 'i', 'e'], a: 0 }),
    L('sed3', 'sed', 3, 'Quiet mode', '-n turns off printing every line, so only the lines you ask for come out. /b/p means print the lines that contain b.', { k: 'predict', q: 'What does this print?', code: "printf 'a\\nb\\n' | sed -n '/b/p'", ans: ['b'], hint: 'Only the matching line is printed.' }),

    /* ---------- fish ---------- */
    L('fi1', 'fish', 1, 'set', 'fish sets variables with set instead of name=value, and puts a $ in front to use them.', { k: 'predict', q: 'What does this print?', code: 'set x 5\necho $x', ans: ['5'], hint: '$x is the value.' }),
    L('fi2', 'fish', 2, 'Sensible defaults', 'fish colours commands and suggests completions, and it does not split variables on spaces the way bash does.', { k: 'choice', q: 'How does fish set a variable?', opts: ['set name value', 'name=value', 'let name = value', 'export name'], a: 0 }),
    L('fi3', 'fish', 3, 'Loops', 'fish loops read from left to right: for i in 1 2 3, then the body, then end.', { k: 'predict', q: 'What does this print?', code: 'for i in 1 2 3\n    echo $i\nend', ans: ['1\n2\n3'], hint: 'One line per number.' }),

    /* ---------- Haskell ---------- */
    L('hs1', 'haskell', 1, 'print', 'Haskell calls a function by writing its name and then the arguments, with nothing in between. print shows a value.', { k: 'predict', q: 'What does this print?', code: 'print (2 + 3)', ans: ['5'], hint: 'The brackets are worked out first.' }),
    L('hs2', 'haskell', 2, 'map', 'map applies a function to every item of a list and gives back a new list. (* 2) is a function that doubles its argument.', { k: 'predict', q: 'What does this print?', code: 'print (map (* 2) [1, 2, 3])', ans: ['[2,4,6]'], hint: 'Every number is doubled.' }),
    L('hs3', 'haskell', 3, 'Pure functions', 'A function may only use what it is given and may not change the world. That is why the same input always gives the same output.', { k: 'choice', q: 'Can a Haskell function change a variable that lives outside it?', opts: ['No: functions are pure and values never change', 'Yes, like in Python', 'Only inside a loop', 'Only with let'], a: 0 }),

    /* ---------- Zig ---------- */
    L('zg1', 'zig', 1, 'Types on purpose', 'Zig makes you say the type: const x: u8 = 5; is an unsigned 8-bit whole number, so 0 to 255.', { k: 'choice', q: 'What is u8?', opts: ['An unsigned 8-bit whole number', 'A text of 8 letters', 'An 8-dimension array', 'A floating point number'], a: 0 }),
    L('zg2', 'zig', 2, 'Printing', 'std.debug.print takes a format string and a tuple of values: {d} means a decimal number.', { k: 'predict', q: 'What does this print?', code: 'std.debug.print("{d}\\n", .{2 + 3});', ans: ['5'], hint: '{d} is the sum.' }),
    L('zg3', 'zig', 3, 'comptime', 'comptime runs code while the program is being compiled, so the work costs nothing at run time.', { k: 'choice', q: 'What does comptime mean?', opts: ['The code runs while compiling, not at run time', 'The code runs twice', 'The code is a comment', 'The code runs in a thread'], a: 0 }),

    /* ---------- Nim ---------- */
    L('nm1', 'nim', 1, 'echo', 'Nim looks like Python but compiles to fast native code. echo prints a line.', { k: 'predict', q: 'What does this print?', code: 'echo 2 + 3', ans: ['5'], hint: 'The sum is printed.' }),
    L('nm2', 'nim', 2, 'var, let and const', 'var can change, let cannot, and const is fixed while the program is compiled.', { k: 'choice', q: 'Which of these can be changed after it is set?', opts: ['var', 'let', 'const', 'type'], a: 0 }),
    L('nm3', 'nim', 3, 'Loops and ranges', '1..3 is a range that includes both ends, and += adds to the variable on the left.', { k: 'predict', q: 'What does this print?', code: 'var s = 0\nfor i in 1..3:\n  s += i\necho s', ans: ['6'], hint: '1 + 2 + 3.' }),

    /* ---------- Common Lisp ---------- */
    L('cl1', 'commonlisp', 1, 'The first item is the function', 'Lisp puts the function name first inside brackets: (+ 2 3) is the sum. print shows the value.', { k: 'predict', q: 'What does this print?', code: '(print (+ 2 3))', ans: ['5'], hint: 'It prints the sum.' }),
    L('cl2', 'commonlisp', 2, 'Lists', 'list builds a list and car takes the first item of one.', { k: 'predict', q: 'What does this print?', code: '(print (car (list 1 2 3)))', ans: ['1'], hint: 'car means first.' }),
    L('cl3', 'commonlisp', 3, 'Macros', 'A macro rewrites code before it is run, so a program can add syntax of its own. That is why Lisp is called the programmable programming language.', { k: 'choice', q: 'What makes Common Lisp programmable?', opts: ['Macros that build new syntax', 'It has a for loop', 'It can call C', 'It has types'], a: 0 }),

    /* ---------- Clojure ---------- */
    L('cj1', 'clojure', 1, 'println', 'Clojure is a Lisp that runs on the Java virtual machine. The function comes first: (println (+ 2 3)).', { k: 'predict', q: 'What does this print?', code: '(println (+ 2 3))', ans: ['5'], hint: 'It prints the sum.' }),
    L('cj2', 'clojure', 2, 'Values do not change', 'Clojure data is immutable. A function that "adds to a list" really returns a new list, and the old one is untouched.', { k: 'choice', q: 'What does immutable mean?', opts: ['The value cannot be changed in place', 'The value is a constant number', 'The value is private', 'The value is only for reading files'], a: 0 }),
    L('cj3', 'clojure', 3, 'map and inc', 'map runs a function over a collection. inc adds 1. Lists are printed inside round brackets.', { k: 'predict', q: 'What does this print?', code: '(println (map inc [1 2 3]))', ans: ['(2 3 4)'], hint: 'Each number goes up by 1.' }),

    /* ---------- Erlang ---------- */
    L('er1', 'erlang', 1, 'io:format', 'Erlang prints with io:format. ~p shows a value and ~n ends the line.', { k: 'predict', q: 'What does this print?', code: 'io:format("~p~n", [2 + 3]).', ans: ['5'], hint: '~p is the sum.' }),
    L('er2', 'erlang', 2, 'Processes', 'An Erlang program is thousands of tiny processes that share nothing and talk by sending messages. One crashing does not hurt the rest.', { k: 'choice', q: 'Erlang is famous for…', opts: ['Millions of lightweight processes that send messages', 'Drawing graphics', 'Storing tables in memory', 'Compiling to WebAssembly'], a: 0 }),
    L('er3', 'erlang', 3, 'Matching, not assigning', 'X = 5 does not put 5 into X; it says X must match 5. Called twice with a different number, the second line fails.', { k: 'choice', q: 'What does X = 5 mean?', opts: ['X must match 5', 'X is set to 5 and can change later', 'X is compared and nothing else', 'X is a constant named 5'], a: 0 }),

    /* ---------- Elixir ---------- */
    L('ex1', 'elixir', 1, 'IO.puts', 'Elixir is a friendly language on top of Erlang\'s runtime, which is why it also handles huge numbers of processes.', { k: 'predict', q: 'What does this print?', code: 'IO.puts(2 + 3)', ans: ['5'], hint: 'It prints the sum.' }),
    L('ex2', 'elixir', 2, 'The pipe', 'The |> operator gives the value on its left to the function on its right, so code reads top to bottom.', { k: 'predict', q: 'What does this return?', code: '5 |> Kernel.+(3)', ans: ['8'], hint: 'It is 5 + 3.' }),
    L('ex3', 'elixir', 3, 'The BEAM', 'Elixir runs on the Erlang virtual machine, the BEAM, so it gets Erlang\'s fault tolerance for free.', { k: 'choice', q: 'Which runtime does Elixir use?', opts: ['The Erlang virtual machine (BEAM)', 'The Java virtual machine', 'The .NET runtime', 'The browser'], a: 0 }),

    /* ---------- OCaml ---------- */
    L('oc1', 'ocaml', 1, 'print_int', 'OCaml is a functional language with a fast compiler. print_int shows a whole number.', { k: 'predict', q: 'What does this print?', code: 'print_int (2 + 3)', ans: ['5'], hint: 'The brackets are worked out first.' }),
    L('oc2', 'ocaml', 2, 'let binds, it does not assign', 'let x = 5 ties x to 5 for good. A new let x = ... inside a function makes a different x.', { k: 'choice', q: 'What does let x = 5 do?', opts: ['Binds x to 5; x cannot be reassigned', 'Creates a mutable variable', 'Declares a global', 'Compares x with 5'], a: 0 }),
    L('oc3', 'ocaml', 3, 'Lists', 'Lists are written with square brackets and semicolons, and List.length counts them.', { k: 'predict', q: 'What does this print?', code: 'print_int (List.length [1; 2; 3])', ans: ['3'], hint: 'Three items.' }),

    /* ---------- R ---------- */
    L('rr1', 'r', 1, 'print', 'R is made for statistics, so numbers and vectors come first and print shows them.', { k: 'predict', q: 'What does this print?', code: 'print(2 + 3)', ans: ['5'], hint: 'The sum is printed.' }),
    L('rr2', 'r', 2, 'Vectors and mean', 'c() builds a vector. Almost every function in R works on a whole vector at once.', { k: 'predict', q: 'What does this print?', code: 'print(mean(c(1, 2, 3)))', ans: ['2'], hint: '(1 + 2 + 3) / 3.' }),
    L('rr3', 'r', 3, 'Tabular data', 'A data frame is a table: each column is a vector and each row an observation. read.csv loads one from a file.', { k: 'choice', q: 'What does c(1, 2, 3) make?', opts: ['A vector of three numbers', 'A data frame', 'A list of three tables', 'A function'], a: 0 }),

    /* ---------- Julia ---------- */
    L('jl1', 'julia', 1, 'println', 'Julia looks like Python but runs like C: it compiles specialised code for the types you actually use.', { k: 'predict', q: 'What does this print?', code: 'println(2 + 3)', ans: ['5'], hint: 'The sum is printed.' }),
    L('jl2', 'julia', 2, 'Ranges', '1:3 is the range 1, 2, 3, and sum adds it up.', { k: 'predict', q: 'What does this print?', code: 'println(sum(1:3))', ans: ['6'], hint: '1 + 2 + 3.' }),
    L('jl3', 'julia', 3, 'Why it is fast', 'Julia compiles a version of each function for the types it is given, so loops stop being slow.', { k: 'choice', q: 'Why is Julia fast?', opts: ['It compiles specialised code for each type', 'It skips type checks at run time only', 'It runs on the graphics card', 'It stores everything as text'], a: 0 }),

    /* ---------- Fortran ---------- */
    L('fo1', 'fortran', 1, 'print', 'Fortran was the first high-level language and still runs weather models. print *, shows values.', { k: 'predict', q: 'What does this print?', code: 'print *, 2 + 3', ans: ['5'], hint: 'The sum is printed.' }),
    L('fo2', 'fortran', 2, 'Arrays start at 1', 'That is how the maths is written, so a(1) is the first item and a(0) does not exist.', { k: 'choice', q: 'Where does an array start in Fortran?', opts: ['At 1', 'At 0', 'At -1', 'Wherever you like, it has no default'], a: 0 }),
    L('fo3', 'fortran', 3, 'do loops', 'A do loop runs a counter from the first number to the last, and end do closes it.', { k: 'predict', q: 'What does this print?', code: 'do i = 1, 3\n  print *, i\nend do', ans: ['1\n2\n3'], hint: 'One line per number.' }),

    /* ---------- COBOL ---------- */
    L('cb1', 'cobol', 1, 'DISPLAY', 'COBOL is written in divisions of very plain English. DISPLAY shows a line.', { k: 'predict', q: 'What does this show?', code: "DISPLAY 'HELLO'.", ans: ['HELLO'], hint: 'It shows the text as it is.' }),
    L('cb2', 'cobol', 2, 'Divisions', 'A COBOL program is split into divisions: IDENTIFICATION names it, DATA describes the fields and PROCEDURE holds the steps.', { k: 'choice', q: 'Which division names the program?', opts: ['IDENTIFICATION DIVISION', 'DATA DIVISION', 'PROCEDURE DIVISION', 'WORKING-STORAGE'], a: 0 }),
    L('cb3', 'cobol', 3, 'PIC clauses', 'A field is described with a PIC clause: PIC 9(3) is three digits, PIC X(10) is ten characters, PIC 9(2)V99 is a decimal amount.', { k: 'choice', q: 'What is a PIC clause for?', opts: ['Describing the shape of a field', 'Picking a file', 'Printing a picture', 'Naming the program'], a: 0 }),

    /* ---------- Pascal ---------- */
    L('pa1', 'pascal', 1, 'writeln', 'Pascal was made to teach clear structure: begin and end wrap the steps, and each statement ends with a semicolon.', { k: 'predict', q: 'What does this print?', code: 'writeln(2 + 3);', ans: ['5'], hint: 'The sum is printed.' }),
    L('pa2', 'pascal', 2, 'Assignment', 'A value is put into a variable with := which keeps assignment separate from the = comparison.', { k: 'choice', q: 'Which symbol assigns a value in Pascal?', opts: [':=', '=', '==', '->'], a: 0 }),
    L('pa3', 'pascal', 3, 'for loops', 'for i := 1 to 3 do runs the next statement three times and closes with end.', { k: 'predict', q: 'What does this print?', code: 'var i: integer;\nbegin\n  for i := 1 to 3 do writeln(i)\nend.', ans: ['1\n2\n3'], hint: 'One line per number.' }),

    /* ---------- Ada ---------- */
    L('ad1', 'ada', 1, 'Put_Line', 'Ada was made for software that must not fail, so the compiler checks types and array bounds before anything runs.', { k: 'predict', q: 'What does this print?', code: 'Put_Line("Hi");', ans: ['Hi'], hint: 'It prints the text.' }),
    L('ad2', 'ada', 2, 'Checked at compile time', 'Ada has strong types and real range checks: a value that could be out of an array\'s range is refused at compile time where possible.', { k: 'choice', q: 'What does Ada check that C does not?', opts: ['Array bounds and strong types', 'Spelling of comments', 'File permissions', 'Screen size'], a: 0 }),
    L('ad3', 'ada', 3, 'Where it flies', 'Ada runs in aircraft flight systems, trains and satellites, where a crash is not an option.', { k: 'choice', q: 'Where is Ada most used?', opts: ['Safety-critical systems like aircraft and satellites', 'Web pages', 'Phone games', 'Spreadsheets'], a: 0 }),

    /* ---------- D ---------- */
    L('d1', 'd', 1, 'writeln', 'D is C++ done differently: writeln prints a line, and slices and garbage collection make it safer to write.', { k: 'predict', q: 'What does this print?', code: 'writeln(2 + 3);', ans: ['5'], hint: 'The sum is printed.' }),
    L('d2', 'd', 2, 'import', 'Each module is loaded with import, and std.stdio holds writeln.', { k: 'choice', q: 'Which import brings writeln in?', opts: ['import std.stdio;', 'import std.print;', 'import sys;', 'import std.console;'], a: 0 }),
    L('d3', 'd', 3, 'Slices', 'An array knows its length, so a.length needs no separate variable.', { k: 'predict', q: 'What does this print?', code: 'int[] a = [1, 2, 3];\nwriteln(a.length);', ans: ['3'], hint: 'Count the items.' }),

    /* ---------- Crystal ---------- */
    L('cr1', 'crystal', 1, 'puts', 'Crystal looks like Ruby but is compiled to fast native code, with the types worked out for you.', { k: 'predict', q: 'What does this print?', code: 'puts 2 + 3', ans: ['5'], hint: 'The sum is printed.' }),
    L('cr2', 'crystal', 2, 'Ruby syntax, real speed', 'The same words as Ruby (puts, do ... end, symbols) but checked and compiled before it runs.', { k: 'choice', q: 'Crystal\'s syntax is closest to which language?', opts: ['Ruby', 'C', 'Java', 'Lisp'], a: 0 }),
    L('cr3', 'crystal', 3, 'Type checking', 'The compiler works out every type and refuses to build the program if a method cannot be found.', { k: 'choice', q: 'What does Crystal add to Ruby-like code?', opts: ['Static type checking and native compilation', 'A browser', 'Automatic tests', 'A database'], a: 0 }),

    /* ---------- Scala ---------- */
    L('sc1', 'scala', 1, 'println', 'Scala runs on the Java virtual machine and mixes objects with functional code.', { k: 'predict', q: 'What does this print?', code: 'println(2 + 3)', ans: ['5'], hint: 'The sum is printed.' }),
    L('sc2', 'scala', 2, 'val and var', 'val makes a value that cannot be changed; var makes one that can. Scala programmers reach for val first.', { k: 'choice', q: 'What does val x = 5 mean?', opts: ['An immutable value', 'A variable you can change', 'A function named x', 'A comment'], a: 0 }),
    L('sc3', 'scala', 3, 'Ranges', '1 to 3 builds a range and sum adds it up, all without a loop in sight.', { k: 'predict', q: 'What does this print?', code: 'println((1 to 3).sum)', ans: ['6'], hint: '1 + 2 + 3.' }),

    /* ---------- Dart ---------- */
    L('da1', 'dart', 1, 'print', 'Dart is the language behind Flutter apps and also runs in the browser.', { k: 'predict', q: 'What does this print?', code: 'print(2 + 3);', ans: ['5'], hint: 'The sum is printed.' }),
    L('da2', 'dart', 2, 'final', 'final values cannot be changed after they are set, and Dart\'s null safety stops you using something that might be empty.', { k: 'choice', q: 'Which keyword declares a value that cannot change?', opts: ['final', 'var', 'dynamic', 'late'], a: 0 }),
    L('da3', 'dart', 3, 'Where Dart is used', 'Flutter builds one Dart app that runs on Android, iPhone, the web and desktop.', { k: 'choice', q: 'Dart\'s main use today is…', opts: ['Flutter apps on phones and the web', 'Operating systems', 'Databases', 'Graphics drivers'], a: 0 }),

    /* ---------- WebAssembly (wat) ---------- */
    L('wa1', 'wat', 1, 'A stack machine', 'WebAssembly code pushes and pops values on a stack. i32.add pops two 32-bit whole numbers and pushes their sum.', { k: 'choice', q: 'WebAssembly is a ___ machine.', opts: ['stack', 'register', 'tape', 'graph'], a: 0 }),
    L('wa2', 'wat', 2, 'i32.add', 'Each instruction says its type: i32 means 32-bit integer, f64 a 64-bit decimal. The machine gets no type guessing.', { k: 'choice', q: 'What does i32.add do?', opts: ['Pops two 32-bit integers and pushes their sum', 'Adds 32 to the stack', 'Adds two decimals', 'Adds a memory address to itself'], a: 0 }),
    L('wa3', 'wat', 3, '.wat and .wasm', 'The same module exists twice: .wat is the text people read, and .wasm is the compact binary a browser loads.', { k: 'choice', q: 'What is the .wat file?', opts: ['The readable text form of a binary module', 'A compiled binary', 'A stylesheet', 'A test file'], a: 0 }),

    /* ---------- Brainfuck ---------- */
    L('bf1', 'bf', 1, 'Eight symbols', 'Brainfuck has a tape of cells and eight symbols. + adds 1 to the cell under the pointer, - takes 1 away, and > and < move the pointer.', { k: 'choice', q: 'What does + do in Brainfuck?', opts: ['Adds 1 to the current cell', 'Moves the pointer right', 'Prints the cell', 'Starts a loop'], a: 0 }),
    L('bf2', 'bf', 2, 'Loops that build numbers', '[...] repeats while the current cell is not zero. A common trick is to count down one cell while adding to the next: +++[>++++<-] adds 4 four times.', { k: 'predict', q: 'What is in the second cell at the end?', code: '+++[>++++<-]', ans: ['12'], hint: '3 rounds of adding 4.' }),
    L('bf3', 'bf', 3, 'Printing and reading', '. prints the current cell as a character and , reads one character into it.', { k: 'choice', q: 'What does . (a dot) do?', opts: ['Prints the current cell as a character', 'Ends the program', 'Clears the cell', 'Multiplies the cell'], a: 0 }),

    /* ---------- Ook! ---------- */
    L('ok1', 'ook', 1, 'Brainfuck for orangutans', 'Ook! is Brainfuck written as pairs of the words Ook. and Ook? so the program looks like orangutan speech.', { k: 'choice', q: 'Ook! is Brainfuck written with…', opts: ['Pairs of Ook words', 'Numbers', 'Colours', 'Only spaces'], a: 0 }),
    L('ok2', 'ook', 2, 'Every command is two words', 'Each Brainfuck symbol becomes one pair, so moving the pointer twice takes two pairs.', { k: 'predict', q: 'How many Ook. Ook? pairs move the pointer two cells right?', code: 'Ook. Ook? Ook. Ook?', ans: ['2'], hint: 'One pair per cell.' }),
    L('ok3', 'ook', 3, 'The same tape', 'Underneath, Ook! has the same tape of cells and the same eight operations as Brainfuck.', { k: 'choice', q: 'How many Brainfuck operations does one Ook! instruction use?', opts: ['One', 'Two', 'Three', 'None'], a: 0 }),

    /* ---------- Cow ---------- */
    L('cw1', 'cow', 1, 'Moo', 'Cow is a Brainfuck variant whose instructions are words made of moo: Moo, MOO and mOo.', { k: 'choice', q: 'Cow programs are made of…', opts: ['Moo words', 'Numbers', 'Colours', 'Musical notes'], a: 0 }),
    L('cw2', 'cow', 2, 'Same tape, new words', 'Cow keeps Brainfuck\'s tape and adds a few extra moos of its own, such as a way to clear a cell.', { k: 'choice', q: 'Cow is a version of which language?', opts: ['Brainfuck', 'Forth', 'Lisp', 'Befunge'], a: 0 }),
    L('cw3', 'cow', 3, 'Counting the commands', 'There are twelve different moo instructions, which is a few more than Brainfuck\'s eight.', { k: 'choice', q: 'Roughly how many Cow instructions are there?', opts: ['12', '4', '40', '2'], a: 0 }),

    /* ---------- Befunge-93 ---------- */
    L('bg1', 'befunge93', 1, 'A grid, not a list', 'A Befunge program is a grid. The instruction pointer starts at the top left and moves right, but it can be sent up, down or back.', { k: 'predict', q: 'What does this print?', code: '23+.@', ans: ['5'], hint: '2 and 3 are pushed, + adds them, . prints.' }),
    L('bg2', 'befunge93', 2, 'Ending', 'The @ instruction stops the program. Without it the pointer keeps walking the grid.', { k: 'choice', q: 'What does @ do?', opts: ['Ends the program', 'Prints a number', 'Moves the pointer', 'Starts a loop'], a: 0 }),
    L('bg3', 'befunge93', 3, 'Two dimensions', 'Arrows (< > ^ v) set the direction. The grid is 80 by 25 cells and it wraps around at the edges.', { k: 'choice', q: 'What makes Befunge different from most languages?', opts: ['The pointer can move in four directions on a 2D grid', 'It has no numbers', 'It only has one instruction', 'It needs a browser'], a: 0 }),

    /* ---------- Funge-98 ---------- */
    L('fg1', 'funge98', 1, 'Funge-98 is Befunge grown up', 'It keeps the grid and the wandering pointer but allows any number of dimensions.', { k: 'choice', q: 'Funge-98 adds what to Befunge-93?', opts: ['Any number of dimensions', 'A database', 'Floating point maths', 'A compiler'], a: 0 }),
    L('fg2', 'funge98', 2, 'Fingerprints', 'A fingerprint is an optional named set of extra instructions, so a program can say which library it wants.', { k: 'choice', q: 'What is a fingerprint?', opts: ['An optional library of extra instructions', 'A comment', 'A checksum of the program', 'A grid size'], a: 0 }),
    L('fg3', 'funge98', 3, 'Direction', 'Like Befunge, arrows change the direction of travel; the rest of the program is just what the pointer meets.', { k: 'choice', q: 'Which instruction turns the pointer to the right?', opts: ['>', '<', '^', '@'], a: 0 }),

    /* ---------- Malbolge ---------- */
    L('mb1', 'malbolge', 1, 'Made to be impossible', 'Malbolge was designed in 1998 to be the hardest programming language ever, as a joke on language design.', { k: 'choice', q: 'Malbolge was designed to be…', opts: ['Almost impossible to write programs in', 'The fastest language', 'Easy for beginners', 'A web language'], a: 0 }),
    L('mb2', 'malbolge', 2, 'Base three', 'Its values are ternary: base 3, not base 2, which is one of many reasons it feels alien.', { k: 'choice', q: 'Malbolge works on numbers in which base?', opts: ['Ternary (base 3)', 'Binary (base 2)', 'Decimal (base 10)', 'Hexadecimal (base 16)'], a: 0 }),
    L('mb3', 'malbolge', 3, 'Self-modifying code', 'Each instruction is encrypted with the one before it and the code re-encrypts itself as it runs, so reading it is not enough.', { k: 'choice', q: 'What makes Malbolge programs so hard to follow?', opts: ['The code changes itself while it runs', 'They use very long words', 'They need a keyboard', 'They are written in hex'], a: 0 }),

    /* ---------- Piet ---------- */
    L('pi1', 'piet', 1, 'Programs as paintings', 'A Piet program is an image of coloured blocks. The shape and colour of the blocks carry the instructions.', { k: 'choice', q: 'In Piet, a program is…', opts: ['An image of coloured blocks', 'A text file', 'A sound file', 'A spreadsheet'], a: 0 }),
    L('pi2', 'piet', 2, 'Hues', 'Piet uses 18 colours: 6 hues, each in 3 shades. Moving to the next hue does one operation.', { k: 'predict', q: 'How many hues make one full cycle?', code: 'Piet colour wheel', ans: ['6'], hint: 'One for each operation.' }),
    L('pi3', 'piet', 3, 'Steps', 'The pointer walks from block to block. The change in colour and lightness between two blocks is the instruction.', { k: 'choice', q: 'What does moving to a neighbouring block mean?', opts: ['It is the next instruction', 'It is a comment', 'It ends the program', 'It prints the colour'], a: 0 }),

    /* ---------- Chicken ---------- */
    L('ck1', 'chicken', 1, 'Only chicken', 'A Chicken program is one word repeated: every line is the word chicken, and nothing else.', { k: 'choice', q: 'A Chicken program is made of…', opts: ['The word chicken, one per line', 'Numbers', 'Brackets', 'Musical notes'], a: 0 }),
    L('ck2', 'chicken', 2, 'Counting the word', 'Each line holds one instruction. How many chickens are on the line decides which instruction it is.', { k: 'choice', q: 'How is an instruction chosen?', opts: ['By how many times chicken appears on the line', 'By the colour of the line', 'By the order of the file name', 'At random'], a: 0 }),
    L('ck3', 'chicken', 3, 'Why it works', 'Any other word breaks the program, which makes Chicken a good joke about how much syntax really matters.', { k: 'choice', q: 'What happens if another word appears in the file?', opts: ['The program is not valid Chicken', 'It becomes a comment', 'It prints that word', 'Nothing changes'], a: 0 }),

    /* ---------- INTERCAL ---------- */
    L('ic1', 'intercal', 1, 'The joke language', 'INTERCAL was made in 1972 as a parody of programming languages, with the oddest rules its authors could invent.', { k: 'choice', q: 'INTERCAL was made to be…', opts: ['A parody of programming languages', 'A fast compiler', 'A teaching tool', 'A spreadsheet language'], a: 0 }),
    L('ic2', 'intercal', 2, 'COME FROM', 'It invented COME FROM, the opposite of GOTO: the program jumps to a statement whenever another one runs.', { k: 'choice', q: 'Which statement did INTERCAL invent?', opts: ['COME FROM', 'GOTO', 'WHILE', 'SWITCH'], a: 0 }),
    L('ic3', 'intercal', 3, 'Politeness', 'PLEASE must appear in the right proportion of statements; too polite or not polite enough and the compiler rejects the program.', { k: 'choice', q: 'Why does INTERCAL care about PLEASE?', opts: ['Polite programs must please at the right rate or they are rejected', 'It prints the word', 'It is a comment', 'It changes the number base'], a: 0 }),

    /* ---------- Shakespeare (SPL) ---------- */
    L('sp1', 'spl', 1, 'A play', 'In the Shakespeare Programming Language a program is written as a play, with acts, scenes and characters.', { k: 'choice', q: 'What is a SPL program shaped like?', opts: ['A stage play script', 'A shopping list', 'A recipe', 'A song'], a: 0 }),
    L('sp2', 'spl', 2, 'Characters are variables', 'Each character in the play is a variable, and how much they say decides the value.', { k: 'choice', q: 'What is a character in SPL?', opts: ['A variable', 'A comment', 'A keyword', 'A number that cannot change'], a: 0 }),
    L('sp3', 'spl', 3, 'Acts and scenes', 'The acts and scenes are the labels the program jumps to, exactly like labels in assembly.', { k: 'choice', q: 'What are acts and scenes used for?', opts: ['They are the labels the program jumps to', 'They set the window size', 'They are comments', 'They choose the compiler'], a: 0 }),

    /* ---------- Chef ---------- */
    L('ch1', 'chef', 1, 'Recipes', 'A Chef program is written as a recipe: a title, ingredients with amounts, and method steps.', { k: 'choice', q: 'A Chef program looks like…', opts: ['A recipe', 'A play', 'A song', 'A shopping list'], a: 0 }),
    L('ch2', 'chef', 2, 'Ingredients are variables', 'Each ingredient is a variable, and its amount in grams is the number stored in it.', { k: 'choice', q: 'What are the ingredients for?', opts: ['They are the variables', 'They are comments', 'They are the output', 'They pick the compiler'], a: 0 }),
    L('ch3', 'chef', 3, 'Method steps', 'The method is the code: mixing, stirring and baking do the arithmetic and the printing.', { k: 'choice', q: 'What do the method steps do?', opts: ['They are the instructions', 'They print the recipe', 'They set the title', 'They count the ingredients'], a: 0 }),

    /* ---------- Whitespace ---------- */
    L('ws1', 'whitespace', 1, 'Invisible code', 'In Whitespace only spaces, tabs and newlines are read. Every other character is ignored.', { k: 'choice', q: 'Which characters matter?', opts: ['Spaces, tabs and newlines', 'Only letters', 'Only numbers', 'Only brackets'], a: 0 }),
    L('ws2', 'whitespace', 2, 'Invisible', 'A Whitespace program can be pasted into a normal source file and nobody will see it.', { k: 'predict', q: 'How many visible characters does a Whitespace program contain?', code: '   \t  \n \t \n', ans: ['0'], hint: 'Nothing you can see.' }),
    L('ws3', 'whitespace', 3, 'Hiding in plain sight', 'Because visible text is ignored, it can carry an innocent-looking comment or even a whole different program.', { k: 'choice', q: 'What happens to ordinary visible text?', opts: ['It is ignored, so it can hide secret code', 'It is printed', 'It is an error', 'It becomes a number'], a: 0 }),

    /* ---------- Unlambda ---------- */
    L('ul1', 'unlambda', 1, 'Three letters', 'Unlambda is a functional language where the work is done by s, k and i, with no lambda at all.', { k: 'choice', q: 'Which letters do the work in Unlambda?', opts: ['s, k and i', 'a, b and c', 'f, g and h', 'x, y and z'], a: 0 }),
    L('ul2', 'unlambda', 2, 'Printing', '.x prints the character x, so a program that prints letters is a row of dots.', { k: 'choice', q: 'What does .x do?', opts: ['Prints the character x', 'Multiplies by x', 'Starts a comment', 'Copies x'], a: 0 }),
    L('ul3', 'unlambda', 3, 'No variables', 'Unlambda has no variables and no functions you can name: everything is built from the three combinators and application.', { k: 'choice', q: 'Which feature is deliberately missing?', opts: ['Named variables and lambda', 'Printing', 'Function application', 'Characters'], a: 0 }),

    /* ---------- LOLCODE ---------- */
    L('lo1', 'lolcode', 1, 'HAI and KTHXBYE', 'LOLCODE is written in lolspeak. HAI starts the program, VISIBLE prints, and KTHXBYE ends it.', { k: 'predict', q: 'What does this print?', code: 'HAI 1.2\nVISIBLE "HAI WORLD"\nKTHXBYE', ans: ['HAI WORLD'], hint: 'VISIBLE prints the text.' }),
    L('lo2', 'lolcode', 2, 'Ending the program', 'The last line of a LOLCODE program is KTHXBYE, which means thanks and goodbye.', { k: 'choice', q: 'Which word ends a LOLCODE program?', opts: ['KTHXBYE', 'HAI', 'VISIBLE', 'GTFO'], a: 0 }),
    L('lo3', 'lolcode', 3, 'Variables', 'I HAS A name makes a variable and it is set with R name ITZ value.', { k: 'choice', q: 'Which keyword prints?', opts: ['VISIBLE', 'HAI', 'KTHXBYE', 'ITZ'], a: 0 }),

    /* ---------- ArnoldC ---------- */
    L('ar1', 'arnoldc', 1, 'Film quotes', 'ArnoldC uses lines from Arnold Schwarzenegger films as its keywords instead of the usual words.', { k: 'choice', q: 'Which line starts the main function?', opts: ["IT'S SHOWTIME", 'HAI', 'BEGIN', 'YOU HAVE BEEN TERMINATED'], a: 0 }),
    L('ar2', 'arnoldc', 2, 'Printing', 'TALK TO THE HAND prints a line, and the program ends with YOU HAVE BEEN TERMINATED.', { k: 'choice', q: 'What does TALK TO THE HAND do?', opts: ['Prints text', 'Ends the program', 'Starts a loop', 'Declares a variable'], a: 0 }),
    L('ar3', 'arnoldc', 3, 'Ending', 'Every ArnoldC program closes with the famous line that ends The Terminator.', { k: 'choice', q: 'Which line ends the program?', opts: ['YOU HAVE BEEN TERMINATED', 'KTHXBYE', 'END', 'BYE'], a: 0 }),

    /* ---------- Rockstar ---------- */
    L('rs1', 'rockstar', 1, 'Lyrics that run', 'A Rockstar program is written so that it reads like the lyrics of a rock song, but it still runs.', { k: 'predict', q: 'What does this print?', code: 'Say "Hello"', ans: ['Hello'], hint: 'Say prints the text.' }),
    L('rs2', 'rockstar', 2, 'Say it', 'Say and Print both print, and numbers can be written as words.', { k: 'choice', q: 'Which keyword prints in Rockstar?', opts: ['Say', 'Speak', 'Show', 'Println'], a: 0 }),
    L('rs3', 'rockstar', 3, 'Poetic numbers', 'Numbers can be written as poetry: "my dreams were ice" counts as zero, and the words are counted for the rest.', { k: 'choice', q: 'What does Rockstar code look like?', opts: ['Song lyrics', 'A recipe', 'A play', 'A legal contract'], a: 0 }),

    /* ---------- Emojicode ---------- */
    L('em1', 'emojicode', 1, 'Emoji as words', 'In Emojicode the emoji are not decoration: they are the keywords that make the program run.', { k: 'choice', q: 'What are the emoji in an Emojicode program?', opts: ['The keywords and names', 'Comments', 'Just decoration', 'String contents only'], a: 0 }),
    L('em2', 'emojicode', 2, 'A whole language', 'It is object-oriented, with types and methods, written almost entirely in emoji.', { k: 'choice', q: 'Emojicode is…', opts: ['An object-oriented language written with emoji', 'A picture format', 'A chat protocol', 'A font'], a: 0 }),
    L('em3', 'emojicode', 3, 'Why it exists', 'It was made to see whether a language written in pictures could still be a real, usable language.', { k: 'choice', q: 'Emojicode programs use emoji to…', opts: ['Write the whole program, not just text strings', 'Draw the window', 'Choose a colour theme', 'Store passwords'], a: 0 }),

    /* ---------- FALSE ---------- */
    L('fa1', 'false', 1, 'Stack and single characters', 'FALSE is a stack language where every instruction is one character, and its only values are 0 (false) and 1 (true).', { k: 'choice', q: 'FALSE is a ___ language.', opts: ['stack-based', 'picture-based', 'music-based', 'spreadsheet'], a: 0 }),
    L('fa2', 'false', 2, 'One character, one instruction', 'Because each instruction is a single character, a short FALSE program looks like line noise.', { k: 'choice', q: 'How long is a FALSE instruction?', opts: ['One character', 'Two characters', 'One word', 'A whole line'], a: 0 }),
    L('fa3', 'false', 3, 'Two values', 'A stack item is either true or false, and the operators work on those two values.', { k: 'choice', q: 'How many values does FALSE have?', opts: ['Two: 0 and 1', 'One', 'Ten', 'As many as memory allows'], a: 0 }),

    /* ---------- Thue ---------- */
    L('th1', 'thue', 1, 'Rules, not steps', 'A Thue program is a list of rules that replace one piece of text with another. There is no order of steps at all.', { k: 'choice', q: 'A Thue program is a set of…', opts: ['rewrite rules on text', 'numbered lines', 'stack operations', 'musical notes'], a: 0 }),
    L('th2', 'thue', 2, 'Any rule that fits', 'When several rules match, the choice is random, so the same program can take different paths.', { k: 'choice', q: 'How is the next rule chosen?', opts: ['At random among the rules that match', 'Always the first one', 'The longest one', 'By line number'], a: 0 }),
    L('th3', 'thue', 3, 'It stops when nothing fits', 'The program ends when no rule matches any part of the text, and the text left is the result.', { k: 'choice', q: 'When does a Thue program stop?', opts: ['When no rule matches any more', 'After ten steps', 'When it reaches the last line', 'When you press Stop'], a: 0 }),

    /* ---------- Underload ---------- */
    L('un1', 'underload', 1, 'Six symbols', 'Underload is a tiny stack language: a whole program is built from six characters such as ~ : ! * ( ).', { k: 'choice', q: 'Underload is built from how many symbols?', opts: ['Six', 'Two', 'Sixteen', 'As many as you like'], a: 0 }),
    L('un2', 'underload', 2, 'Strings on a stack', 'The program works on string fragments kept on a stack, so even the code itself can be moved around.', { k: 'choice', q: 'What does Underload keep on its stack?', opts: ['String fragments', 'Pictures', 'Files', 'Only numbers'], a: 0 }),
    L('un3', 'underload', 3, 'Grouping', 'Round brackets gather characters into one string item, ready to be used as a unit.', { k: 'choice', q: 'What do round brackets do?', opts: ['Group characters into one string', 'Start a comment', 'Print a value', 'Multiply two numbers'], a: 0 }),

    /* ---------- Deadfish ---------- */
    L('df1', 'deadfish', 1, 'Four commands', 'Deadfish has four commands: i adds 1, d takes 1 away, s squares the counter, and o prints it.', { k: 'predict', q: 'What does this print?', code: 'iiiso', ans: ['9'], hint: '3, squared.' }),
    L('df2', 'deadfish', 2, 'Counting commands', 'There are no loops and no variables beyond the single counter, which is why the whole language fits on one line.', { k: 'choice', q: 'How many commands does Deadfish have?', opts: ['4', '8', '2', '12'], a: 0 }),
    L('df3', 'deadfish', 3, 'The counter', 'Everything acts on one number. i and d move it by one and s multiplies it by itself.', { k: 'choice', q: 'What do i and d do?', opts: ['Add 1 and take 1 from the counter', 'Print and read', 'Square and halve', 'Start and end a loop'], a: 0 }),

    /* ---------- Slashes ---------- */
    L('sl1', 'slashes', 1, 'All about slashes', 'Slashes (often written ///) is a language of string substitution: the program replaces patterns in its own text.', { k: 'choice', q: 'Slashes programs are…', opts: ['String substitutions', 'Maths formulas', 'Pictures', 'Music'], a: 0 }),
    L('sl2', 'slashes', 2, 'The special character', 'A slash marks a substitution, so to print a slash you have to escape it with a backslash.', { k: 'choice', q: 'Which character must be escaped to print it?', opts: ['/', 'a', '1', 'space'], a: 0 }),
    L('sl3', 'slashes', 3, 'The output', 'Rules run one after another until no pattern matches, and whatever text is left is the output.', { k: 'choice', q: 'What is the output of a Slashes program?', opts: ['The text left after all substitutions', 'The list of rules', 'The last rule only', 'Nothing, it only proves things'], a: 0 }),

    /* ---------- Brain-Flak ---------- */
    L('bk1', 'brainflak', 1, 'Only brackets', 'Brain-Flak programs contain nothing but brackets, and each pair means a different operation.', { k: 'choice', q: 'Brain-Flak programs contain only…', opts: ['brackets', 'letters', 'numbers', 'spaces'], a: 0 }),
    L('bk2', 'brainflak', 2, 'Two kinds', 'There are two pairs: round brackets and angle brackets. Each pair works on its own stack.', { k: 'predict', q: 'How many different bracket pairs does Brain-Flak use?', code: '() <>', ans: ['2'], hint: 'Round and angle.' }),
    L('bk3', 'brainflak', 3, 'Two stacks', 'Brain-Flak keeps two stacks and can move values between them, which is how it does arithmetic.', { k: 'choice', q: 'Where does Brain-Flak keep its values?', opts: ['On two stacks', 'In one variable', 'In a file', 'In the brackets themselves'], a: 0 }),

    /* ---------- HQ9+ ---------- */
    L('hq1', 'hq9', 1, 'H', 'HQ9+ has four commands: H prints Hello, world!, Q prints the program itself, 9 sings 99 bottles, and + adds 1 to a counter.', { k: 'predict', q: 'What does this print?', code: 'H', ans: ['Hello, world!'], hint: 'H is Hello, world!.' }),
    L('hq2', 'hq9', 2, 'Q', 'Q prints the program\'s own source code, which makes writing a program that prints itself trivial.', { k: 'choice', q: 'What does Q do?', opts: ['Prints the program\'s own source', 'Quits', 'Sings 99 bottles', 'Adds 1'], a: 0 }),
    L('hq3', 'hq9', 3, 'The plus', 'The + simply adds 1 to a counter that nothing else ever reads.', { k: 'choice', q: 'What does + do?', opts: ['Adds 1 to a counter nobody uses', 'Prints a plus sign', 'Adds two numbers', 'Ends the program'], a: 0 }),

    /* ---------- FRACTRAN ---------- */
    L('fr1', 'fractran', 1, 'A list of fractions', 'A FRACTRAN program is just a list of fractions, and running it means multiplying a number by them.', { k: 'choice', q: 'A FRACTRAN program is a list of…', opts: ['fractions', 'lines', 'brackets', 'words'], a: 0 }),
    L('fr2', 'fractran', 2, 'One step', 'Each step looks for the first fraction that turns the current number into a whole number, and multiplies by it.', { k: 'choice', q: 'How does FRACTRAN take a step?', opts: ['It multiplies by the first fraction that gives a whole number', 'It adds the fractions', 'It picks a random fraction', 'It prints the fractions'], a: 0 }),
    L('fr3', 'fractran', 3, 'Number as state', 'The whole state of the program is one number; the fractions are the program, and the number is the memory.', { k: 'choice', q: 'What is the program\'s state?', opts: ['One whole number', 'A list of strings', 'A picture', 'A stack of brackets'], a: 0 }),

    /* ---------- BCT ---------- */
    L('bc1', 'bct', 1, 'Binary only', 'BCT (binary combinatory logic) is written entirely in 0s and 1s, with no other characters at all.', { k: 'choice', q: 'BCT programs are written in…', opts: ['0s and 1s', 'letters', 'brackets', 'fractions'], a: 0 }),
    L('bc2', 'bct', 2, 'Two combinators', 'It is built from the two combinators s and k, each written as a short string of bits.', { k: 'choice', q: 'Which combinators does BCT use?', opts: ['s and k', 'a and b', 'i and o', 'add and sub'], a: 0 }),
    L('bc3', 'bct', 3, 'Reduction', 'Running the program means reducing the expression step by step until no rule applies.', { k: 'choice', q: 'What does a BCT program do?', opts: ['Reduces the combinator expression step by step', 'Prints 1s and 0s', 'Draws a binary tree', 'Multiplies numbers'], a: 0 }),

    /* ---------- Whenever ---------- */
    L('wh1', 'whenever', 1, 'No order', 'Whenever has no rule about which statement runs next: any statement may be chosen at any time.', { k: 'choice', q: 'Whenever programs run statements…', opts: ['In no set order', 'Top to bottom', 'Backwards', 'Alphabetically'], a: 0 }),
    L('wh2', 'whenever', 2, 'Why it is strange', 'Because the order is free, a correct program must work whichever way the statements happen to run.', { k: 'choice', q: 'What makes Whenever unpredictable?', opts: ['Any statement may run next', 'It uses random numbers', 'It reads the clock', 'It needs the internet'], a: 0 }),
    L('wh3', 'whenever', 3, 'A joke with a point', 'It is a joke about concurrency: programs that really do run in a random order are exactly why locking and threads are hard.', { k: 'choice', q: 'Whenever is best described as…', opts: ['A joke language about concurrency and order', 'A fast compiler', 'A database language', 'A drawing language'], a: 0 }),

    /* ---------- Hexagony ---------- */
    L('hx1', 'hexagony', 1, 'A hexagon', 'A Hexagony program is laid out as a hexagon, and the instruction pointer walks it in six directions.', { k: 'choice', q: 'A Hexagony program is shaped like…', opts: ['a hexagon', 'a square', 'a circle', 'a line'], a: 0 }),
    L('hx2', 'hexagony', 2, 'Six ways', 'From each cell the pointer may go in any of six directions, so the shape of the program is the flow of control.', { k: 'predict', q: 'How many directions can the pointer take?', code: 'Hexagony grid', ans: ['6'], hint: 'Six sides.' }),
    L('hx3', 'hexagony', 3, 'Edges', 'At an edge the pointer wraps around to the other side, so a small hexagon still has plenty of room.', { k: 'choice', q: 'What happens at an edge?', opts: ['The pointer wraps to the other side', 'The program crashes', 'It prints the edge', 'It stops'], a: 0 }),

    /* ---------- Velato ---------- */
    L('ve1', 'velato', 1, 'Music as code', 'A Velato program is a MIDI file: the notes of a tune are what the computer runs.', { k: 'choice', q: 'Velato programs are…', opts: ['MIDI music files', 'text files', 'pictures', 'spreadsheets'], a: 0 }),
    L('ve2', 'velato', 2, 'Notes are instructions', 'Pitch and timing of each note stand for commands, so the music has to be written carefully to run.', { k: 'choice', q: 'What are the instructions in Velato?', opts: ['The notes', 'The file name', 'The volume only', 'The album art'], a: 0 }),
    L('ve3', 'velato', 3, 'Two arts at once', 'It was made so a program could also be a piece of music you might actually listen to.', { k: 'choice', q: 'Why was Velato made?', opts: ['To make programs that are also music', 'To hide malware in songs', 'To compress audio', 'To teach chords'], a: 0 }),
  ];
  const POINTS = [0, 10, 15, 20];

  /* ----- the course map: every language is a list of units, from first steps to expert. Each unit lists the topics it covers
     (the AI can teach and quiz any of them) and the hand-written lessons in it, in order. [title, 'topic; topic', 'lesson ids'] ----- */
  const U = (lang, list) => list.map((u, i) => ({ id: lang + '-u' + (i + 1), lang, n: i + 1, t: u[0], topics: u[1].split(/;\s*/).filter(Boolean), ls: (u[2] || '').split(/\s+/).filter(Boolean) }));
  const UNITS = {
    python: U('python', [
      ['First steps', 'print(); comments; variables; numbers and maths; text (strings); turning text into numbers; input()', 'py1 py2 py3 py13 py14 py15 py16 pyP1'],
      ['Strings', 'indexing; slicing; string methods; f-strings; split and join; escape characters; the in keyword', 'py17 py18 py19 py20 py21 py22'],
      ['Decisions', 'if, elif and else; comparisons; True and False; and, or, not; truthy and falsy; match and case', 'py23 py24 py25 py26 py27 pyP2'],
      ['Loops', 'for loops; range(); while loops; break and continue; enumerate; zip; nested loops', 'py4 py28 py29 py30 py31 py32 pyP3'],
      ['Lists and tuples', 'lists; adding and removing items; sorting; copying lists; tuples; unpacking', 'py33 py34 py35 py36 py37 py38 pyP4'],
      ['Dictionaries and sets', 'dictionaries; get(); looping over items; sets; set maths; dictionary comprehensions', 'py8 py39 py40 py41 py42 py43 pyP5'],
      ['Functions', 'def and return; parameters and arguments; default values; keyword arguments; *args and **kwargs; scope; lambda; recursion', 'py5 py7 py44 py10 py45 py46 py47 py48 pyP6'],
      ['Errors and files', 'try and except; else and finally; raising errors; common error types; reading and writing files; JSON', 'py12 py49 py50 py51 py52 py53'],
      ['Classes', 'classes and objects; __init__ and self; methods; class attributes; inheritance and super(); dunder methods; dataclasses', 'py11 py54 py55 py56 py57 pyP7'],
      ['Pro Python', 'list comprehensions; generators; decorators; modules and imports; collections; type hints; pip and virtual environments; any and all; testing with pytest', 'py6 py9 py58 py59 py60 py61 py62 py63 pyP8'],
    ]),
    javascript: U('javascript', [
      ['First steps', 'console.log; comments; let and const; numbers and maths; strings; typeof; template strings', 'js1 js2 js3 js13 js14 js15 jsP1'],
      ['Strings', 'string methods; slice; split; includes; trim and case; escape characters', 'js16 js17 js18 js19'],
      ['Decisions', 'if and else; === and ==; truthy and falsy; &&, || and ??; the ? : operator; switch', 'js20 js21 js22 js23 js24 jsP2'],
      ['Loops', 'for loops; while and do...while; for...of; for...in; break and continue', 'js4 js25 js26 js27 jsP3'],
      ['Arrays', 'arrays; push and pop; map; filter; reduce; find; sort; splice; spread', 'js5 js6 js8 js12 js28 js29 js30 js31 jsP4'],
      ['Objects', 'objects; properties; destructuring; Object.entries; JSON; optional chaining', 'js7 js32 js33 js34 js35'],
      ['Functions', 'function declarations; arrow functions; default parameters; rest parameters; closures; callbacks; hoisting', 'js10 js36 js37 js38 js39 jsP5'],
      ['Classes and modules', 'classes; constructors; methods; getters and setters; static; inheritance; import and export', 'js11 js40 js41 js42'],
      ['Async', 'callbacks; promises; async and await; Promise.all; error handling; the event loop', 'js9 js43 js44 js45 js46'],
      ['The browser and beyond', 'the DOM; querySelector; events; fetch; Map and Set; regular expressions; localStorage', 'js47 js48 js49 js50 js51 js52 jsP6'],
    ]),
    html: U('html', [
      ['HTML basics', 'page structure; headings and paragraphs; links; images; lists; alt text', 'h10 h1 h2 h11 h12 h3 hP1'],
      ['Structure and meaning', 'semantic tags; header, main and footer; tables; div and span', 'h14 h15 h13'],
      ['Forms', 'forms; inputs; labels; drop-downs; required fields; buttons', 'h6 h16 h17 h18'],
      ['CSS basics', 'CSS rules; colours; classes and ids; fonts; units; which rule wins', 'h4 h19 h21 h20 h8'],
      ['The box model', 'padding and margin; borders; box-sizing; display', 'h22 h24 h23'],
      ['Layout', 'flexbox; grid; position', 'h5 h25 h7 h26 hP2'],
      ['Responsive design', 'media queries; the viewport tag; relative units', 'h9 h27'],
      ['Polish', ':hover and states; transitions; CSS variables; animations; accessibility', 'h28 h30 h29 h31 hP3'],
    ]),
    scratch: U('scratch', [
      ['Blocks and hats', 'scripts and hats; when flag clicked; when key pressed; say; order of blocks', 'scr1 scr2'],
      ['Moving and drawing', 'move and turn; the pen; repeat; drawing shapes', 'scr3'],
      ['Forever and keys', 'forever; keys; several scripts at once; stopping', 'scr4'],
    ]),
    sql: U('sql', [
      ['Reading data', 'SELECT; FROM; WHERE; ORDER BY; LIMIT; DISTINCT', 's1 s2 s5'],
      ['Summing up', 'COUNT, SUM and AVG; GROUP BY; HAVING; NULL', 's3 s4 s9'],
      ['Joining tables', 'primary and foreign keys; INNER JOIN; LEFT JOIN; aliases', 's6'],
      ['Changing data', 'INSERT; UPDATE; DELETE; transactions', ''],
      ['Designing tables', 'CREATE TABLE; data types; constraints; indexes; normalisation', ''],
      ['Advanced and security', 'subqueries; window functions; CTEs with WITH; SQL injection; parameterised queries', 's7 s8'],
    ]),
    bash: U('bash', [
      ['Getting around', 'ls, cd and pwd; files and folders; cp, mv and rm; cat and less; permissions with chmod', 'b1'],
      ['Scripts and variables', 'variables; quotes; echo; script arguments like $1; read', 'b2'],
      ['Decisions and loops', 'if and test; for loops; while loops; case', 'b3 b4'],
      ['Text power tools', 'pipes; grep; sed; awk; sort and uniq; redirection with > and >>', 'b5'],
      ['Pro scripting', 'arithmetic; functions; exit codes; set -e; cron jobs', 'b6'],
    ]),
    powershell: U('powershell', [
      ['Cmdlets', 'Verb-Noun names; Get-Help; Get-ChildItem; Set-Location; aliases', 'ps1'],
      ['Variables and types', 'variables; strings; arrays; hashtables', 'ps2'],
      ['The pipeline', 'the pipeline; Where-Object; ForEach-Object; Select-Object; Sort-Object', 'ps3 ps4'],
      ['Scripts', 'if and comparison operators; loops; functions; parameters; execution policy', 'ps5'],
      ['Admin and security', 'Get-FileHash; services and processes; event logs; remoting; try and catch', 'ps6'],
    ]),
    c: U('c', [
      ['First steps', 'main; printf; variables and types; maths; comments; format codes', 'c1 c2 c7 c8 c9 c10 cP1'],
      ['Control flow', 'if and else; switch; for, while and do loops', 'c11 c12 c13 c14 c16 c15'],
      ['Functions', 'functions; prototypes; copies of arguments; static; recursion', 'c17 c18 c19 c20 c21 cP2'],
      ['Arrays and strings', 'arrays; strings and the \\0 byte; string functions; off-by-one bugs', 'c3 c6 c22 c23 c24 c25 c26 c27'],
      ['Pointers and memory', 'pointers; & and *; malloc and free; pointer maths; use after free', 'c4 c28 c29 c30 c31 c32 c33'],
      ['Structs and files', 'struct; enum; typedef; reading and writing files; header files', 'c34 c35 c36 c37 c38 c39 cP3'],
      ['Security', 'buffer overflows; safe input; format string bugs; undefined behaviour', 'c5 c40 c41 c42 c43 cP4'],
    ]),
    cpp: U('cpp', [
      ['First steps', 'cout and cin; variables; maths; std::string; auto; namespaces', 'cp1 cp2 cp3 cp8 cp9 cp10 cp11 cp12'],
      ['Functions and references', 'functions; references; const; overloading; default arguments', 'cp4 cp13 cp14 cp15 cp16'],
      ['The standard library', 'vector; map; set; algorithms; range-based for; lambdas', 'cp5 cp6 cp17 cp18 cp19 cp20 cp21 cpP1'],
      ['Classes', 'classes; constructors and destructors; inheritance; virtual functions; operator overloading', 'cp22 cp23 cp24 cp25 cp26 cp27 cpP2'],
      ['Modern C++', 'smart pointers; RAII; move semantics; templates; lambdas', 'cp7 cp28 cp29 cp30 cp31 cp32 cp33 cpP3'],
      ['Errors and checking', 'exceptions; bounds checking; avoiding undefined behaviour', 'cp34 cp35 cp36'],
    ]),
    asm: U('asm', [
      ['Registers and moves', 'registers; mov; add and sub; inc and dec', 'as1 as2 as3'],
      ['Logic and flags', 'xor, and, or; cmp; flags; jumps', 'as4'],
      ['Loops and the stack', 'loops; push and pop; call and ret', 'as5 as6'],
      ['Functions and reversing', 'calling conventions; return values; reading disassembly', 'as7'],
    ]),
    java: U('java', [
      ['First steps', 'main; System.out.println; variables and types; maths', 'j1 j2'],
      ['Strings and decisions', 'strings; equals; if and switch; loops', 'j3'],
      ['Collections', 'arrays; ArrayList; HashMap; references', 'j4 j5'],
      ['Classes', 'classes; constructors; final; inheritance; interfaces', 'j6'],
      ['Pro Java', 'exceptions; generics; streams; packages', ''],
    ]),
    csharp: U('csharp', [
      ['First steps', 'Console.WriteLine; variables; string interpolation; maths', 'cs1 cs2'],
      ['Collections and LINQ', 'List; Dictionary; LINQ; foreach', 'cs3 cs4'],
      ['Classes', 'classes; properties; interfaces; inheritance', ''],
      ['Async and more', 'async and await; exceptions; null safety; records', 'cs5'],
    ]),
    go: U('go', [
      ['First steps', 'package main; fmt.Println; := and var; maths', 'g1 g2'],
      ['Data', 'slices; maps; structs; range', 'g3 g4'],
      ['Functions and errors', 'functions; multiple return values; errors; defer', 'g6'],
      ['Concurrency', 'goroutines; channels; select; sync.WaitGroup', 'g5'],
    ]),
    rust: U('rust', [
      ['First steps', 'println!; let and mut; types; functions', 'r1 r2'],
      ['Ownership', 'ownership; borrowing; references; slices', 'r4'],
      ['Data and iterators', 'structs; enums; Vec; iterators', 'r3'],
      ['Errors and matching', 'match; Option; Result; the ? operator', 'r5 r6'],
    ]),
    typescript: U('typescript', [
      ['Types', 'type annotations; basic types; arrays; any and unknown', 'ts1'],
      ['Shapes', 'interfaces; type aliases; union types; optional properties', 'ts2'],
      ['Advanced types', 'generics; utility types; narrowing; enums', 'ts3'],
    ]),
    kotlin: U('kotlin', [
      ['First steps', 'fun main; println; val and var; string templates', 'k1 k2 k3'],
      ['Safety and functions', 'null safety; functions; when; ranges', 'k4'],
      ['Collections and classes', 'lists and maps; lambdas; data classes; classes and objects', 'k5 k6'],
    ]),
    swift: U('swift', [
      ['First steps', 'let and var; print; types; string interpolation', 'sw1 sw2 sw3'],
      ['Optionals', 'optionals; if let; guard; the ?? operator', 'sw4 sw5'],
      ['Types', 'structs; classes; enums; protocols', 'sw6'],
    ]),
    php: U('php', [
      ['First steps', 'echo; variables; strings; quotes', 'ph1 ph2 ph3'],
      ['Logic', 'if and comparison; loops; arrays; functions', 'ph4 ph5'],
      ['Web and security', 'forms and $_POST; escaping output; prepared statements; sessions', 'ph6'],
    ]),
    ruby: U('ruby', [
      ['First steps', 'puts and print; variables; strings and interpolation; numbers', 'rb1 rb2'],
      ['Collections', 'arrays; map and each; hashes; symbols', 'rb3 rb5'],
      ['Methods and blocks', 'methods; blocks and yield; classes; modules', 'rb4 rb6'],
    ]),
    lua: U('lua', [
      ['First steps', 'print; joining text; comments; local variables', 'lu1 lu2'],
      ['Tables and logic', 'tables; length with #; if and end; what counts as true; not equal (~=)', 'lu3 lu4 lu5 lu6'],
      ['Functions and more', 'functions; closures; metatables; modules', ''],
    ]),
    holyc: U('holyc', [
      ['First steps', 'string statements; types; printing values', 'hc1 hc2 hc3'],
      ['HolyC quirks', 'no int; calls without brackets; default arguments; range checks', 'hc4 hc5 hc6'],
      ['TempleOS', 'switch ranges; ring 0; classes; the JIT compiler', 'hc7 hc8'],
    ]),
    binary: U('binary', [
      ['Counting in binary', 'bits and place values; counting; bytes', 'bn1 bn2 bn3'],
      ['Converting', 'decimal to binary; hexadecimal; binary addition', 'bn4 bn5 bn6 bn7'],
      ['Bit tricks', 'AND, OR and XOR; masks; shifts', 'bn8 bn9 bn10'],
      ['How data is stored', 'negative numbers; text as numbers; decimals (floating point)', 'bn11 bn12'],
    ]),
  };

  /* the Playground languages outside the original courses: three short units each, one lesson in each */
  const NEWTOPICS = {
    scheme: ['display; +; s-expressions', 'quote; car; cdr', 'recursion instead of loops'],
    prolog: ['facts; atoms', '?- queries; variables', 'rules; :-'],
    forth: ['the stack; +; .', 'subtraction order', ': definitions; ;'],
    basic: ['PRINT; maths', 'LET; variables', 'line numbers; GOTO'],
    masm: ['mov; registers', 'add; doubling', '.code; .data; .stack'],
    fsharp: ['printfn; %d', 'let; the |> pipe', 'immutability'],
    vbnet: ['Console.WriteLine', 'Dim; & joining text', 'Option Strict'],
    nodejs: ['console.log; map', 'no window or document', 'require; fs'],
    batch: ['@echo off; echo', 'set; %VAR%', 'running a .bat'],
    vbscript: ['WScript.Echo', 'Dim', 'text and numbers'],
    jscript: ['WScript.Echo', 'Microsoft JavaScript', 'string methods'],
    perl: ['print; semicolons', 'arrays; scalar', '=~ and patterns'],
    awk: ['$1 and $2', 'NR; NF; END', 'counting lines'],
    sed: ['s/a/b/', 'the g flag', '-n and p'],
    fish: ['set; $var', 'defaults and completion', 'for ... end'],
    haskell: ['print; brackets', 'map; lambdas', 'purity'],
    zig: ['types; u8', 'std.debug.print', 'comptime'],
    nim: ['echo', 'var; let; const', 'ranges; loops'],
    commonlisp: ['prefix syntax', 'list; car', 'macros'],
    clojure: ['println', 'immutability', 'map; inc'],
    erlang: ['io:format', 'processes; messages', 'matching with ='],
    elixir: ['IO.puts', 'the |> pipe', 'the BEAM'],
    ocaml: ['print_int', 'let bindings', 'lists'],
    r: ['print', 'c(); mean()', 'data frames'],
    julia: ['println', 'ranges; sum', 'type specialisation'],
    fortran: ['print *', 'arrays from 1', 'do loops'],
    cobol: ['DISPLAY', 'divisions', 'PIC clauses'],
    pascal: ['writeln', ':= assignment', 'for ... do'],
    ada: ['Put_Line', 'compile-time checks', 'safety-critical use'],
    d: ['writeln', 'import', 'slices; length'],
    crystal: ['puts', 'Ruby-like syntax', 'type inference'],
    scala: ['println', 'val and var', 'ranges'],
    dart: ['print', 'final; null safety', 'Flutter'],
    wat: ['the stack', 'i32.add', '.wat and .wasm'],
    bf: ['+ and -', 'loops [ ]', '. and ,'],
    ook: ['Ook pairs', 'one pair per command', 'the same tape'],
    cow: ['moo words', 'a Brainfuck variant', 'the command count'],
    befunge93: ['the grid; 2 3 + .', '@ to end', 'arrows; wrapping'],
    funge98: ['dimensions', 'fingerprints', 'direction'],
    malbolge: ['why it exists', 'base 3', 'self-modifying code'],
    piet: ['programs as images', 'hues', 'colour steps'],
    chicken: ['lines of chicken', 'counting the word', 'the other-word rule'],
    intercal: ['the parody', 'COME FROM', 'PLEASE'],
    spl: ['acts and scenes', 'characters as variables', 'labels'],
    chef: ['the recipe shape', 'ingredients', 'method steps'],
    whitespace: ['spaces; tabs; newlines', 'nothing visible', 'hiding code'],
    unlambda: ['s, k and i', '.x printing', 'no variables'],
    lolcode: ['HAI; KTHXBYE', 'VISIBLE', 'I HAS A'],
    arnoldc: ['IT\'S SHOWTIME', 'TALK TO THE HAND', 'YOU HAVE BEEN TERMINATED'],
    rockstar: ['Say', 'lyrics', 'poetic numbers'],
    emojicode: ['emoji keywords', 'objects and methods', 'why it exists'],
    false: ['the stack; single characters', 'one character per instruction', 'two values'],
    thue: ['rewrite rules', 'random choice', 'when it stops'],
    underload: ['six symbols', 'strings on a stack', 'grouping'],
    deadfish: ['i, d, s and o', 'the command count', 'the counter'],
    slashes: ['substitution', 'the escaped slash', 'the output'],
    brainflak: ['brackets only', 'two bracket pairs', 'two stacks'],
    hq9: ['H', 'Q', '+'],
    fractran: ['fractions', 'one step', 'number as state'],
    bct: ['0s and 1s', 's and k', 'reduction'],
    whenever: ['no order', 'unpredictability', 'the joke'],
    hexagony: ['the hexagon', 'six directions', 'wrapping'],
    velato: ['MIDI files', 'notes as instructions', 'programs as music'],
  };
  Object.keys(NEWTOPICS).forEach(lang => {
    const ls = LESSONS.filter(l => l.lang === lang);
    UNITS[lang] = U(lang, NEWTOPICS[lang].map((topics, i) => [ls[i] ? ls[i].t : 'Lesson ' + (i + 1), topics, ls[i] ? ls[i].id : '']));
  });
  const BYID = {}; LESSONS.forEach(l => { BYID[l.id] = l; });
  const COURSE_META = {};
  const UNIT_GUIDES = {};
  function registerPack(pack) {
    if (!pack || typeof pack !== 'object') return;
    if (Array.isArray(pack.lessons)) {
      for (const l of pack.lessons) {
        if (!l || !l.id || BYID[l.id]) continue;
        LESSONS.push(l);
        BYID[l.id] = l;
      }
    }
    if (pack.units && typeof pack.units === 'object') {
      for (const [lg, list] of Object.entries(pack.units)) {
        if (!Array.isArray(list)) continue;
        const incoming = list.map((row, i) => {
          const [t, topics, ls, guide] = row;
          const id = lg + '-u' + (i + 1);
          return {
            id, lang: lg, n: i + 1, t, guide,
            topics: typeof topics === 'string' ? topics.split(';').map(s => s.trim()).filter(Boolean) : (topics || []),
            ls: typeof ls === 'string' ? ls.split(/\s+/).filter(Boolean) : (ls || []),
          };
        });
        const cur = UNITS[lg] || [];
        const curCount = cur.reduce((n, u) => n + (u.ls ? u.ls.length : 0), 0);
        const incCount = incoming.reduce((n, u) => n + u.ls.length, 0);
        if (incCount < curCount && cur.length >= incoming.length) continue;
        UNITS[lg] = incoming.map(u => {
          if (u.guide) UNIT_GUIDES[u.id] = u.guide;
          return { id: u.id, lang: u.lang, n: u.n, t: u.t, topics: u.topics, ls: u.ls };
        });
      }
    }
    if (pack.guides && typeof pack.guides === 'object') {
      Object.assign(UNIT_GUIDES, pack.guides);
    }
    if (pack.meta && typeof pack.meta === 'object') {
      for (const [lg, m] of Object.entries(pack.meta)) {
        COURSE_META[lg] = Object.assign({}, COURSE_META[lg] || {}, m);
      }
    }
  }
  const courseMeta = lang => COURSE_META[lang] || null;
  const unitGuide = uid => UNIT_GUIDES[uid] || null;
  const unitsOf = lang => UNITS[lang] || [];
  const unitLessons = u => u.ls.map(id => BYID[id]).filter(Boolean);
  const unitOf = id => { const l = BYID[id]; return l ? unitsOf(l.lang).find(u => u.ls.includes(id)) || null : null; };

  /* ----- 👑 bosses: a mixed test of a unit's lessons (no hints). Beating it unlocks the next unit. ----- */
  const BOSS_SIZE = 5, BOSS_PASS = 0.8, BOSS_XP = 50;
  const bossPool = u => unitLessons(u).filter(l => !l.proj);
  const hasBoss = u => bossPool(u).length >= 3;
  function shuffle(a, rnd) { a = a.slice(); rnd = rnd || Math.random; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const bossPick = (u, rnd) => shuffle(bossPool(u), rnd).slice(0, BOSS_SIZE);
  const bossPassed = (right, total) => total > 0 && right / total >= BOSS_PASS;
  /* which units are open: the first one, any unit after a beaten boss (or after a unit with no boss), and any unit you already started */
  function unlocked(lang, s) {
    s = s || {}; const boss = s.boss || {}, done = s.done || {}, us = unitsOf(lang), open = [];
    us.forEach((u, i) => { const prev = us[i - 1]; open.push(i === 0 || (open[i - 1] && (!hasBoss(prev) || !!boss[prev.id])) || u.ls.some(id => done[id])); });
    return open;
  }
  /* what "Continue" should open: the next lesson, or the boss that stands in the way */
  function nextStep(lang, s) {
    s = s || {}; const done = s.done || {}, boss = s.boss || {}, us = unitsOf(lang), open = unlocked(lang, s);
    for (let i = 0; i < us.length; i++) {
      const u = us[i]; if (!open[i]) return hasBoss(us[i - 1]) ? { boss: us[i - 1] } : null;
      const l = unitLessons(u).find(x => !done[x.id]); if (l) return { lesson: l };
      if (hasBoss(u) && !boss[u.id]) return { boss: u };
    }
    return null;
  }

  /* ----- ⚡ speed rounds: 60 seconds of quick questions from lessons you have done (or the beginner ones, early on) ----- */
  const SPEED_TIME = 60, SPEED_XP = 3, QUICK = ['choice', 'predict', 'blank', 'fix'];
  function speedPool(lang, done) {
    done = done || {}; const all = LESSONS.filter(l => (lang === 'all' || l.lang === lang) && QUICK.includes(l.ex.k));
    const mine = all.filter(l => done[l.id]); return mine.length >= 5 ? mine : all.filter(l => done[l.id] || l.lv === 1);
  }

  /* ----- 🎖 ranks and badges ----- */
  const RANKS = [[0, 'Script Kiddie', '🐣'], [100, 'Apprentice', '🔰'], [300, 'Coder', '💻'], [700, 'Hacker', '🕶️'], [1500, 'Engineer', '🛠️'], [3000, 'Wizard', '🧙'], [6000, 'Elite', '👑']];
  function rankOf(xp) { let i = 0; while (i + 1 < RANKS.length && xp >= RANKS[i + 1][0]) i++; const r = RANKS[i], nx = RANKS[i + 1]; return { i, at: r[0], n: r[1], ic: r[2], next: nx ? { at: nx[0], n: nx[1], ic: nx[2] } : null }; }
  const nDone = s => Object.keys(s.done || {}).filter(id => BYID[id]).length;
  const langsDone = s => LANGS.filter(x => LESSONS.some(l => l.lang === x.id && (s.done || {})[l.id])).length;
  const fullLang = (s, id) => { const ls = LESSONS.filter(l => l.lang === id); return ls.length > 0 && ls.every(l => (s.done || {})[l.id]); };
  const BADGES = [
    { id: 'first', ic: '🌱', n: 'First steps', d: 'Finish your first lesson', t: s => nDone(s) >= 1 },
    { id: 'ten', ic: '🔟', n: 'Ten down', d: 'Finish 10 lessons', t: s => nDone(s) >= 10 },
    { id: 'fifty', ic: '🏅', n: 'Half century', d: 'Finish 50 lessons', t: s => nDone(s) >= 50 },
    { id: 'hundred', ic: '💯', n: 'Centurion', d: 'Finish 100 lessons', t: s => nDone(s) >= 100 },
    { id: 'streak3', ic: '🔥', n: 'On fire', d: 'Practise 3 days in a row', t: s => (s.bestStreak || s.streak || 0) >= 3 },
    { id: 'streak7', ic: '📅', n: 'Week warrior', d: 'Practise 7 days in a row', t: s => (s.bestStreak || s.streak || 0) >= 7 },
    { id: 'streak30', ic: '🗓️', n: 'Unstoppable', d: 'Practise 30 days in a row', t: s => (s.bestStreak || s.streak || 0) >= 30 },
    { id: 'boss1', ic: '👑', n: 'Boss slayer', d: 'Beat your first boss', t: s => Object.keys(s.boss || {}).length >= 1 },
    { id: 'boss5', ic: '⚔️', n: 'Champion', d: 'Beat 5 bosses', t: s => Object.keys(s.boss || {}).length >= 5 },
    { id: 'proj1', ic: '🛠️', n: 'Builder', d: 'Finish a mini project', t: s => LESSONS.some(l => l.proj && (s.done || {})[l.id]) },
    { id: 'proj5', ic: '🏗️', n: 'Architect', d: 'Finish 5 mini projects', t: s => LESSONS.filter(l => l.proj && (s.done || {})[l.id]).length >= 5 },
    { id: 'speed10', ic: '⚡', n: 'Lightning', d: 'Get 10 right in one speed round', t: s => Object.values(s.speed || {}).some(v => v >= 10) },
    { id: 'speed20', ic: '🌩️', n: 'Thunderbolt', d: 'Get 20 right in one speed round', t: s => Object.values(s.speed || {}).some(v => v >= 20) },
    { id: 'poly', ic: '🌍', n: 'Polyglot', d: 'Finish a lesson in 5 different languages', t: s => langsDone(s) >= 5 },
    { id: 'grad', ic: '🎓', n: 'Graduate', d: 'Finish every lesson in one language', t: s => LANGS.some(x => fullLang(s, x.id)) },
    { id: 'temple', ic: '✝️', n: 'Temple builder', d: 'Finish every HolyC lesson', t: s => fullLang(s, 'holyc') },
    { id: 'ai5', ic: '🤖', n: 'AI sparring partner', d: 'Get 5 AI practice questions right', t: s => (s.ai || 0) >= 5 },
    { id: 'tinker', ic: '🧪', n: 'Tinkerer', d: 'Run code in the playground', t: s => !!s.played },
  ];
  /* gives the badges just earned (and records them on s) */
  function newBadges(s, now) { s.badges = s.badges || {}; const got = []; for (const b of BADGES) if (!s.badges[b.id] && b.t(s)) { s.badges[b.id] = today(now); got.push(b); } return got; }

  /* ----- 🤖 AI practice: the local AI writes an exercise on any topic; only well-formed ones are shown ----- */
  function aiPrompt(langName, topic, lv) {
    return 'Write ONE short ' + ['', 'beginner', 'intermediate', 'advanced'][lv || 1] + ' practice exercise for someone learning ' + langName + ', about: ' + topic + '.\n' +
      'Reply with JSON only, in one of these three shapes:\n' +
      '{"kind":"choice","teach":"one or two plain sentences that explain the idea","question":"...","code":"optional short code, or empty","options":["...","...","...","..."],"answer":0}\n' +
      '{"kind":"predict","teach":"...","question":"What does this print?","code":"short code that prints one short line","answer":"the exact output"}\n' +
      '{"kind":"blank","teach":"...","code":"short code with ___ where a missing word goes","answers":["the missing word"]}\n' +
      'Rules: "answer" in choice is the index of the right option. Exactly one option is right. Keep code under 8 lines. Be certain the answer is correct for real ' + langName + '.';
  }
  function aiExercise(o) {
    if (!o || typeof o !== 'object') return null; const str = v => typeof v === 'string' ? v.trim() : '', teach = str(o.teach), code = str(o.code).replace(/\r/g, '');
    if (o.kind === 'choice') {
      const opts = Array.isArray(o.options) ? o.options.map(x => String(x).trim()).filter(Boolean) : [], a = +o.answer;
      if (opts.length < 3 || opts.length > 6 || new Set(opts).size !== opts.length || !Number.isInteger(a) || a < 0 || a >= opts.length || !str(o.question)) return null;
      return { teach, ex: { k: 'choice', q: str(o.question), code, opts, a } };
    }
    if (o.kind === 'predict') { const ans = String(o.answer == null ? '' : o.answer).trim(); if (!code || !ans || ans.length > 200) return null; return { teach, ex: { k: 'predict', q: str(o.question) || 'What does this print?', code, ans: [ans] } }; }
    if (o.kind === 'blank') {
      const ans = (Array.isArray(o.answers) ? o.answers : [o.answer]).map(x => String(x == null ? '' : x).trim());
      if (!code || !ans.length || ans.some(x => !x) || blankCount(code) !== ans.length) return null; return { teach, ex: { k: 'blank', code, ans: ans.map(x => [x]), ci: true } };
    }
    return null;
  }

  /* ----- checking (no page code) ----- */
  const lines = s => String(s == null ? '' : s).replace(/\r\n?/g, '\n').split('\n').map(l => l.replace(/\s+$/, ''));
  const normOut = s => lines(s).join('\n').replace(/^\n+|\n+$/g, '');
  const squash = (s, o) => { s = String(s == null ? '' : s).trim(); s = o && o.sp ? s.replace(/\s+/g, ' ') : s.replace(/\s+/g, ''); return o && o.ci ? s.toLowerCase() : s; };
  const same = (a, b, o) => squash(a, o) === squash(b, o);
  /* run: the output must match, and the code must use what the lesson teaches */
  function checkRun(ex, code, out) {
    const miss = (ex.must || []).filter(p => !new RegExp(p, 'm').test(code || ''));
    const outOk = ex.expect === undefined || normOut(out) === normOut(ex.expect);
    return { ok: outOk && !miss.length, outOk, miss };
  }
  function checkHtml(ex, code) { const miss = (ex.must || []).filter(p => !new RegExp(p, 'i').test(code || '')); return { ok: !miss.length, miss }; }
  function checkPredict(ex, typed) { return { ok: (ex.ans || []).some(a => normOut(typed).replace(/\s+/g, ' ').trim() === normOut(a).replace(/\s+/g, ' ').trim()) }; }
  function checkFix(ex, typed) { return { ok: (ex.ans || []).some(a => same(typed, a, ex)) }; }
  function checkBlanks(ex, vals) { const marks = (ex.ans || []).map((alts, i) => alts.some(a => same((vals || [])[i], a, ex))); return { ok: marks.length > 0 && marks.every(Boolean), marks }; }
  const blankCount = code => (String(code).match(/___/g) || []).length;
  function check(lesson, input) {
    const ex = lesson.ex;
    if (ex.k === 'run') return checkRun(ex, input.code, input.out);
    if (ex.k === 'html') return checkHtml(ex, input.code);
    if (ex.k === 'predict') return checkPredict(ex, input.text);
    if (ex.k === 'fix') return checkFix(ex, input.text);
    if (ex.k === 'blank') return checkBlanks(ex, input.vals);
    if (ex.k === 'choice') return { ok: +input.pick === ex.a };
    return { ok: false };
  }
  /* a language's lessons in course order: unit by unit (any lesson not in a unit goes last, easiest first) */
  const byLang = id => { const inU = unitsOf(id).flatMap(unitLessons), rest = LESSONS.filter(l => l.lang === id && !inU.includes(l)).sort((a, b) => a.lv - b.lv); return inU.concat(rest); };
  /* the next lesson to do in a language: the first one not done yet, easiest first */
  const nextLesson = (id, done) => byLang(id).find(l => !(done && done[l.id])) || null;
  const today = d => (d || new Date()).toISOString().slice(0, 10);
  /* points, and the streak: the first lesson of a day moves it on, a missed day starts it again */
  function award(s, lesson, now) {
    s = Object.assign({ xp: 0, streak: 0, last: '', done: {} }, s || {}); s.done = Object.assign({}, s.done);
    const t = today(now), y = today(new Date((now || new Date()).getTime() - 864e5));
    if (s.last !== t) { s.streak = s.last === y ? s.streak + 1 : 1; s.last = t; }
    s.bestStreak = Math.max(s.bestStreak || 0, s.streak);
    const first = !s.done[lesson.id]; s.xp += first ? POINTS[lesson.lv] * (lesson.proj ? 2 : 1) : 2; s.done[lesson.id] = 1; return s;
  }
  const api = { LANGS, LEVELS, LESSONS, POINTS, normOut, squash, same, check, checkRun, checkHtml, blankCount, byLang, nextLesson, award, today,
    UNITS, unitsOf, unitLessons, unitOf, BOSS_SIZE, BOSS_XP, bossPool, hasBoss, bossPick, bossPassed, unlocked, nextStep, shuffle,
    SPEED_TIME, SPEED_XP, speedPool, RANKS, rankOf, BADGES, newBadges, aiPrompt, aiExercise,
    COURSE_META, UNIT_GUIDES, courseMeta, unitGuide, registerPack, L, P };
  if (typeof globalThis !== 'undefined' && Array.isArray(globalThis._CL_PACKS)) {
    globalThis._CL_PACKS.forEach(registerPack);
  }
  if (typeof require === 'function' && typeof __dirname === 'string') {
    const PACK_FILES = [
      './code-courses-systems.js', './code-courses-enterprise.js', './code-courses-web-script.js', './code-courses-catalog.js',
      './code-courses-functional.js', './code-courses-modern-sys.js', './code-courses-beam-jvm.js', './code-courses-shell-classic.js', './code-courses-sci-legacy.js',
      './code-courses-eso-turing.js', './code-courses-eso-grid.js', './code-courses-eso-stack.js', './code-courses-eso-themed.js'
    ];
    for (const f of PACK_FILES) {
      try { const p = require(f); if (p && typeof p === 'object') registerPack(p); } catch (e) { if (e && e.code !== 'MODULE_NOT_FOUND') throw e; }
    }
    require('./code-course-practice.js').expand(api);
  }
  return api;
})();
if (typeof module !== 'undefined' && module.exports) module.exports = CodeLessons;
