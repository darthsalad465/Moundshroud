// Classic progression mode: P1 profile meters (Recognition, Image, Flexibility) and P2 per-game ranks (Pawn III .. King I). Works in Node (tools/classic-test.js). Load after progression.js.
// Meters and ranks always record; meters only show when the Classic mode is on. Ranks show on the hub tiles in every mode.
//   Progression.classic = { config, need(L), levelOf(xp) -> { level, into, need, frac }, xp(id), level(id), overall(), roundEnd(e) -> { meter: xp }, metersHtml(),
//     division(rating) 0..14, rankName(d), badge(d) svg, rank(gameId) -> { d, below }, tileHtml(gameId) }
//   events on ChessApp.bus: 'bs:rankUp' { gameId, before, after, name } (U1 celebrates it). Store 'prog-classic' = { xp:{meter:n}, rank:{gameId:{ d, below }} }
(function (root) {
  const P = root.Progression, BS = root.BoardSense, A = () => root.ChessApp; if (!P) return;
  const C = P.config.classic = Object.assign({
    meters: [{ id: 'recognition', name: 'Recognition' }, { id: 'image', name: 'Image' }, { id: 'flexibility', name: 'Flexibility' }],
    base: 20, curveMult: 100, curvePow: 1.3,                     // round XP = base x (0.5 + difficulty) x score; XP to next level = curveMult x level^curvePow
    free: 0.5,                                                   // free play from the Palace Map (knobs.free)
    modeSystems: { 'tactic:drift': ['flexibility'], 'tactic:curveball': ['flexibility'] },   // game:mode rows override the game's systems
    tiers: ['Pawn', 'Bishop', 'Rook', 'Queen', 'King'], divs: ['III', 'II', 'I'],
    bounds: [0, 1050, 1100, 1150, 1200, 1250, 1350, 1450, 1550, 1650, 1750, 1850, 2000, 2150, 2300],   // lowest rating of each division, Pawn III first
    dropAfter: 5                                                 // rounds below the bound before a division is lost
  }, P.config.classic || {});
  const GLYPH = ['♟', '♝', '♜', '♛', '♚'];
  const mem = {}; let S = null;
  const state = () => { if (!S) { try { S = A().store.get('prog-classic', null); } catch (e) { S = mem.s; } S = S || {}; S.xp = S.xp || {}; S.rank = S.rank || {}; } return S; };
  const save = () => { try { A().store.set('prog-classic', S); } catch (e) { mem.s = S; } };
  const emit = (n, d) => { try { A().bus.emit(n, d); } catch (e) { } };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ----- P1 meters ----- */
  const need = L => C.curveMult * Math.pow(L, C.curvePow);
  const levelOf = x => { let L = 1; while (x >= need(L)) { x -= need(L); L++; } return { level: L, into: x, need: need(L), frac: x / need(L) }; };
  const xp = id => state().xp[id] || 0, level = id => levelOf(xp(id)).level;
  const overall = () => Math.floor(C.meters.reduce((s, m) => s + level(m.id), 0) / C.meters.length);
  const roundEnd = e => {
    if (!e || !e.gameId) return {}; const k = e.knobs || {}, sys = C.modeSystems[e.gameId + ':' + k.mode] || (BS ? BS.systemsOf(e.gameId) : []), score = Math.max(0, Math.min(1, +e.score || 0)), out = {};
    let d = 0.5; try { const g = BS.list().find(x => x.id === e.gameId); if (g && !g.ownLadder && !g.ownPick) d = BS.getDifficultyScore(e.gameId); } catch (x) { }   // same difficulty as P9
    const g = C.base * (0.5 + d) * score * (k.free ? C.free : 1); if (!(g > 0)) return out;
    sys.filter(id => C.meters.some(m => m.id === id)).forEach(id => { state().xp[id] = xp(id) + g; out[id] = g; });
    save(); return out;
  };
  const metersHtml = () => '<div class="card" style="padding:8px 12px"><b>Board Sense level ' + overall() + '</b>' + C.meters.map(m => { const l = levelOf(xp(m.id)); return '<div class="small" style="margin-top:6px">' + esc(m.name) + ' <b>' + l.level + '</b> <span class="mute">' + Math.floor(l.into) + ' / ' + Math.round(l.need) + ' XP</span><div class="pgb"><i style="width:' + Math.round(l.frac * 100) + '%"></i></div></div>'; }).join('') + '</div>';

  /* ----- P2 ranks ----- */
  const division = r => { let d = 0; C.bounds.forEach((b, i) => { if (r >= b) d = i; }); return d; };
  const rankName = d => C.tiers[Math.floor(d / 3)] + ' ' + C.divs[d % 3];
  const badge = d => '<svg width="22" height="22" viewBox="0 0 22 22" style="vertical-align:middle" aria-label="' + rankName(d) + '"><text x="11" y="15" font-size="15" text-anchor="middle" fill="currentColor">' + GLYPH[Math.floor(d / 3)] + '</text>' +
    [0, 1, 2].slice(0, d % 3 + 1).map(i => '<circle cx="' + (11 + (i - d % 3 / 2) * 5) + '" cy="20" r="1.6" fill="gold"/>').join('') + '</svg>';
  const rank = id => state().rank[id] || { d: division(BS ? BS.rating(id) : 0), below: 0 };
  const onRating = e => {
    if (!e || !e.gameId) return; const s = state(), r = s.rank[e.gameId] || (s.rank[e.gameId] = { d: division(e.before), below: 0 }), t = division(e.after), before = r.d;
    if (t >= r.d) { r.below = 0; r.d = t; } else if (++r.below >= C.dropAfter) { r.d--; r.below = 0; }
    save(); if (r.d > before) emit('bs:rankUp', { gameId: e.gameId, before, after: r.d, name: rankName(r.d) });
  };
  const tileHtml = id => {
    const r = rank(id), lo = C.bounds[r.d], hi = C.bounds[r.d + 1], rt = BS ? BS.rating(id) : lo, f = hi ? Math.max(0, Math.min(1, (rt - lo) / (hi - lo))) : 1;
    return badge(r.d) + ' ' + rankName(r.d) + (hi ? ' <span style="display:inline-block;width:40px;height:5px;border-radius:3px;background:rgba(128,128,128,.3);vertical-align:middle" title="' + rt + ' / ' + hi + '"><span style="display:block;height:100%;width:' + Math.round(f * 100) + '%;background:gold;border-radius:3px"></span></span>' : '');
  };

  const m = P.config.modes.find(x => x.id === 'classic'); if (m) m.ready = true;
  try { const b = A().bus; if (b && !b.__classic) { b.__classic = true; b.on('bs:roundEnd', roundEnd); b.on('bs:ratingChanged', onRating); } } catch (e) { }
  P.classic = { config: C, need, levelOf, xp, level, overall, roundEnd, metersHtml, division, rankName, badge, rank, tileHtml, _state: state };
})(typeof window !== 'undefined' ? window : globalThis);
