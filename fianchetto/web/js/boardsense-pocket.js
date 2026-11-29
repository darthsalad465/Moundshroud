// Board Sense game: Mini Board Mates (code id 'pocket'; shown in Learn > Board basics). Endless offline puzzles on a tiny board (4x5 up to 7x7). Rules + solver: pocket-rules.js. Every number: BoardSense.config.pocket.
// Mate in 1/2/3 or win material in 2: you play your moves, the opponent answers with the solver's best defence. A puzzle is kept only if it has one best first move.
// Level 1-10 sets board size, piece count, depth and the par time. A puzzle comes from (level, seed) alone (no clock), so a repeat after a miss is the same puzzle.
(function () {
  const BS = window.BoardSense, R = window.PocketRules; if (!BS || !BS.kit || !R) return;
  const { piece, esc } = BS.kit;
  const C = BS.addConfig('pocket', {
    // one row per level: board w x h, extra pieces for you (att) and the opponent (def) besides the kings, mode, n = your moves, par = seconds
    levels: [
      { w: 4, h: 5, att: 1, def: 0, mode: 'mate', n: 1, par: 20 }, { w: 5, h: 5, att: 2, def: 1, mode: 'mate', n: 1, par: 25 },
      { w: 5, h: 5, att: 2, def: 2, mode: 'mate', n: 2, par: 40 }, { w: 5, h: 6, att: 3, def: 2, mode: 'mate', n: 2, par: 50 },
      { w: 6, h: 6, att: 3, def: 3, mode: 'mate', n: 2, par: 60 }, { w: 5, h: 5, att: 3, def: 3, mode: 'material', n: 2, par: 60 },
      { w: 6, h: 6, att: 3, def: 2, mode: 'mate', n: 3, par: 90 }, { w: 6, h: 6, att: 4, def: 4, mode: 'material', n: 2, par: 90 },
      { w: 7, h: 7, att: 3, def: 3, mode: 'mate', n: 3, par: 120 }, { w: 7, h: 7, att: 4, def: 4, mode: 'material', n: 2, par: 120 }
    ],
    tries: 300, maxNodes: 40000, totalNodes: 400000,   // generator caps: positions tried, nodes per position, nodes per puzzle (when spent, a stored puzzle is used)
    promo: [5, 2], winGain: 2, uniqueMargin: 2,         // promotions offered (queen, knight); points a win-material puzzle must win; points the best move must beat the next by
    sizeJitter: 1, growEvery: 0, minSide: 4, maxSide: 7, minArea: 2.5,   // random board size: each side +-sizeJitter squares from the seed (0 = the table size); growEvery: +1 side per this many levels (0 = off); sides stay minSide..maxSide and the board keeps minArea squares per piece
    replyMs: 450, boardPx: 420, maxCell: 64,
    xp: { calculation: 1, tactics: 0.5 }                // Progression source for this game
  });
  const lv = L => C.levels[Math.max(1, Math.min(C.levels.length, L)) - 1];
  const parseMove = (pos, s) => R.legal(pos).find(m => R.name(pos, m) === s);
  const LAB = { mate: n => 'Mate in ' + n, material: n => 'Win material in ' + n };

  /* The page would freeze up to ~0.6 s building a big puzzle, so after a round ends the next one (BoardSense.peek) is built in a Web Worker running pocket-rules.js.
     make() takes it from the cache (last 2) when it is there; otherwise it builds it right here as before. No Worker (file://, blocked, error) = the old path, silently. */
  const cache = [], stats = { hit: 0, miss: 0 };
  let worker = null, noWorker = typeof Worker === 'undefined', waiting = null;
  const opts = () => ({ tries: C.tries, maxNodes: C.maxNodes, totalNodes: C.totalNodes, promo: C.promo, winGain: C.winGain, uniqueMargin: C.uniqueMargin });
  /* the spec of a puzzle from (level, seed) alone: the level row with a seeded size change; the table size when the change would crowd the pieces */
  const spec = (L, seed) => {
    const sp = lv(L), rnd = BS.rng((seed ^ 0x5bd1e995) >>> 0), side = v => Math.max(C.minSide, Math.min(C.maxSide, v + (C.growEvery > 0 ? Math.floor((L - 1) / C.growEvery) : 0) + (C.sizeJitter > 0 ? Math.floor(rnd() * (2 * C.sizeJitter + 1)) - C.sizeJitter : 0)));
    const w = side(sp.w), h = side(sp.h);
    return Object.assign({}, sp, w * h >= (sp.att + sp.def + 2) * C.minArea ? { w, h } : {});
  };
  const specOf = sp => ({ mode: sp.mode, n: sp.n, w: sp.w, h: sp.h, att: sp.att, def: sp.def });
  const keyOf = (L, seed) => L + ':' + seed;
  const accept = r => { if (!r || !r.puzzle) return; waiting = null; cache.push(r); if (cache.length > 2) cache.shift(); };
  const stop = () => { if (worker) { try { worker.terminate(); } catch (e) { } } worker = null; waiting = null; };
  const prefetch = () => {
    if (noWorker || !BS.peek) return;
    try {
      const p = BS.peek('pocket'), key = keyOf(p.level, p.seed); if (waiting === key || cache.some(c => c.key === key)) return;
      if (!worker) { worker = new Worker('/web/js/pocket-rules.js'); worker.onmessage = e => accept(e.data); worker.onerror = () => { noWorker = true; stop(); }; }
      waiting = key; worker.postMessage({ key, spec: specOf(spec(p.level, p.seed)), seed: p.seed, opt: opts() });
    } catch (e) { noWorker = true; stop(); }
  };

  const make = (L, rnd, seed) => {
    const sp = spec(L, seed), c = cache.find(x => x.key === keyOf(L, seed));
    if (c) stats.hit++; else stats.miss++;
    const out = c ? c.puzzle : R.puzzle(specOf(sp), rnd, opts());   // a spent budget gives a stored, checked puzzle (never a freeze)
    return { level: L, seed, fen: out.fen, spec: out.spec, first: out.first, stored: out.stored, par: sp.par };
  };

  let seen = null;   // size of the last board shown: a bigger one grows from it (the new files and ranks fade and scale in, ease-out, only when Motion allows)
  const mount = (host, it, done) => {
    try { const P = window.Progression; if (P && P.config && P.config.sources && !P.config.sources.pocket) P.config.sources.pocket = Object.assign({}, C.xp); } catch (e) { }   // fallback only: progression.js lists pocket
    const spec = it.spec, flip = R.parse(it.fen).s < 0;
    const gr = R.grow(seen, spec), motion = !!(gr && window.Motion && Motion.ok && Motion.ok()), prev = seen;
    let drawn = false, t0 = Date.now(), retried = false, rk = null, pos = Object.assign(R.parse(it.fen), { promo: C.promo }), left = spec.n, sel = null, busy = false, over = false, note = gr ? 'The board grew by ' + [gr.files ? gr.files + ' file' + (gr.files > 1 ? 's' : '') : '', gr.ranks ? gr.ranks + ' rank' + (gr.ranks > 1 ? 's' : '') : ''].filter(Boolean).join(' and ') + '.' : '', last = null, timer = null, wait = null, choose = null;
    seen = { w: spec.w, h: spec.h };
    const knobs = extra => Object.assign({ size: spec.w + 'x' + spec.h, pieces: spec.att + spec.def + 2, mode: spec.mode, depth: spec.n }, extra);
    const cell = Math.max(24, Math.min(C.maxCell, Math.floor(Math.min(host.clientWidth || 360, C.boardPx, Math.round(innerHeight * 0.55)) / Math.max(spec.w, spec.h)) - 1));
    const targets = () => sel == null ? [] : R.legal(pos).filter(m => m.f === sel);
    const draw = () => {
      const tg = targets(), tset = {}; tg.forEach(m => { tset[m.t] = m.c ? '#d33' : '#3a3'; });
      let cells = '';
      for (let k = 0; k < pos.w * pos.h; k++) {
        const i = flip ? pos.w * pos.h - 1 - k : k, r = (i / pos.w) | 0, c = i % pos.w, dark = ((pos.h - 1 - r) + c) % 2 === 0;
        const mark = i === sel ? '#38f' : tset[i] || (last && (i === last.f || i === last.t) ? '#cc3' : '');
        cells += '<div class="chs ' + (dark ? 'd' : 'l') + (motion && !drawn && R.isNew(prev, spec, i) ? ' pk-new' : '') + '" data-s="' + i + '"' + (mark ? ' style="box-shadow:inset 0 0 0 4px ' + mark + '"' : '') + '>' + (pos.b[i] ? piece(pos.b[i]) : '') + '</div>';
      }
      const who = pos.s > 0 ? 'White' : 'Black', lab = LAB[spec.mode](spec.n) + (spec.mode === 'material' ? ' (win at least ' + C.winGain + ' points)' : '');
      host.innerHTML = '<div class="row" style="gap:8px;margin-bottom:6px"><b>' + lab + '</b><span class="small mute">' + who + ' to move' + (left < spec.n ? ' &middot; ' + left + ' move' + (left > 1 ? 's' : '') + ' left' : '') + '</span><span class="small mute pk-t" style="margin-left:auto"></span></div>' +
        '<div class="acbw"><div class="ranks"></div><div class="acb" style="--csz:' + cell + 'px;grid-template:repeat(' + pos.h + ',var(--sz))/repeat(' + pos.w + ',var(--sz))">' + cells + '</div><div class="files"></div></div>' +
        '<div class="pk-m small mute" style="margin-top:6px;min-height:20px">' + (choose ? '' : busy ? 'Opponent replies...' : note || (R.inCheck(pos, pos.s) ? 'Check! Get your king out of check first.' : 'Tap a piece, then a square.')) + '</div>' +
        (choose ? '<div class="row" style="gap:6px;margin-top:6px">' + choose.map((m, k) => '<button class="pri" data-pr="' + k + '">Promote to ' + (m.p === 5 ? 'queen' : m.p === 4 ? 'rook' : m.p === 3 ? 'bishop' : 'knight') + '</button>').join('') + '</div>' : '');
      drawn = true; tick();
    };
    const tick = () => { const e = host.querySelector('.pk-t'); if (e) e.textContent = Math.round((Date.now() - t0) / 1000) + ' s (par ' + it.par + ' s)'; };
    const clock = () => { clearInterval(timer); timer = setInterval(() => { if (!host.isConnected) clearInterval(timer); else tick(); }, 1000); };
    /* a miss keeps its score (done below); RetryKit gives Retry, which replays the same puzzle for practice (RetryKit wants a board: this one stands in with the start fen) */
    const again = () => { pos = Object.assign(R.parse(it.fen), { promo: C.promo }); left = spec.n; sel = null; choose = null; busy = false; over = false; last = null; retried = true; note = 'Retry: the miss already counts, this one is practice.'; t0 = Date.now(); clock(); draw(); };
    const offerRetry = () => { try { rk = RetryKit.offer({ pos: { fen: () => it.fen }, who: 0, flipped: false, set() { }, draw() { } }, RetryKit.slot(host.querySelector('.pk-m')), { practice: false, onRetry: again }); } catch (e) { } };
    const finish = (ok, note) => {
      if (over) return; over = true; clearInterval(timer); sel = null; choose = null; draw(); host.querySelector('.pk-m').textContent = note + (retried && ok ? ' (practice, the score stays)' : '');
      if (!retried) done({ ok, ms: Date.now() - t0, knobs: knobs({ level: it.level }), note }); if (!ok) offerRetry(); prefetch();
    };
    const best = () => {   // a move that keeps the win, for the "it was" note
      const r = R.rootScores(pos, { mode: spec.mode, n: left }, 1e7) || [], top = Math.max.apply(null, r.map(x => x.score));
      const x = r.find(y => spec.mode === 'mate' ? R.isMate(y.score) : y.score === top); return x ? R.name(pos, x.mv) : '?';
    };
    const play = m => {
      sel = null; choose = null; note = '';
      if (!R.accepts(pos, spec, m, left)) { const was = best(); pos = R.make(pos, m); last = m; return finish(false, 'Not the best move. A better one was ' + was + '.'); }
      pos = R.make(pos, m); last = m; left--;
      if (R.status(pos) === 'mate' || left === 0) return finish(true, left === 0 && R.status(pos) !== 'mate' ? 'Material won.' : 'Checkmate.');
      busy = true; draw();
      wait = setTimeout(() => {
        const rp = R.reply(pos, spec, left); if (!rp) return finish(true, 'Done.');
        pos = R.make(pos, rp); last = rp; busy = false; draw();
      }, C.replyMs);
    };
    host.onclick = e => {
      if (over || busy) return;
      const pb = e.target.closest('[data-pr]'); if (pb && choose) return play(choose[+pb.dataset.pr]);
      const c = e.target.closest('[data-s]'); if (!c || choose) return;
      const i = +c.dataset.s, mine = Math.sign(pos.b[i]) === pos.s;
      const hit = targets().filter(m => m.t === i);
      if (sel != null && hit.length) { if (hit.length > 1) { choose = hit; draw(); } else play(hit[0]); return; }
      sel = mine && i !== sel ? i : null; note = sel != null && !targets().length ? 'That piece has no legal move' + (R.inCheck(pos, pos.s) ? ': your king is in check.' : '.') : ''; if (note) sel = null; draw();
    };
    clock(); draw();
    return () => { over = true; clearInterval(timer); clearTimeout(wait); host.onclick = null; stop(); };
  };

  BS.register({
    id: 'pocket', name: 'Mini Board Mates', icon: '♟', skill: 'calculation', levels: 10, step: 100, systems: ['flexibility'],
    desc: 'Tiny boards, endless puzzles: mate in 1 to 3 or win material. Every puzzle has one best first move.',
    par: L => lv(L).par * 1000, make, mount
  });
  BS.moved = Object.assign(BS.moved || {}, { pocket: 'basics' });   // shown in Learn > Board basics (chess-minis.js), not on the Board Sense hub
  BS.pocket = { make, parseMove, lv, spec, prefetch, accept, stats };
})();
