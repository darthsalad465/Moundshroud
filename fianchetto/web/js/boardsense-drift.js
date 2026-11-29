// Board Sense: Pattern Drift (job 5), a mode on Spaced Tactics. A puzzle you solved right twice comes back as a variant (mirrored, colours swapped, or shifted), unlabelled.
// The transforms are pure and also load without Board Sense (tools/scan-filters/drift.js uses them). Self-check: tools/drift-test.js.
(function () {
  const root = typeof window !== 'undefined' ? window : globalThis, BS = root.BoardSense;
  const DEF = {
    minSolved: 2,                                               // right solves of a puzzle before it can drift
    minVariant: 5,                                              // variant rounds a theme needs before its transfer ratio shows
    maxShift: 2,                                                // most files / ranks a shift may move
    margin: 150,                                                // scan: the shifted move must beat the second line by this many centipawns (or mate vs no mate)
    mateCp: 29000,                                              // scan: a score from this up counts as mate (the app engine scores mate as a huge cp)
    scanDepth: 12, scanMs: 400                                  // scan: engine depth and time per position
  };
  if (BS && BS.addConfig) {
    BS.addConfig('tactic', { modes: { drift: { rate: 0.2, weights: { mirror: 1, colour: 1, shift: 1 } } } });   // share of fresh picks that drift; how often each kind is chosen
    BS.addConfig('drift', DEF);
  }
  const cfg = () => (BS && BS.config && BS.config.drift) || DEF;

  /* ----- squares, fens, moves ----- */
  const nm = (f, r) => String.fromCharCode(97 + f) + r;
  const mapUci = (u, fn) => { const a = fn(u.charCodeAt(0) - 97, +u[1]), b = fn(u.charCodeAt(2) - 97, +u[3]); return a && b ? nm(a[0], a[1]) + nm(b[0], b[1]) + u.slice(4) : null; };
  const parse = f => { const a = f.split(' '), g = a[0].split('/').map(row => { const r = []; for (const ch of row) { if (ch >= '0' && ch <= '9') for (let i = 0; i < +ch; i++) r.push(''); else r.push(ch); } return r; }); return { a, g }; };
  const unparse = g => g.map(r => { let s = '', n = 0; for (const c of r) { if (!c) n++; else { if (n) { s += n; n = 0; } s += c; } } return s + (n || ''); }).join('/');
  const swapCase = c => c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase();
  const epMap = (e, fn) => { if (!e || e === '-') return '-'; const q = fn(e.charCodeAt(0) - 97, +e[1]); return q ? nm(q[0], q[1]) : '-'; };
  const sanOf = (fen, u) => { const C = root.Chess; if (!C) return null; try { const pos = new C.Pos().setFen(fen), m = pos.fromUci(u); return m ? pos.san(m) : null; } catch (e) { return null; } };
  const build = (p, f, s, v) => { const q = Object.assign({}, p, { f, s, v }), x = sanOf(f, v[0]); if (x) q.x = x; return q; };
  /* play the first moves and the whole line with the app's rules: { ok, castle, ep } */
  const walk = (fen, s, v) => {
    const C = root.Chess, out = { ok: true, castle: false, ep: false }; if (!C) return out;
    try {
      const pos = new C.Pos().setFen(fen), see = m => { const fl = m >> 15; if (fl & 2) out.castle = true; if (fl & 1) out.ep = true; };
      for (const u of s) { const m = pos.fromUci(u); if (!m) { out.ok = false; return out; } see(m); }
      for (const u of v) { const m = pos.fromUci(u); if (!m) { out.ok = false; return out; } see(m); pos.make(m); }
    } catch (e) { out.ok = false; }
    return out;
  };
  const moves = (p, fn) => { const s = p.s.map(u => mapUci(u, fn)), v = p.v.map(u => mapUci(u, fn)); return s.includes(null) || v.includes(null) ? null : { s, v }; };

  /* ----- the three transforms (a puzzle is { f, s, v, ... }: f = position with the player to move, s = first moves that count, v = the whole line) ----- */
  const mf = (f, r) => [7 - f, r];
  const mirror = p => {
    const w = walk(p.f, p.s, p.v); if (!w.ok || w.castle) return null;
    const { a, g } = parse(p.f), m = moves(p, mf); if (!m) return null;
    a[0] = unparse(g.map(r => r.slice().reverse())); a[2] = '-'; a[3] = epMap(a[3], mf);
    return build(p, a.join(' '), m.s, m.v);
  };
  const cf = (f, r) => [f, 9 - r];
  const colourSwap = p => {
    const { a, g } = parse(p.f), m = moves(p, cf); if (!m) return null;
    a[0] = unparse(g.slice().reverse().map(r => r.map(c => c ? swapCase(c) : c))); a[1] = a[1] === 'w' ? 'b' : 'w';
    a[2] = a[2] === '-' ? '-' : a[2].split('').map(swapCase).sort((x, y) => 'KQkq'.indexOf(x) - 'KQkq'.indexOf(y)).join(''); a[3] = epMap(a[3], cf);
    return build(p, a.join(' '), m.s, m.v);
  };
  const shift = (p, dx, dy) => {
    const lim = cfg().maxShift; if ((!dx && !dy) || Math.abs(dx) > lim || Math.abs(dy) > lim) return null;
    const { a, g } = parse(p.f); if (a[3] !== '-') return null;                       // en passant square in the position
    const w = walk(p.f, p.s, p.v); if (!w.ok || w.castle || w.ep) return null;         // castling or en passant in the line
    const n = Array.from({ length: 8 }, () => Array(8).fill(''));
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const pc = g[r][c]; if (!pc) continue; const nr = r - dy, nc = c + dx;
      if (nr < 0 || nr > 7 || nc < 0 || nc > 7) return null;                           // a piece leaves the board
      if ((pc === 'P' || pc === 'p') && (nr === 0 || nr === 7)) return null;           // a pawn on rank 1 or 8
      n[nr][nc] = pc;
    }
    a[0] = unparse(n); a[2] = '-';
    const m = moves(p, (f, r) => [f + dx, r + dy]); if (!m) return null;
    const C = root.Chess;
    if (C) { const pos = new C.Pos().setFen(a.join(' ')); if (pos.inCheck(-pos.side)) return null; if (!walk(a.join(' '), m.s, m.v).ok) return null; }   // the side not to move must not be in check; the line must still play
    return build(p, a.join(' '), m.s, m.v);
  };

  /* ----- scan helper (tools/scan-filters/drift.js): is the first move clearly best? returns the margin or null ----- */
  const clearMargin = (r, mv, margin) => {
    if (!r || r.best !== mv || !r.lines || r.lines.length < 2) return null;
    const mate = l => l.mate != null ? l.mate > 0 : l.cp != null && l.cp >= cfg().mateCp, cp = l => l.mate != null ? (l.mate > 0 ? 30000 : -30000) : l.cp;
    const a = r.lines[0], b = r.lines[1], ma = mate(a), mb = mate(b);
    if (ma && mb) return null; if (ma) return 1e6;
    const d = cp(a) - cp(b); return d >= (margin == null ? cfg().margin : margin) ? d : null;
  };

  /* ----- transfer ratio per theme: variant success / original success ----- */
  const avg = a => a.reduce((s, r) => s + (r.ok ? 1 : 0), 0) / a.length;
  const transfer = (rounds, theme) => {
    const rs = (rounds || BS.rounds('tactic')).filter(r => r.knobs && r.knobs.theme === theme), vs = rs.filter(r => r.knobs.mode === 'drift'), os = rs.filter(r => !r.knobs.mode);
    if (vs.length < cfg().minVariant || !os.length) return null;
    const o = avg(os); return o > 0 ? avg(vs) / o : null;
  };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const drawPanel = (el, ts, rounds) => {
    const rs = rounds || (BS ? BS.rounds('tactic') : []), themes = Array.from(new Set(rs.filter(r => r.knobs && r.knobs.mode === 'drift' && r.knobs.theme).map(r => r.knobs.theme))).sort();
    if (!themes.length) { el.innerHTML = '<div class="small mute"><b>Pattern drift</b>: no variant rounds yet. Puzzles you solve right twice come back mirrored, with colours swapped or shifted.</div>'; return; }
    el.innerHTML = '<div class="small"><b>Pattern drift</b> <span class="mute">(variant success / original success; a dash under ' + cfg().minVariant + ' variant rounds)</span><table class="small" style="margin-top:4px;border-collapse:collapse">' +
      themes.map(t => { const n = rs.filter(r => r.knobs && r.knobs.mode === 'drift' && r.knobs.theme === t).length, x = transfer(rs, t); return '<tr><td style="padding:0 10px 0 0">' + esc(t) + '</td><td style="padding:0 10px 0 0" class="mute">' + n + ' variant' + (n === 1 ? '' : 's') + '</td><td><b>' + (x == null ? '—' : x.toFixed(2)) + '</b></td></tr>'; }).join('') + '</table></div>';
  };

  const drift = { mirror, colourSwap, shift, transfer, drawPanel, clearMargin, defaults: DEF };
  if (BS) BS.drift = drift; root.BSDrift = drift;
  if (!BS || !BS.tacticModes) return;

  /* ----- right solves per puzzle (the round log does not name the puzzle, so they are counted when each round ends and saved) ----- */
  const KEY = 'bs-drift'; let memTally = null, shifts = {};
  const store = () => { try { return root.ChessApp && root.ChessApp.store ? root.ChessApp.store : null; } catch (e) { return null; } };
  const load = () => { const s = store(); let d = s ? s.get(KEY, null) : memTally; if (!d || typeof d !== 'object' || !d.solved) d = { solved: {}, filled: false }; return d; };
  const save = d => { const s = store(); if (s) s.set(KEY, d); else memTally = d; };
  const tacticGame = () => BS.list().find(g => g.id === 'tactic');
  const idOf = item => { try { const g = tacticGame(), r = g && g.ratingItem && item && item.idx != null && item.idx >= 0 ? g.ratingItem({ item }) : null; return r ? String(r.id) : null; } catch (e) { return null; } };
  const note = (id, right) => { if (id == null || !right) return; const d = load(); d.solved[id] = (d.solved[id] || 0) + 1; save(d); };
  const noteRound = e => {
    if (!e || e.gameId !== 'tactic' || !e.correct || (e.knobs && e.knobs.mode)) return;
    const x = BS._load().srs[e.itemId], id = x && x.item ? idOf(x.item) : null; if (id) note(id, true);
  };
  /* once: count the right solves already in the log, as far as the repeat queue still knows which puzzle each was */
  const backfill = () => {
    const d = load(); if (d.filled) return d;
    const rs = BS.rounds('tactic').filter(r => r.ok && !(r.knobs && r.knobs.mode)), srs = BS._load().srs; let hit = 0;
    rs.forEach(r => { const x = srs[r.item], id = x && x.item ? idOf(x.item) : null; if (id) { d.solved[id] = (d.solved[id] || 0) + 1; hit++; } });
    if (hit || !rs.length) { d.filled = true; save(d); }
    return d;
  };
  const solved = id => (backfill().solved[id] || 0);
  Object.assign(drift, { note, noteRound, solved });
  try { const bus = root.ChessApp && root.ChessApp.bus; if (bus && bus.on) bus.on('bs:roundEnd', noteRound); else if (root.addEventListener) root.addEventListener('load', () => { try { root.ChessApp.bus.on('bs:roundEnd', noteRound); } catch (e) { } }); } catch (e) { }

  /* ----- precomputed shifts (web/data/drift.json, made by tools/scan-filters/drift.js); the mode works without the file ----- */
  const setShifts = j => { shifts = {}; if (j && Array.isArray(j.items)) j.items.forEach(x => { if (x && x.base != null && x.fen && Array.isArray(x.moves) && x.moves.length) (shifts[x.base] = shifts[x.base] || []).push(x); }); };
  drift.setShifts = setShifts;
  try { if (typeof fetch === 'function') fetch('/web/data/drift.json').then(r => r.ok ? r.json() : null).then(setShifts).catch(() => { }); } catch (e) { }
  const fromShift = (p, x) => { const w = walk(x.fen, [x.moves[0]], x.moves); return w.ok && !w.castle && !w.ep ? build(p, x.fen, [x.moves[0]], x.moves.slice()) : null; };

  /* ----- the mode ----- */
  BS.tacticModes.register({
    id: 'drift',
    eligible: (ts, p) => !!(p && p.id != null && solved(p.id) >= cfg().minSolved),
    swap(p, rnd) {
      const w = (BS.config.tactic.modes.drift || {}).weights || {}, c = [];
      if (w.mirror > 0) { const q = mirror(p); if (q) c.push([w.mirror, q]); }
      if (w.colour > 0) { const q = colourSwap(p); if (q) c.push([w.colour, q]); }
      if (w.shift > 0) { const l = (shifts[p.id] || []).map(x => fromShift(p, x)).filter(Boolean); if (l.length) c.push([w.shift, l[Math.floor(rnd() * l.length) % l.length]]); }
      const tot = c.reduce((s, x) => s + x[0], 0); if (!tot) return null;
      let r = rnd() * tot; for (const x of c) { if (r < x[0]) return x[1]; r -= x[0]; }
      return c[c.length - 1][1];
    }
  });
  BS.tacticModes.addPanel('drift', (el, ts) => drawPanel(el, ts));
})();
