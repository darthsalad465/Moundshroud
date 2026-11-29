// Diagram scanner: turns the picture of a chess diagram in a book into a position, with no AI, no internet and no cost.
// It learns what THIS book's pieces look like, then matches every square of every diagram against that.
//   1. find the board (its frame) and cut it into 64 squares
//   2. work out which squares are empty (most of them are; light squares and dark/hatched squares are learned separately)
//   3. group the occupied squares by look. Pieces of one kind on one colour of square look the same, so each group is one piece
//   4. you name each group once (or known positions name them for you), and that becomes the book's set of templates
//   5. every square is matched to its closest template; close calls are reported so they can be checked
//   6. positions that pass the book's own moves are added to the templates and everything is matched again (self-training)
// Runs in the browser (a canvas reads the picture), so it works offline, on a phone, and costs nothing.
//
//   DiagramScan.read(img)                      -> grey picture { w, h, g }
//   DiagramScan.board(pic)                     -> { x0, y0, x1, y1, found }
//   DiagramScan.cells(pic, board)              -> 64 squares { r, c, dark, v (blurred 24x24), ink }
//   DiagramScan.analyze(diagrams)              -> { empties, occupied, clusters }          diagrams = [{ src, pic }]
//   DiagramScan.classify(cells, model)         -> { fen, pieces, unsure, score }
//   DiagramScan.model / label / learn          build and grow the model
(function (root) {
  const N = 24, INSET = 0.14, SHIFT = 2, UNKNOWN = 99, PCS = [1, 2, 3, 4, 5, 6];
  const LET = { 1: 'p', 2: 'n', 3: 'b', 4: 'r', 5: 'q', 6: 'k' };

  /* ---------- the picture ---------- */
  function read(img) {
    const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, cv = typeof document !== 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(w, h); cv.width = w; cv.height = h;   // OffscreenCanvas in the scan worker (book-scan-worker.js), same pixels
    const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0); const d = cx.getImageData(0, 0, w, h).data, g = new Float32Array(w * h);
    for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = 0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2];
    /* scale so the paper is 1.0: the 90th percentile of the brightness */
    const hist = new Uint32Array(256); for (let i = 0; i < g.length; i++) hist[Math.min(255, g[i] | 0)]++;
    let acc = 0, p90 = 255; for (let k = 0; k < 256; k++) { acc += hist[k]; if (acc >= 0.9 * g.length) { p90 = Math.max(60, k); break; } }
    for (let i = 0; i < g.length; i++) g[i] = g[i] / p90;          // not capped at 1 yet: flatten() needs the bright middle of an unevenly lit scan
    return flatten({ w, h, g });
  }
  /* uneven light and grey ink (lab: tools/scan-lab/lighting.js). The paper's brightness is measured in blocks (the 90th percentile of each block, then a max and a min over
     5x5 blocks: that fills a hole narrower than the window, a black piece or a grey-tinted dark square, and gives a lighting ramp back its own level (a plain 3x3 max brightened the middle of Shereshevsky's dark squares and renamed a piece group; a 5x5 max alone lifted ramps), lightly smoothed) and divided out, so a lighting ramp or a vignette leaves paper at 1 everywhere. Then
     the darkest ink (2nd percentile) is brought down to INK_REF when it is greyer (a low-contrast or faded print, grey paper); darker ink is left alone.
     Works in place; ?flat=0 turns it off. */
  function flatten(pic, opt) {
    opt = opt || {}; if (!flatOn || opt.off) { for (let i = 0; i < pic.g.length; i++) pic.g[i] = Math.min(1, pic.g[i]); return pic; }
    const { w, h, g } = pic, B = Math.max(4, Math.round(Math.min(w, h) / 24)), bw = Math.ceil(w / B), bh = Math.ceil(h / B), P = new Float32Array(bw * bh);
    const vbuf = new Float32Array(B * B);   // typed-array sort is numeric and native: same percentile as the old array sort
    for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) { let k = 0; for (let y = by * B; y < Math.min(h, (by + 1) * B); y++) for (let x = bx * B; x < Math.min(w, (bx + 1) * B); x++) vbuf[k++] = g[y * w + x]; const v = vbuf.subarray(0, k).sort(); P[by * bw + bx] = v[Math.floor(k * 0.9)]; }
    const near = (a, f, r) => { r = r || 1; const o = new Float32Array(a.length); for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { let s = f === 'min' ? Infinity : 0, n = 0; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= bw || Y >= bh) continue; const q = a[Y * bw + X]; if (f === 'max') s = Math.max(s, q); else if (f === 'min') s = Math.min(s, q); else { s += q; n++; } } o[y * bw + x] = f === 'mean' ? s / n : s; } return o; };
    const bg = near(near(near(P, 'max', 2), 'min', 2), 'mean');
    if (!opt.noBg) { const FX = new Float64Array(w), X0 = new Int32Array(w), X1 = new Int32Array(w), AX = new Float64Array(w); for (let x = 0; x < w; x++) { const fx = Math.min(bw - 1, Math.max(0, x / B - 0.5)); FX[x] = fx; X0[x] = Math.floor(fx); X1[x] = Math.min(bw - 1, X0[x] + 1); AX[x] = fx - X0[x]; }   // the same blend as at(), with the column part worked out once
      for (let y = 0; y < h; y++) { const fy = Math.min(bh - 1, Math.max(0, y / B - 0.5)), y0 = Math.floor(fy), y1 = Math.min(bh - 1, y0 + 1), ay = fy - y0, r0 = y0 * bw, r1 = y1 * bw;
        for (let x = 0; x < w; x++) { const x0 = X0[x], x1 = X1[x], ax = AX[x], i = y * w + x, b = (bg[r0 + x0] * (1 - ax) + bg[r0 + x1] * ax) * (1 - ay) + (bg[r1 + x0] * (1 - ax) + bg[r1 + x1] * ax) * ay; g[i] = Math.min(1, g[i] / Math.max(0.2, b)); } } }
    const hist = new Uint32Array(256); for (let i = 0; i < g.length; i++) hist[Math.min(255, (g[i] * 255) | 0)]++;
    let acc = 0, lo = 0; for (let k = 0; k < 256; k++) { acc += hist[k]; if (acc >= 0.02 * g.length) { lo = k / 255; break; } }
    const REF = opt.ref != null ? opt.ref : INK_REF;
    if (!opt.noLevels && lo > REF + 0.03 && lo < 0.75) for (let i = 0; i < g.length; i++) g[i] = Math.max(0, REF + (g[i] - lo) * (1 - REF) / (1 - lo));   // values below lo go a little under REF, as in a normal print
    return pic;
  }
  const flatOn = !(typeof location !== 'undefined' && /[?&]flat=0\b/.test(location.search || '')), INK_REF = 0.25;   // INK_REF: an old scan's black ink (Chess Fundamentals' median); pulling grey ink all the way to 0 broke the piece naming (lab: 43 -> 0 exact)
  const readUrl = url => typeof Image === 'undefined' ? fetch(url).then(r => { if (!r.ok) throw new Error('could not load ' + url); return r.blob(); }).then(b => createImageBitmap(b)).then(bm => { const p = read(bm); bm.close(); return p; }) : new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(read(im)); im.onerror = () => no(new Error('could not load ' + url)); im.src = url; });   // no Image in a worker: fetch + ImageBitmap

  /* ---------- the board ---------- */
  /* the frame is a long dark line along every side (maybe a thick and a thin one close together); the squares are inside it */
  /* opt.strict: the frame found again with a stricter second line, { found: false } when that gives the same frame (book-scan.js tries it on a refused picture).
     Dense hatching (Mastering the End Game) darkens a row of squares next to a thin frame almost like a line, so "thick + thin lines" walked into the board
     and the frame came out a square short on one side. Strict: a line next to the first counts only at STRICT_LINE of the first line's darkness. A frame
     that comes out more than 10% off square tries strict on its own and keeps it when it is squarer. Lab: tools/scan-lab/frames.js. */
  const STRICT_LINE = 0.75, SQ_OFF = 0.1, REFIT_OFF = 0.03, REFIT_KEEP = 0.95, GRID_ON = !(typeof location !== 'undefined' && /[?&,]grid=0/.test(location.search || '')), REFIT_ON = !(typeof location !== 'undefined' && /[?&,]refit=0/.test(location.search || ''));   // ?refit=0 in the bench: the old frames, to compare
  /* ---------- a board with no outline: its repeating square pattern (the last fallback of board(), Nov 21) ----------
     Practical Endgame Fig274-308 (and 105 of 105 frameless boards on the shelf in the lab's test): grey and white squares, no frame line, so the frame finder
     has nothing to hold. gridFind finds an 8x8 checker lattice from the edge strength on the 7 inner lines of each axis, checks that the 32 light squares are
     lighter than the 32 dark ones (corner patches, where pieces seldom reach), and refines to sub-pixel. A guess, never forced: null when it is not clear.
     Written by the lab (tools/book-bench/lab/piece-reader/grid/gridfind.js). All its arrays are local: nothing stays after it returns. */
  const GRID_OPT = { maxSide: 640, clip: 0.06, blur: 2, span: 2, minContrast: 0.045, minAgree: 0.88, minTight: 0.78, minFill: 0.5, tol: 0.04, topK: 6 };
  function gridFind(gIn, w0, h0, opt) {
    const O = Object.assign({}, GRID_OPT, opt || {});
    let mx = 0; for (let i = 0; i < gIn.length; i += 7) if (gIn[i] > mx) mx = gIn[i]; const sc = mx > 1.5 ? 1 / 255 : 1;
    const f = Math.max(1, Math.ceil(Math.max(w0, h0) / O.maxSide)); let g, w = w0, h = h0;
    if (f === 1) { g = new Float32Array(w * h); for (let i = 0; i < g.length; i++) g[i] = gIn[i] * sc; }
    else { w = Math.floor(w0 / f); h = Math.floor(h0 / f); g = new Float32Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let t = 0; for (let j = 0; j < f; j++) for (let i = 0; i < f; i++) t += gIn[(y * f + j) * w0 + x * f + i]; g[y * w + x] = t * sc / (f * f); } }
    if (Math.min(w, h) < 80) return null;
    // integral image (blur and corner patches)
    const I = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) { let r = 0; for (let x = 0; x < w; x++) { r += g[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + r; } }
    // (1) edge profiles on a box-blurred copy (hatching and thin texture melt into a shade), clipped so a piece outline counts no more than a square edge
    const R = O.blur, S = O.span, C = O.clip, bl = new Float32Array(w * h), Ex = new Float32Array(w), Ey = new Float32Array(h);
    for (let y = 0; y < h; y++) { const ya = Math.max(0, y - R), yb = Math.min(h, y + R + 1); for (let x = 0; x < w; x++) { const xa = Math.max(0, x - R), xb = Math.min(w, x + R + 1);
      bl[y * w + x] = (I[yb * (w + 1) + xb] - I[ya * (w + 1) + xb] - I[yb * (w + 1) + xa] + I[ya * (w + 1) + xa]) / ((xb - xa) * (yb - ya)); } }
    for (let y = 0; y < h; y++) { const o = y * w; for (let x = S; x < w - S; x++) { let d = bl[o + x + S - 1] - bl[o + x - S]; if (d < 0) d = -d; Ex[x] += d > C ? C : d; } }
    for (let y = S; y < h - S; y++) { const o1 = (y + S - 1) * w, o2 = (y - S) * w; for (let x = 0; x < w; x++) { let d = bl[o1 + x] - bl[o2 + x]; if (d < 0) d = -d; Ey[y] += d > C ? C : d; } }
    // (2) lattice candidates per axis
    const cands = (E, len) => {
      let tot = 0; for (let i = 0; i < len; i++) tot += E[i]; const mean = tot / len + 1e-9, out = [];
      const cmin = Math.max(10, len * O.minFill / 8), cmax = len / 8 * 1.02;
      for (let cw = cmin; cw <= cmax; cw += 0.25) {
        const lo = -2, hi = len - 8 * cw + 2; let best = -1, bx = 0;
        for (let x0 = lo; x0 <= hi; x0 += 1) {
          let s = 0; for (let k = 1; k <= 7; k++) { const p = Math.round(x0 + k * cw); let m = 0; for (let q = -1; q <= 1; q++) { const v = E[Math.min(len - 1, Math.max(0, p + q))]; if (v > m) m = v; } s += m; }
          if (s > best) { best = s; bx = x0; } }
        if (best >= 0) out.push({ cw, x0: bx, s: best / 7 / mean });
      }
      out.sort((a, b) => b.s - a.s); const pick = [];
      for (const c of out) { if (pick.length >= O.topK) break; if (pick.every(p => Math.abs(p.cw - c.cw) > 0.04 * c.cw || Math.abs(p.x0 - c.x0) > 0.3 * c.cw)) pick.push(c); }
      return pick;
    };
    const cx = cands(Ex, w), cy = cands(Ey, h);
    const box = (xa, ya, xb, yb) => { xa = Math.max(0, Math.min(w, Math.round(xa))); xb = Math.max(xa + 1, Math.min(w, Math.round(xb))); ya = Math.max(0, Math.min(h, Math.round(ya))); yb = Math.max(ya + 1, Math.min(h, Math.round(yb)));
      return (I[yb * (w + 1) + xb] - I[ya * (w + 1) + xb] - I[yb * (w + 1) + xa] + I[ya * (w + 1) + xa]) / ((xb - xa) * (yb - ya)); };
    const med = a => { const b = a.slice().sort((p, q) => p - q); return b[b.length >> 1]; };
    const check = (x0, y0, cw, ch) => {
      if (x0 < -2 || y0 < -2 || x0 + 8 * cw > w + 2 || y0 + 8 * ch > h + 2) return null;
      const v = new Float32Array(64), a = 0.10, b = 0.32;
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { const X = x0 + c * cw, Y = y0 + r * ch, p = [];
        for (const [u, t] of [[a, a], [1 - b, a], [a, 1 - b], [1 - b, 1 - b]]) p.push(box(X + u * cw, Y + t * ch, X + (u + b - a) * cw, Y + (t + b - a) * ch));
        v[r * 8 + c] = med(p); }
      const L = [], D = []; for (let i = 0; i < 64; i++) (((i >> 3) + (i & 7)) & 1 ? D : L).push(v[i]);
      const mL = med(L), mD = med(D), con = mL - mD; if (con < O.minContrast) return { con, ok: false };
      const th = (mL + mD) / 2; let ag = 0, tg = 0; for (let i = 0; i < 64; i++) { const odd = ((i >> 3) + (i & 7)) & 1, x = v[i]; if (odd ? x < th : x > th) ag++; if (Math.abs(x - (odd ? mD : mL)) < 0.3 * con) tg++; }
      return { con, agree: ag / 64, tight: tg / 64, ok: ag / 64 >= O.minAgree && tg / 64 >= O.minTight };
    };
    let best = null;
    for (const a of cx) for (const b of cy) {
      if (Math.abs(a.cw - b.cw) > O.tol * a.cw) continue;
      const cw = (a.cw + b.cw) / 2, r = check(a.x0, b.x0, cw, cw); if (!r || !r.ok) continue;
      const sc = r.con * r.tight * Math.min(a.s, b.s); if (!best || sc > best.sc) best = { sc, x0: a.x0, y0: b.x0, cw, r, ex: a.s, ey: b.s };
    }
    if (!best) return null;
    // (5) refine by hill climbing on edge sum with linear interpolation
    const at = (E, len, p) => { const i = Math.floor(p); if (i < 1 || i >= len - 2) return 0; const t = p - i; let m = E[i] * (1 - t) + E[i + 1] * t; const m2 = Math.max(E[i - 1], E[i + 2]) * 0.0; return m + m2; };
    const sumE = (E, len, x0, cw) => { let s = 0; for (let k = 1; k <= 7; k++) s += at(E, len, x0 + k * cw); return s; };
    let { x0, y0, cw } = best, cy2 = cw, cur = sumE(Ex, w, x0, cw) + sumE(Ey, h, y0, cy2);
    for (let it = 0; it < 40; it++) { let moved = false;
      for (const [dx, dy, dc] of [[0.5, 0, 0], [-0.5, 0, 0], [0, 0.5, 0], [0, -0.5, 0], [0, 0, 0.1], [0, 0, -0.1], [0.5, 0.5, 0.06], [-0.5, -0.5, -0.06]]) {
        const nx = x0 + dx, ny = y0 + dy, nc = cw + dc, s = sumE(Ex, w, nx, nc) + sumE(Ey, h, ny, nc); if (s > cur + 1e-6) { cur = s; x0 = nx; y0 = ny; cw = nc; moved = true; } }
      if (!moved) break; }
    const r2 = check(x0, y0, cw, cw); const fin = (r2 && r2.ok) ? { x0, y0, cw, r: r2 } : best;
    return { x0: fin.x0 * f, y0: fin.y0 * f, x1: (fin.x0 + 8 * fin.cw) * f, y1: (fin.y0 + 8 * fin.cw) * f, cw: fin.cw * f, ch: fin.cw * f, score: best.sc, contrast: fin.r.con, agree: fin.r.agree, tight: fin.r.tight, ex: best.ex, ey: best.ey };
  }
  function board(pic, opt) {
    const { w, h, g } = pic, T = 0.5, rows = new Float32Array(h), cols = new Float32Array(w);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (g[y * w + x] < T) { rows[y]++; cols[x]++; }
    const edge = (arr, len, size, fromEnd, st) => {
      const hit = i => arr[i] > 0.45 * size; let i = fromEnd ? len - 1 : 0; const step = fromEnd ? -1 : 1, lim = Math.floor(len * 0.2);
      let k = 0; while (k < lim && !hit(i + step * k)) k++; if (k >= lim) return null;              // first line of the frame
      let pk = 0; if (st) for (let j = k; j < len && hit(i + step * j); j++) pk = Math.max(pk, arr[i + step * j]);
      const hit2 = st ? q => arr[q] > Math.max(0.45 * size, STRICT_LINE * pk) : hit;
      let end = k, gap = 0; for (let j = k; j < lim * 1.5 && j < len; j++) { if (hit2(i + step * j)) { end = j; gap = 0; } else if (++gap > 10) break; }   // thick + thin lines
      return fromEnd ? len - 1 - end - 1 : end + 1;
    };
    let cW = null, rW = null;
    const find = st => {
      const x0 = edge(cols, w, h, false, st), x1 = edge(cols, w, h, true, st), y0 = edge(rows, h, w, false, st), y1 = edge(rows, h, w, true, st);
      if (x0 != null && x1 != null && y0 != null && y1 != null && x1 - x0 > 0.6 * w && y1 - y0 > 0.6 * h) return refine(pic, { x0, y0, x1, y1, found: true });
      /* one side cut off (Invisible Chess Moves: no right frame line): the other three give the size, the board is square */
      const miss = [x0, x1, y0, y1].filter(v => v == null).length;
      if (miss === 1) { let a = x0, b = x1, c = y0, d = y1; if (a == null) a = b - (d - c); else if (b == null) b = a + (d - c); else if (c == null) c = d - (b - a); else d = c + (b - a);
        if (b - a > 0.6 * w && d - c > 0.6 * h && a >= 0 && c >= 0 && b <= w && d <= h) return { x0: a, y0: c, x1: b, y1: d, found: true, moved: 0 }; }   // not refine()d: with no square shading its grid fit slides onto the glyphs
      /* a page scanned a little crooked spreads each frame line over several rows/columns: add neighbours together and try again (refine then puts the grid right) */
      const wide = (a, k) => { const o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) { let t = 0; for (let j = Math.max(0, i - k); j <= Math.min(a.length - 1, i + k); j++) t += a[j]; o[i] = t / 2; } return o; };
      if (!cW) { const kx = Math.max(2, Math.round(w * 0.008)), ky = Math.max(2, Math.round(h * 0.008)); cW = wide(cols, kx); rW = wide(rows, ky); }
      const a0 = edge(cW, w, h, false, st), a1 = edge(cW, w, h, true, st), b0 = edge(rW, h, w, false, st), b1 = edge(rW, h, w, true, st);
      if (a0 != null && a1 != null && b0 != null && b1 != null && a1 - a0 > 0.6 * w && b1 - b0 > 0.6 * h) return refine(pic, { x0: a0, y0: b0, x1: a1, y1: b1, found: true, tilted: true });
      return null;
    };
    const off = b => Math.abs((b.x1 - b.x0) / Math.max(1, b.y1 - b.y0) - 1), same = (a, b) => a && b && a.x0 === b.x0 && a.y0 === b.y0 && a.x1 === b.x1 && a.y1 === b.y1;
    const weakOk = b => { const cs = cells(pic, b); return boardKind(cs) === 'shaded' && cs.filter(c => c.occ > OCC).length <= 32; };   // a frame from a fallback (below) counts only as a shaded board with 32 pieces at most: the fallbacks also frame photos and tables
    /* a frame that is not square (Nov 21: Morphy Fig23 had 9 ranks, Fig40 a grid half a square off): refit it, and keep the old one unless the refit is clearly a better board.
       The squares of a printed board alternate light and plain-or-hatched, so a grid that sits right shows the biggest light-minus-dark step (a grid half a square off
       blurs it away). Candidates are square boxes: a side from the frame or from the ink bounds, anchored on either end, then nudged by refine(). Won when it is square
       (REFIT_OFF), a shaded board with 32 pieces at most, and its step is at least REFIT_KEEP times the old one's (a board is square, so a square box with as big a step is the better board), or the old frame is no shaded board. */
    const stepOf = b => { const cw = (b.x1 - b.x0) / 8, ch = (b.y1 - b.y0) / 8, L = [[], []];
      if (!(cw > 8 && ch > 8) || b.x0 < 0 || b.y0 < 0 || b.x1 > w || b.y1 > h) return -1;
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { let t = 0, n = 0; for (let y = Math.floor(b.y0 + (r + 0.2) * ch); y < b.y0 + (r + 0.8) * ch; y += 2) for (let x = Math.floor(b.x0 + (c + 0.2) * cw); x < b.x0 + (c + 0.8) * cw; x += 2) { t += g[y * w + x]; n++; } L[(r + c) & 1].push(n ? t / n : 1); }
      const med = a => a.slice().sort((p, q) => p - q)[a.length >> 1]; return med(L[0]) - med(L[1]); };
    const refit = o => {
      const ink = (arr, len, size, fromEnd) => { for (let k = 0, lim = Math.floor(len * 0.2); k < lim; k++) { const i = fromEnd ? len - 1 - k : k; if (arr[i] > 0.08 * size) return fromEnd ? i + 1 : i; } return null; };
      const I = { x0: ink(cols, w, h, false), y0: ink(rows, h, w, false), x1: ink(cols, w, h, true), y1: ink(rows, h, w, true) }; if (I.x0 == null || I.x1 == null || I.y0 == null || I.y1 == null) return null;
      const sides = [...new Set([o.x1 - o.x0, o.y1 - o.y0, I.x1 - I.x0, I.y1 - I.y0].map(Math.round))].filter(s => s > 0.5 * Math.min(w, h)), xs = (s) => [o.x0, I.x0, o.x1 - s, I.x1 - s], ys = (s) => [o.y0, I.y0, o.y1 - s, I.y1 - s], cand = [];
      sides.forEach(s => xs(s).forEach(x0 => ys(s).forEach(y0 => { const b = { x0, y0, x1: x0 + s, y1: y0 + s, found: true }, st = stepOf(b); if (st > 0) cand.push({ b, st }); })));
      cand.sort((p, q) => q.st - p.st); let best = null;
      cand.slice(0, 3).forEach(k => { const r = refine(pic, k.b), st = stepOf(r); if (st > 0 && off(r) <= REFIT_OFF && (!best || st > best.st)) best = { b: r, st }; });
      const old = stepOf(o), cs0 = best && cells(pic, best.b); if (!best || !boardKind(cs0) || cs0.filter(c => c.occ > OCC).length > 32) return null;
      const cso = cells(pic, o), okO = boardKind(cso) === 'shaded' && cso.filter(c => c.occ > OCC).length <= 32;
      return boardKind(cs0) === 'shaded' && (!okO || best.st >= REFIT_KEEP * old) ? Object.assign(best.b, { refit: true }) : null; };
    const nf = find(false) || [find(true)].find(sf => sf && off(sf) <= SQ_OFF && weakOk(sf)) || null;   // || strict, if square (Nov 17): solid black squares make every column half black, so the plain search never sees the frame line end (Bobby Fischer Teaches Chess)
    /* inner frame (Nov 19): a frame drawn round the board AND its a-h / 1-8 letters (The Petroff Defence: the board's own frame sits a tenth of the picture inside the outer
       one, the letters between the two). The outer frame cut into 8 x 8 puts every square half over its neighbour: 0 of 350 diagrams were read. When the frame found is not a
       board, a second line is looked for inside it on every side (up to 24% in; a side with none keeps the outer line, so letters on two sides only work too); if that box is
       about square and its squares are a shaded board with 32 pieces at most, it is the board.
       A frame that is a board already (32 pieces at most) and whose grid sat on it is never looked into. One whose grid had to be nudged by over a sixth of a square is: with
       a narrow band of letters the nudge just reaches the board's own frame, or just does not (Secrets of Chess Training: nudged 15.7 px on average, the limit is a third
       of a square; a new convert whose pictures were 1 or 2 px wider kept 103 rule-clean boards where the copy before kept 200). There the inner frame wins only when the
       grid sits on it without a nudge (3 px), so every picture of such a book is cut the same way. */
    const innerOf = o => {
      const cs0 = cells(pic, o), okO = !!boardKind(cs0) && cs0.filter(c => c.occ > OCC).length <= 32;   // squares cut askew show ink in every one of them
      if (okO && !((o.moved || 0) > (o.x1 - o.x0) / 48)) return null;
      const second = (arr, len, size, fromEnd, skip) => { const hit = i => arr[i] > 0.45 * size, step = fromEnd ? -1 : 1, i0 = fromEnd ? len - 1 : 0, lim = Math.floor(len * 0.24);
        let k = skip; while (k < lim && !hit(i0 + step * k)) k++; if (k >= lim) return null; let end = k; while (end + 1 < len && end + 1 < lim * 1.2 && hit(i0 + step * (end + 1))) end++;
        return fromEnd ? len - 1 - end - 1 : end + 1; };
      const a0 = edge(cols, w, h, false, false), a1 = edge(cols, w, h, true, false), b0 = edge(rows, h, w, false, false), b1 = edge(rows, h, w, true, false); if (a0 == null || a1 == null || b0 == null || b1 == null) return null;
      const gx = Math.max(3, Math.round(w * 0.012)), gy = Math.max(3, Math.round(h * 0.012)), pick = (v, d) => v == null ? d : v;   // the second line starts this far inside the first (a band of letters is 3% of the picture and up)
      const x0 = pick(second(cols, w, h, false, a0 + gx), a0), x1 = pick(second(cols, w, h, true, w - 1 - a1 + gx), a1), y0 = pick(second(rows, h, w, false, b0 + gy), b0), y1 = pick(second(rows, h, w, true, h - 1 - b1 + gy), b1);
      if (x0 === a0 && x1 === a1 && y0 === b0 && y1 === b1) return null;                               // no second line anywhere
      const q0 = { x0, y0, x1, y1, found: true }; if (x1 - x0 < 0.55 * w || y1 - y0 < 0.55 * h || off(q0) > SQ_OFF) return null;
      const q = refine(pic, q0); if (!weakOk(q) || (okO && (q.moved || 0) > Math.max(3, (q.x1 - q.x0) / 96))) return null;   // a twelfth of a square at most
      return Object.assign(q, { inner: true });
    };
    if (nf && !(opt && (opt.guess || opt.strict))) { const inf = innerOf(nf); if (inf) return inf; }
    /* guess (Nov 17): no frame line strong enough (a faint 1 px frame: Mastering the Chess Openings Volume 1): the edge of the ink, when it is square. */
    if (opt && opt.guess) { if (nf) return { found: false };
      const ink = (arr, len, size, fromEnd) => { for (let k = 0, lim = Math.floor(len * 0.2); k < lim; k++) { const i = fromEnd ? len - 1 - k : k; if (arr[i] > 0.08 * size) return fromEnd ? i + 1 : i; } return null; };
      const q = { x0: ink(cols, w, h, false), y0: ink(rows, h, w, false), x1: ink(cols, w, h, true), y1: ink(rows, h, w, true), found: true };
      if (q.x0 != null && q.x1 != null && q.y0 != null && q.y1 != null && q.x1 - q.x0 > 0.6 * w && q.y1 - q.y0 > 0.6 * h && off(q) <= SQ_OFF && weakOk(Object.assign(q, refine(pic, q), { guess: true }))) return q;
      /* last: no frame line and no ink edge to take for one (Fig274-308): the square pattern itself. Same checks as the other fallbacks (weakOk), marked grid. */
      if (!GRID_ON) return { found: false };
      const gf = gridFind(g, w, h); if (!gf) return { found: false };
      const gb = Object.assign({ x0: gf.x0, y0: gf.y0, x1: gf.x1, y1: gf.y1, found: true }, { grid: true }); const rb = refine(pic, gb);
      return weakOk(Object.assign(gb, rb, { grid: true })) ? gb : { found: false }; }
    if (opt && opt.strict) { const sf = find(true); return sf && !same(sf, nf) ? Object.assign(sf, { strict: true }) : { found: false }; }
    let out = nf; if (nf && off(nf) > SQ_OFF) { const sf = find(true); if (sf && off(sf) < off(nf)) out = Object.assign(sf, { strict: true }); }
    if (REFIT_ON && out && off(out) > REFIT_OFF) { const rf = refit(out); if (rf) return rf; }   // not square: refit, or keep (see refit)
    if (out) return out;
    const mx = Math.round(w * 0.03), my = Math.round(h * 0.03); return { x0: mx, y0: my, x1: w - mx, y1: h - my, found: false };
  }
  /* the frame can be found a little off (a double line taken for the inner edge, a margin rule): then every square straddles two. Nudge each pair of edges
     (up to a third of a square) to where the 7 inner grid lines sit on the strongest light/dark steps (lightly smoothed so hatching does not count).
     A correct frame stays where it is. */
  function refine(pic, b) {
    const { w, h } = pic, cw = (b.x1 - b.x0) / 8, ch = (b.y1 - b.y0) / 8, m = boxMean(w, h, pic.g, Math.max(1, Math.round(Math.min(cw, ch) * 0.04))), G = Math.max(1, Math.round(cw * 0.03));
    const at = (x, y) => m[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
    /* edge strength summed down every column (across every row) inside the frame, once; a candidate grid then costs 7 look-ups */
    const colE = (ya, yb) => { const e = new Float64Array(w); for (let x = 0; x < w; x++) for (let y = Math.round(ya); y < yb; y += 2) e[x] += Math.abs(at(x + G, y) - at(x - G, y)); return e; };
    const rowE = (xa, xb) => { const e = new Float64Array(h); for (let y = 0; y < h; y++) for (let x = Math.round(xa); x < xb; x += 2) e[y] += Math.abs(at(x, y + G) - at(x, y - G)); return e; };
    const lines = (e, p, q) => { let s = 0; for (let c = 1; c < 8; c++) s += e[Math.min(e.length - 1, Math.max(0, Math.round(p + c * (q - p) / 8)))]; return s; };
    const fit = (lo, hi, D, f) => { let best = f(lo, hi), bl = [lo, hi]; for (let a = -D; a <= D; a++) for (let c = -D; c <= D; c++) { const s = f(lo + a, hi + c); if (s > best + 1e-6) { best = s; bl = [lo + a, hi + c]; } } return bl; };
    let { x0, x1, y0, y1 } = b; const Dx = Math.round(cw / 3), Dy = Math.round(ch / 3);
    for (let it = 0; it < 2; it++) {
      const ce = colE(y0, y1); [x0, x1] = fit(b.x0, b.x1, Dx, (p, q) => lines(ce, p, q));
      const re = rowE(x0, x1); [y0, y1] = fit(b.y0, b.y1, Dy, (p, q) => lines(re, p, q));
    }
    return { x0, y0, x1, y1, found: true, moved: Math.max(Math.abs(x0 - b.x0), Math.abs(x1 - b.x1), Math.abs(y0 - b.y0), Math.abs(y1 - b.y1)) };
  }

  /* ---------- the 64 squares ---------- */
  /* one square as a blurred 24x24 picture. ox, oy move the cut-out (in picture pixels) so a piece can be centred. */
  function cellVec(pic, b, r, c, ox, oy) {
    const { w, g } = pic, cw = (b.x1 - b.x0) / 8, ch = (b.y1 - b.y0) / 8, sx = b.x0 + (c + INSET) * cw + (ox || 0), sy = b.y0 + (r + INSET) * ch + (oy || 0), ew = cw * (1 - 2 * INSET), eh = ch * (1 - 2 * INSET), v = new Float32Array(N * N);
    let ink = 0, tot = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const xa = Math.floor(sx + i * ew / N), xb = Math.max(xa + 1, Math.floor(sx + (i + 1) * ew / N)), ya = Math.floor(sy + j * eh / N), yb = Math.max(ya + 1, Math.floor(sy + (j + 1) * eh / N));
      let t = 0, n = 0; for (let y = ya; y < yb; y++) for (let x = xa; x < xb; x++) { if (x < 0 || y < 0 || x >= w || y >= pic.h) { t += 1; n++; continue; } t += g[y * w + x]; n++; } v[j * N + i] = t / n;
    }
    for (let y = Math.floor(sy); y < sy + eh; y++) for (let x = Math.floor(sx); x < sx + ew; x++) { if (x >= 0 && y >= 0 && x < w && y < pic.h && g[y * w + x] < 0.5) ink++; tot++; }
    let lum = 0; for (let i = 0; i < v.length; i++) lum += v[i];
    return { v, ink: ink / Math.max(1, tot), lum: lum / v.length, ew, eh, solid: solidInk(pic, sx, sy, ew, eh, cw), solid2: solidInk(pic, sx, sy, ew, eh, cw * 2) };   // solid2: twice the erosion, only the filled body of a piece stays (the thick outline of a white piece on a hatched square does not)
  }
  /* how much of the square is solid ink: pixels whose whole neighbourhood is dark. Thin lines (a white piece's outline, the hatching of a dark
     square) disappear; the filled body of a black piece stays. This tells Black from White far better than the average darkness does. */
  function solidInk(pic, sx, sy, ew, eh, cw) {
    const { w, h, g } = pic, R = Math.max(1, Math.round(cw * 0.035)), x0 = Math.floor(sx), y0 = Math.floor(sy), W = Math.max(1, Math.floor(ew)), H = Math.max(1, Math.floor(eh));
    const m = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const X = x0 + x, Y = y0 + y; m[y * W + x] = X >= 0 && Y >= 0 && X < w && Y < h && g[Y * w + X] < 0.45 ? 1 : 0; }
    const a = new Uint8Array(W * H); for (let y = 0; y < H; y++) { let run = 0; for (let x = 0; x < W; x++) { run = m[y * W + x] ? run + 1 : 0; if (run > 2 * R) a[y * W + x - R] = 1; } }
    let n = 0; for (let x = 0; x < W; x++) { let run = 0; for (let y = 0; y < H; y++) { run = a[y * W + x] ? run + 1 : 0; if (run > 2 * R) n++; } }
    return n / (W * H);
  }
  function cells(pic, b) {
    const out = [], oc = occOn ? occupancy(pic, b, { shapes: true }) : null;   /* with the texture test, each square's picture is the piece alone (background set to paper) */
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { const k = cellVec(pic, b, r, c, 0, 0), i = r * 8 + c; out.push({ r, c, dark: (r + c) & 1, v: oc ? oc.clean[i] : k.v, clean: !!oc, ink: k.ink, lum: k.lum, solid: oc ? oc.solid[i] : k.solid, s2: k.solid2, occ: oc ? oc.occ[i] : null, shape: oc ? oc.shapes[i] : null }); }
    if (oc) out.hatch = oc.H;          // hatching strength per square colour [light, dark] (isBoard)
    out.sq = (b.x1 - b.x0) / Math.max(1, b.y1 - b.y0);   // frame width / height (isBoard)
    if (root.PieceReader && root.PieceReader.on()) { try { out.reader = root.PieceReader.readPacked(pic, b); } catch (e) { } }   // the piece reader's own picture reading of the 64 squares (web/js/piece-reader.js; off without its model or with ?reader=0): kept small on the result, read by secondOpinion
    if (clf && oc) out.forEach(c => { if (c.occ > OCC) { const p = root.PieceClf.predict(clf, root.PieceClf.features(c)); c.pw = p.pw; c.pk = p; } });   // learned piece classifier (OFF unless setClassifier got a model): pk = 7 kind probabilities, pw = chance white; nothing reads them yet
    return out;
  }
  /* the learned piece classifier (web/js/piece-clf.js + web/models/piece-clf.json): setClassifier(json) turns it on, setClassifier(null) off; returns whether it is on */
  let clf = null;
  function setClassifier(j) { clf = j && root.PieceClf ? root.PieceClf.decode(j) : null; return !!clf; }
  /* how much of each square is NOT plain square: 64 numbers, about 0 for an empty square, 0.2 or more with a piece on it. Measured against this picture's own
     squares, so lighting and paper tone do not matter. A pixel is background when its local average is near its square colour's usual level and, on hatched
     squares, the hatching runs through it (hatching = parallel lines: little change along them, a lot across). A white piece on a hatched square is blank paper
     inside an outline, so its average is close to the hatching's, but it has no hatching. */
  function boxMean(w, h, g, R) {
    const I = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) { let s = 0; for (let x = 0; x < w; x++) { s += g[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + s; } }
    const m = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const x0 = Math.max(0, x - R), x1 = Math.min(w, x + R + 1), y0 = Math.max(0, y - R), y1 = Math.min(h, y + R + 1);
      m[y * w + x] = (I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0)); }
    return m;
  }
  function occupancy(pic, b, opt) {
    const X0 = Math.max(1, Math.floor(b.x0)), Y0 = Math.max(1, Math.floor(b.y0)), w = Math.min(pic.w - 1, Math.ceil(b.x1)) - X0, h = Math.min(pic.h - 1, Math.ceil(b.y1)) - Y0;
    if (w < 16 || h < 16) return null;
    const g = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) g[y * w + x] = pic.g[(Y0 + y) * pic.w + X0 + x];
    const cw = w / 8, ch = h / 8, R = Math.max(2, Math.round(cw * 0.06)), a = new Float32Array(w * h), bb = new Float32Array(w * h);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const v = g[y * w + x], d1 = Math.abs(v - g[(y - 1) * w + x + 1]), d2 = Math.abs(v - g[(y + 1) * w + x + 1]); a[y * w + x] = d2 - d1; bb[y * w + x] = d1 - d2; }
    const m = boxMean(w, h, g, R), ma = boxMean(w, h, a, R), mb = boxMean(w, h, bb, R), I = 0.12, m2 = boxMean(w, h, g, Math.max(1, Math.round(cw * 0.02)));   // m2: small blur, for squares with no hatching
    const px = (r, c, f) => { for (let y = Math.ceil((r + I) * ch); y < (r + 1 - I) * ch; y++) for (let x = Math.ceil((c + I) * cw); x < (c + 1 - I) * cw; x++) f(y * w + x); };
    const med = v => { v.sort((p, q) => p - q); return v[v.length >> 1]; };
    const lvl = [[], []], hA = [[], []], hB = [[], []];
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { const k = (r + c) & 1, i = Math.round((r + .5) * ch) * w + Math.round((c + .5) * cw); lvl[k].push(m[i]); hA[k].push(ma[i]); hB[k].push(mb[i]); }
    const bg = [med(lvl[0]), med(lvl[1])], tol = Math.max(0.08, Math.abs(bg[0] - bg[1]) / 2);
    const hm = [0, 1].map(k => { const A = med(hA[k]), B = med(hB[k]); return A >= B ? { m: ma, H: A } : { m: mb, H: B }; });   // hatching direction: / or \
    /* lighting is often uneven across a scan: each square's own background level comes from a flat plane (per square colour) fitted to the median of every
       square's border strip, where pieces seldom reach. Strips that do not fit the plane (a piece reaching the edge) are left out of a second fit. */
    const lev = new Array(64);
    for (const k of [0, 1]) {
      const pts = []; for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { if (((r + c) & 1) !== k) continue; const v = [];
        for (let y = Math.ceil((r + 0.05) * ch); y < (r + 0.95) * ch; y++) for (let x = Math.ceil((c + 0.05) * cw); x < (c + 0.95) * cw; x++) { const fx = x / cw - c, fy = y / ch - r; if (fx < 0.12 || fx > 0.88 || fy < 0.12 || fy > 0.88) v.push(m[y * w + x]); }
        pts.push({ r, c, v: med(v) }); }
      const fitP = ps => { let n = 0, sr = 0, sc = 0, sv = 0, srr = 0, scc = 0, src = 0, srv = 0, scv = 0; ps.forEach(p => { n++; sr += p.r; sc += p.c; sv += p.v; srr += p.r * p.r; scc += p.c * p.c; src += p.r * p.c; srv += p.r * p.v; scv += p.c * p.v; });
        const A = [[n, sr, sc], [sr, srr, src], [sc, src, scc]], B = [sv, srv, scv], det = M => M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]), d = det(A);
        if (Math.abs(d) < 1e-9) return [sv / Math.max(1, n), 0, 0]; return [0, 1, 2].map(j => det(A.map((row, i) => row.map((x, q) => q === j ? B[i] : x))) / d); };
      let P = fitP(pts); const res = pts.map(p => Math.abs(p.v - (P[0] + P[1] * p.r + P[2] * p.c))), cutR = Math.max(0.02, 2.5 * med(res.slice()));
      const keep = pts.filter((p, i) => res[i] <= cutR); if (keep.length >= 8) P = fitP(keep);
      pts.forEach(p => { lev[p.r * 8 + p.c] = P[0] + P[1] * p.r + P[2] * p.c; });
    }
    if (opt && opt.debug) root.DiagramScan._lastH = hm.map(x => x.H).concat(bg, [tol]);
    const out = new Array(64);
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const k = (r + c) & 1, H = hm[k].H > 0.03 ? hm[k].H : 0, hmap = hm[k].m, mk = H ? m : m2; let off = 0, n = 0;   // the big blur smears a thin white outline into flat grey (Shereshevsky)
      px(r, c, i => { n++; if (Math.abs(mk[i] - lev[r * 8 + c]) > tol || (H && hmap[i] < H * 0.4)) off++; });
      out[r * 8 + c] = off / Math.max(1, n);
    }
    if (!opt || !opt.shapes) return out;
    /* the piece's shape: the off-background pixels with everything they enclose filled in (a white piece's blank inside counts). The same piece then has the
       same shape on light and dark squares and in either colour. ink = how much of the shape is solid dark: high for Black, low for White. */
    const S = 16, shapes = [], ink = [], solid = [], area = [], clean = [], J = 0.05;
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const k = (r + c) & 1, H = hm[k].H > 0.03 ? hm[k].H : 0, hmap = hm[k].m, xa = Math.ceil((c + J) * cw), ya = Math.ceil((r + J) * ch), W = Math.max(4, Math.floor((c + 1 - J) * cw) - xa), Hh = Math.max(4, Math.floor((r + 1 - J) * ch) - ya);
      const on = new Uint8Array(W * Hh); for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { const i = (ya + y) * w + xa + x; on[y * W + x] = Math.abs(m[i] - lev[r * 8 + c]) > tol || (H && hmap[i] < H * 0.4) || (!H && g[i] < 0.35) ? 1 : 0; }   // not plain darkness on hatched squares: crisp black hatch lines (Alekhine scan) would stay in the picture
      const seen = new Uint8Array(W * Hh), st = [];          // flood the background in from the square's edge; what it cannot reach is the piece
      for (let x = 0; x < W; x++) { st.push(x, (Hh - 1) * W + x); } for (let y = 0; y < Hh; y++) { st.push(y * W, y * W + W - 1); }
      while (st.length) { const i = st.pop(); if (seen[i] || on[i]) continue; seen[i] = 1; const x = i % W, y = (i / W) | 0; if (x > 0) st.push(i - 1); if (x < W - 1) st.push(i + 1); if (y > 0) st.push(i - W); if (y < Hh - 1) st.push(i + W); }
      const cv = new Float32Array(N * N), cn = new Float32Array(N * N);   // clean: the square at N x N with everything outside the piece set to paper (1)
      const v = new Float32Array(S * S), E = Math.max(1, Math.round(cw * 0.03)); let n = 0, dk = 0, so = 0;
      const dark = (x, y) => x >= 0 && y >= 0 && x < W && y < Hh && g[(ya + y) * w + xa + x] < 0.45, solidAt = (x, y) => { for (let dy = -E; dy <= E; dy++) for (let dx = -E; dx <= E; dx++) if (!dark(x + dx, y + dy)) return false; return true; };   // solid = dark with its whole neighbourhood: thin outlines drop out
      for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { const ci = Math.min(N - 1, (y * N / Hh) | 0) * N + Math.min(N - 1, (x * N / W) | 0); cn[ci]++; cv[ci] += seen[y * W + x] ? 1 : g[(ya + y) * w + xa + x]; if (seen[y * W + x]) continue; n++; if (g[(ya + y) * w + xa + x] < 0.4) dk++; if (solidAt(x, y)) so++; v[Math.min(S - 1, (y * S / Hh) | 0) * S + Math.min(S - 1, (x * S / W) | 0)] += S * S / (W * Hh); }
      for (let i = 0; i < cv.length; i++) cv[i] = cn[i] ? cv[i] / cn[i] : 1;
      { let mx = 0; for (let i = 0; i < cv.length; i++) mx = Math.max(mx, 1 - cv[i]); if (mx > 0.2) for (let i = 0; i < cv.length; i++) cv[i] = Math.max(0, 1 - (1 - cv[i]) / mx); }   // darkest ink = black: a faint print of a piece (thin outline on a hatched square) looks like a strong one
      clean.push(cv); shapes.push(v); ink.push(n ? dk / n : 0); solid.push(n ? so / n : 0); area.push(n / (W * Hh));
    }
    return { occ: out, shapes, ink, solid, area, clean, H: hm.map(x => x.H) };
  }

  /* (?occ=0 in the page address turns the texture test off, to compare with the old behaviour) */
  const OCC = 0.2, occOn = !(typeof location !== 'undefined' && /[?&]occ=0\b/.test(location.search || ''));

  /* is this really a chess board? Dark squares are hatched and light squares are plain, all over, so ink density follows the checker pattern.
     A portrait, a decoration or a page of text does not. */
  function boardKind(cs) {   // "shaded" (squares shaded or hatched), "plain" (only a frame and pieces: weaker evidence, plainOutsized) or null
    const L = [[], []]; cs.forEach(c => L[c.dark].push(c.lum));
    const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1], ml = med(L[0]), md = med(L[1]);
    const lightOk = L[0].filter(x => x > ml - 0.12).length / 32, darkOk = L[1].filter(x => x < ml - 0.06 && x > 0.15).length / 32;   // 0.06: faint, unevenly lit prints (Chess Fundamentals Fig16) only reach about 0.1
    if (ml - md > 0.07 && lightOk >= 0.4 && darkOk >= 0.8) return 'shaded';
    if (ml - md > 0.5 && lightOk >= 0.4 && L[1].filter(x => x < ml - 0.5).length / 32 >= 0.8) return 'shaded';   // solid black squares (Bobby Fischer Teaches Chess): darker than darkOk allows, but a clear checker pattern
    const H = cs.hatch; if (!!H && Math.max(H[0], H[1]) > 0.1 && Math.min(H[0], H[1]) < 0.03 && lightOk >= 0.4) return 'shaded';   // fine light hatching barely darkens a square, but one square colour hatched and the other plain is a board (Woodpecker 2)
    /* a plain framed board: no shading at all (Invisible Chess Moves: the squares are font marks), but a square frame with 3-32 pieces on paper */
    return cs.sq > 0.93 && cs.sq < 1.07 && Math.abs(ml - md) <= 0.07 && lightOk >= 0.6 && cs.filter(c => c.occ > OCC).length >= 3 && cs.filter(c => c.occ > OCC).length <= 32 ? 'plain' : null;
  }
  const isBoard = cs => !!boardKind(cs);
  /* A text page in a square frame passes the plain test (Bobby Fischer Teaches Chess: 144 pages read as boards, which also set the kingless pass off).
     In a book with shaded boards, a plain one far wider than those is a page. items: [{ kind, w: frame width }] -> true for each one to drop.
     shortcut: judged by frame width in pixels, so it needs 10+ shaded boards and pictures of one scale; upgrade if a book mixes scales or is plain boards plus framed pages only */
  const plainOutsized = items => { const s = items.filter(x => x.kind === 'shaded').map(x => x.w).sort((a, b) => a - b); if (s.length < 10) return items.map(() => false); const m = s[s.length >> 1]; return items.map(x => x.kind === 'plain' && x.w > 1.5 * m); };

  /* ---------- small maths ---------- */
  const dist = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) { const d = a[i] - b[i]; s += d * d; } return s / a.length; };
  /* the same, but a piece may sit a little off centre or the picture be a little shifted: the best of every shift up to SHIFT pixels each way */
  /* lim (optional): the caller only cares whether the answer is under lim; a shift whose rows already add up to lim is dropped early, and lim itself comes back when nothing is under it */
  const sdist = (a, b, lim) => {
    const lo = SHIFT, hi = N - SHIFT, area = (hi - lo) * (hi - lo), init = lim == null ? 1e9 : lim * area; let best = init;
    for (let dy = -SHIFT; dy <= SHIFT; dy++) for (let dx = -SHIFT; dx <= SHIFT; dx++) {
      let s = 0; for (let y = lo; y < hi && s < best; y++) { const ra = y * N, rb = (y + dy) * N + dx; for (let x = lo; x < hi; x++) { const d = a[ra + x] - b[rb + x]; s += d * d; } }
      if (s < best) best = s;
    }
    return best === init && lim != null ? lim : best / area;
  };
  const mean = list => { const m = new Float32Array(N * N); list.forEach(v => { for (let i = 0; i < m.length; i++) m[i] += v[i]; }); for (let i = 0; i < m.length; i++) m[i] /= Math.max(1, list.length); return m; };
  const median = arr => { const a = arr.slice().sort((x, y) => x - y); return a[a.length >> 1]; };
  const medianVec = list => { const m = new Float32Array(N * N), col = new Array(list.length); for (let i = 0; i < m.length; i++) { for (let k = 0; k < list.length; k++) col[k] = list[k][i]; m[i] = median(col); } return m; };
  /* two-group split of a list of numbers (Otsu): where the low group ends and the high group starts */
  const split = vals => {
    const a = vals.slice().sort((x, y) => x - y); let best = a[a.length >> 1], bestV = -1;
    for (let k = 1; k < a.length; k++) { if (a[k] === a[k - 1]) continue; let s1 = 0, s2 = 0; for (let i = 0; i < k; i++) s1 += a[i]; for (let i = k; i < a.length; i++) s2 += a[i]; const m1 = s1 / k, m2 = s2 / (a.length - k), v = k * (a.length - k) * (m1 - m2) * (m1 - m2); if (v > bestV) { bestV = v; best = (a[k - 1] + a[k]) / 2; } }
    return best;
  };

  /* ---------- empty or not, seen coarsely ----------
     A hatched or shaded square is full of fine lines that land a little differently in every square, so its blurred 24x24 picture is almost as far from other
     empty squares of its colour as a faint piece (a white piece's outline) is. Averaged over a 6x6 grid the hatching is the same everywhere and a piece still shows.
     (Add ?coarse=0 to the page address to turn this off and get the old behaviour.) */
  const CK = 6; let coarseOn = !(typeof location !== 'undefined' && /[?&]coarse=0\b/.test(location.search || ''));
  const coarse = v => { const n = N / CK, o = new Array(CK * CK).fill(0); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) o[((y / n) | 0) * CK + ((x / n) | 0)] += v[y * N + x] / (n * n); return o; };
  const cdist = (a, b) => { let t = 0; for (let i = 0; i < a.length; i++) { const d = a[i] - b[i]; t += d * d; } return t / a.length; };
  const vmean = list => { const m = new Array(list[0].length).fill(0); list.forEach(v => { for (let i = 0; i < m.length; i++) m[i] += v[i] / list.length; }); return m; };
  const vmedian = list => list[0].map((_, i) => { const c = list.map(v => v[i]).sort((x, y) => x - y); return c[c.length >> 1]; });
  /* the cut between "as plain as the empty squares" and "has something on it": walk up the sorted distances from the plainest and stop at the first big jump */
  function emptyCut(vals) {
    const a = vals.slice().sort((x, y) => x - y), n = a.length; if (n < 8) return null;
    const fl = Math.max(1e-6, a[Math.floor(n * 0.3)]);
    for (let k = Math.max(1, Math.floor(n * 0.3)); k < n; k++) if (a[k] > 3 * (a[k - 1] + fl) && a[k] - a[k - 1] > 0.004) return Math.min(a[k], Math.max(a[k - 1], Math.sqrt((a[k - 1] + fl) * (a[k] + fl)) - fl));
    return null;
  }

  /* ---------- 2 and 3: empties, then groups of occupied squares ---------- */
  function analyze(diagrams) {
    const all = []; diagrams.forEach((d, di) => { const b = d.board || board(d.pic), cs = d.cells || cells(d.pic, b); d.board = b; d.cells = cs; cs.forEach(c => all.push({ d: di, i: c.r * 8 + c.c, c })); });
    const empties = [], occupied = [];
    for (const dark of [0, 1]) {
      const mine = all.filter(x => x.c.dark === dark); if (!mine.length) continue;
      let tpl = medianVec(mine.map(x => x.c.v)), ds, cut;
      for (let it = 0; it < 3; it++) {
        ds = mine.map(x => dist(x.c.v, tpl)); cut = split(ds);
        const em = mine.filter((x, k) => ds[k] <= cut); if (em.length) tpl = mean(em.map(x => x.c.v));
      }
      ds = mine.map(x => dist(x.c.v, tpl)); cut = split(ds);
      let ctpl = null, ccut = null, cds = null;
      if (coarseOn) {
        const cv = mine.map(x => coarse(x.c.v)); ctpl = vmedian(cv); cds = cv.map(v => cdist(v, ctpl)); ccut = emptyCut(cds);
        if (ccut != null) { const em = cv.filter((v, k) => cds[k] <= ccut); if (em.length) { ctpl = vmean(em); cds = cv.map(v => cdist(v, ctpl)); const c2 = emptyCut(cds); if (c2 != null) ccut = c2; } }
      }
      empties[dark] = { tpl, cut, ctpl: ccut != null ? ctpl : null, ccut };
      mine.forEach((x, k) => { x.dist = ds[k]; x.occ = x.c.occ != null ? x.c.occ > OCC : ccut != null ? cds[k] > ccut : ds[k] > cut; if (x.occ) occupied.push(x); });
    }
    /* a piece is not always in the middle of its square (scans shift): cut each occupied square again so the piece's weight is in the centre */
    occupied.forEach(x => {
      if (x.c.clean) return;                          // cleaned squares: the shift-tolerant distance is enough
      const d = diagrams[x.d], tpl = empties[x.c.dark].tpl, v = x.c.v; let sw = 0, sx = 0, sy = 0;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const w = Math.abs(v[j * N + i] - tpl[j * N + i]); if (w > 0.15) { sw += w; sx += w * i; sy += w * j; } }
      if (sw < 1) return; const k0 = cellVec(d.pic, d.board, x.c.r, x.c.c, 0, 0), ox = (sx / sw - (N - 1) / 2) * (k0.ew / N), oy = (sy / sw - (N - 1) / 2) * (k0.eh / N);
      if (Math.abs(ox) < 0.5 && Math.abs(oy) < 0.5) return; x.c.v = cellVec(d.pic, d.board, x.c.r, x.c.c, ox, oy).v;
    });
    return { all, empties, occupied, clusters: cluster(occupied, empties) };
  }

  /* how close squares must look to join a group. Clean printed diagrams (from the PDF converter) need finer groups than old scans, where the same piece
     looks a little different every time. setGrouping('fine' | 'normal'). */
  const GROUPING = { normal: { lead: 0.3, fold: 0.5, merge: 0.4 }, fine: { lead: 0.15, fold: 0.25, merge: 0.15 } };
  let grouping = GROUPING.normal;
  const MF = () => (typeof window !== 'undefined' && window.__CF) || grouping;
  /* leader clustering, then two rounds of moving squares to the nearest group mean. The threshold comes from the data: a fraction of how far the typical occupied square is from empty. */
  function cluster(occ, empties) {
    const out = [];
    for (const dark of [0, 1]) {
      const mine = occ.filter(x => x.c.dark === dark); if (!mine.length) continue;
      const e = empties[dark].tpl, far = median(mine.map(x => dist(x.c.v, e))), thr = far * MF().lead;
      let cl = [];
      mine.forEach(x => { let bi = -1, bd = 1e9; cl.forEach((k, i) => { const d = sdist(x.c.v, k.mean); if (d < bd) { bd = d; bi = i; } }); if (bi >= 0 && bd < thr) { const k = cl[bi]; k.members.push(x); k.mean = mean(k.members.map(m => m.c.v)); } else cl.push({ mean: x.c.v, members: [x] }); });
      for (let round = 0; round < 3; round++) {
        cl.forEach(k => { k.members = []; });
        mine.forEach(x => { let bi = 0, bd = 1e9; cl.forEach((k, i) => { const d = sdist(x.c.v, k.mean); if (d < bd) { bd = d; bi = i; } }); cl[bi].members.push(x); });
        cl = cl.filter(k => k.members.length); cl.forEach(k => { k.mean = mean(k.members.map(m => m.c.v)); });
      }
      cl.forEach(k => { k.dark = dark; k.diagrams = new Set(k.members.map(m => m.d)).size; out.push(k); });
    }
    /* a group of one or two squares is usually a big group seen a little differently: fold it into the nearest big one when it is close */
    for (const dark of [0, 1]) {
      const mine = out.filter(k => k.dark === dark), big = mine.filter(k => k.members.length >= 3);
      if (!big.length) continue; const far = median(occ.filter(x => x.c.dark === dark).map(x => dist(x.c.v, empties[dark].tpl))), lim = far * MF().fold;
      mine.filter(k => k.members.length < 3).forEach(k => {
        let bi = null, bd = 1e9; big.forEach(b => { const d = sdist(k.mean, b.mean); if (d < bd) { bd = d; bi = b; } });
        if (bi && bd < lim) { bi.members.push(...k.members); bi.mean = mean(bi.members.map(m => m.c.v)); k.members = []; }
      });
    }
    /* second pass: any two groups that are close are the same piece. The bigger one takes the smaller. */
    for (const dark of [0, 1]) {
      const mine = out.filter(k => k.dark === dark && k.members.length).sort((a, b) => b.members.length - a.members.length); if (!mine.length) continue;
      const far = median(occ.filter(x => x.c.dark === dark).map(x => dist(x.c.v, empties[dark].tpl)));
      mine.forEach(k => { k.far = far; });
      for (let i = 0; i < mine.length; i++) { const big = mine[i]; if (!big.members.length) continue;
        for (let j = i + 1; j < mine.length; j++) { const k = mine[j]; if (!k.members.length) continue; if (sdist(k.mean, big.mean) < far * MF().merge) { big.members.push(...k.members); k.members = []; } }
        big.mean = mean(big.members.map(m => m.c.v)); }
    }
    const live = out.filter(k => k.members.length); live.forEach(k => { k.diagrams = new Set(k.members.map(m => m.d)).size; });
    return live.sort((a, b) => b.members.length - a.members.length).map((k, id) => { k.id = id; return k; });
  }

  /* ---------- 3b: groups and names for cleaned squares (the texture test is on) ----------
     The cleaned picture of a piece is the same on light and dark squares, so all boards of a book are grouped together, and the groups are named with no help:
       colour = solid ink (Otsu split over the groups);
       kings  = the set of groups of a colour that together show up exactly once in (nearly) every diagram (a group seen twice in one diagram is no king);
       the rest = each group tries every piece and keeps the one that breaks the fewest chess rules and lets the most printed moves play, plus whole-book
       swaps of two kinds (all "rooks" <-> all "bishops" of a colour) that no single group can make on its own.
     Measured on Chess Fundamentals' game diagrams (tools/scan-lab): 33 of 41 boards exact, 99.5% of squares. */
  /* MOVE_WORK: Fast's move-check limit per naming, in moves read by the checks (compileOne's m; deterministic: a busy-time cap made weak books give other
     labels under load; Mastering the End Game Nov 7: repeat gave 3 diagrams more). Leif's PC reads 5.5-9k moves a second in checks (Mastering, My System,
     two benches at once); My System needs 983k uncapped, so 1500000 = about 3-4.5 min. Runs as the unit failed: Predecessors' long game scores cost 56 ms a
     check. MOVE_SAFE_MS (16 min) = a far time safety net only (480 s was hit by Predecessors at 1.48M moves: 3k moves a second there). Query ?work=N, ?movems=N. */
  const GROUP_F = 0.5, FAINT = 0.3, KING_DUP = 0.02, KING_KNOWN = 0.5, KING_FILL = 0.9, NOPIECE = { n: 20, shade: 0.98, many: 0.1, edge: 0.05 }, MERGE_F = 0.15, YIELD_MS = 50, MOVE_MS = 120000, MOVE_SAFE_MS = 8 * MOVE_MS, MOVE_WORK = 2000000, DEEP_REST_MS = 15, KINGLESS_F = 0.5;   // YIELD_MS: longest the page may be busy before a step hands the thread back (a long step froze the tab). MOVE_MS: time limit of the move check per naming in Fast mode (Chess Structures ran 10+ min); Deep mode has none and rests DEEP_REST_MS after every YIELD_MS of work so the page stays usable
  /* marks are not pieces: books draw X's and dots on squares (key squares, where a king may go). sh = 16x16 outline (row 0 = top, 0..1 covered).
     A mark when it is under half a square both ways (no piece is that small), or when its ink fills under MARK_FILL of its own box: an X is mostly gaps
     (bold X about 0.37), real pieces fill 0.53 to 0.86 (Chess Fundamentals, all groups). A flat-base test failed there: its kings are round blobs.
     Big filled circles are not caught (they look like a blob piece). Off unless ?marks=1 until the bench confirms it. */
  const MARK_FILL = 0.45;
  let marksOn = typeof location !== 'undefined' && /[?&]marks=1\b/.test(location.search || '');
  const qn = (k, d) => { const m = typeof location !== 'undefined' && new RegExp('[?&]' + k + '=(\\d+)\\b').exec(location.search || ''); return m ? +m[1] : d; };
  const TUNE = { kinglessSide: qn('kinglessside', 50) / 100, settle: qn('settle', 0), candK: qn('candk', 0), maxGroups: qn('maxgroups', 100), sample: qn('sample', 60) };   // speed knobs (bench: ?sample=0&maxgroups=0 = old behaviour). ON: maxgroups 100 (stop trying finer joins after a try with 100+ groups) and sample 60 (a group is judged by the moves on at most 60 of its diagrams). Nov 7, verified: Chess Fundamentals 68 = 68, Silman 214 = 214 (215 with settle 0), Dvoretsky Deep 259 -> 295, Complete Book of Chess Strategy 77 = 77, Shereshevsky 4 = 4. OFF: settle (a moves round that changes <= N% of the groups ends the climb; 25 saved ~40% time but lost 1 to 3 verified on 2 books), candk (only the K best-by-rules candidates get the move check; K=7 Dvoretsky 282 but Shereshevsky 1 vs 4)
  function markLike(sh) {
    if (!sh || sh.length !== 256) return false; const S = 16, on = (x, y) => sh[y * S + x] >= 0.5;
    let x0 = S, x1 = -1, y0 = S, y1 = -1, n = 0; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (on(x, y)) { n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (x1 < 0 || x1 - x0 < 2 || y1 - y0 < 2) return false;
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    if (w < 8 && h < 8) return true;
    return n / (w * h) < MARK_FILL;
  }
  /* printed square labels ("d5", "c7 c8" on Dvoretsky's key-square diagrams) are ink, not pieces: a shape well under the book's usual piece height (LABEL_DH of
     16 rows below the median over every occupied square, but at least LABEL_MIN of it) and 2+ columns wider than tall is text; its square counts as empty.
     cellsList = every diagram's cells of one book; returns how many squares it emptied. ?labels=0 turns it off. Lab tools/scan-lab/labels.js (Nov 7). */
  const BRK = qn('brk', 0);   // brk=1: in the move check a diagram that breaks the king/pawn rules scores as if every move line after it failed (it cannot play them), not 0. OFF for Leif to decide; Deep Nov 7 (off -> on): Shereshevsky verified 4 -> 1, sane 71 -> 141; My System v3 10 -> 10, sane 362 -> 374; pg-33870 51/68, Silman 214/475, Dvoretsky 292/986 equal
  const LABEL_DH = 3, LABEL_MIN = 0.6, LABEL_SHARE = 0.005; let labelsOn = typeof location !== 'undefined' && /[?&]labels=1\b/.test(location.search || '');   // OFF unless ?labels=1: Deep benches Nov 7 (on vs off): My System v3 verified 7 vs 10, sane 358 vs 362 (flags back-rank pieces at 12-13 of 16 rows); Dvoretsky sane 986 vs 985; pg-33870, Silman equal
  function dropLabels(cellsList) {
    if (!labelsOn) return 0; const S = 16, box = sh => { let x0 = S, x1 = -1, y0 = S, y1 = -1; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (sh[y * S + x] >= 0.5) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return x1 < 0 ? null : { w: x1 - x0 + 1, h: y1 - y0 + 1 }; };
    const occ = []; cellsList.forEach(cs => cs.forEach(c => { const b = c.occ > OCC && c.shape ? box(c.shape) : null; if (b) occ.push({ c, b }); })); if (!occ.length) return 0;
    const med = median(occ.map(x => x.b.h)); let n = 0;
    const hit = occ.filter(({ b }) => b.h <= med - LABEL_DH && b.h >= LABEL_MIN * med && b.w >= b.h + 2); if (hit.length > LABEL_SHARE * occ.length) return 0;   // no clear label band: low wide pieces (Shereshevsky pawns on hatched squares, 5%)
    hit.forEach(({ c }) => { c.occ = 0; n++; }); return n;
  }
  /* a tick that only hands the thread back when YIELD_MS has passed since the last one; returns true when the caller's tick asks to stop */
  const lapOf = (tick, what, nf, rest, sf) => { let last = Date.now(); return async f => { if (Date.now() - last < YIELD_MS) return false; const r = await tick(what, f, nf && nf(), sf); const rs = rest ? rest() : 0; if (rs) await new Promise(k => setTimeout(k, rs)); last = Date.now(); return r; }; };   // sf = () => state for a checkpoint (called only by a tick that wants it)
  /* a checkpoint is only used when the regrouped groups are the same ones (count and sizes): otherwise that grouping starts fresh */
  const groupKey = groups => groups.length + ':' + groups.map(g => g.members.length).join(',');
  const resumeFor = (ck, groups, f) => ck && ck.f === f && ck.key === groupKey(groups) && Array.isArray(ck.lab) && ck.lab.length === groups.length ? ck : null;
  async function groupAll(occ, env) {                     // occ = [{ v, ... }] -> groups [{ mean, members }], biggest first
    const tick = (env && env.tick) || (() => null), lap = lapOf(tick, 'group'), paper = new Float32Array(N * N).fill(1), thr = median(occ.map(x => dist(x.v, paper))) * ((env && env.f) || GROUP_F);
    let cl = [];
    for (let k = 0; k < occ.length; k++) { const x = occ[k]; let bi = -1, bd = 1e9; cl.forEach((g, i) => { const d = sdist(x.v, g.mean, bd); if (d < bd) { bd = d; bi = i; } });
      if (bi >= 0 && bd < thr) { const g = cl[bi]; g.members.push(x); for (let i = 0; i < g.mean.length; i++) g.mean[i] += (x.v[i] - g.mean[i]) / g.members.length; } else cl.push({ mean: Float32Array.from(x.v), members: [x] });
      await lap(k / occ.length / 4); }
    for (let round = 0; round < 3; round++) {
      cl.forEach(g => { g.members = []; });
      for (let k = 0; k < occ.length; k++) { const x = occ[k]; let bi = 0, bd = 1e9; cl.forEach((g, i) => { const d = sdist(x.v, g.mean, bd); if (d < bd) { bd = d; bi = i; } }); cl[bi].members.push(x); await lap((round + 1 + k / occ.length) / 4); }
      cl = cl.filter(g => g.members.length); cl.forEach(g => { g.mean = mean(g.members.map(m => m.v)); });
    }
    /* near-copies (one piece split in two groups, Silman and Shereshevsky) are joined: the closest pair first, while closer than MERGE_F x the join threshold */
    for (;;) { let bi = -1, bj = -1, bd = MERGE_F * thr;
      for (let i = 0; i < cl.length; i++) { for (let j = i + 1; j < cl.length; j++) { const d = sdist(cl[i].mean, cl[j].mean, bd); if (d < bd) { bd = d; bi = i; bj = j; } } await lap(0.75); }
      if (bi < 0) break; const m = cl[bi].members.concat(cl[bj].members); cl.splice(bj, 1); cl[bi] = { mean: mean(m.map(x => x.v)), members: m }; }
    /* last pass without moving the means: every square is then in the group whose mean is closest, so reading a square against the group means later gives the same answer */
    cl.forEach(g => { g.members = []; }); occ.forEach(x => { let bi = 0, bd = 1e9; cl.forEach((g, i) => { const d = sdist(x.v, g.mean, bd); if (d < bd) { bd = d; bi = i; } }); cl[bi].members.push(x); }); cl = cl.filter(g => g.members.length);
    return cl.sort((a, b) => b.members.length - a.members.length);
  }
  /* boards = [{ src }], groups from groupAll with members { d (board index), i (square), solid, occ }.
     env = { compileOne(src, fen) -> { ok, bad, n }, fixed: { groupIndex: signedPiece or 0 }, tick, log }. Returns { lab (signed piece per group, 0 = not a piece), pieces(d) } */
  async function nameGroups(boards, groups, env) {
    let checks = 0, pf = 0, wmNow = false, rdNow = 0, giNow = 0;   // positions checked against the book's moves (shown in the progress, so slow is not mistaken for stuck)
    env = env || {}; let rs = env.resume || null; const log = env.log || (() => { }), tick = env.tick || (() => null), now = env.now || Date.now, cap = env.deep ? Infinity : env.moveMs != null ? env.moveMs : qn('movems', MOVE_SAFE_MS),
      wcap = env.deep ? Infinity : env.moveWork != null ? env.moveWork : qn('work', MOVE_WORK),
      lap = lapOf(tick, 'name', () => checks, () => env.deep && pf >= 0.5 && typeof document !== 'undefined' && !document.hidden ? DEEP_REST_MS : 0, () => ({ wm: wmNow ? 1 : 0, round: rdNow, gi: giNow, lab: lab.slice(), checks })), fixed = env.fixed || {}, co = env.compileOne;
    const memb = boards.map(() => new Array(64).fill(-1)); groups.forEach((g, gi) => g.members.forEach(m => { memb[m.d][m.i] = gi; }));
    const dl = groups.map(g => [...new Set(g.members.map(m => m.d))]);
    const sol = groups.map(g => Math.log10(g.members.reduce((t, m) => t + m.solid, 0) / g.members.length + 1e-3));
    const idx = groups.map((g, i) => i).sort((a, b) => sol[a] - sol[b]); let cut = 0, bs = -1;
    for (let k = 1; k < idx.length; k++) { const A = idx.slice(0, k), B = idx.slice(k), wt = a => a.reduce((t, i) => t + groups[i].members.length, 0), mu = a => a.reduce((t, i) => t + sol[i] * groups[i].members.length, 0) / wt(a); const s = wt(A) * wt(B) * (mu(B) - mu(A)) ** 2; if (s > bs) { bs = s; cut = (sol[idx[k - 1]] + sol[idx[k]]) / 2; } }
    const sign = groups.map((g, i) => fixed[i] ? Math.sign(fixed[i]) : env.signs ? env.signs[i] : sol[i] > cut ? -1 : 1), lab = sign.slice(), locked = groups.map((g, i) => i in fixed);
    groups.forEach((g, i) => { if (locked[i]) lab[i] = fixed[i]; });
    const mark = groups.map((g, i) => { if (!marksOn || locked[i] || !g.members.every(m => m.shape)) return false; const a = new Float32Array(256); g.members.forEach(m => { for (let k = 0; k < 256; k++) a[k] += m.shape[k] / g.members.length; }); return markLike(a); });
    mark.forEach((x, i) => { if (x) lab[i] = 0; }); if (mark.some(x => x)) log('marks (not pieces): ' + mark.filter(x => x).length + ' groups, ' + groups.reduce((t, g, i) => t + (mark[i] ? g.members.length : 0), 0) + ' squares');
    const piecesOf = d => memb[d].map(gi => gi < 0 ? 0 : lab[gi]);
    /* kings first */
    const kOne = [], king = groups.map((g, i) => locked[i] && Math.abs(fixed[i]) === 6), cnt = groups.map(g => { const c = new Map(); g.members.forEach(m => c.set(m.d, (c.get(m.d) || 0) + 1)); return c; });
    for (const s of [1, -1]) {
      let per = new Array(boards.length).fill(0), S = []; groups.forEach((g, gi) => { if (king[gi] && sign[gi] === s) { S.push(gi); cnt[gi].forEach((n, d) => { per[d] += n; }); } });
      const cand = groups.map((g, gi) => gi).filter(gi => { if (locked[gi] || mark[gi] || sign[gi] !== s) return false; const v = [...cnt[gi].values()]; return v.filter(x => x > 1).length <= KING_DUP * v.length; });   // one stray look-alike square must not disqualify the king group (Silman, My System)
      const gain = (gi, per) => { let v = 0; cnt[gi].forEach((n, d) => { v += per[d] === 0 ? (env.kingless ? 0 : 1) : per[d] === 1 ? -4 : -3; }); return v; };
      const grow = (S, per) => { for (;;) { let best = -1, bv = 0; cand.forEach(gi => { if (S.includes(gi)) return; const v = gain(gi, per); if (v > bv) { bv = v; best = gi; } }); if (best < 0) break; S.push(best); cnt[best].forEach((n, d) => { per[d] += n; }); } return per.filter(x => x === 1).length; };
      const S0 = S.slice(), per0 = per.slice(); let one = grow(S, per);
      /* the biggest group first is not always right: a queen drawn one way on most diagrams beats a king drawn two ways (Mastering the Chess Openings Volume 1: queen 52 of 75 diagrams, king 36 + 27). Every other start is tried; one that gives more diagrams exactly one king wins. */
      cand.forEach(gi => { if (S0.includes(gi) || !(gain(gi, per0) > 0)) return; const S2 = S0.concat(gi), p2 = per0.slice(); cnt[gi].forEach((n, d) => { p2[d] += n; }); const o2 = grow(S2, p2); if (o2 > one) { one = o2; S = S2; per = p2; } });
      S.forEach(gi => { king[gi] = true; lab[gi] = 6 * s; }); kOne.push(per.filter(x => x === 1).length);
      log((s > 0 ? 'white' : 'black') + ' kings: ' + S.length + ' groups, exactly one in ' + per.filter(x => x === 1).length + ' of ' + boards.length + ' diagrams');
    }
    /* a king group signed the wrong colour (Chess Strategy (Lasker): 51 white kings of a second print style fall on the black side of the ink cut and were named black knights).
       Once a colour's kings are known in most diagrams (KING_KNOWN), a group of the other colour that is never twice in a diagram and sits (KING_FILL of it) in diagrams still without that king is that king too. */
    if (!env.kingless) [1, -1].forEach((s, si) => {
      const per = new Array(boards.length).fill(0); groups.forEach((g, gi) => { if (king[gi] && sign[gi] === s) cnt[gi].forEach((n, d) => { per[d] += n; }); });
      if (per.filter(x => x === 1).length < KING_KNOWN * boards.length) return;
      for (;;) { let best = -1, bv = 2; groups.forEach((g, gi) => { if (king[gi] || locked[gi] || mark[gi] || sign[gi] === s || (env.signs && env.signs[gi])) return; let fill = 0, twice = false; cnt[gi].forEach((n, d) => { if (n > 1) twice = true; if (!per[d]) fill++; }); if (!twice && fill >= KING_FILL * cnt[gi].size && fill > bv) { bv = fill; best = gi; } });
        if (best < 0) break; king[best] = true; sign[best] = s; lab[best] = 6 * s; cnt[best].forEach((n, d) => { per[d] += n; }); log((s > 0 ? 'white' : 'black') + ' kings: group ' + best + ' (' + bv + ' diagrams) was signed the other colour, taken as king'); }
      kOne[si] = per.filter(x => x === 1).length;
    });
    const penalty = pcs => {
      const n = {}; let pen = 0; pcs.forEach((p, i) => { if (!p) return; n[p] = (n[p] || 0) + 1; if (Math.abs(p) === 1 && (i < 8 || i >= 56)) pen += 2; });
      const c = p => n[p] || 0; [1, -1].forEach(s => { const k = c(6 * s); pen += k > 1 ? (k - 1) * 3 : k === 0 && !env.kingless ? 1 : 0; pen += Math.max(0, c(s) - 8) * 2 + Math.max(0, c(5 * s) - 1) * 0.7 + Math.max(0, pcs.filter(p => Math.sign(p) === s).length - 16) * 2;   /* <= 16 pieces a side: a white group named black breaks it (Alekhine) */ [2, 3, 4].forEach(t => { pen += Math.max(0, c(t * s) - 2) * 0.7; }); });
      const wk = pcs.indexOf(6), bk = pcs.indexOf(-6); if (wk >= 0 && bk >= 0 && Math.abs((wk >> 3) - (bk >> 3)) <= 1 && Math.abs((wk & 7) - (bk & 7)) <= 1) pen += 3;
      return pen;
    };
    const hasMoves = [], nL = []; for (const b of boards) { nL.push(co ? co(b.src, '4k3/8/8/8/8/8/8/4K3 w - - 0 1').n || 0 : 0); hasMoves.push(nL[nL.length - 1] > 0); if (await lap(0)) return null; }   // nL = move lines after the diagram
    const oneKingEach = pcs => { let w = 0, b = 0; for (let i = 0; i < 64; i++) { const p = pcs[i]; if (p === 6) w++; else if (p === -6) b++; else if (Math.abs(p) === 1 && (i < 8 || i >= 56)) return false; } return w === 1 && b === 1; };
    const memo = new Map(); let busy = 0, work = 0;   // busy = ms spent inside move checks (only a safety net now); work = runs compiled by the move checks: Fast's cap counts this, so the same book gives the same labels on any machine and under any load
    const moveScore = d => { if (!hasMoves[d]) return 0; const pcs = piecesOf(d); if (!oneKingEach(pcs)) return BRK ? -3 * nL[d] : 0; const f = fenOf(pcs), key = d + '|' + f; if (memo.has(key)) return memo.get(key);
      checks++; const t1 = now(), a = co(boards[d].src, f); work += 1 + (a.m != null ? a.m : a.n || 0); let v = a.ok * 10 - a.bad * 3; if (a.ok === 0) { const t = co(boards[d].src, fenOf(turned(pcs))); work += 1 + (t.m != null ? t.m : t.n || 0); v = Math.max(v, t.ok * 10 - t.bad * 3); } busy += now() - t1; memo.set(key, v); return v; };
    /* start squares: members on a back rank count for rook (a/h), knight (b/g), bishop (c/f), queen (d/e); on rank 2/7 for pawn. Any way up. Rules alone
       cannot tell N, B and R apart when the moves don't help (OCR'd text): this tips it. */
    const homeN = groups.map(g => { const h = [0, 0, 0, 0, 0, 0]; g.members.forEach(m => { const r = m.i >> 3, f = Math.min(m.i & 7, 7 - (m.i & 7));
      if (r === 0 || r === 7) h[[4, 2, 3, 5][f]]++; else if (r === 1 || r === 6) h[1]++; }); return h; });
    const hint = gi => { const k = Math.abs(lab[gi]); return k >= 1 && k <= 5 ? homeN[gi][k] : 0; };
    /* outlines: a white and a black piece of one kind have the same filled outline, only the fill differs. A group whose outline clearly matches one group of
       the other colour (nearest under half the next) should share its kind. Rules alone can't tell a lone rook from a queen (Silman: white rooks were read as queens). */
    const S2 = 256, shp = groups.map(g => { if (!g.members.every(m => m.shape)) return null; const a = new Float32Array(S2); g.members.forEach(m => { for (let k = 0; k < S2; k++) a[k] += m.shape[k] / g.members.length; }); return a; });
    const odist = (a, b) => { let best = 1e9; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { let s = 0; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = a[y * 16 + x] - b[Math.min(15, Math.max(0, y + dy)) * 16 + Math.min(15, Math.max(0, x + dx))]; s += d * d; } if (s < best) best = s; } return best; };
    const pairs = [], pairOf = groups.map(() => []), near = groups.map((g, gi) => { if (!shp[gi] || g.members.length < 5) return null;
      const o = groups.map((h, hj) => hj).filter(hj => shp[hj] && sign[hj] === -sign[gi] && groups[hj].members.length >= 5).map(hj => ({ hj, d: Math.sqrt(odist(shp[gi], shp[hj])) })).sort((a, b) => a.d - b.d);
      return o.length && (o.length < 2 || o[0].d < 0.5 * o[1].d) ? o[0].hj : null; });
    near.forEach((hj, gi) => { if (hj == null || hj < gi || near[hj] !== gi) return; const p = [gi, hj, Math.min(groups[gi].members.length, groups[hj].members.length)]; pairs.push(p); pairOf[gi].push(p); pairOf[hj].push(p); });   // each the other's clear nearest only
    let useP = true; const pairS = p => useP && Math.abs(lab[p[0]]) === Math.abs(lab[p[1]]) ? p[2] : 0;
    let halt = false, tm0 = 0, timeUp = false, capBy = '';   // tm0/timeUp: the move check stops at MOVE_MS and keeps the best labels so far   // pf = progress shown while a move check runs; halt = the caller asked to stop (move checks are skipped, the next check returns null)
    const sumOver = async (ds, wm) => { let t = 0; for (const d of ds) { t += -penalty(piecesOf(d)) * 4 + (wm && !halt && !timeUp ? moveScore(d) : 0); if (wm && (work > wcap || busy > cap)) { if (!timeUp) capBy = work > wcap ? 'work limit' : 'time limit'; timeUp = true; } if (wm && !halt && await lap(pf)) halt = true; } return t; };
    const smp = dl.map(list => { const w = list.filter(d => hasMoves[d]); return !TUNE.sample || w.length <= TUNE.sample ? list : Array.from({ length: TUNE.sample }, (x, i) => w[Math.floor(i * w.length / TUNE.sample)]); });   // a group in hundreds of diagrams is judged by the moves on an even sample of them
    const total = async (gi, wm) => await sumOver(wm ? smp[gi] : dl[gi], wm) + hint(gi) + pairOf[gi].reduce((t, p) => t + pairS(p), 0);
    const all = async wm => await sumOver(boards.map((b, d) => d), wm) + groups.reduce((t, g, gi) => t + hint(gi), 0) + pairs.reduce((t, p) => t + pairS(p), 0);
    const faint = groups.map(g => median(g.members.map(m => m.occ)) < FAINT);
    /* no single piece kind: three or more in one diagram (only pawns can), yet also on the first or last row (pawns cannot), and only ever on one square shade:
       an empty hatched square that looked occupied (Chess Strategy (Lasker): 172 of them were one group named white bishop). Such a group may be named nothing when the rules or the moves score better that way. */
    const noPiece = groups.map((g, gi) => { const n = g.members.length; if (n < NOPIECE.n || king[gi] || locked[gi]) return false; let dark = 0, edge = 0; g.members.forEach(m => { if (((m.i >> 3) + (m.i & 7)) & 1) dark++; if (m.i < 8 || m.i >= 56) edge++; });
      let many = 0; cnt[gi].forEach(k => { if (k > 2) many++; }); return Math.max(dark, n - dark) >= NOPIECE.shade * n && many >= NOPIECE.many * cnt[gi].size && edge >= NOPIECE.edge * n; });
    if (noPiece.some(x => x)) log('no single piece kind (may be nothing): groups ' + noPiece.map((x, i) => x ? i : -1).filter(i => i >= 0).join(', '));
    /* a group's score only depends on its own label and the labels of the groups it shares a diagram with (or is paired with), so a later round skips a group whose neighbours have not changed since it was last tried (same answer, less time) */
    const nb = groups.map((g, gi) => { const s = new Set(); dl[gi].forEach(d => memb[d].forEach(j => { if (j >= 0 && j !== gi) s.add(j); })); pairOf[gi].forEach(p => s.add(p[0] === gi ? p[1] : p[0])); return [...s]; });
    const chgAt = groups.map(() => 0), seenAt = groups.map(() => -1); let clock = 0;
    const swapKinds = async (wm, round) => {
      let any = 0;   // each swap is judged on the diagrams, hints and pairs it touches only (the rest of the total is the same before and after)
      for (let a = 1; a <= 5; a++) for (let b = a + 1; b <= 5; b++) for (const sc of [0, 1, -1]) {
        const keep = lab.slice(); lab.forEach((p, gi) => { if (locked[gi] || (sc && Math.sign(p) !== sc)) return; const k = Math.abs(p); if (k === a) lab[gi] = b * Math.sign(p); else if (k === b) lab[gi] = a * Math.sign(p); });
        const nw = lab.slice(), chg = lab.map((p, gi) => gi).filter(gi => nw[gi] !== keep[gi]), set = a => { for (let i = 0; i < lab.length; i++) lab[i] = a[i]; };
        if (chg.length) { const U = [...new Set(chg.flatMap(gi => dl[gi]))], PS = [...new Set(chg.flatMap(gi => pairOf[gi]))], part = async () => await sumOver(U, wm) + chg.reduce((t, gi) => t + hint(gi), 0) + PS.reduce((t, p) => t + pairS(p), 0);
          set(keep); const b0 = await part(); set(nw); const v = await part(); if (wm && timeUp) { set(keep); return any; } if (v > b0 + 1e-9) { any++; chg.forEach(gi => { chgAt[gi] = ++clock; }); } else set(keep); }
        pf = (wm ? 0.5 : 0) + Math.min(0.49, round / 16); if (halt || await lap(pf)) return null;
      }
      return any;
    };
    const lab0 = lab.slice(); if (rs) { rs.lab.forEach((p, i) => { if (!locked[i]) lab[i] = p; }); checks = rs.checks || 0; }
    let staged = false;
    const ascend = async () => { for (const wm of [false, true]) for (let round = 0; round < 8; round++) {
      if (rs && (wm ? 1 : 0) * 8 + round < rs.wm * 8 + rs.round) continue; wmNow = wm; rdNow = round;
      if (wm && !staged) { staged = true; log('rules only: rule-clean ' + boards.filter((b, d) => !penalty(piecesOf(d))).length); if (env.onStage) await env.onStage({ stage: 'rules', lab: lab.slice(), cut }); }
      if (wm && !tm0) tm0 = now(); if (wm && timeUp) break;
      if (!round) seenAt.fill(-1);
      let changed = round ? await swapKinds(wm, round) : 0; if (changed === null) return null;
      for (let gi = 0; gi < groups.length; gi++) {
        giNow = gi; if (king[gi] || locked[gi] || mark[gi]) continue; if (seenAt[gi] >= 0 && chgAt[gi] <= seenAt[gi] && nb[gi].every(j => chgAt[j] <= seenAt[gi])) continue; const g = groups[gi], cur = lab[gi]; let best = cur, bv = await total(gi, wm);
        const cl = []; for (let k = 1; k <= 5; k++) for (const s of [sign[gi], -sign[gi]]) if (k * s !== cur) cl.push({ p: k * s, pen: s !== sign[gi] ? 2 * g.members.length : 0 });
        if (wm && TUNE.candK) { for (const c of cl) { lab[gi] = c.p; c.r = await total(gi, false) - c.pen; } cl.sort((a, b) => b.r - a.r); cl.length = Math.min(cl.length, TUNE.candK); }   // the move check only tries the candidates the rules like best
        for (const c of cl) { lab[gi] = c.p; const v = await total(gi, wm) - c.pen; if (v > bv + 1e-9) { bv = v; best = c.p; } }
        if ((faint[gi] || noPiece[gi]) && cur !== 0) { lab[gi] = 0; const v = await total(gi, wm); if (v > bv + 1e-9) { bv = v; best = 0; } }
        if (wm && timeUp) { lab[gi] = cur; break; }   // this group's scores are half with moves, half without: keep what it had
        lab[gi] = best; if (best !== cur) { changed++; chgAt[gi] = ++clock; } seenAt[gi] = ++clock;
        pf = (wm ? 0.5 : 0) + Math.min(0.49, round / 16 + gi / groups.length / 16); if (halt || await lap(pf)) return null;   // tick returning true = stop
      }
      log((wm ? 'moves' : 'rules') + ' round ' + round + ': ' + changed + ' changed, ' + checks + ' checks, work ' + work + ', busy ' + Math.round(busy / 1000) + ' s' + (wm && timeUp ? ' (' + capBy + ')' : ''));
      if (wm && timeUp) break;
      if (changed * 100 <= (wm ? TUNE.settle : 0) * groups.length) break;   // moves round: a few changes (settle % of the groups) count as settled, so the checking round that finds nothing new is skipped
    } return true; };
    /* tuned per book: name once with the outline term and once without, and keep the one that scores better on what both share (rules, moves, start
       squares) plus balance: over a whole book there are about as many white rooks as black ones, and so on. The outline term is right where the book's text
       is misread (Silman's OCR turned rooks into "Q"); without it is better where the outlines mislead (My System). */
    const shared = async () => { const was = useP; useP = false; const n = {}; groups.forEach((g, gi) => { const p = lab[gi]; if (Math.abs(p) >= 1 && Math.abs(p) <= 5) n[p] = (n[p] || 0) + g.members.length; });
      let bal = 0; for (let k = 1; k <= 5; k++) bal += Math.abs((n[k] || 0) - (n[-k] || 0)); const v = await all(true) - bal; useP = was; return v; };
    if (!(await ascend())) return null;
    rs = null;   // a checkpoint is only for the first climb
    if (pairs.length) { const withP = lab.slice(), sW = await shared(); useP = false; for (let i = 0; i < lab.length; i++) lab[i] = lab0[i]; if (!(await ascend())) return null;
      const sN = await shared(); if (halt) return null; log('outline term: with ' + Math.round(sW) + ', without ' + Math.round(sN)); if (sW >= sN) for (let i = 0; i < lab.length; i++) lab[i] = withP[i]; }
    return { lab, cut, pieces: piecesOf, hasMoves, kingsOk: Math.min(kOne[0], kOne[1]), kOne, clean: boards.filter((b, d) => !penalty(piecesOf(d))).length };   // clean = diagrams that break no rule; cut = log10 solid ink line between White and Black
  }

  /* the join threshold tuned per book: start at GROUP_F and go finer while under 90% of the diagrams get exactly one king of each colour and break no
     rule (a coarse grouping mixes pieces: Thinkers' Calculation Training 2 finds its kings at 0.35, not 0.5; Cognitive Chess put every white piece but the king in
     one group). Keeps the best try (most rule-clean diagrams, then kings). -> { groups, R } (R null = stopped) */
  async function groupAndName(boards, occ, env) {
    let best = null;
    const FS = [GROUP_F, 0.35, 0.25, 0.18]; let ck = env.resume;
    for (const f of ck && FS.includes(ck.f) ? FS.slice(FS.indexOf(ck.f)) : FS) {
      if (env.onTry) env.onTry(FS.indexOf(f), FS.length, f);
      const groups = await groupAll(occ, { tick: env.tick, f }), fixed = env.fixedOf ? env.fixedOf(groups) : {}; if (env.onGroups) env.onGroups(groups, f);
      const R = await nameGroups(boards, groups, Object.assign({}, env, { fixed, resume: resumeFor(ck, groups, f), onStage: s => env.onStage && !best && env.onStage(Object.assign({ groups, f }, s)) })); ck = null;
      if (!R) return { groups, R: null };
      if (!best || R.clean > best.R.clean || (R.clean === best.R.clean && R.kingsOk > best.R.kingsOk)) { best = { groups, R, f }; if (env.onStage) await env.onStage({ stage: 'done', groups, f, lab: R.lab, cut: R.cut }); }
      (env.log || (() => { }))('grouping ' + f + ': ' + groups.length + ' groups, one king each colour in ' + R.kingsOk + ', rule-clean ' + R.clean + ' of ' + boards.length);
      if (R.kingsOk >= 0.9 * boards.length && R.clean >= 0.9 * boards.length) break;
      if (TUNE.maxGroups && groups.length > TUNE.maxGroups) break;   // already shattered into 100+ groups: a finer join only makes more (Shereshevsky: 467 and 801 groups took 640 s of 814 and won nothing)
    }
    /* colour classes (Think Like a Grandmaster: outline pieces on hatched squares, 12 groups where 24 are needed, white pieces with heavy bases named black by the solid-ink line):
       when the grouping above leaves under half the diagrams rule-clean, the squares are split in two by a wide-erosion solid ink (s2: only a filled body is left, Otsu), each class is grouped on its own
       (its own distance-to-paper scale) and named with the class as the colour; kept only when more diagrams come out rule-clean. */
    if (best && best.R.clean < 0.5 * boards.length && occ.length > 100 && occ.every(m => m.s2 != null) && !env.resume) {
      const cut = split(occ.map(m => m.s2)), lo = occ.filter(m => m.s2 <= cut), hi = occ.filter(m => m.s2 > cut);
      if (lo.length >= 0.15 * occ.length && hi.length >= 0.15 * occ.length) for (const f of FS) {
        const a = await groupAll(lo, { tick: env.tick, f }), b = await groupAll(hi, { tick: env.tick, f }), groups = a.concat(b), signs = a.map(() => 1).concat(b.map(() => -1));
        const R = await nameGroups(boards, groups, Object.assign({}, env, { fixed: {}, signs, resume: null, onStage: null })); if (!R) return { groups: best.groups, R: null };
        (env.log || (() => { }))('colour classes ' + f + ': ' + groups.length + ' groups, one king each colour in ' + R.kingsOk + ', rule-clean ' + R.clean + ' of ' + boards.length);
        if (R.clean > best.R.clean || (R.clean === best.R.clean && R.kingsOk > best.R.kingsOk)) best = { groups, R, f, signs };
        if (R.kingsOk >= 0.9 * boards.length && R.clean >= 0.9 * boards.length) break;
        if (TUNE.maxGroups && groups.length > TUNE.maxGroups) break;
      }
    }
    /* kingless fallback (pawn-structure books): most diagrams have no king, so rerun the best grouping where a missing king is no fault and none is invented; kept only if more diagrams come out rule-clean */
    /* gate: a colour with exactly one king on kinglessSide of the diagrams means the book has kings (Invisible Chess Moves: black found on 320 of 347, white only on 140) */
    const oneSide = best ? Math.max(...best.R.kOne) : 0, gated = best && best.R.kingsOk < KINGLESS_F * boards.length && oneSide > TUNE.kinglessSide * boards.length; if (gated) (env.log || (() => { }))('kingless pass skipped: one ' + (best.R.kOne[1] >= best.R.kOne[0] ? 'black' : 'white') + ' king on ' + oneSide + ' of ' + boards.length + ' diagrams');
    if (best && best.R.kingsOk < KINGLESS_F * boards.length && !gated) { const log = env.log || (() => { }), K = await nameGroups(boards, best.groups, Object.assign({}, env, { kingless: true, fixed: env.fixedOf ? env.fixedOf(best.groups) : {}, signs: best.signs, resume: null, onStage: null }));
      if (!K) return { groups: best.groups, R: null }; const keep = K.clean > best.R.clean; log('kingless pass: rule-clean ' + K.clean + ' vs ' + best.R.clean + (keep ? ', kept' : ', not kept')); if (keep) best = { groups: best.groups, R: K, f: best.f, signs: best.signs }; }
    return best;
  }

  /* ---------- 4: the model: templates by piece and square colour ---------- */
  const newModel = () => ({ v: 1, n: N, empty: [null, null], cut: [0, 0], cempty: [null, null], ccut: [null, null], temps: [] });       // temps: { p (signed piece), dark, vec, n }
  /* name a group: every square in it becomes an example of that piece */
  function label(model, clusters, names) {                                                   // names: { clusterId: signedPiece, or -99 = not a piece (counts as empty) }
    clusters.forEach(k => {
      const p = names[k.id];
      if (p === -99) model.temps.push({ p: 0, dark: k.dark, vec: k.mean, n: k.members.length, junk: true });         // noise that is not a piece
      else if (!p) model.temps.push({ p: UNKNOWN, dark: k.dark, vec: k.mean, n: k.members.length });                    // not named yet: squares that look like this are reported, not guessed
      else addTemplate(model, p, k.dark, k.members.map(m => m.c.v));
    });
    return model;
  }
  function addTemplate(model, p, dark, vecs) {
    let t = model.temps.find(x => x.p === p && x.dark === dark);
    if (!t) { t = { p, dark, vec: mean(vecs), n: vecs.length }; model.temps.push(t); return t; }
    const m = mean(vecs), tot = t.n + vecs.length; for (let i = 0; i < t.vec.length; i++) t.vec[i] = (t.vec[i] * t.n + m[i] * vecs.length) / tot; t.n = tot; return t;
  }
  function setEmpties(model, an) { [0, 1].forEach(d => { if (an.empties[d]) { model.empty[d] = an.empties[d].tpl; model.cut[d] = an.empties[d].cut; if (an.empties[d].ccut != null) { model.cempty = model.cempty || [null, null]; model.ccut = model.ccut || [null, null]; model.cempty[d] = an.empties[d].ctpl; model.ccut[d] = an.empties[d].ccut; } } }); return model; }

  /* ---------- 5: reading a diagram ---------- */
  /* each square: the closest of {empty, templates for that colour of square}. margin = how much closer than the second best (small = check it). */
  function classify(cs, model, opt) {
    const pieces = new Array(64).fill(0), margin = new Array(64).fill(1), unsure = [], alts = new Array(64).fill(null), ranked = new Array(64).fill(null);   // ranked[i] = [{ p, cost }] the other pieces, best first; cost = how much worse than the pick (0..1, like margin)
    cs.forEach(c => {
      const i0 = c.r * 8 + c.c;
      if (c.occ != null && c.occ <= OCC) { pieces[i0] = 0; margin[i0] = 1; alts[i0] = []; return; }   /* the texture test says empty (see occupancy) */
      const cE = c.occ == null && coarseOn && model.cempty && model.cempty[c.dark] && model.ccut && model.ccut[c.dark] != null;      // the model knows the coarse test: it decides empty or not
      if (cE ? cdist(coarse(c.v), model.cempty[c.dark]) <= model.ccut[c.dark] : (model.empty[c.dark] && model.cut[c.dark] && dist(c.v, model.empty[c.dark]) <= model.cut[c.dark])) { pieces[i0] = 0; margin[i0] = 1; alts[i0] = []; return; }   /* as plain as the book's empty squares: empty, whatever the pieces look like */
      const opts = []; if (model.empty[c.dark] && !cE && c.occ == null) opts.push({ p: 0, d: sdist(c.v, model.empty[c.dark]) });
      model.temps.forEach(t => { if (t.dark === c.dark) opts.push({ p: t.p, d: sdist(c.v, t.vec) }); });
      if (!opts.length) return; opts.sort((a, b) => a.d - b.d);
      const best = opts[0]; const second = opts.find(o => o.p !== best.p), mg = second ? (second.d - best.d) / (second.d + best.d + 1e-9) : 1, i = c.r * 8 + c.c;
      if (best.p === UNKNOWN) { pieces[i] = 0; margin[i] = 0; unsure.push(i); return; }           /* looks like a group nobody has named yet: leave it empty and say so */
      pieces[i] = best.p; margin[i] = mg; if (mg < 0.25) unsure.push(i);
      const seen = new Set([best.p]); alts[i] = []; ranked[i] = []; opts.forEach(o => { if (o.p !== UNKNOWN && !seen.has(o.p)) { seen.add(o.p); ranked[i].push({ p: o.p, cost: (o.d - best.d) / (o.d + best.d + 1e-9) }); if (alts[i].length < 3) alts[i].push(o.p); } });
    });
    const rel = reliability(cs, pieces, margin, model, opt), uns = model.v === 2 ? rel.map((x, i) => i).filter(i => rel[i] < 1).sort((a, b) => rel[a] - rel[b]) : unsure;   // cleaned path: unsure = the low-reliability squares, least sure first
    const why = rel.why.slice(); uns.forEach(i => { if (!why[i]) why[i] = 'look'; });   // why[i]: which test made the square unsure (filled, look, colour); the old margin list (v1) and a group nobody named are look cases
    return { occ64: cs.slice().sort((a, b) => a.r * 8 + a.c - b.r * 8 - b.c).map(c => c.occ), pieces, margin, unsure: uns, rel, why, alts, ranked, fen: fenOf(pieces), score: Math.min.apply(null, margin) };
  }
  /* how sure each square's reading is, 0..1 (1 = sure): the smallest of three margins, each scaled so its "close call" line is 1:
       occupancy: how far the texture test was from its empty/occupied line (REL.OB);
       look: how much closer the square is to its pick than to the nearest template of another piece (classify margin, REL.MC);
       colour: how far the square's own solid ink is from the book's white/black line, on the side of the colour it was given (REL.CB; model.ink from nameGroups). */
  const REL = { OB: 0.03, MC: 0.2, CB: 0.2, CO: 0.3 };
  function reliability(cs, pieces, margin, model, opt) {
    const o = Object.assign({}, REL, opt || {}), ink = o.cut != null ? o.cut : model.ink, rel = new Array(64).fill(1), why = new Array(64).fill(null);   // why[i]: the test that gave the lowest number (filled, look, colour), null when the square is sure; a tie keeps the first
    cs.forEach(c => { const i = c.r * 8 + c.c, p = pieces[i]; let r = 1, w = null; const take = (t, name) => { if (t < r) { r = t; w = name; } };
      if (c.occ != null) take(Math.abs(c.occ - OCC) / o.OB, 'filled');
      if (p) { take(margin[i] / o.MC, 'look'); if (ink != null && c.solid != null) take(Math.max(0, ((Math.log10(c.solid + 1e-3) - ink) * (p < 0 ? 1 : -1) + o.CO) / o.CB), 'colour'); }
      rel[i] = Math.max(0, Math.min(1, r)); why[i] = rel[i] < 1 ? w : null; });
    rel.why = why; return rel;
  }
  /* ---------- 5b: asking the reader, and its answers ----------
     The book reader asks about the unsure squares one at a time and saves the answers as fixes = { e4: 'N' | 'n' | '.' } (case = colour, '.' = empty),
     named on the saved FEN, which may be the picture turned round. Fixed squares are per-square truths: they keep their answer on every re-read. */
  const ASK_CAP = 4, ALT_GAP = 0.05, PL = '.pnbrqk';
  const letterOf = p => p > 0 ? PL[p].toUpperCase() : p < 0 ? PL[-p] : '.', pieceOf = ch => ch === '.' ? 0 : (ch === ch.toUpperCase() ? 1 : -1) * PL.indexOf(ch.toLowerCase());
  const sqName = i => 'abcdefgh'[i & 7] + (8 - (i >> 3)), fenPieces = f => { const a = []; for (const ch of String(f).split(' ')[0]) { if (ch === '/') continue; if (/\d/.test(ch)) for (let k = 0; k < +ch; k++) a.push(0); else a.push(pieceOf(ch)); } return a; };
  /* fixes + the saved FEN they were named on -> { square index on the picture: signed piece }. Which way round: the saved FEN's occupied squares against the
     texture test (c.occ), as printed and turned; the better fit wins, a tie counts as printed. */
  function fixesOnPicture(cells, fixes, fen) {
    const out = {}; if (!fixes) return out; let turn = false;
    if (fen && cells.every(c => c.occ != null)) { const a = fenPieces(fen), occ = new Array(64); cells.forEach(c => { occ[c.r * 8 + c.c] = c.occ > OCC; });
      if (a.length === 64) { const miss = f => f.reduce((n, p, i) => n + ((p !== 0) !== occ[i]), 0); turn = miss(a.slice().reverse()) < miss(a); } }
    Object.keys(fixes).forEach(s => { const ch = fixes[s]; if (!/^[a-h][1-8]$/.test(s) || !/^[pnbrqkPNBRQK.]$/.test(ch)) return; const i = (8 - +s[1]) * 8 + 'abcdefgh'.indexOf(s[0]); out[turn ? 63 - i : i] = pieceOf(ch); });
    return out;
  }
  const withFixes = (pieces, fix) => { const out = pieces.slice(); Object.keys(fix || {}).forEach(i => { out[i] = fix[i]; }); return out; };
  /* what the reader saves for a board. r = classify() of it, pieces = the final reading (after repairs and fixes), fix = fixesOnPicture, turn = the saved
     FEN is the picture turned round -> { unsureSq: at most ASK_CAP square names, least sure first, never a fixed one; unsureAlt: { square: the next-best
     reading } where there is a clear one (the runner-up beats the third by ALT_GAP, or the first reading when a repair changed it); unsureWhy: { square: the test that
     made it unsure: 'filled' (is a piece there at all), 'look' (which piece), 'colour' (white or black) }; fixes: named on the saved FEN }.
     unsureAlt stays as it was for every cause: the linker and textPick use it. The card (book-reader) shows it only for a 'look' square. */
  function askList(r, pieces, fix, turn) {
    fix = fix || {}; const nm = i => sqName(turn ? 63 - i : i), alt = {}, fixes = {}, why = {};
    const order = r.unsure.filter(i => !(i in fix)).sort((a, b) => r.rel[a] - r.rel[b] || r.margin[a] - r.margin[b]).slice(0, ASK_CAP);
    order.forEach(i => { let a = null; const k = r.ranked[i];
      if (r.pieces[i] !== pieces[i]) a = r.pieces[i]; else if (k && k[0] && (!k[1] || k[1].cost > k[0].cost + ALT_GAP)) a = k[0].p;
      if (a != null && a !== pieces[i] && a !== UNKNOWN) alt[nm(i)] = letterOf(a);
      const w = r.why && r.why[i]; if (w) why[nm(i)] = r.pieces[i] !== pieces[i] ? 'look' : w; });   // a square a repair changed: the other reading is the question, so look
    Object.keys(fix).forEach(i => { fixes[nm(+i)] = letterOf(fix[i]); });
    /* squares the texture test says hold a piece, named like unsureSq: the text pick may not empty them (Nov 21: it emptied a white pawn and a white knight with no flag).
       Hidden on unsureAlt (not saved, not listed) because that object is what reaches textPick. */
    if (r.occ64) Object.defineProperty(alt, 'occupied', { value: r.occ64.map((o, i) => o > OCC ? nm(i) : null).filter(Boolean), enumerable: false });
    return { unsureSq: order.map(nm), unsureAlt: alt, unsureWhy: why, fixes: Object.keys(fixes).length ? fixes : undefined };
  }
  /* ---------- 6: repair by the rules ----------
     A reading that breaks the rules of chess is certainly wrong somewhere (no king, two kings, a pawn on the first or last row, too many pieces).
     The wrong square is most likely one that was a close call, so: try the cheapest set of at most REPAIR_DEPTH squares to give the next-best piece, and
     keep it only when the total "worse than the pick" cost stays under REPAIR_MAX and the result breaks no rule. Readings that pass are never touched. */
  const REPAIR_MAX = qn('repmax', 60) / 100, REPAIR_DEPTH = qn('repdepth', 3), REPAIR_POOL = qn('reppool', 40);   // bench switches ?repmax=<percent> ?repdepth= ?reppool=
  let repairOn = !(typeof location !== 'undefined' && /[?&]rules=0\b/.test(location.search || ''));
  const repairMax = () => (typeof window !== 'undefined' && window.__REPAIR_MAX != null) ? window.__REPAIR_MAX : REPAIR_MAX;
  function ruleBreaks(pcs) {                                   // 0 = the reading passes (same test as the bench's "sane")
    let wk = 0, bk = 0, wp = 0, bp = 0, wn = 0, bn = 0, bad = 0;
    for (let i = 0; i < 64; i++) { const v = pcs[i]; if (!v) continue; if (v > 0) wn++; else bn++; if (v === 6) wk++; else if (v === -6) bk++; else if (v === 1) { wp++; if (i < 8 || i >= 56) bad++; } else if (v === -1) { bp++; if (i < 8 || i >= 56) bad++; } }
    return bad + Math.abs(wk - 1) + Math.abs(bk - 1) + Math.max(0, wp - 8) + Math.max(0, bp - 8) + Math.max(0, wn - 16) + Math.max(0, bn - 16);
  }
  /* pieces = classify().pieces, ranked = classify().ranked. -> { pieces, cost, changes } for the cheapest legal repair, or null (already fine, or none cheap enough) */
  function repairRules(pieces, ranked, opt) {
    opt = opt || {}; const max = opt.max != null ? opt.max : repairMax(), depth = opt.depth || REPAIR_DEPTH;
    if (!ruleBreaks(pieces)) return null;
    const options = [];
    for (let i = 0; i < 64; i++) if (pieces[i] && ranked[i]) ranked[i].forEach(o => { if (o.cost <= max) options.push({ i, p: o.p, cost: o.cost }); });
    options.sort((a, b) => a.cost - b.cost); options.length = Math.min(options.length, REPAIR_POOL);
    let best = null; const cur = pieces.slice();
    const go = (from, left, cost, used) => {
      if (best && cost >= best.cost) return;
      if (used.length && !ruleBreaks(cur)) { best = { cost, changes: used.slice() }; return; }
      if (!left) return;
      for (let k = from; k < options.length; k++) {
        const o = options[k]; if (used.some(u => u.i === o.i) || cost + o.cost > max) continue;
        const was = cur[o.i]; cur[o.i] = o.p; used.push({ i: o.i, from: was, to: o.p }); go(k + 1, left - 1, cost + o.cost, used); used.pop(); cur[o.i] = was;
      }
    };
    go(0, depth, 0, []);
    const rec = { src: opt.src, breaks: ruleBreaks(pieces), cost: best ? best.cost : null, n: best ? best.changes.length : 0 };
    if (opt.log) opt.log.push(rec);
    if (!best) return null;
    const out = pieces.slice(); best.changes.forEach(c => { out[c.i] = c.to; }); return { pieces: out, cost: best.cost, changes: best.changes };
  }
  /* ---------- 6b: the material rule and the colour referee ----------
     materialBreaks: per side, the pieces beyond one queen and two each of R/B/N (a promotion each) need a missing pawn; more than the pawns missing = a board
     that cannot happen (two black queens and 8 black pawns). -> how many sides (0..2). legal = the rule test and the material test both clear.
     Colour referee, per book: references for each piece kind AND each square colour (white mean, black mean of log10 solid ink and of the wide-erosion solid ink),
     taken from squares the scan is sure of (colourSamples). HARD CONDITION (Leif, Nov 10): a piece on a dark square is compared ONLY with dark-square
     references, one on a light square ONLY with light-square ones, never mixed, not even as a fallback: too few references on that colour = judge() says null.
     A kind with under minKind examples on a side borrows from all kinds on the SAME square colour (needs minAll a side). colourFix flips colours on one board:
     use 1 = the board breaks the rules or the material rule: the cheapest one or two flips that make it legal, each backed (not contradicted by contra) by the references;
     use 2 = a legal board: a square whose own measures are clearly (margin) on the other colour's side and whose flip keeps the board legal (at most max2 squares).
     use 3 (Nov 18) = a legal board with one kind over its start count on one side and under it on the other (two black queens, no white one; a third black rook, one white):
     one of them was read in the wrong colour, or in the wrong kind (a rook read as a queen), so only a piece the references do not contradict (contra) may turn, and only when the book's moves
     ask for it (opt.play(pieces) -> a score: the one flip that plays best and better than the board as read; no opt.play = no flip). ?colour3=0 = off. Bench Nov 18: Logical Chess Move by Move
     lines 2,772 -> 2,794, boards with two queens of one colour 52 -> 22. Tried and dropped: the moves free to turn any piece (Think Like a Grandmaster lost 8 lines: a right black queen turned)
     and the references alone picking (same book: 5 of 5 turned rooks read as queens, measures 3.8 to 5.7; the right turns in Logical Chess measured 1.6 to 9.0, so no margin separates them).
     Use 1 is ON (bench Nov 10: Amateur's Mind impossible boards 22 -> 13, links +6, controls unmoved; ?colour1=0 = off). Use 2 is OFF (?colour2=1): it flipped 6 right boards on pg-33870 (game truth 51 -> 46 exact) and lost 5 linked lines on Think Like a Grandmaster; the caller keeps a flip only when the book's moves do not play worse. */
  const COLOUR = { use1: qn('colour1', 1), use2: qn('colour2', 0), use3: qn('colour3', 1), ver: qn('colourver', 1), minKind: 8, minAll: 30, contra: 1, margin: 3, max2: 2, sdFloor: 0.03 };
  function materialBreaks(pcs) {
    let n = 0; [1, -1].forEach(s => { const c = {}; for (let i = 0; i < 64; i++) if (pcs[i] * s > 0) c[pcs[i] * s] = (c[pcs[i] * s] || 0) + 1;
      if (Math.max(0, (c[5] || 0) - 1) + Math.max(0, (c[4] || 0) - 2) + Math.max(0, (c[2] || 0) - 2) + Math.max(0, (c[3] || 0) - 2) > 8 - (c[1] || 0)) n++; }); return n;
  }
  const legal = pcs => !ruleBreaks(pcs) && !materialBreaks(pcs);
  const legalVer = pcs => legal(pcs) || (pcs.indexOf(6) < 0 && pcs.indexOf(-6) < 0 && ruleBreaks(pcs) === 2 && !materialBreaks(pcs));   // may be marked verified: a legal board, or a part-board print with no king at all (a pawn structure) that breaks nothing else (Leif, Nov 11)
  const colourFeat = c => Number.isFinite(c.solid) && Number.isFinite(c.s2) ? [Math.log10(c.solid + 1e-3), Math.log10(c.s2 + 1e-3)] : null;
  /* items = [{ cells, pieces, verified, typed }] -> [{ p, dark, f }]: both kings of a board with one king each, every piece of a rule-clean verified board, every piece of a typed board */
  function colourSamples(items) {
    const out = []; items.forEach(it => { const kn = s => it.pieces.filter(p => p === 6 * s).length, one = kn(1) === 1 && kn(-1) === 1, pcs = it.typed || (it.verified && legal(it.pieces) ? it.pieces : null);
      it.cells.forEach(c => { const f = colourFeat(c), i = c.r * 8 + c.c, p = pcs ? pcs[i] : one && Math.abs(it.pieces[i]) === 6 ? it.pieces[i] : 0; if (f && p) out.push({ p, dark: c.dark, f }); }); });
    return out;
  }
  function colourRefs(samples, cfg) {
    const o = Object.assign({}, COLOUR, cfg || {}), acc = {};
    samples.forEach(s => { if (!s.f) return; const side = s.p > 0 ? 'w' : 'b'; [s.dark + side + Math.abs(s.p), s.dark + side + '*'].forEach(k => { const a = acc[k] = acc[k] || { n: 0, s: s.f.map(() => 0), q: s.f.map(() => 0) }; a.n++; s.f.forEach((x, j) => { a.s[j] += x; a.q[j] += x * x; }); }); });
    const sdOf = {}; [0, 1].forEach(d => { let dof = 0; const ss = [0, 0]; Object.keys(acc).forEach(k => { if (k[0] != d || k[2] === '*' || acc[k].n < 2) return; const a = acc[k]; dof += a.n - 1; a.s.forEach((x, j) => { ss[j] += a.q[j] - x * x / a.n; }); }); if (dof > 0) sdOf[d] = ss.map(x => Math.max(Math.sqrt(Math.max(0, x) / dof), o.sdFloor)); });
    /* judge(kind, dark, f) -> distance to the black reference minus distance to the white one, in sd units (> 0 = nearer White), or null when this square colour has too few references */
    const judge = (kind, dark, f) => {
      let w = acc[dark + 'w' + kind], b = acc[dark + 'b' + kind]; if (!(w && b && w.n >= o.minKind && b.n >= o.minKind)) { w = acc[dark + 'w*']; b = acc[dark + 'b*']; if (!(w && b && w.n >= o.minAll && b.n >= o.minAll)) return null; }
      const sd = sdOf[dark]; if (!sd || !f) return null; const dist = a => Math.sqrt(f.reduce((t, x, j) => t + Math.pow((x - a.s[j] / a.n) / sd[j], 2), 0)); return dist(b) - dist(w);
    };
    return { judge, n: Object.keys(acc).reduce((t, k) => t + (k[2] === '*' ? acc[k].n : 0), 0) };
  }
  /* -> { pieces, changes: [{ i, from, to, use }] } or null. opt = { use1, use2, use3, locked: { square: any } (never flipped), play: pieces -> score (use 3), contra, margin, max2 } */
  function colourFix(pieces, cells, refs, opt) {
    const o = Object.assign({}, COLOUR, opt || {}), lock = o.locked || {}, by = {}; cells.forEach(c => { by[c.r * 8 + c.c] = c; });
    const occ = []; for (let i = 0; i < 64; i++) if (pieces[i] && !(i in lock)) occ.push(i);
    const z = {}; occ.forEach(i => { const c = by[i], s = c && colourFeat(c) ? refs.judge(Math.abs(pieces[i]), c.dark, colourFeat(c)) : null; z[i] = s == null ? null : (pieces[i] > 0 ? -s : s); });   // z > 0: the references back the other colour
    const flipped = set => { const t = pieces.slice(); set.forEach(i => { t[i] = -t[i]; }); return t; }, change = (set, use) => ({ pieces: flipped(set), changes: set.map(i => ({ i, from: pieces[i], to: -pieces[i], use, z: z[i] })) });
    if (!legal(pieces)) {
      if (!o.use1) return null; const cand = occ.filter(i => z[i] != null && z[i] >= -o.contra), sets = [], st = o.stat; if (st) { st.illegal++; st.judged += occ.filter(i => z[i] != null).length; st.occ += occ.length; st.cand += cand.length; st.zs.push(occ.filter(i => z[i] != null).map(i => Math.round(z[i] * 10) / 10)); }
      for (let a = 0; a < cand.length; a++) if (legal(flipped([cand[a]]))) sets.push([cand[a]]);
      if (!sets.length) for (let a = 0; a < cand.length; a++) for (let b = a + 1; b < cand.length; b++) if (legal(flipped([cand[a], cand[b]]))) sets.push([cand[a], cand[b]]);   // shortcut: two flips at most, a third wrong colour is left to the reader
      if (!sets.length) return null; if (st) st.sets++; const sc = s => s.reduce((t, i) => t + z[i], 0); sets.sort((x, y) => sc(y) - sc(x));
      if (sets.length > 1 && sc(sets[0]) - sc(sets[1]) < 1e-9) return null;   // two equally backed flips: no guess
      return change(sets[0], 1);
    }
    if (o.use3) for (const k of [5, 4, 3, 2]) for (const s of [1, -1]) {   // shortcut: one flip a board, the first kind that is over; a second wrong colour is left to the reader
      const n = t => pieces.filter(p => p === t).length, start = k === 5 ? 1 : 2; if (!(n(k * s) > start && n(-k * s) < start)) continue;
      const cand = occ.filter(i => pieces[i] === k * s && z[i] != null && z[i] >= -o.contra && legal(flipped([i])));
      if (o.play && cand.length) { const base = o.play(pieces), sc = cand.map(i => ({ i, v: o.play(flipped([i])) })).sort((a, b) => b.v - a.v); if (sc[0].v > base && (sc.length < 2 || sc[0].v > sc[1].v)) return change([sc[0].i], 3); }   // two that play equally well: no guess
    }
    if (!o.use2) return null; const set = [], cur = pieces.slice();
    occ.filter(i => z[i] != null && z[i] > o.margin).sort((a, b) => z[b] - z[a]).forEach(i => { if (set.length >= o.max2) return; const t = cur.slice(); t[i] = -t[i]; if (legal(t)) { cur[i] = t[i]; set.push(i); } });
    return set.length ? change(set, 2) : null;
  }
  /* ---------- 7: a second reader votes on the unsure squares ----------
     Nearest neighbours instead of the group means: the piece most common among the VOTE.K closest SURE squares (rel 1) of other boards, on the cleaned
     square pictures. It speaks only on squares the first reader was unsure of, and a square changes only when VOTE.SHARE of the neighbours agree and the
     reading breaks no more rules than before (one king each, pawns, at most 1 queen and 2 R/B/N a side unless already).
     LAB ONLY, not used by the app: in tools/scan-lab/vote.js (Nov 1) it made more boards worse than better by their own moves (Silman 4 better / 7 worse,
     Shereshevsky 3 / 8, Chess Fundamentals 0 / 1). A reader on the filled outlines (c.shape) was worse still. Kept for further tries. */
  const VOTE = { K: 7, SHARE: 0.85, PER: 60 };
  /* reads = [{ cells, pieces, rel }] for every board of the book -> the sure examples per piece kind (at most VOTE.PER each, spread over the book) */
  function voteRef(reads, opt) {
    const o = Object.assign({}, VOTE, opt || {}), by = {};
    reads.forEach((rd, d) => rd.cells.forEach(c => { const i = c.r * 8 + c.c, p = rd.pieces[i]; if (p && rd.rel[i] >= 1) (by[p] = by[p] || []).push({ d, v: c.v }); }));
    const ex = []; Object.keys(by).forEach(p => { const a = by[p], n = Math.min(o.PER, a.length); for (let j = 0; j < n; j++) ex.push(Object.assign({ p: +p }, a[Math.floor(j * a.length / n)])); });
    return { ex };
  }
  const countsOk = (pcs, was) => { const n = a => { const c = {}; a.forEach(p => { if (p) c[p] = (c[p] || 0) + 1; }); return c; }, a = n(pcs), b = n(was);
    return [1, -1].every(s => [[5, 1], [4, 2], [3, 2], [2, 2]].every(([k, m]) => (a[k * s] || 0) <= Math.max(m, b[k * s] || 0))); };
  /* d = this board's index in reads, rel = classify().rel -> { pieces, changes: [{ i, from, to }] } or null (nothing changed) */
  function vote(cells, pieces, rel, ref, d, opt) {
    const o = Object.assign({}, VOTE, opt || {}), cur = pieces.slice(), changes = [];
    if (!ref || !ref.ex.length) return null;
    const order = rel.map((x, i) => i).filter(i => rel[i] < 1 && cur[i]).sort((a, b) => rel[a] - rel[b]);
    for (const i of order) {
      const c = cells.find(x => x.r * 8 + x.c === i); if (!c || !(c.occ > OCC)) continue;
      const nn = ref.ex.filter(e => e.d !== d).map(e => ({ p: e.p, s: sdist(c.v, e.v) })).sort((a, b) => a.s - b.s).slice(0, o.K); if (nn.length < o.K) continue;
      const cnt = {}; nn.forEach(e => { cnt[e.p] = (cnt[e.p] || 0) + 1; }); const p = +Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0]; if (cnt[p] < o.SHARE * o.K || p === cur[i]) continue;
      const t = cur.slice(); t[i] = p; if (ruleBreaks(t) > ruleBreaks(cur) || !countsOk(t, cur)) continue;
      changes.push({ i, from: cur[i], to: p }); cur[i] = p;
    }
    return changes.length ? { pieces: cur, changes } : null;
  }
  /* ---------- 8: the text under a diagram picks its doubtful squares ----------
     fen = the board as read; u = { sq: unsure squares, least sure first, alt: { sq: runner-up letter } }; score(fen) = runs under the diagram that play from it.
     Candidates: every mix of the first 4 unsure squares as the scan's piece / the runner-up / empty (at most 80 boards), and with opt.one (a board with no
     unsure squares whose first line fails on its first move) every single square as any piece or empty. Only boards that keep the rules (one king a side,
     no pawn on rank 1/8, the side not to move not in check; opt.side, else either side may move). The pick: the candidates with the most runs playing, more
     than opt.base (the board as read); among them the fewest changed squares (a change the text never touches is not proven); exactly one left, else null.
     -> { fen, fixes: { sq: letter ('.' = empty) }, ok } or null. Never a guess: a tie is null. */
  /* Picture decides (Leif, Nov 21: "the lines are to help assist the scanner not decide for it"). With opt.picture an unsure square may only be set to its listed alternative
     (the picture's own second reading), never to a piece the picture does not hold; the caller (book-scan) turns a one-square find into a flag, not a change. */
  /* the picture's own first reading at a square of the saved FEN (turn = the saved FEN is the picture turned round) -> a letter, '.' = empty */
  const pictureLetter = (r, turn, s) => { const i = (8 - +s[1]) * 8 + s.charCodeAt(0) - 97; return letterOf(r.pieces[turn ? 63 - i : i]); };
  /* what the card keeps when the text touched squares: a = askList result (names on the saved FEN), changed = { square: the picture's reading } for squares the text
     set to its own choice, suggest = { square: the text's reading } for squares it only suggests (one-square search). Every such square stays in the unsure list,
     cause 'text', the other reading as the alternative (changed: the picture's; suggest: the text's). At most ASK_CAP squares: the text's come first. */
  function textMarks(a, changed, suggest) {
    const add = (s, alt, front) => { a.unsureSq = a.unsureSq.filter(q => q !== s); a.unsureSq[front ? 'unshift' : 'push'](s); a.unsureWhy[s] = 'text'; if (alt != null) a.unsureAlt[s] = alt; else delete a.unsureAlt[s]; };
    Object.keys(changed || {}).forEach(s => add(s, changed[s], false)); Object.keys(suggest || {}).forEach(s => add(s, suggest[s], true));
    const mine = new Set(Object.keys(changed || {}).concat(Object.keys(suggest || {}))); while (a.unsureSq.length > ASK_CAP) { let k = a.unsureSq.length - 1; while (k > 0 && mine.has(a.unsureSq[k])) k--; const [d] = a.unsureSq.splice(k, 1); delete a.unsureAlt[d]; delete a.unsureWhy[d]; }
    return a;
  }
  /* the piece reader as a second picture opinion (web/js/piece-reader.js). cells = cells() result (cells.reader), placement = the saved FEN's board part, turn = the saved FEN is the picture turned round.
     -> [{ sq, i, scanner, read, second, conf }] for every square where the reader's top choice differs from the saved letter (sq named on the saved FEN, i = picture index). Never changes the board. [] without a reader reading. */
  function secondOpinion(cells, placement, turn) {
    const rd = cells && cells.reader; if (!rd) return []; const CL = 'PNBRQKpnbrqk.', fen = []; String(placement || '').split(' ')[0].split('/').forEach(r => { for (const ch of r) { if (/[1-8]/.test(ch)) for (let k = 0; k < +ch; k++) fen.push('.'); else fen.push(ch); } }); if (fen.length !== 64) return [];
    const out = []; for (let i = 0; i < 64; i++) { const j = turn ? 63 - i : i, sc = fen[j], rl = CL[rd.top[i]]; if (rl !== sc) out.push({ sq: sqName(j), i, scanner: sc, read: rl, second: CL[rd.second[i]], conf: rd.conf[i] / 255 }); }
    return out;
  }
  /* the reader's disputes go on the saved record: every disputed square joins the unsure list with cause 'reader' and the reader's letter as the other answer, AFTER the scanner's own (and the text's) flags; no cap for these squares (the reader is a different opinion, hiding one would hide a wrong square). A square the scanner already asked keeps its cause and alternative; the reader's letter goes on a.readerAlt for every disputed square. The scanner's letter is never changed. */
  function readerMarks(a, dis) {
    if (!dis || !dis.length) return a; a.readerAlt = a.readerAlt || {};
    dis.forEach(d => { a.readerAlt[d.sq] = d.read; if (a.unsureSq.includes(d.sq)) return; a.unsureSq.push(d.sq); a.unsureWhy[d.sq] = 'reader'; a.unsureAlt[d.sq] = d.read; });
    return a;
  }
  const PICK_SQ = 4, PICK_LET = ['.', 'P', 'N', 'B', 'R', 'Q', 'K', 'p', 'n', 'b', 'r', 'q', 'k'];
  function textPick(fen, u, score, opt) {
    opt = opt || {}; const parts = String(fen).split(' '), g0 = parts[0].split('/').map(r => r.replace(/\d/g, d => '.'.repeat(+d)).split(''));
    if (g0.length !== 8 || g0.some(r => r.length !== 8)) return null;
    const at = s => [8 - +s[1], s.charCodeAt(0) - 97], fenG = g => [g.map(r => r.join('')).join('/').replace(/\.+/g, m => m.length)].concat(parts.slice(1)).join(' ');
    const legal = g => { const pl = g.map(r => r.join('')).join('/'), n = ch => pl.split(ch).length - 1; if (n('K') !== 1 || n('k') !== 1 || /[pP]/.test(g[0].join('') + g[7].join(''))) return false;
      const C = root.Chess; if (!C || !C.Pos) return true;
      return (opt.side ? [opt.side] : ['w', 'b']).some(sd => { try { const a = fenG(g).split(' '); a[1] = sd; a[2] = '-'; a[3] = '-'; const p = new C.Pos().setFen(a.join(' ')); return !p.inCheck(-p.side); } catch (e) { return false; } }); };
    const full = new Set(u && u.alt && u.alt.occupied || []), cands = [], sqs = (u && u.sq || []).filter(s => /^[a-h][1-8]$/.test(s)).slice(0, PICK_SQ);
    if (sqs.length) { let combos = [[]];
      sqs.forEach(s => { const [r, c] = at(s), a = u.alt && u.alt[s], o = opt.picture ? [...new Set([g0[r][c]].concat(/^[pnbrqkPNBRQK.]$/.test(a || '') ? [a] : []))] : [...new Set([g0[r][c], /^[pnbrqkPNBRQK.]$/.test(a || '') ? a : '.', '.'])].filter(p => p !== '.' || g0[r][c] === '.' || !full.has(s));   combos = [].concat(...combos.map(cb => o.map(p => cb.concat(p)))); });
      combos.forEach(cb => { const g = g0.map(r => r.slice()), fixes = {}; cb.forEach((p, k) => { const [r, c] = at(sqs[k]); if (g[r][c] !== p) fixes[sqs[k]] = p; g[r][c] = p; }); if (Object.keys(fixes).length) cands.push({ g, fixes }); }); }
    else if (opt.one) for (let i = 0; i < 64; i++) for (const p of PICK_LET) { const r = i >> 3, c = i & 7; if (g0[r][c] === p || (p === '.' && full.has('abcdefgh'[c] + (8 - r)))) continue; const g = g0.map(x => x.slice()); g[r][c] = p; cands.push({ g, fixes: { ['abcdefgh'[c] + (8 - r)]: p } }); }
    let top = [], best = opt.base || 0;
    for (const cd of cands) { if (!legal(cd.g)) continue; const f = fenG(cd.g), s = score(f); if (!(s > (opt.base || 0))) continue; if (s > best || !top.length) { best = s; top = [{ fen: f, fixes: cd.fixes, ok: s }]; } else if (s === best) top.push({ fen: f, fixes: cd.fixes, ok: s }); }
    if (!top.length) return null;
    const nf = t => Object.keys(t.fixes).length, least = Math.min(...top.map(nf)); top = top.filter(t => nf(t) === least);
    return top.length === 1 ? top[0] : null;
  }
  /* ---------- 9: boards proposed by the learned classifier (needs setClassifier; off otherwise) ----------
     Per occupied square the classifier gives kind x colour readings (pk = 7 kinds, pw = chance white). Squares the scan's own reading shares with the
     classifier's top reading at 0.9 or more are left alone; with opt.global the classifier's own top board is the start, not the scan's; on the others (at most CLFS.SQ, the most doubtful) the top CLFS.OPT readings, scan's own included,
     are combined (beam: at most CLFS.CAP boards by likelihood) and only boards that break no rule are kept (one king a side, no pawn on rank 1/8, at most
     8 pawns, 16 pieces: ruleBreaks = 0, a constraint, not a hint). -> [{ pieces, lp, changes: [{ i, from, to }] }] best first, the scan's own board first when it
     is legal. The caller ranks them by the book's moves (book-scan.js finish). */
  const CLFS = { SURE: 0.9, OPT: 3, SQ: 8, CAP: 500 };
  const clfOn = () => !!clf;
  function clfReadings(c) {
    const r = [{ p: 0, pr: c.pk[0] }]; for (let k = 1; k <= 6; k++) { r.push({ p: k, pr: c.pk[k] * c.pw }); r.push({ p: -k, pr: c.pk[k] * (1 - c.pw) }); }
    return r.sort((a, b) => b.pr - a.pr);
  }
  function clfCandidates(cells, pieces, opt) {
    const o = Object.assign({}, CLFS, opt || {}), dbt = [];
    if (o.global) { pieces = new Array(64).fill(0); cells.forEach(c => { if (c.pk && c.occ > OCC) pieces[c.r * 8 + c.c] = clfReadings(c)[0].p; }); o.SQ = o.SQ === CLFS.SQ ? 12 : o.SQ; }   // global: start from the classifier's own top reading of every occupied square, whatever the scan said
    cells.forEach(c => { if (!c.pk || !(c.occ > OCC)) return; const i = c.r * 8 + c.c, rd = clfReadings(c), own = rd.find(x => x.p === pieces[i]), ownPr = own ? own.pr : 1e-4;
      if (rd[0].p === pieces[i] && rd[0].pr >= o.SURE) return;
      const opts = rd.slice(0, o.OPT).filter(x => x.pr > 0.01); if (!opts.some(x => x.p === pieces[i])) opts.push({ p: pieces[i], pr: Math.max(1e-4, ownPr) });
      dbt.push({ i, doubt: 1 - ownPr, opts }); });
    dbt.sort((a, b) => b.doubt - a.doubt); dbt.length = Math.min(dbt.length, o.SQ);
    let beam = [{ pieces: pieces.slice(), lp: 0, changes: [] }];
    dbt.forEach(d => { const next = []; beam.forEach(b => d.opts.forEach(x => { const pcs = b.pieces.slice(); pcs[d.i] = x.p; next.push({ pieces: pcs, lp: b.lp + Math.log(Math.max(1e-4, x.pr)), changes: x.p === pieces[d.i] ? b.changes : b.changes.concat({ i: d.i, from: pieces[d.i], to: x.p }) }); }));
      next.sort((a, b) => b.lp - a.lp); beam = next.slice(0, o.CAP); });
    return beam.filter(b => !ruleBreaks(b.pieces)).sort((a, b) => b.lp - a.lp);
  }
  /* classifier-first board (CLF3). Start from the scan's occupancy with every piece read by the classifier alone (top kind, colour from pw; dm = a decoded
     PieceClf model, or null when the cells already carry pk / pw), then clfCandidates makes it legal. check(pieces) -> { ok, bad } = how the book's own runs play
     from that board, base the same for the scan's board. Kept only when it plays at least as well as the scan's board (strictly better when the scan's board is legal).
     -> { legal: a legal board exists, best: { pieces, ok, bad } or null } */
  function clfFirst(cells, pieces, check, base, dm) {
    if (dm && root.PieceClf) cells.forEach(c => { if (c.occ > OCC) { const p = root.PieceClf.predict(dm, root.PieceClf.features(c)); c.pk = p; c.pw = p.pw; } });
    const start = pieces.slice(); cells.forEach(c => { const i = c.r * 8 + c.c; if (c.pk && pieces[i]) { let k = 1; for (let j = 2; j <= 6; j++) if (c.pk[j] > c.pk[k]) k = j; start[i] = c.pw > 0.5 ? k : -k; } });
    const strict = !ruleBreaks(pieces), cands = clfCandidates(cells, start, { SQ: 12 }).filter(x => x.pieces.every((p, i) => !!p === !!pieces[i]) && x.pieces.some((p, i) => p !== pieces[i])).slice(0, 4);
    let best = null; for (const x of cands) { const r = check(x.pieces); if ((strict ? r.ok > base.ok : r.ok >= base.ok) && r.bad <= base.bad && (!best || r.ok - r.bad > best.ok - best.bad)) best = { pieces: x.pieces, ok: r.ok, bad: r.bad }; if (r.ok > base.ok) break; }
    return { legal: cands.length > 0, best };
  }
  /* which model: scores { default: { legal, played }, hatch: {...} } (counts over the sample); the hatch model only wins by number (more played, or as many and more legal); a tie or a missing score = the shipped one */
  const clfPick = s => s && s.hatch && s.default && (s.hatch.played > s.default.played || (s.hatch.played === s.default.played && s.hatch.legal > s.default.legal)) ? 'hatch' : 'default';
  function fenOf(pieces) {
    const rows = []; for (let r = 0; r < 8; r++) { let s = '', e = 0; for (let c = 0; c < 8; c++) { const p = pieces[r * 8 + c]; if (!p) { e++; continue; } if (e) { s += e; e = 0; } const l = LET[Math.abs(p)]; s += p > 0 ? l.toUpperCase() : l; } if (e) s += e; rows.push(s); }
    return rows.join('/') + ' w - - 0 1';
  }
  /* the same position with the board turned round (diagrams with Black at the bottom) */
  const turned = pieces => pieces.slice().reverse();
  /* the group referee: bishop or knight? The namer tells them apart by start squares and the moves right after a diagram. A puzzle book with its solutions in a key
     at the back gives it neither (Polgar 5334: two white groups named bishop for knight, 3391 of 5314 boards wrong). The whole-book link does see those lines, so:
     link the book on the boards as named and with one colour's bishops and knights swapped; a bishop or knight group is renamed when, among its diagrams whose
     lines play on one of the two boards only, the swapped board wins REF_MIN+ times and REF_X times as often. Only diagrams where it is that colour's one bishop / knight
     group vote (else a right group would be charged with the wins of a wrong one beside it). Never a group a person's positions named (opt.skip).
     compile(figs, alts) -> a BookCompile result. Changes R.lab in place -> the groups renamed. 5334 (Nov 15): 1922 -> 5307 of 5314 boards exact, none broken. */
  const REF_MIN = 5, REF_X = 3;
  async function groupReferee(boards, groups, R, compile, opt) {
    opt = opt || {}; const log = opt.log || (() => { }), skip = opt.skip || {}, flipped = [], rest = opt.tick || (() => null);   // rest: a pause between the whole-book links, so a page with no worker can paint
    const link = arr => { const figs = {}, alts = {}; boards.forEach((b, d) => { const p = arr[d]; if (p.some((x, i) => Math.abs(x) === 1 && (i < 8 || i >= 56))) return; figs[b.src] = fenOf(p); alts[b.src] = fenOf(turned(p)); });   // a pawn on rank 1 or 8 crashes the compile's gap filler (as in BookScan finish)
      const res = compile(figs, alts), ok = {}, figOf = c => !c ? null : c.fig || (c.of != null ? figOf(typeof c.of === 'object' ? c.of : res.ctxs[c.of]) : null);
      res.blocks.forEach(rb => rb.runs.forEach(r => { if (!r.ok || r.square || r.mention || r.lone) return; const f = figOf(res.ctxs[r.ctx]); if (f) ok[f] = (ok[f] || 0) + 1; })); return ok; };
    let base = null;
    /* one question to the book: the groups whose name passes is(), judged against the boards with map() on every piece (one whole-book link) */
    const START = { 5: 1, 4: 2, 3: 2, 2: 2 }, over = p => { const n = {}; let v = 0; p.forEach(x => { if (START[Math.abs(x)] && (n[x] = (n[x] || 0) + 1) > START[Math.abs(x)]) v++; }); return v; };   // pieces past the start count (a second queen, a third rook)
    const judge = async (is, map, word, count) => {
      const cand = groups.map((g, gi) => gi).filter(gi => !(gi in skip) && is(R.lab[gi])); if (!cand.length) return;
      const pcs = boards.map((b, d) => R.pieces(d)); if (!base) { await rest(); base = link(pcs); } await rest();
      const alt = link(pcs.map(p => p.map(map))), per = boards.map(() => new Set()); let any = false, stuck = false; cand.forEach(gi => groups[gi].members.forEach(m => per[m.d].add(gi)));
      cand.forEach(gi => { let keep = 0, swp = 0; new Set(groups[gi].members.map(m => m.d)).forEach(d => { if (per[d].size !== 1) return; const a = base[boards[d].src] || 0, b = alt[boards[d].src] || 0; if (a && !b) keep++; else if (b && !a) swp++; });
        let flip = swp >= REF_MIN && swp >= REF_X * keep, more = 0;
        /* count: the boards may not get worse by the count rule (a rename that leaves two black queens on a board is refused; both() then asks about the whole kind) */
        if (flip && count) { new Set(groups[gi].members.map(m => m.d)).forEach(d => { const p = R.pieces(d), q = p.slice(); groups[gi].members.forEach(m => { if (m.d === d && q[m.i] === R.lab[gi]) q[m.i] = map(q[m.i]); }); more += Math.sign(over(q) - over(p)); }); if (more > 0) { flip = false; stuck = true; } }
        log('group referee: ' + (R.lab[gi] > 0 ? 'white ' : 'black ') + LET[Math.abs(R.lab[gi])] + ' group ' + gi + ' (' + groups[gi].members.length + ' pieces): lines say keep ' + keep + ', ' + word + ' ' + swp + (flip ? ', renamed' : more > 0 ? ', not renamed: ' + more + ' more boards with too many of one piece' : ''));
        if (flip) { R.lab[gi] = map(R.lab[gi]); flipped.push(gi); any = true; } });
      if (any) base = null;   // what comes next is judged on the corrected boards
      return stuck;
    };
    /* a kind named the other colour on both sides (Mastering the Chess Openings Volume 1: the d8 queen white, the d1 queen black): one colour alone cannot be turned (two black queens), so
       one more link with every group of the kind turned; the diagrams with such a piece vote once each, same 5 and 3 to 1, and all its groups are renamed together */
    const both = async k => { const cand = groups.map((g, gi) => gi).filter(gi => !(gi in skip) && Math.abs(R.lab[gi]) === k), on = new Set(); cand.forEach(gi => groups[gi].members.forEach(m => on.add(m.d)));
      const pcs = boards.map((b, d) => R.pieces(d)); if (!base) { await rest(); base = link(pcs); } await rest();
      const alt = link(pcs.map(p => p.map(x => Math.abs(x) === k ? -x : x))); let keep = 0, swp = 0; on.forEach(d => { const a = base[boards[d].src] || 0, b = alt[boards[d].src] || 0; if (a && !b) keep++; else if (b && !a) swp++; });
      const flip = swp >= REF_MIN && swp >= REF_X * keep; log('group referee: every ' + LET[k] + ' group (' + cand.length + '), both colours turned: lines say keep ' + keep + ', turned ' + swp + (flip ? ', renamed' : ''));
      if (flip) { cand.forEach(gi => { R.lab[gi] = -R.lab[gi]; flipped.push(gi); }); base = null; } };
    for (const s of [1, -1]) await judge(x => x === 2 * s || x === 3 * s, x => x === 2 * s ? 3 * s : x === 3 * s ? 2 * s : x, 'swap');   // White, then Black
    /* white or black? The namer sets a group's colour from one ink cut, so a whole group can sit on the wrong side (Life and Games of Mikhail Tal: black queens read white).
       Same vote, one kind and one named colour at a time, and never a rename that leaves more boards with a second queen or a third rook, bishop or knight of one colour. Kings and pawns are left to the rules. opt.colour === false: off (for a measure).
       shortcut: a group wrong in kind AND colour is not found (neither single change plays); add a joint candidate if a book shows one. */
    if (opt.colour !== false) for (const k of [5, 4, 2, 3]) { let stuck = false; for (const s of [1, -1]) stuck = (await judge(x => x === k * s, x => x === k * s ? -x : x, 'other colour', true)) || stuck; if (stuck) await both(k); }
    return flipped;
  }

  root.DiagramScan = { setClassifier, clfOn, clfCandidates, clfFirst, clfPick, textPick, groupKey, resumeFor, flatten, fixesOnPicture, withFixes, askList, textMarks, secondOpinion, readerMarks, pictureLetter, ASK_CAP, vote, voteRef, reliability, markLike, dropLabels, setLabels: on => { labelsOn = !!on; }, get marksOn() { return marksOn; }, setMarks: on => { marksOn = !!on; }, repairRules, ruleBreaks, materialBreaks, legal, legalVer, colourSamples, colourRefs, colourFix, COLOUR, repairLog: [], get repairOn() { return repairOn; }, UNKNOWN, OCC, occupancy, groupAll, nameGroups, groupAndName, groupReferee, isBoard, boardKind, plainOutsized, cellVec, sdist, read, readUrl, board, cells, analyze, cluster, newModel, label, addTemplate, setEmpties, classify, fenOf, turned, dist, N, solidInk, setGrouping: k => { grouping = GROUPING[k] || GROUPING.normal; } };
})(typeof window !== 'undefined' ? window : globalThis);
