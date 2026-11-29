// Board Sense game: Spaced Tactic Sets, shown as Smart Tactics in the Puzzles tab (web/js/smart-tactics.js; the game id stays 'tactic'). Shared helpers come from boardsense-kit.js; the rating, repeats and daily card from boardsense.js.
(function () {
  const BS = window.BoardSense; if (!BS || !BS.kit) return;
  const { CS, esc, LET, NAME, sqName, piece, cellsFromFen, shuffle, pool, START_FEN, fit, grid, sideName, pick, BLANK, KJ, inb, who, view, randPos, thin, picker, flashIt, C, GLYPH } = BS.kit;
  /* ================= Spaced Tactic Sets ================= */
  const rank = p => p.r || ({ easy: 0, medium: 3, hard: 6 }[p.l] || 3) + (p.k || 1);
  // The Lichess subset (web/data/puzzles.json) when it loads; the built-in puzzles otherwise (no server, file missing, offline).
  let bank = null;
  try { fetch('/web/data/puzzles.json').then(r => r.ok ? r.json() : null).then(j => { if (j && Array.isArray(j.puzzles) && j.puzzles.length) bank = j.puzzles; }).catch(() => { }); } catch (e) { }
  const all = () => bank || window.CHESS_PUZZLES || [];
  const items = () => bank ? bank.map((p, i) => ({ p, i })) : pool();
  /* pure parts (tested in tools/tactic-test.js) */
  const grade = o => !o.solved ? 'fail' : o.wrong || o.hinted || o.ms > BS.config.tactic.fastMs ? 'slow' : 'fast';
  /* one plain line on why the first move works, from the puzzle's theme (p.t) and its move text (p.x); no engine, no AI */
  const WHY = { 'Back-rank mate': 'it mates on the back rank, where the king is boxed in by its own pawns', Interference: 'it blocks the line between two enemy pieces and cuts off a defender', Fork: 'one piece attacks two targets at once and only one can be saved', Deflection: 'it pulls a defender away from what it was guarding', 'Quiet move': 'a quiet move sets up a threat that cannot be stopped', 'Arabian mate': 'rook and knight trap the king in the corner', 'Hanging piece': 'an enemy piece is undefended, so it can simply be taken', 'Advanced pawn': 'the far-advanced pawn is about to promote', 'Smothered mate': 'the king is boxed in by its own pieces and a knight gives mate', 'Discovered attack': 'moving one piece unmasks an attack from the piece behind it', 'Hook mate': 'rook, knight and pawn combine to mate the king on the edge', 'Double check': 'two pieces give check at once, so the king has to move', Skewer: 'a valuable piece is attacked, and when it moves the piece behind it falls', Attraction: 'it lures an enemy piece onto a square where it can be hit', Intermezzo: 'an in-between move comes before the expected recapture', Sacrifice: 'giving up material now opens the way to a bigger gain', Pin: 'a pinned piece cannot move without exposing something worth more', Promotion: 'the pawn promotes and changes the material', 'Defensive move': 'it stops the threat against you', 'X-ray': 'a piece works through another piece along the same line', Zugzwang: 'every move the opponent has makes things worse', 'Trapped piece': 'the enemy piece has no safe square and is lost', 'Exposed king': 'the king has little cover, so checks and threats come fast', Clearance: 'it clears a square or line for another piece', 'Capturing the defender': 'it removes the piece guarding a target, which then falls', Endgame: 'it is the endgame technique that makes progress' };
  const why = p => { if (!p) return ''; const m = /^Mate in (\d)/.exec(p.t || ''), x = p.x || '', r = m ? 'it forces checkmate in ' + m[1] : WHY[p.t] || (/#/.test(x) ? 'it is checkmate' : /x/.test(x) ? 'it wins material by capturing' : /\+/.test(x) ? 'it gives check and keeps the initiative' : 'it creates a threat the opponent cannot meet'); return 'Why it works: ' + r + '.'; };
  /* P14: points left (0-100) after a hint or wrong tries, and what the last step cost; the same scores gradeOf() uses */
  const points = (hinted, wrong) => { const K = BS.config.tactic; return Math.round(100 * (hinted ? K.hintScore : wrong ? K.triesScore : 1)); };
  const cost = (h0, w0, h1, w1) => Math.max(0, points(h0, w0) - points(h1, w1)), costText = n => n > 0 ? '-' + n + (n === 1 ? ' point' : ' points') : 'no more points lost';
  const inBand = (list, b) => { const r = b ? list.filter(p => p.r >= b.lo && p.r <= b.hi) : list; return r.length ? r : list; };   // an empty band falls back to everything
  const gated = (pl, rep0, it) => !!(pl.gate && !rep0 && !(it && it.idx < 0));   // Leif Nov 18: the daily set gates bank puzzles only; one brought in from outside (Daily run, custom set) always plays
  const plan = (rounds, due) => { const K = BS.config.tactic, dk = BS.dayKey(BS._clock.now()), newDone = rounds.filter(r => BS.dayKey(r.t) === dk && !(r.knobs && r.knobs.rep)).length; return { due, newDone, newLeft: Math.max(0, K.dailyNew - newDone), gate: !due && newDone >= K.dailyNew }; };
  /* Mode hook: a mode (Pattern Drift, Curveball) may swap a fresh pick for its own puzzle. Tested in tools/tactic-modes-test.js.
     register({ id, eligible(themeStats, puzzle), swap(puzzle, rnd) -> puzzle | null, score(item, uci, ply) -> 0..1 | null, comeBackMs? }); the rate is BoardSense.config.tactic.modes.<id>.rate (none = off).
     score: 1 = the move is right and play goes on; below 1 ends the round with that score (0 = a miss); null = normal scoring. comeBackMs: a round that scores under 1 returns after that long. */
  let modes = [], panels = [], lastSwap = false;
  const mode = id => modes.find(m => m.id === id);
  const tacticModes = {
    register(m) { if (!m || !m.id) throw new Error('a mode needs an id'); const i = modes.findIndex(x => x.id === m.id); if (i < 0) modes.push(m); else modes[i] = m; },
    list: () => modes.map(m => m.id),
    pick(puzzle, rnd) {
      if (lastSwap) { lastSwap = false; return null; }          // never two swaps in a row
      const ts = modes.length ? BS.themeStats() : null;
      for (const m of modes) {
        const c = BS.config.tactic.modes[m.id], rate = c && c.rate > 0 ? c.rate : 0;
        if (!rate || !m.eligible(ts, puzzle) || rnd() >= rate) continue;
        const p = m.swap(puzzle, rnd); if (p) { lastSwap = true; return { mode: m.id, p }; }
      }
      return null;
    },
    score(id, item, uci, ply) { const m = mode(id); return m && m.score ? m.score(item, uci, ply) : null; },
    comeBack: id => { const m = mode(id); return m && m.comeBackMs || 0; },
    knobs: (item, base) => item && item.mode ? { mode: item.mode, theme: item.p.t, base } : {},
    /* a mode adds its own stats panel to the Spaced Tactics screen: addPanel(id, draw(el, themeStats)); drawn under the puzzle, in the order added */
    addPanel(id, draw) { if (!id || typeof draw !== 'function') throw new Error('addPanel needs an id and a draw function'); const i = panels.findIndex(x => x.id === id); if (i < 0) panels.push({ id, draw }); else panels[i] = { id, draw }; },
    panels: () => panels.map(x => x.id),
    drawPanels(host) { if (!host) return; host.innerHTML = ''; if (!panels.length) return; const ts = BS.themeStats(); for (const p of panels) { const el = (host.ownerDocument || document).createElement('div'); el.className = 'bs-mpanel'; el.dataset.mode = p.id; host.appendChild(el); try { p.draw(el, ts); } catch (e) { el.textContent = ''; } } },
    _reset() { lastSwap = false; }, _clear() { modes = []; panels = []; lastSwap = false; }
  };
  /* the three knobs live in the store; the defaults come from the config */
  const opts = () => { const K = BS.config.tactic, d = { lo: K.bandLo, hi: K.bandHi, hide: false, limit: K.limitSecs, practice: true }; try { const s = window.ChessApp && ChessApp.store ? ChessApp.store.get('bs-tactic', null) : null; Object.assign(d, s); if (s && s.lo === 800 && s.hi === 2400) { d.lo = K.bandLo; d.hi = K.bandHi; }   // Leif Nov 18: the settings box saves the untouched 800-2400 with any other setting; it must not override the band in use (Smart puzzles' smart band)
      const R = window.RetryKit; if (R) { if (s && s.practice === false && ChessApp.store.get('practice-main', null) == null) R.setPref(false); d.practice = R.pref(); } return d; } catch (e) { return d; } };   // practice: the shared RetryKit setting; an old 'off' is copied once
  const setOpts = o => { try { const R = window.RetryKit; if (R) { R.setPref(o.practice !== false); o = Object.assign({}, o); delete o.practice; } window.ChessApp && ChessApp.store && ChessApp.store.set('bs-tactic', o); } catch (e) { } };
  const tactic = {
    id: 'tactic', name: 'Smart puzzles', icon: '', skill: 'pattern', levels: 8, step: 120,
    desc: 'Find the winning move. Puzzles you miss come back after a while until you know them.',
    par: () => 20000,
    custom: { needs: ['fen', 'line'], make: pos => { const v = (pos.line || []).slice(); if (!(v.length & 1)) v.pop(); return v.length ? { idx: -1, p: { f: pos.fen, s: [v[0]], v, t: 'custom', l: 0, r: 1500, id: 'custom:' + pos.set + ':' + pos.i } } : null; } },   // B15: your own position; the answer is the engine's best line (cached in the set), ending on your move
    ownPick: true, dueFirst: true,                              // reviews that are due always come before new puzzles
    knobs: { band: 'rating band (800-2400)', hide: 'hide the side to move', limit: 'time limit in seconds (0 = none)' },                                              // the puzzle comes from pickItem, so a repeat keeps the stored one
    ratingItem: it => { const p = all()[it.item.idx]; return p && p.r ? { id: p.id || 'p' + it.item.idx, r: p.r } : null; },
    make(L, rnd) {
      const o = opts(), src = items(); if (!src.length) return { idx: -1 };
      let pl = inBand(src.map(x => ({ id: x.p.id || 'p' + x.i, r: x.p.r || 600 + rank(x.p) * 150, i: x.i, t: x.p.t })), { lo: o.lo, hi: o.hi }); if (BS.themeSteer) { try { pl = BS.themeSteer(pl, rnd) || pl; } catch (e) { } }   // Smart puzzles steers the theme by motif familiarity (set only while it picks)
      const c = BS.pickItem('tactic', pl, null, rnd);
      const sw = tacticModes.pick(all()[c.i], rnd);
      return sw ? { idx: c.i, mode: sw.mode, p: sw.p } : { idx: c.i };
    },
    mount(host, it, done) {
      const p = it.p || all()[it.idx]; if (!p) { host.innerHTML = '<div class="small mute">No puzzles found.</div>'; return () => { }; }
      const opt = opts(), rep0 = BS.due('tactic').some(x => x.item && x.item.idx === it.idx), pl = plan(BS.rounds('tactic'), BS.due('tactic').length - (rep0 ? 1 : 0)), band = [800, 1000, 1200, 1400, 1600, 1800, 2000, 2200, 2400], auto = !!(window.SmartTactics && SmartTactics.autoBand), sel = (k, v) => '<select data-o="' + k + '" aria-label="Rating ' + (k === 'lo' ? 'from' : 'to') + '">' + (band.includes(v) ? band : band.concat(v).sort((x, y) => x - y)).map(b => '<option' + (b === v ? ' selected' : '') + '>' + b + '</option>').join('') + '</select>';   // the real range in use is always an option (an automatic band is not a multiple of 200)
      host.innerHTML = '<div class="tsw"><div class="tsmain"><div class="small mute" id="bs-ts" style="margin-bottom:4px">' + (rep0 ? 'Review. ' : '') + pl.due + ' more to review &middot; new today ' + Math.min(pl.newDone + (rep0 ? 0 : 1), BS.config.tactic.dailyNew) + '/' + BS.config.tactic.dailyNew + '</div><div id="bs-gate"></div><div class="small" id="bs-tm" style="margin-bottom:6px"></div><div class="bs-fb"></div><div class="row" id="bs-tb" style="gap:6px;margin-top:8px"><button class="ib" data-t="hint">Hint</button><button class="ib" data-t="skip">Skip</button></div><div class="small mute" id="bs-tt" style="margin-top:6px"></div><div class="small" id="bs-ea" style="margin-top:6px"></div><div id="bs-an" style="margin-top:8px"></div><div id="bs-mp" style="margin-top:8px"></div></div><div class="tsside"><details class="small tsset"' + (innerWidth >= 700 ? ' open' : '') + '><summary>Settings</summary><div class="row" style="gap:6px;align-items:center;margin:6px 0">Rating ' + sel('lo', opt.lo) + ' to ' + sel('hi', opt.hi) + '</div>' + (auto ? '<div class="mute" style="margin:0 0 6px">Set from your level and the motifs you know. Pick a range to fix it.</div>' : '') + '<label class="chk" style="display:flex;gap:6px;align-items:center;min-height:44px"><input type="checkbox" data-o="hide"' + (opt.hide ? ' checked' : '') + '> Hide side to move</label><label class="chk" style="display:flex;gap:6px;align-items:center;min-height:44px"><input type="checkbox" data-o="practice"' + (opt.practice !== false ? ' checked' : '') + '> Practice on the main board</label><label class="chk" style="display:flex;gap:6px;align-items:center;min-height:44px"><input type="checkbox" data-o="engAns"' + (opt.engAns ? ' checked' : '') + '> Show the engine answer after a miss</label><div class="row" style="gap:6px;align-items:center;margin:6px 0">Time limit <select data-o="limit">' + [0, 10, 20, 30, 60].map(b => '<option value="' + b + '"' + (b === opt.limit ? ' selected' : '') + '>' + (b || 'none') + '</option>').join('') + '</select></div></details></div></div>';
      tacticModes.drawPanels(host.querySelector('#bs-mp'));
      const bd = host.querySelector('.bs-fb'), msg = host.querySelector('#bs-tm'), tag = host.querySelector('#bs-tt'), bar = host.querySelector('#bs-tb'), an = host.querySelector('#bs-an'); fit(bd);
      const gate = host.querySelector('#bs-gate'); let t0 = Date.now(), timer = null;
      const Cc = C(), K = BS.config.tactic, pos0 = new Cc.Pos().setFen(p.f), board = new ChessUI.Board(bd); let modeScore = null, ply = 0, over = false, busy = false, dead = false, wrong = 0, hinted = false, scored = false, practice = false;
      board.set(p.f, { who: pos0.side, flipped: !opt.hide && pos0.side < 0 });
      msg.innerHTML = (opt.hide ? '' : '<b>' + sideName(pos0.side) + ' to move.</b> ') + 'Find the best move.' + (opt.limit ? ' You have ' + opt.limit + ' s.' : '');
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const gradeOf = solved => {
        const ms = modeScore, w = ms != null && ms < 1 ? wrong + 1 : wrong, score = ms != null ? ms : !solved ? 0 : hinted ? K.hintScore : wrong ? K.triesScore : 1;
        const miss = !(solved && !w && !hinted);   // P4: a missed puzzle carries fen + best so Smart puzzles can queue it
        return Object.assign({ ok: !miss, ms: Date.now() - t0, grade: grade({ solved, ms: Date.now() - t0, wrong: w, hinted }), score, knobs: Object.assign({ tries: wrong + 1, wrong, hint: hinted, theme: p.t, level: p.l, rating: p.r, rep: rep0 }, miss && p.v && p.v[0] ? { fen: p.f, best: p.v[0], ok: p.s } : {}, tacticModes.knobs(it, (all()[it.idx] || {}).id)) },
          score < 1 && it.mode && tacticModes.comeBack(it.mode) ? { comeBackMs: tacticModes.comeBack(it.mode) } : {});
      };
      const finish = (solved, text) => { over = true; board.who = 0; busy = false; const w = why(p); msg.innerHTML = (practice ? (solved ? 'Solved on the retry (practice, the score stays).' : text) : text) + (w ? '<div class="small" style="margin-top:4px"><b>Why it works:</b> ' + esc(w) + '</div>' : ''); tag.textContent = p.t + ' · ' + p.l; clearTimeout(timer); offer();
        bar.innerHTML = solved && !practice ? '' : '<button class="pri" data-t="retry">Retry</button><button class="ib" data-t="show">Show the line</button>';
        if (!solved && !practice && opt.engAns) engAnswer();
        if (scored) return; scored = true; done(Object.assign(gradeOf(solved), { note: solved ? '' : 'It was ' + p.x + '.' }));
        const ts = BS.themeStats()[p.t]; if (ts) tag.textContent += ' · ' + Math.round(ts.rate * 100) + '% right' + (ts.medianMs != null ? ', median ' + (ts.medianMs / 1000).toFixed(1) + ' s' : '') + ' (' + ts.n + ' tries)'; };
      /* practice on the main board (RetryKit.practice): the puzzle board swaps to a free board, then comes back exactly; the clock waits */
      let pr = null, left = 0;
      const offer = () => { if (window.RetryKit && !pr && !an.firstChild && opts().practice !== false) an.innerHTML = '<button class="ib" data-t="try">Try ideas on the board</button>'; };
      const engNote = () => {
        if (!board.pos.legal().length) return 'No legal moves here.';
        const r = Cc.think(board.pos, K.engineElo, K.engineMs); if (!r || !r.move) return null;
        const t = 'Engine played ' + board.pos.san(r.move) + (Math.abs(r.score) > Cc.MATE - 200 ? ' (mate).' : ' (' + (r.score >= 0 ? '+' : '') + (r.score / 100).toFixed(1) + ' pawns for the side that moved).'); board.play(r.move); return t;
      };
      /* the engine's answer after a miss: EngineHub when it answers in time, else the built-in engine (no server needed) */
      const engAnswer = async () => {
        const el = host.querySelector('#bs-ea'); if (!el) return; el.textContent = 'Engine is looking...';
        let u = null, txt = '';
        try { const H = window.EngineHub; if (H && H.search) { const s = H.search(p.f, { multipv: 1, ms: K.engineMs * 2 }), r = await Promise.race([s.promise, sleep(K.engineMs * 2 + 3000).then(() => { try { s.stop(); } catch (e) { } return null; })]), l = r && r.lines && r.lines[0]; if (l && l.uci) { u = l.uci; txt = l.mate != null ? ' (mate in ' + Math.abs(l.mate) + ')' : l.cp != null ? ' (' + (l.cp >= 0 ? '+' : '') + (l.cp / 100).toFixed(1) + ')' : ''; } } } catch (e) { }
        if (!u) await sleep(30).then(() => { try { const q = new Cc.Pos().setFen(p.f), r = Cc.think(q, K.engineElo, K.engineMs); if (r && r.move) { u = q.uci(r.move); txt = Math.abs(r.score) > Cc.MATE - 200 ? ' (mate)' : ' (' + (r.score >= 0 ? '+' : '') + (r.score / 100).toFixed(1) + ')'; } } catch (e) { } });
        if (dead) return; const q = new Cc.Pos().setFen(p.f), m = u && q.fromUci(u);
        el.innerHTML = m ? '<b>Engine answer:</b> ' + esc(q.san(m)) + esc(txt) : '';
      };
      const openAn = () => {
        an.innerHTML = ''; const was = busy; pr = RetryKit.practice(board, an, { fen: p.f, engine: engNote,
          onPause: on => { if (on) { clearTimeout(timer); left = opt.limit ? Math.max(0, opt.limit * 1000 - (Date.now() - t0)) : 0; } else if (opt.limit && !over && !was && !dead) { t0 = Date.now() - (opt.limit * 1000 - left); timer = setTimeout(() => { if (!over && !busy && !dead) showLine('Time is up. The line is shown on the board.'); }, left); } },
          onBack: () => { pr = null; offer(); }, onReady: () => { pr = null; if (over) retry(); else offer(); } });
      };
      const retry = () => { practice = true; over = false; ply = 0; bar.innerHTML = '<button class="ib" data-t="hint">Hint</button><button class="ib" data-t="show">Show the line</button>'; board.set(p.f, { who: pos0.side, flipped: !opt.hide && pos0.side < 0 }); msg.innerHTML = '<b>' + sideName(pos0.side) + ' to move.</b> Try again. This does not change your score.'; };
      host.addEventListener('click', host._tc = e => {
        const b = e.target.closest('[data-t]'); if (!b || pr) return; const t = b.dataset.t;
        if (t === 'more') { gate.innerHTML = ''; bd.style.display = ''; bar.style.display = ''; startClock(); } else if (t === 'try') openAn();
        else if (t === 'hint' && !over && !busy) {
          const u = ply === 0 ? p.s[0] : p.v[ply], from = u.slice(0, 2), pc = board.pos.b[Cc.sqIndex(from)];
          const c0 = practice ? 0 : cost(hinted, wrong, true, wrong); hinted = true; msg.innerHTML = '<b>' + sideName(board.pos.side) + ' to move.</b> Hint: move the ' + (NAME[Math.abs(pc)] || 'piece') + ' on <b>' + from + '</b>. ' + (practice ? 'Practice: the score stays.' : costText(c0) + '.') + ' Keep trying.'; board.marks = {}; board.marks[Cc.sqIndex(from)] = 'hint'; board.draw && board.draw();
        } else if (t === 'skip' && !over && !busy) skip();
        else if (t === 'retry' && over && !busy) retry();
        else if (t === 'show' && !busy) showLine(over ? 'The line again.' : 'The line is shown on the board.', false);
      });
      const startClock = () => { t0 = Date.now(); if (opt.limit) timer = setTimeout(() => { if (!over && !busy && !dead) showLine('Time is up. The line is shown on the board.'); }, opt.limit * 1000); };
      host.addEventListener('change', host._tch = e => { const o = e.target.dataset && e.target.dataset.o; if (!o) return; const n = Object.assign({}, opts()); if (o !== 'lo' && o !== 'hi') { let s0 = null; try { s0 = ChessApp.store.get('bs-tactic', null); } catch (x) { } ['lo', 'hi'].forEach(k => { if (s0 && s0[k] != null) n[k] = s0[k]; else delete n[k]; }); } if (o === 'lo' || o === 'hi') { const l = host.querySelector('[data-o=lo]'), h2 = host.querySelector('[data-o=hi]'); if (l && h2) { n.lo = +l.value; n.hi = +h2.value; } } n[o] = o === 'hide' || o === 'practice' || o === 'engAns' ? e.target.checked : +e.target.value; setOpts(n); });
      if (gated(pl, rep0, it)) { bd.style.display = 'none'; bar.style.display = 'none'; gate.innerHTML = '<div class="card" style="margin:0 0 8px;padding:10px"><b>Today set is done.</b> No reviews due and ' + pl.newDone + ' new puzzles solved. <button class="ib" data-t="more">Keep practicing</button></div>'; } else startClock();
      const showLine = async (text, solved) => {
        busy = true; board.who = 0; board.set(p.f, { who: 0, flipped: pos0.side < 0 });
        for (const x of p.v) { await sleep(600); if (dead) return; const mv = board.pos.fromUci(x); if (!mv) break; board.play(mv); }
        finish(!!solved, text);
      };
      const skip = () => showLine('Skipped. The line is shown on the board.');
      board.onmove = async m => {
        if (over || busy || dead) return; const u = board.pos.uci(m);
        const ms = it.mode ? tacticModes.score(it.mode, it, u, ply) : null;
        if (ms != null && ms < 1) { modeScore = ms; board.play(m); return showLine(ms > 0 ? 'Good, but not the best. The best line is shown.' : 'Not it. The line is shown on the board.', ms > 0); }
        let good = ms === 1 || (ply === 0 ? p.s.includes(u) : u === p.v[ply]);
        if (!good && ply === p.v.length - 1) { const q = new Cc.Pos().setFen(board.pos.fen()); q.make(m); good = q.inCheck() && !q.legal().length; }   // any checkmate counts on the last move
        if (!good) {
          const c1 = practice ? 0 : cost(hinted, wrong, hinted, wrong + 1); if (!practice) wrong++; board.shake(); msg.innerHTML = '<span title="Wrong: not the best move. Try again, or ask for the move.">&#10007;</span> <b>' + esc(board.pos.san(m)) + '</b> is not it. ' + (practice ? 'Practice: the score stays.' : costText(c1) + '.') + ' Keep trying, or press Hint or Skip.'; offer(); return;
        }
        board.marks = {}; board.play(m); ply++;
        if (ply >= p.v.length) return finish(true, '<span title="Right: this is the move that works.">&#10003;</span> Solved.');
        busy = true; board.who = 0; await sleep(500); if (dead) return;
        const rm = board.pos.fromUci(p.v[ply], board.pos.legal()); if (rm == null) return finish(true, '<span title="Right: this is the move that works.">&#10003;</span> Solved.');
        board.play(rm); ply++; busy = false;
        if (ply >= p.v.length) return finish(true, '<span title="Right: this is the move that works.">&#10003;</span> Solved.');
        board.who = board.pos.side; msg.innerHTML = '<b>' + sideName(board.pos.side) + ' to move.</b> Keep going.';
      };
      return () => { dead = true; clearTimeout(timer); host.removeEventListener('click', host._tc); host.removeEventListener('change', host._tch); try { board.destroy(); } catch (e) { } };
    }
  };

  BS.tacticLogic = { grade, inBand, plan, gated, why, points, cost, costText };
  BS.tacticModes = tacticModes;
  BS.register(tactic);
})();
