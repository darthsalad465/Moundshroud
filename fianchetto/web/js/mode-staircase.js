// mode-staircase.js: "Your journey" (code name Staircase), the way to play inside every normal theme (not a special theme). Logic only; the drawing is in staircase-ui.js.
// Every step offers CHOICES, one per kind (Puzzles, Study, Board Sense, Play, Read); any one completes the step. 1 (max 2) are recommended: a bonus multiplier on the XP earned for that task (x1.5, +0.1 for each further recommended pick in a row, capped x2.0).
// The multiplier is paid at completion through Progression.grant: the ledger XP earned since the step began for that task, times (mult - 1), per skill. Saved in ChessApp.store 'staircase' (old saves load fine; the old single task, ease and swap fields are ignored).
//   choices(p, games, prof, env?) -> [{ key, kind, text, why, rec, mult, label, tool|gameId, need|rounds, level, lesson, bot, course, ... }] (recommended first); the list is pinned in p.offer for the step by ensure()
//   choose(p, key) remembers which choice the player started; add(p, score, games, prof) a finished Board Sense round; check(p, games, prof) completes the step when a choice is met (tool use since p.since, or a Start here lesson)
//   bonusMult(p) multiplier of the next recommended pick; status(p, games, prof) everything the screens show; env(p) what the picker reads (rating, book, course progress)
//   goals: setGoals(p, list), goalName(g), suggestGoals(p, prof, env?, n) recommended goals with a reason; goals steer which choices appear and which is recommended (a rating goal is also a milestone: staircase-milestones.js)
//   milestone(p) / milestonesAhead(p, n); ensure() also records reached ones (p.milestones, p.landing); profile(p) builds prof from Progression; load/save/fresh/ensure; today(p); dismiss(p)
// The beginner track: while a beginner milestone is next (target: Start here lessons, or the weakest bot) that Start here lesson / game stays the highlighted choice; the other choices are beginner-friendly only (Board basics, early Chess Fundamentals after the moves milestone, a game against Sprout). No Board Sense games, no advanced tools.
// Self-check: tools/staircase-test.js, tools/staircase-choices-test.js, tools/staircase-milestones-test.js
(function (root) {
  const BS = root.BoardSense, KEY = 'staircase';
  BS.addConfig('staircase', {
    rounds: 5, pass: 0.6, stepsPerLevel: 3, roundsEvery: 12, showSteps: 7,   // rounds per Board Sense choice; pass = average score 0-1; steps per +1 level; +1 round every N steps; steps drawn
    daily: 3, focusAt: 0.6, needEvery: 20, seen: 3,   // steps in today's target; weakness that makes the lowest skill a recommendation; +1 puzzle every N steps; last Board Sense games not repeated
    puzzles: { n: 3, max: 6 }, botDefault: 400, sprout: 50, beginnerCapa: 6, course: 'capa',   // puzzles in a set (grows to max); bot when the play rating is unknown; the gentlest bot (Sprout); Chess Fundamentals sections open to beginners; the course Study walks through
    recBonus: 0.5, streakStep: 0.1, bonusCap: 1.0, maxRec: 2,   // recommended pick = x(1 + recBonus); each further one in a row adds streakStep; the extra never passes bonusCap; recommended choices shown
    easy: { levels: 1, rounds: 1, minRounds: 3, afterTries: 2 },   // a Board Sense choice failed this many times is eased by itself (lower level, fewer rounds)
    keepLandings: 40, beginnerMax: 40,   // landings kept; the fixed beginner track only steers players with fewer steps than this
    maxGoals: 8, ratingMin: 200, ratingMax: 3500, textMax: 80,   // goals kept; limits of a rating goal; length of an own goal
    goals: [{ id: 'tactics', name: 'Tactics' }, { id: 'openings', name: 'Openings' }, { id: 'endgames', name: 'Endgames' }, { id: 'vision', name: 'Board vision' }, { id: 'calculation', name: 'Calculation' }, { id: 'play', name: 'Play more games' }],
    skillGoal: { vision: 'vision', memory: 'vision', calculation: 'calculation', candidates: 'calculation', tactics: 'tactics', defence: 'tactics', openings: 'openings', conversion: 'endgames', evaluation: 'play', structure: 'play', clock: 'play' },   // which goal helps a weak skill
    goalSkills: { vision: ['vision', 'memory'], calculation: ['calculation', 'candidates'], tactics: ['tactics', 'defence'] },   // skills a Board Sense choice looks at for a goal
    tabGoal: { smart: 'tactics', puzzles: 'tactics', openings: 'openings', endgames: 'endgames', boardsense: 'vision' }   // Training plan tab -> goal
  });
  const C = () => BS.config.staircase, store = () => root.ChessApp.store, MT = () => root.ModeTools;
  const clock = { now: () => Date.now() };
  const NEUTRAL = { gate: false, levels: {}, skillsOf: () => ({}), names: {}, seed: 0 };
  const hash = (a, b) => { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + 0x9e3779b9) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
  const dayKey = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const rd = (k, d) => { try { let v = store().get(k, d); if (typeof v === 'string') v = JSON.parse(v); return v == null ? d : v; } catch (e) { return d; } };
  const has = id => !!(MT() && MT().get(id));

  /* ----- weak skills ----- */
  const weakMap = prof => {   // skill -> 0 (best) .. 1 (lowest), relative to the player's own skills
    const lv = prof.levels || {}, ids = Object.keys(lv); if (ids.length < 2) return {};
    const v = ids.map(k => lv[k]), lo = Math.min.apply(null, v), hi = Math.max.apply(null, v), w = {};
    if (hi === lo) return w; ids.forEach(k => { w[k] = 1 - (lv[k] - lo) / (hi - lo); }); return w;
  };
  const skillName = (prof, id) => ((prof.names || {})[id] || {}).name || id;

  /* ----- goals: [{ id: 'tactics' | ... }, { id: 'rating', value: 1500 }, { id: 'text', text: '...' }] ----- */
  const goalName = g => !g ? '' : g.id === 'rating' ? 'Reach rating ' + g.value : g.id === 'text' ? g.text : ((C().goals.find(x => x.id === g.id) || {}).name || g.id);
  const cleanGoals = list => {
    const c = C(), out = [], seen = {};
    (Array.isArray(list) ? list : []).forEach(g => {
      if (!g || out.length >= c.maxGoals) return; let o = null;
      if (g.id === 'rating') { const v = Math.round(+g.value); if (v >= c.ratingMin && v <= c.ratingMax) o = { id: 'rating', value: v }; }
      else if (g.id === 'text') { const t = String(g.text == null ? '' : g.text).replace(/\s+/g, ' ').trim().slice(0, c.textMax); if (t) o = { id: 'text', text: t }; }
      else if (c.goals.some(x => x.id === g.id)) o = { id: g.id };
      const k = o && (o.id + ':' + (o.value || o.text || '')).toLowerCase(); if (o && !seen[k]) { seen[k] = 1; out.push(o); }
    });
    return out;
  };
  const setGoals = (p, list) => { const g = cleanGoals(list); return JSON.stringify(g) === JSON.stringify(p.goals || []) ? p : Object.assign({}, p, { goals: g, offer: null }); };   // the offer is made again with the new goals
  const KIND_WORDS = [[/tactic|puzzle|combin|fork|pin/i, 'puzzles'], [/opening|gambit|repertoire/i, 'study'], [/endgame|ending/i, 'study'], [/vision|memory|blindfold|board sense/i, 'bs'], [/calculat|visuali/i, 'bs'], [/book|read/i, 'read'], [/game|play|rating|blitz/i, 'play']];
  const goalKind = g => {   // the choice kind a goal points at (null = none)
    if (g.id === 'tactics') return 'puzzles'; if (g.id === 'openings' || g.id === 'endgames') return 'study'; if (g.id === 'vision' || g.id === 'calculation') return 'bs'; if (g.id === 'play' || g.id === 'rating') return 'play';
    if (g.id === 'text') { const w = KIND_WORDS.find(x => x[0].test(g.text)); return w ? w[1] : null; } return null;
  };
  const suggestGoals = (p, prof, env, n) => {   // up to n goals worth adding: peer gaps first, then the Training plan, then the lowest skills
    if (track(p).length) return [];   // beginners finish the fixed track first; goal advice (Board Sense etc.) comes after
    prof = prof || NEUTRAL; env = env || envOf(p); const c = C(), have = {}, out = []; (p.goals || []).forEach(g => { have[g.id] = 1; });
    const add = (id, why) => { if (id && !have[id] && c.goals.some(x => x.id === id) && out.length < (n || 3)) { have[id] = 1; out.push({ id, name: goalName({ id }), why }); } };
    (env.peer || []).forEach(g => add(g && g.goal, g && g.text ? g.text : ''));
    (env.coach || []).forEach(s => add(s && c.tabGoal[s.tab], s && s.text ? s.text : ''));
    const wm = weakMap(prof); Object.keys(wm).filter(k => wm[k] >= 0.5).sort((a, b) => wm[b] - wm[a]).forEach(k => add(c.skillGoal[k], skillName(prof, k) + ' is one of your lowest skills.'));
    return out;
  };

  /* ----- what the picker reads from the rest of the app (saved data only) ----- */
  const capaNext = (limit, env) => {   // the next unfinished section of the course, or null
    const C0 = (root.CHESS_COURSES || []).find(c => c && c.id === C().course); if (!C0 || !Array.isArray(C0.lessons)) return null;
    const done = (rd('chstudy', {}) || {}).lessons || {}, i = C0.lessons.findIndex(l => !done[C0.id + '/' + l.id]);
    return i < 0 || (limit && i >= limit) ? null : { course: C0.id, lesson: C0.lessons[i].id, title: C0.lessons[i].title || C0.lessons[i].id, i, of: C0.title || C0.id };
  };
  const envOf = p => {
    const SM = root.StaircaseMilestones, env = { playRating: null, book: null, peer: [], coach: [] };
    try { const f = SM && SM.facts ? SM.facts() : null; if (f && f.playRating) env.playRating = f.playRating; } catch (e) { }
    const pos = rd('cbpos', {}); let t = 0; if (pos && typeof pos === 'object') Object.keys(pos).forEach(id => { if (pos[id] && pos[id].t > t) { t = pos[id].t; env.book = id; } });
    try { const g = root.PeerCompare && root.PeerCompare.gaps ? root.PeerCompare.gaps(3) : []; if (Array.isArray(g)) env.peer = g; } catch (e) { }
    return env;
  };

  /* ----- the beginner track: while a milestone with a target is next (milestones.js BEGIN), the highlighted choice is exactly that: a Start here lesson or a game against the weakest bot ----- */
  const lessonDone = id => { const SL = root.StartLessons; return !!(SL && SL.done(id)); };
  const milestonesAhead = (p, n) => { const SM = root.StaircaseMilestones; try { return SM && SM.list ? SM.list(p || {}, clock.now()).slice(0, n || 2) : []; } catch (e) { return []; } };
  const milestone = p => { const SM = root.StaircaseMilestones; try { return SM ? SM.next(p || {}, clock.now()) : null; } catch (e) { return null; } };
  const track = q => {   // the beginner steps still to do, in order; [] when there is none (old save, no Start here lessons module: then there is no fixed track at all)
    const SM = root.StaircaseMilestones, SL = root.StartLessons; if (!SM || !SM.list || !has('learn') || !SL || !SL.list || (q.total | 0) >= C().beginnerMax) return [];
    const names = {}, out = []; SL.list().forEach(l => { names[l.id] = l.name; });
    milestonesAhead(q, 99).forEach(m => {
      const t = m.target; if (!t) return;
      if (t.lessons) t.lessons.forEach(id => { if (names[id] && !lessonDone(id)) out.push({ kind: 'lesson', tool: 'learn', lesson: id, need: 1, text: 'Do the Start here lesson: ' + names[id], key: 'lesson:' + id, ms: m.title }); });
      else if (t.bot && has('bots')) { const b = root.ChessBots && root.ChessBots.bot ? root.ChessBots.bot(t.bot) : null, nm = b ? b.n + ' (' + b.e + ')' : 'the weakest bot'; out.push({ kind: 'play', tool: 'bots', bot: t.bot, need: 1, text: m.id === 'firstwin' ? 'Play ' + nm + ' and try to win' : m.id === 'scholarbot' ? 'Play ' + nm + " and stop the Scholar's Mate" : 'Play your first game against ' + nm, key: 'play:' + t.bot, ms: m.title }); }
    });
    return out;
  };

  /* ----- the choices ----- */
  const botFor = (elo, env) => {   // the bot nearest to the player's level
    const R = root.ChessBots && root.ChessBots.R, want = elo || C().botDefault;
    let e = Math.round(want / 50) * 50; if (Array.isArray(R) && R.length) e = R.reduce((a, b) => Math.abs(b.e - want) < Math.abs(a.e - want) ? b : a, R[0]).e;
    const b = root.ChessBots && root.ChessBots.bot ? root.ChessBots.bot(e) : null; return { bot: e, name: b && b.n ? b.n + ' (' + e + ')' : 'a bot of about ' + e };
  };
  const bsChoice = (p, games, prof, goals) => {   // one game for the weakest skill (of the goal's skills if a goal asks for them)
    if (!games.length) return null; const c = C(), lv = prof.levels || {}, want = {};
    goals.forEach(g => (c.goalSkills[g.id] || []).forEach(s => { want[s] = 1; }));
    const skills = Object.keys(lv).sort((a, b) => lv[a] - lv[b]), order = Object.keys(want).length ? skills.filter(s => want[s]).concat(skills.filter(s => !want[s])) : skills, wm = weakMap(prof);
    const recent = (p.recent || []).slice(0, c.seen);
    for (const s of order) {
      let cands = games.filter(g => (prof.skillsOf(g.id) || {})[s] > 0).sort((a, b) => prof.skillsOf(b.id)[s] - prof.skillsOf(a.id)[s]); if (!cands.length) continue;
      const fresh = cands.filter(g => !recent.includes('bs:' + g.id)); if (fresh.length) cands = fresh;
      const g = cands[Math.floor(hash(p.total | 0, (prof.seed | 0) + 7) * Math.min(cands.length, 3))];
      return { kind: 'bs', key: 'bs:' + g.id, gameId: g.id, skill: s, weak: wm[s] || 0, rounds: c.rounds + Math.floor((p.total | 0) / c.roundsEvery), level: Math.max(1, Math.min(g.levels || 10, 1 + Math.floor((p.total | 0) / c.stepsPerLevel))),
        text: '', why: skillName(prof, s) + (want[s] ? ' is part of your goal.' : ' is your lowest skill.'), name: g.name || g.id };
    }
    const g = games[Math.floor(hash(p.total | 0, (prof.seed | 0) + 7) * games.length)];   // no skills known (no Progression): any game, turn by turn
    return { kind: 'bs', key: 'bs:' + g.id, gameId: g.id, skill: null, weak: 0, rounds: c.rounds + Math.floor((p.total | 0) / c.roundsEvery), level: Math.max(1, Math.min(g.levels || 10, 1 + Math.floor((p.total | 0) / c.stepsPerLevel))), text: '', why: '', name: g.name || g.id };
  };
  const build = (p, games, prof, env) => {   // the unpinned list: [{ choice }], then the recommendation { kinds: [{ kind, why }] }
    const c = C(), goals = p.goals || [], total = p.total | 0, list = [], trk = track(p), beginner = trk.length > 0, moves = (p.milestones || []).some(m => m.id === 'moves');
    const add = x => { if (x) list.push(x); };
    if (beginner) {
      const first = trk[0]; add(Object.assign({}, first, { beginner: 1, rec: 1, why: 'Next step toward: ' + first.ms }));
      if (has('basics')) add({ kind: 'basics', tool: 'basics', need: 1, key: 'basics', text: 'Play a Board basics game (Mini Board Mates, Coordinate Sniper...)' });
      if (moves && has('courses')) { const n = capaNext(c.beginnerCapa); if (n) add({ kind: 'study', tool: 'courses', need: 1, course: n.course, lesson: n.lesson, key: 'study', text: 'Read a Chess Fundamentals section: ' + n.title }); }
      if (has('bots') && first.key !== 'play:' + c.sprout) { const b = root.ChessBots && root.ChessBots.bot ? root.ChessBots.bot(c.sprout) : null; add({ kind: 'play', tool: 'bots', bot: c.sprout, need: 1, key: 'play:' + c.sprout, text: 'Play ' + (b && b.n ? b.n + ' (' + c.sprout + ')' : 'the gentlest bot') }); }
      return { list, rec: [] };
    }
    const goalIds = goals.map(g => g.id);
    if (has('puzzles')) add({ kind: 'puzzles', tool: 'puzzles', key: 'puzzles', need: Math.min(c.puzzles.max, c.puzzles.n + Math.floor(total / c.needEvery)), text: '' });
    if (has('courses') || has('openings') || has('endgames')) {
      const wantTool = goalIds.includes('openings') && has('openings') ? 'openings' : goalIds.includes('endgames') && has('endgames') ? 'endgames' : null, n = has('courses') ? capaNext(0) : null;
      if (wantTool) add({ kind: 'study', tool: wantTool, key: 'study', need: 1, text: wantTool === 'openings' ? 'Study an opening' : 'Study an endgame', why: 'You set ' + (wantTool === 'openings' ? 'an openings' : 'an endgames') + ' goal.' });
      else if (n) add({ kind: 'study', tool: 'courses', key: 'study', need: 1, course: n.course, lesson: n.lesson, text: 'Study ' + n.of + ': ' + n.title, why: 'The next section of the course.' });
      else if (has('openings')) add({ kind: 'study', tool: 'openings', key: 'study', need: 1, text: 'Study an opening' });
    }
    add(bsChoice(p, games, prof, goals));
    if (has('bots')) { const b = botFor(env.playRating, env); add({ kind: 'play', tool: 'bots', key: 'play', need: 1, bot: b.bot, text: 'Play ' + b.name + ', then analyse the game', why: env.playRating ? 'A bot at your level.' : '' }); }
    if (has('books') && env.book) add({ kind: 'read', tool: 'books', key: 'read', need: 1, text: 'Read in your current Library book' });
    // the recommendation: goals first, else the next milestone's tool, then the lowest skill; at most maxRec kinds
    const have = {}; list.forEach(x => { have[x.kind] = 1; }); const why = [], put = (kind, text) => { if (have[kind] && !why.some(w => w.kind === kind)) why.push({ kind, why: text }); };
    goals.forEach(g => { const k = goalKind(g); if (k) put(k, g.id === 'text' ? 'Fits your goal: ' + g.text : g.id === 'rating' ? 'Playing builds your rating toward ' + g.value + '.' : g.id === 'play' ? 'You want to play more games.' : 'You set ' + goalName(g).toLowerCase() + ' as a goal.'); });
    const bsc = list.find(x => x.kind === 'bs');
    if (!why.length) {
      const m = milestone(p), mk = m && (m.tool === 'boardsense' ? 'bs' : m.tool === 'bots' || m.tool === 'review' ? 'play' : m.tool === 'books' ? 'read' : m.tool === 'puzzles' ? 'puzzles' : null);
      if (mk) put(mk, 'It moves you toward: ' + m.title + '.');
      if (bsc && bsc.weak >= c.focusAt) put('bs', bsc.why);
      if (!why.length) { if (bsc) put('bs', bsc.why || 'A good place to start.'); else if (list[0]) put(list[0].kind, 'A good place to start.'); }
    }
    return { list, rec: why.slice(0, c.maxRec) };
  };
  const mult = p => 1 + Math.min(C().bonusCap, C().recBonus + C().streakStep * Math.max(0, p.streak | 0));
  const fmt = m => 'x' + (Math.round(m * 10) / 10).toFixed(1);
  const ease = (ch, p) => {   // a Board Sense choice failed a few times is eased by itself
    if (!ch || ch.kind !== 'bs') return ch; const e = C().easy, k = p.tries >= e.afterTries ? 1 : 0; if (!k) return ch;
    return Object.assign({}, ch, { eased: k, level: Math.max(1, ch.level - e.levels), rounds: Math.max(Math.min(e.minRounds, ch.rounds), ch.rounds - e.rounds) });
  };
  const finish = (p, games, prof, base) => {   // the list as shown: names filled, recommended first, bonus label
    const m = mult(p), label = fmt(m) + ' XP' + ((p.streak | 0) > 0 ? ' streak' : '');
    return base.list.map(x => {
      let ch = Object.assign({}, x, { rec: x.rec ? 1 : 0 }); const r = x.beginner ? null : base.rec.find(y => y.kind === x.kind);
      if (r) { ch.rec = 1; ch.recWhy = r.why; } else if (x.beginner) ch.recWhy = x.why;
      if (ch.kind === 'bs') { const game = (games || []).find(y => y.id === ch.gameId); ch.name = game ? game.name : ch.gameId; ch = ease(ch, p); ch.text = ch.rounds + ' rounds of ' + ch.name + ' (level ' + ch.level + ')'; }
      if (ch.kind === 'puzzles') ch.text = 'Solve ' + ch.need + ' puzzles';
      if (ch.rec) { ch.mult = m; ch.label = label; }
      return ch;
    }).sort((a, b) => b.rec - a.rec);
  };
  const choices = (p, games, prof, env) => {
    prof = prof || NEUTRAL; games = games || [];
    if (p.offer && p.offer.n === p.step && Array.isArray(p.offer.list) && !env) return finish(p, games, prof, p.offer);
    return finish(p, games, prof, build(p, games, prof, env || envOf(p)));
  };
  const choose = (p, key) => p.sel === key ? p : Object.assign({}, p, { sel: key });
  const passed = scores => scores.length > 0 && scores.reduce((a, b) => a + b, 0) / scores.length >= C().pass - 1e-9;

  /* ----- saves ----- */
  const fresh = () => ({ v: 3, step: 0, scores: [], tries: 0, since: clock.now(), seed: clock.now() % 1e6, best: 0, total: 0, recent: [], days: 0, landings: [], goals: [], streak: 0 });   // since = when the current step began (tool choices count uses after it)
  const OLD = ['cur', 'ease', 'swapped', 'salt'];   // fields of the single-task steps, dropped on load
  const load = () => {
    const p = store().get(KEY, null); if (!p || !(p.step >= 0) || !Array.isArray(p.scores)) return fresh();   // old saves { step, scores, tries, since } load as they are
    const step = p.step | 0, since = p.since || clock.now();
    const o = Object.assign(fresh(), p, { step, scores: p.scores, tries: p.tries | 0, since, seed: p.seed != null ? p.seed : since % 1e6, best: Math.max(p.best | 0, step), total: p.total != null ? p.total | 0 : step,
      recent: Array.isArray(p.recent) ? p.recent : [], landings: Array.isArray(p.landings) ? p.landings : [], days: p.days | 0, goals: cleanGoals(p.goals), streak: p.streak | 0, v: 3 }); OLD.forEach(k => { delete o[k]; }); return o;
  };
  const save = p => store().set(KEY, p);
  const ensure = (p, games, prof) => {   // pins the offer for the step and the skill snapshot; returns p itself when nothing changed
    let q = p; prof = prof || NEUTRAL; games = games || [];
    const SM = root.StaircaseMilestones;
    if (SM) { try { q = reached(q, SM.sync(q, clock.now()), prof); } catch (e) { console.error(e); } }
    if (!q.snap && prof.gate && Object.keys(prof.levels || {}).length) q = Object.assign({}, q, { snap: Object.assign({}, prof.levels) });
    const trk = track(q), bk = trk.length ? trk[0].key : null, o = q.offer && q.offer.n === q.step ? q.offer : null;
    if (o && o.beginner && o.beginner !== bk) {   // that beginner task was done some other way (Classroom, a game): the step is climbed
      const ch = o.list.find(x => x.beginner); return ensure(complete(q, games, prof, Object.assign({}, ch, { rec: 1 }), 1), games, prof);
    }
    if (!o || (o.beginner || null) !== bk) { const b = build(q, games, prof, envOf(q)); if (b.list.length) q = Object.assign({}, q, { offer: { n: q.step, list: b.list, rec: b.rec, beginner: bk } }); }
    return q;
  };
  const stamp = (q, o) => o.milestones && o.milestones.some(m => m.step == null) ? Object.assign({}, o, { milestones: o.milestones.map(m => m.step == null ? Object.assign({}, m, { step: q.total | 0 }) : m) }) : o;   // step = steps climbed when the milestone was reached

  /* ----- landings and the day ----- */
  const landing = (before, prof, k, n) => {
    const names = prof.names || {}, snap = before.snap || {}, rise = [], lv = prof.levels || {}, nm = id => (names[id] || {}).name || id, ic = id => (names[id] || {}).icon || '';
    Object.keys(lv).forEach(id => { if (snap[id] != null && lv[id] > snap[id]) rise.push({ id, name: nm(id), icon: ic(id), from: snap[id], to: lv[id] }); });
    rise.sort((a, b) => (b.to - b.from) - (a.to - a.from));
    let near = null; if (prof.toNext) Object.keys(lv).forEach(id => { const f = prof.toNext(id); if (f != null && f < 1 && (!near || f > near.frac)) near = { id, name: nm(id), icon: ic(id), frac: f, level: lv[id] }; });
    const sum = o => Object.keys(o).reduce((a, id) => a + o[id], 0);
    return { k, step: n, at: clock.now(), badge: '', rise: rise.slice(0, 5), near, total: { from: sum(snap), to: sum(lv) }, unlocks: [] };
  };
  const reached = (q, r, prof) => {   // a sync result: record what was reached; the first one shows as the recap (the first sync is silent)
    r = Object.assign({}, r, { p: stamp(q, r.p) });
    if (!r.reached.length) return r.p;
    prof = prof || NEUTRAL; const m = r.reached[0], k = r.p.milestones.length, L = landing(q, prof, k, q.step), out = Object.assign({}, r.p);
    L.badge = m.title; L.milestone = { id: m.id, title: m.title, detail: m.detail }; out.landing = L;
    out.landings = (q.landings || []).concat(r.reached.map(x => ({ k, at: L.at, badge: x.title, step: q.step }))).slice(-C().keepLandings);
    if (prof.gate && Object.keys(prof.levels || {}).length) out.snap = Object.assign({}, prof.levels);
    return out;
  };
  const rollDay = d => { const key = dayKey(clock.now()); return d && d.key === key ? d : { key, done: 0, met: false }; };
  const today = p => { const d = rollDay(p.day); return { done: d.done, target: C().daily, met: d.done >= C().daily, key: d.key }; };

  /* ----- completing a step: the bonus on a recommended pick ----- */
  const earned = (p, ch, games) => {   // XP per skill from the ledger since the step began, for this task only
    const P = root.Progression, lg = P && P.ledger ? P.ledger() : [], out = {}, M = MT(), ids = (games || []).map(g => g.id); if (!Array.isArray(lg)) return out;
    lg.forEach(e => {
      if (!e || !(e.t >= p.since) || e.src === 'journey' || !(e.xp > 0)) return;
      const base = String(e.src).split(':')[0], ok = ch.kind === 'bs' ? e.src === ch.gameId || base === ch.gameId : ch.tool === 'courses' ? String(e.item || '').indexOf('ls:') === 0 : !!(M && M.toolsFor && M.toolsFor(e.src, ids).includes(ch.tool));
      if (ok) out[e.skill] = (out[e.skill] || 0) + e.xp;
    });
    return out;
  };
  const pay = (p, ch, games) => {   // grants (mult - 1) x the XP earned; returns { mult, xp }
    const m = mult(p), got = earned(p, ch, games), P = root.Progression; let xp = 0;
    if (P && P.grant) Object.keys(got).forEach(s => { const g = Math.round(got[s] * (m - 1)); if (g > 0 && P.grant(s, g, 'journey')) xp += g; });
    return { mult: m, xp, streak: (p.streak | 0) + 1 };
  };
  const onPass = (p, games, prof, sp, avg, bonus) => {
    prof = prof || NEUTRAL; const n = p.step + 1, now = clock.now(), day = Object.assign({}, rollDay(p.day));
    day.done++; const metNow = day.done >= C().daily && !day.met; if (metNow) day.met = true;
    const q = Object.assign({}, p, { step: n, scores: [], tries: 0, since: now, sel: null, offer: null, best: Math.max(p.best | 0, n), total: (p.total | 0) + 1,
      recent: [sp && sp.key].filter(Boolean).concat(p.recent || []).slice(0, C().seen), day, days: (p.days | 0) + (metNow ? 1 : 0), streak: bonus ? bonus.streak : 0,
      last: { step: p.step, passed: true, avg: avg == null ? 1 : avg, at: now, dayMet: metNow, kind: sp && sp.kind, text: sp && sp.text, bonus: bonus || null } });
    return ensure(q, games, prof);
  };
  const complete = (p, games, prof, ch, avg) => onPass(p, games, prof, ch, avg, ch.rec ? pay(p, ch, games) : null);
  const add = (p, score, games, prof) => {   // one finished round of the Board Sense choice
    const ch = choices(p, games, prof).find(x => x.kind === 'bs'); if (!ch) return p;
    const s = p.scores.concat([score]); if (s.length < ch.rounds) return Object.assign({}, p, { scores: s });
    return passed(s) ? complete(p, games, prof, ch, mean(s)) : Object.assign({}, p, { scores: [], tries: p.tries + 1, last: { step: p.step, passed: false, avg: mean(s), at: clock.now(), tries: p.tries + 1 } });
  };
  const haveOf = (ch, p) => ch.kind === 'bs' ? p.scores.length : ch.lesson && ch.tool === 'learn' ? +lessonDone(ch.lesson) : Math.min(ch.need, MT() ? MT().count(ch.tool, p.since) : 0);
  const check = (p, games, prof) => {   // a tool choice is met once its tool was used need times since the step began (or its Start here lesson is done); the one the player started comes first
    const met = choices(p, games, prof).filter(x => x.kind !== 'bs' && haveOf(x, p) >= x.need); if (!met.length) return p;
    const ch = met.find(x => x.key === p.sel) || met[0]; return complete(p, games, prof, ch, 1);
  };
  const dismiss = p => p.landing ? Object.assign({}, p, { landing: null }) : p;
  const credit = p => {   // the Home daily run filled today's step: +1 on the army and the day, the current step and its offer stay as they are
    const day = Object.assign({}, rollDay(p.day)); day.done++; const metNow = day.done >= C().daily && !day.met; if (metNow) day.met = true;
    return Object.assign({}, p, { total: (p.total | 0) + 1, day, days: (p.days | 0) + (metNow ? 1 : 0) });
  };

  /* ----- skills from Progression ----- */
  const profile = p => {
    const P = root.Progression, m = p && milestone(p), prof = { gate: true, seed: p ? p.seed | 0 : 0, levels: {}, names: {}, skillsOf: () => ({}) };
    if (m && m.tool) prof.mtool = m.tool;
    if (!P || !P.config || !P.level) return prof;
    P.config.skills.forEach(k => { prof.levels[k.id] = P.level(k.id); prof.names[k.id] = { name: k.name, icon: k.icon }; });
    prof.skillsOf = key => P.skillsOf ? P.skillsOf(key) : {};
    if (P.toNext) prof.toNext = id => P.toNext(id).frac;
    return prof;
  };

  /* ----- everything a screen shows ----- */
  const status = (p, games, prof) => {
    const list = choices(p, games, prof); if (!list.length) return null;
    const cs = list.map(ch => { const have = haveOf(ch, p), need = ch.kind === 'bs' ? ch.rounds : ch.need; return Object.assign({}, ch, { have, need, frac: need ? have / need : 0, started: have > 0 || p.sel === ch.key }); });
    const recs = cs.filter(x => x.rec), best = cs.find(x => x.key === p.sel) || null;
    return { choices: cs, rec: recs[0] || cs[0], recs, started: best, today: today(p), milestone: milestone(p), failed: !!(p.last && !p.last.passed && p.last.step === p.step), streak: p.streak | 0, mult: mult(p), label: fmt(mult(p)) + ' XP' + ((p.streak | 0) > 0 ? ' streak' : '') };
  };

  root.Staircase = { choices, choose, passed, fresh, add, check, load, save, ensure, dismiss, credit, profile, status, today, dayKey, milestone, milestonesAhead, weakMap, bonusMult: mult, env: envOf, setGoals, goalName, suggestGoals, track, _clock: clock };

  const ways = (host, ctx) => root.Staircase.full ? root.Staircase.full(host, ctx) : (host.innerHTML = '<p class="mute">Your journey is loading.</p>', null);
  root.ChessMode.register({ id: 'staircase', name: 'Your journey', desc: 'Choose what to train next, toward real milestones.', ways });
})(typeof window !== 'undefined' ? window : globalThis);
