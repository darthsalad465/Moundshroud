// Chess Wars engine: chess on any board from 6x6 to 32x32 with any armies. Used by chess-wars.js (the Chess > Wars tab) and by tests/chess-wars-test.js.
// Rules (shown in the tab too):
//   - Pieces move as in chess. A pawn steps 1 forward (2 on its first move), captures 1 diagonally forward. No castling, no en passant.
//   - A pawn that reaches the far edge becomes a queen.
//   - Kings are captured, not checkmated: a side that started with kings loses when its last king is taken.
//     A side with no kings loses when its whole army is gone. Either way, an army reduced to zero pieces loses.
//   - A side with no move on its turn draws (stalemate). Only kings left on both sides is a draw.
//     A long quiet spell (no capture, no pawn move) of max(100, squares) half-moves is a draw.
// Board: squares 0..w*h-1, row 0 at the top. White (+1) starts at the bottom and its pawns move up; Black (-1) starts at the top.
// Pieces: P1 N2 B3 R4 Q5 K6, positive for White, negative for Black (the same numbering as chess-engine.js and ChessSet.html).
// Moves are integers: from + to * 1024, plus PROMO when a pawn becomes a queen.
(function (root) {
  const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6, MAXW = 32, MINW = 6, PROMO = 1 << 20;
  const NAMES = { 1: 'pawn', 2: 'knight', 3: 'bishop', 4: 'rook', 5: 'queen', 6: 'king' };
  const VAL = [0, 100, 300, 320, 500, 900, 0];
  const KD = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
  const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]], ALL = DIAG.concat(ORTH);
  const WIN = 1e6;

  /* board size from a total number of squares: the most square-like w x h with w >= h whose area is closest, within 6..32 a side */
  function dims(total) {
    total = Math.max(MINW * MINW, Math.min(MAXW * MAXW, Math.round(+total) || 64));
    let best = null;
    for (let h = MINW; h <= MAXW; h++) for (let w = h; w <= Math.min(MAXW, h + 4); w++) {
      const d = Math.abs(w * h - total) * 10 + (w - h);
      if (!best || d < best.d) best = { w, h, d };
    }
    return { w: best.w, h: best.h, n: best.w * best.h };
  }
  /* the rows a side may set up on: its own half less one row, so at least two empty rows separate the armies */
  const zoneDepth = h => Math.max(2, Math.floor(h / 2) - 1);
  function zone(w, h, side) {
    const d = zoneDepth(h), out = [];
    for (let y = 0; y < h; y++) if (side > 0 ? y >= h - d : y < d) for (let x = 0; x < w; x++) out.push(y * w + x);
    return out;
  }
  const armySize = a => [1, 2, 3, 4, 5, 6].reduce((s, t) => s + (+a[t] || 0), 0);
  const CLASSIC = { 1: 8, 2: 2, 3: 2, 4: 2, 5: 1, 6: 1 };

  /* a game: { w, h, sq: Int8Array, moved: Uint8Array, side, quiet, ply, royal: {1,-1}, hist: [moves] } */
  function create(w, h) {
    return { w, h, sq: new Int8Array(w * h), moved: new Uint8Array(w * h), side: 1, quiet: 0, ply: 0, royal: { 1: false, '-1': false }, hist: [], over: null };
  }
  function count(g, side) { let n = 0, k = 0; for (let i = 0; i < g.sq.length; i++) { const p = g.sq[i]; if (p && (p > 0) === (side > 0)) { n++; if (Math.abs(p) === K) k++; } } return { n, k }; }
  /* call once both formations are placed: fixes who has kings (royal) for the whole game */
  function begin(g) { g.royal = { 1: count(g, 1).k > 0, '-1': count(g, -1).k > 0 }; g.side = 1; g.quiet = 0; g.ply = 0; g.hist = []; g.over = null; return g; }

  /* automatic formation for one side. 'lines': kings in the back centre with queens, bishops, knights and rooks spreading outward,
     pawns in the rows just in front of them. 'random': anywhere in the zone. Pieces that do not fit are left out. */
  const BACK = [K, Q, B, N, R];
  function autoPlace(g, side, army, style) {
    const w = g.w, h = g.h, d = zoneDepth(h);
    zone(w, h, side).forEach(i => { g.sq[i] = 0; g.moved[i] = 0; });
    const cx = (w - 1) / 2, cols = [...Array(w).keys()].sort((a, b) => Math.abs(a - cx) - Math.abs(b - cx) || a - b);
    const rows = []; for (let r = 0; r < d; r++) rows.push(side > 0 ? h - 1 - r : r);   /* back row first */
    const cellsOf = ys => { const o = []; ys.forEach(y => cols.forEach(x => o.push(y * w + x))); return o; };
    if (style === 'random') {
      const list = []; [P, N, B, R, Q, K].forEach(t => { for (let i = 0; i < (+army[t] || 0); i++) list.push(t); });
      const cells = cellsOf(rows); for (let i = cells.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [cells[i], cells[j]] = [cells[j], cells[i]]; }
      list.forEach((t, k) => { if (k < cells.length) g.sq[cells[k]] = t * side; });
      return g;
    }
    const big = []; BACK.forEach(t => { for (let i = 0; i < (+army[t] || 0); i++) big.push(t); });
    const used = Math.min(d, Math.ceil(big.length / w));
    const backCells = cellsOf(rows); big.forEach((t, k) => { if (k < backCells.length) g.sq[backCells[k]] = t * side; });
    const pawnCells = cellsOf(rows.slice(used).concat(rows.slice(0, used).reverse())).filter(i => !g.sq[i]);
    for (let k = 0; k < (+army[P] || 0) && k < pawnCells.length; k++) g.sq[pawnCells[k]] = P * side;
    return g;
  }

  /* ---------- moves ---------- */
  function gen(g, capsOnly) {
    const { w, h, sq } = g, side = g.side, out = [];
    for (let i = 0; i < sq.length; i++) {
      const p = sq[i]; if (!p || (p > 0) !== (side > 0)) continue;
      const t = Math.abs(p), x = i % w, y = (i / w) | 0;
      if (t === P) {
        const dy = side > 0 ? -1 : 1, ny = y + dy; if (ny < 0 || ny >= h) continue;
        const last = side > 0 ? ny === 0 : ny === h - 1, pf = last ? PROMO : 0;
        const f = ny * w + x;
        if (!capsOnly && !sq[f]) { out.push(i + f * 1024 + pf); const ny2 = y + 2 * dy; if (!g.moved[i] && ny2 >= 0 && ny2 < h && !sq[ny2 * w + x]) out.push(i + (ny2 * w + x) * 1024 + ((side > 0 ? ny2 === 0 : ny2 === h - 1) ? PROMO : 0)); }
        else if (capsOnly && last && !sq[f]) out.push(i + f * 1024 + pf);
        for (const dx of [-1, 1]) { const nx = x + dx; if (nx < 0 || nx >= w) continue; const c = ny * w + nx, q = sq[c]; if (q && (q > 0) !== (side > 0)) out.push(i + c * 1024 + pf); }
      } else if (t === N || t === K) {
        const ds = t === N ? KD : ALL;
        for (const [dx, dy] of ds) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue; const c = ny * w + nx, q = sq[c]; if (q ? (q > 0) !== (side > 0) : !capsOnly) out.push(i + c * 1024); }
      } else {
        const ds = t === B ? DIAG : t === R ? ORTH : ALL;
        for (const [dx, dy] of ds) {
          let nx = x + dx, ny = y + dy;
          while (nx >= 0 && ny >= 0 && nx < w && ny < h) { const c = ny * w + nx, q = sq[c]; if (q) { if ((q > 0) !== (side > 0)) out.push(i + c * 1024); break; } if (!capsOnly) out.push(i + c * 1024); nx += dx; ny += dy; }
        }
      }
    }
    return out;
  }
  const from = m => m & 1023, to = m => (m >> 10) & 1023;
  /* make a move; returns an undo record */
  function make(g, m) {
    const f = from(m), t = to(m), p = g.sq[f], c = g.sq[t];
    const u = { m, p, c, mf: g.moved[f], mt: g.moved[t], quiet: g.quiet };
    g.sq[t] = (m & PROMO) ? Q * Math.sign(p) : p; g.sq[f] = 0; g.moved[t] = 1; g.moved[f] = 0;
    g.quiet = (c || Math.abs(p) === P) ? 0 : g.quiet + 1; g.side = -g.side; g.ply++;
    return u;
  }
  function unmake(g, u) {
    const f = from(u.m), t = to(u.m);
    g.sq[f] = u.p; g.sq[t] = u.c; g.moved[f] = u.mf; g.moved[t] = u.mt; g.quiet = u.quiet; g.side = -g.side; g.ply--;
  }
  /* is side's king (any of them) attackable by the other side right now: used for the "king under attack" warning */
  function kingAttacked(g, side) {
    const s = g.side; g.side = -side; const ms = gen(g, true); g.side = s;
    return ms.some(m => g.sq[to(m)] === K * side);
  }

  /* ---------- result ---------- */
  function lost(g, side) { const c = count(g, side); return c.n === 0 || (g.royal[side] && c.k === 0); }
  function quietLimit(g) { return Math.max(100, g.w * g.h); }
  function result(g) {
    if (lost(g, 1)) return { winner: -1, txt: g.royal[1] && count(g, 1).n ? 'White\'s last king was captured' : 'White\'s army is gone' };
    if (lost(g, -1)) return { winner: 1, txt: g.royal['-1'] && count(g, -1).n ? 'Black\'s last king was captured' : 'Black\'s army is gone' };
    const a = count(g, 1), b = count(g, -1);
    if (a.n === a.k && b.n === b.k) return { draw: true, txt: 'only kings are left' };
    if (g.quiet >= quietLimit(g)) return { draw: true, txt: quietLimit(g) / 2 + ' moves each without a capture or pawn move' };
    if (!gen(g).length) return { draw: true, txt: (g.side > 0 ? 'White' : 'Black') + ' has no move' };
    return null;
  }
  function play(g, m) { make(g, m); g.hist.push(m); g.over = result(g); return g.over; }

  /* ---------- evaluation (from the side to move) ---------- */
  function evaluate(g) {
    const { w, h, sq } = g; let s = 0; const cx = (w - 1) / 2, cy = (h - 1) / 2;
    for (let i = 0; i < sq.length; i++) {
      const p = sq[i]; if (!p) continue; const t = Math.abs(p), sd = p > 0 ? 1 : -1, x = i % w, y = (i / w) | 0;
      let v = VAL[t];
      if (t === K) v = g.royal[sd] ? 4000 : 250;
      if (t === P) v += (sd > 0 ? (h - 1 - y) : y) * 60 / h;
      else if (t !== K) v -= (Math.abs(x - cx) + Math.abs(y - cy)) * 24 / (w + h);
      s += v * sd;
    }
    return s * g.side;
  }

  /* ---------- search: alpha-beta with iterative deepening and a time limit ---------- */
  function order(g, ms) {
    const sc = ms.map(m => { const c = g.sq[to(m)]; return (c ? 10 * (Math.abs(c) === K ? 50 : VAL[Math.abs(c)]) - VAL[Math.abs(g.sq[from(m)])] / 10 : 0) + ((m & PROMO) ? 800 : 0); });
    const idx = ms.map((_, i) => i).sort((a, b) => sc[b] - sc[a]);
    return idx.map(i => ms[i]);
  }
  function think(g, opt) {
    opt = opt || {};
    const ms0 = gen(g); if (!ms0.length) return { move: null, depth: 0, nodes: 0 };
    const deadline = Date.now() + (opt.ms || 600), maxDepth = opt.depth || 6, noise = opt.noise || 0;
    let nodes = 0, stop = false;
    const tick = () => { if ((++nodes & 1023) === 0 && Date.now() > deadline) stop = true; return stop; };
    const quies = (alpha, beta, qd) => {
      if (tick()) return 0;
      if (lost(g, g.side)) return -WIN;
      const st = evaluate(g); if (qd <= 0 || st >= beta) return st; if (st > alpha) alpha = st;
      for (const m of order(g, gen(g, true))) {
        const u = make(g, m); const v = lost(g, -g.side) ? WIN : -quies(-beta, -alpha, qd - 1); unmake(g, u);
        if (stop) return 0; if (v >= beta) return v; if (v > alpha) alpha = v;
      }
      return alpha;
    };
    const search = (d, alpha, beta) => {
      if (tick()) return 0;
      if (d <= 0) return quies(alpha, beta, 3);
      const ms = order(g, gen(g)); if (!ms.length) return 0;
      let best = -Infinity;
      for (const m of ms) {
        const u = make(g, m); const v = lost(g, -g.side) ? WIN - g.ply : -search(d - 1, -beta, -alpha); unmake(g, u);
        if (stop) return 0; if (v > best) best = v; if (v > alpha) alpha = v; if (alpha >= beta) break;
      }
      return best;
    };
    let bestMove = order(g, ms0)[0], bestScore = -Infinity, depth = 0, rootMs = order(g, ms0);
    for (let d = 1; d <= maxDepth && !stop; d++) {
      let alpha = -Infinity, cur = null, curScore = -Infinity;
      const scored = [];
      for (const m of rootMs) {
        const u = make(g, m); let v = lost(g, -g.side) ? WIN : -search(d - 1, -Infinity, -alpha); unmake(g, u);
        if (stop) break;
        if (noise) v += (Math.random() - 0.5) * noise;
        scored.push([m, v]); if (v > curScore) { curScore = v; cur = m; } if (v > alpha) alpha = v;
      }
      if (stop && d > 1) break;
      if (cur !== null) { bestMove = cur; bestScore = curScore; depth = d; }
      rootMs = scored.sort((a, b) => b[1] - a[1]).map(x => x[0]).concat(rootMs.filter(m => !scored.some(s => s[0] === m)));
      if (bestScore >= WIN - 1000) break;
    }
    return { move: bestMove, score: bestScore, depth, nodes };
  }

  /* ---------- saving ---------- */
  const save = g => ({ w: g.w, h: g.h, sq: Array.from(g.sq), moved: Array.from(g.moved), side: g.side, quiet: g.quiet, ply: g.ply, royal: g.royal, hist: g.hist.slice(-400), over: g.over });
  function load(o) { const g = create(o.w, o.h); g.sq.set(o.sq); g.moved.set(o.moved || []); g.side = o.side; g.quiet = o.quiet || 0; g.ply = o.ply || 0; g.royal = o.royal || { 1: false, '-1': false }; g.hist = o.hist || []; g.over = o.over || null; return g; }

  /* ---------- campaign: ten battles, growing armies and boards ---------- */
  const A = (p, n, b, r, q, k) => ({ 1: p, 2: n, 3: b, 4: r, 5: q, 6: k });
  const CAMPAIGN = [
    { id: 'skirmish', name: 'Border skirmish', n: 64, you: A(6, 1, 1, 1, 0, 1), foe: A(6, 1, 1, 1, 0, 1), ai: 'easy', story: 'A small patrol on a normal 8x8 board. Learn the setup: pawns in front, king safe behind.' },
    { id: 'outnumbered', name: 'Outnumbered', n: 64, you: A(5, 2, 1, 1, 1, 1), foe: A(8, 2, 2, 2, 0, 1), ai: 'easy', story: 'They bring more pieces; you bring a queen. Strike their king before the numbers tell.' },
    { id: 'cavalry', name: 'Cavalry charge', n: 100, you: A(4, 6, 0, 1, 0, 1), foe: A(10, 1, 1, 2, 1, 1), ai: 'normal', story: 'Ten by ten. Six knights against a wall of pawns.' },
    { id: 'kingless', name: 'The headless horde', n: 100, you: A(8, 2, 2, 2, 1, 1), foe: A(12, 3, 3, 2, 0, 0), ai: 'normal', story: 'The enemy has no king, so you must destroy every piece. Keep your own king safe.' },
    { id: 'siege', name: 'Siege of the twelve', n: 144, you: A(10, 2, 2, 4, 1, 1), foe: A(12, 2, 2, 2, 2, 1), ai: 'normal', story: 'Twelve by twelve. Rooks break walls; use the open files.' },
    { id: 'bishops', name: 'Council of bishops', n: 144, you: A(8, 1, 6, 1, 1, 1), foe: A(10, 3, 1, 3, 1, 1), ai: 'normal', story: 'Six bishops across both colours. Long diagonals win on big boards.' },
    { id: 'twokings', name: 'Two crowns', n: 196, you: A(12, 3, 3, 3, 1, 2), foe: A(14, 3, 3, 3, 1, 1), ai: 'normal', story: 'You have two kings. You only lose when both are captured.' },
    { id: 'queens', name: 'Queens of war', n: 256, you: A(12, 2, 2, 2, 4, 1), foe: A(16, 4, 4, 4, 2, 1), ai: 'hard', story: 'Sixteen by sixteen. Four queens against a bigger army.' },
    { id: 'grand', name: 'Grand army', n: 400, you: A(20, 5, 5, 5, 2, 1), foe: A(20, 5, 5, 5, 2, 1), ai: 'hard', story: 'Twenty by twenty, sixty pieces a side. An even fight.' },
    { id: 'final', name: 'The last war', n: 576, you: A(24, 6, 6, 6, 3, 2), foe: A(30, 8, 8, 8, 4, 1), ai: 'hard', story: 'Twenty-four by twenty-four. Their army is far bigger. You have two kings.' },
  ];
  const AI = { easy: { ms: 250, depth: 1, noise: 120 }, normal: { ms: 600, depth: 3, noise: 15 }, hard: { ms: 1500, depth: 6, noise: 0 } };

  const API = { P, N, B, R, Q, K, PROMO, NAMES, VAL, MINW, MAXW, CLASSIC, CAMPAIGN, AI, dims, zone, zoneDepth, armySize, create, begin, autoPlace, gen, make, unmake, play, result, lost, count, kingAttacked, evaluate, think, save, load, from, to, quietLimit };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (root) root.ChessWars = API;
  /* run as a Web Worker (chess-wars.js starts one so the board stays responsive): { id, game, opt } in, { id, move, depth, nodes } out */
  if (typeof window === 'undefined' && typeof importScripts === 'function' && typeof self !== 'undefined') {
    self.onmessage = e => { const d = e.data || {}; let r = { move: null }; try { r = think(load(d.game), d.opt); } catch (x) { r = { move: null, error: String(x) }; } self.postMessage(Object.assign({ id: d.id }, r)); };
  }
})(typeof window !== 'undefined' ? window : null);
