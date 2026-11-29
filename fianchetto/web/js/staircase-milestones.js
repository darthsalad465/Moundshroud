// staircase-milestones.js: real milestones for the Staircase, counted from anywhere in the app. Reads saved data only (never writes other features' keys). Sets window.StaircaseMilestones.
//   facts() -> what the app has saved (Start here lessons, played games, bot wins, puzzles solved + rating, Board Sense rating, play rating, review accuracy)
//   sync(p, now) -> { p, reached: [{ id, title, detail }], silent } : records milestones in p.milestones, keeps p.tg (next target per ongoing track), p.mk, p.hist (daily rating snapshots)
//   next(p, now) -> { id, title, detail, how?, frac, tool, target } or null (how = plain "what to do" of an ongoing milestone, e.g. how many reviewed games; tool null = no tool leans toward it; target = what a beginner step opens, see BEGIN): the next milestone not yet reached; list(p, now) all of them, next first. The first sync is silent: what was already done is listed, no recap.
//   Not counted (nothing saved per item): Classroom and Learn > Board basics mini games. Start here (store 'startlessons') covers the beginner ones.
// Numbers: BoardSense.config.milestones. Self-check: tools/staircase-milestones-test.js
(function (root) {
  const BS = root.BoardSense;
  if (BS && BS.addConfig) BS.addConfig('milestones', {
    puzzleTiers: [50, 100, 250, 500, 1000], ratingStep: 50, botFrom: 400, botTo: 3200, botStep: 100, firstBot: 25,   // puzzles solved tiers; a rating milestone every N points; bot ladder when the bot list is missing; the bot of the first game
    accGames: 10, accGain: 1, improve: { days: 30, gain: 100 }, keepDays: 60, minBsRated: 3   // accuracy: last N games vs the N before, gain in accuracy points; real improvement: gain rating points over days; snapshots kept; rated Board Sense games needed
  });
  const C = () => (BS && BS.config && BS.config.milestones) || {};
  const store = () => root.ChessApp && root.ChessApp.store;
  const rd = (k, d) => { try { let v = store().get(k, d); if (typeof v === 'string') v = JSON.parse(v); return v == null ? d : v; } catch (e) { return d; } };
  const dayKey = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
  const MOVES = ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];

  /* ----- what the app has saved ----- */
  const facts = () => {
    const f = { lessons: {}, vs: {}, played: 0, wins: 0, botBest: 0, puzSolved: 0, puzRating: null, bsRating: null, playRating: null, acc: [] };
    const l = rd('startlessons', {}); if (l && typeof l === 'object') Object.keys(l).forEach(k => { if (l[k]) f.lessons[k] = 1; });
    const games = rd('chgames', []), gl = Array.isArray(games) ? games : [];
    gl.forEach(g => {
      if (!g || !g.human || !g.result || g.result === '*') return;
      f.played++; if (g.src === 'moundshroud' && g.elo) f.vs[g.elo | 0] = (f.vs[g.elo | 0] || 0) + 1; if ((g.result === '1-0' && g.human > 0) || (g.result === '0-1' && g.human < 0)) { f.wins++; if (g.src === 'moundshroud') f.botBest = Math.max(f.botBest, g.elo | 0); }
    });
    const b = rd('botlooks', {}); if (b && typeof b === 'object') Object.keys(b).forEach(e => { f.botBest = Math.max(f.botBest, +e || 0); });
    const side = g => g.ana && g.ana.summary && (g.human > 0 ? g.ana.summary.w : g.ana.summary.b);
    f.acc = gl.filter(g => g && g.human && side(g) && +side(g).acc >= 0).sort((x, y) => String(y.date || '').localeCompare(String(x.date || ''))).map(g => +side(g).acc);
    const st = rd('chstudy', {}), pz = st && st.puz;
    if (pz) { f.puzSolved = pz.solved | 0; if (pz.solved > 0 && pz.rating > 0) f.puzRating = Math.round(pz.rating); }
    const cr = rd('chrate', null); if (cr && cr.r > 0 && cr.n > 0) f.playRating = Math.round(cr.r);
    const bs = rd('bs', null), rs = bs && bs.ratings ? Object.keys(bs.ratings).map(k => bs.ratings[k]).filter(a => a && a.n > 0 && a.r > 0) : [];
    if (rs.length >= (C().minBsRated || 3)) f.bsRating = Math.round(mean(rs.map(a => a.r)));
    return f;
  };

  /* ----- the list ----- */
  const known = id => { try { const SL = root.StartLessons; return !!(SL && SL.list && SL.list().some(l => l.id === id)); } catch (e) { return false; } };   // does Start here have this lesson (it loads after this file)
  const trickBot = () => { const R = root.ChessBots && root.ChessBots.R; return Array.isArray(R) ? R.find(b => b && b.trick === 'scholar') || null : null; };   // Fennel (chess-bots.js)
  const botOf = k => k === 'first' ? ((root.ChessBots && Array.isArray(root.ChessBots.R) && root.ChessBots.R[0]) || {}).e || C().firstBot :   // the first game: the weakest bot in the list (Bubbles, 100)
                      k === 'scholar' ? (trickBot() || {}).e : k;
  const lessonsDone = ids => f => ids.every(k => f.lessons[k]), lessonFrac = ids => f => ids.filter(k => f.lessons[k]).length / ids.length;
  /* the fixed beginner track, in order. target = what the step picker opens: { lessons: [ids in order] } (first one not done) or { bot: 'first' } (the weakest bot, config.firstBot); tool = ModeTools id for the milestone's lean. Old ids game / win count as firstgame / firstwin. 'scholar' (Start here: spot Scholar's Mate and stop it) comes right after Checkmate and counts in `mate` only while Start here has that lesson. */
  const BEGIN = [
    { id: 'setup', title: 'Set up the board', detail: 'Turn the board the right way, name the sides and put every piece on its starting square in Start here.', target: { lessons: ['orient', 'sides', 'setup'] }, done: f => !!f.lessons.setup },
    { id: 'moves', title: 'Learn how the pieces move', detail: 'Finish the pawn, knight, bishop, rook, queen and king lessons in Start here.', target: { lessons: MOVES }, done: lessonsDone(MOVES), frac: lessonFrac(MOVES) },
    { id: 'mate', title: 'Check and checkmate', detail: 'Finish the Check and Checkmate lessons in Start here.', target: { lessons: ['check', 'mate'] }, done: lessonsDone(['check', 'mate']), frac: lessonFrac(['check', 'mate']) },
    { id: 'draws', title: 'Stalemate and other draws', detail: 'Finish the Stalemate and Other draws lessons in Start here.', target: { lessons: ['stalemate', 'draws'] }, done: lessonsDone(['stalemate', 'draws']), frac: lessonFrac(['stalemate', 'draws']) },
    { id: 'firstgame', title: 'Play your first game', detail: 'Play one game against a bot to the end. The gentlest bot is the best first opponent.', tool: 'bots', target: { bot: 'first' }, done: f => f.played > 0 },
    // Leif Nov 2: first game vs a plain bot, then this lesson, then a game vs the bot that tries the Scholar's Mate. Only when Start here has the lesson (need)
    { id: 'scholar', title: "Stop the Scholar's Mate", detail: "Some early opponents go for a four-move mate on f7. Do the Scholar's Mate lesson in Start here: spot it and stop it.", target: { lessons: ['scholar'] }, need: () => known('scholar'), done: f => !!f.lessons.scholar },
    { id: 'scholarbot', title: "Face the Scholar's Mate bot", get detail() { const b = trickBot(); return 'Play ' + (b ? b.n + ' (' + b.e + ')' : 'the trick bot') + ". She tries the four-move mate on f7 almost every game. Stop it the way the lesson showed."; }, tool: 'bots', target: { bot: 'scholar' }, need: () => known('scholar') && !!trickBot(), done: f => !!(trickBot() && f.vs[trickBot().e]) },
    { id: 'firstwin', title: 'Win your first game', detail: 'Beat a bot in a game.', tool: 'bots', target: { bot: 'first' }, done: f => f.wins > 0 }
  ];
  const ladder = () => {
    const R = root.ChessBots && root.ChessBots.R, c = C(), out = [];
    if (Array.isArray(R) && R.length) R.forEach(b => { if (b && b.e > 0 && !b.trick) out.push(b.e); }); else for (let e = c.botFrom; e <= c.botTo; e += c.botStep) out.push(e);   // a trick bot (Fennel) is a beginner step, not a ladder rung
    return out.sort((a, b) => a - b);
  };
  const rating = (track, name, key, tool, how) => ({
    track, tool, how, val: f => f[key], rung: cur => Math.floor(cur / C().ratingStep) * C().ratingStep, target: cur => (Math.floor(cur / C().ratingStep) + 1) * C().ratingStep,
    title: t => 'Reach ' + name + ' rating ' + t, detail: t => 'Get your ' + name + ' rating up to ' + t + ', a new high.',
    frac: (cur, t) => Math.max(0, Math.min(1, (cur - (t - C().ratingStep)) / C().ratingStep))
  });
  const TRACKS = [
    { track: 'bot', tool: 'bots', val: f => f.botBest, rung: cur => cur, target: cur => ladder().find(e => e > cur) || null, passed: cur => cur > 0 ? [cur] : [],
      title: t => 'Beat a ' + t + ' bot', detail: t => 'Win a game against a stronger bot than ever before (' + t + ').', frac: () => null, how: (cur, t) => 'In Bot game, pick a bot rated ' + t + ' and win.' },   // how = what to do, when the title alone does not say
    rating('puzr', 'puzzle', 'puzRating', 'puzzles', () => 'Solve puzzles in Puzzles. Each one moves your puzzle rating.'),
    rating('bsr', 'Board Sense', 'bsRating', 'boardsense', () => 'Play Board Sense games. Your rating is the average over the games you played, and it needs rated rounds in ' + (C().minBsRated || 3) + ' games.'),
    rating('playr', 'play', 'playRating', 'bots', () => 'Finish games against the bots. Each finished game moves your play rating.'),
    { track: 'puz', tiers: true, tool: 'puzzles', val: f => f.puzSolved, target: cur => C().puzzleTiers.find(t => t > cur) || null, passed: cur => C().puzzleTiers.filter(t => t <= cur),
      title: t => 'Solve ' + t + ' puzzles', detail: t => 'Solve ' + t + ' puzzles in total, anywhere in the app.', frac: (cur, t) => Math.min(1, cur / t), how: (cur, t) => 'Solve ' + (t - cur) + ' more in Puzzles.' }
  ];
  const accOf = f => { const n = C().accGames; return f.acc.length >= 2 * n ? mean(f.acc.slice(0, n)) - mean(f.acc.slice(n, 2 * n)) : null; };
  const accDetail = 'Your last 10 reviewed games are more accurate than the 10 before.';
  const accHow = (have, fresh, n) => have < 2 * n ? 'Needs ' + 2 * n + ' reviewed games and you have ' + have + '. After a game, open Game review and run the review.' : (fresh < n ? 'Review ' + (n - fresh) + ' more game' + (n - fresh === 1 ? '' : 's') + ' in Game review. ' : '') + 'Your newest ' + n + ' reviewed games must be more accurate than the ' + n + ' before.';
  const MEAS = { puz: 'puzRating', play: 'playRating', bs: 'bsRating' };
  const impOf = (p, f, now) => {   // best rating gain against a snapshot at least `days` old (and not older than the last time this was reached)
    const c = C().improve, cut = dayKey(now - c.days * 864e5), hist = p.hist || {}, since = (p.mk && p.mk.imp) || '', keys = Object.keys(hist).filter(k => k >= since).sort();
    let best = null, full = false;
    Object.keys(MEAS).forEach(m => {
      const cur = f[MEAS[m]]; if (cur == null) return;
      const have = keys.filter(k => hist[k][m] != null); if (!have.length) return;
      const ok = have.filter(k => k <= cut), d = cur - hist[ok.length ? ok[ok.length - 1] : have[0]][m];
      if (best == null || d > best) { best = d; full = ok.length > 0; }
    });
    return best == null ? null : { gain: best, full };
  };

  const old = o => { if (o.game) o.firstgame = 1; if (o.win) o.firstwin = 1; };   // ids before the Nov 2 beginner track

  /* ----- sync: record what was reached ----- */
  const sync = (p, now) => {
    const f = facts(), first = !Array.isArray(p.milestones), done = (p.milestones || []).slice(), ids = {}, tg = Object.assign({}, p.tg), mk = Object.assign({}, p.mk), hist = Object.assign({}, p.hist), reached = [];
    done.forEach(m => { ids[m.id] = 1; }); old(ids);
    const add = (id, title, detail) => { if (ids[id]) return; ids[id] = 1; const m = { id, title, at: now }; if (first) m.silent = true; done.push(m); if (!first) reached.push({ id, title, detail }); };
    BEGIN.filter(b => !b.need || b.need()).forEach(b => { if (b.done(f)) add(b.id, b.title, b.detail); });
    TRACKS.forEach(t => {
      const cur = t.val(f); if (cur == null) return;
      if (tg[t.track] == null) { if (first) t.passed && t.passed(cur).forEach(x => add(t.track + ':' + x, t.title(x), t.detail(x))); tg[t.track] = t.target(cur) || -1; return; }
      let last = null;   // tiers list every one crossed; ladders (bots, ratings) only the last rung
      while (tg[t.track] > 0 && cur >= tg[t.track]) { last = tg[t.track]; if (t.tiers) add(t.track + ':' + last, t.title(last), t.detail(last)); tg[t.track] = t.target(t.tiers ? last : cur) || -1; }
      if (last != null && !t.tiers) { last = t.rung(cur); add(t.track + ':' + last, t.title(last), t.detail(last)); }
    });
    (p.goals || []).forEach(g => { if (g && g.id === 'rating' && f.playRating != null && f.playRating >= g.value) add('goal:rating:' + g.value, 'Reach rating ' + g.value, 'Your play rating reached ' + g.value + ', the goal you set.'); });   // a rating goal set in Your journey
    const nAcc = f.acc.length, g = accOf(f);
    if (first || mk.acc == null) mk.acc = nAcc;
    else if (g != null && nAcc >= mk.acc + C().accGames && g >= C().accGain) { add('acc:' + nAcc, 'Raise your accuracy', accDetail); mk.acc = nAcc; }
    const today = dayKey(now), snap = {}; Object.keys(MEAS).forEach(m => { if (f[MEAS[m]] != null) snap[m] = f[MEAS[m]]; });
    if (!first) { const imp = impOf(p, f, now); if (imp && imp.full && imp.gain >= C().improve.gain) { add('imp:' + today, 'Real improvement', 'A rating is ' + C().improve.gain + '+ points above its value ' + C().improve.days + ' days ago.'); mk.imp = today; } }
    if (Object.keys(snap).length) hist[today] = Object.assign({}, hist[today], snap);
    Object.keys(hist).sort().slice(0, -C().keepDays).forEach(k => { delete hist[k]; });
    const same = !first && !reached.length && JSON.stringify([p.tg, p.mk, p.hist]) === JSON.stringify([tg, mk, hist]);
    return { p: same ? p : Object.assign({}, p, { milestones: done, tg, mk, hist }), reached, silent: first };
  };

  /* ----- the next milestone ----- */
  const list = (p, now) => {   // every milestone not yet reached, the one to show next first
    p = p || {}; now = now || Date.now(); const f = facts(), have = {}; (p.milestones || []).forEach(m => { have[m.id] = 1; }); old(have);
    const out = BEGIN.filter(x => !have[x.id] && (!x.need || x.need())).map(b => ({ id: b.id, title: b.title, detail: b.detail, frac: b.done(f) ? 1 : b.frac ? b.frac(f) : null, tool: b.tool || null, target: b.target && b.target.bot ? { bot: botOf(b.target.bot) } : b.target || null })), nb = out.length;
    const rest = [], tgs = p.tg || {};
    TRACKS.forEach(t => { const cur = t.val(f); if (cur == null) return; const x = tgs[t.track] > 0 ? tgs[t.track] : tgs[t.track] === -1 ? null : t.target(cur); if (x) rest.push({ id: t.track + ':' + x, title: t.title(x), detail: t.detail(x), frac: t.frac(cur, x), tool: t.tool, how: t.how(cur, x) }); });
    (p.goals || []).forEach(g => { if (g && g.id === 'rating' && !have['goal:rating:' + g.value]) rest.push({ id: 'goal:rating:' + g.value, title: 'Reach rating ' + g.value, detail: 'Get your play rating up to ' + g.value + ', the goal you set.', frac: f.playRating == null ? 0 : Math.max(0, Math.min(0.99, f.playRating / g.value)), tool: 'bots' }); });
    const n = C().accGames, g = accOf(f), mk = p.mk && p.mk.acc != null ? p.mk.acc : f.acc.length;
    if (f.acc.length) rest.push({ id: 'acc', title: 'Raise your accuracy', detail: accDetail, frac: Math.max(0, Math.min(g != null && g < C().accGain ? 0.9 : 1, f.acc.length / (2 * n), (f.acc.length - mk) / n)), tool: 'review', how: accHow(f.acc.length, f.acc.length - mk, n) });
    const imp = impOf(p, f, now); if (imp) rest.push({ id: 'imp', title: 'Real improvement', detail: 'Get a rating ' + C().improve.gain + '+ points above its value ' + C().improve.days + ' days ago.', frac: Math.max(0, Math.min(imp.full ? 0.99 : 0.9, imp.gain / C().improve.gain)), tool: null,
      how: 'Keep training anywhere. It counts when your puzzle, Board Sense or play rating is ' + C().improve.gain + '+ above where it was ' + C().improve.days + ' days ago. Best gain so far: ' + (imp.gain >= 0 ? '+' : '') + Math.round(imp.gain) + '.' + (imp.full ? '' : ' It needs ' + C().improve.days + ' days of history first.') });
    return out.concat(rest.sort((a, b) => (b.frac || 0) - (a.frac || 0)));   // beginner ones in order, then the closest ongoing one (stable sort: first wins a tie)
  };
  const next = (p, now) => list(p, now)[0] || null;

  root.StaircaseMilestones = { facts, sync, next, list, BEGIN, TRACKS };
})(typeof window !== 'undefined' ? window : globalThis);
