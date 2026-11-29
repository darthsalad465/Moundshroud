// PuzzleSource: one way to get a puzzle. pick({rating, theme, seed, maxMoves, range}) -> {fen, line, rating, themes, id, ...the bank entry}.
// Bank = the shipped Lichess subset (web/data/puzzles.json, loaded when a server is there), else window.CHESS_PUZZLES. No DOM needed.
(function (root) {
  const S = { loaded: null };
  S.setBank = b => { S.loaded = Array.isArray(b) && b.length ? b : null; };
  S.bank = () => S.loaded || root.CHESS_PUZZLES || [];
  const hash = s => { s = String(s); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; };
  const shape = p => Object.assign({}, p, { fen: p.f, line: p.v, rating: p.r, themes: [p.t].concat(p.g || []).filter(Boolean), id: p.id || p.f });
  const clean = p => !root.PzFilter || root.PzFilter.clean(p.f);
  // opts.skip: Set of ids to leave out. A rating window that finds nothing widens (x2, up to 4 times), then any rating, instead of returning nothing.
  S.pick = (o = {}) => {
    const bank = (o.fixed ? root.CHESS_PUZZLES || [] : S.bank()).filter(clean), th = o.theme ? String(o.theme).toLowerCase() : '';
    const base = bank.filter(p => (!th || [p.t].concat(p.g || []).some(t => String(t).toLowerCase().includes(th))) && (!o.maxMoves || p.k <= o.maxMoves) && !(o.skip && o.skip.has(p.id || p.f)));
    let range = o.range || 150, pool = base;
    if (o.rating) for (let i = 0; i < 5; i++, range *= 2) { pool = base.filter(p => p.r != null && Math.abs(p.r - o.rating) <= range); if (pool.length) break; }
    if (o.rating && !pool.length) pool = base;   // still nothing: any rating
    if (!pool.length) return null;
    const i = o.seed == null ? Math.floor(Math.random() * pool.length) : hash(o.seed) % pool.length;
    return shape(pool[i]);
  };
  // A run (Puzzle Rush): no puzzle comes twice until the pool is used up, then the list restarts.
  S.run = (o = {}) => { let seen = new Set(); return { pick: (more = {}) => { const a = Object.assign({}, o, more, { skip: seen }); let p = S.pick(a); if (!p) { seen = new Set(); a.skip = seen; p = S.pick(a); } if (p) seen.add(p.id); return p; } }; };
  root.PuzzleSource = S;
  if (typeof module !== 'undefined') module.exports = S;
  if (typeof fetch === 'function' && typeof document !== 'undefined') try { fetch('/web/data/puzzles.json').then(r => r.ok ? r.json() : null).then(j => j && S.setBank(j.puzzles)).catch(() => { }); } catch (e) { }
})(typeof window !== 'undefined' ? window : globalThis);
