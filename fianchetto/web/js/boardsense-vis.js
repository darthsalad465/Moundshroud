// Board Sense game: Visualization Ladder. Shared helpers come from boardsense-kit.js; the rating, repeats and daily card from boardsense.js; every tunable number from BoardSense.config.vis.
// A line from a real game: the board stays frozen at the start, the moves are text. Then a rebuild (put back the pieces on the squares that changed) or 3 questions about the final position.
// The ladder: 3 perfect rounds in a row = one more ply, 2 misses in a row = one less. The player sees the rung, not accuracy.
(function () {
  const BS = window.BoardSense; if (!BS || !BS.kit) return;
  const { esc, NAME, sqName, cellsFromFen, fit, grid, sideName, pick, BLANK } = BS.kit;
  BS.addConfig('vis', { hideMs: 6000, nextGap: 50, nextOpts: 4, engineMs: 500, engineWaitMs: 1500, boardsMax: 3, boardContrast: [1, 1.3, 0.8] });                          // hidden-board knob: the board shows this long, then goes blank (question rounds only)
  const cfg = () => BS.config.vis;
  const mem = {};
  const store = (k, d) => { try { return window.ChessApp.store.get('bs:vis:' + k, d); } catch (e) { return mem[k] || d; } };
  const put = (k, v) => { mem[k] = v; try { window.ChessApp.store.set('bs:vis:' + k, v); } catch (e) { } };

  /* ----- the ladder ----- */
  const ladder = () => { const s = store('ladder', null), c = cfg(); return s && s.plies ? { plies: Math.max(c.pliesMin, Math.min(c.pliesMax, s.plies)), up: s.up || 0, miss: s.miss || 0 } : { plies: c.startPlies, up: 0, miss: 0 }; };
  const step = (s, perfect) => {
    const c = cfg(), n = { plies: s.plies, up: 0, miss: 0 };
    if (perfect) { n.up = s.up + 1; if (n.up >= c.climbAfter) { n.plies = Math.min(c.pliesMax, s.plies + 1); n.up = 0; } }
    else { n.miss = s.miss + 1; if (n.miss >= c.dropAfter) { n.plies = Math.max(c.pliesMin, s.plies - 1); n.miss = 0; } }
    return n;
  };
  const boards = () => Math.max(1, Math.min(cfg().boardsMax, +store('boards', 1) || 1));   // boards at once (next-move mode)
  const hideMs = kind => ((kind === 'questions' || kind === 'next') && store('hide', false) ? cfg().hideMs : 0);
  const rung = plies => plies - cfg().pliesMin + 1;

  /* ----- answers, from the rules (row 0 is rank 8, so white pawns move toward row 0) ----- */
  const { attacks, realLine: kitLine, randomLine, movesText, compareCells, PIECES, palette: kitPalette, rebuildBoard, compareView, nearMiss } = BS.kit.mem;
  const countAtt = (cells, sq, side) => cells.reduce((n, p, i) => n + (p && Math.sign(p) === side && attacks(cells, i, sq) ? 1 : 0), 0);
  const openFile = (cells, f) => cells.every((p, i) => (i & 7) !== f || Math.abs(p) !== 1);

  /* ----- a line to follow ----- */
  const realLine = (plies, rnd) => kitLine(plies, rnd, { startMin: cfg().startMin });

  /* ----- questions about the final position ----- */
  const rnd2 = (rnd, n) => Math.floor(rnd() * n);
  const genQs = (end, changed, rnd) => {
    const out = [], sqs = changed.length ? changed : end.map((p, i) => i);
    /* piece on a square a move touched, so the answer has to be followed through the moves */
    const s = pick(sqs, rnd), p = end[s];
    out.push({ t: 'piece', sq: s, text: 'After all the moves above, what is on <b>' + sqName(s) + '</b>?', opts: PIECES.concat(0).map(String), ans: String(p), why: sqName(s) + ' holds ' + (p ? (p > 0 ? 'a white ' : 'a black ') + NAME[Math.abs(p)] : 'nothing') + '.' });
    /* open file: no pawns of either colour; ask about an open one half the time */
    const want = rnd() < 0.5, files = [0, 1, 2, 3, 4, 5, 6, 7], cand = files.filter(f => openFile(end, f) === want), f = pick(cand.length ? cand : files, rnd), open = openFile(end, f);
    out.push({ t: 'file', file: f, text: 'Is the <b>' + 'abcdefgh'[f] + '-file</b> open after those moves? (Open means no pawns on it, white or black.)', opts: ['yes', 'no'], ans: open ? 'yes' : 'no', why: 'The ' + 'abcdefgh'[f] + '-file is ' + (open ? 'open.' : 'closed, it has a pawn.') });
    /* attackers of a square: mostly a square something does attack */
    const side = rnd() < 0.5 ? 1 : -1, hot = end.map((q, i) => i).filter(i => countAtt(end, i, side) > 0), a = hot.length && rnd() < 0.8 ? pick(hot, rnd) : rnd2(rnd, 64), n = countAtt(end, a, side);
    out.push({ t: 'attack', sq: a, side, text: 'How many <b>' + (side > 0 ? 'white' : 'black') + '</b> pieces attack <b>' + sqName(a) + '</b>? Count every ' + (side > 0 ? 'white' : 'black') + ' piece that could capture on ' + sqName(a) + ' right now. Pinned pieces count. A piece standing behind another piece does not.', opts: ['0', '1', '2', '3', '4'], lab: { 4: '4 or more' }, ans: String(Math.min(4, n)), why: sqName(a) + ' is attacked by ' + n + ' ' + (side > 0 ? 'white' : 'black') + ' piece' + (n === 1 ? '' : 's') + '.' });
    return out;
  };

  /* ----- rebuild: the squares that changed are blank, place what stands there at the end ----- */
  const rebuildResult = (it, placed) => {
    const r = compareCells(cellsFromFen(it.endFen), placed, it.changed), hit = r.right, total = r.total, extra = r.wrong.length + r.extra.length + Object.keys(placed).filter(k => placed[k] && !it.changed.includes(+k)).length;
    return { hit, extra, total, perfect: hit === total && !extra, score: Math.max(0, (hit - extra) / total) };
  };

  /* ----- next best move: the position after the line, the engine's best move among a few legal ones (cached per position; built-in engine, no server needed) ----- */
  const cache = {};
  const eng = {};   // positions whose lines came from an engine (EngineHub): kept, never replaced by the depth-2 ones
  const pickOpts = (h, rnd) => {   // h = [[san, cp]] best first
    const c = cfg(), weak = h.slice(1).filter(x => x[1] <= h[0][1] - c.nextGap), pool = (weak.length >= 1 ? weak : h.slice(1)).map(x => x[0]);
    for (let k = pool.length - 1; k > 0; k--) { const j = rnd2(rnd, k + 1); [pool[k], pool[j]] = [pool[j], pool[k]]; }
    const opts = [h[0][0]].concat(pool.slice(0, c.nextOpts - 1)); for (let k = opts.length - 1; k > 0; k--) { const j = rnd2(rnd, k + 1); [opts[k], opts[j]] = [opts[j], opts[k]]; }
    return { opts, ans: h[0][0] };
  };
  const nextQ = (endFen, rnd) => {
    const C = window.Chess; let h = cache[endFen];
    if (!h) { const pos = new C.Pos().setFen(endFen), a = C.analyze(pos, 2, 1500); if (!a || a.length < 2) return null; h = cache[endFen] = a.map(x => [pos.san(x[0]), x[1]]); }
    return pickOpts(h, rnd);
  };
  /* engine lines for a position, best first, as [[san, cp]]; null when there is no engine, it fails or it is slow (then the depth-2 choices stay). Cached per position. */
  const engineLines = fen => {
    if (eng[fen]) return Promise.resolve(eng[fen]);
    const H = window.EngineHub, C = window.Chess; if (!H || !H.search || !H.ready) return Promise.resolve(null);
    return new Promise(res => {
      let s = null; const t = setTimeout(() => { if (s && s.stop) try { s.stop(); } catch (e) { } res(null); }, cfg().engineWaitMs);
      H.ready().then(() => { s = H.search(fen, { multipv: cfg().nextOpts + 4, ms: cfg().engineMs }); return s.promise; }).then(r => {
        clearTimeout(t); const pos = new C.Pos().setFen(fen), L = pos.legal(), h = ((r && r.lines) || []).map(l => { const m = pos.fromUci(l.uci, L); return m ? [pos.san(m), l.cp != null ? l.cp : (l.mate != null ? Math.sign(l.mate) * 30000 : 0)] : null; }).filter(Boolean);
        res(h.length >= 2 ? (eng[fen] = cache[fen] = h) : null);
      }).catch(() => { clearTimeout(t); res(null); });
    });
  };
  const nextResult = oks => { const right = oks.filter(Boolean).length, total = oks.length; return { right, total, perfect: right === total, score: right / total }; };
  const nextBoard = (plies, rnd) => { for (let t = 0; t < 6; t++) { const line = realLine(plies, rnd) || randomLine(plies, rnd), q = nextQ(line.endFen, rnd), parts = line.fen.split(' '); if (q) return Object.assign(line, q, { side0: parts[1] === 'b' ? -1 : 1, num0: +parts[5] || 1 }); } return null; };

  /* ----- the game ----- */
  const vis = {
    id: 'vis', name: 'Visualization Ladder', icon: '', skill: 'visualization', levels: 10, step: 100, ownLadder: true,
    desc: 'A line from a real game as text, the board frozen. Rebuild the pieces that moved, or answer 3 questions. Each level adds one more move to remember.',
    custom: { needs: ['fen', 'line'], make: (pos, c) => { const line = BS.kit.custom.lineOf(pos, ladder().plies); return line ? vis.make(c.level, c.rnd, c.seed, line) : null; } },   // B15: your own position, the engine's best line as the moves to hold
    make(L, rnd, seed, only) {
      const plies = ladder().plies, mode = store('mode', 'mixed'), line = only || realLine(plies, rnd) || randomLine(plies, rnd);
      const st = cellsFromFen(line.fen), end = cellsFromFen(line.endFen), changed = end.map((p, i) => i).filter(i => st[i] !== end[i]);
      if (mode === 'next' && !only) { const nx = []; for (let k = 0; k < boards(); k++) { const b = nextBoard(plies, rnd); if (b) nx.push(b); } if (nx.length) return Object.assign(nx[0], { level: L, seed, plies: nx[0].sans.length, mode: 'next', nx }); }
      const kind = mode === 'mixed' ? (rnd() < cfg().rebuildShare ? 'rebuild' : 'questions') : mode;
      const parts = line.fen.split(' ');
      return Object.assign(line, { level: L, seed, plies: line.sans.length, side0: parts[1] === 'b' ? -1 : 1, num0: +parts[5] || 1, changed, mode: kind === 'rebuild' && changed.some(i => end[i]) ? 'rebuild' : 'questions', qs: genQs(end, changed, rnd) });
    },
    mount(host, it, done) {
      let alive = true, over = false, i = 0, right = 0, t0 = Date.now(), stops = [], hideT = null; const got = [], c = cfg();
      const head = s => '<b>Level ' + rung(s.plies) + ':</b> ' + s.plies + ' moves to hold in your head &middot; <span title="perfect rounds in a row">' + '●'.repeat(s.up) + '○'.repeat(Math.max(0, c.climbAfter - s.up)) + '</span>';
      const MODES = { mixed: 'Mixed', questions: '3 questions', rebuild: 'Rebuild', next: 'Next best move' };
      const frame = () => {
        host.innerHTML = '<div class="row" style="gap:8px;align-items:center;margin-bottom:6px"><span class="small vz-h" style="flex:1"></span><select data-md="1">' + Object.keys(MODES).map(m => '<option value="' + m + '"' + (m === store('mode', 'mixed') ? ' selected' : '') + '>' + MODES[m] + '</option>').join('') + '</select><select data-hd="1" aria-label="Board">' + [[0, 'Board stays'], [1, 'Board hides']].map(o => '<option value="' + o[0] + '"' + (!!o[0] === !!store('hide', false) ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></div>' +
          '<div class="small" style="margin-bottom:6px">' + (it.real ? 'From ' + esc(it.src) + (it.who ? ' (' + esc(it.who) + ')' : '') + '. ' : '') + sideName(it.side0) + ' to move. The board stays as it is. Play the moves in your head:</div>' +
          '<div class="card" style="margin:0 0 8px;padding:10px;max-width:460px"><div style="font-size:17px;line-height:1.5">' + esc(movesText(it.sans, it.side0, it.num0)) + '</div></div>' +
          '<div class="bs-fb vz-b">' + grid(cellsFromFen(it.fen)) + '</div><div class="vz-q" style="margin-top:10px"></div>';
        fit(host.querySelector('.vz-b')); host.querySelector('.vz-h').innerHTML = head(ladder());
        const hm = hideMs(it.mode); if (hm) hideT = setTimeout(() => { const b = host.querySelector('.vz-b'); if (!alive || !b) return; b.style.transition = 'opacity .25s ease-out'; b.style.opacity = 0; hideT = setTimeout(() => { b.innerHTML = grid(BLANK()); fit(b); b.style.opacity = 1; }, 250); }, hm);
      };
      const area = () => host.querySelector('.vz-q');
      const askQ = () => {
        const q = it.qs[i];
        area().innerHTML = '<div class="small mute">Question ' + (i + 1) + ' of ' + it.qs.length + '</div><div style="margin:6px 0 8px;font-size:16px">' + q.text + '</div>' +
          (q.t === 'piece' ? kitPalette('data-a', null, 'Empty square') : '<div class="row" style="gap:6px;flex-wrap:wrap">' + q.opts.map(o => '<button class="ib" data-a="' + o + '" style="min-width:64px">' + (q.lab && q.lab[o] || o) + '</button>').join('') + '</div>');
      };
      const drawRebuild = () => {
        const cells = cellsFromFen(it.fen); it.changed.forEach(q => { cells[q] = 0; });
        stops.push(rebuildBoard(area(), { start: cells, only: it.changed, msg: 'Put the pieces back where they stand after the moves. Only the empty-looking squares can change. Pick a piece, then tap a square. Tap it again (or use Erase) to clear it.', onDone: endRebuild }));
      };
      const finish = (perfect, score, ownNext) => {
        over = true; const before = ladder(), after = step(before, perfect); put('ladder', after);
        host.querySelector('.vz-h').innerHTML = head(after); host.querySelector('select').disabled = true;
        const note = after.plies !== before.plies ? 'Level ' + rung(before.plies) + ' to level ' + rung(after.plies) + ' (' + after.plies + ' moves to remember).' : 'Level ' + rung(after.plies) + ' (' + after.plies + ' moves to remember).';
        return done({ ok: perfect, ms: Date.now() - t0, score, note, ownNext, knobs: { plies: it.plies, mode: it.mode, boards: it.nx ? it.nx.length : 1, hidden: hideMs(it.mode) > 0, rung: rung(before.plies) } });
      };
      const endQs = () => {
        const mark = {}; got.forEach(g => { if (g.q.sq != null) mark[g.q.sq] = g.ok ? '#3a3' : '#d33'; });
        area().innerHTML = '<div class="small" style="line-height:1.6">' + got.map(g => (g.ok ? '✔ ' : '✘ ') + g.q.why).join('<br>') + '</div><div class="bs-fb vz-r" style="margin-top:6px">' + grid(cellsFromFen(it.endFen), { mark }) + '</div>';
        fit(host.querySelector('.vz-r')); finish(right === it.qs.length, right / it.qs.length);
      };
      /* reveal: the true and rebuilt boards side by side, then the near-miss count (the score and ladder are as before) */
      const endRebuild = cells => {
        const end = cellsFromFen(it.endFen), pl = {}; it.changed.forEach(q => { if (cells[q]) pl[q] = cells[q]; }); const r = rebuildResult(it, pl);
        area().innerHTML = '<div class="vz-nm"></div><div class="vz-cv"></div>';
        stops.push(compareView(area().querySelector('.vz-cv'), end, cells, { labels: { true: 'After the moves', player: 'Your rebuild' } }).stop);
        const next = finish(r.perfect, r.score, true);
        stops.push(nearMiss(area().querySelector('.vz-nm'), { right: Math.max(0, r.hit - r.extra), total: r.total, onNext: next }));
      };
      host.onclick = e => {
        if (!alive || over) return;
        const nb = e.target.closest('[data-n]'); if (nb) { answerNext(nb); return; }
        const a = e.target.closest('[data-a]');
        if (a) { const q = it.qs[i], ok = a.dataset.a === q.ans; got.push({ q, ok }); if (ok) right++; if (++i < it.qs.length) askQ(); else endQs(); }
      };
      host.onchange = e => { if (!alive || over || !(e.target.dataset.md || e.target.dataset.hd || e.target.dataset.bd)) return; if (e.target.dataset.bd) put('boards', +e.target.value); else if (e.target.dataset.hd) put('hide', e.target.value === '1'); else put('mode', e.target.value); it = vis.make(it.level, BS.rng(it.seed), it.seed); got.length = 0; i = 0; right = 0; stopAll(); start(); };
      const stopAll = () => { clearTimeout(hideT); stops.forEach(f => f && f()); stops = []; };
      /* next best move: 1 to 3 boards, each with its own contrast (a filter, so every board colour and theme still works), labelled, scored per board */
      const nxOk = []; let nxTok = 0;
      const frameNext = () => {
        const bd = boards(), cs = c.boardContrast;
        host.innerHTML = '<div class="row" style="gap:8px;align-items:center;margin-bottom:6px;flex-wrap:wrap"><span class="small vz-h" style="flex:1"></span><select data-md="1" aria-label="Mode">' + Object.keys(MODES).map(m => '<option value="' + m + '"' + (m === 'next' ? ' selected' : '') + '>' + MODES[m] + '</option>').join('') + '</select>' + BS.kit.multi.select(bd, c.boardsMax) + '<select data-hd="1" aria-label="Board">' + [[0, 'Board stays'], [1, 'Board hides']].map(o => '<option value="' + o[0] + '"' + (!!o[0] === !!store('hide', false) ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></div>' +
          BS.kit.multi.wrap(it.nx.map((b, k) => BS.kit.multi.section(k, '<div class="small" style="margin-bottom:4px"><b>' + (it.nx.length > 1 ? 'Board ' + (k + 1) + '. ' : '') + '</b>' + sideName(b.side0) + ' to move first. Play the moves in your head, then pick the best next move.</div>' +
          '<div class="card" style="margin:0 0 6px;padding:8px"><div style="font-size:16px;line-height:1.5">' + esc(movesText(b.sans, b.side0, b.num0)) + '</div></div>' +
          '<div class="bs-fb vz-nb" style="' + BS.kit.multi.filter(k, cs) + '">' + grid(cellsFromFen(b.fen)) + '</div><div class="vz-nq" style="margin-top:8px"><span class="skel" style="display:block;height:44px"></span></div>')).join(''));
        host.querySelectorAll('.vz-nb').forEach(fit); BS.kit.multi.min44(host);
        const tok = ++nxTok;   // options show once the engine has answered (or is skipped, or too slow): a skeleton until then
        const waits = it.nx.map((b, k) => engineLines(b.endFen).then(h => { if (h) Object.assign(b, pickOpts(h, BS.rng(it.seed + k * 131 + 17))); if (!alive || tok !== nxTok || nxOk[k] != null) return; const box = host.querySelector('[data-k="' + k + '"] .vz-nq'); if (box) box.innerHTML = '<div class="row" style="gap:6px;flex-wrap:wrap">' + b.opts.map(o => '<button class="ib" data-n="' + k + '" data-o="' + esc(o) + '" style="min-width:64px;min-height:44px">' + esc(o) + '</button>').join('') + '</div>'; }));
        host.querySelector('.vz-h').innerHTML = head(ladder());
        const hm = hideMs('next'); if (hm) Promise.all(waits).then(() => { if (!alive || tok !== nxTok) return; hideT = setTimeout(() => { if (!alive) return; host.querySelectorAll('.vz-nb').forEach(b => { b.innerHTML = grid(BLANK()); fit(b); BS.kit.multi.min44(b.parentElement); }); }, hm); });   // the hide time starts once the choices are up
      };
      const answerNext = btn => {
        const k = +btn.dataset.n, b = it.nx[k], ok = btn.dataset.o === b.ans, box = host.querySelector('[data-k="' + k + '"] .vz-nq'); if (nxOk[k] != null) return;
        nxOk[k] = ok; box.innerHTML = '<div class="small" style="line-height:1.6"><b>' + (ok ? 'Right.' : 'Missed.') + '</b> Best was ' + esc(b.ans) + (ok ? '.' : '; you picked ' + esc(btn.dataset.o) + '.') + '</div>';
        if (nxOk.filter(x => x != null).length < it.nx.length) return;
        const r = nextResult(nxOk); finish(r.perfect, r.score);
      };
      const start = () => { nxOk.length = 0; if (it.mode === 'next') { frameNext(); return; } frame(); if (it.mode === 'rebuild') drawRebuild(); else askQ(); };
      start();
      return () => { alive = false; stopAll(); host.onclick = null; host.onchange = null; };
    }
  };

  BS.register(vis);
  BS.visLogic = { pickOpts, engineLines, nextQ, step, ladder, setLadder: s => put('ladder', s), setMode: m => put('mode', m), setHide: h => put('hide', !!h), setBoards: n => put('boards', n), boards, nextResult, hideMs, attacks, countAtt, openFile, rebuildResult, genQs, movesText };
})();
