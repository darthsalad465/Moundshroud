// Skill ratings (Leif, Nov 10): "if trends is an accurate measure of your skill it should be calculated using rating and play". XP says how much time went in; this says how good you are.
// A skill's rating = the evidence-weighted mean of the ratings that measure it: Board Sense game ratings, the puzzle rating, the game rating (ChessLearn) and online games (the human side's Elo).
// Phase accuracy in analysed games nudges the game-based part of openings / tactics / conversion, the blunder rate nudges defence.
// SkillRatings.all() -> { skill: { r, n, from: [source names] } | null }   null = not measured yet
//   motif(theme, ok, rating) / motifs(): hidden per-motif familiarity (store 'skill-motif'), config.motif; overall() weights: config.weights
//   overall(), weakest(k), rising(days, k), snap() (one snapshot a day in ChessApp.store 'skill-hist'), change(skill, days), startFor(gameId), refresh() (reads the async game library), config
// Hooks into BoardSense.hooks.startRating: a Board Sense game played for the first time starts at its skills' rating when they are measured.
(function (root) {
  const DAY = 864e5, A = () => root.ChessApp, P = () => root.Progression, B = () => root.BoardSense, clock = { now: () => Date.now() };
  const config = {
    minN: 10,                 // evidence a skill needs before it shows a rating (rate x rounds, puzzles or games)
    cap: 30,                  // rounds, puzzles or games counted per source; more adds no weight
    game: { openings: 1, tactics: 0.5, defence: 1, conversion: 1, evaluation: 1, structure: 0.5 },   // what a game rating measures (rate per skill)
    puzzle: { tactics: 1 },   // used when Progression has no 'puzzles' source
    online: ['lichess', 'chesscom'], onlineLast: 50,   // game-library sources whose Elo counts; newest games read
    nudge: { games: 20, perAcc: 8, max: 150, blunderRef: 5, perBlunder: 10, cacheMs: 10000 },   // analysed games read; points per accuracy point off your own phase average; cap either way; blunder % judged against; points per blunder % off it; reuse time
    weights: {},              // overall(): a skill's weight on top of its evidence (default 1 each = the plain evidence weighting)
    // Motif familiarity (Leif Nov 17): hidden per-motif score on the rating scale. Elo-style step against the puzzle's rating, so a hard solve counts more and missing an easy one costs more. tags: puzzle theme -> Chess.BRAIN.motifs id.
    // shortcut: BRAIN motifs 'long' and 'free' have no puzzle theme, so none is kept for them; add a tag when the bank gets one.
    motif: { key: 'skill-motif', start: 800, floor: 100, k: 40, kSettled: 20, settleN: 10, scale: 400, minN: 3,
      tags: { 'Mate in 1': 'mate1', Fork: 'fork', Pin: 'pin', 'Back-rank mate': 'backrank', 'Mate in 2': 'mate2', 'Discovered attack': 'disc', 'Capturing the defender': 'defender', 'Quiet move': 'quiet', 'Hanging piece': 'free', 'Mate in 3': 'long', 'Mate in 4': 'long' } },
    histKey: 'skill-hist', histCap: 400,
    chessStart: 1200,         // the chess-scale rating of a new player who knows the rules (the puzzle and game ratings start about here)
    // Board Sense rating + bsOffset = the chess scale. Rule (not a fit): a new player's Board Sense start (BoardSense core.start, 700) lines up with chessStart, so the offset is chessStart - core.start (500 now) and follows the start if it changes.
    // shortcut: the two scales' slopes are assumed equal (both Glicko-style); refit from saved Board Sense and game ratings once real players have both.
    get bsOffset() { const c = B() && B().config && B().config.core; return config.chessStart - (c && c.start > 0 ? c.start : 700); },
    startUp: 200, startCacheMs: 10000   // a new Board Sense game starts at most this far above core.start (Leif Nov 6: start low); reuse time for startFor
  };
  const dayKey = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const skillIds = () => P() ? P().config.skills.map(k => k.id) : [];
  const skillsOf = id => (P() && P().skillsOf ? P().skillsOf(id) : {});
  const clamp = v => Math.max(-config.nudge.max, Math.min(config.nudge.max, v));
  let lib = null, online = null, nCache = null, nAt = 0, sCache = null, sAt = 0;

  /* phase nudges from the human side of the last analysed games: relative to your own average, so the game rating stays the anchor */
  const nudges = () => {
    const N = config.nudge, AN = root.ChessAna, now = clock.now(); if (nCache && now - nAt < N.cacheMs) return nCache;
    const out = {}; nCache = out; nAt = now; if (!AN) return out;
    // the app's own games (GS has their analysis; library copies drop it) plus analysed imported games, one copy per id
    let gs = []; try { const seen = {}; gs = (AN.GS ? AN.GS.list() : []).concat(lib || []).filter(g => g.human && g.ana && g.ana.rows && !(g.id != null && seen[g.id]) && (seen[g.id] = 1)).slice(0, N.games); } catch (e) { }
    if (!gs.length) return out;
    try { const ph = AN.phaseTrend ? AN.phaseTrend(gs, N.games) : [], m = {}; ['open', 'mid', 'end'].forEach(k => { const v = ph.map(p => p && p[k]).filter(x => x != null); if (v.length) m[k] = v.reduce((s, x) => s + x, 0) / v.length; });
      const ks = Object.keys(m), avg = ks.reduce((s, k) => s + m[k], 0) / (ks.length || 1), map = { open: 'openings', mid: 'tactics', end: 'conversion' };
      if (ks.length > 1) ks.forEach(k => { out[map[k]] = clamp((m[k] - avg) * N.perAcc); }); } catch (e) { }
    let n = 0, b = 0; gs.forEach(g => g.ana.rows.forEach((r, i) => { if (r && !r.unk && i % 2 === (g.human > 0 ? 0 : 1)) { n++; if (r.c === 'blunder') b++; } }));
    if (n) out.defence = clamp((N.blunderRef - 100 * b / n) * N.perBlunder);
    return out;
  };
  /* every rating that measures something: { name, r, n, sk: {skill: rate}, adj (game-based: gets the phase nudges) } */
  // a game whose items carry real puzzle ratings (ratingItem: Smart puzzles, Drift) is rated on the chess scale already; only generated-level games need bsOffset
  const offOf = id => { try { const g = B().list().find(x => x.id === id); return g && g.ratingItem ? 0 : config.bsOffset; } catch (e) { return config.bsOffset; } };
  const inputs = () => {
    const out = [], b = B();
    if (b && b._load) { const d = b._load(), names = {}; try { b.list().forEach(g => { names[g.id] = g.name; }); } catch (e) { }
      Object.keys(d.ratings || {}).forEach(id => { const a = d.ratings[id]; if (a && a.n > 0) out.push({ name: names[id] || (P() && P().config.sourceNames[id]) || id, r: a.r + offOf(id), n: a.n, sk: skillsOf(id) }); }); }
    try { let s = A().store.get('chstudy', null); if (typeof s === 'string') s = JSON.parse(s); const sk = skillsOf('puzzles');
      if (s && s.puz && s.puz.solved > 0) out.push({ name: 'Puzzles', r: s.puz.rating, n: s.puz.solved, sk: Object.keys(sk).length ? sk : config.puzzle }); } catch (e) { }   // shortcut: solved counts wins only, as the puzzle trainer keeps no attempt count
    try { const g = root.ChessLearn && root.ChessLearn.rate(); if (g && g.n > 0) out.push({ name: 'Game rating (est.)', r: g.r, n: g.n, sk: config.game, adj: true }); } catch (e) { }
    if (online) out.push({ name: 'Online games', r: online.r, n: online.n, sk: config.game, adj: true });
    return out;
  };
  const all = () => {
    const ins = inputs(), adj = ins.some(i => i.adj) ? nudges() : {}, acc = {};
    ins.forEach(i => Object.keys(i.sk || {}).forEach(k => { const w = i.sk[k] * Math.min(i.n, config.cap); if (!(w > 0) || !(i.r > 0)) return; const x = acc[k] || (acc[k] = { s: 0, w: 0, from: [] }); x.s += w * (i.r + (i.adj ? adj[k] || 0 : 0)); x.w += w; if (x.from.indexOf(i.name) < 0) x.from.push(i.name); }));
    const out = {}; skillIds().forEach(id => { const x = acc[id]; out[id] = x && x.w >= config.minN ? { r: Math.round(x.s / x.w), n: Math.round(x.w), from: x.from } : null; });
    return out;
  };
  const measured = a => Object.keys(a = a || all()).filter(k => a[k]).map(k => Object.assign({ id: k }, a[k]));
  const overall = a => { const m = measured(a), W = config.weights, wt = x => x.n * (W[x.id] != null ? W[x.id] : 1), w = m.reduce((s, x) => s + wt(x), 0); return w ? Math.round(m.reduce((s, x) => s + x.r * wt(x), 0) / w) : null; };
  const weakest = (k, a) => { a = a || all(); const o = overall(a); return o == null ? [] : measured(a).filter(x => x.r < o).sort((x, y) => x.r - y.r).slice(0, k || 2); };

  /* daily snapshot: one entry per day (the last draw of the day wins), oldest dropped past histCap */
  const hist = () => { const h = A() && A().store ? A().store.get(config.histKey, []) : []; return Array.isArray(h) ? h : []; };
  const snap = a => { a = a || all(); const r = {}; Object.keys(a).forEach(k => { if (a[k]) r[k] = a[k].r; }); const h = hist(), d = dayKey(clock.now());
    if (!Object.keys(r).length && !h.length) return; if (h.length && h[h.length - 1].d === d) h[h.length - 1].r = r; else h.push({ d, r }); A().store.set(config.histKey, h.slice(-config.histCap)); };
  /* the snapshot to compare with: the last on or before (today - days), else the earliest (then since = its day, as the history is shorter than the range) */
  const base = (skill, days) => { const cut = dayKey(clock.now() - days * DAY), h = hist().filter(e => e.r && e.r[skill] != null); if (!h.length) return null;
    const old = h.filter(e => e.d <= cut); return old.length ? { r: old[old.length - 1].r[skill] } : { r: h[0].r[skill], since: h[0].d }; };
  /* rating now minus the base snapshot; null when unmeasured or no history */
  const change = (skill, days, a) => { const cur = (a || all())[skill], b = cur && base(skill, days); return b ? cur.r - b.r : null; };
  const rising = (days, k, a) => { a = a || all(); return measured(a).map(x => { const b = base(x.id, days); return { id: x.id, r: x.r, up: b ? x.r - b.r : null, since: b && b.since }; }).filter(x => x.up > 0).sort((x, y) => y.up - x.up).slice(0, k || 2); };

  /* aptitude: a new Board Sense game's first rating = its skills' ratings weighted by the game's rates, back on the Board Sense scale, capped at core start + startUp */
  const startFor = id => { const sk = skillsOf(id), now = clock.now(); if (!sCache || now - sAt >= config.startCacheMs) { sCache = all(); sAt = now; } const a = sCache; let s = 0, w = 0;
    Object.keys(sk).forEach(k => { if (a[k] && sk[k] > 0) { s += a[k].r * sk[k]; w += sk[k]; } }); if (!w) return null;
    const c = B() && B().config.core, v = s / w - offOf(id); return Math.round(c ? Math.min(c.start + config.startUp, v) : v); };
  /* the game library is async (IndexedDB) and may be missing: read it once, keep what is needed */
  const refresh = () => { const g = A() && A().games; if (!g || !g.all) return Promise.resolve();
    return g.all().then(list => { lib = (list || []).slice().sort((x, y) => (y.ts || 0) - (x.ts || 0)); nAt = 0; sAt = 0;
      const e = lib.filter(x => config.online.indexOf(x.source) >= 0).map(x => x.human > 0 ? +x.whiteElo : x.human < 0 ? +x.blackElo : 0).filter(v => v > 0).slice(0, config.onlineLast);
      online = e.length ? { r: e.reduce((s, v) => s + v, 0) / e.length, n: e.length } : null; }).catch(() => { }); };

  /* Leif Nov 8: both scores (performance = this rating, can fall; effort = XP level, only grows) show by default; each can be turned off */
  // Leif Nov 17: ratings by default; OSRS-style levels only when RPG mode is on (a saved choice wins)
  const show = () => { const s = A() && A().store ? A().store.get('skill-show', null) : null; return { perf: !(s && s.perf === false), effort: s && typeof s.effort === 'boolean' ? s.effort : !P() || !P().rpgOn || P().rpgOn() }; };
  const setShow = (k, on) => { if (k !== 'perf' && k !== 'effort') return; const s = A().store.get('skill-show', null) || {}; s[k] = !!on; A().store.set('skill-show', s); };   // only the touched key is saved: the other keeps following its default

  /* motif familiarity: motif(theme, ok, puzzleRating) -> motif id | null (unmapped theme); motifs() -> [{ id, name, f (null = unseen), n }] */
  const mst = () => { const s = A() && A().store ? A().store.get(config.motif.key, null) : null; return s && typeof s === 'object' ? s : {}; };
  const motif = (theme, ok, rating) => { const M = config.motif, id = M.tags[theme]; if (!id || !A() || !A().store) return null; const s = mst(), x = s[id] || { f: M.start, n: 0 }, pr = rating > 0 ? rating : x.f;
    x.f = Math.max(M.floor, x.f + (x.n < M.settleN ? M.k : M.kSettled) * ((ok ? 1 : 0) - 1 / (1 + Math.pow(10, (pr - x.f) / M.scale)))); x.n++; s[id] = x; A().store.set(M.key, s); return id; };
  const motifs = () => { const s = mst(), t = config.motif.tags; return Object.keys(t).map(name => { const x = s[t[name]]; return { id: t[name], name, f: x ? Math.round(x.f) : null, n: x ? x.n : 0 }; }); };
  try { const a = A(); if (a && a.bus && !a.bus.__skm) { a.bus.__skm = true; a.bus.on('bs:roundEnd', e => { const k = e && e.knobs; if (k && k.theme && !k.curveball) motif(k.theme, !!e.correct, k.rating); }); } } catch (e) { }   // Smart puzzles and Board Sense tactic rounds; the Puzzles trainer calls motif() itself

  if (B() && B().hooks && B().hooks.startRating) B().hooks.startRating.push(startFor);
  /* linked Lichess / chess.com ratings, to show beside the app's own (never mixed into them): [{ site, name, perf, r, n }]; [] with no account */
  const linked = () => { try { return root.Accounts ? root.Accounts.rows() : []; } catch (e) { return []; } };
  root.SkillRatings = { config, show, setShow, all, overall, weakest, rising, snap, change, startFor, refresh, linked, motif, motifs, _clock: clock };
})(typeof window !== 'undefined' ? window : globalThis);
