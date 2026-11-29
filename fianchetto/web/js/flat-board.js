// Flat-board reader: reads a screenshot of a board drawn by a chess site or app (two flat square colours, no frame lines, drawn pieces).
// No AI, no network, no dependencies. Works in the browser and in node (tools/flat-board-test.js).
//   FlatBoard.setLibrary(json)        the outlines of the app's own open piece sets (web/models/flat-lib.json); built by tools/flat-board-bench/build-lib.js
//   FlatBoard.setClassifier(model)    optional: a decoded PieceClf model (the book scanner's piece classifier) used as the second, independent naming
//   FlatBoard.read({ data, width, height }, opt) -> never throws. One of
//     { ok: false, why }       not a flat board (the reason in plain words)
//     { ok: true, squares[64], board, flipped, orientation, flatness, grid, unsure[], notes[], hl[], arrows[], ms }
//        squares: signed kind per square, a8 first, White at the bottom (+ White, - Black; 1..6 = P N B R Q K). The picture is turned round when it shows Black at the bottom (flipped).
//        board: the FEN board part. grid: { x0, y0, px, py } in the picture's own pixels.
//        unsure: [{ sq (0..63 a8 first), name ('a1'..'h8'), cause (plain words), alt ('P'..'K', the other candidate) }]: squares a person must check. A square not in unsure is sure.
//        flatness: { low, median }: how flat the squares are (a screenshot: low 0.75+, median 0.9+; a print or photo that happens to fit the pattern: lower).
//        orientation: { flipped, sure, why }. When sure is false the reader could not tell which side is at the bottom (a back rank that has moved and too few pawns): ask.
// How a piece is named: same-looking sprites form a group and get one name. Two namings are made on their own: the outline against the library of the app's open piece sets, and the book
// scanner's classifier (it names the sprites of a set it has never seen better than outline matching does: measured in tools/flat-board-test.js). The chess rules (one king, at most 8 pawns,
// promotion counts, no pawn on rank 1 or 8) and style-free evidence (the unmoved back rank, pawns are the narrowest sprite, a White and a Black piece of one kind look alike) check them.
// A group is sure only when the namings agree, the runner-up is clearly worse and the style-free checks hold; otherwise its squares are reported with the cause and the other candidate.
// A board drawn with a set the library has (every group matches one set closely) is named by that exact match. Nothing is guessed silently.
(function (root) {
  const G = 24, KN = 'PNBRQK';
  const T = { same: 0.86, marginA: 0.06, marginB: 0.8, areaMin: 0.045, colGap: 60, near: 0.80 };   // cut-offs (chosen on the tuned boards, see tools/flat-board-test.js)
  let LIB = null, CLF = null;
  const cd = (r, g, b, c) => Math.max(Math.abs(r - c[0]), Math.abs(g - c[1]), Math.abs(b - c[2]));
  const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
  const sqName = i => 'abcdefgh'[i & 7] + (8 - (i >> 3));

  /* ---------- the library ---------- */
  const unnib = (s, n) => { const b = typeof Buffer !== 'undefined' ? Buffer.from(s, 'base64') : Uint8Array.from(atob(s), c => c.charCodeAt(0)), o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = ((i & 1 ? b[i >> 1] & 15 : b[i >> 1] >> 4)) / 15; return o; };
  function setLibrary(j, skip) {   // skip: sets left out (the test uses it to try a set the library has never seen)
    LIB = null; if (!j || j.v !== 1 || !j.e || j.g !== G) return false;
    LIB = j.e.filter(e => !skip || skip.indexOf(e.s) < 0).map(e => ({ set: e.s, kind: e.k, N: unnib(e.n, G * G), h: e.h })); return true;
  }
  function setClassifier(m) { CLF = m && m.h ? m : null; }

  /* ---------- the picture ---------- */
  function prep(img) {
    let w = img.width | 0, h = img.height | 0; const d = img.data;
    if (!d || !(w >= 16) || !(h >= 16) || w * h > 36e6 || d.length < w * h * 4) return null;   // too small, not a picture, or too big for a phone (scale it down first)
    const f = Math.max(1, Math.floor(Math.max(w, h) / 1100 + 0.5)), W = Math.floor(w / f), H = Math.floor(h / f), rgb = new Uint8Array(W * H * 3);   // very big pictures are averaged down first (speed, memory)
    if (f === 1) for (let i = 0, o = 0, q = 0; i < w * h; i++, q += 4, o += 3) { const a = d[q + 3]; if (a === 255) { rgb[o] = d[q]; rgb[o + 1] = d[q + 1]; rgb[o + 2] = d[q + 2]; } else { rgb[o] = (d[q] * a + 255 * (255 - a)) / 255; rgb[o + 1] = (d[q + 1] * a + 255 * (255 - a)) / 255; rgb[o + 2] = (d[q + 2] * a + 255 * (255 - a)) / 255; } }
    else for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let r = 0, g = 0, b = 0; for (let dy = 0; dy < f; dy++) for (let dx = 0; dx < f; dx++) { const q = ((y * f + dy) * w + x * f + dx) * 4, a = d[q + 3] / 255; r += d[q] * a + 255 * (1 - a); g += d[q + 1] * a + 255 * (1 - a); b += d[q + 2] * a + 255 * (1 - a); } const o = (y * W + x) * 3, n = f * f; rgb[o] = r / n; rgb[o + 1] = g / n; rgb[o + 2] = b / n; }
    return { w: W, h: H, rgb, f, cnt: new Uint16Array(32768), sr: new Uint32Array(32768), sg: new Uint32Array(32768), sb: new Uint32Array(32768) };
  }
  /* the main flat colours: 5-bit bins, the biggest bins joined when their mean colours are close */
  function mainColours(P, step) {
    const { w, h, rgb } = P, n = new Uint32Array(32768), sr = new Float64Array(32768), sg = new Float64Array(32768), sb = new Float64Array(32768); let tot = 0;
    for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) { const o = (y * w + x) * 3, k = ((rgb[o] >> 3) << 10) | ((rgb[o + 1] >> 3) << 5) | (rgb[o + 2] >> 3); n[k]++; sr[k] += rgb[o]; sg[k] += rgb[o + 1]; sb[k] += rgb[o + 2]; tot++; }
    const top = []; for (let k = 0; k < 32768; k++) if (n[k] > tot * 0.004) top.push(k); top.sort((a, b) => n[b] - n[a]);
    const cl = [];
    for (const k of top.slice(0, 40)) { const c = [sr[k] / n[k], sg[k] / n[k], sb[k] / n[k]], hit = cl.find(q => cd(c[0], c[1], c[2], q.c) <= 14);
      if (hit) { const t = hit.n + n[k]; hit.c = hit.c.map((v, i) => (v * hit.n + c[i] * n[k]) / t); hit.n = t; } else cl.push({ c, n: n[k] }); }
    return cl.map(q => ({ c: q.c, share: q.n / tot })).filter(q => q.share >= 0.03).sort((a, b) => b.share - a.share).slice(0, 5);
  }
  /* the grid from the colour pattern: where colour A meets colour B is an inner grid line; a board gives 7 evenly spaced lines each way */
  function gridOf(P, A, B) {
    const { w, h, rgb } = P, tol = Math.max(6, Math.min(22, cd(A[0], A[1], A[2], B) / 3)), L = new Uint8Array(w * h);
    for (let i = 0, o = 0; i < w * h; i++, o += 3) { const r = rgb[o], g = rgb[o + 1], b = rgb[o + 2]; L[i] = cd(r, g, b, A) <= tol ? 1 : cd(r, g, b, B) <= tol ? 2 : 0; }
    const cT = new Float32Array(w + 2), rT = new Float32Array(h + 2), ys = h > 400 ? 2 : 1, xs = w > 400 ? 2 : 1;
    /* a line is where one colour meets the other; a blurred edge (a scaled picture) leaves up to three pixels of neither colour between them */
    for (let y = 0; y < h; y += ys) { let prev = 0, px = -9; for (let x = 0; x < w; x++) { const l = L[y * w + x]; if (!l) continue; if (prev && l !== prev && x - px <= 4) { const m = (px + 1 + x) / 2, f = Math.floor(m), fr = m - f; cT[f] += 1 - fr; cT[f + 1] += fr; } prev = l; px = x; } }
    for (let x = 0; x < w; x += xs) { let prev = 0, py = -9; for (let y = 0; y < h; y++) { const l = L[y * w + x]; if (!l) continue; if (prev && l !== prev && y - py <= 4) { const m = (py + 1 + y) / 2, f = Math.floor(m), fr = m - f; rT[f] += 1 - fr; rT[f + 1] += fr; } prev = l; py = y; } }
    const fit = T0 => { let M = 0; for (let i = 0; i < T0.length; i++) M = Math.max(M, T0[i]); if (M < 8) return null; const pk = [];
      for (let i = 0; i < T0.length; i++) { if (T0[i] < 0.3 * M) continue; let j = i, s = 0, sx = 0; while (j < T0.length && T0[j] >= 0.12 * M) { s += T0[j]; sx += T0[j] * j; j++; } pk.push({ x: sx / s, s }); i = j; }
      if (pk.length > 7) { const w7 = pk.map(q => q.s).sort((a, b) => b - a)[6]; pk.splice(0, pk.length, ...pk.filter(q => q.s >= 0.6 * w7)); }   // a few weak extra lines (a letter, the edge of a piece) are not grid lines
      if (pk.length !== 7) return null; const d = []; for (let k = 1; k < 7; k++) d.push(pk[k].x - pk[k - 1].x); const p0 = d.slice().sort((a, b) => a - b)[3]; if (p0 < 12 || d.some(v => Math.abs(v - p0) > Math.max(1.5, 0.03 * p0))) return null;
      let sk = 0, sx = 0, skk = 0, skx = 0; pk.forEach((q, k) => { const kk = k + 1; sk += kk; sx += q.x; skk += kk * kk; skx += kk * q.x; }); const p = (7 * skx - sk * sx) / (7 * skk - sk * sk), a = (sx - p * sk) / 7; return { a, p }; };
    const fx = fit(cT), fy = fit(rT); if (!fx || !fy || Math.abs(fx.p - fy.p) > 0.04 * fx.p) return null;
    return { x0: fx.a, y0: fy.a, px: fx.p, py: fy.p };
  }
  /* one square: its own background (the commonest colour of its border ring, so a highlight does not matter) */
  function squareOf(P, g, r, c) {
    const { w, h, rgb, cnt, sr, sg, sb } = P, xa = Math.round(g.x0 + c * g.px), xb = Math.round(g.x0 + (c + 1) * g.px), ya = Math.round(g.y0 + r * g.py), yb = Math.round(g.y0 + (r + 1) * g.py), W = xb - xa, H = yb - ya;
    const inside = Math.max(0, Math.min(w, xb) - Math.max(0, xa)) * Math.max(0, Math.min(h, yb) - Math.max(0, ya)) / Math.max(1, W * H);
    if (inside < 0.6 || W < 8 || H < 8) return { W, H, xa, ya, inside, bg: null };
    const touched = []; let ringN = 0, bestK = -1;
    const band = Math.max(1, Math.round(0.11 * Math.min(W, H)));
    const add = (x, y) => { const X = xa + x, Y = ya + y; if (X < 0 || Y < 0 || X >= w || Y >= h) return; const o = (Y * w + X) * 3, k = ((rgb[o] >> 3) << 10) | ((rgb[o + 1] >> 3) << 5) | (rgb[o + 2] >> 3); if (!cnt[k]) touched.push(k); cnt[k]++; sr[k] += rgb[o]; sg[k] += rgb[o + 1]; sb[k] += rgb[o + 2]; ringN++; };
    for (let y = 1; y < H - 1; y++) { if (y < band || y >= H - band) for (let x = 1; x < W - 1; x++) add(x, y); else { for (let x = 1; x < band; x++) add(x, y); for (let x = W - band; x < W - 1; x++) add(x, y); } }
    for (const k of touched) if (bestK < 0 || cnt[k] > cnt[bestK]) bestK = k;
    let bg = null, n = 0; if (bestK >= 0) { bg = [sr[bestK] / cnt[bestK], sg[bestK] / cnt[bestK], sb[bestK] / cnt[bestK]]; const s = [0, 0, 0];
      for (const k of touched) { if (cd(sr[k] / cnt[k], sg[k] / cnt[k], sb[k] / cnt[k], bg) <= 10) { n += cnt[k]; s[0] += sr[k]; s[1] += sg[k]; s[2] += sb[k]; } } bg = s.map(v => v / n); }
    for (const k of touched) { cnt[k] = 0; sr[k] = 0; sg[k] = 0; sb[k] = 0; }
    return { W, H, xa, ya, inside, bg, ringShare: n / Math.max(1, ringN) };
  }
  /* the piece = everything in the square that is not its background. Coordinate letters (a colour on the line between the two board colours, in a corner) are not part of it. */
  function maskOf(P, sq, other, tolP) {
    const { w, h, rgb } = P, { W, H, xa, ya, bg } = sq, M = new Uint8Array(W * H), A = W * H;
    const seg = other ? [other[0] - bg[0], other[1] - bg[1], other[2] - bg[2]] : null, sl = seg ? seg[0] * seg[0] + seg[1] * seg[1] + seg[2] * seg[2] : 0; let any = 0;
    for (let y = 1; y < H - 1; y++) { const Y = ya + y; if (Y < 0 || Y >= h) continue; for (let x = 1; x < W - 1; x++) { const X = xa + x; if (X < 0 || X >= w) continue; const o = (Y * w + X) * 3, R = rgb[o], Gc = rgb[o + 1], Bc = rgb[o + 2];
      if (Math.abs(R - bg[0]) <= tolP && Math.abs(Gc - bg[1]) <= tolP && Math.abs(Bc - bg[2]) <= tolP) continue;
      const fx = x / W, fy = y / H;
      if (seg && sl > 0 && (fx < 0.36 || fx > 0.64) && (fy < 0.36 || fy > 0.64)) {
        const d0 = R - bg[0], d1 = Gc - bg[1], d2 = Bc - bg[2], t = Math.max(0, Math.min(1.08, (d0 * seg[0] + d1 * seg[1] + d2 * seg[2]) / sl)), e = Math.max(Math.abs(d0 - t * seg[0]), Math.abs(d1 - t * seg[1]), Math.abs(d2 - t * seg[2])); if (e <= 9) continue; }
      M[y * W + x] = 1; any++; } }
    if (!any) return { M, area: 0 };
    /* connected parts: a small part wholly in one corner is a letter or digit in some other colour; a speck is noise */
    const id = new Int32Array(A), parts = [], st = new Int32Array(A); let nid = 0;
    for (let i = 0; i < A; i++) { if (!M[i] || id[i]) continue; nid++; const p = { n: 0, x0: W, x1: 0, y0: H, y1: 0, id: nid }; let sp = 0; st[sp++] = i; id[i] = nid;
      while (sp) { const q = st[--sp], x = q % W, y = (q / W) | 0; p.n++; if (x < p.x0) p.x0 = x; if (x > p.x1) p.x1 = x; if (y < p.y0) p.y0 = y; if (y > p.y1) p.y1 = y;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const j = Y * W + X; if (M[j] && !id[j]) { id[j] = nid; st[sp++] = j; } } }
      parts.push(p); }
    let area = 0;
    for (const p of parts) { const cx = (p.x0 / W < 0.36 && p.x1 / W < 0.4) || (p.x0 / W > 0.6 && p.x1 / W > 0.64), cy = (p.y0 / H < 0.36 && p.y1 / H < 0.4) || (p.y0 / H > 0.6 && p.y1 / H > 0.64);
      if ((cx && cy && p.n < 0.035 * A) || p.n < 0.0015 * A) { for (let i = 0; i < A; i++) if (id[i] === p.id) M[i] = 0; } else area += p.n; }
    return { M, area: area / A };
  }
  /* the piece shape: flood the background in from the square's edge; what it cannot reach (the piece and all it encloses, so a white piece's blank inside counts) is the shape */
  function shapeOf(M, W, H) {
    const out = new Uint8Array(W * H), st = new Int32Array(W * H); let sp = 0;
    const push = i => { if (!out[i] && !M[i]) { out[i] = 1; st[sp++] = i; } };
    for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x); } for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
    while (sp) { const i = st[--sp], x = i % W, y = (i / W) | 0; if (x > 0) push(i - 1); if (x < W - 1) push(i + 1); if (y > 0) push(i - W); if (y < H - 1) push(i + W); }
    return out;   // 1 = background
  }
  /* an overlay (an arrow, a move dot) is one flat see-through colour all over, and not a piece tone */
  function overlayLike(P, sq, M) {
    const { w, rgb } = P, { W, H, xa, ya, bg } = sq, bins = new Map(); let n = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (M[y * W + x]) { const o = ((ya + y) * w + xa + x) * 3, k = ((rgb[o] >> 3) << 10) | ((rgb[o + 1] >> 3) << 5) | (rgb[o + 2] >> 3); let e = bins.get(k); if (!e) bins.set(k, e = [0, 0, 0, 0]); e[0]++; e[1] += rgb[o]; e[2] += rgb[o + 1]; e[3] += rgb[o + 2]; n++; }
    let best = null; bins.forEach(e => { if (!best || e[0] > best[0]) best = e; }); if (!best) return null; const c = [best[1] / best[0], best[2] / best[0], best[3] / best[0]]; let near = 0;
    bins.forEach(e => { if (cd(e[1] / e[0], e[2] / e[0], e[3] / e[0], c) <= 16) near += e[0]; });
    const sat = Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]), closeBg = cd(c[0], c[1], c[2], bg) < 60;
    return { share: near / n, colour: c, flat: near / n >= 0.75 && (sat >= 60 || closeBg), sat, flat9: near / n >= 0.9 };
  }
  /* an arrow or dot is see-through: over a light and a dark square it comes out as two different colours (c = (1-t)*O + t*bg). A flat piece looks the same on both. */
  function overlaysOf(cand) {
    const mark = new Set();
    for (let a = 0; a < cand.length; a++) for (let b = a + 1; b < cand.length; b++) {
      const A = cand[a], B = cand[b]; if (cd(A.bg[0], A.bg[1], A.bg[2], B.bg) < 30) continue;
      const ks = []; for (let k = 0; k < 3; k++) { const db = A.bg[k] - B.bg[k]; if (Math.abs(db) >= 20) ks.push((A.c[k] - B.c[k]) / db); }
      if (!ks.length) continue; const t = ks.reduce((x, y) => x + y, 0) / ks.length; if (t < 0.06 || t > 0.75 || ks.some(v => Math.abs(v - t) > 0.12)) continue;
      const O = [0, 1, 2].map(k => (A.c[k] - t * A.bg[k]) / (1 - t));
      for (const q of cand) { const pred = [0, 1, 2].map(k => (1 - t) * O[k] + t * q.bg[k]); if (cd(q.c[0], q.c[1], q.c[2], pred) <= 14) mark.add(q.i); }
    }
    return mark;
  }
  function touchesEdge(M, W, H) { let n = 0; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { if (!M[y * W + x]) continue; if (x <= 2 || y <= 2 || x >= W - 3 || y >= H - 3) n++; } return n >= 3; }
  /* the piece as numbers */
  function featuresOf(P, sq, M) {
    const { w, rgb } = P, { W, H, xa, ya } = sq, out = shapeOf(M, W, H);
    let x0 = W, x1 = -1, y0 = H, y1 = -1, ns = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!out[y * W + x]) { ns++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) return null;
    const F = new Float32Array(G * G), cnt = new Float32Array(G * G);   // the shape over the whole square (to tell sprites apart)
    for (let y = 0; y < H; y++) { const gy = Math.min(G - 1, (y * G / H) | 0) * G; for (let x = 0; x < W; x++) { const k = gy + Math.min(G - 1, (x * G / W) | 0); cnt[k]++; if (!out[y * W + x]) F[k]++; } }
    for (let k = 0; k < G * G; k++) F[k] = cnt[k] ? F[k] / cnt[k] : 0;
    /* the outline in its own box: scaled to fit (shape kept), centred, standing on the bottom line (to tell the kind) */
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, sc = (G - 2) / Math.max(bw, bh), N = new Float32Array(G * G), nc = new Float32Array(G * G), ox = (G - bw * sc) / 2, oy = G - 1 - bh * sc;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const gx = Math.min(G - 1, Math.max(0, Math.floor(ox + (x - x0 + 0.5) * sc))), gy = Math.min(G - 1, Math.max(0, Math.floor(oy + (y - y0 + 0.5) * sc))); nc[gy * G + gx]++; if (!out[y * W + x]) N[gy * G + gx]++; }
    for (let k = 0; k < G * G; k++) N[k] = nc[k] ? N[k] / nc[k] : 0;
    for (let k = 1; k < G * G; k++) if (!nc[k] && k % G) N[k] = N[k - 1];   // a missing cell takes its left neighbour
    /* colour: the median brightness of the shape's eroded core (past the outline) = the piece's own fill */
    let core = new Uint8Array(W * H), tmp = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) core[i] = out[i] ? 0 : 1; const er = Math.max(2, Math.round(0.07 * Math.min(W, H)));
    for (let k = 0; k < er; k++) { tmp.fill(0); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (core[i] && core[i - 1] && core[i + 1] && core[i - W] && core[i + W]) tmp[i] = 1; } const t = core; core = tmp; tmp = t; }
    const hist = new Uint32Array(256); let nc2 = 0, nbg = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (core[y * W + x]) { const o = ((ya + y) * w + xa + x) * 3; hist[Math.min(255, lum(rgb[o], rgb[o + 1], rgb[o + 2]) | 0)]++; nc2++; if (!M[y * W + x]) nbg++; }
    let coreMed = null; if (nc2 > 8) { let a = 0; for (let k = 0; k < 256; k++) { a += hist[k]; if (a >= nc2 / 2) { coreMed = k; break; } } if (nbg > 0.6 * nc2) coreMed = 255; }   // a fill the colour of the square is a light, see-through piece (a dark piece has a dark fill)
    let nl = 0, nm = 0; if (coreMed == null) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!out[y * W + x]) { const o = ((ya + y) * w + xa + x) * 3; nm++; if (lum(rgb[o], rgb[o + 1], rgb[o + 2]) > 150) nl++; }
    return { out, F, N, coreMed, light: nm ? nl / nm : 0, area: ns / (W * H), h: bh / H, wd: bw / W, x0, x1, y0, y1, bot: y1 / H };
  }
  const iou = (a, b) => { let i = 0, u = 0; for (let k = 0; k < a.length; k++) { const p = a[k], q = b[k]; if (p < q) { i += p; u += q; } else { i += q; u += p; } } return u ? i / u : 0; };
  const SH = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const iouShift = (a, b) => { let best = iou(a, b); if (best > 0.985) return best; for (const [dx, dy] of SH) { let i = 0, u = 0; for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { const X = x + dx, Y = y + dy, v = a[y * G + x], q = X < 0 || Y < 0 || X >= G || Y >= G ? 0 : b[Y * G + X]; if (v < q) { i += v; u += q; } else { i += q; u += v; } } if (u && i / u > best) best = i / u; } return best; };

  /* features of one square for the book scanner's classifier (the same numbers DiagramScan.cells makes: shape 16x16, the piece's grey 24x24 on paper, solid ink, ...) */
  function clfCell(P, sq, f, M, dark) {
    const { w, rgb } = P, { W, H, xa, ya } = sq, out = f.out, N = 24, S = 16, v = new Float32Array(S * S), cv = new Float32Array(N * N), cn = new Float32Array(N * N), gr = new Float32Array(W * H);
    let n = 0, dk = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = ((ya + y) * w + xa + x) * 3; gr[y * W + x] = lum(rgb[o], rgb[o + 1], rgb[o + 2]) / 255; }
    const E = Math.max(1, Math.round(W * 0.03)), darkAt = (x, y) => x >= 0 && y >= 0 && x < W && y < H && gr[y * W + x] < 0.45;
    const dm = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) dm[i] = gr[i] < 0.45 ? 1 : 0;
    const solidN = R => { const a = new Uint8Array(W * H); let c = 0; for (let y = 0; y < H; y++) { let run = 0; for (let x = 0; x < W; x++) { run = dm[y * W + x] ? run + 1 : 0; if (run > 2 * R) a[y * W + x - R] = 1; } } for (let x = 0; x < W; x++) { let run = 0; for (let y = 0; y < H; y++) { run = a[y * W + x] ? run + 1 : 0; if (run > 2 * R) c++; } } return c; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const ci = Math.min(N - 1, (y * N / H) | 0) * N + Math.min(N - 1, (x * N / W) | 0), i = y * W + x; cn[ci]++; cv[ci] += out[i] ? 1 : gr[i]; if (out[i]) continue; n++; if (gr[i] < 0.4) dk++; v[Math.min(S - 1, (y * S / H) | 0) * S + Math.min(S - 1, (x * S / W) | 0)] += S * S / (W * H); }
    for (let i = 0; i < cv.length; i++) cv[i] = cn[i] ? cv[i] / cn[i] : 1;
    { let mx = 0; for (let i = 0; i < cv.length; i++) mx = Math.max(mx, 1 - cv[i]); if (mx > 0.2) for (let i = 0; i < cv.length; i++) cv[i] = Math.max(0, 1 - (1 - cv[i]) / mx); }
    let so = 0; { const R = E; const a = new Uint8Array(W * H); for (let y = 0; y < H; y++) { let run = 0; for (let x = 0; x < W; x++) { run = dm[y * W + x] ? run + 1 : 0; if (run > 2 * R) a[y * W + x - R] = 1; } } const b = new Uint8Array(W * H); for (let x = 0; x < W; x++) { let run = 0; for (let y = 0; y < H; y++) { run = a[y * W + x] ? run + 1 : 0; if (run > 2 * R) b[(y - R) * W + x] = 1; } } for (let i = 0; i < W * H; i++) if (b[i] && !out[i]) so++; }
    return { v: cv, shape: v, solid: n ? so / n : 0, s2: solidN(Math.max(1, Math.round(W * 0.07))) / (W * H), ink: n ? dk / n : 0, occ: f.area, dark };
  }
  function clfProbs(c) {
    const PC = root.PieceClf; if (!CLF || !PC) return null; const p = PC.predict(CLF, PC.features(c)); return p;
  }

  /* ---------- naming ---------- */
  function sides(groups, gs, ruleOk) {   // every naming of this colour's groups that keeps the rules: { kinds, gk (group index of each kind), pen }
    const res = [], kinds = new Array(gs.length), used = new Array(7).fill(false);
    const rec = q => {
      if (q === gs.length) {
        if (gs.length && !used[6]) return; const cnt = new Array(7).fill(0); gs.forEach((gi, i) => { cnt[kinds[i]] += groups[gi].m.length; });
        const extra = Math.max(0, cnt[2] - 2) + Math.max(0, cnt[3] - 2) + Math.max(0, cnt[4] - 2) + Math.max(0, cnt[5] - 1); if (cnt[1] > 8 || extra > 8 - cnt[1] || cnt[6] !== 1 && gs.length) return;
        const gk = new Array(7).fill(-1); gs.forEach((gi, i) => { gk[kinds[i]] = gi; }); res.push({ kinds: kinds.slice(), gk, gs, pen: -0.08 * extra }); return; }
      const gr = groups[gs[q]];
      for (let k = 1; k <= 6; k++) { if (used[k]) continue; if (k === 6 && gr.m.length !== 1) continue; if (k === 1 && (gr.m.length > 8 || gr.m.some(i => i < 8 || i >= 56))) continue; if (k !== 1 && k !== 6 && gr.m.length > 10) continue;
        used[k] = true; kinds[q] = k; rec(q + 1); used[k] = false; }
    };
    rec(0); return res;
  }
  /* the best joint naming under one scoring (S[g][k]) and, for every group, the best score of any naming that names that group differently */
  function best2(groups, W, B, S, pair) {
    const val = (a, b) => { let v = a.pen + b.pen; a.gs.forEach((gi, i) => { v += S[gi][a.kinds[i]]; }); b.gs.forEach((gi, i) => { v += S[gi][b.kinds[i]]; }); for (let k = 1; k <= 6; k++) if (a.gk[k] >= 0 && b.gk[k] >= 0) v += 0.6 * (pair[a.gk[k]][b.gk[k]] - 0.75); return v; };
    let best = null, bv = -1e9; const vals = [];
    for (const a of W) for (const b of B) { const v = val(a, b); vals.push(v); if (v > bv) { bv = v; best = [a, b]; } }
    const lab = new Array(groups.length).fill(0); best[0].gs.forEach((gi, i) => { lab[gi] = best[0].kinds[i]; }); best[1].gs.forEach((gi, i) => { lab[gi] = best[1].kinds[i]; });
    const alt = new Array(groups.length).fill(-1e9), altLab = new Array(groups.length).fill(0); let q = 0;
    for (const a of W) for (const b of B) { const v = vals[q++]; for (const s of [a, b]) s.gs.forEach((gi, i) => { if (s.kinds[i] !== lab[gi] && v > alt[gi]) { alt[gi] = v; altLab[gi] = s.kinds[i]; } }); }
    return { lab, v: bv, alt, altLab, margin: lab.map((_, gi) => bv - alt[gi]) };
  }

  /* ---------- the reader ---------- */
  function read(img, opt) {
    try { return read0(img, opt || {}); } catch (e) { return { ok: false, why: 'could not read this picture (' + (e && e.message || e) + ')', error: true }; }
  }
  function read0(img, opt) {
    const t0 = Date.now(), notes = [], fail = why => ({ ok: false, why, notes });
    const P = prep(img); if (!P) return fail('not a usable picture');
    const cols = mainColours(P, Math.max(1, Math.round(Math.min(P.w, P.h) / 400))); if (cols.length < 2) return fail('fewer than two flat colours');
    let g = null, A = null, B = null;
    out: for (let i = 0; i < cols.length; i++) for (let j = i + 1; j < cols.length; j++) { if (cd(cols[i].c[0], cols[i].c[1], cols[i].c[2], cols[j].c) < 24) continue; const q = gridOf(P, cols[i].c, cols[j].c); if (q) { g = q; A = cols[i].c; B = cols[j].c; break out; } }
    if (!g) return fail('no 8 x 8 pattern of two flat colours');
    const sqs = []; for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) sqs.push(squareOf(P, g, r, c));
    if (sqs.some(s => !s.bg)) return fail('part of the board is outside the picture');
    const isC = (s, C) => cd(s.bg[0], s.bg[1], s.bg[2], C) <= 16; let even = 0, odd = 0; sqs.forEach((s, i) => { const k = ((i >> 3) + (i & 7)) & 1; if (isC(s, A)) k ? odd++ : even++; else if (isC(s, B)) k ? even++ : odd++; });
    const evenC = even >= odd ? A : B, oddC = even >= odd ? B : A, hl = []; let wrong = 0;
    sqs.forEach((s, i) => { const k = ((i >> 3) + (i & 7)) & 1, want = k ? oddC : evenC, not = k ? evenC : oddC; s.want = want; s.other = not; if (isC(s, want)) return; if (isC(s, not)) wrong++; else { hl.push(i); s.hl = true; } });
    if (wrong > 0 || hl.length > 8) return fail('the two colours do not alternate on ' + (wrong + hl.length) + ' of 64 squares');
    const light = lum(evenC[0], evenC[1], evenC[2]) > lum(oddC[0], oddC[1], oddC[2]) ? evenC : oddC; if (light !== evenC) notes.push('the top-left square is the dark colour: the board is cut or not a normal board');
    const rsh = sqs.map(s => s.ringShare).sort((a, b) => a - b), flatness = { low: +rsh[3].toFixed(2), median: +rsh[32].toFixed(2) };   // how flat the squares are: a screenshot is 0.75 and up on the low side and 0.9+ in the middle; a print or a photo is below
    const f = P.f, grid = { x0: g.x0 * f, y0: g.y0 * f, px: g.px * f, py: g.py * f };
    /* cut the pieces out */
    const unsure = new Map(), why = (i, cause, alt) => { if (!unsure.has(i)) unsure.set(i, { sq: i, name: sqName(i), cause, alt: alt || null }); };
    const occ = [], pieces = new Array(64).fill(0), arrows = [];
    const cand = [];   // squares that are one flat colour all over: a piece drawn flat, or an overlay (arrow, move dot)
    sqs.forEach((s, i) => { const m = maskOf(P, s, s.hl ? null : s.other, opt.tol || 18); s.area = m.area; s.m = m; if (m.area < 0.012) return; const ov = overlayLike(P, s, m.M); if (ov && ov.flat && m.area < 0.6) cand.push({ i, c: ov.colour, bg: s.bg, edge: touchesEdge(m.M, s.W, s.H), area: m.area, sat: ov.sat }); });
    const isOv = overlaysOf(cand);
    cand.forEach(q => { if (!isOv.has(q.i) && (q.edge || (q.sat >= 60 && q.area < 0.15))) { isOv.add(q.i); if (q.area > 0.3) why(q.i, 'a large flat mark across this square: an arrow or a piece'); } });   // a flat mark that reaches the square's edge is an arrow (a piece sits inside the square); so is a small, strongly coloured one (the head of an arrow, a move dot)
    cand.forEach(q => { if (isOv.has(q.i)) arrows.push({ i: q.i, c: q.c }); });
    sqs.forEach((s, i) => { const m = s.m; s.m = null; if (m.area < 0.012 || isOv.has(i)) return;
      /* a piece under an arrow: the arrow colour (learned on the empty squares it crosses) is taken out of the piece before it is looked at; such a square is always reported */
      if (arrows.length) { const { W, H, xa, ya } = s, hits = []; let n = 0;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m.M[y * W + x]) { n++; const o = ((ya + y) * P.w + xa + x) * 3; if (arrows.some(a => { const ab = sqs[a.i].bg, R = P.rgb[o], Gc = P.rgb[o + 1], Bc = P.rgb[o + 2]; if (cd(ab[0], ab[1], ab[2], s.bg) <= 12) return cd(R, Gc, Bc, a.c) <= 16; return [0.2, 0.35, 0.5].some(t => cd(R, Gc, Bc, [a.c[0] + t * (s.bg[0] - ab[0]), a.c[1] + t * (s.bg[1] - ab[1]), a.c[2] + t * (s.bg[2] - ab[2])]) <= 14); })) hits.push(y * W + x); }
        if (hits.length > 0.03 * n) { hits.forEach(k => { m.M[k] = 0; }); s.arrow = hits.length / n; why(i, 'an arrow is drawn over this square'); } }
      const ft = featuresOf(P, s, m.M); if (!ft || ft.area < T.areaMin) { if (m.area > 0.012) notes.push('small mark on ' + sqName(i)); return; }
      s.M = m.M; s.ft = ft; occ.push(i); });
    if (arrows.length) notes.push('an arrow or marks over ' + arrows.length + ' square(s)');
    const arrowSq = occ.filter(i => sqs[i].arrow), live = occ.filter(i => !sqs[i].arrow);   // a piece under an arrow is looked at last, on its own (its colours and outline are spoiled), and is always reported
    if (!live.length && !arrowSq.length) return { ok: true, squares: pieces, board: boardFen(pieces), flipped: false, orientation: { flipped: false, sure: true, why: 'an empty board' }, flatness, grid, unsure: [], notes, hl, groups: 0, arrows: [], ms: Date.now() - t0 };
    /* colour: the lighter fill is White. The two kinds sit apart on one board, so the split is the biggest gap in the fill brightness (not a fixed level: some sets draw Black in gold) */
    const vals = live.map(i => { const ft = sqs[i].ft; return ft.coreMed != null ? ft.coreMed : ft.light * 255; }).sort((a, b) => a - b); if (!vals.length) vals.push(0, 255); let gap = 0, thr = 128, gk = 0;
    for (let k = 1; k < vals.length; k++) if (vals[k] - vals[k - 1] > gap) { gap = vals[k] - vals[k - 1]; thr = (vals[k] + vals[k - 1]) / 2; gk = k; }
    const spread = Math.max(gk ? vals[gk - 1] - vals[0] : 0, gk < vals.length ? vals[vals.length - 1] - vals[gk] : 0), clear = gap >= T.colGap && gap >= 1.5 * spread; if (!clear) thr = 128;
    live.forEach(i => { const ft = sqs[i].ft, v = ft.coreMed != null ? ft.coreMed : ft.light * 255; ft.white = v > thr; if (!clear) why(i, 'the colour of this piece (White or Black) is not clear: the two sides are not clearly lighter and darker'); else if (ft.coreMed == null) why(i, 'the colour of this piece (White or Black) could not be measured'); });
    /* same sprite = same piece: group by outline (and colour). Two kinds that look much alike (a king and a queen drawn as blobs) would join into one group and break the rules: then the groups are cut finer */
    const build = th => { const groups = []; live.forEach(i => { const ft = sqs[i].ft; let best = null, bv = 0; groups.forEach(gr => { if (gr.white !== ft.white) return; const v = iouShift(ft.F, gr.F); if (v > bv) { bv = v; best = gr; } });
      if (best && bv >= th) best.m.push(i); else groups.push({ white: ft.white, F: ft.F, m: [i] }); }); return groups; };
    const valid = gs => [true, false].every(col => { const x = gs.filter(gr => gr.white === col); return !x.length || (x.length <= 6 && sides(gs, x.map(gr => gs.indexOf(gr))).length > 0); });
    let groups = null, last = null;   // strictest first: relax only when there are more than six looks of one colour (the same sprite seen a little differently) or the rules cannot hold
    for (const th of [0.95, 0.92, 0.89, T.same]) { const gs = build(th); last = gs; if (gs.some(gr => gs.filter(q => q.white === gr.white).length > 6)) continue; if (valid(gs)) { groups = gs; break; } if (!groups) groups = gs; }
    if (!groups) groups = last;
    groups.forEach(gr => { const fs = gr.m.map(i => sqs[i].ft); gr.N = fs[0].N; gr.h = fs.reduce((t, x) => t + x.h, 0) / fs.length; gr.wd = fs.reduce((t, x) => t + x.wd, 0) / fs.length; gr.rep = gr.m[0]; });
    const merged = new Set();
    for (const col of [true, false]) { let gs = groups.filter(gr => gr.white === col && !gr.dead); while (gs.length > 6) {   // more than six looks of one colour: the closest two are one piece seen twice
      let bi = 0, bj = 1, bv = -1; for (let i = 0; i < gs.length; i++) for (let j = i + 1; j < gs.length; j++) { const v = iouShift(gs[i].F, gs[j].F); if (v > bv) { bv = v; bi = i; bj = j; } }
      gs[bj].m.forEach(i => merged.add(i)); gs[bi].m.forEach(i => merged.add(i)); gs[bi].m = gs[bi].m.concat(gs[bj].m); gs[bj].dead = true; gs = gs.filter(x => !x.dead); } }
    const gl = groups.filter(gr => !gr.dead), mergedCol = new Set(); gl.forEach(gr => { gr.m.sort((a, b) => a - b); if (gr.m.some(i => merged.has(i))) mergedCol.add(gr.white); });
    gl.forEach(gr => { if (mergedCol.has(gr.white)) gr.m.forEach(i => why(i, 'the same piece is drawn differently on different squares, so the looks had to be joined (every piece of this colour is reported)')); });
    /* two looks of one colour that are almost the same are most likely one sprite seen a little differently (a scaled picture), and one piece has one name: report both */
    for (let a = 0; a < gl.length; a++) for (let b = a + 1; b < gl.length; b++) if (gl[a].white === gl[b].white && iouShift(gl[a].F, gl[b].F) >= T.near) { gl[a].near = gl[b].near = true; }
    gl.forEach(gr => { if (gr.near) gr.m.forEach(i => why(i, 'two looks of this colour are almost the same, so they may be one piece seen a little differently')); });
    const nameRes = nameGroups(P, sqs, gl, notes, opt); const lab = nameRes.lab;
    gl.forEach((gr, gi) => gr.m.forEach(i => { pieces[i] = lab[gi] ? (gr.white ? 1 : -1) * lab[gi] : 0; const u = nameRes.unsure[gi]; if (u || !lab[gi]) why(i, u ? u.cause : 'no naming of the pieces keeps the chess rules', u ? u.alt : null); }));
    arrowSq.forEach(i => { const ft = sqs[i].ft; let bg = -1, bv = -1; gl.forEach((gr, gi) => { const v = iouShift(ft.N, gr.N); if (v > bv) { bv = v; bg = gi; } }); const k = bg >= 0 ? nameRes.lab[bg] : 1; pieces[i] = ((ft.coreMed != null ? ft.coreMed > thr : true) ? 1 : -1) * k; });   // best guess by outline; reported
    /* which way up: White's pawns are the lower ones; sure only when the pawns say so clearly */
    const ori = orientation(pieces, nameRes.startRows, new Set(unsure.keys()));
    let sq = pieces, un = [...unsure.values()];
    if (ori.flipped) { sq = pieces.slice().reverse(); un = un.map(u => { const j = 63 - u.sq; return Object.assign({}, u, { sq: j, name: sqName(j) }); }); }
    if (!ori.sure) notes.push('could not tell which side is at the bottom (' + ori.why + ')');
    const orientation_ = { flipped: !!ori.flipped, sure: ori.sure, why: ori.why };
    un.sort((a, b) => a.sq - b.sq);
    return { ok: true, squares: sq, board: boardFen(sq), flipped: !!ori.flipped, orientation: orientation_, flatness, grid, unsure: un, notes, hl, groups: gl.length, arrows: arrows.map(a => a.i), ms: Date.now() - t0, dbg: opt.debug ? { thr, gap, cores: live.map(i => sqName(i) + ":" + sqs[i].ft.coreMed + "/" + sqs[i].ft.light.toFixed(2)).join(" "), groups: gl.map(gr => ({ white: gr.white, sq: gr.m.map(sqName).join(','), core: sqs[gr.m[0]].ft.coreMed, h: +gr.h.toFixed(2) })), nm: nameRes } : undefined };
  }
  function boardFen(sq) {
    const L = ' PNBRQK'; const rows = []; for (let r = 0; r < 8; r++) { let s = '', e = 0; for (let c = 0; c < 8; c++) { const v = sq[r * 8 + c]; if (!v) e++; else { if (e) { s += e; e = 0; } s += v > 0 ? L[v] : L[-v].toLowerCase(); } } if (e) s += e; rows.push(s); } return rows.join('/');
  }
  function orientation(pieces, startRows, skip) {   // skip: squares that are not sure; they say nothing about which side is at the bottom
    const wr = startRows.white, br = startRows.black;   // rows of the unmoved back rank, when it is there
    if (wr != null || br != null) { const f = []; if (wr != null) f.push(wr === 0); if (br != null) f.push(br === 7); if (f.every(x => x === f[0])) return { flipped: f[0], sure: true, why: 'the unmoved back rank' }; return { flipped: false, sure: false, why: 'the back ranks disagree' }; }
    const wp = [], bp = []; pieces.forEach((v, i) => { if (skip.has(i)) return; if (v === 1) wp.push(i >> 3); else if (v === -1) bp.push(i >> 3); });
    if (wp.length >= 2 && bp.length >= 2) { const mw = wp.reduce((a, b) => a + b, 0) / wp.length, mb = bp.reduce((a, b) => a + b, 0) / bp.length; if (mw - mb >= 1.5) return { flipped: false, sure: true, why: 'the pawns' }; if (mb - mw >= 1.5) return { flipped: true, sure: true, why: 'the pawns' }; return { flipped: false, sure: false, why: 'the pawns of both sides are mixed' }; }
    return { flipped: false, sure: false, why: 'too few pawns of both colours and the back rank has moved' };
  }

  /* style-free evidence 1, the unmoved back rank: five groups of 2, 2, 2, 1, 1 pieces on the edge row on a-h, b-g, c-f, d and e are R, N, B and the Queen and King; the queen stands on a square of her
     own colour (White on a light square). Any other pieces of that colour (one group) are pawns. Needs no look at the pieces at all. Returns { group index: kind } or null. */
  function backRank(groups, gs, white) {
    const out = {}, seen = { 4: 0, 2: 0, 3: 0 }, one = []; let rest = [];
    const rows = new Set(); for (const gi of gs) groups[gi].m.forEach(i => rows.add(i >> 3)); const br = rows.has(7) ? 7 : rows.has(0) ? 0 : -1; if (br < 0) return null;
    for (const gi of gs) { const m = groups[gi].m; if (m.every(i => (i >> 3) === br)) { const cols = m.map(i => i & 7).sort((x, y) => x - y);
      if (m.length === 2) { const k = cols[0] === 0 && cols[1] === 7 ? 4 : cols[0] === 1 && cols[1] === 6 ? 2 : cols[0] === 2 && cols[1] === 5 ? 3 : 0; if (!k || seen[k]++) return null; out[gi] = k; }
      else if (m.length === 1 && (cols[0] === 3 || cols[0] === 4)) one.push(gi); else return null; } else rest.push(gi); }
    if (seen[4] !== 1 || seen[2] !== 1 || seen[3] !== 1 || one.length !== 2 || rest.length > 1) return null;
    const colsOne = one.map(gi => groups[gi].m[0] & 7).sort(); if (colsOne[0] !== 3 || colsOne[1] !== 4) return null;
    for (const gi of one) { const i = groups[gi].m[0], light = (((i >> 3) + (i & 7)) & 1) === 0; out[gi] = light === white ? 5 : 6; }
    if (rest.length) { const m = groups[rest[0]].m; if (m.length > 8 || m.some(i => (i >> 3) === br || (i >> 3) === 7 - br)) return null; out[rest[0]] = 1; }
    return out;
  }
  const MAXN = [0, 8, 2, 2, 2, 1, 1];

  /* name every group: returns { lab[gi] 1..6, unsure[gi] = { cause, alt } | null } */
  function nameGroups(P, sqs, groups, notes, opt) {
    const n = groups.length, unsure = new Array(n).fill(null), lab = new Array(n).fill(0), gsOf = col => groups.map((_, i) => i).filter(i => groups[i].white === col);
    const W = sides(groups, gsOf(true)), B = sides(groups, gsOf(false));
    const pair = groups.map((a, i) => groups.map((b, j) => a.white !== b.white ? iouShift(a.N, b.N) : 0));
    const none = [{ kinds: [], gs: [], gk: new Array(7).fill(-1), pen: 0 }], Wc = W.length ? W : none, Bc = B.length ? B : none, broken = !W.length || !B.length;
    /* A: the outline against the library (per set too, to see whether the whole board is drawn with a set we have) */
    const SAs = groups.map(() => []);
    const SA = groups.map((gr, gi) => { const s = [0, 0, 0, 0, 0, 0, 0]; if (LIB) for (const e of LIB) { const v = iouShift(gr.N, e.N); if (v > s[e.kind]) s[e.kind] = v; let q = SAs[gi][e.set]; if (!q) q = SAs[gi][e.set] = [0, 0, 0, 0, 0, 0, 0]; if (v > q[e.kind]) q[e.kind] = v; } return s; });
    const rA = best2(groups, Wc, Bc, SA, pair);
    /* B: the classifier */
    let SB = null, rB = null;
    if (CLF && root.PieceClf) { SB = groups.map(gr => { const s = [0, 0, 0, 0, 0, 0, 0], ms = gr.m.slice(0, 4); for (const i of ms) { const sq = sqs[i], c = clfCell(P, sq, sq.ft, sq.M, ((i >> 3) + (i & 7)) & 1), p = clfProbs(c); for (let k = 1; k <= 6; k++) s[k] += Math.log(Math.max(0.001, p[k])) / ms.length; } return s; }); rB = best2(groups, Wc, Bc, SB, pair); }
    /* the board is drawn with a set we know: one set matches every group by a close outline and clearly better than its other kinds */
    let known = null;
    if (LIB) { const sets = Object.keys(SAs[0] || {}); for (const st of sets) { const kd = []; let ok = true, tot = 0;
      for (let gi = 0; gi < n && ok; gi++) { const q = SAs[gi][st]; if (!q) { ok = false; break; } let bk = 1; for (let k = 2; k <= 6; k++) if (q[k] > q[bk]) bk = k; let second = 0; for (let k = 1; k <= 6; k++) if (k !== bk && q[k] > second) second = q[k]; if (q[bk] < 0.9 || q[bk] - second < 0.06) ok = false; kd.push(bk); tot += q[bk]; }
      if (ok && (!known || tot > known.tot)) known = { set: st, kd, tot }; }
      if (known && ![true, false].every(col => { const k = groups.map((g, gi) => g.white === col ? known.kd[gi] : 0).filter(x => x); return new Set(k).size === k.length; })) known = null; }
    const startK = {}; for (const col of [true, false]) { const r = backRank(groups, gsOf(col), col); if (r) Object.assign(startK, r); }
    const fit = groups.length ? groups.reduce((t, g, gi) => t + SA[gi][rA.lab[gi]], 0) / groups.length : 0, primary = rB && fit < 0.9 ? rB : rA, kinds = primary.lab, minW = Math.min(...groups.map(g => g.wd));   // art close to the library: trust the outline; else the classifier
    groups.forEach((gr, gi) => { lab[gi] = known ? known.kd[gi] : kinds[gi]; if (!lab[gi]) { let bk = 1; for (let k = 2; k <= 6; k++) if ((SB || SA)[gi][k] > (SB || SA)[gi][bk]) bk = k; lab[gi] = bk; } });
    const nm = k => KN[k - 1] || '?', altOf = gi => { const q = [rA.lab[gi], rB && rB.lab[gi], startK[gi]].filter(x => x && x !== lab[gi]); return q.length ? nm(q[0]) : (primary.altLab[gi] ? nm(primary.altLab[gi]) : null); };
    groups.forEach((gr, gi) => {
      const k = lab[gi], kA = rA.lab[gi], kB = rB ? rB.lab[gi] : 0, kC = startK[gi] || 0, kN = known ? known.kd[gi] : 0, cause = (c) => { unsure[gi] = { cause: c, alt: altOf(gi) }; };
      if (broken) return cause('the pieces of this colour cannot be named so that the rules hold (one king, at most eight pawns); the colours may not have been told apart');
      if (kC && kC !== k) return cause('the start position says ' + nm(kC) + ', the look says ' + nm(k));
      if (kN) { if (rB && kB !== kN && rB.margin[gi] >= 2) return cause('the outline of a known set (' + known.set + ') says ' + nm(kN) + ', the classifier says ' + nm(kB)); }   // an exact match to a piece set we have, unless the classifier is sure of something else
      else {
        if (rA.margin[gi] < T.marginA && !kC) return cause('two namings about as good by outline (' + nm(kA) + ' or ' + nm(rA.altLab[gi]) + ')');
        if (rB) { if (kA !== kB && !(kC && kC === kB)) return cause('the outline says ' + nm(kA) + ', the classifier says ' + nm(kB));
          if (rB.margin[gi] < T.marginB && !kC) return cause('the classifier has a close second (' + nm(rB.altLab[gi]) + ')'); }
        else if (!kC) return cause('only one way of naming was available (no classifier): the outline says ' + nm(kA));
        if (gr.m.length > MAXN[k]) return cause('more ' + nm(k) + ' pieces than a game normally has (' + gr.m.length + '); a promotion or a wrong group');
      }
      if (k === 1 && gr.wd > 1.25 * minW) return cause('named a pawn but wider than the narrowest piece on the board');
      const other = groups.findIndex((g2, j) => g2.white !== gr.white && lab[j] === k); if (other >= 0 && pair[gi][other] < 0.75) return cause('the White and the Black ' + nm(k) + ' do not look alike');
      const twin = groups.findIndex((g2, j) => g2.white !== gr.white && lab[j] !== k && pair[gi][j] >= 0.97); if (twin >= 0) return cause('looks the same as a ' + nm(lab[twin]) + ' of the other colour');
    });
    /* a White and a Black piece that look the same are one kind: if one of them is not sure, so is the other */
    for (let pass = 0; pass < 2; pass++) groups.forEach((gr, gi) => { if (!unsure[gi]) return; groups.forEach((g2, hj) => { if (!unsure[hj] && g2.white !== gr.white && pair[gi][hj] >= 0.9) unsure[hj] = { cause: 'its twin of the other colour is not sure (' + unsure[gi].cause + ')', alt: unsure[gi].alt }; }); });
    const startRows = { white: null, black: null }; for (const gi in startK) { const g = groups[gi]; if (startK[gi] === 4 && !unsure[gi]) startRows[g.white ? 'white' : 'black'] = g.m[0] >> 3; }
    return { lab, unsure, rA, rB, SA, SB, known: known && known.set, startK, startRows };
  }

  const api = { read, setLibrary, setClassifier, G, T, _: { prep, mainColours, gridOf, squareOf, maskOf, overlayLike, overlaysOf, featuresOf, iouShift, clfCell, clfProbs, nameGroups, sides, best2, boardFen } };
  root.FlatBoard = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
