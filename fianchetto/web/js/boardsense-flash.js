// Board Sense game: Flash & Rebuild. A real position flashes up, then you rebuild it from memory.
// Shared helpers come from boardsense-kit.js (grid, rebuildBoard, compareView, nearMiss); the rating, repeats and B1 level from boardsense.js.
// Numbers are in BoardSense.config.flash. Pure helpers: BS.flash.reduce / scatter / knobs / grade. Self-check: tools/flash-test.js
(function () {
  const BS = window.BoardSense; if (!BS || !BS.kit) return;
  const { cellsFromFen, shuffle, pool, START_FEN, fit, grid, BLANK, esc, mem: M } = BS.kit;
  BS.addConfig('flash', {
    /* ease-in: most of each piece type that may stay, per side, by level (kings always stay). 99 = no limit */
    ease: [
      { p: 8, n: 0, b: 0, r: 0, q: 0 }, { p: 8, n: 0, b: 0, r: 0, q: 0 },     // L1-2 kings and pawns
      { p: 8, n: 0, b: 0, r: 0, q: 1 },                                        // L3 + one queen
      { p: 8, n: 0, b: 0, r: 1, q: 1 },                                        // L4 + one rook
      { p: 8, n: 0, b: 1, r: 1, q: 1 },                                        // L5 + one bishop
      { p: 8, n: 1, b: 1, r: 1, q: 1 },                                        // L6 + one knight
      { p: 8, n: 2, b: 2, r: 2, q: 2 },                                        // L7 two of each
      { p: 99, n: 99, b: 99, r: 99, q: 99 }, { p: 99, n: 99, b: 99, r: 99, q: 99 }, { p: 99, n: 99, b: 99, r: 99, q: 99 }   // L8-10 full positions
    ],
    levels: {
      viewMs: [10000, 9100, 8200, 7300, 6400, 5400, 4500, 3600, 2800, 2000],   // how long the position stays up
      pieces: [10, 12, 14, 16, 18, 20, 22, 24, 26, 28]                         // most pieces shown (fewer if the real position has fewer)
    },
    slip: { freeUpTo: 10, per: 12 },     // on bigger positions one slip per 12 pieces still counts as right (positions of 10 or fewer: none)
    parMsPerPiece: 2500,                  // par time per piece for the rating
    tries: 12,                            // real positions looked at to find one near the wanted size
    scatterTries: 500,                    // attempts to scatter without breaking the rules
    testViewMs: 5000,                     // Test (20): view time for every position
    testUrl: '/web/data/flash-test.json', testKey: 'flash-tests', modeKey: 'bs:flash:mode',
    pawnsKey: 'bs:flash:pawns',         // Pawns only: show just the pawns and kings of the position (saved on/off)
    rebuildKey: 'bs:flash:rebuild', rebuildDefault: 'guided'   // Guided = tray with only the shown kinds and counts; Hard = empty board, full palette
  });
  const CF = () => BS.config.flash, TYPE = { 1: 'p', 2: 'n', 3: 'b', 4: 'r', 5: 'q' };
  const lv = L => Math.max(1, Math.min(10, Math.round(L) || 1));
  const store = (k, d) => { try { return window.ChessApp.store.get(k, d); } catch (e) { return d; } };
  const save = (k, v) => { try { window.ChessApp.store.set(k, v); } catch (e) { } };
  /* rebuild mode: 'guided' | 'hard'. With an argument it only cleans the value; without, it reads the saved setting */
  const rebuildMode = m => { if (m === undefined) m = store(CF().rebuildKey, CF().rebuildDefault); return m === 'hard' ? 'hard' : 'guided'; };
  const knobs = (L, rb) => ({ viewMs: CF().levels.viewMs[lv(L) - 1], pieces: CF().levels.pieces[lv(L) - 1], rebuild: rebuildMode(rb) });

  /* Guided tray (pure). tray(cells) -> [{ piece, count }] for the kinds in the position, in palette order */
  const ORDER = [6, 5, 4, 3, 2, 1, -6, -5, -4, -3, -2, -1];
  const tray = cells => ORDER.map(p => ({ piece: p, count: cells.filter(c => c === p).length })).filter(x => x.count > 0);
  const trayState = cells => { const counts = {}; tray(cells).forEach(x => { counts[x.piece] = x.count; }); return { counts, placed: new Array(64).fill(0) }; };
  /* place piece on sq: refused if that kind is not in the tray or is at 0. A piece already on sq goes back to the tray */
  const place = (st, sq, piece) => {
    if (!(st.counts[piece] > 0) || sq < 0 || sq > 63) return false;
    if (st.placed[sq]) st.counts[st.placed[sq]]++;
    st.placed[sq] = piece; st.counts[piece]--; return true;
  };
  /* clear sq: the piece goes back to the tray and is returned (0 if the square was empty) */
  const clear = (st, sq) => { const p = st.placed[sq]; if (!p) return 0; st.placed[sq] = 0; st.counts[p]++; return p; };
  /* counted rebuild board. Same screen as M.rebuildBoard (kit palette markup) with a count badge on each kind; kinds at 0 are greyed and disabled. onDone(placed) on Check */
  const guidedBoard = (host, truth, o) => {
    const st = trayState(truth), kinds = ORDER.filter(p => p in st.counts); let sel = null, over = false;
    const draw = () => {
      host.innerHTML = '<div style="margin:6px 0">' + (o.msg || '') + '</div><div class="bs-fb bsm-rb">' + grid(st.placed) + '</div><div class="fl-tray" style="margin-top:8px">' + M.palette('data-p', sel, 'Erase', kinds) + '</div><button class="pri" data-c="1" style="margin-top:8px">Check</button>';
      fit(host.querySelector('.bsm-rb'));
      host.querySelectorAll('.fl-tray [data-p]').forEach(b => {
        const p = +b.dataset.p; if (!p) return; const n = st.counts[p]; b.style.position = 'relative';
        b.insertAdjacentHTML('beforeend', '<span class="fl-cnt" style="position:absolute;right:1px;bottom:1px;min-width:16px;padding:0 3px;border-radius:8px;background:#222;color:#fff;font-size:12px;line-height:16px;text-align:center">' + n + '</span>');
        if (n <= 0) { b.disabled = true; b.style.opacity = '.35'; }
      });
    };
    host.onclick = e => {
      if (over) return; const b = e.target.closest('[data-p]'), s = e.target.closest('.bsm-rb .chs[data-s]');
      if (b) { if (b.disabled) return; sel = +b.dataset.p; draw(); }
      else if (s && sel != null) { const i = +s.dataset.s; if (sel === 0 || st.placed[i] === sel) clear(st, i); else place(st, i, sel); draw(); }
      else if (e.target.closest('[data-c]')) { over = true; host.onclick = null; o.onDone(st.placed.slice()); }
    };
    draw();
    return () => { over = true; host.onclick = null; };
  };

  /* keep only the allowed piece types and counts (per side); both kings always stay. rnd (optional) picks which ones stay, else the first by square */
  const reduce = (cells, allowed, rnd) => {
    const out = new Array(64).fill(0), by = {};
    cells.forEach((p, i) => { if (!p) return; if (Math.abs(p) === 6) out[i] = p; else (by[p] = by[p] || []).push(i); });
    Object.keys(by).forEach(k => { const p = +k, lim = allowed[TYPE[Math.abs(p)]]; (rnd ? shuffle(by[k].slice(), rnd) : by[k]).slice(0, lim == null ? 0 : lim).forEach(i => { out[i] = p; }); });
    return out;
  };
  /* Pawns only: kings and pawns of a position, nothing else */
  const pawnsOnly = cells => reduce(cells, { p: 99 });
  /* drop random non-king pieces until at most max remain */
  const trim = (cells, max, rnd) => {
    const out = cells.slice(), idx = []; out.forEach((p, i) => { if (p && Math.abs(p) !== 6) idx.push(i); });
    let over = out.filter(Boolean).length - max; if (over > 0) shuffle(idx, rnd).slice(0, over).forEach(i => { out[i] = 0; });
    return out;
  };
  /* the same pieces on random squares (control for "did you learn the pattern or just the squares"). stm = side to move (1 white, -1 black) */
  const scatter = (cells, rnd, stm) => {
    stm = stm || 1; const ps = cells.filter(Boolean), kings = ps.filter(p => Math.abs(p) === 6), rest = ps.filter(p => Math.abs(p) !== 6), pawns = rest.filter(p => Math.abs(p) === 1), others = rest.filter(p => Math.abs(p) !== 1);
    const rk = i => 8 - (i >> 3), fl = i => i & 7, near = (a, b) => Math.max(Math.abs(fl(a) - fl(b)), Math.abs(rk(a) - rk(b))) <= 1;
    let out = null;
    for (let t = 0; t < CF().scatterTries; t++) {
      const c = new Array(64).fill(0), free = shuffle([...Array(64).keys()], rnd); const take = ok => { const j = free.findIndex(ok); return j < 0 ? -1 : free.splice(j, 1)[0]; };
      let kPos = [];
      kings.forEach(k => { const i = take(s => kPos.every(q => !near(q, s))); c[i] = k; kPos.push(i); });
      pawns.forEach(p => { c[take(s => rk(s) > 1 && rk(s) < 8)] = p; });
      others.forEach(p => { c[take(() => true)] = p; });
      out = c; if (!M.inCheck(c, -stm)) return c;
    }
    return out;
  };
  /* score a rebuilt board: right / total pieces, extras count against you, a few slips allowed on big positions */
  const grade = (tru, placed) => {
    const c = M.compareCells(tru, placed), extra = c.extra.length, errs = c.total - c.right + extra, k = CF().slip, allow = c.total <= k.freeUpTo ? 0 : Math.floor(c.total / k.per);
    return { right: c.right, total: c.total, extra, errs, allow, ok: errs <= allow, score: c.total ? Math.max(0, c.right - extra) / c.total : 1 };
  };

  /* real positions: the Lichess subset when it loads, else the kit's built-in pool */
  let bank = null;
  try { fetch(CF().testUrl.replace('flash-test', 'puzzles')).then(r => r.ok ? r.json() : null).then(j => { if (j && Array.isArray(j.puzzles) && j.puzzles.length) bank = j.puzzles; }).catch(() => { }); } catch (e) { }
  const fens = () => { const a = bank || pool().map(x => x.p); return a.length ? a.map(p => p.f) : [START_FEN()]; };

  const game = {
    id: 'flash', name: 'Flash & Rebuild', icon: '', skill: 'memory', levels: 10, step: 100, systems: ['image'],
    knobs: { viewMs: 'how long the position stays up (ms)', pieces: 'pieces on the board', mode: 'real, scatter or test', pawns: 'pawns only: just the pawns and kings of the position', rebuild: 'guided (tray shows the shown pieces and counts) or hard (empty board, full palette)' },
    desc: 'A position flashes up, then disappears. Put the pieces back. Starts with kings and pawns; the other pieces join in as you improve.',
    par: L => knobs(L).pieces * CF().parMsPerPiece,
    custom: { needs: ['fen'], make: (pos, c) => { const cells = cellsFromFen(pos.fen); return Object.assign({}, c.base, { cells, n: cells.filter(Boolean).length, stm: pos.fen.split(' ')[1] === 'b' ? -1 : 1 }); } },   // B15: your own position, shown whole; the look time stays the level's
    make(L, rnd, seed) {
      const kb = knobs(L), want = CF().ease[lv(L) - 1], src = fens(); let best = null, bestGap = 1e9, bestFen = null;
      for (let t = 0; t < CF().tries; t++) {
        const f = src[Math.floor(rnd() * src.length)], c = reduce(cellsFromFen(f), want, rnd), gap = Math.abs(Math.min(c.filter(Boolean).length, kb.pieces) - kb.pieces);
        if (gap < bestGap) { bestGap = gap; best = c; bestFen = f; }
      }
      const cells = trim(best, kb.pieces, rnd);
      return { cells, n: cells.filter(Boolean).length, viewMs: kb.viewMs, seed: seed || 0, stm: (bestFen.split(' ')[1] || 'w') === 'b' ? -1 : 1 };
    },
    mount(host, it, done) {
      let alive = true, timer = null, tick = null, stops = [], pawns = !!store(CF().pawnsKey, false), mode = store(CF().modeKey, 'real') === 'scatter' ? 'scatter' : 'real', testing = false, rb = rebuildMode();
      host.innerHTML = '<div class="fl-bar"></div><div class="fl-stage"></div><div class="fl-rev"></div><div class="fl-nm"></div>';
      const bar = host.querySelector('.fl-bar'), stage = host.querySelector('.fl-stage'), rev = host.querySelector('.fl-rev'), nm = host.querySelector('.fl-nm');
      const halt = () => { clearTimeout(timer); clearInterval(tick); stops.forEach(f => { try { f(); } catch (e) { } }); stops = []; stage.onclick = null; };
      const clear = () => { rev.innerHTML = ''; nm.innerHTML = ''; };
      /* one flash -> rebuild -> reveal cycle. cells = the true board shown; cb(grade, placed, t0) when the player checks */
      const cycle = (cells, viewMs, label, cb, rbm) => {
        clear(); const shown = cells, t1 = Date.now();
        stage.innerHTML = '<div class="small mute" style="margin-bottom:6px">' + label + ' <b>' + shown.filter(Boolean).length + '</b> pieces.</div><div class="bs-fb">' + grid(shown) + '</div><div style="height:6px;background:var(--line,#444);border-radius:3px;margin:8px 0;max-width:420px"><div class="fl-barfill" style="height:100%;width:100%;background:var(--acc,#6a6);border-radius:3px"></div></div><button class="pri" data-f="go">I\'m ready</button>';
        fit(stage.querySelector('.bs-fb')); const fill = stage.querySelector('.fl-barfill');
        tick = setInterval(() => { fill.style.width = Math.max(0, 100 - 100 * (Date.now() - t1) / viewMs) + '%'; }, 100);
        const build = () => {
          if (!alive) return; halt(); const t0 = Date.now();
          const fin = placed => { stops = []; cb(grade(shown, placed), placed, t0); };
          stops.push(rbm === 'hard' ? M.rebuildBoard(stage, { start: BLANK(), msg: 'Pick a piece, then tap a square. Tap it again to clear it.', onDone: fin })
            : guidedBoard(stage, shown, { msg: 'Pick a piece from the tray, then tap a square. Tap it again to clear it. The number is how many are left.', onDone: fin }));
        };
        timer = setTimeout(build, viewMs);
        stage.onclick = e => { if (e.target.closest('[data-f="go"]')) build(); };
      };
      const reveal = (cells, placed, g, onNext) => {
        stage.innerHTML = ''; stops.push(M.compareView(rev, cells, placed).stop);
        stops.push(M.nearMiss(nm, { right: g.right, total: g.total, onNext }));
      };
      const round = () => {
        const real = mode === 'real', base = pawns ? pawnsOnly(it.cells) : it.cells, cells = real ? base : scatter(base, BS.rng((it.seed || 1) ^ 0x5bd1e995), it.stm);
        bar.innerHTML = '<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:6px"><span class="small mute">Positions:</span><button class="ib" data-m="real"' + (real ? ' style="outline:2px solid #38f"' : '') + '>Real</button><button class="ib" data-m="scatter"' + (!real ? ' style="outline:2px solid #38f"' : '') + ' title="The same pieces on random squares. A control: does knowing real chess help you remember?">Scatter</button><span class="small mute" style="margin-left:10px">Rebuild:</span><button class="ib" data-r="guided"' + (rb === 'guided' ? ' style="outline:2px solid #38f"' : '') + ' title="The tray shows only the pieces that were there, with counts.">Guided</button><button class="ib" data-r="hard"' + (rb === 'hard' ? ' style="outline:2px solid #38f"' : '') + ' title="Empty board, every piece type, no counts.">Hard</button><button class="ib" data-pw="1"' + (pawns ? ' style="outline:2px solid #38f"' : '') + ' title="Only the pawns and kings of the position.">Pawns only</button><button class="ib" data-m="test" style="margin-left:auto">Test (20)</button><span class="small mute fl-msg"></span></div>';
        cycle(cells, BS.kit.lookMs('flash', it.viewMs), real ? 'Remember it.' : 'Remember it (scattered).', (g, placed, t0) => {
          bar.innerHTML = '';
          const next = done({ ok: g.ok, score: g.score, ms: Date.now() - t0, ownNext: true, knobs: { viewMs: it.viewMs, pieces: cells.filter(Boolean).length, mode, rebuild: rb, pawns }, note: g.errs ? g.right + ' of ' + g.total + ' right.' : 'Perfect.' });
          reveal(cells, placed, g, next);
        }, rb);
      };
      /* Test (20): the fixed set at a fixed time, one result at the end; does not touch the rating or B1 */
      const runTest = items => {
        testing = true; let i = 0, right = 0, total = 0; const k = CF();
        const finish = () => {
          halt(); clear(); testing = false; const res = { date: new Date().toISOString(), right, total, n: items.length, viewMs: k.testViewMs, rebuild: 'guided' }, all = store(k.testKey, []); all.push(res); save(k.testKey, all);
          stage.innerHTML = '<div class="card" style="padding:12px"><b>Test done: ' + right + ' / ' + total + ' pieces</b><div class="small mute">' + items.length + ' positions at ' + (k.testViewMs / 1000) + ' s. Saved' + (all.length > 1 ? '. Last: ' + all[all.length - 2].right + ' / ' + all[all.length - 2].total : '') + '.</div><button class="pri" data-f="back" style="margin-top:8px">Back to rounds</button></div>';
          stage.onclick = e => { if (e.target.closest('[data-f="back"]')) { stage.onclick = null; round(); } };
        };
        const step = () => {
          if (!alive) return; if (i >= items.length) return finish();
          const cells = cellsFromFen(items[i].fen);
          bar.innerHTML = '<div class="row" style="gap:8px;align-items:center;margin-bottom:6px"><b>Test ' + (i + 1) + ' / ' + items.length + '</b><span class="small mute">' + right + ' / ' + total + ' so far</span><button class="ib" data-m="stop" style="margin-left:auto">Stop test</button></div>';
          cycle(cells, k.testViewMs, 'Remember it.', (g, placed) => { right += g.right; total += g.total; i++; reveal(cells, placed, g, () => { halt(); step(); }); }, 'guided');
        };
        step();
      };
      bar.onclick = e => {
        if (e.target.closest('[data-pw]') && alive) { pawns = !pawns; save(CF().pawnsKey, pawns); halt(); round(); return; }
        const r = e.target.closest('[data-r]');
        if (r && alive) { const v = rebuildMode(r.dataset.r); if (v === rb) return; rb = v; save(CF().rebuildKey, v); halt(); round(); return; }
        const b = e.target.closest('[data-m]'); if (!b || !alive) return; const m = b.dataset.m;
        if (m === 'real' || m === 'scatter') { if (m === mode) return; mode = m; save(CF().modeKey, m); halt(); round(); }
        else if (m === 'stop') { halt(); clear(); testing = false; round(); }
        else if (m === 'test') {
          const msg = bar.querySelector('.fl-msg'); msg.textContent = 'Loading...';
          fetch(CF().testUrl).then(r => r.ok ? r.json() : null).then(j => { if (!alive) return; if (j && j.items && j.items.length) { halt(); runTest(j.items); } else msg.textContent = 'Test set not available.'; }).catch(() => { if (alive) msg.textContent = 'Test set not available (needs the app server).'; });
        }
      };
      round();
      return () => { alive = false; halt(); bar.onclick = null; };
    }
  };

  BS.flash = { pawnsOnly, reduce, trim, scatter, knobs, grade, tray, trayState, place, clear, rebuildMode, game: BS.register(game) };
})();
