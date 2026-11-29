// Home logic, no DOM and no store (chess-home.js saves): the daily run, journey snapshots, goals. Sets window.HomeJourney. Self-check: tools/home-journey-test.js
//   Daily run (H1, the old Monthly Trial and the roguelike in one): a run of mixed items (quick puzzles, Flash & Rebuild, Visualization Ladder; cfg.kinds) that ends at the first miss. It starts cfg.below under the player's rating and each win is cfg.step harder (runNew / runItem / runAnswer / runScore). The runner is in boardsense-trial.js.
//   The first counted run of a day fills the daily step (a run with 0 wins does not count); every later (bonus) run earns XP per win, up to cfg.maxBonus runs a day.
//   Run record: { days: { 'YYYY-MM-DD': { runs, xp, best } } }
//   Journey snapshots (H4): reset() saves the whole journey first, restore() saves the current one first; nothing is ever dropped by a restore.
//   Goals (M2): { id, type: rating|games|streak|skill|course, term: short|long, target, ref?, start? }; progress(goal, facts) -> { cur, target, frac, done, text }
(function (root) {
  const H = {};
  H.cfg = { below: 150, floor: 600, step: 40, maxRun: 40, kinds: ['tactic', 'flash', 'tactic', 'vis'], xpPer: 3, maxBonus: 5, snaps: 10, maxGoals: 12, keepDays: 60 };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  /* ----- daily run ----- */
  H.runStart = r => Math.max(H.cfg.floor, Math.round((r - H.cfg.below) / 50) * 50);   // a run starts below the player's rating
  H.runNew = (rating, seed) => ({ start: H.runStart(rating), seed: seed | 0, res: [], over: false });
  H.runItem = (run, skip) => { const i = run.res.length; return { i, rating: run.start + i * H.cfg.step, kind: H.cfg.kinds[Math.abs(run.seed + i + (skip | 0)) % H.cfg.kinds.length] }; };   // each win is one step harder; skip picks another kind when one has no item
  H.runAnswer = (run, ok) => run.over ? run : Object.assign({}, run, { res: run.res.concat([!!ok]), over: !ok || run.res.length + 1 >= H.cfg.maxRun });   // the run ends at the first miss
  H.runScore = wins => { const P = root.PuzzleScore || (typeof require === 'function' ? require('./puzzle-score.js') : null); return P ? P.show({ right: wins, total: wins + 1 }) : String(wins); };   // the miss that ended the run counts as one try
  H.score = results => { const n = results.length, solved = results.filter(Boolean).length; return { solved, n, pct: n ? Math.round(100 * solved / n) : 0 }; };
  H.empty = () => ({ days: {} });
  H.runs = (rec, date) => (rec && rec.days && rec.days[date] && rec.days[date].runs) | 0;
  H.filled = (rec, date) => H.runs(rec, date) > 0;
  H.finish = (rec, date, results) => {   // -> { rec, filled (this run filled the step), xp, solved, n }
    const s = H.score(results), old = (rec && rec.days && rec.days[date]) || { runs: 0, xp: 0, best: 0 }, first = old.runs === 0;
    if (first && !s.solved) return { rec: rec || H.empty(), filled: false, xp: 0, solved: 0, n: s.n, retry: true };   // 0 solved: the step is not filled and the run is not counted; run again
    const xp = first || old.runs - 1 >= H.cfg.maxBonus ? 0 : s.solved * H.cfg.xpPer, days = Object.assign({}, rec && rec.days);
    days[date] = { runs: old.runs + 1, xp: old.xp + xp, best: Math.max(old.best | 0, s.solved) };
    Object.keys(days).sort().slice(0, -H.cfg.keepDays).forEach(k => { delete days[k]; });
    return { rec: { days }, filled: first, xp, solved: s.solved, n: s.n };
  };

  /* ----- journey snapshots ----- */
  H.reset = (p, snaps, now, fresh) => ({ p: Object.assign({}, fresh, { goals: p.goals || [] }), snaps: [{ at: now, p }].concat(snaps || []).slice(0, H.cfg.snaps) });   // shortcut: the oldest snapshot drops after cfg.snaps resets; raise it if that matters
  H.restore = (p, snaps, i, now) => { const s = (snaps || [])[i]; return s ? { p: s.p, snaps: [{ at: now, p }].concat(snaps.filter((_, j) => j !== i)) } : null; };

  /* ----- goals ----- */
  const TYPES = { rating: [200, 3500], games: [1, 9999], streak: [1, 999], skill: [1, 99], course: [1, 1] };
  const SITES = ['lichess', 'chesscom'], PERFS = ['bullet', 'blitz', 'rapid', 'classical', 'daily'], SN = { lichess: 'Lichess', chesscom: 'chess.com' };
  H.types = Object.keys(TYPES);
  H.clean = g => {
    if (!g || !TYPES[g.type]) return null; const r = TYPES[g.type], o = { id: g.id, type: g.type, term: g.term === 'long' ? 'long' : 'short' };
    o.target = g.type === 'course' ? 1 : Math.round(+g.target); if (!(o.target >= r[0] && o.target <= r[1])) return null;
    if (g.type === 'skill' || g.type === 'course') { if (!g.ref) return null; o.ref = String(g.ref); }
    if (g.type === 'rating' && SITES.includes(g.site) && PERFS.includes(g.perf)) { o.site = g.site; o.perf = g.perf; o.start = Math.max(0, Math.round(+g.start) || 0); }   // a linked-account rating goal
    if (g.type === 'games') o.start = Math.max(0, Math.round(+g.start) || 0);
    return o;
  };
  H.add = (list, g) => { const o = H.clean(g); return o && list.length < H.cfg.maxGoals ? list.concat([o]) : list; };
  H.progress = (g, f) => {   // f = { rating, played, streak, skills: {id: level}, courses: {id: 0-1} }
    let cur = 0, frac, text;
    if (g.type === 'rating' && g.site) {   // linked account: the rating comes from Accounts (cached), not the app's own
      let a = null; try { a = root.Accounts && root.Accounts.goal({ site: g.site, perf: g.perf, target: g.target, from: g.start }); } catch (e) { }
      return a ? { cur: a.have, target: g.target, frac: a.pct, done: a.done, text: a.have + ' / ' + g.target + ', left ' + a.left + (a.stale ? ', saved' : '') } : { cur: 0, target: g.target, frac: 0, done: false, text: 'Link an account to track this' };
    }
    if (g.type === 'course') { frac = clamp((f.courses || {})[g.ref] || 0, 0, 1); text = Math.round(frac * 100) + '% of the course'; }
    else {
      cur = g.type === 'rating' ? f.rating | 0 : g.type === 'games' ? Math.max(0, (f.played | 0) - (g.start | 0)) : g.type === 'streak' ? f.streak | 0 : (f.skills || {})[g.ref] | 0;
      frac = clamp(cur / g.target, 0, 1); text = cur + ' of ' + g.target;
    }
    return { cur, target: g.target, frac, done: frac >= 1, text };
  };
  H.name = (g, names) => g.type === 'rating' ? (g.site ? 'Reach ' + g.target + ' on ' + SN[g.site] + ' ' + g.perf : 'Reach rating ' + g.target) : g.type === 'games' ? 'Play ' + g.target + ' game' + (g.target === 1 ? '' : 's') : g.type === 'streak' ? 'Keep a ' + g.target + '-day streak' : g.type === 'skill' ? 'Skill ' + ((names || {})[g.ref] || g.ref) + ' to level ' + g.target : 'Finish ' + ((names || {})[g.ref] || g.ref);
  H.sorted = (list, f) => list.map(g => ({ g, pr: H.progress(g, f) })).sort((a, b) => (a.pr.done - b.pr.done) || ((a.g.term === 'long') - (b.g.term === 'long')) || (b.pr.frac - a.pr.frac));   // open first, short term before long, closest first

  root.HomeJourney = H;
  if (typeof module !== 'undefined') module.exports = H;
})(typeof window !== 'undefined' ? window : globalThis);
