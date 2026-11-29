// Board Sense core: the shared engine behind every chess-sense training game (memory, visualization, pattern spotting).
// A game only has to make an item and say whether the answer was right. The core does the rest:
//   rating + difficulty   each game has its own rating; the next item is picked near it so you succeed about 7 times in 10
//   spaced repetition     items you miss come back after 10 minutes, 1, 3, 7, 21, 60 days
//   streak + daily card   one card a day, picked from the registered games; a streak counts days with any practice
//   events                ChessApp.bus 'bs:attempt' on every attempt, so progression / rewards can listen later
// No AI, no server. Everything is saved in ChessApp.store under 'bs' with ids and change times (ready for sync).
//
//   BoardSense.register({ id, name, icon, desc, skill, levels, step, par(level), make(level, rnd, seed), mount(host, item, done) })
//       make must give the same item for the same (level, seed). mount draws the item in host and calls done({ ok, ms }). done returns next(); with ownNext the game shows its own Next and calls it.
//   BoardSense.play(id, host, { daily, onExit })     run one game as a session (item, result bar, next)
//   BoardSense.next(id) / record(id, item, result)   the lower-level pieces, used by play() and the tests
//   BoardSense.rating(id), streak(), daily(), due(id), summary()
//   BoardSense.addConfig(id, defaults)   a game file adds its own numbers to BoardSense.config (existing keys win)
//   BoardSense.rounds(id), roundsCsv(), progress(), systemsOf(id)   every round is saved (ChessApp.store 'bs-rounds', capped); CSV export; per-game progress
(function (root) {
  const MIN = 6e4, DAY = 864e5, KEY = 'bs', RKEY = 'bs-rounds';
  /* every tunable number of the games, in one place */
  const config = {
    core: {
      gaps: [10 * MIN, DAY, 3 * DAY, 7 * DAY, 21 * DAY, 60 * DAY],   // spaced repetition gaps, by box
      base: 600, start: 700,                                    // difficulty of level 1; a new player's rating (Leif Nov 6: start low, rd 350 swings fast)
      glicko: {                                                 // Glicko-2 (boardsense-rating.js): tau; a new player's rd and volatility; rd limits; score cut-offs; rd of a migrated Elo save
        tau: 0.5, rd: 350, vol: 0.06, rdMin: 40, rdMax: 350, win: 0.9, loss: 0.5, migrateRd: 200,
        itemRdGen: 150, itemRdPuzzle: 250,                      // rd of a new item: generated game level, puzzle with a known rating
        target: 0.85, pickTop: 10,                              // pickItem: the expected score to aim for; how many nearest items it chooses from
        floor: 100, ceil: 3000                                  // the player's rating stays between these
      },
      difficulty: {                                             // B1 difficulty engine: aim for 85% over the last 20 rounds; level steps up after 3 right in a row, down after a miss; the step doubles when accuracy is far off
        target: 0.85, window: 20, minRounds: 10,                // target accuracy; rounds counted; rounds needed before a step can double
        winStreak: 3, hardStep: 1, easyStep: 1,                 // right in a row to step up; levels up; levels down
        doubleAbove: 0.9, doubleBelow: 0.8                      // accuracy above this doubles the up step; below this doubles the down step
      },
      gradeSlow: DAY, gradeFastBox: 2,                          // a game that grades its rounds: a slow solve comes back after this long; a fast one jumps to at least this box
      spread: 160,                                              // how far the next level may wander from the rating
      srsCap: 300, daysCap: 400, roundsCap: 2000,               // most repeats kept; most days kept; most rounds kept in the log
      systems: { flash: ['image'], vis: ['image'], tactic: ['recognition'], threat: ['recognition'], sight: ['recognition'] }   // which skills a game trains (a game can also say it in register)
    },
    threat: {
      piecesMin: 8, piecesMax: 26,                              // pieces on the board, level 1 to 10
      mix: [{ from: 1, kinds: ['hang'] }, { from: 4, kinds: ['hang', 'capture'] }, { from: 7, kinds: ['hang', 'capture', 'check'] }],   // prompt mix, from this level on
      sprintSecsMax: 60, sprintSecsMin: 30,                     // sprint length, level 1 to 10
      sprintPass: 0.6,                                          // sprint accuracy that counts as right
      timeWeight: 0.2, parBase: 8000, parStep: 500,             // share of a position's score that is speed; its par time
      maxAnswers: [2, 4, 99], nextMs: 3000                      // most answers per position (levels 1-3, 4-7, 8-10); pause before the next sprint position
    },
    sight: {
      mix: [{ from: 1, kinds: ['color', 'diag'] }, { from: 3, kinds: ['color', 'diag', 'bishop'] }, { from: 4, kinds: ['color', 'diag', 'bishop', 'sight'] }, { from: 5, kinds: ['color', 'diag', 'bishop', 'sight', 'knight'] }],   // question mix, from this level on
      knightMax: [1, 5],                                        // farthest knight distance asked, level 1 to 10
      piecesMin: 1, piecesMax: 5,                               // pieces in a line-of-sight question, level 1 to 10
      windowMax: 20, windowMin: 6,                              // seconds to answer a question, level 1 to 10
      sprintSecs: 60, runLen: 20, flashMs: 2500,                // sprint length; questions in a run; how long the answer board shows (not counted in a sprint)
      sprintTarget: 12, sprintPass: 0.6, runPass: 0.75,         // net right answers a sprint is expected to reach; score / accuracy that counts as right
      timeWeight: 0.2                                           // share of a run score that is speed
    },
    tactic: {
      fastMs: 15000, statsRate: 20, statsMedian: 10,            // a solve under this is fast, else slow; theme stats: rounds for the success rate, solved rounds for the median time
      dailyNew: 10, bandLo: 800, bandHi: 2400, limitSecs: 0,    // new puzzles a day after the reviews; default rating band; default time limit (0 = none)
      triesScore: 0.6, hintScore: 0.3,                          // score for a solve after wrong tries; for a solve that used the hint (a clean solve is 1, a skip 0)
      engineElo: 2400, engineMs: 700,                           // the practice board's engine move
      modes: {}                                                 // tactic modes (BS.tacticModes): modes.<id> = { rate } = share of fresh picks the mode may swap; no entry = off
    },
    vis: {
      pliesMin: 2, pliesMax: 12, startPlies: 4,                 // the ladder: moves (plies) in the line, lowest rung, highest rung, where a new player starts
      climbAfter: 3, dropAfter: 2,                              // perfect rounds in a row to go up a rung; misses in a row to go down
      startMin: 8,                                              // first ply a real line may start from (skips the opening)
      questions: 3, rebuildShare: 0.5,                          // questions per round; chance a mixed round is a rebuild
      startBoardPx: 44                                          // unused since Nov 7 (boards fill the space); kept so saved config overrides stay valid
    },
    kit: {
      startMin: 8, lineTries: 8,                                // memory kit real lines: first ply a line may start from (skips the opening); games tried before giving up
      soCloseFrom: 0.8, autoNextMs: 3000,                       // near-miss result: share that counts as "So close"; wait before the next round goes on by itself (0 = never)
      stackBelow: 600                                           // side-by-side reveal: stack the two boards below this width (px)
    }
  };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ----- storage: ChessApp.store when it is there, memory otherwise (tests) ----- */
  const mem = {};
  const A = () => root.ChessApp;
  const load = () => {
    const d = A() && A().store ? A().store.get(KEY, null) : (mem[KEY] ? JSON.parse(mem[KEY]) : null);
    const o = d && d.v === 1 ? d : { v: 1, ratings: {}, difficulties: {}, srs: {}, days: {}, daily: null };
    if (!o.items) o.items = {};                                 // item ratings by game and item id (older saves have none)
    if (!o.difficulties) o.difficulties = {};                   // B1 level state by game (older saves have none)
    return o;
  };
  const save = d => { if (A() && A().store) A().store.set(KEY, d); else mem[KEY] = JSON.stringify(d); };
  /* the round log lives under its own key so the main record stays small */
  const loadRounds = () => { const r = A() && A().store ? A().store.get(RKEY, null) : (mem[RKEY] ? JSON.parse(mem[RKEY]) : null); return Array.isArray(r) ? r : []; };
  const saveRounds = r => { if (A() && A().store) A().store.set(RKEY, r); else mem[RKEY] = JSON.stringify(r); };
  const emit = (n, d) => { try { A() && A().bus && A().bus.emit(n, d); } catch (e) { } };

  /* ----- small helpers ----- */
  const clock = { now: () => Date.now() };                                                  // tests replace this
  const dayKey = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const newSeed = () => Math.floor(Math.random() * 4294967296);

  /* ----- registry ----- */
  const games = {};
  const register = g => {
    if (!g || !g.id || typeof g.make !== 'function' || typeof g.mount !== 'function') throw new Error('A Board Sense game needs id, make and mount.');
    games[g.id] = Object.assign({ name: g.id, icon: '', desc: '', skill: '', levels: 10, step: 100, systems: [], knobs: {} }, g);
    emit('bs:games', Object.keys(games));
    return games[g.id];
  };
  /* A game file adds its own numbers: BoardSense.addConfig(id, defaults). Keys already in the config win (so a saved or tuned value is never overwritten); missing keys are filled in, nested objects too. Returns config[id]. */
  const fillIn = (to, from) => { for (const k of Object.keys(from)) { const v = from[k]; if (!(k in to)) to[k] = v && typeof v === 'object' && !Array.isArray(v) ? fillIn({}, v) : v; else if (to[k] && typeof to[k] === 'object' && !Array.isArray(to[k]) && v && typeof v === 'object' && !Array.isArray(v)) fillIn(to[k], v); } return to; };
  const addConfig = (id, defaults) => { if (!id || !defaults || typeof defaults !== 'object') throw new Error('addConfig needs an id and an object'); config[id] = fillIn(config[id] || {}, defaults); return config[id]; };
  const list = () => Object.keys(games).sort().map(k => games[k]);
  const need = id => { const g = games[id]; if (!g) throw new Error('No Board Sense game called ' + id); return g; };
  const systemsOf = id => (config.core.systems[id] || (games[id] && games[id].systems) || []).slice();

  /* ----- rating and difficulty ----- */
  const diff = (g, level) => g.difficulty ? g.difficulty(level) : config.core.base + (level - 1) * g.step;
  const GK = config.core.glicko;
  /* a player's record for a game. An old Elo save (no rd) keeps its number and starts at rd 200. */
  // a first record starts at hooks.startRating(id) when one gives a number (skill ratings, Leif Nov 10), else config.core.start
  const start0 = id => { for (const f of hooks.startRating) { let v = null; try { v = f(id); } catch (e) { } if (v > 0) return Math.round(Math.max(GK.floor, Math.min(GK.ceil, v))); } return config.core.start; };
  const rec = (d, id) => {
    const s0 = d.ratings[id] ? 0 : start0(id), a = d.ratings[id] || (d.ratings[id] = { r: s0, rd: GK.rd, vol: GK.vol, n: 0, ok: 0, best: s0, recent: [], t: 0 });
    if (a.rd == null) { a.rd = GK.migrateRd; a.vol = GK.vol; }
    return a;
  };
  /* an item's rating: stored, else seeded (puzzle: its own rating; generated level: the level's difficulty) */
  const itemRec = (d, gid, iid, r, rd) => (d.items[gid] || (d.items[gid] = {}))[iid] || (d.items[gid][iid] = { r, rd, vol: GK.vol });
  const itemOf = (g, it) => { const x = g.ratingItem ? g.ratingItem(it) : null; return x && x.id != null ? { id: String(x.id), r: x.r, rd: GK.itemRdPuzzle } : { id: g.id + ':' + it.level, r: diff(g, it.level), rd: GK.itemRdGen }; };
  /* pick from pool [{ id, r, rd? }] an item the player is expected to score near target on, one of the pickTop nearest at random */
  const pickItem = (gid, pool, target, rnd) => {
    if (!pool.length) return null;
    const d = load(), a = rec(d, gid), t = target == null ? GK.target : target, st = d.items[gid] || {};
    const near = pool.map(p => { const s = st[p.id] || { r: p.r, rd: p.rd || GK.itemRdPuzzle }; return { p, e: Math.abs(root.BSRating.expected(a, s) - t) }; }).sort((x, y) => x.e - y.e).slice(0, GK.pickTop);
    return near[Math.floor((rnd || Math.random)() * near.length)].p;
  };
  const rating = id => { const d = load(); return d.ratings[id] ? Math.round(rec(d, id).r) : config.core.start; };   // an unplayed game shows the default: the skill-based start applies only once play makes the record
  /* the level to serve next: the one whose difficulty is near the player's rating, nudged a little up or down */
  const pickLevel = (g, r, rnd) => {
    const target = r + (rnd() - 0.5) * config.core.spread;
    return Math.max(1, Math.min(g.levels, Math.round((target - config.core.base) / g.step) + 1));
  };
  /* what a result is worth, 0 to 1: wrong = 0, right but slow = 0.75, right = 0.9, right and quick = 1 */
  const score = (g, level, res) => {
    if (res.score != null) return Math.max(0, Math.min(1, res.score));         // a game may score a round itself
    if (!res.ok) return 0;
    const par = g.par ? g.par(level) : 0, ms = res.ms;
    if (!par || ms == null) return 0.9;
    return ms <= par ? 1 : ms <= par * 2 ? 0.9 : 0.75;
  };

  /* ----- B1 difficulty engine ----- */
  /* State: d.difficulties[id] = { level, streak }, edited in place on the caller's `d` (the caller saves it).
     Games with ownLadder or ownPick keep their own way and get no state. */
  const clampLevel = (g, n) => Math.max(1, Math.min(g.levels, n));
  const b1On = g => !!g && !g.ownLadder && !g.ownPick;
  const startLevel = (g, r) => clampLevel(g, Math.round((r - config.core.base) / g.step) + 1);
  const levelRec = (d, id) => { const g = games[id]; if (!b1On(g)) return null; return d.difficulties[id] || (d.difficulties[id] = { level: startLevel(g, rec(d, id).r), streak: 0 }); };
  /* the step rule: acc and n are the accuracy and count of the last `window` rounds, counting the round just played */
  const difficultyRule = (streak, ok, acc, n) => {
    const c = config.core.difficulty, many = n >= c.minRounds;
    if (ok) {
      const s = streak + 1;
      return s >= c.winStreak ? { step: c.hardStep * (many && acc > c.doubleAbove ? 2 : 1), streak: 0 } : { step: 0, streak: s };
    }
    return { step: -c.easyStep * (many && acc < c.doubleBelow ? 2 : 1), streak: 0 };
  };
  /* external API: the current knobs, a plain object */
  const getKnobs = id => { const st = levelRec(load(), id); return st ? { level: st.level } : { level: null }; };
  /* external API: how hard the game is now, 0 to 1 */
  const getDifficultyScore = id => { const g = need(id), st = levelRec(load(), id); return !st || g.levels < 2 ? 0 : (st.level - 1) / (g.levels - 1); };
  /* test hook */
  const _setLevel = (id, level) => { const d = load(), st = levelRec(d, id); if (!st) return; st.level = clampLevel(games[id], level); st.streak = 0; save(d); };

  /* ----- spaced repetition ----- */
  const srsId = (g, level, seed) => g + ':' + level + ':' + seed;
  const due = id => {
    const d = load(), now = clock.now();
    return Object.keys(d.srs).map(k => d.srs[k]).filter(x => (!id || x.g === id) && x.due <= now).sort((a, b) => a.due - b.due);
  };
  const srsMiss = (d, g, level, seed, now, item) => {
    const id = srsId(g, level, seed), x = d.srs[id] || (d.srs[id] = { id, g, level, seed, box: 0, due: now, t: now, tries: 0 });
    if (item) x.item = item;                                    // a game that picks its own item (ownPick) gets the same one back
    x.box = 0; x.due = now + config.core.gaps[0]; x.t = now; x.tries++;
    const cap = config.core.srsCap, ids = Object.keys(d.srs); if (ids.length > cap) ids.sort((a, b) => d.srs[a].t - d.srs[b].t).slice(0, ids.length - cap).forEach(k => delete d.srs[k]);
  };
  /* a graded round (res.grade 'fail' | 'slow' | 'fast'): fail = back in the first gap; slow = same box, back after gradeSlow; fast = up a box (at least gradeFastBox), past the last box it leaves the queue */
  const srsGrade = (d, g, level, seed, now, item, grade) => {
    if (grade === 'fail') return srsMiss(d, g, level, seed, now, item);
    const id = srsId(g, level, seed), x = d.srs[id] || (d.srs[id] = { id, g, level, seed, box: 0, due: now, t: now, tries: 0 }), gaps = config.core.gaps;
    if (item) x.item = item; x.t = now;
    if (grade === 'fast') { x.box = Math.max(x.box + 1, config.core.gradeFastBox); if (x.box >= gaps.length) { delete d.srs[id]; return; } x.due = now + gaps[x.box]; } else x.due = now + config.core.gradeSlow;
  };
  const srsRight = (d, id, now) => {
    const x = d.srs[id]; if (!x) return;
    x.box++; x.t = now;
    const gaps = config.core.gaps; if (x.box >= gaps.length) delete d.srs[id]; else x.due = now + gaps[x.box];       // past the last box = learned, leaves the queue
  };

  /* ----- streak ----- */
  const streak = () => {
    const d = load(), now = clock.now(), has = k => !!(d.days[k] && d.days[k].n > 0);
    const today = has(dayKey(now));
    let cur = 0, t = today ? now : now - DAY; while (has(dayKey(t))) { cur++; t -= DAY; }
    let best = 0, run = 0, prev = null;
    Object.keys(d.days).filter(has).sort().forEach(k => { const tk = new Date(k + 'T12:00:00').getTime(); run = prev !== null && Math.round((tk - prev) / DAY) === 1 ? run + 1 : 1; prev = tk; if (run > best) best = run; });
    return { current: cur, best: Math.max(best, cur), today };
  };

  /* ----- picking and recording ----- */
  /* A game can ask what its next fresh pick will be (peek) to build it ahead of time; next() then uses that same seed once. d.pend[id] = the stored seed. */
  const takePend = (d, id) => { const s = d.pend && d.pend[id]; if (s == null) return newSeed(); delete d.pend[id]; save(d); return s; };
  /* next item for a game: a due repeat first (every second pick at most), else a fresh one near the rating */
  const next = (id, opts) => {
    const g = need(id), d = load(), r = rec(d, id).r, o = opts || {};
    let level, seed, from = null, kept;
    const dueNow = due(id);
    if (o.level != null && o.seed != null) { level = o.level; seed = o.seed; }
    else if (dueNow.length && !(o.noRepeat) && (g.dueFirst || d.lastWasRepeat !== id || dueNow.length > 3)) { const x = dueNow[0]; level = x.level; seed = x.seed; from = x.id; kept = x.item; }
    else {
      seed = o.seed != null ? o.seed : takePend(d, id);
      const st = levelRec(d, id);                               // B1 games use the level state; the others pick near the rating
      level = st ? st.level : pickLevel(g, r, rng(seed ^ 0x9e3779b9));
    }
    if (from || d.lastWasRepeat === id) { d.lastWasRepeat = from ? id : null; save(d); }
    return { game: id, level, seed, srsId: from, item: kept || g.make(level, rng(seed), seed), par: g.par ? g.par(level) : 0 };
  };
  /* the { level, seed } the next fresh next(id) will use (same level rule as next()); the seed is stored until next() takes it */
  const peek = id => {
    const g = need(id), d = load(), pe = d.pend || (d.pend = {}), seed = pe[id] != null ? pe[id] : (pe[id] = newSeed()), st = levelRec(d, id);
    const level = st ? st.level : pickLevel(g, rec(d, id).r, rng(seed ^ 0x9e3779b9));
    save(d); return { level, seed };
  };
  /* write down one attempt. res = { ok, ms }. Returns the new rating and how much it changed. */
  const record = (id, it, res) => {
    const g = need(id), d = load(), now = clock.now(), a = rec(d, id);
    const log = loadRounds(), c = config.core.difficulty, st = levelRec(d, id);      // st is null for ownLadder / ownPick games
    let step = 0, lvlBefore = 0;
    if (st) {                                                   // B1: the step comes before this round is added to the log
      const last = log.filter(x => x.g === id).slice(-(c.window - 1)), n = last.length + 1, acc = (last.reduce((t, x) => t + x.ok, 0) + (res.ok ? 1 : 0)) / n;
      const r = difficultyRule(st.streak, !!res.ok, acc, n);
      step = r.step; st.streak = r.streak; lvlBefore = st.level; st.level = clampLevel(g, st.level + step);
    }
    const knobs = st ? Object.assign({ b1: step }, res.knobs) : Object.assign({}, res.knobs);
    const s = score(g, it.level, res), R = root.BSRating, o = R.outcome(s, GK), im = itemOf(g, it), ir = itemRec(d, g.id, im.id, im.r, im.rd), before = a.r;
    const np = R.update(a, [{ r: ir.r, rd: ir.rd, s: o }], GK), ni = R.update(ir, [{ r: a.r, rd: a.rd, s: 1 - o }], GK);
    Object.assign(ir, ni); a.r = Math.max(GK.floor, Math.min(GK.ceil, np.r)); a.rd = np.rd; a.vol = np.vol;
    a.n++; if (res.ok) a.ok++; a.best = Math.max(a.best, a.r); a.t = now; a.recent.push(res.ok ? 1 : 0); if (a.recent.length > 20) a.recent.shift();
    if (it.custom) { /* B15 custom items are scheduled by BoardSense.sched, not by the Leitner queue */ } else if (res.grade) srsGrade(d, id, it.level, it.seed, now, g.ownPick ? it.item : null, res.grade);
    else if (!res.ok) srsMiss(d, id, it.level, it.seed, now, g.ownPick ? it.item : null); else if (it.srsId) srsRight(d, it.srsId, now);
    if (res.comeBackMs > 0 && !it.custom) { const sid = srsId(id, it.level, it.seed), x = d.srs[sid] || (d.srs[sid] = { id: sid, g: id, level: it.level, seed: it.seed, box: 0, due: now, t: now, tries: 0 }); if (g.ownPick) x.item = it.item; x.due = now + res.comeBackMs; x.t = now; }   // a game asks for a repeat at a set time (tactic modes)
    const dk = dayKey(now), day = d.days[dk] || (d.days[dk] = { n: 0, ok: 0 }); day.n++; if (res.ok) day.ok++;
    const keys = Object.keys(d.days).sort(), dc = config.core.daysCap; if (keys.length > dc) keys.slice(0, keys.length - dc).forEach(x => delete d.days[x]);
    if (d.daily && d.daily.day === dk && !d.daily.done && d.daily.game === id && it.daily) d.daily.done = true;
    save(d);
    const out = { rating: Math.round(a.r), change: Math.round(a.r - before), score: s, level: it.level, game: id, ok: !!res.ok, ms: res.ms == null ? null : res.ms };
    log.push({ t: now, g: id, ok: res.ok ? 1 : 0, s, ms: out.ms, lvl: it.level, item: it.custom || srsId(id, it.level, it.seed), r: out.rating, knobs });
    if (log.length > config.core.roundsCap) log.splice(0, log.length - config.core.roundsCap);
    saveRounds(log);
    emit('bs:ratingChanged', { gameId: id, before: Math.round(before), after: out.rating, rd: Math.round(a.rd * 10) / 10 });
    emit('bs:attempt', out);
    emit('bs:roundEnd', { gameId: id, correct: !!res.ok, score: s, timeMs: out.ms, itemId: it.custom || srsId(id, it.level, it.seed), knobs });
    if (st && st.level !== lvlBefore) emit('bs:difficultyChanged', { gameId: id, before: lvlBefore, after: st.level, step });
    return out;
  };

  /* ----- daily card ----- */
  const daily = () => {
    const d = load(), now = clock.now(), dk = dayKey(now), ids = Object.keys(games).sort();
    if (!ids.length) return null;
    if (!d.daily || d.daily.day !== dk || !games[d.daily.game]) {
      const id = ids[hash(dk) % ids.length], seed = hash(dk + id), g = games[id];
      d.daily = { day: dk, game: id, level: pickLevel(g, rec(d, id).r, rng(seed)), seed, done: false, t: now };
      save(d);
    }
    return Object.assign({}, d.daily);
  };

  const summary = () => {
    const d = load();
    return list().map(g => { const a = d.ratings[g.id] || { r: config.core.start, n: 0, ok: 0 }; return { id: g.id, name: g.name, icon: g.icon, desc: g.desc, skill: g.skill, rating: Math.round(a.r), attempts: a.n, accuracy: a.n ? Math.round(100 * a.ok / a.n) : null, due: due(g.id).length }; });
  };

  /* ----- round log: read, CSV, progress ----- */
  const rounds = id => loadRounds().filter(x => !id || x.g === id);
  const csvCell = v => { const t = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  const roundsCsv = () => ['time,game,correct,score,ms,level,item,rating,knobs'].concat(loadRounds().map(x => [new Date(x.t).toISOString(), x.g, x.ok, Math.round(x.s * 1000) / 1000, x.ms, x.lvl, x.item, x.r, x.knobs].map(csvCell).join(','))).join('\n') + '\n';
  const progress = () => {
    const d = load(), log = loadRounds(), weekAgo = clock.now() - 7 * DAY;
    return list().map(g => {
      const a = d.ratings[g.id] || { r: config.core.start, best: config.core.start, n: 0 }, mine = log.filter(x => x.g === g.id), l20 = mine.slice(-20);
      return { id: g.id, name: g.name, icon: g.icon, systems: systemsOf(g.id), rating: Math.round(a.r), best: Math.round(Math.max(a.best || a.r, a.r)), attempts: a.n, rounds: mine.length,
        last20: l20.length ? Math.round(100 * l20.filter(x => x.ok).length / l20.length) : null, week: mine.filter(x => x.t >= weekAgo).length };
    });
  };
  const downloadCsv = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([roundsCsv()], { type: 'text/csv' })); a.download = 'boardsense-rounds-' + dayKey(clock.now()) + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); };
  const progressHtml = () => { const p = progress(); return '<div class="card" style="margin:0 0 10px;padding:10px;overflow-x:auto"><b>Progress</b><table class="small" style="width:100%;border-collapse:collapse;margin-top:6px"><tr><th style="text-align:left">Game</th><th>Rating</th><th>Best</th><th>Last 20</th><th>This week</th></tr>' +
    p.map(x => '<tr><td>' + esc(x.icon) + ' ' + esc(x.name) + '</td><td style="text-align:center">' + x.rating + '</td><td style="text-align:center">' + x.best + '</td><td style="text-align:center">' + (x.last20 == null ? '-' : x.last20 + '%') + '</td><td style="text-align:center">' + x.week + '</td></tr>').join('') + '</table></div>'; };

  /* ----- screens ----- */
  /* one session: show an item, take the result, show a short result bar, then the next one */
  const run = (id, host, opts) => {
    const g = need(id), o = opts || {}; let cleanup = null, alive = true, n = 0;
    const stop = () => { if (cleanup) { try { cleanup(); } catch (e) { } cleanup = null; } };
    const exit = () => { alive = false; stop(); host.innerHTML = ''; if (o.onExit) o.onExit(); };
    const round = first => {
      stop(); if (!alive) return;
      let it;
      if (first && o.daily) { const dl = daily(); it = next(id, { level: dl.level, seed: dl.seed }); it.daily = true; } else it = (o.pick && o.pick(id, n)) || next(id);   // Daily card hooks: o.pick(id, roundNo) may give the item, o.maxRounds ends the session, o.onRound(out, it, r) -> html for the result bar, o.knobs merged into each round's knobs
      n++;
      const U = root.BoardSense.kit && root.BoardSense.kit.ui, rg = U ? U.rungNote(id, it.level, it.item) : { label: 'level ' + it.level };   // U2 combo + U4 rung live in the kit
      host.innerHTML = '<div class="bs-top row" style="gap:8px;align-items:center;margin-bottom:8px"><button class="ib" data-bs="exit">&larr; Back</button><b style="flex:1">' + esc(g.icon) + ' ' + esc(g.name) + '</b><span class="small mute">Rating ' + rating(id) + ' &middot; <span class="bs-rung">' + esc(rg.label) + (rg.up ? ' <b class="bs-up" title="Harder than last time">&uarr;</b>' : '') + '</span>' + (it.srsId ? ' &middot; repeat' : '') + '</span>' + (U ? U.comboHtml() : '') + hooks.topBar.map(f => f(id, o) || '').join('') + '</div><div class="bs-body"></div><div class="bs-res"></div>';
      const body = host.querySelector('.bs-body'), res = host.querySelector('.bs-res'); let answered = false; const t0 = clock.now();
      cleanup = g.mount(body, it.item, r => {
        if (answered || !alive) return; answered = true;
        const out = record(id, it, { ok: !!(r && r.ok), ms: r && r.ms != null ? r.ms : clock.now() - t0, score: r && r.score, grade: r && r.grade, comeBackMs: r && r.comeBackMs, knobs: o.knobs ? Object.assign({}, r && r.knobs, o.knobs) : r && r.knobs });
        const K = root.BoardSense.kit; if (K && K.fx) { (out.ok ? K.fx.correct : K.fx.wrong)(body); const c = K.ui.comboRound(out.ok, out.score), cb = host.querySelector('.bs-combo'); if (cb) { cb.outerHTML = K.ui.comboHtml(); const nb = host.querySelector('.bs-combo'); if (c.step || c.broke) { nb.classList.add(c.step ? 'bs-glow' : 'bs-shake'); } } if (K.fx.combo) K.fx.combo(body, c); }   // U1 feedback, U2 combo
        const extra = o.onRound ? o.onRound(out, it, r) : '', last = o.maxRounds && n >= o.maxRounds;
        res.innerHTML = '<div class="card" style="margin:10px 0 0;padding:10px"><b style="color:var(--' + (out.ok ? 'ok' : 'bad') + ',inherit)">' + (out.ok ? 'Correct' : 'Not this time') + '</b> &middot; rating ' + out.rating + ' (' + (out.change >= 0 ? '+' : '') + out.change + ')' + (r && r.note ? '<div class="small mute">' + esc(r.note) + '</div>' : '') + (typeof extra === 'string' ? extra : '') + '<div class="row" style="gap:6px;margin-top:8px">' + (r && r.ownNext ? '' : '<button class="pri" data-bs="next">' + (last ? 'Continue' : 'Next') + '</button>') + (o.maxRounds ? '' : '<button class="ib" data-bs="exit">Done</button>') + '</div></div>';
        const mine = n; return () => { if (alive && n === mine) last ? exit() : round(false); };   // a game with its own Next button (r.ownNext) calls this
      });
    };
    host.onclick = e => { const b = e.target.closest('[data-bs]'); if (!b) return; if (b.dataset.bs === 'next') (o.maxRounds && n >= o.maxRounds ? exit() : round(false)); else if (b.dataset.bs === 'exit') exit(); else hooks.click.forEach(f => f(b.dataset.bs, id, host, o, () => { alive = false; stop(); })); };
    round(true);
    return () => { alive = false; stop(); host.onclick = null; };
  };

  /* B3 hooks: beforeStart(id, host, opts, go) may take over a session (return its cleanup; call go() to start the game); topBar(id) gives html for the session header; click(name, id, host, opts, stopRun) gets other data-bs clicks */
  const hooks = { beforeStart: [], topBar: [], click: [], startRating: [] };   // startRating(id) -> a new player's first rating for that game, or null
  const play = (id, host, opts) => {
    need(id); let inner = null, dead = false, own = null; const go = () => { if (!dead) inner = run(id, host, opts); };
    for (const f of hooks.beforeStart) { own = f(id, host, opts || {}, go); if (own) break; }
    if (!own) go();
    return () => { dead = true; if (own) own(); if (inner) inner(); };
  };
  /* B3: set a player's start for a game: rating, rd and (B1 games) level */
  const seed = (id, r, rd, level) => {
    const g = need(id), d = load(), a = rec(d, id), before = a.r; a.r = Math.max(GK.floor, Math.min(GK.ceil, r)); if (rd != null) a.rd = rd; a.best = Math.max(a.best || 0, a.r);
    if (b1On(g) && level != null) d.difficulties[id] = { level: clampLevel(g, level), streak: 0 };
    save(d); emit('bs:ratingChanged', { gameId: id, before: Math.round(before), after: Math.round(a.r), rd: Math.round(a.rd * 10) / 10 });
  };

  /* the hub page: streak, daily card, repeats due, and every game with its rating */
  const moved = {};   // games shown elsewhere: id -> tab id (smart-tactics.js sets tactic -> 'smart'); the hub hides their tile and sends Play to that tab
  let openId = null;   // BoardSense.open(id) sets it; the next hub that is drawn starts that game
  const open = id => { if (!games[id]) return false; openId = id; return true; };
  const hub = (host, api, ctx) => {
    let inner = null, showProg = false;
    let draw = () => {
      if (inner) { inner(); inner = null; }
      const card = root.BoardSense && root.BoardSense.card, st = streak(), dl = daily(), sm = summary().filter(s => !moved[s.id]), dueAll = due().length;
      host.innerHTML = '<div class="wpw"><h2 class="pbh">Board Sense</h2><div class="small mute">Short games that train your eye for the board. Each one adjusts to you.</div>' +
        (card ? card.startHtml() : '') + '<div class="row" style="gap:8px;flex-wrap:wrap;margin:10px 0">' + (card ? '' : '<div class="card" style="margin:0;padding:8px 12px"><b>' + st.current + '</b> day streak' + (st.today ? '' : ' <span class="small mute">(practice today to keep it)</span>') + '</div>') +   /* the Daily card streak is the only streak shown */
        (dueAll ? '<div class="card" style="margin:0;padding:8px 12px"><b>' + dueAll + '</b> to repeat</div>' : '') +
        '<button class="ib" data-bsp="prog">' + (showProg ? 'Hide progress' : 'Progress') + '</button><button class="ib" data-bsp="csv">Export rounds (CSV)</button></div>' +
        (showProg ? progressHtml() + '<div class="bs-trialp"></div>' : '') +
        (dl ? '<div class="card" style="margin:0 0 10px;padding:10px"><b>Today\'s card</b> &middot; ' + esc(games[dl.game].name) + ' <button class="' + (dl.done ? 'ib' : 'pri') + '" data-bsg="' + dl.game + '" data-d="1" style="margin-left:8px">' + (dl.done ? 'Done today. Again?' : 'Play') + '</button></div>' : '') +
        (sm.length ? '<div class="wcards">' + sm.map(s => { const lk = root.Progression && root.Progression.lockText ? root.Progression.lockText(s.id) : ''; return '<button class="wcard" data-bsg="' + s.id + '"' + (lk ? ' data-lock="1" style="opacity:.55"' : '') + '><b>' + esc(s.icon) + ' ' + esc(s.name) + '</b><span>' + esc(s.desc) + '</span><i class="wgo">Rating ' + s.rating + (s.accuracy != null ? ' &middot; ' + s.accuracy + '% right' : '') + (s.due ? ' &middot; ' + s.due + ' to repeat' : '') + '</i>' + (root.BoardSense.kit && root.BoardSense.kit.ui && root.BoardSense.kit.ui.rungTile(s.id) ? '<i class="wgo">' + root.BoardSense.kit.ui.rungTile(s.id) + '</i>' : '') + (root.Progression && root.Progression.classic ? '<i class="wgo">' + root.Progression.classic.tileHtml(s.id) + '</i>' : '') + (lk ? '<span>&#128274; ' + esc(lk) + '</span>' : '') + '</button>'; }).join('') + '</div>' : '<div class="small mute">The first games are on the way.</div>') + '</div>';
    };
    const onHub = e => { if (e.target.closest('[data-bscard]')) { inner = root.BoardSense.card.open(host, { onExit: draw }); return; } const p = e.target.closest('[data-bsp]'); if (p) { if (p.dataset.bsp === 'csv') downloadCsv(); else { showProg = !showProg; draw(); } return; } const b = e.target.closest('[data-bsg]'); if (!b || b.dataset.lock) return; if (moved[b.dataset.bsg] && ctx && ctx.show) return ctx.show(moved[b.dataset.bsg]); inner = play(b.dataset.bsg, host, { daily: !!b.dataset.d, onExit: draw }); };
    const first = draw; draw = () => { first(); host.onclick = onHub; if (root.BSTrial && root.BSTrial.mountProgress) root.BSTrial.mountProgress(host.querySelector('.bs-trialp')); };      /* play() takes over host.onclick, so the hub puts its own back whenever it is drawn */
    draw();
    if (openId && games[openId]) { const id = openId; openId = null; inner = play(id, host, { onExit: draw }); }   // open(id): straight into that game
    const bc = root.BoardSense.card; if (bc && bc.pending) { bc.pending = false; inner = bc.open(host, { onExit: draw }); }   // Home's Start button
    return () => { if (inner) inner(); host.onclick = null; };
  };

  root.BoardSense = { open, moved, config, addConfig, register, list, systemsOf, play, next, peek, record, rating, pickItem, streak, daily, due, summary, rounds, roundsCsv, progress, rng, hash, dayKey, _clock: clock, _mem: mem, _load: load, _save: save, GAP: config.core.gaps, getKnobs, getDifficultyScore, difficultyRule, _setLevel, hooks, seed, diff, startLevel, b1On, clampLevel };
  if (root.Hotkeys && typeof document !== 'undefined') {   // keys for every game: they press the Next / hint buttons that are on screen
    const H = root.Hotkeys; H.def('boardsense', 'next', 'Next round', 'N|Enter'); H.def('boardsense', 'hint', 'Hint (games that have one)', 'H');
    document.addEventListener('keydown', e => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName)) return; const id = H.which(e, 'boardsense'); if (!id || (e.key === 'Enter' && (e.target || {}).tagName === 'BUTTON')) return;
      const b = Array.from(document.querySelectorAll(id === 'next' ? '[data-bs="next"],.bsm-next' : '[data-t="hint"]')).find(x => x.offsetParent && !x.disabled); if (b) { e.preventDefault(); b.click(); }
    });
  }
  if (root.ChessUI && root.ChessUI.sections) root.ChessUI.sections.boardsense = hub;
})(typeof window !== 'undefined' ? window : globalThis);
