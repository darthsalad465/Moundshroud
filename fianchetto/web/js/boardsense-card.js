// Board Sense P3 Daily card (+ U6 summary, U8 Start card, U9 Done for today). One card a day in store 'bs-card': warm-up (sight / threat), the weakest-skill game, Smart Tactics as the review slot (My-games items first).
// BoardSense.card: plan(inp) pure; inputs(); today(inp?) -> state { day, plan, i, results, sess, bonus, snap, complete, stopped, score? }; record(s, r), stop(s) -> { complete }, complete(s) (once a day: bus bs:cardComplete + cardStreak.onCardComplete),
//   summary(s, now?) -> { items:[3], xp:[{skill,xp}], score }, score(s), curveballOn(), status(), flameHtml(), startHtml(), open(host, { onExit }) runner; pending = Home asked the hub to start. Numbers: BoardSense.config.card. Self-check: tools/card-test.js.
(function (root) {
  const BS = root.BoardSense; if (!BS) return;
  const C = BS.addConfig('card', { rounds: 15, minutes: 12, bonusMs: 120000, warmups: ['sight', 'threat', 'structure'], noWeak: ['tactic'] });   // rounds ~ minutes; the 2-minute bonus round after the summary
  const KEY = 'bs-card', mem = {}, A = () => root.ChessApp, P = () => root.Progression, ST = () => root.SmartTactics, esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const rd = () => { const d = A() && A().store ? A().store.get(KEY, null) : (mem[KEY] ? JSON.parse(mem[KEY]) : null); return d && d.plan ? d : null; };
  const save = s => { if (A() && A().store) A().store.set(KEY, s); else mem[KEY] = JSON.stringify(s); return s; };
  const emit = (n, d) => { try { A() && A().bus && A().bus.emit(n, d); } catch (e) { } };
  const sfx = n => { try { A() && A().sfx && A().sfx.play(n); } catch (e) { } };   // the app's sound switch decides if it is heard
  const dk = () => BS.dayKey(BS._clock.now()), nameOf = id => (BS.list().find(g => g.id === id) || {}).name || id;

  /* ----- plan (pure) ----- */
  const plan = i => {
    const rnd = i.rnd || Math.random, has = id => i.games.some(g => g.id === id), w = (i.warmups || C.warmups).filter(has), warm = w.length ? w[Math.floor(rnd() * w.length)] : null;
    const cand = i.games.filter(g => !C.warmups.includes(g.id) && !C.noWeak.includes(g.id)).sort((a, b) => (a.level == null ? 1e9 : a.level) - (b.level == null ? 1e9 : b.level) || a.rating - b.rating);
    const fw = i.focus && i.focus.games || {}, fs = i.focus && i.focus.skills || {}, sw = g => Object.keys(fs).reduce((m, k) => Math.max(m, fs[k] * ((g.skills || {})[k] || 0)), 0);   // B13: a weekly skill focus picks the game that trains it most
    const weak = cand.length ? (cand.filter(g => fw[g.id]).sort((a, b) => fw[b.id] - fw[a.id])[0] || cand.filter(g => sw(g) > 0).sort((a, b) => sw(b) - sw(a))[0] || cand[0]).id : null, tac = has('tactic') ? 'tactic' : null, games = [weak, tac].filter(Boolean);
    const seed = Math.floor(rnd() * 2147483647), o = { warmup: warm || weak || tac, games, rounds: i.rounds }, cap = BS.mix(Object.assign({ rnd: BS.rng(seed) }, o)).filter(r => r.gameId === 'tactic').length;   // same seed twice: the burst layout does not depend on the due items, so cap = Smart Tactics rounds
    const due = (i.myDue || []).map(x => 'mygames:' + x).concat(i.tacticDue || []).slice(0, cap).map(x => ({ gameId: 'tactic', itemId: x }));
    const seq = BS.mix(Object.assign({ due, rnd: BS.rng(seed) }, o)).map(r => r.gameId === 'tactic' && !(r.itemId || '').startsWith('mygames:') ? Object.assign(r, { mode: i.curveball ? 'curveball' : 'spaced' }) : r);
    return { warm, weak, review: tac, curveball: !!i.curveball, rounds: seq };
  };
  const curveballOn = () => !!(BS.auto && BS.auto.list().some(t => BS.auto.isAuto(t)));
  const mainLevel = id => { const p = P(); if (!p || !p.skillsOf) return null; const r = p.skillsOf(id), k = Object.keys(r).sort((a, b) => r[b] - r[a])[0]; return k ? p.level(k) : null; };
  const themeFirst = a => { const fw = root.WeeklyPlan && root.WeeklyPlan.weightsNow(), th = fw && fw.themes, w = x => (th && x.item && th[x.item.t || (x.item.p && x.item.p.t)]) || 0; return (th ? a.map((x, k) => ({ x, k })).sort((p, q) => w(q.x) - w(p.x) || p.k - q.k).map(o => o.x) : a).map(x => x.id); };   // B4: due items of a focus theme first
  const inputs = () => {
    const sum = {}; BS.summary().forEach(x => { sum[x.id] = x; });
    return { warmups: C.warmups, games: BS.list().map(g => ({ id: g.id, level: mainLevel(g.id), rating: sum[g.id] ? sum[g.id].rating : 1200, skills: P() && P().skillsOf ? P().skillsOf(g.id) : {} })), myDue: BS.sched ? BS.sched.due('mygames').concat(ST() ? ST().crsDue().concat(ST().repDue ? ST().repDue() : []) : []).map(x => x.itemId) : [], tacticDue: themeFirst(BS.due('tactic')), curveball: curveballOn(), focus: root.WeeklyPlan ? root.WeeklyPlan.weightsNow() : null, rounds: C.rounds, rnd: Math.random };
  };
  const snap = () => { const r = {}; BS.progress().forEach(x => { r[x.id] = { r: x.rating, best: x.best }; }); const xp = {}, p = P(); if (p && p.config) p.config.skills.forEach(s => { xp[s.id] = p.xp(s.id); }); return { ratings: r, xp }; };

  /* ----- state ----- */
  const today = inp => {
    const s = rd(); if (s && s.day === dk()) return s;
    const i = inp || inputs(); return save({ day: dk(), plan: plan(i), i: 0, results: [], sess: [], bonus: BS.bonus.state(), snap: snap(), complete: false, stopped: false, cur: null, tiredAt: null });
  };
  const score = s => s.results.reduce((t, r) => t + Math.round(100 * (r.score || 0)) * (r.bonus ? BS.bonus.scoreMult : 1), 0);   // shown score only: bonus rounds count double
  const record = (s, r) => { s.results.push({ gameId: r.gameId, ok: !!r.ok, score: r.score || 0, ms: r.ms, bonus: !!r.bonus }); s.sess.push({ ok: !!r.ok, ms: r.ms || 0 }); s.i++; s.cur = null; return save(s); };
  const complete = s => {
    if (s.complete) return s.sum; s.complete = true; save(s);
    emit('bs:cardComplete', { day: s.day, rounds: s.results.length, score: score(s) });
    try { BS.cardStreak.onCardComplete(); } catch (e) { }
    s.sum = summary(s); return save(s).sum;
  };
  const stop = s => { s.stopped = true; const c = BS.fatigue.cardCounts(s.i, s.plan.rounds.length); save(s); if (c) complete(s); return { complete: c }; };

  /* ----- summary (U6): exactly three items, never a fall ----- */
  const summary = (s, now) => {
    now = now || snap(); const a = s.snap || { ratings: {}, xp: {} }, st = BS.cardStreak.state(), n = s.results.length;
    const rise = Object.keys(now.ratings).map(id => ({ id, d: Math.round(now.ratings[id].r - (a.ratings[id] ? a.ratings[id].r : now.ratings[id].r)) })).filter(x => x.d > 0).sort((x, y) => y.d - x.d);
    const xp = Object.keys(now.xp).map(k => ({ skill: k, xp: now.xp[k] - (a.xp[k] || 0) })).filter(x => x.xp > 0).sort((x, y) => y.xp - x.xp);
    const pb = Object.keys(now.ratings).filter(id => a.ratings[id] && now.ratings[id].best > a.ratings[id].best)[0];
    const one = rise.length ? { text: nameOf(rise[0].id) + ' rating +' + rise[0].d } : xp.length ? { text: skillName(xp[0].skill) + ' +' + xp[0].xp + ' XP' } : { text: 'Card done: ' + n + ' rounds' };
    const two = pb ? { text: 'New best: ' + nameOf(pb) + ' ' + Math.round(now.ratings[pb].best), pb: true } : st.count > 1 && st.count === st.best ? { text: 'Longest streak so far: ' + st.count + ' days', pb: true } : { text: n + ' rounds played' };
    const three = { text: 'Streak: ' + st.count + (st.count === 1 ? ' day' : ' days') + (st.count >= st.goal ? ', goal of ' + st.goal + ' reached' : ', ' + st.count + ' of ' + st.goal), streak: true };
    return { items: [one, two, three], xp, score: score(s) };
  };
  const skillName = id => { const p = P(), k = p && p.config && p.config.skills.find(s => s.id === id); return k ? k.name : id; };

  /* ----- small displays ----- */
  const flameHtml = () => { let s = { count: 0, freezes: 0, goal: 7 }; try { s = BS.cardStreak.catchUp(); } catch (e) { } return '<span class="bs-flame" title="Card streak: days in a row with a finished card"><span style="font-size:1.3em">&#128293;</span> <b>' + s.count + '</b> <span class="small mute">/ ' + s.goal + '</span> <span title="Freezes: each covers one missed day">' + (s.freezes ? '&#129482;'.repeat(s.freezes) : '<span class="small mute">no freezes</span>') + '</span>' + weekDots(s) + '</span>'; };
  /* Mon-Sun dots: filled = card done, ice = freeze used, empty = missed, ring = today, faint = still to come */
  const weekDots = s => { let w = []; try { w = BS.cardStreak.week(s); } catch (e) { return ''; } const L = { done: 'card done', frozen: 'saved by a freeze', missed: 'missed', today: 'today: not done yet', future: '' };
    return ' <span class="bs-week" style="display:inline-flex;gap:3px;vertical-align:middle;margin-left:6px">' + w.map(d => '<span title="' + d.key + (L[d.state] ? ': ' + L[d.state] : '') + '" style="width:17px;height:17px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;' + ({ done: 'background:var(--acc);color:var(--onacc)', frozen: 'background:#7cc4ef;color:#10202c', missed: 'border:1px solid var(--line);color:var(--mute)', today: 'border:2px solid var(--acc);color:var(--text)', future: 'border:1px dashed var(--line);color:var(--mute)' })[d.state] + '">' + d.label + '</span>').join('') + '</span>'; };
  const status = () => { const s = rd(), t = s && s.day === dk() ? s : null; return { done: !!(t && t.complete), started: !!(t && t.i > 0), i: t ? t.i : 0, total: t ? t.plan.rounds.length : C.rounds, minutes: C.minutes }; };
  const startHtml = () => {
    const x = status(); return '<div class="card bs-start" style="margin:0 0 10px;padding:12px"><div class="row" style="justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px"><b>Today\'s card</b>' + flameHtml() + '</div>' +
      (x.done ? '<div style="font-size:1.2em;margin:10px 0 2px">Done for today &#10003;</div><button class="ib" data-bscard="1" style="width:100%;min-height:48px">See today\'s summary</button>'
        : '<button class="pri" data-bscard="1" style="width:100%;min-height:64px;font-size:1.25em;margin-top:8px">' + (x.started ? 'Continue today\'s card (' + x.i + ' of ' + x.total + ')' : 'Start today\'s card (~' + x.minutes + ' min)') + '</button>') + '</div>';
  };

  /* ----- runner ----- */
  const open = (host, o) => {
    o = o || {}; let s = today(), alive = true, inner = null, tick = null; const out = () => { alive = false; if (tick) clearInterval(tick); tick = null; if (inner) { inner(); inner = null; } host.onclick = null; host.innerHTML = ''; if (o.onExit) o.onExit(); };
    const shell = h => { if (inner) { inner(); inner = null; } host.innerHTML = '<div class="wpw bs-card">' + h + '</div>'; };
    const btn = (k, t, p) => '<button class="' + (p ? 'pri' : 'ib') + '" data-cd="' + k + '" style="width:100%;min-height:52px;font-size:1.1em;margin-top:8px">' + t + '</button>';
    const label = r => r.warmup ? 'Warm-up' : r.slot === 2 ? 'Weak spot' : (r.itemId || '').startsWith('mygames:crs:') ? 'Course review' : (r.itemId || '').startsWith('mygames:rep:') ? 'Repertoire review' : (r.itemId || '').startsWith('mygames:') ? 'From your games' : 'Review';
    const go = () => {
      if (!alive) return; if (s.complete) return done(); if (s.i >= s.plan.rounds.length) return finish();
      const r = s.plan.rounds[s.i], total = s.plan.rounds.length, fresh = !s.cur || s.cur.i !== s.i;
      if (fresh) { s.cur = { i: s.i, bonus: BS.bonus.roll(s.bonus, s.i, total, Math.random) }; save(s); if (s.cur.bonus) sfx('levelup'); }
      const bonus = s.cur.bonus, t0 = Date.now(); let answered = false, tired = null;
      shell('<div class="row" style="gap:8px;align-items:center;margin-bottom:6px"><button class="ib" data-cd="pause">&larr; Pause</button><b style="flex:1">' + label(r) + ' &middot; round ' + (s.i + 1) + ' of ' + total + '</b><span class="small mute">Score ' + score(s) + '</span></div>' +
        '<div style="height:6px;background:rgba(128,128,128,.25);border-radius:3px;margin-bottom:8px"><i style="display:block;height:100%;width:' + Math.round(100 * s.i / total) + '%;background:var(--ok,#3a9);border-radius:3px"></i></div>' +
        (bonus ? '<div class="card" style="margin:0 0 8px;padding:8px;text-align:center"><b>&#11088; Bonus round</b> <span class="small">double points, extra XP</span></div>' : '') + '<div id="cdg"></div>');
      const g = host.querySelector('#cdg'), after = (ok, sc, ms) => {
        answered = true; const wall = Date.now() - t0; record(s, { gameId: r.gameId, ok, score: sc, ms, bonus }); BS.fatigue.addMinutes(wall);
        if (!s.tiredAt && BS.fatigue.check(s.sess).tired) { s.tiredAt = s.i; save(s); tired = 'accuracy'; } else if (BS.fatigue.check45()) tired = '45min';
        return bonus ? '<div class="small" style="margin-top:6px"><b>Bonus: ' + Math.round(100 * (sc || 0)) * BS.bonus.scoreMult + ' points</b> (double)</div>' : '';
      }, next = () => { if (!alive) return; if (tired) return ask(tired); go(); };
      const myId = (r.itemId || '').startsWith('mygames:') ? r.itemId.slice(8) : null; let it = myId && BS.sched.get(myId), kn = bonus ? { bonus: true } : undefined;
      if (it && it.gameId === 'rep') it = ST() && ST().repDue ? ST().repDue().find(x => x.itemId === myId) : null;   // repertoire records hold only the side; rebuild the position from the tree
      if (it && ST() && ST().mountMy) {
        const cl = ST().mountMy(g, it, res => { if (answered) return; const sc = res.ok ? 1 : 0, extra = after(res.ok, sc, res.ms); ST().finish(it, res.ok, res.ms, kn); const d = document.createElement('div'); d.innerHTML = extra + btn('cont', 'Continue', 1); g.appendChild(d); g._next = next; });
        inner = () => { try { cl(); } catch (e) { } }; return;
      }
      const pick = r.gameId === 'tactic' && ST() && ST().withRates ? id => ST().withRates(r.mode || 'spaced', () => BS.next(id)) : null;
      inner = BS.play(r.gameId, g, { maxRounds: 1, knobs: kn, pick, onRound: (res, item, rr) => after(res.ok, res.score, res.ms), onExit: () => { if (!alive) return; if (answered) next(); else pauseScreen(); } });
    };
    const ask = kind => {
      shell('<div class="card" style="padding:14px"><b>' + esc(BS.fatigue.prompt.text) + '</b>' + btn('finish', 'Finish card', 1) + btn('stop', 'Stop for today') + '</div>'); s._kind = kind;
    };
    const pauseScreen = () => { shell('<div class="card" style="padding:14px"><b>Paused</b><div class="small mute">Your card waits here for the rest of today (round ' + (s.i + 1) + ' of ' + s.plan.rounds.length + ').</div>' + btn('resume', 'Resume', 1) + btn('leave', 'Back') + '</div>'); };
    const flame = () => '<div style="text-align:center;margin:10px 0;font-size:1.1em">' + flameHtml() + '</div>';
    const finish = () => {
      const sm = complete(s); shell('<h2 class="pbh">Card complete</h2>' + sm.items.map(x => '<div class="card" style="margin:6px 0;padding:12px;font-size:1.1em">' + (x.pb ? '&#127942; ' : x.streak ? '&#128293; ' : '&#128200; ') + esc(x.text) + '</div>').join('') +
        (sm.xp.length ? '<div class="small mute" style="margin:10px 0 2px">XP gained</div><div class="row" style="gap:6px;flex-wrap:wrap">' + sm.xp.map(x => '<span class="card" style="margin:0;padding:4px 10px">' + esc(skillName(x.skill)) + ' +' + x.xp + '</span>').join('') + '</div>' : '') +
        btn('bonus', 'One more: 2-minute bonus round', 1) + btn('done', 'Skip to done'));
    };
    const stopped = () => { shell('<div class="card" style="padding:14px"><b>Stopped for today.</b><div class="small mute">That was ' + s.i + ' of ' + s.plan.rounds.length + ' rounds, under the ' + Math.round(100 * BS.config.fatigue.cardShare) + '% that counts as a finished card. Your card is saved: pick it up later today.</div>' + btn('leave', 'Back', 1) + '</div>'); };
    const done = () => {
      let tm = []; try { const p = plan(inputs()); tm = [p.warm ? 'Warm-up: ' + nameOf(p.warm) : null, p.weak ? 'Weak spot: ' + nameOf(p.weak) : null, p.review ? 'Review: ' + nameOf(p.review) : null].filter(Boolean); } catch (e) { }
      shell('<div style="text-align:center;padding:16px 0"><div style="font-size:2.4em">&#127769;</div><h2 class="pbh">Done for today</h2><div class="small mute">Rest is part of training. See you tomorrow.</div></div>' + flame() +
        '<div class="card" style="padding:12px"><b>Tomorrow</b>' + tm.map(t => '<div class="small" style="margin-top:4px">' + esc(t) + '</div>').join('') + '</div>' + btn('leave', 'Back', 1));
    };
    const bonusRound = () => {
      const open1 = BS.list().filter(g => !(BS.moved && BS.moved[g.id]) && !(P() && P().lockText && P().lockText(g.id))); if (!open1.length) return done();
      const gm = open1[Math.floor(Math.random() * open1.length)], end = BS._clock.now() + C.bonusMs; let pts = 0;
      const tm = () => { const e = host.querySelector('#cdt'); if (e) e.textContent = Math.max(0, Math.ceil((end - BS._clock.now()) / 1000)) + 's'; };
      const round = () => {
        if (!alive) return; if (BS._clock.now() >= end) return bonusEnd(pts);
        shell('<div class="row" style="gap:8px;align-items:center;margin-bottom:6px"><b style="flex:1">&#11088; Bonus round &middot; ' + esc(gm.name) + '</b><span class="small">Points ' + pts + ' (double)</span><b id="cdt"></b></div><div id="cdg"></div>'); tm();
        let a = false; inner = BS.play(gm.id, host.querySelector('#cdg'), { maxRounds: 1, knobs: { bonus: true }, onRound: (res) => { a = true; pts += Math.round(100 * (res.score || 0)) * BS.bonus.scoreMult; BS.fatigue.addMinutes(res.ms || 0); return '<div class="small" style="margin-top:6px"><b>+' + Math.round(100 * (res.score || 0)) * BS.bonus.scoreMult + ' points</b> (double)</div>'; }, onExit: () => { if (alive) a ? round() : done(); } });
      };
      tick = setInterval(tm, 500); round();
    };
    const bonusEnd = pts => { if (tick) clearInterval(tick); tick = null; shell('<div class="card" style="padding:14px;text-align:center"><b>Bonus round over</b><div style="font-size:1.6em;margin:6px 0">' + pts + ' points</div><div class="small mute">Double points count for the score only.</div>' + btn('done', 'Done', 1) + '</div>'); };
    host.onclick = e => {
      const b = e.target.closest('[data-cd]'); if (!b) return; const k = b.dataset.cd;
      if (k === 'cont') return (host.querySelector('#cdg')._next || go)();
      if (k === 'pause') return pauseScreen(); if (k === 'resume') return go(); if (k === 'leave') return out();
      if (k === 'finish') { BS.fatigue.logChoice(s._kind || 'fatigue', 'finish'); return go(); }
      if (k === 'stop') { BS.fatigue.logChoice(s._kind || 'fatigue', 'stop'); return stop(s).complete ? finish() : stopped(); }
      if (k === 'bonus') return bonusRound(); if (k === 'done') return done();
    };
    try { BS.cardStreak.catchUp(); } catch (e) { }
    go(); return () => { alive = false; if (tick) clearInterval(tick); if (inner) inner(); host.onclick = null; };
  };

  BS.card = { plan, inputs, today, record, stop, complete, summary, score, curveballOn, status, flameHtml, startHtml, open, pending: false };
  try { BS.cardStreak.catchUp(); } catch (e) { }   // the app just opened: spend freezes / reset for missed days
})(typeof window !== 'undefined' ? window : globalThis);
