// Puzzle Sets: your own spaced-repetition puzzle sets, in Puzzles > Puzzle sets (ChessUI.sections.psets). Tick one, some or all sets; the due ones come back on the SM-2 scheduler.
// Items live in BoardSense.sched under gameId 'pset', item ids 'ps:<setId>:<key>', data { set, fen, ok: [uci] | [], title }. A starter set is made from the built-in puzzles;
// the book reader's "Make a puzzle set" button turns every read diagram of any book into a set (answer = the first move of the book's line, or the engine's move the first time; data.line = the whole main line, your moves and replies in turn).
// Store 'puzzle-sets' = { sets: [{ id, name, src, n }], on: [setIds], answers: { itemId: { ok, best, book, bookOk, bookLoss } | old uci string } }. Answer = engine best (+ the book move if within bookMargin cp); item data.ok = the book's move. Also stats { itemId: { t tries, s sum of scores, l last try right, ms sum of solve times, mt tries with a time } }, moves ('auto' | 1..5) and order ('spaced' | 'shuffle' | 'inorder' | 'cycles' | 'shufcycles') with ord { <mode>: { q shuffle queue | at last id | key, cy current cycle, hist [{ n, ms, k, avg }] } }. Answers are checked in the background (think, EngineHub); a puzzle with a book move shows at once. Practice is mountSet here (several moves, quality score, gauge, bonus past 100 up to scoreMax); after it and in View the board is free with the full EngineTerm + eval bar. Works without a server and with AI off. Self-check: tools/puzzle-sets-test.js.
(function (root) {
  const BS = root.BoardSense; if (!BS || !BS.sched) return;
  const C = BS.addConfig('psets', { starterSize: 60, engineMs: 1500, engineDepth: 12, bookMargin: 50, winCp: 100, altFloor: 10, qBase: 100, qLossDiv: 3, gradeGood: 90, gradeHard: 50, moveMax: 5, bonusPerMove: 5, bonusMargin: 30, scoreMax: 130, extraMoves: 2, replyMs: 600, evalMs: 700, evalDepth: 10, speedMax: 10, fastMs: 8000, slowMs: 45000, prefetch: 3, thinkMs: 6000, cycles: 6, cycleHalf: 0.5, cycleTargetMs: 5000, xp: { tactics: 1, calculation: 0.5 } });
  const KEY = 'puzzle-sets', G = 'pset', A = () => root.ChessApp;

  /* ---------- pure parts ---------- */
  const slug = s => String(s || 'set').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'set';
  /* a book's compiled contexts -> items: every diagram with a position; answer = first move of its line (none = engine later) */
  const fromBook = (book, ctxs, labelOf) => {
    const set = { id: 'book-' + slug(book.id), name: book.title || book.id, src: 'book' }, items = [];
    (ctxs || []).forEach(c => {
      if (!c || !c.fig || !c.fen0) return;
      const m = c.main && c.main.moves && c.main.moves[0], fen = (m && c.main.fens && c.main.fens[0]) || c.fen0;
      items.push({ itemId: 'ps:' + set.id + ':' + c.fig, data: { set: set.id, fen, ok: m && m.uci ? [m.uci] : [], line: ((c.main && c.main.moves) || []).map(x => x && x.uci).filter(Boolean), title: set.name + ' · ' + (labelOf ? labelOf(c) : c.fig) } });
    });
    set.n = items.length; return { set, items };
  };
  /* built-in puzzles -> the starter set: n spread evenly over the list */
  const starter = (puzzles, n) => {
    const set = { id: 'starter', name: 'Starter set', src: 'built-in' }, P = (puzzles || []).filter(p => p && p.f && p.s && p.s[0]), items = [], k = Math.min(n, P.length);
    for (let i = 0; i < k; i++) { const p = P[Math.floor(i * P.length / k)]; items.push({ itemId: 'ps:starter:' + p.f.split(' ').slice(0, 2).join('_'), data: { set: 'starter', fen: p.f, ok: [p.s[0]], title: 'Starter set · ' + (p.t || 'Puzzle') } }); }
    set.n = items.length; return { set, items };
  };
  /* due items of the ticked sets (none ticked = all sets); items of deleted sets never come back */
  const pick = (due, sets, on) => { const live = new Set(sets.map(s => s.id)), t = (on || []).filter(id => live.has(id)), want = t.length ? new Set(t) : live; return due.filter(i => i.data && want.has(i.data.set)); };

  /* ---------- scoring, line building, stats (pure) ---------- */
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  /* quality 0-100 of one move; cp = mover's view (a mate is ~30000). expected = 100; in a won position (best >= winCp) a move keeping +winCp is an alternative win 10..99 by how much it keeps, else 0-9; otherwise 100 - loss/qLossDiv, 0..99 */
  const quality = (best, mv, exp, K) => {
    K = K || C; if (exp) return 100;
    if (best >= K.winCp) { if (mv < K.winCp) return Math.floor(K.altFloor * Math.max(0, mv) / K.winCp); const den = best - K.winCp; return Math.round(clamp(K.altFloor + (100 - K.altFloor) * (den > 0 ? (mv - K.winCp) / den : 1), K.altFloor, 99)); }
    return Math.round(clamp(K.qBase - Math.max(0, best - mv) / K.qLossDiv, 0, 99));
  };
  const label = (exp, best, mv, sc) => exp ? 'Book move' : best >= C.winCp && mv >= C.winCp ? 'Alternative win' : sc >= C.gradeGood ? 'Good alternative' : 'Mistake';
  const failed = sc => sc < C.altFloor, gradeOf = (avg, fail) => fail || avg < C.gradeHard ? 'again' : avg >= C.gradeGood ? 'good' : 'hard';   // a score under altFloor ends the puzzle as failed
  /* the puzzle score: average of your moves' scores + bonusPerMove per follow-up played right, capped at 100. Only a perfect line (all 100) can pass 100: nExtra = extra right moves past the book / lines clearly better than the book, up to scoreMax */
  const speedBonus = (ms, moves, solved, K) => { K = K || C; if (solved === false || typeof ms !== 'number' || !(ms >= 0)) return 0; const per = ms / Math.max(1, moves || 1); return per <= K.fastMs ? K.speedMax : per >= K.slowMs ? 0 : Math.round(K.speedMax * (K.slowMs - per) / (K.slowMs - K.fastMs)); };   // solved puzzles only: full at or under fastMs per move, linear to 0 at slowMs
  const total = (scores, nBonus, nExtra, speed) => { const sp = speed || 0; const avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0, perfect = scores.length > 0 && scores.every(x => x >= 100), bonus = (perfect ? nExtra || 0 : nBonus) * C.bonusPerMove; return { avg, bonus, score: perfect ? Math.min(C.scoreMax, 100 + bonus + sp) : Math.min(100, avg + bonus + sp) }; };
  const earnsBonus = (exp, best, mv) => !!exp || (best != null && mv != null && mv >= best - C.bonusMargin);
  /* line = ucis, yours first; setting 'auto' | 1..moveMax -> { n, steps: [{ mine, reply }] }; null = the book has no move there (the engine decides); the last step has no reply */
  const plan = (line, setting) => {
    line = line || []; const a = parseInt(setting, 10), n = setting === 'auto' ? Math.max(1, Math.ceil(line.length / 2)) : clamp(isNaN(a) ? 1 : a, 1, C.moveMax), steps = [];
    for (let k = 0; k < n; k++) steps.push({ mine: line[2 * k] || null, reply: k < n - 1 ? line[2 * k + 1] || null : null });
    return { n, steps };
  };
  /* an engine line as steps for stepping on the board: [{ uci, san, lbl ('1.' / '1...' / ''), fen (after) }]; stops at an illegal move */
  const lineSteps = (fen, ucis) => {
    const CH = root.Chess, p = new CH.Pos().setFen(fen), out = []; let no = p.full || 1;
    for (const u of ucis || []) { const m = p.fromUci(u); if (!m && m !== 0) break; const w = p.side > 0, s = p.san(m, p.legal()); p.make(m); out.push({ uci: u, san: s, lbl: w ? no + '.' : out.length ? '' : no + '...', fen: p.fen() }); if (!w) no++; }
    return out;
  };
  const pc = (a, b) => b ? Math.round(100 * a / b) : null;
  /* per set and total: puzzles, tried at least once, % done, % right (of the tried ones, last try right), average score of all tries, tries per tried puzzle; stats = { itemId: { t tries, s sum of scores, l last try right 1/0 } } */
  const statsOf = (items, sets, stats) => {
    const row = (id, name, its) => { let t = 0, s = 0, r = 0, k = 0, ms = 0, mt = 0; its.forEach(i => { const x = stats && stats[i.itemId]; if (x && x.t > 0) { k++; t += x.t; s += x.s; r += x.l ? 1 : 0; if (x.mt > 0) { ms += x.ms || 0; mt += x.mt; } } }); return { id, name, total: its.length, tried: k, done: pc(k, its.length) || 0, right: pc(r, k), avg: pc(s, t) == null ? null : Math.round(s / t), tries: k ? Math.round(10 * t / k) / 10 : null, time: mt ? Math.round(ms / mt / 100) / 10 : null }; };
    const live = new Set(sets.map(s => s.id)), mine = items.filter(i => i.data && live.has(i.data.set));
    return { rows: sets.map(s => row(s.id, s.name, mine.filter(i => i.data.set === s.id))), all: row('all', 'All sets', mine) };
  };

  /* ---------- practice order (pure): shuffle without repeats, in order, cycles, shuffled cycles; o = the saved state of one mode ---------- */
  const seeded = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const shuffled = (a, rng) => { a = a.slice(); rng = rng || Math.random; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const x = a[i]; a[i] = a[j]; a[j] = x; } return a; };
  const cycleOver = (hist, K) => { K = K || C; const l = hist && hist[hist.length - 1]; return !!l && (hist.length >= K.cycles || (K.cycleTargetMs > 0 && l.ms < K.cycleTargetMs * l.k)); };   // N cycles done, or the last one under cycleTargetMs per puzzle
  const cyKey = ids => ids.length + ':' + ids[0] + ':' + ids[ids.length - 1];
  /* the next n puzzle ids of a mode (the first is the one to show) and the state to save; over = every cycle is done */
  const lineup = (mode, o, ids, rng, n, K) => {
    o = Object.assign({}, o); n = n || 4; if (!ids.length) return { ord: o, ids: [] };
    if (mode === 'shuffle') { const live = new Set(ids); let q = (o.q || []).filter(x => live.has(x)); if (!q.length) q = shuffled(ids, rng); o.q = q; return { ord: o, ids: q.slice(0, n) }; }
    if (mode === 'inorder') { const i = ids.indexOf(o.at) + 1; return { ord: o, ids: Array.from({ length: Math.min(n, ids.length) }, (_, j) => ids[(i + j) % ids.length]) }; }
    if (o.key !== cyKey(ids)) { o.key = cyKey(ids); o.cy = null; o.hist = []; }   // another set ticked: a new run
    o.hist = o.hist || [];
    if (!o.cy) { if (cycleOver(o.hist, K)) return { ord: o, ids: [], over: true }; o.cy = { n: o.hist.length + 1, i: 0, ms: 0, sc: [], order: mode === 'shufcycles' ? shuffled(ids, rng) : ids.slice() }; }
    return { ord: o, ids: o.cy.order.slice(o.cy.i, o.cy.i + n) };
  };
  /* a puzzle was finished: move the place on; a finished cycle goes into hist */
  const advance = (mode, o, id, ms, score) => {
    o = Object.assign({}, o);
    if (mode === 'shuffle') o.q = (o.q || []).filter(x => x !== id);
    else if (mode === 'inorder') o.at = id;
    else if (o.cy && o.cy.order[o.cy.i] === id) { const c = o.cy = Object.assign({}, o.cy, { i: o.cy.i + 1, ms: o.cy.ms + (ms || 0), sc: o.cy.sc.concat([score]) }); if (c.i >= c.order.length) { o.hist = (o.hist || []).concat([{ n: c.n, ms: c.ms, k: c.order.length, avg: Math.round(c.sc.reduce((a, b) => a + b, 0) / c.sc.length) }]); o.cy = null; } }
    return o;
  };
  const fmt = ms => { const s = Math.round(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  /* ---------- store ---------- */
  const load = () => { let s = null; try { s = A().store.get(KEY, null); } catch (e) { } return Object.assign({ sets: [], on: [], answers: {}, starterMade: false, stats: {}, moves: 'auto', order: 'spaced', ord: {} }, s); };
  const save = s => { try { A().store.set(KEY, s); } catch (e) { } };
  /* any list of positions -> { set, items }: { name, src, items: [{ fen, line?: [uci], title? }] }; bad fens are skipped; the same name again = the same set */
  const fromPositions = spec => {
    const set = { id: slug((spec.src || 'mine') + '-' + spec.name), name: String(spec.name || 'My set').slice(0, 80), src: spec.src || 'mine' }, seen = {}, items = [];
    (spec.items || []).forEach(x => {
      if (!x || typeof x.fen !== 'string' || !/^([1-8pnbrqkPNBRQK]+\/){7}[1-8pnbrqkPNBRQK]+ [wb]\b/.test(x.fen)) return; let p; try { p = new root.Chess.Pos().setFen(x.fen); } catch (e) { return; } if (!p || !p.legal || !p.legal().length) return;
      const k = x.fen.split(' ').slice(0, 2).join('_'), c = seen[k] = (seen[k] || 0) + 1, line = (x.line || []).filter(Boolean);
      items.push({ itemId: 'ps:' + set.id + ':' + k + (c > 1 ? '#' + c : ''), data: { set: set.id, fen: x.fen, ok: line[0] ? [line[0]] : [], line, title: x.title || set.name } });
    });
    set.n = items.length; return { set, items };
  };
  const addSet = (made, st) => {   // re-adding a set keeps the progress of items already scheduled (sched.add does not reset them)
    if (!made.set) { const m = fromPositions(made); return m.items.length ? addSet(m, st).id : null; }   // positions spec -> the set id (null = nothing usable)
    st = st || load(); made.items.forEach(it => BS.sched.add(G, it.itemId, it.data, true));
    st.sets = st.sets.filter(s => s.id !== made.set.id).concat([made.set]); save(st); return made.set;
  };
  /* P6 Edit sets (pure on st, then save): positions move or leave by changing data.set (progress stays; set '' = no set, never picked) */
  const moveItems = (from, to) => { let n = 0; BS.sched.all(G).forEach(i => { if (i.data && i.data.set === from) { BS.sched.add(G, i.itemId, Object.assign({}, i.data, { set: to }), true); n++; } }); return n; };
  const renameSet = (st, id, name) => { const s = st.sets.find(x => x.id === id), nm = String(name || '').trim().slice(0, 80); if (!s || !nm) return false; s.name = nm; return true; };
  const deleteSet = (st, id) => { if (!st.sets.some(x => x.id === id)) return false; st.sets = st.sets.filter(x => x.id !== id); st.on = st.on.filter(x => x !== id); return true; };
  const removePositions = (st, id, itemIds) => { const s = st.sets.find(x => x.id === id), want = new Set(itemIds); let k = 0; if (!s) return 0; BS.sched.all(G).forEach(i => { if (i.data && i.data.set === id && want.has(i.itemId)) { BS.sched.add(G, i.itemId, Object.assign({}, i.data, { set: '' }), true); k++; } }); s.n = BS.sched.all(G).filter(i => i.data && i.data.set === id).length; return k; };
  const mergeSets = (st, ids, name) => {   // the first set keeps its id and takes the positions of the others; returns its id, or null (needs two sets)
    const live = ids.filter(id => st.sets.some(x => x.id === id)); if (live.length < 2) return null; const to = live[0], wasOn = live.some(id => st.on.includes(id));
    live.slice(1).forEach(id => { moveItems(id, to); deleteSet(st, id); }); const s = st.sets.find(x => x.id === to); s.n = BS.sched.all(G).filter(i => i.data && i.data.set === to).length; renameSet(st, to, name || s.name);
    if (wasOn && !st.on.includes(to)) st.on.push(to); return to;
  };
  const noteTry = (id, score, ok, ms) => { const st = load(), x = st.stats[id] || (st.stats[id] = { t: 0, s: 0, l: 0 }); x.t++; x.s += score; x.l = ok ? 1 : 0; if (typeof ms === 'number' && ms >= 0) { x.ms = (x.ms || 0) + ms; x.mt = (x.mt || 0) + 1; } save(st); };
  const ensureStarter = () => { const st = load(); if (st.starterMade) return; st.starterMade = true; addSet(starter(root.CHESS_PUZZLES, C.starterSize), st); };
  const dueOf = st => pick(BS.sched.due(G), st.sets, st.on);
  /* reader button: book + compile result + label function -> { ok, n, msg } */
  const makeFromBook = (book, res, labelOf) => {
    const made = fromBook(book, res && res.ctxs, labelOf); if (!made.items.length) return { ok: false, msg: 'No diagrams of this book have been read yet, so there is nothing to make a set from.' };
    addSet(made); return { ok: true, n: made.items.length, msg: made.items.length + ' positions saved as the puzzle set "' + made.set.name + '". Find it in Puzzles > Puzzle sets.' };
  };
  /* the answer of an item with none from the book: the engine's best move, saved so it is worked out once */
  /* scores = [[uci, cp]] best first (mover's view; a mate is ~30000 minus plies, so two mates within the margin both pass); the engine's best is always ok, the book move only within margin */
  const answers = (scores, bookUci, margin) => {
    const best = scores[0][0], book = bookUci || null, f = book && scores.find(s => s[0] === book), bookLoss = f ? scores[0][1] - f[1] : null, bookOk = !!f && bookLoss <= margin;
    return { ok: bookOk && book !== best ? [best, book] : [best], best, book, bookOk, bookLoss };
  };
  /* the answer of an item: engine's best move, plus the book's move when the engine does not mind it; saved so it is worked out once.
     Old saves: a plain string = the engine move of an item that had no book line. */
  const cachedAnswer = it => {
    const d = it.data, book = (d.ok && d.ok[0]) || null, sv = load().answers[it.itemId];
    if (typeof sv === 'string' && !book) return answers([[sv, 0]], null, C.bookMargin);
    return sv && typeof sv === 'object' && sv.book === book ? sv : null;
  };
  const answerOf = it => {   // sync, on the page: only for callers that cannot wait (the tests); the screens use answerAsync
    const c = cachedAnswer(it); if (c) return c; const d = it.data, st = load(), book = (d.ok && d.ok[0]) || null;
    try {
      const CH = root.Chess, p = new CH.Pos().setFen(d.fen), end = Date.now() + C.engineMs; let r = null;
      for (let dp = 1; dp <= C.engineDepth && Date.now() < end; dp++) { const x = CH.analyze(p, dp, end - Date.now()); if (!x) break; r = x; }   // analyze gives null when time runs out: keep the last finished depth
      if (r && r[0]) { const a = answers(r.map(x => [p.uci(x[0]), x[1]]), book, C.bookMargin); st.answers[it.itemId] = a; save(st); return a; } } catch (e) { }
    return { ok: [], best: null, book, bookOk: false, bookLoss: null };
  };
  try { const P = root.Progression; if (P && P.config && P.config.sources && !P.config.sources[G]) P.config.sources[G] = Object.assign({}, C.xp); if (P && P.config && P.config.sourceNames) P.config.sourceNames[G] = 'Puzzle sets'; } catch (e) { }

  /* ---------- screen ---------- */
  const esc = BS.kit ? BS.kit.esc : s => String(s);
  const emit = (n, d) => { try { A().bus.emit(n, d); } catch (e) { } };
  /* semicircle gauge: grey track, a coloured arc from 0 up to the score (red low, yellow middle, green high), the % in the middle; over 100 = a thin gold arc outside (up to scoreMax) */
  const gauge = sc => {
    sc = clamp(Math.round(sc), 0, C.scoreMax); const ov = sc > 100 ? (sc - 100) / (C.scoreMax - 100) : 0, th = Math.PI * (1 - Math.min(sc, 99.99) / 100), tv = Math.PI * (1 - Math.min(ov, .9999)), x = (60 + 50 * Math.cos(th)).toFixed(2), y = (60 - 50 * Math.sin(th)).toFixed(2), gx = (60 + 57 * Math.cos(tv)).toFixed(2), gy = (60 - 57 * Math.sin(tv)).toFixed(2), col = sc < 40 ? 'var(--bad,#e5484d)' : sc < 75 ? 'var(--warn,#f0a020)' : 'var(--ok,#3fae4b)';
    return '<svg viewBox="0 0 120 72" width="140" role="img" aria-label="Quality ' + sc + '%"><path d="M10 60A50 50 0 0 1 110 60" fill="none" stroke="var(--line,#8884)" stroke-width="10" stroke-linecap="round"/>' + (ov ? '<path class="go" d="M3 60A57 57 0 0 1 ' + gx + ' ' + gy + '" fill="none" stroke="#e0b030" stroke-width="4" stroke-linecap="round"/>' : '') + (sc > 0 ? '<path class="gf" d="M10 60A50 50 0 0 1 ' + x + ' ' + y + '" fill="none" stroke="' + col + '" stroke-width="10" stroke-linecap="round"/>' : '') + '<text x="60" y="58" text-anchor="middle" font-size="24" font-weight="700" fill="currentColor">' + sc + '%</text></svg>';
  };
  /* the engine, one search for the mover: { best, cp } through EngineHub (any engine, built-in with no server), the page's own search if there is no worker */
  const syncThink = fen => { try { const CH = root.Chess, p = new CH.Pos().setFen(fen), end = Date.now() + C.evalMs; let r = null; for (let dp = 1; dp <= C.evalDepth && Date.now() < end; dp++) { const x = CH.analyze(p, dp, end - Date.now()); if (!x) break; r = x; } return r && r[0] ? { best: p.uci(r[0][0]), cp: r[0][1] } : null; } catch (e) { return null; } };
  const rawThink = fen => {
    const H = root.EngineHub; if (!H || !H.search || !root.Worker) return new Promise(r => setTimeout(() => r(syncThink(fen)), 0));   // no worker: the page's own search, after a yield
    return new Promise(res => {
      const h = H.search(fen, { multipv: 1, depth: C.evalDepth, ms: C.evalMs }); let done = false; const tm = setTimeout(() => { if (!done) { done = true; try { h.stop(); } catch (e) { } res(null); } }, C.thinkMs); if (tm && tm.unref) tm.unref();   // a stuck engine never blocks the queue
      h.promise.then(r => { try { H.release(); } catch (e) { } const l = r.lines[0]; return l ? { best: l.uci, cp: l.cp } : null; }).catch(() => syncThink(fen)).then(v => { if (!done) { done = true; clearTimeout(tm); res(v); } });
    });
  };
  let tq = Promise.resolve();   // one search at a time: release() ends the worker, so two at once would cut each other off
  const think = fen => { const r = tq.then(() => rawThink(fen)); tq = r.catch(() => { }); return r; };
  /* the answer of an item, worked out in the background (EngineHub) and saved once: engine best, the book move scored too */
  const pend = {};
  const answerAsync = it => {
    const c = cachedAnswer(it); if (c) return Promise.resolve(c); if (pend[it.itemId]) return pend[it.itemId];
    const d = it.data, book = (d.ok && d.ok[0]) || null, none = { ok: [], best: null, book, bookOk: false, bookLoss: null };
    return pend[it.itemId] = (async () => {
      const t = await think(d.fen); if (!t) return none; const sc = [[t.best, t.cp]];
      if (book && book !== t.best) { const p = new root.Chess.Pos().setFen(d.fen), m = p.fromUci(book); if (m || m === 0) { p.make(m); sc.push([book, await cpAfter(p)]); } }
      const a = answers(sc, book, C.bookMargin), st = load(); st.answers[it.itemId] = a; save(st); return a;
    })().catch(() => none).then(a => { delete pend[it.itemId]; return a; });
  };
  const cpAfter = pos => { const L = pos.legal(); return L.length ? think(pos.fen()).then(t => t ? -t.cp : 0) : Promise.resolve(pos.inCheck() ? (root.Chess.MATE || 30000) : 0); };   // the mover's view after their move

  /* board with a spot for the eval bar and the engine panel at its right (under it on a phone); who: 0 = locked */
  const shell = (host, fen, who) => {   // host._ps = the panel (arrow keys, cleanup)
    host.innerHTML = '<div class="psm small" style="margin-bottom:6px"></div><div style="display:flex;gap:12px;flex-wrap:wrap;align-items:flex-start"><div class="psl" style="display:flex;gap:6px;align-items:stretch"><div class="psb" style="visibility:hidden;display:flex;height:calc(var(--csz)*8)"></div><div class="psbd"></div></div><div class="pse" style="flex:1 1 280px;min-width:260px"></div></div>';
    const row = host.querySelector('.psl'), side = fen.split(' ')[1] === 'b' ? -1 : 1, w = Math.min((host.clientWidth || 360) - 40, 420, Math.round(innerHeight * .6));
    row.style.setProperty('--csz', Math.max(26, Math.floor(w / 8 - 1)) + 'px');
    const board = new root.ChessUI.Board(host.querySelector('.psbd')); board.set(fen, { who: who === undefined ? side : who, flipped: side < 0 });
    return host._ps = { host, board, side, fen, m: host.querySelector('.psm'), bar: host.querySelector('.psb'), pane: host.querySelector('.pse'), term: null, ln: null, free: null };
  };
  /* the board is free (any legal move) and the full engine panel is on: eval bar beside the board, lines click-through with back / forward, a button back to the puzzle position */
  const freeUp = (P, fen) => {
    const ET = root.EngineTerm, CH = root.Chess, board = P.board; if (!ET) { board.who = 0; return; }
    const eb = ET.evalBar({ w: 22 }); P.bar.appendChild(eb.el); P.bar.style.visibility = '';
    P.pane.innerHTML = '<div class="psx"></div><div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap"><button class="ib" data-sp="-1" disabled aria-label="Back one move">&#9664;</button><button class="ib" data-sp="1" disabled aria-label="Forward one move">&#9654;</button><button class="ib" data-sp="0">Puzzle position</button></div><div class="psmv small" style="margin-top:6px;line-height:1.9"></div>';
    const mvs = P.pane.querySelector('.psmv'), btn = k => P.pane.querySelector('[data-sp="' + k + '"]');
    const at = k => { const L = P.ln; if (!L) return; L.k = clamp(k, 0, L.steps.length); const s = L.k ? L.steps[L.k - 1] : null; board.set(s ? s.fen : L.base, { who: 2, flipped: board.flipped, anim: false, last: s ? [CH.sqIndex(s.uci.slice(0, 2)), CH.sqIndex(s.uci.slice(2, 4))] : null }); sync(); };
    const sync = () => { const L = P.ln; btn(-1).disabled = !L || L.k < 1; btn(1).disabled = !L || L.k >= L.steps.length; mvs.innerHTML = L ? L.steps.map((s, i) => '<span data-sk="' + (i + 1) + '" style="cursor:pointer;padding:1px 4px;border-radius:4px;' + (L.k === i + 1 ? 'background:var(--acc,#2a6fd0);color:var(--onacc,#fff)' : '') + '">' + (s.lbl ? s.lbl + ' ' : '') + esc(s.san) + '</span>').join(' ') : ''; };
    const stop = () => { P.ln = null; sync(); };
    const play = m => { stop(); board.play(m); term.setFen(board.pos.fen()); };   // a free move: the engine looks at the new position
    const term = P.term = ET.mount(P.pane.querySelector('.psx'), { board, full: true, onLines: (f, ls) => { if (!ls[0] || !board.pos) return; const w = ls[0].cp * (f.split(' ')[1] === 'b' ? -1 : 1), M = CH.MATE || 30000; eb.set(w, board.flipped, Math.abs(w) >= M - 200 ? 'M' : (w / 100).toFixed(1)); },
      onPlayLine: (f, pv) => { if (board.pos.fen() !== f) return; if (pv.length === 1) return play(board.pos.fromUci(pv[0])); const steps = lineSteps(f, pv); if (!steps.length) return; P.ln = { base: f, steps, k: 0 }; at(1); } });
    P.step = k => { if (!P.ln) return false; at(P.ln.k + k); return true; };
    P.reset = () => { stop(); board.set(fen, { who: 2, flipped: P.side < 0, anim: false }); term.setFen(fen); };
    P.pane.onclick = e => { const b = e.target.closest('[data-sp]'), s = e.target.closest('[data-sk]'); if (s) at(+s.dataset.sk); else if (b && !b.disabled) { if (b.dataset.sp === '0') P.reset(); else at(P.ln.k + +b.dataset.sp); } };
    board.who = 2; board.onmove = m => play(m); board.set(fen, { who: 2, flipped: P.side < 0, anim: false }); term.setFen(fen); term.open();
  };
  const san = (fen, u) => { try { const p = new root.Chess.Pos().setFen(fen), m = p.fromUci(u); return m ? p.san(m) : u; } catch (e) { return u || ''; } };
  const kill = P => { if (!P) return; try { if (P.term) P.term.destroy(); P.board.destroy(); } catch (e) { } };

  /* one puzzle: your moves per plan(line, setting); replies play themselves; each move scored (quality). done({ ok, score, ms, notes }); then the board is free and the engine panel is on */
  const mountSet = (host, item, done) => {
    const d = item.data, line = d.line && d.line.length ? d.line : d.ok && d.ok[0] ? [d.ok[0]] : [], pl = plan(line, load().moves), t0 = Date.now(), scores = [], notes = [];   // notes: one line per move
    const P = shell(host, d.fen), board = P.board, who = P.side; let k = 0, nb = 0, nx = 0, off = false, over = false, dead = false;   // off: you left the book line, so the engine's best is the expected move from here
    const ask = () => { P.m.innerHTML = '<b>' + BS.kit.sideName(who) + ' to move.</b> ' + (k >= pl.n ? 'Bonus: keep going, find the best move (extra ' + (k - pl.n + 1) + ' of ' + C.extraMoves + ').' : 'Find the move' + (pl.n > 1 ? ' (' + (k + 1) + ' of ' + pl.n + ')' : '') + '.') + notes.map(x => '<div class="mute">' + x + '</div>').join(''); board.who = who; };
    const end = solved => {
      over = true; const ms = Date.now() - t0, sp = speedBonus(ms, pl.n, solved), T = total(scores, nb, nx, sp), avg = T.score;
      const res = '<div style="margin-bottom:8px"><div>' + gauge(avg) + '</div><div><b>' + (solved ? 'Solved' : 'Not it') + '</b>' + notes.map(x => '<div class="small">' + x + '</div>').join('') + (solved ? '<div class="small">+' + sp + ' speed (' + Math.round(ms / 1000) + ' s)</div>' : '') + (T.bonus || sp ? '<div class="small mute">Average ' + T.avg + '%' + (T.bonus ? ' + ' + T.bonus + ' bonus' : '') + (sp ? ' + ' + sp + ' speed' : '') + (T.score >= C.scoreMax ? ' (top score)' : !(T.avg >= 100) && T.avg + T.bonus + sp > 100 ? ' (capped at 100)' : '') + '</div>' : '') + (line.length ? '<div class="small mute">Book line: ' + esc(lineSteps(d.fen, line).map(s => (s.lbl ? s.lbl + ' ' : '') + s.san).join(' ')) + '</div>' : '') + '</div></div>';   // the result sits at the top of the engine panel (the board stays high on a phone)
      P.m.innerHTML = '<b>' + (solved ? 'Solved' : 'Not it') + '</b>';
      try { freeUp(P, d.fen); } catch (e) { board.who = 2; board.onmove = m => { board.play(m); }; }
      P.pane.insertAdjacentHTML('afterbegin', res);
      done({ ok: solved, score: avg, ms });
    };
    board.onmove = async m => {
      if (over || dead) return; board.who = 0; const u = board.pos.uci(m), fenB = board.pos.fen(), xt = k >= pl.n, st = pl.steps[k] || { mine: null, reply: null }, posA = new root.Chess.Pos().setFen(fenB); posA.make(m); board.play(m);
      let exp = k === 0 ? d.ok : !off && !xt && st.mine ? [st.mine] : null, best = null;
      if (!exp) { best = await think(fenB); if (dead) return; exp = best ? [best.best] : []; }
      const isExp = exp.includes(u); let sc = 100, mv = null, better = false;
      if (!isExp) {
        if (!best) { best = await think(fenB); if (dead) return; } mv = await cpAfter(posA); if (dead) return; sc = quality(best ? best.cp : 0, mv, false);
        if (k > 0 && !xt && !off && st.mine && best && mv >= best.cp - C.bonusMargin) { const pb = new root.Chess.Pos().setFen(fenB), bm = pb.fromUci(st.mine); if (bm || bm === 0) { pb.make(bm); const bc = await cpAfter(pb); if (dead) return; if (mv > bc + C.bonusMargin) { better = true; sc = 100; } } }   // clearly better than the book's own move
      }
      if (u !== st.mine) off = true;   // any move but the book's: its replies no longer fit
      const gd = isExp || better || (best != null && mv != null && mv >= best.cp - C.bonusMargin), bn = k > 0 && !xt && earnsBonus(isExp, best ? best.cp : null, mv);
      const lab = better ? 'Better than the book' : label(isExp, best ? best.cp : 0, mv == null ? 0 : mv, sc), mine = esc(san(fenB, u)), bst = esc(exp[0] ? san(fenB, exp[0]) : '?');
      if (xt) {   // keep-going move past the required ones: a right one adds a bonus, a wrong one just ends the bonus round
        notes.push('Extra move: ' + (gd ? mine + ' +' + C.bonusPerMove + ' bonus' : mine + ' (best ' + bst + '), bonus round over')); if (gd) nx++;
        if (!gd || nx >= C.extraMoves || !posA.legal().length) return end(true);
      } else {
        if (better) nx++;
        scores.push(sc); notes.push((pl.n > 1 ? 'Move ' + (k + 1) + ': ' : '') + lab + ' ' + sc + '%' + (isExp || better ? '' : ' (' + mine + ', best ' + bst + ')') + (bn ? ' +' + C.bonusPerMove + ' bonus' : '') + (better ? ' +' + C.bonusPerMove + ' extra' : '')); if (bn) nb++;
        if (failed(sc)) return end(false);
        if (!posA.legal().length || (k >= pl.n - 1 && !(C.extraMoves > 0 && scores.every(x => x >= 100)))) return end(true);   // after the required moves a perfect line may keep going
      }
      P.m.innerHTML = '<span class="mute">' + notes[notes.length - 1] + '</span>';
      setTimeout(async () => {
        if (dead) return; let r = off || xt ? null : st.reply; if (!r || !board.pos.fromUci(r)) { const t = await think(board.pos.fen()); if (dead) return; r = t && t.best; } const rm = r && board.pos.fromUci(r);
        if (!rm && rm !== 0) return end(true); board.play(rm); k++; ask();
      }, C.replyMs);
    };
    ask();
    return () => { dead = true; kill(P); };
  };
  const ORDERS = [['spaced', 'Spaced (due first)'], ['shuffle', 'Shuffle'], ['inorder', 'In order'], ['cycles', 'Cycles'], ['shufcycles', 'Shuffled cycles']];
  /* what to show next: the due items (spaced), or the ticked sets' items in the chosen order; items = the next ones, the first is shown */
  const nextUp = (st, mode) => {
    if (mode === 'spaced') return { items: dueOf(st).slice(0, 1 + C.prefetch) };
    const pool = pick(BS.sched.all(G), st.sets, st.on), by = new Map(pool.map(i => [i.itemId, i])), r = lineup(mode, (st.ord || {})[mode], pool.map(i => i.itemId), Math.random, 1 + C.prefetch);
    st.ord = Object.assign({}, st.ord); st.ord[mode] = r.ord; save(st); return { items: r.ids.map(id => by.get(id)).filter(Boolean), over: r.over, ord: r.ord, total: pool.length };
  };
  /* the quiet label on the board until the first move: 'Not started' when no puzzle of any set has been tried yet (tested) */
  const startLabel = st => Object.keys((st && st.stats) || {}).length ? '' : 'Not started';
  const section = host => {
    ensureStarter(); let cleanup = null, alive = true, n = 0;
    host.innerHTML = '<div class="wpw"><h2 class="pbh">Puzzle sets</h2><div class="small mute">Tick the sets to practice (none ticked = all). Missed positions come back sooner. Make a set from a book with <b>Make a puzzle set</b> in the reader.</div><div class="psw"><div class="psmain"><div id="ps-ord" class="small" style="margin:0 0 6px"></div><div id="ps-body"></div><div id="ps-res"></div></div><div class="psside"><details class="pstop"' + (root.innerWidth >= 700 ? ' open' : '') + '><summary class="small mute" style="cursor:pointer;margin:6px 0">Stats, sets and settings</summary><div class="ps-h">Sets</div><div id="ps-stats"></div><div id="ps-sets"></div><div class="ps-h">Settings</div><label class="ps-fld small"><span>Moves to solve</span><select data-moves aria-label="Moves to solve"></select><span class="mute">Auto = the book line</span></label><label class="ps-fld small"><span>Practice order</span><select data-order aria-label="Practice order"></select></label><button class="ib" id="ps-go" data-ps="start">Start</button></details></div></div></div>';
    const $ = id => host.querySelector('#' + id), stop = () => { if (cleanup) { try { cleanup(); } catch (e) { } cleanup = null; } };
    const f = (v, u) => v == null ? '&ndash;' : v + (u || '');
    const tiles = r => '<div class="ps-stt">' + [[r.total, 'Puzzles'], [r.done + '%', 'Done'], [f(r.right, '%'), 'Right'], [f(r.avg, '%'), 'Avg score'], [f(r.tries), 'Tries'], [f(r.time, ' s'), 'Avg time']].map(x => '<div><b>' + x[0] + '</b><span>' + x[1] + '</span></div>').join('') + '</div>';   // one small number grid per set (Leif, Nov 18: the 7-column table was cramped in the side column)
    const statsPaint = (st, R) => {
      const cyc = ['cycles', 'shufcycles'].map(m => { const h = ((st.ord || {})[m] || {}).hist || []; return h.length ? '<div class="small" style="margin-top:6px"><b>' + (m === 'cycles' ? 'Cycles' : 'Shuffled cycles') + '</b>' + h.map(x => '<div>Cycle ' + x.n + ': ' + fmt(x.ms) + ' &middot; ' + x.avg + '% &middot; ' + x.k + ' puzzles</div>').join('') + '</div>' : ''; }).join('');
      $('ps-stats').innerHTML = (R.rows.length > 1 ? '<div class="ps-set"><b>All sets</b>' + tiles(R.all) + '</div>' : '') + cyc;
      host.querySelector('[data-order]').innerHTML = ORDERS.map(o => '<option value="' + o[0] + '"' + ((st.order || 'spaced') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('');
      host.querySelector('[data-moves]').innerHTML = ['auto', 1, 2, 3, 4, 5].map(v => '<option value="' + v + '"' + (String(st.moves) === String(v) ? ' selected' : '') + '>' + (v === 'auto' ? 'Auto' : v) + '</option>').join('');
    };
    const list = () => {
      const st = load(), due = BS.sched.due(G), R = statsOf(BS.sched.all(G), st.sets, st.stats), row = {}; R.rows.forEach(r => { row[r.id] = r; }); statsPaint(st, R); const cnt = id => due.filter(i => i.data && i.data.set === id).length;
      $('ps-sets').innerHTML = st.sets.length ? st.sets.map(s => '<div class="ps-set"><div class="ps-sr"><label class="chk"><input type="checkbox" data-on="' + esc(s.id) + '"' + (st.on.includes(s.id) ? ' checked' : '') + '> <b>' + esc(s.name) + '</b></label><button class="ib" data-view="' + esc(s.id) + '">View</button></div><div class="small mute">' + cnt(s.id) + ' due of ' + s.n + '</div>' + (row[s.id] ? tiles(row[s.id]) : '') + '</div>').join('') + '<button class="ib" data-ed="open">Edit sets</button>' : '<div class="small mute">No sets yet.</div>';
    };
    const ordPaint = (mode, up) => {   // cycles: where you are, this cycle's time, the last cycle to beat
      const o = up && up.ord, c = o && o.cy, h = (o && o.hist) || [], l = h[h.length - 1];
      $('ps-ord').innerHTML = (/cycles$/.test(mode) && c ? 'Cycle <b>' + c.n + '</b> of ' + C.cycles + ' &middot; puzzle ' + (c.i + 1) + ' of ' + c.order.length + ' &middot; this cycle ' + fmt(c.ms) + (l ? ' &middot; last cycle ' + fmt(l.ms) + ', ' + l.avg + '% &middot; aim under ' + fmt(l.ms * C.cycleHalf) : '') : '');
    };
    const prefetch = async (items, mine) => {   // the answers of the next puzzles, one at a time in the background; stops when the round changes or the section closes
      for (const x of items) { if (mine !== n || !alive) return; if (!cachedAnswer(x)) await answerAsync(x); await new Promise(r => setTimeout(r, 0)); }
    };
    const round = () => {
      stop(); vw = null; ed = null; if (!alive) return; $('ps-body')._ps = null; const go = $('ps-go'); if (go) { go.className = 'ib'; go.textContent = 'Start'; } const mine = ++n, body = $('ps-body'); $('ps-res').innerHTML = ''; list();
      const st0 = load(), mode = st0.order || 'spaced', up = nextUp(st0, mode), it = up.items[0]; ordPaint(mode, up);
      if (!it) { body.innerHTML = '<div class="card small" style="padding:10px">' + (up.over ? 'All ' + C.cycles + ' cycles are done (or the last one beat the target). The cycle times are in the stats above. <button class="pri" data-ps="cyreset">Start new cycles</button>' : mode === 'spaced' ? 'Nothing due in these sets. Come back later, or tick other sets.' : 'Nothing in these sets.') + '</div>'; return; }
      const start = ok => {
        if (mine !== n || !alive) return;
        if (!ok.length) { body.innerHTML = '<div class="card small" style="padding:10px">This position has no answer (no legal move). <button class="pri" data-ps="skip">Skip it</button></div>'; body._skip = it; return; }
        const item = Object.assign({}, it, { data: Object.assign({}, it.data, { ok }) });
        const fresh = startLabel(load());   // nothing tried yet: a quiet label on the board until the first move
        cleanup = mountSet(body, item, r => {
          if (mine !== n) return; const grade = gradeOf(r.score, !r.ok); noteTry(it.itemId, r.score, r.ok, r.ms);
          emit('bs:roundEnd', { gameId: G, correct: r.ok, score: Math.min(1, r.score / 100), timeMs: r.ms, itemId: 'mg:' + it.itemId, knobs: { grade, moves: load().moves, order: mode } }); BS.sched.record(it.itemId, grade);   // every try is recorded, whatever the order
          if (mode !== 'spaced') { const s = load(); s.ord = Object.assign({}, s.ord); s.ord[mode] = advance(mode, s.ord[mode], it.itemId, r.ms, r.score); save(s); }
          $('ps-res').innerHTML = '<div class="row" style="gap:6px;margin-top:8px"><button class="pri" data-ps="next">Next</button></div>'; list();
        });
        const bd = fresh && body.querySelector('.psbd');
        if (bd) { bd.style.position = 'relative'; bd.insertAdjacentHTML('beforeend', '<span class="psfresh small" role="status" style="position:absolute;left:6px;top:6px;padding:2px 8px;border-radius:6px;background:var(--panel2);color:var(--text);border:1px solid var(--line);opacity:.9;pointer-events:none">' + fresh + '</span>'); const gone = () => { const f = bd.querySelector('.psfresh'); if (f) f.remove(); }; bd.addEventListener('pointerdown', gone, { once: true }); bd.addEventListener('mousedown', gone, { once: true }); }
      };
      const c = cachedAnswer(it);
      if (c || (it.data.ok && it.data.ok[0])) start(c ? c.ok : it.data.ok);   // a book move: the puzzle is up at once, the engine checks it in the background (used from the next time if it is a mistake)
      else { body.innerHTML = '<div class="skel" role="status" style="display:block;width:min(352px,100%);height:auto;aspect-ratio:1" aria-label="Working out the answer"></div>'; answerAsync(it).then(a => start(a.ok)); }
      prefetch(up.items, mine);
    };
    /* P6: Edit sets. Rename, merge, delete a set; remove positions from it. Confirms sit in the page (no browser prompt / confirm) */
    let ed = null;
    const editPaint = () => {
      const st = load(), body = $('ps-body'), tk = (a, v) => a.includes(v);
      const old = ed.names || (ed.names = {}); [].forEach.call(body.querySelectorAll('[data-en],[data-mn]'), x => { old[x.dataset.en || '_mn'] = x.value; });   // keep unsaved typing across repaints
      const rows = st.sets.map(s => '<div class="row" style="gap:6px;align-items:center;margin:4px 0;flex-wrap:wrap"><label class="chk" style="min-height:44px"><input type="checkbox" data-em="' + esc(s.id) + '"' + (tk(ed.pick, s.id) ? ' checked' : '') + ' aria-label="Pick ' + esc(s.name) + ' to merge"></label><input type="text" data-en="' + esc(s.id) + '" value="' + esc(old[s.id] != null ? old[s.id] : s.name) + '" maxlength="80" aria-label="Set name" style="flex:1 1 160px;min-height:44px"><span class="small mute">' + s.n + ' positions</span><button class="ib" data-ed="ren" data-id="' + esc(s.id) + '">Save name</button><button class="ib" data-ed="pos" data-id="' + esc(s.id) + '">' + (ed.open === s.id ? 'Hide positions' : 'Positions') + '</button><button class="ib" data-ed="del" data-id="' + esc(s.id) + '">Delete</button></div>').join('');
      const os = ed.open && st.sets.find(x => x.id === ed.open), its = os ? BS.sched.all(G).filter(i => i.data && i.data.set === os.id) : [];
      const pos = os ? '<div class="card" style="padding:10px;margin:8px 0"><b>' + esc(os.name) + '</b> <span class="small mute">tick the positions to remove</span><div style="max-height:40vh;overflow:auto;margin:6px 0">' + (its.length ? its.slice(0, 300).map(i => '<label class="chk" style="display:flex;gap:6px;align-items:center;min-height:44px"><input type="checkbox" data-ep="' + esc(i.itemId) + '"' + (tk(ed.rm, i.itemId) ? ' checked' : '') + '> <span class="small">' + esc((i.data.title || i.itemId)) + '</span></label>').join('') + (its.length > 300 ? '<div class="small mute">First 300 of ' + its.length + ' shown.</div>' : '') : '<div class="small mute">No positions left.</div>') + '</div><button class="ib" data-ed="rmpos"' + (ed.rm.length ? '' : ' disabled') + '>Remove ticked (' + ed.rm.length + ')</button></div>' : '';
      const conf = ed.conf ? '<div class="card" role="alertdialog" aria-label="Confirm" style="padding:10px;margin:8px 0;border:2px solid var(--acc)"><div>' + esc(ed.conf.msg) + '</div><div class="row" style="gap:6px;margin-top:8px"><button class="pri" data-ed="yes">' + esc(ed.conf.yes) + '</button><button class="ib" data-ed="no">Cancel</button></div></div>' : '';
      body.innerHTML = '<div class="row" style="justify-content:space-between;align-items:center"><h3 class="pbh" style="margin:0">Edit sets</h3><button class="pri" data-ed="done">Done</button></div>' + conf + '<div style="margin:8px 0">' + (rows || '<div class="small mute">No sets yet.</div>') + '</div>' + pos + '<div class="row" style="gap:6px;align-items:center;flex-wrap:wrap"><input type="text" data-mn value="' + esc(old._mn || '') + '" placeholder="Name of the merged set (optional)" maxlength="80" aria-label="Name of the merged set" style="flex:1 1 200px;min-height:44px"><button class="ib" data-ed="merge"' + (ed.pick.length > 1 ? '' : ' disabled') + '>Merge ticked sets (' + ed.pick.length + ')</button></div>';
    };
    const editOpen = () => { stop(); n++; vw = null; ed = { open: null, pick: [], rm: [], conf: null }; $('ps-res').innerHTML = ''; $('ps-ord').innerHTML = ''; editPaint(); };
    const editClick = (b, st) => {
      const k = b.dataset.ed, id = b.dataset.id, nm = id && st.sets.find(x => x.id === id), body = $('ps-body');
      if (k === 'done') { ed = null; return round(); }
      if (k === 'no') ed.conf = null;
      else if (k === 'ren') { const v = [].find.call(body.querySelectorAll('[data-en]'), x => x.dataset.en === id); if (renameSet(st, id, v && v.value)) save(st); }
      else if (k === 'pos') { ed.open = ed.open === id ? null : id; ed.rm = []; }
      else if (k === 'del') ed.conf = { msg: 'Delete the set "' + (nm ? nm.name : '') + '"? Its positions stop coming back.', yes: 'Delete', run: s => deleteSet(s, id) };
      else if (k === 'rmpos') ed.conf = { msg: 'Remove ' + ed.rm.length + ' positions from this set? They stop coming back.', yes: 'Remove', run: s => { removePositions(s, ed.open, ed.rm); ed.rm = []; } };
      else if (k === 'merge') { const first = st.sets.find(x => x.id === ed.pick[0]), v = body.querySelector('[data-mn]'); ed.conf = { msg: 'Merge ' + ed.pick.length + ' sets into one' + (v && v.value.trim() ? ' called "' + v.value.trim() + '"' : '') + '? The others are removed; their positions and progress move over.', yes: 'Merge', run: s => { mergeSets(s, ed.pick, v && v.value.trim() || (first && first.name)); ed.pick = []; ed.names = {}; } }; }
      else if (k === 'yes') { const c = ed.conf; ed.conf = null; if (c) { c.run(st); save(st); if (ed.open && !st.sets.some(x => x.id === ed.open)) ed.open = null; } }
      editPaint(); list();
    };
    /* browse every position of a set (due or not); records no grade */
    let vw = null;
    const view = (setId, i, shown) => {
      stop(); n++; if (!alive) return; const items = BS.sched.all(G).filter(x => x.data && x.data.set === setId), body = $('ps-body'); $('ps-res').innerHTML = '';
      if (!items.length) { vw = null; return round(); }
      i = Math.max(0, Math.min(items.length - 1, i)); vw = { setId, i, items }; const it = items[i], d = it.data, set = load().sets.find(s => s.id === setId);
      body.innerHTML = '<div class="small mute" style="margin-bottom:4px">' + esc(d.title || (set && set.name) || '') + ' &middot; position ' + (i + 1) + ' of ' + items.length + '</div><div class="row" style="gap:6px;margin-bottom:6px"><button class="ib" data-pv="-1"' + (i ? '' : ' disabled') + '>&#9664;</button><button class="ib" data-pv="1"' + (i < items.length - 1 ? '' : ' disabled') + '>&#9654;</button><button class="ib" data-pv="show">Show answer</button><button class="pri" data-pv="back">Back to practice</button></div><div id="ps-ans" class="small" style="margin:0 0 8px"></div><div class="psv"></div>';
      try { const P = shell(body.querySelector('.psv'), d.fen, 2); freeUp(P, d.fen); cleanup = () => kill(P); } catch (e) { }   // free board + the full engine panel
      if (shown) answerAsync(it).then(a => {   // the engine works in the background
        if (!vw || vw.items[vw.i] !== it) return; const el = $('ps-ans'); if (!el) return;
        el.innerHTML = a.best ? 'Engine: <b>' + esc(san(d.fen, a.best)) + '</b>' + (a.book ? '<br>Book: <b>' + esc(san(d.fen, a.book)) + '</b>' + (a.bookOk ? '' : ' &mdash; the engine rates the book move as a mistake (' + (a.bookLoss == null ? 'not a legal move here' : a.bookLoss >= 2000 ? 'it throws the win away' : '&minus;' + (a.bookLoss / 100).toFixed(1)) + ')') : '<br>Book: no line for this position') : 'No answer (no legal move).';
      });
      if (shown) $('ps-ans').textContent = 'Working it out...';
    };
    const step = k => { if (vw) view(vw.setId, vw.i + k, false); };
    const curP = () => { const b = $('ps-body'); return ((b.querySelector('.psv') || b)._ps) || null; };
    const onKey = e => { if (/INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '')) return; const dir = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (!dir) return; const P = curP(); if (P && P.step && P.step(dir)) { e.preventDefault(); return; } if (vw) { e.preventDefault(); step(dir); } };   // an engine line being stepped takes the arrows first
    root.addEventListener && root.addEventListener('keydown', onKey);
    const changed = () => { const go = $('ps-go'); if (go) { go.className = 'pri'; go.textContent = 'Start with these settings'; } };   // a setting changed: Start is the one action that stands out
    host.onchange = e => { if (ed) { const t = e.target, tg = (a, v, on) => on ? (a.includes(v) ? a : a.concat(v)) : a.filter(x => x !== v); if (t.dataset && t.dataset.em) { ed.pick = tg(ed.pick, t.dataset.em, t.checked); editPaint(); } else if (t.dataset && t.dataset.ep) { ed.rm = tg(ed.rm, t.dataset.ep, t.checked); editPaint(); } return; }
      const m = e.target.closest && e.target.closest('[data-moves]'); if (m) { const st = load(); st.moves = m.value === 'auto' ? 'auto' : +m.value; save(st); changed(); } const od = e.target.closest && e.target.closest('[data-order]'); if (od) { const st = load(); st.order = od.value; save(st); changed(); } };   // saved at once, used when Start is pressed (or from the next puzzle)
    host.onclick = e => {
      const t = e.target, st = load();
      const eb = t.closest('[data-ed]'); if (eb) { if (eb.dataset.ed === 'open') return editOpen(); if (ed) return editClick(eb, st); }
      const vb = t.closest('[data-view]'); if (vb) return view(vb.dataset.view, 0, false);
      const pv = t.closest('[data-pv]'); if (pv) { const k = pv.dataset.pv; if (k === 'back') { vw = null; return round(); } if (k === 'show') return view(vw.setId, vw.i, true); return step(+k); }
      if (t.closest('[data-ps="next"]')) return round();
      if (t.closest('[data-ps="start"]')) { round(); const b = $('ps-body'); if (root.Motion) Motion.pulse(b); if (b && b.scrollIntoView) b.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
      if (t.closest('[data-ps="cyreset"]')) { const o = Object.assign({}, st.ord), m = st.order; o[m] = {}; st.ord = o; save(st); return round(); }
      if (t.closest('[data-ps="skip"]')) { const it = $('ps-body')._skip; if (it) BS.sched.record(it.itemId, 'easy'); return round(); }
      const on = t.closest('[data-on]'); if (on) { st.on = on.checked ? st.on.concat(on.dataset.on) : st.on.filter(x => x !== on.dataset.on); save(st); list(); return changed(); }
    };
    round();
    return () => { alive = false; vw = null; stop(); host.onclick = host.onchange = null; root.removeEventListener && root.removeEventListener('keydown', onKey); };
  };
  if (root.ChessUI && root.ChessUI.sections) root.ChessUI.sections.psets = section;
  /* a book's missed quiz puzzles (book-reader.js, lessons view) go into a set of their own: "Missed in <book>" */
  const addMissed = (book, items) => { const set = { id: 'missed-' + slug(book.id), name: 'Missed in ' + (book.title || book.id), src: 'book' }; items.forEach(it => { it.data.set = set.id; }); return addSet({ set: Object.assign(set, { n: items.length }), items }); };
  root.PuzzleSets = { config: C, startLabel, gauge, fromBook, starter, pick, slug, makeFromBook, ensureStarter, answerOf, answers, load, quality, label, failed, gradeOf, total, speedBonus, seeded, shuffled, lineup, advance, cycleOver, earnsBonus, plan, lineSteps, statsOf, noteTry, save, addMissed, addSet, fromPositions,renameSet, deleteSet, removePositions, mergeSets, G };   // addSet: also lesson-marks.js (Saved lessons set)
})(typeof window !== 'undefined' ? window : globalThis);
