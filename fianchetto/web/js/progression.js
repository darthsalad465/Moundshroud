// P9 progression (RuneScape-style skills): the XP ledger and the math. Works in Node (tools/progression-test.js). Screen: progression-ui.js.
// Skills are chess abilities, levels 1-99, levels never drop. Every game or activity trains 1-2 skills at different rates (config.sources).
// The ledger records every award, whatever progression modes are on; modes only decide what is shown (and, later, what unlocks).
//   Progression.award(source, { method?, skills?, difficulty 0-1, score 0-1, correct?, itemId, flags: { curveball?, fixed?, bonus?, free? } }) -> { gains: [{ skill, xp, levelBefore, levelAfter }], mult } | null
//     source = a Board Sense game id ('sight') or a method id ('tactic:curveball', 'puzzles', 'book'); opts.skills { skillId: rate } overrides the config mapping; opts.method picks another mapping key.
//   Board Sense rounds are awarded automatically from the 'bs:roundEnd' event.
//   combatLevel() (RPG headline, weighted mean of the levels, config.combat), xpForLevel(L), levelFromXp(xp), roundXp({ rate, difficulty, score }), xp(skill), level(skill), totalLevel(), toNext(skill) -> { level, xp, from, to, frac }
//   skillsOf(key), trainedBy(skill) -> [{ id, name, rate }] of live games, ledger(), tracker() -> { today, week } xp per skill, missed(itemId)
//   modes(), modeReady(id), setMode(id, on), rpgOn(), unlocked() (config.unlocks entries met; 'coming' ones never)
//   step 3: titles(), title(), setTitle(id|null), isLocked(id), lockText(id) ('' unless config.lockContent), grant(skill, xp, src) direct XP,
//     diaries() tiers + tasks, taskState(task) -> { have, need, done }, lamps(), useLamp('diary:tier', skill), collection() -> { groups:[{id,name,items:[{id,label,got}]}], got, total }, collect(kind, id)
//     award(.., { theme }) collects a tactic theme when right. Events: 'prog:unlock' { kind, id, label }, 'prog:diary' { id, tier, label, title }, 'prog:collect' { kind, id }
//   events on ChessApp.bus: 'prog:xp' { source, itemId, gains, mult }, 'prog:levelUp' { skill, name, before, after, total }, 'prog:modeChanged' { id, on }
//   store: 'prog' = { xp:{skill:n}, modes:{id:bool}, seen:{itemId:[t]}, missed:{itemId:t}, unl:{key:t}, title:id, diary:{'d:tier':{t,lamp}}, col:{themes:{n:t}, firsts:{key:t}} }, 'prog-ledger' = [{ t, src, skill, xp, item }] (capped)
(function (root) {
  // Unlock table (config.unlocks). Titles: total-level milestones + one per skill at 99. Games / content: only enforced when config.lockContent is on. Looks: no extra free-licence looks exist yet, so 'coming'.
  const UNLOCKS = [[30, 'pawn', 'Pawn Pusher'], [100, 'knight', 'Knight Errant'], [250, 'bishop', 'Long Diagonal Bishop'], [400, 'rook', 'Rook Lifter'], [600, 'queen', "Queen's Gambiteer"], [900, 'gm', 'Grandmaster of Effort'], [1188, 'fianchetto', 'Fianchetto Master']].map(a => ({ skill: 'total', level: a[0], kind: 'title', id: 'tot-' + a[1], label: a[2] }))
    .concat(Object.entries({ vision: 'Eagle Eye', memory: 'Blindfold Sage', calculation: 'Deep Reader', tactics: 'Combination Artist', defence: 'Fortress', candidates: 'Pathfinder', evaluation: 'Scales of Caissa', structure: 'Pawn Architect', conversion: 'The Closer', clock: 'Time Lord', openings: 'Theorist', study: 'Scholar' }).map(a => ({ skill: a[0], level: 99, kind: 'title', id: 's99-' + a[0], label: a[1] })))
    .concat([['lines', 3], ['fog', 6], ['ghost', 10]].map(a => ({ step: a[1], kind: 'game', id: a[0], label: a[0] })))   // games open by Your journey step
    .concat([['tactic:drift', 'tactics', 5, 'content'], ['tactic:curveball', 'tactics', 10, 'content']].map(a => ({ skill: a[1], level: a[2], kind: a[3], id: a[0], label: a[0] })))
    .concat([[150, 'board', 'Extra board looks'], [300, 'pieces', 'Extra piece sets']].map(a => ({ skill: 'total', level: a[0], kind: 'look', id: 'look-' + a[1], label: a[2], coming: true })));
  const DAY = 864e5, BSx = root.BoardSense, A = () => root.ChessApp;
  const defaults = {
    // RuneScape curve: points(L) = floor(sum n=1..L-1 of floor(n + 300 * 2^(n/7)) / 4); level 99 = 13,034,431. Every point is multiplied by scale so 99 is reachable:
    // scale 0.006 -> level 99 at about 78,200 XP, roughly 3,300 average rounds on a skill's main game. Early levels come in a few rounds, like RuneScape's.
    curve: { scale: 0.006, max: 99 },
    xp: { base: 30 },                                   // XP of a full-score round at medium difficulty on a rate-1 skill
    repeat: { windowMs: 60 * 60 * 1000, factor: 0.5, min: 0.1 },   // same itemId again inside the window: xp x factor^count, never below min
    bonus: { curveball: 1.5, fixed: 1.5, round: 1.25, free: 0.5 },   // a Curveball round; a right answer on an item missed before; free play from the Palace Map (knobs.free)
    ledgerCap: 3000, missedCap: 500,
    events: { motifTier: 20, ghostBeaten: 15 },         // flat XP: a motif reaching a new tier (once per theme and tier, Tactics); beating the ghost in a sprint race (that game's main skill)
    skills: [
      { id: 'vision', name: 'Vision', icon: '', desc: 'See attacks, lines and squares at a glance.' },
      { id: 'memory', name: 'Memory', icon: '', desc: 'Hold a position in your head and rebuild it.' },
      { id: 'calculation', name: 'Calculation', icon: '', desc: 'Follow long lines without the board.' },
      { id: 'tactics', name: 'Tactics', icon: '', desc: 'Find the winning combination.' },
      { id: 'defence', name: 'Defence', icon: '', desc: 'Spot threats before they land.' },
      { id: 'candidates', name: 'Candidates', icon: '', desc: 'Pick the moves worth looking at.' },
      { id: 'evaluation', name: 'Evaluation', icon: '', desc: 'Judge who stands better and why.' },
      { id: 'structure', name: 'Structure', icon: '', desc: 'Read pawn structure and plans.' },
      { id: 'conversion', name: 'Conversion', icon: '', desc: 'Win won positions, hold bad ones.' },
      { id: 'clock', name: 'Clock', icon: '', desc: 'Spend your time well.' },
      { id: 'openings', name: 'Openings', icon: '', desc: 'Know your first moves.' },
      { id: 'study', name: 'Study', icon: '', desc: 'Learn from books and your own games.' }
    ],
    // source -> { skill: rate }. Keys are real Board Sense game ids; 'game:mode' keys are training methods (lookup falls back to the game id).
    // A source with no registered game and no app source behind it shows as "coming soon". Candidate Sweep = crossroads:sweep, Static Balance = structure:balance (merged Nov 15).
    sources: {
      sight: { vision: 1 }, lines: { vision: 1 }, ghost: { vision: 1, calculation: 0.5 },
      flash: { memory: 1 }, fog: { memory: 1, calculation: 0.5 },
      vis: { calculation: 1 }, threat: { defence: 1, vision: 0.5 },
      tactic: { tactics: 1 }, 'tactic:drift': { tactics: 1 }, 'tactic:curveball': { tactics: 1 }, puzzles: { tactics: 1 },
      crossroads: { candidates: 1, evaluation: 0.5 }, 'crossroads:sweep': { candidates: 1, calculation: 0.5 }, 'structure:balance': { evaluation: 1 },
      structure: { structure: 1 }, hold: { conversion: 1 }, endgames: { conversion: 1 }, timebank: { clock: 1 },
      openings: { openings: 1 }, book: { study: 1 }, review: { study: 0.5, defence: 0.5 }, botgame: { evaluation: 1, structure: 0.5 }, mygames: { defence: 1, tactics: 0.5 }, pocket: { calculation: 1, tactics: 0.5 },
      dailyrun: { tactics: 1, calculation: 0.5 }   // the Daily run (mixed puzzles, Flash, Visualization): boardsense-trial.js end() emits bs:roundEnd, the listener pays
    },
    sourceNames: { puzzles: 'Puzzles', crossroads: 'Crossroads',structure: 'Structure Scan', hold: 'Hold & Convert', endgames: 'Endgames', timebank: 'Time Bank', openings: 'Openings', book: 'Books', review: 'Game review', botgame: 'Bot games', mygames: 'My games' },
    modes: [
      { id: 'rpg', name: 'RPG', desc: 'Skills, levels and XP drops.', ready: true },
      { id: 'career', name: 'Career', desc: 'Kid to Grandmaster. Plays on its own in Ways to play for now.', ready: false },
      { id: 'classic', name: 'Classic', desc: 'Meters and ranks.', ready: false },
      { id: 'classroom', name: 'Classroom', desc: 'Lessons and homework.', ready: false }
    ],
    lockContent: false,                                 // off = every game is open (for testing). On = a game / mode with a kind game|room|content entry in unlocks shows "Unlocks at <Skill> <level>"
    unlocks: UNLOCKS,                                   // { skill | 'total', level, kind: 'room'|'game'|'look'|'title'|'content', id, label, coming? }; coming = listed, nothing to give yet
    diaryTiers: { easy: { name: 'Initiate', lamp: 100 }, medium: { name: 'Adept', lamp: 400 }, hard: { name: 'Master', lamp: 1500 }, elite: { name: 'Grandmaster', lamp: 5000 } },   // lamp = XP into a skill of your choice, once per tier
    // task: { t: 'level', skill, n } | { t: 'total', n } | { t: 'xp', skill, n } | { t: 'rounds', src, n } (a source or its base id) | { t: 'games', n } (different games in one day) | { t: 'streak', n } (days in a row with XP) | { t: 'themes', n }
    diaries: [
      { id: 'eye', name: 'Eagle Eye', tiers: {
        easy: [{ t: 'level', skill: 'vision', n: 10, label: 'Reach Vision 10' }, { t: 'rounds', src: 'sight', n: 5, label: 'Play 5 Sight rounds' }],
        medium: [{ t: 'level', skill: 'vision', n: 30, label: 'Reach Vision 30' }, { t: 'level', skill: 'memory', n: 20, label: 'Reach Memory 20' }, { t: 'games', n: 3, label: 'Play 3 different games in a day' }],
        hard: [{ t: 'level', skill: 'vision', n: 60, label: 'Reach Vision 60' }, { t: 'level', skill: 'defence', n: 40, label: 'Reach Defence 40' }, { t: 'level', skill: 'memory', n: 50, label: 'Reach Memory 50' }],
        elite: [{ t: 'level', skill: 'vision', n: 90, label: 'Reach Vision 90' }, { t: 'level', skill: 'memory', n: 80, label: 'Reach Memory 80' }] } },
      { id: 'tac', name: 'Tactician', tiers: {
        easy: [{ t: 'level', skill: 'tactics', n: 10, label: 'Reach Tactics 10' }, { t: 'rounds', src: 'tactic', n: 10, label: 'Solve 10 Spaced Tactics puzzles' }],
        medium: [{ t: 'rounds', src: 'tactic:curveball', n: 20, label: 'Solve 20 Curveballs' }, { t: 'themes', n: 10, label: 'Solve 10 different tactic themes' }],
        hard: [{ t: 'level', skill: 'tactics', n: 50, label: 'Reach Tactics 50' }, { t: 'themes', n: 20, label: 'Solve 20 different tactic themes' }, { t: 'level', skill: 'calculation', n: 40, label: 'Reach Calculation 40' }],
        elite: [{ t: 'level', skill: 'tactics', n: 85, label: 'Reach Tactics 85' }, { t: 'themes', n: 28, label: 'Solve 28 different tactic themes' }] } },
      { id: 'habit', name: 'Regular', tiers: {
        easy: [{ t: 'total', n: 40, label: 'Reach total level 40' }, { t: 'streak', n: 2, label: 'Train 2 days in a row' }],
        medium: [{ t: 'total', n: 150, label: 'Reach total level 150' }, { t: 'streak', n: 5, label: 'Train 5 days in a row' }],
        hard: [{ t: 'total', n: 450, label: 'Reach total level 450' }, { t: 'streak', n: 14, label: 'Train 14 days in a row' }],
        elite: [{ t: 'total', n: 900, label: 'Reach total level 900' }, { t: 'streak', n: 30, label: 'Train 30 days in a row' }] } },
      { id: 'study', name: 'Scholar', tiers: {
        easy: [{ t: 'level', skill: 'study', n: 5, label: 'Reach Study 5' }, { t: 'level', skill: 'openings', n: 5, label: 'Reach Openings 5' }],
        medium: [{ t: 'level', skill: 'study', n: 25, label: 'Reach Study 25' }, { t: 'level', skill: 'conversion', n: 15, label: 'Reach Conversion 15' }],
        hard: [{ t: 'level', skill: 'study', n: 55, label: 'Reach Study 55' }, { t: 'level', skill: 'evaluation', n: 40, label: 'Reach Evaluation 40' }],
        elite: [{ t: 'level', skill: 'study', n: 90, label: 'Reach Study 90' }, { t: 'level', skill: 'structure', n: 70, label: 'Reach Structure 70' }] } }
    ],
    // the Collection log: tactic themes solved once (the puzzle set's primary themes), titles, diaries and first-time events per game
    themes: ['Back-rank mate', 'Interference', 'Fork', 'Deflection', 'Quiet move', 'Arabian mate', 'Hanging piece', 'Advanced pawn', 'Smothered mate', 'Discovered attack', 'Hook mate', 'Double check', 'Skewer', 'Attraction', 'Intermezzo', 'Sacrifice', 'Pin', 'Promotion', 'Defensive move', 'X-ray', 'Zugzwang', 'Trapped piece', 'Exposed king', 'Clearance', 'Capturing the defender', 'Endgame'],
    // RPG mode headline number (combat-level style): the weighted mean of the skill levels, so it only rises. Weights favour tactics, calculation and endgames (conversion); other skills use 'other'.
    combat: { weights: { tactics: 3, calculation: 2, conversion: 2 }, other: 1 },
    perfectScore: 0.999
  };
  const C = BSx && BSx.addConfig ? BSx.addConfig('progression', defaults) : JSON.parse(JSON.stringify(defaults));
  const clock = { now: () => Date.now() };

  /* ----- curve ----- */
  let tab = null;
  const table = () => {
    const s = C.curve.scale, m = C.curve.max; if (tab && tab.s === s && tab.m === m) return tab.t;
    const t = [0, 0]; let sum = 0;
    for (let l = 2; l <= m; l++) { const n = l - 1; sum += Math.floor(n + 300 * Math.pow(2, n / 7)); t[l] = Math.max(t[l - 1] + 1, Math.ceil(s * Math.floor(sum / 4))); }
    tab = { s, m, t }; return t;
  };
  const xpForLevel = l => table()[Math.max(1, Math.min(C.curve.max, Math.floor(l)))];
  const levelFromXp = xp => { const t = table(); let lo = 1, hi = C.curve.max; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (t[mid] <= xp) lo = mid; else hi = mid - 1; } return lo; };
  const clamp01 = x => Math.max(0, Math.min(1, +x || 0));
  const roundXp = o => C.xp.base * (+o.rate || 0) * (0.5 + clamp01(o.difficulty)) * clamp01(o.score);

  /* ----- storage: ChessApp.store when there, memory otherwise (tests) ----- */
  const mem = {}; let S = null, L = null;
  const get = (k, d) => A() && A().store ? A().store.get(k, d) : (mem[k] ? JSON.parse(mem[k]) : d);
  const put = (k, v) => { if (A() && A().store) A().store.set(k, v); else mem[k] = JSON.stringify(v); };
  const state = () => {
    if (!S) { S = get('prog', null) || {}; S.xp = S.xp || {}; S.modes = S.modes || {}; S.seen = S.seen || {}; S.missed = S.missed || {}; S.unl = S.unl || {}; S.diary = S.diary || {}; S.col = S.col || {}; S.col.themes = S.col.themes || {}; S.col.firsts = S.col.firsts || {}; }
    C.modes.forEach(m => { if (typeof S.modes[m.id] !== 'boolean') S.modes[m.id] = m.id === 'rpg'; });
    return S;
  };
  const leg = () => L || (L = Array.isArray(get('prog-ledger', null)) ? get('prog-ledger', null) : []);
  const emit = (n, d) => { try { A() && A().bus && A().bus.emit(n, d); } catch (e) { } };

  /* ----- reading ----- */
  const xp = id => state().xp[id] || 0, level = id => levelFromXp(xp(id));
  const combatLevel = () => { const W = C.combat.weights, w = id => W[id] != null ? W[id] : C.combat.other; let s = 0, t = 0; C.skills.forEach(k => { s += w(k.id) * level(k.id); t += w(k.id); }); return t ? Math.floor(s / t) : 1; };
  const totalLevel = () => C.skills.reduce((s, k) => s + level(k.id), 0);
  const toNext = id => { const x = xp(id), lv = levelFromXp(x), from = xpForLevel(lv), max = lv >= C.curve.max, to = max ? from : xpForLevel(lv + 1); return { level: lv, xp: x, from, to, frac: max ? 1 : (x - from) / (to - from) }; };
  const skillsOf = key => C.sources[key] || C.sources[String(key).split(':')[0]] || {};
  const trainedBy = skill => {
    const live = {}; (BSx ? BSx.list() : []).forEach(g => { live[g.id] = g.name; }); const out = [];
    Object.keys(C.sources).forEach(k => { if (k.indexOf(':') < 0 && live[k] && C.sources[k][skill]) out.push({ id: k, name: live[k], rate: C.sources[k][skill] }); });
    return out;
  };
  const ledger = () => leg().slice();
  const tracker = () => {
    const n = clock.now(), d = new Date(n); d.setHours(0, 0, 0, 0); const t0 = d.getTime(), w0 = t0 - 6 * DAY, today = {}, week = {};
    leg().forEach(e => { if (e.t >= w0) week[e.skill] = (week[e.skill] || 0) + e.xp; if (e.t >= t0) today[e.skill] = (today[e.skill] || 0) + e.xp; });
    return { today, week };
  };
  const missed = id => !!state().missed[id];
  const stepNow = () => { try { const S = root.Staircase; return S && S.load ? S.load().step | 0 : 0; } catch (e) { return 0; } };   // Your journey step
  const met = u => u.step != null ? u.step <= stepNow() : u.level <= (u.skill && u.skill !== 'total' ? level(u.skill) : totalLevel());
  const unlocked = () => C.unlocks.filter(u => !u.coming && met(u));
  const skName = id => (C.skills.find(k => k.id === id) || { name: id }).name;
  const lockEntry = id => C.unlocks.find(u => u.id === id && /^(game|room|content)$/.test(u.kind) && !met(u));
  const isLocked = id => !!C.lockContent && !!lockEntry(id);
  const lockText = id => { if (!isLocked(id)) return ''; const u = lockEntry(id); return 'Unlocks at ' + (u.step != null ? 'journey step ' + u.step : (u.skill === 'total' ? 'total level' : skName(u.skill)) + ' ' + u.level); };

  /* ----- collection log ----- */
  const collect = (kind, id) => { const m = kind === 'theme' ? state().col.themes : state().col.firsts; if (m[id]) return false; m[id] = clock.now(); put('prog', S); emit('prog:collect', { kind, id }); return true; };

  /* ----- titles ----- */
  const titles = () => unlocked().filter(u => u.kind === 'title').map(u => ({ id: u.id, label: u.label, src: 'level' })).concat(Object.keys(state().diary).map(k => ({ id: 'dia-' + k, label: dTitle(k), src: 'diary' })));
  const title = () => titles().find(t => t.id === state().title) || null;
  const setTitle = id => { if (id != null && !titles().some(t => t.id === id)) return false; if (id == null) delete state().title; else S.title = id; put('prog', S); return true; };

  /* ----- diaries: tiered task lists, tasks read from the ledger ----- */
  const dayOf = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const baseOf = s => String(s).split(':')[0];
  const taskState = k => {
    let have = 0; const lg = leg();
    if (k.t === 'level') have = level(k.skill); else if (k.t === 'total') have = totalLevel(); else if (k.t === 'xp') have = xp(k.skill); else if (k.t === 'themes') have = Object.keys(state().col.themes).length;
    else if (k.t === 'rounds') { const seen = {}; lg.forEach(e => { if (e.src === k.src || baseOf(e.src) === k.src) seen[e.t + '|' + e.src + '|' + e.item] = 1; }); have = Object.keys(seen).length; }   // one round = one (time, source, item), whatever skills it fed
    else if (k.t === 'games') { const by = {}; lg.forEach(e => { if (C.sources[e.src] || C.sources[baseOf(e.src)]) (by[dayOf(e.t)] = by[dayOf(e.t)] || {})[baseOf(e.src)] = 1; }); have = Math.max(0, ...Object.keys(by).map(d => Object.keys(by[d]).length)); }
    else if (k.t === 'streak') { const ds = {}; lg.forEach(e => { ds[dayOf(e.t)] = 1; }); const a = Object.keys(ds).map(Number).sort((x, y) => x - y); let run = 0; a.forEach((d, i) => { run = i && Math.round((d - a[i - 1]) / DAY) === 1 ? run + 1 : 1; have = Math.max(have, run); }); }
    return { have, need: k.n, done: have >= k.n };
  };
  const dTitle = key => { const a = key.split(':'), d = C.diaries.find(x => x.id === a[0]); return (d ? d.name : a[0]) + ' ' + ((C.diaryTiers[a[1]] || {}).name || a[1]); };
  const diaries = () => C.diaries.map(d => ({ id: d.id, name: d.name, tiers: Object.keys(C.diaryTiers).filter(t => d.tiers[t]).map(t => { const tasks = d.tiers[t].map(k => Object.assign({ label: k.label }, taskState(k))), key = d.id + ':' + t; return { tier: t, key, name: C.diaryTiers[t].name, lamp: C.diaryTiers[t].lamp, tasks, done: !!state().diary[key], ready: tasks.every(x => x.done) }; }) }));
  const lamps = () => Object.keys(state().diary).filter(k => S.diary[k].lamp);
  const checkRewards = () => {
    const s = state();
    C.unlocks.forEach(u => { const key = u.kind + ':' + u.id; if (!u.coming && !s.unl[key] && met(u)) { s.unl[key] = clock.now(); put('prog', s); emit('prog:unlock', { kind: u.kind, id: u.id, label: u.label }); } });
    diaries().forEach(d => d.tiers.forEach(t => { if (t.ready && !s.diary[t.key]) { s.diary[t.key] = { t: clock.now(), lamp: true }; put('prog', s); emit('prog:diary', { id: d.id, tier: t.tier, label: d.name + ' ' + t.name, title: dTitle(t.key) }); emit('prog:unlock', { kind: 'title', id: 'dia-' + t.key, label: dTitle(t.key) }); } }));
  };
  const useLamp = (key, skill) => { const s = state(); if (!s.diary[key] || !s.diary[key].lamp || !C.skills.some(k => k.id === skill)) return false; s.diary[key].lamp = false; put('prog', s); grant(skill, C.diaryTiers[key.split(':')[1]].lamp, 'lamp'); return true; };

  const collection = () => {
    const s = state(), th = C.themes.map(t => ({ id: t, label: t, got: !!s.col.themes[t] })), live = (BSx ? BSx.list() : []).map(g => g.id), ids = Array.from(new Set(live.concat(Object.keys(s.col.firsts).map(k => k.split(':')[1])))), got = new Set(titles().map(t => t.id));
    const tiers = f => [].concat.apply([], C.diaries.map(d => Object.keys(C.diaryTiers).filter(t => d.tiers[t]).map(t => f(d.id + ':' + t))));
    const gr = [{ id: 'themes', name: 'Tactic themes', items: th },
      { id: 'titles', name: 'Titles', items: C.unlocks.filter(u => u.kind === 'title').map(u => ({ id: u.id, label: u.label, got: got.has(u.id) })).concat(tiers(k => ({ id: 'dia-' + k, label: dTitle(k), got: got.has('dia-' + k) }))) },
      { id: 'diaries', name: 'Diaries', items: tiers(k => ({ id: k, label: dTitle(k), got: !!s.diary[k] })) },
      { id: 'firsts', name: 'First times', items: [].concat.apply([], ids.map(g => [{ id: 'played:' + g, label: 'First round: ' + g, got: !!s.col.firsts['played:' + g] }, { id: 'perfect:' + g, label: 'First perfect round: ' + g, got: !!s.col.firsts['perfect:' + g] }])) }];
    return { groups: gr, got: gr.reduce((n, g) => n + g.items.filter(i => i.got).length, 0), total: gr.reduce((n, g) => n + g.items.length, 0) };
  };


  /* ----- modes ----- */
  // rpg / career / classroom are ChessMode's (app-mode.js) when it is loaded: ChessMode.cur() is the one source of truth and the old prog.modes values for them are ignored (kept in the store, never read).
  // classic is Progression's own. Without ChessMode (Node tests) the stored values are used as before.
  const CM = () => root.ChessMode, linked = id => !!CM() && (id === 'rpg' || id === 'career' || id === 'classroom');
  const modes = () => { const m = Object.assign({}, state().modes); if (CM()) ['rpg', 'career', 'classroom'].forEach(id => { m[id] = CM().cur().id === id; }); return m; };
  const modeReady = id => C.modes.some(m => m.id === id && m.ready);
  const setMode = (id, on) => { if (!modeReady(id)) return false; if (linked(id)) { on ? CM().set(id) : CM().cur().id === id && CM().set('free'); return true; } state().modes[id] = !!on; put('prog', S); emit('prog:modeChanged', { id, on: !!on }); return true; };   // ChessMode.set reloads the page
  const rpgOn = () => modes().rpg;

  /* ----- awarding ----- */
  const lvUp = (sk, before, after) => emit('prog:levelUp', { skill: sk, name: skName(sk), before, after, total: totalLevel() });
  const grant = (sk, g, src) => {   // direct XP (lamps, tests, other parts of the app); no round maths
    if (!C.skills.some(k => k.id === sk) || !(g > 0)) return false; const s = state(), before = level(sk), lg = leg(); g = Math.round(g); s.xp[sk] = xp(sk) + g; lg.push({ t: clock.now(), src: src || 'grant', skill: sk, xp: g, item: null }); if (lg.length > C.ledgerCap) lg.splice(0, lg.length - C.ledgerCap);
    put('prog', s); put('prog-ledger', lg); emit('prog:xp', { source: src || 'grant', itemId: null, gains: [{ skill: sk, xp: g, levelBefore: before, levelAfter: level(sk) }], mult: 1 }); if (level(sk) > before) lvUp(sk, before, level(sk)); checkRewards(); return true;
  };
  const award = (source, o) => {
    o = o || {}; const rates = o.skills || skillsOf(o.method || source), ids = Object.keys(rates); if (!ids.length) return null;
    const s = state(), now = clock.now(), item = o.itemId == null ? null : String(o.itemId), score = clamp01(o.score), correct = o.correct == null ? score >= 0.5 : !!o.correct, fl = o.flags || {};
    let mult = 1;
    if (item) {
      Object.keys(s.seen).forEach(k => { s.seen[k] = s.seen[k].filter(t => now - t < C.repeat.windowMs); if (!s.seen[k].length) delete s.seen[k]; });
      const n = (s.seen[item] || []).length; if (n) mult *= Math.max(C.repeat.min, Math.pow(C.repeat.factor, n));
    }
    if (fl.curveball) mult *= C.bonus.curveball;
    if (fl.free) mult *= C.bonus.free;
    if (fl.bonus) mult *= (BSx && BSx.bonus && BSx.bonus.bonusXp) || C.bonus.round;   // Daily card bonus round
    if (correct && (fl.fixed || (item && s.missed[item]))) mult *= C.bonus.fixed;
    if (item) {
      if (correct) { delete s.missed[item]; if (score > 0) (s.seen[item] = s.seen[item] || []).push(now); }
      else { s.missed[item] = now; const ks = Object.keys(s.missed); if (ks.length > C.missedCap) ks.sort((a, b) => s.missed[a] - s.missed[b]).slice(0, ks.length - C.missedCap).forEach(k => delete s.missed[k]); }
    }
    const gains = [], lg = leg(), ups = [];
    ids.forEach(sk => {
      const raw = roundXp({ rate: rates[sk], difficulty: o.difficulty, score }) * mult, g = raw > 0 ? Math.max(1, Math.round(raw)) : 0; if (!g) return;
      const before = levelFromXp(xp(sk)); s.xp[sk] = xp(sk) + g; const after = levelFromXp(s.xp[sk]);
      gains.push({ skill: sk, xp: g, levelBefore: before, levelAfter: after }); lg.push({ t: now, src: source, skill: sk, xp: g, item });
      if (after > before) ups.push({ skill: sk, before, after });
    });
    if (lg.length > C.ledgerCap) lg.splice(0, lg.length - C.ledgerCap);
    put('prog', s); put('prog-ledger', lg);
    if (gains.length) emit('prog:xp', { source, itemId: item, gains, mult });
    ups.forEach(u => lvUp(u.skill, u.before, u.after));
    if (o.theme && correct && score > 0) collect('theme', o.theme);
    checkRewards();
    return { gains, mult };
  };

  /* ----- Board Sense listener: every roundEnd gives XP ----- */
  const fromRound = e => {
    if (!e || !e.gameId) return; const k = e.knobs || {}, key = k.mode && C.sources[e.gameId + ':' + k.mode] ? e.gameId + ':' + k.mode : e.gameId; collect('first', 'played:' + e.gameId); if (clamp01(e.score) >= C.perfectScore) collect('first', 'perfect:' + e.gameId);
    if (!Object.keys(skillsOf(key)).length) return;
    let d = 0.5; try { const g = BSx.list().find(x => x.id === e.gameId); if (g && !g.ownLadder && !g.ownPick) d = BSx.getDifficultyScore(e.gameId); } catch (x) { }   // ladder / tactic have no level state: medium
    award(key, { difficulty: d, score: e.score, correct: e.correct, itemId: e.itemId, theme: k.theme, flags: { curveball: !!(k.curveball || k.mode === 'curveball'), bonus: !!k.bonus, free: !!k.free } });
  };
  const fromTier = e => { if (!e || !e.theme || !e.tier) return; const s = state(), k = e.theme + ':' + e.tier; s.paid = s.paid || {}; if (s.paid[k]) return; s.paid[k] = 1; put('prog', s); grant('tactics', C.events.motifTier, 'motif'); };
  const fromGhost = e => { if (!e || !e.gameId) return; const sk = Object.keys(skillsOf(e.gameId))[0]; if (sk) grant(sk, C.events.ghostBeaten, 'race:' + e.gameId); };
  const attach = () => { const a = A(); if (a && a.bus && !a.bus.__prog) { a.bus.__prog = true; a.bus.on('bs:roundEnd', fromRound); a.bus.on('bs:motifTierUp', fromTier); a.bus.on('bs:ghostBeaten', fromGhost); } };
  attach();

  root.Progression = { config: C, grant, collect, titles, title, setTitle, isLocked, lockText, taskState, diaries, lamps, useLamp, collection, xpForLevel, levelFromXp, roundXp, award, fromTier, fromGhost, xp, level, totalLevel, combatLevel, toNext, skillsOf, trainedBy, ledger, tracker, missed, unlocked, modes, modeReady, setMode, rpgOn, attach, _clock: clock };
})(typeof window !== 'undefined' ? window : globalThis);
