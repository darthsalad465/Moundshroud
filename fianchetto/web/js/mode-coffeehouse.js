// Coffeehouse mode (Batch 3): a chess café. Beat the regulars to earn standing (Newcomer > Regular > Table champion); standing opens tables. Progress in ChessApp.store 'coffeehouse'.
// CoffeeLogic is pure (no DOM) so tools/coffeehouse-test.js can run it. Games reuse the Story way: ChessUI.sections.online with a bot opponent from ChessUI.olx.genOpp. Needs ChessMode (app-mode.js).
(() => {
  const root = typeof window !== 'undefined' ? window : globalThis, KEY = 'coffeehouse', cv = r => root.ChessBots && root.ChessBots.fromOld ? root.ChessBots.fromOld(r) : r;   // the ratings below are old-scale numbers; ChessBots.fromOld puts them on the chess.com rapid ladder (no ChessBots = unchanged, e.g. in node tests)
  const K = { regularAt: 2, championAt: 5, blitzTc: '180+2', normalTc: '600+5', hustlerRating: cv(2100), orderSize: 3, puzzleTasks: 3, taskN: 1, favourPer: 3 };   // regularAt/championAt = different regulars beaten; orderSize = tasks in Marta's daily order; favourPer = finished orders per regular's worth of standing
  try { if (root.BoardSense && root.BoardSense.addConfig) Object.assign(K, root.BoardSense.addConfig('coffeehouse', K)); } catch (e) { }
  const REGULARS = [
    { id: 'olive', name: 'Olive Marsh', icon: '🫖', r: cv(600), style: 'Friendly, plays every opening the same way', chat: ['Tea first, chess second.', 'Mind the queen, dear.', 'Nobody bites in this café. Much.'], beat: 'Olive pours you a tea. "Not bad for a newcomer."' },
    { id: 'gus', name: 'Gus Brandt', icon: '🥐', r: cv(900), style: 'Grabs every pawn he can', chat: ['Free pawn? I will take it.', 'Pastry in one hand, rook in the other.', 'You look hungry. Attack me.'], beat: 'Gus laughs with his mouth full. "Take a pastry. You earned it."' },
    { id: 'ines', name: 'Ines Duarte', icon: '📖', r: cv(1200), style: 'Quiet and careful, loves endgames', chat: ['I have all night.', 'Pawns win games.', 'Hm.'], beat: 'Ines closes her book. "You are not new anymore."' },
    { id: 'tomas', name: 'Old Tomas', icon: '🎩', r: cv(1500), style: 'Sneaky tricks and traps', chat: ['Look, a free bishop.', 'I invented that trap. Probably.', 'Forty years at this table.'], beat: 'Tomas tips his hat. "Nobody sees that trap. You did."' },
    { id: 'vera', name: 'Vera Kovac', icon: '⚡', r: cv(1800), style: 'Fast attacker, hates waiting', chat: ['Move, move, move.', 'Attack is the best defence.', 'The owner says I am the best here.'], beat: 'Vera shakes your hand hard. "Fine. The corner table is yours."' }
  ];
  const INTRO = 'Welcome in, stranger. I am Marta, I own this café. Take any seat. The regulars do not trust new faces, so win some games and they will warm up.';
  const IDLE = { Newcomer: 'Marta wipes a cup. "Pick a regular and play. They only respect wins."', Regular: 'Marta nods. "You have a seat now. The blitz table is yours, and the regulars say hello."', 'Table champion': 'Marta grins. "Champion of the café. The hustler in the back wants a word."' };
  const UP = { Regular: 'You are a Regular now. Marta puts your name on a cup. The blitz table and the opening books are yours.', 'Table champion': 'Table champion! The whole café applauds, and a stranger in the back corner folds his newspaper. The back table is open.' };
  const ORDER_DONE = 'Marta slides you a slice of cake. "Whole daily order, done. The regulars noticed."';
  // Marta's daily order: one task per tool, same tasks all day. Tasks are checked with ModeTools.count since the day start.
  const TASKS = [
    { tool: 'puzzles', n: K.puzzleTasks, text: 'Solve ' + K.puzzleTasks + ' puzzles' }, { tool: 'smart', n: K.taskN, text: 'Do a Smart puzzles round' },
    { tool: 'rush', n: K.taskN, text: 'Run a puzzle rush' }, { tool: 'bots', n: K.taskN, text: 'Play a bot game' }, { tool: 'online', n: K.taskN, text: 'Play an online game' },
    { tool: 'boardsense', n: K.taskN, text: 'Play a Board Sense game' }, { tool: 'challenges', n: K.taskN, text: 'Try a challenge' }, { tool: 'books', n: K.taskN, text: 'Read a library book' },
    { tool: 'courses', n: K.taskN, text: 'Do a course lesson' }, { tool: 'openings', n: K.taskN, text: 'Study an opening' }, { tool: 'endgames', n: K.taskN, text: 'Practise an endgame' },
    { tool: 'review', n: K.taskN, text: 'Review a game' }
  ];
  // seeded pick (Park-Miller) so the same day always gives the same order
  // s (optional, the save): only tools the player can use (toolOpen), and the day's pick is kept in s.ord so a promotion mid-day does not reshuffle it
  const orderFor = (day, s) => {
    if (s && s.ord && s.ord.day === day) return s.ord.tools.map(n => TASKS.find(x => x.tool === n)).filter(Boolean);
    let seed = (Math.floor(day / 86400000) * 7919 + 17) % 2147483647; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, pool = TASKS.filter(t => !s || toolOpen(s, t.tool)), out = [];
    while (out.length < K.orderSize && pool.length) out.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
    if (s) s.ord = { day, tools: out.map(x => x.tool) }; return out;
  };
  const orderState = (tasks, since, count) => { const parts = tasks.map(t => ({ tool: t.tool, text: t.text, n: t.n, have: Math.min(t.n, count(t.tool, since)) })); return { parts, done: parts.every(p => p.have >= p.n) }; };
  const dayStart = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const fresh = () => ({ intro: 0, beaten: {}, tw: {}, last: '', favour: 0, ordDone: 0, rep: {}, req: {}, stamps: {}, heard: {}, talk: {}, gw: {}, trn: null, trophies: [], orders: 0, asked: 0, tplayed: 0, ord: null, met: {}, lsn: null, learned: {} });
  const beatenCount = s => Object.keys(s.beaten).length;
  // the ladder: score = different regulars beaten + finished orders / favourPer. at = score needed, win = the plain rule, gives = what the rung opens
  const LADDER = [
    { name: 'Newcomer', at: 0, win: '', gives: 'You can use the puzzle table, the games cupboard, the reading nook and the analysis corner (review, endgames).' },
    { name: 'Regular', at: K.regularAt, win: 'any ' + K.regularAt + ' regulars', gives: 'Opens the blitz table and the opening books. Anton Lenz, the retired master, starts to visit.' },
    { name: 'Table champion', at: K.championAt, win: 'all ' + K.championAt + ' regulars', gives: 'Opens the back table. The hustler wants a game.' }
  ], NUM = ['No', 'One', 'Two', 'Three', 'Four', 'Five'];
  const score = s => beatenCount(s) + Math.floor((s.favour || 0) / K.favourPer);
  const standing = s => { const n = score(s); return n >= K.championAt ? 'Table champion' : n >= K.regularAt ? 'Regular' : 'Newcomer'; };
  // ladder(s) -> { n, cur, next (rung or null), toGo, steps (rungs + state done|now|next), orders { have, of } (finished orders toward the next win), line, why }
  const ladder = s => {
    const n = score(s), cur = LADDER.reduce((c, r, i) => n >= r.at ? i : c, 0), next = LADDER[cur + 1] || null, toGo = next ? next.at - n : 0;
    return { n, cur, next, toGo, steps: LADDER.map((r, i) => Object.assign({}, r, { state: i < cur ? 'done' : i === cur ? 'now' : 'next' })), orders: { have: (s.favour || 0) % K.favourPer, of: K.favourPer },
      line: next ? n + ' of ' + next.at + ' toward ' + next.name + '.' : 'You are at the top of the ladder.',
      why: next ? (toGo === 1 ? 'One more win makes' : (NUM[toGo] || toGo) + ' more wins make') + ' you ' + (next.name === 'Regular' ? 'a ' : 'the ') + next.name + '. ' + next.gives : 'You are at the top of the ladder.' };
  };
  const tablesOpen = s => { const st = standing(s); return ['puzzles'].concat(st !== 'Newcomer' ? ['blitz'] : [], st === 'Table champion' ? ['hustler'] : []); };
  // returns null for an unknown regular, else { up: new standing name or false }
  const recordWin = (s, id) => {
    const r = REGULARS.find(x => x.id === id); if (!r) return null;
    const before = standing(s); s.beaten[id] = (s.beaten[id] || 0) + 1;
    const now = standing(s), up = now !== before ? now : false;
    s.last = (up ? UP[now] + ' ' : '') + r.beat; return { up };
  };
  const tableWin = (s, id) => { s.tw = s.tw || {}; s.tw[id] = (s.tw[id] || 0) + 1; };
  const story = s => !s.intro ? INTRO : s.last || IDLE[standing(s)];
  // once per day: when the whole order is done, add a favour and set the story line. Returns true only on that first finish.
  const finishOrder = (s, day, tasks, count) => {
    if (s.ordDone === day || !orderState(tasks, day, count).done) return false;
    const before = standing(s); s.ordDone = day; s.favour = (s.favour || 0) + 1; s.orders = (s.orders || 0) + 1; PEOPLE.forEach(p => { if (p.id !== 'marta' && p.id !== 'hustler') addRep(s, p.id, K.repOrder); });
    const now = standing(s); s.last = (now !== before ? UP[now] + ' ' : '') + ORDER_DONE; return true;
  };
  // corners: groups of tools; every tool in ModeTools.list must sit in one
  const CORNERS = [
    { name: 'Puzzle wall', icon: '🖼️', desc: 'Puzzles pinned to the wall.', tools: ['puzzles', 'smart', 'rush'] },
    { name: 'Challenge board', icon: '🎯', desc: 'Short tasks on the board.', tools: ['challenges'] },
    { name: 'Reading corner', icon: '📚', desc: 'Books and lessons.', tools: ['books', 'courses'] },
    { name: 'Analysis table', icon: '🔍', desc: 'Look back at games and openings.', tools: ['review', 'openings', 'endgames'] },
    { name: 'Board Sense corner', icon: '🧠', desc: 'Sharpen your sight.', tools: ['boardsense'] },
    { name: 'Online table', icon: '🌐', desc: 'Play real people online.', tools: ['online'] },
    { name: 'Bot games', icon: '🫖', desc: 'Bot games on the main board (the regulars above are bots too).', tools: ['bots'] }
  ];
  root.CoffeeLogic = { LADDER, ladder, score, REGULARS, INTRO, IDLE, UP, K, TASKS, CORNERS, ORDER_DONE, fresh, beatenCount, standing, tablesOpen, recordWin, tableWin, story, orderFor, orderState, dayStart, finishOrder };

  // ==== Café theme logic (pure, no DOM; tools/cafe-*-test.js): people and where they sit, reputation, requests, stamps, day schedule, tournament evening, gossip ====
  Object.assign(K, { repAt: [0, 3, 7, 12], repWin: 3, repDraw: 1, repRequest: 2, repOrder: 1, repTourney: 2, widenAt: 2, widenH: 1, tourneyDay: 5, tourneyFrom: 17, tourneyTo: 5, tourneyTc: '300+3', tourneyN: 3, nightFrom: 20, nightTo: 6, youRating: 1300, gossipMax: 4, tourneyHintDays: 2.5, studentRating: cv(1000), masterRating: cv(2000), lessonHours: 12 });
  try { if (root.BoardSense && root.BoardSense.addConfig) Object.assign(K, root.BoardSense.addConfig('coffeehouse', K)); } catch (e) { }
  const REP_NAMES = ['Stranger', 'Familiar face', 'Friend', 'Old friend'];
  const LATE = ['vera', 'tomas', 'hustler'], LENZ = 'lenz';
  const ask = (tool, n, text, a, thanks, ref) => ({ tool, n, text, ask: a, thanks, ref: ref || null }), LS = (kind, id, label) => ({ kind, id, label });   // ref = { kind, id, label } as opponents.js: the lesson this favour points to
  // role, seat (a place of the scene), hours (local, [from, to) pairs), need (standing to appear), lose = how they look when you beat them, deep = lines unlocked at reputation levels 1, 2, 3, asks = small requests in order, rumour = what others say about them
  const MARTA = { id: 'marta', name: 'Marta Keller', icon: '☕', role: 'Owner', r: 0, seat: 'counter', hours: [[0, 24]], need: 'Newcomer', lose: 'happy', chat: ['Mind the steam. It bites.', 'Cake is not free. Nothing is.', 'Rain is good for chess. Nobody leaves.'], deep: [[], [], []], asks: [] };
  const GUESTS = [
    { id: 'noor', name: 'Noor Haddad', icon: '🎒', role: 'Student', r: K.studentRating, seat: 'nook', hours: [[15, 22]], need: 'Newcomer', lose: 'thinking', style: 'Plays what her books say, then runs out of book',
      chat: ['Shh. Chapter four is hard.', 'I have forty tabs open. In my head.', 'Do you know the Lucena position?'],
      deep: [['I study chess after lectures. It is my only fun class.', 'Lenz let me watch him review once. I did not breathe.'], ['I keep a notebook of every game I lose. It is thick.', 'Vera says I think too long. Vera thinks too short.'], ['The nook is yours too. Take any book. Just return it.']],
      asks: [ask('courses', 1, 'Learn how to build a repertoire', 'Could you do the lesson on building a repertoire and tell me what you learned? My books all disagree.', 'Oh nice, that is how it works! Thanks.', LS('course', 'repertoire', 'Building a repertoire')), ask('puzzles', 5, 'Solve 5 puzzles', 'Race me: five puzzles. I will do mine tonight.', 'Five! I only got three. Teach me later.')],
      beat: 'Noor writes the game in her notebook. "I will not lose that way twice."', rumour: 'Noor, the student, knows the reading nook better than anyone. Afternoons, mostly.', type: 'prepmonster' },
    { id: 'lenz', name: 'Anton Lenz', icon: '🎖️', role: 'Retired master', r: K.masterRating, seat: 'analysis', hours: [[10, 17]], need: 'Regular', lose: 'thinking', style: 'Calm, exact, plays the move you did not look at',
      chat: ['Hm. Interesting. Not good, but interesting.', 'I stopped playing for money in 1994.', 'Look at the whole board, not at your piece.'],
      deep: [['I will look at your games, if you bring them.', 'Tomas calls his traps art. I call them hopes.'], ['A game you lose teaches more than ten you win. Mostly.', 'Marta lets me have this table for nothing. I pay in advice.'], ['Come, sit. I will show you what I saw in your last game.']],
      asks: [ask('review', 1, 'Review a game', 'Review one of your own games. Then we can talk.', 'You looked back. Good. Most do not.'), ask('endgames', 1, 'Practise an endgame', 'Practise an endgame. Any. The rest follows from it.', 'Good. The endgame is where the truth is.'), ask('courses', 1, 'Learn about sacrifices', 'Do the lesson on sacrifices. Slowly. It is the one thing that unsettles me.', 'Slowly is correct.', LS('course', 'sacrifice', 'Sacrifices for attack'))],
      beat: 'Lenz folds his hands. "That was clean. You earned the corner table."', rumour: 'The old master in the corner reviews games for people he likes. Mornings. Do him a favour first.', type: 'egwizard' },
    // Pip: a newcomer-friendly early regular. Not one of the five regulars (the ladder stays as it was), but in most of the day. One trick: Scholar's Mate (type 'scholar'); the Start here lesson 'scholar' is the answer.
    { id: 'pip', name: 'Pip Tully', icon: '🦊', role: "Marta's nephew", r: 275, seat: 'puzzle', hours: [[8, 22]], need: 'Newcomer', lose: 'happy', type: 'scholar', style: 'Knows one trick with the queen, and loves it',
      chat: ['Want to see a secret move?', 'Aunt Marta says I eat too much cake.', 'Bishop first, then the queen. Heh.'],
      deep: [['I learn chess from the books on the shelf. Slowly.', 'Gus gives me the crusts. I like the crusts.'], ['My trick works on half the school. The other half had a teacher.', 'Lenz says my trick is "interesting". I think that is good.'], ['I have a new trick now. I will not tell you. Okay, I will.']],
      asks: [ask('courses', 1, "Learn Scholar's Mate", "Psst. Learn my trick, Scholar's Mate, and then try to stop it!", 'You stopped it! Now I need a new trick.', LS('course', 'scholars', "Fool's mate and Scholar's mate")), ask('puzzles', 2, 'Solve 2 puzzles', 'Do two puzzles with me? They are my favourite.', 'Two! I only get one right.')],
      beat: 'Pip stares at the board. "How did you stop it? Teach me!"', rumour: "Marta's nephew Pip sits at the puzzle table most of the day. He knows one trick. A friendly first game." }
  ];
  const HUSTLER = { id: 'hustler', name: 'The Hustler', icon: '🃏', role: 'Stranger', r: K.hustlerRating, seat: 'hustler', hours: [[20, 24]], need: 'Table champion', lose: 'annoyed', type: 'hustler', style: 'Fast and tricky, talks to put you off',
    chat: ['Fast money, slow café.', 'You play well. For a regular.', 'Ever lose on purpose?'], deep: [['I was a regular once, somewhere.', 'Marta pretends not to see me. It works for both.'], ['I do not do odds games. I do clocks.'], ['Fine. You can sit here. Do not tell Vera.']], asks: [],
    beat: 'The hustler pushes his hat back. "Not bad. Do not tell Marta I said that."', rumour: 'A stranger with a newspaper comes after eight. Only champions get his table.' };
  // the five regulars get their extras here (the top data stays as it was)
  const EXTRA = {
    olive: { type: 'london', seat: 'window', hours: [[8, 15]], lose: 'happy', rumour: 'Olive has played the same opening for thirty years. Nobody beats it. Nobody has really tried.',
      deep: [['I taught primary school for thirty years. Same opening, every year.', 'Gus eats my biscuits. I let him.'], ['My late husband played the London. I still do, for him.', 'Noor reminds me of me. Quieter, though.'], ['Sit here whenever you like. The tea is always warm for you.']],
      asks: [ask('courses', 1, 'Learn about pawn breaks', 'Dear, my games get stuck behind my own pawns. Read the lesson on pawn breaks and tell me how to get out.', 'Oh, that opens things up! Tea is on me.', LS('course', 'breaks', 'Pawn breaks and the centre')), ask('openings', 1, 'Study the London System', 'Look up the London System for me. It is my usual, and I never read the book.', 'Hm, so that is why I play it that way! Thank you, dear.', LS('opening', 'london', 'London System'))] },
    gus: { type: 'grabber', seat: 'counter', hours: [[7, 12], [16, 20]], lose: 'happy', rumour: 'Gus grabs every pawn in sight. A quiet trade scares him.',
      deep: [['I bake on Sundays. Eat as you play, I say.', 'Marta pretends to hate my crumbs.'], ['My brother taught me chess. I only learned the capturing part.', 'Vera thinks fast food is for fast play. She is not wrong.'], ['Take the last pastry. I mean it. And take my rook too.']],
      asks: [ask('courses', 1, 'Learn to develop fast', 'Learn how to get your pieces out fast. Then you can punish me when I grab a pawn instead.', 'Ha! Now you beat me with my own greed. Pastry?', LS('course', 'develop', 'Development and tempo')), ask('courses', 1, 'Learn the opening traps', 'Read about opening traps. I fall for every one.', 'You know my traps now. I am doomed.', LS('course', 'traps', 'Opening traps to know (and avoid)')), ask('bots', 1, 'Play a bot game', 'Practice makes pawn-grabbers. Play a bot game and tell me how it went.', 'Ha! You came back in one piece. Pastry?')] },
    ines: { type: 'grinder', seat: 'corner', hours: [[10, 20]], lose: 'happy', rumour: 'Ines never hurries. She wins long, quiet games by inches.',
      deep: [['I read an endgame book every winter. Same one. It gets better.', 'Tomas whispers. Do not listen.'], ['I used to play tournaments. I preferred the quiet after.', 'Lenz once said I played like a metronome. I kept it.'], ['You are not loud. I like that. Sit.']],
      asks: [ask('courses', 1, 'Learn rook endings', 'Read the lesson on rook endings. I win a lot of them, and you will want to hold.', 'Hm. Good. Now you can hold.', LS('course', 'eg-rook', 'Rook endings: general rules')), ask('smart', 1, 'Do a Smart puzzles round', 'I am slow, so a sharp eye beats me. Do a round of Smart puzzles.', 'Sharp. That is how to beat a slow player.', LS('tool', 'smart', 'Smart puzzles')), ask('endgames', 1, 'Practise an endgame', 'Practise an endgame, any. Then come tell me what was hard.', 'Hm. Good. You noticed.')] },
    tomas: { type: 'legaltrap', seat: 'big', hours: [[12, 24], [0, 1]], lose: 'annoyed', rumour: 'Old Tomas has a trap for every opening. He says so, anyway.',
      deep: [['Forty years at this table. The chair knows me better than my wife.', 'Do not trust the free bishop. I mean it. Do not.'], ['I once beat a master with a trap. He never forgave me.', 'Lenz is not impressed by my traps. I live for it.'], ['I will tell you my best trap. Once. Do not tell Vera.']],
      asks: [ask('courses', 1, "Learn Légal's mate", "Learn my favourite bait, Légal's mate. Then you will know the free queen is not free.", 'Ha! You know my bait. I need a new one.', LS('course', 'legal', "Légal's mate")), ask('openings', 1, 'Study an opening', 'Study an opening, and find me a trap in it.', 'Ha! A trap! You are learning to be sneaky.'), ask('smart', 1, 'Do a Smart puzzles round', 'Do a round of Smart puzzles. Warm up your eyes.', 'Good eyes. Dangerous.')] },
    vera: { type: 'attacker', seat: 'blitz', hours: [[17, 24]], lose: 'annoyed', rumour: 'Vera plays fast and hates waiting. Slow her down and she gets careless.',
      deep: [['I work the early shift. Chess keeps me awake.', 'Slow play bores me. Do not take it personally.'], ['I won a city blitz once. Nobody remembers. I do.', 'Ines drives me mad. She is right every time.'], ['Fine. You can use the blitz table when I am not here. I am always here.']],
      asks: [ask('courses', 1, 'Learn when to trade', 'Learn when to trade pieces. A trade is how people slow me down.', 'Hm. So that is how you stop me. Not bad.', LS('course', 'trades', 'When to trade pieces')), ask('courses', 1, 'Learn king safety', 'Read the lesson on king safety. Then my attacks will have to work for it.', 'Good. Make me work for it.', LS('course', 'kingsafety', 'King safety and attacking the castled king')), ask('boardsense', 1, 'Play a Board Sense game', 'Play a Board Sense game. See faster.', 'You see faster. I noticed.')] }
  };
  REGULARS.forEach(r => Object.assign(r, EXTRA[r.id], { role: r.id === 'vera' ? 'Fast attacker' : r.id === 'tomas' ? 'Old trickster' : r.id === 'ines' ? 'Endgame reader' : r.id === 'gus' ? 'Baker' : 'Tea lady', need: 'Newcomer' }));
  const PEOPLE = [MARTA].concat(REGULARS, GUESTS, [HUSTLER]);
  const person = id => PEOPLE.find(p => p.id === id) || null;
  const STANDS = ['Newcomer', 'Regular', 'Table champion'], standIdx = s => STANDS.indexOf(standing(s));
  // places: where each tool of the app sits in the café. lock = the standing the place waits for ('' = open to everyone)
  const PLACES = [
    { id: 'puzzle', name: 'Puzzle table', icon: '🧩', desc: 'Marta\'s puzzles, smart tactics and puzzle rush.', tools: ['puzzles', 'smart', 'rush'], lock: '' },
    { id: 'cupboard', name: 'Games cupboard', icon: '🎲', desc: 'Bot games, online play, Board Sense and challenges.', tools: ['bots', 'online', 'boardsense', 'challenges'], lock: '' },
    { id: 'nook', name: 'Reading nook', icon: '📚', desc: 'Books and courses, in the armchair.', tools: ['books', 'courses'], lock: '' },
    { id: 'analysis', name: 'Analysis corner', icon: '🔍', desc: 'Game review and endgames, on paper. The opening books are on the top shelf.', tools: ['review', 'openings', 'endgames'], lock: '' },
    { id: 'blitz', name: 'Blitz table', icon: '⏱️', desc: 'Fast games against whoever sits there.', tools: [], lock: 'Regular' },
    { id: 'hustler', name: 'Back table', icon: '🃏', desc: 'The hustler\'s table.', tools: [], lock: 'Table champion' }
  ];
  const SEATS = [{ id: 'counter', name: 'The counter' }, { id: 'window', name: 'Window table' }, { id: 'corner', name: 'Corner table' }, { id: 'big', name: 'Long table' }];   // plain tables where people sit and play
  const placeOf = tool => PLACES.find(p => p.tools.includes(tool)) || null;
  const repLevel = (s, id) => { const n = (s.rep || {})[id] || 0; let l = 0; K.repAt.forEach((a, i) => { if (n >= a) l = i; }); return l; };
  const repInfo = (s, id) => { const pts = (s.rep || {})[id] || 0, level = repLevel(s, id), nx = K.repAt[level + 1]; return { level, name: REP_NAMES[level], pts, next: nx == null ? null : nx, toNext: nx == null ? 0 : nx - pts }; };
  const addRep = (s, id, n) => { const p = person(id); if (!p || id === 'marta') return null; const before = repLevel(s, id); s.rep = s.rep || {}; s.rep[id] = (s.rep[id] || 0) + n; const now = repLevel(s, id); return { up: now > before ? REP_NAMES[now] : false, level: now }; };
  const needOk = (s, need) => !need || standIdx(s) >= STANDS.indexOf(need);
  const placesOpen = s => PLACES.filter(p => needOk(s, p.lock)).map(p => p.id);
  // locks: a tool inside an open place can wait for a rung too (opening theory is too much for a newcomer). A lock always says how to open it.
  const GATES = { openings: 'Regular' };
  const lockHow = (s, need) => { const r = LADDER[STANDS.indexOf(need)]; return 'become ' + (need === 'Regular' ? 'a ' : 'the ') + need + ' by winning against ' + r.win + ' (you are at ' + score(s) + ' of ' + r.at + ')'; };
  const toolLock = (s, tool) => { const pl = placeOf(tool), need = pl && (!needOk(s, pl.lock) ? pl.lock : !needOk(s, GATES[tool]) ? GATES[tool] : ''); return need ? lockHow(s, need) : ''; };
  const toolOpen = (s, tool) => !toolLock(s, tool);
  // ---- reactions and game results ----
  const reaction = (id, res) => res === 'win' ? ((person(id) || {}).lose || 'happy') : res === 'draw' ? 'thinking' : 'happy';
  const gameResult = (s, id, res, kind) => {
    const p = person(id); if (!p || id === 'marta' || !res) return null; kind = kind || 'regular';
    const out = { up: false, rep: null, mood: reaction(id, res), line: '' };
    if (res === 'win') {
      if ((kind === 'regular' || kind === 'tourney') && REGULARS.some(r => r.id === id)) { const r = recordWin(s, id); out.up = r.up; out.line = s.last; }
      else { if (kind === 'blitz' || kind === 'hustler') tableWin(s, kind); else { s.gw = s.gw || {}; s.gw[id] = (s.gw[id] || 0) + 1; } out.line = p.beat || 'A fair win, says ' + p.name + '.'; }
      out.rep = addRep(s, id, K.repWin);
    } else if (res === 'draw') { out.rep = addRep(s, id, K.repDraw); out.line = p.name + ' offers a hand. "Good game. A fair draw."'; }
    else out.line = p.name + ' wins this one. "Come back when you are ready."';
    return out;
  };
  // ---- requests: each person asks for one real thing at a time; it counts from the moment you say yes ----
  // asks done = q.d (indices; old saves: the first q.i). The next ask is the first not done whose tool is open (else the first not done, shown as locked); once accepted it stays (q.j)
  const askIdx = (s, id) => { const p = person(id); if (!p || !p.asks) return -1; const q = (s.req || {})[id] || {}; if (q.t && q.j != null) return q.j; const d = q.d || p.asks.map((_, j) => j).slice(0, q.i || 0), left = p.asks.map((_, j) => j).filter(j => !d.includes(j)); if (!left.length) return -1; return left.find(j => toolOpen(s, p.asks[j].tool)) ?? left[0]; };
  const askFor = (s, id) => { const j = askIdx(s, id); return j < 0 ? null : person(id).asks[j]; };
  const askLocked = (s, id) => { const a = askFor(s, id); return a ? toolLock(s, a.tool) : ''; };   // '' or how to open the place the favour needs
  const askAccept = (s, id, now) => { const a = askFor(s, id); s.req = s.req || {}; if (!a || toolLock(s, a.tool)) return false; const q = s.req[id] = s.req[id] || { i: 0, t: 0 }; if (q.t) return false; q.t = now; q.j = askIdx(s, id); return true; };
  const askState = (s, id, count) => { const a = askFor(s, id), q = (s.req || {})[id]; if (!a) return { ask: null, active: false, have: 0, n: 0, done: false }; if (!q || !q.t) return { ask: a, active: false, have: 0, n: a.n, done: false }; const have = Math.min(a.n, count(a.tool, q.t)); return { ask: a, active: true, have, n: a.n, done: have >= a.n }; };
  const askClaim = (s, id, count, now) => { const st = askState(s, id, count); if (!st.active || !st.done) return null; const q = s.req[id], p = person(id); q.d = (q.d || p.asks.map((_, j) => j).slice(0, q.i || 0)).concat(q.j != null ? q.j : (q.i || 0)); q.i = q.d.length; q.t = 0; delete q.j; s.asked = (s.asked || 0) + 1; return { line: st.ask.thanks, rep: addRep(s, id, K.repRequest), ask: st.ask }; };
  // ---- the café tab: stamps ----
  const sum = o => Object.values(o || {}).reduce((a, b) => a + b, 0), anyRep = (s, l) => PEOPLE.some(p => p.id !== 'marta' && repLevel(s, p.id) >= l);
  const STAMPS = [
    { id: 'first_cup', icon: '☕', label: 'First cup', hint: 'Win a game in the café.', ok: s => beatenCount(s) > 0 || sum(s.gw) > 0 || sum(s.tw) > 0 }
  ].concat(REGULARS.map(r => ({ id: 'beat_' + r.id, icon: r.icon, label: 'Beat ' + r.name.replace(/^Old /, '').split(' ')[0], hint: 'Beat ' + r.name + '.', ok: s => !!(s.beaten || {})[r.id] }))).concat([
    { id: 'regular', icon: '🪑', label: 'A seat of your own', hint: 'Become a Regular.', ok: s => standIdx(s) >= 1 },
    { id: 'champion', icon: '🏆', label: 'Table champion', hint: 'Become the Table champion.', ok: s => standIdx(s) >= 2 },
    { id: 'blitz_win', icon: '⏱️', label: 'Quick hands', hint: 'Win at the blitz table.', ok: s => (s.tw || {}).blitz > 0 },
    { id: 'hustler_win', icon: '🃏', label: 'Hustled the hustler', hint: 'Beat the hustler.', ok: s => (s.tw || {}).hustler > 0 },
    { id: 'friend', icon: '🤝', label: 'A friend', hint: 'Reach Friend with anyone.', ok: s => anyRep(s, 2) },
    { id: 'old_friend', icon: '💛', label: 'Old friend', hint: 'Reach Old friend with anyone.', ok: s => anyRep(s, 3) },
    { id: 'scholar', icon: '🎓', label: 'Scholar', hint: 'Beat a guest: the student, the retired master or Pip.', ok: s => sum(s.gw) > 0 },
    { id: 'order1', icon: '📋', label: 'Order up', hint: 'Finish Marta\'s daily order.', ok: s => (s.orders || 0) >= 1 },
    { id: 'order5', icon: '🧾', label: 'Five orders', hint: 'Finish five daily orders.', ok: s => (s.orders || 0) >= 5 },
    { id: 'ask1', icon: '💌', label: 'Favour done', hint: 'Finish a regular\'s request.', ok: s => (s.asked || 0) >= 1 },
    { id: 'ask5', icon: '📮', label: 'Errand runner', hint: 'Finish five requests.', ok: s => (s.asked || 0) >= 5 },
    { id: 'gossip', icon: '👂', label: 'Good ears', hint: 'Hear three rumours.', ok: s => Object.keys(s.heard || {}).length >= 3 },
    { id: 'trn_play', icon: '♟️', label: 'Tournament night', hint: 'Finish a Friday tournament.', ok: s => (s.tplayed || 0) >= 1 },
    { id: 'trn_win', icon: '🥇', label: 'Evening winner', hint: 'Win a Friday tournament.', ok: s => (s.trophies || []).length >= 1 },
    { id: 'everyone', icon: '🎉', label: 'Everyone knows you', hint: 'Be a Familiar face to everyone.', ok: s => PEOPLE.filter(p => p.id !== 'marta' && p.id !== 'hustler').every(p => repLevel(s, p.id) >= 1) }
  ]);
  const earnStamps = (s, now) => { s.stamps = s.stamps || {}; const out = []; STAMPS.forEach(x => { if (!s.stamps[x.id] && x.ok(s)) { s.stamps[x.id] = now; out.push(x); } }); return out; };
  // ---- the day: time of day, who is in the café ----
  const hourOf = t => new Date(t).getHours();
  const daypart = h => h >= 5 && h < 8 ? 'dawn' : h >= 8 && h < 12 ? 'morning' : h >= 12 && h < 17 ? 'afternoon' : h >= 17 && h < 20 ? 'evening' : 'night';
  const isNight = h => h >= K.nightFrom || h < K.nightTo;
  const GREET = { dawn: 'Marta is lighting the lamps. "Early. The first coffee is the best one."', morning: 'Sun on the tables. Marta nods. "Morning. The tea crowd is in."', afternoon: 'Afternoon light on the wood. "Quiet now. The students come soon," says Marta.', evening: 'Lamps are lit. Marta wipes down the counter. "The evening crowd. Pick your table."', night: 'Rain on the window. Marta turns the lamps down. "Night games are the real ones."' };
  const inWin = (h, w, wide) => [h, h + 24, h - 24].some(x => x >= w[0] - wide && x < w[1] + wide);
  const tourneyOpen = t => { const d = new Date(t), dow = d.getDay(), h = d.getHours(); return (dow === K.tourneyDay && h >= K.tourneyFrom) || (dow === (K.tourneyDay + 1) % 7 && h < K.tourneyTo); };
  const present = (id, t, s) => {
    const p = person(id); if (!p) return false; if (id === 'marta') return true;
    if (standIdx(s) < STANDS.indexOf(p.need)) return false;
    if (tourneyOpen(t) && REGULARS.some(r => r.id === id)) return true;
    const h = hourOf(t), wide = repLevel(s, id) >= K.widenAt ? K.widenH : 0;
    return p.hours.some(w => inWin(h + new Date(t).getMinutes() / 60, w, wide));
  };
  const whoIsHere = (t, s) => PEOPLE.filter(p => present(p.id, t, s)).map(p => p.id);
  const blitzOpp = (t, s) => { const id = ['vera', 'gus', 'ines', 'tomas', 'olive'].find(i => present(i, t, s)); return id ? person(id) : { id: 'owl', name: 'Night owl', icon: '🦉', r: REGULARS[2].r, type: 'timetrouble' }; };
  // ---- tournament evening: Friday 17:00 to Saturday 05:00, you and three regulars, a round robin; the regulars play each other by seeded dice ----
  const weekId = t => { const d = new Date(t); return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5 + 3) / 7); };
  const tourneyWeek = t => weekId(new Date(t).getDay() === (K.tourneyDay + 1) % 7 && tourneyOpen(t) ? t - 864e5 : t);
  const nextTourney = t => {
    const d = new Date(t); if (tourneyOpen(t)) { if (d.getDay() !== K.tourneyDay) d.setDate(d.getDate() - 1); d.setHours(K.tourneyFrom, 0, 0, 0); return d.getTime(); }
    d.setHours(K.tourneyFrom, 0, 0, 0); let add = (K.tourneyDay - d.getDay() + 7) % 7; if (add === 0 && d.getTime() <= t) add = 7; d.setDate(d.getDate() + add); return d.getTime();
  };
  const DAYN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const tourneyWhen = t => { if (tourneyOpen(t)) return 'Tonight: the café tournament is on.'; const n = nextTourney(t), a = new Date(t), b = new Date(n), days = Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5); return days === 0 ? 'Tonight at ' + K.tourneyFrom + ':00: the café tournament.' : DAYN[K.tourneyDay] + ' evening, in ' + days + (days === 1 ? ' day' : ' days') + '.'; };
  const seeded = seed => { let x = (Math.abs(Math.floor(seed)) % 2147483646) + 1; return () => (x = x * 16807 % 2147483647) / 2147483647; };
  const tourneyField = wk => { const rnd = seeded(wk * 7919 + 13), pool = REGULARS.slice(), out = []; rnd(); while (out.length < K.tourneyN) out.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]); return out.sort((a, b) => a.r - b.r).map(r => r.id); };
  const tourneyStart = (s, t) => { if (!tourneyOpen(t)) return false; const wk = tourneyWeek(t); if (s.trn && s.trn.wk === wk) return false; s.trn = { wk, field: tourneyField(wk), res: {}, fin: 0 }; return true; };
  const tourneyActive = (s, t) => !!(s.trn && tourneyOpen(t) && s.trn.wk === tourneyWeek(t));
  const tourneyNext = s => s.trn ? s.trn.field.find(id => !s.trn.res[id]) || null : null;
  const tourneyRecord = (s, id, res) => { const R = { win: 'W', draw: 'D', loss: 'L' }[res]; if (!s.trn || !R || !s.trn.field.includes(id) || s.trn.res[id]) return false; s.trn.res[id] = R; return true; };
  const tourneyOver = s => !!(s.trn && s.trn.field.every(id => s.trn.res[id]));
  const tourneyTable = s => {
    const f = s.trn.field, rat = id => REGULARS.find(r => r.id === id).r, rows = { you: { id: 'you', name: 'You', pts: 0, wins: 0, you: true } };
    f.forEach(id => { rows[id] = { id, name: REGULARS.find(r => r.id === id).name, pts: 0, wins: 0, you: false }; });
    const give = (id, p) => { rows[id].pts += p; if (p === 1) rows[id].wins++; };
    f.forEach(id => { const x = s.trn.res[id]; if (x === 'W') give('you', 1); else if (x === 'L') give(id, 1); else if (x === 'D') { rows.you.pts += .5; rows[id].pts += .5; } });
    for (let i = 0; i < f.length; i++) for (let j = i + 1; j < f.length; j++) { const a = f[i], b = f[j], rnd = seeded(s.trn.wk * 31 + i * 7 + j * 3 + 5); rnd(); const ea = 1 / (1 + Math.pow(10, (rat(b) - rat(a)) / 400)); give(rnd() < ea ? a : b, 1); }
    return Object.values(rows).sort((a, b) => b.pts - a.pts || b.wins - a.wins || (b.you ? 1 : 0) - (a.you ? 1 : 0));
  };
  const tourneyFinish = (s, now) => {
    if (!s.trn || s.trn.fin || !tourneyOver(s)) return null; s.trn.fin = 1; const tb = tourneyTable(s), place = tb.findIndex(r => r.you) + 1;
    s.tplayed = (s.tplayed || 0) + 1; s.trophies = s.trophies || []; if (place === 1) s.trophies.push({ wk: s.trn.wk, t: now });
    s.trn.field.forEach(id => addRep(s, id, K.repTourney)); return { place, pts: tb.find(r => r.you).pts, table: tb };
  };
  // ---- talk and gossip ----
  const talkLine = (s, id) => { const p = person(id); if (!p) return ''; const pool = p.chat.concat(...p.deep.slice(0, repLevel(s, id))); s.talk = s.talk || {}; const i = s.talk[id] || 0; s.talk[id] = i + 1; return pool[i % pool.length]; };
  const gossip = (s, t, count) => {
    count = count || (() => 0); const out = [], first = n => n.split(' ')[0];
    PEOPLE.forEach(p => { if (!p.asks || !p.asks.length) return; const st = askState(s, p.id, count); if (st.active) out.push(st.done ? { key: 'claim:' + p.id, from: p.id, text: first(p.name) + ' is waiting for you. "' + st.ask.text + '" is done, so go and say so.', goto: { kind: 'person', id: p.id } } : { key: 'ask:' + p.id, from: p.id, text: first(p.name) + ' asked you for a favour: ' + st.ask.text.toLowerCase() + ' (' + st.have + '/' + st.n + ').', goto: { kind: 'person', id: p.id } }); });
    if (tourneyOpen(t) || nextTourney(t) - t <= K.tourneyHintDays * 864e5) out.push({ key: 'trn:' + tourneyWeek(t), from: 'marta', text: tourneyOpen(t) ? 'Tournament night! Three regulars, a round robin, real games. Sign up on the poster or the Tournament button.' : 'Friday is tournament night: a round robin against three regulars. Come hungry.', goto: { kind: 'tourney' } });
    const nx = REGULARS.slice().sort((a, b) => a.r - b.r).find(r => !(s.beaten || {})[r.id]); if (nx) out.push({ key: 'beat:' + nx.id, from: nx.id === 'olive' ? 'gus' : 'olive', text: nx.rumour, goto: { kind: 'person', id: nx.id } });
    if (standIdx(s) === 0 && !metCount(s, 'pip')) out.push({ key: 'pip', from: 'marta', text: person('pip').rumour, goto: { kind: 'person', id: 'pip' } });
    if (standIdx(s) >= 1 && repLevel(s, LENZ) < 1) out.push({ key: 'lenz', from: 'ines', text: GUESTS[1].rumour, goto: { kind: 'person', id: 'lenz' } });
    if (standIdx(s) >= 2 && !(s.tw || {}).hustler) out.push({ key: 'hustler', from: 'tomas', text: HUSTLER.rumour, goto: { kind: 'person', id: 'hustler' } });
    return out.slice(0, K.gossipMax);
  };
  const hear = (s, key) => { s.heard = s.heard || {}; if (s.heard[key]) return false; s.heard[key] = 1; return true; };
  const teller = (s, t, g) => g.from !== 'marta' && repLevel(s, g.from) >= 1 && present(g.from, t, s) ? g.from : 'marta';
  // ---- the one next step for the Next bar: { kind, what, where, why, who?, place?, tool?, goto? }. Pure (tools/cafe-gossip-test.js). day = the day start of Marta's order (default: today of t) ----
  const hh = n => (n % 24 < 10 ? '0' : '') + n % 24, hoursText = p => p.hours.map(w => hh(w[0]) + ':00-' + hh(w[1]) + ':00').join(', '), firstName = n => n.replace(/^(Old|The) /, '').split(' ')[0];
  const seatName = id => { const p = person(id), st = SEATS.find(x => x.id === p.seat), pl = PLACES.find(x => x.id === p.seat); return st ? st.name : pl ? pl.name : ''; };
  const whereIs = (s, t, id) => seatName(id) + (present(id, t, s) ? '' : ' (not in now; comes ' + hoursText(person(id)) + ')');
  const nextGoal = (s, t, count, day) => {
    count = count || (() => 0); day = day == null ? dayStart(t) : day;
    const g = gossip(s, t, count)[0], lad = ladder(s), nm = id => firstName(person(id).name), tn = tourneyActive(s, t) ? tourneyNext(s) : null;
    if (!s.intro) return { kind: 'intro', what: 'Say hello to Marta', where: 'The counter', why: 'She tells you how the café works.', who: 'marta' };
    if (g && /^claim:/.test(g.key)) return { kind: 'claim', what: 'Tell ' + nm(g.goto.id) + ' the favour is done', where: whereIs(s, t, g.goto.id), why: '+' + K.repRequest + ' trust with ' + nm(g.goto.id), who: g.goto.id, goto: g.goto };
    if (tourneyOpen(t) && (tourneyActive(s, t) ? tn : !(s.trn && s.trn.wk === tourneyWeek(t)))) return { kind: 'tourney', what: tn ? 'Tournament: play ' + nm(tn) + ' (' + person(tn).r + ')' : 'Tonight: sign up for the tournament', where: 'The poster or the Tournament button', why: 'Wins count toward your rank, each regular gives +' + K.repTourney + ' trust when it ends, and the winner gets a cup.' };
    const ls = pendingLesson(s, t); if (ls) { const pl = refPlace(ls.ref); return { kind: 'lesson', what: 'Learn: ' + ls.ref.label, where: pl.name + ' (' + nm(ls.teacher) + ' helps)', why: ls.report, who: ls.teacher, ref: ls.ref, place: pl.id }; }
    if (!lad.n && !Object.keys(s.met || {}).length && present('pip', t, s)) return { kind: 'first', what: 'Play Pip (' + person('pip').r + ')', where: seatName('pip'), why: 'A friendly first game. Pip knows one trick, and stopping it teaches you a lesson.', who: 'pip' };
    // a newcomer plays first (the order comes after); a regular does the order first
    const rb = lad.next && REGULARS.slice().sort((a, b) => a.r - b.r).find(r => !(s.beaten || {})[r.id] && present(r.id, t, s)), beat = rb && { kind: 'beat', what: 'Play ' + nm(rb.id) + ' (' + rb.r + ')', where: seatName(rb.id), why: lad.why, who: rb.id };
    if (lad.cur === 0 && beat) return beat;
    const part = orderState(orderFor(day, s), day, count).parts.find(p => p.have < p.n && toolOpen(s, p.tool)), pl = part && placeOf(part.tool);
    if (part && pl) return { kind: 'order', what: 'Daily order: ' + part.text, where: pl.name, why: 'Each finished order gives +' + K.repOrder + ' trust with everyone. ' + K.favourPer + ' orders count like one win (' + lad.orders.have + ' of ' + lad.orders.of + ').', place: pl.id, tool: part.tool };
    if (beat) return beat;
    if (g && /^ask:/.test(g.key)) { const a = askFor(s, g.from), ap = placeOf(a.tool); return { kind: 'favour', what: 'Favour for ' + nm(g.from) + ': ' + a.text, where: ap ? ap.name : '', why: '+' + K.repRequest + ' trust with ' + nm(g.from) + '. It counts from when you said yes.', place: ap && ap.id, tool: a.tool, ref: a.ref || undefined, who: g.from, goto: g.goto }; }
    if (g) return g.goto.kind === 'tourney' ? { kind: 'gossip', what: 'Friday: the tournament', where: 'The poster or the Tournament button', why: g.text, goto: g.goto } : { kind: 'gossip', what: 'Talk to ' + nm(g.goto.id), where: whereIs(s, t, g.goto.id), why: g.text, who: g.goto.id, goto: g.goto };
    const pal = REGULARS.slice().sort((a, b) => b.r - a.r).find(r => present(r.id, t, s));
    return pal ? { kind: 'play', what: 'Play ' + nm(pal.id) + ' (' + pal.r + ')', where: seatName(pal.id), why: 'A win gives +' + K.repWin + ' trust with ' + nm(pal.id) + '.', who: pal.id } : { kind: 'talk', what: 'Talk to Marta', where: 'The counter', why: 'She has rumours, the daily order and your tab.', who: 'marta' };
  };
  // ---- opponent types (opponents.js, design docs/bots/OPPONENTS.md): who plays what, the lesson that follows a game, who teaches it. All of it is optional: no Opponents = no types, no lessons, the café works as before ----
  const OPP = () => root.Opponents || null, metCount = (s, id) => (s.met || {})[id] || 0;
  const typeOf = o => { const O = OPP(), id = typeof o === 'string' ? (person(o) || {}).type : o && o.type; return O && id ? O.get(id) : null; };   // a person id, or an object with .type (the night owl)
  // card(s, id) -> null | { plays: its main opening, weak: the weak spot ('' until you have played this person) }
  const card = (s, id) => {
    const ty = typeOf(id), O = OPP(); if (!ty) return null;
    const top = [].concat(ty.book.w, ty.book.b).reduce((a, l) => !a || l.w > a.w ? l : a, null), p = person(id);
    const met = metCount(s, id) > 0 || !!(O.seen && O.seen('cafe:' + id));
    return { plays: top ? top.name.replace(/\s*\((?:[^)]*, )?(?:Black|as White)\)$/, '') : 'anything', weak: met ? O.fill(ty.weakText, firstName(p.name)) : '' };
  };
  // lessons are refs { kind, id, label } (opponents.js). Where they open in the café, and whether that place is locked yet
  const refKey = r => r.kind + ':' + r.id, refTool = r => r.kind === 'tool' ? r.id : ({ course: 'courses', opening: 'openings', endgame: 'endgames', bs: 'boardsense', start: 'courses' })[r.kind] || '';
  const refLock = (s, r) => r.kind === 'start' ? '' : toolLock(s, refTool(r)), refPlace = r => placeOf(refTool(r)) || PLACES.find(p => p.id === 'nook');
  const learnt = (s, r, done) => !!((s.learned || {})[refKey(r)] || (done && done(r)));
  const todo = (s, refs, done) => refs.filter(r => !refLock(s, r) && !learnt(s, r, done)), usable = (s, refs, done) => { const t = todo(s, refs, done); return t.length ? t : refs.filter(r => !refLock(s, r)); };
  // learnMenu(s, id, done?) -> null | { kind: 'prep' (before the first game) | 'beat', ref (first lesson you can open now, or null), locked: { ref, how } | null }. A trick type (Pip) keeps its own lesson first.
  const learnMenu = (s, id, done) => {
    const ty = typeOf(id); if (!ty) return null;
    const first = !metCount(s, id), L = ty.lessons, pool = first || ty.trick ? L.prep.concat(L.beat) : L.beat.concat(L.prep), ok = usable(s, pool, done), lk = pool.find(r => refLock(s, r));
    if (!ok.length && !lk) return null;
    return { kind: first || ty.trick ? 'prep' : 'beat', ref: ok[0] || null, locked: lk && lk !== ok[0] ? { ref: lk, how: refLock(s, lk) } : null };
  };
  // who teaches: the person whose favours use that tool; endings = Lenz (Ines when he is out). Never the person you just played.
  const TEACH = { courses: 'noor', openings: 'tomas', endgames: 'lenz', smart: 'tomas', boardsense: 'vera', review: 'lenz', bots: 'gus', rush: 'vera', puzzles: 'olive', books: 'ines' };
  const isEnding = r => r.kind === 'endgame' || (r.kind === 'course' && /^eg-/.test(r.id));
  const teacherFor = r => r.kind === 'start' ? 'marta' : isEnding(r) ? 'lenz' : TEACH[refTool(r)] || 'marta';
  const teacherNow = (s, t, r, not) => { const c = [teacherFor(r)]; if (c[0] === 'lenz') c.push('ines'); return c.find(id => id !== not && present(id, t, s)) || 'marta'; };
  // lessonLine(type, name, ref) -> what the teacher says: the weak spot, then the offer
  const lessonLine = (ty, name, r) => {
    const O = OPP(), n = firstName(name); if (isEnding(r) && O.weakPhase(ty) === 'end') return n + ' slips in the ending. Practise one with me: ' + r.label + '.';
    const offer = r.kind === 'start' ? 'There is a short lesson for that: ' + r.label + '.' : r.kind === 'opening' ? 'Let me show you the ' + r.label + '.' : isEnding(r) ? 'Practise one with me: ' + r.label + '.' : r.kind === 'course' ? 'I know a lesson for that: ' + r.label + '.' : 'Try this: ' + r.label + '.';
    return O.fill(ty.weakText, n) + ' ' + offer;
  };
  // gameLesson(s, opp, res, t, done?) -> null | { first, report, ref, teacher, text, push, note }. Call once when a game with opp ({ id, name, type }) is over: counts it, picks the lesson, keeps it in s.lsn for the Next bar.
  // Leif's rule (Nov 2): never push a lesson after a loss. A loss gives push false, no s.lsn (the Next bar says nothing about lessons) and a quiet note; the lesson stays on the person's menu (learnMenu). A win or draw gives push true.
  // res = 'win'|'draw'|'loss'. Opponents.after picks by the result (we do not know the phase or the mate square here); a trick type (Pip) always puts the lesson that answers the trick first.
  const gameLesson = (s, opp, res, t, done) => {
    s.met = s.met || {}; const first = !s.met[opp.id]; s.met[opp.id] = (s.met[opp.id] || 0) + 1;
    const ty = typeOf(opp), O = OPP(); if (!ty) return null;
    const a = O.after(ty, { result: res, firstGame: first, name: firstName(opp.name) }), L = ty.lessons;
    let refs = a.lessons.slice(); if (ty.trick && L.defend[0]) refs = [L.defend[0]].concat(refs);
    refs = refs.concat(L.prep).filter((r, i, all) => all.findIndex(x => refKey(x) === refKey(r)) === i);
    const ref = todo(s, refs, done)[0], push = res !== 'loss' && !!ref; s.lsn = null;
    if (!ref) return { first, report: a.report, ref: null, teacher: 'marta', text: '', push: false, note: '' };
    const teacher = teacherNow(s, t, ref, opp.id), text = lessonLine(ty, opp.name, ref);
    if (push) s.lsn = { who: opp.id, ref, teacher, report: a.report, t };
    return { first, report: a.report, ref, teacher, text, push, note: push ? '' : 'A lesson on this is on ' + firstName(opp.name) + "'s menu, whenever you want it." };
  };
  // the lesson from your last game, while it is fresh (K.lessonHours), not done, and in a place that is open
  const pendingLesson = (s, t) => { const l = s.lsn; return l && l.ref && t - l.t >= 0 && t - l.t <= K.lessonHours * 36e5 && !learnt(s, l.ref) && !refLock(s, l.ref) ? l : null; };
  Object.assign(root.CoffeeLogic, { typeOf, card, refKey, refTool, refLock, refPlace, learnMenu, teacherFor, teacherNow, lessonLine, gameLesson, pendingLesson, metCount });
  Object.assign(root.CoffeeLogic, { toolOpen, toolLock, lockHow, askLocked, nextGoal, hoursText, seatName, PEOPLE, GUESTS, HUSTLER, MARTA, PLACES, STAMPS, SEATS, GREET, REP_NAMES, STANDS, person, placeOf, placesOpen, repLevel, repInfo, addRep, reaction, gameResult, askFor, askAccept, askState, askClaim, earnStamps, daypart, isNight, present, whoIsHere, blitzOpp, weekId, tourneyOpen, tourneyWeek, nextTourney, tourneyWhen, tourneyField, tourneyStart, tourneyActive, tourneyNext, tourneyRecord, tourneyOver, tourneyTable, tourneyFinish, talkLine, gossip, hear, teller });

  // ---- screen ----
  const A = () => root.ChessApp, load = () => { try { return Object.assign(fresh(), A().store.get(KEY, null) || {}); } catch (e) { return fresh(); } };
  const save = s => { try { A().store.set(KEY, s); } catch (e) { } };
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const CSS = 'html[data-mode=coffeehouse] .cf{background:linear-gradient(#3b2616,#2a1a0e);color:#f3e6d0;border:8px solid #6b4423;border-radius:10px;padding:14px 16px;box-shadow:inset 0 0 50px #0008;font-family:Georgia,serif}' +
    '.cf h3{margin:8px 0 6px;font-weight:400;letter-spacing:1px;color:#e8c58a}.cf .cfsay{background:#f3e6d0;color:#3a2614;border-radius:10px;padding:8px 12px;margin:8px 0}' +
    '.cf .cfst{display:inline-block;background:#c8873a;color:#2a1a0e;border-radius:12px;padding:2px 12px;font-weight:700}' +
    '.cf .cfg{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:14px;margin:10px 0}' +
    '.cf .cft{position:relative;background:radial-gradient(ellipse at 50% 40%,#a9703a,#7a4a24 70%);border:3px solid #4a2c14;border-radius:50%/42%;padding:18px 14px 20px;text-align:center;box-shadow:0 8px 0 -2px #2a1a0e,0 12px 16px #0008}' +
    '.cf .cft::before{content:"";position:absolute;left:50%;bottom:-26px;width:14px;height:20px;margin-left:-7px;background:#4a2c14;z-index:-1}' +
    '.cf .cft small{display:block;opacity:.85}.cf .cft.lock{filter:grayscale(.7) brightness(.7)}.cf .cft.won{border-color:#e8c58a}' +
    '.cf button{font:inherit;background:#f3e6d0;color:#3a2614;border:0;border-radius:6px;padding:4px 12px;margin-top:6px;cursor:pointer}.cf button:disabled{opacity:.4;cursor:default}';
  const ways = (host, ctx) => {
    if (!document.getElementById('cfcss')) { const st = document.createElement('style'); st.id = 'cfcss'; st.textContent = CSS; document.head.appendChild(st); }
    let child = null;
    const stop = () => { if (child) { try { child(); } catch (e) { } child = null; } };
    const MT = root.ModeTools && root.ModeTools.list ? root.ModeTools : null;   // no ModeTools: keep the old puzzle tile, no corners or order
    const today = () => { const day = dayStart(Date.now()), tasks = orderFor(day); return { day, tasks, st: orderState(tasks, day, (id, since) => MT.count(id, since)) }; };
    let ord = null;
    const draw = () => {
      const s = load(), open = tablesOpen(s); ord = MT ? today() : null; const tb = (id, ico, name, desc, btn) => '<div class="cft' + (open.includes(id) ? '' : ' lock') + '"><b>' + ico + ' ' + name + '</b><small>' + desc + '</small>' + (open.includes(id) ? '<button data-t="' + id + '">' + btn + '</button>' : '<small>Locked</small>') + '</div>';
      host.innerHTML = '<div class="cf"><h3>The Café</h3><span class="cfst">' + standing(s) + '</span> <small>' + beatenCount(s) + ' of ' + REGULARS.length + ' regulars beaten</small>' +
        '<div class="cfsay">' + esc(story(s)) + '</div><h3>The regulars</h3><div class="cfg">' +
        REGULARS.map(r => '<div class="cft' + (s.beaten[r.id] ? ' won' : '') + '"><b>' + r.icon + ' ' + esc(r.name) + '</b><small>' + r.r + ' - ' + esc(r.style) + '</small><small><i>"' + esc(r.chat[(s.beaten[r.id] || 0) % r.chat.length]) + '"</i></small><button data-r="' + r.id + '">Play' + (s.beaten[r.id] ? ' again' : '') + '</button></div>').join('') + '</div>' +
        '<h3>More tables</h3><div class="cfg">' + tb('blitz', '⏱️', 'Blitz table', 'Fast games, ' + K.blitzTc + ' clock', 'Play blitz') +
        tb('hustler', '🃏', 'The hustler', 'Rated ' + K.hustlerRating + '. Plain strong bot (no odds games in the app yet).', 'Play') + (MT ? '' : tb('puzzles', '🖼️', 'Puzzle board', 'Pinned to the wall', 'Open puzzles')) + '</div>' +
        (MT ? '<h3>Corners</h3><div class="cfg">' + CORNERS.map(c => '<div class="cft"><b>' + c.icon + ' ' + c.name + '</b><small>' + c.desc + '</small>' + c.tools.map(id => '<button data-m="' + id + '">' + MT.get(id).name + '</button>').join(' ') + '</div>').join('') + '</div>' +
          '<h3>Marta\'s daily order</h3><div class="cfg"><div class="cft' + (ord.st.done ? ' won' : '') + '"><b>Today\'s order</b>' + ord.st.parts.map(p => '<small>' + (p.have >= p.n ? 'done: ' : '') + esc(p.text) + ' (' + p.have + '/' + p.n + ')</small>').join('') + (ord.st.done ? '<small>Finished today. Favour ' + (s.favour || 0) + '.</small>' : '') + '</div></div>' : '') + '</div>';
    };
    const play = (opp, tc, label, onWin) => {
      const UI = root.ChessUI; if (!UI || !UI.olx || !UI.sections.online) return;
      const o = UI.olx.genOpp(opp.r, 'rapid'); let res = 'L';
      Object.assign(o, { name: opp.name, rating: opp.r, flag: opp.icon, country: 'The Café', manner: 'friendly', disc: false, type: opp.type });
      stop(); host.onclick = null;
      child = UI.sections.online(host, UI.api || ctx.api, { show: ctx.show }, { opp: o, tc, rated: false, nocoach: true, human: Math.random() < .5 ? 1 : -1, label, cont: 'Back to the café',
        onResult: x => { res = x.res; }, onContinue: () => { stop(); if (res === 'W') onWin(); wire(); draw(); } });
    };
    const wire = () => {
      host.onclick = e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.m) return MT.open(b.dataset.m, { show: ctx.show });
        if (b.dataset.t === 'puzzles') return ctx.show('puzzles');
        if (b.dataset.t) { const h = b.dataset.t === 'hustler'; return play({ name: h ? 'The Hustler' : 'Blitz regular', icon: h ? '🃏' : '⏱️', r: h ? K.hustlerRating : REGULARS[2].r, type: h ? HUSTLER.type : REGULARS[2].type }, h ? K.normalTc : K.blitzTc, h ? 'Café, the hustler' : 'Café, blitz table', () => { const s = load(); tableWin(s, b.dataset.t); save(s); }); }
        const r = REGULARS.find(x => x.id === b.dataset.r); if (r) play(r, K.normalTc, 'Café, ' + r.name, () => { const s = load(); recordWin(s, r.id); save(s); });
      };
    };
    // any tool use refreshes the screen (not during a game: that would wipe the board) and can finish the daily order
    const sync = () => { if (MT) { const s = load(), t = today(); if (finishOrder(s, t.day, t.tasks, (id, since) => MT.count(id, since))) save(s); } if (!child) draw(); };
    const off = MT ? MT.onUse(sync) : null;
    wire(); sync();
    const s = load(); if (!s.intro) { s.intro = 1; save(s); }   // the intro shows once; the next draw gives the standing line
    return () => { stop(); host.onclick = null; if (off) off(); };
  };
  if (root.ChessMode) root.ChessMode.register({ id: 'coffeehouse', name: 'Coffeehouse', label: 'Café', desc: 'Win standing with the regulars of a chess café.', ways });
})();
