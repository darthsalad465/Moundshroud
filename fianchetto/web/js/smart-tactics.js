// Smart Tactics: Spaced Tactics + Curveball + Pattern Drift + puzzles from your own games, as one trainer in the Puzzles tab (ChessUI.sections.smart, tab id 'smart').
// It reuses the Spaced Tactics game ('tactic': mount, picks, ratings, saved data) and the tactic modes; internal ids and store keys are unchanged. Self-check: tools/smart-tactics-test.js.
// My games: items live in BoardSense.sched under gameId 'mygames' (made by mygames-sets.js); none = the mode asks you to link an account. Works without a server and with AI off.
(function (root) {
  const BS = root.BoardSense; if (!BS || !BS.kit || !BS.sched) return;
  BS.addConfig('smart', { mygamesShare: 0.3, findN: 10, findRd: 280, lo: 800, ceil: 2400, off: -100, width: 300, push: 300, span: 600, themeShare: 0.6, unseenW: 4, unseenStep: 0.25 });                 // Mixed: share of rounds that are My-games puzzles, once any are due; findN/findRd: the first findN puzzles keep the rating uncertain (big steps)
  const MODES = [['mixed', 'Mixed'], ['spaced', 'Spaced only'], ['curveball', 'Curveball'], ['drift', 'Pattern Drift'], ['mygames', 'My games']];
  const KINDS = [['blunder', 'Blunders'], ['mistake', 'Mistakes'], ['missed', 'Missed wins'], ['outOfBook', 'Out of book'], ['firstInacc', 'First slips']], SIDES = [['you', 'My moves'], ['opp', 'Their slips']];
  const RATES = { spaced: { curveball: 0, drift: 0 }, curveball: { curveball: 1, drift: 0 }, drift: { curveball: 0, drift: 1 } };   // shortcut: Curveball / Drift still only fire when the puzzle is eligible (automatic theme / solved twice); otherwise a plain puzzle
  const rates = m => RATES[m] || null;
  const withRates = (m, fn) => {                                // set the mode rates for one pick, then put the config back
    const r = rates(m), M = BS.config.tactic.modes; if (!r) return fn(); const old = {};
    Object.keys(r).forEach(k => { old[k] = M[k]; M[k] = Object.assign({}, M[k], { rate: r[k] }); });
    try { return fn(); } finally { Object.keys(old).forEach(k => { if (old[k] === undefined) delete M[k]; else M[k] = old[k]; }); }
  };
  const has = (a, v) => !a || !a.length || a.includes(v);
  const myList = f => BS.sched.due('mygames').filter(i => i.data && has(f && f.kinds, i.data.kind) && has(f && f.sides, i.data.side));
  /* due course-task reviews (sched game 'crs', made by course-review.js): served in Mixed only, and not while a My-games kind/side filter is on */
  const crsList = f => { const CR = root.CourseReview; if (!CR || (f && ((f.kinds || []).length || (f.sides || []).length))) return []; try { if (CR.dueCount) CR.dueCount(); } catch (e) { } return BS.sched.due('crs'); };
  /* due repertoire positions (sched game 'rep', rebuilt from the tree by repertoire.js): same rules as course tasks */
  const repList = f => { const RP = root.Repertoire; if (!RP || !RP.due || (f && ((f.kinds || []).length || (f.sides || []).length))) return []; try { return RP.due(); } catch (e) { return []; } };
  /* puzzles failed in other modes (Rush, daily, Board Sense tactic games): sched game 'oth', served in Mixed with the same rules as course tasks */
  const othList = f => (f && ((f.kinds || []).length || (f.sides || []).length)) ? [] : BS.sched.due('oth');
  const pool = (f, m) => myList(f).concat(m === 'mixed' ? crsList(f).concat(repList(f), othList(f)) : []);
  const myCount = f => myList(f).length, pickMy = (f, m) => pool(f, m)[0] || null;
  const source = (m, rnd, f) => m === 'mygames' ? (myCount(f) ? 'mygames' : null) : m === 'mixed' && pool(f, m).length && rnd() < BS.config.smart.mygamesShare ? 'mygames' : 'tactic';
  const check = (d, uci) => !!(d && uci && (Array.isArray(d.ok) ? d.ok.includes(uci) : uci === d.best));   // course-task items carry ok[]
  const emit = (n, d) => { try { root.ChessApp && root.ChessApp.bus && root.ChessApp.bus.emit(n, d); } catch (e) { } };
  /* one answered My-games item: schedule it with the sched grade and send the round (XP) through the normal roundEnd; its itemId is prefixed so sched's own listener does not grade it a second time */
  const finish = (it, ok, ms, extra) => {
    const grade = BS.sched.gradeOf(ok, ms, it.gameId || 'mygames'), d = it.data || {};
    emit('bs:roundEnd', { gameId: it.gameId || 'mygames', correct: !!ok, score: ok ? 1 : 0, timeMs: ms, itemId: 'mg:' + it.itemId, knobs: Object.assign({ kind: d.kind, side: d.side, source: d.source, grade }, extra) });
    BS.sched.record(it.itemId, grade); return { grade };
  };
  const findRd = n => n > 0 && n < BS.config.smart.findN ? BS.config.smart.findRd : null;   // rd to set before the next puzzle while the level is still being found
  /* rating window from motif familiarity (SkillRatings.motifs): familiarity 0 = basic puzzles at the bottom, 1 = a window push above the player's level. A band the player set in the puzzle Settings always wins. */
  const band = (level, share) => { const K = BS.config.smart, c = v => Math.max(K.lo, Math.min(K.ceil, Math.round(v / 50) * 50)), lo = c((level > 0 ? level : K.lo) + K.off + K.push * Math.max(0, Math.min(1, share || 0))); return { lo, hi: c(lo + K.width) }; };
  const familiarity = () => { try { const SR = root.SkillRatings, m = SR.motifs(), s0 = SR.config.motif.start; return m.length ? m.reduce((s, x) => s + (x.f == null ? 0 : Math.max(0, Math.min(1, (x.f - s0) / BS.config.smart.span))), 0) / m.length : 0; } catch (e) { return 0; } };
  const userBand = () => { try { const s = root.ChessApp.store.get('bs-tactic', null); return !!s && ((s.lo != null && s.lo !== 800) || (s.hi != null && s.hi !== 2400)); }   /* 800-2400 is what the settings box saves untouched (opts() always holds it) */ catch (e) { return false; } };
  const smartBand = () => { if (!root.SkillRatings || userBand()) return null; try { const t = root.SkillRatings.all().tactics, own = (BS._load().ratings || {}).tactic; return band(t ? t.r : own && own.n > 0 ? own.r : null, familiarity()); } catch (e) { return null; } };   // Leif Nov 18: until the skill has its evidence, the Smart puzzles rating itself (already on the puzzle scale) sets the window, so a strong player jumps up fast
  const withBand = (b, fn) => { const K = BS.config.tactic, lo = K.bandLo, hi = K.bandHi; if (!b) return fn(); K.bandLo = b.lo; K.bandHi = b.hi; try { return fn(); } finally { K.bandLo = lo; K.bandHi = hi; } };   // the default band for one pick, then put back
  /* theme steering by motif familiarity (SkillRatings.motifs, basic motif first): an unseen motif weighs 4 (less per place down the list), a seen one 1 to 3 (weaker = more), so unknown and weak motifs come up more. themeShare of the picks are restricted to one such theme that the band has. */
  const themeWeights = (ms, s0) => (ms || []).map((m, i) => ({ name: m.name, w: m.f == null ? Math.max(1.1, BS.config.smart.unseenW - BS.config.smart.unseenStep * i) : 1 + 2 * (1 - Math.max(0, Math.min(1, (m.f - s0) / BS.config.smart.span))) }));
  const themeSteer = (list, rnd, motifs, start) => {
    let ms = motifs, s0 = start; if (!ms) { try { ms = root.SkillRatings.motifs(); s0 = root.SkillRatings.config.motif.start; } catch (e) { return list; } }
    const have = new Set((list || []).map(p => p.t)), w = themeWeights(ms, s0 == null ? 800 : s0).filter(x => have.has(x.name)); rnd = rnd || Math.random;
    if (!w.length || rnd() >= BS.config.smart.themeShare) return list;
    let r = rnd() * w.reduce((s, x) => s + x.w, 0), pick = w[w.length - 1]; for (const x of w) { if (r < x.w) { pick = x; break; } r -= x.w; }
    return list.filter(p => p.t === pick.name);
  };
  const withSteer = fn => { BS.themeSteer = (l, r) => themeSteer(l, r); try { return fn(); } finally { delete BS.themeSteer; } };
  const ST = { themeWeights, themeSteer, withSteer, autoBand: null, band, familiarity, smartBand, withBand, findRd, MODES, KINDS, SIDES, TAB: 'smart', rates, withRates, source, myCount, pickMy, check, finish, crsDue: () => crsList(), repDue: () => repList() };
  root.SmartTactics = ST;   // ST.mountMy (set below) is the hook the Daily card uses to show one 'mygames' item
  BS.moved = Object.assign(BS.moved || {}, { tactic: ST.TAB });

  /* ---------- screen ---------- */
  const esc = BS.kit.esc, KEY = 'smart-tactics', NEED = 'Log in with Lichess (or link chess.com) in Me > My games to get puzzles from your own games.';
  const getSt = () => { let s = null; try { s = root.ChessApp.store.get(KEY, null); } catch (e) { } return Object.assign({ mode: 'mixed', kinds: [], sides: [], others: true }, s); };
  const putSt = s => { try { root.ChessApp.store.set(KEY, s); } catch (e) { } };
  ST.openMode = m => { if (!MODES.some(x => x[0] === m)) return false; putSt(Object.assign(getSt(), { mode: m })); try { root.ChessUI.show(ST.TAB); } catch (e) { return false; } return true; };   // Palace Map rooms: open the tab in that mode
  /* P4: a failed puzzle from another mode -> an 'oth' item. d = { fen, best | ok[], title }; the setting (Smart puzzles screen) can turn it off */
  ST.addFailed = d => {
    try { if (!getSt().others || !d || !d.fen) return false; const ok = d.ok && d.ok.length ? Array.from(d.ok) : d.best ? [d.best] : []; if (!ok.length) return false;
      const p = new (BS.kit.C().Pos)().setFen(d.fen); if (!p.fromUci(ok[0]) && p.fromUci(ok[0]) !== 0) return false;
      BS.sched.add('oth', 'ot:' + d.fen.split(' ').slice(0, 2).join('_'), { fen: d.fen, ok, best: ok[0], title: 'Missed in ' + (d.title || 'another mode'), why: d.why || '' }); return true; } catch (e) { return false; }
  };
  try { const bus = root.ChessApp && root.ChessApp.bus; if (bus && bus.on) { bus.on('puzzle:failed', d => ST.addFailed(d)); bus.on('bs:roundEnd', ST.onRound = e => { const k = e && e.knobs; if (e && !e.correct && k && k.fen && k.best && (e.gameId !== 'tactic' || k.rush)) ST.addFailed({ fen: k.fen, best: k.best, ok: k.ok, title: e.gameId }); }); } } catch (e) { }   // events: 'puzzle:failed' { fen, best | ok[], title } from Rush / daily; Board Sense tactic games put fen + best in roundEnd knobs
  const san = (fen, u) => { try { const C = BS.kit.C(), p = new C.Pos().setFen(fen), m = p.fromUci(u); return m ? p.san(m) : u; } catch (e) { return u || ''; } };
  const openGame = async ref => {                               // same hand-over as the My games page: library id -> Analysis
    const CA = root.ChessApp, AN = root.ChessAna, UI = root.ChessUI; if (!CA || !CA.games || !AN || !UI) return;
    const g = await CA.games.get(ref); if (!g) return; const r = AN.GS.add({ white: g.white, black: g.black, result: g.result, moves: g.moves, startFen: g.startFen || undefined, human: g.human, elo: g.elo, ana: g.ana, src: g.source === 'bot' ? 'moundshroud' : 'import', event: g.event, date: g.date, tags: g.tags });
    UI.pending = { id: r.id }; UI.show('analysis');
  };
  /* mount for a My-games item: one try. done(result) gets { ok, ms, note } */
  const mountMy = (host, it, done) => {
    const d = it.data, C = BS.kit.C(), pos0 = new C.Pos().setFen(d.fen), t0 = Date.now(); let over = false, board = null, term = null;
    host.innerHTML = '<div class="small mute" style="margin-bottom:4px">' + esc(d.title || d.from || 'From your games') + (d.kind ? ' &middot; ' + esc((KINDS.find(k => k[0] === d.kind) || [0, d.kind])[1]) + ' &middot; ' + esc((SIDES.find(k => k[0] === d.side) || [0, d.side])[1]) : '') + (d.date ? ' &middot; ' + esc(d.date) : '') + '</div><div class="small" id="st-m" style="margin-bottom:6px"><b>' + BS.kit.sideName(pos0.side) + ' to move.</b> ' + (d.ok ? 'Find the move.' : d.side === 'opp' ? 'Your opponent slipped. Punish it.' : 'Find a better move than the one you played.') + '</div><div class="bs-fb"></div><div id="st-r" class="small" style="margin-top:8px"></div>';
    const bd = host.querySelector('.bs-fb'); BS.kit.fit(bd); board = new root.ChessUI.Board(bd); board.set(d.fen, { who: pos0.side, flipped: pos0.side < 0 });
    const end = (ok, mine) => {
      over = true; board.who = 0; const m = host.querySelector('#st-m'), ms = Date.now() - t0;
      m.innerHTML = ok ? '<b><span title="Right: this is the move that works.">&#10003;</span> Correct.</b>' : '<b><span title="Wrong: not the best move. Try again, or ask for the move.">&#10007;</span> Not it.</b>' + (mine ? ' You chose ' + esc(san(d.fen, mine)) + '.' : '');
      host.querySelector('#st-r').innerHTML = (d.played ? 'In your game: <b>' + esc(san(d.fen, d.played)) + '</b>. ' : '') + 'Best: <b>' + esc((d.ok || [d.best]).map(u => san(d.fen, u)).join(' or ')) + '</b>.' + (d.why ? ' ' + esc(String(d.why).replace(/<[^>]*>/g, '')) : '') + (d.gameRef && root.ChessApp && root.ChessApp.games ? ' <button class="ib" data-st="open">Open the game</button>' : '');
      try { if (root.EngineTerm && !term) { const eh = document.createElement('div'); eh.style.marginTop = '6px'; host.appendChild(eh); term = root.EngineTerm.mount(eh, { board, storeKey: 'engineterm:smart', compact: true }); host.querySelector('#st-r').appendChild(root.EngineTerm.button(term)); term.setFen(board.pos.fen()); } } catch (e) { }   // engine terminal: only once the try is over
      done({ ok, ms });
    };
    host.addEventListener('click', host._sc = e => { if (e.target.closest('[data-st="open"]')) openGame(d.gameRef); });
    board.onmove = m => { if (over) return; const u = board.pos.uci(m); board.play(m); end(check(d, u), u); };
    return () => { over = true; host.removeEventListener('click', host._sc); try { if (term) term.destroy(); board.destroy(); } catch (e) { } };
  };

  ST.mountMy = mountMy;
  const section = (host, api, ctx) => {
    let st = getSt(), cleanup = null, alive = true, n = 0;
    host.innerHTML = '<div class="wpw"><h2 class="pbh">Smart puzzles</h2>' + '<span class="row" style="float:right;gap:6px">' + (root.BSMotif ? '<button class="ib" data-st="motif">Motif Collection</button>' : '') + '<button class="ib" data-st="sets" title="Your own puzzle sets">Puzzle sets</button></span>' + '<div class="small" style="margin:2px 0 4px">Your main puzzle trainer: it picks the patterns you know least, brings back the ones you miss, and mixes in surprises.</div><label class="chk small" style="display:flex;gap:6px;align-items:center;min-height:44px"><input type="checkbox" data-st="others"> Add puzzles I fail in other modes</label><div class="row" id="st-modes" style="gap:6px;flex-wrap:wrap;margin:8px 0"></div><div class="row" id="st-f" style="gap:6px;flex-wrap:nowrap;overflow-x:auto;white-space:nowrap;margin:0 0 8px"></div><div id="st-body"></div><div id="st-res"></div></div>';
    const $ = id => host.querySelector('#' + id), stop = () => { if (cleanup) { try { cleanup(); } catch (e) { } cleanup = null; } };
    const chips = () => {
      host.querySelector('[data-st="others"]').checked = st.others !== false;
      $('st-modes').innerHTML = MODES.map(m => '<button class="ib' + (m[0] === st.mode ? ' on' : '') + '" data-mode="' + m[0] + '">' + m[1] + (m[0] === 'mygames' ? ' (' + myCount() + ')' : '') + '</button>').join('');
      $('st-f').style.display = (st.mode === 'mygames' || st.mode === 'mixed') && myCount() > 0 ? '' : 'none';   // no games yet: the filters would do nothing
      $('st-f').innerHTML = '<span class="small mute">My games:</span>' + KINDS.map(k => '<button class="ib' + (st.kinds.includes(k[0]) ? ' on' : '') + '" data-kind="' + k[0] + '">' + k[1] + '</button>').join('') + SIDES.map(k => '<button class="ib' + (st.sides.includes(k[0]) ? ' on' : '') + '" data-side="' + k[0] + '">' + k[1] + '</button>').join('');
    };
    const tm = [], runs = [], PS = root.PuzzleScore;                        // times of the puzzles done on this screen (ms)
    const result = (ok, note, ms) => { let sp = ''; if (PS) runs.push({ ok, ms }); if (PS && typeof ms === 'number') { tm.push(ms); sp = '<div class="small">Time ' + PS.secs(ms) + (ok ? ' &middot; speed bonus +' + PS.bonus(ms, ok) : '') + ' &middot; average ' + PS.secs(PS.avg(tm)) + '</div>'; } if (PS) sp += '<div class="small">Score ' + PS.show(PS.tally(runs)) + ' (' + runs.length + ' on this screen)</div>'; $('st-res').innerHTML = '<div class="card" style="margin:10px 0 0;padding:10px"><b>' + (ok ? '<span title="Right: this is the move that works.">&#10003;</span> Correct' : '<span title="Wrong: not the best move. Try again, or ask for the move.">&#10007;</span> Not this time') + '</b>' + sp + (note ? '<div class="small mute">' + esc(note) + '</div>' : '') + '<div class="row" style="gap:6px;margin-top:8px"><button class="pri" data-st="next">Next</button></div></div>'; };
    const round = () => {
      stop(); if (!alive) return; const mine = ++n, body = $('st-body'); $('st-res').innerHTML = ''; body.innerHTML = '';
      const src = source(st.mode, Math.random, st);
      if (st.mode === 'mygames' && !src) { body.innerHTML = '<div class="card small" style="padding:10px">' + esc(myCount() || BS.sched.dueCount('mygames') ? 'Nothing due that matches these filters. Clear a filter, or come back later.' : NEED) + (myCount() || BS.sched.dueCount('mygames') ? '' : ' <button class="ib" data-st="link">Log in with Lichess or link chess.com</button>') + '</div>'; return; }
      if (src === 'mygames') { const it = pickMy(st, st.mode); cleanup = mountMy(body, it, r => { if (mine !== n) return; finish(it, r.ok, r.ms); result(r.ok, '', r.ms); chips(); }); return; }
      const g = BS.list().find(x => x.id === 'tactic'); try { const a = (BS.summary().find(x => x.id === 'tactic') || {}).attempts, rd = findRd(a); if (rd) { const d = BS._load(), a = d.ratings && d.ratings.tactic; if (a) { a.rd = rd; BS._save(d); } } } catch (e) { }   // P12: no test, just big steps for the first puzzles
      const sb = smartBand(), it = withBand(sb, () => withSteer(() => withRates(st.mode, () => BS.next('tactic')))), t0 = Date.now();
      let answered = false; ST.autoBand = sb; try { cleanup = withBand(sb, () => g.mount(body, it.item, r => { if (answered || mine !== n) return; answered = true; const out = BS.record('tactic', it, { ok: !!(r && r.ok), ms: r && r.ms != null ? r.ms : Date.now() - t0, score: r && r.score, grade: r && r.grade, comeBackMs: r && r.comeBackMs, knobs: r && r.knobs }); result(out.ok, r && r.note, r && r.ms != null ? r.ms : Date.now() - t0); })); } finally { ST.autoBand = null; }
    };
    host.onclick = e => {
      if (e.target.closest('[data-st="others"]')) { st.others = e.target.closest('[data-st="others"]').checked; putSt(st); return; }
      if (e.target.closest('[data-st="motif"]')) { root.BSMotif.open(); return; } if (e.target.closest('[data-st="sets"]')) { if (ctx && ctx.show) ctx.show('psets'); else if (root.ChessUI && root.ChessUI.show) root.ChessUI.show('psets'); return; }
      if (e.target.closest('[data-st="link"]')) { const UI = root.ChessUI; if (UI && UI.show) { UI.show('mygames'); setTimeout(() => { const a = document.getElementById('mgacc'); if (a) a.scrollIntoView({ block: 'center' }); }, 50); } return; }
      const b = e.target.closest('[data-mode],[data-kind],[data-side],[data-st="next"]'); if (!b || !host.contains(b)) return; const d = b.dataset;   // not the page: <html data-mode="free"> also matches [data-mode]
      const tog = (a, v) => a.includes(v) ? a.filter(x => x !== v) : a.concat(v);
      if (d.st === 'next') return round(); if (d.mode) st.mode = d.mode; else if (d.kind) st.kinds = tog(st.kinds, d.kind); else st.sides = tog(st.sides, d.side);
      putSt({ mode: st.mode, kinds: st.kinds, sides: st.sides, others: st.others }); chips(); round();
    };
    chips(); round();
    return () => { alive = false; stop(); host.onclick = null; };
  };
  if (root.ChessUI && root.ChessUI.sections) root.ChessUI.sections.smart = section;
})(typeof window !== 'undefined' ? window : globalThis);
