/* Short, offline practice missions. Each deck uses selected exercises from its own course. */
const CodeMissions = (() => {
  const SIZE = 5;
  const CATALOG = {
    python: ['Midnight Dispatch', 'The observatory’s message sorter scrambled its strings. Trace the data before the morning report goes out.', 'py3 py13 py14 py15 py16 py17 py18 py20'],
    javascript: ['Arcade After Dark', 'The high-score screen is joining, slicing and comparing the wrong values. Get the scoreboard ready for opening night.', 'js3 js13 js14 js15 js16 js17 js19 js20'],
    html: ['Museum Opening Night', 'A gallery’s new site needs working labels, readable images and styles that hold up when the doors open.', 'h10 h12 h3 h14 h17 h18 h20 h8'],
    scratch: ['Cat on a Hot Stage', 'The cat has one rehearsal to nail a dance routine. Read its cues, predict its position and check the pen choreography.', 'scr1 scr2 scr5 scr6 scr7 scr3 scr8 scr9'],
    sql: ['The Missing Exhibit', 'A museum inventory holds the clues. Pick the right columns, filters and sort orders to find the missing exhibit.', 's1 s10 s11 s12 s13 s2 s5 s14'],
    bash: ['The Backstage Shuffle', 'The theatre crew left its prop lists in a hurry. Follow the quoting, pipes and redirects to sort the paperwork.', 'b1 b7 b8 b9 b10 b5 b11 b12'],
    powershell: ['Night Shift Inventory', 'A warehouse report is due at sunrise. Identify the right cmdlets and inspect the objects coming down the line.', 'ps1 ps7 ps8 ps9 ps10 ps2 ps11 ps12'],
    c: ['Lunar Gauge Calibration', 'The lunar rover’s old console is reporting peculiar numbers. Check its types, formatting and integer arithmetic.', 'c1 c2 c7 c8 c9 c10 c11 c12'],
    java: ['The Wrong Boarding Pass', 'A transit kiosk is mixing up strings and numbers. Trace the types and loops before it prints the next pass.', 'j1 j2 j7 j8 j9 j3 j10 j11'],
    csharp: ['Festival Ticket Booth', 'The ticket desk needs clean labels and reliable totals. Follow the conversions, strings and branches before the queue builds.', 'cs1 cs2 cs6 cs7 cs8 cs9 cs10 cs11'],
    go: ['Race-Day Timing', 'The race clock is reading odd splits. Check declarations and the logic that turns ticks into display values.', 'g1 g2 g7 g8 g9 g10 g11 g12'],
    rust: ['The Last Good Reading', 'A weather station keeps shadowing its readings. Trace values, mutability and control flow to recover the final number.', 'r1 r2 r7 r8 r9 r10 r11 r12'],
    typescript: ['Fleet Manifest', 'Design the types for a fleet’s manifest. A cargo entry may be missing, mixed up or more specific than it first appears.', 'ts1 ts4 ts5 ts6 ts7 ts2 ts8 ts9'],
    cpp: ['Pinball Parts Desk', 'Your job is to check the code behind a pinball machine’s parts counter. Track the text, namespaces and arithmetic.', 'cp1 cp2 cp3 cp8 cp9 cp10 cp11 cp12'],
    holyc: ['Retro Terminal Revival', 'A retro console boots with a box of tiny programs. Decode how HolyC declares, prints and calls things.', 'hc1 hc2 hc3 hc9 hc10 hc4 hc5 hc11'],
    kotlin: ['The Empty Seat', 'Some seat assignments haven’t arrived yet. Use templates and nullable values to keep the venue’s display useful.', 'k1 k2 k3 k7 k8 k4 k9 k10'],
    swift: ['Mountain Forecast', 'The hikers’ app sometimes has no reading. Keep optional values and numeric conversions straight before the next forecast.', 'sw1 sw2 sw3 sw7 sw8 sw4 sw5 sw9'],
    php: ['Opening the Corner Shop', 'The shop’s receipt template has a few surprises. Figure out what gets printed and what the quotes actually mean.', 'ph1 ph2 ph3 ph7 ph8 ph4 ph5 ph9'],
    ruby: ['The Bookshop Clock', 'The bookshop schedules reading slots with Ruby. Trace ranges, repetition and conditions to keep the timetable honest.', 'rb1 rb2 rb7 rb8 rb9 rb10 rb11 rb12'],
    lua: ['Moonbase Dialogue', 'A game’s moonbase NPC is reading the wrong lines. Follow local values, comparisons and branches through its script.', 'lu1 lu2 lu7 lu8 lu9 lu5 lu6 lu10'],
    binary: ['The Eight-Bit Signal', 'A beacon repeats a string of digits. Decode the place values and regroup bits into hex before the signal ends.', 'bn1 bn2 bn3 bn13 bn14 bn4 bn5 bn15'],
    asm: ['Register Relay', 'A tiny machine hands numbers from one register to another. Trace each instruction to see what crosses the finish line.', 'as1 as2 as8 as9 as10 as3 as4 as11'],
    scheme: ['The Recursive Greenhouse', 'Each tray in the greenhouse contains a smaller tray. Navigate the lists and recursive rules to count the seedlings.', 'scheme1 scheme2 scheme4 scheme6 scheme9 scheme3 scheme5 scheme7'],
    prolog: ['The Alibi Board', 'The witnesses gave facts and relationships. Ask what follows from the rules and watch alternate answers appear.', 'prolog1 prolog2 prolog3 prolog4 prolog5 prolog6 prolog7 prolog9'],
    forth: ['Stack on the Loading Dock', 'The loading dock works from a stack. Track what gets pushed, swapped and dropped without losing the next crate.', 'forth1 forth2 forth3 forth4 forth9 forth5 forth6 forth7'],
    basic: ['Saturday at the Computer Club', 'Bring a line-numbered program back to life. Follow input, loops and branches through its little terminal display.', 'basic1 basic2 basic3 basic4 basic5 basic6 basic7 basic8'],
    masm: ['The Annotated Circuit Board', 'A board’s notes describe its registers and memory labels. Match each instruction to the part it actually touches.', 'masm1 masm2 masm3 masm4 masm5 masm6 masm7 masm8'],
    fsharp: ['River Sample Pipeline', 'Build a clear mental picture of how river readings move through a pipeline of small functions.', 'fs1 fs3 fs4 fs5 fs6 fs2 fs7 fs8'],
    vbnet: ['Library Checkout Desk', 'The desk app needs clean messages and reliable choices. Trace strings, types and branches before the first checkout.', 'vb1 vb2 vb3 vb4 vb5 vb6 vb7 vb8'],
    nodejs: ['The Traveling Catalog', 'A local catalog needs to work on several computers. Follow paths, data buffers and module boundaries.', 'nd1 nd2 nd3 nd4 nd13 nd5 nd6 nd7'],
    batch: ['The Office Automaton', 'An old batch file reads directions from its arguments. Track what gets echoed, stored and counted.', 'bat1 bat2 bat3 bat4 bat5 bat6 bat7 bat8'],
    vbscript: ['The Theater Guest List', 'An old usher’s script sorts guests into rows. Follow its string operations, choices and expandable arrays.', 'vbs1 vbs2 vbs3 vbs4 vbs5 vbs6 vbs7 vbs8'],
    jscript: ['The Forgotten Desktop', 'A vintage quiz program still works, mostly. Trace its variable declarations, loops and equality checks.', 'jsc1 jsc2 jsc3 jsc4 jsc5 jsc6 jsc7 jsc8'],
    perl: ['The Newspaper Index', 'Clean up the strings and lists behind a newspaper index. Pay attention to sigils and the meaning of context.', 'pl1 pl4 pl5 pl7 pl10 pl2 pl8 pl11'],
    awk: ['Market-Day Ledger', 'The market ledger is just rows of text. Find the right fields and tally what went through the stalls.', 'awk1 awk2 awk4 awk9 awk10 awk3 awk5 awk6'],
    sed: ['Print Shop Corrections', 'The next edition needs a few precise edits. Work out which substitutions hit which lines before the presses roll.', 'sed1 sed2 sed3 sed4 sed9 sed5 sed6 sed10'],
    fish: ['A Day at the Shell Aquarium', 'The aquarium’s labels travel as lists. Follow variable scope, slicing and substitutions without losing an entry.', 'fi1 fi2 fi4 fi5 fi6 fi7 fi8 fi9'],
    haskell: ['Recipe for a Pure Function', 'A kitchen keeps its recipes in tiny pure functions. Map over the ingredients and ask what each type promises.', 'hs1 hs3 hs4 hs5 hs14 hs2 hs6 hs7'],
    zig: ['The Parts Tolerance Test', 'A workshop needs exact integer widths and deliberate conversions. Check the values before they reach the gauge.', 'zg1 zg2 zg4 zg5 zg13 zg6 zg7 zg14'],
    nim: ['Trail Sign Generator', 'Route markers need clean ranges and conditions. Trace the little programs that print them.', 'nm1 nm2 nm3 nm4 nm5 nm6 nm7 nm8'],
    commonlisp: ['The Self-Editing Notebook', 'A notebook is full of lists that double as instructions. Evaluate the expressions before a page edits itself.', 'cl1 cl2 cl4 cl5 cl6 cl7 cl8 cl9'],
    clojure: ['Catalog of Changing Shapes', 'A catalog uses vectors, maps and immutable values. Work out how each reader takes the entry apart.', 'cj1 cj2 cj4 cj5 cj6 cj7 cj8 cj9'],
    erlang: ['The Switchboard Operator', 'The switchboard sorts messages by matching their shapes. Figure out which call goes to which function clause.', 'er1 er3 er4 er5 er6 er7 er8 er9'],
    elixir: ['Coffee Through the Pipeline', 'The café sends its orders through a series of functions. Follow the matches, tags and transformed values.', 'ex1 ex4 ex5 ex6 ex13 ex2 ex7 ex8'],
    ocaml: ['The Calculator’s Fork', 'The calculator routes integers and floats along different paths. Trace scopes, decisions and curried functions.', 'oc1 oc2 oc4 oc5 oc6 oc7 oc8 oc9'],
    r: ['The Survey with Missing Rows', 'A field survey arrived with gaps. Use vector arithmetic and indexing to tell which readings count.', 'rr1 rr4 rr5 rr10 rr11 rr2 rr6 rr12'],
    julia: ['The Observatory’s Number Lab', 'An observatory notebook mixes ranges, rational numbers and arrays. Predict what each calculation returns.', 'jl1 jl4 jl10 jl11 jl12 jl2 jl8 jl13'],
    fortran: ['Weather Model Dawn Run', 'The old forecast model is ready for its next run. Check numeric types, loops and the conditions that stop them.', 'fo1 fo4 fo5 fo6 fo7 fo3 fo8 fo9'],
    cobol: ['The End-of-Day Ledger', 'At closing time, every decimal and field width matters. Read the record layouts and the instructions that print them.', 'cb1 cb2 cb4 cb5 cb6 cb3 cb7 cb8'],
    pascal: ['The Clockmaker’s Bench', 'A mechanical clock needs a precise schedule. Trace the assignments, integer division and cases that drive it.', 'pa1 pa2 pa4 pa5 pa6 pa3 pa7 pa8'],
    ada: ['Flight Checklist', 'The flight simulator has two values with similar shapes and different units. Keep the types, ranges and assignments straight.', 'ad1 ad2 ad3 ad4 ad5 ad6 ad7 ad8'],
    d: ['The Moving Conveyor', 'Track the items on a conveyor as slices and loops pick up different parts of the queue.', 'd1 d2 d3 d4 d5 d6 d7 d8'],
    crystal: ['The Gem Sorter', 'Sort labeled gems through typed branches. Work out which mixtures of values the sorter accepts.', 'cr1 cr2 cr3 cr4 cr5 cr6 cr7 cr8'],
    scala: ['The Shortcut Map', 'A route planner uses expressions, ranges and small functions. Trace which result gets handed to the next stage.', 'sc1 sc2 sc3 sc4 sc10 sc11 sc12 sc13'],
    dart: ['The Pop-Up App Desk', 'A pop-up stand has to handle orders with missing options. Read the parameter lists and decide what the app will say.', 'da1 da2 da3 da4 da5 da7 da10 da11'],
    wat: ['Inside the Bytecode Elevator', 'Numbers ride a stack from instruction to instruction. Follow the pushes, locals and exports to see what reaches the top.', 'wa1 wa2 wa3 wa4 wa9 wa5 wa6 wa10'],
    bf: ['Tape Loop Factory', 'A pointer moves across a strip of tiny counters. Follow the cells through a few moves, loops and wraps.', 'bf1 bf4 bf5 bf6 bf7 bf8 bf9 bf10'],
    ook: ['Orangutan Telegraph', 'The telegraph operators only use three words and punctuation. Pair the signals and trace what happens to the tape.', 'ok1 ok2 ok4 ok5 ok6 ok3 ok7 ok8'],
    cow: ['The Case-Sensitive Cows', 'The barn is full of very particular cows. A single capital letter can send a tape pointer the other way.', 'cw1 cw2 cw3 cw4 cw5 cw6 cw7 cw8'],
    befunge93: ['Puzzling the Grid', 'Follow a program that moves around a map. The arrow you hit next can change both the route and the answer.', 'bg1 bg2 bg3 bg4 bg5 bg6 bg7 bg8'],
    funge98: ['Beyond the Edge of the Map', 'The instruction pointer can turn, reflect or walk into new dimensions. Plot its route from the instructions.', 'fg1 fg2 fg3 fg4 fg5 fg6 fg7 fg8'],
    malbolge: ['The Machine That Rewrites Itself', 'The machine changes the program as it reads it. Build a mental map of ternary values, registers and instruction decoding.', 'mb1 mb2 mb3 mb4 mb5 mb6 mb7 mb8'],
    piet: ['The Painting with Directions', 'The gallery’s abstract painting is a program. Follow color blocks, turns and walls to read its instructions.', 'pi1 pi2 pi3 pi4 pi5 pi6 pi7 pi8'],
    chicken: ['The Counting Hen', 'Every line says chicken. Count the words per line to tell whether the program pushes, calculates or stops.', 'ck1 ck2 ck3 ck4 ck5 ck6 ck7 ck8'],
    intercal: ['The Politeness Tribunal', 'The compiler has unusual rules about manners. Track labels, variables and the fine line between too polite and too terse.', 'ic1 ic2 ic3 ic4 ic5 ic6 ic7 ic8'],
    spl: ['All the World’s a Register', 'The actors carry numbers in their lines. Watch who enters, what the words are worth and where the scene ends.', 'sp1 sp2 sp4 sp5 sp6 sp7 sp8 sp9'],
    chef: ['A Program for Dinner', 'The kitchen recipe is executable. Follow the ingredients into and out of each bowl to see what the program serves.', 'ch1 ch2 ch4 ch5 ch6 ch3 ch7 ch8'],
    whitespace: ['The Blank Page Caper', 'The important part of the page is invisible. Decode spaces, tabs and newlines into instructions and numbers.', 'ws1 ws2 ws4 ws5 ws6 ws7 ws8 ws9'],
    unlambda: ['The Combinator Conundrum', 'A tiny set of symbols can apply functions and print text. Follow the backticks to see which pieces act on which.', 'ul1 ul4 ul5 ul6 ul7 ul2 ul8 ul9'],
    lolcode: ['Cat Café Computer Club', 'The cats wrote a café script in lolspeak. Trace its variables, casts and strings before anyone orders.', 'lo1 lo2 lo3 lo4 lo5 lo6 lo7 lo8'],
    arnoldc: ['Action Movie Matinee', 'The dialogue is also a program. Read the catchphrases closely to know when it stores a number or crunches it.', 'ar1 ar2 ar3 ar4 ar5 ar6 ar7 ar8'],
    rockstar: ['One More Encore', 'A band writes programs into its lyrics. Hear the difference between a shout, a variable and a number hidden in a phrase.', 'rs1 rs2 rs4 rs5 rs6 rs3 rs7 rs8'],
    emojicode: ['The Emoji Post Office', 'The post office labels everything with icons. Read the symbols that declare, change and print the mail.', 'em1 em2 em3 em4 em5 em6 em7 em8'],
    false: ['The One-Character Cash Register', 'Each tiny symbol does a job at the till. Keep track of values as they move up and down the stack.', 'fa1 fa4 fa5 fa6 fa7 fa2 fa8 fa9'],
    thue: ['The Rewriting Room', 'A room of labels keeps rewriting itself. Pick out the substitutions and know when there’s nothing left to change.', 'th1 th2 th3 th4 th5 th6 th7 th8'],
    underload: ['The Teletype Stack', 'The teletype gets whole strings from a stack. Track what gets copied, moved or glued together before it prints.', 'un1 un4 un5 un6 un7 un2 un8 un9'],
    deadfish: ['The Counter in the Fish Tank', 'A tiny counter has an unexpectedly picky reset switch. Walk through its four commands and see what it prints.', 'df1 df2 df3 df4 df5 df6 df7 df8'],
    slashes: ['The Slash Workshop', 'Restore a printer whose instructions look exactly like its punctuation. Separate the literal slashes from the rewrites.', 'sl1 sl2 sl3 sl4 sl5 sl6 sl7 sl8'],
    brainflak: ['Balancing Act', 'Two stacks and a handful of bracket pairs run the show. Read the pairs as operations and track where each value lands.', 'bk1 bk4 bk5 bk6 bk7 bk2 bk8 bk9'],
    hq9: ['The One-Letter Jukebox', 'This jukebox knows only a few instructions. Predict when it plays a song, prints itself or quietly adds to a counter.', 'hq1 hq2 hq3 hq4 hq5 hq6 hq7 hq8'],
    fractran: ['The Fraction Engine', 'A strange calculator only takes steps that land on integers. Follow the fractions in order and watch the hidden registers.', 'fr1 fr4 fr5 fr6 fr7 fr2 fr8 fr9'],
    bct: ['The Bitstring Bureau', 'The bureau sends programs with no spaces between symbols. Decode where one instruction ends and the next begins.', 'bc1 bc4 bc5 bc6 bc7 bc2 bc8 bc9'],
    whenever: ['The Unscheduled Dispatch', 'The dispatch bag chooses what runs next. Figure out which line numbers are present and what the program can print.', 'wh1 wh4 wh5 wh6 wh7 wh2 wh8 wh9'],
    hexagony: ['Maze of Six Roads', 'The program walks a hexagonal city. Use the corners and mirrors to keep its instruction pointer on the right road.', 'hx1 hx2 hx3 hx4 hx5 hx6 hx7 hx8'],
    velato: ['The Compiler’s Concert', 'A melody doubles as a program. Read root notes and intervals the way the interpreter does.', 've1 ve2 ve3 ve4 ve5 ve6 ve7 ve8']
  };

  // Hard rounds combine three later-course exercises with two fundamentals.
  const ADVANCED = {
    python: 'py22 py28 py35 py41', javascript: 'js24 js27 js12 js31', html: 'h23 h27 h26 h31',
    scratch: 'scr10 scr12 scr18 scr19', sql: 's16 s17 s9 s8', bash: 'b13 b3 b6 b20',
    powershell: 'ps13 ps14 ps3 ps5', c: 'c14 c16 c20 c21', java: 'j12 j13 j5 j21',
    csharp: 'cs12 cs13 cs21 cs25', go: 'g13 g14 g22 g23', rust: 'r4 r16 r25 r29',
    typescript: 'ts10 ts12 ts16 ts3', cpp: 'cp4 cp6 cp20 cp21', holyc: 'hc12 hc13 hc6 hc7',
    kotlin: 'k11 k12 k19 k20', swift: 'sw10 sw13 sw22 sw23', php: 'ph10 ph11 ph12 ph19',
    ruby: 'rb13 rb3 rb5 rb18', lua: 'lu12 lu4 lu20 lu22', binary: 'bn6 bn7 bn11 bn8',
    asm: 'as12 as13 as5 as7', scheme: 'scheme11 scheme13 scheme8 scheme22', prolog: 'prolog11 prolog12 prolog8 prolog18',
    forth: 'forth12 forth13 forth14 forth24', basic: 'basic9 basic10 basic11 basic20', masm: 'masm10 masm11 masm12 masm21',
    fsharp: 'fs9 fs10 fs18 fs22', vbnet: 'vb12 vb13 vb23 vb25', nodejs: 'nd15 nd8 nd18 nd11',
    batch: 'bat9 bat10 bat19 bat21', vbscript: 'vbs9 vbs10 vbs19 vbs21', jscript: 'jsc9 jsc10 jsc11 jsc20',
    perl: 'pl6 pl14 pl3 pl9', awk: 'awk7 awk13 awk8 awk22', sed: 'sed7 sed13 sed8 sed21',
    fish: 'fi10 fi11 fi3 fi22', haskell: 'hs8 hs16 hs11 hs13', zig: 'zg16 zg8 zg18 zg3',
    nim: 'nm9 nm13 nm18 nm22', commonlisp: 'cl10 cl11 cl16 cl17', clojure: 'cj10 cj11 cj17 cj18',
    erlang: 'er10 er11 er12 er22', elixir: 'ex15 ex10 ex3 ex12', ocaml: 'oc10 oc12 oc18 oc20',
    r: 'rr13 rr14 rr9 rr22', julia: 'jl14 jl5 jl7 jl9', fortran: 'fo2 fo11 fo21 fo22',
    cobol: 'cb9 cb12 cb21 cb23', pascal: 'pa9 pa10 pa11 pa20', ada: 'ad9 ad12 ad18 ad22',
    d: 'd9 d11 d18 d21', crystal: 'cr9 cr12 cr23 cr24', scala: 'sc14 sc15 sc9 sc23',
    dart: 'da13 da15 da23 da24', wat: 'wa11 wa12 wa7 wa22', bf: 'bf2 bf12 bf21 bf22',
    ook: 'ok10 ok12 ok19 ok20', cow: 'cw10 cw11 cw12 cw19', befunge93: 'bg10 bg11 bg12 bg21',
    funge98: 'fg10 fg12 fg20 fg22', malbolge: 'mb10 mb11 mb12 mb22', piet: 'pi10 pi12 pi20 pi22',
    chicken: 'ck9 ck10 ck11 ck18', intercal: 'ic10 ic12 ic20 ic22', spl: 'sp10 sp12 sp20 sp21',
    chef: 'ch9 ch10 ch17 ch23', whitespace: 'ws11 ws12 ws21 ws22', unlambda: 'ul10 ul11 ul20 ul21',
    lolcode: 'lo10 lo12 lo18 lo22', arnoldc: 'ar9 ar10 ar18 ar19', rockstar: 'rs10 rs12 rs18 rs21',
    emojicode: 'em9 em10 em19 em21', false: 'fa10 fa11 fa20 fa21', thue: 'th10 th11 th20 th21',
    underload: 'un10 un11 un20 un21', deadfish: 'df10 df11 df12 df21', slashes: 'sl10 sl11 sl12 sl21',
    brainflak: 'bk10 bk11 bk20 bk21', hq9: 'hq10 hq11 hq12 hq21', fractran: 'fr10 fr12 fr3 fr21',
    bct: 'bc10 bc11 bc12 bc3', whenever: 'wh10 wh11 wh12 wh20', hexagony: 'hx10 hx11 hx21 hx22',
    velato: 've10 ve12 ve20 ve22'
  };

  const KINDS = { predict: 'Trace the output', choice: 'Make the call', fix: 'Repair the line', blank: 'Complete the code' };
  const own = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
  const deck = (C, id) => {
    if (!own(CATALOG, id)) return [];
    const lessons = new Map(C.byLang(id).map(l => [l.id, l]));
    return (CATALOG[id][2] + ' ' + (ADVANCED[id] || '')).trim().split(' ').map(key => lessons.get(key))
      .filter(l => l && !l.proj && own(KINDS, l.ex.k));
  };
  const details = id => own(CATALOG, id) ? { title: CATALOG[id][0], goal: CATALOG[id][1] } : null;
  const medal = score => score >= SIZE ? 'Gold' : score === SIZE - 1 ? 'Silver' : score === SIZE - 2 ? 'Bronze' : '';
  const marks = ['correct', 'guided', 'missed', 'skipped'];
  const score = run => run.results.filter(result => result === 'correct').length;
  function shuffle(items, random = Math.random) {
    const copy = items.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  const normalize = value => String(value ?? '').trim().replace(/\s+/g, ' ');
  function grade(ex, input) {
    const format = value => {
      const text = ex.sp ? normalize(value) : String(value ?? '').replace(/\s/g, '');
      return ex.ci ? text.toLowerCase() : text;
    };
    if (ex.k === 'choice') return input.pick === ex.a;
    if (ex.k === 'predict') return ex.ans.some(answer => normalize(answer) === normalize(input.text));
    if (ex.k === 'fix') return ex.ans.some(answer => format(answer) === format(input.text));
    return ex.k === 'blank' && ex.ans.every((alternatives, i) =>
      alternatives.some(answer => format(answer) === format(input.values[i])));
  }

  function read(raw, cards) {
    const keys = new Set(cards.map(card => card.id));
    const review = Array.isArray(raw?.review) ? [...new Set(raw.review.filter(key => keys.has(key)))] : [];
    const bestOf = score => Number.isInteger(score) && score >= 0 && score <= SIZE ? score : 0;
    const best = bestOf(raw?.best), hardBest = bestOf(raw?.hardBest);
    const r = raw?.run;
    if (!r || !Array.isArray(r.ids) || !r.ids.length || r.ids.length > SIZE || new Set(r.ids).size !== r.ids.length ||
        !r.ids.every(key => keys.has(key)) || !Array.isArray(r.results) || !r.results.every(mark => marks.includes(mark)) ||
        !Number.isInteger(r.index) || r.index < 0 || r.index > r.ids.length || r.results.length > r.ids.length ||
        r.results.length < r.index || r.results.length > r.index + 1 || !Number.isInteger(r.seed) ||
        !['mission', 'hard', 'review'].includes(r.mode)) return { review, best, hardBest, run: null };
    return { review, best, hardBest, run: { ...r, ids: r.ids.slice(), results: r.results.slice() } };
  }

  function pick(pool, previous, count, rng) {
    const shuffled = shuffle(pool, rng).sort((a, b) => Number(previous.has(a.id)) - Number(previous.has(b.id)));
    const used = new Set();
    const varied = shuffled.filter(card => {
      if (used.has(card.ex.k)) return false;
      used.add(card.ex.k);
      return true;
    });
    return [...new Set([...varied, ...shuffled])].slice(0, count);
  }

  function start(state, cards, mode, rng = Math.random) {
    if (!cards.length) return false;
    const previous = new Set(state.run?.ids);
    const later = new Set((ADVANCED[cards[0].lang] || '').split(' '));
    const basics = cards.filter(card => !later.has(card.id));
    let round;
    if (mode === 'hard') {
      round = shuffle([
        ...pick(cards.filter(card => later.has(card.id)), previous, 3, rng),
        ...pick(basics, previous, 2, rng)
      ], rng);
    } else {
      const pool = mode === 'review' ? cards.filter(card => state.review.includes(card.id)) : basics;
      round = pick(pool, previous, SIZE, rng);
    }
    if (!round.length) return false;
    const ids = round.map(card => card.id);
    state.run = { ids, index: 0, results: [], seed: Math.floor(rng() * 0x100000000), hint: false, mode };
    return true;
  }

  function question(cards, run) {
    const item = cards.find(card => card.id === run.ids[run.index]);
    if (!item || item.ex.k !== 'choice') return item;
    let seed = (run.seed + run.index) >>> 0;
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 0x100000000);
    const order = shuffle(item.ex.opts.map((_, i) => i), random);
    return { ...item, ex: { ...item.ex, opts: order.map(i => item.ex.opts[i]), a: order.indexOf(item.ex.a) } };
  }

  function answer(state, outcome) {
    const r = state.run;
    if (!r || r.index >= r.ids.length || r.results.length !== r.index || !['correct', 'missed', 'skipped'].includes(outcome)) return false;
    const result = outcome === 'correct' && r.hint ? 'guided' : outcome;
    const id = r.ids[r.index];
    r.results.push(result);
    state.review = state.review.filter(key => key !== id);
    if (result !== 'correct') state.review.push(id);
    return true;
  }

  function advance(state) {
    const r = state.run;
    if (!r || r.index >= r.ids.length || r.results.length !== r.index + 1) return false;
    r.index++;
    r.hint = false;
    if (r.index === r.ids.length && r.mode === 'mission') state.best = Math.max(state.best, score(r));
    if (r.index === r.ids.length && r.mode === 'hard') state.hardBest = Math.max(state.hardBest, score(r));
    return true;
  }

  return { SIZE, KINDS, details, deck, read, start, question, answer, advance, score, medal, grade };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = CodeMissions;
