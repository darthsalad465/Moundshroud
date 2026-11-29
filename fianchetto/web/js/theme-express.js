// Night Express (special theme): a sleeper train through the great chess cities. The journey is the core mechanic.
// Part 1 (pure, no DOM): ExpressLogic = route, stop tasks, champion strength, ticket punching, branch lines, passengers, saves, day phase.
// Part 2: the UI (mount(root, ctx)): window with scenery, carriages as scenes, route map, ticket book. Art is in theme-express-art.js (ExpressArt).
// Saves (ChessApp.store): 'express-journey' (this lap), 'express-album' (stamps, postcards, passengers met: kept across laps), 'express-log' (real events: Board Sense rounds got right, passengers beaten).
// Progress comes only from real play: ModeTools.count(tool, since the stop began), Board Sense bus 'bs:roundEnd' (correct), real bot results. Facts are plain history: no quotations from real people.
// Self-check: node tools/express-logic-test.js, node tools/express-art-test.js, node tools/express-ui-test.js (screens, with a fake page)
(function (root) {
  'use strict';
  const K = {
    base: 600, top: 2200, curve: 1.1, baseBelow: 450, topAbove: 800,   // champion rating along the route: base -> top (set from your rating when the journey starts)
    easePerLoss: 50, easeMax: 150, lapBonus: 100, minRating: 400, maxRating: 2400, minPlies: 8, tc: '600+5', logKeep: 500, spurStep: 0.6
  };
  const T = (id, tool, n) => ({ id, tool, n });
  const BS = (id, n) => ({ id, kind: 'bsok', n }), BW = (id, n) => ({ id, kind: 'botwin', n });
  const OR = (id, ...alts) => ({ id, any: alts.map(a => ({ tool: a[0], n: a[1] })) });
  const E = (tool, n) => ({ tool, n });

  /* ---------- the route: 14 main stops (champion strength rises along it), 5 branch lines (one stop each) ---------- */
  const STOPS = [
    { id: 'hastings', name: 'Hastings', country: 'England', region: 'coast', sym: 'pier', tag: 'Pillsbury and the seaside congress',
      facts: ['Hastings 1895 was a famous tournament. The American Harry Nelson Pillsbury, aged 22, won it ahead of Chigorin, Lasker and Tarrasch.', 'Twenty-two players took part in 1895. Each played every other player once, 21 games each.', 'Hastings has held a chess congress over the winter holidays since 1920-21, one of the oldest yearly tournaments.'],
      champ: { name: 'Edda Pell', title: 'Seafront champion' }, tasks: [T('a', 'puzzles', 3), T('b', 'openings', 1), OR('c', ['books', 1], ['endgames', 1])], errand: E('smart', 2) },
    { id: 'london', name: 'London', country: 'England', region: 'plains', sym: 'tower', tag: 'The first international tournament',
      facts: ['London 1851 was the first international chess tournament. Adolf Anderssen of Germany won it.', 'The Staunton pattern of chess pieces went on sale in London in 1849, made by the firm Jaques. It is still the standard shape for tournament sets.', 'Howard Staunton, an English player, helped organise the 1851 tournament.'],
      champ: { name: 'Sir Rufus Aldgate', title: 'Divan champion' }, tasks: [T('a', 'smart', 2), T('b', 'books', 1)], errand: E('puzzles', 4) },
    { id: 'paris', name: 'Paris', country: 'France', region: 'plains', sym: 'arch', tag: 'Cafe de la Regence and FIDE',
      facts: ['The Cafe de la Regence in Paris was a famous chess cafe. The great French master Philidor played there, and so did Paul Morphy in 1858.', 'In 1858 Paul Morphy played his Opera Game in a box at the Paris opera house, against the Duke of Brunswick and Count Isouard, while the opera went on.', 'FIDE, the world chess federation, was founded in Paris in July 1924.'],
      champ: { name: 'Leonie Vasseur', title: 'Cafe champion' }, tasks: [T('a', 'puzzles', 4), BW('b', 1)], errand: E('review', 1) },
    { id: 'amsterdam', name: 'Amsterdam', country: 'Netherlands', region: 'coast', sym: 'house', tag: 'Max Euwe, World Champion 1935',
      facts: ['Max Euwe, born next to Amsterdam, became World Champion in 1935 by beating Alexander Alekhine.', 'Euwe was a mathematics teacher, and he was president of FIDE from 1970 to 1978.', 'A square in Amsterdam, the Max Euweplein, is named after him and has a giant outdoor chess board.'],
      champ: { name: 'Joost Bakker', title: 'Canal champion' }, tasks: [T('a', 'endgames', 2), T('b', 'review', 1)], errand: E('puzzles', 4) },
    { id: 'zurich', name: 'Zurich', country: 'Switzerland', region: 'alps', sym: 'peaks', tag: 'The 1953 Candidates tournament',
      facts: ['Zurich 1953 was a Candidates Tournament with 15 players. Vasily Smyslov won it and earned the right to challenge Botvinnik.', 'David Bronstein wrote a famous book about the Zurich 1953 tournament. Many players call it one of the best chess books.', 'Alexander Alekhine won the Zurich tournament of 1934.'],
      champ: { name: 'Mirjam Steiner', title: 'Lakeside champion' }, tasks: [BS('a', 3), T('b', 'smart', 2)], errand: E('openings', 2) },
    { id: 'vienna', name: 'Vienna', country: 'Austria', region: 'alps', sym: 'dome', tag: 'Steinitz and the coffee houses',
      facts: ['Wilhelm Steinitz, the first official World Champion, won the great Vienna tournament of 1873.', 'The Vienna Game is an opening that starts 1.e4 e5 2.Nc3.', 'Vienna coffee houses such as the Cafe Central were meeting places for chess players.'],
      champ: { name: 'Count Leopold Brandt', title: 'Coffee house champion' }, tasks: [T('a', 'openings', 2), OR('b', ['books', 1], ['endgames', 2])], errand: E('puzzles', 5) },
    { id: 'budapest', name: 'Budapest', country: 'Hungary', region: 'plains', sym: 'bridge', tag: 'Judit Polgar and the Olympiad',
      facts: ['Judit Polgar, born in Budapest, became a grandmaster at 15 in 1991. She was younger than Bobby Fischer had been.', 'The Budapest Gambit opening is named after the city. It starts 1.d4 Nf6 2.c4 e5.', 'Budapest hosted the 2024 Chess Olympiad. India won both the open and the women\'s team gold medals.'],
      champ: { name: 'Zsofia Kerekes', title: 'Danube champion' }, tasks: [T('a', 'puzzles', 5), T('b', 'boardsense', 2), BW('c', 1)], errand: E('endgames', 2) },
    { id: 'prague', name: 'Prague', country: 'Czech Republic', region: 'plains', sym: 'spires', tag: 'Steinitz was born here',
      facts: ['Wilhelm Steinitz was born in Prague in 1836.', 'The 1931 Chess Olympiad was held in Prague, and the United States team won it.'],
      champ: { name: 'Tomas Kolar', title: 'Old Town champion' }, tasks: [T('a', 'review', 2), T('b', 'endgames', 2)], errand: E('smart', 3) },
    { id: 'stpetersburg', name: 'St. Petersburg', country: 'Russia', region: 'north', sym: 'needle', tag: 'The great tournament of 1914',
      facts: ['St. Petersburg 1914 was won by Emanuel Lasker. Jose Raul Capablanca was second and Alexander Alekhine third.', 'The 1914 final had five players: Lasker, Capablanca, Alekhine, Tarrasch and Marshall.', 'Mikhail Chigorin, the leading Russian player of the 1890s, lived and worked in St. Petersburg.'],
      champ: { name: 'Anya Belova', title: 'Neva champion' }, tasks: [T('a', 'smart', 3), BS('b', 3), T('c', 'openings', 2)], errand: E('review', 1) },
    { id: 'moscow', name: 'Moscow', country: 'Russia', region: 'north', sym: 'onion', tag: 'Three world titles changed hands here',
      facts: ['Moscow 1925 was won by Efim Bogoljubov, ahead of Emanuel Lasker and Jose Raul Capablanca.', 'Tigran Petrosian won the world title from Mikhail Botvinnik in Moscow in 1963.', 'In 1985 Garry Kasparov beat Anatoly Karpov in Moscow and became World Champion at 22, the youngest in history.'],
      champ: { name: 'Ilya Vorontsov', title: 'Chess club champion' }, tasks: [T('a', 'puzzles', 6), BW('b', 2), T('c', 'review', 1)], errand: E('endgames', 3) },
    { id: 'reykjavik', name: 'Reykjavik', country: 'Iceland', region: 'north', sym: 'plume', tag: 'Fischer against Spassky, 1972',
      facts: ['In 1972 Bobby Fischer beat Boris Spassky in Reykjavik and became World Champion.', 'The 1972 match score was 12.5 to 8.5.', 'Fischer lost game 2 by forfeit. Game 3 was played in a small back room, away from the stage and the cameras.'],
      champ: { name: 'Sigrun Thorsdottir', title: 'Northern champion' }, tasks: [BS('a', 4), T('b', 'smart', 3), T('c', 'books', 1)], errand: E('openings', 3) },
    { id: 'linares', name: 'Linares', country: 'Spain', region: 'plains', sym: 'sun', tag: 'The Wimbledon of chess',
      facts: ['Linares, a town in southern Spain, held a strong yearly tournament that people called the Wimbledon of chess.', 'In 1994 Anatoly Karpov won Linares with 11 points from 13 games, two and a half points clear of the field.'],
      champ: { name: 'Don Ramiro Salcedo', title: 'Plaza champion' }, tasks: [T('a', 'puzzles', 6), T('b', 'smart', 3), BW('c', 2)], errand: E('review', 2) },
    { id: 'wijk', name: 'Wijk aan Zee', country: 'Netherlands', region: 'coast', sym: 'windmill', tag: 'January chess by the sea',
      facts: ['The Tata Steel tournament is played every January in Wijk aan Zee, a small Dutch seaside town.', 'Magnus Carlsen won the C group there as a 13-year-old in 2004.', 'The tournament has several groups, so rising players and top grandmasters play in the same hall.'],
      champ: { name: 'Femke de Wit', title: 'Dune champion' }, tasks: [T('a', 'boardsense', 3), T('b', 'endgames', 3), T('c', 'review', 2)], errand: E('puzzles', 6) },
    { id: 'stlouis', name: 'St. Louis', country: 'USA', region: 'plains', sym: 'gateway', tag: 'The end of the line',
      facts: ['The World Chess Hall of Fame is in St. Louis, across the street from the Saint Louis Chess Club.', 'The Sinquefield Cup, a top-level tournament, has been played in St. Louis since 2013.', 'Part of the 1886 match between Steinitz and Zukertort, the first official World Championship match, was played in St. Louis.'],
      champ: { name: 'Marcus Hale', title: 'Gateway champion' }, tasks: [BW('a', 3), T('b', 'puzzles', 8), BS('c', 4)], errand: E('smart', 4) }
  ];
  const SPURS = [
    { id: 'midlands', name: 'Midlands Branch', fork: 'london', stop: { id: 'nottingham', name: 'Nottingham', country: 'England', region: 'plains', sym: 'tree', tag: 'A tie for first, 1936',
      facts: ['Nottingham 1936 ended in a tie for first place between Jose Raul Capablanca and Mikhail Botvinnik.', 'Many of the best players of the day took part, including Euwe, Fine, Reshevsky and Alekhine.'],
      champ: { name: 'Hilda Marsh', title: 'Forest champion' }, tasks: [T('a', 'puzzles', 3), T('b', 'books', 1)], errand: E('endgames', 2) } },
    { id: 'alpine', name: 'Alpine Branch', fork: 'zurich', stop: { id: 'bled', name: 'Bled', country: 'Slovenia', region: 'alps', sym: 'island', tag: 'Alekhine at the lake, 1931',
      facts: ['Bled 1931 was won by Alexander Alekhine by a wide margin.', 'Bled lies beside a lake in the Slovenian Alps, with a small church on an island.'],
      champ: { name: 'Marta Zupan', title: 'Lake champion' }, tasks: [T('a', 'smart', 2), BS('b', 2)], errand: E('puzzles', 4) } },
    { id: 'spa', name: 'Spa Branch', fork: 'prague', stop: { id: 'karlsbad', name: 'Karlsbad', country: 'Czech Republic', region: 'plains', sym: 'cup', tag: 'A spa town of great tournaments',
      facts: ['Karlsbad (Karlovy Vary) 1929 was won by Aron Nimzowitsch.', 'Karlsbad was a spa town where visitors came to drink warm spring water. It held great tournaments in 1907, 1911, 1923 and 1929.'],
      champ: { name: 'Frantisek Dvorak', title: 'Spa champion' }, tasks: [T('a', 'openings', 2), T('b', 'endgames', 2)], errand: E('smart', 2) } },
    { id: 'caucasus', name: 'Caucasus Branch', fork: 'moscow', stop: { id: 'baku', name: 'Baku', country: 'Azerbaijan', region: 'plains', sym: 'flame', tag: 'Where Kasparov was born',
      facts: ['Garry Kasparov was born in Baku in 1963.', 'Baku hosted the 2016 Chess Olympiad.'],
      champ: { name: 'Leyla Aliyeva', title: 'Flame champion' }, tasks: [T('a', 'puzzles', 5), T('b', 'smart', 3)], errand: E('review', 1) } },
    { id: 'ocean', name: 'Ocean Branch', fork: 'linares', stop: { id: 'chennai', name: 'Chennai', country: 'India', region: 'coast', sym: 'temple', tag: 'Anand and the 2013 match',
      facts: ['Viswanathan Anand grew up in Chennai and became one of the greatest players of his time.', 'In 2013 Magnus Carlsen won the World Championship match against Anand in Chennai.', 'The 2022 Chess Olympiad was held near Chennai, at Mamallapuram.'],
      champ: { name: 'Kavya Raman', title: 'Harbour champion' }, tasks: [BS('a', 3), T('b', 'endgames', 2)], errand: E('puzzles', 5) } }
  ];
  const MAIN = STOPS.map(s => s.id), N = STOPS.length;
  const NODES = {};
  STOPS.forEach((s, i) => { NODES[s.id] = { id: s.id, kind: 'main', idx: i, stop: s, pos: i }; });
  SPURS.forEach(sp => { const fi = MAIN.indexOf(sp.fork); NODES[sp.stop.id] = { id: sp.stop.id, kind: 'spur', idx: fi, stop: sp.stop, spur: sp, pos: fi + K.spurStep }; });
  const node = id => NODES[id] || null;

  /* ---------- passengers (original characters; art is keyed by these ids) ---------- */
  const PASS = {
    conductor: { id: 'conductor', name: 'Aurelio Vance', role: 'Conductor', at: 'all', lines: ['I keep the time and the tickets. Mind the step.', 'A good journey is made of small stops done well.', 'Every ticket I punch has a story. Yours is getting longer.'] },
    porter: { id: 'porter', name: 'Bram Kessel', role: 'Porter', from: 0, to: 7, lines: ['I carry the bags. The boards carry themselves.', 'There is tea in the dining car, if your head is hot.', 'I have seen many players get on at the first stop. Fewer reach the last.'] },
    journalist: { id: 'journalist', name: 'Odette Marlow', role: 'Journalist', from: 2, to: 13, lines: ['I write about every city on this line. My notebook is nearly full.', 'Ask me about the city ahead. I did my reading.', 'A tournament is a story with sixty-four squares.'] },
    traveller: { id: 'traveller', name: 'The Grey Traveller', role: 'Mysterious traveller', list: [1, 5, 9, 13], lines: ['I have been on this line longer than the conductor. Do not ask how long.', 'Some stops teach you. Some only test you.', 'I only get off where the board is interesting.'] },
    holt: { id: 'holt', name: 'Dr. Casimir Holt', role: 'Retired professor', rival: 1, from: 0, to: 5, style: 'solid and patient', lines: ['I teach no more, but I still enjoy a lesson. Sit down.', 'Pawns are the soul of chess, young person.', 'Take your time. I certainly will.'] },
    lena: { id: 'lena', name: 'Lena Okafor', role: 'Junior prodigy', rival: 1, from: 3, to: 9, style: 'fast and fearless', lines: ['Want to play? I will give you a head start. A small one.', 'I like attacking. Defending is boring.', 'My coach says I blunder. I say I sacrifice.'] },
    tessel: { id: 'tessel', name: 'Baron Tessel', role: 'Old gentleman', rival: 1, from: 6, to: 13, style: 'slow and careful', lines: ['I have a good deal of time and very few worries.', 'In my day we played by candlelight.', 'A draw is a fine thing between friends.'] },
    ned: { id: 'ned', name: 'Ned Farrow', role: 'Card-table hustler', rival: 1, from: 1, to: 7, style: 'tricky and quick', lines: ['Friendly game? Stakes are only bragging rights.', 'I never lose. I just run out of time sometimes.', 'Watch the clock, friend. I always do.'] },
    mira: { id: 'mira', name: 'Mira Quill', role: 'Club captain on holiday', rival: 1, from: 9, to: 13, style: 'well-prepared', lines: ['I am on holiday. That does not mean I am off duty.', 'I run a club back home. Beginners welcome, bullies not.', 'Let us see how your opening is.'] }
  };
  const aboard = id => {
    const nd = node(id); if (!nd) return ['conductor']; const i = nd.idx, out = [];
    Object.keys(PASS).forEach(k => { const p = PASS[k]; if (p.at === 'all' || (p.list ? p.list.includes(i) : (i >= p.from && i <= p.to))) out.push(k); });
    return out;
  };

  /* ---------- state ---------- */
  const round25 = v => Math.round(v / 25) * 25, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const fresh = (now, playerR) => {
    const pr = +playerR, ok = pr > 0 && isFinite(pr);
    const st = { v: 1, lap: 1, cur: MAIN[0], ret: null, done: false, base: ok ? clamp(round25(pr - K.baseBelow), 500, 1300) : K.base, top: ok ? clamp(round25(pr + K.topAbove), 1600, K.maxRating) : K.top, started: now || 0, began: {}, tasks: {}, champ: {}, err: {}, cleared: [], punched: {} };
    st.began[MAIN[0]] = now || 0; return st;
  };
  const obj = o => o && typeof o === 'object' && !Array.isArray(o);
  const clean = (raw, now) => {
    if (!obj(raw)) return fresh(now);
    const st = fresh(now), n = now || 0;
    if (raw.cur && NODES[raw.cur]) st.cur = raw.cur;
    st.lap = clamp(Math.floor(+raw.lap) || 1, 1, 99); st.done = !!raw.done;
    st.ret = raw.ret && NODES[raw.ret] && NODES[raw.ret].kind === 'main' && NODES[st.cur].kind === 'spur' ? raw.ret : null;
    if (+raw.base > 0) st.base = +raw.base; if (+raw.top > 0) st.top = +raw.top; st.started = +raw.started || st.started;
    ['began', 'punched'].forEach(k => { st[k] = {}; if (obj(raw[k])) Object.keys(raw[k]).forEach(id => { if (NODES[id] && isFinite(+raw[k][id])) st[k][id] = +raw[k][id]; }); });
    st.tasks = {}; if (obj(raw.tasks)) Object.keys(raw.tasks).forEach(id => { if (NODES[id] && obj(raw.tasks[id])) { st.tasks[id] = {}; Object.keys(raw.tasks[id]).forEach(t => { if (raw.tasks[id][t]) st.tasks[id][t] = true; }); } });
    st.champ = {}; if (obj(raw.champ)) Object.keys(raw.champ).forEach(id => { const c = raw.champ[id]; if (NODES[id] && obj(c)) st.champ[id] = { w: Math.max(0, +c.w || 0), l: Math.max(0, +c.l || 0), d: Math.max(0, +c.d || 0) }; });
    st.err = {}; if (obj(raw.err)) Object.keys(raw.err).forEach(id => { if (NODES[id] && raw.err[id]) st.err[id] = true; });
    st.cleared = Array.isArray(raw.cleared) ? raw.cleared.filter((id, i, a) => NODES[id] && a.indexOf(id) === i) : [];
    if (!(st.cur in st.began)) st.began[st.cur] = n; return st;
  };
  const albumFresh = () => ({ stamps: {}, cards: {}, met: {}, laps: 0, intro: 0 });   // intro = when the welcome card was closed (0 = not yet)
  const albumClean = raw => {
    const a = albumFresh(); if (!obj(raw)) return a;
    ['stamps', 'cards'].forEach(k => { if (obj(raw[k])) Object.keys(raw[k]).forEach(id => { if (NODES[id] && isFinite(+raw[k][id])) a[k][id] = +raw[k][id]; }); });
    if (obj(raw.met)) Object.keys(raw.met).forEach(id => { if (PASS[id] && isFinite(+raw.met[id])) a.met[id] = +raw.met[id]; });
    a.laps = Math.max(0, Math.floor(+raw.laps) || 0); a.intro = isFinite(+raw.intro) && +raw.intro > 0 ? +raw.intro : 0; return a;
  };

  /* ---------- tasks ---------- */
  const W = { puzzles: ['puzzle solved', 'puzzles solved'], smart: ['Smart puzzles exercise', 'Smart puzzles exercises'], bots: ['bot game finished', 'bot games finished'], boardsense: ['Board Sense round', 'Board Sense rounds'], books: ['book session', 'book sessions'], openings: ['opening drill', 'opening drills'], endgames: ['endgame drill', 'endgame drills'], review: ['game reviewed', 'games reviewed'], bsok: ['Board Sense round got right', 'Board Sense rounds got right'], botwin: ['passenger beaten at the table', 'passengers beaten at the table'] };
  const one = a => { const w = W[a.kind || a.tool] || [a.tool || a.kind, a.tool || a.kind]; return a.n + ' ' + (a.n === 1 ? w[0] : w[1]); };
  const taskLabel = t => (t.any || [t]).map(one).join(' or ');
  const TOOL_CAR = { puzzles: 'puzzle', smart: 'puzzle', rush: 'puzzle', challenges: 'puzzle', bots: 'dining', online: 'dining', botwin: 'dining', boardsense: 'obs', bsok: 'obs', books: 'library', courses: 'library', openings: 'library', endgames: 'library', review: 'engine' };
  const taskCar = t => { const a = (t.any || [t])[0]; return TOOL_CAR[a.kind || a.tool] || 'sleeper'; };
  const altProg = (a, env, since) => { const have = a.kind ? (env.log ? env.log(a.kind, since) : 0) : (env.count ? env.count(a.tool, since) : 0); return { have: Math.min(have, a.n), need: a.n, done: have >= a.n }; };
  const taskProg = (t, env, since) => {
    const ps = (t.any || [t]).map(a => altProg(a, env, since)); const d = ps.find(p => p.done); if (d) return d;
    return ps.reduce((b, p) => p.have / p.need > b.have / b.need ? p : b, ps[0]);
  };
  const tasksOf = id => node(id) ? node(id).stop.tasks : [];
  const tasksDone = (st, id) => { id = id || st.cur; const tk = tasksOf(id), fl = st.tasks[id] || {}; return tk.length > 0 && tk.every(t => fl[t.id]); };
  const phase = st => st.done ? 'done' : !tasksDone(st) ? 'enroute' : (st.champ[st.cur] && st.champ[st.cur].w > 0) ? 'ready' : 'station';
  const refresh = (st, album, env, now) => {
    const out = { tasks: [], errands: [], all: false }, id = st.cur, since = st.began[id] || 0;
    if (!st.done) { const fl = st.tasks[id] = st.tasks[id] || {}; tasksOf(id).forEach(t => { if (!fl[t.id] && taskProg(t, env, since).done) { fl[t.id] = true; out.tasks.push(t.id); } }); }
    Object.keys(st.began).forEach(nid => { const nd = node(nid); if (!nd || album.cards[nid]) return; const e = nd.stop.errand; if (altProg(e, env, st.began[nid]).done) { album.cards[nid] = now; st.err[nid] = true; out.errands.push(nid); } });   // postcard errands still count after the journey ends
    out.all = !st.done && tasksDone(st); return out;
  };

  /* ---------- opponent types (Nov 2, docs/bots/OPPONENTS.md): each stop's champion has a type that fits the city and the rating. Opponents (opponents.js) is optional: without it there is no type and nothing below shows ---------- */
  const OPP = () => root.Opponents && root.Opponents.list && root.Opponents.get ? root.Opponents : null;
  const FLAVOR = {   // the city's style as type tags (opponents.js): Paris is an elegant positional player, Budapest hunts kings, Reykjavik is nerves and the clock
    hastings: ['opening', 'trap'], london: ['opening', 'solid'], paris: ['structure', 'solid'], amsterdam: ['endgame', 'solid'], zurich: ['tactics', 'sharp'], vienna: ['opening', 'sharp'], budapest: ['king', 'sharp'], prague: ['structure', 'grind'], stpetersburg: ['tactics', 'king'], moscow: ['endgame', 'grind'],
    reykjavik: ['clock', 'tactics'], linares: ['opening', 'solid'], wijk: ['sharp', 'structure'], stlouis: ['tactics', 'sharp'], nottingham: ['solid', 'endgame'], bled: ['structure', 'solid'], karlsbad: ['structure', 'opening'], baku: ['sharp', 'king'], chennai: ['clock', 'tactics'] };
  const hashS = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
  // the type whose tags fit the city best among types whose band is within 150 of the rating (being in the band counts a little). Ties go by the city id, so a stop keeps its type for a rating
  const typeAt = (id, r) => {
    const O = OPP(), tags = FLAVOR[id]; if (!O || !tags) return ''; let best = -1, tie = [];
    O.list().forEach(t => { if (t.id === 'plain' || r < t.band[0] - 150 || r > t.band[1] + 150) return; const sc = 2 * t.tags.filter(x => tags.includes(x)).length + (r >= t.band[0] && r <= t.band[1] ? 1 : 0); if (sc > best) { best = sc; tie = [t.id]; } else if (sc === best) tie.push(t.id); });
    return tie.length ? tie[hashS(id) % tie.length] : '';
  };

  /* ---------- champions and passengers at the table ---------- */
  const champion = (st, id) => {
    const nd = node(id); if (!nd) return null; const c = st.champ[id] || { l: 0 }, f = N > 1 ? nd.pos / (N - 1) : 0;
    const ease = Math.min(K.easeMax, K.easePerLoss * (c.l || 0));
    const raw = round25(st.base + (st.top - st.base) * Math.pow(f, K.curve)) + K.lapBonus * (st.lap - 1) - ease;
    return { id, name: nd.stop.champ.name, title: nd.stop.champ.title, rating: clamp(raw, K.minRating, K.maxRating), tc: K.tc, ease, type: typeAt(id, clamp(raw + ease, K.minRating, K.maxRating)) };   // the type ignores the ease from losses, so a rematch is the same player
  };
  const rivals = (st, id) => {
    const ch = champion(st, id); if (!ch) return []; const ids = aboard(id).filter(p => PASS[p].rival);
    return ids.map((p, k) => ({ id: p, name: PASS[p].name, role: PASS[p].role, style: PASS[p].style, rating: clamp(ch.rating - [300, 150, 75][k % 3], K.minRating, ch.rating) }));
  };
  const canChallenge = st => phase(st) === 'station';
  const recordChampion = (st, res, plies) => {
    const out = { won: false, lost: false, draw: false, short: false }; if (!canChallenge(st)) return out;
    const c = st.champ[st.cur] = st.champ[st.cur] || { w: 0, l: 0, d: 0 };
    if (res === 'W') { if (plies != null && plies < K.minPlies) { out.short = true; return out; } c.w++; out.won = true; }
    else if (res === 'L') { c.l++; out.lost = true; } else if (res === 'D') { c.d++; out.draw = true; }
    return out;
  };
  // the passenger who talks about the champion: the one whose manner fits the type (Mira for openings, the professor for structure and endings...), else the journalist, the porter or the conductor
  const ADVISE = [['opening', 'mira'], ['trap', 'ned'], ['clock', 'ned'], ['endgame', 'holt'], ['structure', 'holt'], ['solid', 'holt'], ['grind', 'holt'], ['sharp', 'lena'], ['king', 'lena'], ['tactics', 'lena'], ['queen', 'lena']];
  const advisor = (id, type) => { const a = aboard(id), O = OPP(), t = O && type ? O.get(type) : null, m = t && ADVISE.find(x => t.tags.includes(x[0]) && a.includes(x[1])); return m ? m[1] : ['journalist', 'porter', 'conductor'].find(p => a.includes(p)) || 'conductor'; };
  const metKey = (id, type) => 'express:' + id + ':' + type;   // met per stop and type: a new lap can bring a champion of another style
  const prepText = r => r.label + (/^(course|opening|endgame|start)$/.test(r.kind) ? ' lesson' : '');
  // before the game: the champion's style, its opening, the prep lesson; the weak spot only once met (met = Opponents.seen(key), passed in by the screen so this stays pure). null without a type
  const brief = (st, id, met) => {
    const O = OPP(), ch = champion(st, id), t = O && ch && ch.type ? O.get(ch.type) : null; if (!t) return null; const pg = O.preGame(t, null, ch.name);
    return { type: t.id, label: t.label, name: ch.name, who: advisor(id, t.id), hint: pg.hint, prep: pg.prep[0] || null, key: metKey(id, t.id), met: !!met, weak: met ? O.fill(t.weakText, ch.name) : '' };
  };
  // after the game (Opponents.after): res 'W' | 'D' | 'L'; first = the weak spot was not known before this game
  const debrief = (st, id, res, first) => {
    const O = OPP(), ch = champion(st, id); if (!O || !O.after || !ch || !ch.type) return null;
    const a = O.after(ch.type, { result: res === 'W' ? 'win' : res === 'D' ? 'draw' : 'loss', firstGame: !!first, name: ch.name }), lost = res === 'L', ls = lost ? [] : a.lessons;   // Leif, Nov 2: never push a lesson right after a loss (no lesson, no button); only a quiet pointer
    return { who: advisor(id, ch.type), reveal: a.reveal, report: a.report, lessons: ls, text: (first ? 'Now we know: ' : 'Remember: ') + a.report + (lost ? ' The lessons for this style are in its scouting report, if you want them.' : ls.length ? ' Lesson to try: ' + ls.map(prepText).join(', or ') + '.' : '') + (res === 'W' ? '' : ' Sit down with ' + ch.name + ' again when you are ready.') };
  };

  /* ---------- tickets, branches, laps ---------- */
  const spursOpen = st => SPURS.filter(sp => st.cleared.includes(sp.fork) && !st.cleared.includes(sp.stop.id)).map(sp => sp.id);
  const punch = (st, album, now) => {
    if (phase(st) !== 'ready') return null;
    const id = st.cur, nd = node(id); st.cleared.push(id); st.punched[id] = now; if (!album.stamps[id]) album.stamps[id] = now;
    let next = null, finished = false, choice = [];
    if (nd.kind === 'spur') { next = st.ret || MAIN[Math.min(N - 1, nd.idx + 1)]; st.ret = null; st.cur = next; }
    else { choice = SPURS.filter(sp => sp.fork === id && !st.cleared.includes(sp.stop.id)).map(sp => sp.id); if (nd.idx >= N - 1) { finished = true; st.done = true; } else { next = MAIN[nd.idx + 1]; st.cur = next; st.began[next] = now; } }
    return { id, next, finished, choice, stamp: id, card: !!album.cards[id], lap: st.lap };
  };
  const detour = (st, spurId, now) => {
    const sp = SPURS.find(x => x.id === spurId); if (!sp || st.done || st.ret || NODES[st.cur].kind !== 'main' || !spursOpen(st).includes(spurId)) return false;
    st.ret = st.cur; st.cur = sp.stop.id; if (!(st.cur in st.began)) st.began[st.cur] = now; return true;
  };
  const newLap = (st, album, now) => {
    if (!st.done) return false; const n = fresh(now); n.lap = st.lap + 1; n.base = st.base; n.top = st.top; Object.keys(st).forEach(k => delete st[k]); Object.assign(st, n); album.laps++; return true;
  };
  const progress = (st, album) => ({ cleared: st.cleared.filter(id => NODES[id].kind === 'main').length, total: N, spurs: SPURS.filter(sp => album.stamps[sp.stop.id]).length, spurTotal: SPURS.length, stamps: Object.keys(album.stamps).length, cards: Object.keys(album.cards).length, stampTotal: N + SPURS.length });

  /* ---------- the real-events log ---------- */
  const logAdd = (log, ev, now) => { log.ev = log.ev || []; log.ev.push({ k: ev.k, t: now }); if (log.ev.length > K.logKeep) log.ev = log.ev.slice(-K.logKeep); return log; };
  const logCount = (log, kind, since) => (log && log.ev || []).filter(e => e.k === kind && e.t >= (since || 0)).length;

  /* ---------- day and night follow the real clock ---------- */
  const dayPhase = (hour, doy) => {
    const s = Math.cos(2 * Math.PI * (((doy == null ? 172 : doy) - 172) / 365)), rise = 6.5 - 1.7 * s, set = 18.5 + 1.7 * s, w = 0.75;
    const sm = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
    const h = ((hour % 24) + 24) % 24; let light;
    if (h < 12) light = sm((h - (rise - w)) / (2 * w)); else light = 1 - sm((h - (set - w)) / (2 * w));
    return { light, rise, set, name: light <= 0.05 ? 'night' : light >= 0.95 ? 'day' : h < 12 ? 'dawn' : 'dusk' };
  };

  /* ---------- what the passengers say (short, plain; facts are history only) ---------- */
  const pick = (a, r) => a[Math.min(a.length - 1, Math.floor((r ? r() : Math.random()) * a.length))];
  const factOf = (id, r) => pick(node(id).stop.facts, r);
  const chatFrom = (st, r) => {
    const who = pick(aboard(st.cur).filter(p => p !== 'conductor'), r), p = PASS[who], nd = node(st.cur), nm = nd.stop.name;
    if (who === 'journalist') return { who, mood: 'happy', pose: 'hold', text: 'For my column on ' + nm + ': ' + factOf(st.cur, r) };
    if (who === 'traveller') return { who, mood: 'sly', pose: 'idle', text: pick(['I have passed through ' + nm + ' before. ', 'Listen, then. About ' + nm + ': ', 'A small thing about ' + nm + '. '], r) + factOf(st.cur, r) };
    if (who === 'porter') return { who, mood: 'neutral', pose: 'idle', text: pick(p.lines, r) };
    return { who, mood: pick(['happy', 'neutral', 'sly'], r), pose: 'idle', text: pick(p.lines, r) };
  };
  const say = (st, sit, r) => {
    const nd = node(st.cur), nm = nd.stop.name, ch = champion(st, st.cur), left = nd.stop.tasks.filter(t => !(st.tasks[st.cur] || {})[t.id]);
    const C = (text, mood, pose, who) => ({ who: who || 'conductor', mood, pose, text });
    switch (sit) {
      case 'board': return C('Welcome aboard the Night Express. I punch the tickets. Our first stop is ' + nm + '. Do your tasks on the way, then beat the champion at the table.', 'happy', 'wave');
      case 'task': return C(left.length ? 'Good work. One task done on the way to ' + nm + '. ' + left.length + ' to go.' : 'That is every task for ' + nm + '. We are pulling in.', 'happy', 'hold');
      case 'station': return C('Welcome to ' + nm + '. ' + ch.name + ', ' + ch.title.toLowerCase() + ', is waiting in the dining car. Rated about ' + ch.rating + '.', 'neutral', 'point');
      case 'ready': return C('You beat ' + ch.name + '. Hand me your ticket and I will punch it.', 'happy', 'hold');
      case 'lost': return C(ch.name + ' won this one. ' + (ch.ease ? 'The champion will play a little easier next time.' : 'Take a breath and sit down again.'), 'worried', 'idle', 'porter');
      case 'depart': return st.done ? C('That was the last stop. Come and look at your ticket book.', 'happy', 'wave') : C('All aboard. Next stop: ' + nm + '. ' + factOf(st.cur, r), 'happy', 'wave');
      case 'done': return C('That is every stop on the Grand Tour. Your ticket book is full. The line is yours to ride again, with tougher champions.', 'happy', 'wave');
      case 'branch': { const o = spursOpen(st).map(id => SPURS.find(s => s.id === id)); return o.length ? C('A branch line leaves from here: the ' + o[0].name + ' to ' + o[0].stop.name + '. Take it now, or ride on and come back later.', 'thinking', 'point') : C('No branch lines open yet. Clear more stops.', 'neutral', 'idle'); }
      case 'chat': return chatFrom(st, r);
      default: return chatFrom(st, r);   // 'enroute': a passenger chatting. The conductor's hint is its own pinned line (hint), never replaced by chat
    }
  };

  /* ---------- clarity round (Nov 2): what to do next, where, why ---------- */
  const CAR_WORD = { puzzle: 'puzzle carriage', dining: 'dining car', obs: 'observation car', library: 'library car', engine: 'engine room', sleeper: 'compartment' };
  const TOOL_NAME = { puzzles: 'Puzzles', smart: 'Smart puzzles', boardsense: 'Board Sense games', books: 'Books', openings: 'Openings', endgames: 'Endgames', review: 'Game review' };
  const KIND_TOOL = { bsok: 'boardsense' }, cap = s => s.charAt(0).toUpperCase() + s.slice(1), plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
  const NOTE = { review: 'Needs a finished game to review. Play one in the dining car first if you have none.', botwin: 'Beat the passengers at the dining car table. The champion does not count.', bsok: 'Only rounds you answer right count.' };
  const WELCOME = [
    'You are riding the Night Express through ' + N + ' great chess cities, Hastings to St. Louis. Each stop is a step of training, and the champions get tougher as you go.',
    'At each stop: do the tasks on the card, beat the city champion at the dining car table, then get your ticket punched.',
    'Stamps fill your ticket book. Postcards are a picture and a fact about a city (an optional errand). Passengers are people to meet on board. Branch lines are bonus stops.',
    'Only play after a stop begins counts toward its tasks.'
  ];
  const welcome = () => WELCOME.slice();
  const taskTools = t => (t.any || [t]).map(a => a.tool || KIND_TOOL[a.kind]).filter(Boolean);   // the tools that can do this task (for the "needed" tag)
  const taskGo = t => { const ts = (t.any || [t]).map(a => a.tool || KIND_TOOL[a.kind] || ''); return { car: taskCar(t), tool: ts.every(x => x && x === ts[0]) ? ts[0] : null }; };   // one tool fits: Go opens it. Else the carriage
  const taskNote = t => NOTE[(t.any || [t]).map(a => a.kind || a.tool).find(k => NOTE[k]) || ''] || '';
  const whereOf = t => { const names = [...new Set(taskTools(t).map(x => TOOL_NAME[x] || x))]; return cap(CAR_WORD[taskGo(t).car]) + (names.length ? ': ' + names.join(' or ') : t.kind === 'botwin' ? ': play a passenger' : ''); };
  const openLeft = (st, album) => ({ cards: Object.keys(st.began).filter(id => node(id) && !album.cards[id]).length, spurs: SPURS.filter(sp => !st.cleared.includes(sp.stop.id)).length });
  const firstStop = id => { const p = PASS[id]; return !p || p.at === 'all' ? 1 : p.list ? p.list[0] + 1 : p.from + 1; };   // the stop number where a passenger first boards
  const reach = id => { const nd = node(id); return !nd ? '' : nd.kind === 'spur' ? 'clear ' + node(nd.spur.fork).stop.name + ', then take the ' + nd.spur.name : 'ride to ' + nd.stop.name + ' (stop ' + (nd.idx + 1) + ')'; };   // for lock texts
  const hint = st => {   // the conductor's pinned line
    const nd = node(st.cur), nm = nd.stop.name, ph = phase(st), ch = champion(st, st.cur);
    if (ph === 'station') return 'We are in ' + nm + '. ' + ch.name + ' is waiting in the dining car. Win a game to earn your ticket.';
    if (ph === 'ready') return 'Hand me your ticket and I will punch it.';
    if (ph === 'done') return 'That is the end of the line. Ride again for tougher champions.';
    const left = nd.stop.tasks.filter(t => !(st.tasks[st.cur] || {})[t.id]);
    return left.length ? 'On the way to ' + nm + ': ' + taskLabel(left[0]) + '. Try the ' + CAR_WORD[taskCar(left[0])] + '.' : 'We are nearly in ' + nm + '.';
  };
  const styleOf = ch => { const O = OPP(), t = O && ch.type ? O.get(ch.type) : null; return t ? ', ' + (/^the /i.test(t.label) ? t.label.toLowerCase() : (/^[aeiou]/i.test(t.label) ? 'an ' : 'a ') + t.label) : ''; };   // ', a London robot' (nothing without opponents.js)
  const nextStep = (st, album, env) => {   // the one next thing to do: { what, where, why, go, act: tool|car|champ|punch|lap, car, tool, hot }
    const nd = node(st.cur), nm = nd.stop.name, ph = phase(st), ch = champion(st, st.cur);
    if (ph === 'done') { const o = openLeft(st, album); return { act: 'lap', car: 'sleeper', tool: null, hot: false, what: 'Ride the line again', where: 'Compartment', go: 'Ride again',
      why: 'The champions are stronger on the next lap.' + (o.cards ? ' ' + plural(o.cards, 'postcard') + (o.cards === 1 ? ' is' : ' are') + ' still open: they still count (Postcards tab).' : '') + (o.spurs ? ' ' + plural(o.spurs, 'branch line') + ' not taken: ride again to take ' + (o.spurs === 1 ? 'it' : 'them') + '.' : '') }; }
    if (ph === 'station') return { act: 'champ', car: 'dining', tool: null, hot: true, what: 'Arrived in ' + nm + '. Beat ' + ch.name + styleOf(ch) + ' (rated about ' + ch.rating + ')', where: 'Dining car', go: 'Play the champion', why: 'A win gives you the stamp and starts the next stop. A draw or a very short game does not count.' };
    if (ph === 'ready') return { act: 'punch', car: 'sleeper', tool: null, hot: true, what: 'You beat ' + ch.name + '. Get your ticket punched', where: 'Compartment, with the conductor', go: 'Punch my ticket', why: 'It stamps ' + nm + ' in your ticket book' + (nd.kind === 'main' && nd.idx >= N - 1 ? ' and ends the tour.' : ' and the train moves on.') };
    const fl = st.tasks[st.cur] || {}, left = nd.stop.tasks.filter(t => !fl[t.id]), t = left[0], p = taskProg(t, env, st.began[st.cur] || 0), g = taskGo(t), note = taskNote(t);
    return { act: g.tool ? 'tool' : 'car', car: g.car, tool: g.tool, hot: false, what: 'Get ' + taskLabel(t) + ' (' + p.have + ' of ' + p.need + ')', where: whereOf(t), go: g.tool ? 'Open ' + TOOL_NAME[g.tool] : 'Go to the ' + CAR_WORD[g.car],
      why: (left.length === 1 ? 'Last task' : left.length + ' tasks left') + ' before the train pulls into ' + nm + ', where the champion waits.' + (note ? ' ' + note : '') };
  };

  const L = root.ExpressLogic = { K, STOPS, SPURS, NODES, MAIN, PASS, node, aboard, fresh, clean, albumFresh, albumClean, tasksOf, taskLabel, taskCar, taskProg, tasksDone, phase, refresh, champion, rivals, canChallenge, recordChampion, spursOpen, punch, detour, newLap, progress, logAdd, logCount, dayPhase, say, factOf, TOOL_CAR, welcome, taskTools, taskGo, taskNote, openLeft, firstStop, reach, hint, nextStep, FLAVOR, typeAt, advisor, metKey, prepText, brief, debrief };
})(typeof window !== 'undefined' ? window : globalThis);

