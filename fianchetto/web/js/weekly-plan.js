// B4 Weekly plan + improvement loop (Me > Training plan). Picks 3 focuses a week from Board Sense ratings/levels, Smart Tactics theme stats,
// your own mistakes and phase accuracy; the Daily card reads the weights (boardsense-card.js); shows what moved since last week and the loop
// imported -> reviewed -> mistakes made into puzzles -> solved -> this week's plan. Store 'weekly-plan' = { week, focuses, snap, prev: { week, snap } }.
// Pure parts (self-check tools/weekly-plan-test.js): window.WeeklyPlan = { config, pick, weights, weekKey, snapshot, delta, ensure }.
(function (root) {
  const config = { count: 3, maxPerKind: 2, minAttempts: 5, minThemeN: 3, unplayedScore: 0.3, levelW: 0.3, maxLevel: 99, mistakeCap: 20, mistakeScale: 0.8, phaseGap: 5, fallMin: 15, fallDays: 7, fallScale: 100, fallW: 0.9, weights: [3, 2, 1], skipGames: ['tactic'], startDelayMs: 4000, key: 'weekly-plan' };
  const R = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const PH = { open: 'Opening', mid: 'Middlegame', end: 'Endgame' };

  /* data as AICoach.gather() (+ level on each bs game) -> up to config.count [{ kind: game|theme|mistakes|phase, id, label, score 0-1, tab }] */
  function pick(d, c) {
    c = c || config; d = d || {}; const all = [];
    (d.bs || []).forEach(g => {
      if (c.skipGames.includes(g.id)) return; let s = null;
      if (g.attempts >= c.minAttempts && g.accuracy != null) s = (100 - g.accuracy) / 100; else if (!g.attempts) s = c.unplayedScore; if (s == null) return;
      if (g.level != null) s += c.levelW * Math.max(0, 1 - g.level / c.maxLevel);
      all.push({ kind: 'game', id: g.id, label: 'Play ' + g.name, score: s, tab: 'boardsense' });
    });
    (d.themes || []).forEach(t => { if (t.n >= c.minThemeN) all.push({ kind: 'theme', id: t.theme, label: 'Tactic theme: ' + t.theme + ' (' + Math.round(t.rate * 100) + '% right)', score: 1 - t.rate, tab: 'smart' }); });
    (d.falls || []).forEach(x => { if (x.drop >= c.fallMin) all.push({ kind: 'skill', id: x.id, label: 'Win back ' + (x.name || x.id).toLowerCase() + ' (rating fell ' + Math.round(x.drop) + ')', score: c.fallW * Math.min(1, x.drop / c.fallScale), tab: 'skills' }); });   // a skill whose rating fell (SkillRatings) gets time next week
    const tot = d.my && d.my.total || 0; if (tot) all.push({ kind: 'mistakes', id: 'mistakes', label: 'Replay ' + tot + ' mistakes from your games', score: c.mistakeScale * Math.min(1, tot / c.mistakeCap), tab: 'smart' });
    const ph = Object.entries(d.phase || {}).filter(e => e[1] != null).sort((a, b) => a[1] - b[1]);
    if (ph.length > 1 && ph[ph.length - 1][1] - ph[0][1] >= c.phaseGap) all.push({ kind: 'phase', id: ph[0][0], label: 'Weakest phase: ' + PH[ph[0][0]].toLowerCase() + ' (' + ph[0][1] + '% accuracy)', score: (100 - ph[0][1]) / 100, tab: ph[0][0] === 'open' ? 'openings' : ph[0][0] === 'end' ? 'endgames' : 'puzzles' });
    all.sort((a, b) => b.score - a.score || (a.id < b.id ? -1 : 1)); const out = [], n = {};
    for (const f of all) { if (out.length >= c.count) break; if ((n[f.kind] || 0) >= c.maxPerKind) continue; n[f.kind] = (n[f.kind] || 0) + 1; out.push(f); }
    return out;
  }
  /* focuses -> { games: { id: w }, themes: { theme: w }, mistakes: w, phase: { id: w } }; first focus weighs most */
  function weights(fs, c) {
    c = c || config; const o = { games: {}, themes: {}, mistakes: 0, phase: {} };
    (fs || []).forEach((f, i) => { const w = c.weights[i] || 1; if (f.kind === 'game') o.games[f.id] = w; else if (f.kind === 'theme') o.themes[f.id] = w; else if (f.kind === 'mistakes') o.mistakes = w; else if (f.kind === 'phase') o.phase[f.id] = w; else if (f.kind === 'skill') (o.skills = o.skills || {})[f.id] = w; });
    return o;
  }
  /* Monday of the local week, 'YYYY-MM-DD' */
  function weekKey(t) { const d = new Date(t); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  const snapshot = d => {
    d = d || {}; const s = { games: {}, themes: {}, phase: {}, mistakes: d.my ? d.my.total || 0 : 0 };
    (d.bs || []).forEach(g => { if (g.attempts) s.games[g.id] = { name: g.name, rating: g.rating }; });
    (d.themes || []).forEach(t => { if (t.n >= config.minThemeN) s.themes[t.theme] = Math.round(t.rate * 100); });
    Object.entries(d.phase || {}).forEach(e => { if (e[1] != null) s.phase[e[0]] = e[1]; });
    return s;
  };
  /* what moved between two snapshots -> [{ label, from, to, diff, good }]; things in only one snapshot are left out */
  function delta(a, b) {
    if (!a || !b) return []; const out = [], add = (label, from, to, goodUp) => { if (from == null || to == null || from === to) return; out.push({ label, from, to, diff: to - from, good: goodUp ? to > from : to < from }); };
    Object.keys(b.games).forEach(k => a.games[k] && add(b.games[k].name + ' rating', a.games[k].rating, b.games[k].rating, true));
    Object.keys(b.themes).forEach(k => add('Theme ' + k + ' (% right)', a.themes[k], b.themes[k], true));
    Object.keys(b.phase).forEach(k => add(PH[k] + ' accuracy (%)', a.phase[k], b.phase[k], true));
    add('Mistakes waiting in your games', a.mistakes, b.mistakes, false);
    return out;
  }
  /* new week -> new picks, last week's snapshot kept; same week -> the saved state. st = { get, set } (ChessApp.store) */
  function ensure(d, now, st, c) {
    const wk = weekKey(now), cur = st.get(config.key, null);
    if (cur && cur.week === wk) return cur;
    const next = { week: wk, focuses: pick(d, c), snap: snapshot(d), prev: cur && cur.snap ? { week: cur.week, snap: cur.snap } : (cur && cur.prev) || null };
    st.set(config.key, next); return next;
  }
  const WP = root.WeeklyPlan = { config, pick, weights, weekKey, snapshot, delta, ensure };
  WP.current = () => { try { return root.ChessApp.store.get(config.key, null); } catch (e) { return null; } };
  WP.weightsNow = () => { const s = WP.current(); return s ? weights(s.focuses) : null; };

  const UI = root.ChessUI, CA = root.ChessApp; if (!UI || !CA || !root.AICoach || !root.AICoach.gather) return;
  const levelOf = id => { try { const P = root.Progression, r = P.skillsOf(id), k = Object.keys(r).sort((a, b) => r[b] - r[a])[0]; return k ? P.level(k) : null; } catch (e) { return null; } };
  const falls = () => { try { const SR = root.SkillRatings, nm = {}; root.Progression.config.skills.forEach(k => { nm[k.id] = k.name; }); return Object.keys(SR.all()).map(id => ({ id, name: nm[id], drop: -SR.change(id, config.fallDays) })).filter(x => x.drop > 0); } catch (e) { return []; } };
  async function data() { const d = await root.AICoach.gather(); d.falls = falls(); (d.bs || []).forEach(g => { g.level = levelOf(g.id); }); return d; }
  async function loopCounts() {
    const o = { imported: 0, reviewed: 0, puzzles: 0, solved: 0, focuses: 0 };
    try { const gs = await CA.games.all(); o.imported = gs.filter(g => g.extId).length; o.reviewed = gs.filter(g => g.ana).length; } catch (e) { }
    try { const it = root.MyGamesSets.items(); o.puzzles = it.length; o.solved = it.filter(i => i.n > 0).length; } catch (e) { }
    const s = WP.current(); o.focuses = s ? s.focuses.length : 0; return o;
  }
  async function refresh() { return ensure(await data(), Date.now(), CA.store); }

  WP.mount = async function (el, ctx) {
    el.innerHTML = '<div aria-busy="true"><span class="skel" style="display:block;width:55%;margin:6px 0"></span><span class="skel" style="display:block;width:90%;margin:6px 0"></span><span class="skel" style="display:block;width:75%;margin:6px 0"></span></div>'; let st, lp, d;
    try { d = await data(); st = ensure(d, Date.now(), CA.store); lp = await loopCounts(); } catch (e) { el.innerHTML = ''; return; }
    const diff = st.prev ? delta(st.prev.snap, snapshot(d)) : [], arrow = '<span class="mute">&rarr;</span>';
    const step = (n, t) => '<div style="flex:1;min-width:90px;text-align:center;padding:6px;border:1px solid #8884;border-radius:8px"><b style="font-size:1.4em">' + n + '</b><div class="small">' + t + '</div></div>';
    el.innerHTML = '<h3>This week\'s focuses</h3><div class="small mute">Week of ' + R(st.week) + '. The Daily card leans toward these.</div><ol>' +
      (st.focuses.length ? st.focuses.map(f => '<li style="margin:6px 0">' + R(f.label) + ' <button class="ib" data-wtab="' + R(f.tab) + '">Go</button></li>').join('') : '<li>Play a few rounds first. A plan appears next week.</li>') + '</ol>' +
      '<h3>What moved since last week</h3>' + (diff.length ? '<table class="small">' + diff.map(x => '<tr><td>' + R(x.label) + '</td><td>' + x.from + ' &rarr; ' + x.to + '</td><td style="color:' + (x.good ? '#2a2' : '#d33') + '">' + (x.diff > 0 ? '+' : '') + x.diff + '</td></tr>').join('') + '</table>' : '<div class="small mute">' + (st.prev ? 'Nothing changed yet.' : 'Comes next week: this is the first plan.') + '</div>') +
      '<h3>Your improvement loop</h3><div class="row" style="gap:6px;flex-wrap:wrap;align-items:center">' + step(lp.imported, 'games imported') + arrow + step(lp.reviewed, 'reviewed') + arrow + step(lp.puzzles, 'mistakes made into puzzles') + arrow + step(lp.solved, 'puzzles solved') + arrow + step(lp.focuses, 'focuses this week') + '</div>' +
      (lp.imported && !lp.reviewed ? '<div class="small mute" style="margin-top:6px">Review your imported games to turn mistakes into puzzles.</div>' : '');
    el.querySelectorAll('[data-wtab]').forEach(b => b.onclick = () => { if (ctx && ctx.show) ctx.show(b.dataset.wtab); });
  };
  setTimeout(() => { refresh().catch(() => { }); }, config.startDelayMs);   // so the Daily card has a plan before the page is opened
})(window);
