// One-try daily puzzle logic (Home): same puzzle for everyone on a date, one try a day, a grid of plain signs, a streak. No DOM, no store: chess-home.js saves the record.
// Record shape: { days: { 'YYYY-MM-DD': { ok, grid } }, n: streak, last: date of the last solve }. grid = '+' (right move) and 'x' (the wrong move that ended the try).
(function (root) {
  const D = {};
  D.pick = (date, n) => { let h = 2166136261; for (let i = 0; i < date.length; i++) { h ^= date.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return n > 0 ? h % n : -1; };   // the same date gives the same index everywhere
  D.puzzle = date => (root.PuzzleSource || (typeof require === 'function' ? require('./puzzle-source.js') : null)).pick({ seed: date, maxMoves: 3, fixed: true });   // fixed bank (built-in list): the same puzzle for everyone on a date, whatever has loaded
  D.empty = () => ({ days: {}, n: 0, last: '' });
  D.locked = (rec, date) => !!(rec && rec.days && rec.days[date]);
  const prev = date => { const t = new Date(date + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() - 1); return t.toISOString().slice(0, 10); };
  D.record = (rec, date, ok, grid) => {   // one try: a second call for the same date changes nothing
    rec = Object.assign(D.empty(), rec); if (D.locked(rec, date)) return rec;
    rec.days = Object.assign({}, rec.days); rec.days[date] = { ok: !!ok, grid };
    if (ok) { rec.n = rec.last === prev(date) ? rec.n + 1 : 1; rec.last = date; } else rec.n = 0;
    Object.keys(rec.days).sort().slice(0, -60).forEach(k => delete rec.days[k]);
    return rec;
  };
  D.streak = (rec, today) => (rec && (rec.last === today || rec.last === prev(today))) ? rec.n : 0;
  D.share = (date, ok, grid, n) => 'Fianchetto Daily ' + date + ' ' + (ok ? 'solved' : 'missed') + '\n' + grid.split('').join(' ') + (n ? '\nStreak ' + n : '');
  root.DailyOnce = D;
  if (typeof module !== 'undefined') module.exports = D;
})(typeof window !== 'undefined' ? window : globalThis);
