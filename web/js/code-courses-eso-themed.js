// College-course pack: Themed Esoteric Languages Track (SPL, Chef, LOLCODE, ArnoldC, Rockstar, Emojicode, Chicken)
// Every course progresses from Beginner (1) -> Intermediate (2) -> Advanced (3) with unit lecture guides,
// syntax cheat sheets, mini projects, boss challenges, and free/open-source references.
(() => {
  const L = (id, lang, lv, t, teach, ex, extra) => Object.assign({ id, lang, lv, t, teach, ex }, extra || {});
  const P = (id, lang, lv, t, teach, ex, extra) => Object.assign(L(id, lang, lv, t, teach, ex, extra), { proj: 1 });

  const meta = {
    spl: {
      code: 'CS 481',
      track: 'Esoteric & Artistic',
      hours: '15–20 hrs',
      prereq: 'Basic stacks, binary powers of two, and ASCII',
      summary: 'A full course in the Shakespeare Programming Language (SPL), where every program reads like an Elizabethan play: characters are signed integer stacks, adjectives multiply by powers of two, and Acts and Scenes serve as jump labels.',
      outcomes: [
        'Structure valid SPL plays with Dramatis Personae, Acts, Scenes, and stage directions',
        'Encode arbitrary integers and ASCII codes using positive/negative nouns and 2^k adjective chains',
        'Perform arithmetic, integer/character I/O, and conditional jumps through dialogue',
        'Use per-character LIFO stacks (Remember/Recall) to build loops, reversals, and Turing-complete algorithms',
        'Understand how spl2c transpiles theatrical English into C stack operations'
      ],
      resources: [
        { name: 'The Shakespeare Programming Language Official Spec', kind: 'Official Specification', url: 'https://shakespearelang.sourceforge.net/report/shakespeare/' },
        { name: 'Esolangs Wiki — Shakespeare', kind: 'Open Community Reference', url: 'https://esolangs.org/wiki/Shakespeare' },
        { name: 'spl2c Compiler & Wordlists', kind: 'Open-Source Implementation (GPL)', url: 'https://sourceforge.net/projects/shakespearelang/' }
      ]
    },
    chef: {
      code: 'CS 482',
      track: 'Esoteric & Artistic',
      hours: '15–20 hrs',
      prereq: 'Basic stack operations and ASCII character codes',
      summary: 'A comprehensive study of David Morgan-Mar\'s Chef programming language: stack-based computation disguised as culinary recipes, with dry vs. liquid ingredients, mixing bowls, baking dishes, verb-driven loops, and sous-chef subroutines.',
      outcomes: [
        'Write valid Chef recipes with Title, Ingredients, Method, and Serves sections',
        'Distinguish dry (numeric) vs. liquid (character) ingredient measures and Liquefy conversions',
        'Manipulate multiple 1-indexed mixing bowls and baking dishes with Put, Fold, Stir, and Pour',
        'Implement culinary arithmetic, refrigerator input, verb loops, and Set aside breaks',
        'Architect modular and recursive programs using Serve with auxiliary sous-chef recipes'
      ],
      resources: [
        { name: 'DM\'s Esoteric Programming Languages — Chef', kind: 'Official Language Spec', url: 'https://www.dangermouse.net/esoteric/chef.html' },
        { name: 'Esolangs Wiki — Chef', kind: 'Open Community Reference', url: 'https://esolangs.org/wiki/Chef' },
        { name: 'Hello World Soufflé (Annotated Reference)', kind: 'Classic Example', url: 'https://www.dangermouse.net/esoteric/chef_hello.html' }
      ]
    },
    lolcode: {
      code: 'CS 483',
      track: 'Esoteric & Artistic',
      hours: '15–20 hrs',
      prereq: 'Basic programming concepts in any imperative language',
      summary: 'A complete course in LOLCODE 1.2: meme-inspired imperative programming featuring Polish-prefix arithmetic, dynamic typing (NUMBR, NUMBAR, YARN, TROOF, NOOB), the implicit IT register, O RLY? branching, IM IN YR loops, and HOW IZ I functions.',
      outcomes: [
        'Write well-formed LOLCODE 1.2 programs with HAI 1.2, KTHXBYE, and BTW/OBTW comments',
        'Work fluently with LOLCODE\'s five types, explicit MAEK casting, and SMOOSH string interpolation',
        'Evaluate prefix math, comparisons, and variadic ALL OF / ANY OF boolean expressions',
        'Control execution with O RLY?, WTF? switches, and IM IN YR / IM OUTTA YR loops',
        'Design recursive and modular functions using HOW IZ I, FOUND YR, and I IZ ... MKAY'
      ],
      resources: [
        { name: 'LOLCODE 1.2 Specification', kind: 'Official Language Spec', url: 'https://github.com/justinmeza/lolcode-spec/blob/master/v1.2/lolcode-spec-v1.2.md' },
        { name: 'lci — LOLCODE Interpreter in C', kind: 'Open-Source Implementation (GPL)', url: 'https://github.com/justinmeza/lci' },
        { name: 'Esolangs Wiki — LOLCODE', kind: 'Open Community Reference', url: 'https://esolangs.org/wiki/LOLCODE' }
      ]
    },
    arnoldc: {
      code: 'CS 484',
      track: 'Esoteric & Artistic',
      hours: '15–20 hrs',
      prereq: 'Basic imperative programming and boolean logic',
      summary: 'A complete course in Lauri Hartikka\'s ArnoldC: an imperative, JVM-compiled programming language where every keyword is a classic Arnold Schwarzenegger one-liner, from GET TO THE CHOPPER assignments to LISTEN TO ME VERY CAREFULLY methods.',
      outcomes: [
        'Write runnable ArnoldC programs with IT\'S SHOWTIME, TALK TO THE HAND, and YOU HAVE BEEN TERMINATED',
        'Build left-to-right arithmetic and comparison chains inside GET TO THE CHOPPER blocks',
        'Derive missing relational operators (<, !=) using ArnoldC\'s == and > primitives',
        'Implement conditionals (BECAUSE I\'M GOING TO SAY PLEASE) and while loops (STICK AROUND)',
        'Define void and non-void methods, pass arguments, read input, and trace JVM bytecode compilation'
      ],
      resources: [
        { name: 'ArnoldC Official GitHub & Wiki', kind: 'Official Spec & Compiler (MIT)', url: 'https://github.com/lhartikk/ArnoldC' },
        { name: 'ArnoldC Language Grammar Reference', kind: 'Official Wiki', url: 'https://github.com/lhartikk/ArnoldC/wiki/ArnoldC' },
        { name: 'Esolangs Wiki — ArnoldC', kind: 'Open Community Reference', url: 'https://esolangs.org/wiki/ArnoldC' }
      ]
    },
    rockstar: {
      code: 'CS 485',
      track: 'Esoteric & Artistic',
      hours: '15–20 hrs',
      prereq: 'Basic imperative programming',
      summary: 'A full course in Dylan Beattie\'s Rockstar: a dynamically typed language designed to create programs that are simultaneously valid 1980s rock ballads, featuring poetic number literals (word lengths mod 10), pronoun variables, blank-line blocks, and functional lyrics.',
      outcomes: [
        'Use common, proper, and pronoun variables (it/she/they) cleanly across lyrical statements',
        'Encode and decode poetic number literals using word lengths modulo 10 and decimal periods',
        'Write idiomatic arithmetic, Put/Let assignments, Build up/Knock down, and Shout/Say I/O',
        'Structure conditionals, While/Until loops, and blank-line block termination without braces',
        'Write modular Rockstar functions (takes/Give back), array Rock/Roll pipelines, and FizzBuzz ballads'
      ],
      resources: [
        { name: 'Rockstar Official Specification', kind: 'Official Spec (MIT)', url: 'https://codewithrockstar.com/docs' },
        { name: 'Rockstar GitHub Repository', kind: 'Open-Source Spec & Reference', url: 'https://github.com/RockstarLang/rockstar' },
        { name: 'Esolangs Wiki — Rockstar', kind: 'Open Community Reference', url: 'https://esolangs.org/wiki/Rockstar' }
      ]
    },
    emojicode: {
      code: 'CS 486',
      track: 'Esoteric & Artistic',
      hours: '18–24 hrs',
      prereq: 'Basic object-oriented programming (classes, types, methods)',
      summary: 'A university-grade course in Emojicode: a real, LLVM-compiled, statically typed, object-oriented language whose syntax is built from Unicode emoji, complete with immutability by default, generics, optionals, error handling, and protocols.',
      outcomes: [
        'Write statically typed Emojicode programs with 🏁 entry blocks, 🔤 strings, and 💭 comments',
        'Distinguish immutable bindings (➡️) from mutable variables (🖍🆕) across primitive types',
        'Control execution with ↪️/🙅 branches, 🔁 while loops, 🔂 for-in loops, and 🍿/🍯 collections',
        'Design classes (🐇), initializers (🆕), methods (❗️), and protocols (🐊)',
        'Handle nullability and failures safely with optional types (🍬), 🍺 unwrapping, and 🚨 errors'
      ],
      resources: [
        { name: 'Emojicode Official Documentation', kind: 'Official Reference', url: 'https://www.emojicode.org/docs/reference/' },
        { name: 'Emojicode Compiler Source (GitHub)', kind: 'Open-Source LLVM Compiler (Artistic-2.0)', url: 'https://github.com/emojicode/emojicode' },
        { name: 'Esolangs Wiki — Emojicode', kind: 'Open Community Reference', url: 'https://esolangs.org/wiki/Emojicode' }
      ]
    },
    chicken: {
      code: 'CS 487',
      track: 'Esoteric & Artistic',
      hours: '12–16 hrs',
      prereq: 'Basic stack machines and ASCII character codes',
      summary: 'A systems-oriented deep dive into Torbjörn Söderstedt\'s Chicken: a single-word, stack-based bytecode language where the number of occurrences of "chicken" per line encodes one of 10 opcodes or a literal push (N - 10), operating over a unified self-modifiable memory array.',
      outcomes: [
        'Translate line-by-line counts of the word "chicken" into exact VM opcodes (0–9 and push N-10)',
        'Trace Chicken\'s unified stack/memory model: [0] stack ref, [1] input, [2..k] code, [k+1..] stack',
        'Perform arithmetic, string concatenation, ASCII char conversion (9), and memory load/store (6/7)',
        'Implement conditional branching and loops using compare (5) and relative jump (8)',
        'Write a mnemonic assembler/disassembler for Chicken and analyze self-modifying Chicken code'
      ],
      resources: [
        { name: 'Chicken Official Specification & VM', kind: 'Official Reference', url: 'https://torso.me/chicken' },
        { name: 'Esolangs Wiki — Chicken', kind: 'Open Community Reference', url: 'https://esolangs.org/wiki/Chicken' },
        { name: 'Doug Zongker — "Chicken Chicken Chicken" (Parody Paper)', kind: 'Original Inspiration', url: 'https://isotropic.org/papers/chicken.pdf' }
      ]
    }
  };

  const units = {
    spl: [
      ['The Play Structure & Dramatis Personae', 'title; Dramatis Personae; character variables; Enter/Exit/Exeunt; two characters on stage', 'sp1 sp2 sp4 sp5 sp6', {
        overview: 'Every SPL program begins with a title ending in a period, followed by Dramatis Personae declaring variables as genuine Shakespearean characters (e.g., Romeo, Juliet, Hamlet). Computation happens strictly through dialogue between two characters currently on stage.',
        syntax: 'The Infamous Hello World Program.\n\nRomeo, a young man with a remarkable patience.\nJuliet, a likewise young woman of remarkable grace.\n\nAct I: Hamlet\'s insult and flattery.\nScene I: The insulting of Romeo.\n[Enter Romeo and Juliet]',
        pitfalls: 'Only names from Shakespeare\'s real plays are valid variables! Also, having fewer or more than 2 characters on stage when a line of dialogue addresses "you" causes a runtime error.'
      }],
      ['Constants, Nouns & Adjectives (2^k)', 'positive nouns (+1); negative nouns (-1); neutral nouns (0); adjective doubling (2^k); Thou art assignment', 'sp7 sp8 sp9 sp10 spP1', {
        overview: 'SPL has no numeric digits. Instead, positive nouns equal +1, negative nouns equal -1, and neutral nouns equal 0. Each adjective prepended to a noun multiplies its value by 2, so k adjectives before a positive noun yield 2^k.',
        syntax: 'Juliet:\n You are as lovely as a rose!  // +1\n Thou art a cute sweet charming angel!  // 2^3 * 1 = 8\n You are as vile as a rotten toad!  // 2^1 * (-1) = -2',
        pitfalls: 'Be careful with noun polarity: a negative adjective on a positive noun still multiplies by 2 (only the noun\'s polarity sets the sign), and adjectives do not stack across separate nouns.'
      }],
      ['Arithmetic & Stage I/O', 'sum/difference/product/quotient/remainder; square/cube/sqrt; Open your heart; Speak your mind; Listen to your heart', 'sp11 sp12 sp13 sp14 sp15', {
        overview: 'SPL expresses math in prefix English phrases like "the sum of X and Y" or "the product of X and Y". Output uses "Open your heart!" for integers and "Speak your mind!" for ASCII characters; input uses "Listen to your heart!" (int) and "Open your mind!" (char).',
        syntax: 'Romeo:\n You are the sum of thyself and a brave noble king!\n Open your heart!   // print Juliet\'s integer value\n Speak your mind!   // print Juliet\'s ASCII character',
        pitfalls: 'Every statement in SPL affects the LISTENER, not the speaker! When Romeo says "Open your heart!", Juliet prints her value.'
      }],
      ['Acts, Scenes & Conditional Jumps', 'Roman numeral labels; Am I as good as you?; better/worse comparisons; If so / If not; Let us proceed to Scene', 'sp3 sp16 sp17 sp18 spP2', {
        overview: 'Acts and Scenes with Roman numerals act as goto labels. Characters ask yes/no questions ("Am I as good as you?", "Art thou better than nothing?") that set an internal boolean flag, tested by "If so," or "If not," followed by "let us proceed to Scene ...".',
        syntax: 'Scene II: The countdown.\nJuliet:\n Art thou better than nothing?\n If so, let us proceed to Scene II.',
        pitfalls: 'Jumping to "Scene II" stays inside the current Act; to jump across Acts you must name the Act ("let us return to Act I").'
      }],
      ['Character Stacks (Remember & Recall)', 'LIFO stacks per character; Remember me/thyself; Recall ignored text; reversing sequences; pronouns', 'sp19 sp20 sp21 sp22 sp23', {
        overview: 'Every character is actually a LIFO stack of signed integers, with their current value as the top register. "Remember X!" pushes X onto the listener\'s stack, and "Recall ..." pops the top value into the listener (all words after "Recall" are ignored!).',
        syntax: 'Romeo:\n Remember thyself!       // push Juliet\'s current value\n Recall your tragic past! // pop top of Juliet\'s stack',
        pitfalls: 'Forgetting to push before recalling pops from an empty stack and crashes at runtime. Also remember "me/myself" refers to the speaker while "you/thyself" refers to the listener.'
      }],
      ['Multi-Character Casts, Compilers & Internals', 'stage swapping; spl2c C transpiler; Turing completeness; parser quirks; ASCII algorithms', 'sp24 sp25 sp26 sp27 spP3', {
        overview: 'Large SPL programs juggle 3+ characters using [Exit ...] and [Enter ...] so the right pair is on stage. The reference compiler spl2c translates every play directly into C using stack structs, proving SPL is a full Turing-complete language.',
        syntax: '[Exit Romeo]\n[Enter Hamlet]\nHamlet:\n You are the sum of thyself and me!\n[Exeunt]',
        pitfalls: 'Never leave three characters on stage during dialogue—SPL cannot tell whom "you" addresses. Use [Exeunt] to clear the entire stage cleanly.'
      }]
    ],
    chef: [
      ['Recipe Anatomy & Ingredients', 'recipe title; comments; Ingredients list; dry vs liquid measures; numeric vs character values', 'ch1 ch2 ch4 ch5 ch6', {
        overview: 'A Chef program is formatted like a cookbook recipe: a Title, optional comments, an Ingredients list declaring initial variable values, a Method of instructions, and a Serves N output footer. Dry measures store numbers; liquid measures print as characters.',
        syntax: 'Hello World Souffle.\n\nIngredients.\n72 g haricot beans\n101 ml milk\n\nMethod.\n...\n\nServes 1.',
        pitfalls: 'Blank lines separate sections in Chef! Missing a blank line between Ingredients and Method causes the parser to reject the recipe.'
      }],
      ['Mixing Bowls, Baking Dishes & Method', '1-indexed mixing bowls; baking dishes; Put; Fold; Pour; Serves N', 'ch3 ch7 ch8 ch9 chP1', {
        overview: 'Mixing bowls are 1-indexed LIFO stacks (defaulting to the 1st mixing bowl). Put pushes an ingredient onto a bowl, Fold pops the top into an ingredient, Pour copies a bowl into a baking dish (preserving order), and Serves N prints the first N baking dishes top-to-bottom.',
        syntax: 'Put haricot beans into the mixing bowl.\nPour contents of the mixing bowl into the baking dish.\n\nServes 1.',
        pitfalls: 'Pour COPIES the mixing bowl onto the baking dish without emptying the mixing bowl, and Serves prints from the TOP of the baking dish downward (LIFO)!'
      }],
      ['Culinary Arithmetic & Input', 'Add (+); Remove (-); Combine (*); Divide (/); Take from refrigerator; Add dry ingredients', 'ch10 ch11 ch12 ch13 ch14', {
        overview: 'Arithmetic mutates the top value of a mixing bowl using an ingredient: Add (+), Remove (-), Combine (*), and Divide (/). "Take ingredient from refrigerator." reads a number from standard input, and "Add dry ingredients." sums all dry ingredients and pushes the total.',
        syntax: 'Put flour into the mixing bowl.\nAdd sugar to the mixing bowl.\nCombine butter into the mixing bowl.\nTake eggs from refrigerator.',
        pitfalls: 'Remove subtracts the ingredient FROM the top of the mixing bowl (top - ingredient), and Divide computes (top / ingredient), not the reverse!'
      }],
      ['Liquefy, Stir & Stack Manipulation', 'Liquefy ingredient; Liquefy contents of bowl; Stir for N minutes; Stir ingredient; Mix well; Clean', 'ch15 ch16 ch17 ch18 chP2', {
        overview: 'Liquefy turns a dry (numeric) ingredient or an entire mixing bowl into liquid (Unicode/ASCII character) values so Serves prints letters instead of numbers. Stir rotates the top element down N positions in the bowl, Mix randomly shuffles the bowl, and Clean empties it.',
        syntax: 'Liquefy contents of the mixing bowl.\nStir the mixing bowl for 2 minutes.\nClean the mixing bowl.',
        pitfalls: 'If you forget to Liquefy dry ASCII codes before Pouring into the baking dish, Serves 1 prints raw numbers like "72 105" instead of "Hi".'
      }],
      ['Verb Loops & Control Flow', 'Verb the ingredient; Verb until verbed; optional decrement; Set aside break; Refrigerate halt', 'ch19 ch20 ch21 ch22 ch23', {
        overview: 'Loops begin with "<Verb> the <ingredient>." (testing if ingredient != 0) and end with "<Verb> [the <ing2>] until <verbed>." which optionally decrements ing2 and jumps back to the matching verb. "Set aside." breaks out of the loop, and "Refrigerate [for N hours]." halts immediately.',
        syntax: 'Sift the flour.\nPut flour into the mixing bowl.\nSift the flour until sifted.',
        pitfalls: 'The closing verb must match the opening verb\'s past participle stem, and omitting the ingredient in the closing line skips the automatic decrement (requiring you to modify the counter manually).'
      }],
      ['Sous-Chefs (Functions) & Dual-Purpose Recipes', 'Serve with auxiliary recipe; bowl/dish copying; return stack merge; recursion; edible polyglots', 'ch24 ch25 ch26 ch27 chP3', {
        overview: 'Auxiliary recipes declared after the main recipe act as subroutines called via "Serve with <auxiliary-recipe>.". The sous-chef receives copies of all mixing bowls and baking dishes, and upon finishing, its 1st mixing bowl is poured onto the caller\'s 1st mixing bowl.',
        syntax: 'Serve with caramel sauce.\n\nCaramel sauce.\n\nIngredients.\n...\nMethod.\n...',
        pitfalls: 'Only the sous-chef\'s 1st mixing bowl is returned to the caller! Changes to other bowls or baking dishes inside the sous-chef are discarded unless the sous-chef calls Refrigerate.'
      }]
    ],
    lolcode: [
      ['HAI 1.2, Comments & Variables', 'HAI 1.2; KTHXBYE; BTW/OBTW..TLDR comments; I HAS A; ITZ; R reassignment; IT register', 'lo1 lo2 lo3 lo4 lo5', {
        overview: 'Every LOLCODE 1.2 program starts with HAI 1.2 and ends with KTHXBYE. Variables are declared with I HAS A name (optionally initialized with ITZ value) and reassigned with R. Any bare expression automatically stores its result in the implicit variable IT.',
        syntax: 'HAI 1.2\n  BTW single-line comment\n  I HAS A score ITZ 10\n  score R 25\n  VISIBLE score\nKTHXBYE',
        pitfalls: 'OBTW ... TLDR multi-line comments must start on their own line (or after a comma separator), and variable names cannot contain spaces.'
      }],
      ['Types, Casting & Strings (YARN)', 'NOOB; TROOF (WIN/FAIL); NUMBR; NUMBAR; YARN; MAEK casting; SMOOSH; GIMMEH', 'lo6 lo7 lo8 lo9 loP1', {
        overview: 'LOLCODE has five types: NOOB (untyped/null), TROOF (WIN/FAIL), NUMBR (int), NUMBAR (float), and YARN (string). Cast values with MAEK x A TYPE or mutate in place with x IS NOW A TYPE. Concatenate strings with SMOOSH ... MKAY and read input with GIMMEH.',
        syntax: 'I HAS A name\nGIMMEH name\nVISIBLE SMOOSH "HAI " AN name AN ":)" MKAY',
        pitfalls: 'LOLCODE uses colon escapes inside YARNs (:), :>, ::, :") instead of backslashes! And forgetting MKAY at the end of SMOOSH can swallow the rest of the line.'
      }],
      ['Prefix Math & Boolean Logic', 'SUM OF; DIFF OF; PRODUKT OF; QUOSHUNT OF; MOD OF; BIGGR/SMALLR OF; BOTH/EITHER/WON OF; BOTH SAEM/DIFFRINT', 'lo10 lo11 lo12 lo13 lo14', {
        overview: 'All binary operators in LOLCODE use prefix notation separated by AN (e.g., SUM OF 3 AN 4). Comparisons use BOTH SAEM (==) and DIFFRINT (!=); inequalities combine them with BIGGR OF or SMALLR OF. Variadic boolean ALL OF and ANY OF end with MKAY.',
        syntax: 'I HAS A x ITZ SUM OF 10 AN PRODUKT OF 2 AN 5\nBOTH SAEM x AN 20\nALL OF WIN AN NOT FAIL MKAY',
        pitfalls: 'LOLCODE has no < or > keyword! To test x > y, check BOTH SAEM x AN BIGGR OF x AN y (combined with DIFFRINT x AN y for strict >).'
      }],
      ['Conditionals & Switch (O RLY? / WTF?)', 'IT evaluation; O RLY?; YA RLY; MEBBE; NO WAI; OIC; WTF?; OMG; OMGWTF; GTFO', 'lo15 lo16 lo17 lo18 loP2', {
        overview: 'Conditionals test the implicit IT variable! Evaluate an expression on the line before O RLY?, then branch with YA RLY (if true), MEBBE expr (else if), NO WAI (else), and close with OIC. Multi-way switches use WTF? with OMG literal cases, GTFO to break, and OMGWTF as default.',
        syntax: 'BOTH SAEM n AN 0\nO RLY?\n  YA RLY\n    VISIBLE "ZERO"\n  NO WAI\n    VISIBLE "NONZERO"\nOIC',
        pitfalls: 'In a WTF? switch, OMG cases fall through just like C\'s switch unless you include GTFO!'
      }],
      ['Loops (IM IN YR ... IM OUTTA YR)', 'IM IN YR label; UPPIN/NERFIN YR; TIL/WILE; GTFO break; nested loops', 'lo19 lo20 lo21 lo22 lo23', {
        overview: 'Loops start with IM IN YR <label> [UPPIN|NERFIN YR <var>] [TIL|WILE <expr>] and close with IM OUTTA YR <label>. UPPIN increments and NERFIN decrements the loop variable after each iteration; TIL loops until true, WILE loops while true.',
        syntax: 'IM IN YR loop UPPIN YR i TIL BOTH SAEM i AN 5\n  VISIBLE i\nIM OUTTA YR loop',
        pitfalls: 'The loop variable declared in UPPIN YR i is local to the loop and starts at 0! Also, the closing label after IM OUTTA YR must exactly match the opening label.'
      }],
      ['Functions, Scoping & I/O Internals', 'HOW IZ I; YR args; FOUND YR; IF U SAY SO; I IZ ... MKAY; CAN HAS STDIO?; VISIBLE !', 'lo24 lo25 lo26 lo27 loP3', {
        overview: 'Functions are defined with HOW IZ I name [YR p1 [AN YR p2 ...]], return values via FOUND YR expr (or NOOB via GTFO), and end with IF U SAY SO. Call them with I IZ name YR a AN YR b MKAY. Trailing ! on VISIBLE suppresses the newline.',
        syntax: 'HOW IZ I dbl YR n\n  FOUND YR PRODUKT OF n AN 2\nIF U SAY SO\nVISIBLE I IZ dbl YR 7 MKAY',
        pitfalls: 'Functions in LOLCODE 1.2 do NOT see outer variables unless passed as parameters—every function has an isolated scope.'
      }]
    ],
    arnoldc: [
      ['Showtime, Printing & Variables', 'IT\'S SHOWTIME; YOU HAVE BEEN TERMINATED; TALK TO THE HAND; HEY CHRISTMAS TREE; YOU SET US UP; @NO PROBLEMO / @I LIED', 'ar1 ar2 ar3 ar4 ar5', {
        overview: 'Every ArnoldC program runs inside IT\'S SHOWTIME ... YOU HAVE BEEN TERMINATED. Output uses TALK TO THE HAND, and 16-bit integer variables are declared with HEY CHRISTMAS TREE name followed by YOU SET US UP value (using @NO PROBLEMO for 1 and @I LIED for 0).',
        syntax: 'IT\'S SHOWTIME\n  HEY CHRISTMAS TREE hp\n  YOU SET US UP 100\n  TALK TO THE HAND hp\nYOU HAVE BEEN TERMINATED',
        pitfalls: 'ArnoldC keywords are strictly UPPERCASE and must match the exact film quotes—even a missing apostrophe in IT\'S SHOWTIME fails to parse.'
      }],
      ['Assignment Blocks & Arithmetic', 'GET TO THE CHOPPER; HERE IS MY INVITATION; GET UP; GET DOWN; YOU\'RE FIRED; HE HAD TO SPLIT; I LET HIM GO; ENOUGH TALK', 'ar6 ar7 ar8 ar9 arP1', {
        overview: 'All assignments and math happen inside a GET TO THE CHOPPER var ... ENOUGH TALK block. HERE IS MY INVITATION loads the initial value, and each subsequent operator line updates the running accumulator strictly top-to-bottom (no operator precedence!).',
        syntax: 'GET TO THE CHOPPER x\n  HERE IS MY INVITATION 10\n  GET UP 5\n  YOU\'RE FIRED 2\nENOUGH TALK  // (10 + 5) * 2 = 30',
        pitfalls: 'There is NO PEMDAS precedence in ArnoldC! Operations execute strictly sequentially from top to bottom inside the CHOPPER block.'
      }],
      ['Comparisons & Boolean Logic', 'YOU ARE NOT YOU YOU ARE ME (==); LET OFF SOME STEAM BENNET (>); CONSIDER THAT A DIVORCE (||); KNOCK KNOCK (&&); deriving < and !=', 'ar10 ar11 ar12 ar13 ar14', {
        overview: 'Comparisons and boolean operators live inside GET TO THE CHOPPER blocks and yield 1 (@NO PROBLEMO) or 0 (@I LIED). ArnoldC provides ==, >, ||, and && natively; you derive != by comparing equality with @I LIED, and a < b by testing b > a.',
        syntax: 'GET TO THE CHOPPER isBig\n  HERE IS MY INVITATION score\n  LET OFF SOME STEAM BENNET 50\nENOUGH TALK',
        pitfalls: 'Remember that LET OFF SOME STEAM BENNET tests strictly greater than (>), not >=. Swap operands to test less-than!'
      }],
      ['Conditionals & Loops', 'BECAUSE I\'M GOING TO SAY PLEASE; BULLSHIT; YOU HAVE NO RESPECT FOR LOGIC; STICK AROUND; CHILL', 'ar15 ar16 ar17 ar18 arP2', {
        overview: 'Conditionals test an integer variable (nonzero = true) using BECAUSE I\'M GOING TO SAY PLEASE var, an optional BULLSHIT else-branch, and YOU HAVE NO RESPECT FOR LOGIC to close. While loops use STICK AROUND cond ... CHILL.',
        syntax: 'STICK AROUND keepGoing\n  TALK TO THE HAND count\n  GET TO THE CHOPPER count\n    HERE IS MY INVITATION count\n    GET DOWN 1\n  ENOUGH TALK\n  GET TO THE CHOPPER keepGoing\n    HERE IS MY INVITATION count\n    LET OFF SOME STEAM BENNET 0\n  ENOUGH TALK\nCHILL',
        pitfalls: 'You cannot put an expression directly after STICK AROUND or BECAUSE I\'M GOING TO SAY PLEASE—you must first compute a boolean variable in a GET TO THE CHOPPER block.'
      }],
      ['Methods & Return Values', 'LISTEN TO ME VERY CAREFULLY; I NEED YOUR CLOTHES...; GIVE THESE PEOPLE AIR; I\'LL BE BACK; HASTA LA VISTA, BABY; DO IT NOW; GET YOUR ASS TO MARS', 'ar19 ar20 ar21 ar22 ar23', {
        overview: 'Methods are declared outside IT\'S SHOWTIME with LISTEN TO ME VERY CAREFULLY name and closed with HASTA LA VISTA, BABY. Add GIVE THESE PEOPLE AIR for non-void methods, return with I\'LL BE BACK val, call with DO IT NOW, and capture the result with GET YOUR ASS TO MARS var.',
        syntax: 'LISTEN TO ME VERY CAREFULLY doubleIt\n  I NEED YOUR CLOTHES YOUR BOOTS AND YOUR MOTORCYCLE n\n  GIVE THESE PEOPLE AIR\n  GET TO THE CHOPPER n\n    HERE IS MY INVITATION n\n    YOU\'RE FIRED 2\n  ENOUGH TALK\n  I\'LL BE BACK n\nHASTA LA VISTA, BABY',
        pitfalls: 'Forgetting GIVE THESE PEOPLE AIR on a method that uses I\'LL BE BACK causes a JVM bytecode generation error.'
      }],
      ['Input, JVM Bytecode & Compiler Design', 'reading user input; Parboiled PEG parser; ASM JVM bytecode; stack frames; recursive methods', 'ar24 ar25 ar26 ar27 arP3', {
        overview: 'ArnoldC isn\'t merely an interpreter—its Scala compiler parses quotes with Parboiled and emits real JVM .class bytecode using the ASM library. User integer input uses the classic Kindergarten Cop quote via GET YOUR ASS TO MARS + DO IT NOW.',
        syntax: 'GET YOUR ASS TO MARS age\nDO IT NOW I WANT TO ASK YOU A BUNCH OF QUESTIONS AND I WANT TO HAVE THEM ANSWERED IMMEDIATELY',
        pitfalls: 'Because ArnoldC compiles to JVM 32-bit/16-bit integer slots, all variables are integers—strings only exist as literals passed to TALK TO THE HAND.'
      }]
    ],
    rockstar: [
      ['Lyrics, Output & Variables', 'Say/Shout/Whisper/Scream; common variables; proper variables; pronoun variables (it/she/they)', 'rs1 rs2 rs4 rs5 rs6', {
        overview: 'Created by Dylan Beattie, Rockstar programs are valid 1980s rock ballads. Output uses Say/Shout/Whisper/Scream. Variables come in three flavors: common (article + word, like "my heart"), proper (Capitalized words, like "Tommy"), and pronouns (it, she, he, they) referencing the most recently named variable.',
        syntax: 'My heart is 10\nShout my heart\nShout it',
        pitfalls: 'Pronouns always bind to the most recently referenced variable—including inside conditions or expressions—so track the last variable name carefully!'
      }],
      ['Poetic Number & String Literals', 'poetic number literals (word length mod 10); decimals; apostrophes ignored; says strings; mysterious/nothing/true/false', 'rs3 rs7 rs8 rs9 rsP1', {
        overview: 'After is/was/were/are, a poetic number literal encodes each word\'s letter count modulo 10 as a digit (a 10-letter word is 0!). A period inserts a decimal point, and apostrophes are ignored. Poetic strings use "says" (everything to end of line is the string).',
        syntax: 'Tommy was a lovestruck ladykiller   // 1, 10%10=0, 10%10=0 -> 100\nGina says hold on to what we got    // string literal',
        pitfalls: 'Hyphens and punctuation other than periods are stripped when counting letters in poetic numbers, and a 10-letter word encodes 0, NOT 10!'
      }],
      ['Assignment & Rock Arithmetic', 'Put ... into; Let ... be; Build up / Knock down; plus/with; minus/without; times/of; over/between', 'rs10 rs11 rs12 rs13 rs14', {
        overview: 'Assign expressions with "Put <expr> into <var>" or "Let <var> be <expr>". Increment with "Build <var> up" (each extra "up" adds 1) and decrement with "Knock <var> down". Arithmetic supports poetic synonyms: with (+), without (-), of (*), and over (/).',
        syntax: 'Put 5 into my soul\nBuild my soul up\nPut my soul of 2 into the fire\nShout the fire  // 12',
        pitfalls: '"Put X into Y" puts the value FIRST and destination SECOND, whereas "Let Y be X" puts the destination FIRST!'
      }],
      ['Conditionals, Comparisons & Blocks', 'If/Else; blank line closes block; is / ain\'t; higher/lower than; as high/low as; and/or/not', 'rs15 rs16 rs17 rs18 rsP2', {
        overview: 'Rockstar has no braces or end keywords: blocks opened by If, Else, While, Until, or function headers are closed by a BLANK LINE (or end of file). Comparisons read like lyrics: "is", "ain\'t", "is higher than", "is lower than", "is as high as".',
        syntax: 'If Tommy is higher than 10\nShout "Rock on"\nElse\nShout "Too quiet"\n\nShout "Done"',
        pitfalls: 'A single stray blank line prematurely closes your If or While block! Conversely, forgetting a blank line leaves subsequent statements trapped inside the block.'
      }],
      ['Loops & Functions', 'While / Until; Break it down; Take it to the top; takes; Give back; taking calls', 'rs19 rs20 rs21 rs22 rs23', {
        overview: 'Loops use "While <cond>" or "Until <cond>", with "Break it down" (break) and "Take it to the top" (continue). Functions are declared as "<Name> takes <p1> and <p2>", return with "Give back <expr>", and are called via "<Name> taking <a1>, <a2>".',
        syntax: 'Midnight takes your heart and your soul\nGive back your heart with your soul\n\nShout Midnight taking 3, 4',
        pitfalls: 'Function arguments in a call are separated by commas, &, or \'n\'—not "and" if it would be parsed as boolean AND inside an expression!'
      }],
      ['Arrays, Strings, Cast & Ballad Craft', 'Rock (push); Roll (pop); Cut (split); Join; Cast (ASCII/parse); Listen to; Rockstar 1.0 vs 2.0', 'rs24 rs25 rs26 rs27 rsP3', {
        overview: 'Rockstar supports dynamic arrays via Rock (push) and Roll (pop/shift), string splitting with Cut, joining with Join, ASCII/number conversion with Cast, and stdin via Listen to. Mastering poetic aliases lets you write FizzBuzz that reads like an actual Bon Jovi song.',
        syntax: 'Rock the list with 10\nRock the list with 20\nRoll the list into first\nCast 65 into letter',
        pitfalls: 'Roll removes from the FRONT of an array (queue/shift semantics) in Rockstar 1.0, not the back!'
      }]
    ],
    emojicode: [
      ['Compiled Emoji & Program Entry', 'LLVM-compiled OOP; 🏁 🍇...🍉 start block; 😀 🔤...🔤❗️ print; 💭 comments; 📦 packages', 'em1 em2 em3 em4 em5', {
        overview: 'Emojicode is a statically typed, LLVM-compiled object-oriented language whose entire grammar uses Unicode emoji. Execution begins in the 🏁 🍇 ... 🍉 block, strings are enclosed in 🔤...🔤, and printing uses 😀 ... ❗️.',
        syntax: '🏁 🍇\n  💭 Print a greeting\n  😀 🔤Hello, Emojicode!🔤❗️\n🍉',
        pitfalls: 'Every method call—including 😀 (print)—MUST end with the ❗️ exclamation terminator so the parser knows where the argument list ends.'
      }],
      ['Variables, Mutability & Primitive Types', '➡️ immutable binding; 🖍🆕 mutable var; 🔢 int; 💯 float; 👌 bool (👍/👎); 🔡 string; 🧲 interpolation', 'em6 em7 em8 em9 emP1', {
        overview: 'Variables are immutable by default and declared with value-first syntax: `42 ➡️ answer`. Mutable variables require the crayon emoji `🖍🆕 count` and reassign via `10 ➡️ 🖍count`. Embed expressions in strings using magnet delimiters `🧲expr🧲`.',
        syntax: '10 ➡️ x\n🖍🆕 y\n5 ➡️ 🖍y\n😀 🔤Sum: 🧲x ➕ y🧲🔤❗️',
        pitfalls: 'Assignment flows LEFT-TO-RIGHT (`value ➡️ variable`), the opposite of C/Python! Trying to mutate a variable declared without 🖍🆕 is a compile-time error.'
      }],
      ['Operators & Control Flow', '➕ ➖ ✖️ ➗ 🚮; ◀️ ▶️ 🙌 😛; 🤝 👐 ❗️; ↪️ if; 🙅↪️ else if; 🙅 else', 'em10 em11 em12 em13 em14', {
        overview: 'Emojicode provides infix math (➕ ➖ ✖️ ➗ 🚮), comparisons (◀️ ▶️ 🙌 😛), and booleans (🤝 AND, 👐 OR, ❗️ NOT). Conditionals use ↪️ (if), 🙅↪️ (else if), and 🙅 (else) with grape/watermelon blocks 🍇 ... 🍉.',
        syntax: '↪️ score ▶️ 90 🍇\n  😀 🔤A🔤❗️\n🍉 🙅 🍇\n  😀 🔤Keep going🔤❗️\n🍉',
        pitfalls: 'Emojicode is strictly typed: you cannot add an integer (🔢) and a float (💯) implicitly, nor use an integer as a boolean condition in ↪️.'
      }],
      ['Loops & Collections', '🔁 while; 🔂 for-in; 🍿...🍆 lists; 🍯...🍆 dictionaries; ⏩ ranges', 'em15 em16 em17 em18 emP2', {
        overview: 'Use 🔁 cond 🍇 ... 🍉 for while loops and 🔂 item collection 🍇 ... 🍉 for iteration. Lists are written 🍿 a b c 🍆 (popcorn to eggplant), dictionaries 🍯 🔤k🔤 v 🍆, and integer ranges ⏩ start stop ❗️.',
        syntax: '🔂 i ⏩ 1 5 ❗️ 🍇\n  😀 🔤🧲i🧲🔤❗️\n🍉',
        pitfalls: 'Ranges ⏩ 1 5 ❗️ are half-open (1, 2, 3, 4—stopping before 5), and elements inside 🍿...🍆 are space-separated without commas.'
      }],
      ['Classes, Methods & Initializers', '🐇 class; 🆕 initializer; ❗️ method; ↩️ return; 🐕 self; object instantiation', 'em19 em20 em21 em22 em23', {
        overview: 'Classes are declared with 🐇 Name 🍇 ... 🍉, initialized with 🆕, and define methods using ❗️ name param type ➡️ returnType 🍇 ... 🍉. Inside a method, 🐕 refers to the current instance, and ↩️ returns a value.',
        syntax: '🐇 Greeter 🍇\n  🆕 🍇 🍉\n  ❗️ hi 🍇\n    😀 🔤Hi!🔤❗️\n  🍉\n🍉',
        pitfalls: 'Method calls use prefix receiver syntax: `methodName object arg1 arg2 ❗️`—the method name comes BEFORE the object!'
      }],
      ['Optionals, Error Handling & Protocols', '🍬 optional; 🤷 no value; 🍺 unwrap; 🚨 error methods; 🐊 protocols; 🐚 generics', 'em24 em25 em26 em27 emP3', {
        overview: 'Null safety is built into the type system: `🍬🔡` is an optional string that may hold `🤷` (nothing). Safely unwrap with `↪️ val 🍺 opt 🍇 ... 🍉`. Protocols (`🐊`), generics (`🐚`), and checked errors (`🚨`) enable full-scale software engineering in emoji.',
        syntax: '🍬🔡 ➡️ maybeName\n↪️ name 🍺 maybeName 🍇\n  😀 name❗️\n🍉',
        pitfalls: 'Using `🍺 opt` directly outside an `↪️` binding force-unwraps and panics at runtime if the value is `🤷`.'
      }]
    ],
    chicken: [
      ['The Single-Word Language', 'only "chicken"; line count = opcode; empty line = 0 (exit); Doug Zongker inspiration', 'ck1 ck2 ck3 ck4 ck5', {
        overview: 'Chicken (by Torbjörn Söderstedt) allows only one token: "chicken" (plus spaces and newlines). The interpreter counts how many times "chicken" appears on each line—that integer is the bytecode instruction for that line, with a blank line encoding 0 (exit).',
        syntax: 'chicken              // 1: push "chicken"\nchicken chicken      // 2: add\n                     // 0: exit',
        pitfalls: 'Trailing spaces don\'t matter, but an accidental blank line in the middle of your program encodes opcode 0 and halts execution early!'
      }],
      ['The 10 Core Opcodes & Push Literals', '0=exit; 1=chicken; 2=add; 3=sub; 4=mul; 5=cmp; 6=load; 7=store; 8=jump; 9=char; 10+=push N-10', 'ck6 ck7 ck8 ck9 ckP1', {
        overview: 'Opcodes 0–9 are VM instructions (0=axe/exit, 1=push "chicken", 2=add, 3=sub, 4=mul, 5=compare, 6=load, 7=store, 8=jump, 9=char). Any line with N >= 10 chickens pushes the literal integer (N - 10) onto the stack!',
        syntax: '// Push 3 (13 chickens), push 4 (14 chickens), add (2 chickens)\n(13 chickens)\n(14 chickens)\nchicken chicken',
        pitfalls: 'Because literal N requires N + 10 chickens, pushing 0 takes 10 chickens—not 0 chickens (0 chickens is exit!).'
      }],
      ['Stack & Unified Memory Architecture', 'stack[0]=self; stack[1]=input; stack[2..k]=code; stack[k+1..]=data stack; load (6); store (7)', 'ck10 ck11 ck12 ck13 ck14', {
        overview: 'Chicken\'s VM stores EVERYTHING in one unified array: index 0 points to the array itself, index 1 holds the user input string, indices 2..codeEnd hold the program\'s opcodes, and the runtime stack grows immediately after the code!',
        syntax: '// load (6) consumes the NEXT instruction as source:\n// 0 = load from stack, 1 = load from input string\n(6 chickens)   // load\n(0 chickens)   // source = stack (address popped from stack)',
        pitfalls: 'Opcode 6 (load) is the ONLY two-line instruction in Chicken! Its second line is an immediate flag (0=stack, 1=input), NOT an exit command even when it is 0 chickens.'
      }],
      ['Character Output, Strings & Self-Hosting', '9=char (ASCII); 2=add concatenates strings; 1=push "chicken"; top-of-stack return value', 'ck15 ck16 ck17 ck18 ckP2', {
        overview: 'Chicken has no print opcode—instead, when opcode 0 executes, the VM outputs the top value on the stack. Opcode 9 converts an integer to its ASCII character, and opcode 2 (add) concatenates strings whenever either operand is a string.',
        syntax: '// Push 65 (75 chickens) -> char (9 chickens) -> exit (0)\n// Result: "A"',
        pitfalls: 'Remember stack order for subtraction and string concatenation: `a` pushed first, then `b` pushed second: `add` computes `a + b` and `sub` computes `a - b`.'
      }],
      ['Comparisons & Conditional Jumps', '5=compare (==); 8=jump (relative offset); truthy/falsy; if-branches; backward loops', 'ck19 ck20 ck21 ck22 ck23', {
        overview: 'Opcode 5 (compare) pops b and a, pushing 1 if a == b else 0 (false). Opcode 8 (jump) pops a relative offset and a condition: if the condition is truthy, the VM adds the offset to the instruction pointer (IP), enabling forward skips and backward loops.',
        syntax: '// Compare top two values, then jump +3 lines if equal\n(5 chickens)   // compare\n(13 chickens)  // push +3 offset\n(8 chickens)   // jump if truthy',
        pitfalls: 'Jump pops the OFFSET first (top of stack) and the CONDITION second! Pushing them in the wrong order jumps by the boolean value.'
      }],
      ['Compiling & Assembling Chicken', 'mnemonic assembler; computing large constants via mul; self-modifying code; Turing completeness', 'ck24 ck25 ck26 ck27 ckP3', {
        overview: 'Writing 75 chickens on one line is fragile, so real Chicken programmers write assembly mnemonics (PUSH, ADD, MUL, CHAR, JMP) and compile them to chicken counts—or factor large ASCII codes like 65 = 8*8 + 1 to shrink source size. Because code lives in stack[2..k], store (7) even enables self-modifying programs.',
        syntax: 'PUSH 8   // 18 chickens\nPUSH 8   // 18 chickens\nMUL      // 4 chickens\nPUSH 1   // 11 chickens\nADD      // 2 chickens\nCHAR     // 9 chickens -> "A"',
        pitfalls: 'When calculating jump offsets in a Chicken assembler, remember that load (6) occupies TWO slots in the instruction array (opcode + source flag).'
      }]
    ]
  };

  const lessons = [
    // ==================== SPL (Shakespeare Programming Language) ====================
    L('sp4', 'spl', 1, 'The Play Title', 'Every SPL program must begin with a title—any sentence ending in a period (`.`). The compiler ignores the title text, treating it like a program header comment.', {
      k: 'blank', code: 'The Tragedy of Hello World___\n\nRomeo, a young man.', ans: [['.']], hint: 'What punctuation ends an SPL title?'
    }),
    L('sp5', 'spl', 1, 'Valid Character Names', 'Variables declared in Dramatis Personae MUST be real character names from Shakespeare\'s plays (like Romeo, Juliet, Hamlet, Macbeth, Puck). Invented names like `Bob` cause a compile error.', {
      k: 'choice', q: 'Which variable declaration is valid in SPL\'s Dramatis Personae?', opts: ['Alice, a clever programmer.', 'Bob, a loop counter.', 'Macbeth, a Scottish general.', 'X1, an integer register.'], a: 2
    }, { pitfall: 'The `spl2c` compiler checks every character name against a fixed wordlist of Shakespearean characters.' }),
    L('sp6', 'spl', 1, 'Enter, Exit, and Exeunt', 'Stage directions control which characters are active: `[Enter Romeo and Juliet]` puts two characters on stage, `[Exit Romeo]` removes one, and `[Exeunt]` clears everyone off stage.', {
      k: 'blank', code: '[___ Romeo and Juliet]\nRomeo:\n You are as lovely as a rose!\n[___]', ans: [['Enter'], ['Exeunt']], hint: 'First brings them on stage; second clears the whole stage.'
    }),
    L('sp7', 'spl', 1, 'Positive, Negative & Neutral Nouns', 'SPL represents base numbers with nouns: positive nouns (`rose`, `angel`, `king`) = `+1`, negative nouns (`toad`, `pig`, `devil`) = `-1`, and `nothing` / `zero` = `0`.', {
      k: 'choice', q: 'What base integer value does a negative noun like `toad` or `villain` represent in SPL?', opts: ['-1', '0', '+1', '-2'], a: 0
    }),
    L('sp8', 'spl', 2, 'Adjective Doubling (2^k)', 'Each adjective placed before a noun multiplies its value by 2! So 1 adjective gives `2`, 2 adjectives give `4`, and `k` adjectives before a positive noun give `2^k`.', {
      k: 'predict', code: '// Romeo says to Juliet:\nYou are a brave noble sweet angel!\n// 3 adjectives before positive noun "angel" (+1)\n// What integer does Juliet receive?', ans: ['8'], hint: '2^3 * 1 = 8.'
    }, { deep: 'Even a negative adjective like "rotten" multiplies by 2; only the noun determines whether the sign is +1 or -1.' }),
    L('sp9', 'spl', 2, 'Negative Powers of Two', 'Adjectives before a NEGATIVE noun multiply `-1` by `2^k`. For example, `a foul rotten toad` (2 adjectives + negative noun) evaluates to `-4`.', {
      k: 'predict', code: '// 4 adjectives + negative noun (-1):\nThou art a vile foul rotten cursed pig!\n// What value is assigned?', ans: ['-16'], hint: '2^4 * (-1) = -16.'
    }),
    L('sp10', 'spl', 2, 'Assignment with Thou Art', 'To assign a value to the listener on stage, the speaker uses `You are ...`, `Thou art ...`, or `You are as [adj] as ...` ending in `.` or `!`.', {
      k: 'fix', code: 'Juliet:\n  You is a sweet lovely rose!\n  Open your heart!', line: 2, ans: ['You are a sweet lovely rose!', 'Thou art a sweet lovely rose!'], hint: 'SPL requires "You are" or "Thou art", not "You is".'
    }),
    P('spP1', 'spl', 2, 'Project: Encoding ASCII "A" (65)', 'ASCII `"A"` is `65 = 64 + 1 = 2^6 + 2^0`. Compute Juliet\'s final value from this SPL arithmetic assignment!', {
      k: 'predict', code: '// Juliet receives:\nYou are the sum of a brave noble sweet cute fair warm angel and a rose!\n// (6 adjectives + positive noun) + (0 adjectives + positive noun)', ans: ['65'], hint: '2^6 + 1 = 64 + 1.'
    }),
    L('sp11', 'spl', 2, 'Prefix Arithmetic: Sum & Difference', 'SPL uses prefix English phrases for math: `the sum of X and Y` computes `X + Y`, and `the difference between X and Y` computes `X - Y`.', {
      k: 'blank', code: 'You are the ___ of a sweet rose and a lovely angel!\n// Assigns 2 + 2 = 4', ans: [['sum']], hint: 'SPL keyword for addition.'
    }),
    L('sp12', 'spl', 2, 'Product, Quotient & Remainder', 'Multiplication is `the product of X and Y`, integer division is `the quotient between X and Y`, and modulo is `the remainder of the quotient between X and Y`.', {
      k: 'predict', code: '// Romeo = 7, Juliet = 3\n// Romeo says to Juliet:\nYou are the remainder of the quotient between me and thyself!\n// What is Juliet\'s new value?', ans: ['1'], hint: '7 % 3 = 1.'
    }),
    L('sp13', 'spl', 2, 'Squares, Cubes & Square Roots', 'Unary math operators include `the square of X` (X^2), `the cube of X` (X^3), `twice X` (2*X), and `the square root of X`.', {
      k: 'predict', code: '// Juliet = 3\n// Romeo says:\nYou are the cube of thyself!\n// What is Juliet\'s value?', ans: ['27'], hint: '3^3 = 27.'
    }),
    L('sp14', 'spl', 1, 'Open Your Heart vs. Speak Your Mind', '`Open your heart!` prints the listener\'s value as a decimal integer. `Speak your mind!` prints the listener\'s value as an ASCII character.', {
      k: 'choice', q: 'Juliet holds the integer `65`. What does Romeo make her print with `Speak your mind!`?', opts: ['65', 'A', 'Juliet', 'nothing'], a: 1
    }),
    L('sp15', 'spl', 2, 'Reading Input on Stage', '`Listen to your heart!` reads an integer from stdin into the listener. `Open your mind!` reads a single ASCII character into the listener (or `-1` on EOF).', {
      k: 'blank', code: 'Romeo:\n  ___ to your heart!\n  Open your heart!', ans: [['Listen']], hint: 'Reads an integer from standard input.'
    }),
    L('sp16', 'spl', 2, 'Asking Questions (Comparisons)', 'Characters test conditions by asking questions: `Am I as good as you?` (`me == you`), `Art thou better than X?` (`you > X`), and `Is X worse than Y?` (`X < Y`).', {
      k: 'choice', q: 'What comparison does `Art thou better than nothing?` perform on the listener?', opts: ['listener == 0', 'listener < 0', 'listener > 0', 'listener != 0'], a: 2
    }),
    L('sp17', 'spl', 2, 'Conditional Jumps: If So / If Not', 'Immediately after a question, `If so, let us proceed to Scene II.` jumps when the answer was true; `If not, ...` jumps when false.', {
      k: 'blank', code: 'Am I as good as nothing?\nIf ___, let us proceed to Scene III.', ans: [['so', 'not']], hint: 'Word after "If" for conditional jump ("so" or "not").'
    }),
    L('sp18', 'spl', 2, 'Fix the Broken Stage Jump', 'Acts and Scenes in SPL must use valid Roman numerals (`I`, `II`, `III`, `IV`, `V`). Arabic digits like `Scene 2:` are rejected by the parser!', {
      k: 'fix', code: 'Act I: The Loop.\nScene 2: Counting down.\n[Enter Romeo and Juliet]', line: 2, ans: ['Scene II: Counting down.'], hint: 'Replace 2 with the Roman numeral II.'
    }),
    P('spP2', 'spl', 2, 'Project: Countdown Loop in SPL', 'Trace this SPL countdown scene. Romeo starts at 3, prints it, subtracts 1, and loops while `better than nothing`. What numbers are printed (one per line)?', {
      k: 'predict', code: '// Romeo starts at 3; Juliet speaks:\nScene I: Countdown.\nJuliet:\n Open your heart!\n You are the difference between thyself and a rose!\n Art thou better than nothing?\n If so, let us proceed to Scene I.', ans: ['3\n2\n1'], hint: 'Prints 3, decrements to 2 (>0), prints 2, decrements to 1 (>0), prints 1, decrements to 0 (stops).'
    }),
    L('sp19', 'spl', 2, 'Remember: Pushing to a Character\'s Stack', 'Every character has an internal LIFO stack. `Remember me!` pushes the speaker\'s value onto the listener\'s stack; `Remember thyself!` pushes the listener\'s own value.', {
      k: 'choice', q: 'When Romeo (value 10) says `Remember me!` to Juliet (value 5), what happens?', opts: ['10 is pushed onto Juliet\'s stack', '5 is pushed onto Romeo\'s stack', 'Juliet\'s value becomes 10 and her stack is cleared', 'Both stacks are swapped'], a: 0
    }),
    L('sp20', 'spl', 3, 'Recall: Popping from the Stack', '`Recall <anything>!` pops the top integer from the listener\'s stack into their current value. Uniquely, SPL ignores ALL words between `Recall` and the sentence punctuation!', {
      k: 'blank', code: 'Romeo:\n  Remember thyself!\n  You are nothing!\n  ___ your forgotten youth!', ans: [['Recall']], hint: 'Keyword that pops the listener\'s stack.'
    }),
    L('sp21', 'spl', 3, 'Reversing Input with a Stack', 'To reverse a string in SPL, read characters with `Open your mind!` and push each with `Remember thyself!` until `-1` (EOF), then pop and `Speak your mind!` until empty.', {
      k: 'predict', code: '// Input characters pushed onto Juliet\'s stack: "O", then "K"\n// Two Recalls + Speak your mind! execute.\n// What is printed?', ans: ['KO'], hint: 'LIFO stack pops "K" first, then "O".'
    }),
    L('sp22', 'spl', 2, 'Speaker vs. Listener Pronouns', 'In SPL dialogue, `I`/`me`/`myself` always refer to the SPEAKER, while `you`/`thou`/`thee`/`thyself` always refer to the LISTENER.', {
      k: 'choice', q: 'Romeo = 4, Juliet = 9. Romeo says: `You are the sum of me and a rose!` What is Juliet\'s new value?', opts: ['10', '5', '13', '4'], a: 1
    }),
    L('sp23', 'spl', 3, 'Self-Assignment Without Modifying Speaker', 'Because `You are ...` only mutates the listener, Romeo can double Juliet with `You are twice thyself!` while Romeo\'s own register remains untouched.', {
      k: 'predict', code: '// Romeo = 3, Juliet = 5\n// Romeo says:\nYou are twice thyself!\n// What is Juliet\'s new value?', ans: ['10'], hint: 'twice 5 = 10.'
    }),
    L('sp24', 'spl', 3, 'Managing 3+ Characters on Stage', 'SPL forbids addressing "you" when 3 characters are on stage simultaneously. Keep only two characters on stage at a time during dialogue.', {
      k: 'fix', code: '[Enter Romeo and Juliet and Hamlet]\nHamlet:\n You are a rose!', line: 1, ans: ['[Enter Romeo and Hamlet]', '[Enter Juliet and Hamlet]', '[Enter Hamlet and Romeo]', '[Enter Hamlet and Juliet]'], hint: 'Keep Hamlet and just ONE other character on stage.'
    }),
    L('sp25', 'spl', 3, 'How spl2c Compiles SPL to C', 'The official `spl2c` compiler translates each character into a C `CHARACTER` struct containing `int value` and a linked-list `STACKNODE *stack`, and turns Acts/Scenes into C `goto` labels.', {
      k: 'choice', q: 'What C control-flow feature does `spl2c` emit for SPL\'s `let us proceed to Scene II`?', opts: ['switch/case', 'goto labels', 'setjmp/longjmp', 'function pointers'], a: 1
    }),
    L('sp26', 'spl', 3, 'Turing Completeness of SPL', 'A machine with two unbounded integer stacks and conditional jumps can simulate a Turing machine tape (left stack + right stack). Therefore, SPL is Turing-complete with just two characters!', {
      k: 'choice', q: 'What is the minimum number of characters needed for SPL to be Turing-complete?', opts: ['1', '2', '3', '5'], a: 1
    }),
    L('sp27', 'spl', 3, 'Debugging Common SPL Parse Errors', 'SPL requires strict punctuation (`.`, `!`, `?`), valid wordlist nouns/adjectives, and no contractions like `don\'t`. Missing a colon after a character\'s name (`Romeo:`) also halts parsing.', {
      k: 'fix', code: 'Romeo\n You are a sweet rose!\n Open your heart!', line: 1, ans: ['Romeo:'], hint: 'A character\'s speaking cue must end with a colon.'
    }),
    P('spP3', 'spl', 3, 'Project: Caesar +1 Cipher Scene', 'Romeo reads ASCII `' + 'A' + '` (65) into Juliet, increments her by 1 (`the sum of thyself and a rose`), and calls `Speak your mind!`. What character is printed?', {
      k: 'predict', code: '// Juliet = 65 (\'A\')\nRomeo:\n You are the sum of thyself and a rose!\n Speak your mind!', ans: ['B'], hint: '65 + 1 = 66, which is ASCII "B".'
    }),

    // ==================== CHEF ====================
    L('ch4', 'chef', 1, 'Recipe Structure & Blank Lines', 'A valid Chef program has sections separated by blank lines: Recipe Title, optional comments, `Ingredients.`, `Method.`, and `Serves N.` at the end.', {
      k: 'blank', code: 'Simple Soup.\n\n___.\n5 g salt\n\nMethod.\nPut salt into the mixing bowl.\nPour contents of the mixing bowl into the baking dish.\n\nServes 1.', ans: [['Ingredients']], hint: 'Section header that declares variables.'
    }),
    L('ch5', 'chef', 1, 'Dry vs. Liquid Ingredients', 'In Chef, dry measures (`g`, `kg`, `pinch`) mark an ingredient as numeric, whereas liquid measures (`ml`, `l`, `dash`) mark it as a Unicode/ASCII character when served!', {
      k: 'choice', q: 'If an ingredient is declared as `65 ml water`, how will `Serves 1.` print it?', opts: ['65', 'A', '65 ml', 'water'], a: 1
    }),
    L('ch6', 'chef', 1, 'Heaped, Level & Unspecified Measures', 'Measures like `cups`, `teaspoons`, or `tablespoons` are dry by default, unless qualified as `level` or `heaped` (always dry). Bare numbers with no unit (e.g., `3 eggs`) are dry integers.', {
      k: 'choice', q: 'Which ingredient declaration is treated as a LIQUID (character) value in Chef?', opts: ['72 g flour', '72 heaped cups sugar', '72 ml cream', '72 eggs'], a: 2
    }),
    L('ch7', 'chef', 1, 'Put & Fold (Push & Pop)', '`Put <ingredient> into the mixing bowl.` pushes the ingredient\'s value onto the 1st mixing bowl stack. `Fold <ingredient> into the mixing bowl.` pops the top value into `<ingredient>`.', {
      k: 'blank', code: 'Put flour into the mixing bowl.\n___ sugar into the mixing bowl.', ans: [['Fold']], hint: 'Chef verb that pops the top of a mixing bowl into an ingredient.'
    }),
    L('ch8', 'chef', 2, 'Multiple Mixing Bowls', 'Chef supports any number of 1-indexed mixing bowls (`the 1st mixing bowl`, `the 2nd mixing bowl`, `the 3rd mixing bowl`). Omitting the ordinal defaults to the 1st mixing bowl.', {
      k: 'predict', code: '// Ingredients: 4 g salt, 9 g pepper\nPut salt into the 1st mixing bowl.\nPut pepper into the 2nd mixing bowl.\nPour contents of the 2nd mixing bowl into the baking dish.\nServes 1.', ans: ['9'], hint: 'Only the 2nd mixing bowl (containing 9) is poured into the baking dish.'
    }),
    L('ch9', 'chef', 2, 'Pour & Serves N (LIFO Output)', '`Pour contents of the mixing bowl into the baking dish.` copies the bowl\'s stack onto the baking dish. `Serves N.` prints the first N baking dishes from TOP to BOTTOM.', {
      k: 'predict', code: '// Ingredients: 1 g a, 2 g b\nPut a into the mixing bowl.\nPut b into the mixing bowl.\nPour contents of the mixing bowl into the baking dish.\nServes 1.', ans: ['2 1', '21'], hint: 'b (2) is on top of a (1), so top-to-bottom prints 2 then 1.'
    }, { pitfall: 'Because stacks are LIFO, pushing letters in reverse order ("o", "l", "l", "e", "H") makes Serves 1 print "Hello"!' }),
    P('chP1', 'chef', 2, 'Project: Serving Two Baking Dishes', 'Trace what `Serves 2.` outputs when dish 1 gets `10` and dish 2 gets `20` (one dish per line).', {
      k: 'predict', code: '// Ingredients: 10 g a, 20 g b\nPut a into the 1st mixing bowl.\nPut b into the 2nd mixing bowl.\nPour contents of the 1st mixing bowl into the 1st baking dish.\nPour contents of the 2nd mixing bowl into the 2nd baking dish.\n\nServes 2.', ans: ['10\n20'], hint: '1st baking dish prints 10, 2nd prints 20.'
    }),
    L('ch10', 'chef', 2, 'Add & Remove (+ and -)', '`Add <ing> to the mixing bowl.` adds `<ing>` to the top value of the bowl. `Remove <ing> from the mixing bowl.` subtracts `<ing>` from the top value (`top - ing`).', {
      k: 'predict', code: '// Ingredients: 15 g flour, 4 g sugar\nPut flour into the mixing bowl.\nRemove sugar from the mixing bowl.\nPour contents of the mixing bowl into the baking dish.\nServes 1.', ans: ['11'], hint: '15 - 4 = 11.'
    }),
    L('ch11', 'chef', 2, 'Combine & Divide (* and /)', '`Combine <ing> into the mixing bowl.` multiplies top by `<ing>`. `Divide <ing> into the mixing bowl.` divides top by `<ing>` (`top / ing`).', {
      k: 'blank', code: 'Put eggs into the mixing bowl.\n___ milk into the mixing bowl.  // multiplies top by milk', ans: [['Combine']], hint: 'Chef arithmetic verb for multiplication.'
    }),
    L('ch12', 'chef', 2, 'Take from Refrigerator (Input)', '`Take <ingredient> from refrigerator.` reads a numeric value from standard input and stores it in `<ingredient>`.', {
      k: 'blank', code: '___ butter from refrigerator.\nPut butter into the mixing bowl.', ans: [['Take']], hint: 'Chef verb to read user input into an ingredient.'
    }),
    L('ch13', 'chef', 2, 'Add Dry Ingredients', '`Add dry ingredients to the mixing bowl.` sums ALL dry ingredients currently defined in the recipe and pushes that single sum onto the mixing bowl!', {
      k: 'predict', code: '// Ingredients:\n// 5 g flour\n// 7 g sugar\n// 65 ml water  (liquid — ignored!)\nAdd dry ingredients to the mixing bowl.\nPour contents of the mixing bowl into the baking dish.\nServes 1.', ans: ['12'], hint: 'Only dry ingredients (5 + 7 = 12) are summed.'
    }),
    L('ch14', 'chef', 2, 'Fix the Arithmetic Preposition', 'Chef\'s grammar is strict about phrasing: `Remove` uses `from`, not `to`!', {
      k: 'fix', code: 'Put flour into the mixing bowl.\nRemove sugar to the mixing bowl.\nPour contents of the mixing bowl into the baking dish.', line: 2, ans: ['Remove sugar from the mixing bowl.'], hint: 'Change "to" to "from".'
    }),
    L('ch15', 'chef', 2, 'Liquefy an Ingredient or Bowl', '`Liquefy <ingredient>.` changes that ingredient from dry to liquid. `Liquefy contents of the mixing bowl.` converts EVERY value currently in the bowl to liquid (ASCII/Unicode character)!', {
      k: 'blank', code: 'Put letter into the mixing bowl.\n___ contents of the mixing bowl.\nPour contents of the mixing bowl into the baking dish.', ans: [['Liquefy']], hint: 'Converts numeric values in the bowl into characters.'
    }),
    L('ch16', 'chef', 2, 'Stir: Rolling the Stack', '`Stir the mixing bowl for N minutes.` rolls the top value of the mixing bowl down N positions (moving the N elements below it up by one).', {
      k: 'predict', code: '// Bowl from bottom to top: [1, 2, 3]\n// Stir the mixing bowl for 2 minutes.\n// Top (3) moves down 2 spots -> bottom to top is [3, 1, 2]\n// What is the new TOP value?', ans: ['2'], hint: '3 sinks below 1 and 2, leaving 2 on top.'
    }),
    L('ch17', 'chef', 3, 'Stir an Ingredient into the Bowl', '`Stir <ingredient> into the mixing bowl.` rolls the top element down by the current numeric value of `<ingredient>`—allowing dynamic stack rotation!', {
      k: 'choice', q: 'What does `Stir salt into the mixing bowl.` do when `salt` equals 1?', opts: ['Adds salt to the top of the bowl', 'Swaps the top two elements of the mixing bowl', 'Empties the mixing bowl', 'Converts salt to a liquid'], a: 1
    }),
    L('ch18', 'chef', 2, 'Mix Well & Clean', '`Mix the mixing bowl well.` randomly shuffles all elements in the bowl! `Clean the mixing bowl.` discards every item in the bowl.', {
      k: 'choice', q: 'Which Chef instruction empties all values from the 1st mixing bowl?', opts: ['Mix the mixing bowl well.', 'Clean the mixing bowl.', 'Liquefy contents of the mixing bowl.', 'Set aside.'], a: 1
    }),
    P('chP2', 'chef', 2, 'Project: Spelling "HI" with Liquefy', 'ASCII `H` is 72 and `I` is 73. Remember LIFO order: we push `I` (73) first, then `H` (72), liquefy the bowl, and pour! What does `Serves 1.` print?', {
      k: 'predict', code: '// Ingredients: 72 g h, 73 g i\nPut i into the mixing bowl.\nPut h into the mixing bowl.\nLiquefy contents of the mixing bowl.\nPour contents of the mixing bowl into the baking dish.\nServes 1.', ans: ['HI'], hint: '72 (H) is on top, 73 (I) is below it -> prints "HI".'
    }),
    L('ch19', 'chef', 2, 'Verb Loops: Opening a Loop', 'A Chef loop starts with `<Verb> the <ingredient>.` (e.g., `Sift the flour.`). The loop body runs as long as `<ingredient>` is non-zero.', {
      k: 'blank', code: '___ the sugar.\nPut sugar into the mixing bowl.\nBeat the sugar until beaten.', ans: [['Beat']], hint: 'Opening verb matching "until beaten".'
    }),
    L('ch20', 'chef', 2, 'Verb Loops: Closing & Decrementing', '`<Verb> the <ing2> until <verbed>.` decrements `<ing2>` by 1 and jumps back to `<Verb> the <ing1>.` to re-check `<ing1> != 0`.', {
      k: 'predict', code: '// Ingredients: 3 g eggs\nWhisk the eggs.\nPut eggs into the mixing bowl.\nWhisk the eggs until whisked.\nPour contents of the mixing bowl into the baking dish.\nServes 1.', ans: ['1 2 3', '123'], hint: 'Pushes 3, then 2, then 1. Top-to-bottom output is 1, 2, 3.'
    }),
    L('ch21', 'chef', 3, 'Loop Without Auto-Decrement', 'If you omit the ingredient in the closing statement (`Whisk until whisked.`), Chef jumps back WITHOUT decrementing any variable—useful for `while` loops driven by input or arithmetic.', {
      k: 'choice', q: 'What is the difference between `Bake the pie until baked.` and `Bake until baked.`?', opts: ['The first decrements pie before looping; the second does not decrement anything', 'The second runs only once', 'The first is a syntax error', 'The second empties the mixing bowl'], a: 0
    }),
    L('ch22', 'chef', 2, 'Set Aside (Break)', '`Set aside.` immediately breaks out of the innermost enclosing verb loop, resuming execution right after the closing `until` statement.', {
      k: 'blank', code: 'Chop the onions.\n  ___ aside.\nChop the onions until chopped.', ans: [['Set']], hint: 'Chef keyword pair for break.'
    }),
    L('ch23', 'chef', 3, 'Refrigerate (Early Halt)', '`Refrigerate.` immediately halts the recipe without printing anything. `Refrigerate for N hours.` prints the first N baking dishes and then halts immediately!', {
      k: 'choice', q: 'What does `Refrigerate for 1 hours.` do inside a Chef recipe?', opts: ['Pauses execution for 1 second', 'Prints the 1st baking dish and terminates immediately', 'Reads 1 integer from stdin', 'Decrements every ingredient by 1'], a: 1
    }),
    L('ch24', 'chef', 3, 'Serve With (Sous-Chef Functions)', 'Auxiliary recipes written after the main recipe act as subroutines! Calling `Serve with <aux-recipe>.` invokes a sous-chef to run that recipe.', {
      k: 'blank', code: 'Put flour into the mixing bowl.\n___ with caramel sauce.', ans: [['Serve']], hint: 'Calls an auxiliary sous-chef recipe.'
    }),
    L('ch25', 'chef', 3, 'Sous-Chef Scope & Return Value', 'A sous-chef receives COPIES of all mixing bowls and baking dishes. When the sous-chef finishes, its 1st mixing bowl is poured onto the caller\'s 1st mixing bowl (and all other changes are discarded).', {
      k: 'choice', q: 'How does an auxiliary sous-chef recipe return data to its caller in Chef?', opts: ['Via a Return keyword', 'Its 1st mixing bowl is poured onto the caller\'s 1st mixing bowl', 'By mutating global ingredients directly', 'Through the 2nd baking dish'], a: 1
    }),
    L('ch26', 'chef', 3, 'Recursion in Chef', 'Because each `Serve with` call gets fresh copies of the mixing bowls and local ingredients, an auxiliary recipe can call itself recursively to compute factorials or Fibonacci numbers!', {
      k: 'choice', q: 'Why does recursion work safely in Chef sous-chef recipes?', opts: ['Each call receives its own fresh copies of ingredients and mixing bowls', 'Chef has a garbage-collected heap', 'All variables are immutable', 'Sous-chefs cannot use loops'], a: 0
    }),
    L('ch27', 'chef', 3, 'Dual-Purpose Edible Recipes', 'Chef\'s design principle #1 states that programs should not only generate valid output, they should also be easy to prepare and delicious! Choosing ingredients whose ASCII weights match real grams creates culinary polyglots.', {
      k: 'choice', q: 'In the famous "Hello World Soufflé" Chef program, why are ingredients like `72 g haricot beans` and `101 g lard` chosen?', opts: ['72 and 101 are the ASCII codes for "H" and "e"', 'Chef requires prime weights', 'They are the only valid keywords in Chef', 'Liquid ingredients cannot exceed 50 ml'], a: 0
    }),
    P('chP3', 'chef', 3, 'Project: Sous-Chef Doubler', 'The main recipe puts `6` into bowl 1 and calls `Serve with double sauce.` which folds `x` from bowl 1, puts `x`, adds `x` (`6 + 6 = 12`), and returns its bowl 1 onto caller\'s bowl 1. What is the TOP value of the caller\'s bowl 1?', {
      k: 'predict', code: '// Main bowl 1 before call: [6]\n// Sous-chef pops 6, pushes 6, adds 6 -> sous-chef bowl 1 = [12]\n// Pour sous-chef bowl 1 onto main bowl 1 -> [6, 12]\n// What is on TOP of main bowl 1?', ans: ['12'], hint: 'Sous-chef\'s 12 is poured on top of main\'s bowl 1.'
    }),

    // ==================== LOLCODE ====================
    L('lo4', 'lolcode', 1, 'Comments: BTW and OBTW...TLDR', 'Single-line comments start with `BTW`. Multi-line comments begin with `OBTW` and end with `TLDR`.', {
      k: 'blank', code: 'HAI 1.2\n  ___ This is a single-line comment\n  OBTW\n    Multi-line note\n  ___\nKTHXBYE', ans: [['BTW'], ['TLDR']], hint: 'Single-line comment keyword and multi-line closing keyword.'
    }),
    L('lo5', 'lolcode', 1, 'Reassignment (R) & The Implicit IT', 'Reassign an existing variable with `var R value`. Any bare expression (without assignment) stores its result into the special implicit variable `IT`.', {
      k: 'predict', code: 'HAI 1.2\n  I HAS A x ITZ 4\n  x R 9\n  VISIBLE x\nKTHXBYE', ans: ['9'], hint: 'R overwrites x with 9.'
    }),
    L('lo6', 'lolcode', 1, 'LOLCODE\'s Five Data Types', 'LOLCODE 1.2 has five types: `NOOB` (untyped), `TROOF` (`WIN`/`FAIL`), `NUMBR` (integer), `NUMBAR` (float), and `YARN` (string).', {
      k: 'choice', q: 'In LOLCODE 1.2, what is the type name for a floating-point decimal number like `3.14`?', opts: ['NUMBR', 'NUMBAR', 'YARN', 'TROOF'], a: 1
    }),
    L('lo7', 'lolcode', 2, 'Explicit Casting: MAEK & IS NOW A', 'Convert an expression without mutating it using `MAEK var A TYPE`. Mutate a variable\'s type in place with `var IS NOW A TYPE`.', {
      k: 'blank', code: 'I HAS A s ITZ "42"\nI HAS A n ITZ ___ s A NUMBR', ans: [['MAEK']], hint: 'Expression casting keyword in LOLCODE.'
    }),
    L('lo8', 'lolcode', 2, 'YARN Escapes & SMOOSH Concatenation', 'Inside YARNs, `:)` is newline, `:>` is tab, `::` is literal colon, and `:"` is quote. Concatenate values into a YARN with `SMOOSH a AN b ... MKAY`.', {
      k: 'predict', code: 'HAI 1.2\n  VISIBLE SMOOSH "CAT" AN "S" MKAY\nKTHXBYE', ans: ['CATS'], hint: 'SMOOSH joins "CAT" and "S" without adding spaces.'
    }),
    L('lo9', 'lolcode', 1, 'Reading Input with GIMMEH', '`GIMMEH var` reads a line of text from standard input into `var` as a `YARN`.', {
      k: 'blank', code: 'I HAS A user\n___ user\nVISIBLE user', ans: [['GIMMEH']], hint: 'LOLCODE input keyword.'
    }),
    P('loP1', 'lolcode', 2, 'Project: Interactive Greeter', 'Fill in the blanks to declare `name`, read input, and print `HAI <name>!` using `SMOOSH`.', {
      k: 'blank', code: 'HAI 1.2\n  I HAS A name\n  ___ name\n  VISIBLE ___ "HAI " AN name AN "!" MKAY\nKTHXBYE', ans: [['GIMMEH'], ['SMOOSH']], hint: 'Input keyword first, string concatenation keyword second.'
    }),
    L('lo10', 'lolcode', 2, 'Prefix Arithmetic: SUM, DIFF, PRODUKT', 'LOLCODE uses prefix math with `AN`: `SUM OF x AN y` (+), `DIFF OF x AN y` (-), and `PRODUKT OF x AN y` (*).', {
      k: 'predict', code: 'HAI 1.2\n  VISIBLE SUM OF 3 AN PRODUKT OF 4 AN 2\nKTHXBYE', ans: ['11'], hint: '3 + (4 * 2) = 11.'
    }),
    L('lo11', 'lolcode', 2, 'Division, Modulo & Min/Max', '`QUOSHUNT OF` performs division, `MOD OF` computes remainder, `BIGGR OF` returns the larger value, and `SMALLR OF` returns the smaller.', {
      k: 'predict', code: 'HAI 1.2\n  VISIBLE MOD OF 17 AN 5\nKTHXBYE', ans: ['2'], hint: '17 % 5 = 2.'
    }),
    L('lo12', 'lolcode', 2, 'Boolean Logic: BOTH, EITHER, WON, NOT', 'Binary boolean ops are `BOTH OF` (AND), `EITHER OF` (OR), `WON OF` (XOR), and unary `NOT`. Truth values are `WIN` (true) and `FAIL` (false).', {
      k: 'choice', q: 'What does `WON OF WIN AN WIN` evaluate to in LOLCODE?', opts: ['WIN', 'FAIL', 'NOOB', '1'], a: 1
    }, { deep: 'WON OF is exclusive OR (XOR): true only when the two operands differ.' }),
    L('lo13', 'lolcode', 2, 'Variadic ALL OF & ANY OF', '`ALL OF expr1 AN expr2 ... MKAY` is variadic logical AND; `ANY OF ... MKAY` is variadic logical OR. Both require `MKAY` at the end.', {
      k: 'blank', code: 'VISIBLE ___ OF WIN AN FAIL AN WIN ___', ans: [['ANY'], ['MKAY']], hint: 'Variadic OR keyword and its closing terminator.'
    }),
    L('lo14', 'lolcode', 2, 'Equality & Inequality (BOTH SAEM / DIFFRINT)', '`BOTH SAEM x AN y` tests `x == y` and `DIFFRINT x AN y` tests `x != y`. Since LOLCODE has no `<` or `>`, compare with `BIGGR OF` or `SMALLR OF`!', {
      k: 'choice', q: 'How do you test `x >= y` in LOLCODE 1.2?', opts: ['x >= y', 'BOTH SAEM x AN BIGGR OF x AN y', 'BIGGR OF x AN y', 'DIFFRINT x AN y'], a: 1
    }),
    L('lo15', 'lolcode', 2, 'Conditionals: O RLY? / YA RLY / NO WAI / OIC', 'An `O RLY?` block inspects the implicit `IT` variable! Put the condition on the preceding line, then `YA RLY` (true branch), optional `NO WAI` (false branch), and `OIC` to close.', {
      k: 'predict', code: 'HAI 1.2\n  I HAS A n ITZ 5\n  BOTH SAEM n AN 5\n  O RLY?\n    YA RLY\n      VISIBLE "YES"\n    NO WAI\n      VISIBLE "NO"\n  OIC\nKTHXBYE', ans: ['YES'], hint: 'BOTH SAEM 5 AN 5 sets IT to WIN -> YA RLY runs.'
    }),
    L('lo16', 'lolcode', 2, 'Else-If Chains with MEBBE', 'Add extra branches inside `O RLY?` using `MEBBE <expr>`, which is evaluated only if all earlier branches were false.', {
      k: 'blank', code: 'BOTH SAEM x AN 1\nO RLY?\n  YA RLY\n    VISIBLE "ONE"\n  ___ BOTH SAEM x AN 2\n    VISIBLE "TWO"\nOIC', ans: [['MEBBE']], hint: 'LOLCODE keyword for else-if.'
    }),
    L('lo17', 'lolcode', 2, 'Switch Statements: WTF? & OMG', '`WTF?` switches on `IT` against literal `OMG <val>` cases and an optional `OMGWTF` default. Always use `GTFO` to break out of a case!', {
      k: 'fix', code: 'color\nWTF?\n  OMG "RED"\n    VISIBLE "STOP"\n    GTFO\n  DEFAULT\n    VISIBLE "GO"\nOIC', line: 6, ans: ['  OMGWTF', 'OMGWTF'], hint: 'The default case keyword in LOLCODE is OMGWTF.'
    }),
    L('lo18', 'lolcode', 3, 'Switch Fall-Through Without GTFO', 'Just like C, omitting `GTFO` in an `OMG` block causes execution to fall through into the next `OMG` block!', {
      k: 'predict', code: 'HAI 1.2\n  1\n  WTF?\n    OMG 1\n      VISIBLE "A"\n    OMG 2\n      VISIBLE "B"\n      GTFO\n  OIC\nKTHXBYE', ans: ['A\nB'], hint: 'No GTFO after OMG 1, so it prints A and falls through to print B.'
    }),
    P('loP2', 'lolcode', 2, 'Project: Score Classifier', 'Trace this `O RLY?` / `MEBBE` classifier when `score` is `85`. What does it print?', {
      k: 'predict', code: 'HAI 1.2\n  I HAS A score ITZ 85\n  BOTH SAEM score AN 100\n  O RLY?\n    YA RLY\n      VISIBLE "PERFECT"\n    MEBBE BOTH SAEM score AN BIGGR OF score AN 80\n      VISIBLE "PASS"\n    NO WAI\n      VISIBLE "TRY AGAIN"\n  OIC\nKTHXBYE', ans: ['PASS'], hint: '85 != 100, and BIGGR OF 85 AN 80 is 85 -> PASS.'
    }),
    L('lo19', 'lolcode', 2, 'Loops: IM IN YR ... IM OUTTA YR', 'Loops start with `IM IN YR <label> UPPIN YR <var> TIL <cond>` and close with `IM OUTTA YR <label>`. `UPPIN` increments `<var>` starting from `0`.', {
      k: 'predict', code: 'HAI 1.2\n  IM IN YR lp UPPIN YR i TIL BOTH SAEM i AN 3\n    VISIBLE i\n  IM OUTTA YR lp\nKTHXBYE', ans: ['0\n1\n2'], hint: 'i starts at 0 and runs until i == 3.'
    }),
    L('lo20', 'lolcode', 2, 'NERFIN and WILE Loops', 'Use `NERFIN YR <var>` to decrement each iteration, and `WILE <cond>` to keep looping while the condition is `WIN`.', {
      k: 'blank', code: 'IM IN YR countdown ___ YR n ___ DIFFRINT n AN 0\n  VISIBLE n\nIM OUTTA YR countdown', ans: [['NERFIN'], ['WILE']], hint: 'Decrement keyword and "while" keyword.'
    }),
    L('lo21', 'lolcode', 2, 'Breaking Loops with GTFO', 'Inside any `IM IN YR` loop, `GTFO` immediately breaks out of the loop—essential for infinite loops (`IM IN YR forever`).', {
      k: 'blank', code: 'IM IN YR forever\n  VISIBLE "ONCE"\n  ___\nIM OUTTA YR forever', ans: [['GTFO']], hint: 'Breaks out of the loop.'
    }),
    L('lo22', 'lolcode', 3, 'Fix the Mismatched Loop Label', 'In LOLCODE 1.2, the label after `IM OUTTA YR` MUST exactly match the label after `IM IN YR`.', {
      k: 'fix', code: 'IM IN YR outer UPPIN YR i TIL BOTH SAEM i AN 2\n  VISIBLE i\nIM OUTTA YR inner', line: 3, ans: ['IM OUTTA YR outer'], hint: 'The closing label must match "outer".'
    }),
    L('lo23', 'lolcode', 3, 'Implicit Loop Counter Scoping', 'A variable introduced via `UPPIN YR i` is automatically initialized to `0` and scoped strictly to that loop—it does not overwrite an outer `i`!', {
      k: 'choice', q: 'What initial value does `i` get in `IM IN YR lp UPPIN YR i TIL BOTH SAEM i AN 4`?', opts: ['1', '0', 'NOOB', '4'], a: 1
    }),
    L('lo24', 'lolcode', 3, 'Defining Functions: HOW IZ I', 'Functions are defined with `HOW IZ I <name> [YR <p1> [AN YR <p2> ...]]` and closed with `IF U SAY SO`. Return values using `FOUND YR <expr>`.', {
      k: 'blank', code: '___ IZ I square YR x\n  ___ YR PRODUKT OF x AN x\nIF U SAY SO', ans: [['HOW'], ['FOUND']], hint: 'Function declaration keyword and return keyword.'
    }),
    L('lo25', 'lolcode', 3, 'Calling Functions: I IZ ... MKAY', 'Invoke a function with `I IZ <name> YR <arg1> AN YR <arg2> MKAY`. Returning without `FOUND YR` (or via `GTFO`) yields `NOOB`.', {
      k: 'predict', code: 'HAI 1.2\n  HOW IZ I add YR a AN YR b\n    FOUND YR SUM OF a AN b\n  IF U SAY SO\n  VISIBLE I IZ add YR 6 AN YR 7 MKAY\nKTHXBYE', ans: ['13'], hint: '6 + 7 = 13.'
    }),
    L('lo26', 'lolcode', 3, 'Suppressing Newlines & STDIO', 'Adding `!` at the end of `VISIBLE` suppresses the automatic trailing newline. `CAN HAS STDIO?` imports standard I/O in older 1.0/1.2 scripts.', {
      k: 'predict', code: 'HAI 1.2\n  VISIBLE "LO"!\n  VISIBLE "L"\nKTHXBYE', ans: ['LOL'], hint: 'The trailing ! keeps "LO" and "L" on the same line.'
    }),
    L('lo27', 'lolcode', 3, 'Function Scope Isolation', 'In LOLCODE 1.2, functions have completely isolated scopes: they cannot read or mutate variables declared in the main program unless passed as arguments.', {
      k: 'choice', q: 'Why does accessing a main-program variable inside `HOW IZ I` fail in LOLCODE 1.2?', opts: ['Functions only have access to their own parameters and local variables', 'Variables are read-only after HAI 1.2', 'Only YARNs can be global', 'Functions cannot have local variables'], a: 0
    }),
    P('loP3', 'lolcode', 3, 'Project: Recursive Factorial Function', 'Trace this recursive LOLCODE factorial function for `n = 4`. What does it print?', {
      k: 'predict', code: 'HAI 1.2\n  HOW IZ I fact YR n\n    BOTH SAEM n AN 1\n    O RLY?\n      YA RLY\n        FOUND YR 1\n      NO WAI\n        FOUND YR PRODUKT OF n AN I IZ fact YR DIFF OF n AN 1 MKAY\n    OIC\n  IF U SAY SO\n  VISIBLE I IZ fact YR 4 MKAY\nKTHXBYE', ans: ['24'], hint: '4 * 3 * 2 * 1 = 24.'
    }),

    // ==================== ARNOLDC ====================
    L('ar4', 'arnoldc', 1, 'Declaring Variables: HEY CHRISTMAS TREE', 'Every variable in ArnoldC is a 16-bit signed integer declared with `HEY CHRISTMAS TREE <name>` followed immediately by `YOU SET US UP <value>`.', {
      k: 'blank', code: 'IT\'S SHOWTIME\n  ___ CHRISTMAS TREE ammo\n  YOU SET US UP 12\n  TALK TO THE HAND ammo\nYOU HAVE BEEN TERMINATED', ans: [['HEY']], hint: 'First word of the variable declaration quote.'
    }),
    L('ar5', 'arnoldc', 1, 'Boolean Macros: @NO PROBLEMO & @I LIED', 'ArnoldC defines two built-in boolean macros: `@NO PROBLEMO` equals `1` (true) and `@I LIED` equals `0` (false).', {
      k: 'choice', q: 'What integer value does `@I LIED` represent in ArnoldC?', opts: ['1', '-1', '0', '255'], a: 2
    }),
    L('ar6', 'arnoldc', 1, 'GET TO THE CHOPPER Assignment Blocks', 'To update a variable, open `GET TO THE CHOPPER <var>`, load an initial value with `HERE IS MY INVITATION <val>`, apply operations, and close with `ENOUGH TALK`.', {
      k: 'blank', code: 'GET TO THE CHOPPER x\n  ___ IS MY INVITATION 42\n___ TALK', ans: [['HERE'], ['ENOUGH']], hint: 'Loads the initial value and closes the assignment block.'
    }),
    L('ar7', 'arnoldc', 2, 'Addition & Subtraction (GET UP / GET DOWN)', 'Inside a `GET TO THE CHOPPER` block, `GET UP <val>` adds `<val>` to the running value, and `GET DOWN <val>` subtracts `<val>`.', {
      k: 'predict', code: 'IT\'S SHOWTIME\n  HEY CHRISTMAS TREE n\n  YOU SET US UP 0\n  GET TO THE CHOPPER n\n    HERE IS MY INVITATION 10\n    GET UP 7\n    GET DOWN 3\n  ENOUGH TALK\n  TALK TO THE HAND n\nYOU HAVE BEEN TERMINATED', ans: ['14'], hint: '10 + 7 - 3 = 14.'
    }),
    L('ar8', 'arnoldc', 2, 'Multiply, Divide & Modulo', 'Multiplication is `YOU\'RE FIRED <val>`, integer division is `HE HAD TO SPLIT <val>`, and modulo is `I LET HIM GO <val>`.', {
      k: 'predict', code: 'GET TO THE CHOPPER r\n  HERE IS MY INVITATION 20\n  HE HAD TO SPLIT 4\n  YOU\'RE FIRED 3\nENOUGH TALK\nTALK TO THE HAND r', ans: ['15'], hint: '(20 / 4) * 3 = 15.'
    }),
    L('ar9', 'arnoldc', 2, 'No Operator Precedence!', 'ArnoldC evaluates every line inside `GET TO THE CHOPPER` strictly top-to-bottom (left-to-right), ignoring PEMDAS! So `2`, `GET UP 3`, `YOU\'RE FIRED 4` computes `(2 + 3) * 4 = 20`.', {
      k: 'predict', code: 'GET TO THE CHOPPER ans\n  HERE IS MY INVITATION 2\n  GET UP 3\n  YOU\'RE FIRED 4\nENOUGH TALK\nTALK TO THE HAND ans', ans: ['20'], hint: 'Strict sequential evaluation: (2 + 3) * 4 = 20.'
    }, { pitfall: 'If you want 2 + (3 * 4), compute 3 * 4 first, then GET UP 2!' }),
    P('arP1', 'arnoldc', 2, 'Project: Celsius to Fahrenheit in ArnoldC', 'Compute `(C * 9 / 5) + 32` for `C = 20` inside a single `GET TO THE CHOPPER` block. What does `TALK TO THE HAND f` print?', {
      k: 'predict', code: 'HEY CHRISTMAS TREE f\nYOU SET US UP 0\nGET TO THE CHOPPER f\n  HERE IS MY INVITATION 20\n  YOU\'RE FIRED 9\n  HE HAD TO SPLIT 5\n  GET UP 32\nENOUGH TALK\nTALK TO THE HAND f', ans: ['68'], hint: '20 * 9 = 180; 180 / 5 = 36; 36 + 32 = 68.'
    }),
    L('ar10', 'arnoldc', 2, 'Equality: YOU ARE NOT YOU YOU ARE ME', 'Inside a `CHOPPER` block, `YOU ARE NOT YOU YOU ARE ME <val>` tests `accumulator == val`, yielding `1` if equal and `0` otherwise.', {
      k: 'predict', code: 'GET TO THE CHOPPER eq\n  HERE IS MY INVITATION 7\n  YOU ARE NOT YOU YOU ARE ME 7\nENOUGH TALK\nTALK TO THE HAND eq', ans: ['1'], hint: '7 == 7 evaluates to 1 (@NO PROBLEMO).'
    }),
    L('ar11', 'arnoldc', 2, 'Greater Than: LET OFF SOME STEAM BENNET', '`LET OFF SOME STEAM BENNET <val>` tests `accumulator > val`, returning `1` if strictly greater, else `0`.', {
      k: 'blank', code: 'GET TO THE CHOPPER gt\n  HERE IS MY INVITATION 10\n  LET OFF SOME ___ BENNET 5\nENOUGH TALK', ans: [['STEAM']], hint: 'Classic Commando quote for >.'
    }),
    L('ar12', 'arnoldc', 2, 'Logical OR & AND', '`CONSIDER THAT A DIVORCE <val>` performs logical OR (`||`), and `KNOCK KNOCK <val>` performs logical AND (`&&`).', {
      k: 'choice', q: 'Which ArnoldC operator computes logical AND (`&&`)?', opts: ['CONSIDER THAT A DIVORCE', 'KNOCK KNOCK', 'I LET HIM GO', 'HE HAD TO SPLIT'], a: 1
    }),
    L('ar13', 'arnoldc', 3, 'Deriving Less-Than and Not-Equal', 'ArnoldC has NO native `<` or `!=` operator! To test `a < b`, test `b > a`. To negate a boolean (`!x`), test `x == @I LIED`!', {
      k: 'predict', code: '// x = 0 (@I LIED)\nGET TO THE CHOPPER notX\n  HERE IS MY INVITATION 0\n  YOU ARE NOT YOU YOU ARE ME @I LIED\nENOUGH TALK\nTALK TO THE HAND notX', ans: ['1'], hint: '0 == 0 is true (1), effectively computing !0.'
    }),
    L('ar14', 'arnoldc', 2, 'Fix the Broken Quote Case', 'ArnoldC is strictly case-sensitive: all keywords MUST be uppercase.', {
      k: 'fix', code: 'IT\'S SHOWTIME\n  talk to the hand "Hasta la vista"\nYOU HAVE BEEN TERMINATED', line: 2, ans: ['  TALK TO THE HAND "Hasta la vista"', 'TALK TO THE HAND "Hasta la vista"'], hint: 'Make the print keyword uppercase.'
    }),
    L('ar15', 'arnoldc', 2, 'Conditionals: BECAUSE I\'M GOING TO SAY PLEASE', 'Branch on a variable with `BECAUSE I\'M GOING TO SAY PLEASE <var>`, optional else `BULLSHIT`, and close with `YOU HAVE NO RESPECT FOR LOGIC`.', {
      k: 'blank', code: '___ I\'M GOING TO SAY PLEASE isReady\n  TALK TO THE HAND "GO"\nYOU HAVE NO RESPECT FOR LOGIC', ans: [['BECAUSE']], hint: 'First word of ArnoldC\'s if-statement.'
    }),
    L('ar16', 'arnoldc', 2, 'If / Else Branching Trace', 'When the tested variable is `0` (`@I LIED`), execution skips to the `BULLSHIT` else branch.', {
      k: 'predict', code: 'HEY CHRISTMAS TREE ok\nYOU SET US UP @I LIED\nBECAUSE I\'M GOING TO SAY PLEASE ok\n  TALK TO THE HAND "YES"\nBULLSHIT\n  TALK TO THE HAND "NO"\nYOU HAVE NO RESPECT FOR LOGIC', ans: ['NO'], hint: 'ok is 0 (@I LIED), so the else branch prints NO.'
    }),
    L('ar17', 'arnoldc', 2, 'While Loops: STICK AROUND ... CHILL', 'Loops repeat while a condition variable is non-zero: `STICK AROUND <cond>` ... `CHILL`.', {
      k: 'blank', code: '___ AROUND running\n  TALK TO THE HAND count\n  GET TO THE CHOPPER running\n    HERE IS MY INVITATION @I LIED\n  ENOUGH TALK\n___', ans: [['STICK'], ['CHILL']], hint: 'While-loop opening word and closing keyword.'
    }),
    L('ar18', 'arnoldc', 3, 'Updating the Loop Condition Variable', 'Because `STICK AROUND` only accepts a variable (not an inline expression), you must recompute the boolean condition variable inside the loop body before `CHILL`.', {
      k: 'choice', q: 'Why does `STICK AROUND x > 0` fail to compile in ArnoldC?', opts: ['STICK AROUND only accepts a single variable name, not an expression', 'ArnoldC does not support while loops', 'Variables cannot be compared to 0', 'CHILL must come before STICK AROUND'], a: 0
    }),
    P('arP2', 'arnoldc', 2, 'Project: Countdown with STICK AROUND', 'Trace this ArnoldC loop starting at `n = 3`. What does it print (one number per line)?', {
      k: 'predict', code: 'HEY CHRISTMAS TREE n\nYOU SET US UP 3\nSTICK AROUND n\n  TALK TO THE HAND n\n  GET TO THE CHOPPER n\n    HERE IS MY INVITATION n\n    GET DOWN 1\n  ENOUGH TALK\nCHILL', ans: ['3\n2\n1'], hint: 'n is truthy for 3, 2, 1, then hits 0 and exits.'
    }),
    L('ar19', 'arnoldc', 3, 'Declaring Methods: LISTEN TO ME VERY CAREFULLY', 'Define a method outside `IT\'S SHOWTIME` with `LISTEN TO ME VERY CAREFULLY <name>` and close it with `HASTA LA VISTA, BABY`.', {
      k: 'blank', code: 'LISTEN TO ME VERY ___ greet\n  TALK TO THE HAND "HELLO"\nHASTA LA VISTA, ___', ans: [['CAREFULLY'], ['BABY']], hint: 'Complete the method header and closing quote.'
    }),
    L('ar20', 'arnoldc', 3, 'Parameters: I NEED YOUR CLOTHES...', 'Declare each method parameter with `I NEED YOUR CLOTHES YOUR BOOTS AND YOUR MOTORCYCLE <param>`.', {
      k: 'choice', q: 'What does `I NEED YOUR CLOTHES YOUR BOOTS AND YOUR MOTORCYCLE x` declare inside an ArnoldC method?', opts: ['A local constant', 'A method parameter named x', 'A global array', 'A return value'], a: 1
    }),
    L('ar21', 'arnoldc', 3, 'Non-Void Methods & I\'LL BE BACK', 'Methods that return a value MUST include `GIVE THESE PEOPLE AIR` in their header and return with `I\'LL BE BACK <val>`.', {
      k: 'blank', code: 'LISTEN TO ME VERY CAREFULLY getTen\n  GIVE THESE PEOPLE ___\n  I\'LL BE ___ 10\nHASTA LA VISTA, BABY', ans: [['AIR'], ['BACK']], hint: 'Non-void marker and return statement.'
    }),
    L('ar22', 'arnoldc', 3, 'Calling Methods: DO IT NOW & GET YOUR ASS TO MARS', 'Call a void method with `DO IT NOW <name> <args>`. To store a return value into `res`, precede `DO IT NOW` with `GET YOUR ASS TO MARS res`.', {
      k: 'predict', code: '// doubleIt(n) returns n * 2\nHEY CHRISTMAS TREE ans\nYOU SET US UP 0\nGET YOUR ASS TO MARS ans\nDO IT NOW doubleIt 6\nTALK TO THE HAND ans', ans: ['12'], hint: 'doubleIt(6) returns 12 into ans.'
    }),
    L('ar23', 'arnoldc', 3, 'Fix the Missing Non-Void Declaration', 'Returning a value with `I\'LL BE BACK` without `GIVE THESE PEOPLE AIR` fails bytecode verification.', {
      k: 'fix', code: 'LISTEN TO ME VERY CAREFULLY one\n  GIVE THESE PEOPLE WATER\n  I\'LL BE BACK 1\nHASTA LA VISTA, BABY', line: 2, ans: ['  GIVE THESE PEOPLE AIR', 'GIVE THESE PEOPLE AIR'], hint: 'Total Recall quote: GIVE THESE PEOPLE AIR.'
    }),
    L('ar24', 'arnoldc', 3, 'Reading Integer Input', 'ArnoldC reads an integer from stdin using the built-in method `I WANT TO ASK YOU A BUNCH OF QUESTIONS AND I WANT TO HAVE THEM ANSWERED IMMEDIATELY` via `GET YOUR ASS TO MARS` + `DO IT NOW`.', {
      k: 'choice', q: 'How does an ArnoldC program read an integer from the user?', opts: ['LISTEN TO YOUR HEART', 'GIMMEH var', 'GET YOUR ASS TO MARS var + DO IT NOW I WANT TO ASK YOU A BUNCH OF QUESTIONS...', 'TALK TO THE HAND var'], a: 2
    }),
    L('ar25', 'arnoldc', 3, 'JVM Bytecode Compilation (ASM)', 'ArnoldC\'s Scala compiler parses source using Parboiled PEG grammars and emits standard JVM `.class` files via ASM—so compiled ArnoldC runs directly on `java`!', {
      k: 'choice', q: 'What target runtime executes compiled ArnoldC programs?', opts: ['x86 real mode', 'Java Virtual Machine (JVM)', 'Python bytecode VM', 'WebAssembly only'], a: 1
    }),
    L('ar26', 'arnoldc', 3, 'Void Return Statement', 'Inside a void method (without `GIVE THESE PEOPLE AIR`), bare `I\'LL BE BACK` (with no argument) returns early to the caller.', {
      k: 'choice', q: 'What does a bare `I\'LL BE BACK` (no value) do inside a void ArnoldC method?', opts: ['Returns early from the method', 'Terminates the JVM', 'Throws an exception', 'Prints 0'], a: 0
    }),
    L('ar27', 'arnoldc', 3, 'Recursion on the JVM Stack', 'Because each ArnoldC method compiles to a real JVM `public static` method, methods can call themselves recursively using JVM call-stack frames!', {
      k: 'choice', q: 'Why does recursion work natively in ArnoldC?', opts: ['Each ArnoldC method compiles to a JVM static method with its own stack frame', 'ArnoldC uses a global tape', 'Loops are converted to recursion', 'Methods share one global register'], a: 0
    }),
    P('arP3', 'arnoldc', 3, 'Project: Recursive Sum Method', 'Trace `sumTo(3)`: if `n > 0` returns `n + sumTo(n - 1)`, else returns `0`. What does `sumTo(3)` return?', {
      k: 'predict', code: '// sumTo(n): if n > 0 -> n + sumTo(n-1), else 0\n// GET YOUR ASS TO MARS res\n// DO IT NOW sumTo 3\n// TALK TO THE HAND res', ans: ['6'], hint: '3 + 2 + 1 + 0 = 6.'
    }),

    // ==================== ROCKSTAR ====================
    L('rs4', 'rockstar', 1, 'Output Aliases: Say, Shout, Whisper, Scream', 'Rockstar provides four synonymous output keywords so your code matches the mood of the song: `Say`, `Shout`, `Whisper`, and `Scream`.', {
      k: 'predict', code: 'Shout "Rock"\nWhisper "on"', ans: ['Rock\non'], hint: 'Both Shout and Whisper print their argument on a new line.'
    }),
    L('rs5', 'rockstar', 1, 'Common vs. Proper Variables', 'Common variables pair an article/determiner with a lowercase word (`my heart`, `the fire`, `a dream`). Proper variables use Capitalized Words (`Tommy`, `Doctor Feelgood`).', {
      k: 'choice', q: 'Which of the following is a valid COMMON variable in Rockstar?', opts: ['my heart', 'heart', 'my_heart', '123heart'], a: 0
    }),
    L('rs6', 'rockstar', 1, 'Pronoun Variables (it, he, she, they)', 'Pronouns like `it`, `he`, `she`, `him`, `her`, `they`, `them` automatically refer to the MOST RECENTLY named variable!', {
      k: 'predict', code: 'Tommy is 42\nShout him', ans: ['42'], hint: '"him" refers to Tommy (42).'
    }, { pitfall: 'Be careful: mentioning any new variable updates what pronouns point to!' }),
    L('rs7', 'rockstar', 2, 'Poetic Number Literals (Mod 10)', 'After `is`/`was`/`were`/`are`, each word\'s letter count modulo 10 becomes one digit. A 10-letter word is `0`, a 13-letter word is `3`, and apostrophes are ignored!', {
      k: 'predict', code: 'My life is a song\nShout my life', ans: ['14'], hint: '"a" = 1 letter, "song" = 4 letters -> 14.'
    }),
    L('rs8', 'rockstar', 2, 'Decimals & 10-Letter Zeros', 'A period (`.`) inside a poetic number literal inserts a decimal point, and any 10-letter word encodes `0`. For example, `a lovestruck ladykiller` is `1`, `10%10=0`, `10%10=0` = `100`!', {
      k: 'predict', code: 'Pi is a. day\nShout Pi', ans: ['1.3'], hint: '"a" = 1, "." = decimal point, "day" = 3 -> 1.3.'
    }),
    L('rs9', 'rockstar', 1, 'Poetic Strings (says) & Constants', 'Use `says` for unquoted poetic strings (`Tommy says hello`). Built-in constants include `mysterious` (undefined), `nothing`/`nobody`/`nowhere` (0/null), `true`/`right`/`yes`, and `false`/`wrong`/`lies`.', {
      k: 'predict', code: 'Gina says keep the faith\nShout Gina', ans: ['keep the faith'], hint: 'Everything after "says" is the string literal.'
    }),
    P('rsP1', 'rockstar', 2, 'Project: Decode the Power-Ballad Number', 'Decode this classic Rockstar poetic number literal! Count the letters in each word (modulo 10): `a` (1), `fire` (4), `burning` (7). What does `Shout it` print?', {
      k: 'predict', code: 'Desire was a fire burning\nShout it', ans: ['147'], hint: 'a=1, fire=4, burning=7 -> 147.'
    }),
    L('rs10', 'rockstar', 2, 'Put ... Into & Let ... Be', 'Assign computed expressions using `Put <expr> into <var>` or `Let <var> be <expr>`. (Remember: `is`/`was` triggers poetic literals, whereas `Put`/`Let` evaluates normal expressions!)', {
      k: 'blank', code: '___ 10 into my soul\n___ my heart be 5\nShout my soul', ans: [['Put'], ['Let']], hint: 'Value-first assignment keyword, then variable-first keyword.'
    }),
    L('rs11', 'rockstar', 2, 'Build Up & Knock Down', 'Increment a variable by 1 with `Build <var> up` and decrement with `Knock <var> down`. Repeating `up` (`Build x up, up`) adds 1 for each `up`!', {
      k: 'predict', code: 'Put 5 into Tommy\nBuild Tommy up, up\nKnock him down\nShout Tommy', ans: ['6'], hint: '5 + 2 - 1 = 6.'
    }),
    L('rs12', 'rockstar', 2, 'Poetic Arithmetic Operators', 'Rockstar math uses lyrical aliases: `plus`/`with` (+), `minus`/`without` (-), `times`/`of` (*), and `over`/`between` (/).', {
      k: 'predict', code: 'Put 6 of 7 without 2 into the answer\nShout it', ans: ['40'], hint: '(6 * 7) - 2 = 40.'
    }),
    L('rs13', 'rockstar', 2, 'Compound Assignment', 'Rockstar supports shorthand compound assignment like `Let x be with 5` (`x += 5`) or `Let x be of 2` (`x *= 2`).', {
      k: 'predict', code: 'Put 3 into my fire\nLet my fire be of 4\nShout it', ans: ['12'], hint: '3 * 4 = 12.'
    }),
    L('rs14', 'rockstar', 2, 'Fix the Reversed Put Statement', '`Put` always takes `<value> into <variable>`, never `<variable> into <value>`.', {
      k: 'fix', code: 'Put my heart into 10\nShout my heart', line: 1, ans: ['Put 10 into my heart'], hint: 'Swap 10 and my heart so 10 goes into my heart.'
    }),
    L('rs15', 'rockstar', 2, 'If / Else & Blank-Line Block Closing', 'Rockstar uses NO braces or `end` keywords! Every `If`, `Else`, `While`, `Until`, or function block ends at the next BLANK LINE (or EOF).', {
      k: 'predict', code: 'Put 10 into Tommy\nIf Tommy is 10\nShout "Yes"\nElse\nShout "No"\n\nShout "End"', ans: ['Yes\nEnd'], hint: 'Blank line closes the If/Else block before Shout "End".'
    }),
    L('rs16', 'rockstar', 2, 'Lyrical Comparisons', 'Equality is `is`, inequality is `ain\'t` or `isn\'t`, `>` is `is higher than`/`is greater than`, `<` is `is lower than`/`is less than`, and `>=` is `is as high as`.', {
      k: 'blank', code: 'If my score is ___ than 50\nShout "High"', ans: [['higher', 'greater', 'bigger', 'stronger']], hint: 'Lyrical greater-than word.'
    }),
    L('rs17', 'rockstar', 2, 'Boolean Logic: and, or, nor, not', 'Combine conditions with `and`, `or`, `nor`, and `not`.', {
      k: 'choice', q: 'What does `If Tommy ain\'t 0 and Gina is 1` check in Rockstar?', opts: ['Tommy != 0 && Gina == 1', 'Tommy == 0 || Gina == 1', 'Tommy > 0 && Gina < 1', 'Tommy != 0 || Gina != 1'], a: 0
    }),
    L('rs18', 'rockstar', 3, 'Stray Blank Line Bug', 'A blank line immediately closes an open `If` block—so putting a blank line between `If` and its body leaves the body executing unconditionally!', {
      k: 'choice', q: 'What happens in Rockstar if you accidentally place a blank line right after `If x is 0`?', opts: ['Syntax error', 'The If block closes immediately as empty, and the next line runs unconditionally', 'Rockstar ignores blank lines', 'It creates an Else branch'], a: 1
    }),
    P('rsP2', 'rockstar', 2, 'Project: Lyric Guard', 'Trace this conditional ballad with `Midnight = 12`. What does it print?', {
      k: 'predict', code: 'Put 12 into Midnight\nIf Midnight is as high as 12\nShout "Encore"\nElse\nShout "Wait"', ans: ['Encore'], hint: '12 >= 12 is true -> Encore.'
    }),
    L('rs19', 'rockstar', 2, 'While & Until Loops', '`While <cond>` repeats while true; `Until <cond>` repeats while false. Both close at the next blank line.', {
      k: 'predict', code: 'Put 3 into my time\nWhile my time ain\'t 0\nShout my time\nKnock it down', ans: ['3\n2\n1'], hint: 'Prints 3, 2, 1 and stops when my time reaches 0.'
    }),
    L('rs20', 'rockstar', 2, 'Break It Down & Take It to the Top', '`Break it down` breaks out of a loop (`break`), and `Take it to the top` jumps to the next iteration (`continue`).', {
      k: 'blank', code: 'While true\nShout "Solo"\n___ it down', ans: [['Break']], hint: 'Rockstar break statement.'
    }),
    L('rs21', 'rockstar', 3, 'Defining Functions with takes & Give back', 'Declare a function with `<Name> takes <p1> and <p2>`, return a value with `Give back <expr>`, and end the function with a blank line.', {
      k: 'blank', code: 'Double ___ my number\nGive ___ my number of 2', ans: [['takes'], ['back']], hint: 'Parameter keyword and return keyword.'
    }),
    L('rs22', 'rockstar', 3, 'Calling Functions with taking', 'Call a function with `<Name> taking <arg1>, <arg2>` (or `&` / `\'n\'` between arguments).', {
      k: 'predict', code: 'Add takes a and b\nGive back a with b\n\nShout Add taking 4, 9', ans: ['13'], hint: '4 + 9 = 13.'
    }),
    L('rs23', 'rockstar', 3, 'Comments in Parentheses', 'In Rockstar, anything enclosed in parentheses `(...)` is treated as a comment—ideal for backing vocals or chord annotations!', {
      k: 'predict', code: 'Put 7 into my luck (oh yeah!)\nShout my luck', ans: ['7'], hint: '(oh yeah!) is ignored as a comment.'
    }),
    L('rs24', 'rockstar', 3, 'Arrays: Rock (Push) & Roll (Shift/Pop)', '`Rock <arr> with <val>` pushes `<val>` onto an array. `Roll <arr> into <var>` removes and returns the FIRST element from the array!', {
      k: 'predict', code: 'Rock the list with 10\nRock the list with 20\nRoll the list into first\nShout first', ans: ['10'], hint: 'Roll removes from the front of the list -> 10.'
    }),
    L('rs25', 'rockstar', 3, 'Strings: Cut (Split) & Join', '`Cut <str> into <arr> with <delim>` splits a string into an array; `Join <arr> into <str> with <delim>` joins an array back into a string.', {
      k: 'blank', code: '___ "a-b-c" into parts with "-"\n___ parts into line with ","', ans: [['Cut'], ['Join']], hint: 'Split keyword, then join keyword.'
    }),
    L('rs26', 'rockstar', 3, 'Cast & Listen To (Input)', '`Cast <num> into <var>` converts an ASCII code to a character (or parses a numeric string). `Listen to <var>` reads a line from standard input.', {
      k: 'predict', code: 'Cast 65 into my note\nShout my note', ans: ['A'], hint: 'ASCII 65 is "A".'
    }),
    L('rs27', 'rockstar', 3, 'Rockstar 1.0 vs. Rockstar 2.0', 'The reference JavaScript interpreter Satriani popularized Rockstar 1.0; Rockstar 2.0 (written in .NET/WASM) formalized strict grammar rules, `Rock`/`Roll` lists, and unambiguous expression parsing.', {
      k: 'choice', q: 'Who created the Rockstar programming language as a parody of "rockstar developer" job postings?', opts: ['David Morgan-Mar', 'Dylan Beattie', 'Lauri Hartikka', 'Torbjörn Söderstedt'], a: 1
    }),
    P('rsP3', 'rockstar', 3, 'Project: Mini FizzBuzz Function', 'Trace this Rockstar divisibility helper `Mod takes x and y` (returning `x` minus `y` until `< y`). What does `Shout Mod taking 10, 3` print?', {
      k: 'predict', code: 'Mod takes x and y\nWhile x is as high as y\nLet x be without y\n\nGive back x\n\nShout Mod taking 10, 3', ans: ['1'], hint: '10 - 3 = 7, - 3 = 4, - 3 = 1 (< 3) -> returns 1.'
    }),

    // ==================== EMOJICODE ====================
    L('em4', 'emojicode', 1, 'Program Entry: 🏁 🍇 ... 🍉', 'Every Emojicode executable starts in the checkered flag block `🏁 🍇 ... 🍉`. Code blocks are always delimited by grapes `🍇` (open) and watermelon `🍉` (close).', {
      k: 'blank', code: '___ 🍇\n  😀 🔤Hi!🔤❗️\n___', ans: [['🏁'], ['🍉']], hint: 'Start block emoji and closing block emoji.'
    }),
    L('em5', 'emojicode', 1, 'Printing & Comments (😀 and 💭)', 'Print strings with `😀 🔤...🔤❗️` (always ending with `❗️`). Single-line comments start with `💭` and multi-line comments use `💭🔜 ... 🔚💭`.', {
      k: 'predict', code: '🏁 🍇\n  💭 Say hello\n  😀 🔤Emoji!🔤❗️\n🍉', ans: ['Emoji!'], hint: '😀 prints the string inside 🔤...🔤.'
    }),
    L('em6', 'emojicode', 1, 'Immutable Variables with ➡️', 'Variables in Emojicode are immutable by default and use value-first syntax: `42 ➡️ answer` binds `42` to `answer`.', {
      k: 'blank', code: '🏁 🍇\n  10 ___ score\n  😀 🔤🧲score🧲🔤❗️\n🍉', ans: [['➡️']], hint: 'Right-arrow assignment emoji.'
    }),
    L('em7', 'emojicode', 1, 'Mutable Variables: 🖍🆕 & 🖍', 'To create a mutable variable, declare it with the crayon `🖍🆕 count` (or `10 ➡️ 🖍🆕 count`), and update it using `20 ➡️ 🖍count`.', {
      k: 'predict', code: '🏁 🍇\n  5 ➡️ 🖍🆕 n\n  9 ➡️ 🖍n\n  😀 🔤🧲n🧲🔤❗️\n🍉', ans: ['9'], hint: 'n is mutable and reassigned to 9.'
    }),
    L('em8', 'emojicode', 2, 'Primitive Types: 🔢 💯 👌 🔡 🔣', 'Emojicode\'s core primitive types are `🔢` (integer), `💯` (double/float), `👌` (boolean: `👍` true / `👎` false), `🔡` (string), and `🔣` (Unicode character/symbol).', {
      k: 'choice', q: 'Which emoji represents the boolean type (`👍` / `👎`) in Emojicode?', opts: ['🔢', '👌', '🔡', '💯'], a: 1
    }),
    L('em9', 'emojicode', 2, 'String Interpolation with 🧲', 'Embed expressions directly inside `🔤...🔤` strings by wrapping them in magnet emojis `🧲expr🧲`.', {
      k: 'predict', code: '🏁 🍇\n  3 ➡️ a\n  4 ➡️ b\n  😀 🔤🧲a🧲+🧲b🧲=7🔤❗️\n🍉', ans: ['3+4=7'], hint: 'Magnets interpolate a (3) and b (4).'
    }),
    P('emP1', 'emojicode', 2, 'Project: Typed Emoji Arithmetic', 'Trace this Emojicode program with mutable variable `total`. What does it print?', {
      k: 'predict', code: '🏁 🍇\n  10 ➡️ 🖍🆕 total\n  total ➕ 5 ➡️ 🖍total\n  😀 🔤Total: 🧲total🧲🔤❗️\n🍉', ans: ['Total: 15'], hint: '10 + 5 = 15, interpolated after "Total: ".'
    }),
    L('em10', 'emojicode', 2, 'Arithmetic Operators: ➕ ➖ ✖️ ➗ 🚮', 'Emojicode uses infix arithmetic emoji: `➕` (+), `➖` (-), `✖️` (*), `➗` (/), and `🚮` (modulo/remainder).', {
      k: 'predict', code: '🏁 🍇\n  😀 🔤🧲17 🚮 5🧲🔤❗️\n🍉', ans: ['2'], hint: '17 % 5 = 2.'
    }),
    L('em11', 'emojicode', 2, 'Comparisons: ◀️ ▶️ 🙌 😛', 'Compare numbers with `◀️` (<), `▶️` (>), `🙌` (==), and `😛` (!=), yielding `👍` or `👎`.', {
      k: 'choice', q: 'Which Emojicode operator tests equality (`==`)?', opts: ['◀️', '▶️', '🙌', '😛'], a: 2
    }),
    L('em12', 'emojicode', 2, 'Boolean Logic: 🤝 👐 ❗️', 'Combine booleans with `🤝` (logical AND), `👐` (logical OR), and prefix `❗️` (logical NOT).', {
      k: 'choice', q: 'What does `👍 🤝 👎` evaluate to in Emojicode?', opts: ['👍', '👎', '0', '🤷'], a: 1
    }),
    L('em13', 'emojicode', 2, 'Conditionals: ↪️, 🙅↪️, 🙅', 'Branch with `↪️ cond 🍇 ... 🍉` (if), `🙅↪️ cond 🍇 ... 🍉` (else if), and `🙅 🍇 ... 🍉` (else).', {
      k: 'predict', code: '🏁 🍇\n  8 ➡️ x\n  ↪️ x ▶️ 5 🍇\n    😀 🔤BIG🔤❗️\n  🍉 🙅 🍇\n    😀 🔤SMALL🔤❗️\n  🍉\n🍉', ans: ['BIG'], hint: '8 > 5 is true -> prints BIG.'
    }),
    L('em14', 'emojicode', 2, 'Fix the Missing Call Terminator', 'Every method call like `😀` (print) must terminate with `❗️`.', {
      k: 'fix', code: '🏁 🍇\n  😀 🔤Done🔤\n🍉', line: 2, ans: ['  😀 🔤Done🔤❗️', '😀 🔤Done🔤❗️'], hint: 'Add ❗️ at the end of the print statement.'
    }),
    L('em15', 'emojicode', 2, 'While Loops with 🔁', '`🔁 cond 🍇 ... 🍉` repeats its block as long as `cond` evaluates to `👍`.', {
      k: 'predict', code: '🏁 🍇\n  1 ➡️ 🖍🆕 i\n  🔁 i ◀️ 4 🍇\n    😀 🔤🧲i🧲🔤❗️\n    i ➕ 1 ➡️ 🖍i\n  🍉\n🍉', ans: ['1\n2\n3'], hint: 'Prints 1, 2, 3 while i < 4.'
    }),
    L('em16', 'emojicode', 2, 'For-In Loops (🔂) & Ranges (⏩)', '`🔂 item collection 🍇 ... 🍉` iterates over any iterable. `⏩ start stop ❗️` creates a half-open integer range `[start, stop)`.', {
      k: 'predict', code: '🏁 🍇\n  🔂 n ⏩ 2 5 ❗️ 🍇\n    😀 🔤🧲n🧲🔤❗️\n  🍉\n🍉', ans: ['2\n3\n4'], hint: 'Half-open range 2..5 yields 2, 3, 4.'
    }),
    L('em17', 'emojicode', 2, 'Lists: 🍿 ... 🍆', 'List literals are enclosed between popcorn `🍿` and eggplant `🍆` with space-separated elements: `🍿 10 20 30 🍆`.', {
      k: 'blank', code: '___ 1 2 3 ___ ➡️ nums', ans: [['🍿'], ['🍆']], hint: 'Popcorn opens a list, eggplant closes it.'
    }),
    L('em18', 'emojicode', 2, 'Dictionaries: 🍯 ... 🍆', 'Dictionary literals start with honey pot `🍯` and end with `🍆`, pairing keys and values: `🍯 🔤a🔤 1 🔤b🔤 2 🍆`.', {
      k: 'choice', q: 'Which emoji starts a dictionary literal in Emojicode?', opts: ['🍿', '🍯', '⏩', '📦'], a: 1
    }),
    P('emP2', 'emojicode', 2, 'Project: Summing a List with 🔂', 'Trace this Emojicode accumulator loop over `🍿 2 4 6 🍆`. What does it print?', {
      k: 'predict', code: '🏁 🍇\n  0 ➡️ 🖍🆕 sum\n  🔂 x 🍿 2 4 6 🍆 🍇\n    sum ➕ x ➡️ 🖍sum\n  🍉\n  😀 🔤🧲sum🧲🔤❗️\n🍉', ans: ['12'], hint: '2 + 4 + 6 = 12.'
    }),
    L('em19', 'emojicode', 3, 'Classes with 🐇', 'Declare a class with `🐇 ClassName 🍇 ... 🍉`. Instance variables are declared inside the class body with their types.', {
      k: 'blank', code: '___ Counter 🍇\n  🖍🆕 value 🔢\n🍉', ans: [['🐇']], hint: 'Rabbit emoji declares a class.'
    }),
    L('em20', 'emojicode', 3, 'Initializers (🆕) & Instantiation', 'Constructors are declared with `🆕` inside a class, and objects are instantiated with `🆕 ClassName args ❗️`.', {
      k: 'choice', q: 'How do you create a new instance of class `Dog` with a no-arg initializer in Emojicode?', opts: ['new Dog()', '🆕 Dog ❗️', '🐇 Dog ❗️', '🐕 Dog ❗️'], a: 1
    }),
    L('em21', 'emojicode', 3, 'Methods (❗️), Return (↩️) & Self (🐕)', 'Define a method with `❗️ name param type ➡️ retType 🍇 ... 🍉`. Return a value with `↩️` and reference the current instance with `🐕`.', {
      k: 'blank', code: '🐇 Math 🍇\n  ___ dbl n 🔢 ➡️ 🔢 🍇\n    ___ n ✖️ 2\n  🍉\n🍉', ans: [['❗️'], ['↩️']], hint: 'Method declaration emoji and return emoji.'
    }),
    L('em22', 'emojicode', 3, 'Prefix Method Call Syntax', 'Emojicode calls methods in prefix order: `methodName object arg1 arg2 ❗️`—the method name comes BEFORE the receiver object!', {
      k: 'choice', q: 'Given an object `calc` with method `add` taking two numbers, how do you call it in Emojicode?', opts: ['calc.add(2, 3)', 'add calc 2 3 ❗️', 'calc add 2 3 ❗️', '❗️ add calc 2 3'], a: 1
    }),
    L('em23', 'emojicode', 3, 'Packages & Standard Library (📦)', 'Emojicode organizes libraries into packages imported with `📦 name` (e.g., `📦 files`, `📦 sockets`). The core package `s` is imported automatically.', {
      k: 'choice', q: 'Which emoji imports an external package in Emojicode?', opts: ['📦', '🐇', '🏁', '🐊'], a: 0
    }),
    L('em24', 'emojicode', 3, 'Optional Types (🍬) & No Value (🤷)', 'Any type prefixed with candy `🍬` (like `🍬🔢`) is an optional that can hold either a value or `🤷` (no value/null). Non-optional types can NEVER be null!', {
      k: 'choice', q: 'What does `🤷` represent in Emojicode\'s optional type system?', opts: ['An integer zero', 'No value (null/none) for an optional type', 'A syntax error', 'An empty string'], a: 1
    }),
    L('em25', 'emojicode', 3, 'Safe Unwrapping with ↪️ var 🍺 opt', 'Safely unwrap an optional with `↪️ val 🍺 opt 🍇 ... 🍉` (executes only if `opt` is not `🤷`). Standalone `🍺 opt` force-unwraps and panics on `🤷`!', {
      k: 'blank', code: '↪️ name ___ maybeName 🍇\n  😀 name❗️\n🍉', ans: [['🍺']], hint: 'Beer mug emoji unwraps an optional.'
    }),
    L('em26', 'emojicode', 3, 'Protocols (🐊) & Generics (🐚)', 'Emojicode supports interfaces called protocols (`🐊 Name 🍇 ... 🍉`) and compile-time parametric generics (`🐚 T ⚪️`).', {
      k: 'choice', q: 'Which emoji declares a protocol (interface) in Emojicode?', opts: ['🐇', '🐊', '🐕', '🍬'], a: 1
    }),
    L('em27', 'emojicode', 3, 'Error Handling (🚨) & LLVM Compilation', 'Functions that can fail declare an error type with `🚨 ErrorType`, and the `emojicodec` compiler compiles Emojicode directly to native machine code via LLVM!', {
      k: 'choice', q: 'What compiler backend does `emojicodec` use to produce native binaries?', opts: ['JVM', 'LLVM', 'CPython', 'V8'], a: 1
    }),
    P('emP3', 'emojicode', 3, 'Project: Safe Optional Unwrap', 'Trace what this Emojicode program prints when `maybe` holds `🔤OK🔤`.', {
      k: 'predict', code: '🏁 🍇\n  🔤OK🔤 ➡️ maybe 🍬🔡\n  ↪️ val 🍺 maybe 🍇\n    😀 val❗️\n  🍉 🙅 🍇\n    😀 🔤EMPTY🔤❗️\n  🍉\n🍉', ans: ['OK'], hint: 'maybe is present ("OK"), so val unwraps to "OK" and prints it.'
    }),

    // ==================== CHICKEN ====================
    L('ck4', 'chicken', 1, 'Counting Chickens per Line', 'In Chicken, every line is compiled to a single integer equal to the number of times the word `chicken` appears on that line.', {
      k: 'predict', code: '// What opcode integer does this line compile to?\nchicken chicken chicken chicken', ans: ['4'], hint: 'Count the occurrences of "chicken": 4.'
    }),
    L('ck5', 'chicken', 1, 'Empty Line = Opcode 0 (Exit)', 'An empty line contains `0` chickens, which encodes opcode `0` (`axe` / exit). When executed, the VM halts and outputs the top value on the stack!', {
      k: 'choice', q: 'What happens when the Chicken VM executes an empty line (0 chickens)?', opts: ['It is ignored like a comment', 'It exits and outputs the top of the stack', 'It pushes 0 onto the stack', 'It throws a syntax error'], a: 1
    }, { pitfall: 'Never put blank lines for formatting in Chicken—every blank line is an exit instruction!' }),
    L('ck6', 'chicken', 1, 'Opcode 1: Push "chicken"', 'A line with exactly `1` chicken executes opcode `1` (`chicken`), which pushes the string `"chicken"` onto the stack.', {
      k: 'predict', code: 'chicken\n\n// Line 1: 1 chicken -> push "chicken"\n// Line 2: 0 chickens -> exit and output top of stack', ans: ['chicken'], hint: 'Pushes "chicken", then exits and outputs it.'
    }),
    L('ck7', 'chicken', 2, 'Arithmetic Opcodes: 2 (Add), 3 (Sub), 4 (Mul)', 'Opcodes `2`, `3`, and `4` pop two values (`b` then `a`) and push `a + b` (2 = add), `a - b` (3 = sub), or `a * b` (4 = mul).', {
      k: 'choice', q: 'How many `chicken`s on a line encode the `multiply` opcode?', opts: ['2', '3', '4', '5'], a: 2
    }),
    L('ck8', 'chicken', 2, 'Pushing Numbers: Opcodes >= 10 (N - 10)', 'Any line with `N >= 10` chickens pushes the integer `N - 10` onto the stack! Thus `10` chickens pushes `0`, and `17` chickens pushes `7`.', {
      k: 'predict', code: '// Line 1: 15 chickens (push 5)\n// Line 2: 0 chickens (exit)\n// What does the VM output?', ans: ['5'], hint: '15 - 10 = 5.'
    }),
    L('ck9', 'chicken', 2, 'How Many Chickens to Push 0?', 'Remember: `0` chickens is EXIT, not push 0! To push the integer `0`, you must write `10` chickens (`10 - 10 = 0`).', {
      k: 'predict', code: '// How many "chicken"s are needed on one line to push the integer 0?', ans: ['10'], hint: 'N - 10 = 0 => N = 10.'
    }),
    P('ckP1', 'chicken', 2, 'Project: Computing 3 + 4 in Chicken', 'Trace this 4-line Chicken program: line 1 has 13 chickens, line 2 has 14 chickens, line 3 has 2 chickens (`add`), line 4 is empty (`exit`). What does it output?', {
      k: 'predict', code: '// 13 chickens -> push 3\n// 14 chickens -> push 4\n//  2 chickens -> add\n//  0 chickens -> exit', ans: ['7'], hint: '3 + 4 = 7.'
    }),
    L('ck10', 'chicken', 2, 'Unified Stack & Memory Layout', 'Chicken\'s VM uses a single unified array: `stack[0]` points to the array itself, `stack[1]` holds user input, `stack[2..codeEnd]` holds the program opcodes, and the data stack grows right after!', {
      k: 'choice', q: 'In the Chicken VM\'s unified memory array, what is stored at index `1`?', opts: ['The first program instruction', 'The user input string', 'The instruction pointer', 'The number 0'], a: 1
    }),
    L('ck11', 'chicken', 2, 'Opcode 6: Load (Two-Line Instruction!)', 'Opcode `6` (`load`) is unique: it consumes the NEXT line as a source flag (`0` = load from stack, `1` = load from input string), pops an index from the stack, and pushes `source[index]`.', {
      k: 'choice', q: 'Why does a blank line (`0` chickens) immediately after a 6-chicken line NOT exit the program?', opts: ['Load (6) consumes the next line as its source flag (0 = stack)', 'Blank lines are ignored after line 6', 'Exit is opcode 10', 'Load skips two lines'], a: 0
    }),
    L('ck12', 'chicken', 3, 'Opcode 7: Store to Memory', 'Opcode `7` (`store`) pops an address `addr`, then pops a value `val`, and writes `stack[addr] = val` directly into the unified memory array!', {
      k: 'choice', q: 'What does opcode `7` (`store`) pop from the stack and in what order?', opts: ['Value first, then address', 'Address first (top of stack), then value', 'Only an address', 'Two strings'], a: 1
    }),
    L('ck13', 'chicken', 3, 'Reading Character 0 of User Input', 'To load the first character of user input (`input[0]`), push `0` (10 chickens), then execute `load` (6 chickens) followed by `1` chicken (source = input)!', {
      k: 'blank', code: '// Push index 0, then load from input (source 1):\n(10 chickens) // push 0\n(___ chickens) // load\n(___ chicken)  // source = input', ans: [['6'], ['1']], hint: 'Opcode for load is 6; source flag for input is 1.'
    }),
    L('ck14', 'chicken', 2, 'Subtraction Order on the Stack', 'Opcode `3` (`sub`) pops top (`b`), pops next (`a`), and pushes `a - b` (the earlier-pushed value minus the later-pushed value).', {
      k: 'predict', code: '// 19 chickens -> push 9\n// 14 chickens -> push 4\n//  3 chickens -> sub (9 - 4)\n//  0 chickens -> exit', ans: ['5'], hint: '9 - 4 = 5.'
    }),
    L('ck15', 'chicken', 2, 'Opcode 9: ASCII Char Conversion', 'Opcode `9` (`char` / `BBQ`) pops an integer `n` and pushes the single-character ASCII string `String.fromCharCode(n)`.', {
      k: 'predict', code: '// 75 chickens -> push 65\n//  9 chickens -> char\n//  0 chickens -> exit', ans: ['A'], hint: 'ASCII 65 is "A".'
    }),
    L('ck16', 'chicken', 2, 'String Concatenation via Add (Opcode 2)', 'Because the reference Chicken VM is written in JavaScript, opcode `2` (`add`) concatenates strings whenever either operand is a string!', {
      k: 'predict', code: '// 1 chicken  -> push "chicken"\n// 1 chicken  -> push "chicken"\n// 2 chickens -> add\n// 0 chickens -> exit', ans: ['chickenchicken'], hint: '"chicken" + "chicken" = "chickenchicken".'
    }),
    L('ck17', 'chicken', 2, 'Building Multi-Character Output', 'Since Chicken only outputs the SINGLE top value on the stack at exit, programs build full output strings by concatenating characters with opcode `2` (`add`)!', {
      k: 'choice', q: 'How does a Chicken program output `"Hello World"` when there is no print-character loop syscall?', opts: ['It concatenates characters on the stack with opcode 2 (add) and exits with opcode 0', 'It calls printf via opcode 9', 'It stores characters at stack[0]', 'It writes to stdout on every push'], a: 0
    }),
    L('ck18', 'chicken', 3, 'Shrinking Large ASCII Codes with Multiply', 'Instead of writing `75` chickens on one line to push `65`, you can push `8` (18), push `8` (18), `mul` (4), push `1` (11), `add` (2)—using only 53 chickens total!', {
      k: 'predict', code: '// PUSH 8, PUSH 8, MUL, PUSH 1, ADD, CHAR, EXIT\n// What character is output?', ans: ['A'], hint: '8 * 8 + 1 = 65 -> ASCII "A".'
    }),
    P('ckP2', 'chicken', 2, 'Project: Outputting "HI" in Chicken', 'Trace this Chicken sequence: push 72 -> `char` ("H"), push 73 -> `char` ("I"), `add` (2), `exit` (0). What is output?', {
      k: 'predict', code: '// 82 chickens -> push 72\n//  9 chickens -> char ("H")\n// 83 chickens -> push 73\n//  9 chickens -> char ("I")\n//  2 chickens -> add\n//  0 chickens -> exit', ans: ['HI'], hint: '"H" + "I" = "HI".'
    }),
    L('ck19', 'chicken', 2, 'Opcode 5: Compare (Equality)', 'Opcode `5` (`compare`) pops `b` and `a`, pushing `1` (truthy) if `a == b`, or `0` (`false`) otherwise.', {
      k: 'predict', code: '// 15 chickens -> push 5\n// 15 chickens -> push 5\n//  5 chickens -> compare\n//  0 chickens -> exit', ans: ['1', 'true'], hint: '5 == 5 pushes truthy (1 / true).'
    }),
    L('ck20', 'chicken', 3, 'Opcode 8: Relative Conditional Jump', 'Opcode `8` (`jump`) pops a relative offset `off` (top of stack) and a condition `cond` (below it). If `cond` is truthy, the VM adds `off` to the instruction pointer `IP`!', {
      k: 'choice', q: 'In Chicken, what is the stack order required right before executing opcode `8` (`jump`)?', opts: ['Condition on top, offset below', 'Offset on top, condition below', 'Target absolute address on top', 'Only a condition; offset is the next line'], a: 1
    }),
    L('ck21', 'chicken', 3, 'Forward Branching (Skipping Instructions)', 'A positive offset in `jump` skips forward over instructions (implementing `if`), while a negative offset jumps backward (implementing `while` loops)!', {
      k: 'predict', code: '// IP=2: PUSH 1 (cond = true)\n// IP=3: PUSH 1 (offset = +1, skips 1 instruction)\n// IP=4: JUMP (8)\n// IP=5: PUSH 99 (skipped!)\n// IP=6: PUSH 7\n// IP=7: EXIT (0)', ans: ['7'], hint: 'Jump skips PUSH 99 and executes PUSH 7 -> outputs 7.'
    }),
    L('ck22', 'chicken', 3, 'Negative Offsets for Loops', 'Because `push` only pushes non-negative literals (`N - 10 >= 0`), Chicken programs compute negative jump offsets using `0 - k` (`PUSH 0, PUSH k, SUB`)!', {
      k: 'predict', code: '// PUSH 0 (10 chickens)\n// PUSH 4 (14 chickens)\n// SUB (3 chickens)\n// What offset is on top of the stack?', ans: ['-4'], hint: '0 - 4 = -4.'
    }),
    L('ck23', 'chicken', 3, 'Fix the Buggy Jump Order', 'In this Chicken assembly mnemonic, the programmer pushed the offset BEFORE the condition—swapping them fixes the conditional jump!', {
      k: 'fix', code: 'PUSH 2      ; offset\nPUSH 1      ; condition (true)\nJMP         ; pops offset first, then condition!', line: 1, ans: ['PUSH 1      ; condition (true)', 'PUSH 1'], hint: 'Condition must be pushed first (below), offset pushed second (on top)—change line 1 to push condition 1.'
    }),
    L('ck24', 'chicken', 3, 'Writing a Chicken Assembler', 'A simple assembler maps mnemonics (`EXIT`->0, `CHICKEN`->1, `ADD`->2, `SUB`->3, `MUL`->4, `CMP`->5, `LOAD`->6, `STORE`->7, `JMP`->8, `CHAR`->9, `PUSH n`->n+10) to repeated `"chicken"` words.', {
      k: 'blank', code: 'function encodePush(n) {\n  return Array(n + ___).fill("chicken").join(" ");\n}', ans: [['10']], hint: 'Literals start at 10 chickens.'
    }),
    L('ck25', 'chicken', 3, 'Self-Modifying Chicken Code', 'Because program instructions live in `stack[2..codeEnd]` inside the SAME array as data, opcode `7` (`store`) can overwrite upcoming opcodes at runtime!', {
      k: 'choice', q: 'Why is self-modifying code possible in the Chicken VM?', opts: ['Program opcodes and runtime data share the same addressable stack array', 'Chicken compiles to x86', 'Opcode 9 patches code', 'Input strings are executed as code'], a: 0
    }),
    L('ck26', 'chicken', 3, 'Turing Completeness of Chicken', 'With unbounded addressable memory (`load`/`store`), arithmetic (`add`/`sub`), equality (`compare`), and conditional relative jumps (`jump`), Chicken is fully Turing-complete!', {
      k: 'choice', q: 'Which pair of Chicken opcodes provides arbitrary random-access memory read/write?', opts: ['2 (add) and 3 (sub)', '5 (compare) and 8 (jump)', '6 (load) and 7 (store)', '1 (chicken) and 9 (char)'], a: 2
    }),
    L('ck27', 'chicken', 3, 'Origin: Doug Zongker\'s Parody Paper', 'Torbjörn Söderstedt created Chicken in 2011 inspired by Doug Zongker\'s famous 2002 parody scientific paper and AAAS talk whose entire text consists of the word "chicken".', {
      k: 'choice', q: 'Who created the Chicken programming language?', opts: ['Dylan Beattie', 'Torbjörn Söderstedt', 'David Morgan-Mar', 'Ben Olmstead'], a: 1
    }),
    P('ckP3', 'chicken', 3, 'Project: Disassemble & Trace Chicken Bytecode', 'Disassemble these per-line chicken counts `[16, 13, 4, 12, 3, 0]` (`PUSH 6, PUSH 3, MUL, PUSH 2, SUB, EXIT`). What value is output?', {
      k: 'predict', code: '// Line counts: 16, 13, 4, 12, 3, 0\n// 16 -> PUSH 6\n// 13 -> PUSH 3\n//  4 -> MUL (18)\n// 12 -> PUSH 2\n//  3 -> SUB (16)\n//  0 -> EXIT', ans: ['16'], hint: '(6 * 3) - 2 = 16.'
    })
  ];

  const PACK = { meta, units, lessons };
  if (typeof globalThis !== 'undefined') {
    (globalThis._CL_PACKS = globalThis._CL_PACKS || []).push(PACK);
    if (typeof CodeLessons !== 'undefined' && CodeLessons.registerPack) CodeLessons.registerPack(PACK);
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = PACK;
})();
