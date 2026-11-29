// Puzzle score helpers shared by Smart puzzles and Puzzle rush (pure; window.PuzzleScore; self-check tools/puzzle-score-test.js).
// bonus: points for a fast clean solve (full at or under fastMs, linear to 0 at slowMs). avg: mean of times in ms. addScore: high-score list, best first, cut to max.
(function (root) {
  const D = { fastMs: 8000, slowMs: 45000, max: 10, keep: 10 };
  const bonus = (ms, ok, o) => { o = Object.assign({}, D, o); if (!ok || typeof ms !== 'number' || !(ms >= 0)) return 0; return ms <= o.fastMs ? o.max : ms >= o.slowMs ? 0 : Math.round(o.max * (o.slowMs - ms) / (o.slowMs - o.fastMs)); };
  const avg = a => { const t = (a || []).filter(x => typeof x === 'number' && x >= 0); return t.length ? t.reduce((s, x) => s + x, 0) / t.length : null; };
  const secs = ms => ms == null ? '-' : (ms / 1000).toFixed(1) + ' s';
  /* rank = place in the new list (1 = best), 0 = did not make the list; a tie keeps the older entry first */
  const addScore = (list, e, keep) => {
    keep = keep || D.keep; const old = (list || []).filter(x => x && typeof x.score === 'number'), all = old.concat([e]).map((x, i) => ({ x, i })).sort((a, b) => b.x.score - a.x.score || a.i - b.i), out = all.slice(0, keep);
    const at = out.findIndex(o => o.x === e); return { list: out.map(o => o.x), rank: at < 0 ? 0 : at + 1 };
  };
  /* total = solves x per (10) + speed bonus: the Puzzle rush score and what the high-score list keeps */
  const total = (solved, bonus, per) => (+solved > 0 ? solved * (per || 10) : 0) + (+bonus > 0 ? +bonus : 0);
  /* one score for every puzzle-like screen (0-100): accuracy (right of total), x0.8-1.0 by speed (avgMs per puzzle, same limits as bonus), minus 50/total points per hint or retry (5 each in a set of 10). No avgMs = no speed penalty. */
  const rate = r => {
    r = r || {}; const n = +r.total; if (!(n > 0)) return 0;
    const acc = Math.min(1, Math.max(0, (+r.right || 0) / n)), sp = typeof r.avgMs === 'number' ? bonus(r.avgMs, true) / D.max : 1;
    return Math.max(0, Math.min(100, Math.round(100 * acc * (0.8 + 0.2 * sp) - 50 * ((+r.hints || 0) + (+r.retries || 0)) / n)));
  };
  const label = s => s >= 90 ? 'Excellent' : s >= 75 ? 'Great' : s >= 55 ? 'Good' : s >= 35 ? 'Fair' : 'Keep practicing';
  const show = r => { const s = rate(r); return s + ' - ' + label(s); };
  /* a screen's results [{ok, ms, hints}] as the rate()/show() input */
  const tally = l => { l = l || []; return { right: l.filter(x => x.ok).length, total: l.length, avgMs: avg(l.map(x => x.ms)), hints: l.reduce((s, x) => s + (+x.hints || 0), 0) }; };
  const api = { bonus, avg, secs, addScore, total, rate, label, show, tally };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PuzzleScore = api;
})(typeof window !== 'undefined' ? window : globalThis);
