// Pocket Tactics rules + solver: normal chess piece moves on a W x H board (up to 7x7). Pure code, works in the browser (window.PocketRules) and in Node.
// No castling, no en passant, no pawn double step. A pawn promotes on the last rank (pos.promo lists the choices, default Q R B N). Checkmate and stalemate as usual.
// Pieces: 1 pawn, 2 knight, 3 bishop, 4 rook, 5 queen, 6 king; white > 0, black < 0. Square index = row * w + col, row 0 is the top (the highest rank).
// A position: { w, h, b: [ints], s: 1 | -1 (side to move), promo?: [pieces] }. A move: { f, t, p (promotion piece or 0), c (captured piece or 0) }.
// API: parse(fen), fen(pos), legal(pos), make(pos, mv), inCheck(pos, side), status(pos) -> 'mate' | 'stalemate' | null, name(pos, mv), sqName(pos, i), mirror(pos),
//   rootScores(pos, spec, maxNodes) -> [{ mv, score }] | null (budget spent), isMate(score), judge(pos, spec, opt) -> puzzle info | null, reply(pos, spec, left), accepts(pos, spec, mv, left),
//   generate(spec, rnd, opt) -> { fen, spec, first: mv } | null, puzzle(spec, rnd, opt) -> { fen, spec, first, stored } (generate or the stored fallback), rng(seed), job(msg) (the Web Worker's work).  spec = { mode: 'mate' | 'material', n }.
(function (root) {
  const VAL = [0, 1, 3, 3, 5, 9, 0], MATE = 10000, MATE_T = MATE - 200, BUDGET = { budget: 1 };
  let spent = 0;                                             // nodes searched so far (generate() reads it to stop)
  const KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
  const DG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], OR = [[1, 0], [-1, 0], [0, 1], [0, -1]], KG = DG.concat(OR);
  const PROMO = [5, 4, 3, 2], LET = ' pnbrqk';

  /* ----- notation: rows top to bottom, '/' between rows, digits for empty squares, then ' w' or ' b'. "k4/5/5/5/K3Q w" ----- */
  const parse = f => {
    const [rows, side] = f.trim().split(/\s+/), rs = rows.split('/'), b = [];
    rs.forEach(r => { for (const ch of r) { if (/\d/.test(ch)) for (let i = 0; i < +ch; i++) b.push(0); else b.push((ch === ch.toUpperCase() ? 1 : -1) * LET.indexOf(ch.toLowerCase())); } });
    const w = b.length / rs.length; if (!Number.isInteger(w) || w < 2 || w > 8) throw new Error('bad board: ' + f);
    return { w, h: rs.length, b, s: side === 'b' ? -1 : 1 };
  };
  const fen = pos => {
    let o = [];
    for (let r = 0; r < pos.h; r++) { let s = '', e = 0; for (let c = 0; c < pos.w; c++) { const p = pos.b[r * pos.w + c]; if (!p) { e++; continue; } if (e) s += e; e = 0; const ch = LET[Math.abs(p)]; s += p > 0 ? ch.toUpperCase() : ch; } o.push(s + (e || '')); }
    return o.join('/') + (pos.s > 0 ? ' w' : ' b');
  };
  const sqName = (pos, i) => 'abcdefgh'[i % pos.w] + (pos.h - Math.floor(i / pos.w));
  const name = (pos, m) => { const p = Math.abs(pos.b[m.f]); return (p === 1 ? '' : LET[p].toUpperCase()) + sqName(pos, m.f) + (m.c ? 'x' : '-') + sqName(pos, m.t) + (m.p ? '=' + LET[m.p].toUpperCase() : ''); };

  /* ----- moves ----- */
  const pseudo = (pos, caps) => {
    const { w, h, b, s } = pos, out = [], promo = pos.promo || PROMO;
    const add = (f, t, c, pr) => out.push({ f, t, p: pr || 0, c: c || 0 });
    for (let i = 0; i < w * h; i++) {
      const p = b[i]; if (!p || Math.sign(p) !== s) continue;
      const r = (i / w) | 0, c = i % w, k = Math.abs(p);
      if (k === 1) {
        const nr = r - s, last = nr === 0 || nr === h - 1;
        if (nr < 0 || nr >= h) continue;
        const push = (t, cap) => last ? promo.forEach(q => add(i, t, cap, q)) : add(i, t, cap);
        if (!caps && !b[nr * w + c]) push(nr * w + c, 0);
        for (const dc of [-1, 1]) { const nc = c + dc; if (nc >= 0 && nc < w) { const q = b[nr * w + nc]; if (q && Math.sign(q) === -s) push(nr * w + nc, Math.abs(q)); } }
      } else if (k === 2 || k === 6) {
        for (const [dr, dc] of k === 2 ? KN : KG) {
          const nr = r + dr, nc = c + dc; if (nr < 0 || nr >= h || nc < 0 || nc >= w) continue;
          const q = b[nr * w + nc]; if (Math.sign(q) === s) continue; if (!q && caps) continue; add(i, nr * w + nc, Math.abs(q));
        }
      } else {
        for (const [dr, dc] of k === 3 ? DG : k === 4 ? OR : KG) {
          let nr = r + dr, nc = c + dc;
          while (nr >= 0 && nr < h && nc >= 0 && nc < w) {
            const q = b[nr * w + nc]; if (Math.sign(q) === s) break;
            if (q || !caps) add(i, nr * w + nc, Math.abs(q)); if (q) break; nr += dr; nc += dc;
          }
        }
      }
    }
    return out;
  };
  /* is square sq attacked by side `by` */
  const attacked = (pos, sq, by) => {
    const { w, h, b } = pos, r = (sq / w) | 0, c = sq % w, at = (rr, cc) => rr >= 0 && rr < h && cc >= 0 && cc < w ? b[rr * w + cc] : 0;
    for (const [dr, dc] of KN) if (at(r + dr, c + dc) === by * 2) return true;
    for (const [dr, dc] of KG) if (at(r + dr, c + dc) === by * 6) return true;
    for (const dc of [-1, 1]) if (at(r + by, c + dc) === by) return true;           // a white pawn sits one row below the square it attacks (row + 1)
    for (const [dr, dc] of KG) {
      const diag = dr && dc; let rr = r + dr, cc = c + dc;
      while (rr >= 0 && rr < h && cc >= 0 && cc < w) { const q = b[rr * w + cc]; if (q) { if (q === by * 5 || q === by * (diag ? 3 : 4)) return true; break; } rr += dr; cc += dc; }
    }
    return false;
  };
  const inCheck = (pos, side) => { const k = pos.b.indexOf(6 * side); return k >= 0 && attacked(pos, k, -side); };
  const make = (pos, m) => {
    const b = pos.b.slice(); b[m.t] = m.p ? m.p * pos.s : b[m.f]; b[m.f] = 0;
    return { w: pos.w, h: pos.h, b, s: -pos.s, promo: pos.promo };
  };
  const legal = (pos, caps) => pseudo(pos, caps).filter(m => !inCheck(make(pos, m), pos.s));
  const status = pos => legal(pos).length ? null : inCheck(pos, pos.s) ? 'mate' : 'stalemate';
  const mirror = pos => { const b = []; for (let r = pos.h - 1; r >= 0; r--) for (let c = 0; c < pos.w; c++) b.push(-pos.b[r * pos.w + c]); return { w: pos.w, h: pos.h, b, s: -pos.s, promo: pos.promo }; };
  const material = pos => { let t = 0; for (const p of pos.b) if (p) t += Math.sign(p) * VAL[Math.abs(p)]; return t * pos.s; };

  /* ----- search: negamax with alpha-beta. Score is from the side to move; a mate is MATE - ply. Mode 'mate' has no leaf value; mode 'material' ends in a short capture search. ----- */
  const order = ms => ms.sort((a, z) => (z.c * 10 + z.p) - (a.c * 10 + a.p));
  const qs = (pos, alpha, beta, ctx, qd) => {
    if (++ctx.nodes > ctx.max) throw BUDGET;
    const st = material(pos); if (qd <= 0 || st >= beta) return st;
    if (st > alpha) alpha = st;
    for (const m of order(legal(pos, true))) { const v = -qs(make(pos, m), -beta, -alpha, ctx, qd - 1); if (v >= beta) return v; if (v > alpha) alpha = v; }
    return alpha;
  };
  const nega = (pos, d, alpha, beta, ctx, ply) => {
    if (++ctx.nodes > ctx.max) throw BUDGET;
    if (d <= 0) {
      if (inCheck(pos, pos.s) && !legal(pos).length) return -(MATE - ply);
      return ctx.mode === 'mate' ? 0 : qs(pos, alpha, beta, ctx, ctx.qd);
    }
    const ms = legal(pos); if (!ms.length) return inCheck(pos, pos.s) ? -(MATE - ply) : 0;
    let best = -Infinity;
    for (const m of order(ms)) { const v = -nega(make(pos, m), d - 1, -beta, -alpha, ctx, ply + 1); if (v > best) best = v; if (v > alpha) alpha = v; if (alpha >= beta) break; }
    return best;
  };
  const isMate = v => v >= MATE_T;
  /* score of every legal first move for spec { mode, n } (n = moves by the side to move). null when maxNodes is spent. */
  const rootScores = (pos, spec, maxNodes, qd) => {
    const ctx = { nodes: 0, max: maxNodes || 1e6, mode: spec.mode, qd: qd == null ? 4 : qd }, d = 2 * spec.n - 1, out = [];
    try {
      for (const m of legal(pos)) {
        // mate mode only asks "is it a mate", so the window starts just under a mate score and prunes hard
        const v = spec.mode === 'mate' ? -nega(make(pos, m), d - 1, -(MATE + 1), -(MATE_T - 1), ctx, 1) : -nega(make(pos, m), d - 1, -Infinity, Infinity, ctx, 1);
        out.push({ mv: m, score: v });
      }
    } catch (e) { if (e === BUDGET) return null; throw e; } finally { spent += ctx.nodes; }
    return out;
  };

  /* ----- is this a good puzzle? Mate in N: exactly one mating first move and no quicker mate. Win material: the best first move wins at least winGain and beats the next by uniqueMargin. ----- */
  const judge = (pos, spec, o) => {
    o = o || {}; const max = o.maxNodes || 2e5;
    if (status(pos) || inCheck(pos, -pos.s)) return null;   // finished, or the side that just moved is in check
    if (spec.mode === 'mate') {
      if (spec.n > 1) { const q = rootScores(pos, { mode: 'mate', n: spec.n - 1 }, max); if (!q || q.some(x => isMate(x.score))) return null; }
      const r = rootScores(pos, spec, max); if (!r) return null;
      const win = r.filter(x => isMate(x.score)); return win.length === 1 ? { first: win[0].mv, value: win[0].score } : null;
    }
    const r = rootScores(pos, spec, max); if (!r || r.length < 2) return null;
    r.sort((a, z) => z.score - a.score);
    const gain = r[0].score - material(pos);
    if (isMate(r[0].score) || gain < (o.winGain || 2) || r[0].score - r[1].score < (o.uniqueMargin || 2)) return null;
    if (spec.n > 1 && (r[0].mv.c || r[0].mv.p)) return null;     // a longer puzzle should start quietly, not with a plain capture
    return { first: r[0].mv, value: r[0].score, gain };
  };
  /* after the solver's own move, the opponent's best defence. left = moves still to be played by the solver. */
  const reply = (pos, spec, left) => {
    const ms = legal(pos); if (!ms.length) return null;
    if (spec.mode === 'material') { let best = null, bv = -Infinity; for (const m of ms) { const v = -nega(make(pos, m), 2 * left - 1, -Infinity, Infinity, { nodes: 0, max: 1e7, mode: 'material', qd: 4 }, 1); if (v > bv) { bv = v; best = m; } } return best; }
    let best = ms[0], bd = -1;                                       // mate mode: the reply that makes the mate take longest
    for (const m of ms) {
      const np = make(pos, m); let k = 1;
      while (k <= left && !rootScores(np, { mode: 'mate', n: k }, 1e7).some(x => isMate(x.score))) k++;
      if (k > bd) { bd = k; best = m; }
    }
    return best;
  };
  /* does mv keep the win? left = moves the solver may still use, including this one */
  const accepts = (pos, spec, mv, left) => {
    const r = rootScores(pos, { mode: spec.mode, n: left }, 1e7); if (!r) return false;
    const me = r.find(x => x.mv.f === mv.f && x.mv.t === mv.t && x.mv.p === mv.p); if (!me) return false;
    return spec.mode === 'mate' ? isMate(me.score) : me.score >= Math.max.apply(null, r.map(x => x.score));
  };

  /* ----- generation: a random sparse position, kept only if judge() accepts it. Deterministic for a given rnd and node limits (no clock). ----- */
  const WATT = [5, 4, 4, 3, 2, 2, 1], WDEF = [4, 3, 2, 1, 1];
  const generate = (spec, rnd, o) => {
    o = o || {}; const { w, h } = spec, tries = o.tries || 300, total = o.totalNodes || 1e9, from = spent, per = o.maxNodes || 40000, rn = n => Math.floor(rnd() * n), pk = a => a[rn(a.length)];
    const promo = o.promo || [5, 2];
    for (let t = 0; t < tries && spent - from < total; t++) {
      const b = new Array(w * h).fill(0), free = () => { for (let k = 0; k < 40; k++) { const i = rn(w * h); if (!b[i]) return i; } return -1; };
      const wk = rn(w * h); b[wk] = 6;
      let bk; do bk = rn(w * h); while (bk === wk || (Math.abs(((bk / w) | 0) - ((wk / w) | 0)) < 2 && Math.abs(bk % w - wk % w) < 2));
      b[bk] = -6;
      const put = (kind, sign) => { const i = free(); if (i < 0) return; const row = (i / w) | 0; if (kind === 1 && (row === 0 || row === h - 1)) return; b[i] = sign * kind; };
      for (let k = 0; k < spec.att; k++) put(pk(WATT), 1);
      for (let k = 0; k < spec.def; k++) put(pk(WDEF), -1);
      let pos = { w, h, b, s: 1, promo };
      const j = judge(pos, spec, o && { maxNodes: per, winGain: o.winGain, uniqueMargin: o.uniqueMargin });
      if (j) { if (rnd() < 0.5) { pos = mirror(pos); const m = j.first; const mr = i => (h - 1 - ((i / w) | 0)) * w + i % w; return { fen: fen(pos), spec, first: { f: mr(m.f), t: mr(m.t), p: m.p, c: m.c }, tries: t + 1 }; } return { fen: fen(pos), spec, first: j.first, tries: t + 1 }; }
    }
    return null;
  };

  /* checked puzzles (tools/pocket-rules-test.js re-judges them) for when generate() spends its budget: mate in 1, mate in 2, win material in 2 */
  const FALLBACK = {
    mate1: { fen: '3k/QK2/4/4/4 w', spec: { mode: 'mate', n: 1, w: 4, h: 5, att: 1, def: 0 } },
    mate2: { fen: '1R3/1n1R1/5/5/1k1K1 w', spec: { mode: 'mate', n: 2, w: 5, h: 5, att: 2, def: 2 } },
    material2: { fen: 'K3B/4P/4n/5/1qk1B b', spec: { mode: 'material', n: 2, w: 5, h: 5, att: 3, def: 3 } }
  };
  const fallback = (mode, n) => FALLBACK[mode === 'material' ? 'material2' : n > 1 ? 'mate2' : 'mate1'];

  /* One whole puzzle for a level row, as the game needs it. rng(seed) is the same stream as BoardSense.rng, so a Web Worker that gets only the seed builds the same puzzle as the page does. */
  const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const puzzle = (spec, rnd, o) => { const g = generate(spec, rnd, o), out = g || fallback(spec.mode, spec.n), s = g ? spec : out.spec; return { fen: out.fen, spec: { mode: s.mode, n: s.n, w: s.w, h: s.h, att: s.att, def: s.def }, first: out.first, stored: !g }; };
  const job = m => ({ key: m.key, puzzle: puzzle(m.spec, rng(m.seed), m.opt) });          // what the worker does with one message { key, spec, seed, opt }
  /* the board grew: how many files / ranks are new against the board before it (null when nothing grew), and whether square i (0 = top left) is on a new file or rank; the new rank is added at the top, the new file on the right */
  const grow = (a, b) => { if (!a || !b) return null; const files = Math.max(0, b.w - a.w), ranks = Math.max(0, b.h - a.h); return files || ranks ? { files, ranks } : null; };
  const isNew = (a, b, i) => { const g = grow(a, b); return !!g && ((i % b.w) >= a.w || ((i / b.w) | 0) < b.h - a.h); };
  root.PocketRules = { grow, isNew, FALLBACK, fallback, parse, fen, sqName, name, pseudo, legal, make, inCheck, attacked, status, mirror, material, rootScores, isMate, judge, reply, accepts, generate, puzzle, job, rng, VAL, MATE };
  if (typeof WorkerGlobalScope !== 'undefined' && typeof self !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = e => self.postMessage(job(e.data));   // BoardSense Pocket builds the next puzzle here, off the page
  if (typeof module !== 'undefined' && module.exports) module.exports = root.PocketRules;
})(typeof window !== 'undefined' ? window : globalThis);
