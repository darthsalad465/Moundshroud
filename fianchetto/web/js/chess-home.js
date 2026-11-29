// Home: the landing page. A daily puzzle, a quote, chess headlines (online only), and the player's own daily goals.
// Top to bottom: greeting + date + streak (one line), Your journey (its choices carry the main button), quick chips, skills line, daily puzzle | goals + quote, Try a world, news.
// Goals are tracked automatically from what the player does (ChessApp.bus events), even while Home is not open.
// Saved with ChessApp.store under 'goals' (the goals + today's progress + history of past days) and 'dpz1' (daily puzzle: one try a day, result grid, streak; logic in daily-once.js).
// To add a goal type: add one entry to TYPES. To add quotes: add lines to QUOTES.
(() => {
  const UI = window.ChessUI, CA = window.ChessApp; if (!UI || !CA) return;
  const C = window.Chess, { store, bus, env } = CA;
  const day = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const yest = () => day(new Date(Date.now() - 864e5));
  const dayNo = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
  const uid = () => Math.random().toString(36).slice(2, 8);

  /* ---------- quotes (all are widely attributed; shown as "attributed to") ---------- */
  const QUOTES = [
    ['Every chess master was once a beginner.', 'Irving Chernev'], ['When you see a good move, look for a better one.', 'Emanuel Lasker'],
    ['Tactics is knowing what to do when there is something to do; strategy is knowing what to do when there is nothing to do.', 'Savielly Tartakower'],
    ['Play the opening like a book, the middlegame like a magician, and the endgame like a machine.', 'Rudolf Spielmann'], ['A bad plan is better than no plan.', 'Frank Marshall'],
    ['Help your pieces so they can help you.', 'Paul Morphy'], ['The hardest game to win is a won game.', 'Emanuel Lasker'], ['Chess is everything: art, science and sport.', 'Anatoly Karpov'],
    ['The winner of the game is the player who makes the next-to-last mistake.', 'Savielly Tartakower'], ['The blunders are all there on the board, waiting to be made.', 'Savielly Tartakower'],
    ['Pawns are the soul of chess.', 'François-André Philidor'], ['Chess is the struggle against error.', 'Johannes Zukertort'], ['Strategy requires thought; tactics require observation.', 'Max Euwe'],
    ['A passed pawn is a criminal which should be kept under lock and key.', 'Aron Nimzowitsch'], ['Chess is 99 percent tactics.', 'Richard Teichmann'],
    ['Chess is a sea in which a gnat may drink and an elephant may bathe.', 'Indian proverb'], ['Even a poor plan is better than no plan at all.', 'Mikhail Chigorin'], ['Chess is life in miniature.', 'Garry Kasparov']
  ];

  /* ---------- goals ---------- */
  const TYPES = {
    daily: { label: g => 'Solve the daily puzzle', ev: 'dailypuzzle', fixed: true },
    puzzles: { label: g => 'Solve ' + g.n + ' puzzle' + (g.n === 1 ? '' : 's'), ev: 'puzzle', count: true },
    games: { label: g => 'Play ' + g.n + ' game' + (g.n === 1 ? '' : 's') + ' against bots', ev: 'game', count: true },
    win: { label: g => 'Beat a bot rated ' + g.elo + ' or higher', ev: 'game', fixed: true, ok: (g, d) => d && d.result === 'win' && d.elo >= g.elo },
    lessons: { label: g => 'Finish ' + g.n + ' lesson' + (g.n === 1 ? '' : 's'), ev: 'lesson', count: true },
    minis: { label: g => 'Play ' + g.n + ' mini-game' + (g.n === 1 ? '' : 's'), ev: 'mini', count: true },
    custom: { label: g => g.text || 'My task', fixed: true, manual: true },
    setup: { label: g => 'Set up your daily goals', fixed: true, once: true }   // the first goal everyone starts with; done once a goal has been added
  };
  const defaults = () => ({ list: [], day: day(), prog: {}, hist: {}, streak: { n: 0, last: '' } });
  const load = () => { const o = Object.assign(defaults(), store.get('goals', {})); if (!o.init) { o.init = 1; if (!o.list.length) o.list = [{ id: 'setup', type: 'setup' }]; } return o; };
  const total = g => TYPES[g.type].fixed ? 1 : g.n;
  const cnt = (S, g) => Math.min(total(g), S.prog[g.id] || 0);
  const isDone = (S, g) => cnt(S, g) >= total(g);
  const allDone = S => S.list.length > 0 && S.list.every(g => isDone(S, g));

  function roll(S) {   // a new day: keep a record of the old one and start fresh
    const t = day(); if (S.day === t) return S;
    if (S.list.length) S.hist[S.day] = { done: S.list.filter(g => isDone(S, g)).length, total: S.list.length };
    S.list = S.list.filter(g => !(TYPES[g.type].once && isDone(S, g)));   // one-time goals disappear once done
    const keys = Object.keys(S.hist).sort(); keys.slice(0, Math.max(0, keys.length - 120)).forEach(k => delete S.hist[k]);
    S.day = t; S.prog = {}; store.set('goals', S); return S;
  }
  function bump(ev, d) {
    const S = roll(load()); let ch = false;
    S.list.forEach(g => { const T = TYPES[g.type]; if (T.ev !== ev || isDone(S, g)) return; if (T.ok && !T.ok(g, d)) return; S.prog[g.id] = (S.prog[g.id] || 0) + 1; ch = true; });
    if (ch) { commit(S); }
  }
  function commit(S) {
    if (allDone(S) && S.streak.last !== day()) { S.streak = { n: S.streak.last === yest() ? S.streak.n + 1 : 1, last: day() }; }
    store.set('goals', S); bus.emit('goals', S);
    if (allDone(S)) { try { window.A && A.toast('All of today\'s goals done!', 3500); } catch (e) { } }
  }
  const streak = S => (S.streak.last === day() || S.streak.last === yest()) ? S.streak.n : 0;
  [...new Set(Object.values(TYPES).map(T => T.ev).filter(Boolean))].forEach(ev => bus.on(ev, d => bump(ev, d)));

  const rating = () => { try { return Math.round(ChessLearn.rate().r) || 1000; } catch (e) { return 1000; } };
  const nearBot = e => { try { const R = ChessBots.R; return R.reduce((a, b) => Math.abs(b.e - e) < Math.abs(a.e - e) ? b : a, R[0]).e; } catch (e2) { return Math.round(e / 100) * 100; } };
  const suggest = S => {
    const r = rating(), have = new Set(S.list.map(g => g.type)), out = [];
    if (!have.has('daily')) out.push({ type: 'daily' });
    if (!have.has('puzzles')) out.push({ type: 'puzzles', n: r < 800 ? 3 : 5 });
    if (!have.has('games')) out.push({ type: 'games', n: 1 });
    if (!have.has('win')) out.push({ type: 'win', elo: nearBot(r + 100) });
    if (!have.has('lessons')) out.push({ type: 'lessons', n: 1 });
    return out.slice(0, 4);
  };

  /* ---------- the page ---------- */
  UI.sections.home = (host, api, ctx) => {
    let board = null, stopRun = null, off = [], dead = false, lvQueued = 0, newsLoaded = false, stcRefresh = null;
    const q = id => host.querySelector('#' + id);
    const today = day(), dq = QUOTES[dayNo() % QUOTES.length];
    const hr = new Date().getHours(), greet = hr < 5 ? 'Good evening' : hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
    const puz = () => (window.PuzzleSource ? DailyOnce.puzzle(today) : null);   // same pick as the Daily challenge in Mini-games

    host.innerHTML = '<div class="hmw"><div class="hmhead"><h2 class="pbh">' + greet + '</h2><span class="small mute">' + new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }) + '</span><span id="hms" hidden></span><div id="hmlv" class="hmsub" style="flex-basis:100%" hidden></div></div>' +
      '<div class="hmjw"><span class="hmtop" id="hmtop"></span><div id="hmstc" class="hmstc"></div></div><div class="hmgo" id="hmgo"></div><div id="hmsk"></div><div class="hmsub" id="hmrd" hidden></div>' +
      '<div class="hmc" data-tab="pz"><div class="hmtabs" role="tablist"><button class="ib" role="tab" data-hmt="pz" aria-selected="true">Puzzle</button><button class="ib" role="tab" data-hmt="side" aria-selected="false">Goals and quote</button></div><div class="hmgrid"><div class="hmcol hmpc"><div class="hmsec" id="hmp"></div><div class="hmsub" id="hmtw" hidden></div></div><div class="hmcol"><div class="hmsub" id="hmg"></div><div class="hmsub" id="hmmg"></div><div class="hmsec" id="hmq"></div></div></div></div><div class="hmsec hmnews" id="hmn"></div><div class="hmfoot" id="hmft"><button class="hmfl" data-ft="credits">Credits</button><button class="hmfl" data-ft="report">Report an issue</button><span class="small mute">Fianchetto' + (window.A && A.version ? ' v' + A.version : '') + ' &middot; &copy; ' + new Date().getFullYear() + '</span></div></div>';

    const sty = document.createElement('style'); sty.textContent = '.hmtop{flex-wrap:wrap;max-width:100%;min-width:0}.hmtop .bs-flame{white-space:normal;display:inline-flex;align-items:center;flex-wrap:wrap;gap:4px 6px}.hmtop .bs-week{margin-left:0!important;gap:5px!important}.hmtop .bs-week>span{width:28px!important;height:28px!important;font-size:14px!important}.hmtop .bs-flame b{font-size:18px}@media(max-width:520px){.hmtop .bs-week>span{width:24px!important;height:24px!important;font-size:13px!important}}#hmp h3{font-size:19px;margin-bottom:4px}#hmp #hmps{font-size:15px}#hmp .acmsg{font-size:16px;line-height:1.4}.hmbd{--csz:min(60px,calc((100cqw - 36px)/8))}@media(min-width:700px) and (max-height:900px){.hmw .hmgrid{gap:14px}}.hmw .hmgrid{grid-template-columns:repeat(auto-fit,minmax(min(390px,100%),1fr))}.hmc{container:hmc/inline-size}.hmtabs{display:none;gap:6px;margin-bottom:12px}.hmtabs [aria-selected=true]{font-weight:700;border-bottom:3px solid var(--acc)}@media(min-width:600px){@container hmc (min-width:640px){.hmw .hmgrid{grid-template-columns:minmax(388px,1.4fr) minmax(220px,1fr)}}@container hmc (max-width:639px){.hmtabs{display:flex}.hmw .hmgrid{grid-template-columns:minmax(0,1fr)}.hmc[data-tab=pz] .hmgrid>.hmcol:not(.hmpc),.hmc[data-tab=side] .hmpc{display:none}}}@media(min-width:1200px) and (max-height:800px){.hmw #hmp{padding-top:8px;padding-bottom:8px}.hmw #hmp h3{font-size:17px;margin:0 0 2px}.hmw #hmps{display:none}.hmw #hmpm{margin-top:4px!important;min-height:0}.hmw #hmtw{margin-top:0}}@media(min-width:1200px) and (max-height:740px){.hmw #hmp{padding-top:4px;padding-bottom:4px}.hmw #hmp h3{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);margin:0}}@media(max-width:599px){.hmw .hmc{padding-inline:0}.hmw .hmsec#hmp{padding-inline:0}.hmbd{--csz:min(60px,calc((100cqw - 8px)/8))}}'; document.head.appendChild(sty);
    host.querySelector('.hmtabs').onclick = e => { const b = e.target.closest('[data-hmt]'); if (!b) return; host.querySelector('.hmc').dataset.tab = b.dataset.hmt; host.querySelectorAll('.hmtabs [data-hmt]').forEach(x => x.setAttribute('aria-selected', x === b)); };

    /* daily puzzle */
    const drawPuzzle = () => {
      const el = q('hmp'), p = puz(); if (!p) { el.innerHTML = '<h3>Daily puzzle</h3><div class="small mute">No puzzles found.</div>'; return; }
      let rec = store.get('dpz1', null), st = { solved: false }, grid = '';   // one try a day: rec.days[today] is the lock
      const line = p.v || p.s, side = new C.Pos().setFen(p.f).side;
      el.innerHTML = '<h3>Daily puzzle</h3><div class="small mute" id="hmps"></div><div class="hmbd" id="hmpb"></div><div class="acmsg" id="hmpm" style="margin-top:8px"></div><div class="small mute" id="hmpg" style="margin-top:6px"></div><div class="row" style="gap:6px;margin-top:6px"><button class="ib" id="hmpc" style="display:none">Copy result</button><button class="ib" id="hmpr" style="display:none">Practice again</button></div>';
      q('hmps').textContent = 'Find the best move.';
      const who = (side > 0 ? 'White' : 'Black') + ' to move.';
      const msg = (t, cls) => { const m = q('hmpm'); m.className = 'acmsg' + (cls ? ' ' + cls : ''); m.textContent = t; };
      if (board) board.destroy(); board = new UI.Board(q('hmpb')); let idx = 0, busy = false;
      const D = DailyOnce, locked = () => D.locked(rec, today);
      const start = () => { idx = 0; busy = false; board.marks = {}; board.set(p.f, { who: locked() && !st.practice ? 0 : side, flipped: side < 0, anim: false }); };
      const showRes = () => {   // the result line: plain signs (+ right, x wrong) and the streak
        const r = rec.days[today], n = D.streak(rec, today); const ps = new C.Pos().setFen(p.f), sv = []; for (const u of line) { const m = ps.fromUci(u); if (!m) break; sv.push(ps.san(m)); ps.make(m); } const s = sv.join(' ');
        msg((r.ok ? 'Solved today. ' : 'Missed today. The answer: ') + s + ' A new puzzle tomorrow.', r.ok ? 'ok' : 'no');
        q('hmpg').textContent = 'Today: ' + r.grid.split('').join(' ') + (n ? '   Streak: ' + n + (n === 1 ? ' day' : ' days') : ''); q('hmpc').style.display = ''; q('hmpr').style.display = '';
      };
      q('hmpc').onclick = () => { const r = rec.days[today]; try { navigator.clipboard.writeText(D.share(today, r.ok, r.grid, D.streak(rec, today))).then(() => msg('Result copied.', 'ok'), () => msg('Could not copy.', 'no')); } catch (e) { msg('Could not copy.', 'no'); } };
      q('hmpr').onclick = () => { st.practice = true; start(); board.who = side; q('hmpc').style.display = q('hmpr').style.display = 'none'; msg('Practice (does not count). ' + who, 'hmtm'); };
      if (!locked() && store.get('dpz1p', null) === today) { rec = D.record(rec, today, false, 'x'); store.set('dpz1', rec); }   // left mid-try: counts as missed
      start();
      if (locked()) showRes(); else msg(who, 'hmtm');
      board.onmove = m => {
        if (busy || idx >= line.length) return; const u = board.pos.uci(m);
        if (u !== line[idx]) { board.shake(); board.sel = -1; board.targets = []; board.draw(); if (st.practice) return msg('Not that one. Try again.', 'no'); grid += 'x'; return finish(false); }
        board.play(m); idx++; if (!st.practice) { grid += '+'; store.set('dpz1p', today); }
        if (idx >= line.length) return won();
        busy = true; board.who = 0; setTimeout(() => { if (dead) return; const r = board.pos.fromUci(line[idx]); if (r) board.play(r); idx++; busy = false; if (idx >= line.length) return won(); board.who = side; msg('Good. ' + who, 'ok hmtm'); }, 500);
      };
      const finish = ok => { board.who = 0; rec = D.record(rec, today, ok, grid); store.set('dpz1', rec); if (ok) { bus.emit('dailypuzzle', { tries: 0 }); bus.emit('puzzle', { daily: true }); } else { try { bus.emit('puzzle:failed', { fen: p.f, ok: line, best: line[0], title: 'the daily puzzle' }); } catch (e) { } } showRes(); };   // a miss joins Smart puzzles' review queue; Practice again below stays open after it
      const won = () => { board.who = 0; if (st.practice) { msg('Solved! (practice)', 'ok'); q('hmpr').style.display = ''; } else finish(true); };
    };

    /* Daily run (H1): its own card, apart from the daily puzzle. One counted try a day that ends at the first miss; after it, free play for XP. The run is BSTrial.start (boardsense-trial.js), the numbers are in home-journey.js. */
    const HJ = window.HomeJourney, runEl = document.createElement('div'); runEl.id = 'hmdr'; runEl.className = 'stc-foot';   // Leif, Nov 18: the Daily run sits inside the journey card, no scrolling to find it. Staircase.tile appends ctx.foot (this one node) on every draw, so a run in progress survives a redraw; with no tile it stands under it as its own card.
    sty.textContent += '.stc-foot{border-top:1px solid var(--line);margin-top:12px;padding-top:10px}.hmrunr{display:flex;gap:8px 14px;align-items:center;flex-wrap:wrap}.hmrunr>div{flex:1 1 260px;min-width:0}.hmrunr>button{min-height:44px}.hmjw>.stc-foot{color:var(--text);background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:10px 14px;margin:0 0 12px}';
    const drawRun = () => {
      const el = runEl; if (dead) return; if (!HJ || !window.BSTrial) { el.hidden = true; return; } el.hidden = false;
      const rec = store.get('hrun1', HJ.empty()), d = rec.days[today], f = HJ.filled(rec, today);
      const best = Math.max(0, ...Object.keys(rec.days).map(k => rec.days[k].best | 0)), wins = n => n + (n === 1 ? ' win' : ' wins');   // the result in words and numbers, not colour
      el.innerHTML = '<div class="hmrunr"><div><div class="stc2-k">Daily run</div><div class="small"><b>' + (d ? 'Today ' + wins(d.best | 0) : 'Not run yet today') + '</b> &middot; best ' + wins(best) + '</div><div class="small mute">' + (f ? 'Today\'s run counted: ' + esc(HJ.runScore(d.best | 0)) + '. More runs are free play and add XP.' : 'One try that goes on until your first miss. It starts a little under your level and gets harder with every win.') + '</div></div><button class="' + (f ? 'ib' : 'pri') + '" id="hmrun">' + (f ? 'Play again (bonus XP)' : 'Start the run') + '</button></div>';
      el.querySelector('#hmrun').onclick = () => { stopRun = BSTrial.start(el, { onExit: () => { stopRun = null; drawRun(); if (stcRefresh) stcRefresh(); } }); };
    };

    /* my goals (M2): long and short term (rating, games played, streak, a skill level, a course); progress shows on Home. Logic: home-journey.js; saved under 'mygoals'. */
    const mgLoad = () => { const v = store.get('mygoals', []); return Array.isArray(v) ? v : []; };
    const mgFacts = () => {
      const f = { rating: rating(), played: 0, streak: 0, skills: {}, courses: {} };
      try { const m = window.StaircaseMilestones && StaircaseMilestones.facts(); if (m) { f.played = m.played | 0; if (m.playRating) f.rating = m.playRating; } } catch (e) { }
      try { f.streak = Math.max(DailyOnce.streak(store.get('dpz1', null), today), streak(load())); } catch (e) { }
      try { if (window.Progression) Progression.config.skills.forEach(k => { f.skills[k.id] = Progression.level(k.id); }); } catch (e) { }
      try { const dn = (store.get('chstudy', {}) || {}).lessons || {}; (window.CHESS_COURSES || []).forEach(c => { if (c && Array.isArray(c.lessons) && c.lessons.length) f.courses[c.id] = c.lessons.filter(l => dn[c.id + '/' + l.id]).length / c.lessons.length; }); } catch (e) { }
      return f;
    };
    const mgNames = () => { const o = {}; try { if (window.Progression) Progression.config.skills.forEach(k => { o[k.id] = k.name; }); (window.CHESS_COURSES || []).forEach(c => { if (c) o[c.id] = c.title || c.id; }); } catch (e) { } return o; };
    const drawMG = () => {
      const el = q('hmmg'); if (!el || !HJ || dead) return; const f = mgFacts(), nm = mgNames(), list = HJ.sorted(mgLoad(), f);
      el.innerHTML = '<div class="hmrow"><h3>My goals</h3><button class="ib" id="hmmga">Add a goal</button></div>' + (list.length ? '<div class="hmgl">' + list.map(x => '<div class="hmg"><span class="hmt">' + esc(HJ.name(x.g, nm)) + ' <span class="small mute">' + (x.g.term === 'long' ? 'Long term' : 'Short term') + '</span></span><span class="hmn">' + (x.pr.done ? 'Done' : esc(x.pr.text)) + '</span><button class="hmx" data-mgedit="' + esc(x.g.id) + '" title="Edit this goal" aria-label="Edit this goal">Edit</button><button class="hmx" data-mgrm="' + esc(x.g.id) + '" title="Remove this goal" aria-label="Remove this goal">×</button></div><div class="hmbar"><i style="width:' + Math.round(100 * x.pr.frac) + '%"></i></div>').join('') + '</div>' : '<div class="small mute">No goals yet. Add a rating, a course, a skill level or games played.</div>');
    };
    const mgRows = () => { try { const A2 = window.Accounts; return A2 && A2.linked().length ? A2.rows().filter(x => x.perf !== 'puzzle').sort((a, b) => (b.n || 0) - (a.n || 0)).slice(0, 6) : []; } catch (e) { return []; } };   // 6 + the app's own = 7 choices
    const mgForm = () => { const t = q2('mgty') ? q2('mgty').value : 'rating', e = q2('mgex'); if (!e) return; const r = rating(), P3 = window.Progression;
      e.innerHTML = t === 'rating' ? '<input type="number" id="mgn" min="200" max="3500" step="50" value="' + (Math.round(r / 50) * 50 + 100) + '" aria-label="Rating">' + (mgRows().length ? '<select id="mgsp" aria-label="Which rating"><option value="">My Fianchetto rating</option>' + mgRows().map(x => '<option value="' + esc(x.site + '|' + x.perf) + '">' + esc(x.name + ' ' + x.perf + ' ' + x.r) + '</option>').join('') + '</select>' : '') : t === 'games' ? '<input type="number" id="mgn" min="1" max="9999" value="10" aria-label="Games">' : t === 'streak' ? '<input type="number" id="mgn" min="1" max="999" value="7" aria-label="Days">'
        : t === 'skill' ? '<select id="mgr">' + (P3 ? P3.config.skills.map(k => '<option value="' + esc(k.id) + '">' + esc(k.name) + '</option>').join('') : '') + '</select><input type="number" id="mgn" min="1" max="99" value="10" aria-label="Level">'
        : '<select id="mgr">' + (window.CHESS_COURSES || []).filter(c => c && Array.isArray(c.lessons)).map(c => '<option value="' + esc(c.id) + '">' + esc(c.title || c.id) + '</option>').join('') + '</select>'; };
    const mgOpen = eid => {
      const old = eid && mgLoad().find(g => g.id === eid);   // edit in place: the same goal id, replaced on Save
      const ty = { rating: 'Reach a rating', games: 'Play games', streak: 'Keep a streak', skill: 'Raise a skill', course: 'Finish a course' };
      A.dlg('<div class="hmdlg"><div class="hmrow"><h3 style="margin:0;font-size:18px">' + (old ? 'Edit this goal' : 'Add a goal') + '</h3><button class="ib" id="mgc">Cancel</button></div><div class="row" style="gap:6px;margin-top:10px;flex-wrap:wrap"><select id="mgty" aria-label="Goal">' + HJ.types.map(k => '<option value="' + k + '">' + ty[k] + '</option>').join('') + '</select><span id="mgex" class="row" style="gap:6px"></span><select id="mgtm" aria-label="Term"><option value="short">Short term</option><option value="long">Long term</option></select><button class="pri" id="mgok">' + (old ? 'Save' : 'Add') + '</button></div></div>');
      const d = document.getElementById('dlg'); d.onchange = e => { if (e.target.id === 'mgty') mgForm(); };
      d.onclick = e => { if (!q2('mgty')) { d.onclick = d.onchange = null; return; }   // closed by backdrop or Esc: drop the stale handlers
        if (e.target.closest('#mgc')) { d.onclick = d.onchange = null; return A.closeDlg(); }
        if (!e.target.closest('#mgok')) return; const t = q2('mgty').value, g = { id: old ? old.id : uid(), type: t, term: q2('mgtm').value, target: q2('mgn') && q2('mgn').value, ref: q2('mgr') && q2('mgr').value, start: old ? old.start : mgFacts().played };
        const sp = t === 'rating' && q2('mgsp') && q2('mgsp').value.split('|'), row = sp && sp[1] && mgRows().find(x => x.site === sp[0] && x.perf === sp[1]); if (row) { g.site = row.site; g.perf = row.perf; g.start = old && old.site === row.site && old.perf === row.perf ? old.start : row.r; }
        else if (t === 'rating' && old && old.site && (!q2('mgsp') || q2('mgsp').value === old.site + '|' + old.perf)) { g.site = old.site; g.perf = old.perf; g.start = old.start; }   // linked goal whose row is not listed now: keep it
        const L = mgLoad().filter(x => !old || x.id !== old.id), nl = HJ.add(L, g); if (nl.length === L.length) return A.toast('Check the number.'); store.set('mygoals', nl); d.onclick = d.onchange = null; A.closeDlg(); drawMG(); };
      if (old) { q2('mgty').value = old.type; q2('mgtm').value = old.term; }
      mgForm();
      if (old) { if (q2('mgn') && old.target != null) q2('mgn').value = old.target; if (q2('mgr') && old.ref != null) q2('mgr').value = old.ref; if (q2('mgsp') && old.site) { const v = old.site + '|' + old.perf; if (![...q2('mgsp').options].some(o => o.value === v)) { const o = document.createElement('option'); o.value = v; o.textContent = HJ.name(old, ''); q2('mgsp').appendChild(o); } q2('mgsp').value = v; } }
    };
    q('hmmg').onclick = e => { if (e.target.closest('#hmmga')) return mgOpen(); const ed = e.target.closest('[data-mgedit]'); if (ed) return mgOpen(ed.dataset.mgedit); const rm = e.target.closest('[data-mgrm]'); if (rm) { store.set('mygoals', mgLoad().filter(g => g.id !== rm.dataset.mgrm)); drawMG(); } };
    ['game', 'puzzle', 'lesson', 'prog:levelUp', 'goals'].forEach(n => off.push(bus.on(n, drawMG)));

    /* goals: a plain checklist on the page, and one button that opens the set-up menu */
    let sugg = null, aiMsg = '', adding = false, help = false, dlgOpen = false;
    const GO = { puzzles: 'puzzles', games: 'play', win: 'play', lessons: 'courses', minis: 'minis' };
    const LAB = { daily: 'Daily puzzle', puzzles: 'Solve puzzles', games: 'Play bot games', win: 'Beat a bot', lessons: 'Finish lessons', minis: 'Play mini-games', custom: 'My own task' };
    const drawGoals = () => {
      const S = roll(load()), el = q('hmg'), done = S.list.filter(g => isDone(S, g)).length, s = streak(S);
      q('hms').innerHTML = '';   // the Daily card streak (Start card at the top) is the only streak shown; the goals streak data is kept
      el.innerHTML = '<div class="hmrow"><h3>Daily goals</h3>' + (S.list.length ? '<span class="small mute">' + done + ' of ' + S.list.length + '</span>' : '') + '</div>' +
        (S.list.length ? '<div class="hmbar"><i style="width:' + Math.round(100 * done / S.list.length) + '%"></i></div>' : '<div class="small mute">No goals yet.</div>') +
        '<div class="hmgl">' + S.list.map(g => { const T = TYPES[g.type], c = cnt(S, g), d = isDone(S, g); return '<label class="hmg' + (d ? ' done' : '') + '" data-id="' + g.id + '"><input type="checkbox" data-id="' + g.id + '"' + (d ? ' checked' : '') + (T.manual ? '' : ' data-auto="1"') + '><span class="hmt">' + esc(T.label(g)) + '</span>' + (T.count ? '<span class="hmn">' + c + '/' + g.n + '</span>' : '') + '</label>'; }).join('') + '</div>' +
        (allDone(S) ? '<div class="small" style="margin-top:6px;color:var(--ok)">All done for today.</div>' : '') +
        '<button class="ib" id="hmset" style="margin-top:10px">Set up dailies</button>';
    };
    const addForm = () => '<div class="hmadd"><select id="hmty">' + Object.keys(LAB).map(k => '<option value="' + k + '">' + LAB[k] + '</option>').join('') + '</select><span id="hmex"></span><button class="pri" id="hmok">Add</button></div>';
    const extra = () => { const t = q2('hmty') && q2('hmty').value, e = q2('hmex'); if (!e) return; e.innerHTML = t === 'custom' ? '<input type="text" id="hmtx" placeholder="What do you want to do?" maxlength="80">' : t === 'win' ? '<input type="number" id="hmel" min="100" max="3200" step="50" value="' + nearBot(rating() + 100) + '" title="Bot rating">' : TYPES[t].fixed ? '' : '<input type="number" id="hmnn" min="1" max="99" value="5" title="How many per day">'; };
    const q2 = id => document.querySelector('#dlg #' + id);
    const suggBox = () => '<div class="hmsug"><div class="small mute" style="width:100%">Suggestions (tap to add):</div>' + sugg.map((g, i) => '<button class="chip" data-sg="' + i + '">' + esc(TYPES[g.type].label(g)) + '</button>').join('') + (sugg.length ? '<button class="chip" data-sg="all">Add all</button>' : '<span class="small mute">Nothing to add: you already have one of each kind.</span>') + '</div>';
    const HELP = 'Daily goals are your own checklist for each day. Add what you want to do (solve puzzles, play a bot, finish a lesson, beat a bot of a certain rating, or any task you type yourself) and how many. The app ticks them off for you as you play. Tasks you type yourself, you tick by hand on the home page. Everything resets each morning, and your streak grows for every day you finish all of them. "Suggest goals" picks some for your rating. "Ask AI" (shown only when the AI is on) asks the AI helper. Click a goal on the home page to jump to where you do it.';
    const drawSetup = () => {
      const S = roll(load()); if (!dlgOpen) return;
      A.dlg('<div class="hmdlg"><div class="hmrow"><h3 style="margin:0;font-size:18px">Set up daily goals</h3><span class="row" style="gap:6px"><button class="ib" id="hqh" title="How does this work?" aria-label="How does this work?">?</button><button class="ib" id="hqc">Done</button></span></div>' +
        (help ? '<div class="hmhelp">' + esc(HELP) + '</div>' : '') +
        '<div class="hmgl" style="margin-top:10px">' + (S.list.length ? S.list.map(g => '<div class="hmg"><span class="hmt">' + esc(TYPES[g.type].label(g)) + '</span><button class="hmx" data-rm="' + g.id + '" title="Remove this goal" aria-label="Remove this goal">×</button></div>').join('') : '<div class="small mute">No goals yet. Add one below.</div>') + '</div>' +
        '<div class="row" style="gap:6px;margin-top:12px;flex-wrap:wrap"><button class="ib" id="hma">' + (adding ? 'Cancel' : 'Add a goal') + '</button><button class="ib" id="hms2">Suggest goals</button>' + (CA.ai.available() ? '<button class="ib" id="hmai" title="Ask the AI helper to suggest goals">Ask AI</button>' : '') + '</div>' +
        (adding ? addForm() : '') + (sugg ? suggBox() : '') + (aiMsg ? '<div class="small mute" style="margin-top:6px">' + esc(aiMsg) + '</div>' : '') + '</div>');
      if (adding) extra();
    };
    const openSetup = () => { dlgOpen = true; adding = false; sugg = null; aiMsg = ''; help = false; drawSetup(); document.getElementById('dlg').onclick = onDlg; document.getElementById('dlg').onchange = e => { if (e.target.id === 'hmty') extra(); }; };
    const closeSetup = () => { dlgOpen = false; document.getElementById('dlg').onclick = null; document.getElementById('dlg').onchange = null; A.closeDlg(); };
    const addGoal = g => { const S = roll(load()); g.id = uid(); S.list.push(g); S.list.forEach(x => { if (x.type === 'setup') S.prog[x.id] = 1; }); commit(S); };
    const clean = g => { if (!g || !TYPES[g.type] || g.type === 'setup') return null; const o = { type: g.type }; if (!TYPES[g.type].fixed) o.n = Math.max(1, Math.min(99, Math.round(+g.n) || 3)); if (g.type === 'win') o.elo = Math.max(100, Math.min(3200, Math.round(+g.elo) || nearBot(rating() + 100))); if (g.type === 'custom') { o.text = String(g.text || '').slice(0, 80); if (!o.text) return null; } return o; };
    async function onDlg(e) {
      const t = e.target;
      if (t.closest('#hqc')) return closeSetup();
      if (t.closest('#hqh')) { help = !help; return drawSetup(); }
      if (t.closest('#hma')) { adding = !adding; sugg = null; return drawSetup(); }
      if (t.closest('#hms2')) { sugg = suggest(roll(load())); adding = false; aiMsg = ''; return drawSetup(); }
      if (t.closest('#hmok')) { const ty = q2('hmty').value, g = { type: ty }; if (ty === 'custom') g.text = q2('hmtx').value.trim(); if (ty === 'win') g.elo = q2('hmel').value; if (q2('hmnn')) g.n = q2('hmnn').value; const c = clean(g); if (!c) return; adding = false; return addGoal(c); }
      const rm = t.closest('[data-rm]'); if (rm) { const S2 = roll(load()); S2.list = S2.list.filter(g => g.id !== rm.dataset.rm); delete S2.prog[rm.dataset.rm]; return commit(S2); }
      const sg = t.closest('[data-sg]'); if (sg) { const list = sg.dataset.sg === 'all' ? sugg.slice() : [sugg[+sg.dataset.sg]]; sugg = null; return list.forEach(g => addGoal(g)); }
      if (t.closest('#hmai')) {
        aiMsg = 'Asking the AI helper...'; drawSetup(); const S3 = roll(load()), hist = Object.keys(S3.hist).sort().slice(-7).map(k => k + ': ' + S3.hist[k].done + '/' + S3.hist[k].total).join(', ') || 'no history yet';
        try {
          const types = 'daily (no n), puzzles (n), games (n), win (elo = bot rating), lessons (n), minis (n), custom (text)';
          const txt = await A.ai.once([{ role: 'system', content: 'You plan short daily chess training goals. Reply with ONLY a JSON array of 3 to 5 goals like [{"type":"puzzles","n":5},{"type":"win","elo":1200}]. Allowed types: ' + types + '. Keep it realistic for one day.' }, { role: 'user', content: 'My rating is about ' + rating() + '. My current goals: ' + (S3.list.map(g => TYPES[g.type].label(g)).join('; ') || 'none') + '. Last days (done/total): ' + hist + '. Suggest goals for today.' }], { temp: .4 });
          const arr = A.ai.json(txt), have = S3.list.map(g => g.type + (g.text || '')); const list = (Array.isArray(arr) ? arr : []).map(clean).filter(g => g && !have.includes(g.type + (g.text || ''))).slice(0, 5);
          if (list.length) { sugg = list; aiMsg = 'Suggestions from the AI helper. Pick the ones you want.'; } else aiMsg = 'The AI did not give usable goals. Try "Suggest goals" instead.';
        } catch (err) { aiMsg = 'Could not reach the AI helper. Check that it is on.'; }
        drawSetup();
      }
    }
    q('hmg').onclick = e => {
      if (e.target.closest('#hmset')) return openSetup();
      const row = e.target.closest('.hmg'); if (!row) return; const inp = row.querySelector('input'); if (!inp) return;
      if (inp.dataset.auto) { e.preventDefault(); const S = load(), g = S.list.find(x => x.id === row.dataset.id); if (!g) return; if (g.type === 'setup') { openSetup(); } else if (g.type === 'daily') { q('hmp').scrollIntoView({ block: 'center' }); } else if (GO[g.type]) ctx.show(GO[g.type]); }
    };
    q('hmg').onchange = e => { const c = e.target.closest('input[type=checkbox]'); if (!c || c.dataset.auto) return; const S = roll(load()); S.prog[c.dataset.id] = c.checked ? 1 : 0; commit(S); };
    off.push(bus.on('goals', () => { if (dead) return; drawGoals(); drawSetup(); }));
    off.push(bus.on('env', () => { if (!dead && dlgOpen && !q2('hmai') !== !CA.ai.available()) drawSetup(); if (!dead && !newsLoaded && env.caps.server) { newsLoaded = true; drawNews(); } }));

    /* quote */
    q('hmq').innerHTML = '<h3>Quote of the day</h3><div class="hmquote">“' + esc(dq[0]) + '”</div><div class="small mute">Attributed to ' + esc(dq[1]) + '</div>';

    /* headlines */
    const drawNews = async force => {
      const el = q('hmn'); if (!el) return; el.style.display = '';
      if (!env.caps.server && !force) { el.style.display = 'none'; return; }   // the headlines come through ChessApp's own server; without it there is nothing to show, so the card stays out of the way
      if (!env.online) { el.innerHTML = '<h3>Chess news</h3><div class="small mute">Online features are off, so no headlines are loaded. Turn them on in Settings (round button) under Data and connection.</div>'; return; }
      el.innerHTML = '<h3>Chess news</h3><div aria-busy="true" aria-label="Loading headlines"><span class="skel" style="display:block;width:90%;margin:8px 0"></span><span class="skel" style="display:block;width:75%;margin:8px 0"></span><span class="skel" style="display:block;width:85%;margin:8px 0"></span></div>';
      let r = null; try { r = await CA.net.json('/api/ext/news' + (force ? '?force=1' : '')); } catch (e) { }
      if (dead) return; const items = (r && r.items) || [];
      if (!items.length && !env.caps.server) { el.style.display = 'none'; return; }
      if (!items.length) { el.innerHTML = '<h3>Chess news</h3><div class="small mute">Could not load headlines (no internet, or the feeds are down).</div><button class="ib" id="hmnr" style="margin-top:6px">Try again</button>'; return; }
      el.innerHTML = '<div class="hmrow"><h3>Chess news</h3><span class="small mute">' + (r.cached ? 'saved copy' : 'live') + '</span></div><div class="hmnl">' + items.slice(0, 7).map(i => '<a href="' + esc(i.link) + '" target="_blank" rel="noopener noreferrer"><b>' + esc(i.title) + '</b><span class="small mute">' + esc(i.src) + (i.ts ? ' · ' + new Date(i.ts).toLocaleDateString() : '') + '</span></a>').join('') + '</div>' +
        '<div class="row" style="gap:6px;margin-top:8px"><button class="ib" id="hmnr">Refresh</button>' + (CA.ai.available() ? '<button class="ib" id="hmns">Summarize with AI</button>' : '') + '</div><div class="hmsum" id="hmsum"></div>';
      el._items = items;
    };
    q('hmn').onclick = async e => {
      if (e.target.closest('#hmnr')) return drawNews(true);
      if (e.target.closest('#hmns')) {
        const box = q('hmsum'), items = (q('hmn')._items || []).slice(0, 8); box.textContent = 'Summarizing...';
        try { await A.ai.stream([{ role: 'system', content: 'Summarize chess news in 3 to 4 short bullet points using ONLY the headlines and snippets given. Do not add facts that are not in them.' }, { role: 'user', content: items.map(i => '- ' + i.title + (i.blurb ? ' (' + i.blurb.slice(0, 160) + ')' : '')).join('\n') }], t => { if (!dead) box.textContent = t; }); box.insertAdjacentHTML('beforeend', '<div class="small mute" style="margin-top:4px">AI summary of the headlines only. Open the links for the real articles.</div>'); }
        catch (err) { box.textContent = 'Could not reach the AI model.'; }
      }
    };

        /* quick start: only 'Resume your game' stays (the other shortcuts are in the side menu) */
    const g0 = (() => { try { const g = JSON.parse(ls.get('chess', 'null')); return g && g.moves && g.moves.length ? g : null; } catch (e) { return null; } })();
    q('hmgo').innerHTML = (g0 ? '<button class="chip" data-go="play" data-res="1">Resume your game</button> ' : '') + '<button class="chip" data-go="trainer">Training plan</button>';
    q('hmgo').onclick = e => { const b = e.target.closest('[data-go]'); if (!b) return; if (b.dataset.res) { UI._pb = UI._pb || {}; UI._pb.game = true; } ctx.show(b.dataset.go); };

    /* Board Sense on Home: the card streak on the greeting line, then the skills line. Today's card is gone (Leif, Nov 8): the journey's choices carry the main button. Each part hides when its module is missing. */
    const BSc = window.BoardSense && BoardSense.card, P = window.Progression;
    const drawBS = () => {
      if (dead) return;
      q('hmtop').innerHTML = BSc ? BSc.flameHtml() : '';   // the card streak sits on the greeting line (no freezes text, no Trial)
      q('hmtop').querySelectorAll('[title^="Freezes"]').forEach(e => e.remove());
      if (P) q('hmsk').innerHTML = '<div class="hmskl" data-sk="1" role="button" tabindex="0" title="Open Skills">Total level <b>' + P.totalLevel() + '</b>' + P.config.skills.map(k => ' &middot; <span title="' + esc(k.desc) + '">' + esc(k.name) + ' ' + P.level(k.id) + '</span>').join('') + '</div>' + (P.modes().classic && P.classic ? P.classic.metersHtml() : '');   // one line that scrolls sideways on a phone
    };
    // Trends (Leif, Nov 10): skill ratings, not XP ("exp is a way of saying how much time youve put in"). Improving = the biggest rating rise over the range (daily snapshots); Weakness = measured skills furthest below your overall rating; XP stays as one "time put in" line. Symbols, not colour, carry the meaning.
    const SR = window.SkillRatings;
    const twDraw = () => { if (!P || !P.ledger || !SR) return; if (!SR.show().perf) { q('hmtw').hidden = true; return; }   // Show skill rating switch is off (Settings)
      const R = [['week', 'Week', 7], ['month', 'Month', 30], ['year', 'Year', 365]]; let rg = 'week'; try { rg = localStorage.getItem('hm-range') || 'week'; } catch (e) { }
      let hl = false; try { hl = !!ChessApp.store.get('hm-hidelosses', false); } catch (e) { }   // hide-losses switch (Leif, Nov 17)
      const cur = R.find(r => r[0] === rg) || R[0], t0 = Date.now() - cur[2] * 864e5; let sum = 0; P.ledger().forEach(e => { if (e.t >= t0) sum += e.xp; });
      const a = SR.all(); SR.snap(a); const nm = id => (P.config.skills.find(k => k.id === id) || {}).name || id, up = SR.rising(cur[2], hl ? 4 : 2, a), weak = SR.weakest(2, a), ov = SR.overall(a), un = P.config.skills.filter(k => !a[k.id]).map(k => k.name);
      let lk = ''; try { const L = SR.linked(); if (L.length) lk = '<div class="small mute">Linked accounts</div><div class="hmtw2">' + L.map(x => '<div class="hmrow"><span>' + esc(x.name + ' ' + x.perf) + '</span><b>' + x.r + (x.stale ? ' <span class="small mute">saved</span>' : '') + '</b></div>').join('') + '</div>'; } catch (e) { }
      q('hmtw').hidden = false;
      q('hmtw').innerHTML = '<div class="hmrow"><h3 style="margin:0">Trends</h3><span class="seg" id="hmtwr">' + R.map(r => '<button class="ib' + (r[0] === cur[0] ? ' on' : '') + '" data-r="' + r[0] + '">' + r[1] + '</button>').join('') + '</span></div>' +
        '<div class="hmtw2"><div><div class="small mute">▲ Improving</div>' + (up.length ? up.slice(0, 2).map(k => '<div class="hmrow"><span>' + esc(nm(k.id)) + '</span><b>▲ +' + k.up + (k.since ? ' <span class="small mute">since ' + esc(new Date(k.since + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })) + '</span>' : '') + '</b></div>').join('') : '<div class="small mute">No rating rise this ' + cur[1].toLowerCase() + ' yet.</div>') + '</div>' +
        (hl ? '<div><div class="small mute">▲ Also rising</div>' + (up.length > 2 ? up.slice(2).map(k => '<div class="hmrow"><span>' + esc(nm(k.id)) + '</span><b>▲ +' + k.up + '</b></div>').join('') : '<div class="small mute">No other rise this ' + cur[1].toLowerCase() + ' yet.</div>') + '</div>' : '<div><div class="small mute">▽ Weakness' + (ov ? ' (you: ' + ov + ')' : '') + '</div>' + (weak.length ? weak.map(k => '<div class="hmrow"><span>' + esc(nm(k.id)) + '</span><span class="small mute">▽ ' + k.r + '</span></div>').join('') : '<div class="small mute">' + (ov ? 'No skill below your overall.' : 'Not enough rated play yet.') + '</div>') + '</div>') + '</div>' +
        (un.length ? '<div class="small mute">Not measured yet: ' + esc(un.length > 4 ? un.slice(0, 3).join(', ') + ' and ' + (un.length - 3) + ' more' : un.join(', ')) + '. Play a game, do puzzles or Board Sense.</div>' : '') +
        lk +
        '<div class="hmrow"><span class="small mute">Time put in: +' + sum + ' XP this ' + cur[1].toLowerCase() + '</span><button class="small" id="hmhl" aria-pressed="' + hl + '" style="background:none;border:0;color:var(--mute);text-decoration:underline;min-height:44px;padding:0 4px;cursor:pointer">' + (hl ? 'Show weaknesses' : 'Hide weaknesses') + '</button></div>'; };   // Leif Nov 18: the switch stays out of the way; hidden weaknesses = two upward trends
    twDraw(); if (SR) SR.refresh().then(() => { if (!dead) twDraw(); });
    try { if (window.Accounts) { Accounts.refresh().then(() => { if (!dead) { twDraw(); drawMG(); } }, () => { }); off.push(Accounts.onSync(() => { if (!dead) { twDraw(); drawMG(); } })); } } catch (e) { }   // linked ratings: refresh once, redraw when they arrive or a sync ends   // imported games load async; draw again once they are read
    // From 1200px wide the puzzle board shrinks toward Trends under it (Leif, Nov 10) but never under 44 px squares (Leif, Nov 17, so Trends may need a small scroll); measured, as the header height varies
    const phoneFit = () => { const c = host.querySelector('.hmc'); if (!c) return; c.style.marginLeft = c.style.marginRight = ''; if (innerWidth >= 600) return;   // phone: the board the user plays on takes the full width (squares 44 px where the screen allows), Trends follow below
      const r = c.getBoundingClientRect(); c.style.marginLeft = (6 - r.left) + 'px'; c.style.marginRight = (r.right - innerWidth + 6) + 'px'; };
    const twFit = () => { phoneFit(); const t = q('hmtw'), bd = q('hmpb'), b = bd && bd.querySelector('.acb'); if (dead || !t || !b || t.hidden) return;
      if (innerWidth < 1200) return bd.style.removeProperty('--csz');
      const sc = scrollerOf(t), over = t.getBoundingClientRect().bottom + (sc ? sc.scrollTop : scrollY) + 8 - innerHeight, v = Math.min(Math.floor((q('hmp').clientWidth - 36) / 8), Math.max(44, Math.min(60, Math.floor((b.getBoundingClientRect().width - over) / 8)))) + 'px';   /* squares never under 44 px (Leif, Nov 17); Trends may then sit partly below the fold */   // shortcut: assumes Home starts at the top of its scroller
      if (bd.style.getPropertyValue('--csz') !== v) bd.style.setProperty('--csz', v); };
    const scrollerOf = e => { for (let p = e.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowY; if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight) return p; } return null; };
    if (window.ResizeObserver) { const ro = new ResizeObserver(() => requestAnimationFrame(twFit)); ro.observe(q('hmp')); ro.observe(q('hmtw')); }
    addEventListener('resize', twFit);
    q('hmtw').onclick = e => { if (e.target.closest('#hmhl')) { try { ChessApp.store.set('hm-hidelosses', !ChessApp.store.get('hm-hidelosses', false)); } catch (er) { } return twDraw(); } const r = e.target.closest('[data-r]'); if (r) { try { localStorage.setItem('hm-range', r.dataset.r); } catch (er) { } return twDraw(); } ctx.show('skills'); };
    // Footer (Leif, Nov 9): credits and report an issue live at the bottom of Home. Support has no link yet, so it is not shown.
    // CREDITS: keep in step with docs/BEFORE-PUBLIC.md when a set or library is added.
    const CREDITS = [['Pieces', [['Classic, Fianchetto', 'Colin M.L. Burnett', 'BSD'], ['Fantasy, Spatial, Celtic', 'Maurizio Monge', 'MIT'], ['Chessnut', 'Alexis Luengas', 'Apache 2.0'], ['Shapes', 'flugsio', 'CC BY-SA 4.0'], ['Pixel', 'RhosGFX', 'CC0 1.0'], ['Papercut', 'Nikolay Anzarov', 'CC BY 4.0'], ['Totoy', 'Kosal Sen', 'CC BY 4.0'], ['Firi', 'James Faure', 'CC BY 4.0'], ['Kiwen-suwi', 'neverRare', 'CC BY 4.0'], ['Shahi', 'Tamer Karatekin', 'Shahi Chess Font License 1.0 (unmodified)'], ['Eyes, Prmi', 'Maurizio Monge', 'MIT'], ['Icon', 'Skoll (game-icons.net)', 'CC BY 3.0'], ['Material', 'Pictogrammers (Material Design Icons)', 'Apache 2.0'], ['Awesome', 'Fonticons (Font Awesome Free)', 'CC BY 4.0'], ['Sense', 'sense-chess contributors', 'CC BY-SA 4.0'], ['Recoloured styles', 'follow the set they come from (CC BY-SA ones stay CC BY-SA)', ''], ['Staunton, Tourney, Toy and the other generated sets', 'Fianchetto', 'ours']]],
      ['Pictures', [['Bot icons', 'game-icons.net: Lorc, Delapouite, Skoll, Cathelineau, Faithtoken', 'CC BY 3.0']]],
      ['Code', [['Stockfish (optional engine)', 'the Stockfish developers', 'GPL-3'], ['PDF.js', 'Mozilla', 'Apache 2.0'], ['Tesseract.js', 'the Tesseract.js authors', 'Apache 2.0'], ['gifenc', 'Matt DesLauriers', 'MIT'], ['qrcode-generator', 'Kazuhiko Arase', 'MIT']]],
      ['Data', [['Puzzles and openings', 'the Lichess open database', 'CC0']]]];
    q('hmft').onclick = e => { const b = e.target.closest('[data-ft]'); if (!b) return;
      if (b.dataset.ft === 'credits') return A.dlg('<div class="hd"><b>Credits</b></div><div class="bd">' + CREDITS.map(g => '<h3 style="margin:10px 0 4px">' + g[0] + '</h3>' + g[1].map(c => '<div class="hmrow" style="padding:3px 0"><span><b>' + esc(c[0]) + '</b> <span class="mute">' + esc(c[1]) + '</span></span><span class="small mute">' + esc(c[2]) + '</span></div>').join('')).join('') + '<div class="small mute" style="margin-top:10px">Full licence texts are in the web/vendor and web/pieces folders.</div></div>');
      const rpt = ['Fianchetto ' + (A.version || ''), 'Screen: ' + (A.look ? A.look.current() : '') + ' (' + document.documentElement.dataset.look + ' / ' + document.documentElement.dataset.theme + ')', 'Window: ' + innerWidth + 'x' + innerHeight, 'Browser: ' + navigator.userAgent, 'Last error: ' + (window.__lastErr || 'none'), '', 'What happened:', ''].join('\n');
      A.dlg('<div class="hd"><b>Report an issue</b></div><div class="bd"><div class="small mute">Say what happened under the last line, then copy the text and send it to the developer. Nothing is sent from here.</div><textarea id="hmrp" rows="10" style="width:100%;margin-top:8px;font-family:monospace">' + esc(rpt) + '</textarea><div class="row" style="gap:6px;margin-top:8px"><button class="ib" id="hmrx">Close</button><button class="pri" id="hmrc">Copy the report</button></div></div>');
      document.getElementById('hmrx').onclick = () => A.closeDlg(); document.getElementById('hmrc').onclick = () => { const t = document.getElementById('hmrp').value; (A.copy ? A.copy(t) : navigator.clipboard.writeText(t)); }; };
    // Your level (Leif, Nov 9): asked once, on Home, until answered; Settings > Advanced asks again. Same store key as the School world ('startlevel' = { pick, at, result }).
    // Beginner = the Start here lessons, Know the rules = a short placement, Advanced = the instructor test (start-lessons.js, boardsense-place.js, start-instructor.js). A pick shows only when its file is loaded.
    // shortcut: the lesson / test runs in a dialog and is not stopped when the dialog is closed half way; give it a page of its own if that causes trouble
    const LV = [['beginner', 'Beginner', 'Lessons from scratch', () => !!window.StartLessons], ['rules', 'Know the rules', 'A short placement', () => !!lvGame()], ['intermediate', 'Intermediate', 'Straight to training', () => true], ['advanced', 'Advanced', 'Play the instructor', () => !!window.StartInstructor]];
    const lvGame = () => { try { const B = window.BoardSense, g = B && B.place && B.list().find(x => B.place.eligible(x.id)); return g ? g.id : null; } catch (e) { return null; } };
    const lvSet = (pick, result) => { try { ChessApp.store.set('startlevel', { pick, at: Date.now(), result: result || null }); } catch (e) { } lvDraw(); };
    const lvRun = (title, start) => { A.dlg('<div class="hd"><b>' + title + '</b></div><div class="bd"><div id="hmlvb"></div></div>', true); start(document.getElementById('hmlvb')); };
    const lvDraw = () => { let v = null; try { v = ChessApp.store.get('startlevel', null); } catch (e) { } const el = q('hmlv'); if (!el) return; el.hidden = !!(v && v.hide);
      const SG = window.StartInstructor && StartInstructor.game, lv = v && v.pick ? (v.result && v.result.level) || v.pick : null;
      if (lv && !el.hidden) el.innerHTML = '<div class="hmrow"><span><b>Your level: ' + esc(SG && SG.NAME[lv] || lv) + '</b>' + (v.result && v.result.stage ? ' <span class="small mute">instructor game, stage ' + v.result.stage + ' of 3</span>' : '') + '</span><span>' + (v.result && v.result.review ? '<button class="hmfl" data-lvx="review">See the review</button> ' : '') + '<button class="hmfl" data-lvx="again">Ask again</button> <button class="hmfl" data-lvx="hide">Hide</button></span></div>' +
        (SG && SG.SUGGEST[lv] ? '<div class="small mute" style="margin-top:6px">Suggested for you</div><div class="row" style="gap:8px;flex-wrap:wrap;margin-top:6px">' + SG.SUGGEST[lv].map(x => '<button class="ib" data-lvt="' + x[1] + '">' + esc(x[0]) + '</button>').join('') + '</div>' : '');
      else { el.hidden = true; let asked = 1; try { asked = ChessApp.store.get('startlevel-asked', 0); } catch (e) { }   // not answered: asked once in a popup (Leif, Nov 10), never as a box on Home; Settings > Advanced asks again
        if (asked || document.documentElement.classList.contains('nolook')) return;   // the first-run look picker comes first; the popup follows its reload
        if (lvQueued) return; lvQueued = 1;   // one timer only: lvDraw runs again on each redraw
        setTimeout(() => { lvQueued = 0; let a2 = 0; try { a2 = ChessApp.store.get('startlevel-asked', 0); } catch (e) { }
        if (a2 || dead || !host.offsetParent || (window.A && A.cur === 'library')) return;   // only while Home is the screen in view (not over another screen); otherwise asked on the next visit
        try { ChessApp.store.set('startlevel-asked', 1); } catch (e) { }
        A.dlg('<div class="hd"><b>Welcome to Fianchetto</b></div><div class="bd" id="hmlvp"><b>Where do you stand?</b> <span class="small mute">Asked once, so the app starts at your level. Be honest: this is not graded. You can answer later in Settings &gt; Advanced.</span><div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px">' + LV.filter(p => p[3]()).map(p => '<button class="ib" data-lv="' + p[0] + '" title="' + p[2] + '"><b>' + p[1] + '</b> <span class="small mute">' + p[2] + '</span></button>').join('') + (window.StartInstructor ? '<button class="ib" data-lv="unsure" title="One game against the instructor places you: each stage is the test for one level"><b>Not sure?</b> <span class="small mute">Play the instructor</span></button>' : '') + '</div></div>', true);
        document.getElementById('hmlvp').onclick = e => { if (e.target.closest('[data-lv]')) { A.closeDlg(); lvPick(e); } }; }, 400); } };
    q('hmlv').addEventListener('click', e => { const t = e.target.closest('[data-lvt]'), x = e.target.closest('[data-lvx]'); if (t) return ctx.show(t.dataset.lvt);
      if (x && x.dataset.lvx === 'review') { if (window.StartInstructor) StartInstructor.want = 'review'; return ctx.show('instructor'); }   // the stored result and review (start-instructor.js)
      if (x) { try { const v = ChessApp.store.get('startlevel', null); ChessApp.store.set('startlevel', x.dataset.lvx === 'hide' && v ? Object.assign(v, { hide: 1 }) : null); } catch (er) { } lvDraw(); } });
    const lvPick = e => { const b = e.target.closest('[data-lv]'); if (!b) return; const unsure = b.dataset.lv === 'unsure', k = unsure ? 'advanced' : b.dataset.lv, done = r => { lvSet(k, r); A.closeDlg(); };   // Not sure = the instructor game places you (saved like the Advanced pick; the level shown is the game's result)
      if (k === 'beginner') lvRun('Start here', el => StartLessons.open(StartLessons.next(), el, done));
      else if (k === 'rules') { const id = lvGame(); lvRun('A short placement', el => BoardSense.place.run(id, el, { retake: true }, () => done(Object.assign({ game: id }, BoardSense.place.status(id) || { skipped: true })))); }
      else if (k === 'advanced') ctx.show('instructor');   // its own page: a game left half way is saved and goes on (start-instructor.js)
      else { lvSet(k, null); A.toast('Set to Intermediate. Change it in Settings > Advanced.'); } };
    lvDraw();
    q('hmsk').onclick = e => { if (e.target.closest('[data-sk]')) ctx.show('skills'); };
    ['prog:levelUp', 'bs:cardComplete', 'bs:roundEnd'].forEach(n => off.push(bus.on(n, drawBS)));
    drawBS();
    /* Continue reading: the 1-3 books opened last (store bookread:<id> from the readers; `at` = last save time, a book without it sorts last), with how far and a button that opens it at the spot. Needs the server (the book list); hidden without it or with no book started. */
    const drawRead = async () => {
      const el = q('hmrd'); if (!el || !env.caps.server) return;
      const S = window.ChessApp && ChessApp.store, BM = window.BookMarks; if (!S) return;
      let rows = []; try { rows = S.keys().filter(k => /^bookread:[^~]+$/.test(k)).map(k => Object.assign({ id: k.slice(9) }, S.get(k, null))).filter(r => r.pct > 0 && r.pct < 100).sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 8); } catch (e) { }
      if (!rows.length) return;
      el.hidden = false; el.innerHTML = '<h3>Continue reading</h3><span class="skel" style="display:block;height:44px"></span>';
      let list = []; try { list = (await (await fetch('/api/books')).json()).books || []; } catch (e) { }
      if (dead) return;
      rows = rows.map(r => ({ r, b: list.find(x => x.id === r.id) })).filter(x => x.b).slice(0, 3);
      if (!rows.length) { el.hidden = true; return; }
      el.innerHTML = '<h3>Continue reading</h3>' + rows.map((x, i) => '<div class="row" style="gap:10px;align-items:center;margin:6px 0"><div style="flex:1;min-width:0"><b class="small" style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(x.b.title) + '</b><span class="small mute">Read ' + Math.round(x.r.pct) + '%</span></div><button class="ib pri" style="min-height:44px" data-rd="' + i + '">Continue</button></div>').join('');
      el.onclick = e => { const b = e.target.closest('[data-rd]'); if (!b) return; const r = rows[+b.dataset.rd].r, pg = r.pages ? Math.max(1, Math.round(r.pct * r.pages / 100)) : null; A.showPage('library'); if (BM) setTimeout(() => BM.jump(r.id, r.rb, r.ry, pg), 700); };   /* shortcut: the Library draws the reader and loads its list on its own; wait 700 ms for that, until books.js's opener awaits load() (book chat) */
    };
    drawRead();
    drawPuzzle(); drawRun(); drawGoals(); drawMG(); drawNews();
    /* the Staircase is the way to play for every normal theme: its tile (current step + Start) sits at the top of the daily area. Hook: ModeFrame.staircase -> Staircase.tile(host, ctx), else the old staircase ways(). */
    const MFr = window.ModeFrame, stcHost = q('hmstc'), stcCtx = Object.assign({}, ctx, { foot: runEl }), runHome = () => { if (!runEl.isConnected) stcHost.after(runEl); };   // the tile puts the Daily run inside its card; no tile: it stands right under it
    let stcStop = null; if (MFr) stcStop = MFr.staircase(stcHost, stcCtx); if (!stcHost.firstChild) stcHost.style.display = 'none'; runHome();
    stcRefresh = () => { if (dead || !MFr) return; if (typeof stcStop === 'function') { try { stcStop(); } catch (e) { } } stcHost.innerHTML = ''; stcStop = MFr.staircase(stcHost, stcCtx); stcHost.style.display = stcHost.firstChild ? '' : 'none'; runHome(); };   // the daily run added a step: draw the journey again
    return () => { if (typeof stcStop === 'function') { try { stcStop(); } catch (e) { console.error(e); } } dead = true; if (stopRun) { try { stopRun(); } catch (e) { } } sty.remove(); if (dlgOpen) closeSetup(); off.forEach(f => f()); if (board) board.destroy(); board = null; };
  };
  /* phone: the on-screen keyboard must not cover a focused text box (one global listener, set once) */
  if (!window.__kbScroll) { window.__kbScroll = 1; document.addEventListener('focusin', e => { const t = e.target; if (innerWidth < 700 && t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) setTimeout(() => { try { t.scrollIntoView({ block: 'center' }); } catch (x) {} }, 300); }); }
})();
