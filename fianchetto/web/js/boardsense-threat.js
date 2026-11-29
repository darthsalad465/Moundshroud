// Board Sense game: Threat Spotter. Shared helpers come from boardsense-kit.js; the rating, repeats and daily card from boardsense.js; every tunable number from BoardSense.config.threat.
// Three prompts (hanging pieces, capturable pieces, checking squares), two modes (untimed, 60 s sprint that shrinks to 30 s). Answers come from the app's own rules (Pos.legal).
(function () {
  const BS = window.BoardSense; if (!BS || !BS.kit) return;
  const { cellsFromFen, pick, thin, picker, sideName, randPos, C } = BS.kit;
  const cfg = () => BS.config.threat, lerp = (a, b, L) => Math.round(a + (b - a) * (L - 1) / 9);
  BS.addConfig('threatBoards', { boardsMax: 3, boardContrast: [1, 1.3, 0.8] });   // B9: 1 to 3 positions at once, each board with its own contrast
  const bcfg = () => BS.config.threatBoards, multi = BS.kit.multi;
  const clamp = x => Math.max(0, Math.min(1, x));

  /* ----- knobs, by level ----- */
  const pieces = L => lerp(cfg().piecesMin, cfg().piecesMax, L);
  const sprintSecs = L => lerp(cfg().sprintSecsMax, cfg().sprintSecsMin, L);
  const kinds = L => cfg().mix.filter(m => m.from <= L).pop().kinds;
  const par = L => cfg().parBase + cfg().parStep * L;
  let memMode = 'untimed';
  const mode = () => { try { return window.ChessApp.store.get('bs:threat:mode', 'untimed'); } catch (e) { return memMode; } };
  const setMode = m => { memMode = m; try { window.ChessApp.store.set('bs:threat:mode', m); } catch (e) { } };
  let memBd = 1;
  const boards = () => { let n = memBd; try { n = window.ChessApp.store.get('bs:threat:boards', memBd); } catch (e) { } return Math.max(1, Math.min(bcfg().boardsMax, +n || 1)); };
  const setBoards = n => { memBd = n; try { window.ChessApp.store.set('bs:threat:boards', n); } catch (e) { } };

  /* ----- answers (squares), from the rules ----- */
  const answers = (fen, kind) => {
    const pos = new (C().Pos)().setFen(fen), me = pos.side, out = new Set();
    if (kind === 'hang') pos.b.forEach((p, i) => { if (p * me < 0 && Math.abs(p) !== 6 && pos.attacked(i, me) && !pos.attacked(i, -me)) out.add(i); });
    else for (const m of pos.legal()) {
      const t = (m >> 6) & 63, ep = m >> 15 & 1;
      if (kind === 'capture') { if (ep) out.add(t + (me > 0 ? 8 : -8)); else if (pos.b[t] * me < 0) out.add(t); }
      else { pos.make(m); if (pos.inCheck()) out.add(t); pos.unmake(); }
    }
    return [...out];
  };

  /* right taps minus wrong taps, over the number of answers; a perfect position earns a time bonus */
  const points = (want, sel, ms, parMs) => {
    const w = new Set(want), s = new Set(sel); let right = 0, wrong = 0;
    s.forEach(i => { if (w.has(i)) right++; else wrong++; });
    const missed = w.size - right, perfect = !wrong && !missed, tw = cfg().timeWeight;
    const base = w.size ? clamp((right - wrong) / w.size) : perfect ? 1 : 0, speed = perfect ? clamp(1 - ms / parMs) : 0;
    return { right, wrong, missed, perfect, score: base * (1 - tw) + tw * speed };
  };

  /* ----- one position ----- */
  const fenOf = (cells, side) => {
    let s = ''; for (let r = 0; r < 8; r++) { let e = 0; for (let c = 0; c < 8; c++) { const p = cells[r * 8 + c]; if (!p) { e++; continue; } if (e) { s += e; e = 0; } const ch = 'pnbrqk'[Math.abs(p) - 1]; s += p > 0 ? ch.toUpperCase() : ch; } if (e) s += e; if (r < 7) s += '/'; }
    return s + ' ' + side + ' - - 0 1';
  };
  const fits = (kind, n, L) => kind === 'hang' && L > 3 ? true : n >= 1 && n <= cfg().maxAnswers[L <= 3 ? 0 : L <= 7 ? 1 : 2];
  const one = (L, rnd) => {
    const kind = pick(kinds(L), rnd), n = pieces(L); let it = null, any = null;
    for (let t = 0; t < 40; t++) {
      const src = randPos(rnd); let cells = cellsFromFen(src);
      if (cells.filter(Boolean).length > n) cells = thin(cells, n, rnd);
      const fen = fenOf(cells, src.split(' ')[1] === 'b' ? 'b' : 'w'), pos = new (C().Pos)().setFen(fen);
      if (pos.attacked(pos.ksq[pos.side > 0 ? 1 : 0], pos.side)) continue;          // the side that just moved left its king in check: not a real position
      const want = answers(fen, kind);
      it = { fen, me: pos.side, kind, want, pieces: cells.filter(Boolean).length };
      if (want.length && !any) any = it;
      if (fits(kind, want.length, L)) return it;
    }
    return any || it || { fen: C().START, me: 1, kind, want: answers(C().START, kind), pieces: 32 };
  };
  /* the positions up at once: the round's own first, then fresh ones (same level), seeded from the round */
  const group = (first, n) => [first].concat(Array.from({ length: n - 1 }, (_, j) => one(first.level, BS.rng(first.seed + (j + 1) * 131))));
  /* one round over several boards: all perfect = ok, the score is the mean, the counts add up */
  const combine = ps => ({ perfect: ps.every(p => p.perfect), score: ps.reduce((a, p) => a + p.score, 0) / ps.length, right: ps.reduce((a, p) => a + p.right, 0), wrong: ps.reduce((a, p) => a + p.wrong, 0), missed: ps.reduce((a, p) => a + p.missed, 0) });
  const ASK = {
    hang: c => 'Tap every ' + c + ' piece that can be taken <b>for free</b>: it is attacked and has <b>no defender</b>. Defended pieces do not count. Kings do not count. Tap none if nothing hangs.',
    capture: c => 'Tap every ' + c + ' piece you can capture right now, <b>defended or not</b>.',
    check: () => 'Tap every square you can move a piece to that gives <b>check</b>.'
  };
  const prompt = it => '<b>' + sideName(it.me) + ' to move.</b> ' + ASK[it.kind](it.me > 0 ? 'black' : 'white');
  const knobs = (it, extra) => Object.assign({ pieces: it.pieces, mix: kinds(it.level).join('+') }, extra);

  /* ----- the game ----- */
  const threat = {
    id: 'threat', name: 'Threat Spotter', icon: '', skill: 'pattern', levels: 10, step: 100,
    desc: 'Tap every checking square, every capture, or every piece that hangs. Untimed, or a sprint against the clock.',
    par,
    custom: { needs: ['fen'], make: (pos, c) => { const p = new (C().Pos)().setFen(pos.fen); return Object.assign({}, c.base, { fen: pos.fen, me: p.side, want: answers(pos.fen, c.base.kind), pieces: cellsFromFen(pos.fen).filter(Boolean).length }); } },   // B15: your own position; the question kind (hang / capture / check) stays the game's
    make(L, rnd, seed) { return Object.assign(one(L, rnd), { level: L, seed, mode: mode(), boards: boards(), secs: sprintSecs(L) }); },
    mount(host, it, done) {
      let stop = null, timer = null, adv = null; const bd0 = () => it.boards || 1;
      const clean = () => { clearInterval(timer); clearTimeout(adv); if (stop) { stop(); stop = null; } };
      const frame = m => {
        clean();
        host.innerHTML = '<div class="row" style="gap:6px;margin-bottom:6px"><button class="' + (m === 'untimed' ? 'pri' : 'ib') + '" data-tm="untimed">Untimed</button><button class="' + (m === 'sprint' ? 'pri' : 'ib') + '" data-tm="sprint">Sprint ' + it.secs + ' s</button>' + multi.select(bd0(), bcfg().boardsMax) + '<span class="small mute ts-s" style="margin-left:auto"></span></div><div class="ts-b"></div>';
        return host.querySelector('.ts-b');
      };
      host.onchange = e => { if (!e.target.dataset.bd) return; setBoards(+e.target.value); it = threat.make(it.level, BS.rng(it.seed), it.seed); start(); };
      /* several boards: each in its own section with its own contrast, each with its own picker; onAll gets every result once all are checked */
      const mountGroup = (board, grp, onAll) => {
        const n = grp.length, cs = bcfg().boardContrast, res = []; board.innerHTML = multi.wrap(grp.map((g, j) => multi.section(j, (n > 1 ? '<div class="small" style="margin-bottom:4px"><b>Board ' + (j + 1) + '.</b></div>' : '') + '<div class="ts-p" data-min="44"></div>')).join('') + '<style>' + grp.map((g, j) => '[data-k="' + j + '"] .ts-p .bs-fb{' + multi.filter(j, cs) + '}').join('') + '</style>');
        const stops = grp.map((g, j) => picker(board.querySelector('[data-k="' + j + '"] .ts-p'), cellsFromFen(g.fen), prompt(g), g.want, r => { res[j] = r; if (res.filter(Boolean).length === n) onAll(res); }, {}));
        return () => stops.forEach(f => f && f());
      };
      host.onclick = e => {
        const b = e.target.closest('[data-tm]'); if (!b || b.dataset.tm === it.mode) return;
        setMode(b.dataset.tm); it = threat.make(it.level, BS.rng(it.seed), it.seed); start();
      };
      const single = () => {
        const board = frame('untimed');
        const grp = group(it, bd0());
        stop = mountGroup(board, grp, res => {
          const p = combine(res.map((r, j) => points(grp[j].want, r.sel, r.ms, par(it.level) * grp.length)));
          done({ ok: p.perfect, ms: Math.max(...res.map(r => r.ms)), score: p.score, knobs: knobs(it, { mode: 'untimed', kind: it.kind, boards: grp.length }), note: 'Right ' + p.right + ', wrong ' + p.wrong + ', missed ' + p.missed + '.' });
        });
      };
      const sprint = () => {
        const board = frame('sprint'), stat = host.querySelector('.ts-s');
        board.innerHTML = '<div class="card" style="margin:0"><b>Sprint: solve as many as you can in ' + it.secs + ' s.</b><div class="small mute" style="margin:6px 0 10px">Your score is how accurate your finished positions are. The position still open when the clock runs out does not count against you. The clock starts when you press Start.</div><button class="pri" data-go="1">Start</button></div>';
        board.onclick = e => { if (e.target.closest('[data-go]')) { board.onclick = null; run(); } };
      };
      const run = () => {
        const board = host.querySelector('.ts-b'), stat = host.querySelector('.ts-s'); let end = Date.now() + it.secs * 1000;
        let k = 0, n = 0, total = 0, right = 0, wrong = 0, missed = 0, over = false;
        const rc = BS.race ? BS.race.live('threat', String(it.secs), board.insertAdjacentElement('beforebegin', document.createElement('div'))) : null;   // P8 ghost race, points = sum of position scores
        const tick = () => { const left = Math.max(0, Math.ceil((end - Date.now()) / 1000)); stat.textContent = left + ' s · ' + n + ' done'; if (!left) finish(); };
        const finish = () => {
          if (over) return; over = true; clean();
          const sc = n ? total / n : 0;          // only finished positions count; the one cut off by the clock is not a miss
          board.onclick = null; board.innerHTML = '<div class="small"><b>Time!</b> ' + n + ' positions. Right taps ' + right + ', wrong ' + wrong + ', missed ' + missed + '. Score ' + Math.round(sc * 100) + '%.' + (rc ? rc.finish() : '') + '</div>';
          done({ ok: sc >= cfg().sprintPass, ms: it.secs * 1000, score: sc, knobs: knobs(it, { mode: 'sprint', secs: it.secs }), note: n + ' positions, right ' + right + ', wrong ' + wrong + ', missed ' + missed + '.' });
        };
        const next = () => {
          clearTimeout(adv); if (stop) stop(); if (over) return;
          const cur = k++ ? one(it.level, BS.rng(it.seed + k * 7919)) : it, grp = group(Object.assign(cur, { level: it.level, seed: cur.seed || it.seed + k * 7919 }), bd0());
          stop = mountGroup(board, grp, res => {
            const p = combine(res.map((r, j) => points(grp[j].want, r.sel, r.ms, par(it.level) * grp.length)));
            n += grp.length; total += p.score * grp.length; right += p.right; wrong += p.wrong; missed += p.missed; if (rc) rc.mark(total); tick();
            board.insertAdjacentHTML('beforeend', '<button class="pri" data-n="1" style="margin-top:8px">Next</button>');
            board.onclick = e => { if (e.target.closest('[data-n]')) next(); };
            const miss = p.wrong || p.missed, hold = miss ? BS.config.kit.wrongHoldMs || cfg().nextMs : cfg().nextMs; if (miss) end += hold;   // a miss stays up longer; the clock waits for it
            adv = setTimeout(next, hold);
          });
        };
        timer = setInterval(tick, 250); tick(); next();
      };
      const start = () => it.mode === 'sprint' ? sprint() : single();
      start();
      return () => { host.onclick = null; host.onchange = null; clean(); };
    }
  };
  BS.register(threat);
  BS.threatLogic = { group, combine, boards, setBoards, answers, points, sprintSecs, pieces, kinds };
})();
