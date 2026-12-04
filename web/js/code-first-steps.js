/* The first visit is a walkthrough with examples and untimed practice. */
const CodeFirstSteps = (() => {
  const M = typeof CodeMissions === 'undefined' ? require('./code-missions.js') : CodeMissions;
  const esc = text => String(text ?? '').replace(/[&<>"']/g, char =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const basics = [
    ['Code', 'Instructions or rules you write for a computer.'],
    ['Run', 'Ask the computer to use those instructions.'],
    ['Output', 'What you get back, such as a number, some words, or a picture.'],
    ['Bug', 'A mistake that makes the code do something different from what you wanted.']
  ];
  const example = (title, code, result, steps, prompt, options, a, why) =>
    ({ title, code, result, steps, practice: { prompt, options, a, why } });
  const starts = {
    python: [
      example('Make the computer show a word', 'print("Hello")', 'Hello', [
        'print means “show something on the screen.”',
        'Put the thing you want to show inside the parentheses.',
        'The quotation marks tell Python that Hello is text. They mark the ends of the text and do not appear on the screen.'
      ], 'What would print("Hi") show?', ['Hi', 'Hello', 'print'], 0, 'Python shows the text between the quotation marks. Here that text is Hi.'),
      example('Use a name for a number', 'apples = 2\nprint(apples)', '2', [
        'Start at the top. The first line gives the number 2 the name apples. That name is called a variable.',
        'The equals sign here means “give this name the value on the right.”',
        'The second line looks up apples and shows its value. Writing print("apples") would instead show the word apples.'
      ], 'What would change if the first line were apples = 5?', ['The screen would show 5.', 'The screen would show apples.', 'The screen would show 2.'], 0, 'The name is the same, but it now holds 5. print shows the current value.'),
      example('Follow two steps in order', 'apples = 2\nprint(apples + 1)', '3', [
        'Python reads the first line and remembers that apples is 2.',
        'Inside print, Python works out apples + 1 first. That is 2 + 1.',
        'Only after it has the answer does print show it.'
      ], 'What would print(apples + 2) show if apples still held 2?', ['2', '4', 'apples + 2'], 1, 'Replace apples with its value, then add. Two plus two makes four.'),
      example('Show words and numbers together', 'apples = 2\nprint("I have", apples, "apples.")', 'I have 2 apples.', [
        'The commas separate the three things you want to show.',
        'Python shows the text I have, then looks up the value of apples, then shows the text apples.',
        'When you give print several things this way, it puts a space between them.'
      ], 'Which part supplies the number 2?', ['The quoted text "I have"', 'The name apples without quotes', 'The quoted text "apples."'], 1, 'apples without quotes means “look up this name.” The two quoted parts are text.')
    ],
    javascript: [
      example('Show a message', 'console.log("Hello");', 'Hello', [
        'The console is a place where a program can show messages while you work on it.',
        'console.log puts a message there. The parentheses hold the message and the quotes mark it as text.',
        'The semicolon marks the end of this instruction.'
      ], 'What would console.log("Hi"); show in the console?', ['Hello', 'Hi', 'console'], 1, 'The console shows the text you gave it, without the quotation marks.'),
      example('Give a number a name', 'let score = 2;\nconsole.log(score + 1);', '3', [
        'let sets up a name you can use later. Here the name is score and its first value is 2.',
        'On the next line, JavaScript reads score as 2 and adds 1.',
        'console.log shows the answer, 3.'
      ], 'If score began at 4 instead, what would this code show?', ['4', '5', 'score'], 1, 'The expression uses the current value of score, so it adds 1 to 4.')
    ],
    html: [
      example('Turn a word into a heading', '<h1>Hello</h1>', 'A large heading that reads Hello.', [
        'HTML tells a browser what the parts of a page are. This line marks Hello as a main heading.',
        '<h1> starts the heading. </h1> ends it. These markers are called tags.',
        'The browser shows the words between the tags. It uses the tags to decide how those words fit on the page.'
      ], 'Where would you put the word Welcome to change the heading?', ['Between <h1> and </h1>', 'Inside the opening tag', 'After </h1>'], 0, 'The words between the opening and closing tags are the heading text.'),
      example('Give a page two parts', '<h1>My garden</h1>\n<p>I planted peas.</p>', 'A heading with a short paragraph underneath.', [
        'The h1 tags mark the heading, which tells the reader what the page is about.',
        'The p tags mark a paragraph. The p stands for paragraph.',
        'These tags give the page its structure. CSS is what you can use later to change colors, fonts and spacing.'
      ], 'Which tags hold the paragraph?', ['<h1> and </h1>', '<p> and </p>', 'Neither pair'], 1, 'The p tags tell the browser where the paragraph starts and ends.')
    ],
    sql: [
      example('Ask for one column of a table', 'SELECT name FROM pets;', 'name\nMilo\nPip', [
        'Imagine a table called pets. Each row describes one pet. The columns are named name and age.',
        'SELECT name asks to see just the name column. A column is the same piece of information for every row.',
        'FROM pets tells SQL which table to look at. If the pets are Milo and Pip, their names appear in the result.'
      ], 'Which word would you change to show ages instead?', ['name', 'pets', 'FROM'], 0, 'Replace name with age. You still want information from the same table, pets.'),
      example('Ask for only the rows you want', 'SELECT name FROM pets WHERE age = 2;', 'name\nPip', [
        'Suppose Milo is 4 and Pip is 2. Both pets still have a row in the table.',
        'WHERE adds a rule for which rows to keep. This rule keeps a row only if the age in that row is 2.',
        'Pip matches the rule. SQL shows Pip’s name because SELECT asks for the name column.'
      ], 'Would Milo appear if the rule were WHERE age = 4?', ['Yes', 'No'], 0, 'Milo’s age is 4, so his row would match.')
    ],
    scratch: [
      example('Tell the cat when to speak', 'when green flag clicked\nsay "Hello!"', 'The cat shows a speech bubble that says Hello!', [
        'A Scratch program is made of blocks that fit together.',
        'The top block tells Scratch when to start. Clicking the green flag starts this stack.',
        'The next block tells the cat what to do. The words in the say block appear in a speech bubble.'
      ], 'How would you make the cat say Goodbye instead?', ['Change the words inside the say block.', 'Remove the green flag block.', 'Move the cat.'], 0, 'The green flag is still how to start. The say block holds the words you want to change.'),
      example('Read blocks from top to bottom', 'when green flag clicked\nmove 10 steps\nsay "I moved!"', 'The cat moves first and speaks second.', [
        'After the flag is clicked, Scratch starts with the top action.',
        'The move block moves the cat. The say block comes next.',
        'If you swap two blocks, you also swap the order in which they happen.'
      ], 'Which block would go first if the cat should speak before moving?', ['move 10 steps', 'say "I moved!"'], 1, 'Under the green flag block, Scratch does whichever action is higher in the stack first.')
    ]
  };

  const orientation = {
    bash: 'A shell is a way to give your computer an instruction by typing a short command.',
    powershell: 'Start with one command. A command is a short instruction that asks PowerShell to do a job.',
    c: 'C puts instructions inside named groups. For now, look for the one line that shows a message.',
    java: 'Look for where the program begins. Java gives this starting point a name so it knows which instructions to follow first.',
    csharp: 'Start with a message. Focus on the words you want to see and the instruction that shows them.',
    go: 'This first program has one job: show a short message. Find the words it will show before looking at the rest.',
    rust: 'Start with one instruction that displays text. Read the message inside the quotation marks first.',
    typescript: 'A type describes what kind of value a name can hold, such as a number or some text.',
    cpp: 'Look for the one instruction that sends words to the screen. The surrounding lines help C++ know where the program starts.',
    holyc: 'Start with a tiny message. In this example, focus on how the visible words are written.',
    kotlin: 'Start by finding the text between quotation marks. That is what the program will show.',
    swift: 'A name can stand for a value. Here you’ll see how Swift gives a value a name that stays fixed.',
    php: 'First, find the short instruction that shows text. You can read its quoted words before worrying about the rest of the page.',
    ruby: 'Look for one instruction that puts words on the screen. Read the words between the quotation marks.',
    lua: 'Think of two short pieces of text. This example joins them into one longer piece.',
    binary: 'Binary uses two digits, 0 and 1. A digit’s place tells you how much it is worth, just as the 2 in 20 means twenty.',
    asm: 'A register is a little space inside the processor that can hold a number. Follow just one register in this example.',
    scheme: 'Read the first word or symbol inside the parentheses as the job to do. The pieces after it are what you do that job to.',
    prolog: 'A fact is information you give the program to use later. Start by reading one fact as an ordinary sentence.',
    forth: 'Imagine a stack of plates. Each number goes on top, and an instruction can take the top numbers off to use them.',
    basic: 'Start with a single instruction that displays a message. If you see a number at the left, it labels the line.',
    masm: 'A register is a little space for a number. This example puts a number into one of those spaces.',
    fsharp: 'Read the text the example wants to show. Then look for the name of the instruction used to show it.',
    vbnet: 'A console is a place to show text. Start by finding the line that writes a message there.',
    nodejs: 'Node.js lets JavaScript run outside a web page. A small Node program can show a message on its own.',
    batch: 'A batch file is a list of Windows commands. Start with one command that shows a message.',
    vbscript: 'Look for the short instruction that shows text. The message itself is inside quotation marks.',
    jscript: 'JScript is a version of JavaScript used by older Microsoft tools. Read the language idea first, then look at its spelling.',
    perl: 'Find the text the code will show, then identify the short instruction that shows it.',
    awk: 'Imagine one line of a grocery list with several pieces of information. Each piece is called a field.',
    sed: 'Think of changing one word into another in a line of text. This example shows what a small replacement looks like.',
    fish: 'The shell reads commands you type. This one gives a value a name so a later command can use it.',
    haskell: 'Start with a small value and find what the program displays. That is enough to read this example.',
    zig: 'A type describes what kind of thing a value is. Here you’ll see how Zig tells one kind of number from another.',
    nim: 'This first program simply shows a message. Start by finding the words between the quotation marks.',
    commonlisp: 'The first thing inside the parentheses tells Lisp which job to do. The rest tells it what to work on.',
    clojure: 'Find the name of the action first. The quoted text is the message that action will show.',
    erlang: 'Read this as one instruction that formats and displays a message. Find the message before working through its punctuation.',
    elixir: 'Find the instruction that displays the text, then read the words in quotation marks.',
    ocaml: 'Start with a whole number. This example asks the program to show that number.',
    r: 'The first step is to show a value. Find the number or words inside the parentheses.',
    julia: 'Find the value inside the parentheses. The instruction before them tells Julia to show it.',
    fortran: 'Look for the line that tells the program what to show. The other lines can wait until later.',
    cobol: 'COBOL often uses English words for instructions. Start with the one that tells it to show a message.',
    pascal: 'Find the short instruction that writes a line of text. Read the quoted text as an ordinary message.',
    ada: 'Start with the instruction that puts a line of text on the screen. The name of that instruction is a clue to what it does.',
    d: 'Find the words to show first. Then look for the instruction that writes those words on a line.',
    crystal: 'Start with the line that puts a message on the screen. The message is inside quotation marks.',
    scala: 'Read the quoted text. This first example shows how to write those words on their own line.',
    dart: 'Start with one instruction that shows a message. The text inside the parentheses is what you want to see.',
    wat: 'Imagine stacking numbers like plates. An instruction can lift the numbers off the top, use them, and leave an answer there.',
    bf: 'Picture a row of boxes holding numbers. A marker points to one box at a time.',
    ook: 'This language writes each instruction as a pair of short words. Start by looking at one pair.',
    cow: 'Imagine a row of boxes holding numbers. Read the exact uppercase and lowercase letters in each instruction.',
    befunge93: 'Think of the code as a map. A marker moves from square to square and follows the instruction on each square.',
    funge98: 'Think of an instruction marker moving on a map. The direction it is going matters when you read the next step.',
    malbolge: 'Start by getting familiar with the idea that a program can be designed as a puzzle. There is no need to write one yet.',
    piet: 'Think of a program as a picture made of colored squares. The way one group of squares meets another can carry an instruction.',
    chicken: 'The same word is repeated. Read one line and count how many times the word appears.',
    intercal: 'This language was made as a joke. Start by noticing how it uses unusual words for simple instructions.',
    spl: 'Imagine the code as a play. The characters and their speeches carry information for the program.',
    chef: 'Imagine reading a recipe. Ingredients store quantities, and the method describes what to do with those quantities.',
    whitespace: 'Ordinary letters make the code easier for people to read, but the program pays attention to spaces, tabs and new lines.',
    unlambda: 'Think of a short collection of symbols, each with one job. Focus on recognizing those symbols first.',
    lolcode: 'The words in this language sound like internet cat jokes. Some words mark where the program starts or stops.',
    arnoldc: 'This language uses lines that sound like movie quotes. A whole phrase can be one instruction.',
    rockstar: 'The code can look like song lyrics. First, get used to reading a line that is both a lyric and an instruction.',
    emojicode: 'An emoji can have a specific job in the program. Start by noticing which symbol is acting as an instruction.',
    false: 'Imagine a little stack of numbers. A single character can add a number or do something with the numbers on top.',
    thue: 'The program starts with text and rules for replacing parts of it. Follow just one replacement at a time.',
    underload: 'Imagine a stack that holds short pieces of text. A symbol can do something to the text on top.',
    deadfish: 'Imagine a click counter with a few buttons. Each letter tells the counter to do a different job.',
    slashes: 'The slash is part of how this language marks a replacement rule. Start by finding the rule’s edges.',
    brainflak: 'Look for matching pairs of brackets. A pair can have a meaning even when there is nothing written inside it.',
    hq9: 'Each of the few commands is one character. Learn one character and its job at a time.',
    fractran: 'Think of a list of fractions you try one by one. A result that is a whole number tells you which step you can take.',
    bct: 'The program is written entirely with 0s and 1s. Groups of digits stand for the pieces of an instruction.',
    whenever: 'Think of the next instruction as something drawn from a bag. A line number can be a name without saying when that line runs.',
    hexagony: 'Think of a map made of hexagons. A marker can follow different directions as it reads instructions on the map.',
    velato: 'Think of notes playing one after another. The distance between some notes can carry an instruction.'
  };

  function lessons(catalog, id) {
    const written = starts[id] || [];
    if (written.length >= starts.python.length) return written;
    const unit = catalog.unitsOf(id)[0];
    if (!unit) return written;
    const opening = M.deck(catalog, id)[0];
    const material = catalog.unitLessons(unit).filter(item => !item.proj && !item.source && !item.worked);
    const examples = [...new Set([written.length ? null : opening, ...material.filter(item => item.ex.code), ...material])]
      .filter(Boolean).slice(0, starts.python.length - written.length);
    return written.concat(examples.map((item, i) => fromLesson(item, i === 0 && !written.length ? orientation[id] : '')));
  }

  function fromLesson(item, lead) {
    const { ex } = item;
    if (item.worked && ex.k === 'predict') {
      const { title, code, result, rule } = item.worked;
      return {
        title, code, result,
        steps: [lead, rule, 'Follow the same rule with the next input and compare the two results.'].filter(Boolean),
        practice: { prompt: 'What result do you get for this case?', code: ex.code, why: 'Result: ' + ex.ans[0] + '. ' + rule }
      };
    }
    const choice = ex.k === 'choice', blank = ex.k === 'blank', fix = ex.k === 'fix';
    const complete = ex.k === 'run' || ex.k === 'html';
    let code = ex.code || '', index = 0;
    if (blank) code = code.replace(/___/g, () => ex.ans[index++][0]);
    if (fix) code = code.split('\n').map((line, i) => i + 1 === ex.line ? (line.match(/^\s*/) || [''])[0] + ex.ans[0].trimStart() : line).join('\n');
    if (complete) code = ex.sol;
    const answer = choice ? ex.opts[ex.a] : blank ? ex.ans.map(words => words[0]).join(' · ') : ex.k === 'html' ? item.teach : complete ? ex.expect : ex.ans[0];
    const prompt = choice || ex.q ? ex.q : blank ? 'Which piece completes the example, and what does it do?' :
      fix ? 'Which rule tells you what the highlighted line should do?' : ex.k === 'html' ? 'Which element or rule produces the effect described above?' :
      'Point to the expression that gives the result and explain how it gets there.';
    const focus = {
      run: 'Find the starting values, then trace how they reach the output.',
      html: 'Find the opening tag or selector, then look at what it applies to.',
      choice: code ? 'Find the part of the example that the question is about.' : 'Read the rule and think of a situation where it applies.',
      predict: 'Find the starting values, then follow each change in order.',
      blank: 'Read the filled piece together with the symbols or words on either side.',
      fix: 'Check the repaired line against the surrounding instructions.'
    };
    return {
      title: item.t, code, result: answer,
      resultLabel: blank ? 'What fills the blank' : fix ? 'The repaired line' : choice ? 'What to notice' : ex.k === 'html' ? 'What the markup does' : 'Result',
      steps: [...new Set([lead || focus[ex.k], item.teach, lead ? focus[ex.k] : null, ex.explain || ex.hint].filter(Boolean))],
      practice: { prompt, options: choice ? ex.opts : null, a: choice ? ex.a : null, why: ex.explain || ex.hint || item.teach }
    };
  }

  function mount(host, options) {
    const { course } = options, items = options.examples || lessons(options.catalog, course.id);
    if (!items.length) return;
    const stored = options.read();
    let index = Number.isInteger(stored) ? Math.max(0, Math.min(stored, items.length)) : 0;
    let checked = false;
    const focus = () => host.querySelector('[data-first-title]')?.focus();
    const button = (action, label, primary = false) =>
      '<button class="' + (primary ? 'pri' : 'ib') + '" type="button" data-first="' + action + '">' + esc(label) + '</button>';

    function draw(moveFocus) {
      const item = items[index];
      const intro = button('back', '← ' + options.backLabel) + '<section class="cl-card cl-mission"><div class="cl-mission-kicker">' +
        esc(course.n) + ' · ' + esc(options.unitLabel || 'First steps') + '</div><h2 data-first-title tabindex="-1">' + (item ? esc(item.title) : 'You finished First steps') + '</h2>';
      if (!item) {
        host.innerHTML = intro + '<p>Keep these examples nearby when you try the exercises.</p><div class="row">' +
          button('done', options.nextLabel, true) + button('restart', 'Read the examples again') + '</div></section>';
      } else {
        const tips = item.steps.map(line => '<li>' + esc(line) + '</li>').join('');
        const { practice } = item;
        const picks = practice.options ? '<div class="cl-mission-choices">' + practice.options.map((choice, i) =>
          '<button class="ib" type="button" data-first="choose" data-index="' + i + '">' + esc(choice) + '</button>').join('') + '</div>' : '';
        host.innerHTML = intro + '<div class="small">Worked example ' + (index + 1) + ' of ' + items.length + '</div>' +
          '<p>Read the example first. You can keep it open while you try the question below.</p>' +
          '<details class="cl-first-glossary"><summary>Four words you’ll see in coding lessons</summary><dl>' +
          basics.map(([word, meaning]) => '<dt>' + esc(word) + '</dt><dd>' + esc(meaning) + '</dd>').join('') + '</dl></details></section>' +
          '<section class="cl-card cl-mission-question"><h3>Let’s read it together</h3>' + (item.code ? '<pre class="cl-mission-code"><code>' + esc(item.code) + '</code></pre>' : '') +
          '<ol class="cl-first-explain">' + tips + '</ol>' + (item.result == null ? '' :
            '<div class="small">' + esc(item.resultLabel || 'What you would see') + '</div><pre class="cl-mission-code"><code>' + esc(item.result) + '</code></pre>') + '</section>' +
          '<section class="cl-card cl-mission-question"><h3>Try it with help</h3><p>' + esc(practice.prompt) + '</p>' +
          (practice.code ? '<pre class="cl-mission-code"><code>' + esc(practice.code) + '</code></pre>' : '') +
          (picks || '<p class="small mute">Say the answer to yourself, then select Show me why to compare.</p>') +
          '<div data-first-feedback role="status"></div><div class="row cl-mission-actions">' +
          (index > 0 ? button('previous', '← Previous example') : '') + button('explain', 'Show me why') +
          button('next', index + 1 < items.length ? 'Next example →' : 'Finish First steps →', true) + '</div></section>';
      }
      if (moveFocus) focus();
    }

    host.classList.add('cl-mission-player');
    host.onkeydown = null;
    host.onclick = event => {
      const control = event.target.closest('[data-first]');
      if (!control || !host.contains(control)) return;
      const action = control.dataset.first;
      if (action === 'back') return options.back();
      if (action === 'done') return options.done();
      if (action === 'next' || action === 'previous' || action === 'restart') {
        index = action === 'next' ? index + 1 : action === 'previous' ? index - 1 : 0;
        checked = false;
        options.write(index);
        draw(true);
        return;
      }
      const feedback = host.querySelector('[data-first-feedback]');
      const item = items[index], practice = item.practice;
      if (action === 'explain' || (action === 'choose' && +control.dataset.index === practice.a)) {
        checked = true;
        feedback.textContent = (action === 'choose' ? 'That’s right. ' : '') + practice.why;
      } else if (action === 'choose') {
        feedback.textContent = checked ? practice.why : 'Take another look at the example above, or choose Show me why.';
      }
      feedback.className = 'cl-mission-feedback' + (checked ? ' correct' : '');
    };
    draw(false);
    return { focus };
  }

  return { example, fromLesson, lessons, mount };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = CodeFirstSteps;
