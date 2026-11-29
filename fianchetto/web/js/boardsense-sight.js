// Board Sense game: Square Vision. Shared helpers come from boardsense-kit.js; the rating, repeats and daily card from boardsense.js; every tunable number from BoardSense.config.sight.
// Five question types with no board to look at: square colour, same diagonal, bishop moves, line of sight, knight moves. A small answer board flashes after each answer.
// Two modes: 60 s sprint, 20-question run. Knobs: question type, knight distance (1 to 5 by level), answer window.
(function () {
  const BS = window.BoardSense; if (!BS || !BS.kit) return;
  // pace (Leif, Nov 10), kept per question type: a run is untimed until calibrateN right answers of that type; then each square gets the median of the last paceN right-answer times x pushFactor (inside windowMin..windowMax); score speed drops to slowFloor at 2x that median; a sprint below sprintMinShare of its expected answers is not a pass
  BS.addConfig('sight', { timedRun: true, calibrateN: 20, paceN: 20, pushFactor: 1.6, slowFloor: 0.6, sprintMinShare: 0.5, boardsMax: 3, boardContrast: [1, 1.3, 0.8], holdPausesClock: true });   // B9: 1 to 3 questions at once, each with its own contrast on the answer board
  const { sqName, pick, KJ, inb, who, view, BLANK } = BS.kit;
  const cfg = () => BS.config.sight, lerp = (r, L) => Math.round(r[0] + (r[1] - r[0]) * (L - 1) / 9);
  const clamp = x => Math.max(0, Math.min(1, x));
  const dark = s => ((s >> 3) + (s & 7)) & 1;
  const diag = (a, b) => a !== b && Math.abs((a >> 3) - (b >> 3)) === Math.abs((a & 7) - (b & 7));
  const TYPES = ['mixed', 'color', 'diag', 'bishop', 'sight', 'knight'], LABEL = { mixed: 'Mixed', color: 'Colour', diag: 'Diagonal', bishop: 'Bishop path', sight: 'Line of sight', knight: 'Knight jumps' };
  const cap = s => s.replace(/^./, c => c.toUpperCase());

  /* ----- knobs, by level ----- */
  const kinds = L => cfg().mix.filter(m => m.from <= L).pop().kinds;
  const knightMax = L => lerp(cfg().knightMax, L);
  const windowMs = L => lerp([cfg().windowMax, cfg().windowMin], L) * 1000;
  const pieces = L => lerp([cfg().piecesMin, cfg().piecesMax], L);
  const mem = {};
  /* B9 simultaneous boards: how many questions are up at once; a run never asks past its length */
  const groupSize = (mode, boards, n, runLen) => mode === 'run' ? Math.max(0, Math.min(boards, runLen - n)) : boards;
  const store = (k, d) => { try { return window.ChessApp.store.get('bs:sight:' + k, d); } catch (e) { return mem[k] || d; } };
  const put = (k, v) => { mem[k] = v; try { window.ChessApp.store.set('bs:sight:' + k, v); } catch (e) { } };
  const boards = () => Math.max(1, Math.min(cfg().boardsMax, +store('boards', 1) || 1));

  /* ----- answers, from the rules ----- */
  const knightFrom = a => {                                  // distance from a, and the square each one was reached from
    const d = new Array(64).fill(-1), from = new Array(64).fill(-1); d[a] = 0; const q = [a];
    for (let i = 0; i < q.length; i++) { const s = q[i]; KJ.forEach(([y, x]) => { const Y = (s >> 3) + y, X = (s & 7) + x; if (inb(Y, X) && d[Y * 8 + X] < 0) { d[Y * 8 + X] = d[s] + 1; from[Y * 8 + X] = s; q.push(Y * 8 + X); } }); }
    return { d, from };
  };
  const knightDist = (a, b) => knightFrom(a).d[b];
  const knightPath = (a, b) => { const { from } = knightFrom(a), p = [b]; while (p[0] !== a) p.unshift(from[p[0]]); return p; };
  const bishopMoves = (a, b) => dark(a) !== dark(b) ? 'never' : a === b ? 0 : diag(a, b) ? 1 : 2;
  const bishopMid = (a, b) => { for (let c = 0; c < 64; c++) if (diag(a, c) && diag(c, b)) return c; };
  const between = (a, b) => {                                // squares strictly between two squares on one line, else null
    const dy = (b >> 3) - (a >> 3), dx = (b & 7) - (a & 7);
    if (a === b || (dy && dx && Math.abs(dy) !== Math.abs(dx))) return null;
    const step = Math.sign(dy) * 8 + Math.sign(dx), out = [];
    for (let s = a + step; s !== b; s += step) out.push(s);
    return out;
  };
  const straight = (a, b) => (a >> 3) === (b >> 3) || (a & 7) === (b & 7);
  /* can the rook, bishop or queen on a see square b along its lines? */
  const sees = (cells, a, b) => {
    const t = Math.abs(cells[a]), btw = between(a, b); if (!btw) return false;
    return (straight(a, b) ? t === 4 || t === 5 : t === 3 || t === 5) && btw.every(s => !cells[s]);
  };

  /* ----- one question ----- */
  const rand = (rnd, n) => Math.floor(rnd() * n), sq64 = rnd => rand(rnd, 64);
  const anyPiece = rnd => pick([1, -1], rnd) * (1 + rand(rnd, 5));
  const gens = {
    color: (L, rnd) => { const a = sq64(rnd); return { a, text: 'Is <b>' + sqName(a) + '</b> a light or a dark square?', opts: ['light', 'dark'], ans: dark(a) ? 'dark' : 'light', mark: {}, why: sqName(a) + ' is ' + (dark(a) ? 'dark' : 'light') + '.' }; },
    diag: (L, rnd) => {
      const a = sq64(rnd), yes = rnd() < 0.5; let b = a; while (b === a || diag(a, b) !== yes) b = sq64(rnd);
      return { a, b, text: 'Are <b>' + sqName(a) + '</b> and <b>' + sqName(b) + '</b> on the same diagonal?', opts: ['yes', 'no'], ans: yes ? 'yes' : 'no', mark: yes ? Object.fromEntries(between(a, b).map(s => [s, '#3a3'])) : {}, why: yes ? 'Same diagonal.' : 'Not on one diagonal.' };
    },
    bishop: (L, rnd) => {
      const want = pick(['1', '2', 'never'], rnd), a = sq64(rnd); let b = a; while (b === a || String(bishopMoves(a, b)) !== want) b = sq64(rnd);
      const mid = want === '2' ? bishopMid(a, b) : null;
      return { a, b, text: 'Fewest moves for a bishop from <b>' + sqName(a) + '</b> to <b>' + sqName(b) + '</b>?', opts: ['1', '2', 'never'], ans: want, mark: mid != null ? { [mid]: '#3a3' } : {}, why: want === 'never' ? 'A bishop never changes square colour.' : want === '1' ? 'One move along the diagonal.' : 'Two moves, for example through ' + sqName(mid) + '.' };
    },
    knight: (L, rnd) => {
      const d = 1 + rand(rnd, knightMax(L)); let a, cand = [];
      for (let t = 0; t < 60 && !cand.length; t++) { a = sq64(rnd); cand = knightFrom(a).d.map((x, i) => x === d ? i : -1).filter(i => i >= 0); }
      if (!cand.length) cand = knightFrom(a).d.map((x, i) => x === 1 ? i : -1).filter(i => i >= 0);
      const b = pick(cand, rnd), path = knightPath(a, b);
      return { a, b, text: 'Fewest knight moves from <b>' + sqName(a) + '</b> to <b>' + sqName(b) + '</b>?', opts: ['1', '2', '3', '4', '5'], ans: String(path.length - 1), mark: Object.fromEntries(path.slice(1, -1).map(s => [s, '#3a3'])), why: 'Route: ' + path.map(sqName).join(' → ') + '.' };
    },
    /* a rook, bishop or queen and a few other pieces: half the time the target is on its line and clear, then blocked, or off its lines */
    sight: (L, rnd) => {
      const cells = BLANK(), t = pick([3, 4, 5], rnd), a = sq64(rnd); cells[a] = t * pick([1, -1], rnd);
      const onLine = []; for (let s = 0; s < 64; s++) { const btw = between(a, s); if (btw && btw.length && (t === 5 || (t === 4) === straight(a, s))) onLine.push(s); }
      if (!onLine.length) return gens.sight(L, rnd);
      const roll = rnd(); let b;
      if (roll < 0.2) { do b = sq64(rnd); while (b === a || onLine.includes(b)); } else b = pick(onLine, rnd);
      const btw = between(a, b) || [];
      if (roll >= 0.2 && roll < 0.5) cells[pick(btw, rnd)] = anyPiece(rnd);               // a blocker on the line
      for (let n = pieces(L) - 1 - (cells.some((c, i) => c && i !== a) ? 1 : 0); n > 0; n--) { const s = sq64(rnd); if (s !== a && s !== b && !cells[s] && !(roll >= 0.5 && btw.includes(s))) cells[s] = anyPiece(rnd); }
      const ans = sees(cells, a, b) ? 'yes' : 'no', blocker = btw.find(s => cells[s]), others = cells.map((c, i) => c && i !== a ? cap(who(c)) + ' ' + sqName(i) : null).filter(Boolean);
      return { a, b, cells, text: '<b>' + cap(who(cells[a])) + ' on ' + sqName(a) + '.</b> ' + (others.length ? others.join(', ') + '. ' : '') + 'Can the ' + who(cells[a]).split(' ')[1] + ' see <b>' + sqName(b) + '</b>?', opts: ['yes', 'no'], ans, mark: Object.assign(Object.fromEntries(btw.map(s => [s, ans === 'yes' ? '#3a3' : '#999'])), blocker != null ? { [blocker]: '#d33' } : {}), why: ans === 'yes' ? 'Nothing in the way.' : blocker != null ? 'Blocked on ' + sqName(blocker) + '.' : 'Not on one of its lines.' };
    }
  };
  /* type 'mixed' draws from what the level allows; a named type is always that type */
  const gen = (L, type, rnd) => {
    const t = type && type !== 'mixed' && gens[type] ? type : pick(kinds(L), rnd), q = gens[t](L, rnd);
    return Object.assign(q, { t, cells: q.cells || BLANK() });
  };

  /* ----- pace: times = the last right-answer ms of one question type ----- */
  const median = a => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), m = s.length >> 1; return s.length & 1 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const addTime = (times, ms) => (Array.isArray(times) ? times : []).concat(ms).slice(-cfg().paceN);
  const paceOf = times => { const t = Array.isArray(times) ? times : [], calibrated = t.length >= cfg().calibrateN; return { n: t.length, calibrated, paceMs: calibrated ? median(t) : null }; };
  /* ms to answer one question; 0 = untimed (a run while learning the pace) */
  const windowFor = (mode, times, L) => {
    const c = cfg(), pc = paceOf(times);
    if (!pc.calibrated) return mode === 'run' ? 0 : windowMs(L);
    if (mode === 'run' && !c.timedRun) return 0;   // timed run after calibration; off = stays untimed
    return Math.round(Math.max(c.windowMin * 1000, Math.min(c.windowMax * 1000, pc.paceMs * c.pushFactor)));
  };

  /* ----- scoring: accuracy x speed against the player's own pace (x share of expected answers in a sprint); unanswered questions at the end of a sprint do not count (Leif, Nov 10) ----- */
  /* slow = median of this round's right-answer times / pace (timeouts and misses left out); null = no pace yet */
  const speed = slow => { const f = cfg().slowFloor; return slow == null || slow <= 1 ? 1 : slow >= 2 ? f : 1 - (1 - f) * (slow - 1); };
  /* share of the answers a sprint expects: secs at the player's window (pace x pushFactor), else sprintTarget */
  const volume = (answered, secs, paceMs) => clamp(answered / (paceMs ? secs * 1000 / (paceMs * cfg().pushFactor) : cfg().sprintTarget));
  const scoreOf = (mode, right, wrong, slow, vol) => {
    const c = cfg(), n = right + wrong, acc = n ? right / n : 0, sp = mode === 'sprint', v = sp && vol != null ? vol : 1;
    return { acc, vol: v, score: clamp(acc * speed(slow) * v), ok: n > 0 && acc >= (sp ? c.sprintPass : c.runPass) && (!sp || v >= c.sprintMinShare) };
  };

  /* ----- the game ----- */
  const sight = {
    id: 'sight', name: 'Square Vision', icon: '', skill: 'visualization', levels: 10, step: 100,
    desc: 'Questions with no board: square colours, diagonals, bishop paths, line of sight, knight jumps. A 60 s sprint or a 20-question run.',
    make(L, rnd, seed) { return { level: L, seed, mode: store('mode', 'run'), type: store('type', 'mixed'), boards: boards(), secs: cfg().sprintSecs }; },
    mount(host, it, done) {
      let qt = null, ft = null, tk = null, answer = null, goOn = null;
      const clean = () => { clearTimeout(qt); clearTimeout(ft); clearInterval(tk); };
      const top = () => '<div class="row" style="gap:6px;margin-bottom:6px;flex-wrap:wrap"><button class="' + (it.mode === 'sprint' ? 'pri' : 'ib') + '" data-tm="sprint">Sprint ' + it.secs + ' s</button><button class="' + (it.mode === 'run' ? 'pri' : 'ib') + '" data-tm="run">Run of ' + cfg().runLen + '</button><select data-ty="1">' + TYPES.map(t => '<option value="' + t + '"' + (t === it.type ? ' selected' : '') + '>' + LABEL[t] + '</option>').join('') + '</select>' + BS.kit.multi.select(it.boards || 1, cfg().boardsMax) + '<span class="small mute sv-s" style="margin-left:auto"></span></div><div class="small mute sv-p" style="margin-bottom:6px"></div><div class="sv-b"></div>';
      const restart = () => { clean(); answer = null; it = sight.make(it.level, BS.rng(it.seed), it.seed); start(); };
      host.onclick = e => {
        const m = e.target.closest('[data-tm]'); if (m) { if (m.dataset.tm !== it.mode) { put('mode', m.dataset.tm); restart(); } return; }
        if (e.target.closest('[data-nx]') && goOn) return goOn();
        const v = e.target.closest('[data-v]'); if (v && answer) answer(v.dataset.v, +v.dataset.k || 0);
      };
      host.onchange = e => { if (e.target.dataset.ty) { put('type', e.target.value); restart(); } else if (e.target.dataset.bd) { put('boards', +e.target.value); restart(); } };
      const start = () => {
        host.innerHTML = top(); const body = host.querySelector('.sv-b'), stat = host.querySelector('.sv-s'), pl = host.querySelector('.sv-p'), c = cfg();
        let pace = store('pace', {}); if (!pace || typeof pace !== 'object' || Array.isArray(pace)) pace = {};   // { type: [right-answer ms] }
        let pc = null, win = 0, slots = [], tl = 0; const rels = [], paces = [], bd = it.boards || 1, cs = c.boardContrast;   // slots = the 1 to 3 questions up at once   // this round: right time / pace, and the pace of each answered question
        const paceLine = () => { const L = it.type === 'mixed' && q ? ' for ' + LABEL[q.t].toLowerCase() : ''; pl.textContent = !win ? 'Untimed: learning your pace' + L + ' (' + Math.min(pc.n, c.calibrateN) + ' of ' + c.calibrateN + ').' : 'Time per square' + L + ': ' + (win / 1000).toFixed(1) + ' s' + (pc.calibrated ? ', set from your pace.' : '.'); };
        let k = 0, n = 0, right = 0, wrong = 0, ms = 0, q = null, t0 = 0, over = false, end = it.mode === 'sprint' ? Date.now() + it.secs * 1000 : 0;
        const rc = BS.race ? BS.race.live('sight', end ? it.type : 'run:' + it.type, body.insertAdjacentElement('beforebegin', document.createElement('div'))) : null;   // P8 ghost race
        const tick = () => { const left = end ? Math.max(0, Math.ceil((end - Date.now()) / 1000)) : null; stat.textContent = (left != null ? left + ' s' : Math.min(n + 1, c.runLen) + ' of ' + c.runLen) + ' · ' + right + ' right'; if (end && !left) finish(); };
        /* keep = the last answer board is up: the summary goes above it, so the last miss is seen too */
        const finish = keep => {
          if (over) return; over = true; clean(); answer = null; goOn = null;
          const slow = rels.length ? median(rels) : null, r = scoreOf(it.mode, right, wrong, slow, volume(n, it.secs, median(paces))), pct = x => Math.round(x * 100) + '%';
          const why = [speed(slow) < 1 ? 'slower than your pace' : '', r.vol < 1 ? 'fewer answers than expected' : ''].filter(Boolean).join(', ');
          const note = right + ' of ' + n + ' right (' + pct(r.acc) + ').' + (slots.some(x => !x.done) ? ' The last question did not count.' : '') + (pct(r.score) !== pct(r.acc) ? ' Score ' + pct(r.score) + (why ? ', ' + why : '') + '.' : '');
          const html = '<div class="small" style="margin-bottom:6px"><b>' + (it.mode === 'sprint' ? 'Time!' : 'Done.') + '</b> ' + note + (rc ? rc.finish() : '') + '</div>';
          if (keep) body.insertAdjacentHTML('afterbegin', html); else body.innerHTML = html;
          done({ ok: r.ok, ms, score: r.score, note, knobs: { mode: it.mode, type: it.type, knightMax: knightMax(it.level), windowS: win / 1000, untimed: !win, paceMs: median(paces), questions: n, right, wrong } });
        };
        const qHtml = (x, j) => '<div style="font-size:18px;margin:10px 0">' + x.text + '</div><div class="row" style="gap:6px;flex-wrap:wrap">' + x.opts.map(o => '<button class="ib" data-v="' + o + '" data-k="' + j + '" style="min-width:64px">' + o + '</button>').join('') + '</div>';
        const ask = () => {
          if (over) return; if (it.mode === 'run' && n >= c.runLen) return finish();
          slots = []; for (let j = groupSize(it.mode, bd, n, c.runLen); j > 0; j--) { const x = gen(it.level, it.type, BS.rng(it.seed + (k++) * 7919)); slots.push({ q: x, pc: paceOf(pace[x.t]), win: windowFor(it.mode, pace[x.t], it.level), done: false, ok: false }); }
          q = slots[0].q; pc = slots[0].pc; win = slots.every(x => x.win) ? slots.reduce((a, x) => a + x.win, 0) : 0; paceLine(); t0 = tl = Date.now(); tick();   // a group gets the sum of its windows; untimed if any one is
          if (over) return;   // tick() above can end the sprint; do not draw a question over the summary
          body.innerHTML = '<div class="small mute">No board, picture it.</div>' + BS.kit.multi.wrap(slots.map((x, j) => BS.kit.multi.section(j, (bd > 1 ? '<div class="small" style="margin-top:8px"><b>Question ' + (j + 1) + '.</b></div>' : '') + '<div class="sv-q">' + qHtml(x.q, j) + '</div>')).join(''));
          if (win) qt = setTimeout(() => slots.forEach((x, j) => answer(null, j)), win);
        };
        goOn = ask;
        answer = (v, j) => {
          const sl = slots[j]; if (over || !sl || sl.done) return; sl.done = true; const cur = sl.q, ok = sl.ok = v === cur.ans, now = Date.now(), dt = now - t0; ms += now - tl; tl = now; n++; if (ok) right++; else wrong++; if (rc) rc.mark(right - wrong);
          if (sl.pc.calibrated) { paces.push(sl.pc.paceMs); if (ok) rels.push(dt / sl.pc.paceMs); }
          if (ok) { pace[cur.t] = addTime(pace[cur.t], dt); put('pace', pace); }
          const mark = Object.assign({}, cur.mark, { [cur.a]: '#38f' }); if (cur.b != null) mark[cur.b] = '#38f';
          const shown = cur.cells.slice(); if (!shown[cur.a] && (cur.t === 'bishop' || cur.t === 'knight')) shown[cur.a] = cur.t === 'bishop' ? 3 : 2;
          const box = body.querySelector('[data-k="' + j + '"] .sv-q'); view(box, shown, '<b style="color:' + (ok ? '#3a3' : '#d33') + '">' + (v == null ? 'Out of time.' : ok ? 'Right.' : 'Wrong, it was ' + cur.ans + '.') + '</b> ' + cur.why, { mark });
          if (bd > 1) { box.querySelector('.bs-fb').style.filter = BS.kit.multi.filter(j, cs).slice(7); BS.kit.multi.min44(box); }
          if (slots.some(x => !x.done)) return; clearTimeout(qt);
          if (it.mode === 'run' && n >= c.runLen) return finish(true);
          const miss = slots.some(x => !x.ok);
          if (miss && !win) { body.insertAdjacentHTML('beforeend', '<div class="row" style="margin-top:8px"><button class="pri" data-nx="1">Next</button></div>'); tick(); return; }   // untimed: a miss waits for Next, time to think it over (Leif, Nov 10)
          const hold = miss ? BS.config.kit.wrongHoldMs || c.flashMs : c.flashMs;   // a wrong answer stays up longer; the sprint clock waits
          if (end && c.holdPausesClock) end += hold; tick(); ft = setTimeout(ask, hold);   // holdPausesClock false (a headless test) lets a short sprint end
        };
        tk = setInterval(tick, 250); ask();
      };
      start();
      return () => { clean(); answer = null; host.onclick = null; host.onchange = null; };
    }
  };

  BS.register(sight);
  BS.sightLogic = { groupSize, boards, bishopMoves, knightDist, sees, scoreOf, speed, volume, median, addTime, paceOf, windowFor, knightMax, windowMs, kinds, gen };
})();
