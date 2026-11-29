// ways-hub.js: ONE hub for Games + Board Sense (Leif, Nov 17). Top: two picks (your weakest skill, today's daily), hidden until the player has started Board Sense or the journey reaches it.
// Then one card per game (rating, lock, a "Mastered at" goal, a "How it works" fold, top 5 scores) and a game switcher inside every game. Uses only the public BoardSense / Progression / SkillRatings APIs.
// Route: play-chess-study.js sends the tabs 'gameshub' and 'boardsense' here; without this file it falls back to the old sections.
(() => {
  const UI = window.ChessUI; if (!UI) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const st = () => (window.ChessApp && window.ChessApp.store) || { get: (k, d) => d, set() { } };
  let want = null, wantT = 0; { const BS = window.BoardSense; if (BS && BS.open && !BS.open._w) { const o = BS.open; BS.open = id => { const ok = o(id); if (ok) { want = id; wantT = Date.now(); } return ok; }; BS.open._w = 1; } }   // BoardSense.open(id) keeps its id private; remember it here (a request older than 5 s is stale)
  const SKIP = 'ways-skip';   // "skip progression": every game open
  // Games open by journey steps for NEW users only (decided once, saved 'ways-lock'); a save that already has progress keeps every game open. Skip progression turns it off for good.
  try { const S_ = st(), P_ = window.Progression; let on = S_.get('ways-lock', null); if (on === null) { on = S_.get('prog', null) || S_.get('staircase', null) ? 0 : 1; S_.set('ways-lock', on); } if (P_ && P_.config) P_.config.lockContent = !!on && !S_.get(SKIP, 0); } catch (e) { }   // applied at load, so it holds on every screen
  const dl = () => { const BS = window.BoardSense, a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([BS.roundsCsv()], { type: 'text/csv' })); a.download = 'boardsense-rounds-' + BS.dayKey(Date.now()) + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); };
  const progHtml = BS => '<div class="card" style="margin:0 0 10px;padding:10px;overflow-x:auto"><b>Progress</b><table class="small" style="width:100%;border-collapse:collapse;margin-top:6px"><tr><th style="text-align:left">Game</th><th>Rating</th><th>Best</th><th>Last 20</th><th>This week</th></tr>' +
    BS.progress().map(x => '<tr><td>' + esc(x.icon) + ' ' + esc(x.name) + '</td><td style="text-align:center">' + x.rating + '</td><td style="text-align:center">' + x.best + '</td><td style="text-align:center">' + (x.last20 == null ? '-' : x.last20 + '%') + '</td><td style="text-align:center">' + x.week + '</td></tr>').join('') + '</table></div><div class="bs-trialp"></div>';
  const stopOf = i => { try { if (typeof i === 'function') i(); else if (i && i.stop) i.stop(); } catch (e) { console.error(e); } };
  const journeyAtBS = () => { try { const S = window.Staircase, m = S && S.milestone && S.load && S.milestone(S.load()); return !!(m && m.tool === 'boardsense'); } catch (e) { return false; } };   // shortcut: reads the Staircase next step only
  const pickGames = (sm, started) => {   // [{why, game}] : weakest skill first, then the daily
    const BS = window.BoardSense, SR = window.SkillRatings, P = window.Progression, out = [], open = s => !(P && P.isLocked && P.isLocked(s.id)) && !(BS.moved && BS.moved[s.id]);
    const pool = sm.filter(open); if (!pool.length) return out;
    if (!started) return pool.slice(0, 3).map(x => ({ why: 'A good place to start', game: x }));
    let w = null, name = '';
    try { const x = SR && SR.weakest ? SR.weakest(1)[0] : null; if (x) { name = ((P && P.config.skills.find(k => k.id === x.id)) || {}).name || x.id; w = pool.filter(s => s.skill === x.id).sort((a, b) => a.rating - b.rating)[0]; } } catch (e) { }
    if (!w) { const played = pool.filter(s => s.attempts); if (played.length) { w = played.sort((a, b) => a.rating - b.rating)[0]; name = 'your lowest rated game'; } }
    if (w) out.push({ why: 'Your weakest spot' + (name ? ': ' + name : ''), game: w, pri: 1 });
    const d = BS.daily && BS.daily(), dg = d && pool.find(s => s.id === d.game);
    if (dg && !(w && w.id === dg.id)) out.push({ why: d.done ? 'Today\'s game (done, again?)' : 'Today\'s game', game: dg, daily: 1 });
    try { const g = (window.WeeklyPlan && window.WeeklyPlan.weightsNow && window.WeeklyPlan.weightsNow() || {}).games || {}; Object.keys(g).sort((a, b) => g[b] - g[a]).forEach(id => { const x = pool.find(s => s.id === id); if (x && !out.some(o => o.game.id === id)) out.push({ why: 'In your weekly plan', game: x }); }); } catch (e) { }
    return out.slice(0, 4);   // at most 4 recommended; the rest sit behind All games
  };
  // W7: a small drawn picture per game (board squares + one motif), in currentColor so every theme works
  const PIC = {
    sight: '<circle cx="24" cy="24" r="6" fill="currentColor"/><path d="M6 24C13 14 35 14 42 24C35 34 13 34 6 24Z" fill="none" stroke="currentColor" stroke-width="2.5"/>',
    threat: '<circle cx="24" cy="24" r="11" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M24 7V17M24 31V41M7 24H17M31 24H41" stroke="currentColor" stroke-width="2.5"/>',
    flash: '<path d="M27 5L12 27H23L20 43L36 20H25Z" fill="currentColor"/>',
    ghost: '<path d="M14 40V22A10 10 0 0 1 34 22V40L29 35L24 40L19 35Z" fill="none" stroke="currentColor" stroke-width="2.5" stroke-dasharray="4 3"/><circle cx="20" cy="22" r="2" fill="currentColor"/><circle cx="28" cy="22" r="2" fill="currentColor"/>'
  };
  const pic = id => '<svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true" style="color:var(--acc2);flex:none"><path d="M0 0H12V12H0ZM24 0H36V12H24ZM12 12H24V24H12ZM36 12H48V24H36ZM0 24H12V36H0ZM24 24H36V36H24ZM12 36H24V48H12ZM36 36H48V48H36Z" fill="currentColor" opacity=".16"/>' + (PIC[id] || '<rect x="16" y="16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5"/>') + '</svg>';
  // "Mastered at" goal per game: skill levels (the old Palace room needs). Numbers in BoardSense.config.mastery (addConfig), a game with no entry shows no line.
  const MASTER = (window.BoardSense && window.BoardSense.addConfig ? window.BoardSense.addConfig('mastery', { need: { threat: [['vision', 5]], vis: [['memory', 5]], lines: [['vision', 10], ['memory', 8]], ghost: [['memory', 12]], fog: [['memory', 25]] } }) : { need: {} }).need;
  const mastery = id => { const P = window.Progression, n = (MASTER[id] || []).filter(x => x[1] > 0); if (!n.length || !P || !P.level) return ''; const nm = k => { const s = P.config && P.config.skills.find(x => x.id === k); return s ? s.name : k; };
    return 'Mastered at ' + n.map(([k, v]) => nm(k) + ' ' + v).join(', ') + ' (you: ' + n.map(([k]) => P.level(k)).join(', ') + ')'; };
  const when = t => new Date(t).toISOString().slice(0, 10);
  const top5 =(rs, id) => rs.filter(r => r.g === id && typeof r.s === 'number').sort((a, b) => b.s - a.s || b.t - a.t).slice(0, 5);

  UI.sections.waysHub = (host, api, ctx) => {
    const BS = window.BoardSense, P = window.Progression; let inner = null, asking = false, sw = null, showProg = false, showAll = false;
    if (!BS) { host.innerHTML = '<p class="mute">Games are not loaded.</p>'; return null; }
    if (st().get(SKIP, 0) && P && P.config) P.config.lockContent = false;
    const show = ctx && ctx.show ? ctx.show : UI.show;
    const lock = id => (P && P.isLocked && P.isLocked(id) && P.lockText ? P.lockText(id) : '');
    const sumAll = () => BS.summary().filter(s => !(BS.moved && BS.moved[s.id]));
    const play = (id, daily, rush) => {
      stopOf(inner); inner = null; const sm = sumAll();
      host.innerHTML = '<div class="wpw"><div class="row" style="gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px"><button class="ib" data-w="back">All games</button><label class="small mute">Switch game <select data-w="sw" style="margin-left:6px">' +
        sm.map(s => '<option value="' + esc(s.id) + '"' + (s.id === id ? ' selected' : '') + (lock(s.id) ? ' disabled' : '') + '>' + esc(s.name) + '</option>').join('') + '</select></label></div><div id="wgame"></div></div>';
      sw = host.querySelector('[data-w="sw"]'); sw.onchange = () => play(sw.value);
      inner = rush && BS.rush ? BS.rush.start(id, host.querySelector('#wgame'), { onExit: draw }) : BS.play(id, host.querySelector('#wgame'), { daily: !!daily, onExit: draw });
    };
    const card = (s, rs) => { const kit = BS.kit, lk = lock(s.id), t = top5(rs, s.id), sys = (BS.systemsOf ? BS.systemsOf(s.id) : []).join(', ');
      const RU = BS.rush, rb = RU && RU.has(s.id) ? RU.best(s.id) : [];
      return '<div class="wcard' + (lk ? ' soon' : '') + '">' + pic(s.id) + '<b>' + esc(s.icon || '') + ' ' + esc(s.name) + '</b><span>' + esc(s.desc) + '</span>' +
        '<span class="small mute">Rating ' + s.rating + (s.accuracy != null ? ' &middot; ' + s.accuracy + '% right' : '') + (s.due ? ' &middot; ' + s.due + ' to repeat' : '') + '</span>' + (mastery(s.id) ? '<span class="small mute">' + esc(mastery(s.id)) + '</span>' : '') +
        '<details><summary>How it works</summary><div style="white-space:pre-line">' + esc(s.desc) + (sys ? '\nTrains: ' + esc(sys) + '.' : '') + '\nEach round adjusts to you. Your rating moves with every round.</div></details>' +
        (t.length || rb.length ? '<details><summary>Top scores</summary><div style="white-space:pre-line">' + (rb.length ? 'Rush\n' + rb.map((r, i) => (i + 1) + '. ' + r.s + ' points, ' + r.n + ' rounds, ' + when(r.t)).join('\n') + (t.length ? '\n' : '') : '') + (t.length ? 'Practice\n' + t.map((r, i) => (i + 1) + '. ' + Math.round(r.s * 100) + '% ' + when(r.t)).join('\n') : '') + '</div></details>' : '') +
        (kit && kit.ui && kit.ui.rungTile && kit.ui.rungTile(s.id) ? '<span class="small mute">' + kit.ui.rungTile(s.id) + '</span>' : '') + (P && P.classic ? '<span class="small mute">' + P.classic.tileHtml(s.id) + '</span>' : '') +
        (lk ? '<span class="small">Locked. ' + esc(lk) + '</span>' : '<span class="row" style="gap:8px;flex-wrap:wrap"><button class="ib" data-g="' + esc(s.id) + '">Play</button>' + (RU && RU.has(s.id) ? '<button class="ib" data-g="' + esc(s.id) + '" data-rush="1">Rush ' + Math.round(RU.config.secs / 60) + ' min</button>' : '') + '</span>') + '</div>'; };
    function draw() {
      stopOf(inner); inner = null;
      const sm = sumAll(), rs = BS.rounds(), started = sm.some(s => s.attempts) || journeyAtBS(), locked = sm.some(s => lock(s.id)), picks = pickGames(sm, started).slice(0, locked ? 3 : 4);   // with the Skip link up front, 3 cards keep the choices at 7
      host.innerHTML = '<div class="wpw"><h2 class="pbh">Games</h2><div class="small mute">Short training games for your eye: memory, visualization, pattern spotting. Pick one, or take a suggestion.</div><div class="row" style="gap:8px;flex-wrap:wrap;margin:10px 0">' + (BS.due && BS.due().length ? '<div class="card" style="margin:0;padding:8px 12px"><b>' + BS.due().length + '</b> to repeat</div>' : '') + '<button class="ib" data-w="prog">' + (showProg ? 'Hide progress' : 'Progress') + '</button><button class="ib" data-w="csv">Export rounds (CSV)</button></div>' + (showProg ? progHtml(BS) : '') +
        (picks.length ? '<div class="row" style="gap:10px;flex-wrap:wrap;margin:12px 0">' + picks.map((p, i) => '<div class="card pick" style="margin:0;padding:10px 12px;min-width:200px;flex:1"><div class="small mute">' + esc(p.why) + '</div><b>' + esc(p.game.icon || '') + ' ' + esc(p.game.name) + '</b><div style="margin-top:8px"><button class="' + (i === 0 ? 'pri' : 'ib') + '" data-g="' + esc(p.game.id) + '"' + (p.daily ? ' data-d="1"' : '') + '>Play</button></div></div>').join('') + '</div>' : '') +
        (locked ? '<div class="small" style="margin:8px 0">' + (asking ? 'Skip progression? Every game opens now. <button class="pri" data-w="skipyes">Yes, open all</button> <button class="ib" data-w="skipno">No, keep going</button>' : 'Some games open as you move through your journey. <button class="ib" data-w="skip">Skip progression?</button>') + '</div>' : '') +
        '<details id="wall"' + (showAll ? ' open' : '') + '><summary class="ib" style="display:inline-block;cursor:pointer;margin:6px 0">All games</summary><div class="wcards">' + sm.map(s => card(s, rs)).join('') + '</div></details></div>';
      const tp = host.querySelector('.bs-trialp'); if (tp && window.BSTrial && window.BSTrial.mountProgress) window.BSTrial.mountProgress(tp);
    }
    host.onclick = e => {
      if (e.target.closest('#wall > summary')) showAll = !showAll;   // the browser toggles the fold itself; just remember it across redraws
      const w = e.target.closest('[data-w]'); if (w && w.tagName !== 'SELECT') { const k = w.dataset.w; if (k === 'back') draw(); else if (k === 'csv') dl(); else if (k === 'prog') { showProg = !showProg; draw(); } else if (k === 'skip') { asking = true; draw(); } else if (k === 'skipno') { asking = false; draw(); } else if (k === 'skipyes') { asking = false; st().set(SKIP, 1); if (P && P.config) P.config.lockContent = false; draw(); } return; }
      const b = e.target.closest('[data-g]'); if (b) { if (BS.moved && BS.moved[b.dataset.g]) return show(BS.moved[b.dataset.g]); play(b.dataset.g, b.dataset.d, b.dataset.rush); }
    };
    draw();
    if (want && Date.now() - wantT > 5000) want = null;
    if (want && BS.list().some(g => g.id === want)) { const id = want; want = null; play(id); }   // BoardSense.open(id): straight into that game
    const bc = BS.card; if (bc && bc.pending && bc.open) { bc.pending = false; inner = bc.open(host, { onExit: draw }); }   // Home's Start button
    return () => { host.onclick = null; stopOf(inner); inner = null; };
  };
})();
