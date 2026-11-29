// Board Sense game: Hold & Convert. Play a position out against the engine. Hold = you start worse: stay above the hold line for N moves (or draw). Convert = you start winning: reach the win line within N moves, never below the floor.
// The play-out runner, judge, eval graph and losing ply come from BS.kit.playout (K5). Numbers: BoardSense.config.hold (the line values themselves: config.kit.playout.hold / .convert, overridable in config.hold.rules).
// Positions: web/data/hold.json (made by node tools/engine-scan.js tools/scan-filters/hold.js web/data/hold.json) else web/data/hold-sample.json (shipped) else puzzle positions checked in the app at a fixed depth else a few built-in ones.
// Record: { fen, solver (1 / -1), ev (pawns, solver's view), phase 'endgame' | 'middle' }. Convert = play the solver's side, Hold = the other side (start eval = -ev).
// make(level, rnd, seed) also depends on the stored mode and on which position file has loaded (the first round may use the built-in or puzzle positions); the item it returns is complete and fixed for that round.
// Pure logic is in BS.holdLogic (self-check: node tools/hold-test.js).
(function () {
  const BS = window.BoardSense; if (!BS || !BS.kit || !BS.kit.playout) return;
  const { pick, esc, sideName, view, cellsFromFen, sqName, C } = BS.kit;
  BS.addConfig('hold', {
    elo: [500, 650, 800, 950, 1100, 1250, 1400, 1600, 1800, 2000],   // engine strength by level 1-10 (Elo given to Chess.think)
    moves: [8, 25],                                                    // moves to hold / to convert in, level 1 to 10
    holdEv: [-1.0, -2.5], convertEv: [4.0, 2.0],                      // start eval for you (pawns), level 1 to 10
    window: 0.5, wideTries: 3,                                         // accept a position this close to the level's start eval; if none, widen the window up to this many times (x2 each)
    midShare: [0, 1],                                                  // chance of a middlegame position (else endgame), level 1 to 10
    rules: { hold: {}, convert: {} },                                  // overrides of config.kit.playout.hold / .convert (failBelow, winAbove, floor, drawOk); maxMoves comes from `moves`
    dataUrls: ['/web/data/hold.json', '/web/data/hold-sample.json'], endMaterial: 24,   // position files, best first; n/b/r/q values of both sides at or below this = endgame
    fallbackTries: 6, fallbackDepth: 3, fallbackMs: 3000,              // no data file: puzzle positions checked in the app (tries, depth, ms cap)
    revealDepth: 5, revealMs: 3000, heldIcons: 8, flashColor: '#3a3', badColor: '#f90',   // best move at the losing ply; most fortress icons in a note
    minMargin: 1.2,                                                    // the data eval is depth 10 but the runner judges at depth 3: keep at least this gap (pawns) between the start eval and the fail line / floor (the line moves out, rounded to 0.1)
    failCap: 0.99,                                                     // a failed round never scores 1 (a Convert that ran out of moves)
    end: { safetyMoves: { hold: 80, convert: 100 },                    // generous move cap (the game normally ends by the eval rule below); `moves` is now only the score target
      stallMoves: 10, stallTol: 0.2,                                   // Hold: no new low for this many moves (beyond the tolerance, pawns) = held. Convert: no new high = not converted.
      drawBand: 0.15, drawMoves: 10,                                   // eval within +-band for this many moves = a known draw
      holdWin: 1.5 }                                                   // Hold: eval at or above this = decisive for you, you held (Convert and mate use winAbove / floor / the +-99 mate eval)
  });
  const cfg = () => BS.config.hold;
  const lerp = (a, b, L) => a + (b - a) * (Math.max(1, Math.min(10, L)) - 1) / 9, r1 = x => Math.round(x * 10) / 10;

  /* ----- knobs, by level ----- */
  const eloOf = L => cfg().elo[Math.max(1, Math.min(10, L)) - 1];
  const movesOf = L => Math.round(lerp(cfg().moves[0], cfg().moves[1], L));
  const startEv = (mode, L) => r1(lerp.apply(null, (mode === 'hold' ? cfg().holdEv : cfg().convertEv).concat([L])));   // your eval at the start: Hold negative, Convert positive
  const midShare = L => lerp(cfg().midShare[0], cfg().midShare[1], L);
  const rulesOf = (mode, L) => {
    const r = Object.assign({}, BS.config.kit.playout[mode], cfg().rules[mode] || {}, { maxMoves: cfg().end.safetyMoves[mode] }), s = startEv(mode, L);
    if (mode === 'hold') r.failBelow -= r1(Math.max(0, cfg().minMargin - (s - r.failBelow))); else r.floor -= r1(Math.max(0, cfg().minMargin - (s - r.floor)));
    return r;
  };
  /* the end rule (given to the kit's judge as rules.stop): evals are per ply, for you. Hold: decisive for you or no new low = 'win'; Convert: no new high = 'limit'; either: flat near 0 = 'draw'. null = keep playing. */
  const stopOf = (evals, mode) => {
    const e = cfg().end, n = evals.length, last = evals[n - 1];
    if (mode === 'hold' && last >= e.holdWin) return 'win';
    const dw = 2 * e.drawMoves; if (n >= dw && evals.slice(-dw).every(v => Math.abs(v) <= e.drawBand)) return 'draw';
    const w = 2 * e.stallMoves; if (n <= w) return null;
    const prior = evals.slice(0, -w), recent = evals.slice(-w);
    if (mode === 'hold') return Math.min.apply(null, recent) >= Math.min.apply(null, prior) - e.stallTol ? 'win' : null;
    return Math.max.apply(null, recent) <= Math.max.apply(null, prior) + e.stallTol ? 'limit' : null;
  };
  let memMode = 'hold';
  const mode = () => { try { const m = window.ChessApp.store.get('bs:hold:mode', 'hold'); return m === 'convert' ? 'convert' : 'hold'; } catch (e) { return memMode; } };
  const setMode = m => { memMode = m; try { window.ChessApp.store.set('bs:hold:mode', m); } catch (e) { } };
  let memHeld = 0;
  const held = () => { try { return +window.ChessApp.store.get('bs:hold:held', 0) || 0; } catch (e) { return memHeld; } };
  const addHeld = () => { memHeld = held() + 1; try { window.ChessApp.store.set('bs:hold:held', memHeld); } catch (e) { } return memHeld; };

  /* ----- positions ----- */
  const VAL = { n: 3, b: 3, r: 5, q: 9 };
  const phaseOfFen = fen => fen.split(' ')[0].toLowerCase().split('').reduce((s, ch) => s + (VAL[ch] || 0), 0) <= cfg().endMaterial ? 'endgame' : 'middle';
  const BUILTIN = [   // last resort (from the shipped sample): a few real positions
    { fen: '7k/7p/p1n2pp1/2p1p3/2p4P/8/PP3PP1/3N2K1 w - - 0 37', solver: -1, ev: 2.87, phase: 'endgame' },
    { fen: 'r4k2/p4p1p/2p5/2p1q3/2P1P3/1PN4R/P4PK1/R7 w - - 0 27', solver: -1, ev: 2.23, phase: 'middle' },
    { fen: '8/3k4/p6K/1p2b1P1/8/1P5P/P7/8 b - - 0 50', solver: 1, ev: 1.58, phase: 'endgame' },
    { fen: 'r6k/5Q2/4p2p/1p1p4/8/6P1/6K1/8 b - - 0 32', solver: 1, ev: 4.46, phase: 'endgame' }];
  let data = null, fallbackBank = null;
  const okRec = x => x && typeof x.fen === 'string' && (x.solver === 1 || x.solver === -1) && isFinite(x.ev);
  const setData = a => { data = Array.isArray(a) ? a.filter(okRec) : null; fallbackBank = null; };
  const load = urls => { const u = urls.shift(); if (!u) return; try { fetch(u).then(r => r.ok ? r.json() : null).then(j => { const a = j && (Array.isArray(j) ? j : j.items); if (Array.isArray(a) && a.filter(okRec).length) setData(a); else load(urls); }).catch(() => load(urls)); } catch (e) { } };
  /* what you play: side and start eval for your side */
  const asMode = (rec, m) => ({ fen: rec.fen, side: m === 'convert' ? rec.solver : -rec.solver, startEv: m === 'convert' ? rec.ev : -rec.ev, phase: rec.phase || phaseOfFen(rec.fen) });
  /* a record for the mode and level: close to the level's start eval; the wanted phase first, then any phase; the window widens if nothing fits. null with no data. */
  const pickRec = (list, m, L, rnd) => {
    if (!list || !list.length) return null;
    const want = rnd() < midShare(L) ? 'middle' : 'endgame', tgt = startEv(m, L), rs = list.map(r => asMode(r, m));
    for (let w = cfg().window, i = 0; i <= cfg().wideTries; i++, w *= 2) {
      const near = rs.filter(r => Math.abs(r.startEv - tgt) <= w), ph = near.filter(r => r.phase === want);
      if (ph.length) return pick(ph, rnd); if (near.length) return pick(near, rnd);
    }
    return pick(rs.slice().sort((a, b) => Math.abs(a.startEv - tgt) - Math.abs(b.startEv - tgt)).slice(0, 5), rnd);   // nothing near at all: the closest few
  };
  /* no data file: play a puzzle's line out and check the result in the app at a fixed depth (Convert side = the puzzle's solver) */
  const fromPuzzle = (src, rnd) => {
    const Ch = C(); try {
      const pos = new Ch.Pos().setFen(src.f), solver = pos.side;
      for (const u of src.v || []) { const m = pos.fromUci(u); if (!m) return null; pos.make(m); }
      if (!pos.legal().length) return null;
      const a = Ch.analyze(pos, cfg().fallbackDepth, cfg().fallbackMs); if (!a || !a.length || Math.abs(a[0][1]) > 2900) return null;
      return { fen: pos.fen(), solver, ev: Math.round((pos.side === solver ? 1 : -1) * a[0][1]) / 100, phase: phaseOfFen(pos.fen()) };
    } catch (e) { return null; }
  };
  const bank = rnd => {
    if (data && data.length) return data;
    if (fallbackBank) return fallbackBank;
    const pool = BS.kit.pool(), out = [];
    for (let t = 0; t < cfg().fallbackTries * 3 && out.length < cfg().fallbackTries && pool.length; t++) { const r = fromPuzzle(pick(pool, rnd).p, rnd); if (r && Math.abs(r.ev) >= 0.8) out.push(r); }
    return out.length ? out : BUILTIN;   // not cached when it came from the pool: the next round tries other puzzles
  };
  const make = (L, rnd, seed) => {
    const m = mode(), rec = pickRec(bank(rnd), m, L, rnd) || pickRec(BUILTIN, m, L, rnd);
    return Object.assign({ level: L, seed, mode: m, elo: eloOf(L), moves: movesOf(L), rules: rulesOf(m, L) }, rec);
  };

  /* ----- scoring ----- */
  /* result of the runner -> ok. Hold: 'win' (held to the end) or 'draw' (rules.drawOk). Convert: 'win'. */
  const isOk = (result, rules) => result === 'win' || (result === 'draw' && !!rules.drawOk);
  /* your moves made, from the number of plies played and who moved first */
  const mySurvived = (plies, playerFirst) => playerFirst ? Math.ceil(plies / 2) : Math.floor(plies / 2);
  const scoreOf = (ok, survived, target) => ok ? 1 : Math.min(cfg().failCap, Math.max(0, target ? survived / target : 0));
  /* the ply (index in moves) to blame for a losing ply index: your own move at or before it; null if none */
  const culprit = (lp, playerFirst) => { if (lp == null) return null; const mine = i => (i % 2 === 0) === playerFirst; const j = mine(lp) ? lp : lp - 1; return j >= 0 ? j : null; };
  const goalText = it => it.mode === 'hold'
    ? 'Stay above <b>' + it.rules.failBelow.toFixed(1) + '</b> until the eval stops falling' + (it.rules.drawOk ? ', or reach a draw' : '') + '. You are ' + sideName(it.side) + ', about ' + it.startEv.toFixed(1) + '.'
    : 'Reach <b>+' + it.rules.winAbove.toFixed(1) + '</b> before your advantage stops growing, and never drop below <b>+' + it.rules.floor.toFixed(1) + '</b>. You are ' + sideName(it.side) + ', about +' + it.startEv.toFixed(1) + '.';
  /* best move at a position after the given uci moves: { fen, uci, san } or null */
  const bestAt = (fen, moves, j) => {
    try {
      const Ch = C(), p = new Ch.Pos().setFen(fen); for (let i = 0; i < j; i++) p.make(p.fromUci(moves[i]));
      const a = Ch.analyze(p, cfg().revealDepth, cfg().revealMs); if (!a || !a.length) return null;
      const legal = p.legal(); return { fen: p.fen(), uci: p.uci(a[0][0]), san: p.san(a[0][0], legal), played: moves[j] ? p.uci(p.fromUci(moves[j])) : null, playedSan: moves[j] ? p.san(p.fromUci(moves[j]), legal) : null };
    } catch (e) { return null; }
  };
  const sqIdx = s => 'abcdefgh'.indexOf(s[0]) + (8 - +s[1]) * 8;

  BS.holdLogic = { stopOf, eloOf, movesOf, startEv, midShare, rulesOf, setData, pickRec, asMode, isOk, mySurvived, scoreOf, culprit, goalText, make, phaseOfFen, BUILTIN, fromPuzzle, bestAt, held, addHeld, load: () => load(cfg().dataUrls.slice()) };
  load(cfg().dataUrls.slice());

  const hold = {
    id: 'hold', name: 'Hold & Convert', icon: '', skill: 'conversion', levels: 10, step: 100, systems: ['flexibility'],
    desc: 'Play a position out against the engine. Hold a worse position, or convert a winning one, before the moves run out.',
    rungLabel: L => (mode() === 'hold' ? 'Hold: ' : 'Convert: ') + movesOf(L) + ' moves vs level ' + L,
    make,
    mount(host, it, done) {
      let stop = null, over = false; const t0 = Date.now();
      const frame = () => {
        if (stop) { stop(); stop = null; }
        host.innerHTML = '<div class="row" style="gap:6px;margin-bottom:6px"><button class="' + (it.mode === 'hold' ? 'pri' : 'ib') + '" data-hm="hold">Hold</button><button class="' + (it.mode === 'convert' ? 'pri' : 'ib') + '" data-hm="convert">Convert</button></div>' +
          '<div class="small" style="margin-bottom:6px">' + goalText(it) + ' Engine about ' + it.elo + '. The eval is hidden until the end.</div><div class="hc-b"></div>';
        return host.querySelector('.hc-b');
      };
      host.onclick = e => { const b = e.target.closest('[data-hm]'); if (!b || b.dataset.hm === it.mode || over) return; setMode(b.dataset.hm); it = hold.make(it.level, BS.rng(it.seed), it.seed); run(); };
      const end = r => {
        if (over) return; over = true; const ok = isOk(r.result, it.rules), playerFirst = (it.fen.split(' ')[1] === 'w' ? 1 : -1) === it.side;
        const survived = Math.min(it.moves, mySurvived(r.evals.length, playerFirst)), score = scoreOf(ok, survived, it.moves), drawn = !ok && it.mode === 'convert' && (r.result === 'draw' || r.result === 'fail' && r.evals.length && r.evals[r.evals.length - 1] >= it.rules.floor), j = ok || drawn ? null : culprit(r.losingPly, playerFirst);
        const best = j == null ? null : bestAt(it.fen, r.moves, j), lm = j == null ? null : mySurvived(j + 1, playerFirst);
        const words = { win: it.mode === 'hold' ? 'You held.' : 'You converted.', draw: it.rules.drawOk ? 'Draw. That counts.' : 'Draw. That is not a win.', fail: it.mode === 'hold' ? 'The eval fell below the hold line.' : 'The eval fell below the floor.', limit: 'Your advantage stopped growing.' }[r.result] || 'Done.'; const msg = drawn ? 'Draw. That is not a win.' : words;
        const n = ok && it.mode === 'hold' ? addHeld() : held(), box = host.querySelector('.hc-b');
        box.innerHTML = '<div style="font-size:16px;margin:4px 0"><b>' + esc(msg) + '</b> ' + survived + ' of ' + it.moves + ' moves.</div><div class="small mute">Eval for you after each ply:</div>' + BS.kit.playout.evalGraph(r.evals, { markPly: ok || drawn ? null : r.losingPly }) + '<div class="hc-v" style="margin-top:8px"></div>';
        if (best) {
          const mark = {}; if (best.played) { mark[sqIdx(best.played.slice(0, 2))] = cfg().badColor; mark[sqIdx(best.played.slice(2, 4))] = cfg().badColor; } mark[sqIdx(best.uci.slice(0, 2))] = cfg().flashColor; mark[sqIdx(best.uci.slice(2, 4))] = cfg().flashColor;
          view(box.querySelector('.hc-v'), cellsFromFen(best.fen), 'Move ' + lm + ' lost it' + (best.playedSan ? ' (you played <b>' + esc(best.playedSan) + '</b>, orange)' : '') + '. The engine prefers <b>' + esc(best.san) + '</b> (green).', { mark, flip: it.side < 0 });
        }
        done({ ok, ms: Date.now() - t0, score, knobs: { mode: it.mode, losingMove: lm, moves: it.moves, elo: it.elo, phase: it.phase, startEv: it.startEv },
          note: (ok ? 'Held or converted' : 'Lost it') + ' after ' + survived + ' / ' + it.moves + ' moves. Positions held: ' + n + (n ? ' ' + '◆'.repeat(Math.min(n, cfg().heldIcons)) : '') + '.' });
      };
      const run = () => { over = false; stop = BS.kit.playout.start(frame(), { fen: it.fen, side: it.side, elo: it.elo, rules: Object.assign({}, it.rules, { stop: ev => stopOf(ev, it.mode) }), onEnd: end }); };
      run();
      return () => { host.onclick = null; if (stop) stop(); stop = null; over = true; };
    }
  };
  BS.register(hold);
})();
