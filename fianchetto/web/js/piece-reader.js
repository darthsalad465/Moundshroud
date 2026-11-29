// Piece reader: a second PICTURE opinion for the diagram scanner. Judges every square on its own from the grey picture (no book-specific learning, no AI, no network).
// A tiny net: 16x16 grey of the whole square + 1 dark-square flag -> hidden layer -> 13 classes (P N B R Q K p n b r q k and empty). Weights: web/models/piece-reader.json (int8, base64); trained by tools/book-bench/lab/piece-reader/train.js on squares of boards whose book lines play.
// It never changes the scanner's letter. DiagramScan.secondOpinion asks it which squares it reads differently; the scanner flags those squares (cause 'reader') and keeps both readings.
//   PieceReader.decode(json)                    -> model or null
//   PieceReader.read(model, pic, board)         -> 64 x { top, conf, probs }   (pic = DiagramScan.read(img); board = DiagramScan.board(pic); index = picture row * 8 + column)
//   PieceReader.readPacked(pic, board)          -> { top, second, conf } typed arrays of 64 (class index into CLASSES, confidence 0..255) or null when no model
//   PieceReader.disputes(model, pic, board, pieces) -> [{ i, r, c, scanner, read, conf, second }]   pieces = 64 signed ints (1..6 white P N B R Q K, negative black, 0 empty) as DiagramScan.classify gives
//   PieceReader.bookVote(boards) / applyVote(positions)  -> the book-level vote (who is wrong when one piece shape is disputed on many boards); PieceReader.voteConfig holds every threshold and the on/off switch
//   PieceReader.on()                            -> true when a model is loaded; PieceReader.load(url) fetches and sets it (a missing file leaves it off)
(function (root) {
  const CLASSES = 'PNBRQKpnbrqk.', NC = 13, S = 32;
  const b64 = s => { if (typeof Buffer !== 'undefined') return new Int8Array(Buffer.from(s, 'base64')); const t = atob(s), a = new Int8Array(t.length); for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i) << 24 >> 24; return a; };
  let model = null;
  function decode(j) {
    if (!j || j.v !== 1 || !j.w1 || !j.w2) return null;
    const h = j.h, res = j.s === 32 ? 32 : 16, IN = res * res + 1, q1 = b64(j.w1), q2 = b64(j.w2); if (q1.length !== h * IN || q2.length !== NC * h) return null;
    const W1 = new Float32Array(h * IN), W2 = new Float32Array(NC * h);
    for (let r = 0; r < h; r++) for (let k = 0; k < IN; k++) W1[r * IN + k] = q1[r * IN + k] * j.s1[r];
    for (let r = 0; r < NC; r++) for (let k = 0; k < h; k++) W2[r * h + k] = q2[r * h + k] * j.s2[r];
    return { h, res, IN, W1, b1: Float32Array.from(j.b1), W2, b2: Float32Array.from(j.b2), T: j.T || 1 };
  }
  /* the whole square (no inset) box-averaged to 32x32, 0..255 (paper = about 255): the same cut the training samples were made with */
  function patch(pic, b, r, c) {
    const { w, h, g } = pic, cw = (b.x1 - b.x0) / 8, ch = (b.y1 - b.y0) / 8, sx = b.x0 + c * cw, sy = b.y0 + r * ch, out = new Uint8Array(S * S);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const xa = Math.floor(sx + i * cw / S), xb = Math.max(xa + 1, Math.floor(sx + (i + 1) * cw / S)), ya = Math.floor(sy + j * ch / S), yb = Math.max(ya + 1, Math.floor(sy + (j + 1) * ch / S));
      let t = 0, n = 0; for (let y = ya; y < yb; y++) for (let x = xa; x < xb; x++) { if (x < 0 || y < 0 || x >= w || y >= h) { t += 1; n++; continue; } t += g[y * w + x]; n++; }
      out[j * S + i] = Math.max(0, Math.min(255, Math.round(255 * t / n)));
    }
    return out;
  }
  function features(p, dark, x, res) {   // res 16 (2x2 mean of the 32x32) or 32 (the square as cut); x has res*res+1 places
    res = res === 32 ? 32 : 16; x = x || new Float32Array(res * res + 1);
    if (res === 32) { for (let i = 0; i < 1024; i++) { const v = p[i] / 255; x[i] = (v > 1.2 ? 1.2 : v) - 0.5; } x[1024] = dark ? 0.5 : -0.5; return x; }
    for (let y = 0; y < 16; y++) for (let xx = 0; xx < 16; xx++) { let s = 0; for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) s += p[(2 * y + a) * 32 + 2 * xx + b]; const v = s / 1020; x[y * 16 + xx] = (v > 1.2 ? 1.2 : v) - 0.5; }
    x[256] = dark ? 0.5 : -0.5; return x;
  }
  function predict(m, x, out) {
    const h = m.h, IN = m.IN, a = new Float32Array(h), z = out || new Float32Array(NC);
    for (let j = 0; j < h; j++) { let s = m.b1[j]; const o = j * IN; for (let k = 0; k < IN; k++) s += m.W1[o + k] * x[k]; a[j] = s > 0 ? s : 0; }
    let mx = -1e9; for (let c = 0; c < NC; c++) { let s = m.b2[c]; for (let k = 0; k < h; k++) s += m.W2[c * h + k] * a[k]; z[c] = s; if (s > mx) mx = s; }
    let t = 0; for (let c = 0; c < NC; c++) { z[c] = Math.exp((z[c] - mx) / m.T); t += z[c]; } for (let c = 0; c < NC; c++) z[c] /= t; return z;
  }
  function read(m, pic, b) {
    const out = [], x = new Float32Array(m.IN);
    for (let i = 0; i < 64; i++) {
      const r = i >> 3, c = i & 7, p = predict(m, features(patch(pic, b, r, c), ((r + c) & 1) === 1, x, m.res)); let t = 0, s2 = -1; for (let q = 1; q < NC; q++) if (p[q] > p[t]) t = q;
      for (let q = 0; q < NC; q++) if (q !== t && (s2 < 0 || p[q] > p[s2])) s2 = q;
      out.push({ top: CLASSES[t], conf: p[t], second: CLASSES[s2], probs: p.slice() });
    }
    return PieceReader.kings ? oneKing(out) : out;
  }
  /* a diagram has one king of each colour (a pawn-ending print may have none, so a king is only added where the net gives it some chance): when the net sees no king of a colour, the piece square with the best chance of being that king becomes the king (the black king is misread as Q, R, q, empty on some fonts); two or more: the surest one stays, the others take their best non-king reading. Only the reader's own reading changes. */
  function oneKing(rd) {
    for (const kc of [5, 11]) {
      const idx = []; for (let i = 0; i < 64; i++) if (rd[i].top === CLASSES[kc]) idx.push(i);
      const setTop = (i, c) => { const p = rd[i].probs; let s2 = -1; for (let q = 0; q < NC; q++) if (q !== c && (s2 < 0 || p[q] > p[s2])) s2 = q; rd[i].top = CLASSES[c]; rd[i].conf = p[c]; rd[i].second = CLASSES[s2]; };
      if (idx.length === 0) { let best = -1, bp = 0.05; for (let i = 0; i < 64; i++) { if (rd[i].top === '.' || rd[i].top === 'P' || rd[i].top === 'p') continue; if (rd[i].probs[kc] > bp) { bp = rd[i].probs[kc]; best = i; } } if (best >= 0) setTop(best, kc); }
      else if (idx.length > 1) { idx.sort((a, b) => rd[b].probs[kc] - rd[a].probs[kc]); idx.slice(1).forEach(i => { const p = rd[i].probs; let b2 = -1; for (let q = 0; q < NC; q++) if (q !== kc && (b2 < 0 || p[q] > p[b2])) b2 = q; setTop(i, b2); }); }
    }
    return rd;
  }
  /* the same reading as 3 small arrays (class index of the top and second choice, confidence 0..255): what DiagramScan.cells keeps on its result, 192 bytes a diagram */
  function readPacked(pic, b) {
    const m = model; if (!m) return null; const r = read(m, pic, b), top = new Uint8Array(64), second = new Uint8Array(64), conf = new Uint8Array(64);
    for (let i = 0; i < 64; i++) { top[i] = CLASSES.indexOf(r[i].top); second[i] = CLASSES.indexOf(r[i].second); conf[i] = Math.round(r[i].conf * 255); }
    return { top, second, conf };
  }
  const letterOf = v => v === 0 ? '.' : (v > 0 ? 'PNBRQK'[v - 1] : 'pnbrqk'[-v - 1]);
  function disputes(m, pic, b, pieces) {
    const rd = read(m, pic, b), out = [];
    for (let i = 0; i < 64; i++) { const sc = letterOf(pieces[i] || 0); if (rd[i].top !== sc) out.push({ i, r: i >> 3, c: i & 7, scanner: sc, read: rd[i].top, conf: rd[i].conf, second: rd[i].second }); }
    return out;
  }
  /* ---------- the book vote (Nov 21): who is wrong when the reader disagrees with the scanner on one piece shape over and over? ----------
     A book scan that reads one glyph wrong (a white queen drawn like a knight) gives the same dispute on hundreds of boards; a reader that does not know the book's print does the same the other way round.
     bookVote tells them apart by what makes sense on the BOARD (kings, piece counts, how far a kind is from its other-colour twin), never by the book's lines. Pure function, no DOM, no model needed.
     applyVote applies it to a finished scan's positions: 'scanner' pairs take the reader's piece (the square stays asked, cause 'font'), 'reader' pairs lose their reader flags, 'open' changes nothing. */
  const voteConfig = {
    on: true,             // the one switch (false = the scan keeps every reader flag as it is)
    minBoards: 15,        // a pair is systematic when it is disputed on at least this many boards...
    minShare: 0.25,       // ...and on at least this share of the book's boards
    minFixShare: 0.1,     // the reader's piece must repair (or break) the king/count test on at least this share of the pair's boards to count
    gapGain: 0.3,         // twin gap (|white mean - black mean| / (white + black)) must fall by this much for the reader's piece to count as a repair (white queens 0.01 against black 0.82 = gap 0.97)
    gapSane: 0.5,         // the scanner's own twin gap for the pair's kinds must be below this for 'reader' (a book whose white queens are already missing is not sane)
    groupGain: 0.15,      // a connected group of pairs (a chain or a swap sharing piece letters) is judged all at once: its sanity (boards with one king each minus boards with impossible counts, as a share) must beat the scanner's boards AND the best single pair of it by this much to be 'scanner'
    saneShare: 0.9,       // 'reader' needs the scanner's boards to pass the king and count tests on at least this share of the pair's boards
    neverMean: 0.05,      // a kind the scanner gives less than this per board while its twin has more than twinMean is "never given"
    twinMean: 0.3,
    readerOffShare: 0.5,  // readerOff when boards with a 'reader' pair are at least this share of all boards
    maxPawns: 8, maxPieces: { n: 2, b: 2, r: 2, q: 1 }   // more than this of one colour = an impossible count (3+ knights, bishops, rooks, 2+ queens, 9+ pawns)
  };
  const VKINDS = 'pnbrq';
  const placeOf = fen => { const a = []; for (const ch of String(fen || '').split(' ')[0]) { if (ch === '/') continue; if (/[1-8]/.test(ch)) for (let k = 0; k < +ch; k++) a.push('.'); else a.push(ch); } return a.length === 64 ? a : null; };
  const sqIdx = q => (8 - +q[1]) * 8 + (q.charCodeAt(0) - 97);
  const countsOf = a => { const c = {}; for (let i = 0; i < 64; i++) if (a[i] !== '.') c[a[i]] = (c[a[i]] || 0) + 1; return c; };
  const kingsOk = c => (c.K || 0) === 1 && (c.k || 0) === 1;
  const impossible = (c, cfg) => (c.P || 0) > cfg.maxPawns || (c.p || 0) > cfg.maxPawns || VKINDS.slice(1).split('').some(k => (c[k] || 0) > cfg.maxPieces[k] || (c[k.toUpperCase()] || 0) > cfg.maxPieces[k]);
  /* boards = [{ id, fen, readerAlt: { square: piece }, verified }] -> { pairs: [{ from, to, boards, squares, verdict, why, group, counts }], groups, joint, scanner, readerOff, stats }
     Every systematic pair is judged alone AND with the pairs that share a piece letter (a chain or a swap is one group: scanner glyph labels shifted look, pair by pair, like a reader that breaks the king count).
     counts = { n boards, kingsOkBefore/After, impossibleBefore/After, twinGapBefore/After, neverGiven }; joint.systematic = every systematic pair at once; joint.everyDispute = every reader dispute of the book at once. */
  function bookVote(boards, opt) {
    const cfg = Object.assign({}, voteConfig, opt || {}), N = boards.length, parsed = boards.map(b => placeOf(b.fen)), pairs = {};
    const mean = {}; parsed.forEach(a => { if (!a) return; const c = countsOf(a); for (const k in c) mean[k] = (mean[k] || 0) + c[k]; }); for (const k in mean) mean[k] /= Math.max(1, N);
    let disputedBoards = 0; const every = [];
    boards.forEach((b, bi) => { const a = parsed[bi]; if (!a || !b.readerAlt) return; let any = false;
      for (const sq of Object.keys(b.readerAlt)) { const to = b.readerAlt[sq], i = sqIdx(sq), from = a[i]; if (!(i >= 0 && i < 64) || !to || to === from) continue; any = true; every.push([bi, i, to]); const key = from + '>' + to, p = pairs[key] = pairs[key] || { from, to, boards: new Set(), squares: 0, at: [] }; p.boards.add(bi); p.squares++; p.at.push([bi, i, to]); }
      if (any) disputedBoards++; });
    const gap = (m, k) => { const w = m[k.toUpperCase()] || 0, bl = m[k] || 0; return w + bl ? Math.abs(w - bl) / (w + bl) : 0; };
    /* the sanity counts of one set of substitutions [[board, square, piece]], on the boards they touch: before and with all of them put on at once */
    const metrics = (subs, onBoards) => {
      const bset = onBoards || new Set(subs.map(s => s[0])), after = new Map(); bset.forEach(bi => after.set(bi, parsed[bi].slice())); const mAfter = Object.assign({}, mean), kinds = new Set(); let never = false;
      subs.forEach(([bi, i, to]) => { const from = parsed[bi][i]; after.get(bi)[i] = to; mAfter[from] = (mAfter[from] || 0) - 1 / N; mAfter[to] = (mAfter[to] || 0) + 1 / N; [from, to].forEach(x => { if (x !== '.' && x.toLowerCase() !== 'k') kinds.add(x.toLowerCase()); }); });
      subs.forEach(([bi, i, to]) => { if (to !== '.' && (mean[to] || 0) < cfg.neverMean && (mean[to === to.toUpperCase() ? to.toLowerCase() : to.toUpperCase()] || 0) > cfg.twinMean) never = true; });
      let okB = 0, okA = 0, badB = 0, badA = 0; bset.forEach(bi => { const cb = countsOf(parsed[bi]), ca = countsOf(after.get(bi)); if (kingsOk(cb)) okB++; if (kingsOk(ca)) okA++; if (impossible(cb, cfg)) badB++; if (impossible(ca, cfg)) badA++; });
      const ks = [...kinds], gB = ks.length ? Math.max(...ks.map(k => gap(mean, k))) : 0, gA = ks.length ? Math.max(...ks.map(k => gap(mAfter, k))) : 0;
      return { n: bset.size, okB, okA, badB, badA, gB, gA, never, kinds: ks };
    };
    const fixN = m => Math.ceil(cfg.minFixShare * m.n), kingFix = m => m.okA - m.okB, badFix = m => m.badB - m.badA, gapFix = m => m.gB - m.gA;
    /* a repair counts only when the test it improves is sane AFTER the change (a book whose boards are all over the place does not get its pieces swapped for a small gain) */
    const repairs = m => (kingFix(m) >= fixN(m) && m.okA >= cfg.saneShare * m.n) || (badFix(m) >= fixN(m) && m.badA <= (1 - cfg.saneShare) * m.n) || ((gapFix(m) >= cfg.gapGain || (m.never && gapFix(m) > 0)) && m.gA < cfg.gapSane);
    const breaks = m => -kingFix(m) >= fixN(m) || -badFix(m) >= fixN(m), sane0 = m => m.okB >= cfg.saneShare * m.n && m.gB < cfg.gapSane;   // the scanner's boards have their kings (the impossible-count rate is not asked)
    const score = m => (m.okA - m.badA) / Math.max(1, m.n), score0 = m => (m.okB - m.badB) / Math.max(1, m.n);
    const brief = m => ({ n: m.n, kingsOkBefore: m.okB, kingsOkAfter: m.okA, impossibleBefore: m.badB, impossibleAfter: m.badA, twinGapBefore: +m.gB.toFixed(2), twinGapAfter: +m.gA.toFixed(2), neverGiven: !!m.never });
    const sys = Object.keys(pairs).map(k => pairs[k]).filter(p => p.boards.size >= Math.max(cfg.minBoards, 0) && p.boards.size >= cfg.minShare * N);
    // groups: pairs that share a piece letter are one group
    const parent = {}, find = x => parent[x] === x ? x : (parent[x] = find(parent[x])); sys.forEach(p => { [p.from, p.to].forEach(x => { if (x !== '.' && !(x in parent)) parent[x] = x; }); if (p.from !== '.' && p.to !== '.') parent[find(p.from)] = find(p.to); });
    const gid = {}; sys.forEach(p => { const r = p.from !== '.' ? find(p.from) : p.to !== '.' ? find(p.to) : '.'; (gid[r] = gid[r] || []).push(p); });
    const out = [], groups = [];
    for (const r of Object.keys(gid)) { const ps = gid[r];
      ps.forEach(p => { const m = metrics(p.at); p.m = m; p.single = repairs(m) && !breaks(m) ? 'scanner' : (breaks(m) && !repairs(m) && sane0(m) ? 'reader' : 'open'); p.singleRepairs = repairs(m); p.singleBreaks = breaks(m); });
      if (ps.length === 1) { const p = ps[0], m = p.m; let why = 'neither the scanner nor the reader makes the boards clearly saner';
        if (p.single === 'scanner') why = 'the reader\'s piece repairs the boards (' + (badFix(m) > 0 && m.badA <= (1 - cfg.saneShare) * m.n ? badFix(m) + ' fewer impossible counts' : kingFix(m) > 0 ? kingFix(m) + ' more boards with one king each' : 'the ' + m.kinds.join('/') + ' twin gap falls ' + m.gB.toFixed(2) + ' to ' + m.gA.toFixed(2)) + ') and breaks none';
        else if (p.single === 'reader') why = 'the scanner\'s boards are sane and the reader\'s piece breaks them (' + (-kingFix(m) > 0 ? -kingFix(m) + ' boards lose their one king each' : -badFix(m) + ' more impossible counts') + ')';
        else if (p.singleRepairs && p.singleBreaks) why = 'the reader\'s piece repairs some tests and breaks others';
        p.verdict = p.single; p.why = why; p.groupId = r; groups.push({ id: r, pairs: [p.from + '>' + p.to], verdict: p.verdict, counts: brief(m) }); continue; }
      // a connected group: all its pairs at once, against each pair alone on the same boards
      const subs = [].concat(...ps.map(p => p.at)), onB = new Set(subs.map(s => s[0])), mG = metrics(subs, onB), mi = ps.map(p => metrics(p.at, onB)), sG = score(mG), s0 = score0(mG), bestSingle = Math.max(...mi.map(score));
      let verdict = 'open', why = 'the group of ' + ps.length + ' pairs is not clearly saner than the scanner\'s boards, nor clearly broken';
      if (repairs(mG) && !breaks(mG) && sG - s0 >= cfg.groupGain && sG - bestSingle >= cfg.groupGain) { verdict = 'scanner'; why = 'the ' + ps.length + ' pairs together repair the boards (sanity ' + s0.toFixed(2) + ' to ' + sG.toFixed(2) + ', the best single pair only ' + bestSingle.toFixed(2) + ')'; }
      else if (sane0(mG) && !repairs(mG) && !mi.some(repairs) && (breaks(mG) || sG < s0)) { verdict = 'reader'; why = 'the scanner\'s boards are sane and neither the pairs alone nor the group make saner boards (sanity ' + s0.toFixed(2) + ' to ' + sG.toFixed(2) + ' for the group)'; }
      ps.forEach(p => { p.verdict = verdict; p.why = why; p.groupId = r; }); groups.push({ id: r, pairs: ps.map(p => p.from + '>' + p.to), verdict, why, counts: brief(mG), alone: ps.map((p, j) => ({ pair: p.from + '>' + p.to, counts: brief(mi[j]) })) });
    }
    sys.forEach(p => out.push({ from: p.from, to: p.to, boards: p.boards.size, squares: p.squares, verdict: p.verdict, why: p.why, group: p.groupId, counts: brief(p.m) }));
    out.sort((a, b) => b.boards - a.boards);
    const readerBoards = new Set(); sys.filter(p => p.verdict === 'reader').forEach(p => p.boards.forEach(bi => readerBoards.add(bi)));
    const readerOff = N > 0 && readerBoards.size >= cfg.readerOffShare * N, allBoards = new Set(); let allSubs = [].concat(...sys.map(p => p.at)); allSubs.forEach(s => allBoards.add(s[0]));
    const scannerAll = { boards: N, kingsOk: parsed.filter(a => a && kingsOk(countsOf(a))).length, impossible: parsed.filter(a => a && impossible(countsOf(a), cfg)).length };
    return { pairs: out, groups, readerOff, scanner: scannerAll, joint: { systematic: allSubs.length ? brief(metrics(allSubs, allBoards)) : null, everyDispute: every.length ? brief(metrics(every)) : null }, stats: { boards: N, disputedBoards, systematicPairs: out.length, readerPairBoards: readerBoards.size } };
  }
  /* positions = { src: { fen, verified, unsureSq, unsureAlt, unsureWhy, readerAlt } } from a finished scan; changes them in place -> summary, or null when the vote is off or the book has no reader dispute */
  function applyVote(positions, opt) {
    const cfg = Object.assign({}, voteConfig, opt || {}); if (!cfg.on) return null;
    const keys = Object.keys(positions || {}).filter(k => positions[k] && positions[k].fen), boards = keys.map(k => ({ id: k, fen: positions[k].fen, readerAlt: positions[k].readerAlt, verified: positions[k].verified }));
    if (!boards.some(b => b.readerAlt && Object.keys(b.readerAlt).length)) return null;
    const v = bookVote(boards, cfg), verdict = {}; v.pairs.forEach(p => { verdict[p.from + '>' + p.to] = p.verdict; });
    const res = { pairs: v.pairs, readerOff: v.readerOff, stats: v.stats, boardsChanged: 0, squaresChanged: 0, flagsRemoved: 0, boardsFlaggedBefore: 0, boardsFlaggedAfter: 0 };
    keys.forEach(k => { const e = positions[k], a = placeOf(e.fen); if (!a) return; if ((e.unsureSq || []).length) res.boardsFlaggedBefore++; let changed = false, touched = false; if (e.readerAlt) { e.unsureSq = e.unsureSq || []; e.unsureWhy = e.unsureWhy || {}; e.unsureAlt = e.unsureAlt || {}; }
      if (e.readerAlt) for (const sq of Object.keys(e.readerAlt)) { const to = e.readerAlt[sq], i = sqIdx(sq), from = a[i], vd = verdict[from + '>' + to];
        const dropReader = () => { if (e.unsureWhy[sq] === 'reader') { e.unsureSq = e.unsureSq.filter(q => q !== sq); delete e.unsureWhy[sq]; delete e.unsureAlt[sq]; delete e.readerAlt[sq]; res.flagsRemoved++; touched = true; } };
        if (vd === 'scanner' && !e.verified) { a[i] = to; e.unsureWhy[sq] = 'font'; e.unsureAlt[sq] = from; if (!e.unsureSq.includes(sq)) e.unsureSq.push(sq); delete e.readerAlt[sq]; changed = true; touched = true; res.squaresChanged++; }
        else if (vd === 'reader' || (v.readerOff && e.unsureWhy[sq] === 'reader')) dropReader(); }
      if (changed) { const parts = String(e.fen).split(' '); parts[0] = a.join('').match(/.{8}/g).map(r => r.replace(/\.+/g, m => m.length)).join('/'); e.fen = parts.join(' '); res.boardsChanged++; }
      if (touched) { e.unsure = e.unsureSq.length; if (e.readerAlt && !Object.keys(e.readerAlt).length) delete e.readerAlt; } if ((e.unsureSq || []).length) res.boardsFlaggedAfter++; });
    return res;
  }
  const PieceReader = root.PieceReader = {
    kings: true,   // one-king-per-colour decoding (see oneKing); PieceReader.kings = false = each square on its own
    CLASSES, oneKing, voteConfig, bookVote, applyVote, decode, patch, features, predict, read, readPacked, disputes, letterOf,
    set(j) { model = decode(j); return !!model; }, on() { return !!model; }, model() { return model; },
    async load(url) { try { const r = await fetch(url); if (!r.ok) return false; return this.set(await r.json()); } catch (e) { return false; } }
  };
})(typeof window !== 'undefined' ? window : globalThis);
