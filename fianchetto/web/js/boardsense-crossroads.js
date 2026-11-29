// Board Sense game: Crossroads, two modes. Choose = pick the best of 2-4 moves of different types (trade, forcing, quiet, simplify). Sweep = enter every serious move as an arrow, then pick one as final.
// Positions come from the shared bank web/data/game-positions.json (else game-positions-sample.json): stored engine lines per position. No engine runs here; move types come from BS.kit.moves.kind.
// Numbers: BoardSense.config.crossroads. Logic for the self-check: BS.crossroadsLogic. Items depend only on (level, seed, mode) and the bank.
(function () {
  const BS = window.BoardSense; if (!BS || !BS.kit) return;
  const { cellsFromFen, shuffle, esc, sideName, grid, fit, C } = BS.kit;
  BS.addConfig('crossroads', {
    optionsRange: [2, 4], marginRange: [1.5, 0.5],             // Choose: options, and how much better (pawns) the best must be than every other option, level 1 to 10 (harder = more options, smaller margin)
    chooseSecs: [0, 60, 45, 30, 20, 15, 10, 8, 6, 5],           // Choose: seconds per position by level (0 = no limit); a timeout is wrong
    seriousRange: [2, 5], windowRange: [0.4, 0.2],             // Sweep: serious moves wanted, and the window (pawns from the best), level 1 to 10
    sweepSecs: [0, 0, 90, 75, 60, 50, 45, 40, 35, 30],         // Sweep: seconds per position by level (0 = no limit)
    sweepMax: 6, sweepPass: 0.7,                               // Sweep: most arrows the player may enter; score that counts as right
    maxEval: 600, tries: 400,                                  // skip positions already decided (centipawns); positions tried per item
    biasMin: 3, biasShare: 0.3,                                // bias line: fewest rounds with this best type; share of them that took the same wrong type
    types: ['simplify', 'trade', 'forcing', 'quiet'],
    files: ['/web/data/game-positions.json', '/web/data/game-positions-sample.json']
  });
  const cfg = () => BS.config.crossroads, lerp = (a, b, L) => Math.round(a + (b - a) * (L - 1) / 9), lerpF = (a, b, L) => a + (b - a) * (L - 1) / 9;
  const at = (arr, L) => arr[Math.max(0, Math.min(arr.length - 1, L - 1))];
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  /* ----- knobs, by level ----- */
  const nOptions = L => lerp(cfg().optionsRange[0], cfg().optionsRange[1], L);
  const margin = L => Math.round(lerpF(cfg().marginRange[0], cfg().marginRange[1], L) * 100) / 100;
  const chooseSecs = L => at(cfg().chooseSecs, L);
  const nSerious = L => lerp(cfg().seriousRange[0], cfg().seriousRange[1], L);
  const windowOf = L => Math.round(lerpF(cfg().windowRange[0], cfg().windowRange[1], L) * 100) / 100;
  const sweepSecs = L => at(cfg().sweepSecs, L);
  const secsText = s => s ? s + ' s' : 'no limit';
  let memMode = 'choose';
  const mode = () => { try { const m = window.ChessApp.store.get('bs:crossroads:mode', 'choose'); return m === 'sweep' ? 'sweep' : 'choose'; } catch (e) { return memMode; } };
  const setMode = m => { memMode = m; try { window.ChessApp.store.set('bs:crossroads:mode', m); } catch (e) { } };
  const read = (k, d) => { try { return window.ChessApp.store.get(k, d) || d; } catch (e) { return d; } };
  const write = (k, v) => { try { window.ChessApp.store.set(k, v); } catch (e) { } };

  /* ----- the position bank ----- */
  let bank, flat = null, waiting = [];   // bank: undefined = loading, null = not found
  const setBank = j => {
    bank = j && Array.isArray(j.games) ? j : null; flat = null;
    if (bank) { flat = []; bank.games.forEach(g => (g.positions || []).forEach(p => { if (p && p.fen && Array.isArray(p.lines) && p.lines.length) flat.push({ g, p }); })); if (!flat.length) { bank = null; flat = null; } }
    const w = waiting; waiting = []; w.forEach(f => { try { f(); } catch (e) { } });
  };
  const whenBank = f => { if (bank !== undefined) f(); else waiting.push(f); };
  const loadBank = () => {
    if (typeof fetch !== 'function') return setBank(null);
    const go = i => i >= cfg().files.length ? setBank(null) : fetch(cfg().files[i]).then(r => r.ok ? r.json() : null).then(j => j && Array.isArray(j.games) ? setBank(j) : go(i + 1)).catch(() => go(i + 1));
    try { go(0); } catch (e) { setBank(null); }
  };

  /* ----- move helpers ----- */
  const idx = s => 'abcdefgh'.indexOf(s[0]) + (8 - +s[1]) * 8;
  const u4 = u => String(u).slice(0, 4);
  const sanOf = (fen, u) => { try { const p = new (C().Pos)().setFen(fen), m = p.fromUci(u); return m ? p.san(m) : u; } catch (e) { return u; } };
  const stm = fen => fen.split(' ')[1] === 'b' ? -1 : 1;
  const pawns = l => l.m != null ? (l.m > 0 ? '+M' : '-M') + Math.abs(l.m) : (l.cp > 0 ? '+' : '') + (l.cp / 100).toFixed(1);
  const lastOf = (g, p) => { if (p.last) return p.last; const q = (g.positions || []).find(x => x.ply === p.ply - 1); return q ? q.played : undefined; };   // the opponent's move is only known if the bank holds it
  const typeOf = (fen, u, last) => { const k = BS.kit.moves.kind(fen, u, last); return k ? k.label : null; };
  const ordered = (seed, salt) => shuffle(flat.slice(), BS.rng((seed * 2654435761 + salt) >>> 0));

  /* ----- Choose: build one item ----- */
  const tryChoose = (r, n, mg, rnd) => {
    const { g, p } = r, L0 = p.lines[0], fen = p.fen; if (Math.abs(L0.cp) > cfg().maxEval) return null;
    const last = lastOf(g, p), seen = {}, rows = [];
    for (const l of p.lines) { const t = typeOf(fen, l.u, last); if (t && !seen[t]) { seen[t] = 1; rows.push({ u: l.u, type: t, cp: l.cp, m: l.m == null ? null : l.m, pv: l.pv || [l.u] }); } }
    if (!rows.length || rows[0].u !== L0.u) return null;     // the best line is always the first row
    const others = rows.slice(1).filter(o => rows[0].cp - o.cp >= mg * 100);
    if (others.length < n - 1) return null;
    const opts = shuffle([rows[0]].concat(shuffle(others, rnd).slice(0, n - 1)), rnd);
    opts.forEach(o => { o.san = sanOf(fen, o.u); });
    return { mode: 'choose', fen, side: stm(fen), gameId: g.id, ply: p.ply, options: opts, best: opts.findIndex(o => o.u === L0.u), bestType: rows[0].type, nOpt: n, margin: mg };
  };
  const buildChoose = (L, seed) => {
    if (!flat) return null;
    const n = nOptions(L), mg = margin(L), list = ordered(seed, 11), rnd = BS.rng(seed + 5);
    for (const [nn, mm] of [[n, mg], [2, mg], [2, mg / 2]]) for (let t = 0; t < Math.min(cfg().tries, list.length); t++) { const it = tryChoose(list[t], nn, mm, rnd); if (it) return it; }
    return null;
  };

  /* ----- Sweep: build one item ----- */
  const trySweep = (r, win, want, exact) => {
    const { g, p } = r, ls = p.lines, fen = p.fen; if (ls.length < 6 || Math.abs(ls[0].cp) > cfg().maxEval) return null;
    if (ls[0].cp - ls[5].cp <= win * 100) return null;       // the 6th stored line must be outside the window, so the set is complete
    const last = lastOf(g, p), ser = ls.filter(l => ls[0].cp - l.cp <= win * 100);
    if (ser.length < cfg().seriousRange[0] || ser.length > cfg().seriousRange[1] || (exact && ser.length !== want)) return null;
    const serious = ser.map(l => ({ u: l.u, type: typeOf(fen, l.u, last), cp: l.cp, m: l.m == null ? null : l.m, pv: l.pv || [l.u] }));
    if (serious.some(s => !s.type) || !serious.some(s => s.type === 'quiet')) return null;
    serious.forEach(s => { s.quiet = s.type === 'quiet'; s.san = sanOf(fen, s.u); });
    return { mode: 'sweep', fen, side: stm(fen), gameId: g.id, ply: p.ply, serious, best: 0, window: win, nSerious: serious.length };
  };
  const buildSweep = (L, seed) => {
    if (!flat) return null;
    const win = windowOf(L), want = nSerious(L), list = ordered(seed, 23);
    for (const exact of [true, false]) for (let t = 0; t < Math.min(cfg().tries, list.length); t++) { const it = trySweep(list[t], win, want, exact); if (it) return it; }
    return null;
  };
  /* score = average of recall (serious found / serious), precision (serious entered / entered) and final == best. entered, serious: lists of uci (first 4 characters count); final: uci or null */
  const sweepScore = (serious, entered, final) => {
    const S = new Set(serious.map(u4)), E = Array.from(new Set(entered.map(u4))), hit = E.filter(u => S.has(u)).length;
    const recall = S.size ? hit / S.size : 0, precision = E.length ? hit / E.length : 0, finalOk = final != null && serious.length && u4(final) === u4(serious[0]) ? 1 : 0;
    return { recall, precision, finalOk, hit, entered: E.length, score: (recall + precision + finalOk) / 3 };
  };

  /* ----- tracking ----- */
  // bias: per best type, how often each type was picked: { <bestType>: { n, picks: { <type>: count } } }
  const noteBias = (bestType, picked) => { const b = read('bs:crossroads:bias', {}), row = b[bestType] || (b[bestType] = { n: 0, picks: {} }); row.n++; row.picks[picked] = (row.picks[picked] || 0) + 1; write('bs:crossroads:bias', b); return row; };
  const biasLine = (bestType, row) => {
    if (!row || row.n < cfg().biasMin) return '';
    let top = null; Object.keys(row.picks).forEach(t => { if (t !== bestType && (!top || row.picks[t] > row.picks[top])) top = t; });
    return top && row.picks[top] / row.n >= cfg().biasShare ? 'You pick ' + cap(top) + ' too often when ' + cap(bestType) + ' is best (' + row.picks[top] + ' of ' + row.n + ').' : '';
  };
  const biasSvg = (bestType, row) => {
    const T = cfg().types, w = 224, h = 64, bw = 36, n = row && row.n ? row.n : 1;
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" role="img" aria-label="Moves picked when ' + esc(bestType) + ' is best" style="max-width:100%">' + T.map((t, i) => {
      const c = row && row.picks[t] || 0, bh = Math.round(40 * c / n), x = 8 + i * 54, good = t === bestType;
      return '<rect x="' + x + '" y="' + (44 - bh) + '" width="' + bw + '" height="' + Math.max(bh, 1) + '" fill="' + (good ? '#3a3' : '#f90') + '"/><text x="' + (x + bw / 2) + '" y="' + (44 - bh - 3) + '" font-size="10" text-anchor="middle" fill="currentColor">' + c + '</text><text x="' + (x + bw / 2) + '" y="58" font-size="10" text-anchor="middle" fill="currentColor">' + esc(cap(t)) + '</text>';
    }).join('') + '</svg>';
  };
  const sweepStats = () => read('bs:crossroads:sweep', { quiet: { n: 0, found: 0 }, forcing: { n: 0, found: 0 } });
  const noteSweep = (serious, enteredU) => {
    const s = sweepStats(), E = new Set(enteredU.map(u4));
    serious.forEach(x => { const k = x.quiet ? s.quiet : s.forcing; k.n++; if (E.has(u4(x.u))) k.found++; });
    write('bs:crossroads:sweep', s); return s;
  };
  const pct = k => k.n ? Math.round(100 * k.found / k.n) + '% (' + k.found + ' of ' + k.n + ')' : 'none yet';
  const sweepLine = s => 'Quiet moves found: ' + pct(s.quiet) + '. Forcing: ' + pct(s.forcing) + '.';

  /* ----- drawing ----- */
  const flipIdx = (i, f) => f ? 63 - i : i;
  // a board with optional marks and arrows [{ from, to, color, style }] in real squares; flip = drawn from Black's side
  const setArrows = (el, arrows, flip) => {   // only the arrow layer changes, so the board does not jump under the pointer
    const acb = el.querySelector('.acb'); if (!acb) return; const old = acb.querySelector(':scope > svg'); if (old) old.remove();
    if (arrows && arrows.length) { acb.style.position = 'relative'; acb.insertAdjacentHTML('beforeend', BS.kit.mem.arrowsSvg(arrows.map(a => Object.assign({}, a, { from: flipIdx(a.from, flip), to: flipIdx(a.to, flip) })))); }
  };
  const drawBoard = (el, fen, o) => {
    o = o || {}; el.innerHTML = '<div class="bs-fb">' + grid(cellsFromFen(fen), { mark: o.mark, flip: !!o.flip }) + '</div>'; fit(el.querySelector('.bs-fb')); setArrows(el, o.arrows, !!o.flip);
  };
  const arrowOf = (u, color, style) => ({ from: idx(u.slice(0, 2)), to: idx(u.slice(2, 4)), color, style });
  // the line played out: frames [{ fen, u, san }] (stops at a move that does not fit)
  const frames = (fen, pv) => {
    const out = []; let p; try { p = new (C().Pos)().setFen(fen); } catch (e) { return out; }
    for (const u of pv || []) { const m = p.fromUci(u); if (!m) break; const san = p.san(m); p.make(m); out.push({ fen: p.fen(), u, san }); }
    return out;
  };
  const lineText = (fen, fr) => { let n = +(fen.split(' ')[5] || 1), white = stm(fen) > 0; const out = []; fr.forEach((f, i) => { if (white) out.push(n + '. ' + f.san); else { out.push((i === 0 ? n + '... ' : '') + f.san); n++; } white = !white; }); return out.join(' '); };
  const NODATA = '<div class="small">Crossroads needs the position file (web/data/game-positions.json or game-positions-sample.json). It was not found.</div>';
  const NOFIT = '<div class="small">No position in the data fits this level. Try a lower level.</div>';

  const knobsChoose = (it, pickedType) => ({ mode: 'choose', pickedType, bestType: it.bestType, options: it.nOpt, margin: it.margin, secs: it.secs });

  /* ----- the game ----- */
  const game = {
    id: 'crossroads', name: 'Crossroads', icon: '', skill: 'pattern', levels: 10, step: 100, systems: ['recognition', 'flexibility'],
    desc: 'Choose: pick the best of 2-4 moves of different kinds (trade, forcing, quiet, simplify). Sweep: find every serious move before you pick one.',
    par: L => mode() === 'sweep' ? (sweepSecs(L) || 60) * 500 : (chooseSecs(L) || 30) * 500,
    rungLabel: L => mode() === 'sweep' ? nSerious(L) + ' candidates / ' + secsText(sweepSecs(L)) : nOptions(L) + ' options / ' + secsText(chooseSecs(L)),
    make(L, rnd, seed) {
      const m = mode(), base = { level: L, seed, mode: m, secs: m === 'sweep' ? sweepSecs(L) : chooseSecs(L) };
      const built = bank ? (m === 'sweep' ? buildSweep(L, seed) : buildChoose(L, seed)) : null;
      return Object.assign(base, built || { pending: bank === undefined });
    },
    mount(host, it, done) {
      let stop = null, timer = null, onTap = null, gone = false;
      const clean = () => { clearInterval(timer); timer = null; onTap = null; if (stop) { stop(); stop = null; } };
      const frame = () => {
        clean(); const m = it.mode;
        host.innerHTML = '<div class="row" style="gap:6px;margin-bottom:6px"><button class="' + (m === 'choose' ? 'pri' : 'ib') + '" data-cm="choose">Choose</button><button class="' + (m === 'sweep' ? 'pri' : 'ib') + '" data-cm="sweep">Sweep</button><span class="small mute cx-s" style="margin-left:auto"></span></div><div class="cx-b"></div>';
        return host.querySelector('.cx-b');
      };
      host.onclick = e => {
        const b = e.target.closest('[data-cm]');
        if (b) { if (b.dataset.cm !== it.mode) { setMode(b.dataset.cm); it = game.make(it.level, BS.rng(it.seed), it.seed); start(); } return; }
        if (onTap) onTap(e);
      };
      const countdown = (secs, onEnd) => {
        const stat = host.querySelector('.cx-s'), end = Date.now() + secs * 1000;
        const tick = () => { const left = Math.max(0, Math.ceil((end - Date.now()) / 1000)); if (stat) stat.textContent = left + ' s'; if (!left) { clearInterval(timer); timer = null; onEnd(); } };
        timer = setInterval(tick, 250); tick();
      };

      /* --- Choose --- */
      const choose = body => {
        const flip = it.side < 0, t0 = Date.now(); let over = false;
        body.innerHTML = '<div class="small" style="margin-bottom:6px"><b>' + sideName(it.side) + ' to move.</b> Which move is best? Point at a button (or press Show) to see the move.</div><div class="cx-bd"></div><div class="cx-o" style="margin-top:8px"></div><div class="cx-r"></div>';
        const bd = body.querySelector('.cx-bd'), ob = body.querySelector('.cx-o'), rb = body.querySelector('.cx-r');
        const show = i => setArrows(bd, i == null ? [] : [arrowOf(it.options[i].u, '#38f')], flip);
        drawBoard(bd, it.fen, { flip });
        ob.innerHTML = it.options.map((o, i) => '<div class="row" style="gap:6px;margin-bottom:6px"><button class="ib" data-o="' + i + '" style="flex:1;text-align:left">' + esc(cap(o.type)) + ': ' + esc(o.san) + '</button><button class="ib" data-show="' + i + '">Show</button></div>').join('');
        ob.onmouseover = e => { const b = e.target.closest('[data-o]'); if (b && !over) show(+b.dataset.o); };
        ob.onmouseout = e => { if (!over && e.target.closest('[data-o]')) show(null); };
        const finish = pick => {
          if (over) return; over = true; clean(); ob.onmouseover = ob.onmouseout = null;
          const ms = Date.now() - t0, ok = pick === it.best, o = pick == null ? null : it.options[pick], best = it.options[it.best];
          const row = o ? noteBias(it.bestType, o.type) : read('bs:crossroads:bias', {})[it.bestType];
          const mark = {}; [idx(best.u.slice(0, 2)), idx(best.u.slice(2, 4))].forEach(i => { mark[i] = '#3a3'; });
          if (o && !ok) [idx(o.u.slice(0, 2)), idx(o.u.slice(2, 4))].forEach(i => { mark[i] = '#f90'; });
          const arrows = [arrowOf(best.u, '#3a3')].concat(o && !ok ? [arrowOf(o.u, '#f90')] : []);
          const fr = frames(it.fen, best.pv); let k = 0;
          const paint = () => { drawBoard(bd, k ? fr[k - 1].fen : it.fen, { flip, mark: k ? {} : mark, arrows: k ? [arrowOf(fr[k - 1].u, '#3a3')] : arrows }); const s = rb.querySelector('.cx-k'); if (s) s.textContent = k ? k + ' / ' + fr.length : 'start'; };
          ob.innerHTML = '';
          const bl = biasLine(it.bestType, row);
          rb.innerHTML = '<div class="small" style="margin:8px 0"><b>' + (ok ? 'Right. ' : pick == null ? 'Time. ' : 'Not that one. ') + 'Best: ' + esc(cap(best.type)) + ' ' + esc(best.san) + '.</b></div>' +
            '<div class="small" style="margin-bottom:6px">' + it.options.map((x, i) => (i === it.best ? '✓ ' : i === pick ? '✗ ' : '') + esc(cap(x.type)) + ' ' + esc(x.san) + ' ' + pawns(x)).join('<br>') + '</div>' +
            (fr.length ? '<div class="row" style="gap:6px;align-items:center"><button class="ib" data-st="-1">Back</button><button class="ib" data-st="1">Next move</button><span class="small mute cx-k"></span></div><div class="small" style="margin:4px 0">Best line: ' + esc(lineText(it.fen, fr)) + '</div>' : '') +
            '<div class="small mute" style="margin-top:6px">Picks when ' + esc(cap(it.bestType)) + ' is best:</div>' + biasSvg(it.bestType, row) + (bl ? '<div class="small">' + esc(bl) + '</div>' : '');
          onTap = e => { const b = e.target.closest('[data-st]'); if (!b) return; k = Math.max(0, Math.min(fr.length, k + +b.dataset.st)); paint(); };
          paint();
          done({ ok, ms, score: ok ? 1 : 0, knobs: knobsChoose(it, o ? o.type : null), note: (ok ? 'Right: ' : pick == null ? 'Time. Best was ' : 'Best was ') + cap(best.type) + ' ' + best.san + '.' + (bl ? ' ' + bl : '') });
        };
        onTap = e => { const b = e.target.closest('[data-o]'), s = e.target.closest('[data-show]'); if (b) finish(+b.dataset.o); else if (s) show(+s.dataset.show); };
        if (it.secs) countdown(it.secs, () => finish(null));
        stop = () => { over = true; };
      };

      /* --- Sweep --- */
      const sweep = body => {
        const flip = it.side < 0, t0 = Date.now(); let over = false, inp = null;
        body.innerHTML = '<div class="small" style="margin-bottom:6px"><b>' + sideName(it.side) + ' to move.</b> Enter every <b>serious move</b> as an arrow (drag a piece, or tap it, then the square). Nothing is played. Then press Done. Serious = within ' + it.window + ' pawns of the best.</div><div class="cx-in"></div><div class="row" style="gap:6px;margin-top:8px"><button class="pri" data-dn="1">Done</button><button class="ib" data-cl="1">Clear</button><span class="small mute cx-n"></span></div><div class="cx-r"></div>';
        const area = body.querySelector('.cx-in'), cnt = body.querySelector('.cx-n'), rb = body.querySelector('.cx-r');
        const upd = l => { cnt.textContent = l.length + ' arrow' + (l.length === 1 ? '' : 's'); };
        inp = BS.kit.mem.arrowInput(area, { fen: it.fen, max: cfg().sweepMax, color: '#f90', flip, onChange: upd }); upd([]);
        const toU = a => { const p = new (C().Pos)().setFen(it.fen), m = p.legal().find(x => (x & 63) === a.from && ((x >> 6) & 63) === a.to); return m ? p.uci(m) : null; };
        const reveal = (list, final, ms) => {
          over = true; clean();
          const ent = list.map(a => toU(a)).filter(Boolean), r = sweepScore(it.serious.map(s => s.u), ent, final), S = new Set(ent.map(u4)), SS = new Set(it.serious.map(s => u4(s.u)));
          const ok = r.score >= cfg().sweepPass, st = noteSweep(it.serious, ent), missedQuiet = it.serious.filter(s => s.quiet && !S.has(u4(s.u))).length;
          const arrows = it.serious.map(s => arrowOf(s.u, S.has(u4(s.u)) ? '#3a3' : '#d33', S.has(u4(s.u)) ? 'solid' : 'dashed')).concat(ent.filter(u => !SS.has(u4(u))).map(u => arrowOf(u, '#f90', 'cross')));
          body.innerHTML = '<div class="small" style="margin-bottom:6px"><b>' + (ok ? 'Good sweep. ' : 'Not complete. ') + 'Found ' + r.hit + ' of ' + it.serious.length + ' serious moves.</b> Solid green = found, dashed red = missed, crossed orange = not serious.</div><div class="cx-bd"></div>' +
            '<div class="small" style="margin-top:8px">' + it.serious.map((s, i) => (S.has(u4(s.u)) ? '✓ ' : '✗ ') + esc(s.san) + ' ' + pawns(s) + ' (' + esc(s.type) + ')' + (i === 0 ? ' best' : '') + (final != null && u4(final) === u4(s.u) ? ' <b>your final</b>' : '')).join('<br>') + '</div>' +
            '<div class="small" style="margin-top:6px">Recall ' + Math.round(100 * r.recall) + '%, precision ' + Math.round(100 * r.precision) + '%, final move ' + (r.finalOk ? 'right' : final == null ? 'not picked' : 'not the best') + '. ' + esc(sweepLine(st)) + '</div>';
          drawBoard(body.querySelector('.cx-bd'), it.fen, { flip, arrows });
          done({ ok, ms, score: r.score, knobs: { mode: 'sweep', recall: r.recall, precision: r.precision, missedQuietMoves: missedQuiet, serious: it.serious.length, window: it.window, secs: it.secs }, note: 'Found ' + r.hit + ' of ' + it.serious.length + ', recall ' + Math.round(100 * r.recall) + '%, precision ' + Math.round(100 * r.precision) + '%. ' + sweepLine(st) });
        };
        const finalPick = (list, ms) => {
          const ent = list.map(a => ({ a, u: toU(a) })).filter(x => x.u);
          if (!ent.length) return reveal([], null, ms);
          body.innerHTML = '<div class="small" style="margin-bottom:6px"><b>Pick your final move.</b></div><div class="cx-bd"></div><div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">' + ent.map((x, i) => '<button class="ib" data-f="' + i + '">' + esc(sanOf(it.fen, x.u)) + '</button>').join('') + '</div>';
          drawBoard(body.querySelector('.cx-bd'), it.fen, { flip, arrows: ent.map(x => arrowOf(x.u, '#f90')) });
          onTap = e => { const b = e.target.closest('[data-f]'); if (b && !over) reveal(list, ent[+b.dataset.f].u, ms); };
        };
        const finishEnter = timedOut => {
          if (over) return; clearInterval(timer); timer = null; const list = inp.list(), ms = Date.now() - t0; inp.stop(); inp = null;
          if (timedOut) return reveal(list, null, ms);
          finalPick(list, ms);
        };
        onTap = e => { if (over) return; if (e.target.closest('[data-dn]')) finishEnter(false); else if (e.target.closest('[data-cl]') && inp) inp.clear(); };
        if (it.secs) countdown(it.secs, () => finishEnter(true));
        stop = () => { over = true; if (inp) { inp.stop(); inp = null; } };
      };

      let gen = 0;
      const start = () => {
        const my = ++gen;
        const body = frame();
        const go = () => {
          if (gone || my !== gen) return;
          if (!it.fen) { if (bank === null) { body.innerHTML = NODATA; return; } const b = it.mode === 'sweep' ? buildSweep(it.level, it.seed) : buildChoose(it.level, it.seed); if (!b) { body.innerHTML = NOFIT; return; } Object.assign(it, b, { pending: false }); }
          if (it.mode === 'sweep') sweep(body); else choose(body);
        };
        if (bank === undefined) { body.innerHTML = '<div class="small mute">Loading positions...</div>'; whenBank(go); } else go();
      };
      start();
      return () => { gone = true; host.onclick = null; clean(); };
    }
  };
  BS.register(game);
  BS.crossroadsLogic = { setBank, buildChoose, buildSweep, sweepScore, nOptions, margin, chooseSecs, nSerious, windowOf, sweepSecs, noteBias, biasLine, biasSvg, noteSweep, sweepLine, sweepStats, frames, bank: () => bank, hasData: () => !!flat };
  loadBank();
})();
