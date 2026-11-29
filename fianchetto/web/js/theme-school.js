// School special theme (anime visual-novel look), built on Classroom's logic. Registers id 'classroom' (label School, special:1) and replaces the plain Classroom screen.
// Part 1 (pure, no DOM, tested by tools/school-*-test.js): window.SchoolLogic = timetable, report card grades, class rank, friendship, clubs, festival, story gating.
// Part 2: the screen (scenes with characters from theme-school-art.js, a visual-novel dialogue box, the blackboard that holds the real tools).
// Saves: store 'classroom' (old: week, done, hw, start...) stays as it was; store 'school' (new: friends, club, weekly records, report cards, festival, story seen).
// Opponent types (web/js/opponents.js, optional): each classmate is a type (SchoolLogic.typeOf), Kit the visitor is the One-trick fox, a weekly rival's prep lesson stands in for one homework task (prepTask, s.prep), cards and notes after a game (cardInfo, afterNote).
// Everything counts from real play: ModeTools.count since the lesson started (homework), bus 'bs:roundEnd' (Board Sense scores), bus 'puzzle' (clean solves), real bot results (ctx.playBot).
(() => {
  const root = typeof window !== 'undefined' ? window : globalThis, KEY = 'school';
  const K = {
    fPlay: 2, fWin: 3, fDraw: 1, fLesson: 3, fClub: 2, fFest: 2, fLv: [0, 6, 14, 26, 42],
    fullPuzzles: 5, fullRounds: 5, fullGames: 2, volBase: 0.6,
    ratingPerWeek: 25, ratingCap: 200, grow: 0.05, growCap: 0.5, clubLv: [0, 5, 15, 30, 50], tc: '600+5', lessonsPerWeek: 5
  };
  try { if (root.BoardSense && root.BoardSense.addConfig) Object.assign(K, root.BoardSense.addConfig('school', K)); } catch (e) { }
  const CL = () => root.ClassroomLogic, MT = () => root.ModeTools || null;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  /* ---------- cast ---------- */
  // gpa = a classmate's usual grade average (0-4), used for the class rank table only. hosts = lessons this classmate hosts.
  const CAST = [
    { id: 'quill', name: 'Miss Quill', role: 'Teacher', teacher: 1, color: '#7d4f86' },
    { id: 'pip', name: 'Pip', role: 'Shy first-year', rating: 325, gpa: 1.9, type: 'forkmagnet', hosts: ['endgames'], color: '#d9a441', blurb: 'Quiet. Counts squares. Finds the quiet moves.' },
    { id: 'ada', name: 'Ada', role: 'Choir girl', rating: 550, gpa: 2.6, type: 'gambit', hosts: ['openings', 'vision'], color: '#6b63c9', blurb: 'Says chess is a song. Loves a bold gambit.' },
    { id: 'mei', name: 'Mei', role: 'Class rep', rating: 800, gpa: 3.0, type: 'endgameslipper', hosts: ['tactics'], color: '#e58c3f', blurb: 'Talks a lot. Treats puzzles as tiny mysteries.' },
    { id: 'ryo', name: 'Ryo', role: 'Rival, top of the class', rating: 1120, gpa: 3.4, type: 'viper', hosts: ['play'], color: '#4c7fc4', rival: 1, blurb: 'Proud, fast, secretly watches how you play.' },
    // a visitor (not in the class rank or the festival): the One-trick fox of the Play bots screen (Fennel) as a School kid. Visits weeks 1 and 2, and stays on the Rooftop once played.
    { id: 'kit', name: 'Kit', role: 'Visiting first-year', visitor: 1, until: 2, rating: 275, type: 'scholar', hosts: [], color: '#d9622b', blurb: 'Visiting the club. Knows exactly one trick, and is proud of it.', intro: 'Hi, I am Kit! I know one secret move. Play me, and watch your f-pawn!' }
  ];
  const castOf = id => CAST.find(c => c.id === id) || null;
  const classmates = () => CAST.filter(c => !c.teacher && !c.visitor);
  const hostOf = lessonId => classmates().find(c => c.hosts.includes(lessonId)) || null;
  const botRating = (id, week) => { const c = castOf(id); return c && c.rating ? c.rating + (c.visitor ? 0 : Math.min(K.ratingCap, Math.max(0, (week || 1) - 1) * K.ratingPerWeek)) : 0; };

  /* ---------- timetable ---------- */
  const PERIODS = [
    { id: 'gate', time: '8:20', name: 'Morning at the gate', scene: 'gate' },
    { id: 'lesson', time: '9:00', name: 'Lesson', scene: 'classroom' },
    { id: 'reading', time: '11:00', name: 'Library hour', scene: 'library' },
    { id: 'lunch', time: '12:30', name: 'Lunch on the rooftop', scene: 'rooftop' },
    { id: 'club', time: '15:30', name: 'Club time', scene: 'club' }
  ];
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  // which period it is at a clock time: before 9 gate, 9-11 lesson, 11-12:30 library, 12:30-15:30 lunch, then club. Weekend = 'weekend'. The clock only picks the sky and the greeting, never what to do next (see nextGoal).
  const periodAt = d => { const dow = d.getDay(); if (dow === 0 || dow === 6) return 'weekend'; const h = d.getHours() + d.getMinutes() / 60; return h < 9 ? 'gate' : h < 11 ? 'lesson' : h < 12.5 ? 'reading' : h < 15.5 ? 'lunch' : 'club'; };
  const timetable = d => {
    const L = CL().LESSONS, dow = d.getDay(), today = dow >= 1 && dow <= 5 ? L[dow - 1] : null;
    return {
      day: DAYS[dow], weekend: !today, today: today ? today.id : null, now: periodAt(d),
      periods: PERIODS.map(p => ({ id: p.id, time: p.time, name: p.name, scene: p.scene, lesson: p.id === 'lesson' && today ? today.id : null })),
      week: L.map((l, i) => ({ day: DAYS[i + 1], lesson: l.id, name: l.name, host: (hostOf(l.id) || {}).id || null, reading: i === L.length - 1 }))   // one lesson a day is a calm pace, not a rule; reading is due with lesson 5
    };
  };

  /* ---------- records, grades, class rank ---------- */
  const fresh = () => ({ v: 1, club: null, joined: {}, clubLv: {}, friends: {}, h2h: {}, seen: {}, main: {}, rec: {}, reports: [], fest: {}, trophies: [], closed: 0 });
  const norm = s => { const o = Object.assign(fresh(), s || {}); ['joined', 'clubLv', 'friends', 'h2h', 'seen', 'main', 'rec', 'fest'].forEach(k => { if (!o[k] || typeof o[k] !== 'object') o[k] = {}; }); if (!Array.isArray(o.reports)) o.reports = []; if (!Array.isArray(o.trophies)) o.trophies = []; return o; };
  const rec = (sch, week) => { const r = sch.rec[week] = sch.rec[week] || {}; return Object.assign(r, { puz: r.puz || 0, clean: r.clean || 0, bs: r.bs || 0, bsSum: r.bsSum || 0, lessons: r.lessons || 0, bot: Object.assign({ w: 0, d: 0, l: 0 }, r.bot) }); };
  const resOf = x => { const s = String(x == null ? '' : x).toLowerCase(); return s === 'w' || s === 'win' ? 'W' : s === 'd' || s === 'draw' ? 'D' : s === 'l' || s === 'loss' || s === 'lose' ? 'L' : null; };
  // one real event into the week's record: { k: 'puz', clean } | { k: 'bs', score 0-1 }
  const note = (sch, week, ev) => {
    const r = rec(sch, week);
    if (ev.k === 'puz') { r.puz++; if (ev.clean) r.clean++; return true; }
    if (ev.k === 'bs') { r.bs++; r.bsSum += clamp(+ev.score || 0, 0, 1); return true; }
    return false;
  };
  const letter = x => x == null ? null : x >= .9 ? 'A' : x >= .75 ? 'B' : x >= .6 ? 'C' : x >= .4 ? 'D' : 'F';
  const PTS = { A: 4, B: 3, C: 2, D: 1, F: 0 };
  const scaled = (acc, n, full) => acc * (K.volBase + (1 - K.volBase) * Math.min(1, n / full));   // few tries cap the grade
  const subjects = r => {
    const g = r.bot.w + r.bot.d + r.bot.l, hw = clamp(r.lessons / K.lessonsPerWeek, 0, 1);
    const S = [
      { id: 'tactics', name: 'Tactics', score: r.puz ? scaled(r.clean / r.puz, r.puz, K.fullPuzzles) : null, detail: r.puz ? r.clean + ' of ' + r.puz + ' puzzles solved clean' : 'no puzzles solved' },
      { id: 'vision', name: 'Board Vision', score: r.bs ? scaled(r.bsSum / r.bs, r.bs, K.fullRounds) : null, detail: r.bs ? r.bs + ' Board Sense rounds, average ' + Math.round(r.bsSum / r.bs * 100) + '%' : 'no Board Sense rounds' },
      { id: 'games', name: 'Games', score: g ? scaled((r.bot.w + r.bot.d / 2) / g, g, K.fullGames) : null, detail: g ? r.bot.w + ' won, ' + r.bot.d + ' drawn, ' + r.bot.l + ' lost' : 'no games played' },
      { id: 'homework', name: 'Homework', score: hw, detail: r.lessons + ' of ' + K.lessonsPerWeek + ' lessons handed in' }
    ];
    return S.map(s => { const gr = letter(s.score); return Object.assign(s, { grade: gr, pts: gr == null ? null : PTS[gr] }); });
  };
  const gpaOf = subs => { const t = subs.filter(s => s.pts != null); return t.length ? Math.round(t.reduce((a, s) => a + s.pts, 0) / t.length * 100) / 100 : null; };
  const gpaLetter = g => g == null ? null : letter(g / 4);
  const wobble = (id, week) => { let h = 7; String(id + ':' + week).split('').forEach(c => { h = (h * 31 + c.charCodeAt(0)) >>> 0; }); return ((h % 9) - 4) / 10; };
  // classmates' averages are fixed by id and week (no randomness), so a report card always shows the same table
  const classmateGpa = (c, week) => Math.round(clamp(c.gpa + Math.min(K.growCap, Math.max(0, week - 1) * K.grow) + wobble(c.id, week), .4, 3.9) * 100) / 100;
  const classTable = (week, gpa) => {
    const rows = classmates().map(c => ({ id: c.id, name: c.name, gpa: classmateGpa(c, week) })).concat([{ id: 'me', name: 'You', gpa: gpa == null ? 0 : gpa, me: 1 }]);
    rows.sort((a, b) => b.gpa - a.gpa || (a.me ? -1 : b.me ? 1 : 0));   // a tie puts you first
    return { rows, rank: rows.findIndex(r => r.me) + 1, of: rows.length };
  };
  const COMMENTS = { A: 'Outstanding work. This one goes on the wall.', B: 'Good, steady week. A little more and you shine.', C: 'A fair week. Pick one subject and give it extra care.', D: 'Hmm. Rough, but you are still here. That counts.', F: 'A hard week. Come back tomorrow; every master has had one.' };
  const reportCard = (sch, week) => {
    const subs = subjects(rec(sch, week)), gpa = gpaOf(subs), tb = classTable(week, gpa), lt = gpaLetter(gpa);
    return { week, gpa, letter: lt, subjects: subs, rank: tb.rank, of: tb.of, table: tb.rows, comment: lt ? COMMENTS[lt] : 'No marks yet. Play first, then ask for your card.' };
  };
  const closeWeek = (sch, week, now, late) => {
    const have = sch.reports.find(r => r.week === week); if (have) return have;
    const r = Object.assign(reportCard(sch, week), { ts: now || Date.now() }); if (late) r.late = 1;
    sch.reports.push(r); sch.reports.sort((a, b) => a.week - b.week); sch.closed = Math.max(sch.closed, week);
    if (!late && !sch.fest[week]) sch.fest[week] = { games: [], done: 0 };
    return r;
  };
  // an old save that finished weeks before this screen existed: close those weeks quietly (no festival), the last one is kept open
  const catchUp = (sch, clWeek, now) => { let n = 0; for (let w = sch.closed + 1; w < clWeek; w++) { const r = rec(sch, w); if (!r.lessons) r.lessons = K.lessonsPerWeek; closeWeek(sch, w, now, w < clWeek - 1); n++; } return n; };

  /* ---------- friendship ---------- */
  const levelOf = (pts, table) => { let lv = 1; (table || K.fLv).forEach((t, i) => { if (pts >= t) lv = i + 1; }); return lv; };
  const friendInfo = (sch, id) => {
    const pts = sch.friends[id] || 0, lv = levelOf(pts), nx = K.fLv[lv];
    return { id, pts, lv, max: nx == null, next: nx == null ? null : nx, into: pts - K.fLv[lv - 1], span: nx == null ? 1 : nx - K.fLv[lv - 1] };
  };
  const addFriend = (sch, id, n) => {
    const c = castOf(id); if (!c || c.teacher || !(n > 0)) return { gain: 0, up: false, lv: 1 };
    const b = levelOf(sch.friends[id] || 0); sch.friends[id] = (sch.friends[id] || 0) + n; const a = levelOf(sch.friends[id]);
    return { gain: n, up: a > b, lv: a };
  };
  const LV_NAMES = ['Classmate', 'Friend', 'Good friend', 'Close friend', 'Best friend'];
  // a finished bot game vs a classmate: counts for the week's games grade, head to head and friendship
  const botResult = (sch, week, oppId, res) => {
    const r = resOf(res); if (!r || !castOf(oppId)) return null;
    const k = r.toLowerCase(); rec(sch, week).bot[k]++; const h = sch.h2h[oppId] = Object.assign({ w: 0, d: 0, l: 0 }, sch.h2h[oppId]); h[k]++;
    return addFriend(sch, oppId, K.fPlay + (r === 'W' ? K.fWin : r === 'D' ? K.fDraw : 0));
  };

  /* ---------- story scenes (visual novel) ---------- */
  // line = [speaker ('narr' = narration), expression, text, pose?]
  const SC = (id, who, lv, week, bg, title, lines) => ({ id, who, lv, week, bg, title, lines });
  const SCENES = [
    SC('pip1', 'pip', 2, 1, 'club', 'Pip asks to sit', [['pip', 'neutral', 'Um. May I sit by you? It is less scary when someone strong plays next to me.'], ['narr', '', 'Pip puts a tiny wooden clock on the desk and checks it twice.'], ['pip', 'happy', 'My brother says I think too slowly. But slow is how I find the quiet moves.'], ['pip', 'thinking', 'Do you count the squares before you move? I do. Is that silly?', 'think']]),
    SC('pip2', 'pip', 3, 2, 'rooftop', 'Two sandwiches', [['pip', 'surprised', 'Oh! I made two sandwiches by mistake. Please take one.'], ['pip', 'happy', 'At home I only dared to play with the lights off. Here the sky is big, and it is okay.'], ['pip', 'thinking', 'Last night I closed my eyes and walked a knight all over the board. I lost it on move nine.'], ['pip', 'happy', 'Nine moves! A month ago it was two.', 'cheer']]),
    SC('pip3', 'pip', 4, 3, 'library', 'The notebook', [['pip', 'neutral', 'Every game I lose goes in this notebook. I draw the board and write what I felt.'], ['pip', 'sad', 'Mostly I felt scared. Page one is just the word "scared", nine times.'], ['pip', 'happy', 'But look at the last pages. Here I wrote "this is fun". Twice.'], ['narr', '', 'You read the notebook slowly. It is the bravest thing in the room.']]),
    SC('pip4', 'pip', 5, 5, 'club', 'A wooden pawn', [['pip', 'happy', 'I told my mum I am on the school chess team. She cried a little. A good cry.'], ['pip', 'neutral', 'I carved this for you. It is a pawn. It looks like a ghost, but it is a pawn.', 'hold'], ['pip', 'happy', 'Pawns walk the longest road. And if they keep going, they can become anything.', 'cheer'], ['narr', '', 'You put the little wooden pawn in your pocket. It is warm.']]),
    SC('ada1', 'ada', 2, 1, 'classroom', 'The choir girl', [['ada', 'neutral', 'You are the new one who keeps winning, yes? I am Ada. I sing in the choir.'], ['ada', 'thinking', 'I think chess is like a song. Every piece is a note, and the opening is the first line.', 'think'], ['ada', 'happy', 'Will you teach me the first line? I promise to practise.'], ['narr', '', 'Ada hums a few soft notes and taps the rhythm on the desk.']]),
    SC('ada2', 'ada', 3, 2, 'library', 'Gambits and songs', [['ada', 'happy', 'I found a gambit I love. You give a pawn away on purpose, and then everything opens up.'], ['ada', 'thinking', 'It is like starting a song on the highest note. Scary, but everybody listens.'], ['ada', 'neutral', 'Miss Quill says a gambit is a promise: give something now, get more later.'], ['ada', 'sad', 'I do not always keep my promises. But I am learning to.']]),
    SC('ada3', 'ada', 4, 3, 'rooftop', 'The recital', [['ada', 'sad', 'I have a solo at the recital next month. My hands shake just thinking about it.'], ['ada', 'thinking', 'When you play a hard game, how do you stop being afraid?'], ['narr', '', 'You tell her what helps: breathe, look at the board, and play only the next move.'], ['ada', 'happy', 'Only the next move. I can sing only the next note. Thank you.']]),
    SC('ada4', 'ada', 5, 6, 'festival', 'A song for the club', [['ada', 'happy', 'The whole school is here for the festival. I am going to sing, and my hands are steady.', 'cheer'], ['ada', 'neutral', 'This song is for the club. The first line is for you: you taught me to open bravely.'], ['narr', '', 'Ada sings. The festival grows quiet. Even the rival grins a little.'], ['ada', 'happy', 'Now go and win your game. I will be listening.']]),
    SC('mei1', 'mei', 2, 1, 'classroom', 'The class list', [['mei', 'happy', 'Hi, hi! I am Mei, the class rep. I keep the lists. And you hand in homework early. I noticed!', 'wave'], ['mei', 'neutral', 'Quick tip: tactics homework goes faster if you do the puzzles first, then the smart rounds.'], ['mei', 'surprised', 'Oh no, I talk too much. Everyone says so. Do you mind?'], ['mei', 'happy', 'Good. Then I will talk even more.']]),
    SC('mei2', 'mei', 3, 2, 'club', 'Tiny mysteries', [['mei', 'happy', 'Puzzles are tiny mysteries. Someone left a clue on the board, and you are the detective.'], ['mei', 'thinking', 'Check, capture, threat. I ask them in that order, every time.', 'think'], ['mei', 'surprised', 'Wait. Did you also look for the quiet move first? We are the same kind of weird!'], ['narr', '', 'Mei pins a puzzle on the club noticeboard and draws a star next to it.']]),
    SC('mei3', 'mei', 4, 4, 'library', 'Mei is afraid', [['mei', 'sad', 'Can I tell you something? I hate endgames. A few pieces and nowhere to hide.'], ['mei', 'neutral', 'In the middlegame I can bluff. In the ending the board tells the truth.'], ['narr', '', 'You show her a simple king and pawn ending, slowly. She watches every move.'], ['mei', 'happy', 'Oh. It is just a small puzzle with a big sign on it. I can do small puzzles!', 'cheer']]),
    SC('mei4', 'mei', 5, 6, 'festival', 'The lucky charm', [['mei', 'happy', 'Festival day! I made you something. Close your eyes. Hold out your hand.', 'cheer'], ['mei', 'neutral', 'It is a little knight on a string. Knights jump over trouble. That is the whole point.'], ['mei', 'happy', 'Keep it in your pocket. And if you lose, I will buy you melon bread.'], ['narr', '', 'The small knight is stitched in orange thread, just like her hair.']]),
    SC('ryo1', 'ryo', 2, 1, 'rooftop', 'Top of the class', [['ryo', 'smug', 'So you are the new club kid. Do not get comfortable. I am top of the class.'], ['ryo', 'neutral', 'I do not lose to people who just joined. It is not personal. It is a rule.'], ['ryo', 'smug', 'Play me on the roof at lunch. I will go easy. Maybe.'], ['narr', '', 'He walks away without looking back, hands in his pockets.']]),
    SC('ryo2', 'ryo', 3, 2, 'classroom', 'Your third move', [['ryo', 'thinking', 'I looked at your last game. Your third move was sloppy.', 'think'], ['ryo', 'neutral', '...But the fifth was good. Annoyingly good.'], ['ryo', 'smug', 'Do not tell anyone I said that. I will deny it.'], ['narr', '', 'Ryo is gone before you can answer. The corner of his mouth was lifting, though.']]),
    SC('ryo3', 'ryo', 4, 4, 'library', 'Late practice', [['ryo', 'neutral', 'Do not make a big deal of it. I stay late in the library and replay my lost games.'], ['ryo', 'sad', 'Miss Quill says I play too fast. That I do not listen to the board.'], ['ryo', 'neutral', 'You listen. I watched. That is what bugs me.'], ['ryo', 'smug', 'Teach me, and I will beat you with it later. Fair?']]),
    SC('ryo4', 'ryo', 5, 6, 'festival', 'Rivals', [['ryo', 'smug', 'Festival day. I am not here to lose. Not to anyone. Not even to you.'], ['ryo', 'happy', 'But if someone must beat me, I would like it to be someone who actually pays attention.'], ['ryo', 'neutral', 'Next term I come for the top seat. Do not slow down.'], ['narr', '', 'He holds out a hand. You shake it. It is warm, and it is steady.']])
  ];
  // the main story: one gate scene per week of the six (after that, term two scenes); the weekly story lines of Classroom play as narration
  const MAIN = [
    { cast: ['quill'], lines: [['quill', 'happy', 'Today the chess club has one member. Let us see how many it has by the end of the week.', 'wave']] },
    { cast: ['quill', 'pip'], lines: [['pip', 'neutral', '...I saw you play yesterday. Can I watch? I will not make a sound.'], ['quill', 'happy', 'Pip has stood by that gate for three days. Be kind to him.', 'wave']] },
    { cast: ['quill', 'mei'], lines: [['mei', 'surprised', 'The school bell is ringing wrong again! Seven rings at nine o\'clock!', 'cheer'], ['quill', 'thinking', 'It should ring eight times. Odd. I wonder what is up in the bell tower.', 'think']] },
    { cast: ['quill', 'ada'], lines: [['ada', 'neutral', 'There is a trophy case in the hidden room. Only one cup is left in it.'], ['quill', 'happy', 'The cup for "the quiet attacker". Pip read the plate twice.']] },
    { cast: ['quill', 'ryo'], lines: [['ryo', 'smug', 'A rival school sent a letter. Good. I will show everyone how it is done.'], ['quill', 'neutral', 'You play on the team only if you earn it, Ryo. Same rule for everyone.', 'point']] },
    { cast: ['quill', 'pip', 'mei'], lines: [['quill', 'happy', 'Match week. Breathe, everyone. In, and out.', 'cheer'], ['pip', 'sad', 'My hands are cold.'], ['mei', 'happy', 'Mine too! Let us be cold together.', 'wave']] }
  ];
  const TERM2 = [
    { cast: ['quill', 'ryo'], lines: [['quill', 'happy', 'A new term, a new board. The club has more members than chairs now.', 'wave'], ['ryo', 'smug', 'I am keeping the top seat. Just so you know.']] },
    { cast: ['quill', 'ada', 'pip'], lines: [['ada', 'happy', 'Pip and I made a practice schedule! It has colours!'], ['pip', 'happy', 'Mine has a drawing of a knight. He is called Sir Fork.'], ['quill', 'happy', 'Good. A club grows when its members help each other.']] },
    { cast: ['quill', 'mei'], lines: [['mei', 'happy', 'Posters are up! The other schools will hear about us.', 'cheer'], ['quill', 'neutral', 'Fame is nice. Homework is nicer. Off to class, all of you.', 'point']] }
  ];
  const mainScene = week => week <= MAIN.length ? Object.assign({ id: 'main' + week, bg: 'gate' }, MAIN[week - 1]) : Object.assign({ id: 'main' + week, bg: 'gate' }, TERM2[(week - MAIN.length - 1) % TERM2.length]);
  const sceneById = id => SCENES.find(s => s.id === id) || null;
  // locked until the friendship level AND the story week are reached; 'new' = unlocked and unread
  const sceneStatus = (sch, week, sc) => { if (friendInfo(sch, sc.who).lv < sc.lv || week < (sc.week || 1)) return 'locked'; return sch.seen[sc.id] ? 'seen' : 'new'; };
  // the lock text always says how to open it (ThemeKit.lockText); '' when open. Only the missing part is named.
  const lockT = (name, how) => root.ThemeKit && root.ThemeKit.lockText ? root.ThemeKit.lockText(name, how) : name + ' is locked. To open it: ' + how + '.';
  const sceneLock = (sch, week, sc) => { const f = friendInfo(sch, sc.who), n = castOf(sc.who).name, w = []; if (f.lv < sc.lv) w.push('get to ' + LV_NAMES[sc.lv - 1] + ' level with ' + n + ' (play ' + n + ' on the Rooftop, or hand in a lesson ' + n + ' hosts)'); if (week < (sc.week || 1)) w.push('reach week ' + sc.week + ' (a week ends when you hand in lesson 5)'); return w.length ? lockT(sc.title, w.join(', and ')) : ''; };
  const scenesOf = (sch, week, who) => SCENES.filter(s => !who || s.who === who).map(s => ({ scene: s, status: sceneStatus(sch, week, s) }));
  const newScenes = (sch, week) => SCENES.filter(s => sceneStatus(sch, week, s) === 'new');
  const markSeen = (sch, id) => { if (sceneById(id)) sch.seen[id] = 1; };

  /* ---------- clubs ---------- */
  const CLUBS = [
    { id: 'tactics', name: 'Tactics Club', icon: '🧩', tools: ['puzzles', 'smart', 'rush'], leader: 'mei', desc: 'Puzzles, Smart puzzles and Puzzle rush.' },
    { id: 'vision', name: 'Board Sense Club', icon: '👁️', tools: ['boardsense', 'challenges'], leader: 'ada', desc: 'Board Sense games and challenges.' },
    { id: 'study', name: 'Study Circle', icon: '📖', tools: ['openings', 'endgames', 'courses', 'books'], leader: 'pip', desc: 'Openings, endgames, courses and books.' },
    { id: 'match', name: 'Match Club', icon: '♞', tools: ['bots', 'online', 'review'], leader: 'ryo', desc: 'Bot games, online games and game review.' }
  ];
  const CLUB_RANKS = ['Trainee', 'Member', 'Regular', 'Ace', 'Captain'];
  const clubOf = id => CLUBS.find(c => c.id === id) || null;
  const joinClub = (sch, id, now) => { if (!clubOf(id)) return false; if (!sch.joined[id]) sch.joined[id] = now || Date.now(); sch.club = id; return true; };
  // club points = real uses of the club's tools since you joined (ModeTools.count)
  const clubInfo = (sch, mt) => {
    const c = clubOf(sch.club); if (!c) return null; const since = sch.joined[c.id] || 0, m = mt || MT();
    const pts = m ? c.tools.reduce((a, t) => a + m.count(t, since), 0) : 0, lv = levelOf(pts, K.clubLv), nx = K.clubLv[lv];
    return { club: c, pts, lv, rank: CLUB_RANKS[lv - 1], next: nx == null ? null : nx, into: pts - K.clubLv[lv - 1], span: nx == null ? 1 : nx - K.clubLv[lv - 1], max: nx == null };
  };
  // a new club level gives the club leader friendship points (once per level)
  const clubSync = (sch, mt) => { const i = clubInfo(sch, mt); if (!i) return null; const old = sch.clubLv[i.club.id] || 1; if (i.lv > old) { sch.clubLv[i.club.id] = i.lv; const f = addFriend(sch, i.club.leader, K.fClub * (i.lv - old)); return { info: i, friend: f, up: true }; } if (!sch.clubLv[i.club.id]) sch.clubLv[i.club.id] = i.lv; return { info: i, up: false }; };

  /* ---------- hand in homework (Classroom's logic) and the festival ---------- */
  const handIn = (cl, sch, now) => {
    const d = now || new Date(), week = cl.week, l = CL().current(cl, d);
    if (!l || !CL().finish(cl, d)) return null;
    const host = hostOf(l.id), f = host ? addFriend(sch, host.id, K.fLesson) : null; rec(sch, week).lessons++;
    const rolled = cl.week > week, report = rolled ? closeWeek(sch, week, d.getTime()) : null;
    return { lesson: l, host, friend: f, rolled, report, week };
  };
  const festivalQueue = sch => Object.keys(sch.fest).map(Number).filter(n => !sch.fest[n].done).sort((a, b) => a - b);   // festivals waiting, oldest first
  const festivalWeek = sch => { const w = festivalQueue(sch); return w.length ? w[0] : null; };
  const TIERS = ['ribbon', 'bronze', 'silver', 'gold'];
  const festivalPoints = f => f.games.reduce((a, g) => a + (g.res === 'W' ? 1 : g.res === 'D' ? .5 : 0), 0);
  const festivalTier = pts => pts >= 3 ? 'gold' : pts >= 2 ? 'silver' : pts >= 1 ? 'bronze' : 'ribbon';
  const festivalEnd = (sch, week) => { const f = sch.fest[week]; if (!f || f.done) return null; f.done = 1; const pts = festivalPoints(f), t = festivalTier(pts); f.tier = t; f.pts = pts; sch.trophies.push({ week, tier: t, pts }); return { tier: t, pts }; };
  // one game against each classmate; the fourth game ends the festival
  const festivalGame = (sch, week, oppId, res) => {
    const f = sch.fest[week], r = resOf(res); if (!f || f.done || !r || !classmates().some(m => m.id === oppId) || f.games.some(g => g.opp === oppId)) return null;
    f.games.push({ opp: oppId, res: r }); const fr = botResult(sch, week, oppId, r); if (fr && K.fFest) addFriend(sch, oppId, K.fFest);
    const end = f.games.length >= classmates().length ? festivalEnd(sch, week) : null; return { friend: fr, end };
  };

  // The player's real next goal. It follows the homework (then the festival right after a week ends), never the clock. here = the scene the player is on:
  // when the goal's place is that scene, in = true and the text names the exact step to do there (so a screen never offers itself).
  // { kind: 'task'|'handin'|'festival'|'play', scene, in, what, where, why, lesson?, task?, week?, opp? }. Texts: plain, short; why = the reward or the reason.
  const nextGoal = (cl, sch, d, here) => {
    const C = CL(), cur = C.current(cl, d), fw = festivalWeek(sch), fresher = !Object.keys(cl.done || {}).length;
    const mk = (kind, scene, o) => Object.assign({ kind, scene, in: here === scene }, o);
    if (fw != null && (fresher || !cur || here === 'festival')) {   // the week just ended: its festival is the reward to collect first; later in the week it waits on the Gate
      const nx = classmates().find(m => !sch.fest[fw].games.some(g => g.opp === m.id)), inn = here === 'festival';
      return mk('festival', 'festival', { week: fw, opp: nx || null, what: inn && nx ? 'Play ' + nx.name : 'Play the festival of week ' + fw, where: inn ? 'Press Play beside a name' : 'Festival', why: 'A trophy for your shelf, and friendship with each classmate you play' });
    }
    if (cur) {
      const n = C.lessonNo(cl), tot = C.LESSONS.length, host = hostOf(cur.id), inn = here === 'classroom', due = C.dueTasks(cur, cl), dn = due.filter(t => C.taskDone(cl, d, t)).length;
      if (C.hwDone(cl, d)) return mk('handin', 'classroom', { lesson: cur, what: 'Hand in your ' + cur.name + ' homework', where: inn ? 'Press "Hand in homework" on the blackboard' : 'Classroom', why: n >= tot ? 'It is lesson ' + n + ' of ' + tot + ': your report card is written and the festival opens' : 'Lesson ' + n + ' of ' + tot + ' counts' + (host ? ', and +' + K.fLesson + ' friendship with ' + host.name : '') });
      const tk = C.nextTask(cl, d);
      return mk('task', 'classroom', { lesson: cur, task: tk, what: inn && tk ? tk.text : 'Do your ' + cur.name + ' homework (' + dn + ' of ' + due.length + ' done)', where: inn ? 'Press Go beside it on the blackboard' : 'Classroom', why: (tk && tk.why ? tk.why + '. ' : '') + 'Lesson ' + n + ' of ' + tot + '. Hand in all ' + tot + ' for your report card and the festival' });
    }
    return mk('play', 'rooftop', { what: 'Play a classmate', where: 'Rooftop', why: 'It counts for your Games grade and your friendship' });
  };

  /* ---------- opponent types (web/js/opponents.js, window.Opponents): each classmate is a type; a weekly rival; the rival's prep lesson is part of the homework; a note after each game.
     Nothing here needs the types: without Opponents there is no type, no prep, no card line, no note and no visitor. ---------- */
  const OPP = () => root.Opponents && root.Opponents.get && root.Opponents.after ? root.Opponents : null;
  const typeOf = id => { const c = castOf(id), O = OPP(); return c && c.type && O ? O.get(c.type) : null; };
  const openable = r => r.kind !== 'start' || !!root.StartLessons;   // a Start here lesson needs StartLessons, else the next lesson in the list
  const played = (sch, id) => { const h = sch.h2h[id]; return !!h && h.w + h.d + h.l > 0; };
  const met = (sch, id) => { const O = OPP(); return played(sch, id) || !!(O && O.seen && O.seen('school:' + id)); };   // met = the weak spot is no longer a secret
  const metMark = id => { const O = OPP(); if (O && O.markSeen) O.markSeen('school:' + id); };
  const visitorsHere = (sch, week) => CAST.filter(c => c.visitor && typeOf(c.id) && (week <= c.until || played(sch, c.id)));
  const RIVALS = ['pip', 'ada', 'mei', 'ryo'];   // the weekly rival: week 1 the visitor, then these round and round, easiest first
  const rivalOf = week => { const w = Math.floor(+week) || 1; return castOf(w <= 1 ? 'kit' : RIVALS[(w - 2) % RIVALS.length]); };
  const favOpening = t => { let top = null; if (t) t.book.w.concat(t.book.b).forEach(l => { if (!top || l.w > top.w) top = l; }); return top ? top.name.replace(/\s*\([^)]*\)\s*$/, '') : ''; };   // the heaviest book line, without "(as White)"
  const LESSON_OF = { op: 'openings', queen: 'openings', greed: 'openings', copy: 'openings', hang: 'tactics', geo: 'tactics', backrank: 'tactics', attack: 'tactics', end: 'endgames', trade: 'endgames' };   // where a type slips -> the School lesson that covers it (the rest: Board vision)
  const lessonOf = t => { if (!t) return null; const id = LESSON_OF[t.weak] || 'vision', ls = CL().LESSONS, i = ls.findIndex(l => l.id === id); return i < 0 ? null : { id, n: i + 1, name: ls[i].name }; };
  const PLACE = { course: ['openings', 'o3'], opening: ['openings', 'o1'], endgame: ['endgames', 'e1'] };   // the homework task a rival's lesson stands in for (same tool, same count)
  // this week's prep homework: the first time round the rival's prep lesson, the second time round the lesson on how to beat the type. null without a type or a lesson that homework can count.
  const prepTask = week => {
    const c = rivalOf(week), t = c && typeOf(c.id); if (!t) return null;
    const w = Math.floor(+week) || 1, round = w <= 1 ? 0 : Math.floor((w - 2) / RIVALS.length), L = t.lessons, r = (round % 2 ? L.beat.concat(L.prep) : L.prep.concat(L.beat)).find(x => PLACE[x.kind]); if (!r) return null;
    const course = r.kind === 'course', nm = c.name;
    return { week: w, rival: c.id, lesson: PLACE[r.kind][0], task: PLACE[r.kind][1], ref: r, text: 'Prep for ' + nm + ': ' + (course ? 'finish the lesson "' + r.label + '"' : 'study the ' + r.label + ' in ' + (r.kind === 'opening' ? 'Openings' : 'Endgames')), why: nm + " is this week's rival: " + (course ? 'do the lesson "' + r.label + '"' : 'learn the ' + r.label) };
  };
  const prepSync = cl => { cl.prep = prepTask(cl.week); return cl.prep; };   // into the classroom save; ClassroomLogic.tasksOf swaps the task
  // what a Rooftop or Festival card says: the opening at once, the weak spot (and a lock that says how to open it) after the first game, the lesson to open
  const cardInfo = (sch, id, week) => {
    const c = castOf(id), t = typeOf(id), O = OPP(); if (!c || !t) return null;
    const seen = met(sch, id), L = t.lessons, ref = (t.trick || !seen ? L.prep.concat(L.beat) : L.beat.concat(L.prep)).filter(openable)[0] || null;
    return { id, type: t.id, label: t.label, opening: favOpening(t), seen, rival: rivalOf(week).id === id, weak: seen ? O.fill(t.weakText, c.name) : '', weakLock: seen ? '' : lockT('Weak spot', 'play ' + c.name + ' once'), learn: ref ? { ref, text: seen ? 'Study the lesson' : 'Learn it first' } : null, lesson: lessonOf(t) };
  };
  // Miss Quill's note after a game (a win or draw names the lesson; a loss never does, see below), built from Opponents.after: the scouting report, then the lesson (a trick type: the lesson that stops the trick; else the School lesson that covers the weak spot)
  const afterNote = (id, res, first) => {
    const O = OPP(), t = typeOf(id), r = resOf(res); if (!t || !r) return null;
    const a = O.after(t, { result: { W: 'win', D: 'draw', L: 'loss' }[r], firstGame: !!first, name: castOf(id).name }), ls = lessonOf(t), trick = t.trick ? t.lessons.defend.concat(t.lessons.prep).filter(openable)[0] : null;
    const head = (r === 'W' ? 'Well played.' : r === 'D' ? 'A fair result.' : 'Do not worry.') + (a.reveal ? ' Scouting report: ' : ' ') + a.report;
    const nm = castOf(id).name;   // after a loss no lesson is pushed: only a quiet pointer to the card, where the lesson is optional
    return { text: head + (r === 'L' ? ' The lesson is on ' + nm + "'s card, if you want it." : trick ? ' Learn "' + trick.label + '" and the trick never works on you.' : ls ? ' Lesson ' + ls.n + ', ' + ls.name + ', covers that.' : ''), report: a.report, reveal: a.reveal, lessons: a.lessons, lesson: trick || a.lessons[0] || null, school: ls };
  };

  root.SchoolLogic = { typeOf, visitorsHere, rivalOf, RIVALS, favOpening, lessonOf, prepTask, prepSync, cardInfo, afterNote, met, metMark, nextGoal, festivalQueue, K, CAST, castOf, classmates, hostOf, botRating, PERIODS, periodAt, timetable, fresh, norm, rec, note, resOf, letter, PTS, subjects, gpaOf, gpaLetter, classmateGpa, classTable, reportCard, closeWeek, catchUp,
    levelOf, friendInfo, addFriend, botResult, LV_NAMES, SCENES, MAIN, TERM2, mainScene, sceneById, sceneStatus, sceneLock, scenesOf, newScenes, markSeen, CLUBS, CLUB_RANKS, clubOf, joinClub, clubInfo, clubSync,
    handIn, festivalWeek, festivalGame, festivalEnd, festivalPoints, festivalTier, TIERS, KEY };
  /* ====================== Part 2: the screen ====================== */
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const A = () => root.ChessApp, ART = () => root.SchoolArt;
  const HAND = '"Segoe Print","Bradley Hand","Chalkboard SE","Comic Sans MS",cursive';
  // every rule is scoped under html[data-mode=classroom]; @media is scoped inside, @keyframes kept as is
  const scope = css => {
    let out = '', i = 0; const n = css.length;
    while (i < n) {
      const o = css.indexOf('{', i); if (o < 0) break; const head = css.slice(i, o).trim(); let d = 1, j = o + 1;
      while (j < n && d) { if (css[j] === '{') d++; else if (css[j] === '}') d--; j++; }
      const body = css.slice(o + 1, j - 1);
      if (/^@media/.test(head)) out += head + '{' + scope(body) + '}'; else if (/^@/.test(head)) out += head + '{' + body + '}';
      else out += head.split(',').map(s => { s = s.trim(); return /^html/.test(s) ? s : 'html[data-mode=classroom] ' + s; }).join(',') + '{' + body + '}';
      i = j;
    }
    return out;
  };
  const CSS = `
html[data-mode=classroom]{--fab-bg:#e8588a;--fab-fg:#fff;--fab-bd:#4a3340;--fab-radius:50%}
html[data-mode=classroom] #mf-root{--bg:#fdf3ec;--panel:#fffaf3;--panel2:#fdeedd;--line:#e2c7ae;--text:#3b2f3a;--mute:#8a7280;--acc:#e8588a;--onacc:#fff;--sqL:#f1ead2;--sqD:#5f8a74;color:var(--text)}
body{background:#fdf3ec;font-family:"Hiragino Maru Gothic ProN","Hiragino Sans","Yu Gothic UI","Meiryo","Arial Rounded MT Bold","Nunito","Quicksand","Segoe UI",system-ui,sans-serif}
.sch{--ink:#4a3340;--paper:#fffaf3;--paper2:#fdeedd;--rose:#e8588a;--sakura:#ffd1df;--navy:#2f4a86;--teal:#4fb6b0;--gold:#f2b84b;--chalk:#f4f1e6;--slate:#2f5d50;--hand:${HAND};
--bg:#fdf3ec;--panel:#fffaf3;--panel2:#fdeedd;--line:#e2c7ae;--text:#3b2f3a;--mute:#8a7280;--acc:#e8588a;--acc2:#4fb6b0;--user:#fbe0e8;--ok:#2f9e78;--bad:#d9455f;--warn:#e69a2e;
font-family:"Hiragino Maru Gothic ProN","Hiragino Sans","Yu Gothic UI","Meiryo","Arial Rounded MT Bold","Nunito","Quicksand","Segoe UI",system-ui,sans-serif;color:var(--text);
background:linear-gradient(180deg,#ffe3ee 0,#fff1e6 240px,#fdf3ec 100%);width:100%;height:100%;display:flex;flex-direction:column;overflow:hidden;font-size:15px;line-height:1.5;position:relative;z-index:1}
.sch *{box-sizing:border-box}.sch button{font:inherit;cursor:pointer;color:inherit}
.sch-hud{display:flex;align-items:center;gap:12px;padding:8px 14px;background:linear-gradient(90deg,var(--sakura),#fff0f5 60%,var(--paper));border-bottom:3px solid var(--ink);flex-wrap:wrap;flex:0 0 auto}
.sch-brand{display:flex;align-items:center;gap:10px}.sch-crest{width:38px;height:38px;filter:drop-shadow(0 2px 0 var(--ink))}
.sch-brand b{display:block;font-size:17px;letter-spacing:.3px;color:var(--navy);line-height:1.15}.sch-brand small{color:var(--mute);font-size:12.5px}
.sch-chips{display:flex;gap:6px;flex-wrap:wrap;margin-left:auto}
.sch button.sch-leave{cursor:pointer;color:var(--navy);font-size:12.5px}.sch-leave:hover{background:var(--sakura)}
.sch-chip{background:#fff;border:2px solid var(--ink);border-radius:999px;padding:1px 10px;font-size:12.5px;box-shadow:0 2px 0 var(--ink);white-space:nowrap}
.sch-nav{display:flex;flex-wrap:wrap;gap:7px;padding:9px 12px 10px;background:var(--paper2);border-bottom:2px solid #e2c7ae;scrollbar-width:none;flex:0 0 auto}
.sch-nav::-webkit-scrollbar{display:none}
.sch-nav button{position:relative;flex:0 0 auto;display:flex;align-items:center;gap:6px;border:2px solid var(--ink);background:#fff;border-radius:12px;padding:4px 11px;box-shadow:0 3px 0 var(--ink);font-size:13.5px}
.sch-nav button.on{background:var(--rose);color:#fff;transform:translateY(2px);box-shadow:0 1px 0 var(--ink)}
.sch-nav button b{font-weight:400}.sch-nav button i{position:absolute;top:-6px;right:-5px;width:13px;height:13px;border-radius:50%;background:var(--gold);border:2px solid var(--ink)}
.sch-nav .sep{flex:0 0 2px;background:#d9b99c;margin:2px 4px}
.sch-main{flex:1;min-height:0;overflow:auto;position:relative;padding-bottom:56px}
.sch-scene{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:14px;padding:12px 14px 22px;max-width:1380px;margin:0 auto;align-items:start}
.sch-left{position:relative;width:min(100%,calc((100vh - 205px) * 1.778));min-width:0;justify-self:center}
.sch-stage{position:relative;aspect-ratio:16/9;width:100%;border:3px solid var(--ink);border-radius:18px;overflow:hidden;box-shadow:0 5px 0 var(--ink);background:#cfeaff}
.sch-bg{position:absolute;inset:0;width:100%;height:100%;display:block}
.sch-petals{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:3}
.sch-petals i{position:absolute;top:-20px;width:var(--sz);height:calc(var(--sz) * .75);background:#ffc2d6;border-radius:70% 0 70% 0;opacity:.85;animation:schfall linear infinite}
@keyframes schfall{0%{transform:translate(0,-10px) rotate(0)}50%{transform:translate(var(--sw),200px) rotate(180deg)}100%{transform:translate(calc(var(--sw) * -1),420px) rotate(360deg);opacity:0}}
@keyframes schbob{50%{transform:translateY(4px)}}
@keyframes schpop{0%{transform:scale(.6);opacity:0}100%{transform:scale(1);opacity:1}}
@media(prefers-reduced-motion:reduce){.sch-c svg,.sch-c .blink,.sch-stage.typing .sch-c.talk .mouth{animation:none}.sch-petals i{animation:none;display:none}.sch-more{animation:none}}
.sch-cast{position:absolute;inset:0;pointer-events:none;z-index:2}
.sch-c{position:absolute;bottom:-3%;height:92%;aspect-ratio:240/420;transition:transform .25s,filter .25s;filter:drop-shadow(0 6px 0 rgba(74,51,64,.16))}
.sch-c svg{width:100%;height:100%;display:block;overflow:visible}.sch-c.flip svg{transform:scaleX(-1)}
.sch-c svg{animation:schidle 4.2s ease-in-out infinite}.sch-c:nth-child(2n) svg{animation-delay:-2s}@keyframes schidle{50%{translate:0 -1.4%}}@keyframes schblink{0%,94%,100%{transform:scaleY(1)}97%{transform:scaleY(.08)}}@keyframes schtalk{50%{transform:scaleY(.55)}}
.sch-c .blink,.sch-c .mouth{transform-box:fill-box;transform-origin:50% 50%}.sch-c .blink{animation:schblink 5.5s infinite}.sch-c:nth-child(2n) .blink{animation-delay:-2.7s}.sch-stage.typing .sch-c.talk .mouth{animation:schtalk .26s infinite}
.sch-stage::after{content:"";position:absolute;inset:0;pointer-events:none;z-index:1;background:var(--tint,transparent)}
.sch[data-sky=night]{--tint:rgba(30,30,100,.26)}.sch[data-sky=evening]{--tint:rgba(255,130,90,.13)}.sch[data-sky=afternoon]{--tint:rgba(255,200,120,.1)}.sch[data-sky=morning]{--tint:rgba(255,240,200,.08)}.sch-c.dim{filter:brightness(.84) saturate(.8)}.sch-c.talk{transform:translateY(-7px)}
.sch-cast.n3 .sch-c,.sch-cast.n4 .sch-c{height:80%}.sch-cast.n5 .sch-c{height:66%}.sch-cast.cr .sch-c{height:80%}
.sch-bubble{position:absolute;left:50%;bottom:101%;transform:translateX(-50%);background:#fff;border:3px solid var(--ink);border-radius:16px;padding:3px 12px;font-size:13px;white-space:nowrap;box-shadow:0 3px 0 var(--ink);animation:schpop .2s;z-index:6;max-width:240px;white-space:normal;width:max-content}
.sch-bubble::after{content:"";position:absolute;left:50%;bottom:-9px;width:12px;height:12px;background:#fff;border-right:3px solid var(--ink);border-bottom:3px solid var(--ink);transform:translateX(-50%) rotate(45deg)}
.sch-vn{position:absolute;left:3%;right:3%;bottom:3.5%;min-height:21%;background:rgba(255,250,243,.95);border:3px solid var(--ink);border-radius:16px;padding:16px 18px 12px;box-shadow:0 4px 0 var(--ink),0 0 0 6px rgba(255,209,223,.75);cursor:pointer;z-index:6}
.sch-name{position:absolute;top:-17px;left:18px;background:var(--rose);color:#fff;font-weight:700;padding:1px 16px;border:3px solid var(--ink);border-radius:999px;font-size:14px;box-shadow:0 3px 0 var(--ink)}
.sch-name:empty{display:none}
.sch-text{font-size:clamp(13.5px,1.5vw,18px);line-height:1.5;min-height:2.9em}
.sch-vn.narr .sch-text{font-style:italic;color:#6b5560}
.sch-more{position:absolute;right:16px;bottom:6px;color:var(--rose);animation:schbob 1s infinite;font-style:normal}
.sch-ctl{position:absolute;right:14px;top:-15px;display:flex;gap:6px}.sch-ctl button{font-size:12px;background:#fff;border:2px solid var(--ink);border-radius:999px;padding:0 10px}.sch-ctl .on{background:var(--gold)}
.sch-ask{font-weight:700;color:var(--navy);margin-bottom:6px}
.sch-opts{display:flex;gap:8px;flex-wrap:wrap}
.sch-opt{background:#fff;border:2px solid var(--ink);border-radius:12px;padding:4px 14px;box-shadow:0 3px 0 var(--ink);display:flex;gap:6px;align-items:center}
.sch-opt:hover{background:var(--sakura)}.sch-opt em{background:var(--gold);border:2px solid var(--ink);border-radius:999px;font-style:normal;font-size:11px;padding:0 6px}
.sch-board{position:absolute;left:21.25%;top:11.5%;width:57.5%;height:50.4%;color:var(--chalk);padding:1.6% 2.2%;overflow:auto;font-family:var(--hand);font-size:clamp(11px,1.3vw,16px);z-index:1;line-height:1.35}
.sch-board h4{margin:0 0 4px;font-weight:400;font-size:1.15em;border-bottom:2px dashed rgba(244,241,230,.5);display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}
.sch-board small{opacity:.75}
.sch-wk{display:flex;gap:4px;margin:4px 0}.sch-wk span{flex:1;border:1px solid rgba(244,241,230,.5);border-radius:6px;padding:0 3px;text-align:center;font-size:.85em;line-height:1.25}
.sch-wk .now{background:var(--chalk);color:#2a4a3f;font-weight:700}.sch-wk .ok{text-decoration:line-through;opacity:.6}.sch-wk small{display:block;font-size:.7em}
.sch-hw{list-style:none;margin:3px 0;padding:0}.sch-hw li{display:flex;gap:6px;align-items:center;padding:1px 0}.sch-hw li.ok span{text-decoration:line-through;opacity:.65}
.sch-hw .bx{flex:0 0 1.1em;height:1.1em;border:2px solid var(--chalk);border-radius:3px;display:grid;place-items:center;font-size:.85em}.sch-hw li.ok .bx::after{content:"\\2713"}
.sch-hw li span{flex:1}.sch-hw em{font-style:normal;opacity:.8}
.sch-chalk{background:transparent;border:2px solid var(--chalk);color:var(--chalk);border-radius:999px;padding:0 12px;font-family:var(--hand);font-size:.95em}
.sch-chalk:hover:not(:disabled){background:rgba(244,241,230,.2)}.sch-chalk:disabled{opacity:.4;cursor:default}.sch-chalk.go{background:var(--chalk);color:#2a4a3f;font-weight:700}
.sch-side{display:flex;flex-direction:column;gap:10px;min-width:0}
.sch-card{background:var(--paper);border:3px solid var(--ink);border-radius:16px;padding:10px 12px;box-shadow:0 4px 0 var(--ink)}
.sch-card h3{margin:0 0 6px;font-size:15px;color:var(--navy);display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.sch-card p{margin:4px 0}.sch-card small,.sch-small{color:var(--mute);font-size:12.5px}
.sch-btn{border:2px solid var(--ink);background:var(--rose);color:#fff!important;border-radius:999px;padding:3px 14px;font-weight:700;box-shadow:0 3px 0 var(--ink)}
.sch-btn:hover:not(:disabled){filter:brightness(1.07)}.sch-btn:active:not(:disabled){transform:translateY(2px);box-shadow:0 1px 0 var(--ink)}.sch-btn:disabled{opacity:.45;box-shadow:none;cursor:default}
.sch-btn.alt{background:#fff;color:var(--text)!important}.sch-btn.sm{padding:0 10px;font-size:12.5px}.sch-btn.teal{background:var(--teal)}.sch-btn.gold{background:var(--gold);color:var(--ink)!important}
.sch-row{display:flex;align-items:center;gap:8px;padding:5px 0;border-bottom:1px dashed #e2c7ae}.sch-row:last-child{border-bottom:0}.sch-row>div{flex:1;min-width:0}
.sch-row.now{background:linear-gradient(90deg,var(--sakura),transparent);border-radius:8px}.sch-row .tm{flex:0 0 42px;color:var(--mute);font-size:12.5px}
.sch-acts{display:flex;flex-direction:column;gap:4px;align-items:stretch}.sch-row>.sch-acts{flex:0 0 auto}.sch-acts .sch-btn{white-space:normal}
.sch-av{width:42px;height:42px;border-radius:50%;border:3px solid var(--ink);background:#fff;overflow:hidden;flex:0 0 auto;box-shadow:0 2px 0 var(--ink)}.sch-av svg{width:100%;height:100%;display:block}.sch-av.lg{width:64px;height:64px}
.sch-bar{height:10px;border:2px solid var(--ink);border-radius:999px;background:#fff;overflow:hidden}.sch-bar i{display:block;height:100%;background:var(--rose)}.sch-bar.teal i{background:var(--teal)}
.sch-heart{color:#f3b9cb;letter-spacing:1px}.sch-heart b{color:var(--rose)}
.sch-tag{display:inline-block;background:var(--gold);border:2px solid var(--ink);border-radius:999px;font-size:11px;padding:0 7px;font-weight:700}
.sch-page{max-width:1120px;margin:0 auto;padding:14px 14px 28px}
.sch-paper{background:var(--paper);background-image:repeating-linear-gradient(transparent 0 27px,#f2dcc8 27px 28px);border:3px solid var(--ink);border-radius:16px;padding:14px 16px;box-shadow:0 5px 0 var(--ink)}
.sch-paper h2{margin:0 0 8px;color:var(--navy);font-size:20px}
.sch-tt{width:100%;border-collapse:separate;border-spacing:4px}.sch-tt th{font-size:13px;color:var(--navy)}
.sch-tt td{background:#fff;border:2px solid #e2c7ae;border-radius:10px;padding:4px 6px;vertical-align:middle;font-size:12.5px;height:50px;text-align:center}
.sch-tt td.today{border-color:var(--rose);background:#fff3f7}.sch-tt td.ok{background:#e9f7ef}.sch-tt td.fest{background:#fff3cf}.sch-tt td.now{box-shadow:0 0 0 3px var(--gold)}
.sch-tt .av{width:24px;height:24px;border-radius:50%;border:2px solid var(--ink);display:inline-block;overflow:hidden;vertical-align:middle;margin-right:3px;background:#fff}.sch-tt .av svg{width:100%;height:100%;display:block}
.sch-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}
.sch-gr{width:46px;height:46px;border-radius:50%;border:3px solid;display:grid;place-items:center;font-weight:800;font-size:23px;transform:rotate(-8deg);flex:0 0 auto;background:#fff}
.sch-gr.gA{color:#2f9e78}.sch-gr.gB{color:#3a7fc4}.sch-gr.gC{color:#d19a1a}.sch-gr.gD{color:#e0752f}.sch-gr.gF{color:#d9455f}.sch-gr.g-{color:#b7a6a0;font-size:16px}
.sch-rc{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.sch-lock{opacity:.6}
.sch-nx{margin-bottom:10px}.sch-page .sch-nx{margin-bottom:12px}
.sch .tk-goal{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;padding:9px 12px;border:3px solid var(--ink);border-radius:16px;background:#fff3f7;box-shadow:0 4px 0 var(--ink);color:var(--text)}.sch .tk-gw{flex:1;min-width:0}.sch .tk-gp{color:var(--mute)}.sch .tk-gy{flex-basis:100%;order:3;font-size:12.5px;color:var(--mute)}.sch .tk-gb{border:2px solid var(--ink);background:var(--rose);color:#fff;border-radius:999px;padding:3px 14px;font-weight:700;box-shadow:0 3px 0 var(--ink)}.sch .tk-gb:hover{filter:brightness(1.07)}
.sch button.sch-chip{cursor:pointer;font-size:12.5px}.sch button.sch-chip:hover{background:var(--sakura)}
.sch-hw li.soon{opacity:.6}.sch-hw li.soon em{opacity:.9}.sch-note{margin:3px 0 0;font-size:.82em;opacity:.8}
.sch-frame-wrap{position:relative;min-height:100%;padding:12px 14px 30px;display:flex;justify-content:center;align-items:flex-start}
.sch-zbg{position:absolute;inset:0;opacity:.4;filter:blur(3px);pointer-events:none;overflow:hidden}.sch-zbg svg{width:100%;height:100%;display:block}
.sch-frame{position:relative;width:min(1120px,100%);z-index:2}
.sch-frame.slate{background:var(--slate);background-image:radial-gradient(ellipse at 20% 10%,rgba(255,255,255,.08),transparent 60%);border:14px solid #9b6a3f;border-radius:14px;box-shadow:0 0 0 3px var(--ink),inset 0 0 40px rgba(0,0,0,.4),0 8px 0 3px var(--ink);padding:8px 12px 24px;margin-bottom:18px}
.sch-frame.desk{background:#c9965d;border:3px solid var(--ink);border-radius:16px;padding:10px 12px;box-shadow:0 6px 0 var(--ink)}
.sch-fbar{display:flex;align-items:center;gap:10px;color:var(--chalk);padding:2px 2px 8px;font-family:var(--hand);flex-wrap:wrap}.sch-fbar b{font-weight:400;font-size:1.15em;flex:1}
.sch-frame.desk .sch-fbar{color:#3b2f3a;font-family:inherit}.sch-frame.desk .sch-fbar b{font-weight:700}
.sch-tray{position:absolute;left:5%;right:5%;bottom:-20px;height:13px;background:#7d522e;border:3px solid var(--ink);border-radius:5px}.sch-tray i{position:absolute;top:-8px;width:26px;height:7px;border-radius:3px;background:#fff;border:2px solid var(--ink)}.sch-tray i:nth-child(1){left:12%}.sch-tray i:nth-child(2){left:18%;background:var(--sakura)}.sch-tray i:nth-child(3){right:14%;background:#e8e8e8}
.sch-tool{background:var(--paper);color:var(--text);border-radius:10px;padding:12px;border:2px solid #1d3a31;min-height:300px;position:relative}
.sch-frame.desk .sch-tool{border-color:var(--ink)}
.sch-helper{position:fixed;left:10px;bottom:0;width:104px;height:120px;z-index:4;pointer-events:none}.sch-helper svg{width:100%;height:100%;display:block}.sch-helper .sch-bubble{left:70%;bottom:84%;font-size:12.5px;width:max-content;max-width:230px}
.sch-tool .card,.sch-tool .wcard{background:var(--paper);border:2px solid #e2c7ae;border-radius:14px;box-shadow:0 3px 0 #e2c7ae}
.sch-tool .ib{background:#fff;border:2px solid #e2c7ae;color:#7a5a6a;border-radius:999px}.sch-tool .ib:hover{border-color:var(--rose);color:var(--rose);background:#fff}
.sch-tool .ib.on{background:var(--rose);border-color:var(--ink);color:#fff}
.sch-tool h2,.sch-tool h3,.sch-tool .pbh{color:var(--navy)}.sch-tool .pbh{display:none}
.sch-tool .acbw{padding:7px;background:linear-gradient(135deg,#d6a56b,#9b6a3f);border:3px solid var(--ink);border-radius:12px;box-shadow:0 4px 0 var(--ink)}.sch-tool .acb{border-radius:5px;overflow:hidden}
.sch-tool input[type=text],.sch-tool input:not([type]),.sch-tool textarea,.sch-tool select{background:#fff;border:2px solid #e2c7ae;border-radius:12px;color:var(--text)}
.sch-tool .acmsg{border-radius:12px}.sch-tool button.pri,.sch-tool .ib.pri{background:var(--rose);color:#fff;border:2px solid var(--ink);border-radius:999px;box-shadow:0 3px 0 var(--ink)}
.sch-crs .sch-paper{background-image:none}
@media(max-width:900px){.sch-scene{grid-template-columns:1fr;padding:8px 8px 20px}.sch-left{width:100%}.sch-stage{aspect-ratio:4/3}
.sch-board{position:relative;left:auto;top:auto;width:auto;height:auto;margin-top:12px;background:var(--slate);border:10px solid #9b6a3f;border-radius:12px;box-shadow:0 0 0 3px var(--ink),inset 0 0 30px rgba(0,0,0,.4);padding:10px 12px;font-size:14px;overflow:visible}
.sch-c{height:86%}.sch-cast.n3 .sch-c,.sch-cast.n4 .sch-c{height:66%;bottom:24%}.sch-cast.n5 .sch-c{height:56%;bottom:26%}.sch-cast.cr .sch-c{height:84%}.sch-vn{min-height:26%;padding:14px 12px 10px}.sch-text{font-size:13.5px}
.sch-rc{grid-template-columns:1fr}.sch-chips{margin-left:0}.sch-tt td{font-size:11px;padding:2px}.sch-helper{width:70px;height:84px}}
@media(max-width:520px){.sch-helper{display:none}.sch-frame-wrap{padding:6px 4px 26px}.sch-frame.slate{border-width:8px;padding:4px 4px 18px}.sch-frame.desk{padding:6px}.sch-tool{padding:6px}.sch-fbar{gap:6px}.sch-nav{gap:5px;padding:8px 8px 9px}.sch-nav>*{flex:none}.sch-nav .sep{display:none}.sch-nav button{flex-direction:column;gap:0;padding:3px 2px;font-size:10.5px;line-height:1.25;border-radius:10px;white-space:nowrap;justify-content:center}.sch-nav button b{font-size:15px}.sch-hud{padding:6px 10px;gap:6px}.sch-chips{gap:4px}.sch-chip,.sch button.sch-leave{font-size:11.5px;padding:0 8px}}
`;
  // fills what the shell's ctx does not give yet (renderTool, open, playBot); a real shell ctx is used as it is
  const adapt = c0 => {
    const c = Object.assign({}, c0), UI = root.ChessUI, undo = []; let lastHost = null;
    if (!c.show) c.show = t => { if (UI && UI.show) UI.show(t); };
    if (!c.renderTool) {
      c.renderTool = (tab, host) => {
        lastHost = host; host.innerHTML = ''; let r = null;
        try { r = UI.renderTab(tab, host, c); } catch (e) { console.error(e); host.innerHTML = '<div class="acmsg no">' + esc(e.message) + '</div>'; }
        if (r === false) host.innerHTML = '<div class="acmsg no">That part of the app is not here yet.</div>';
        return typeof r === 'function' ? r : () => { };
      };
      if (UI && UI.show) { const o = UI.show, mine = function (t) { if (lastHost && lastHost.isConnected) { c.renderTool(t, lastHost); return; } return o.apply(UI, arguments); }; UI.show = mine; undo.push(() => { if (UI.show === mine) UI.show = o; }); }   // a jump from inside a tool lands in the same host
    }
    if (!c.open) c.open = (id, host) => { const M = MT(), t = M && M.get(id); if (!t) return () => { }; M.open(id, { show: () => { } }); return c.renderTool(t.tab, host); };
    if (!c.playBot) c.playBot = (host, o) => new Promise(res => {   // the Story / Café / World way: a real game through ChessUI.sections.online
      if (!UI || !UI.olx || !UI.sections || !UI.sections.online) return res(null);
      const opp = UI.olx.genOpp(o.rating, 'rapid'); let r = null, child = null; Object.assign(opp, { name: o.name, rating: o.rating, flag: o.flag || '♞', country: 'School', manner: 'friendly', disc: false, type: o.type });
      host.innerHTML = '<div class="sch-game"></div>'; const stop = () => { if (child) { try { child(); } catch (e) { } child = null; } };
      host.__schStop = stop;
      child = UI.sections.online(host.firstChild, UI.api || c.api, { show: c.show }, { opp, tc: o.tc || K.tc, rated: false, nocoach: true, human: o.color === 'white' ? 1 : o.color === 'black' ? -1 : (Math.random() < .5 ? 1 : -1), label: 'School, ' + o.name, cont: 'Back to school',
        onResult: x => { r = x && x.res; }, onContinue: () => { stop(); res(r === 'W' ? 'win' : r === 'D' ? 'draw' : r === 'L' ? 'loss' : null); } });
    });
    if (!c.leave) c.leave = () => { try { root.ChessMode.set('free'); } catch (e) { } };
    return { ctx: c, dispose: () => undo.splice(0).forEach(f => f()) };
  };
  const avatar = (id, ex, cls) => { const A_ = ART(); return '<span class="sch-av ' + (cls || '') + '">' + A_.char(id, ex || 'neutral', 'idle').replace('viewBox="0 0 240 420"', 'viewBox="46 18 148 176"') + '</span>'; };
  const REACT = {   // how a classmate reacts to a finished game (you won / drew / lost)
    pip: { W: ['sad', 'Oh. I lost. ...But your fifth move was beautiful. Can I see it again?'], D: ['happy', 'A draw! I did not lose! I did not lose!'], L: ['surprised', 'I won?! Are you sure? Please check the board again.'] },
    ada: { W: ['thinking', 'You played that like a song with no wrong notes. I want to learn that.'], D: ['neutral', 'Equal, in the end. A good duet.'], L: ['happy', 'I won! I will hum all day. Thank you for the game.'] },
    mei: { W: ['surprised', 'Whoa, you got me! Okay okay, that is a puzzle I have to study tonight.'], D: ['happy', 'A draw! We are the same level, yay! Or both lucky, boo.'], L: ['happy', 'I won! Tiny mystery solved. Do not be sad, I will buy melon bread.'] },
    kit: { W: ['sad', 'Oh no, my trick did not work! Can you show me how you stopped it?'], D: ['surprised', 'A draw?! My trick never gets a draw. Interesting.'], L: ['happy', 'It worked! Queen, bishop, f7! Want a rematch?'] },
    ryo: { W: ['sad', '...You got me. Do not gloat. Rematch. Soon.'], D: ['thinking', 'A draw. I do not accept it as a result. Again, some day.'], L: ['smug', 'Predictable. Better luck next lunch. Maybe listen to the board more.'] }
  };

  /* ---------- mount ---------- */
  const mount = (rootEl, ctx0) => {
    const D = rootEl.ownerDocument || document, Art = ART(), CLg = CL(), AP = A(), M0 = () => MT();
    let styleEl = D.getElementById('school-css');
    if (!styleEl) { styleEl = D.createElement('style'); styleEl.id = 'school-css'; styleEl.textContent = scope(CSS); (D.head || D.documentElement).appendChild(styleEl); }
    const X = adapt(ctx0 || {}), ctx = X.ctx, reduce = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
    let dead = false, view = null, arg = null, toolStop = null, offUse = null, vnKey = null, vnTimer = null, skyT = null, lastDone = null, autoT = null, auto = false, lastBack = null;
    const loadCl = () => { const c = Object.assign(CLg.fresh(), AP.store.get('classroom', null) || {}); L_.prepSync(c); return c; }, saveCl = s => AP.store.set('classroom', s);
    const loadS = () => L_.norm(AP.store.get(KEY, null)), saveS = s => AP.store.set(KEY, s);
    const L_ = root.SchoolLogic, now = () => new Date(), tt = () => L_.timetable(now());
    // a lesson or week starts the first time it is shown (as Classroom did); old saves finished before report cards existed are closed quietly
    const ensure = () => { const c = loadCl(); let ch = false; if (!c.start) { c.start = Date.now(); ch = true; } if (!c.wstart) { c.wstart = Date.now(); ch = true; } if (ch) saveCl(c); const s = loadS(); if (L_.catchUp(s, c.week, Date.now())) saveS(s); };
    ensure();
    rootEl.classList.add('sch-root');
    rootEl.innerHTML = '<div class="sch"><div class="sch-hud"></div><div class="sch-nav"></div><div class="sch-main"></div></div>';
    const shell = rootEl.querySelector('.sch'), hudEl = rootEl.querySelector('.sch-hud'), navEl = rootEl.querySelector('.sch-nav'), main = rootEl.querySelector('.sch-main');
    const skyApply = () => { const k = Art.sky(), st = shell.style; st.setProperty('--sk1', k.a); st.setProperty('--sk2', k.b); st.setProperty('--sun', k.glow); shell.dataset.sky = k.id; };
    skyApply(); skyT = setInterval(skyApply, 60000);

    /* ----- HUD and navigation ----- */
    const hudDraw = () => {
      const c = loadCl(), s = loadS(), t = tt(), last = s.reports[s.reports.length - 1], ci = L_.clubInfo(s), cm = L_.classmates(), friends = cm.filter(m => L_.friendInfo(s, m.id).lv >= 2).length;
      hudEl.innerHTML = '<div class="sch-brand">' + Art.crest() + '<div><b>Fianchetto Academy</b><small>Week ' + c.week + ' &middot; Lesson ' + CLg.lessonNo(c) + ' of ' + CLg.LESSONS.length + ' &middot; ' + t.day + '</small></div></div>' +
        '<div class="sch-chips"><button type="button" class="sch-chip" data-v="report" title="Open the report card">' + (last ? 'Class rank ' + last.rank + '/' + last.of + ' &middot; ' + (last.letter || '-') : 'No report card yet (hand in 5 lessons)') + '</button>' +
        '<button type="button" class="sch-chip" data-v="club" title="Open the club room">' + (ci ? ci.club.icon + ' ' + esc(ci.club.name) + ' &middot; ' + ci.rank : 'No club yet (join in the Club room)') + '</button><button type="button" class="sch-chip" data-v="yearbook" title="Classmates at Friend level or higher. Open the classmates page.">&#128150; Friends: ' + friends + ' of ' + cm.length + '</button><button type="button" class="sch-chip sch-leave" data-leave="1" title="Back to the normal app">Leave school</button></div>';
    };
    const NAV = [['gate', 'Gate', '&#127800;', 'Gate: your plan and what to do next'], ['classroom', 'Classroom', '&#128221;', 'Classroom: homework. Hand in 5 lessons a week'], ['library', 'Library', '&#128218;', 'Library: weekly reading, books, courses, openings, endgames'], ['club', 'Club room', '&#9822;', 'Club room: join a club and earn club points'], ['rooftop', 'Rooftop', '&#127857;', 'Rooftop: play your classmates'], ['festival', 'Festival', '&#127887;', 'Festival: trophy games after each week'], ['|'], ['timetable', 'Timetable', '&#128467;', 'Timetable: the week at a glance'], ['report', 'Report card', '&#128203;', 'Report card: your grades and class rank'], ['yearbook', 'Classmates', '&#128172;', 'Classmates: friendship and story scenes']];
    const DOTWHY = { classroom: 'your homework is ready to hand in', festival: 'a festival is open', yearbook: 'a new story scene is ready' };
    const dots = () => { const c = loadCl(), s = loadS(), d = now(); return { classroom: !!CLg.current(c, d) && CLg.hwDone(c, d), festival: L_.festivalWeek(s) != null, yearbook: L_.newScenes(s, c.week).length > 0, report: false }; };
    const navDraw = () => { const dt = dots(); navEl.innerHTML = NAV.map(n => n[0] === '|' ? '<span class="sep"></span>' : '<button type="button" data-v="' + n[0] + '" title="' + n[3] + (dt[n[0]] ? ' (gold dot: ' + DOTWHY[n[0]] + ')' : '') + '" class="' + (view === n[0] ? 'on' : '') + '"><b>' + n[2] + '</b><span>' + n[1] + '</span>' + (dt[n[0]] ? '<i></i>' : '') + '</button>').join(''); };
    hudEl.onclick = e => { if (e.target.closest('[data-leave]')) return ctx.leave(); const v = e.target.closest('[data-v]'); if (v) go(v.dataset.v); };
    navEl.onclick = e => { const b = e.target.closest('[data-v]'); if (b) go(b.dataset.v); };

    /* ----- visual-novel dialogue ----- */
    const vnStop = () => { clearTimeout(autoT); if (vnTimer) { clearInterval(vnTimer); vnTimer = null; } if (vnKey) { D.removeEventListener('keydown', vnKey); vnKey = null; } };
    const stageHtml = (bg, cast, o) => {
      o = o || {}; const n = cast.length, pos = o.pos || ({ 1: [37], 2: [15, 58], 3: [3, 35, 67], 4: [1, 26, 51, 75], 5: [-1, 19, 40, 61, 80] })[n] || [37];
      return '<div class="sch-stage" data-bg="' + bg + '">' + Art.scene(bg) + Art.petals(8) + '<div class="sch-cast n' + n + (o.cr ? ' cr' : '') + '">' + cast.map((c, i) => '<div class="sch-c' + (pos[i] > 45 && !c.noflip ? ' flip' : '') + '" data-id="' + c.id + '" style="left:' + pos[i] + '%">' + Art.char(c.id, c.expr || 'neutral', c.pose || 'idle') + '</div>').join('') + '</div><div class="sch-vn"></div></div>';
    };
    const setChar = (stage, id, ex, pose) => { const el = stage.querySelector('.sch-c[data-id="' + id + '"]'); if (el) el.innerHTML = Art.char(id, ex, pose || 'idle'); return el; };
    const bubble = (stage, id, text, ms) => { const el = stage.querySelector('.sch-c[data-id="' + id + '"]'); if (!el) return; el.querySelectorAll('.sch-bubble').forEach(b => b.remove()); const b = D.createElement('div'); b.className = 'sch-bubble'; b.textContent = text; el.appendChild(b); setTimeout(() => b.remove(), ms || 3200); };
    const vnBox = stage => stage.querySelector('.sch-vn');
    // play lines: [speaker, expression, text, pose]; click, Space or Enter goes on; the last line stays on screen
    const playLines = (stage, lines, done) => {
      vnStop(); let i = 0, typing = false, full = '', pos = 0; const box = vnBox(stage);
      box.className = 'sch-vn'; box.innerHTML = '<div class="sch-name"></div><div class="sch-text"></div><i class="sch-more">&#9660;</i><div class="sch-ctl"><button type="button" class="sch-auto' + (auto ? ' on' : '') + '" title="Go on by itself">Auto</button><button type="button" class="sch-skip">Skip</button></div>';
      const nameEl = box.querySelector('.sch-name'), textEl = box.querySelector('.sch-text'), more = box.querySelector('.sch-more');
      const end = () => { vnStop(); stage.classList.remove('typing'); box.onclick = null; more.style.display = 'none'; const sk = box.querySelector('.sch-ctl'); if (sk) sk.remove(); stage.querySelectorAll('.sch-c').forEach(c => c.classList.remove('dim', 'talk')); if (done) done(); };
      const sched = () => { clearTimeout(autoT); if (auto && i < lines.length - 1) autoT = setTimeout(next, 1100 + full.length * 32); };
      const show = () => {
        const l = lines[i]; if (!l) return end(); const ctl = box.querySelector('.sch-ctl'); if (ctl) ctl.style.display = i >= lines.length - 1 ? 'none' : ''; const who = l[0], c = L_.castOf(who);
        box.classList.toggle('narr', who === 'narr'); nameEl.textContent = c ? c.name : ''; if (c) nameEl.style.background = c.color || ''; else nameEl.style.background = '';
        if (c) setChar(stage, who, l[1] || 'neutral', l[3] || 'idle');
        stage.querySelectorAll('.sch-c').forEach(e => { e.classList.toggle('dim', !!c && e.dataset.id !== who); e.classList.toggle('talk', !!c && e.dataset.id === who); });
        full = l[2]; pos = 0; more.style.visibility = 'hidden'; clearInterval(vnTimer);
        if (reduce) { textEl.textContent = full; typing = false; more.style.visibility = 'visible'; return sched(); }
        typing = true; stage.classList.add('typing'); textEl.textContent = ''; vnTimer = setInterval(() => { pos += 2; textEl.textContent = full.slice(0, pos); if (pos >= full.length) { clearInterval(vnTimer); vnTimer = null; typing = false; stage.classList.remove('typing'); more.style.visibility = 'visible'; sched(); } }, 16);
      };
      const next = () => { clearTimeout(autoT); if (typing) { clearInterval(vnTimer); vnTimer = null; textEl.textContent = full; typing = false; stage.classList.remove('typing'); more.style.visibility = 'visible'; return sched(); } if (i >= lines.length - 1) return end(); i++; show(); };
      box.onclick = e => { if (e.target.closest('.sch-auto')) { auto = !auto; e.target.closest('.sch-auto').classList.toggle('on', auto); return auto ? next() : clearTimeout(autoT); } if (e.target.closest('.sch-skip')) { clearTimeout(autoT); i = lines.length - 1; typing = false; textEl.textContent = lines[i][2]; const l = lines[i], c = L_.castOf(l[0]); nameEl.textContent = c ? c.name : ''; if (c) setChar(stage, l[0], l[1], l[3]); return end(); } next(); };
      vnKey = e => { if ((e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') && !/input|textarea|select|button/i.test((D.activeElement || {}).tagName || '')) { e.preventDefault(); next(); } };
      D.addEventListener('keydown', vnKey); show();
    };
    const say = (stage, who, ex, text, pose) => { vnStop(); const box = vnBox(stage); box.className = 'sch-vn' + (who === 'narr' ? ' narr' : ''); box.onclick = null; const c = L_.castOf(who); box.innerHTML = '<div class="sch-name"' + (c ? ' style="background:' + c.color + '"' : '') + '>' + (c ? esc(c.name) : '') + '</div><div class="sch-text">' + esc(text) + '</div>'; if (c) setChar(stage, who, ex, pose); };
    const asks = (stage, text, items) => { vnStop(); const box = vnBox(stage); box.className = 'sch-vn'; box.innerHTML = '<div class="sch-ask">' + esc(text) + '</div><div class="sch-opts">' + items.map((o, k) => '<button type="button" class="sch-opt" data-k="' + k + '">' + esc(o.label) + (o.badge ? '<em>' + esc(o.badge) + '</em>' : '') + '</button>').join('') + '</div>'; box.onclick = e => { const b = e.target.closest('[data-k]'); if (b) items[+b.dataset.k].act(); }; };

    /* ----- the next step (ThemeKit.nextHtml): what, where, why, and a Go that does it ----- */
    let nxActs = [];
    const nextBox = g => { nxActs.push(g.act || null); return '<div class="sch-nx" data-nx="' + (nxActs.length - 1) + '">' + (root.ThemeKit && root.ThemeKit.nextHtml ? root.ThemeKit.nextHtml({ what: g.what, where: g.where, why: g.why, go: g.act ? (g.goLabel || true) : false }) : '') + '</div>'; };
    const wireNext = () => main.querySelectorAll('[data-nx]').forEach(w => { const b = w.querySelector('[data-tk-go]'), f = nxActs[+w.dataset.nx]; if (b && f) b.onclick = f; });
    // the pure goal (SchoolLogic.nextGoal: homework first, then the festival; never the clock) plus what the button does. here = this screen.
    const goalHere = here => {
      const g = L_.nextGoal(loadCl(), loadS(), now(), here), tcv = () => (main.querySelector('.sch-tc') || {}).value;
      g.goLabel = g.kind === 'handin' ? (g.in ? 'Hand in' : 'To the Classroom') : g.kind === 'task' ? (g.in ? 'Go' : 'To the Classroom') : g.kind === 'festival' ? (g.in ? 'Play' : 'To the festival') : 'Go';
      g.act = !g.in ? () => go(g.scene) : g.kind === 'task' && g.task ? () => goTask({ dataset: { go: g.task.tool || '', tab: g.task.tab || '', prep: g.task.prep ? g.task.id : '' } }) : g.kind === 'handin' ? () => handIn() : g.kind === 'festival' && g.opp ? () => startGame(g.opp.id, tcv(), g.week) : null;
      return g;
    };

    /* ----- view plumbing ----- */
    const VIEWS = {};
    const stopTool = () => { const f = toolStop; toolStop = null; if (typeof f === 'function') { try { f(); } catch (e) { console.error(e); } } main.querySelectorAll('.sch-tool,.sch-game').forEach(h => { if (h.__schStop) { try { h.__schStop(); } catch (e) { } h.__schStop = null; } }); };
    const go = (v, a) => { if (dead) return; vnStop(); stopTool(); nxActs = []; view = v; arg = a || null; main.scrollTop = 0; main.innerHTML = ''; try { (VIEWS[v] || VIEWS.gate)(arg || {}); } catch (e) { console.error(e); main.innerHTML = '<div class="sch-page"><div class="sch-paper">This part of school hit a problem: ' + esc(e.message) + '</div></div>'; } hudDraw(); navDraw(); };
    const sceneWrap = (bg, cast, side, o) => { o = o || {}; main.innerHTML = '<div class="sch-scene"><div class="sch-left">' + stageHtml(bg, cast, o) + (o.board || '') + '</div><div class="sch-side">' + side + '</div></div>'; return main.querySelector('.sch-stage'); };
    const hwList = () => { const c = loadCl(), d = now(), cur = CLg.current(c, d), M = M0(); return { c, d, cur, M, tasks: CLg.dueTasks(cur, c) }; };   // dueTasks = what hand-in checks, so the board never hides a task
    const have = (t, c) => { const M = M0(); return M ? M.count(t.tool, t.id === CLg.READING.id ? c.wstart : c.start) : 0; };
    // a tool frame: slate (blackboard) or desk. run(host) draws the tool and returns its cleanup.
    const zoom = (kind, bg, title, back, run, helper) => {
      vnStop(); stopTool(); const hw = hwList(); lastBack = back;
      main.innerHTML = '<div class="sch-frame-wrap"><div class="sch-zbg">' + Art.scene(bg) + '</div><div class="sch-frame ' + kind + '"><div class="sch-fbar"><button type="button" class="sch-btn alt sm" data-back="1">&larr; ' + esc(back.label) + '</button><b>' + esc(title) + '</b><span class="sch-fmini sch-small"></span></div><div class="sch-tool"></div>' + (kind === 'slate' ? '<div class="sch-tray"><i></i><i></i><i></i></div>' : '') + '</div>' +
        '<div class="sch-helper sch-c" data-id="' + (helper || 'quill') + '">' + Art.char(helper || 'quill', 'neutral', 'idle') + '</div></div>';
      const host = main.querySelector('.sch-tool'); main.querySelector('[data-back]').onclick = () => { stopTool(); back.act(); };
      const h = main.querySelector('.sch-helper'); h.dataset.helper = helper || 'quill'; lastDone = null; miniDraw();
      try { const r = run(host); if (r && typeof r.then !== 'function') toolStop = r; else if (r) toolStop = null; } catch (e) { console.error(e); host.innerHTML = '<div class="acmsg no">' + esc(e.message) + '</div>'; }
      navDraw(); return host;
    };
    const helperSay = (text, ex) => { const h = main.querySelector('.sch-helper'); if (!h) return; const id = h.dataset.helper || 'quill'; h.innerHTML = Art.char(id, ex || 'happy', 'idle'); const b = D.createElement('div'); b.className = 'sch-bubble'; b.textContent = text; h.appendChild(b); setTimeout(() => { if (b.isConnected) { b.remove(); h.innerHTML = Art.char(id, 'neutral', 'idle'); } }, 3600); };
    const miniDraw = () => { const m = main.querySelector('.sch-fmini'); if (!m || !main.querySelector('.sch-frame.slate')) return; const k = hwList(), done = k.tasks.filter(t => CLg.taskDone(k.c, k.d, t)).length; m.textContent = k.cur ? k.cur.name + ' homework ' + done + '/' + k.tasks.length : ''; };
    // a real tool use (id = which tool; none at start): tick the homework, count a club point, say so in the helper's bubble (or a toast when no helper is on screen)
    const useHook = id => {
      const k = hwList(), st = {}, msg = []; k.tasks.forEach(t => { st[t.id] = CLg.taskDone(k.c, k.d, t); });
      if (lastDone) { const nw = k.tasks.filter(t => st[t.id] && !lastDone[t.id]); if (k.tasks.every(t => st[t.id])) msg.push('All homework done! Hand it in at the blackboard.'); else if (nw.length) msg.push('Done: ' + nw[0].text + '.'); }
      lastDone = st; miniDraw();
      const s = loadS(), r = L_.clubSync(s), pt = !!(id && r && r.info.club.tools.includes(id));
      if (r && r.up) { saveS(s); const st2 = main.querySelector('.sch-stage'), lead = r.info.club.leader; if (st2) bubble(st2, lead, 'Club rank up: ' + r.info.rank + '!'); if (ctxToast) ctxToast('Club rank: ' + r.info.rank + '. +' + (r.friend ? r.friend.gain : 0) + ' friendship with ' + L_.castOf(lead).name, '&#127942;'); }
      else if (r) saveS(s);
      if (pt) msg.push('+1 club point (' + r.info.club.name + ').');
      if (msg.length && main.querySelector('.sch-helper')) helperSay(msg.join(' '), 'happy'); else if (pt) ctxToast('+1 club point (' + r.info.club.name + ')', '&#127942;');
      hudDraw(); navDraw(); if (view === 'classroom' && !main.querySelector('.sch-frame-wrap')) boardDraw();
    };
    const ctxToast = (t, icon) => { try { if (root.ThemeKit && root.ThemeKit.toast) root.ThemeKit.toast(t, { icon: icon && icon.replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)) }); } catch (e) { } };
    const MTf = M0(); if (MTf && MTf.onUse) offUse = MTf.onUse(id => { if (!dead) useHook(id); });
    const toolSpec = t => t.tool && ctx.open ? (h => ctx.open(t.tool, h)) : (h => ctx.renderTool(t.tab || 'gameshub', h));
    const openTool = (id, bg, kind, title, back, helper) => zoom(kind, bg, title, back, h => { const M = M0(), t = M && M.get(id); return t ? ctx.open(id, h) : ctx.renderTool(id, h); }, helper);

    // a jump from anywhere (ChessUI.show, Settings > Board settings) lands on the blackboard or desk of the room you are in, never in a sheet over the scene
    const ROOMS = { library: 1, club: 1, rooftop: 1, festival: 1 }, tabName = t => { const U = root.ChessUI, x = U && U.tabs && U.tabs.find(r => r[0] === t); return x ? x[1] : t; };
    if (ctx.onShow) ctx.onShow(t => {
      const cur = main.querySelector('.sch-tool'), fb = main.querySelector('.sch-fbar b'); if (cur && cur.isConnected) { if (fb) fb.textContent = tabName(t) + (main.querySelector('.sch-frame.slate') ? ' on the blackboard' : ''); return cur; }
      const v = !view || view === 'scene' ? 'gate' : view, nav = NAV.find(n => n[0] === v), desk = !!ROOMS[v];
      const h = zoom(desk ? 'desk' : 'slate', desk ? v : 'classroom', tabName(t) + (desk ? '' : ' on the blackboard'), { label: 'Back to ' + (nav ? nav[1] : 'school'), act: () => go(v, { back: 1 }) }, () => null);
      h.__schStop = () => ctx.stop && ctx.stop(h); return h;
    });
    if (ctx.onHome) ctx.onHome(() => { if (lastBack && main.querySelector('.sch-tool')) { stopTool(); lastBack.act(); } });

    /* ----- friend scenes ----- */
    const castFor = ids => ids.map(id => ({ id, expr: 'neutral', pose: 'idle' }));
    const playScene = (sc, backTo) => {
      vnStop(); stopTool(); const who = [...new Set(['quill'].concat(sc.lines.map(l => l[0]).filter(x => x !== 'narr' && x !== 'quill')).concat(sc.who))].filter(x => x !== 'quill' || sc.lines.some(l => l[0] === 'quill'));
      const side = '<div class="sch-card"><h3>' + esc(sc.title) + '</h3><p class="sch-small">A story scene with ' + esc(L_.castOf(sc.who).name) + '. Click the dialogue box to go on.</p><button type="button" class="sch-btn alt" data-back="1">Back</button></div>';
      const st = sceneWrap(sc.bg, castFor(who.length ? who : [sc.who]), side); view = 'scene';
      main.querySelector('[data-back]').onclick = () => go(backTo || 'yearbook');
      playLines(st, sc.lines, () => { const s = loadS(); const was = !!s.seen[sc.id]; L_.markSeen(s, sc.id); saveS(s); hudDraw(); navDraw(); if (!was) ctxToast('Story scene read: ' + sc.title, '&#128150;'); });
    };
    const sceneButtons = (s, c, who) => L_.scenesOf(s, c.week, who).filter(x => x.status === 'new').map(x => '<p><button type="button" class="sch-btn sm" data-scene="' + x.scene.id + '">&#128172; ' + esc(L_.castOf(x.scene.who).name) + ': ' + esc(x.scene.title) + '</button> <span class="sch-tag">NEW</span></p>').join('');
    const wireScenes = (back) => main.querySelectorAll('[data-scene]').forEach(b => { b.onclick = () => playScene(L_.sceneById(b.dataset.scene), back); });

    /* ----- GATE ----- */
    // the places to visit, each with its job (no clock times: the clock never decides what to do); the one the goal points at is pink
    const PLACES = [['classroom', 'Classroom', 'Homework: hand in 5 lessons a week'], ['library', 'Library', 'Weekly reading, books, courses'], ['rooftop', 'Rooftop', 'Play a classmate: Games grade and friendship'], ['club', 'Club room', 'Club points and club rank']];
    const placeRows = (g, here) => PLACES.filter(p => p[0] !== here).map(p => '<div class="sch-row"><div><b>' + p[1] + '</b><br><small>' + p[2] + '</small></div><button type="button" class="sch-btn sm' + (p[0] === g.scene ? '' : ' alt') + '" data-v="' + p[0] + '">Go</button></div>').join('');
    const weekChips = (c, cur, t) => '<div class="sch-row" style="flex-wrap:wrap;gap:4px">' + CLg.LESSONS.map(l => '<span class="sch-tag" style="background:' + (c.done[l.id] ? '#bfe9d4' : cur && cur.id === l.id ? 'var(--sakura)' : '#fff') + '">' + (c.done[l.id] ? '&#10003; ' : '') + esc(l.name) + '</span>').join('') + '</div>';
    const GOAL = [['quill', 'neutral', 'Your goal: do the homework in the Classroom and hand it in. Five lessons handed in make one week.', 'point'], ['quill', 'happy', 'Then you get a report card, and the festival opens. You can also play friends on the Rooftop and join a club.', 'cheer']];
    // after the gate lines: What next? The first choice is the real next goal; the others are optional
    const nextOpts = g => {
      const s = loadS(), c = loadCl(), o = [{ label: g.kind === 'festival' ? 'Go to the festival' : g.kind === 'handin' ? 'Hand in my homework' : g.kind === 'task' ? 'Do my homework' : 'Play a classmate', badge: 'next', act: () => go(g.scene) }];
      if (!CLg.getStart(AP.store) && c.week === 1 && !Object.keys(c.done || {}).length) o.push({ label: 'New to chess? Placement desk', act: () => go('classroom', { place: 1 }) });
      if (!s.club) o.push({ label: 'Join a club', act: () => go('club') });
      if (g.scene !== 'rooftop') o.push({ label: 'Play a classmate', act: () => go('rooftop') });
      o.push({ label: 'See the week plan', act: () => go('timetable') }); return o;
    };
    VIEWS.gate = a => {
      const c = loadCl(), s = loadS(), t = tt(), cur = CLg.current(c, now()), d = now(), wk = c.week, fw = L_.festivalWeek(s), nw = L_.newScenes(s, wk), g = goalHere('gate');
      const main_ = L_.mainScene(wk), cast = castFor(main_.cast.length ? main_.cast : ['quill']), more = L_.festivalQueue(s).length - 1;
      const side = nextBox(g) + (s.reports.length ? '' : '<div class="sch-card"><h3>&#10067; How School works</h3><p class="sch-small">Do your homework in the Classroom and hand it in. Five lessons handed in = your report card, and the festival opens. Play friends on the Rooftop and join a club for extra points.</p></div>') +
        '<div class="sch-card"><h3>&#127775; Where to go</h3>' + placeRows(g, 'gate') + '</div><div class="sch-card"><h3>&#128197; This week &middot; Lesson ' + CLg.lessonNo(c) + ' of ' + CLg.LESSONS.length + '</h3>' + weekChips(c, cur, t) + '<p class="sch-small">Hand in all five lessons to get your report card. The festival opens at once.</p></div>' +
        (fw != null && g.kind !== 'festival' ? '<div class="sch-card"><h3>&#127887; The festival is open!</h3><p>Week ' + fw + ' is over. Play your classmates and earn a trophy.' + (more > 0 ? ' ' + more + ' more festival' + (more === 1 ? ' is' : 's are') + ' waiting after it.' : '') + '</p><button type="button" class="sch-btn gold" data-v="festival">To the festival</button></div>' : '') +
        (nw.length ? '<div class="sch-card"><h3>&#128172; Friends want to talk</h3>' + sceneButtons(s, c) + '</div>' : '');
      const st = sceneWrap('gate', cast, side); main.querySelectorAll('[data-v]').forEach(b => { b.onclick = () => go(b.dataset.v); }); wireScenes('gate'); wireNext();
      let lines;
      const vl = L_.visitorsHere(s, wk).filter(v => !L_.met(s, v.id)).map(v => ['quill', 'happy', 'A visitor, ' + v.name + ', is on the Rooftop. ' + v.name + ' knows exactly one trick. Learn it first, then play.', 'point']);
      if (!c.intro) lines = [['quill', 'happy', CLg.INTRO, 'wave']].concat(GOAL, vl, main_.lines);
      else if (!s.main[wk]) lines = [['narr', '', CLg.story(c)]].concat(main_.lines, vl);
      else {
        const host = cur && L_.hostOf(cur.id), hr = d.getHours(), greet = hr < 12 ? 'Good morning!' : hr < 18 ? 'Good afternoon!' : 'Good evening!';
        const say_ = g.kind === 'festival' ? 'The festival of week ' + g.week + ' is waiting. Go and play your classmates!' : g.kind === 'handin' ? 'Your ' + cur.name + ' homework is ready. Hand it in at the blackboard in the Classroom.' : g.kind === 'task' ? 'Next is ' + cur.name + ', lesson ' + CLg.lessonNo(c) + ' of ' + CLg.LESSONS.length + (host ? ', hosted by ' + host.name : '') + '. Your homework is on the blackboard in the Classroom.' : 'Visit the Rooftop or the club room.';
        lines = [['quill', 'happy', greet + ' ' + say_, 'wave'], ['narr', '', CLg.story(c)]].concat(vl);
      }
      playLines(st, lines, () => { const c2 = loadCl(), s2 = loadS(); if (!c2.intro) { c2.intro = 1; saveCl(c2); } if (!s2.main[wk]) { s2.main[wk] = 1; saveS(s2); }
        if (view !== 'gate') return;
        asks(st, 'What next?', nextOpts(g));
      });
    };

    /* ----- CLASSROOM: the blackboard holds the homework and the real tools ----- */
    const boardHtml = () => {
      const k = hwList(), c = k.c, t = tt(), cur = k.cur, ok = cur && CLg.hwDone(c, k.d), last = CLg.LESSONS[CLg.LESSONS.length - 1];
      const wk = '<div class="sch-wk">' + CLg.LESSONS.map(l => '<span class="' + (c.done[l.id] ? 'ok ' : '') + (cur && cur.id === l.id ? 'now' : '') + '">' + l.name + (t.today === l.id ? '<small>today</small>' : '') + '</span>').join('') + '</div>';
      if (!cur) return '<h4><span>Week ' + c.week + '</span></h4>' + wk + '<p>All five lessons are done this week. Check your report card!</p>';
      const host = L_.hostOf(cur.id), left = k.tasks.filter(x => !CLg.taskDone(c, k.d, x)).length, rd = CLg.READING, rdn = have(rd, c);
      const rdRow = k.M && cur !== last ? '<li class="soon' + (rdn >= rd.n ? ' ok' : '') + '"><i class="bx"></i><span>' + esc(rd.text) + ' <small>(needed for lesson ' + CLg.LESSONS.length + ')</small></span><em>' + Math.min(rdn, rd.n) + '/' + rd.n + '</em><button type="button" class="sch-chalk" data-go="books" data-tab="books">Go</button></li>' : '';
      return '<h4><span>' + esc(cur.name) + (host ? ' <small>hosted by ' + esc(host.name) + '</small>' : '') + '</span><small>Week ' + c.week + '</small></h4>' + wk + '<ul class="sch-hw">' + k.tasks.map((tk, ti) => {
        const dn = CLg.taskDone(c, k.d, tk), pri = !dn && k.tasks.findIndex(x => !CLg.taskDone(c, k.d, x)) === ti; return '<li class="' + (dn ? 'ok' : '') + '"><i class="bx"></i><span>' + esc(tk.text) + '</span>' + (tk.n && k.M ? '<em>' + Math.min(have(tk, c), tk.n) + '/' + tk.n + '</em>' : '') + '<button type="button" class="sch-chalk' + (pri ? ' go' : '') + '" data-go="' + (tk.tool || '') + '" data-tab="' + (tk.tab || '') + '"' + (tk.prep ? ' data-prep="' + tk.id + '"' : '') + '>Go</button></li>'; }).join('') +
        rdRow + '</ul>' + (k.M ? '<p class="sch-note">Counts from when this lesson opened.</p>' : '') + '<button type="button" class="sch-chalk go" data-fin="1"' + (ok ? '' : ' disabled') + '>Hand in homework</button>' + (ok ? '' : '<p class="sch-note">' + lockT('Hand in homework', 'finish the ' + left + ' task' + (left === 1 ? '' : 's') + ' above') + '</p>');
    };
    // open a lesson of the opponent types (Opponents.open): a Start here lesson is drawn in a frame; the others jump to their tab, which lands in the frame of the room you are in (ctx.onShow)
    const learn = (ref, back, bg, helper) => {
      const O = root.Opponents; if (!O || !O.open || !ref) return;
      if (ref.kind === 'start') zoom(bg === 'classroom' ? 'slate' : 'desk', bg, ref.label, back, h => { O.open(ref, { show: ctx.show, host: h, toast: t => ctxToast(t), done: () => ctxToast('Lesson finished: ' + ref.label, '&#128214;') }); return null; }, helper);
      else O.open(ref, { show: ctx.show, toast: t => ctxToast(t) });
    };
    const goTask = b => {
      const id = b.dataset.go, tab = b.dataset.tab, M = M0(), t = id && M && M.get(id), k = hwList(), pt = b.dataset.prep && k.tasks.find(x => x.id === b.dataset.prep && x.prep);
      if (pt) return learn(pt.prep, { label: 'Back to the lesson', act: () => go('classroom', { back: 1 }) }, 'classroom', 'quill');   // the rival's prep lesson itself
      if (!M && tab) { const c = loadCl(); CLg.note(c, now(), { tab }); saveCl(c); }
      const nm = t ? t.name : (tab || id), cur = k.cur && L_.hostOf(k.cur.id);
      zoom('slate', 'classroom', nm + ' on the blackboard', { label: 'Back to the lesson', act: () => go('classroom', { back: 1 }) }, h => t ? ctx.open(id, h) : ctx.renderTool(tab || id || 'gameshub', h), 'quill');
    };
    const wireBoard = () => {
      main.querySelectorAll('.sch-board [data-go]').forEach(b => { b.onclick = () => goTask(b); });
      const f = main.querySelector('.sch-board [data-fin]'); if (f) f.onclick = handIn;
    };
    const nextDraw = () => { const sl = main.querySelector('.sch-nxslot'); if (!sl) return; nxActs = []; sl.innerHTML = nextBox(goalHere('classroom')); wireNext(); };   // the Next box follows every tick of the homework
    const boardDraw = () => { const b = main.querySelector('.sch-board'); if (!b) return; b.innerHTML = boardHtml(); wireBoard(); nextDraw(); };
    const HOSTSAY = { pip: 'You finished my lesson! I was nervous, but it was fun.', ada: 'My lesson is done! That felt like a good song.', mei: 'Homework in! I put a star next to your name on my list.', ryo: 'You finished it. Fine. Not bad. I noticed.' };
    const handIn = () => {
      const c = loadCl(), s = loadS(), res = L_.handIn(c, s, now()); if (!res) return;
      const line = CLg.story(c); if (c.wrap) c.wrap = 0; saveCl(c); saveS(s);
      const lines = [['quill', 'happy', line, 'cheer']], h = res.host, f = res.friend;
      if (h) lines.push([h.id, 'happy', HOSTSAY[h.id] || 'Thanks for doing my lesson!']);
      const extra = []; if (!res.rolled) extra.push('Lesson ' + (CLg.lessonNo(c) - 1) + ' of ' + CLg.LESSONS.length + ' handed in.'); if (f && f.gain) extra.push('Friendship with ' + h.name + ' +' + f.gain + (f.up ? '. Level ' + f.lv + ': ' + L_.LV_NAMES[f.lv - 1] + '!' : '.')); if (f && f.up && L_.scenesOf(s, c.week, h.id).some(x => x.status === 'new')) extra.push('A new story scene is unlocked.');
      if (res.rolled) extra.push('Week ' + res.week + ' is over. Your report card is ready, and the festival is open.');
      if (extra.length) lines.push(['narr', '', extra.join(' ')]);
      go('classroom', { lines, report: res.report });
    };
    const placement = host => {   // "Start here" from Classroom: a start level picked once (store 'startlevel'); the lessons and trials run in this frame
      let stop = null; const end = () => { if (typeof stop === 'function') { try { stop(); } catch (e) { } } stop = null; };
      const sayp = t => '<div class="sch-card" style="background:#fff3f7">' + esc(t) + '</div>', st = AP.store, BS = root.BoardSense;
      const draw = msg => {
        end();
        try {
          const sv = CLg.getStart(st), av = CLg.picks(root), p = sv && CLg.PICKS.find(x => x.id === sv.pick), r = sv && sv.result; let h = '<h3>Start here</h3>';
          if (!p) h += sayp(CLg.HELLO) + av.map(x => '<p><button type="button" class="sch-btn sm" data-sl="pick" data-p="' + x.id + '">' + esc(x.name) + '</button> ' + esc(x.desc) + '</p>').join('');
          else {
            h += sayp(p.line) + '<p>Your level: <b>' + esc(p.name) + '</b> <a href="#" data-sl="change">Change level</a></p>'; if (msg) h += '<p>' + esc(msg) + '</p>';
            if (av.indexOf(p) < 0) h += '<p>This part is not available here yet.</p>';
            else if (p.id === 'beginner') { const SL = root.StartLessons, pr = SL.progress() || {}, nx = SL.next(), lsn = SL.list() || [], ni = lsn.findIndex(l => l.id === nx); h += '<p>Lessons done: ' + (pr.done || 0) + ' / ' + (pr.total || lsn.length) + '</p><ul>' + lsn.map((l, i) => '<li>' + (nx == null || i < ni ? '&#10003; ' : '') + esc(l.name) + '</li>').join('') + '</ul>' + (nx != null ? '<button type="button" class="sch-btn" data-sl="cont">Continue</button>' : '<p>All start lessons done.</p>'); }
            else if (p.id === 'rules') h += r ? '<p>Entrance trial ' + (r.skipped ? 'skipped' : 'done: level ' + esc(r.level)) + '.</p>' : '<button type="button" class="sch-btn" data-sl="trial">Start the entrance trial</button>';
            else if (p.id === 'intermediate') h += '<button type="button" class="sch-btn" data-sl="bs">Open Board Sense</button>';
            else if (!r) h += '<button type="button" class="sch-btn" data-sl="test">Take the test</button>';
            else { const sg = CLg.suggest(r, av), q = sg && CLg.PICKS.find(x => x.id === sg); h += '<p>Test result: ' + esc(r.level) + (r.rating != null ? ' (rating ' + esc(r.rating) + ')' : '') + '.</p>' + (q ? '<p>I would start you at ' + esc(q.name) + '. <button type="button" class="sch-btn sm" data-sl="pick" data-p="' + q.id + '">Accept</button></p>' : ''); }
          }
          host.innerHTML = '<div class="sch-crs">' + h + '</div>';
        } catch (e) { host.innerHTML = '<p>The placement desk is closed right now.</p>'; }
      };
      const mnt = fn => { end(); host.innerHTML = '<div></div>'; try { stop = fn(host.firstChild); } catch (e) { draw('That part could not start.'); } };
      host.onclick = e => {
        const b = e.target.closest('[data-sl]'); if (!b) return; e.preventDefault(); const k = b.dataset.sl;
        if (k === 'pick') { CLg.setStart(st, b.dataset.p, null); draw(); } else if (k === 'change') { CLg.setStart(st, null); draw(); }
        else if (k === 'cont') mnt(el => root.StartLessons.open(root.StartLessons.next(), el, () => draw()));
        else if (k === 'trial') { const id = CLg.placeGame(BS); mnt(el => BS.place.run(id, el, { retake: true }, () => { CLg.setStart(st, 'rules', Object.assign({ game: id }, BS.place.status(id) || { skipped: true })); draw(); })); }
        else if (k === 'bs') openTool('boardsense', 'classroom', 'slate', 'Board Sense', { label: 'Back to the lesson', act: () => go('classroom', { back: 1 }) });
        else if (k === 'test') mnt(el => root.StartInstructor.open(el, res => { CLg.setStart(st, 'advanced', res); draw(); }));
      };
      draw(); return () => { end(); host.onclick = null; };
    };
    VIEWS.classroom = a => {
      const c = loadCl(), s = loadS(), k = hwList(), cur = k.cur, host = cur && L_.hostOf(cur.id), fi = host && L_.friendInfo(s, host.id), ns = host && L_.scenesOf(s, c.week, host.id).find(x => x.status === 'locked');
      const cast = [{ id: 'quill', expr: 'neutral', pose: 'point' }].concat(host ? [{ id: host.id, expr: 'neutral', pose: 'idle' }] : []);
      const side = '<div class="sch-nxslot"></div><div class="sch-card"><h3>&#128214; Today\'s lesson</h3>' + (cur ? '<p><b>' + esc(cur.name) + '</b> &middot; lesson ' + CLg.lessonNo(c) + ' of ' + CLg.LESSONS.length + '</p>' : '<p>All lessons are done this week.</p>') + (host ? '<div class="sch-row">' + avatar(host.id, 'happy') + '<div><b>' + esc(host.name) + '</b> hosts this lesson<br><span class="sch-heart">' + heartStr(fi.lv) + '</span> <small>' + L_.LV_NAMES[fi.lv - 1] + '</small></div></div><p class="sch-small">Gives: +' + K.fLesson + ' friendship with ' + esc(host.name) + ' when you hand in this lesson.</p>' + (ns ? '<p class="sch-small">' + L_.sceneLock(s, c.week, ns.scene) + '</p>' : '') : '') + '</div>' +
        '<div class="sch-card"><h3>&#127979; Placement desk</h3><p class="sch-small">New to chess, or not sure where you stand? Get lessons, a short trial or a test to start from. It is not graded and it does not change your homework.</p><button type="button" class="sch-btn sm' + (CLg.getStart(AP.store) ? ' alt' : '') + '" data-place="1">Open the placement desk</button></div>' +
        '<div class="sch-card"><h3>&#128197; This week</h3>' + weekChips(c, cur, tt()) + '</div>';
      const st = sceneWrap('classroom', cast, side, { cr: true, pos: host ? [-2, 76] : [8], board: '<div class="sch-board"></div>' });
      boardDraw(); const pb = main.querySelector('[data-place]'); if (pb) pb.onclick = () => zoom('slate', 'classroom', 'Placement desk', { label: 'Back to the lesson', act: () => go('classroom', { back: 1 }) }, h => placement(h), 'quill');
      useHookInit();
      if (a.lines) playLines(st, a.lines, () => { if (a.report) asks(st, 'Report card day!', [{ label: 'Open report card', act: () => go('report', { week: a.report.week }) }, { label: 'To the festival', act: () => go('festival') }]); else boardDraw(); });
      else if (!a.back) { const ok = cur && CLg.hwDone(c, k.d); say(st, 'quill', ok ? 'happy' : 'neutral', cur ? (ok ? 'Homework is complete. Press "Hand in homework" on the blackboard.' : 'Open your notebooks. Press "Go" beside a task and the tool opens on the blackboard.') : 'Five lessons done this week. Splendid.', ok ? 'cheer' : 'point'); }
      else say(st, 'quill', 'neutral', 'Back at your desk. Take your time.', 'point');
      if (a.place && pb) pb.onclick();   // sent here from the Gate by "New to chess?"
    };
    const heartStr = lv => '<b>' + '&#9829;'.repeat(lv) + '</b>' + '&#9829;'.repeat(5 - lv);
    const useHookInit = () => { const k = hwList(), st = {}; k.tasks.forEach(t => { st[t.id] = CLg.taskDone(k.c, k.d, t); }); lastDone = st; };

    /* ----- LIBRARY ----- */
    const deskBtn = (id, label, sub, icon) => '<div class="sch-row"><span style="font-size:22px">' + icon + '</span><div><b>' + label + '</b><br><small>' + sub + '</small></div><button type="button" class="sch-btn sm" data-tool="' + id + '">Open</button></div>';
    VIEWS.library = a => {
      const c = loadCl(), s = loadS(), M = M0(), rd = CLg.READING, rdn = have(rd, c), tot = CLg.LESSONS.length;
      const open = id => { const t = M && M.get(id); zoom('desk', 'library', t ? t.name : id, { label: 'Back to the library', act: () => go('library', { back: 1 }) }, h => t ? ctx.open(id, h) : ctx.renderTool(id, h), 'pip'); };
      const g = rdn < rd.n ? { what: rd.text, where: 'Library books, on the right', why: 'You need it to hand in lesson ' + tot + ' of the week', goLabel: 'Open books', act: () => open('books') } : goalHere('library');
      const side = nextBox(g) + '<div class="sch-card"><h3>&#128218; The shelves</h3>' + deskBtn('books', 'Library books', 'Read a book from the library', '&#128214;') + deskBtn('courses', 'Courses', 'Take a course lesson', '&#127979;') + deskBtn('openings', 'Opening shelf', 'Study openings', '&#9822;') + deskBtn('endgames', 'Endgame shelf', 'Study endgames', '&#9812;') + '<p class="sch-small">Gives: a book is your weekly reading. Course lessons and the Opening and Endgame shelves count for homework too.</p></div>' +
        '<div class="sch-card"><h3>&#128278; Weekly reading</h3><p>' + (rdn >= rd.n ? '&#10003; Done this week. Pip nods.' : esc(rd.text) + ' (' + Math.min(rdn, rd.n) + '/' + rd.n + '). You need it to hand in lesson ' + tot + '.') + '</p></div>' + (L_.newScenes(s, c.week).some(x => x.who === 'pip') ? '<div class="sch-card"><h3>&#128172; Pip</h3>' + sceneButtons(s, c, 'pip') + '</div>' : '');
      const st = sceneWrap('library', [{ id: 'pip', expr: 'neutral', pose: 'hold' }, { id: 'mei', expr: 'happy', pose: 'wave' }], side, { pos: [14, 58] });
      main.querySelectorAll('[data-tool]').forEach(b => { b.onclick = () => open(b.dataset.tool); }); wireScenes('library'); wireNext();
      if (a.back) say(st, 'pip', 'happy', 'Welcome back. Take your time with the book.'); else playLines(st, [['pip', 'neutral', 'Shh... welcome to the library. ' + (rdn >= rd.n ? 'You already did your weekly reading. Very good.' : 'This week\'s reading is not done yet. Any book counts.')], ['mei', 'happy', 'I am only here to return a book! Okay, and to chat. Quietly!', 'wave']]);
    };

    /* ----- CLUB ROOM ----- */
    VIEWS.club = a => {
      const s = loadS(), c = loadCl(), M = M0(), ci = L_.clubInfo(s), lead = ci ? ci.club.leader : 'ada', clubTools = ci ? ci.club.tools : [], ln = L_.castOf(lead).name;
      const open = id => { const t = M && M.get(id); zoom('desk', 'club', t ? t.name : id, { label: 'Back to the club room', act: () => go('club', { back: 1 }) }, h => t ? ctx.open(id, h) : ctx.renderTool(id, h), lead); };
      const first = ci && M ? clubTools.find(x => M.get(x)) : null;
      const g = !ci ? { what: 'Join a club', where: 'the Clubs list below', why: 'Each real use of its tools is +1 club point, and each new rank gives +' + K.fClub + ' friendship with its leader' } : first ? { what: 'Use one club tool', where: 'Club work, on the right', why: '+1 club point each time you really use it', goLabel: 'Open ' + M.get(first).name, act: () => open(first) } : goalHere('club');
      const clubsCard = '<div class="sch-card"><h3>&#128221; Clubs</h3><p class="sch-small">Gives: 1 club point for each real use of its tools, and +' + K.fClub + ' friendship with its leader for each new rank.</p>' + L_.CLUBS.map(cb => '<div class="sch-row"><span style="font-size:22px">' + cb.icon + '</span><div><b>' + esc(cb.name) + '</b><br><small>' + esc(cb.desc) + ' Led by ' + esc(L_.castOf(cb.leader).name) + '.</small></div>' + (s.club === cb.id ? '<span class="sch-tag">MEMBER</span>' : '<button type="button" class="sch-btn sm alt" data-join="' + cb.id + '">Join</button>') + '</div>').join('') + '</div>';
      const side = nextBox(g) + (ci ? '' : clubsCard) + '<div class="sch-card"><h3>' + (ci ? ci.club.icon + ' ' + esc(ci.club.name) : 'Choose a club') + '</h3>' + (ci ? '<p>Rank: <b>' + ci.rank + '</b> &middot; ' + ci.pts + ' club points' + (ci.max ? '' : ' (next rank at ' + ci.next + ')') + '</p><div class="sch-bar"><i style="width:' + Math.round(ci.into / ci.span * 100) + '%"></i></div><p class="sch-small">Led by ' + esc(ln) + '. 1 point for each real use of: ' + clubTools.map(x => M ? M.get(x).name : x).join(', ') + '. Each new rank gives +' + K.fClub + ' friendship with ' + esc(ln) + '.</p>' : '<p class="sch-small">Pick one from the Clubs list. Its tools give you club points when you really use them.</p>') + '</div>' +
        (ci && M ? '<div class="sch-card"><h3>' + ci.club.icon + ' Club work: use one to earn club points</h3>' + clubTools.filter(x => M.get(x)).map(x => deskBtn(x, esc(M.get(x).name), 'Gives +1 club point for each real use', ci.club.icon)).join('') + '</div>' : '') +
        '<div class="sch-card"><h3>&#9822; Club room games</h3>' + deskBtn('boardsense', 'Board Sense', 'The Board Sense games', '&#128065;') + deskBtn('challenges', 'Challenges', 'Mini challenges', '&#127942;') + '</div>' + (ci ? clubsCard : '');
      const st = sceneWrap('club', [{ id: lead, expr: 'happy', pose: ci ? 'idle' : 'wave' }], side, { pos: [37] });
      main.querySelectorAll('[data-tool]').forEach(b => { b.onclick = () => open(b.dataset.tool); });
      main.querySelectorAll('[data-join]').forEach(b => { b.onclick = () => { const s2 = loadS(); L_.joinClub(s2, b.dataset.join, Date.now()); saveS(s2); go('club', { joined: b.dataset.join }); }; }); wireNext();
      const nm = ln;
      if (a.joined) say(st, lead, 'happy', 'Welcome to the ' + L_.clubOf(a.joined).name + '! Pick something under Club work on the right and use it for real. Every use is a point, and points raise your rank.', 'cheer');
      else if (a.back) say(st, lead, 'happy', 'Back at the club room!');
      else say(st, lead, ci ? 'happy' : 'neutral', ci ? 'Welcome back, ' + ci.rank + '. Use something under Club work to earn your next point.' : 'This is the club room! Pick a club from the list. ' + nm + ' will show you around.', ci ? 'idle' : 'wave');
    };

    /* ----- ROOFTOP: bot games against classmates ----- */
    const TCS = [['600+5', 'Rapid 10+5'], ['300+3', 'Blitz 5+3'], ['900+10', 'Long 15+10']];
    const tcSel = '<select class="sch-tc">' + TCS.map(t => '<option value="' + t[0] + '">' + t[1] + '</option>').join('') + '</select>';
    const afterGame = (id, res, fest) => {
      const r = L_.resOf(res); if (!r) return go(fest ? 'festival' : 'rooftop');
      const c = loadCl(), s = loadS(), first = !L_.met(s, id); let f, end = null;
      if (fest) { const o = L_.festivalGame(s, fest, id, r); f = o && o.friend; end = o && o.end; } else f = L_.botResult(s, c.week, id, r);
      L_.metMark(id); saveS(s); const nm = L_.castOf(id).name, re = REACT[id][r], extra = [], qn = L_.afterNote(id, r, first);
      if (f) { extra.push('Friendship with ' + nm + ' +' + (f.gain + (fest ? K.fFest : 0)) + (f.up ? '. Level ' + f.lv + ': ' + L_.LV_NAMES[f.lv - 1] + '!' : '.')); if (f.up && L_.scenesOf(s, c.week, id).some(x => x.status === 'new')) extra.push('A new story scene is unlocked.'); }
      if (end) extra.push('The festival is over. Your trophy: ' + end.tier + '!');
      go(fest ? 'festival' : 'rooftop', { lines: [[id, re[0], re[1], r === 'W' ? 'idle' : 'cheer']].concat(qn ? [['quill', r === 'W' ? 'happy' : 'neutral', qn.text, 'point']] : [], extra.length ? [['narr', '', extra.join(' ')]] : []), focus: id });
    };
    const startGame = (id, tc, fest) => {
      const c = L_.castOf(id), cl = loadCl(), rating = L_.botRating(id, cl.week);
      zoom('desk', fest ? 'festival' : 'rooftop', 'Game vs ' + c.name + ' (rated about ' + rating + ')', { label: fest ? 'Back to the festival' : 'Back to the rooftop', act: () => go(fest ? 'festival' : 'rooftop') }, host => {
        Promise.resolve(ctx.playBot(host, { name: c.name, rating, tc: tc || K.tc, color: 'random', flag: '♞', country: 'School', label: 'School, ' + c.name, type: L_.typeOf(id) ? c.type : undefined })).then(res => { if (!dead && view !== 'zz') afterGame(id, res, fest); }, () => { if (!dead) go(fest ? 'festival' : 'rooftop'); });
        return null; }, id);
    };
    const classCard = (s, c, m, fest, ord) => { const ci = L_.cardInfo(s, m.id, c.week), fi = L_.friendInfo(s, m.id), h = s.h2h[m.id] || { w: 0, d: 0, l: 0 }; const fg = fest ? (s.fest[fest].games.find(g => g.opp === m.id)) : null;
      return '<div class="sch-row">' + avatar(m.id, 'neutral') + '<div><b>' + esc(m.name) + '</b> <small>~' + L_.botRating(m.id, c.week) + (m.id === ord[0].id ? ', easiest' : m.id === ord[ord.length - 1].id ? ', hardest' : '') + '</small>' + (m.visitor ? ' <span class="sch-tag">VISITOR</span>' : '') + (ci && ci.rival ? ' <span class="sch-tag">RIVAL THIS WEEK</span>' : '') + '<br><span class="sch-heart">' + heartStr(fi.lv) + '</span> <small>W' + h.w + ' D' + h.d + ' L' + h.l + '</small>' + (ci ? '<br><small>' + esc(ci.label) + ' &middot; always plays the ' + esc(ci.opening) + '</small><br><small>' + (ci.seen ? 'Weak spot: ' + esc(ci.weak) : ci.weakLock) + '</small>' : '') + '</div><div class="sch-acts">' + (fg ? '<span class="sch-tag">' + fg.res + '</span>' : '<button type="button" class="sch-btn sm" data-play="' + m.id + '">Play</button>') + (ci && ci.learn ? '<button type="button" class="sch-btn sm alt" data-learn="' + m.id + '" title="' + esc(ci.learn.ref.label) + '">' + ci.learn.text + '</button>' : '') + '</div></div>'; };
    const wireLearn = (fest) => main.querySelectorAll('[data-learn]').forEach(b => { b.onclick = () => { const ci = L_.cardInfo(loadS(), b.dataset.learn, loadCl().week); if (ci && ci.learn) learn(ci.learn.ref, { label: 'Back to the ' + (fest ? 'festival' : 'rooftop'), act: () => go(fest ? 'festival' : 'rooftop', { back: 1 }) }, fest ? 'festival' : 'rooftop', b.dataset.learn); }; });
    VIEWS.rooftop = a => {
      const c = loadCl(), s = loadS(), cm = L_.classmates(), vis = L_.visitorsHere(s, c.week), ord = vis.concat(cm), unmet = vis.filter(v => !L_.met(s, v.id)), cast = ord.map(m => ({ id: m.id, expr: m.id === a.focus ? 'happy' : 'neutral', pose: 'idle' }));
      const side = nextBox(goalHere('rooftop')) + '<div class="sch-card"><h3>&#127857; Lunch break games</h3><p class="sch-small">Pick a classmate for a real game. Each card shows the opening they play; the weak spot shows after your first game with them. Gives: your Games grade, +' + K.fPlay + ' friendship (+' + K.fWin + ' more for a win, +' + K.fDraw + ' for a draw) and a head-to-head record. Clock: ' + tcSel + '</p>' + ord.map(m => classCard(s, c, m, 0, ord)).join('') + '</div>' +
        (L_.newScenes(s, c.week).length ? '<div class="sch-card"><h3>&#128172; Chat</h3>' + sceneButtons(s, c) + '</div>' : '');
      const st = sceneWrap('rooftop', cast, side); wireScenes('rooftop'); wireNext(); wireLearn(0);
      main.querySelectorAll('[data-play]').forEach(b => { b.onclick = () => startGame(b.dataset.play, main.querySelector('.sch-tc').value, 0); });
      if (a.lines) playLines(st, a.lines, () => { });
      else if (unmet.length && !a.back) playLines(st, [[unmet[0].id, 'happy', unmet[0].intro, 'wave'], ['mei', 'happy', 'Lunch time! Each card shows what they play. Press "Learn it first" to get ready, or just play.', 'wave']], () => { });
      else say(st, 'mei', 'happy', 'Lunch time! Pick a classmate and play. Each card shows what they play. Ryo is the toughest.', 'wave');
    };

    /* ----- FESTIVAL ----- */
    const TROPHY = { gold: '&#129351;', silver: '&#129352;', bronze: '&#129353;', ribbon: '&#127895;' };
    VIEWS.festival = a => {
      const c = loadCl(), s = loadS(), cm = L_.classmates(), fw = L_.festivalWeek(s), f = fw != null ? s.fest[fw] : null, wait = L_.festivalQueue(s).length - 1, nPlayed = f ? f.games.length : 0, g = goalHere('festival');
      let side;
      if (f) side = nextBox(g) + '<div class="sch-card"><h3>&#127887; Festival of week ' + fw + '</h3><p class="sch-small">One game against each classmate, and each plays a different style (see the cards). Win = 1 point, draw = half. 3 points gold, 2 silver, 1 bronze. Gives: a trophy for your shelf, and +' + K.fFest + ' friendship on top for each classmate you play. Clock: ' + tcSel + '</p><p class="sch-small">This festival stays open until you play it.' + (wait > 0 ? ' ' + wait + ' more festival' + (wait === 1 ? ' is' : 's are') + ' waiting after it, oldest first.' : '') + '</p>' + cm.map(m => classCard(s, c, m, fw, cm)).join('') + (nPlayed ? '<p><button type="button" class="sch-btn alt sm" data-end="1">Finish early</button></p>' : '') + '</div>';
      else side = nextBox(g) + '<div class="sch-card"><h3>&#127887; The festival</h3><p>' + lockT('The festival', 'hand in all five lessons of a week (you are on lesson ' + CLg.lessonNo(c) + ' of ' + CLg.LESSONS.length + ')') + '</p><p class="sch-small">It opens at once. Then every classmate wants a game, and the trophy is yours to win.</p></div>';
      side += '<div class="sch-card"><h3>&#127942; Trophy shelf</h3>' + (s.trophies.length ? s.trophies.map(t => '<div class="sch-row"><span style="font-size:26px">' + TROPHY[t.tier] + '</span><div>Week ' + t.week + ': <b>' + t.tier + '</b> <small>' + t.pts + ' points</small></div></div>').join('') : '<p class="sch-small">Empty so far. Each festival adds one trophy. They are for your record.</p>') + '</div>';
      const st = sceneWrap('festival', [{ id: 'ada', expr: 'happy' }, { id: 'mei', expr: 'happy', pose: 'wave' }, { id: 'ryo', expr: 'smug' }, { id: 'pip', expr: 'happy' }], side); wireNext(); wireLearn(1);
      main.querySelectorAll('[data-play]').forEach(b => { b.onclick = () => startGame(b.dataset.play, main.querySelector('.sch-tc').value, fw); });
      const eb = main.querySelector('[data-end]'); if (eb) eb.onclick = () => { if (!eb.dataset.sure) { eb.dataset.sure = 1; eb.textContent = 'You played ' + nPlayed + ' of ' + cm.length + '. Press again to end it'; return; } const s2 = loadS(), e = L_.festivalEnd(s2, fw); saveS(s2); go('festival', { lines: [['mei', 'happy', 'And that is the festival! The trophy goes to... you. A ' + e.tier + ' one!', 'cheer']] }); };
      if (a.lines) playLines(st, a.lines, () => { }); else playLines(st, f ? [['mei', 'happy', 'Welcome to the festival of week ' + fw + '! Every classmate is here. Choose who to play first.', 'cheer'], ['ryo', 'smug', 'I will take you last. The best always play last.']] : [['mei', 'neutral', 'The festival opens as soon as you hand in lesson 5 of a week. Then the stalls open!', 'wave']], () => { });
    };

    /* ----- PAGES: timetable, report card, classmates ----- */
    VIEWS.timetable = () => {
      const c = loadCl(), s = loadS(), t = tt(), cur = CLg.current(c, now()), g = goalHere('timetable');
      const rows = L_.PERIODS.map(p => '<tr><th>' + p.time + '<br><small>' + esc(p.name) + '</small></th>' + t.week.map(d => {
        const dn = d.lesson && c.done[d.lesson], today = d.day === t.day;
        if (p.id === 'lesson') return '<td class="' + (dn ? 'ok ' : '') + (today ? 'today' : '') + '">' + (d.host ? '<span class="av">' + avatar(d.host, 'neutral').replace(/<span[^>]*>|<\/span>/g, '') + '</span>' : '') + '<b>' + esc(d.name) + '</b>' + (dn ? ' &#10003;' : '') + '</td>';
        if (p.id === 'reading') return '<td class="' + (today ? 'today' : '') + '">' + (d.reading ? 'Reading due' : '&mdash;') + '</td>';
        return '<td class="' + (today ? 'today' : '') + '">' + (p.id === 'lunch' ? 'Games' : p.id === 'club' ? 'Club' : 'Gate') + '</td>'; }).join('') + '<td class="fest">' + (p.id === 'lesson' ? '&#127887; Report card and festival' : '') + '</td></tr>').join('');
      main.innerHTML = '<div class="sch-page">' + nextBox(g) + '<div class="sch-paper"><h2>&#128467; Timetable &middot; Week ' + c.week + '</h2><div style="overflow:auto"><table class="sch-tt"><tr><th></th>' + t.week.map(d => '<th>' + d.day + '</th>').join('') + '<th>Then</th></tr>' + rows + '</table></div>' +
        '<p>' + (cur ? 'Next up: <b>' + esc(cur.name) + '</b> (lesson ' + CLg.lessonNo(c) + ' of ' + CLg.LESSONS.length + '). ' : 'All five lessons are done this week. ') + 'Hand in lesson 5 on any day and your <b>report card</b> is written from your real puzzles, Board Sense rounds and games of the week. The festival opens at once.</p><p class="sch-small">One lesson a day is a calm pace, not a rule: you can hand in more than one a day, or catch up later. The board always shows the next lesson you have not handed in. Only the Lesson row is homework; the other rows are ideas for when to visit a room.</p></div></div>';
      wireNext();
    };
    VIEWS.report = a => {
      const s = loadS(), c = loadCl(); const rs = s.reports, r = (a.week && rs.find(x => x.week === a.week)) || rs[rs.length - 1];
      if (!r) { main.innerHTML = '<div class="sch-page">' + nextBox(goalHere('report')) + '<div class="sch-paper"><h2>&#128203; Report card</h2><p>' + lockT('Your report card', 'hand in all five lessons of a week (you are on lesson ' + CLg.lessonNo(c) + ' of ' + CLg.LESSONS.length + ')') + '</p><p><b>What the grades will use</b></p><ul><li>Tactics: puzzles you solved clean (no hints, no mistakes)</li><li>Board Vision: the average score of your Board Sense rounds</li><li>Games: your wins and draws against classmates</li><li>Homework: lessons handed in</li></ul><p class="sch-small">Doing more raises the grade: a few tries can only reach a C.</p></div></div>'; wireNext(); return; }
      const gr = x => '<span class="sch-gr g' + (x || '-') + '" style="border-color:currentColor">' + (x || '-') + '</span>';
      main.innerHTML = '<div class="sch-page">' + nextBox(goalHere('report')) + '<div class="sch-paper"><h2>&#128203; Report card &middot; Week ' + r.week + (r.late ? ' <small>(from before report cards)</small>' : '') + '</h2><div class="sch-rc"><div>' + r.subjects.map(x => '<div class="sch-row">' + gr(x.grade) + '<div><b>' + x.name + '</b><br><small>' + esc(x.detail) + '</small></div></div>').join('') + '<div class="sch-row">' + gr(r.letter) + '<div><b>Overall</b> &middot; average ' + (r.gpa == null ? '-' : r.gpa.toFixed(2)) + ' / 4<br><small>Class rank ' + r.rank + ' of ' + r.of + '</small></div></div></div>' +
        '<div><h3 style="margin:0 0 6px;color:var(--navy)">Class rank</h3>' + r.table.map((x, i) => '<div class="sch-row' + (x.me ? ' now' : '') + '"><span class="tm">#' + (i + 1) + '</span><div>' + (x.me ? '<b>You</b>' : esc(x.name)) + '<div class="sch-bar teal"><i style="width:' + Math.round(x.gpa / 4 * 100) + '%"></i></div></div><small>' + x.gpa.toFixed(2) + '</small></div>').join('') + '<div class="sch-row">' + avatar('quill', r.letter === 'F' ? 'sad' : 'happy') + '<div><i>"' + esc(r.comment) + '"</i><br><small>Miss Quill</small></div></div></div></div>' +
        '<p class="sch-small">To raise a grade next week: Tactics = solve puzzles clean. Board Vision = play Board Sense rounds. Games = win or draw on the Rooftop. Homework = hand in all five lessons. A few tries can only reach a C.</p>' +
        (rs.length > 1 ? '<p>Other weeks: ' + rs.map(x => '<button type="button" class="sch-btn sm ' + (x.week === r.week ? '' : 'alt') + '" data-wk="' + x.week + '">W' + x.week + ' ' + (x.letter || '-') + '</button>').join(' ') + '</p>' : '') + '</div></div>';
      main.querySelectorAll('[data-wk]').forEach(b => { b.onclick = () => go('report', { week: +b.dataset.wk }); }); wireNext();
    };
    VIEWS.yearbook = () => {
      const s = loadS(), c = loadCl(), card = m => { const fi = L_.friendInfo(s, m.id), h = s.h2h[m.id] || { w: 0, d: 0, l: 0 }, ti = L_.cardInfo(s, m.id, c.week);
        return '<div class="sch-card"><div class="sch-row">' + avatar(m.id, 'happy', 'lg') + '<div><b>' + esc(m.name) + '</b> <span class="sch-small">' + esc(m.role) + '</span><br><small>' + esc(m.blurb) + '</small>' + (ti ? '<br><small>' + esc(ti.label) + ' &middot; always plays the ' + esc(ti.opening) + '</small>' : '') + '</div></div>' +
          '<p><span class="sch-heart">' + heartStr(fi.lv) + '</span> <b>' + L_.LV_NAMES[fi.lv - 1] + '</b> <small>(' + fi.pts + ' points' + (fi.max ? '' : ', next at ' + fi.next) + ')</small></p><div class="sch-bar"><i style="width:' + Math.round(fi.into / fi.span * 100) + '%"></i></div>' +
          '<p class="sch-small">Rated about ' + L_.botRating(m.id, c.week) + ' &middot; your games: W' + h.w + ' D' + h.d + ' L' + h.l + ' &middot; hosts ' + m.hosts.map(x => CLg.LESSONS.find(l => l.id === x).name).join(', ') + '</p>' +
          L_.scenesOf(s, c.week, m.id).map(x => x.status === 'locked' ? '<div class="sch-row sch-lock"><span>&#128274;</span><div><small>' + L_.sceneLock(s, c.week, x.scene) + '</small></div></div>' : '<div class="sch-row"><span>' + (x.status === 'new' ? '&#10024;' : '&#128214;') + '</span><div>' + esc(x.scene.title) + '</div><button type="button" class="sch-btn sm ' + (x.status === 'new' ? '' : 'alt') + '" data-scene="' + x.scene.id + '">' + (x.status === 'new' ? 'Read' : 'Again') + '</button></div>').join('') + '</div>'; };
      main.innerHTML = '<div class="sch-page">' + nextBox(goalHere('yearbook')) + '<h2 style="color:var(--navy);margin:4px 0 10px">&#128172; Classmates</h2><p class="sch-small">Friendship grows when you play a classmate or finish a lesson they host. Each new level unlocks a story scene, as the story weeks go on.</p><div class="sch-grid"><div class="sch-card"><div class="sch-row">' + avatar('quill', 'happy', 'lg') + '<div><b>Miss Quill</b> <span class="sch-small">Teacher</span><br><small>Runs the chess club. Strict about homework, soft about people.</small></div></div></div>' + L_.classmates().map(card).join('') + '</div></div>';
      wireScenes('yearbook'); wireNext();
    };

    /* ----- start and cleanup ----- */
    useHook(); go(arg && arg.view || 'gate');
    return () => { dead = true; vnStop(); stopTool(); if (offUse) offUse(); clearInterval(skyT); X.dispose(); rootEl.classList.remove('sch-root'); rootEl.innerHTML = ''; if (styleEl && styleEl.parentNode) styleEl.remove(); };
  };

  /* ====================== register ====================== */
  // records for the report card come from the same real events as the homework: Board Sense rounds, clean puzzle solves (bot games are noted when played here)
  const active = () => { const M = root.ChessMode; return !!(M && M.cur && M.cur().id === 'classroom'); };
  const attach = () => {
    try {
      const b = A() && A().bus; if (!b || !b.on) return false; if (b.__school) return true; b.__school = 1;
      const wk = () => { try { return (A().store.get('classroom', null) || {}).week || 1; } catch (e) { return 1; } };
      const put = ev => { if (!active()) return; try { const s = root.SchoolLogic.norm(A().store.get(KEY, null)); root.SchoolLogic.note(s, wk(), ev); A().store.set(KEY, s); } catch (e) { } };
      b.on('bs:roundEnd', e => put({ k: 'bs', score: e && e.score })); b.on('puzzle', e => put({ k: 'puz', clean: !!(e && e.clean) })); return true;
    } catch (e) { return false; }
  };
  if (!attach() && root.addEventListener) root.addEventListener('load', attach, { once: true });
  const DEF = { id: 'classroom', name: 'Classroom', label: 'School', icon: '🏫', desc: 'An anime school: a timetable, homework, report cards, friends, clubs and a festival every week.', special: 1, css: scope(CSS), vars: { bg: '#fdf3ec', panel: '#fffaf3', panel2: '#fdeedd', line: '#e2c7ae', text: '#3b2f3a', mute: '#8a7280', acc: '#e8588a', onacc: '#fff', sqL: '#f1ead2', sqD: '#5f8a74' }, mount, ways: (host, ctx) => mount(host, ctx) };
  if (root.ChessMode) root.ChessMode.register(DEF);
  root.SchoolLogic.DEF = DEF;
})();