/* =====================================================================================================================
   Part 2: the UI. mount(root, ctx) draws the whole theme: the inside of a night sleeper train.
   ===================================================================================================================== */
(function (root) {
  'use strict';
  const L = root.ExpressLogic; if (!L) return;
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const KEYS = { j: 'express-journey', a: 'express-album', l: 'express-log' };
  const store = () => root.ChessApp && root.ChessApp.store;
  const sget = (k, d) => { try { const s = store(); return s ? s.get(k, d) : d; } catch (e) { return d; } };
  const sset = (k, v) => { try { const s = store(); if (s) s.set(k, v); } catch (e) { console.error(e); } };
  const loadLog = () => { const l = sget(KEYS.l, null); return l && Array.isArray(l.ev) ? l : { ev: [] }; };
  const hubs = [];

  /* Board Sense rounds got right are counted from the bus, even when the theme is not on screen (only once a journey exists) */
  const hook = () => {
    const b = root.ChessApp && root.ChessApp.bus; if (!b || !b.on) return false;
    b.on('bs:roundEnd', e => { if (!e || !e.correct || !sget(KEYS.j, null)) return; const lg = loadLog(); L.logAdd(lg, { k: 'bsok' }, Date.now()); sset(KEYS.l, lg); hubs.slice().forEach(f => { try { f(); } catch (er) { console.error(er); } }); });
    return true;
  };
  if (root.document && !hook() && root.addEventListener) root.addEventListener('load', hook, { once: true });

  /* ---------- css ---------- */
  const X = 'html[data-mode=express] ';
  const scope = s => s.replace(/([^{}]+)\{([^{}]*)\}/g, (m, sel, body) => sel.split(',').map(x => X + x.trim()).join(',') + '{' + body + '}');
  const CSS = [
    '#mf-root{background:#1a0f0a;color:#f1e6c8;scroll-behavior:smooth;--bg:#1c140d;--panel:#2b1d12;--panel2:#3a2814;--line:#7a5c24;--text:#f1e6c8;--mute:#bba67a;--acc:#e0b85a;--onacc:#2a1a08;--sqL:#ecd9a8;--sqD:#9a6a38}',
    '#look-fab{--fab-bg:linear-gradient(#e8c76a,#a87a26);--fab-fg:#2a1a08;--fab-bd:#5a3c10;--fab-radius:50%}',
    '.ex-app{--ex-light:0;min-height:100%;display:flex;flex-direction:column;font:15px/1.45 "Trebuchet MS",system-ui,sans-serif;color:#f1e6c8;background:' +
      'radial-gradient(ellipse at 50% 0,rgba(255,196,110,.16),transparent 60%),repeating-linear-gradient(90deg,rgba(0,0,0,.28) 0 2px,transparent 2px 92px),repeating-linear-gradient(0deg,rgba(255,235,200,.025) 0 1px,transparent 1px 5px),linear-gradient(180deg,#4a2c1a,#2c1a10 55%,#241510)}',
    '.ex-app *{box-sizing:border-box}',
    '.ex-app button{font:inherit;cursor:pointer}',
    '.ex-top{position:sticky;top:0;z-index:6;display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:10px 74px 10px 16px;background:linear-gradient(#2a170e,#1d100a);border-bottom:3px solid #b8892f;box-shadow:0 3px 0 #5a3c10,0 6px 16px rgba(0,0,0,.5)}',
    '.ex-logo{display:flex;align-items:center;gap:10px;font:700 18px Georgia,serif;letter-spacing:.26em;color:#f0d27a;text-shadow:0 1px 0 #5a3c10;text-transform:uppercase}',
    '.ex-logo i{font-style:normal;font-size:26px;filter:drop-shadow(0 2px 2px rgba(0,0,0,.6))}',
    '.ex-stat{flex:1;min-width:180px;text-align:center;font:italic 16px Georgia,serif;color:#f6e6b4}',
    '.ex-stat b{font-style:normal;color:#ffd68a}',
    '.ex-dots{display:flex;gap:3px;flex-wrap:wrap;justify-content:center;margin-top:3px}',
    '.ex-dots i{width:9px;height:9px;border-radius:50%;border:1px solid #b8892f;background:#2a170e}.ex-dots i.on{background:#f0d27a;box-shadow:0 0 6px #f0d27a}.ex-dots i.cur{background:#ff9a4a;border-color:#ffd68a;animation:exPulse 1.4s infinite}',
    '.ex-clock{font:700 17px Georgia,serif;color:#ffd68a;letter-spacing:.08em;padding:3px 10px;border:1px solid #b8892f;border-radius:6px;background:rgba(0,0,0,.35)}',
    '.ex-btn{border:1px solid #6a4a14;border-radius:8px;padding:7px 14px;color:#2a1a08;background:linear-gradient(#f3d98a,#b8892f);font-weight:700;box-shadow:0 2px 0 #5a3c10,inset 0 1px 0 rgba(255,255,255,.5)}',
    '.ex-btn:hover{filter:brightness(1.08)}.ex-btn:active{transform:translateY(1px);box-shadow:0 1px 0 #5a3c10}.ex-btn[disabled]{opacity:.45;cursor:default;filter:grayscale(.5)}',
    '.ex-btn.ghost{background:linear-gradient(#4a2e1a,#33200f);color:#f6dd96;border-color:#8a6a22;box-shadow:0 2px 0 #1a0f08}',
    '.ex-btn.big{font-size:17px;padding:11px 22px}',
    /* the window */
    '.ex-wallrow{display:flex;justify-content:center;align-items:flex-start;gap:0;padding:16px 10px 0}',
    '.ex-win{position:relative;flex:1;max-width:1100px;height:clamp(150px,27vh,290px);border:14px solid #3a2012;border-radius:18px 18px 6px 6px;box-shadow:0 0 0 3px #b8892f,0 0 0 6px #5a3c10,inset 0 0 22px rgba(0,0,0,.8),0 10px 26px rgba(0,0,0,.6);overflow:hidden;background:#0a1430;transition:height .5s}',
    '.ex-app[data-scene=sleeper] .ex-win{height:clamp(190px,36vh,400px)}',
    '.ex-app[data-scene=obs] .ex-win{height:clamp(220px,46vh,460px)}.ex-app[data-tool=on] .ex-wallrow{display:none}.ex-tool .pbh{display:none}.ex-app[data-tool=on] .ex-deco{display:none}',
    '.ex-cv{position:absolute;inset:0;width:100%;height:100%;display:block}',
    '.ex-curt{position:absolute;top:0;bottom:0;width:11%;min-width:34px;background:repeating-linear-gradient(90deg,#7a2a34 0 7px,#5a1c26 7px 14px,#8a3440 14px 20px);box-shadow:inset -8px 0 14px rgba(0,0,0,.45);pointer-events:none}',
    '.ex-curt.l{left:0;clip-path:polygon(0 0,100% 0,60% 100%,0 100%)}.ex-curt.r{right:0;transform:scaleX(-1);clip-path:polygon(0 0,100% 0,60% 100%,0 100%)}',
    '.ex-val{position:absolute;left:0;right:0;top:0;height:20px;background:linear-gradient(#6a2230,#4a1620);border-bottom:3px solid #d8b050;pointer-events:none}',
    '.ex-wlabel{position:absolute;left:50%;bottom:8px;transform:translateX(-50%);padding:3px 14px;background:linear-gradient(#e8c76a,#a87a26);color:#2a1a08;font:700 12px Georgia,serif;letter-spacing:.16em;text-transform:uppercase;border-radius:3px;border:1px solid #5a3c10;white-space:nowrap;max-width:90%;overflow:hidden;text-overflow:ellipsis;box-shadow:0 2px 4px rgba(0,0,0,.5)}',
    '.ex-banner{position:absolute;left:0;right:0;top:34%;text-align:center;font:italic 700 clamp(20px,4.4vw,40px) Georgia,serif;color:#fff2c4;text-shadow:0 2px 8px #000,0 0 18px rgba(255,200,100,.6);opacity:0;pointer-events:none}',
    '.ex-banner.on{animation:exBanner 3.4s ease both}',
    '.ex-sconce{width:34px;flex:none;align-self:center;display:flex;flex-direction:column;align-items:center}',
    '.ex-sconce b{display:block;width:12px;height:30px;background:linear-gradient(90deg,#8a6a22,#f0d27a,#8a6a22);border-radius:3px 3px 0 0}',
    '.ex-sconce i{display:block;width:30px;height:38px;border-radius:50% 50% 12px 12px;background:radial-gradient(circle at 50% 40%,#fff6d0,#ffc864 60%,#c98a2a);box-shadow:0 0 calc(18px + 26px * var(--ex-lamp,1)) calc(4px + 10px * var(--ex-lamp,1)) rgba(255,190,90,calc(.35 + .4 * var(--ex-lamp,1)));opacity:calc(.7 + .3 * var(--ex-lamp,1))}',
    /* body */
    '.ex-body{width:min(1100px,96%);margin:16px auto 10px;flex:1}',
    '.ex-deco{height:96px;border-radius:10px 10px 0 0;border:2px solid #5a3c10;border-bottom:0;background-color:#2a170e;background-repeat:repeat-x;background-position:center;background-size:auto 100%}.ex-deco.sm{height:44px;border-bottom:2px solid #5a3c10;border-radius:10px}',
    '.ex-panel{position:relative;background:linear-gradient(#f4ecd2,#e8dcb8);color:#2b1d12;border:2px solid #b79c5a;border-radius:10px;padding:14px 16px;box-shadow:0 4px 12px rgba(0,0,0,.45),inset 0 0 0 4px rgba(255,255,255,.25)}',
    '.ex-panel.dark{background:linear-gradient(#35200f,#291808);color:#f1e6c8;border-color:#8a6a22}',
    '.ex-panel h2,.ex-panel h3{margin:0 0 6px;font-family:Georgia,serif;color:#2b1d12}.ex-panel.dark h2,.ex-panel.dark h3{color:#f6e6b4}',
    '.ex-panel h2{font-size:22px}',
    '.ex-grid{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:14px}',
    '.ex-mute{color:#7a6542;font-size:13px}.ex-panel.dark .ex-mute{color:#c8b684}',
    '.ex-badge{display:inline-block;padding:2px 10px;border-radius:99px;font:700 11px Georgia,serif;letter-spacing:.1em;text-transform:uppercase;background:#2a1a10;color:#f0d27a;vertical-align:middle}',
    '.ex-badge.go{background:#2f6a3c;color:#e8ffe8}.ex-badge.wait{background:#8a3a1a;color:#ffe6c8}',
    '.ex-task{display:grid;grid-template-columns:24px 1fr auto;gap:8px;align-items:center;padding:7px 0;border-bottom:1px dashed #b79c5a}',
    '.ex-task:last-of-type{border-bottom:0}',
    '.ex-tick{width:22px;height:22px;border-radius:50%;border:2px solid #7a5a1c;display:grid;place-items:center;font-weight:900;color:transparent}.ex-task.done .ex-tick{background:#2f6a3c;border-color:#1a4a26;color:#fff}',
    '.ex-task.done .ex-tl{text-decoration:line-through;opacity:.65}',
    '.ex-bar{height:6px;border-radius:3px;background:rgba(0,0,0,.18);margin-top:4px;overflow:hidden}.ex-bar i{display:block;height:100%;background:linear-gradient(90deg,#b8892f,#f0d27a)}',
    '.ex-champ{display:flex;gap:12px;align-items:center;margin-top:12px;padding:10px;border:2px dashed #7a2a34;border-radius:10px;background:rgba(122,42,52,.07)}',
    '.ex-champ .ex-port{width:70px;flex:none}',
    '.ex-port svg{width:100%;height:auto;display:block;filter:drop-shadow(0 3px 3px rgba(0,0,0,.4))}',
    '.ex-pax{display:flex;gap:10px;align-items:flex-end}',
    '.ex-pimg{width:120px;flex:none;animation:exBob 4s ease-in-out infinite}',
    '.ex-bubble{position:relative;flex:1;background:#fffaf0;color:#2b1d12;border:2px solid #8a6a22;border-radius:14px;padding:10px 12px;font-size:14.5px}',
    '.ex-bubble:before{content:"";position:absolute;left:-10px;bottom:22px;border:8px solid transparent;border-right-color:#8a6a22;border-left:0}',
    '.ex-bubble b{font-family:Georgia,serif}.ex-bubble i{color:#7a6542;font-size:12px}.ex-bubble p{margin:4px 0 8px}',
    /* tabs and route map */
    '.ex-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 10px}',
    '.ex-tabs button{padding:6px 14px;border-radius:8px 8px 0 0;border:1px solid #8a6a22;border-bottom:0;background:rgba(0,0,0,.3);color:#e8d49a;font-family:Georgia,serif}.ex-tabs button.on{background:linear-gradient(#f3d98a,#b8892f);color:#2a1a08;font-weight:700}',
    '.ex-map{display:block;width:100%;height:auto}',
    '.ex-list{display:none}',
    '.ex-mn{cursor:pointer}.ex-mn:hover circle.base{stroke:#fff2c4}',
    '.ex-mn text{font:700 15px Georgia,serif;fill:#3a2314}.ex-mn.lock text{fill:#8a7a5a}.ex-mn text.sm{font:italic 11.5px Georgia,serif;fill:#6a5636}',
    '.ex-sheet{margin-top:12px;border-top:2px dashed #b79c5a;padding-top:10px}',
    '.ex-sheet ul{margin:6px 0;padding-left:20px}',
    '.ex-book{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px}',
    '.ex-stub{position:relative;background:linear-gradient(90deg,#f1e6c8 0 78%,#e4d6a8 78%);border:1px solid #b79c5a;border-radius:6px;padding:10px 12px;min-height:92px;color:#2b1d12;box-shadow:0 2px 6px rgba(0,0,0,.3)}',
    '.ex-stub:before,.ex-stub:after{content:"";position:absolute;left:78%;width:14px;height:14px;border-radius:50%;background:#2a170e;transform:translateX(-50%)}.ex-stub:before{top:-8px}.ex-stub:after{bottom:-8px}',
    '.ex-stub.empty{opacity:.55;filter:grayscale(.6)}',
    '.ex-stub .n{font:700 11px Georgia,serif;letter-spacing:.12em;color:#7a2a34;text-transform:uppercase}.ex-stub b{font:700 18px Georgia,serif;display:block}',
    '.ex-stub .st{position:absolute;right:-6px;top:50%;width:78px;transform:translateY(-50%) rotate(-6deg)}.ex-stub .st svg{width:100%;height:auto;display:block}',
    '.ex-stub.stamped .st svg{animation:exStamp .6s cubic-bezier(.2,.9,.3,1.2) both}',
    '.ex-hole{position:absolute;left:12px;bottom:10px;width:16px;height:16px;border-radius:50%;background:#2a170e;box-shadow:inset 0 0 0 2px #8a6a22}.ex-hole.star{clip-path:polygon(50% 0,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%)}.ex-hole.dia{border-radius:2px;transform:rotate(45deg)}',
    '.ex-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:14px}',
    '.ex-card{background:#f4ecd2;padding:8px 8px 10px;border:1px solid #b79c5a;box-shadow:0 3px 8px rgba(0,0,0,.45);transform:rotate(var(--r,0deg));color:#2b1d12}.ex-card canvas{display:block;width:100%;height:auto}.ex-card p{margin:6px 2px 0;font-size:13px}',
    '.ex-card.empty{background:rgba(0,0,0,.08);color:#4a3a20;border:2px dashed #8a6a22;box-shadow:none;min-height:150px;display:grid;place-items:center;text-align:center;padding:14px}',
    '.ex-met{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:10px}.ex-met div{text-align:center;font-size:13px}.ex-met .ex-port{width:80px;margin:0 auto}.ex-met .off{opacity:.25;filter:grayscale(1)}',
    /* carriages and the tool frame */
    '.ex-scene h2.ex-st{font:700 24px Georgia,serif;color:#f6e6b4;margin:0 0 4px;text-shadow:0 2px 3px #000}',
    '.ex-scene p.ex-sub{margin:0 0 10px;color:#d8c48e}',
    '.ex-tcards{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px;padding:12px;background:rgba(0,0,0,.25);border:2px solid #5a3c10;border-top:0;border-radius:0 0 10px 10px}',
    '.ex-tc{text-align:left;padding:12px 14px;min-height:96px;border:1px solid #b79c5a;border-left:8px double #7a2a34;border-radius:6px;background:linear-gradient(#f4ecd2,#e6d9b2);color:#2b1d12;display:flex;flex-direction:column;gap:3px;box-shadow:0 3px 6px rgba(0,0,0,.4);position:relative}',
    '.ex-tc:hover{transform:translateY(-2px);box-shadow:0 6px 10px rgba(0,0,0,.5)}.ex-tc b{font:700 17px Georgia,serif}.ex-tc span{font-size:13px;color:#6b5636;flex:1}.ex-tc i{font-style:normal;font-weight:700;color:#7a2a34;font-size:13px}',
    '.ex-tc .need{position:absolute;right:8px;top:8px;background:#7a2a34;color:#fff;border-radius:99px;font:700 11px sans-serif;padding:1px 8px}',
    '.ex-frame{position:relative;margin-top:12px;padding:14px;border-radius:12px;background:linear-gradient(135deg,#f3d98a,#9a742a 35%,#e6c46c 60%,#7d5a1c);box-shadow:0 8px 20px rgba(0,0,0,.6)}',
    '.ex-frame:before{content:"";position:absolute;inset:0;pointer-events:none;border-radius:12px;background:radial-gradient(circle at 7px 7px,#fff6c8 0 2px,#7a5a20 3px 4px,transparent 5px),radial-gradient(circle at calc(100% - 7px) 7px,#fff6c8 0 2px,#7a5a20 3px 4px,transparent 5px),radial-gradient(circle at 7px calc(100% - 7px),#fff6c8 0 2px,#7a5a20 3px 4px,transparent 5px),radial-gradient(circle at calc(100% - 7px) calc(100% - 7px),#fff6c8 0 2px,#7a5a20 3px 4px,transparent 5px)}',
    '.ex-tool{--bg:#17120d;--panel:#21170e;--panel2:#2e2114;--line:#7a5c24;--text:#f1e6c8;--mute:#bba67a;--acc:#e0b85a;--acc2:#f3d98a;--onacc:#2a1a08;--sqL:#ecd9a8;--sqD:#9a6a38;--user:#3a2c18;min-height:300px;padding:12px;border-radius:6px;background:linear-gradient(#1c140d,#140e09);color:var(--text);box-shadow:inset 0 0 18px rgba(0,0,0,.8);overflow:auto;max-height:none}',
    '.ex-tool button.pri{background:linear-gradient(#f3d98a,#b8892f);color:#2a1a08;border:1px solid #6a4a14;font-weight:700}',
    '.ex-tool .ib{background:linear-gradient(#3a2a18,#2a1c10);color:#f1e6c8;border:1px solid #8a6a22}.ex-tool .ib.on{background:linear-gradient(#f3d98a,#b8892f);color:#2a1a08}',
    '.ex-tool .wcard{background:linear-gradient(#f4ecd2,#e6d9b2);color:#2b1d12;border:1px solid #b79c5a;border-left:8px double #7a2a34;border-radius:6px}.ex-tool .wcard span{color:#6b5636}.ex-tool .wcard .wgo{color:#7a2a34}',
    '.ex-tool input,.ex-tool select,.ex-tool textarea{background:#f4ecd2;color:#2b1d12;border:1px solid #8a6a22}',
    '.ex-tool .acb{box-shadow:0 0 0 4px #e6c46c,0 0 0 7px #7d5a1c,0 0 0 9px #2a170e,0 8px 18px rgba(0,0,0,.7)!important}',
    '.ex-tool canvas.cbd,.ex-tool .cbw{box-shadow:0 0 0 5px #8a6a22,0 0 0 8px #3a2314,0 6px 14px rgba(0,0,0,.7);border-radius:2px}',
    '.ex-chip{margin-left:auto;padding:3px 12px;border:1px solid #b8892f;border-radius:99px;background:rgba(0,0,0,.35);color:#ffd68a;font:700 12px Georgia,serif;letter-spacing:.04em}',
    '.ex-back{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:12px}.ex-back b{font:700 18px Georgia,serif;color:#f6e6b4}',
    '.ex-riv{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px;padding:12px;background:rgba(0,0,0,.25);border:2px solid #5a3c10;border-top:0;border-radius:0 0 10px 10px}',
    '.ex-pc{display:flex;gap:10px;align-items:center;padding:10px;border-radius:8px;background:linear-gradient(#f4ecd2,#e6d9b2);color:#2b1d12;border:1px solid #b79c5a;box-shadow:0 3px 6px rgba(0,0,0,.4)}.ex-pc .ex-port{width:68px;flex:none}.ex-pc b{font:700 16px Georgia,serif}.ex-pc small{display:block;color:#6b5636}',
    '.ex-pc.champ{border:2px solid #7a2a34;background:linear-gradient(#fbeee0,#f0d9bc)}',
    /* cars (navigation) */
    '.ex-cars{position:sticky;bottom:0;z-index:5;display:flex;gap:6px;align-items:flex-end;overflow-x:auto;padding:16px 76px 8px 22px;background:linear-gradient(#1d100a,#120a06);border-top:3px solid #b8892f;box-shadow:0 -6px 18px rgba(0,0,0,.6)}',
    '.ex-car{width:100%;height:auto;display:block}',
    '.ex-cb{position:relative;flex:none;width:124px;padding:0 0 3px;border:0;background:none;color:#cdb98a;font:700 10px Georgia,serif;letter-spacing:.06em;text-transform:uppercase;text-align:center;transition:transform .2s}',
    '.ex-cb:hover{transform:translateY(-3px);color:#ffe9a8}.ex-cb.on{color:#ffd68a;transform:translateY(-5px)}.ex-cb.on:after{content:"";position:absolute;left:12%;right:12%;bottom:-3px;height:3px;background:#f0d27a;border-radius:2px;box-shadow:0 0 8px #f0d27a}',
    '.ex-cb:not(.on) .ex-car{filter:brightness(.72)}',
    '.ex-cb .dot{position:absolute;right:6px;top:-4px;min-width:18px;height:18px;border-radius:9px;background:#d84a3a;color:#fff;font:700 11px sans-serif;display:grid;place-items:center;box-shadow:0 0 0 2px #120a06;letter-spacing:0}',
    '.ex-link{margin-left:auto}',
    /* clarity round: the always-visible next step (ThemeKit.nextHtml), welcome card, pinned conductor hint, small notes */
    '.ex-next{flex-basis:100%;order:9}',
    '.ex-next .tk-goal{display:flex;flex-wrap:wrap;align-items:center;background:linear-gradient(#f4ecd2,#e8dcb8);color:#2b1d12;border:2px solid #b79c5a;border-radius:8px;padding:6px 12px;gap:2px 12px;text-align:left;font:14px/1.35 "Trebuchet MS",system-ui,sans-serif;box-shadow:0 2px 6px rgba(0,0,0,.4)}',
    '.ex-next .tk-gw{flex:1;min-width:0}.ex-next .tk-gw b{font-family:Georgia,serif;color:#7a2a34}.ex-next .tk-gp{opacity:1;color:#6b5636}.ex-next .tk-gy{flex-basis:100%;order:3;opacity:1;font-size:12.5px;color:#6b5636}',
    '.ex-next .tk-gb{border:1px solid #6a4a14;border-radius:8px;padding:6px 16px;color:#2a1a08;background:linear-gradient(#f3d98a,#b8892f);font-weight:700;box-shadow:0 2px 0 #5a3c10,inset 0 1px 0 rgba(255,255,255,.5)}.ex-next .tk-gb:hover{filter:brightness(1.08)}',
    '.ex-next.hot .tk-goal{border-color:#ff9a4a;background:linear-gradient(#fff1cf,#f6dca0);animation:exPulse 1.4s infinite}',
    '.ex-stopn{font:13px "Trebuchet MS",system-ui,sans-serif;font-style:normal;color:#d8c48e}',
    '.ex-hint{margin:0 0 10px;padding:6px 10px;border-left:4px solid #e0b85a;border-radius:4px;background:rgba(0,0,0,.28);font-size:14px}.ex-hint b{font-family:Georgia,serif;color:#f6e6b4}',
    '.ex-welcome ul{margin:6px 0 10px;padding-left:20px}.ex-welcome li{margin:4px 0}.ex-welcome{margin-bottom:14px}',
    '.ex-cs{display:block;font:500 9px "Trebuchet MS",sans-serif;letter-spacing:0;text-transform:none;opacity:.8}',
    /* overlays and toasts */
    '.ex-ov{position:fixed;inset:0;z-index:1400;display:grid;place-items:center;padding:16px;background:rgba(5,8,18,.78)}',
    '.ex-ovc{max-width:480px;width:100%;text-align:center}',
    '.ex-ticket{position:relative;background:linear-gradient(#f4ecd2,#e6d9b2);color:#2b1d12;border:2px solid #b79c5a;border-radius:10px;padding:20px 18px 18px;box-shadow:0 14px 40px rgba(0,0,0,.7)}',
    '.ex-ticket h2{margin:0;font:700 26px Georgia,serif}',
    '.ex-ticket .big-st{width:170px;margin:8px auto;animation:exStamp .7s cubic-bezier(.2,.9,.3,1.2) both}.ex-ticket .big-st svg{width:100%;height:auto;display:block}',
    '.ex-ticket .row{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:12px}',
    '.ex-toasts{position:fixed;left:50%;bottom:112px;transform:translateX(-50%);z-index:1450;display:flex;flex-direction:column;gap:6px;align-items:center;pointer-events:none}',
    '.ex-toast{background:linear-gradient(#35200f,#291808);color:#f6e6b4;border:1px solid #d8b050;border-radius:8px;padding:8px 16px;box-shadow:0 6px 16px rgba(0,0,0,.6);font:14px Georgia,serif;animation:exToast 4.2s ease both;max-width:92vw}',
    '.ex-panel a{color:#7a2a34;font-weight:700}',
    '.ex-tip{font-size:13px;color:#6b5636;margin:8px 2px}.ex-panel.dark .ex-tip,.ex-scene>.ex-tip{color:#d8c48e}',
    '@keyframes exPulse{0%,100%{box-shadow:0 0 0 0 rgba(255,154,74,.7)}50%{box-shadow:0 0 0 6px rgba(255,154,74,0)}}',
    '@keyframes exBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}',
    '@keyframes exStamp{0%{transform:scale(2.6) rotate(-24deg);opacity:0}55%{transform:scale(.92) rotate(-6deg);opacity:1}72%{transform:scale(1.05) rotate(-6deg)}100%{transform:scale(1) rotate(-6deg);opacity:1}}',
    '@keyframes exBanner{0%{opacity:0;transform:translateY(14px)}15%{opacity:1;transform:none}80%{opacity:1}100%{opacity:0;transform:translateY(-10px)}}',
    '@keyframes exToast{0%{opacity:0;transform:translateY(-10px)}8%{opacity:1;transform:none}88%{opacity:1}100%{opacity:0}}',
    '@keyframes exRock{0%,100%{transform:translateY(0)}50%{transform:translateY(1.5px)}}',
    '@media (max-width:760px){' + X + '.ex-top .ex-btn{padding:4px 8px;font-size:12px}' + X + '.ex-clock{display:none}' + X + '#look-fab{--fab-b:92px}' + X + '.ex-app[data-scene=sleeper] .ex-win{height:30vh}' + X + '.ex-cb{font-size:9px;letter-spacing:.02em}' + X + '.ex-deco{height:56px}' + X + '.ex-grid{grid-template-columns:1fr}' + X + '.ex-map{display:none}' + X + '.ex-list{display:block}' + X + '.ex-top{padding-right:60px;gap:8px}' + X + '.ex-logo{font-size:12px;letter-spacing:.1em;white-space:nowrap}' + X + '.ex-logo i{font-size:20px}' + X + '.ex-sconce{display:none}' + X + '.ex-wallrow{padding:10px 6px 0}' + X + '.ex-win{border-width:9px}' + X + '.ex-pimg{width:84px}' + X + '.ex-cb{width:100px}' + X + '.ex-deco{height:60px}' + X + '.ex-panel{padding:12px}' + X + '.ex-stat{order:5;flex-basis:100%}' + X + '.ex-next .tk-goal{padding:5px 8px;font-size:13px}' + X + '.ex-app[data-tool=on] .ex-next .tk-gy{display:none}}',
    '@media (prefers-reduced-motion:reduce){' + X + '.ex-pimg,' + X + '.ex-dots i.cur{animation:none}}'
  ].map(i => i.charAt(0) === '@' ? i : scope(i)).join('\n');

  /* ---------- the map's layout ---------- */
  const POS = (() => {
    const p = {}, rows = [[120, [90, 270, 450, 630, 810]], [270, [810, 630, 450, 270, 90]], [420, [90, 330, 570, 810]]]; let i = 0;
    rows.forEach(r => r[1].forEach(x => { p[L.MAIN[i++]] = { x, y: r[0] }; }));
    L.SPURS.forEach(sp => { const f = p[sp.fork]; p[sp.stop.id] = { x: f.x, y: f.y - 66 }; });
    return p;
  })();
  const TRACK = 'M90 120H810Q872 120 872 195Q872 270 810 270H90Q28 270 28 345Q28 420 90 420H810';
  const CARS = [['sleeper', 'Compartment', 'Route, ticket book', 'Home'], ['dining', 'Dining car', 'Bot games', 'Play games'], ['library', 'Library car', 'Books, courses', 'Books, lessons'], ['puzzle', 'Puzzles', 'Puzzles, tactics, rush', 'Tactics'], ['obs', 'Observation', 'Board Sense', 'Board Sense'], ['engine', 'Engine room', 'Analysis', 'Game review']];   // [id, name, tooltip, small label under the name]
  const CAR_TOOLS = {
    library: [['books', 'Books', 'Read in the library. Public-domain chess books.'], ['courses', 'Courses', 'Lessons, step by step.'], ['openings', 'Openings', 'Learn and drill openings.'], ['endgames', 'Endgames', 'The positions every player should know.']],
    puzzle: [['puzzles', 'Puzzles', 'Solve tactics puzzles.'], ['smart', 'Smart puzzles','Exercises picked for your weak spots.'], ['rush', 'Puzzle Rush', 'Solve as many as you can, fast.'], ['challenges', 'Challenges', 'Small chess challenges and minis.']]
  };
  CAR_TOOLS.obs = [['boardsense', 'Board Sense games', 'Games that train your eyes and memory: flash, fog, ghost pieces, lines of force and more.']];
  CAR_TOOLS.engine = [['review', 'Game review', 'Go through your games with the engine and find the moments that mattered. Needs a finished game: play one in the dining car first.']];
  const SOLO = {};

  function mount(rootEl, ctx) {
    const D = root.document, A = root.ExpressArt, now = () => Date.now();
    const had = !!sget(KEYS.j, null);
    let st, album = L.albumClean(sget(KEYS.a, null)), log = loadLog();
    if (had) st = L.clean(sget(KEYS.j, null), now()); else { let pr; try { pr = root.ChessLearn && root.ChessLearn.rate().r; } catch (e) { } st = L.fresh(now(), pr); }
    const save = () => { sset(KEYS.j, st); sset(KEYS.a, album); };
    save();
    let lastAfter = null;   // the advisor's line after the last champion game (L.debrief), shown in the dining car and on the ticket
    let scene = 'sleeper', tab = 'route', sheetId = null, line = null, toolStop = null, toolId = null, gameBusy = false, win = null, ovEl = null, prevPhase = L.phase(st), dead = false, curSceneTok = 0;
    const timers = [], offs = [];
    const every = (f, ms) => { const id = setInterval(f, ms); timers.push(id); return id; };
    const later = (f, ms) => { const id = setTimeout(() => { if (!dead) f(); }, ms); timers.push(id); return id; };
    const nodeNow = () => L.node(st.cur), stop = () => nodeNow().stop;
    const env = { count: (t, s) => { try { return ctx.tools.count(t, s); } catch (e) { return 0; } }, log: (k, s) => L.logCount(log, k, s) };

    rootEl.innerHTML = '<div class="ex-app" data-scene="sleeper"><div class="ex-top" role="banner"></div><div class="ex-wallrow"><div class="ex-sconce"><b></b><i></i></div><section class="ex-win"><canvas class="ex-cv"></canvas><div class="ex-curt l"></div><div class="ex-curt r"></div><div class="ex-val"></div><div class="ex-banner"></div><div class="ex-wlabel"></div></section><div class="ex-sconce"><b></b><i></i></div></div><main class="ex-body ex-scene"></main><nav class="ex-cars" aria-label="Carriages"></nav><div class="ex-toasts"></div></div>';
    const app = rootEl.querySelector('.ex-app'), top = app.querySelector('.ex-top'), body = app.querySelector('.ex-body'), carsEl = app.querySelector('.ex-cars'), cv = app.querySelector('.ex-cv'), wlabel = app.querySelector('.ex-wlabel'), banner = app.querySelector('.ex-banner'), toasts = app.querySelector('.ex-toasts');

    /* ---------- the day and the window ---------- */
    const doy = () => { const d = new Date(); return Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5); };
    const clockH = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
    const dayInfo = () => L.dayPhase(root.__exHour != null ? root.__exHour : clockH(), doy());
    const applyDay = () => { const di = dayInfo(); app.style.setProperty('--ex-light', di.light.toFixed(2)); app.style.setProperty('--ex-lamp', (1 - di.light * 0.85).toFixed(2)); app.dataset.day = di.name; if (win) { win.setInfo(di); if (root.__exHour != null) win.setHour(root.__exHour); } };
    win = A.windowCtl(cv, { region: stop().region, info: dayInfo() });
    const ph0 = L.phase(st);
    if (ph0 === 'station' || ph0 === 'ready') win.stopAt(stop().name);
    win.start(); applyDay();

    /* ---------- small helpers ---------- */
    const toast = (text, ms) => { const t = D.createElement('div'); t.className = 'ex-toast'; t.textContent = text; if (ms) t.style.animationDuration = ms + 'ms'; toasts.appendChild(t); later(() => t.remove(), (ms || 4200) + 100); };
    const lock = (name, how) => root.ThemeKit && root.ThemeKit.lockText ? root.ThemeKit.lockText(name, how) : esc(name) + ' is locked. To open it: ' + esc(how) + '.';   // returns safe html; every lock says how to open it
    const sayNow = (sit, noRender) => { line = L.say(st, sit); if (L.PASS[line.who] && !album.met[line.who]) { album.met[line.who] = now(); save(); } if (!noRender && scene === 'sleeper') draw(); return line; };
    const portrait = (id, mood, pose) => A.person(id, mood, pose, { label: (L.PASS[id] || {}).name || id });
    const champPortrait = (cid, mood) => A.person(cid, mood || 'neutral', 'idle', { label: cid });
    const phaseWord = () => ({ enroute: 'En route to ', station: 'In the station at ', ready: 'Ready to depart from ', done: 'Journey complete' })[L.phase(st)];

    function nextBlock() {   // the always-visible What / Where / Why line. Its Go opens the tool itself where one tool fits. Not shown while a game runs, or when you are already in that tool
      const TK = root.ThemeKit, s = L.nextStep(st, album, env); if (!TK || !TK.nextHtml) return '';
      const here = s.act === 'tool' && toolId === s.tool;
      return '<div class="ex-next' + (s.hot ? ' hot' : '') + '">' + TK.nextHtml({ what: s.what, where: s.where, why: s.why, go: gameBusy || here ? false : s.go }) + '</div>';
    }
    function runStep() {
      if (gameBusy || dead) return; const s = L.nextStep(st, album, env);
      if (s.act === 'tool') go(s.car, s.tool); else if (s.act === 'car') go(s.car); else if (s.act === 'champ') playChampion(); else if (s.act === 'punch') doPunch();
      else if (s.act === 'lap') doLap();
    }
    function drawTop() {
      const pg = L.progress(st, album), ph = L.phase(st), nd = nodeNow();
      top.innerHTML = '<div class="ex-logo"><i>\u{1F682}</i>Night Express</div><div class="ex-stat">' + (ph === 'done' ? 'Journey complete' : phaseWord() + '<b>' + esc(stop().name) + '</b> <span class="ex-stopn">' + (nd.kind === 'spur' ? 'bonus stop' : 'stop ' + (nd.idx + 1) + ' of ' + L.STOPS.length) + '</span>') + '<div class="ex-dots">' + L.MAIN.map(id => '<i class="' + (st.cleared.includes(id) ? 'on' : (id === st.cur || id === st.ret) ? 'cur' : '') + '" title="' + esc(L.node(id).stop.name) + '"></i>').join('') + '</div></div>' +
        '<div class="ex-clock" title="Lap ' + st.lap + '">' + pad(new Date().getHours()) + ':' + pad(new Date().getMinutes()) + '</div><button class="ex-btn ghost" data-a="leave" title="Back to the normal app">Leave the train</button>' + nextBlock();
      wlabel.textContent = (ph === 'done' ? 'End of the line' : ph === 'enroute' ? 'Approaching ' + stop().name : stop().name + ' station') + '  ·  Lap ' + st.lap + '  ·  ' + pg.cleared + '/' + pg.total;
    }
    const pad = n => (n < 10 ? '0' : '') + n;
    function drawCars() {
      const need = {}; const fl = st.tasks[st.cur] || {};
      if (!st.done) L.tasksOf(st.cur).forEach(t => { if (!fl[t.id]) { const c = L.taskCar(t); need[c] = (need[c] || 0) + 1; } });
      const ph = L.phase(st); if (ph === 'station' || ph === 'ready') need.dining = (need.dining || 0) + (ph === 'station' ? 1 : 0); if (ph === 'ready') need.sleeper = 1;
      carsEl.innerHTML = CARS.map(c => '<button class="ex-cb' + (scene === c[0] ? ' on' : '') + '" data-car="' + c[0] + '" title="' + esc(c[2]) + '">' + A.carIcon(c[0] === 'engine' ? 'engine' : c[0], scene === c[0] || need[c[0]]) + esc(c[1]) + '<small class="ex-cs">' + esc(c[3]) + '</small>' + (need[c[0]] ? '<span class="dot">' + need[c[0]] + '</span>' : '') + '</button>').join('');
    }

    /* ---------- scenes ---------- */
    function stopTool() { if (typeof toolStop === 'function') { try { toolStop(); } catch (e) { console.error(e); } } toolStop = null; toolId = null; }
    function go(name, tool) {
      stopTool(); curSceneTok++; scene = name; app.dataset.scene = name; delete app.dataset.tool; sheetId = null; drawCars();
      draw(); if (tool) openTool(tool); rootEl.scrollTop = 0;
    }
    function toolFrame(title, backLabel) {
      app.dataset.tool = 'on'; toasts.innerHTML = ''; body.innerHTML = '<div class="ex-scene">' + A.deco(scene).replace('class="ex-deco"', 'class="ex-deco sm"') + '<div class="ex-back"><button class="ex-btn ghost" data-a="back">← ' + esc(backLabel) + '</button><b>' + esc(title) + '</b>' + tasksChip() + '</div><div class="ex-frame"><div class="ex-tool"></div></div></div>';
      return body.querySelector('.ex-tool');
    }
    function tasksChip() {   // keeps "Hastings: 1/3 tasks" in view inside every tool
      if (st.done) return ''; const fl = st.tasks[st.cur] || {}, since = st.began[st.cur] || 0, ts = L.tasksOf(st.cur), ph = L.phase(st);
      return '<span class="ex-chip">' + esc(stop().name) + (ph === 'station' ? ': tasks done, go to the dining car' : ph === 'ready' ? ': beaten, punch your ticket' : ': ' + ts.filter(t => fl[t.id] || L.taskProg(t, env, since).done).length + '/' + ts.length + ' tasks') + '</span>';
    }
    function viaShow(t) {   // ChessUI.show / jumps from inside a tool land in the right carriage's brass frame, not in a plain sheet
      if (dead || gameBusy) return; const c = L.TOOL_CAR[t]; if (c && c !== 'sleeper') scene = c;
      stopTool(); curSceneTok++; app.dataset.scene = scene; drawCars();
      const tl = ctx.tools && ctx.tools.get ? ctx.tools.get(t) : null, host = toolFrame(tl ? tl.name : t, 'Back to the ' + CARS.find(x => x[0] === scene)[1].toLowerCase());
      toolId = t; toolStop = () => ctx.stop(host); drawTop(); rootEl.scrollTop = 0; return host;
    }
    function openTool(id) {
      const tl = ctx.tools && ctx.tools.get ? ctx.tools.get(id) : null, nm = tl ? tl.name : id, c = CARS.find(x => x[0] === scene);
      const host = toolFrame(nm, scene in SOLO ? 'Back to the compartment' : 'Back to the ' + c[1].toLowerCase());
      toolId = id; const r = ctx.open(id, host); toolStop = typeof r === 'function' ? r : null; drawTop(); rootEl.scrollTop = 0;   // drawTop again: the next-step line now knows which tool is open
    }
    function draw() {
      drawTop();
      if (scene === 'sleeper') return drawSleeper();
      if (scene === 'dining') return drawDining();
      if (scene in CAR_TOOLS) return drawTools(scene);
    }
    function hdr(title, sub) { return '<h2 class="ex-st">' + esc(title) + '</h2><p class="ex-sub">' + esc(sub) + '</p>'; }
    function drawTools(sc) {
      const c = CARS.find(x => x[0] === sc), fl = st.tasks[st.cur] || {}, needTools = {};
      if (!st.done) L.tasksOf(st.cur).forEach(t => { if (!fl[t.id]) L.taskTools(t).forEach(x => { needTools[x] = 1; }); });   // also Board Sense "got right" tasks (they have no tool of their own)
      body.innerHTML = '<div class="ex-scene">' + hdr(c[1], c[2]) + A.deco(sc) + '<div class="ex-tcards">' + CAR_TOOLS[sc].map(t => '<button class="ex-tc" data-a="tool" data-t="' + t[0] + '">' + (needTools[t[0]] ? '<span class="need">needed</span>' : '') + '<b>' + esc(t[1]) + '</b><span>' + esc(t[2]) + '</span><i>Open</i></button>').join('') + '</div></div>';
    }
    const lessonAttr = r => 'data-kind="' + esc(r.kind) + '" data-id="' + esc(r.id) + '" data-label="' + esc(r.label) + '"' + (r.course ? ' data-course="' + esc(r.course) + '"' : '');   // Opponents.open reads these back (the lesson click)
    function advisorHtml() {   // a passenger in the dining car names the champion's style, offers the prep lesson, and after a game says what to learn. The weak spot is a lock until you have played the champion once
      const O = root.Opponents, ch = L.champion(st, st.cur); if (st.done || !O || !ch || !ch.type) return '';
      const b = L.brief(st, st.cur, O.seen(L.metKey(st.cur, ch.type))), after = lastAfter && lastAfter.id === st.cur ? lastAfter : null, p = L.PASS[b.who]; if (!album.met[b.who]) { album.met[b.who] = now(); save(); }   // whoever you see talking counts as met
      const lessons = after ? after.lessons : b.prep ? [b.prep] : [];
      const say = after ? after.text : b.hint + ' ' + (b.met ? 'Weak spot: ' + b.weak : '');
      return '<div class="ex-pc ex-adv"><div class="ex-port">' + portrait(b.who, 'neutral', 'point') + '</div><div><b>' + esc(p.name) + '</b><small>' + esc(p.role) + '. ' + esc(ch.name) + ' is ' + esc(b.label) + '.</small><div class="ex-mute" style="margin-top:4px">' + esc(say) + (!after && !b.met ? ' ' + lock(ch.name + '\'s weak spot', 'play ' + ch.name + ' once in the dining car. The report comes after the game') : '') + '</div>' +
        lessons.map(r => '<button class="ex-btn ghost" data-a="lesson" ' + lessonAttr(r) + ' style="margin-top:6px">' + (after ? 'Open: ' : 'Learn first: ') + esc(r.label) + '</button> ').join('') + '</div></div>';
    }
    function drawDining() {
      const ph = L.phase(st), ch = L.champion(st, st.cur), rv = L.rivals(st, st.cur);
      let champ;
      if (ph === 'station') champ = '<div class="ex-pc champ"><div class="ex-port">' + champPortrait(ch.name, 'neutral') + '</div><div><b>' + esc(ch.name) + '</b><small>' + esc(ch.title) + ', rated about ' + ch.rating + '</small><button class="ex-btn" data-a="champ" style="margin-top:6px">Challenge the champion</button></div></div>';
      else if (ph === 'ready') champ = '<div class="ex-pc champ"><div class="ex-port">' + champPortrait(ch.name, 'sly') + '</div><div><b>' + esc(ch.name) + '</b><small>Beaten! The conductor can punch your ticket now.</small><button class="ex-btn" data-a="punch" style="margin-top:6px">Punch my ticket</button></div></div>';
      else if (ph === 'enroute') champ = '<div class="ex-pc champ" style="opacity:.8"><div class="ex-port" style="filter:grayscale(1) brightness(.6)">' + champPortrait(ch.name, 'neutral') + '</div><div><b>' + esc(ch.name) + '</b><small>' + esc(ch.title) + '. ' + lock(ch.name + '\'s table', 'finish the tasks for ' + stop().name) + '</small></div></div>';
      else champ = '';
      const bwOpen = !st.done && L.tasksOf(st.cur).some(t => t.kind === 'botwin' && !(st.tasks[st.cur] || {})[t.id]);
      body.innerHTML = '<div class="ex-scene">' + hdr('Dining car', 'Games with the passengers. Beating a passenger counts for "passenger beaten" tasks. The city champion sits here once the train is in the station.') + A.deco('dining') + '<div class="ex-riv">' + champ + advisorHtml() +
        rv.map(r => '<div class="ex-pc"><div class="ex-port">' + portrait(r.id, 'neutral', 'idle') + '</div><div><b>' + esc(r.name) + '</b> ' + (bwOpen ? '<span class="ex-badge wait">needed</span>' : '') + '<small>' + esc(r.role) + ', ' + esc(r.style) + '. About ' + r.rating + '.</small><button class="ex-btn" data-a="rival" data-id="' + r.id + '" style="margin-top:6px">Play</button></div></div>').join('') +
        '<div class="ex-pc"><div class="ex-port">' + portrait('porter', 'happy', 'hold') + '</div><div><b>The open table</b><small>Choose any bot and time control yourself.</small><button class="ex-btn ghost" data-a="tool" data-t="bots" style="margin-top:6px">Bot lobby</button> <button class="ex-btn ghost" data-a="tool" data-t="online" style="margin-top:6px">Online</button></div></div></div></div>';
    }

    /* ---------- the compartment: current stop, passengers, route map, ticket book ---------- */
    const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
    function goBtn(t, bright) {   // Go opens the tool itself when one tool fits the task, else the carriage
      const g = L.taskGo(t); return '<button class="ex-btn' + (bright ? '' : ' ghost') + '" data-a="' + (g.tool ? 'cartool' : 'car') + '" data-car="' + g.car + '"' + (g.tool ? ' data-t="' + g.tool + '"' : '') + '>Go</button>';
    }
    function taskRows(id, since, flags) {
      let first = true;   // the first open task gets the bright Go: one clear next action
      return L.tasksOf(id).map(t => {
        const p = L.taskProg(t, env, since), done = !!flags[t.id] || p.done, pc = done ? 100 : Math.round(100 * p.have / p.need), note = done ? '' : L.taskNote(t);
        return '<div class="ex-task' + (done ? ' done' : '') + '"><span class="ex-tick">✓</span><div class="ex-tl">' + esc(L.taskLabel(t)) + (note ? '<div class="ex-mute">' + esc(note) + '</div>' : '') + '<div class="ex-bar"><i style="width:' + pc + '%"></i></div></div>' + (done ? '' : goBtn(t, first && !(first = false))) + '</div>';
      }).join('');
    }
    function errandRow(id) {   // the postcard errand: its own row, optional, with the reward said and a Go button
      const s = L.node(id).stop, er = s.errand, got = !!album.cards[id], p = L.taskProg(er, env, st.began[id] || 0), note = L.taskNote(er);
      return '<div class="ex-task ex-errand' + (got ? ' done' : '') + '"><span class="ex-tick">✓</span><div class="ex-tl"><i>Optional:</i> ' + esc(L.taskLabel(er)) + ' (' + (got ? 'done' : p.have + ' of ' + p.need) + ')' +
        '<div class="ex-mute">' + (got ? 'Postcard collected. It is in your Postcards tab.' : 'Reward: a postcard for your album, with a picture and a fact about ' + esc(s.name) + '. Counts any time, even after the journey ends.' + (note ? ' ' + esc(note) : '')) + '</div>' +
        (got ? '' : '<div class="ex-bar"><i style="width:' + Math.round(100 * p.have / p.need) + '%"></i></div>') + '</div>' + (got ? '' : goBtn(er, false)) + '</div>';
    }
    function stopCard() {
      if (st.done) { const o = L.openLeft(st, album);
        return '<div class="ex-panel"><h2>End of the line</h2><p>You rode the whole Grand Tour: ' + L.STOPS.length + ' stops. Open the ticket book to see your stamps.</p>' +
          (o.cards ? '<p>' + plural(o.cards, 'postcard') + ' still open. They still count: do the errand and the postcard comes by itself. <button class="ex-btn ghost" data-a="cardstab">Show my postcards</button></p>' : '') +
          (o.spurs ? '<p>' + plural(o.spurs, 'branch line') + ' not taken. Ride again to take ' + (o.spurs === 1 ? 'it' : 'them') + ' after the fork city.</p>' : '') +
          '<button class="ex-btn big" data-a="lap">Ride again (lap ' + (st.lap + 1) + ', stronger champions)</button></div>'; }
      const nd = nodeNow(), s = nd.stop, ph = L.phase(st), ch = L.champion(st, st.cur), since = st.began[st.cur] || 0, fl = st.tasks[st.cur] || {};
      const badge = ph === 'enroute' ? '<span class="ex-badge wait">tasks on the way</span>' : ph === 'station' ? '<span class="ex-badge go">champion waiting</span>' : '<span class="ex-badge go">ticket ready</span>';
      let act = '';
      if (ph === 'station') act = '<div class="ex-champ"><div class="ex-port">' + champPortrait(ch.name, 'neutral') + '</div><div><b>' + esc(ch.name) + '</b>, ' + esc(ch.title.toLowerCase()) + '<div class="ex-mute">Rated about ' + ch.rating + (ch.ease ? ' (eased by ' + ch.ease + ' after losses)' : '') + '. A real game in the dining car. You need a win: a draw or a very short game does not count.</div><button class="ex-btn" data-a="champ" style="margin-top:6px">Challenge ' + esc(ch.name.split(' ')[0]) + '</button></div></div>';
      else if (ph === 'ready') act = '<div class="ex-champ"><div class="ex-port">' + portrait('conductor', 'happy', 'hold') + '</div><div><b>You beat ' + esc(ch.name) + '.</b><div class="ex-mute">The conductor is ready with the punch.</div><button class="ex-btn big" data-a="punch" style="margin-top:6px">Punch my ticket</button></div></div>';
      else act = '<div class="ex-tip">When every task is done the train pulls into the station and the champion takes a seat in the dining car. Only play after this stop began counts: earlier play does not.</div>';
      const open = nd.kind === 'main' && !st.ret ? L.spursOpen(st).map(id => L.SPURS.find(x => x.id === id)) : [];   // a branch line you can ride now: said here, not only in the ticket overlay
      const branch = open.map(x => '<div class="ex-tip">Branch line open: the ' + esc(x.name) + ' to ' + esc(x.stop.name) + ', a bonus stop with its own stamp and postcard. <button class="ex-btn ghost" data-a="detour" data-id="' + x.id + '">Ride it now</button></div>').join('');
      return '<div class="ex-panel"><h2>' + (nd.kind === 'spur' ? esc(nd.spur.name) + ': ' : 'Next stop: ') + esc(s.name) + ' ' + badge + '</h2><div class="ex-mute">' + esc(s.country) + '. ' + esc(s.tag) + '.' + (st.ret ? ' <a href="#" data-a="abandon">Back to the main line</a>' : '') + '</div>' +
        '<div style="margin-top:8px">' + taskRows(st.cur, since, fl) + errandRow(st.cur) + '</div>' + act + branch + '</div>';
    }
    function paxBox() {
      if (!line) { line = L.say(st, L.phase(st) === 'station' ? 'station' : L.phase(st) === 'ready' ? 'ready' : had || st.cleared.length ? 'enroute' : 'board'); if (L.PASS[line.who] && !album.met[line.who]) album.met[line.who] = now(); }   // whoever you see talking counts as met
      const p = L.PASS[line.who] || { name: line.who, role: '' };
      return '<div class="ex-panel dark"><div class="ex-hint"><b>' + esc(L.PASS.conductor.name) + ', conductor:</b> ' + esc(L.hint(st)) + '</div><div class="ex-pax"><div class="ex-pimg">' + portrait(line.who, line.mood, line.pose) + '</div><div class="ex-bubble"><b>' + esc(p.name) + '</b> <i>' + esc(p.role) + '</i><p>' + esc(line.text) + '</p><button class="ex-btn ghost" data-a="chat">Talk to a passenger</button></div></div></div>';
    }
    function mapSVG() {
      const ids = L.MAIN.concat(L.SPURS.map(s => s.stop.id)), open = L.spursOpen(st);
      const links = L.SPURS.map(sp => { const a = POS[sp.fork], b = POS[sp.stop.id]; return '<path d="M' + a.x + ' ' + a.y + 'L' + b.x + ' ' + b.y + '" stroke="' + (st.cleared.includes(sp.fork) ? '#b8892f' : '#a89868') + '" stroke-width="5" stroke-dasharray="3 7" fill="none" stroke-linecap="round"/>'; }).join('');
      const nodes = ids.map(id => {
        const nd = L.node(id), p = POS[id], sp = nd.kind === 'spur', cl = st.cleared.includes(id), cur = st.cur === id, avail = !sp || open.includes(nd.spur.id) || cl || cur, r = sp ? 12 : 16;
        const fill = cl ? '#e8c76a' : cur ? '#ff9a4a' : avail ? '#f4ecd2' : '#c9bd9a';
        const lab = '<text x="' + p.x + '" y="' + (sp ? p.y - 20 : p.y + 34) + '" text-anchor="middle">' + esc(nd.stop.name) + '</text>' + (sp ? '' : '<text class="sm" x="' + p.x + '" y="' + (p.y + 49) + '" text-anchor="middle">' + (cl ? 'stamped' : cur ? 'you are here' : '') + '</text>');
        const mark = cl ? '<path d="M' + (p.x - 6) + ' ' + p.y + 'l4 5 8-10" stroke="#3a2314" stroke-width="3" fill="none"/>' : cur ? '<text x="' + p.x + '" y="' + (p.y + 6) + '" text-anchor="middle" style="font:15px sans-serif;fill:#2a1a08">\u{1F682}</text>' : '';
        return '<g class="ex-mn' + (avail ? '' : ' lock') + '" data-a="node" data-id="' + id + '" tabindex="0"><circle class="base" cx="' + p.x + '" cy="' + p.y + '" r="' + (r + 5) + '" fill="rgba(0,0,0,.001)"/><circle class="base" cx="' + p.x + '" cy="' + p.y + '" r="' + r + '" fill="' + fill + '" stroke="' + (sp ? '#7a2a34' : '#3a2314') + '" stroke-width="3" ' + (avail ? '' : 'stroke-dasharray="3 3"') + '>' + (cur ? '<animate attributeName="r" values="' + r + ';' + (r + 3) + ';' + r + '" dur="1.4s" repeatCount="indefinite"/>' : '') + '</circle>' + mark + lab + '</g>';
      }).join('');
      return '<svg class="ex-map" viewBox="0 0 900 480" role="img" aria-label="Route map"><path d="' + TRACK + '" stroke="#3a2314" stroke-width="12" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="' + TRACK + '" stroke="#c9b27a" stroke-width="5" fill="none" stroke-dasharray="2 9" stroke-linecap="round"/>' + progressPath() + links + nodes + '</svg>';
    }
    function progressPath() {
      // gold track up to the last cleared main stop (a path through the node positions along the snake)
      const last = L.MAIN.filter(id => st.cleared.includes(id)).length; if (!last) return '';
      let d = ''; const pts = L.MAIN.slice(0, Math.min(last, L.MAIN.length)).map(id => POS[id]);
      pts.forEach((p, i) => { if (!i) d += 'M' + p.x + ' ' + p.y; else { const q = pts[i - 1]; if (q.y === p.y) d += 'L' + p.x + ' ' + p.y; else d += 'Q' + (q.x > 450 ? 872 : 28) + ' ' + (q.y + (p.y - q.y) / 2) + ' ' + p.x + ' ' + p.y; } });
      return '<path d="' + d + '" stroke="#f0d27a" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".95"/>';
    }
    function mapList() {
      const open = L.spursOpen(st);
      return '<div class="ex-list">' + L.MAIN.map(id => { const nd = L.node(id), cl = st.cleared.includes(id), cur = st.cur === id;
        const sp = L.SPURS.filter(x => x.fork === id && (st.cleared.includes(id))).map(x => '<div class="ex-mute" style="margin-left:18px">↳ ' + esc(x.name) + ': ' + esc(x.stop.name) + (st.cleared.includes(x.stop.id) ? ' (stamped)' : open.includes(x.id) ? ' (open)' : '') + '</div>').join('');
        return '<div data-a="node" data-id="' + id + '" style="padding:6px 0;border-bottom:1px dashed #b79c5a;cursor:pointer"><b>' + (cl ? '✓ ' : cur ? '▶ ' : '· ') + esc(nd.stop.name) + '</b> <span class="ex-mute">' + esc(nd.stop.tag) + '</span></div>' + sp; }).join('') + '</div>';
    }
    function sheetHTML(id) {
      const nd = L.node(id); if (!nd) return ''; const s = nd.stop, cl = st.cleared.includes(id), cur = st.cur === id, seen = cl || cur, sp = nd.kind === 'spur', open = sp && L.spursOpen(st).includes(nd.spur.id);
      const how = sp ? (open ? 'take the ' + nd.spur.name + ' and reach ' + s.name : 'clear ' + L.node(nd.spur.fork).stop.name + ', then take the ' + nd.spur.name) : L.reach(id);
      let h = '<div class="ex-sheet"><h3>' + esc(s.name) + ', ' + esc(s.country) + (sp ? ' <span class="ex-badge">' + esc(nd.spur.name) + '</span>' : '') + '</h3><div class="ex-mute">' + esc(s.tag) + '</div>';
      if (seen) h += '<ul>' + s.facts.map(f => '<li>' + esc(f) + '</li>').join('') + '</ul>'; else h += '<p class="ex-mute">' + lock('The story of ' + s.name, how) + '</p>';
      if (cl || cur || open) { const ch = L.champion(st, id); h += '<div class="ex-mute">Champion: ' + esc(ch.name) + ', ' + esc(ch.title.toLowerCase()) + ', about ' + ch.rating + '.</div><div class="ex-mute">Tasks: ' + s.tasks.map(t => esc(L.taskLabel(t))).join('; ') + '.</div>'; }
      if (open && !st.ret && !st.done && L.node(st.cur).kind === 'main') h += '<p><button class="ex-btn" data-a="detour" data-id="' + nd.spur.id + '">Ride the ' + esc(nd.spur.name) + '</button></p>';
      return h + '</div>';
    }
    function bookHTML() {
      const pg = L.progress(st, album);
      const stub = (id, i) => { const nd = L.node(id), s = nd.stop, got = album.stamps[id], hole = ['star', 'dia', '', 'star'][i % 4];
        return '<div class="ex-stub' + (got ? ' stamped' : ' empty') + '"><div class="n">' + (nd.kind === 'spur' ? 'Branch' : 'Stop ' + (i + 1)) + ' · ' + esc(s.country) + '</div><b>' + esc(s.name) + '</b><div class="ex-mute">' + (got ? new Date(got).toLocaleDateString() : 'not yet') + '</div>' + (got ? '<span class="ex-hole ' + hole + '"></span><div class="st">' + A.stamp({ name: s.name, sym: s.sym, region: s.region, country: s.country }, { date: new Date(got).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' }) }) + '</div>' : '') + '</div>'; };
      return '<div class="ex-mute" style="margin-bottom:8px">Stamps ' + pg.stamps + '/' + pg.stampTotal + ' · Postcards ' + pg.cards + '/' + pg.stampTotal + ' · Laps finished ' + album.laps + '</div><div class="ex-tip">' + esc(L.welcome()[2]) + '</div><div class="ex-book">' + L.MAIN.map((id, i) => stub(id, i)).join('') + L.SPURS.map((sp, i) => stub(sp.stop.id, i)).join('') + '</div>';
    }
    function cardsHTML() {
      const ids = L.MAIN.concat(L.SPURS.map(s => s.stop.id));
      return '<div class="ex-cards">' + ids.map((id, i) => { const nd = L.node(id), s = nd.stop, got = album.cards[id], r = ((i * 37) % 7) - 3;
        if (got) return '<div class="ex-card" style="--r:' + r + 'deg"><canvas data-pc="' + id + '"></canvas><p><b>' + esc(s.name) + '.</b> ' + esc(s.facts[0]) + '</p></div>';
        const began = st.began[id] != null;
        if (!began) return '<div class="ex-card empty"><div>' + lock('The postcard from ' + s.name, L.reach(id)) + '</div></div>';
        const p = L.taskProg(s.errand, env, st.began[id]);
        return '<div class="ex-card empty"><div>Postcard errand for ' + esc(s.name) + ':<br><b>' + esc(L.taskLabel(s.errand)) + '</b> (' + p.have + ' of ' + p.need + ')<br><span class="ex-mute">Reward: this postcard. It counts any time.</span><br>' + goBtn(s.errand, false) + '</div></div>'; }).join('') + '</div>';
    }
    function metHTML() {
      return '<div class="ex-met">' + Object.keys(L.PASS).map(id => { const p = L.PASS[id], got = album.met[id]; return '<div><div class="ex-port ' + (got ? '' : 'off') + '">' + portrait(id, 'happy', 'idle') + '</div><b>' + esc(got ? p.name : '???') + '</b><div class="ex-mute">' + (got ? esc(p.role) : lock('This passenger', 'reach stop ' + L.firstStop(id) + ', then talk to the passengers' + (p.rival ? ' or play them in the dining car' : ''))) + '</div></div>'; }).join('') + '</div>';
    }
    function drawSleeper() {
      const tabs = [['route', 'Route map'], ['book', 'Ticket book'], ['cards', 'Postcards'], ['met', 'Passengers']];
      let inner = tab === 'route' ? mapSVG() + mapList() + (sheetId ? sheetHTML(sheetId) : '<div class="ex-tip" style="color:#7a6542">Tap a city for its story. Gold track is where you have been. Dashed cities are locked: tap one to see how to open it.</div>') : tab === 'book' ? bookHTML() : tab === 'cards' ? cardsHTML() : metHTML();
      const hi = !album.intro && !st.cleared.length ? '<div class="ex-panel dark ex-welcome"><h3>Welcome aboard the Night Express</h3><ul>' + L.welcome().map(x => '<li>' + esc(x) + '</li>').join('') + '</ul><button class="ex-btn" data-a="intro">Got it</button></div>' : '';   // new player: why you are here, in 4 lines
      body.innerHTML = '<div class="ex-scene">' + hi + '<div class="ex-grid"><div>' + stopCard() + '</div><div>' + paxBox() + '</div></div><div class="ex-tabs" style="margin-top:14px">' + tabs.map(t => '<button data-a="tab" data-t="' + t[0] + '" class="' + (tab === t[0] ? 'on' : '') + '">' + t[1] + '</button>').join('') + '</div><div class="ex-panel">' + inner + '</div></div>';
      body.querySelectorAll('canvas[data-pc]').forEach(c => { const nd = L.node(c.dataset.pc); try { A.postcard(c, { name: nd.stop.name, region: nd.stop.region, sym: nd.stop.sym }); } catch (e) { console.error(e); } });
    }

    /* ---------- real play: tasks, champions, passengers ---------- */
    function refreshAll() {
      if (dead) return; log = loadLog(); const before = L.phase(st), r = L.refresh(st, album, env, now());
      if (r.tasks.length || r.errands.length) save();
      r.errands.forEach(id => toast('Postcard collected: ' + L.node(id).stop.name + '. See the Postcards tab.'));
      if (r.tasks.length && !r.all) { toast('Task done on the way to ' + stop().name + '.'); sayNow('task', true); }
      const after = L.phase(st);
      if (before === 'enroute' && after === 'station') { win.arrive(stop().name); toast('The train is pulling into ' + stop().name + '. Go to the dining car: ' + L.champion(st, st.cur).name + ' is waiting. The Next line at the top shows the way.', 8000); sayNow('station', true); }
      drawTop(); drawCars(); if (scene === 'sleeper') draw();
      const chip = app.querySelector('.ex-chip'); if (chip) chip.outerHTML = tasksChip();
    }
    hubs.push(refreshAll);
    if (ctx.tools && ctx.tools.onUse) { const o = ctx.tools.onUse(() => refreshAll()); if (typeof o === 'function') offs.push(o); }

    function realGame(since) { try { return ctx.tools.count('bots', since) > 0; } catch (e) { return true; } }   // a bot game only gives XP after 8 plies: the proof that it was a real game
    function frameFor(title) { stopTool(); curSceneTok++; scene = 'dining'; app.dataset.scene = 'dining'; drawCars(); return toolFrame(title, 'Back to the dining car'); }
    async function playAt(o) {
      if (gameBusy || dead) return; gameBusy = true; const tok = curSceneTok + 1, t0 = now(); const host = frameFor('Game: ' + o.name); const myTok = curSceneTok; rootEl.scrollTop = 0;
      let res = null; try { res = await ctx.playBot(host, { name: o.name, rating: o.rating, tc: L.K.tc, color: 'random', label: 'Night Express, ' + o.name, flag: '\u{1F682}', country: stop().name, cont: 'Back to the dining car', type: o.type }); } catch (e) { console.error(e); }
      gameBusy = false; if (dead) return;
      const real = res === 'win' ? realGame(t0) : true, won = o.done(res, real); if (curSceneTok === myTok) { scene = 'dining'; go('dining'); }
      refreshAll();
      if (won && !dead && L.phase(st) === 'ready') doPunch();   // a champion win goes straight to the ticket: no second walk to the compartment
    }
    function afterGame(id, code) {   // Opponents: from now on the champion's weak spot is known, and the advising passenger says what happened and which lesson fits
      const O = root.Opponents, ch = L.champion(st, id), key = ch && ch.type ? L.metKey(id, ch.type) : ''; if (!O || !key) return;
      const d = L.debrief(st, id, code, !O.seen(key)); O.markSeen(key); lastAfter = d && Object.assign({ id }, d); if (d && !album.met[d.who]) { album.met[d.who] = now(); save(); }
    }
    function playChampion() {
      if (!L.canChallenge(st)) return; const ch = L.champion(st, st.cur);
      playAt({ name: ch.name, rating: ch.rating, type: ch.type, done: (res, real) => {
        const r = L.recordChampion(st, res === 'win' ? 'W' : res === 'draw' ? 'D' : res === 'loss' ? 'L' : '', res === 'win' ? (real ? 99 : 0) : 99); save();
        if (res && !r.short) afterGame(st.cur, res === 'win' ? 'W' : res === 'draw' ? 'D' : 'L');
        if (r.won) { toast('You beat ' + ch.name + '!'); sayNow('ready', true); } else if (r.lost) { toast(ch.name + ' wins this one.'); sayNow('lost', true); } else if (r.short) toast('That game was too short to count. Play it out.'); else if (r.draw) toast('A draw. The champion needs a win from you.');
        return r.won;
      } });
    }
    function playRival(id) {
      const rv = L.rivals(st, st.cur).find(x => x.id === id); if (!rv) return;
      playAt({ name: rv.name, rating: rv.rating, done: (res, real) => {
        if (res === 'win' && real) { L.logAdd(log, { k: 'botwin' }, now()); sset(KEYS.l, log); toast('You beat ' + rv.name + ' at the table.'); } else if (res === 'win') toast('That game was too short to count.'); else if (res === 'loss') toast(rv.name + ' wins this one.'); else if (res === 'draw') toast('A draw with ' + rv.name + '.');
        if (!album.met[id]) { album.met[id] = now(); save(); }
      } });
    }

    /* ---------- the ticket, the stamp and the departure ---------- */
    function overlay(html) { closeOv(); ovEl = D.createElement('div'); ovEl.className = 'ex-ov'; ovEl.innerHTML = '<div class="ex-ovc">' + html + '</div>'; app.appendChild(ovEl); return ovEl; }
    function closeOv() { if (ovEl) { ovEl.remove(); ovEl = null; } }
    function doneNote() {   // what is still open when the journey ends: said on the last punch
      const o = L.openLeft(st, album); return (o.cards ? '<p>' + plural(o.cards, 'postcard') + ' still open. They still count after the tour.</p>' : '') + (o.spurs ? '<p>' + plural(o.spurs, 'branch line') + ' not taken. Ride again to take ' + (o.spurs === 1 ? 'it' : 'them') + '.</p>' : '');
    }
    function doLap() {
      if (!L.newLap(st, album, now())) return; save(); win.setRegion(stop().region); line = null; tab = 'route'; sayNow('board', true); go('sleeper'); toast('Lap ' + st.lap + ': the champions are a little stronger.');
    }
    function doPunch() {
      const nd = nodeNow(), s = nd.stop, prevAboard = L.aboard(st.cur), pr = L.punch(st, album, now()); if (!pr) return; save();
      const dateS = new Date().toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
      const spur = pr.choice.length ? L.SPURS.find(x => x.id === pr.choice[0]) : null, la = lastAfter && lastAfter.id === pr.id ? lastAfter : null;   // la: what the advising passenger said about the game just won
      const o = overlay('<div class="ex-ticket"><div class="ex-port" style="width:96px;margin:-6px auto 0">' + portrait('conductor', 'happy', 'hold') + '</div><h2>Ticket punched</h2><div class="ex-mute">' + esc(s.name) + ', ' + esc(s.country) + '</div><div class="big-st">' + A.stamp({ name: s.name, sym: s.sym, region: s.region, country: s.country }, { date: dateS }) + '</div>' +
        (la ? '<p class="ex-mute"><b>' + esc(L.PASS[la.who].name) + ':</b> ' + esc(la.text) + '</p>' : '') + '<p>' + (pr.card ? 'Postcard collected too.' : 'Optional: the postcard from ' + esc(s.name) + ' is still waiting (' + esc(L.taskLabel(s.errand)) + '). It counts any time, even later.') + '</p>' + (pr.finished ? '<p><b>That was the last stop. The Grand Tour is complete.</b></p>' + doneNote() : '') +
        '<div class="row">' + (spur ? '<button class="ex-btn" data-o="branch" data-id="' + spur.id + '">Take the ' + esc(spur.name) + ' to ' + esc(spur.stop.name) + '</button><button class="ex-btn ghost" data-o="go">Stay on the main line</button>' : '<button class="ex-btn big" data-o="go">' + (pr.finished ? 'Finish the journey' : 'All aboard') + '</button>') + '</div></div>');
      o.onclick = e => {
        const b = e.target.closest('[data-o]'); if (!b) return; closeOv();
        if (b.dataset.o === 'branch') L.detour(st, b.dataset.id, now());
        save(); departed(s, prevAboard);
      };
    }
    function departed(prevStop, prevAboard) {
      const nd = nodeNow(), reg = st.done ? prevStop.region : nd.stop.region;
      win.setRegion(reg); if (!st.done) win.depart();
      banner.textContent = st.done ? 'End of the line' : 'Next stop: ' + nd.stop.name; banner.classList.remove('on'); void banner.offsetWidth; banner.classList.add('on');
      const nowA = st.done ? [] : L.aboard(st.cur), left = prevAboard.filter(p => !nowA.includes(p)), came = nowA.filter(p => !prevAboard.includes(p));
      left.forEach(p => toast(L.PASS[p].name + ' gets off at ' + prevStop.name + '.')); came.forEach(p => { toast(L.PASS[p].name + ' boards the train.'); });
      sayNow(st.done ? 'done' : 'depart', true); prevPhase = L.phase(st); scene = 'sleeper'; app.dataset.scene = 'sleeper'; delete app.dataset.tool; stopTool(); tab = 'route'; sheetId = null; draw(); drawCars(); rootEl.scrollTop = 0;
      refreshAll();
    }

    /* ---------- clicks ---------- */
    function onClick(e) {
      if (e.target.closest('[data-tk-go]')) { runStep(); return; }   // the Go button of the always-visible next step
      const car = e.target.closest('[data-car]'); if (car && car.classList.contains('ex-cb')) { go(car.dataset.car); return; }
      const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a; if (b.tagName === 'A') e.preventDefault();
      if (a === 'leave') { try { ctx.leave(); } catch (er) { console.error(er); } }
      else if (a === 'car') go(b.dataset.car);
      else if (a === 'cartool') go(b.dataset.car, b.dataset.t);
      else if (a === 'intro') { album.intro = now(); save(); draw(); }
      else if (a === 'cardstab') { tab = 'cards'; go('sleeper'); }
      else if (a === 'back') go(scene);
      else if (a === 'tool') openTool(b.dataset.t);
      else if (a === 'tab') { tab = b.dataset.t; sheetId = null; draw(); }
      else if (a === 'node') { sheetId = sheetId === b.dataset.id ? null : b.dataset.id; draw(); }
      else if (a === 'chat') { sayNow('chat'); }
      else if (a === 'lesson') { const O = root.Opponents; if (O && O.open) O.open({ kind: b.dataset.kind, id: b.dataset.id, label: b.dataset.label, course: b.dataset.course }, { toast }); }   // the jump lands in the right carriage's brass frame (viaShow)
      else if (a === 'champ') playChampion();
      else if (a === 'rival') playRival(b.dataset.id);
      else if (a === 'punch') doPunch();
      else if (a === 'detour') { if (L.detour(st, b.dataset.id, now())) { save(); win.setRegion(stop().region); toast('Switching to the ' + L.node(st.cur).spur.name + '.'); sayNow('enroute', true); sheetId = null; draw(); drawTop(); drawCars(); } }
      else if (a === 'abandon') { if (st.ret) { st.cur = st.ret; st.ret = null; save(); win.setRegion(stop().region); sayNow('enroute', true); draw(); drawTop(); drawCars(); } }
      else if (a === 'lap') doLap();
    }
    app.addEventListener('click', onClick);
    if (ctx.onShow) try { ctx.onShow(viaShow); } catch (e) { console.error(e); }
    app.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('g[data-a]')) { e.preventDefault(); onClick(e); } });

    every(() => { applyDay(); drawTop(); }, 30000);
    drawTop(); drawCars(); draw(); refreshAll();
    if (!had) toast('Welcome aboard the Night Express.');

    return function cleanup() {
      dead = true; timers.forEach(id => { clearInterval(id); clearTimeout(id); }); offs.forEach(f => { try { f(); } catch (e) { } });
      const i = hubs.indexOf(refreshAll); if (i >= 0) hubs.splice(i, 1); stopTool(); if (win) win.destroy(); closeOv(); app.removeEventListener('click', onClick); rootEl.innerHTML = '';
    };
  }

  const M = root.ChessMode; if (!M) return;
  M.register({
    id: 'express', name: 'Night Express', label: 'Night Express', icon: '\u{1F682}', special: 1, colors: ['#0e1a33', '#1f3560', '#c79a4a'],
    desc: 'A night sleeper through the great chess cities. Do real tasks on the way, beat each city champion, and get your ticket punched.',
    css: CSS, mount,
    vars: { bg: '#1c140d', panel: '#2b1d12', panel2: '#3a2814', line: '#7a5c24', text: '#f1e6c8', mute: '#bba67a', acc: '#e0b85a', onacc: '#2a1a08', sqL: '#ecd9a8', sqD: '#9a6a38' }
  });
  if (root.document && M.cur && M.cur().id === 'express') root.document.documentElement.dataset.mode = 'express';
})(typeof window !== 'undefined' ? window : globalThis);
