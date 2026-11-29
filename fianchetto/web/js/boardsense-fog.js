// Board Sense game: Fog Board. A real game against the built-in engine. A block of squares is hidden: the pieces on it still exist and move, you just cannot see them.
// You may start a move on any square, even a foggy one (a piece you remember). A move that fails because of something in the fog is a memory error: it is rejected, flashed amber and counted.
// Every few plies the fog moves. Now and then play pauses with a question: "what is under the fog on e5?" or "tap every one of your pieces in the fog". A wrong answer costs clock time.
// Not Fog of War (chess-variants.js): that hides the enemy from the player's own piece view; this hides squares and tests memory of the board.
// Pure logic is in BS.fog (self-check: node tools/fog-test.js). Numbers: BoardSense.config.fog.
(function () {
  const BS = window.BoardSense; if (!BS || !BS.kit) return;
  BS.addConfig('fog', {
    sizes: { '2x2': { w: 2, h: 2 }, '3x3': { w: 3, h: 3 }, quadrant: { w: 4, h: 4 }, half: { w: 8, h: 4 } },   // fog blocks, in squares (half: 4 ranks, or 4 files when turned)
    levels: [                                                    // by level 1-10: fog size; plies between fog moves; engine strength (Elo given to Chess.think)
      { size: '2x2', moveEvery: 8, elo: 500 }, { size: '2x2', moveEvery: 8, elo: 600 }, { size: '2x2', moveEvery: 7, elo: 700 },
      { size: '3x3', moveEvery: 6, elo: 800 }, { size: '3x3', moveEvery: 6, elo: 900 },
      { size: 'quadrant', moveEvery: 5, elo: 1000 }, { size: 'quadrant', moveEvery: 4, elo: 1100 }, { size: 'quadrant', moveEvery: 4, elo: 1200 },
      { size: 'half', moveEvery: 3, elo: 1350 }, { size: 'half', moveEvery: 3, elo: 1500 }],
    askEvery: 6, askChance: 0,                                   // a question is possible every askEvery plies, with this chance (0 = no questions: Leif, the fog game alone is enough)
    mineShare: 0.35,                                             // share of questions that are "tap every one of your pieces in the fog" (when you have one there)
    underOccupied: 0.6,                                          // share of "what is on e5?" questions that pick a square with a piece on it
    penaltyMs: 10000,                                            // taken off your clock for a wrong answer
    errorPenalty: 0.1, okScore: 0.85,                            // score: memory accuracy minus this per memory error; a round is ok from okScore
    moveGap: 2,                                                  // a moved fog is at least this many squares from where it was
    clockMs: 300000, incMs: 2000,                                // your clock and the bonus per move (the engine has the same)
    engineMs: 300, engineDelayMs: 350,                           // think budget; pause before the engine moves so you see the board change
    maxPlies: 300,                                               // game is drawn after this many plies
    flashMs: 900                                                 // amber flash on a memory error
  });
  const { esc, NAME, sqName, cellsFromFen, fit, sideName, pick } = BS.kit;
  const { attackers, nearMiss } = BS.kit.mem;
  const cfg = () => BS.config.fog;
  const C = () => window.Chess;
  const LET = { 1: 'p', 2: 'n', 3: 'b', 4: 'r', 5: 'q', 6: 'k' };

  /* ----- pure ----- */
  const dims = (name, o) => { const s = cfg().sizes[name]; if (!s) throw new Error('Unknown fog size ' + name); return o === 'f' && s.w !== s.h ? { w: s.h, h: s.w } : { w: s.w, h: s.h }; };
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  /* squares (0-63, a8 = 0) of a fog block; the anchor { x, y, o } is the top-left corner (x file, y row from the top) and is pulled back on the board */
  const region = (name, a) => {
    a = a || {}; const d = dims(name, a.o), x = clamp(Math.round(a.x || 0), 0, 8 - d.w), y = clamp(Math.round(a.y || 0), 0, 8 - d.h), out = [];
    for (let j = 0; j < d.h; j++) for (let i = 0; i < d.w; i++) out.push((y + j) * 8 + x + i);
    return out.sort((p, q) => p - q);
  };
  const anchorOf = reg => {
    const xs = reg.map(s => s & 7), ys = reg.map(s => s >> 3), x = Math.min(...xs), y = Math.min(...ys);
    return { x, y, o: Math.max(...xs) - x === 7 || (Math.max(...xs) - x + 1) === (Math.max(...ys) - y + 1) ? 'r' : 'f' };
  };
  /* a new anchor for the same size, at least moveGap squares from the old one, on the board */
  const move = (reg, name, rnd) => {
    const cur = anchorOf(reg), d = dims(name, cur.o), opts = [];
    for (let y = 0; y <= 8 - d.h; y++) for (let x = 0; x <= 8 - d.w; x++) if (Math.max(Math.abs(x - cur.x), Math.abs(y - cur.y)) >= cfg().moveGap) opts.push({ x, y, o: cur.o });
    return pick(opts, rnd);
  };
  const visible = (cells, reg) => { const out = cells.slice(); reg.forEach(s => { out[s] = 0; }); return out; };
  const cellsFen = (cells, side) => {
    let f = ''; for (let r = 0; r < 8; r++) { let e = 0; for (let c = 0; c < 8; c++) { const p = cells[r * 8 + c]; if (!p) { e++; continue; } if (e) { f += e; e = 0; } const l = LET[Math.abs(p)]; f += p > 0 ? l.toUpperCase() : l; } if (e) f += e; if (r < 7) f += '/'; }
    return f + ' ' + (side > 0 ? 'w' : 'b') + ' - - 0 1';
  };
  const between = (a, b) => {
    const dx = (b & 7) - (a & 7), dy = (b >> 3) - (a >> 3); if (!(dx === 0 || dy === 0 || Math.abs(dx) === Math.abs(dy)) || (!dx && !dy)) return [];
    const n = Math.max(Math.abs(dx), Math.abs(dy)), sx = Math.sign(dx), sy = Math.sign(dy), out = [];
    for (let i = 1; i < n; i++) out.push(((a >> 3) + sy * i) * 8 + (a & 7) + sx * i); return out;
  };
  /* move = { from, to, promo?, fen? }. fen (the real position) gives castling rights and en passant. True: illegal in the real position AND the fog is part of the reason. */
  const memoryError = (cells, reg, mv) => {
    const inFog = s => reg.includes(s), piece = cells[mv.from];
    let pos; try { pos = new (C().Pos)().setFen(mv.fen || cellsFen(cells, piece ? Math.sign(piece) : 1)); } catch (e) { pos = null; }
    if (!piece) return inFog(mv.from);
    if (pos) {
      const hit = pos.legal().some(m => (m & 63) === mv.from && ((m >> 6) & 63) === mv.to && (!mv.promo || ((m >> 12) & 7) === mv.promo));
      if (hit) return false;
    }
    if (inFog(mv.from) || inFog(mv.to)) return true;
    let path = between(mv.from, mv.to);
    if (Math.abs(piece) === 6 && Math.abs((mv.to & 7) - (mv.from & 7)) === 2) { const corner = (mv.to & 7) > (mv.from & 7) ? (mv.from | 7) : (mv.from & ~7); path = path.concat(between(mv.from, corner)); }
    if (path.some(inFog)) return true;
    const side = Math.sign(piece), after = cells.slice(); after[mv.to] = piece; after[mv.from] = 0;
    const k = after.indexOf(6 * side); if (k < 0) return false;
    return attackers(after, k, -side).some(inFog);
  };
  /* kind 'under': what is on this fog square? answer = the cell (0 empty, signed piece). kind 'mine': tap each of your pieces in the fog; answer = sorted squares. */
  const question = (cells, reg, side, rnd) => {
    const own = reg.filter(s => cells[s] * side > 0), mineFirst = rnd(), occFirst = rnd();
    if (own.length && mineFirst < cfg().mineShare) return { kind: 'mine', side, answer: own.slice().sort((a, b) => a - b), region: reg.slice() };
    const full = reg.filter(s => cells[s]), empty = reg.filter(s => !cells[s]);
    const from = full.length && (occFirst < cfg().underOccupied || !empty.length) ? full : empty;
    const sq = pick(from, rnd); return { kind: 'under', side, sq, answer: cells[sq], region: reg.slice() };
  };
  const gradeAnswer = (q, a) => q.kind === 'under' ? a === q.answer : Array.isArray(a) && a.length === q.answer.length && q.answer.every(s => a.includes(s)) && a.every(s => q.answer.includes(s));
  const score = (asked, right, memErrors) => {
    const k = cfg(), acc = asked ? right / asked : 1, s = Math.max(0, Math.round((acc - k.errorPenalty * memErrors) * 1000) / 1000);
    return { score: s, ok: s >= k.okScore - 1e-9, accuracy: acc };
  };
  const fogDue = (ply, every) => ply > 0 && ply % every === 0;
  const askDue = (ply, rnd) => ply > 0 && ply % cfg().askEvery === 0 && rnd() < cfg().askChance;
  const levelOf = L => cfg().levels[Math.max(1, Math.min(cfg().levels.length, L)) - 1];

  const fog = { region, anchorOf, move, visible, memoryError, question, gradeAnswer, score, fogDue, askDue, levelOf };
  BS.fog = fog;

  /* ----- the game ----- */
  const fmt = ms => { ms = Math.max(0, ms); const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const AMBER = '#f0a020', BLUE = '#2a8cff';
  const game = {
    id: 'fog', name: 'Fog Board', icon: '', skill: 'visualization', levels: 10, step: 100, systems: ['image'], ownNext: true,
    desc: 'A real game against the engine with a block of the board hidden in fog. The pieces under it are still there. Keep the board in your head; the fog moves, and a move that bumps into a hidden piece counts as a memory error.',
    make(L, rnd, seed) {
      const l = levelOf(L), a = { x: Math.floor(rnd() * 8), y: Math.floor(rnd() * 8), o: rnd() < 0.5 ? 'r' : 'f' };
      return { level: L, size: l.size, moveEvery: l.moveEvery, elo: l.elo, anchor: anchorOf(region(l.size, a)), randomSide: rnd() < 0.5 ? 1 : -1, seed };
    },
    mount(host, it, done) {
      const k = cfg(), Cc = C(), UI = window.ChessUI, rnd = BS.rng((it.seed * 2654435761 + 12345) >>> 0);
      let dead = false, over = false, reg = region(it.size, it.anchor), side = 1, board = null, sel = -1, ply = 0, askPending = false, thinking = false, paused = true, revealed = false;
      let memErrors = 0, asked = 0, right = 0, q = null, tapped = [], qMark = null, flash = null, mine = 0, theirs = 0, last = Date.now(), tick = null;
      const timers = [], later = (f, ms) => { const t = setTimeout(() => { if (!dead) f(); }, ms); timers.push(t); return t; };
      const reps = {}, stops = [], t0 = Date.now();
      host.innerHTML = '<div id="fg-pick" class="card" style="margin:0 0 8px;padding:10px;max-width:520px"><b>Fog Board</b><div class="small mute" style="margin:4px 0 8px">Level ' + it.level + ': fog ' + esc(it.size) + ', moves every ' + it.moveEvery + ' plies, engine about ' + it.elo + '. You may start a move on a foggy square if you remember a piece there. Pick your colour.</div>' +
        '<div class="row" style="gap:6px"><button class="ib" data-c="1">White</button><button class="ib" data-c="-1">Black</button><button class="ib" data-c="0">Random</button></div></div>';
      host.addEventListener('click', host._fc = e => { const b = e.target.closest('#fg-pick [data-c]'); if (!b) return; start(+b.dataset.c || it.randomSide); });
      const msg = t => { const m = host.querySelector('#fg-msg'); if (m) m.innerHTML = t; };
      const cells = () => Array.from(board.pos.b);
      const clocks = () => { const p = host.querySelector('.ckp'); if (!p || !window.ChessClock) return; const eTurn = board.pos.side !== side; window.ChessClock.paint(p, [
        { who: 'Engine (' + it.elo + ')', t: fmt(theirs), on: !over && eTurn && !paused, low: theirs < 30000 }, { who: 'You (' + sideName(side) + ')', t: fmt(mine), on: !over && !eTurn && !paused, low: mine < 30000, sub: asked ? right + ' / ' + asked + ' questions' + (memErrors ? ', ' + memErrors + ' memory error' + (memErrors > 1 ? 's' : '') : '') : (memErrors ? memErrors + ' memory error' + (memErrors > 1 ? 's' : '') : '') }]); };
      /* the board shows only what is outside the fog: pieces on fog squares are taken out of the drawing (they stay in the real position) */
      const post = () => {
        if (!board || revealed) return; const el = board.el; if (!el) return;
        let hideChk = false; try { if (board.pos.inCheck()) { const s = board.pos.side, kq = board.pos.b.indexOf(6 * s); hideChk = attackers(cells(), kq, -s).some(x => reg.includes(x)); } } catch (e) { }
        for (let sq = 0; sq < 64; sq++) {
          const d = el.children[board.flipped ? 63 - sq : sq]; if (!d) continue; const inFog = reg.includes(sq);
          if (inFog) { const co = Array.from(d.querySelectorAll('.co')).map(x => x.outerHTML).join(''); d.className = 'chs ' + (((sq >> 3) + (sq & 7)) & 1 ? 'd' : 'l') + ' fogsq'; d.innerHTML = co + (qMark === sq ? '<span style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:700 28px sans-serif;color:#fff;z-index:2">?</span>' : ''); }
          else if (hideChk) d.classList.remove('chk');
          if (sq === sel) d.classList.add('sel');
          const col = flash && flash.includes(sq) ? AMBER : tapped.includes(sq) ? BLUE : qMark === sq ? BLUE : '';
          d.style.boxShadow = col ? 'inset 0 0 0 4px ' + col : '';
        }
      };
      const redraw = () => { if (board) board.draw(); };
      const clockTick = () => {
        const now = Date.now(), dt = now - last; last = now; if (over || paused || !board) return;
        if (board.pos.side === side) mine -= dt; else theirs -= dt;
        if (mine <= 0) { mine = 0; clocks(); return finish('time'); }
        clocks();
      };
      const end = () => { if (tick) clearInterval(tick); tick = null; };
      const finish = (result, text) => {
        if (over) return; over = true; end(); paused = true; revealed = true; board.who = 0; sel = -1; q = null; qMark = null; tapped = []; flash = null; board.draw(); clocks();
        const abandoned = result === 'resigned', r = score(asked, right, memErrors), ok = abandoned ? false : r.ok;
        const words = { win: 'You won.', loss: 'You lost.', draw: 'Draw.', time: 'You ran out of time.', resigned: 'You stopped the game.' }[result];
        const area = host.querySelector('#fg-ctl');
        area.innerHTML = '<div class="fg-nm"></div><div style="font-size:16px;margin:6px 0"><b>' + words + '</b> ' + (text ? esc(text) : '') + '</div><div class="small">The whole board is shown now. ' + (asked ? 'Memory questions: <b>' + right + ' / ' + asked + '</b>. ' : '') + 'Memory errors: <b>' + memErrors + '</b>. Score: <b>' + Math.round(r.score * 100) + '%</b>' + (abandoned ? ' (stopped early, so it does not count as a pass)' : '') + '.</div>';
        msg('');
        const next = done({ ok, score: abandoned ? Math.min(r.score, k.okScore - 0.01) : r.score, ms: Date.now() - t0, ownNext: true, note: asked ? 'Questions ' + right + ' / ' + asked + ', memory errors ' + memErrors + '.' : 'No questions asked, memory errors ' + memErrors + '.',
          knobs: { size: it.size, moveEvery: it.moveEvery, strength: it.elo, result, memErrors, asked, right } });
        const nm = area.querySelector('.fg-nm');
        if (asked) stops.push(nearMiss(nm, { right, total: asked, onNext: next })); else { nm.innerHTML = '<button class="pri">Next</button>'; nm.querySelector('button').onclick = () => next(); }
      };
      const gameEnd = () => {
        const p = board.pos, legal = p.legal();
        if (!legal.length) { const youMated = p.side === side; return finish(p.inCheck() ? (youMated ? 'loss' : 'win') : 'draw', p.inCheck() ? 'Checkmate.' : 'Stalemate.'); }
        const key = p.key(); reps[key] = (reps[key] || 0) + 1;
        if (reps[key] >= 3) return finish('draw', 'Repeated position.');
        if (p.half >= 100) return finish('draw', 'Fifty moves without a capture or pawn move.');
        if (ply >= k.maxPlies) return finish('draw', 'Move limit.');
        return false;
      };
      const afterPly = () => {
        ply++; if (fogDue(ply, it.moveEvery)) { reg = region(it.size, move(reg, it.size, rnd)); msg('The fog moved.'); }
        if (askDue(ply, rnd)) askPending = true;
        if (gameEnd()) return;
        if (board.pos.side === side) yourTurn(); else engineTurn();
      };
      const yourTurn = () => {
        sel = -1; board.who = 0; redraw();
        if (askPending && !over) { askPending = false; return ask(); }
        paused = false; last = Date.now(); clocks();
      };
      const engineTurn = () => {
        paused = false; thinking = true; last = Date.now(); clocks(); redraw();
        later(() => {
          const st = Date.now(); const r = BS.kit.playout.reply(board.pos, it.elo, k.engineMs);
          theirs = Math.max(0, theirs - (Date.now() - st)) + k.incMs; thinking = false;
          if (!r || !r.move) return finish('draw', 'The engine has no move.'); board.play(r.move); afterPly();
        }, k.engineDelayMs);
      };
      /* ----- questions ----- */
      const ask = () => {
        paused = true; q = question(cells(), reg, side, rnd); tapped = []; clocks(); const area = host.querySelector('#fg-q');
        if (q.kind === 'under') {
          qMark = q.sq; area.innerHTML = '<div class="card" style="margin:8px 0;padding:10px;max-width:520px"><b>What is on ' + sqName(q.sq) + '?</b> <span class="mute small">(the square marked ?; your clock is stopped)</span>' + BS.kit.mem.palette('data-qa', null, 'Empty') + '</div>';
        } else {
          qMark = null; area.innerHTML = '<div class="card" style="margin:8px 0;padding:10px;max-width:520px"><b>Tap every one of your pieces that is in the fog.</b> <span class="mute small">Then press Done. (Your clock is stopped; none? press Done.)</span><div class="row" style="margin-top:6px"><button class="pri" data-qd="1">Done</button></div></div>';
        }
        redraw();
      };
      const answer = a => {
        if (!q) return; asked++; const okA = gradeAnswer(q, a); if (okA) right++; else mine = Math.max(1, mine - k.penaltyMs);
        const truth = q.kind === 'under' ? (q.answer ? (q.answer > 0 ? 'white ' : 'black ') + NAME[Math.abs(q.answer)] : 'nothing') + ' on ' + sqName(q.sq) : q.answer.length ? q.answer.map(sqName).join(', ') : 'none of yours';
        host.querySelector('#fg-q').innerHTML = ''; q = null; qMark = null; tapped = [];
        msg((okA ? '<b style="color:#3a3">Right.</b> ' : '<b style="color:#d33">Wrong, ' + Math.round(k.penaltyMs / 1000) + ' s off your clock.</b> ') + 'It was ' + esc(truth) + '. Your move.');
        paused = false; last = Date.now(); redraw(); clocks();
      };
      host.addEventListener('click', host._fq = e => {
        const a = e.target.closest('[data-qa]'); if (a && q && q.kind === 'under') return answer(+a.getAttribute('data-qa'));
        if (e.target.closest('[data-qd]') && q && q.kind === 'mine') return answer(tapped.slice());
        if (e.target.closest('#fg-resign') && !over) finish('resigned');
      });
      /* ----- your moves ----- */
      const tryMove = (from, to) => {
        const p = board.pos, legal = p.legal(), cand = legal.filter(m => (m & 63) === from && ((m >> 6) & 63) === to);
        if (cand.length) { const m = cand.find(x => ((x >> 12) & 7) === 5) || cand[0]; sel = -1; board.who = 0; board.play(m); msg(''); mine += k.incMs; return afterPly(); }
        const mv = { from, to, fen: p.fen() };
        if (memoryError(cells(), reg, mv)) {
          memErrors++; flash = [from, to]; sel = -1; msg('<b style="color:#c80">Memory error.</b> That move does not work: something in the fog is not where you thought.'); clocks(); redraw();
          later(() => { flash = null; redraw(); }, k.flashMs); return;
        }
        sel = -1; board.shake(); msg('That is not a legal move.'); redraw();
      };
      const click = sq => {
        if (over || paused || thinking || !board || board.pos.side !== side) return;
        const c = cells(), mineP = c[sq] * side > 0, fogged = reg.includes(sq);
        if (sel < 0) { if (mineP || fogged) { sel = sq; redraw(); } return; }
        if (sq === sel) { sel = -1; return redraw(); }
        if (mineP && !fogged) { sel = sq; return redraw(); }
        tryMove(sel, sq);
      };
      const qclick = sq => { if (!q || q.kind !== 'mine') return false; if (!reg.includes(sq)) return true; const i = tapped.indexOf(sq); if (i >= 0) tapped.splice(i, 1); else tapped.push(sq); redraw(); return true; };
      /* ----- start ----- */
      const start = c => {
        side = c; mine = k.clockMs; theirs = k.clockMs;
        host.innerHTML = '<div class="small" id="fg-msg" style="min-height:20px;margin-bottom:4px">You are ' + sideName(side) + '. Fog ' + esc(it.size) + ' moves every ' + it.moveEvery + ' plies.</div><div class="ckw"><div class="ckp"></div><div class="bs-fb fg-b"></div></div><div id="fg-q"></div><div id="fg-ctl" style="margin-top:8px"><button class="ib" id="fg-resign">Resign (stop this game)</button></div>';
        const bd = host.querySelector('.fg-b'); fit(bd); board = new UI.Board(bd);
        const orig = board.draw; board.draw = () => { orig(); post(); };
        board.el.addEventListener('pointerdown', ev => { const s = ev.target.closest && ev.target.closest('.chs'); if (!s) return; const sq = +s.dataset.s; if (!qclick(sq)) click(sq); }, true);
        board.set(Cc.START, { who: 0, flipped: side < 0, anim: false });
        paused = true; last = Date.now(); tick = setInterval(() => { if (!dead) clockTick(); }, 200);
        if (board.pos.side === side) { paused = false; clocks(); } else engineTurn();
      };
      return () => { dead = true; end(); timers.forEach(clearTimeout); stops.forEach(f => { try { f(); } catch (e) { } }); host.removeEventListener('click', host._fc); host.removeEventListener('click', host._fq); try { if (board) board.destroy(); } catch (e) { } };
    }
  };
  BS.register(game);
})();
