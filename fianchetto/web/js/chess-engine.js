// Chess rules + a small alpha-beta engine with adjustable strength. Loaded as a normal script (rules for the UI) and as a Web Worker (thinking).
(function (root) {
  const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6, FILES = 'abcdefgh';
  const VAL = [0, 100, 320, 330, 500, 900, 0];
  const sqName = s => FILES[s & 7] + (8 - (s >> 3));
  const CR = new Int8Array(64).fill(15); CR[60] = 12; CR[63] = 14; CR[56] = 13; CR[4] = 3; CR[7] = 11; CR[0] = 7;

  /* tables */
  const KN = [], KG = [], RAY = [], PAW = [[], []]; // PAW[0][sq] = squares a white pawn would attack sq from
  const inb = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
  for (let s = 0; s < 64; s++) {
    const r = s >> 3, c = s & 7; KN[s] = []; KG[s] = []; RAY[s] = []; PAW[0][s] = []; PAW[1][s] = [];
    for (const [dr, dc] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) if (inb(r + dr, c + dc)) KN[s].push((r + dr) * 8 + c + dc);
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { if (inb(r + dr, c + dc)) KG[s].push((r + dr) * 8 + c + dc); const ray = []; for (let k = 1; inb(r + dr * k, c + dc * k); k++) ray.push((r + dr * k) * 8 + c + dc * k); RAY[s].push(ray); }
    for (const dc of [-1, 1]) { if (inb(r + 1, c + dc)) PAW[0][s].push((r + 1) * 8 + c + dc); if (inb(r - 1, c + dc)) PAW[1][s].push((r - 1) * 8 + c + dc); }
  } // RAY order: rook dirs 0-3, bishop dirs 4-7

  function Pos() { this.b = new Int8Array(64); this.side = 1; this.castle = 15; this.ep = -1; this.half = 0; this.full = 1; this.ksq = [60, 4]; this.stack = []; this.c9 = null; this.cr = null; }
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  Pos.prototype.setFen = function (fen) {
    const f = (fen || START).split(' '); this.b.fill(0); let i = 0;
    for (const ch of f[0]) { if (ch === '/') continue; if (/\d/.test(ch)) { i += +ch; continue; } const t = 'pnbrqk'.indexOf(ch.toLowerCase()) + 1, w = ch === ch.toUpperCase(); this.b[i] = w ? t : -t; if (t === K) this.ksq[w ? 0 : 1] = i; i++; }
    this.side = f[1] === 'b' ? -1 : 1; this.castle = 0; this.c9 = null; this.cr = null; const rk = [-1, -1, -1, -1], ks = [60, 4]; let odd = false;
    for (const c of f[2] || '') {
      if (c === '-') continue; const w = c === c.toUpperCase(), row = w ? 56 : 0, kp = w ? K : -K, rp = w ? R : -R; let kf = -1; for (let x = 0; x < 8; x++) if (this.b[row + x] === kp) kf = x; if (kf < 0) continue; ks[w ? 0 : 1] = row + kf;
      let rf = -1, kside = false; if ('KQkq'.includes(c)) { kside = c.toLowerCase() === 'k'; if (kside) { for (let x = 7; x > kf; x--) if (this.b[row + x] === rp) { rf = x; break; } } else { for (let x = 0; x < kf; x++) if (this.b[row + x] === rp) { rf = x; break; } } } else { rf = c.toLowerCase().charCodeAt(0) - 97; kside = rf > kf; }
      if (rf < 0 || rf > 7) continue; this.castle |= w ? (kside ? 1 : 2) : (kside ? 4 : 8); rk[(w ? 0 : 2) + (kside ? 1 : 0)] = row + rf; if (kf !== 4 || rf !== (kside ? 7 : 0)) odd = true;
    }
    if (odd) { this.c9 = { ks, rk }; const cr = new Int8Array(64).fill(15); cr[ks[0]] &= 12; cr[ks[1]] &= 3; if (rk[0] >= 0) cr[rk[0]] &= 13; if (rk[1] >= 0) cr[rk[1]] &= 14; if (rk[2] >= 0) cr[rk[2]] &= 7; if (rk[3] >= 0) cr[rk[3]] &= 11; this.cr = cr; }
    this.ep = f[3] && f[3] !== '-' ? (8 - +f[3][1]) * 8 + FILES.indexOf(f[3][0]) : -1; this.half = +f[4] || 0; this.full = +f[5] || 1; this.stack = []; return this;
  };
  Pos.prototype.fen = function () {
    let s = ''; for (let r = 0; r < 8; r++) { let e = 0; for (let c = 0; c < 8; c++) { const p = this.b[r * 8 + c]; if (!p) { e++; continue; } if (e) { s += e; e = 0; } const ch = 'pnbrqk'[Math.abs(p) - 1]; s += p > 0 ? ch.toUpperCase() : ch; } if (e) s += e; if (r < 7) s += '/'; }
    return s + ' ' + (this.side > 0 ? 'w' : 'b') + ' ' + (this.c9 ? ((this.castle & 1 ? FILES[this.c9.rk[1] & 7].toUpperCase() : '') + (this.castle & 2 ? FILES[this.c9.rk[0] & 7].toUpperCase() : '') + (this.castle & 4 ? FILES[this.c9.rk[3] & 7] : '') + (this.castle & 8 ? FILES[this.c9.rk[2] & 7] : '') || '-') : ((this.castle & 1 ? 'K' : '') + (this.castle & 2 ? 'Q' : '') + (this.castle & 4 ? 'k' : '') + (this.castle & 8 ? 'q' : '') || '-')) + ' ' + (this.ep >= 0 ? sqName(this.ep) : '-') + ' ' + this.half + ' ' + this.full;
  };
  Pos.prototype.key = function () { return this.fen().split(' ').slice(0, 4).join(' '); };
  Pos.prototype.attacked = function (sq, by) {
    const b = this.b, s = by > 0 ? 1 : -1, pa = PAW[by > 0 ? 0 : 1][sq], kn = KN[sq], kg = KG[sq], rs = RAY[sq];   // indexed loops: this is the hottest function of a move check
    for (let i = 0; i < pa.length; i++) if (b[pa[i]] === s * P) return true;
    for (let i = 0; i < kn.length; i++) if (b[kn[i]] === s * N) return true;
    for (let i = 0; i < kg.length; i++) if (b[kg[i]] === s * K) return true;
    for (let d = 0; d < 8; d++) { const ray = rs[d]; for (let i = 0; i < ray.length; i++) { const p = b[ray[i]]; if (p) { if (p * s > 0) { const t = Math.abs(p); if (t === Q || (d < 4 ? t === R : t === B)) return true; } break; } } }
    return false;
  };
  Pos.prototype.inCheck = function (side) { side = side || this.side; return this.attacked(this.ksq[side > 0 ? 0 : 1], -side); };
  const pawnTo = (out, sq, to, last) => { if ((to >> 3) === last) { out.push(sq | to << 6 | Q << 12, sq | to << 6 | N << 12, sq | to << 6 | R << 12, sq | to << 6 | B << 12); } else out.push(sq | to << 6); };   // a pawn move to to (promotions in the order Q N R B)
  Pos.prototype.gen = function (capOnly) {
    const out = [], b = this.b, side = this.side;
    for (let sq = 0; sq < 64; sq++) {
      const p = b[sq]; if (!p || p * side < 0) continue; const t = Math.abs(p);
      if (t === P) {
        const dir = side > 0 ? -8 : 8, start = side > 0 ? 6 : 1, last = side > 0 ? 0 : 7, r = sq >> 3, c = sq & 7, to = sq + dir;
        if (!b[to]) { if (!capOnly || (to >> 3) === last) { pawnTo(out, sq, to, last); } if (!capOnly && r === start && !b[to + dir]) out.push(sq | (to + dir) << 6 | 4 << 15); }
        for (let dc = -1; dc <= 1; dc += 2) { const cc = c + dc; if (cc < 0 || cc > 7) continue; const x = to + dc; if (b[x] * side < 0) pawnTo(out, sq, x, last); else if (x === this.ep) out.push(sq | x << 6 | 1 << 15); }
      } else if (t === N || t === K) {
        for (const x of (t === N ? KN : KG)[sq]) { if (b[x] * side <= 0 && (!capOnly || b[x])) out.push(sq | x << 6); }
      } else {
        for (let d = t === B ? 4 : 0; d < (t === R ? 4 : 8); d++) for (const x of RAY[sq][d]) { if (!b[x]) { if (!capOnly) out.push(sq | x << 6); continue; } if (b[x] * side < 0) out.push(sq | x << 6); break; }
      }
    }
    if (!capOnly && this.c9) {
      const c9 = this.c9, w = side > 0, ks = c9.ks[w ? 0 : 1], kp = w ? K : -K, rp = w ? R : -R;
      if (b[ks] === kp) for (const [bit, rs, kd, rd] of w ? [[1, c9.rk[1], 62, 61], [2, c9.rk[0], 58, 59]] : [[4, c9.rk[3], 6, 5], [8, c9.rk[2], 2, 3]]) {
        if (!(this.castle & bit) || rs < 0 || b[rs] !== rp) continue; const lo = Math.min(ks, kd, rs, rd), hi = Math.max(ks, kd, rs, rd); let ok = true; for (let s = lo; s <= hi; s++) if (s !== ks && s !== rs && b[s]) { ok = false; break; } if (!ok) continue;
        const a = Math.min(ks, kd), z = Math.max(ks, kd); for (let s = a; s <= z; s++) if (this.attacked(s, -side)) { ok = false; break; } if (ok) out.push(ks | rs << 6 | 2 << 15);
      }
    } else if (!capOnly) {
      if (side > 0 && b[60] === K) {
        if ((this.castle & 1) && !b[61] && !b[62] && b[63] === R && !this.attacked(60, -1) && !this.attacked(61, -1) && !this.attacked(62, -1)) out.push(60 | 62 << 6 | 2 << 15);
        if ((this.castle & 2) && !b[59] && !b[58] && !b[57] && b[56] === R && !this.attacked(60, -1) && !this.attacked(59, -1) && !this.attacked(58, -1)) out.push(60 | 58 << 6 | 2 << 15);
      } else if (side < 0 && b[4] === -K) {
        if ((this.castle & 4) && !b[5] && !b[6] && b[7] === -R && !this.attacked(4, 1) && !this.attacked(5, 1) && !this.attacked(6, 1)) out.push(4 | 6 << 6 | 2 << 15);
        if ((this.castle & 8) && !b[3] && !b[2] && !b[1] && b[0] === -R && !this.attacked(4, 1) && !this.attacked(3, 1) && !this.attacked(2, 1)) out.push(4 | 2 << 6 | 2 << 15);
      }
    }
    return out;
  };
  Pos.prototype.make = function (m) {
    const f = m & 63, t = (m >> 6) & 63, pr = (m >> 12) & 7, fl = m >> 15, b = this.b, p = b[f], side = this.side;
    if ((fl & 2) && this.c9) { const ks = t > f, kd = side > 0 ? (ks ? 62 : 58) : (ks ? 6 : 2), rd = side > 0 ? (ks ? 61 : 59) : (ks ? 5 : 3), kg = b[f], rg = b[t]; b[f] = 0; b[t] = 0; b[kd] = kg; b[rd] = rg; this.ksq[side > 0 ? 0 : 1] = kd; this.stack.push({ m, cap: 0, castle: this.castle, ep: this.ep, half: this.half, c9: 1 }); this.castle &= this.cr[f] & this.cr[t]; this.ep = -1; this.half++; if (side < 0) this.full++; this.side = -side; return; }
    const u = { m, cap: b[t], castle: this.castle, ep: this.ep, half: this.half };
    b[t] = p; b[f] = 0;
    if (fl & 1) { const cs = t + (side > 0 ? 8 : -8); u.cap = b[cs]; b[cs] = 0; }
    if (pr) b[t] = side * pr;
    if (fl & 2) { if (t === 62) { b[61] = b[63]; b[63] = 0; } else if (t === 58) { b[59] = b[56]; b[56] = 0; } else if (t === 6) { b[5] = b[7]; b[7] = 0; } else { b[3] = b[0]; b[0] = 0; } }
    if (Math.abs(p) === K) this.ksq[side > 0 ? 0 : 1] = t;
    { const T9 = this.cr || CR; this.castle &= T9[f] & T9[t]; } this.ep = (fl & 4) ? (f + t) >> 1 : -1; this.half = (Math.abs(p) === P || u.cap) ? 0 : this.half + 1; if (side < 0) this.full++;
    this.side = -side; this.stack.push(u);
  };
  Pos.prototype.unmake = function () {
    const u = this.stack.pop(), m = u.m, f = m & 63, t = (m >> 6) & 63, pr = (m >> 12) & 7, fl = m >> 15, b = this.b; this.side = -this.side; const side = this.side;
    if (u.c9) { const ks = t > f, kd = side > 0 ? (ks ? 62 : 58) : (ks ? 6 : 2), rd = side > 0 ? (ks ? 61 : 59) : (ks ? 5 : 3); b[kd] = 0; b[rd] = 0; b[f] = side > 0 ? K : -K; b[t] = side > 0 ? R : -R; this.ksq[side > 0 ? 0 : 1] = f; this.castle = u.castle; this.ep = u.ep; this.half = u.half; if (side < 0) this.full--; return; }
    let p = b[t]; if (pr) p = side * P;
    b[f] = p; b[t] = 0; if (fl & 1) b[t + (side > 0 ? 8 : -8)] = u.cap; else b[t] = u.cap;
    if (fl & 2) { if (t === 62) { b[63] = b[61]; b[61] = 0; } else if (t === 58) { b[56] = b[59]; b[59] = 0; } else if (t === 6) { b[7] = b[5]; b[5] = 0; } else { b[0] = b[3]; b[3] = 0; } }
    if (Math.abs(p) === K) this.ksq[side > 0 ? 0 : 1] = f;
    this.castle = u.castle; this.ep = u.ep; this.half = u.half; if (side < 0) this.full--;
  };
  Pos.prototype.nullMake = function () { this.stack.push({ nul: 1, ep: this.ep }); this.ep = -1; this.side = -this.side; };
  Pos.prototype.nullUnmake = function () { const u = this.stack.pop(); this.ep = u.ep; this.side = -this.side; };
  Pos.prototype.legal = function () { const r = []; for (const m of this.gen(false)) { this.make(m); if (!this.attacked(this.ksq[this.side > 0 ? 1 : 0], this.side)) r.push(m); this.unmake(); } return r; };
  Pos.prototype.san = function (m, legal) {
    const f = m & 63, t = (m >> 6) & 63, pr = (m >> 12) & 7, fl = m >> 15, p = Math.abs(this.b[f]); let s;
    if (fl & 2) s = t > f ? 'O-O' : 'O-O-O';
    else {
      const cap = this.b[t] || (fl & 1);
      if (p === P) s = (cap ? FILES[f & 7] + 'x' : '') + sqName(t) + (pr ? '=' + 'NBRQ'[pr - 2] : '');
      else { const o = (legal || this.legal()).filter(x => x !== m && ((x >> 6) & 63) === t && Math.abs(this.b[x & 63]) === p); let d = ''; if (o.length) { if (!o.some(x => (x & 7) === (f & 7))) d = FILES[f & 7]; else if (!o.some(x => ((x & 63) >> 3) === (f >> 3))) d = String(8 - (f >> 3)); else d = sqName(f); } s = 'NBRQK'[p - 2] + d + (cap ? 'x' : '') + sqName(t); }
    }
    this.make(m); if (this.inCheck()) s += this.legal().length ? '+' : '#'; this.unmake(); return s;
  };
  Pos.prototype.perft = function (d) { if (!d) return 1; let n = 0; for (const m of this.gen(false)) { this.make(m); if (!this.attacked(this.ksq[this.side > 0 ? 1 : 0], this.side)) n += this.perft(d - 1); this.unmake(); } return n; };
  Pos.prototype.insufficient = function () { let minors = 0; for (let i = 0; i < 64; i++) { const t = Math.abs(this.b[i]); if (t === P || t === R || t === Q) return false; if (t === N || t === B) minors++; } return minors <= 1; };

  /* evaluation (piece-square tables, simplified) */
  const T = {
    1: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
    2: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
    3: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
    4: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
    5: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
    6: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
    7: [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50]
  };
  const PASSED = [0, 0, 10, 20, 40, 70, 110, 0];
  const passedAt = (i, black, theirs) => { const f = i & 7, r = i >> 3; for (const j of theirs) if (Math.abs((j & 7) - f) <= 1 && (black ? (j >> 3) > r : (j >> 3) < r)) return false; return true; };   // the pawn on i is passed: no enemy pawn (theirs = their squares) ahead on its own or a next file (evaluate, Chess.features)
  const evPc = [new Int8Array(8), new Int8Array(8)], evFar = [new Int8Array(8), new Int8Array(8)], evPw = [new Int8Array(64), new Int8Array(64)], evRk = [new Int8Array(64), new Int8Array(64)], evN = new Int8Array(6), evKs = [new Int8Array(64), new Int8Array(64)], evBs = new Int8Array(2);   // scratch: evaluate never runs inside itself
  let mopOn = true; const withMop = (style, fn) => { const was = mopOn; mopOn = !(style && typeof style === 'object' && style.off && style.off.tip); try { return fn(); } finally { mopOn = was; } };   // style.off.tip: the search of a bot whose tip is off has no mop-up (Chess.think, the kit's move)
  const cmd = c => Math.max(3 - (c >> 3), (c >> 3) - 4) + Math.max(3 - (c & 7), (c & 7) - 4), mopUp =(ek, ok) => 10 * cmd(ek) + 4 * (14 - Math.abs((ek >> 3) - (ok >> 3)) - Math.abs((ek & 7) - (ok & 7)));   // mop-up (the common engine term): the bare king off the centre, the kings close
  function evaluate(pos) {   // the same numbers as before, without per-call arrays (most of the search's time); passed pawns from each file's farthest enemy pawn (= passedAt)
    const b = pos.b; let mat = 0, s = 0, xw = 0, xb = 0; const pc = evPc, far = evFar, n = evN; pc[0].fill(0); pc[1].fill(0); far[0].fill(-1); far[1].fill(8); n.fill(0); evBs[0] = evBs[1] = 0;   // far[0][f] = the largest row of a white pawn on f (-1 none), far[1][f] = the smallest row of a black one (8 none)
    for (let i = 0; i < 64; i++) {
      const p = b[i]; if (!p) continue; const t = p > 0 ? p : -p; if (t === K) { const w = p > 0 ? 0 : 1; evKs[w][n[4 + w]++] = i; continue; } if (p > 0) xw++; else xb++; if (t !== P) { mat += VAL[t]; s += p > 0 ? VAL[t] + T[t][i] : -(VAL[t] + T[t][i ^ 56]); }
      if (t === P) { const w = p > 0 ? 0 : 1, f = i & 7, r = i >> 3; pc[w][f]++; evPw[w][n[w]++] = i; s += w ? -(VAL[P] + T[P][i ^ 56]) : VAL[P] + T[P][i]; if (w ? r < far[1][f] : r > far[0][f]) far[w][f] = r; } else if (t === B) evBs[p > 0 ? 0 : 1]++; else if (t === R) { const w = p > 0 ? 0 : 1; evRk[w][n[2 + w]++] = i; }
    }
    const end = mat < 2600, kt = end ? T[7] : T[K]; for (let k = 0; k < n[4]; k++) s += kt[evKs[0][k]]; for (let k = 0; k < n[5]; k++) s -= kt[evKs[1][k] ^ 56];
    if ((!xw || !xb) && xw + xb && BRAIN.tip.on && mopOn) { const w = xw ? 1 : -1, ek = evKs[w > 0 ? 1 : 0][0], ok = evKs[w > 0 ? 0 : 1][0]; if (ek !== undefined && ok !== undefined && (w > 0 ? n[0] < xw : n[1] < xb)) s += w * mopUp(ek, ok); }   // a bare king against a piece (BRAIN.tip; off = the eval of before): the king to the edge and the kings together, so the built-in search finds the mate
    for (let side = 0; side < 2; side++) {
      let e = 0; const own = pc[side], opp = pc[1 - side], mine = evPw[side], fo = far[1 - side];
      for (let f = 0; f < 8; f++) { const c = own[f]; if (c > 1) e -= 10 * (c - 1); if (c && (f === 0 || !own[f - 1]) && (f === 7 || !own[f + 1])) e -= 12; }
      for (let k = 0; k < n[side]; k++) { const i = mine[k], f = i & 7, r = i >> 3; let ok = true; for (let g = f > 0 ? f - 1 : 0; g <= (f < 7 ? f + 1 : 7); g++) if (side ? fo[g] > r : fo[g] < r) { ok = false; break; } if (ok) e += PASSED[side ? r - 1 : 6 - r] * (end ? 1.5 : 1) | 0; }
      if (evBs[side] >= 2) e += 30;
      for (let k = 0; k < n[2 + side]; k++) { const f = evRk[side][k] & 7; if (!own[f]) e += opp[f] ? 8 : 15; }
      if (!end) { const ks = pos.ksq[side], kr = ks >> 3, kf = ks & 7; if (side ? kr <= 1 : kr >= 6) { const rr = side ? kr + 1 : kr - 1; for (let g = kf - 1; g <= kf + 1; g++) if (g >= 0 && g < 8 && b[rr * 8 + g] === (side ? -P : P)) e += 10; } }
      s += side ? -e : e;
    }
    return pos.side > 0 ? s : -s;
  }

  /* search */
  const INF = 32000, MATE = 30000; let nodes = 0, deadline = 0, aborted = false; const killers = [], hist = [new Int32Array(4096), new Int32Array(4096)];
  const order = (pos, moves, ply, first) => {
    const b = pos.b, hh = hist[pos.side > 0 ? 0 : 1], n = moves.length, mv = moves.slice(), sc = new Array(n), kl = killers[ply];
    for (let i = 0; i < n; i++) { const m = mv[i]; if (m === first) { sc[i] = 100000; continue; } const t = (m >> 6) & 63, cap = b[t] || ((m >> 15) & 1 ? P : 0); let s = 0; if (cap) s = 10 * VAL[Math.abs(cap)] - VAL[Math.abs(b[m & 63])] / 10 + 1000; if ((m >> 12) & 7) s += 800; if (kl && (kl[0] === m || kl[1] === m)) s += 90; if (!cap) s += Math.min(80, hh[(m & 63) * 64 + ((m >> 6) & 63)] >> 4); sc[i] = s; }
    for (let i = 1; i < n; i++) { const s = sc[i], m = mv[i]; let j = i - 1; while (j >= 0 && sc[j] < s) { sc[j + 1] = sc[j]; mv[j + 1] = mv[j]; j--; } sc[j + 1] = s; mv[j + 1] = m; }   // stable insertion sort, high first: the order sort() gave, without its pairs
    return mv;
  };
  const illegal = pos => pos.attacked(pos.ksq[pos.side > 0 ? 1 : 0], pos.side);
  /* transposition table (BRAIN.search): only the top searches turn it on (ttStart in analyzeMulti and think at full strength), so the brain's own short searches score as before; cleared at each top search, so the lines do not depend on what was searched before.
     Key: Zobrist from scratch at each node (Pos stays as it is), index from one 32-bit half, the other half checks; entry = check, move, score (mate scores from the node), depth << 2 | bound (1 exact, 2 lower, 3 upper; 0 = empty). */
  let top = false, ttOn = false, TB = -1, tA = null, tM = null, tS = null, tI = null;
  const ZA = new Int32Array(914), ZB = new Int32Array(914); { let a = 0x2545F491; const r = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return (t ^ t >>> 14) | 0; }; for (let i = 0; i < 914; i++) { ZA[i] = r(); ZB[i] = r(); } }
  let hA = 0, hB = 0; const hashOf = pos => { const b = pos.b; let a = 0, c = 0; for (let i = 0; i < 64; i++) { const p = b[i]; if (p) { const j = (p + 6) << 6 | i; a ^= ZA[j]; c ^= ZB[j]; } } const k = 832 + pos.castle, e = 849 + pos.ep; a ^= ZA[k] ^ ZA[e]; c ^= ZB[k] ^ ZB[e]; if (pos.side < 0) { a ^= ZA[913]; c ^= ZB[913]; } hA = a; hB = c; };   // pieces 0-831, castle 832-847, ep 848-912, side 913
  function ttStart(on) {
    top = ttOn = false; const S = BRAIN.search; if (!on || !S || !S.tt) return; top = true;
    const bits = typeof navigator !== 'undefined' && navigator.deviceMemory && navigator.deviceMemory <= S.lowMem ? S.ttLow : S.tt;
    if (bits !== TB) { TB = bits; tA = null; try { const n = 1 << bits; tA = new Int32Array(n); tM = new Int32Array(n); tS = new Int16Array(n); tI = new Int8Array(n); } catch (e) { tA = null; } }   // no memory for a table: search without one
    if (tA) { tI.fill(0); ttOn = true; }
  }
  function qs(pos, alpha, beta) {
    nodes++; if ((nodes & 2047) === 0 && Date.now() > deadline) aborted = true; if (aborted) return 0;
    const stand = evaluate(pos); if (stand >= beta) return beta; if (stand > alpha) alpha = stand;
    const S = BRAIN.search;
    for (const m of order(pos, pos.gen(true), 0)) {
      if (top && !((m >> 12) & 7)) { const t = (m >> 6) & 63, v = VAL[Math.abs(pos.b[t])] || VAL[P], a = VAL[Math.abs(pos.b[m & 63])]; if (stand + v + S.delta < alpha || (a > v + S.bad && pos.attacked(t, -pos.side))) continue; }   // top search: a capture that cannot lift the score to alpha, or a bigger piece taking a defended smaller one, is not searched
      pos.make(m); if (illegal(pos)) { pos.unmake(); continue; } const s = -qs(pos, -beta, -alpha); pos.unmake(); if (aborted) return 0; if (s >= beta) return beta; if (s > alpha) alpha = s; }
    return alpha;
  }
  const hasPieces = pos => { for (let i = 0; i < 64; i++) { const p = pos.b[i]; if (p * pos.side > 0 && Math.abs(p) > P && Math.abs(p) < K) return true; } return false; };
  function nega(pos, d, alpha, beta, ply, nonull) {
    nodes++; if ((nodes & 2047) === 0 && Date.now() > deadline) aborted = true; if (aborted) return 0;
    const chk = pos.inCheck(); if (chk && ply < 24) d++;
    if (d <= 0) return qs(pos, alpha, beta); if (pos.half >= 100 || pos.insufficient()) return 0;
    const a0 = alpha; let ti = -1, tk = 0, tm = 0;
    if (ttOn) { hashOf(pos); ti = hA & ((1 << TB) - 1); tk = hB; if (tA[ti] === tk && tI[ti]) { tm = tM[ti]; if (tI[ti] >> 2 >= d) { const bd = tI[ti] & 3; let s = tS[ti]; if (s > MATE - 300) s -= ply; else if (s < -MATE + 300) s += ply; if (bd === 1 || (bd === 2 ? s >= beta : s <= alpha)) return s; } } }
    if (!nonull && !chk && d >= 3 && ply > 0 && beta < MATE - 100 && beta > -MATE + 100 && hasPieces(pos)) {
      pos.nullMake(); const sn = -nega(pos, d - 3, -beta, -beta + 1, ply + 1, true); pos.nullUnmake(); if (aborted) return 0; if (sn >= beta && sn < MATE - 100) return beta;
    }
    let legal = 0, best = -INF, bm = 0; const hh = hist[pos.side > 0 ? 0 : 1], fu = top && !chk && d <= 2 && alpha > -MATE + 100 && alpha < MATE - 100 && (BRAIN.search.fut || [])[d - 1], fs = fu ? evaluate(pos) + fu : INF;   // fs: futility at the last two plies (top search): a quiet move that gives no check cannot lift the score this far, so it is not searched
    for (const m of order(pos, pos.gen(false), ply, tm || undefined)) {
      const quiet = !pos.b[(m >> 6) & 63] && !((m >> 12) & 7) && !((m >> 15) & 1);
      pos.make(m); if (illegal(pos)) { pos.unmake(); continue; } legal++;
      if (fs <= alpha && quiet && legal > 1 && !pos.inCheck()) { pos.unmake(); if (fs > best) best = fs; continue; }
      let s;
      if (legal > 6 && d >= 4 && quiet && !chk && !pos.inCheck()) { s = -nega(pos, d - 2, -alpha - 1, -alpha, ply + 1); if (s > alpha) s = -nega(pos, d - 1, -beta, -alpha, ply + 1); }
      else if (ttOn && legal > 1 && beta - alpha > 1) { s = -nega(pos, d - 1, -alpha - 1, -alpha, ply + 1); if (s > alpha && s < beta) s = -nega(pos, d - 1, -beta, -alpha, ply + 1); }   // with the table: a later move first only has to show it is no better (PVS)
      else s = -nega(pos, d - 1, -beta, -alpha, ply + 1);
      pos.unmake(); if (aborted) return 0;
      if (s > best) { best = s; bm = m; } if (s > alpha) alpha = s;
      if (alpha >= beta) { if (quiet) { const k = killers[ply] || (killers[ply] = [0, 0]); if (k[0] !== m) { k[1] = k[0]; k[0] = m; } hh[(m & 63) * 64 + ((m >> 6) & 63)] += d * d; } break; }
    }
    if (!legal) return chk ? -MATE + ply : 0;
    if (ti >= 0) { let s = best; if (s > MATE - 300) s += ply; else if (s < -MATE + 300) s -= ply; tA[ti] = tk; tM[ti] = bm; tS[ti] = s; tI[ti] = Math.min(31, d) << 2 | (best <= a0 ? 3 : best >= beta ? 2 : 1); }
    return best;
  }
  /* the old strength table (depth d, noise T, blunder chance bl): bots now use Chess.BRAIN; level() stays for the no-handicap search depth and callers that read it */
  const LV = [[100, 1, 700, .5], [400, 1, 450, .24], [500, 1, 400, .18], [700, 1, 250, .1], [900, 2, 160, .05], [1100, 2, 100, .025], [1300, 3, 70, .012], [1500, 3, 40, 0], [1700, 3, 20, 0], [1900, 4, 12, 0], [2100, 4, 0, 0]];
  function level(elo) {
    if (elo > 2100) return { d: 7, T: 0, bl: 0 }; if (elo <= LV[0][0]) return { d: LV[0][1], T: LV[0][2], bl: LV[0][3] };
    for (let i = 1; i < LV.length; i++) if (elo <= LV[i][0]) { const a = LV[i - 1], b = LV[i], t = (elo - a[0]) / (b[0] - a[0]); return { d: b[1], T: a[2] + (b[2] - a[2]) * t, bl: a[3] + (b[3] - a[3]) * t }; }
    return { d: 4, T: 0, bl: 0 };
  }
  function rootScores(pos, legal, d) { const out = []; for (const m of legal) { pos.make(m); const s = -nega(pos, d - 1, -INF, INF, 1); pos.unmake(); if (aborted) return null; out.push([m, s]); } return out; }
  /* human-like misses. A blunder is a real mistake (100-450 cp worse after the opponent's best reply) whose refutation is the kind of move people overlook:
     a quiet reply (no capture or check), a long slide (4+ squares), a backward move, or a recapture of the piece that just captured. Every weight is a "how much more likely" factor.
     Same move types as the Board Sense K2 kit (quiet / forcing); duplicated here because the engine also runs as a Web Worker without the kit.
     style (optional, from the bot personality): changes what that bot overlooks and how often it slips (bl = chance multiplier). */
  const HUMAN = { seen: .3, quiet: 2, long: 2, back: 2.5, cap: 3, look: 4, lossMin: 100, lossMax: 450, lossHit: 950 /* hang / geo slips may lose up to a queen */, longDist: 4,
    style: { aggressive: { bl: 1.1, quiet: 3, back: 3.5, cap: 3 }, solid: { bl: .9, long: 3.5, cap: 4 } } };
  /* style = a name ('aggressive', 'solid') or an object { base: name, bl, ... } that overrides the named one (Engine Lab knobs: bl 0 = never slips).
     style.off (plan F3, the keys of BotMove.on, truthy = off): clock = the brain sees no clock (left, leftMs, oppLow dropped here, so every reader of the style gets none) */
  const styleOf = s => { if (!s) return {}; if (typeof s === 'string') return HUMAN.style[s] || {}; const o = Object.assign({}, HUMAN.style[s.base] || {}, s); if (o.off && o.off.clock) { delete o.left; delete o.leftMs; delete o.oppLow; } return o; };
  /* 0-100, how sharp the position is: many legal moves, captures and checks score high; a quiet ending scores low. A style's `complex` (0-100) lets the bot slip only at or above it */
  function complexity(pos, legal) {   // about: start 37, open middlegame 80-100, king and pawn ending 15
    legal = legal || pos.legal(); let caps = 0, chks = 0, pieces = 0; for (let i = 0; i < 64; i++) { const t = Math.abs(pos.b[i]); if (t === N || t === B || t === R || t === Q) pieces++; }
    for (const m of legal) { if (pos.b[(m >> 6) & 63] !== 0 || ((m >> 15) & 1)) caps++; pos.make(m); if (pos.inCheck()) chks++; pos.unmake(); }
    return Math.min(100, Math.round(legal.length * .8 + pieces * 1.5 + (caps + 2 * chks) * 6 + (pos.inCheck() ? 15 : 0)));
  }
  /* Persona knobs (docs/bots/OPPONENTS.md), set in the style object next to bl, quiet...:
     phase { op, mid, end }: multiplies the slip chance by game phase (phaseOf); phase.op > 0 also lets the bot slip in the opening.
     slip { hang, geo, struct, king, backrank, greed, trade, notrade, attack, queen, copy, clock }: 0 or missing = off, 1 = normal, 2-3 = stronger.
       hang, geo: when it slips, the mistake is more likely one that leaves a piece en prise / walks into a fork, pin or skewer (humanMiss).
       greed, trade, notrade, attack, queen, king, struct: centipawn bonus on a move's score (personaBias, times PERSONA value times level, at most BRAIN.biasCap x level; Chess.brain adds it only to lines inside its window, softmax at BRAIN.T).
         greed: captures (pawns most). trade / notrade: captures worth at least what the capturer is worth. attack: moves that land within 3 squares of the enemy king, more if the square is attacked (a sacrifice).
         queen: queen moves in the first 10 moves. king: castling is liked less and, in the opening, king moves are not punished. struct: moves that double or isolate its own pawns (or fix the opponent's).
       backrank: never moves a g or h pawn off its start square (the luft move). copy: mirrors the opponent's last move when legal. clock: slips more when style.left (share of its clock left) < .15.
     shape { w: ['c3','d4','e3','f4'], b: [...] } (plain square lists, own colour) with slip.shape (or shape.level) = 0-3, default 1: the pawn structure the bot likes. A move that puts a pawn on a shape square gains, one that takes a pawn
       off one loses (40 cp per level per pawn, like the other biases), unless that move wins material (captures a piece, or a pawn nothing guards).
     sit { open, closed, sharp, quiet } and eg { p, n, b, ocb, r, q, mixed } (0-3, default 1, 0 = never slips there): slip multipliers by position type (Chess.situation) and by endgame kind (endgames only). They multiply with phase into one k.
     Phase floor: where the combined k (phase x sit x eg) > 1 (the type's weak spot) the slip chance is at least PERSONA.floor(rating) times k, so a strong type (the rating's own chance is 0 from about 1500) still slips there. Other spots are unchanged.
       Both branches are linear in k, so ratios between multipliers hold at every rating (until floorCap). k < 1 at 2400+ stays 0 (the rating's own chance is 0), and from noHandicap (3200) up nothing applies.
     style.last (UCI of the opponent's last move) and style.left come from the call site. All of it runs in Chess.brain, on any engine's lines, below noHandicap. */
  const PERSONA = { greedPawn: 50, greedPiece: 20, trade: 45, attack: 25, attackSac: 45, queen: 40, king: 60, struct: 4, shape: 40, odds: 2, copy: .7, clockLow: .15, clockRate: 2,
    engT: 50, engTol: 80, engTolRow: [[1600, 80], [1800, 35], [2000, 18], [2400, 18]] /* [[elo, cp]]: the lean window by rating, at most engTol (null = engTol everywhere, the off switch); fitted Nov 20 by tools/engtol-fit.js (B2 folds 1-4, own band rows: the widest window where attack / greed / trade 3 stay within +2 cp, +1 point of a plain bot; work/b2fit-build/engtol.txt); shortcut: 2400 = the 2200 value (not run: every row there, ~1 h), run it in Phase 4 */, floorFrom: 1500, floorTo: 2400, floorHi: .03, floorLo: .01, floorCap: .15, noHandicap: 3200,
    bookP: .8, bookFall: .96, bookLoss: 150, bookBonus: 100,
    openPawns: 8, closedPawns: 12, sharpMin: 60, quietMax: 40, sitMax: 3 };   // Chess.situation: open when at most openPawns pawns are left; closed when no centre file is open and at least closedPawns pawns; sharp / quiet = complexity at least sharpMin / at most quietMax; sit / eg values are cut to 0..sitMax   // floor: slip chance of a weak phase, .03 up to 1500 falling to .01 at 2400, times the phase multiplier, at most floorCap; none from noHandicap up (Stockfish promises no handicap, the call sites also drop the type there)
  /* The bot brain (Chess.brain): one personality layer on any engine's top lines. lv rows [elo, slip, tolCp, seeFree, guard, depth], interpolated (depth stepped, as level()):
     slip = chance a move is a human slip (times style.bl, the mistakes ratio relative to this level: 2 = twice the normal rate, capped at mistakeMax); tol = cp window of good-enough moves;
     seeFree = chance it notices a free capture; guard = chance a piece-dropping slip is caught (slip.hang > 0 skips it); depth = search cap (0 = none; the built-in engine uses at most 5); hang (optional 7th) = the slip.hang it has at least (newcomers drop pieces).
     K = engine lines asked for, T = softmax temperature (cp) inside the window, biasCap = most cp a lean adds (times its level). Starting values: tools/bot-calibrate.js tunes lv. */
  const BRAIN = { lv: [[25, .4, 50, .15, 0, 4, 3], [50, .35, 50, .25, .05, 4, 2], [100, .3, 50, .4, .15, 4, 1], [200, .3, 50, .514, .207, 5, .714], [275, .3, 50, .6, .25, 5, .5], [400, .3, 50, .85, .3, 5], [600, .28, 50, .9, .45, 6],
      [800, .28, 50, .925, .55, 6], [1000, .24, 50, .95, .65, 7], [1200, .24, 50, .975, .75, 8], [1400, .232, 50, 1, .85, 9], [1600, .232, 40, 1, .9, 10], [1800, .232, 35, 1, .95, 12],
      [2000, .232, 30, 1, 1, 14], [2200, .232, 30, 1, 1, 16], [2400, .232, 30, 1, 1, 18], [2800, .177, 4, 1, 1, 20], [3200, 0, 0, 1, 1, 0]],   // Nov 22 (p4gate, Phase 4 part 2): tol (the normal pick window) 25-1400 30 -> 50, 1600 30 -> 40, 1800 25 -> 35, 2000-2400 18 / 12 / 8 -> 30, with BRAIN.pickT and human.neutral 0: fitted on B2 folds 1-4 (tools/p7-extra.js part=probe, 4708 positions) to people's line-1 share in close pairs and their 0-9 / 10-49 cp mix by group (close1 200-800 67.7 -> 55.2 vs people 55.7, 1000-1500 72.0 -> 62.2 vs 59.1, 1800+ 72.1 -> 64.9 vs 63.8; 0-9 cp 50.6 / 54.5 / 67.2 -> 46.9 / 49.0 / 62.3 vs 46.8 / 48.0 / 62.1; mistakes unchanged; work/p4gate-build/grid1.txt, grid2.txt); 2800 / 3200 not in B2 (kept); before: tools/fixtures/brain-prep4gate.json. Nov 21 (p4fix, Phase 4 part 1): slip 25 / 50 / 100 .617 / .587 / .557 -> .4 / .35 / .3 (the 200-400 rows, flat .30, extrapolated; 25 / 50 kept over it for the beginner bars of bot-brain-test), 1000-1200 .28 -> .24 (B2 fold 0 1000 22.1 -> 19.5, people 20.1); seeFree 400-1200 the miss halved (great moves found on B2 only-move rows 200-800 55.9 -> 58.8%, people B1 59.9; work/p4fix-build/only-*.txt); before: tools/fixtures/brain-prep4fix.json. Nov 21 (tip-build step 0): slip 200-400 .332 -> .30, 600-1200 .30 -> .28, err.rows 200 sLosing 3.33 -> 2.6: the monotone pooling had lifted 200 / 600-1000 over their raw fits, so the low bots were dirtier than people; now folds 1-4 200-1400 all under people (200 mis 26.4 vs 27.7), fold 0 200 30.9 vs 31.6, 400 / 1000 +2.0 (half a human se; work/tip-build/s0-A14.txt, s0-A0.txt). Slip 200-2400 refitted Nov 20 (B2 fit, after the standing columns): bot-sim target=b2 fold=1-4 fit=lv.slip on=mis fitreps=4, forced non-increasing (work/b2fit-build/slipfit.txt). Before: slip refitted Nov 18 (Decision 9 refit, after P4 P6 P5 P2 P3): node tools/bot-sim.js lines=tools/data/bot-lines-human.json (B2) view=sf12 set=press.m:null fold=1-4 fit=lv.slip on=mis fitreps=1 at the rows 200-2400, forced non-increasing (row 200 new: its other columns on the old 100-275 line, rounded); fold 0 held out (before / after in docs/bots/BOT-BUILD-PLAN.md Phase 2); rows under 275 and from 2800 as before (extrapolated)
    K: 8, T: 25, pickT: [[800, 90], [1000, 60], [1400, 60], [1600, 40], [1800, 30], [2000, 25]] /* [[elo, T]]: the normal pick's softmax T by rating (Phase 4 part 2, Nov 22: fitted with the lv tol rows on B2 folds 1-4 to people's close-pair line-1 share, by group: work/p4gate-build/grid2.txt; null or style.off.pickt = BRAIN.T, the moves of before) */, leanT: true /* the normal pick's leans (personaBias, plan / char bonus) in BRAIN.T units, the cp gap at pickT (p4gate-fix, Nov 22): under the hotter pickT the leans fell to about 0.3x at 500 and chars:atk stopped changing kinds at 200-800 (work/p4gate-fix/gate-leant.txt: knobs, hunt, tilt pass with it on); ON since p4ladder (Phase 4 part 4, Nov 22, golden re-record); false or style.off.leant = the moves of before */, biasCap: 80, mistakeMax: 1, ms: [250, 2500], looseGreed: true /* greed lean: a loose (undefended) piece pulls like a pawn (Nov 20 type fix; false = before, exactly) */,   // mistakeMax 1 (was .75): the fitted slip is about .5, so .75 cut a style's 2x to 1.5x; err.max still caps the gate
    /* Error model (Chess.brain): the gate chance = min(max, slip chance x f(phase) x f(standing) x the engine's cut); a hit draws a band by [wI, wM, wB] and plays a move losing that much (ina: by the lines' own scores; mis / blu: humanMiss), an empty band falls to the next milder one.
       Phase: errPhase (end: at most endMen men, op: move <= openMoves, else mid). Standing: errStand of the bot's top line (win >= standCp[0], ahead >= [1], equal > [2], behind > [3], else losing). rows [elo, wI, wM, wB, fOpen, fMid, fEnd, sWin, sAhead, sEqual, sBehind, sLosing], interpolated, clamped at the ends.
       keepSeen: a tactic or free capture the bot saw as its top line is never thrown away by an error (false = off; tools/motif-ladder-test.js side (b) runs with it off). Fitted Nov 10 by tools/bot-sim.js on tools/data/bot-lines.json (12 Stockfish lines, truth = every move's score) to human rapid minus 2 points; factors kept in .2-4; locked by tools/bot-calib-test.js.
       Refitted Nov 13 on the JOINT human mix (tools/data/ladder-stats-ps.json ps:<phase>:<standing>), the 8 factors fitted to the 15 phase x standing cells: the Nov 10 fit raked the phase and standing marginals apart, and the dump's openings are mostly lopsided where real games' are equal (73-90%), so real equal openings came out 3-10x too clean (tools/data/bot-ladder-sf2.json). The 25 row (no human data under 200): the old starting 200 row (blunder-heavy, no opening discount), so the first bots still drop pieces. */
    /* only: great moves. In an only-move position (the engine's line 1 beats line 2 by >= gap and is >= floor, as tools/only-move.js counts them) keepSeen holds only with chance keep(elo) (lerp), and from misFrom up an ina draw becomes a mis draw (no move is 50-100 worse there, so an ina draw was no error at all; under 1500 that made the bot miss more than humans):
       from 1800 up keepSeen made the bot find 98% of them at 2400 (humans 88%; tools/data/only-move.json). A gate factor there moved nothing: the seen top line (a tactic or free capture) blocks the error, not the gate. Under 600 the bot misses 7 points more than humans: its misses there come from the tactic ladder and seeFree, not the gate (WAIT-FIT, part B).
       Nov 15 (real games, tools/data/bot-ladder-sf5/6/7 pooled, 12-21 games a rating): the equal-position mistake rate matched humans at every rating, the gap at 200-800 sat in lopsided positions (winning 20 / 18 / 16% vs human 28 / 26 / 22, losing 17 / 13 / 16 vs 25 / 24 / 21);
       sWin x 1.55 / 1 / 1.5 / 1.05 and sLosing x 1.6 / 1 / 1.45 / 1.25 at 200 / 400 / 800 / 1200 (lerp to 1400; rows 1400 up as before: the data's sWin x .75 / .6 at 1500 / 2100 pushed the measured-vs-gate checks of tools/persona-test.js, situation-test.js and bot-labs-test.js just past their bands, not done) (400 kept as it was although its data says 1.6 / 1.8: tools/bot-brain-test.js wants a 400 to drop pieces well under Sprout (x .6), whose gate already sits at err.max; Leif to decide) ((human - 1.5 points) / bot per standing, to the power 1.5: only about 60% of its mistakes come through the gate; WAIT-FIT: one real round, tools/data/bot-ladder-sf8.json). */
    err: { openMoves: 10, endMen: 14, standCp: [200, 50, -50, -200], bands: { ina: [50, 100], mis: [100, 300], blu: [300, 950] }, max: .9, keepSeen: true, only: { gap: 150, floor: -150, keep: [[1500, 1], [2100, .5], [2400, 0]], misFrom: 1500 },
      rows: [[25, .18, .5, .31, 1.1, 1.13, .51, 1.63, 1.32, .69, 1.62, 1.46], [200, .41, .52, .07, .84, 1.11, .66, 1.9, 3.28, 1, 4, 2.6], [400, .43, .5, .07, .84, 1.17, .81, .95, 3.9, .91, 4, 1.69], [600, .48, .47, .05, .8, 1.13, .92, 1.32, 2.93, 1.02, 3.21, 1.78], [800, .54, .43, .03, .88, 1.17, 1.06, 1.27, 2.98, .75, 2.61, 1.33], [1000, .6, .36, .04, .84, 1.18, 1.41, 1.39, 1.46, .82, 3.31, 2.14], [1200, .46, .5, .04, .74, 1.1, 1.44, 1.32, 2.13, .78, 3.3, 1.25], [1400, .48, .45, .07, .74, 1.38, 1.79, .95, 2.2, .87, 2.66, 2.26], [1600, .49, .4, .11, .73, 1.59, 2.07, .76, .73, .57, 1.53, 1.72], [1800, .52, .33, .15, .74, 1.73, 2.28, .72, .62, .28, 1.37, 1.77], [2000, .56, .2, .24, .67, 1.71, 1.94, .48, .33, .2, 1.4, 1.5], [2200, .59, .1, .31, .63, 1.64, 1.98, .58, 1.07, .2, 1.03, 1.64], [2400, .61, .05, .34, .6, 1.5, 2.38, .44, .44, .2, .87, 2.72]] },
    search: { tt: 18, ttLow: 16, lowMem: 2, delta: 200, bad: 50, fut: [150, 300] } /* built-in top search (analyzeMulti, think at full strength; Phase 3 search lane, tools/search-bench.js): tt = log2 entries of the transposition table (2^18 = 262144 x 11 bytes, about 2.9 MB; 0 = off, the search of before exactly; style.off.search the same per bot), ttLow = the size on a device with at most lowMem GB (navigator.deviceMemory); in the top search the quiet search skips a capture when the stand score + its value + delta is still under alpha, or the taker is worth more than bad cp above the piece and the square is defended (common engine margins, measured on the bench); fut = [last ply, the one before]: a quiet move without check is skipped there when the stand score + fut is at or under alpha (0 = off) */,
    eng: { sf: { K: 12 }, builtin: { pick: 0, cut: [[200, .5], [600, .2], [1000, 0]], deep: { per: 300, max: 2, elo: 50 }, top: { depth: [[1800, 5], [2100, 6]], ms: [[1800, 1], [2100, 2.5]] } /* p4fix 1.4: the top search of a built-in bot: depth cap (lerp, floored; was 5 at every rating) and capMs x ms; 2100 fitted to people - 1 (work/p4fix-build/bidepth.txt: 150 positions 1500+, line-1 mistakes depth 5 in 780 ms 12.0%, depth 6 in 1950 ms about 7.8%, sim weighted +1; people 9.7); WAIT-FIT: probe only, the bot-sim built-in view has depth-5 dumps only (notes.md p4fix limits); below 1800 as before; null or style.off.bitop = before */,
      gain: { op: [[400, 1.98], [1000, .81], [1500, 2.31], [2100, 2.45], [2700, 6]], mid: [[400, 2.21], [1000, 4.96], [1500, 1.96], [2100, 2], [2700, 4.56]], end: [[400, 4.32], [1000, 1.49], [1500, .27], [2100, .48], [2700, .5]] } } }, failMs: 20000, trick: { chance: .9, maxPly: 16, slack: 2, plans: ['scholar', 'kick', 'ng5', 'reaim'] },   // per engine kind: sf K = lines asked of Stockfish (bot-move.js, tools/bot-ladder-stats.js); builtin pick 0 = no tol window (its own lines are noisy), cut = error chance x this by rating (placeholder: its best move already errs), deep = a trait strength in this part of play: +1 search ply per `per` points, at most `max` (think, still inside capMs); elo = what a ply adds to the shown true rating, times the part's share (MyBots.trueOf; WAIT-FIT guess); gain = BRAIN.trait.gain for this engine (an engine row without one uses trait.gain)
    cap: { ms: [[25, 150], [800, 300], [1500, 700], [2100, 1200], [3200, 5000]], fast: .5, slip: .35, fall: 60 },   // time cap per move by rating (search + slip search; ms interpolated), fast = share for simulated / background games, slip = share kept for the slip search; fall = ms the whole band fall-through (blu -> mis -> ina) may run past its until, shared (= one humanMiss call's own 40 ms depth-1 retry + 20 ms of refutations; was that much per band: tools/bot-timecap-test.js)
    styleLean: { aggressive: { attack: 1, trade: .5 }, solid: { notrade: .5, king: 0 } },   // style names as leans, used when that knob is not set
    /* Bot labs skill ratios (style.skill = { open, tact, calc, end, def, time, forced }, each a multiplier of the bot's OWN normal mistake rate at its rating, 1 = normal, missing = 1; every engine, it only reads the lines and the position):
       open / end: the slip chance in the opening / ending phase (phaseOf); open > 1 also lets it slip in the first plies. calc: in complicated positions (complexity >= PERSONA.sharpMin). tact: when a tactic is on (the best line is tactGap cp better than the next, or it wins a piece free).
       def: when one of its own pieces is attacked and nothing guards it (a piece that needs defending), and the chance a piece-dropping slip goes uncaught (1 - guard). time: when its clock is low (style.left < PERSONA.clockLow). forced: right after a run of forcing plies (captures or checks, at least forcedPlies in a row).
       weak / strong: what a picked weakness / strength multiplies its ratio by (Bot labs). max: the largest ratio. A ratio above 1 at a rating that rarely slips still lifts the chance to the weak-spot floor, as phase / sit / eg do. */
    labs: { weak: 2.5, strong: .4, max: 4, tactGap: 150, forcedPlies: 4 },
    /* Pressure (Leif, Nov 13): threats and complications in a row make a mistake likelier, less so the stronger the player. pressAt(pos) = max(0, complexity - cx) / cxScale + threat (a piece of the mover's en prise:
       attacked by a lower piece or unguarded, or a mate-in-1 threat; a check is no pressure: its reply is forced and humans err LESS there). pressure = sum over the opponent's last `moves` moves of decay^k x pressAt (k = 0 = now).
       Picked Nov 14 on the Lichess sample (tools/data/ladder-sample.json) over forcing-only, check, threat-only and complexity-only scores: the best split of human mistakes (9.6 mbit a move vs 3.1 for captures and checks).
       m = the gate multiplier by pressure bin (bins = upper edges, the last bin is open): rows [elo, m0..m7], lerp by elo; fitted so bot mistakes by bin follow the human ones (tools/data/ladder-stats-pr.json pr:<bin>) and the human-mix average is 1 at each rating (share = the human
       share of moves per bin, the same rows), so the plain base rates still average to the human data. null = off. A style's `press` (the call site's pressure) is used when given (a FEN-only position has no history). */
    press: { cx: 40, cxScale: 40, threat: 1, decay: .7, moves: 4, bins: [.5, 1, 1.5, 2, 2.5, 3, 4],
      m: [[25,.825,.782,.855,.972,1.107,1.537,1.128,1.054],[200,.825,.782,.855,.972,1.107,1.537,1.128,1.054],[400,.852,.817,.82,.925,1.066,1.55,1.137,1.057],[600,.964,.854,.779,.906,1.032,1.484,1.114,1.023],[800,1.161,.828,.735,.861,.958,1.33,1.099,.965],[1000,1.267,.84,.698,.797,.926,1.172,1.171,.914],[1200,1.266,.915,.626,.786,.936,1.028,1.298,.887],[1500,1.306,.954,.508,.773,.902,.932,1.399,.959],[1800,1.315,.93,.455,.741,.896,.903,1.45,1.121],[2100,1.199,.826,.486,.708,1.022,.961,1.449,1.474],[2400,1.061,.698,.52,.632,1.192,1.039,1.392,1.937],[2800,1.031,.849,.76,.816,1.096,1.019,1.196,1.469],[3200,1,1,1,1,1,1,1,1]],
      share: [[25,.219,.113,.111,.103,.094,.085,.153,.121],[200,.219,.113,.111,.103,.094,.085,.153,.121],[400,.216,.113,.114,.104,.096,.086,.15,.122],[600,.225,.122,.12,.108,.097,.086,.138,.104],[800,.23,.128,.126,.112,.099,.085,.131,.09],[1000,.229,.131,.129,.115,.101,.086,.127,.082],[1200,.23,.132,.132,.116,.102,.086,.125,.076],[1500,.229,.134,.136,.119,.103,.086,.122,.072],[1800,.228,.133,.138,.12,.104,.086,.121,.07],[2100,.241,.135,.139,.119,.101,.084,.116,.065],[2400,.262,.132,.134,.113,.098,.079,.115,.067],[2800,.262,.132,.134,.113,.098,.079,.115,.067],[3200,.262,.132,.134,.113,.098,.079,.115,.067]] },
    /* Bot traits (style.trait = { id: rating points }, 0 = normal; Bot labs / My bots): a move adds the points of every trait whose part of play it is in (traitD: one position test per id in TRAIT_IN) and reads the human curve at e = elo + D (traitE, kept in lo..3200):
       the band rates of `ref` below (errGateW: the plain gate x ref(e) / ref(elo) per band, so a weak part errs more and bigger, as a human of rating e); the engine's cut stays at the real elo and only on the bot's own part. tact and t_* (t_mate = mate1, backrank, mate2, long) move the motif ladder only; def also the guard column; op also the safe opening plies.
       step / min / max = the dial; perDouble = points for a doubled old ratio (= motifCfg.shift); warm / hot = zone limits by |d|, spreadWarm / spreadHot by max(d) - min(d) (design numbers, WAIT-FIT); hi = top base for the rating solve (3200 = no handicap).
       stand = [elo, win, ahead, equal, behind, losing] share of moves; share = the part of moves a trait covers (a number, or [elo, share] rows by lerp): op / mid / end / win / lose real (tools/data/ladder-stats.json), calc by cx:forcing (proxy), tact fitted Nov 13 (bot-sim sf12, 10 draws: a tact -400 bot's extra mistakes over the plain bot's, divided by the plain rate x (mix(elo - 400) / mix(elo) - 1) of MyBots trueRaw; noisy, +-.1), every other one a WAIT-FIT guess.
       atkMin / kdefMin = squares round the enemy / own king (its own square too) the other side attacks, for atk / kdef (WAIT-FIT). No pawn trait: no position test for pawn-structure choices exists (slip.struct only scores single moves). */
    trait: { step: 50, min: -1000, max: 1000, perDouble: 300, warm: 300, hot: 600, spreadWarm: 600, spreadHot: 1000, lo: 25, hi: 3199, atkMin: 3, kdefMin: 3, pressFull: 3,
      stand: [[400, .35, .09, .21, .07, .29], [800, .30, .11, .27, .08, .25], [1500, .23, .12, .35, .10, .20], [2100, .18, .12, .46, .09, .16]],
      share: { op: [[400, .33], [800, .31], [1500, .27], [2100, .24]], mid: [[400, .53], [800, .54], [1500, .57], [2100, .56]], end: [[400, .14], [800, .15], [1500, .16], [2100, .2]],
        win: [[400, .44], [800, .41], [1500, .35], [2100, .30]], lose: [[400, .36], [800, .33], [1500, .30], [2100, .25]],
        tact: [[400, .67], [1000, .16], [1500, .28], [2100, .12]], calc: .3, pressure: [[400, .58], [800, .54], [1500, .53], [2100, .52]], quiet: .25, atk: .15, kdef: .1, def: .08, forced: .05, time: 0, openpos: .3, closed: .15,
        fight: 0, eg_p: .03, eg_n: .01, eg_b: .015, eg_ocb: .005, eg_r: .04, eg_q: .015, eg_mixed: .035, t_fork: .03, t_pin: .02, t_mate: .02, t_disc: .01, t_defender: .01, t_quiet: .01 },
      /* ref = the human reference a trait reads (only traits: the fitted plain numbers above stay): rows [elo, opI, opM, opB, midI, midM, midB, endI, endM, endB] = the rate per move of a 50-100 / 100-300 / 300+ cp error in that phase (errPhase), lerp by elo.
         Built by tools/trait-ref.js from tools/data/ladder-stats.json (Lichess Sep 2026, rapid; classical blended in from 2200 to 2400, shrunk by its thin sample), forced non-increasing (pool adjacent violators), smoothed, strict; above 2550 the plain slip column's shape (3200 = 0). Rerun it after a refit: node tools/trait-ref.js write=1.
         WAIT-FIT: 2400+ rests on 1-7k rapid moves per phase and band (classical 20-170); the human endgame rate is about flat from 25 to 1800 in this data (eval cap and lopsided low-rated endings), so an endgame trait there moves play only a few percent. */
      ref: [[25, .148, .0993, .0601, .115, .205, .265, .0282, .0518, .29], [200, .139, .0921, .0455, .111, .176, .238, .0281, .0517, .208], [400, .122, .0789, .0334, .106, .161, .192, .0257, .0458, .163], [600, .11, .0648, .0227, .105, .142, .138, .0218, .0365, .132], [800, .0991, .0523, .016, .105, .126, .103, .0196, .0353, .107], [1000, .0898, .0433, .0111, .104, .115, .0807, .0181, .0319, .0892], [1200, .0827, .0357, .00774, .102, .103, .0628, .0164, .0275, .0739], [1400, .0742, .028, .00511, .0974, .0907, .0491, .0148, .0245, .0625], [1600, .0631, .0214, .00332, .0915, .0801, .0389, .0134, .0216, .0515], [1800, .0502, .0152, .00188, .0838, .0684, .0303, .0126, .0201, .0429], [2000, .037, .00986, .00105, .0735, .0555, .0216, .0111, .0175, .0329], [2200, .0298, .00692, .000721, .0651, .0451, .0156, .0101, .0131, .0271], [2400, .0257, .00584, .000345, .0538, .035, .0133, .00744, .0101, .0212], [2550, .0133, .00267, 0, .0477, .0312, .0125, .00264, .00732, .0168], [2800, .0077, .00154, 0, .0276, .018, .00724, .00152, .00423, .00968], [3200, 0, 0, 0, 0, 0, 0, 0, 0, 0]],
      /* motifTail: in trait mode a tactic weakness also misses kinds the ladder row already counts as always seen (above its fullElo): an extra miss of miss x 2^(-(x - fullElo) / per) at the part's rating x, minus the same at the real elo (0 for a plain bot; WAIT-FIT guess) */
      motifTail: { miss: .2, per: 300 },
      /* gain = how much of the human change in a part the gate takes, per phase: part of a plain bot's mistakes come from outside the gate (its ina band, picks, fallbacks) and do not move, so the gate must move more than the human ratio for the part's mistake rate to follow it; a number or [real elo, gain] rows.
         Refitted Nov 13 on the equal-position ref (bot-sim on tools/data/bot-lines.json, sf12 view, 4 draws, joint mix): a -400 weakness makes that phase's mistake rate (>= 100 cp) = the plain bot's x ref(elo - 400) / ref(elo) (mistakes + blunders), within 3% at the rows.
         The plain bot's own curve is no target: after the refit it is flat in the ending (all standings) from 600 to 1500, as the human one is. eng.builtin.gain: the same fit on the built-in view (its plain errors come from the search, so its gate needs other numbers). WAIT-FIT: op at 2700 rests on 0.4% opening mistakes. */
      gain: { op: [[400, 1.65], [1000, .5], [1500, .6], [2100, .34], [2700, 5.47]], mid: [[400, 2.64], [1000, 2.92], [1500, 1.21], [2100, 1.21], [2700, 1.46]], end: [[400, 4.72], [1000, 3.39], [1500, 1.56], [2100, 1.61], [2700, 1.28]] },
      /* eq = "Plays to the score" (style.eq = { pts, moves, target, trade }; eqShift): a rating shift by standing through the trait path (errGateW + motif ladder), so its errors are the normal errors of the shifted rating. target = cp from the PLAYER's view (0 = equal, +100 = the player a pawn up, at most tmax);
         x = the bot's top line minus its target (-target): x >= dead plays like elo - s, x <= -dead like elo + s, 0 in between; s = pts (at most max) x min(1, (|x| - dead) / span) x fade x (1 +- jitter): fade = 1 until the last `fade` moves of its window (moves 0 = whole game), then down to 0 a move at a time.
         trade = a trade lean level (like slip.trade, 0-3) on only in that window and only while the bot is at or above its aim (x >= 0), times tradeB on the built-in engine (0: its shallow scores made the lean overshoot, +40 cp lost a move at 1000). A pull, not a guarantee.
         deep: behind its aim (a positive shift s) the bot also searches floor(s / per) plies deeper, at most max (eqDeep): on the built-in engine always (think: a second search), on another engine from sfFrom up (BotMove.play: the same lines again at depth + plies), where the plain gate has little left to remove; inside capMs, take = the part of the slip share that search may use (WAIT-FIT).
         len / centers only for the shown true rating (MyBots trueRaw): the game length its window is read against, and the bot's cp at the middle of each BRAIN.trait.stand bin (win, ahead, equal, behind, losing) (WAIT-FIT guesses). */
      eq: { span: 250, dead: 50, fade: 5, jitter: .2, max: 600, tmax: 500, moves: 40, len: 40, centers: [300, 125, 0, -125, -300], tradeB: 0, deep: { per: 300, max: 2, sfFrom: 2100, take: .5 } } },
    /* Tactic ladder (Chess.brain, any engine's lines): one row per kind of tactic [id, startElo, fullElo, flags?]. Below startElo the bot does not see that kind, at fullElo and above it always does, between the chance rises linearly (chess.com rapid ratings).
       Two sides: (a) its own best line of that kind is found only with that chance, else it plays its best line that is not that kind; (b) a slip whose best reply is that kind is caught (dropped from the slip pool) with that chance.
       Kinds: free = a free piece (own: the seeFree / guard columns of lv do it, with their own curve, so the row is only listed); mate1 = mate in 1 (not on the back rank); backrank = back-rank mate in 1; mate2 = mate in 2 (by the line's mate score, side (a) only);
       fork; pin = pin or skewer; disc = discovered attack; defender = takes a piece that guarded another, which is then loose; quiet = a quiet move (no capture, check, promotion or other kind) that wins (at least quietWin cp) and stands out by quietGap cp;
       long = mate in 3 or more (by the line's mate score; combinations that win material only are not detected, the lines carry no pv). flags { todo: true } = no detector, the brain ignores the row.
       style.skill.tact shifts the ladder: effective rating = elo - shift x log2(tact) (x2 = behaves like a bot `shift` lower, x0.5 higher, x0 sees everything). A kind counts as a tactic only when its line beats the best line without that kind by gap cp (quiet: the next line by quietGap).
       Side (b) skips fork and pin for a bot with slip.geo (it walks into those on purpose). Starting guesses, Leif tunes them. */
    motifs: [['free', 25, 900, { own: true }], ['mate1', 100, 800], ['fork', 400, 1200], ['pin', 600, 1500], ['backrank', 700, 1500], ['mate2', 800, 1700], ['disc', 1000, 1800], ['defender', 1200, 2000], ['quiet', 1600, 2400], ['long', 1500, 2600]],
    motifCfg: { gap: 100, quietGap: 150, quietWin: 100, quietFloor: -150, shift: 300 },
    /* Human-like time use (BotMove.waitFor, bot-move.js): the wait before a bot's move shows; in a clock game it comes off the bot's clock. share = the part of the clock left spent on an ordinary move at rating lo / hi (linear between; aimed at Lichess blitz: 6.8 s at 800, 5.5 s at 1600 on moves 10-20 of 5+0).
       open = x for the first openPly plies. cap: the wait never passes this part of the clock left (except a flag). incShare: part of the increment added to the target. jitter: each wait is x (1 +- jitter).
       speed = the bot's style (cfg.speed). noClock = forced on with no clock: base seconds for an ordinary move, never over max.
       Fitted Nov 14 on Lichess clocks (tools/data/ladder-stats-clk.json, Sep 2026, blitz + rapid, moves after the opening; kinds from the board replay of analysed games):
       kind = x on the share by BotMove.kindOf, rows [elo, x] (lerp): forced (one legal move), recap, check (a reply to a check), crit (pressure >= critP, Chess.pressure), norm (the rest); scaled so the human mix of kinds averages 1.
       scr = time scramble by the clock left in seconds (secs = bin edges, secBin: >= 120, 60, 30, 10, 5, under 5): t rows [elo, x0..x5] on the time share; m rows [elo, m0..m5] = the error gate multiplier (errGateW, style.leftMs; an engine row's own clk.m wins),
         the human mistake rate (>= 100 cp) by bin over its rate (phase-standardised, bullet + blitz + rapid), normalised so the human rapid mix of bins (share rows) averages 1 at each rating (the base rates stay matched); no style.leftMs (no clock) = 1.
         gain rows [elo, G]: the gate takes 1 + G (m - 1), fitted Nov 14 by tools/bot-sim.js (sf12, 4 draws, leftMs 300000 vs 3000) so the bot's mistake rate under 5 s over its rate over 120 s follows the human ratio (WAIT-FIT: +-.4 points of sim noise).
       opp = clock tactics when the player is short of time (under low x the start clock, BotMove.lowOf): fast = x on its wait (only while its own clock is the bigger), keep = chance a move gets the notrade lean at lvl (keeps pieces on: the human trade rate drops), resign x BRAIN.resign.oppLow.
       flag = loses on time: under `under` seconds a move flags with chance h[time class] (rows [elo, h]); over = seconds past the clock the wait runs. h = the human rate ONCE IN A REAL SCRAMBLE: Lichess Sep 2026 fl (tools/data/ladder-stats-clk.json), sides that lost on time over
         their moves started under 10 s, the row's own 100-point band (refit Nov 15: the old rows sat 10-16% under the raw at 400-1200, no reason recorded); rapid 2400 pools 2200-2500 (79 flags), classical = rapid (under 20 flags a band). A 'time' strength (+pts) x 2^(-pts / timePer); a weakness keeps h (its extra flags come from reaching the scramble).
       Leif, Nov 15: "Bots should rarely flag unless they have much better play in the early and middle game." safe = how a plain bot (time >= 0) keeps out of a scramble: a reserve R = max(sec, share x start clock); no wait over max((left - R) / mtg, left x low) + the increment part
         (it speeds up before the clock gets dangerous; design numbers). burn = the 'time' weakness (time < 0): in moves 1..moves it spends spend^(-pts / timePer) x the time (1.25 at -300: picked so a -300 bot's 5+0 flags land near Lichess blitz, 10% / 5-6% at 800-2100) (no reserve, the human scramble rows scr.t) and plays better there: TRAIT_IN.time adds early x |pts| (-300 = +300: about a quarter fewer mistakes of 100 cp or more at 1500, and a ply deeper on the built-in engine; Leif: "much better play") while
         its clock share is at least PERSONA.clockLow; under that the trait's own points (a weakness) as before, and the scramble gate (clockMul) steepens. A strength (+pts) waits 2^(-pts / timePer) x all game, keeps the reserve, calms the gate. timePer = trait points per doubling.
         burn.share = the share of a player's moves in moves 1-30 (Lichess rapid tn, 3 bands pooled), burn.low = the share of a time -300 bot's moves under clockLow (tools/bot-clock-test.js clock sim, 5+0, Lichess blitz game lengths): both price the trait in MyBots trueRaw.
         burn.mtg (Nov 15): the weakness keeps no reserve but no wait passes left / (mtg x mtgAt / start clock) (was none: it lost 28-39% of 3+0 games on time vs Lichess blitz 6-10%); now 3+0 11-12%, 5+0 4-9%, 10+0 0.4-2.2% (rapid humans 1.2-3.8%) at 800-2100.
       fit (Phase 4 part 3, Nov 22; off = fit.on false or waitFor's off.clockfit: the lo / hi / shareLo / shareHi / openPly / open formula above, exactly): rows by rating instead, fitted by tools/clock-fit.js on people's rapid clocks
         (tools/data/human-games.jsonl q 0, folds 1-4, 400 games a band, the move's kind and loss replayed; fold 0 held out): share = the part of the clock left on an ordinary move, open = x for the first openPly plies,
         loss = x by the chosen move's loss (cp under its best line: the brain's result loss, BotMove.waitFor o.loss; bins at cp), scaled so people's bin mix averages 1 (no loss given = 1). */
    clock: { lo: 800, hi: 1600, shareLo: .03, shareHi: .0243, openPly: 10, open: .35, cap: .5, incShare: .5, jitter: .5, speed: { fast: .6, normal: 1, slow: 1.6 }, noClock: { base: 1.5, max: 3 }, critP: 3, timePer: 300,
      /* fit rows: tools/clock-fit.js run Nov 22 (docs/bots/work/p4clock-build/fit-run3.log; share fitted where the clock is ample, left >= .4 x base). Fold 0 (s a move, people / before / now): all 10.3 / 13.9 / 9.6 at 200, 10.1 / 11.5 / 9.7 at 1200,
         11.0 / 9.2 / 10.1 at 2000; first 10 moves 9.1 / 13.1 / 8.9, 6.4 / 11.4 / 7.0, 6.2 / 10.3 / 6.4; 100-299 cp moves over 0-9 x1.56-1.97 / x0.92-1.24 / x1.30-1.72.
         shortcut: under .4 of the base clock bots think 3-4 s a move where people keep 7-10 s (share x left, scr.t and the safe reserve for Leif's "rarely flag"), upgrade with a time model by clock bin and the flag sims of tools/bot-clock-test.js
         shortcut: rapid-only fit used on every time control; on Lichess blitz (ladder-stats-clk.json, middlegame, clock >= 120 s) people's share is flat by rating (.042 at 200, .035 at 2200), so against the rapid match blitz bots spend x.65 at 200 ... x1.12 at 2200 (the formula before: x1.03 ... x.76; docs/bots/work/p4clock-fix/blitz-check.txt), WAIT-FIT: a time-class row once per-move blitz games below 2300 are in tools/data/human-games.jsonl */
      fit: { on: true, openPly: 20, open: [[300, .678], [500, .615], [700, .555], [900, .556], [1100, .478], [1300, .463], [1500, .418], [1700, .398], [1900, .343], [2100, .3], [2300, .29], [2500, .296]],
        share: [[300, .019], [500, .0205], [700, .0226], [900, .0227], [1100, .0233], [1300, .0242], [1500, .0251], [1700, .0272], [1900, .0321], [2100, .0359], [2300, .0362], [2500, .0348]],
        loss: { cp: [10, 50, 100, 300], x: [[300, .864, .903, 1.137, 1.267, 1.222], [500, .875, .921, 1.112, 1.231, 1.33], [700, .897, .916, 1.12, 1.229, 1.293], [900, .896, .901, 1.153, 1.258, 1.39], [1100, .891, .943, 1.177, 1.246, 1.286], [1300, .87, .952, 1.144, 1.332, 1.397],
          [1500, .876, .979, 1.148, 1.295, 1.369], [1700, .884, .969, 1.155, 1.312, 1.586], [1900, .885, .967, 1.205, 1.365, 1.619], [2100, .878, .98, 1.263, 1.511, 1.697], [2300, .866, 1.016, 1.288, 1.457, 1.866], [2500, .865, 1.022, 1.364, 1.547, 1.771]] } },
      safe: { sec: 15, share: .1, mtg: 20, low: .02 }, burn: { moves: 30, spend: 1.25, early: 1, mtg: 12, mtgAt: 180, share: [[400, .8], [800, .78], [1500, .73], [2100, .69]], low: [[800, .098], [1500, .068], [2100, .096]] },
      kind: { forced: [[400, 0.555], [600, 0.501], [800, 0.454], [1000, 0.428], [1200, 0.401], [1500, 0.35], [1800, 0.299], [2100, 0.249], [2400, 0.236]], recap: [[400, 0.469], [600, 0.46], [800, 0.454], [1000, 0.446], [1200, 0.443], [1500, 0.44], [1800, 0.431], [2100, 0.424], [2400, 0.417]], check: [[400, 0.667], [600, 0.654], [800, 0.642], [1000, 0.635], [1200, 0.617], [1500, 0.581], [1800, 0.533], [2100, 0.484], [2400, 0.475]], crit: [[400, 1.254], [600, 1.286], [800, 1.303], [1000, 1.314], [1200, 1.322], [1500, 1.325], [1800, 1.336], [2100, 1.357], [2400, 1.39]], norm: [[400, 1.027], [600, 1.028], [800, 1.029], [1000, 1.03], [1200, 1.03], [1500, 1.032], [1800, 1.032], [2100, 1.031], [2400, 1.022]] },
      kindShare: { forced: [[400, 0.02], [600, 0.019], [800, 0.016], [1000, 0.015], [1200, 0.013], [1500, 0.012], [1800, 0.01], [2100, 0.009], [2400, 0.009]], recap: [[400, 0.083], [600, 0.089], [800, 0.093], [1000, 0.096], [1200, 0.098], [1500, 0.099], [1800, 0.097], [2100, 0.094], [2400, 0.089]], check: [[400, 0.093], [600, 0.084], [800, 0.075], [1000, 0.069], [1200, 0.064], [1500, 0.06], [1800, 0.057], [2100, 0.057], [2400, 0.057]], crit: [[400, 0.275], [600, 0.247], [800, 0.229], [1000, 0.219], [1200, 0.212], [1500, 0.21], [1800, 0.205], [2100, 0.196], [2400, 0.19]], norm: [[400, 0.529], [600, 0.562], [800, 0.586], [1000, 0.602], [1200, 0.613], [1500, 0.62], [1800, 0.631], [2100, 0.644], [2400, 0.655]] },
      scr: { secs: [120, 60, 30, 10, 5], t: [[400, 1, 2.733, 4.388, 6.945, 11.68, 16.138], [600, 1, 2.631, 4.23, 6.696, 11.297, 16.089], [800, 1, 2.59, 4.181, 6.596, 11.186, 15.94], [1000, 1, 2.558, 4.131, 6.507, 10.947, 15.653], [1200, 1, 2.513, 4.035, 6.314, 10.479, 15.197], [1500, 1, 2.41, 3.788, 5.76, 9.321, 13.827], [1800, 1, 2.364, 3.563, 5.178, 8.311, 12.347], [2100, 1, 2.426, 3.457, 4.72, 7.707, 11.094], [2400, 1, 2.434, 3.273, 4.176, 6.892, 10.164]],
        m: [[400, 1.002, 0.907, 1.007, 0.994, 1.015, 1.016], [600, 1, 0.925, 1.05, 1.061, 1.075, 1.07], [800, 0.999, 0.963, 1.09, 1.086, 1.134, 1.114], [1000, 0.996, 1.004, 1.127, 1.166, 1.171, 1.179], [1200, 0.993, 1.04, 1.17, 1.261, 1.238, 1.254], [1500, 0.984, 1.089, 1.231, 1.347, 1.345, 1.385], [1800, 0.963, 1.136, 1.324, 1.496, 1.484, 1.569], [2100, 0.92, 1.207, 1.431, 1.671, 1.705, 1.807], [2400, 0.898, 1.22, 1.44, 1.71, 1.906, 1.895], [3200, 1, 1, 1, 1, 1, 1]],
        gain: [[800, 1.4], [1500, 3.6], [2100, 2.8]],
        share: [[400, 0.967, 0.017, 0.009, 0.005, 0.001, 0.001], [600, 0.963, 0.019, 0.01, 0.006, 0.001, 0.001], [800, 0.959, 0.02, 0.011, 0.007, 0.001, 0.001], [1000, 0.955, 0.022, 0.012, 0.008, 0.001, 0.001], [1200, 0.946, 0.026, 0.015, 0.01, 0.002, 0.001], [1500, 0.925, 0.034, 0.021, 0.016, 0.003, 0.002], [1800, 0.891, 0.045, 0.031, 0.026, 0.005, 0.003], [2100, 0.847, 0.057, 0.042, 0.036, 0.011, 0.007], [2400, 0.82, 0.067, 0.056, 0.042, 0.009, 0.007]] },
      opp: { low: .1, fast: [[400, 0.835], [600, 0.859], [800, 0.877], [1000, 0.891], [1200, 0.898], [1500, 0.899], [1800, 0.913], [2100, 0.902], [2400, 0.885]], keep: [[400, 0], [600, 0], [800, 0], [1000, 0], [1200, 0], [1500, 0], [1800, 0], [2100, 0.005], [2400, 0]], lvl: 1 },
      flag: { under: 10, over: .5, h: { bullet: [[400, 0.1428], [600, 0.1138], [800, 0.1021], [1000, 0.0909], [1200, 0.0809], [1500, 0.0651], [1800, 0.0506], [2100, 0.0391], [2400, 0.0295]], blitz: [[400, 0.1482], [600, 0.124], [800, 0.1142], [1000, 0.1055], [1200, 0.0992], [1500, 0.0855], [1800, 0.0638], [2100, 0.044], [2400, 0.0313]], rapid: [[400, 0.2086], [600, 0.2086], [800, 0.1837], [1000, 0.1745], [1200, 0.1616], [1500, 0.1342], [1800, 0.096], [2100, 0.0626], [2400, 0.0454]], classical: [[400, 0.2086], [600, 0.2086], [800, 0.1837], [1000, 0.1745], [1200, 0.1616], [1500, 0.1342], [1800, 0.096], [2100, 0.0626], [2400, 0.0454]] } } },
    /* Resign (BotMove.resignNow; Leif, Nov 14: "only when the bot is totally lost and in an endgame ... we dont want the bot resigning before a player knows they have a mate"). Hard limits, never fitted: only in an ending (errPhase 'end');
       no mate on the board: its own score at or under -cp for its last `hold` moves and the player at least `edge` points of material up (P1 N3 B3 R5 Q9: nothing left to convert); a mate against it: never when it is mate in mateShort or fewer
       (the player plays it out), a longer one only when it is helpless (Leif: "unless it has no pieces or pawns that can do anything"): at most mate.pieces pieces besides king and pawns, every pawn stuck (no legal move) or, with mate.loose, falling (attacked, not defended). Then per move chance p(elo) (lerp), fitted to the Lichess hazard (tools/data/ladder-stats-rd.json eL: resignations per
       decision point of the loser in a totally lost ending), times 2^(-fight / fightPer) (the 'fight' trait: -300 = twice as quick to resign). pause = seconds before it shows (random in the range).
       oppLow = x on that chance while the player is short of time (BotMove.lowOf; never over 1, so it only plays on longer): Lichess rsT, resignations per decision point in a totally lost ending with the opponent under 10% of the base clock over the same with more (all classes; tools/data/ladder-stats-clk.json). */
    resign: { cp: 1500, hold: 3, edge: 8, mateShort: 3, deepNodes: 150000, mate: { pieces: 0, loose: true }, p: [[550, .049], [950, .07], [1350, .092], [1750, .105], [2200, .085], [2400, .085]], fightPer: 300, pause: [1.5, 4], oppLow: [[400, 0.459], [600, 0.531], [800, 0.545], [1000, 0.528], [1200, 0.513], [1500, 0.503], [1800, 0.466], [2100, 0.434], [2400, 0.314]] },   // p fitted Nov 14 (rapid, 3.7M games, 1.2 GB of Sep 2026): eL hazard 4.9 / 7.0 / 9.2 / 10.5 / 8.5% per move at 400-700 / 800-1100 / 1200-1500 / 1600-1900 / 2000+ (n 2892, pooled: placed at 2200, flat above). deepNodes: node budget of BotMove.mateNear (the player's mate in mateShort or fewer, proved before it resigns; over budget = plays on)
    /* Draws (BotMove.drawOffer / drawAccept / repTake). offer: after its move, |own score| <= cp, from move `move`, at most `mat` material on the board (both sides), at least `gap` moves after its last offer: chance p(elo) per move (fitted: agreed draws per level ply, ladder-stats-rd lvl / dLv),
       times 2^(-fight / fightPer). accept (the player offers): from move `move`, yes when its own score minus its aim (Plays to the score: -target; 0 without) is at most cp(elo) - fight x fightCp (cp per trait point), else no.
       rep: a move that repeats the position into a draw (style.rep = { u: [uci], take }, Chess.brain): when its top line is <= -worseCp it scores the repetition as 0 with chance take(elo) x 2^(-fight / fightPer) (steers into it), when >= betterCp always (avoids it), else as the engine said. */
    // offer.p = 2 x the human agreements per level ply from move 30 (rapid 9.8 / 11.5 / 14.1 / 18.7 / 23.5 / 33.6 per 10k plies; a Nov 14 review recomputed 9.5 / 11.7 / 12.9 / 17.5 / 25.3 / 33.6, 2400+ only 2 draws: WAIT-FIT). Why x2: dLv counts agreements over both sides' plies, so per bot ply that is 2 x dLv / lvl; half of them start with the bot's offer (the player offers too, pdraw) = 1 x; and about half of offers are taken, so offers = 2 x. The 'half taken' share is a guess; accept.cp is a guess (a PGN has no declined offers)
    draw: { offer: { cp: 50, move: 30, mat: 99, gap: 10, p: [[550, .002], [950, .0023], [1350, .0028], [1750, .0037], [2150, .0047], [2400, .0067]] }, accept: { move: 20, cp: [[400, -150], [1500, -30], [2400, 10]], fightCp: .1 }, rep: { worseCp: 100, betterCp: 50, take: [[400, .3], [1500, .6], [2400, .9]], again: true /* p4fix 1.5: at >= betterCp a move into a position seen before (style.again / againOf) scores 0 too: built-in round nov19-bi, 4 of 8 threefolds came from the winning side letting the loser repeat; false = before, exactly */ }, fightPer: 300 },
    /* Won games and missed mates (Chess.brain; docs/bots/archive/BOT-COMPLAINTS-RESEARCH.md complaint 6). Each is a chance per chance-position, through errGateW's kind path (c.kind: the row at the part's rating e x pressure x clock; an engine row's own won.<kind> wins). Rows [elo, p], lerp.
       mate: a mate on the board (after the tactic ladder) is not played with chance p1 / p2 / p3 (mate in 1 / 2 / 3+); then the best non-mating move of a drawn band: blu (loss >= 300 on the 1000-capped scale) with chance blu, else mis (100-300), the other when empty.
         Fitted Nov 14: Lichess Sep 2026 mtL (tools/data/ladder-stats-mt.json, the mate lost with loss >= 100) minus the plain bot's own miss on the same test (tools/data/bot-ladder-sf4/sf5 lines), p = (human - bot) / (1 - bot).
       stale: in a won ending (top >= cp, at most men men) a stalemating move is played with chance p (per position where one exists). cnt: from ply fromPly, a capture the simple count (givenUp <= 0) calls fine that truly loses >= loss (tools/only-move.js cnt), chance p per position that has one.
       race: line 1 a pawn-race move (raceKind at rank, beats line 2 by gap; only-move.js race) is missed with chance p. hope: top <= from (clearly lost, not in check): with chance p the best line within cost that sets a fresh threat (threatAfter: a capture winning >= win by the count, or a mate in 1).
         cnt / race / hope fitted Nov 14 on tools/data/only-move.json (532 human games, 2 lines) vs the bot files' lines, p = (human x chances - bot) / (opportunities x (1 - human)); WAIT-FIT: race and hope rest on 7-130 / 160-300 chances a band. */
    won: { mate: { p1: [[200, .14], [400, .111], [800, .069], [1200, .066], [1500, .051], [2100, .033], [3200, 0]], p2: [[200, .09], [400, .086], [800, .081], [1200, .075], [1500, .07], [2100, .023], [3200, 0]],
        p3: [[200, .048], [400, .048], [800, .035], [1200, .035], [1500, .033], [2100, 0]], blu: [[200, .72], [1500, .72], [2100, .65]] },   // human rapid miss (loss >= 100): m1 14.0 / 11.1 / 6.9 / 6.6 / 5.1 / 3.3 %, m2 9.0 / 8.6 / 8.1 / 7.5 / 7.0 / 2.3, m3+ 8.6 / 8.6 / 7.3 / 7.4 / 7.2 / 4.0; the plain bot 0 / 0 / about 4 (horizon); blu = the human blunder share of misses (m1-2 .73-.8, m3+ .6-.67)
      /* stale p = human stalemates by the side that stood >= 500 per such side-game (rapid mt run: 10.1 / 6.3 / 4.4 / 2.2 / 2.2 / 3.5 per 1000) over the chances per won side-game (.056, tools/data/only-move.json: 33 positions with a stalemating move in 594 side-games; WAIT-FIT). Fifty-move draws by a won side: 0.00 per 1000 in the data, not modelled. */
      stale: { cp: 500, men: 10, p: [[200, .18], [400, .11], [800, .08], [1200, .04], [2100, .03], [3200, 0]] }, cnt: { loss: 150, fromPly: 16, p: [[200, .22], [400, .24], [800, .22], [1200, .16], [1500, .15], [2100, .05], [3200, 0]] },   // Nov 14 refit after the real round (tools/data/bot-ladder-sf6.json): cnt lost% bot 18.8 / 16.1 / 5.9 / 12.4 / 9.5 / 9.4 vs human 12.3 / 11.8 / 13.7 / 9.8 / 9.6 / 4.8 (was .27 / .22 / .19 / .16 / .09)
      race: { rank: 6, gap: 100, p: [[200, .15], [1500, .15], [2100, .07], [3200, 0]] }, hope: { from: -300, cost: 50, win: 150, p: [[200, .1], [400, .15], [800, .12], [1500, .12], [2100, .03], [3200, 0]] } },
    /* Slips with a reason (docs/bots/archive/BOT-COMPLAINTS-RESEARCH.md idea 1; Chess.slipCause / moveKind / distract, counted on human games by tools/ladder-stats.js: md, bc, nk). win = what the simple count must win for a free piece / a threat.
       mate: a missed mate needs a distraction (Leif, Nov 15): the BRAIN.won.mate chance x m1 / m2 row of the position's distraction kind (mate in 1 / 2+; x = the human P(miss | kind) over P(miss), so the human kind mix averages 1 and the overall rate per rating stays),
         pick = when it misses with a distraction, what humans then played [took the free piece, played the tactic, defended, other] (other = the old best non-mating move of a band). A distraction move missing from the lines is scored by a depth-2 own search (at most ms); with no real miss in the lines (real games: all mates or crushing, so no mate was ever missed there, tools/data/bot-ladder-sf7/sf8.json), up to look other moves are scored the same way.
       cause: a blunder (the blu band) picks its cause by the human shares at its rating (rows [elo, share], lerp), then a move of that cause by the old weights; trait = the t_* trait that shifts a cause's share (x 2^(-pts / trait.perDouble): a weak-on-pins bot blunders into pins).
       kind: a mistake or inaccuracy (ina / mis bands) weighs each move by its look (moveKind): the human share of that kind among errors over its share among all legal moves there. The candidates stay HUMAN.look (more made the pools fuller, so more blunders: the fitted rates moved). */
    slips: { win: 200,
      mate: { m1: { threat: [[200, 1.456], [400, 1.366], [800, 1.302], [1200, 1.198], [1500, 1.133], [2100, 1.171], [2400, 1.248]], free: [[200, 1.034], [400, 1.013], [800, 1.068], [1200, 1.045], [1500, 0.969], [2100, 1.094], [2400, 0.992]], tactic: [[200, 0.855], [400, 0.879], [800, 0.925], [1200, 0.945], [1500, 0.995], [2100, 1.096], [2400, 1.046]], none: [[200, 0.527], [400, 0.604], [800, 0.618], [1200, 0.762], [1500, 0.782], [2100, 0.554], [2400, 0.719]] },
        m2: { threat: [[200, 1.92], [400, 1.722], [800, 1.726], [1200, 1.527], [1500, 1.534], [2100, 1.705], [2400, 1.701]], free: [[200, 0.986], [400, 1.048], [800, 1.17], [1200, 1.17], [1500, 1.194], [2100, 1.273], [2400, 1.368]], tactic: [[200, 0.875], [400, 0.946], [800, 1.015], [1200, 1.082], [1500, 1.082], [2100, 1.199], [2400, 1.298]], none: [[200, 0.361], [400, 0.35], [800, 0.304], [1200, 0.335], [1500, 0.312], [2100, 0.272], [2400, 0.299]] },
        ms: 150, look: 6, pick: { threat: [0.141, 0.206, 0.344, 0.309], free: [0.488, 0.122, 0.0, 0.389], tactic: [0.0, 0.25, 0.0, 0.75] } },
      cause: { share: { back: [[200, 0.012], [400, 0.012], [800, 0.011], [1200, 0.009], [1500, 0.007], [2100, 0.005], [2400, 0.004]], mate: [[200, 0.026], [400, 0.028], [800, 0.028], [1200, 0.025], [1500, 0.022], [2100, 0.017], [2400, 0.019]], fork: [[200, 0.139], [400, 0.136], [800, 0.136], [1200, 0.136], [1500, 0.132], [2100, 0.131], [2400, 0.129]], pin: [[200, 0.166], [400, 0.164], [800, 0.162], [1200, 0.16], [1500, 0.157], [2100, 0.149], [2400, 0.142]], disc: [[200, 0.064], [400, 0.063], [800, 0.064], [1200, 0.065], [1500, 0.067], [2100, 0.066], [2400, 0.059]], count: [[200, 0.087], [400, 0.088], [800, 0.09], [1200, 0.084], [1500, 0.08], [2100, 0.069], [2400, 0.065]], long: [[200, 0.043], [400, 0.047], [800, 0.046], [1200, 0.041], [1500, 0.038], [2100, 0.036], [2400, 0.037]], hang: [[200, 0.274], [400, 0.251], [800, 0.219], [1200, 0.203], [1500, 0.195], [2100, 0.189], [2400, 0.187]], quiet: [[200, 0.153], [400, 0.17], [800, 0.2], [1200, 0.225], [1500, 0.245], [2100, 0.275], [2400, 0.282]], other: [[200, 0.037], [400, 0.04], [800, 0.045], [1200, 0.051], [1500, 0.057], [2100, 0.064], [2400, 0.076]] },
        trait: { back: 't_mate', mate: 't_mate', fork: 't_fork', pin: 't_pin', disc: 't_disc', count: 't_defender', quiet: 't_quiet' } },
      kind: { w: { check: [[200, 2.396], [400, 2.34], [800, 2.245], [1200, 2.086], [1500, 1.975], [2100, 1.786], [2400, 1.823]], capture: [[200, 3.32], [400, 3.259], [800, 3.089], [1200, 2.871], [1500, 2.79], [2100, 2.603], [2400, 2.543]], attack: [[200, 1.313], [400, 1.316], [800, 1.26], [1200, 1.214], [1500, 1.17], [2100, 1.109], [2400, 1.097]], develop: [[200, 1.327], [400, 1.425], [800, 1.667], [1200, 1.807], [1500, 1.847], [2100, 1.809], [2400, 1.773]], forward: [[200, 0.72], [400, 0.731], [800, 0.763], [1200, 0.795], [1500, 0.819], [2100, 0.877], [2400, 0.895]], side: [[200, 0.514], [400, 0.501], [800, 0.532], [1200, 0.575], [1500, 0.605], [2100, 0.652], [2400, 0.671]], back: [[200, 0.609], [400, 0.59], [800, 0.63], [1200, 0.656], [1500, 0.655], [2100, 0.662], [2400, 0.657]] } } } };
  function brainLv(elo) {
    const L = BRAIN.lv, row = r => ({ slip: r[1], tol: r[2], seeFree: r[3], guard: r[4], depth: r[5], hang: r[6] || 0 }); if (!(elo > L[0][0])) return row(L[0]);
    for (let i = 1; i < L.length; i++) if (elo <= L[i][0]) { const a = L[i - 1], b = L[i], t = (elo - a[0]) / (b[0] - a[0]), f = j => (a[j] || 0) + ((b[j] || 0) - (a[j] || 0)) * t; return { slip: f(1), tol: f(2), seeFree: f(3), guard: f(4), depth: b[5], hang: f(6) }; }
    return row(L[L.length - 1]);
  }
  /* error model helpers (BRAIN.err): the human phase of pos, the standing of a score, the interpolated row at elo; lerp = [[x, y]] rows at x, clamped at the ends */
  const lerp = (R, x) => { if (!(x > R[0][0])) return R[0][1]; for (let i = 1; i < R.length; i++) if (x <= R[i][0]) { const a = R[i - 1], b = R[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return R[R.length - 1][1]; };
  const errPhase = pos => { let men = 0; for (let i = 0; i < 64; i++) if (pos.b[i]) men++; return men <= BRAIN.err.endMen ? 'end' : (pos.full || 1) <= BRAIN.err.openMoves ? 'op' : 'mid'; };
  const errStand = cp => { const s = BRAIN.err.standCp; return cp >= s[0] ? 'win' : cp >= s[1] ? 'ahead' : cp > s[2] ? 'equal' : cp > s[3] ? 'behind' : 'losing'; };
  const ERRK = ['elo', 'wI', 'wM', 'wB', 'op', 'mid', 'end', 'win', 'ahead', 'equal', 'behind', 'losing'];
  const errAt = elo => { const R = BRAIN.err.rows, o = {}; ERRK.forEach((k, j) => { o[k] = lerp(R.map(r => [r[0], r[j]]), elo); }); return o; };
  /* Rating scales. The app shows chess.com rapid (bot ratings, the Elo slider); a bot can say its rating is on another scale (ChessBots sc: classical / blitz / bullet).
     RATING.rows = equal strength on each scale, cols in RATING.cols order (null = no data). Source: ChessGoals.com rating comparison (chessgoals.com/rating-comparison, updated July 2026, about 20,000 active players;
     Lichess rows only players with RD < 150; no FIDE data below about FIDE 1550). Here 'classical' = FIDE classical. rating(r, from, to) converts, linear between rows and along the end rows outside them
     (shortcut: below chess.com rapid 925 there is no data, so 25-900 are extrapolated from the first rows; replace when a source covers beginners). */
  const RATING = { cols: ['rapid', 'lichess-rapid', 'lichess-classical', 'classical', 'blitz', 'bullet'],
    rows: [[925, 1290, 1505, null, 500, 815], [1075, 1425, 1575, null, 700, 995], [1220, 1555, 1650, null, 900, 1170], [1350, 1680, 1730, 1660, 1100, 1340], [1475, 1795, 1815, 1685, 1300, 1500],
      [1600, 1905, 1900, 1740, 1500, 1655], [1715, 2015, 1990, 1820, 1700, 1800], [1835, 2115, 2080, 1915, 1900, 1935], [1950, 2215, 2165, 2020, 2100, 2055], [2070, 2310, 2245, 2135, 2300, 2165],
      [2195, 2400, 2320, 2245, 2500, 2260], [2325, 2490, 2385, 2350, 2700, 2340], [2460, 2575, 2440, 2445, 2900, 2405], [2535, 2615, 2465, 2485, 3000, 2430]] };
  function rating(r, from, to) {
    const i = RATING.cols.indexOf(from || 'rapid'), j = RATING.cols.indexOf(to || 'rapid'); if (i < 0 || j < 0 || i === j) return r;
    const P = RATING.rows.filter(x => x[i] != null && x[j] != null); let k = 1; while (k < P.length - 1 && r > P[k][i]) k++;
    const a = P[k - 1], b = P[k]; return Math.round(a[j] + (b[j] - a[j]) * (r - a[i]) / (b[i] - a[i]));
  }
  const capMs = (elo, fast) => { const L = BRAIN.cap.ms; let v = L[L.length - 1][1]; if (!(elo > L[0][0])) v = L[0][1]; else for (let i = 1; i < L.length; i++) if (elo <= L[i][0]) { const a = L[i - 1], b = L[i]; v = a[1] + (b[1] - a[1]) * (elo - a[0]) / (b[0] - a[0]); break; } return Math.round(v * (fast ? BRAIN.cap.fast : 1)); };   // the most ms a bot move of this rating may take
  const floorAt = elo => PERSONA.floorHi + (PERSONA.floorLo - PERSONA.floorHi) * Math.max(0, Math.min(1, (elo - PERSONA.floorFrom) / (PERSONA.floorTo - PERSONA.floorFrom)));
  /* the squares of style.shape for one colour as a set of board indices (null = no shape), and its level */
  function shapeOf(stl, side) { const sq = stl.shape && stl.shape[side > 0 ? 'w' : 'b']; if (!sq || !sq.length) return null; const lvl = stl.slip && stl.slip.shape !== undefined ? stl.slip.shape : stl.shape.level === undefined ? 1 : stl.shape.level; return lvl > 0 ? { set: new Set(sq.map(sqIndex)), lvl } : null; }
  function phaseOf(pos) { let mat = 0; for (let i = 0; i < 64; i++) { const t = Math.abs(pos.b[i]); if (t > P && t < K) mat += VAL[t]; } return mat < 2600 ? 'end' : pos.full <= 10 && mat >= 4800 ? 'op' : 'mid'; }
  /* Chess.situation(pos, legal?) -> { open, closed, sharp, quiet, eg } for style.sit / style.eg (slip multipliers by position type; combined with style.phase into one k, same floor rule).
     Pawns: centre = files c-f. A file is open/half-open when at least one side has no pawn on it. open = not closed and (2+ such centre files, or at most PERSONA.openPawns pawns left in all);
     closed = 2+ locked pawn pairs (a pawn blocked head-on by an enemy pawn) on the centre files, or (no open/half-open centre file and at least PERSONA.closedPawns pawns). A position can be neither.
     sharp = complexity >= PERSONA.sharpMin, quiet = complexity <= PERSONA.quietMax (the middle is neither). eg (only when phaseOf is 'end'): p kings+pawns, n knights only, b bishops only, ocb one bishop each on opposite colours, r rooks only, q queens only, else mixed. Else null. */
  const menCount = b => { const cnt = [0, 0, 0, 0, 0, 0, 0], bc = [0, 0]; for (let i = 0; i < 64; i++) { const t = b[i]; if (!t) continue; const a = Math.abs(t); cnt[a]++; if (a === B) bc[(i + (i >> 3)) & 1]++; } return { cnt, bc }; };   // men by kind (both sides); bc: bishops on dark / light squares (index parity)
  const egOf = (b, M) => { const { cnt, bc } = M || menCount(b), n = cnt[N], bi = cnt[B], r = cnt[R], q = cnt[Q]; return !(n + bi + r + q) ? 'p' : !(bi + r + q) ? 'n' : !(n + r + q) ? (bi === 2 && bc[0] === 1 && bc[1] === 1 && white1(b) ? 'ocb' : 'b') : !(n + bi + q) ? 'r' : !(n + bi + r) ? 'q' : 'mixed'; };   // situation's ending kind by material, without its phase test
  function situation(pos, legal) {
    const b = pos.b, M = menCount(b), cnt = M.cnt; let pawns = 0, locked = 0, free = 0;
    for (let f = 2; f <= 5; f++) { let w = 0, k = 0; for (let r = 0; r < 8; r++) { const t = b[r * 8 + f]; if (t === P) { w++; if (r > 0 && b[(r - 1) * 8 + f] === -P) locked++; } else if (t === -P) k++; } if (!w || !k) free++; }
    pawns = cnt[P];
    const closed = locked >= 2 || (!free && pawns >= PERSONA.closedPawns), open = !(locked >= 2) && (free >= 2 || pawns <= PERSONA.openPawns);
    const cx = complexity(pos, legal), end = phaseOf(pos) === 'end', eg = end ? egOf(b, M) : null;
    return { open, closed, sharp: cx >= PERSONA.sharpMin, quiet: cx <= PERSONA.quietMax, eg };
  }
  const white1 = b => { let w = 0; for (let i = 0; i < 64; i++) if (b[i] === B) w++; return w === 1; };   // exactly one white bishop (with two bishops in all and one on each colour, that makes one each)
  /* can the other side win a piece (N B R Q) for free after m? free = worth more than the taker, or nothing guards it */
  function looseAfter(pos, m) {
    pos.make(m); let hit = false;
    for (const r of pos.legal()) { const to = (r >> 6) & 63, v = Math.abs(pos.b[to]); if (v < N || v > Q) continue; const mine = Math.abs(pos.b[r & 63]); pos.make(r); const guarded = pos.attacked(to, pos.side); pos.unmake(); if (VAL[v] > VAL[mine] || !guarded) { hit = true; break; } }
    pos.unmake(); return hit;
  }
  /* how many forks, pins and skewers does the side to move have? geoAfter: more of them for the other side after m than if we had passed = m walks into one */
  const geoN = pos => { let n = 0; for (const r of pos.legal()) { const t = themes(pos, r); if (t.includes('Fork') || t.includes('Pin') || t.includes('Skewer')) n++; } return n; };
  function geoAfter(pos, m, base) { pos.make(m); const n = geoN(pos); pos.unmake(); return n > base; }
  const geoPass = pos => { pos.nullMake(); const n = geoN(pos); pos.nullUnmake(); return n; };   // geoN if the side to move passed (the base geoAfter compares with; not in check)
  /* P3 backrank lean: m takes a rook or queen off its own back rank while its king stands there with no luft (every square in front of the king on the next rank holds its own piece) */
  function thinBack(pos, m) {
    const s = pos.side, fr = m & 63, to = (m >> 6) & 63, p = Math.abs(pos.b[fr]), k = pos.ksq[s > 0 ? 0 : 1]; if ((p !== R && p !== Q) || relR(fr, s) !== 1 || relR(to, s) === 1 || relR(k, s) !== 1 || ((m >> 15) & 2)) return false;
    const r2 = k + (s > 0 ? -8 : 8); for (let f = Math.max(0, (k & 7) - 1); f <= Math.min(7, (k & 7) + 1); f++) { const q = (r2 & ~7) + f; if (!(pos.b[q] * s > 0)) return false; } return true;
  }
  const pawnPen = (pos, s) => { const f = new Int8Array(8); for (let i = 0; i < 64; i++) if (pos.b[i] === s * P) f[i & 7]++; let e = 0; for (let c = 0; c < 8; c++) { if (f[c] > 1) e += 10 * (f[c] - 1); if (f[c] && (c === 0 || !f[c - 1]) && (c === 7 || !f[c + 1])) e += 12; } return e; };   // the doubled and isolated terms of evaluate
  /* centipawns added to move m's search score for the bias knobs in S (positive = the bot likes it more) */
  function personaBias(pos, m, S, inOpen, shape, pref, kx) {   // kx = the P3 dead-knob leans (BRAIN.plan.knobs): { gb: geoN of the null move } or none
    const b = pos.b, fr = m & 63, to = (m >> 6) & 63, side = pos.side, p = Math.abs(b[fr]), castle = ((m >> 15) & 2) !== 0, cap = castle ? 0 : Math.abs(b[to]) || ((m >> 15) & 1 ? P : 0); let x = 0;
    if (kx && S.geo > 0 && geoAfter(pos, m, kx.gb)) x += S.geo * PERSONA.geoLean;   // geo: leans into a fork / pin the engine does not see (inside its window), more with the level
    if (kx && S.backrank > 0 && thinBack(pos, m)) x += S.backrank * PERSONA.backLean;   // backrank: takes a rook / queen off its back rank while the king has no luft
    if (S.greed) x += S.greed * (cap === P || (BRAIN.looseGreed && cap && !pos.attacked(to, -side)) ? PERSONA.greedPawn : cap ? PERSONA.greedPiece : 0);   // a loose (undefended) piece pulls like a pawn (Nov 20, method review item 4: the grabber's bio says any loose unit)
    if ((S.trade || S.notrade) && cap && p !== K && VAL[cap] >= VAL[p] - 30) x += ((S.trade || 0) - (S.notrade || 0)) * PERSONA.trade;
    if (S.attack) { const ek = pos.ksq[side > 0 ? 1 : 0], near = Math.max(Math.abs((to >> 3) - (ek >> 3)), Math.abs((to & 7) - (ek & 7))) <= 3; if (near) x += S.attack * (PERSONA.attack + (pos.attacked(to, -side) ? PERSONA.attackSac : 0)); }
    if (S.queen && p === Q && pos.full <= 10) x += (inOpen ? 70 : 0) + S.queen * PERSONA.queen;   // 70 = what openBonus takes off an early queen move
    if (S.king) { if (castle) x -= S.king * PERSONA.king + (inOpen ? 60 : 0); else if (p === K && inOpen) x += 120; }   // openBonus: +60 castling, -120 other king moves
    if (S.struct) { const net = pos => pawnPen(pos, side) - pawnPen(pos, -side), was = net(pos); pos.make(m); const now = net(pos); pos.unmake(); x += S.struct * PERSONA.struct * (now - was); }
    if (shape && p === P) { const d = (shape.set.has(to) && !((m >> 12) & 7) ? 1 : 0) - (shape.set.has(fr) ? 1 : 0), wins = cap && (VAL[cap] > VAL[P] || !pos.attacked(to, -side)); if (d > 0 || (d < 0 && !wins)) x += shape.lvl * PERSONA.shape * d; }   // d = shape squares gained minus lost by this pawn move
    if (pref && pos.uci(m) === pref) x += PERSONA.bookBonus;
    return x;
  }
  /* how likely a person is to play the slip m: [factor, label] from the opponent's best reply to it (quiet, a long slide, a backward move, or a recapture are easy to overlook), null when m leaves no reply */
  function refOf(pos, m, H) {
    const mover = pos.side, ours = pos.b[(m >> 6) & 63] !== 0 || ((m >> 15) & 1), mto = (m >> 6) & 63;
    pos.make(m); let ref = null, rs = -INF;
    for (const r of pos.legal()) { const fr = r & 63, ap = Math.abs(pos.b[fr]), cap = pos.b[(r >> 6) & 63] !== 0 || ((r >> 15) & 1); pos.make(r); const v = -nega(pos, 0, -INF, INF, 1), chk = pos.inCheck(); pos.unmake(); if (v > rs) { rs = v; ref = { r, ap, quiet: !cap && !((r >> 12) & 7) && !chk }; } }
    pos.unmake(); if (aborted) return [H.seen, ''];   // out of time (the bot's cap): a plain miss
    if (!ref) return null;
    const fr = ref.r & 63, to = (ref.r >> 6) & 63, dr = (to >> 3) - (fr >> 3), quiet = ref.quiet, back = dr * -mover > 0,
      long = ref.ap >= B && ref.ap !== N && Math.max(Math.abs(dr), Math.abs((to & 7) - (fr & 7))) >= H.longDist, afterCap = ours && to === mto;
    return [H.seen * (quiet ? H.quiet : 1) * (long ? H.long : 1) * (back ? H.back : 1) * (afterCap ? H.cap : 1), (quiet ? 'quiet ' : '') + (long ? 'long ' : '') + (back ? 'back ' : '') + (afterCap ? 'cap' : ''), ref.r];
  }
  function humanMiss(pos, legal, style, wantPool, until, scores, rnd, stop) {   // scores = [[move, cp]] the caller trusts (think: every move; another engine: its lines), else a depth-2 search inside until; rnd defaults to Math.random; stop = a hard end past until shared by several calls (Chess.brain's band fall-through, BRAIN.cap.fall), none = each call's own
    rnd = rnd || Math.random; const H =Object.assign({}, HUMAN, styleOf(style)), cut = t => stop === undefined ? t : Math.min(t, stop), over = () => stop !== undefined && Date.now() >= stop;   // over: past the shared end, no search or refutation starts (a search only sees its deadline every 2048 nodes, tens of ms on a busy PC)
    aborted = false; deadline = until || Date.now() + 5000; let sc = scores && scores.length ? scores : over() ? null : rootScores(pos, legal, 2); if (!sc && !over()) { aborted = false; deadline = cut(Date.now() + 40); sc = rootScores(pos, legal, 1); }   // out of time: depth 1 (captures still searched), at most 40 ms more (think hands its own scores, so only other engines' lines get here)
    const end = cut(until ? Math.max(until, Date.now() + 20) : Date.now() + 5000); aborted = false; deadline = end; if (!sc) return null;
    const top = Math.max(...sc.map(x => x[1])), pool = [], mover = pos.side, kinds = H.slip || {}, lvls = new Map();
    /* hang / geo: the level of the kind of mistake m is (0 = neither); such moves may be chosen even when the search sees no loss yet (a fork loses material only a move later) */
    let gbase = -1; const hit = kinds.hang > 0 || kinds.geo > 0 ? m => {
      if (kinds.geo > 0 && gbase < 0) { gbase = 0; if (!pos.inCheck()) { pos.nullMake(); gbase = geoN(pos); pos.nullUnmake(); } }
      if (!lvls.has(m)) lvls.set(m, (kinds.hang > 0 && looseAfter(pos, m) ? kinds.hang : 0) + (kinds.geo > 0 && geoAfter(pos, m, gbase) ? kinds.geo : 0)); return lvls.get(m);
    } : null;
    /* a person looks at a handful of candidate moves, not all of them: score the refutation of at most H.look random mistakes (hang / geo moves are drawn first, in proportion to their odds) */
    const cand = sc.filter(x => (top - x[1] >= H.lossMin && top - x[1] <= H.lossMax) || (hit && x[1] < top && top - x[1] <= H.lossHit && hit(x[0]) > 0));
    const bad = (hit ? cand.map(x => [x, rnd() ** (1 / (1 + PERSONA.odds * hit(x[0])))]).sort((a, c) => c[1] - a[1]).map(x => x[0]) : cand.sort(() => rnd() - .5)).slice(0, H.look);
    for (const [m, v] of bad) { if (over() || (pool.length && Date.now() > end)) break; const rf = refOf(pos, m, H); if (rf) pool.push([m, rf[0] * (hit ? 1 + PERSONA.odds * hit(m) : 1), rf[1] + (hit && hit(m) ? ' hit' : ''), rf[2], top - v]); }   // [move, weight, label, best reply, loss by these scores]
    if (wantPool) return pool;
    if (!pool.length) return null;
    let x = rnd() * pool.reduce((a, c) => a + c[1], 0), i = 0; while (i < pool.length - 1 && (x -= pool[i][1]) > 0) i++; return pool[i][0];
  }
  /* m takes something for free: the taken piece is worth more than the taker, or nothing guards the square */
  const freeCap = (pos, m) => { const to = (m >> 6) & 63, v = Math.abs(pos.b[to]); if (!v) return false; const mine = Math.abs(pos.b[m & 63]); pos.make(m); const f = VAL[v] > VAL[mine] || !pos.attacked(to, pos.side); pos.unmake(); return f; };
  /* the simple count (tools/only-move.js counters and BRAIN.won): givenUp = material the mover gives up by m (before minus what is left after the opponent's best capture and the mover's best recapture; <= 0 = nothing);
     raceKind = 'push' (a pawn move to relative rank >= rank, a capture only when it promotes) / 'stop' (takes or blocks an enemy pawn on relative rank >= rank) / null; threatAfter = after m the mover has a fresh threat (null move: a capture winning >= win by the count, or a mate in 1, not there before; a check is none) */
  const isCapM = (pos, m) => pos.b[(m >> 6) & 63] !== 0 || ((m >> 15) & 1) === 1, relR = (sq, s) => s > 0 ? 8 - (sq >> 3) : (sq >> 3) + 1;
  function givenUp(pos, m) {
    const s = pos.side, a0 = material(pos, s); pos.make(m); let worst = material(pos, s);
    for (const r of pos.legal()) { if (!isCapM(pos, r)) continue; pos.make(r); let best = material(pos, s); for (const q of pos.legal()) if (isCapM(pos, q)) { pos.make(q); best = Math.max(best, material(pos, s)); pos.unmake(); } pos.unmake(); worst = Math.min(worst, best); }
    pos.unmake(); return a0 - worst;
  }
  function raceKind(pos, m, rank) {
    const s = pos.side, f = m & 63, t = (m >> 6) & 63; if (Math.abs(pos.b[f]) === P && relR(t, s) >= rank && (!isCapM(pos, m) || relR(t, s) === 8)) return 'push';
    for (let q = 0; q < 64; q++) if (pos.b[q] === -s && relR(q, -s) >= rank && (t === q || t === q + (s > 0 ? 8 : -8))) return 'stop';
    return null;
  }
  const threatsNow = (pos, win) => { const o = new Set(); for (const x of pos.legal()) { if (isCapM(pos, x)) { if (-givenUp(pos, x) >= win) o.add(x); continue; } pos.make(x); if (pos.inCheck() && !pos.legal().length) o.add(x); pos.unmake(); } return o; };
  function threatAfter(pos, m, win) {
    win = win || BRAIN.won.hope.win; if (pos.inCheck()) return false; pos.nullMake(); const was = threatsNow(pos, win); pos.nullUnmake();
    pos.make(m); let fresh = false; if (!pos.inCheck() && pos.legal().length) { pos.nullMake(); for (const x of threatsNow(pos, win)) if (!was.has(x)) { fresh = true; break; } pos.nullUnmake(); } pos.unmake(); return fresh;
  }
  /* Slips with a reason (BRAIN.slips; tools/ladder-stats.js counts the same on human games, so tools and brain share these):
     slipCause(pos, r) = why a slip loses: pos is AFTER the slip (its move on top of pos.stack), r = the opponent's refuting reply -> one of CAUSES (back = back-rank mate, mate = other mate, fork, pin = pin or skewer, disc = discovered attack, count = r recaptures on the slip's square (an exchange miscounted),
       long = r takes with a bishop / rook / queen from longDist+ squares away, hang = r takes a piece left near the attacker, quiet = r is no capture, check or promotion, other = a plain check or promotion);
     moveKind(pos, m) = the look of a move -> one of KINDS (check, capture, attack = lands attacking an enemy piece (not a pawn), develop = a knight / bishop off its back rank or castling, forward, side, back);
     distract(pos, legal, win) = what may pull a player off a mate: threat = the opponent (null move) has a capture winning >= win by the simple count or a mate in 1; free = own captures winning >= win; tactic = a non-capture fork / pin / skewer / discovered attack that gives nothing up; kind = the first of threat, free, tactic, none (mating moves never count);
     defends(pos, m, win) = after m the opponent has no such threat left; phantoms(pos, win) = { ph, real }: the side to move's pieces (knight to queen) attacked where no capture wins >= win by the count (ph) or where one does (real). */
  const CAUSES = ['back', 'mate', 'fork', 'pin', 'disc', 'count', 'long', 'hang', 'quiet', 'other'], KINDS = ['check', 'capture', 'attack', 'develop', 'forward', 'side', 'back'];
  function slipCause(pos, r) {
    const u = pos.stack[pos.stack.length - 1], sTo = u && u.m !== undefined ? (u.m >> 6) & 63 : -1, sCap = !!(u && u.cap), t = themes(pos, r), f = r & 63, to = (r >> 6) & 63, ap = Math.abs(pos.b[f]), cap = isCapM(pos, r);
    if (t.includes('Back-rank mate')) return 'back'; if (t.includes('Mate')) return 'mate'; if (t.includes('Fork')) return 'fork'; if (t.includes('Pin') || t.includes('Skewer')) return 'pin'; if (t.includes('Discovered attack')) return 'disc';
    if (cap) return sCap && to === sTo ? 'count' : ap >= B && ap <= Q && Math.max(Math.abs((to >> 3) - (f >> 3)), Math.abs((to & 7) - (f & 7))) >= HUMAN.longDist ? 'long' : 'hang';
    return t.includes('Check') || t.includes('Promotion') ? 'other' : 'quiet';
  }
  function moveKind(pos, m) {
    const s = pos.side, f = m & 63, t = (m >> 6) & 63, p = Math.abs(pos.b[f]); if ((m >> 15) & 2) return 'develop';
    const cap = isCapM(pos, m); pos.make(m); const chk = pos.inCheck(), atk = !chk && !cap && p !== K && pieceAttacks(pos, t).some(x => pos.b[x] * s < 0 && Math.abs(pos.b[x]) > P); pos.unmake();
    if (chk) return 'check'; if (cap) return 'capture'; if (atk) return 'attack'; if ((p === N || p === B) && relR(f, s) === 1) return 'develop';
    const d = relR(t, s) - relR(f, s); return d > 0 ? 'forward' : d < 0 ? 'back' : 'side';
  }
  /* humanKind(pos, m, last?) = moveKind plus 'recap' (P4, docs/bots/archive/P4-DESIGN.md "What is counted"): a capture landing on the square the other side's last move went to (the move stack, else last = its UCI, style.last in the worker); a checking recapture stays 'check'. Folded back (recap -> capture) = moveKind */
  const humanKind = (pos, m, last) => { const k = moveKind(pos, m); if (k !== 'capture') return k; const u = pos.stack[pos.stack.length - 1], to = u && u.m !== undefined ? (u.m >> 6) & 63 : last ? sqIndex(last.slice(2, 4)) : -1; return ((m >> 6) & 63) === to ? 'recap' : k; };
  const mates = (pos, m) => { pos.make(m); const x = pos.inCheck() && !pos.legal().length; pos.unmake(); return x; };
  function distract(pos, legal, win) {
    const o = { threat: false, free: [], tactic: [] }; if (!pos.inCheck()) { pos.nullMake(); o.threat = threatsNow(pos, win).size > 0; pos.nullUnmake(); }
    for (const m of legal) { if (mates(pos, m)) continue; if (isCapM(pos, m)) { if (-givenUp(pos, m) >= win) o.free.push(m); continue; } const t = themes(pos, m); if ((t.includes('Fork') || t.includes('Pin') || t.includes('Skewer') || t.includes('Discovered attack')) && givenUp(pos, m) <= 0) o.tactic.push(m); }
    o.kind = o.threat ? 'threat' : o.free.length ? 'free' : o.tactic.length ? 'tactic' : 'none'; return o;
  }
  const defends = (pos, m, win) => { pos.make(m); const ok = !threatsNow(pos, win).size; pos.unmake(); return ok; };
  function phantoms(pos, win) {
    const o = { ph: [], real: [] }; if (pos.inCheck()) return o; const s = pos.side; pos.nullMake(); const caps = pos.legal().filter(x => isCapM(pos, x));
    for (let i = 0; i < 64; i++) { const a = pos.b[i] * s; if (a < N || a > Q) continue; const c = caps.filter(x => ((x >> 6) & 63) === i); if (!c.length) continue; (c.some(x => -givenUp(pos, x) >= win) ? o.real : o.ph).push(i); }
    pos.nullUnmake(); return o;
  }
  /* Fennel's bank of mating plans on f7 (f2 as Black), goals rather than scripts: trick(pos, 'scholar', chance) -> the move to play, or null to play normally (the caller then thinks).
     A plan = { need?, steps: [[piece, 'squares as White sees them', strict?]] }: a step is done when that piece stands on one of its squares; strict = only after every earlier step is done. Black mirrors the ranks.
     PLANS holds the plans; BRAIN.trick.plans is their order. Each turn: a mate in 1 is always played; else (rolled with chance on the bot's first move, then only while a pawn went to e4|e3, the game is at most BRAIN.trick.maxPly plies old
     and the plan has at most BRAIN.trick.slack other moves) the first plan whose need holds gives its first undone step that is legal and safe; a finishing capture on f7 (Q or N, with Bc4) comes first. Nothing applies: null.
     Safe = after the move nothing can take our queen, or the moved piece unless the step is strict (the g-pawn pushes may be given: g4 asks the knight to take it). It is dropped when a piece other than the king guards the target. */
  const PLANS = {
    scholar: { steps: [[P, 'e4 e3'], [B, 'c4'], [Q, 'h5 f3']] },                          // Bc4 + Qh5 or Qf3, Qxf7#
    kick: { need: (pos, side, sq) => pos.b[sq('f6')] === -side * N, steps: [[P, 'e4 e3'], [B, 'c4'], [Q, 'f3 h5'], [P, 'g4', 1], [P, 'g5', 1]] },   // Nf6 blocks or guards: g4, g5 push it away
    ng5: { steps: [[P, 'e4 e3'], [B, 'c4'], [N, 'g5'], [Q, 'h5 f3']] },                    // Ng5 + Bc4 hit f7 twice
    reaim: { steps: [[P, 'e4 e3'], [B, 'c4'], [Q, 'f3']] } };                               // ...g6 hits Qh5: the queen comes back to f3
  function trick(pos, name, chance, rnd) {
    if (name !== 'scholar') return null;
    const side = pos.side, T = BRAIN.trick, mir = u => side > 0 ? u : u.replace(/\d/g, d => 9 - d), sq = u => sqIndex(mir(u)), own = (u, k) => pos.b[sq(u)] === side * k, tgt = sq('f7'), mine = (pos.full || 1) - 1, legal = pos.legal();
    const mate = legal.find(m => { pos.make(m); const r = pos.inCheck() && !pos.legal().length; pos.unmake(); return r; }); if (mate) return mate;
    if (mine * 2 + (side > 0 ? 0 : 1) > T.maxPly) return null;
    if (!mine ? (rnd || Math.random)() >= (chance === undefined ? T.chance : chance) : !(own('e4', P) || own('e3', P))) return null;   // rolled on the first move; after that only a started trick goes on
    const taken = s => pos.legal().some(x => ((x >> 6) & 63) === s);
    const safe = (m, give) => { const to = (m >> 6) & 63; pos.make(m); const bad = pos.legal().some(x => { const t = (x >> 6) & 63; return pos.b[t] === side * Q || (!give && t === to); }); pos.unmake(); return !bad; };
    if (own('c4', B)) for (const m of legal) if (((m >> 6) & 63) === tgt && [Q, N].includes(Math.abs(pos.b[m & 63]))) { pos.make(m); const go = !taken(tgt); pos.unmake(); if (go) return m; }
    if (pos.b.some((v, i) => v * side < 0 && Math.abs(v) !== K && pieceAttacks(pos, i).includes(tgt))) return null;
    for (const id of T.plans) {
      const pl = PLANS[id]; if (!pl || pl.need && !pl.need(pos, side, sq)) continue;
      const done = pl.steps.map(([k, u]) => u.split(' ').some(x => own(x, k))); if (mine - done.filter(Boolean).length > T.slack) continue;
      for (let i = 0; i < pl.steps.length; i++) {
        if (done[i]) continue; const [k, u, strict] = pl.steps[i]; if (strict && done.slice(0, i).includes(false)) break;
        const m = u.split(' ').map(y => legal.find(x => Math.abs(pos.b[x & 63]) === k && ((x >> 6) & 63) === sq(y) && safe(x, strict))).find(Boolean); if (m) return m;
      }
    }
    return null;
  }
  /* Opening book / script: lines = [{ name, san: [...], w }] are whole games in SAN (both sides' moves; "*" = any move there, so a script like Scholar's Mate is ['e4', '*', 'Bc4', '*', 'Qh5', '*', 'Qxf7#']).
     book(pos, lines, played?) -> the next move of one of the lines the game so far follows (picked by weight w, default 1), or null once the game has left every line.
     played = the game so far (engine moves, UCI or SAN), default the moves on pos.stack; pos must be the position after them. Lines are for the side to move, so no other check is made. */
  const book = (pos, lines, played) => { const r = pickBook(pos, lines, played); return r ? r[0] : null; };
  function pickBook(pos, lines, played, rnd) {      // -> [move, line] or null
    const q = new Pos().setFen(START), hist = [];
    for (const x of played || pos.stack.filter(u => u.m !== undefined).map(u => u.m)) { const m = typeof x === 'number' ? x : /^[a-h][1-8][a-h][1-8][nbrq]?$/.test(x) ? q.fromUci(x) : q.fromSan(x); if (m == null) return null; hist.push(q.uci(m)); q.make(m); }
    if (q.key() !== pos.key()) return null;
    const next = []; let tot = 0;
    for (const L of lines || []) {
      if (!L || !L.san || L.san.length <= hist.length) continue;
      const r = new Pos().setFen(START); let fit = true;
      for (let i = 0; i < hist.length && fit; i++) { const m = r.fromUci(hist[i]); fit = L.san[i] === '*' || r.fromSan(L.san[i]) === m; r.make(m); }
      const m = fit && L.san[hist.length] !== '*' ? r.fromSan(L.san[hist.length]) : null;
      if (m != null) { const w = L.w === undefined ? 1 : L.w; next.push([m, w, L]); tot += w; }
    }
    let x = (rnd || Math.random)() * tot; for (const e of next) if ((x -= e[1]) < 0) return [e[0], e[2]]; return next.length ? [next[next.length - 1][0], next[next.length - 1][2]] : null;
  }
  /* an Opponents type (web/js/opponents.js) for the engine. The book is a PREFERENCE, not a script:
     typeMove(pos, ty, name) -> its scripted trick (type.trick, else the character's own trick name given as `name`; rolled and checked by Chess.trick) first; else its book move (type.book.w / .b for the side to move)
       with chance knobs.bookP (default PERSONA.bookP) times PERSONA.bookFall per move played, but never a move that loses material by a quick depth-1 search (PERSONA.bookLoss; a line marked `sac: true`, or one that ends
       in mate, is a trap that gives material on purpose and skips that check); else null (the caller thinks). bookP 1 = always. A type with a trick uses the book only for lines marked `trick: false`.
     typeStyle(ty, base, o, pos) = the style object for think / eng.ask: base style name (knobs.style, else the character's) + type.knobs + o (call site extras: last = opponent's last move in UCI, left = share of own clock left)
       + pref (UCI of its safe book move in pos, when pos is given): think gives that move a bonus (PERSONA.bookBonus), so a bot that skipped the book move still often comes back to it. */
  const bookOf = (pos, ty, rnd) => { const L = ty && ty.book && (pos.side > 0 ? ty.book.w : ty.book.b); return L ? pickBook(pos, ty.trick ? L.filter(x => x.trick === false) : L, undefined, rnd) : null; };
  function bookSafe(pos, r) {
    const L = r[1], last = L.san[L.san.length - 1]; if (L.sac || /#$/.test(last)) return true;
    nodes = 0; killers.length = 0; aborted = false; deadline = Date.now() + 2000; const before = evaluate(pos);
    pos.make(r[0]); const sc = -nega(pos, 1, -INF, INF, 1); pos.unmake(); const ab = aborted; aborted = false; return ab || sc >= before - PERSONA.bookLoss;
  }
  function typeMove(pos, ty, name, rnd) {
    const tn = ty && ty.trick || name, t = tn ? trick(pos, tn, undefined, rnd) : null; if (t) return t;
    const r = bookOf(pos, ty, rnd); if (!r) return null; const p = ty.knobs && ty.knobs.bookP !== undefined ? ty.knobs.bookP : PERSONA.bookP;
    if (p < 1 && (rnd || Math.random)() >= p * PERSONA.bookFall ** ((pos.full || 1) - 1)) return null;
    return bookSafe(pos, r) ? r[0] : null;
  }
  function typeStyle(ty, base, o, pos) {
    const k = ty && ty.knobs || {}, r = pos && bookOf(pos, ty);
    return Object.assign({ base: typeof k.style === 'string' ? k.style : typeof base === 'string' ? base : undefined }, k, r && bookSafe(pos, r) ? { pref: pos.uci(r[0]) } : null, o);      // knobs.style (a style name) wins over the character's
  }
  /* Opening traps (BRAIN.open.trap; tools/ladder-stats.js counts the same on human games, so both read this list). at = SAN lines from the start to the trap position (the victim to move); fall = the SAN moves that walk in, or 'mate' (any move after which the
     other side mates in 1); play = the falls a bot plays, first legal one that falls; spring = the trapper's punishing reply (SAN, or 'mate'); set = 'line | move': the trapper's setting move and the position before it.
     trapsAt(pos) -> [{ t, role: 'fall' | 'set' | 'spring', mv? }] for the side to move (spring: the opponent's last move fell into t); trapFall(pos, t, m) / trapSpring(pos, t, m) -> does m fall / spring. */
  const TRAPS = [
    { id: 'scholar', name: "Scholar's Mate", at: ['e4 e5 Bc4 Nc6 Qh5', 'e4 e5 Qh5 Nc6 Bc4', 'e4 e5 Bc4 Nc6 Qf3', 'e4 e5 Qf3 Nc6 Bc4'], fall: 'mate', play: ['Nf6', 'Bc5', 'd6'], spring: 'mate', set: ['e4 e5 Bc4 Nc6|Qh5', 'e4 e5 Qh5 Nc6|Bc4', 'e4 e5 Bc4 Nc6|Qf3'] },
    { id: 'fool', name: "Fool's Mate", at: ['f3 e5', 'f4 e5', 'g4 e5', 'e4 f6 d4', 'e4 g5 d4', 'd4 f6 e4', 'd4 g5 e4'], fall: 'mate', play: ['g4', 'f3', 'f4', 'g5', 'f6', 'f5'], spring: 'mate', set: [] },
    { id: 'legal', name: "Legal's Mate", at: ['e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5', 'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 h6 Nxe5'], fall: ['Bxd1'], play: ['Bxd1'], spring: ['Bxf7+'], set: ['e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6|Nxe5', 'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 h6|Nxe5'] },
    { id: 'friedliver', name: 'Fried Liver', at: ['e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5'], fall: ['Nxd5'], play: ['Nxd5'], spring: ['Nxf7', 'd4'], set: ['e4 e5 Nf3 Nc6 Bc4 Nf6|Ng5'] },
    { id: 'blackburne', name: 'Blackburne Shilling', at: ['e4 e5 Nf3 Nc6 Bc4 Nd4'], fall: ['Nxe5'], play: ['Nxe5'], spring: ['Qg5'], set: ['e4 e5 Nf3 Nc6 Bc4|Nd4'] },
    { id: 'petroff', name: 'Petroff trap', at: ['e4 e5 Nf3 Nf6 Nxe5'], fall: ['Nxe4'], play: ['Nxe4'], spring: ['Qe2'], set: [] },
    { id: 'stafford', name: 'Stafford Gambit', at: ['e4 e5 Nf3 Nf6 Nxe5 Nc6 Nxc6 dxc6 d3 Bc5'], fall: ['Bg5'], play: ['Bg5'], spring: ['Nxe4'], set: ['e4 e5 Nf3 Nf6 Nxe5|Nc6'] },
    { id: 'englund', name: 'Englund Gambit', at: ['d4 e5 dxe5 Nc6 Nf3 Qe7 Bf4 Qb4+ Bd2 Qxb2'], fall: ['Bc3'], play: ['Bc3'], spring: ['Bb4'], set: ['d4 e5 dxe5 Nc6 Nf3 Qe7 Bf4|Qb4+'] },
    { id: 'b2', name: 'Poisoned b2 pawn', at: ['d4 d5 Bf4 c5 e3 Qb6 Nc3'], fall: ['Qxb2'], play: ['Qxb2'], spring: ['Nb5'], set: ['d4 d5 Bf4 c5 e3 Qb6|Nc3'] },
    { id: 'elephant', name: 'Elephant Trap', at: ['d4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 cxd5 exd5'], fall: ['Nxd5'], play: ['Nxd5'], spring: ['Nxd5'], set: ['d4 d5 c4 e6 Nc3 Nf6 Bg5|Nbd7'] },
    { id: 'smother', name: 'Caro-Kann smothered mate', at: ['e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7 Qe2'], fall: ['Ngf6'], play: ['Ngf6'], spring: 'mate', set: ['e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7|Qe2'] },
    { id: 'noah', name: "Noah's Ark", at: ['e4 e5 Nf3 Nc6 Bb5 a6 Ba4 d6 d4 b5 Bb3 Nxd4 Nxd4 exd4'], fall: ['Qxd4'], play: ['Qxd4'], spring: ['c5'], set: ['e4 e5 Nf3 Nc6 Bb5 a6 Ba4 d6 d4 b5 Bb3|Nxd4'] },
    { id: 'fishing', name: 'Fishing Pole', at: ['e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Ng4 h3 h5'], fall: ['hxg4'], play: ['hxg4'], spring: ['hxg4'], set: ['e4 e5 Nf3 Nc6 Bb5 Nf6 O-O|Ng4'] }];
  let trapIx = null;
  const sanLine = s => { const p = new Pos().setFen(START); for (const x of s.split(' ').filter(Boolean)) { const m = p.fromSan(x); if (m == null) return null; p.make(m); } return p; };
  const trapIndex = () => { if (trapIx) return trapIx; const ix = new Map(), add = (k, x) => { if (!ix.has(k)) ix.set(k, []); if (!ix.get(k).some(y => y.t === x.t && y.role === x.role)) ix.get(k).push(x); };   // lines that transpose count once
    for (const t of TRAPS) { for (const s of t.at) { const p = sanLine(s); if (p) add(p.key(), { t, role: 'fall' }); } for (const s of t.set) { const [a, mv] = s.split('|'), p = sanLine(a); if (p) add(p.key(), { t, role: 'set', mv: mv.trim() }); } }
    return (trapIx = ix); };
  const sanIs = (pos, m, list) => { const s = pos.san(m).replace(/[+#]/g, ''); return list.some(x => x.replace(/[+#]/g, '') === s); };
  const trapFall = (pos, t, m) => { if (t.fall !== 'mate') return sanIs(pos, m, t.fall); pos.make(m); const x = pos.legal().some(r => mates(pos, r)); pos.unmake(); return x; };
  const trapSpring = (pos, t, m) => t.spring === 'mate' ? mates(pos, m) : sanIs(pos, m, t.spring);
  function trapsAt(pos) {
    const ix = trapIndex(), out = (ix.get(pos.key()) || []).slice(), u = pos.stack[pos.stack.length - 1];
    if (u && u.m !== undefined && !u.nul) { const m = u.m; pos.unmake(); for (const x of ix.get(pos.key()) || []) if (x.role === 'fall' && trapFall(pos, x.t, m)) out.push({ t: x.t, role: 'spring' }); pos.make(m); }
    return out;
  }
  /* Openings like people (BRAIN.open, fitted on Lichess by tools/ladder-stats.js open=2, its printOpen). openBook(data) loads the app's opening table (web/data/openings.json: per position the book moves of strong players and, per rating group, what that group plays there); openBook() -> it, or null.
     openGame(pos) = the per-game memo (kept on the game's Pos; a shorter move stack = a new game; one part per side, so a bot against a bot keeps two; a side asked again at the same ply or earlier starts afresh). openMove(pos, { elo, ty, trick, g, mem, rnd, off? }) -> { move, why } (play it) | { style } (extras for the brain: avoid = UCI moves it must not play, pref undefined once out of book) | null.
       1 the scripted trick (Chess.trick). 2 traps (trapsAt): the victim falls with chance trap.fall (rows by elo; a trap without rows of its own uses `all`), else its falling moves are avoided; the trapper springs with chance trap.spring, else the brain decides (a missed spring is never barred); past a trap's own rows its fall chance is at most the pooled one; a trap-setting type (a trick, tag 'trap' or knobs.traps) plays the setting move.
       3 memory (mem = { side, u, res }: the moves of its last decisive game against this player, res = the BOT's result; Opponents.memOf): while this game repeats it, after a loss its old move is avoided (book and brain), after a win it plays the line again with chance mem.repeat at its rating and side (rolled once a game, g.memRep); off.memory (style.off keys, F3) = no memory.
       4 the book, until it leaves (g.out; from then on only the brain, whose error gate applies): its repertoire line (type.book, rolled once a game with chance vary [white, black] by elo, else free) while the game follows one and the move is safe, else the table.
         At a table book position it plays what its rating group plays there (the row's counts: a book move = stays; a common non-book move = leaves with it, the human 'wrong move'; the group's other non-book moves = leaves, the brain then avoids the book moves);
         on its own line, or where its group has no row, it leaves with chance hz (by own move number) and stays with the line / the strong players' book move. A type's own knobs.bookP keeps the old rule for its lines. No table: its lines with hz only. */
  let OB = null;
  const openBook = d => { if (d !== undefined) OB = d && d.pos && d.groups ? d : null; return OB; };
  const OPEN = new WeakMap(), openGame = pos => { let g = OPEN.get(pos); const n = pos.stack.length; if (!g || n < g.n) { g = {}; OPEN.set(pos, g); } g.n = n; return g; };
  const plyOf = pos => ((pos.full || 1) - 1) * 2 + (pos.side > 0 ? 0 : 1);
  const rowOf = r => { const o = new Map(); if (r) for (let i = 1; i + 1 < r.length; i += 2) o.set(r[i], r[i + 1]); return o; };   // [visits, uci, n, ...] -> Map uci -> n
  const pickW = (items, rnd) => { const t = items.reduce((a, x) => a + x[1], 0); let r = rnd() * t; for (const x of items) if ((r -= x[1]) < 0) return x[0]; return items.length ? items[items.length - 1][0] : null; };
  const trapper = ty => !!(ty && (ty.trick || (ty.tags || []).includes('trap') || (ty.knobs && ty.knobs.traps > 0)));
  function openMove(pos, o) {
    const O = BRAIN.open, rnd = o.rnd || Math.random, elo = o.elo, ty = o.ty;
    if (!O || elo >= PERSONA.noHandicap) { const m = typeMove(pos, ty, o.trick, rnd); return m != null ? { move: m, why: 'book' } : null; }   // off, or full strength: the old book path
    const tn = ty && ty.trick || o.trick, tm = tn ? trick(pos, tn, undefined, rnd) : null; if (tm) return { move: tm, why: 'trick' };
    const side = pos.side, ply = plyOf(pos), legal = pos.legal(), U = m => pos.uci(m), has = u => legal.some(m => U(m) === u), avoid = new Set(), G0 = o.g || {}, g = G0[side] && G0[side].ply < ply ? G0[side] : (G0[side] = {}), rate = (rows, d) => rows && rows.length ? lerp(rows, elo) : d;
    g.ply = ply;
    for (const x of ply < O.plies + 4 ? trapsAt(pos) : []) {
      const T = x.t, p = k => { const r = O.trap[k][T.id], v = rate(r || O.trap[k].all, 0); return k === 'fall' && r && elo > r[r.length - 1][0] ? Math.min(v, rate(O.trap.fall.all, 0)) : v; };   // past a trap's own data it never falls more often than the pooled human rate
      if (x.role === 'fall') { const f = legal.filter(m => trapFall(pos, T, m)); if (!f.length) continue; if (rnd() < p('fall')) { const pl = T.play.map(s => pos.fromSan(s, legal)).find(m => m != null && f.includes(m)); return { move: pl != null ? pl : f[0], why: 'trap ' + T.id }; } f.forEach(m => avoid.add(U(m))); }
      else if (x.role === 'spring') { const s = legal.filter(m => trapSpring(pos, T, m)); if (!s.length) continue; if (rnd() < p('spring')) return { move: s[0], why: 'spring ' + T.id }; }   // not sprung here: the brain decides as usual (never barred from the punishing move, a mate least of all)
      else if (trapper(ty)) { const m = pos.fromSan(x.mv, legal); if (m != null && !avoid.has(U(m))) return { move: m, why: 'set ' + T.id }; }
    }
    const mem = o.off && o.off.memory ? null : o.mem, MR = O.mem.repeat, fin = x => avoid.size || x ? { style: Object.assign(avoid.size ? { avoid: [...avoid] } : {}, x) } : null;
    if (mem && mem.side === side && Array.isArray(mem.u) && ply < mem.u.length && pos.stack.length === ply && pos.stack.every((u, i) => u.m !== undefined && U(u.m) === mem.u[i]) && has(mem.u[ply])) {
      if (mem.res === 'loss') avoid.add(mem.u[ply]); else if (mem.res === 'win' && (g.memRep === undefined ? (g.memRep = rnd() < (typeof MR === 'number' ? MR : rate(MR.map(r => [r[0], r[side > 0 ? 1 : 2]]), 0))) : g.memRep) && !avoid.has(mem.u[ply])) return { move: pos.fromUci(mem.u[ply], legal), why: 'memory' }; }
    if (ply >= O.plies || g.out) return fin(g.out ? { pref: undefined } : null);
    const L = ty && ty.book && (side > 0 ? ty.book.w : ty.book.b); if (g.rep === undefined) g.rep = !!(L && L.length) && rnd() < rate(O.vary.map(r => [r[0], r[side > 0 ? 1 : 2]]), 1);
    const line = g.rep ? bookOf(pos, ty, rnd) : null, lineOk = !!line && !avoid.has(U(line[0])) && bookSafe(pos, line), ok = u => has(u) && !avoid.has(u);
    const B = OB && OB.pos[pos.key()], book = B && B[0] ? B[0].split(' ') : [], row = B ? B[1][(() => { let k = 0; while (k + 1 < OB.groups.length && elo >= OB.groups[k + 1]) k++; return k; })()] : 0, R = rowOf(row), out = x => { g.out = true; book.forEach(u => avoid.add(u)); if (lineOk) avoid.add(U(line[0])); return fin(Object.assign({ pref: undefined }, x)); };
    if (!lineOk && !book.length) { g.out = true; return fin({ pref: undefined }); }   // off its lines and no book position: out of book
    const pk = ty && ty.knobs && +ty.knobs.prep || 0;   // knobs.prep (the prep monster): that share of its book exits is skipped, and where its group plays a book move it keeps to the book moves with that chance (follows the table deeper; 0 = as before, exactly)
    const k = Math.min(O.hz[0].length - 2, ply >> 1), hz = (1 - pk) * rate(O.hz.map(r => [r[0], r[k + 1]]), 0), bp = ty && ty.knobs && ty.knobs.bookP;
    if (lineOk) { const n = row ? row[0] : 0, nb = n ? n - book.reduce((a, u) => a + (R.get(u) || 0), 0) : 0, leave = bp !== undefined ? !(bp >= 1 || rnd() < bp * PERSONA.bookFall ** ((pos.full || 1) - 1)) : rnd() < (n ? (1 - pk) * nb / n : hz);
      return leave ? out() : { move: line[0], why: 'book' }; }
    if (row) {   // what its group plays here: book moves, common non-book moves, and the rest (unlisted non-book moves)
      const c0 = [...R].filter(([u]) => ok(u)), bk = c0.filter(([u]) => book.includes(u)), pb = pk > 0 && bk.length > 0 && rnd() < pk, c = pb ? bk : c0, rest = pb ? 0 : row[0] - [...R].reduce((a, x) => a + x[1], 0), u = pickW(c.concat(rest > 0 ? [['', rest]] : []), rnd);
      if (u && book.includes(u)) return { move: pos.fromUci(u, legal), why: 'book' };
      if (u) { g.out = true; return { move: pos.fromUci(u, legal), why: 'exit' }; }
      return out();
    }
    if (rnd() < hz) return out();
    const ref = rowOf(B[1][B[1].length - 1]), u = pickW(book.filter(ok).map(x => [x, ref.get(x) || 1]), rnd); return u ? { move: pos.fromUci(u, legal), why: 'book' } : out();
  }
  /* BRAIN.open (openMove, inOpening): plies = the table's depth; hz = [elo, chance to leave the book at own move 1..12] (Lichess rapid + blitz, Sep 2026, tools/ladder-stats.js open=2; a move past the measured ones repeats the last);
     safe = [elo, plies] the brain never errs in (the leading plies whose human mistake rate is under .5%); vary = [elo, share of games a player opens with its main first move as White, with its main reply to 1.e4 as Black] (account sample);
     trap.fall / spring = { trap id: [elo, chance] } (fell / arose, sprung / fell; all = every trap pooled, for a trap with too few games); mem.repeat = [elo, White, Black] the chance to play its winning line again, by its side in that game (Leif, Nov 15 (d): the human repertoire rate, not the old guessed .7):
       the same counters as vary (tools/ladder-stats.js openFit on tools/data/ladder-accounts.json: per account with 10+ games, the share of its main first move as White / main reply to 1.e4 as Black, mean by band; 83-89% from 400 to 1800, 69% at 2400 as White), so it is vary itself (one copy, refit together); a number = that chance at every rating. */
  BRAIN.open = { plies: 24, hz: [[200,.206,.418,.299,.347,.374,.374,.374,.374,.374,.374,.374,.374],[400,.186,.356,.27,.3,.363,.336,.336,.336,.336,.336,.336,.336],[600,.171,.295,.249,.281,.343,.333,.286,.286,.286,.286,.286,.286],[800,.168,.26,.229,.253,.306,.285,.259,.482,.482,.482,.482,.482],[1000,.165,.242,.213,.241,.271,.269,.251,.363,.363,.363,.363,.363],[1200,.171,.226,.197,.219,.238,.228,.242,.275,.172,.172,.172,.172],[1400,.174,.206,.173,.189,.201,.2,.197,.209,.167,.076,.076,.076],[1600,.177,.176,.142,.154,.157,.162,.152,.156,.12,.067,.066,.066],[1800,.171,.137,.113,.118,.115,.129,.113,.108,.074,.076,.078,.078],[2000,.162,.103,.09,.09,.081,.104,.082,.073,.052,.041,.019,.019],[2200,.156,.096,.082,.078,.071,.091,.066,.061,.046,.034,.034,.034],[2400,.137,.087,.076,.065,.062,.113,.075,.083,.047,.047,.047,.047]],
    safe: [[200,1],[400,1],[600,1],[800,2],[1000,2],[1200,2],[1400,2],[1600,2],[1800,2],[2000,5],[2200,7],[2400,7]], vary: [[400,.828,.672],[600,.846,.72],[800,.881,.725],[1000,.879,.692],[1200,.878,.71],[1400,.886,.708],[1600,.869,.689],[1800,.871,.745],[2000,.857,.635],[2200,.801,.61],[2400,.693,.597]],
    trap: { fall: {"scholar":[[200,.196],[400,.135],[600,.077],[800,.047],[1000,.047],[1200,.042],[1400,.035],[1600,.04],[1800,0],[2000,0]],"fool":[[200,.135],[400,.067],[600,.059],[800,.022],[1000,.01],[1200,.011],[1400,.004],[1600,.006],[1800,.002],[2000,0],[2200,0]],"friedliver":[[400,.693],[600,.68],[800,.55],[1000,.443],[1200,.36],[1400,.216],[1600,.13],[1800,.062],[2000,.048],[2200,0]],"blackburne":[[400,.368],[600,.383],[800,.307],[1000,.254],[1200,.21],[1400,.194],[1600,.16],[1800,.231]],"petroff":[[200,.608],[400,.556],[600,.414],[800,.276],[1000,.187],[1200,.141],[1400,.093],[1600,.105],[1800,.098],[2000,.17],[2200,.186]],"stafford":[[800,.274],[1000,.167],[1200,.118],[1400,.057],[1600,.041],[1800,.013],[2000,0]],"englund":[[600,.222],[800,.214],[1000,.194],[1200,.216],[1400,.22],[1600,.14],[1800,.093]],"elephant":[[1400,.4],[1600,.226],[1800,.1],[2000,0]],"all":[[200,.334],[400,.314],[600,.279],[800,.235],[1000,.193],[1200,.155],[1400,.112],[1600,.089],[1800,.063],[2000,.081],[2200,.071],[2400,.053]]},
      spring: {"scholar":[[200,.955],[400,.807],[600,.72],[800,.74],[1000,.711],[1200,.735],[1400,.75]],"friedliver":[[400,.404],[600,.419],[800,.492],[1000,.617],[1200,.69],[1400,.716],[1600,.707],[1800,.857]],"blackburne":[[400,.679],[600,.853],[800,.92],[1000,.96],[1200,.971],[1400,.977],[1600,1]],"petroff":[[200,.208],[400,.411],[600,.484],[800,.573],[1000,.601],[1200,.596],[1400,.514],[1600,.557],[1800,.526],[2000,.737]],"englund":[[800,.909],[1000,.977],[1200,.942],[1400,.986],[1600,.92]],"all":[[200,.417],[400,.491],[600,.507],[800,.58],[1000,.677],[1200,.72],[1400,.751],[1600,.719],[1800,.692],[2000,.766]]} }, mem: {} }; BRAIN.open.mem.repeat = BRAIN.open.vary;
  /* Position facts (Chess.features, plan F2): win = what the simple count must win for a capture to be a threat (150 = tools/ladder-stats.js TH.threatLoss, only-move's thr counter; same as BRAIN.won.hope.win);
     bait = a poisoned capture: wins >= bait.win by the count, truly loses >= bait.loss against line 1 (TH.baitWin / baitLoss, only-move's bait counter); wing = file edges of a move's wing: files a-c queenside, f-h kingside, d-e centre (a design number, no data) */
  BRAIN.feat = { win: 150, bait: { win: 100, loss: 200 }, wing: [3, 5] };
  /* P5 slips (p5Chance / p5Hit, ACT phantom / blind / zw / bait): on = the BRAIN switch (false = the moves of before, exactly; style.off.<id> the same per bot), p = [elo, chance] per chance position (lerp at the part's rating e, x BRAIN.muls and bl, as every BRAIN.won kind);
     phantom.win = what a capture must win by the count to make a piece truly en prise (TH.phWin, the human ph counter's), zw.gap = line 1 over line 2 for an in-between move (TH.zwischGap, only-move's zw counter). Rows: tools/p5-fit.js (see its notes). */
  /* rows fitted Nov 18 by tools/p5-fit.js on folds 1-4 (pooled 200-point bands at their middle; humans: phantom ladder-stats-sl ph, blind / zw / bait the B1 lines; bots: B2, 6006 positions x 3 seeds). zw has no row: B2 holds 1-5 in-between chances per band (WAIT-FIT, needs a bigger B2). */
  Object.assign(BRAIN.won, { phantom: { on: false /* OFF since Nov 20 (method review item 6): on the same B2 positions and ruler, phantom-on bots made more losing phantom retreats than people, off already matched them (review/p5-phantom-human.txt); refit later on the moved-the-piece-at-all rate in 3-4 pooled groups. Was on since Nov 18: fold 0 bot 5.1 -> 6.3% (humans 8.4% B1; humans on the same B2 positions 6.0% fold 0, 4.9% folds 1-4 where the bot is 6.9%, ~2 sigma over), sim guard no rate moved away > 3; shortcut: target is ladder-stats-sl ph (other positions than the bot rate), refit on hb2 once B2 is bigger */, win: 100, p: [[100, .015], [300, .15], [500, .014], [700, .098], [900, .1], [1100, .042], [1300, .201], [1500, 0], [1700, .202], [1900, .106], [2100, 0], [2300, .072]] },
    blind: { on: false, p: [[100, 0], [300, 0], [500, .047], [700, 0], [900, 0], [1100, .018], [1300, 0], [1500, 0], [1700, 0], [1900, .019], [2100, .049], [2300, 0]] }, zw: { on: false, gap: 100, p: [[200, 0], [3200, 0]] },
    bait: { on: false, p: [[300, 0], [500, 0], [700, 0], [900, .108], [1100, .226], [1300, .208], [1500, .156], [1700, .058], [1900, .055], [2100, .053], [2300, .05]] } });
  /* P2 endings (egType / egWrong / egChance, ACT endgame, egConv): endgame.on = the BRAIN switch (false = the moves of before, exactly; style.off.endgame the same per bot); win = the engine window a wrong plan must fit in (cp below the best trusted move; TH.ina, the gate's smallest error: a design number);
     eg<type> (one entry per ending type): p = [elo, chance] it does not know the ending (1 - "knows it"), per position with the type's wrong plan in the window: it plays the wrong plan; else it knows it and its normal pick never takes a wrong-plan move (eg.drop) ( lerp at the rating e = elo + its end and eg_* trait points, x BRAIN.muls and bl, as every BRAIN.won kind);
     conv = [elo, x] the main gate in a won ending of that type (errStand 'win' of its top line), the conversion by material tag. Rows: tools/p2-fit.js (see its notes). */
  /* rows fitted Nov 18 by tools/p2-fit.js on folds 1-4 (B1 rapid, 27,526 ending positions; pooled 200-point bands at their middle; p: 2,886 chances, WAIT-FIT under 40 fold 1-4 chances a pool, lerp bridges; conv: 25,475 won positions, WAIT-FIT under 100).
     null = that type ships off (no draw, the moves of before): minor p (fold 0 moved away: humans 24.6%, bots 25.1% -> 19.6%), q and ocb p (WAIT-FIT: under 40 chances in every pool), rm and ocb conv (fold 0 no gain). Fold 0 numbers: tools/data/p2-fit.json fold0. */
  Object.assign(BRAIN.won, { endgame: { on: true /* on since Nov 18: fold 0 toward humans (wrong plan in the window, humans / bots off / on: K+P 13 / 37 / 16%, rook 18.6 / 15.7 / 17.2%, rook vs minor 12.9 / 29.3 / 18.6%; won-ending errors K+P 14.2 / 24.7 / 14.0%, rook 15.5 / 23.2 / 18.6%, minor 15.3 / 25.8 / 17.7%, queen 9.4 / 15.0 / 9.0%; measured with the shipped rows, tools/p2-fit.js part=ship), sim guard 205.12 -> 205.62, no rate moved > 1 point */, win: 50 },
    egp: { p: [[500, .095], [700, 0], [1100, .147], [1300, 0], [1500, .071], [1700, .139], [1900, .117], [2100, .206], [2300, .084]], conv: [[500, 1.125], [700, .423], [900, .58], [1100, .513], [1300, .531], [1500, .497], [1700, .383], [1900, .411], [2100, .297], [2300, .25]] },
    egr: { p: [[1500, .135], [1900, .158], [2100, .124], [2300, .139]], conv: [[100, 1.026], [300, 1.718], [500, 1.903], [700, 1.297], [900, .825], [1100, .827], [1300, .641], [1500, .757], [1700, .524], [1900, .605], [2100, .682], [2300, .721], [2500, .829]] },
    egminor: { p: null, conv: [[300, 1.8], [500, .828], [700, .735], [900, .704], [1100, .615], [1300, .667], [1500, .545], [1700, .506], [1900, .469], [2100, .752], [2300, .8], [2500, .577]] },
    egq: { p: null, conv: [[100, .464], [300, .753], [500, .618], [700, .348], [900, 1.111], [1100, .515], [1300, .713], [1500, .444], [1700, .25], [1900, .62], [2100, .361], [2300, .623], [2500, .694]] },
    egrm: { p: [[2100, .141]] /* shortcut: one pool (2000-2200) fitted, so every rating uses it; refit when B1 holds more rook-vs-minor chances */, conv: null }, egocb: { p: null, conv: null } });
  /* P3 plans + dead knobs (planAim / planServes, Chess.brain's pick; docs/bots/BOT-BUILD-PLAN.md Phase 2 item 5). on = the plan switch (false = the moves of before, exactly; style.off.plan the same per bot): while st.plan.n > 0 (BotGame.aim / update) a window line that serves the aim gets
     bonus = min(cost, cp row at elo), and a serving line up to that bonus below line 1 joins the window. moves = own moves the aim lasts (15: the middle of the plan's "10-20 moves"; shortcut: a design number, fit it from the pw counter's decay in Phase 4); cost = 50 (TH.ina: a plan move never costs an inaccuracy).
     knobs = the dead-knob leans through the same pick (false = before; style.off.knobs): geo / backrank leans (PERSONA.geoLean / backLean per level, 25 = PERSONA.attack, the per-level lean of the nearest knob) and greed's reach (a pawn capture up to greed / 3 x cost below the window).
     cp = [elo, cp] fitted Nov 18 by tools/p3-fit.js on B2 folds 1-4 (1,901 middlegame positions with an aim, rapid; pooled 200-point bands at their middle; 2400 WAIT-FIT, n 18): the cp where the bot's serve rate meets the human one.
     on false (Nov 18 on-switch decision): bots already serve the aim as often as humans (fold 0 humans 30.2%, bot off 29.8%, with the row 31.1%: away) and the row does not move the same-wing rate (humans 47.5%, bot 43.0% both); numbers in tools/data/p3-fit.json. */
  BRAIN.plan = { on: false, knobs: true /* on since Nov 18: geo / backrank / greed change play (tools/bot-p3-test.js) */, moves: 15, cost: 50, cp: [[100, 0], [300, 50], [500, 0], [700, 0], [900, 0], [1100, 37], [1300, 0], [1500, 0], [1700, 0], [1900, 26], [2100, 0], [2300, 18]] };
  /* P3 for CHARACTERS (Leif Nov 19: "i want bots play ... to match their characters personality"; a character = a roster bot in Mythic or Dragons, BotMove.charType, which sets style.char = its type id). chars = the switch (false = the moves of before; style.off.plan the same per bot):
     a character's plan lean is on even while plan.on is false, with the bonus ccp[its aim kind] (cp row, at most cost) in place of cp. types = the aim each type plays first (planAim; a type not listed, or its aim not possible, = the plain rule); source: the type's "Plays" in docs/bots/OPPONENTS.md:
     atk = the enemy king (opp / wing, as the attack lean), trade = trade queens, hunt = attack an undefended or under-defended unit (planServes). Plain rating bots have no style.char: unchanged. */
  /* ccp = per aim kind, [elo, cp]: the largest of 15 / 30 / 50 (cost) whose serve rate + 2 SE on B2 folds 1-4 stays at or under the band's top-15% people (p85 of countGame ph:<kind>, 7,800 games), each character with its real style (tools/p3-fit.js part=char, Nov 19);
     trade 0: trade characters already trade queens more than that top 15% with no bonus (the type's trade lean). The SE counts positions, not the 2 seeded reps of one position (cluster SE; review Nov 19 re-pick): each knot = a character's level and its pick,
     30 for Fennel 310, Minotaur 1317, Theseus 1647, Sphinx 1725, Hydra 1992, Perseus 2928, Marduk 3000, Aurelian 3000; 15 for Odin 3100; else 50. Numbers: docs/bots/archive/work/plans-build/char.txt. */
  Object.assign(BRAIN.plan, { chars: true, ccp: { atk: [[310, 30], [1200, 50], [1317, 30], [1550, 50]], hunt: [[1092, 50], [1725, 30], [1992, 30], [2800, 50], [3000, 30], [3100, 15]], plain: [[1502, 50], [1647, 30], [1875, 50], [2900, 50], [2928, 30]], trade: [[0, 0]] },
    types: { scholar: 'atk' /* trap on f7 */, attacker: 'atk' /* pawn storms, sacs */, kidstormer: 'atk' /* opposite-wing storm */, overpresser: 'atk' /* unsound sacs, attack high */, gambit: 'atk' /* bold attacker, gives up pawns */, viper: 'atk' /* sharp, Najdorf */,
      grabber: 'hunt' /* takes every pawn, snaps up loose pieces */, hopechess: 'hunt' /* a cheap threat every move */, pinlover: 'hunt' /* pins pieces down */, scandikid: 'hunt' /* queen out early, chasing */, hustler: 'hunt' /* blitz tricks */, calculator: 'hunt' /* sharp, accurate: tactics */,
      trader: 'trade' /* swaps everything */, fortress: 'trade' /* trades, offers draws */, wall: 'trade' /* passive, waits: a solid aim */, egwizard: 'trade' /* trades into endings */,
      plain: 'plain', dropper: 'plain', backrankblind: 'plain' /* "anything" */, grinder: 'plain', ruygrinder: 'plain' /* small edges, slow squeeze: the passed pawn first */, bishoppair: 'plain' /* trades knights for bishops */, prepmonster: 'plain' /* deep book, then plain */, nimzostrat: 'plain' /* slow, positional */ } });   // plain = the plain rule (push a passed pawn, the enemy king's wing, the pawn majority)
  Object.assign(PERSONA, { geoLean: 25, backLean: 25 });
  /* Human move choice (P4, docs/bots/archive/P4-DESIGN.md; humanW, humanNeutral): the normal pick's window lines weighted by their kind (Chess.humanKind), the bot's real rating and phase; the window never grows. src 'off' | 'kinds' | 'net' (net: style.policy = { p: { uci: prob }, full }, w = max(p, net.floor)^net.beta; no policy or a bad one = kinds).
     pick = log-weights [elo, check, capture, recap, attack, develop, forward (0), side, back] per phase, lerp by elo; open = the rows the opening uses (shortcut: B1 starts at ply 16, so the opening uses the mid rows; give it its own rows if B1 ever starts earlier); |log-weight| <= cap (a guard, not data);
     neutral 1 = the strength-neutral step (the expected line loss of the pick stays as without the prior); ina = log-weight rows [[elo, 8 kinds]] for the ina band (null = BRAIN.slips.kind.w by moveKind, as before). Off (src 'off', style.off.human) = the moves of before, exactly; so is an all-zero table. */
  BRAIN.human = { src: 'kinds' /* on since Nov 17: P4 proof pass bars A-J (numbers in docs/bots/BOT-BUILD-PLAN.md P4; the bars re-run with node tools/p4-bars.js) */, open: 'mid', cap: 2 /* Nov 22 (Phase 4 part 2, item 2.3): 1.4 -> 2 (the uncapped fit 2-2.5 on recap / capture; pick and ina rows refitted at cap 2; work/p4gate-build/hp-cap2.txt, gate.txt) */, neutral: 0 /* Nov 22 (item 2.2): 1 -> 0, the kinds may cost line loss inside the window as people's do (close pairs: bots played line 1 far more often than people) */, net: { beta: 1, floor: .001 } /* WAIT-FIT: no net yet (design numbers) */,
    // ina: conditional logit on B2 (tools/data/bot-lines-human.json, rapid): the human moves in the ina band (truth loss 50-100, depth 14), P ~ exp((cp - h) / T) x exp(w[humanKind]), pooled over ratings (about 250 positions a band), folds 1-4 (453) fitted, cap 2 (Nov 22; cap 1.4 before);
    //   fold 0 (155) log-likelihood -207.6 vs slips.kind.w -211.3, so kept (bots/archive/P4-DESIGN "With B2"). Rebuild: node tools/human-prior.js ina=tools/data/bot-lines-human.json (tools/bot-prior-test.js checks these rows are its output)
    ina: [[200, 1.29, 1.56, 2, 0.56, 0.89, 0, -0.87, -0.85]],
    // log-weights [elo, check, capture, recap, attack, develop, forward, side, back] lerp by elo: tools/human-prior.js on tools/data/only-move-human-games-hp.json (B1), rapid, folds 1-4 fitted, fold 0 held out (a row that does not beat no prior there is 0; none was), cap 2 (refit 2026-11-22; cap 1.4 from 2026-11-17 in tools/fixtures/brain-prep4gate.json); n and SE in tools/data/human-prior.json
    pick: { mid: [[200, 1.25, 1.64, 2, 0.61, 0.6, 0, 0.17, -0.21], [400, 1.35, 1.59, 2, 0.64, 0.71, 0, 0.05, -0.18], [800, 1.43, 1.53, 2, 0.49, 0.98, 0, 0.03, -0.14], [1200, 1.07, 1.19, 1.75, 0.36, 0.87, 0, -0.09, -0.17], [1500, 1.01, 1.06, 1.58, 0.45, 0.99, 0, -0.02, -0.14], [1800, 0.76, 0.79, 1.4, 0.29, 0.79, 0, -0.13, -0.19], [2100, 0.63, 0.7, 1.22, 0.33, 0.79, 0, -0.06, -0.19], [2400, 0.47, 0.55, 1.21, 0.28, 0.69, 0, -0.15, -0.19]],
      end: [[200, 0.53, 1.48, 2, 0.02, -0.25, 0, -0.27, -0.76], [400, 0.96, 1.73, 2, 0.27, -0.78, 0, -0.38, -0.87], [800, 0.72, 1.49, 2, 0.12, -0.72, 0, -0.26, -0.73], [1200, 0.65, 1.64, 2, -0.05, 0.44, 0, -0.43, -0.71], [1500, 0.72, 1.63, 1.67, 0.07, 0.69, 0, -0.24, -0.56], [1800, 0.42, 1.4, 1.64, 0, -0.21, 0, -0.28, -0.61], [2100, 0.38, 1.5, 1.58, 0.1, -0.62, 0, -0.25, -0.41], [2400, 0.3, 1.49, 1.34, -0.21, -0.83, 0, -0.39, -0.61]] },
    // aim: log-weight rows [[elo, w]] for an aimless move (Chess.aimless: a quiet shuffle far from the action) in the pick window, the ina band and the slip pools (aimW); 0 = no change, >= -cap. on false, style.off.aimless or P4 off = the moves of before, exactly.
    //   Source: tools/aimless-measure.js (docs/bots/archive/work/aimless-build/measure.txt): bots 200-1200 shuffle 3x as often as people (0.60 vs 0.20% of moves, 4.7 sigma), 1400+ not proven (1.5x, 1.9 sigma: row 0);
    //   fit on B2 folds 1-4 (people 0.197% of moves, full games): even at the cap the bots stay above them (0.29%), so the row sits at -cap; fold 0 held out: 0.80 -> 0.33% vs people 0.20%, 1400+ exactly as before. WAIT-FIT (one wide row)
    aim: { on: true, rows: [[1200, -1.4], [1400, 0]] } };
  /* Tilt kinds (feel fix part 4, Nov 19; tiltLean, read by humanW in the pick and ina weights): while style.game.tilt > 0 (BotGame: its own moves just after its own score fell by a blunder) the P4 kind log-weights get a lean; the error rate is not touched (BRAIN.form stays 1).
     plain = [elo, 8 kinds as BRAIN.human.pick] for every bot that is no fiery / calm character: the part of the human shift the bot lacks. People (tools/tilt-measure.js, 15,167 rapid games, folds 1-4) after their own blunder play other kinds than the calm opponent over the same plies
       (log net -0.25..+0.21 a kind, e.g. fewer checks and more quiet forward / side moves from 800 up), but the bot shows the same shift on the same B2 positions (the position makes it: people minus bot, tilt minus calm, no kind at |z| >= 2, forcing +0.13 +- 0.11): so all 0 (no move changes).
     A CHARACTER (style.char, BotMove.charType: Mythic / Dragons) of a type in types leans dir[class] x size at elo instead; calm: an aimless move gets the lowest weight (never a shuffle). size (Leif Nov 19: a character lean is capped by the human difference):
       the move-share shift must stay inside what people's forcing share moves after their own blunder vs the calm opponent (folds 1-4: 1.1 / 3.3 / 4.0 / 5.1 points at 0-700 / 800-1400 / 1500-2000 / 2100-2500); even at the P4 cap 1.4 a grabber gains only +1.0 / 1.6 / 1.5 / 4.2 points
       and a fortress -0.4 / +0.1 / -0.2 / -1.9, consolidating +2.1 / 1.7 / 0.0 / 0.8 (calm capture 0, tilt-fix rerun; tools/tilt-measure.js grid=, B2 tilt positions; the pick window holds few moves), avg loss within 1.1 cp: so size = the cap at every rating. Fold 0: grabber +1.5 +- 0.6, fortress forcing -0.4 +- 0.3, consolidating +1.7 +- 0.5.
     types: fiery = the attacker / grabber / viper / gambit types and the other 'sharp' tags (docs/bots/OPPONENTS.md, web/js/opponents.js), calm = fortress / nimzostrat / calculator (the brief) and the 'solid' tags; others = plain. on false, style.off.tiltkind or P4 off = the moves of before, exactly.
     Numbers: docs/bots/archive/work/tilt-build/measure.txt. shortcut: the plain zero rests on 1,135 B2 tilt moves (SE 0.1-0.2 a kind); refit on a bigger dump in Phase 4. */
  BRAIN.human.tilt = { on: true, plain: [[200, 0, 0, 0, 0, 0, 0, 0, 0]],
    size: [[200, 1.4]], dir: { fiery: [1, 1, 0, 1, 0, 0, -1, -1] /* check, capture, attack up; side, back down */, calm: [-1, 0, 1, -1, 1, 0, 0, 0] /* recap and develop up; check, attack down; capture 0: a capture may start a trade, which a calm type wants (tilt-fix Nov 19) */ },
    types: { attacker: 'fiery', grabber: 'fiery', viper: 'fiery', gambit: 'fiery', kidstormer: 'fiery', overpresser: 'fiery', fortress: 'calm', nimzostrat: 'calm', calculator: 'calm', wall: 'calm', ruygrinder: 'calm', london: 'calm', endgameslipper: 'calm', petroffmirror: 'calm' } };
  /* Tipping point (tip-build, Nov 21; Leif: "each bot has a tipping point ... at 200 even +9 wouldnt be a tipping point. But +20 might let the bot eat your pieces and ladder you without any blunders").
     pts = [elo, cp]: the lead past which people of that rating throw a game away less than 5% of the time (the leader's eval later under +2) and finish it in under 36 plies: node tools/tip-stats.js people (rapid, folds 1-4, lead by material held 6 plies;
       docs/bots/work/tip-build/measure.txt): 200 none up to +20 (6.2% thrown at +20: placed at +20), 400 / 600 +15, 800 - 1600 +10, 1800+ +10 by material and +7 by eval (placed at +8). Non-increasing with rating. Re-run with every game in its band (tip-fix: 900 and 1600-1700 had been skipped): the same tips (b800 +10 on 431 games, b1600 +10).
     WIN (Chess.brain, why 'tip'): its own score past tip(elo) now and in its last `hold` own moves (style.game.scores, the BotGame state every route passes: the page worker sees it from the FEN route too) -> no slip, mate miss, won kinds, aimless or leans for that move:
       of the lines still past the tip and within `win` of the best of them, never a stalemate and never one that leaves it without mating material, it plays a mate score first (the shortest), then the most material (own minus the other's), then pawns furthest up,
       then the engine's score; never a move back into a position seen before (style.again from Chess.histOf / againOf) while another keeps the lead. Below the tip nothing changes. Off: on false or style.off.tip (the moves of before, exactly).
     A BARE KING (the other side has only its king, this side can mate with a piece on: pure pawn endings stay with the normal brain and its P2 rows; shortcut: a lone minor with pawns still ranks pawn steps, upgrade if a wrong-bishop draw shows in a round): past every tip (threshold 0), and with on: the search goes `deep` plies further (tipDeep in traitDepth) and evaluate adds a mop-up term (the bare king to the edge,
       the kings close; style.off.tip turns it off for that bot's search: withMop in Chess.think and the kit's move), so K+Q / K+R v K mate at every rating (tools/bot-tip-test.js). Built-in scores are small (+5 / +9), so without this rule the tip never fires there.
     RESIGN (BotMove.resignNow, all three callers): behind by more than tip(elo) + pad in its last `hold` scores, in any phase -> resigns (no roll), unless mated in mateShort or fewer, the player has a short mate (mateNear), the player cannot mate (no pawn,
       rook or queen and at most one minor) or it has mate in 1 itself; pad = pad[0] + a random part up to pad[1] - pad[0] (rolled each move), x 2^(fight / fightPer) (a fighter pads more; never under pad[0] / 2: never at the tip itself).
       People resign at a material edge of -7 / -4 / -2 (medians 200-800 / 1000-1500 / 1800+, eval at the -1000 cap in 51 / 43 / 36%): tip + pad is past all of them (more stubborn than people). The old lost-ending rule (BRAIN.resign) stays for the rest. resign false = before.
       stub (resign-ease, Nov 22; Leif: "Our bots resign too much ... a middle ground"): a stubborn game, rolled once a game (the first move past tip + pad; x 2^(fight / fightPer), at most 1): it plays on to mate (the BRAIN.resign ending rule too: at 200-800 that rule had resigned most stubborn games);
       the share = 1 - the middle-ground target / the resign share without it (Stockfish path 68 / 70 / 75% -> about 45 / 55 / 50%), so the built-in path falls by the same ratio. resignNow only (canResign, the typed path, has no roll). */
  BRAIN.tip = { on: true, resign: true, pts: [[200, 2000], [400, 1500], [600, 1500], [800, 1000], [1600, 1000], [1800, 800], [3200, 800]], hold: 3 /* own moves = 6 plies, as the people measure */, win: 100 /* cp: tipPick ranks only lines this close to its best (tip-fix: Qxd5 of a defended knight, -539, was picked for its material) */, deep: 4 /* built-in plies more against a bare king (tipDeep) */, pad: [300, 700], fightPer: 300, stub: [[800, .34], [1500, .21], [2100, .33]] /* [elo, share of games it never resigns by this rule] (resign-ease, Nov 22); false = always resigns, as before */ };
  /* Named gate multipliers (plan F3): the main error gate and every BRAIN.won kind take these in this order (errGateW, MUL below); off = the style.off key that makes it 1 (the BotMove.on keys; the kit's iso turns the BRAIN rows off instead); src = its data.
     press = BRAIN.press.m by the pressure bin (pressMul), clock = the scramble gate by style.leftMs (clockMul; a 'time' trait steepens it, not under clockLow), form = BRAIN.form by the F4 state's tilt and form (formMul; P6, its rows 1 until Phase 4). */
  BRAIN.muls = [{ id: 'press', off: 'press', src: 'BRAIN.press.m: tools/data/ladder-stats-pr.json pr:<bin> (fitted Nov 14)', test: 'tools/bot-pressure-test.js' }, { id: 'clock', off: 'clock', src: 'BRAIN.clock.scr.m / gain: tools/data/ladder-stats-clk.json, gain by tools/bot-sim.js (Nov 14)', test: 'tools/bot-clock-test.js' },
    { id: 'form', off: 'form', src: 'BRAIN.form.tilt / run: all 1 (P6, Nov 17; matched people show no tilt errors: review/tilt-matched.txt, fit rows deleted Nov 22)', test: 'tools/bot-form-test.js, tools/bot-acts-test.js' }];
  /* P6 form and streaks (BRAIN.muls 'form', formMul; the F4 state style.game, BotGame.config.tiltRule / formCap): the gate x tilt row while st.tilt > 0 (its own moves just after its own score fell by a blunder) x run row ^ st.form (its streak against this player, clipped).
     tilt / run = [elo, x], read now, all 1 (no move changes): people make no extra errors after their own blunder once position and clock are matched (docs/bots/archive/work/review/tilt-matched.txt; Leif Nov 19),
     so the raw fit.tilt rows (tools/form-fit.js, the unmatched ratio) were deleted in Phase 4 part 2 (Nov 22); no run rows: the human file has no names, so no streaks across games. Off: style.off.form. */
  BRAIN.form = { tilt: [[200, 1], [2400, 1]], run: [[200, 1], [2400, 1]] };
  /* Behaviour list (plan F3): every way a bot move is chosen, in the order the bot runs them. Plain data (BRAIN stays copyable: structuredClone in the kit, withSet in bot-sim); the code of the entries the brain runs from this list (stage 'won') is ACT below.
     id = the behaviour and its counter name; why = its why labels when they differ from the id (<id> = the trap's id); stage = where it runs: open (Chess.openMove, before the engine), pre (Chess.brain before the error gate), mate (mateMiss), won (wonPick: run from this list, in order), gate (the main error gate), pick (the leans and the normal pick);
     when = the F2 test (Chess.features field names) for a chance; rate = { rows: the BRAIN paths of its rows ([elo, p], lerp at the rating e), muls: the BRAIN.muls ids it takes (bl = style.bl, outside trait mode) }; pick = what it plays; trait = how traits move it (e = elo + traitD: every part-of-play trait, TRAIT_IN);
     price = the trueRaw rows (Chess.traitParts): { trait id or '*' (any other): [[k, share, sign]] }, rating shift = k x pts (k a number, or a BRAIN path, '-' = minus it), share = the part of moves at the base rating (a BRAIN path, '*' = the trait id, rows lerp at the base), sign 'w' = weakness only, 's' = strength only, 'any';
     eng = its override in a BRAIN.eng row (path in the row); sw = how it is switched off; norm = what its rate counts per; src = its data; test = its test file. */
  BRAIN.acts = [
    { id: 'trick', stage: 'open', when: 'the type (or the call) has a scripted trick and Chess.trick finds the plan move', rate: { rows: ['trick.chance'] }, pick: 'the plan move', trait: null, eng: null, sw: 'a type without a trick', norm: 'per position', src: 'design numbers (BRAIN.trick)', test: 'tools/scholar-test.js, tools/fennel-plans-test.js' },
    { id: 'trap.fall', why: ['trap <id>'], stage: 'open', when: 'F.move(m).trap.role fall for a legal m (a TRAPS position, the victim to move, F.ply < open.plies + 4)', rate: { rows: ['open.trap.fall.<id>', 'open.trap.fall.all'] }, pick: 'the trap line\'s falling move; not falling: its falling moves are avoided (style.avoid)', trait: null, eng: null, sw: 'open.trap.fall rows [[0, 0]]', norm: 'per trap position reached (fell / arose)', src: 'tools/data/ladder-stats-op.json x tp:<id> (tools/ladder-stats.js openFit)', test: 'tools/bot-openings-test.js' },
    { id: 'trap.spring', why: ['spring <id>'], stage: 'open', when: 'F.move(m).trap.role spring (the other side just fell)', rate: { rows: ['open.trap.spring.<id>', 'open.trap.spring.all'] }, pick: 'the punishing move; not sprung: the brain decides (never barred)', trait: null, eng: null, sw: 'open.trap.spring rows [[0, 0]]', norm: 'per fall (sprung / fell)', src: 'tools/data/ladder-stats-op.json x tp:<id>', test: 'tools/bot-openings-test.js' },
    { id: 'trap.set', why: ['set <id>'], stage: 'open', when: 'F.move(m).trap.role set and a trap-setting type (a trick, tag trap or knobs.traps)', rate: null, pick: 'the setting move (always)', trait: null, eng: null, sw: 'a type without trap tags', norm: 'per set position', src: 'the type (web/js/opponents.js); the human set rate (openFit set) is counted, not used', test: 'tools/bot-openings-test.js' },
    { id: 'memory', stage: 'open', when: 'this game repeats its last decisive game against this player (mem.u, the same side)', rate: { rows: ['open.mem.repeat'] }, pick: 'after a win its old move (rolled once a game); after a loss its old move is avoided', trait: null, eng: null, sw: 'style.off.memory (openMove o.off.memory), Settings botmemory (BotMove.on)', norm: 'per game', src: 'tools/data/ladder-accounts.json via tools/ladder-stats.js openFit (= open.vary)', test: 'tools/bot-openings-test.js, tools/bot-acts-test.js' },
    { id: 'book', stage: 'open', when: 'F.ply < open.plies and still in book (its line, or a table position)', rate: { rows: ['open.hz', 'open.vary', 'the table row counts (web/data/openings.json)'] }, pick: 'its line\'s move, or a book move its rating group plays', trait: 'T.op shifts open.safe', eng: null, sw: 'BRAIN.open = null (the old typeMove book)', norm: 'per own move in book', src: 'tools/ladder-stats.js open=2 (Lichess rapid + blitz, Sep 2026)', test: 'tools/bot-openings-test.js' },
    { id: 'exit', stage: 'open', when: 'a table position where its rating group plays a common non-book move', rate: { rows: ['the table row counts'] }, pick: 'that move; from then on only the brain', trait: null, eng: null, sw: 'BRAIN.open = null', norm: 'per own move in book', src: 'web/data/openings.json (tools/ladder-stats.js writeBook)', test: 'tools/bot-openings-test.js' },
    { id: 'copy', stage: 'pre', when: 'slip.copy > 0 and the mirror of the other side\'s last move (style.last or the stack) is legal', rate: { rows: ['PERSONA.copy (slip.copy > 1: always)'] }, pick: 'the mirror move', trait: null, eng: null, sw: 'slip.copy 0', norm: 'per move', src: 'design number', test: 'tools/persona-test.js' },
    { id: 'tip', stage: 'pre', when: 'tip.on, its top line and its last tip.hold own scores (style.game.scores) past tip.pts at its rating', rate: null, pick: 'of the lines still past the tip (no stalemate, keeps mating material): a mate score, then most material, then pawns furthest up, then the other king boxed, then the score', trait: null, eng: null, sw: 'tip.on false, style.off.tip', norm: 'per move past the tip', src: 'tools/tip-stats.js people (docs/bots/work/tip-build/measure.txt)', test: 'tools/bot-tip-test.js' },
    { id: 'mate', stage: 'mate', when: 'F.top > MATE - 1000 after the tactic ladder (a mate it saw)', rate: { rows: ['won.mate.p1', 'won.mate.p2', 'won.mate.p3', 'slips.mate.m1 / m2 (by the distraction kind)'], muls: ['press', 'clock', 'form', 'bl'] }, pick: 'a distraction move (slips.mate.pick), else the best non-mating move of the drawn band (won.mate.blu)', trait: 'e + T.tact + T.t_mate', eng: 'won.mate1 / mate2 / mate3', sw: 'won.mate.p1 / p2 / p3 = [[0, 0]] (the kit\'s iso off won)', norm: 'per position with its mate on the board', src: 'tools/data/ladder-stats-mt.json mtL minus the plain bot\'s own miss (bot-ladder-sf4 / sf5); slips.mate from ladder-stats md', test: 'tools/bot-mates-test.js, tools/bot-slips-test.js' },
    { id: 'stale', stage: 'won', when: 'F.top >= won.stale.cp and F.men <= won.stale.men, a legal move stalemates', rate: { rows: ['won.stale.p'], muls: ['press', 'clock', 'form', 'bl'] }, pick: 'the stalemating move', trait: 'e', eng: 'won.stale', sw: 'won.stale.p = [[0, 0]]', norm: 'per won-ending position with a stalemating move', src: 'rapid mt run (stalemates by the side >= 500) over tools/data/only-move.json chances', test: 'tools/bot-mates-test.js' },
    { id: 'race', stage: 'won', when: 'F.gap >= won.race.gap and line 1 is a pawn-race move (F.move(line 1).race: raceKind at won.race.rank)', rate: { rows: ['won.race.p'], muls: ['press', 'clock', 'form', 'bl'] }, pick: 'the best line that is no race move', trait: 'e', eng: 'won.race', sw: 'won.race.p = [[0, 0]]', norm: 'per race position', src: 'tools/data/only-move.json race (532 human games, 2 lines)', test: 'tools/bot-mates-test.js' },
    { id: 'count', stage: 'won', when: 'F.ply >= won.cnt.fromPly and a capture the simple count calls fine (givenUp <= 0) truly loses >= won.cnt.loss', rate: { rows: ['won.cnt.p'], muls: ['press', 'clock', 'form', 'bl'] }, pick: 'of those, the one the count likes most', trait: 'e', eng: 'won.cnt', sw: 'won.cnt.p = [[0, 0]]', norm: 'per position with such a capture', src: 'tools/data/only-move.json cnt (counter cnt; refit Nov 14 on tools/data/bot-ladder-sf6.json)', test: 'tools/bot-mates-test.js' },
    { id: 'hope', stage: 'won', when: 'F.top <= won.hope.from, 2+ lines, not F.check', rate: { rows: ['won.hope.p'], muls: ['press', 'clock', 'form', 'bl'] }, pick: 'the best line within won.hope.cost that sets a fresh threat (threatAfter)', trait: 'e', eng: 'won.hope', sw: 'won.hope.p = [[0, 0]]', norm: 'per clearly lost position', src: 'tools/data/only-move.json (hope)', test: 'tools/bot-mates-test.js' },
    { id: 'phantom', stage: 'won', when: "won.phantom.on, p5Chance 'phantom' (a piece only looks attacked, none truly en prise) and line 1 moves none of them", rate: { rows: ['won.phantom.p'], muls: ['press', 'clock', 'form', 'bl'] }, pick: 'the best trusted move of such a piece (a needless retreat)', trait: 'e', eng: null, sw: 'won.phantom.on false, style.off.phantom', norm: 'per phantom position', src: 'humans: tools/data/ladder-stats-sl.json ph (moved it losing >= 50); bot: tools/p5-fit.js on B2', test: 'tools/bot-p5-test.js' },
    { id: 'blind', stage: 'won', when: "won.blind.on, p5Chance 'blind' (style.lastThreat / the stack: the other side's last move threatens) and line 1 meets it", rate: { rows: ['won.blind.p'], muls: ['press', 'clock', 'form', 'bl'] }, pick: 'the best trusted move after which a threat still stands', trait: 'e', eng: null, sw: 'won.blind.on false, style.off.blind', norm: 'per position with a fresh threat', src: "humans: B1 recount (only-move ext 'blind'); bot: tools/p5-fit.js on B2", test: 'tools/bot-p5-test.js' },
    { id: 'zw', stage: 'won', when: "won.zw.on, p5Chance 'zw' (the other side just captured, line 1 is an in-between move beating line 2 by won.zw.gap)", rate: { rows: ['won.zw.p'], muls: ['press', 'clock', 'form', 'bl'] }, pick: 'the best trusted recapture', trait: 'e', eng: null, sw: 'won.zw.on false, style.off.zw', norm: 'per in-between position', src: "humans: B1 (only-move ext zw, recaptured instead); bot: tools/p5-fit.js on B2", test: 'tools/bot-p5-test.js' },
    { id: 'bait', stage: 'won', when: "won.bait.on, p5Chance 'bait' (a capture the count likes that truly loses >= feat.bait.loss among the trusted scores)", rate: { rows: ['won.bait.p'], muls: ['press', 'clock', 'form', 'bl'] }, pick: 'the best such capture (takes the bait)', trait: 'e', eng: null, sw: 'won.bait.on false, style.off.bait', norm: 'per bait position', src: 'humans: B1 cells (baitChances, baitTaken: Chess.baitTrap); bot: tools/p5-fit.js on B2', test: 'tools/bot-p5-test.js' },
    { id: 'endgame', stage: 'won', when: "won.endgame.on, F.ending (egType: the one phase rule) has an eg<type> entry, and egChance (a wrong-plan move within won.endgame.win of the best trusted move, which is none)", rate: { rows: ['won.eg<type>.p (1 - knows it)', 'won.eg<type>.conv (the main gate in its won endings: egConv)'], muls: ['press', 'clock', 'form', 'bl'] }, pick: "the best trusted wrong-plan move in the window (egWrong: king stays back, rook / queen goes passive, pawn on its bishop's colour); the roll missed (it knows it): the normal pick leaves every wrong-plan move out", trait: 'elo + T.end + T.eg_<kind> (egTrait), on the one phase rule', eng: null, sw: 'won.endgame.on false, style.off.endgame', norm: 'per ending position with a wrong plan in the window', src: 'humans: B1 lines (tools/p2-fit.js), ladder-stats countGame eg: / egc:; bot: tools/p2-fit.js on the same B1 positions', test: 'tools/bot-p2-test.js' },
    { id: 'slip', why: ['slip (bands mis, blu)', 'ina (band ina)'], stage: 'gate', when: 'past the first open.safe plies (T.op shifts them; style.phase.op / skill.open lift it), 2+ legal, style.complex, and no seen tactic or free capture kept (err.keepSeen; only-move positions err.only.keep)', rate: { rows: ['lv slip x style.bl', 'err.rows (phase x standing)', 'trait.ref (traits)'], muls: ['press', 'clock', 'form'] },
      pick: 'a band by the err.rows weights: ina = a line 50-100 down (softmax at T x slips.kind.w), mis / blu = humanMiss\'s pool in that loss range (slips.cause / kind shares); an empty band falls to the next milder one, then the normal pick', trait: 'e (every part-of-play trait, TRAIT_IN): the band rates at the human curve trait.ref(e); tact / t_*: the tactic ladder',
      price: { '*': [[1, 'trait.share.*', 'any']], time: [['-clock.burn.early', 'clock.burn.share', 'w'], [1, 'clock.burn.low', 'w']] }, eng: 'cut, gain, press.m, clk.m', sw: 'err.max 0', norm: 'per move', src: 'tools/bot-sim.js fits on tools/data/ladder-stats-ps.json (Nov 13-15); trait.ref by tools/trait-ref.js', test: 'tools/bot-calib-test.js, tools/bot-trait-brain-test.js, tools/persona-test.js' },
    { id: 'pick', stage: 'pick', when: '2+ lines within tol (lv tol; PERSONA.engTol with a lean) of line 1', rate: { rows: ['softmax at BRAIN.T over the leans (personaBias, at most biasCap x level)'] }, pick: 'a line other than line 1', trait: null, eng: 'pick 0 (builtin: no window)', sw: 'no leans and lv tol 0', norm: 'per move', src: 'design numbers; the leans from persona knobs', test: 'tools/persona-test.js' },
    { id: 'human', why: [], stage: 'pick', when: '2+ lines in the pick window and BRAIN.human.src not off (no why label of its own: pick / best)', rate: null, rows: 'human.pick (a weight, not a chance)', pick: 'the same window, each line weighted by its kind (humanW), the expected line loss held (humanNeutral)', trait: null, eng: null, sw: "style.off.human, BRAIN.human.src 'off'", norm: 'line 1 vs line 2 choice by kind pair, rapid', src: 'only-move B1 -> tools/human-prior.js', test: 'tools/bot-prior-test.js' },
    { id: 'plan', stage: 'pick', when: 'plan.on (or plan.chars and style.char: a character, its aim from plan.types and its bonus row plan.ccp), style.game.plan with an aim and n > 0 own moves left (BotGame.aim: picked at its first middlegame move by planAim), a line in the window serving it (planServes)', rate: { rows: ['plan.cp (a cp bonus, at most plan.cost)'] }, pick: 'the pick with the bonus on serving lines (a serving line up to the bonus below line 1 joins)', trait: 'planAim reads slip.trade / attack, the aggressive style, the end / atk traits', eng: null, sw: 'plan.on false and plan.chars false, style.off.plan', norm: 'per own move while the aim lasts', src: 'humans: ladder-stats countGame pw / pa: (tools/p3-fit.js); bot: tools/p3-fit.js on B2', test: 'tools/bot-p3-test.js' },
    { id: 'knobs', why: [], stage: 'pick', when: 'plan.knobs and slip.geo / backrank / greed > 0', rate: null, pick: 'geo / backrank leans (PERSONA.geoLean / backLean x level) and greed reach (a pawn capture up to greed / 3 x plan.cost below the window)', trait: null, eng: null, sw: 'plan.knobs false, style.off.knobs', norm: 'per move', src: 'design numbers (docs/bots/OPPONENTS.md knob meanings)', test: 'tools/bot-p3-test.js' },
    { id: 'best', stage: 'pick', when: 'everything else (a mate, the no-handicap rating, one line in the window)', rate: null, pick: 'line 1', trait: null, eng: null, sw: null, norm: 'per move', src: null, test: 'tools/bot-brain-test.js' }];
  /* the chance that a move of this bot is a slip: BRAIN.lv slip x style.bl (the mistakes ratio, relative to this level; at most BRAIN.mistakeMax), times the phase / position / ending multiplier k (a weak spot k > 1 never below the floor), more on a low clock. Used by Chess.brain. */
  /* Bot traits (BRAIN.trait): traitsOf = the non-zero ones (null = none: the old path, move for move); TRAIT_IN = one position test per trait id (x = this move's facts, cx / sit computed once); traitD = the points of every trait that applies here, added up */
  const traitsOf = stl => { let o = null; for (const k in stl.trait || {}) if (+stl.trait[k] && k !== 'fight') (o = o || {})[k] = +stl.trait[k]; return o; };   // fight: style, not strength (BRAIN.resign / draw), never a move-quality trait
  const traitE = (elo, d) => Math.max(BRAIN.trait.lo, Math.min(PERSONA.noHandicap, elo + d));
  /* "Plays to the score" (BRAIN.trait.eq): the signed rating shift of this move (< 0 ahead, > 0 behind, 0 off / near equal / past its window); one rnd draw only when it is non-zero */
  /* eqWin = the knob's fade in this move (0 = off or past its window, 1 = full), so its trade lean (style.eq.trade, a lean level like slip.trade) works in the same window */
  const eqPts = q => q ? Math.max(0, Math.min(BRAIN.trait.eq.max, +q.pts || 0)) : 0, eqWin = (pos, q) => { if (!eqPts(q)) return 0; const n = Math.max(0, +q.moves || 0); return n ? Math.max(0, Math.min(1, (n - (pos.full || 1) + 1) / BRAIN.trait.eq.fade)) : 1; };
  const eqX = (stl, cp) => cp + Math.max(-BRAIN.trait.eq.tmax, Math.min(BRAIN.trait.eq.tmax, +stl.eq.target || 0));
  const eqShift = (pos, stl, cp, rnd) => { const q = stl.eq, f = eqWin(pos, q); if (!f) return 0; const E = BRAIN.trait.eq, x = eqX(stl, cp), s =x >= E.dead ? -Math.min(1, (x - E.dead) / E.span) : x <= -E.dead ? Math.min(1, (-E.dead - x) / E.span) : 0;   // x = how far the bot is above its target (target = the player's view: +100 = the player a pawn up, so the bot aims at -100)
    return s ? eqPts(q) * s * f * (1 + E.jitter * (2 * (rnd || Math.random)() - 1)) : 0; };
  /* extra search plies while eq makes the bot stronger (behind its aim; BRAIN.trait.eq.deep, no jitter): think and BotMove.play search again this much deeper (cp = its top line) */
  const eqDeep = (pos, style, cp) => { const stl = styleOf(style), g = BRAIN.trait.eq.deep, s = stl.eq ? eqShift(pos, stl, cp, () => .5) : 0; return s > 0 ? Math.min(g.max, Math.floor(s / g.per)) : 0; };
  const kingHeat = (pos, side) => { const k = pos.ksq[side > 0 ? 0 : 1]; let n = 0; for (let r = (k >> 3) - 1; r <= (k >> 3) + 1; r++) for (let f = (k & 7) - 1; f <= (k & 7) + 1; f++) if (r >= 0 && r < 8 && f >= 0 && f < 8 && pos.attacked(r * 8 + f, -side)) n++; return n; };   // squares round side's king (and its own) the other side attacks
  const TRAIT_IN = { op: x => x.ph === 'op', mid: x => x.ph === 'mid', end: x => x.ph === 'end', calc: x => x.cx() >= PERSONA.sharpMin, quiet: x => x.cx() <= PERSONA.quietMax, openpos: x => x.sit().open, closed: x => x.sit().closed,
    def: x => hangingOwn(x.pos), forced: x => forcedOf(x.pos, x) >= BRAIN.labs.forcedPlies, time: x => typeof x.left !== 'number' ? 0 : x.left < PERSONA.clockLow ? 1 : x.T.time < 0 && x.pos.full <= BRAIN.clock.burn.moves ? -BRAIN.clock.burn.early : 0, win: x => x.cp >= BRAIN.err.standCp[1], lose: x => x.cp <= BRAIN.err.standCp[2],
    atk: x => kingHeat(x.pos, -x.pos.side) >= BRAIN.trait.atkMin, kdef: x => kingHeat(x.pos, x.pos.side) >= BRAIN.trait.kdefMin,
    pressure: x => Math.min(1, x.pr() / BRAIN.trait.pressFull) };   // win = errStand win or ahead, lose = behind or losing (cp = the bot's top line; none given: neither); pressure = a share 0-1 (its points grow with the pressure, so a weakness steepens the curve and a strength flattens it)
  ['p', 'n', 'b', 'ocb', 'r', 'q', 'mixed'].forEach(k => { TRAIT_IN['eg_' + k] = x => x.sit().eg === k; });
  const traitD = (pos, legal, T, c) => { c = c || {}; let cx, st, pr = c.press, d = 0; const x = { pos, T, cp: c.cp, left: c.left, forced: c.forced, ph: errPhase(pos), cx: () => cx === undefined ? (cx = complexity(pos, legal)) : cx, sit: () => st || (st = situation(pos, legal)), pr: () => pr === undefined ? (pr = pressure(pos, legal)) : pr };
    for (const k in T || {}) { const w = +T[k] && TRAIT_IN[k] ? TRAIT_IN[k](x) : 0; if (w) d += +T[k] * (w === true ? 1 : +w); } return d; };
  /* a strength in this part of play on the built-in engine: extra search plies (BRAIN.eng.builtin.deep) */
  /* MyBots trueRaw's rows for one trait (plan F3, from the BRAIN.acts price fields): traitParts(id, pts, base) -> [[shift, share]] = the rating shift of each part of play the trait moves and that part's share of moves at the base rating
     (trueRaw prices each as that many points on that share); a trait no entry names: the '*' rows ([[pts, trait.share[id]]]); 0 points or a zero share: none */
  const pathOf = p => p.split('.').reduce((a, k) => a == null ? a : a[k], BRAIN), priceV = (v, id, b) => { if (typeof v === 'number') return v; const neg = v[0] === '-', x = pathOf((neg ? v.slice(1) : v).replace('*', id)), y = Array.isArray(x) ? lerp(x, b) : +x || 0; return neg ? -y : y; };
  const traitParts = (id, d, b) => { d = +d || 0; const out = []; if (!d) return out; for (const a of BRAIN.acts) { const P = a.price && (Object.prototype.hasOwnProperty.call(a.price, id) ? a.price[id] : a.price['*']); if (P) for (const [k, sh, sg] of P) if (sg === 'any' || (sg === 'w') === (d < 0)) { const s = priceV(sh, id, b); if (s) out.push([priceV(k, id, b) * d, s]); } } return out; };
  const traitDepth = (pos, legal, style) => { const stl = styleOf(style), T = traitsOf(stl), g = BRAIN.eng.builtin.deep; return (T ? Math.min(g.max, Math.floor(Math.max(0, traitD(pos, legal, T, { left: stl.left, forced: stl.forced })) / g.per)) : 0) + tipDeep(pos, stl); };
  const tipDeep = (pos, stl) => { const TP = BRAIN.tip; return TP && TP.on && TP.deep && !(stl.off && stl.off.tip) && canMate(pos, pos.side, 1) && bareKing(pos, -pos.side) ? TP.deep : 0; };   // BRAIN.tip: against a bare king the built-in search goes deeper (few men: cheap), so it sees the mate
  function slipRate(pos, elo, style, legal, ctx) {
    const stl = styleOf(style), S = stl.slip || {}; legal = legal || pos.legal();
    if (traitsOf(stl)) return Math.min(BRAIN.mistakeMax, brainLv(elo).slip) * (S.clock > 0 && stl.left < PERSONA.clockLow ? 1 + PERSONA.clockRate * S.clock : 1);   // traits: the plain slip chance at elo (no bl, phase, sit, eg or skill); the trait part is errGate's
    let rate = Math.min(BRAIN.mistakeMax, brainLv(elo).slip * (stl.bl === undefined ? 1 : stl.bl));
    let k = stl.phase ? stl.phase[phaseOf(pos)] : undefined;   // k = phase x sit x eg multipliers (only those given)
    if (stl.sit || stl.eg) { const s = situation(pos, legal), m = (t, key) => { const v = t && t[key]; if (typeof v === 'number') k = (k === undefined ? 1 : k) * Math.max(0, Math.min(PERSONA.sitMax, v)); }; for (const f of ['open', 'closed', 'sharp', 'quiet']) if (s[f]) m(stl.sit, f); if (s.eg) m(stl.eg, s.eg); }
    const sk = stl.skill; if (sk) { const L = BRAIN.labs, g = v => Math.max(0, Math.min(L.max, +v)), c = ctx || {}, ph = phaseOf(pos); let f = 1;   // Bot labs ratios
      if (sk.open !== undefined && ph === 'op') f *= g(sk.open); if (sk.end !== undefined && ph === 'end') f *= g(sk.end); if (sk.calc !== undefined && complexity(pos, legal) >= PERSONA.sharpMin) f *= g(sk.calc);
      if (sk.tact !== undefined && c.tactic) f *= g(sk.tact); if (sk.def !== undefined && c.threat) f *= g(sk.def); if (sk.forced !== undefined && c.forced) f *= g(sk.forced); if (sk.time !== undefined && stl.left < PERSONA.clockLow) f *= g(sk.time); if (f !== 1) k = (k === undefined ? 1 : k) * f; }
    if (k !== undefined) rate = k > 1 ? Math.max(rate * k, elo < PERSONA.noHandicap ? Math.min(PERSONA.floorCap, floorAt(elo) * k) : 0) : rate * k;   // the slip chance by game phase / position type (a weak spot, k > 1, never below the floor)
    if (S.clock > 0 && stl.left < PERSONA.clockLow) rate *= 1 + PERSONA.clockRate * S.clock;
    return rate;
  }
  /* Chess.brain's error chance for one move and its band weights [ina, mis, blu]: r0 = slipRate x human phase x standing (BRAIN.err) at elo; gate = r0 x the engine's cut, at most err.max; weights = the err row's.
     Traits (e = this part's rating): each band k = r0 x w_k x (cut + G (p_k - 1)) for a weakness (e < elo), r0 x w_k x cut x max(0, 1 + G (p_k - 1)) for a strength, G = BRAIN.trait.gain[phase], p_k = ref_k(e) / ref_k(elo) in this phase (BRAIN.trait.ref, the human curve; 1 with no human number).
     So d = 0 is the plain gate exactly (at the err.max cap a weakness trims ina first, then mis), a weakness works in full on every engine (the cut stays on the bot's own part) and makes the bigger bands grow most, as humans of rating e do; e = 3200 never errs. c = slipRate's ctx + cp (top line) + eng. */
  const REFC = { op: 1, mid: 4, end: 7 }, refAt = (ph, x) => { const R = BRAIN.trait.ref, j = REFC[ph]; return [0, 1, 2].map(k => lerp(R.map(r => [r[0], r[j + k]]), x)); };
  /* pressure (BRAIN.press): pressAt = this position's part for the side to move; pressSum = the decayed sum of a list of them (now first; tools/ladder-stats.js sums its replay the same way); pressure walks the stack back (pos unchanged) */
  const looseT = (pos, m, me) => { const to = (m >> 6) & 63, t = me * pos.b[to] > 0 ? Math.abs(pos.b[to]) : 0, a = Math.abs(pos.b[m & 63]); return t >= N && t <= Q && ((a !== K && VAL[a] < VAL[t]) || !pos.attacked(to, me)); };   // the other side's move m (after a null move) takes a loose piece of me: knight to queen, worth more than the taker (not the king) or unguarded (pressAt, Chess.features)
  function pressAt(pos, legal) {
    const X = BRAIN.press, v = Math.max(0, complexity(pos, legal) - X.cx) / X.cxScale; if (pos.inCheck()) return v;
    const me = pos.side, ko = me > 0 ? 1 : 0; let hit = false; pos.nullMake();
    for (const m of pos.gen(false)) {
      const loose = looseT(pos, m, me);
      pos.make(m); if (!pos.attacked(pos.ksq[ko], me) && (loose || (pos.inCheck() && !pos.legal().length))) hit = true; pos.unmake(); if (hit) break;
    }
    pos.nullUnmake(); return v + (hit ? X.threat : 0);
  }
  const pressSum = a => { let p = 0; for (let k = 0; k < a.length && k < BRAIN.press.moves; k++) p += Math.pow(BRAIN.press.decay, k) * a[k]; return p; };
  function pressure(pos, legal) {
    const a = [], undo = [];
    for (let k = 0; k < BRAIN.press.moves; k++) {
      if (k) { let ok = true; for (let j = 0; j < 2 && ok; j++) { const u = pos.stack[pos.stack.length - 1]; if (!u || u.m === undefined || u.nul) ok = false; else { undo.push(u.m); pos.unmake(); } } if (!ok) break; }
      a.push(pressAt(pos, k ? undefined : legal));
    }
    while (undo.length) pos.make(undo.pop()); return pressSum(a);
  }
  const pressBin = P => { const b = BRAIN.press.bins.findIndex(x => P < x); return b < 0 ? BRAIN.press.bins.length : b; };
  /* the gate multiplier at pressure P (BRAIN.press.m, or the engine row's own press.m); 1 when off */
  const pressMul = (P, elo, ec) => { const R = (ec && ec.press && ec.press.m) || BRAIN.press.m; if (!R) return 1; const j = pressBin(P) + 1; return lerp(R.map(r => [r[0], r[j]]), elo); };
  /* the scramble gate multiplier at the bot's clock style.leftMs: 1 + gain x (m - 1) (BRAIN.clock.scr.m / gain, or the engine row's own clk.m / clk.gain); 1 with no clock. The 'time' trait: m^(2^(-pts / timePer)) first (a weakness steepens, a strength calms it),
     but not under clockLow (style.left < PERSONA.clockLow): there the trait's own points apply (TRAIT_IN.time), so a move gets one of the two effects, never both (plan F3, Phase 1: the points are kept because MyBots trueRaw prices exactly them, BRAIN.clock.burn.low; tools/bot-acts-test.js) */
  const secBin = s => { const E = BRAIN.clock.scr.secs, i = E.findIndex(e => s >= e); return i < 0 ? E.length : i; };
  const clockMul = (stl, elo, ec) => { const X = (ec && ec.clk) || {}, R = X.m || BRAIN.clock.scr.m; if (!R || typeof stl.leftMs !== 'number' || elo >= PERSONA.noHandicap) return 1; const j = secBin(stl.leftMs / 1000) + 1, v = lerp(R.map(r => [r[0], r[j]]), elo), tp = stl.trait && +stl.trait.time || 0, w = tp && !(typeof stl.left === 'number' && stl.left < PERSONA.clockLow) ? Math.pow(v, Math.pow(2, -tp / BRAIN.clock.timePer)) : v; return Math.max(0, 1 + lerp(X.gain || BRAIN.clock.scr.gain, elo) * (w - 1)); };   // gain: part of the bot's mistakes come from outside the gate, so the gate moves more than the human ratio (the mix average stays 1)
  const pressOf = (pos, legal, stl) => typeof stl.press === 'number' ? stl.press : pressure(pos, legal);   // the call site's pressure (style.press) when given
  const pressNeed = (T, ec, stl) => !!((!(stl && stl.off && stl.off.press) && (BRAIN.press.m || (ec && ec.press && ec.press.m))) || (T && +T.pressure));   // style.off.press: no pressure multiplier (a pressure trait still reads it)
  const formMul = (stl, elo) => { const g = stl.game, F = BRAIN.form; if (!g || typeof g !== 'object' || !F || (stl.off && stl.off.form)) return 1; const f = +g.form; return (+g.tilt > 0 ? lerp(F.tilt, elo) : 1) * Math.pow(lerp(F.run, elo), isFinite(f) ? f : 0); };   // P6 (BRAIN.form): style.game = the F4 state (bot-sim: { form, tilt } of the source game)
  /* the named multipliers (BRAIN.muls, in that order, so the products are the same numbers as before F3): x = { P, elo, ec, stl }; an id with no code here = 1 */
  const MUL = { press: x => x.stl.off && x.stl.off.press ? 1 : pressMul(x.P, x.elo, x.ec), clock: x => clockMul(x.stl, x.elo, x.ec), form: x => formMul(x.stl, x.elo) }, mulBy = (v, x) => { for (const u of BRAIN.muls) v *= MUL[u.id] ? MUL[u.id](x) : 1; return v; };
  function errGateW(pos, elo, style, legal, c) {
    c = c || {}; legal = legal || pos.legal(); const stl = styleOf(style), T = traitsOf(stl), ec = (c.eng && BRAIN.eng[c.eng]) || {}, P = c.press !== undefined ? c.press : pressNeed(T, ec, stl) ? pressOf(pos, legal, stl) : 0, mu = { P, elo, ec, stl };
    const e = c.e !== undefined ? c.e : T ? traitE(elo, traitD(pos, legal, T, { left: stl.left, cp: c.cp, press: P, forced: stl.forced })) : elo;
    if (c.kind) { if (e >= PERSONA.noHandicap) return [0, null]; const W = BRAIN.won, k = c.kind, R = (ec.won && ec.won[k]) || (k.startsWith('mate') ? W.mate['p' + k.slice(4)] : W[k].p); return [Math.max(0, Math.min(1, mulBy(lerp(R, e), mu) * (T || stl.bl === undefined ? 1 : Math.max(0, +stl.bl)))), null]; }   // BRAIN.won kinds: the human rate at the part's rating x BRAIN.muls x the style's bl (bl 0 = never errs; trait mode ignores bl, as slipRate does)
    const ph = errPhase(pos), q = errAt(elo), r0 = mulBy(slipRate(pos, elo, style, legal, c) * q[ph] * q[errStand(c.cp)], mu), cut = ec.cut ? lerp(ec.cut, elo) : 1, w = [q.wI, q.wM, q.wB]; if (e === elo) return [Math.min(BRAIN.err.max, r0 * cut), w]; if (e >= PERSONA.noHandicap) return [0, w];
    const s = w[0] + w[1] + w[2] || 1, h0 = refAt(ph, elo), h1 = refAt(ph, e), GT = (ec.gain || BRAIN.trait.gain)[ph], G = [].concat(GT).length > 1 ? lerp(GT, elo) : +GT, g = w.map((x, k) => { const p = h0[k] > 0 ? h1[k] / h0[k] : 1; return r0 * x / s * (e < elo ? cut + G * (p - 1) : cut * Math.max(0, 1 + G * (p - 1))); }), mx = BRAIN.err.max;
    if (e < elo) { const g0 = w.map(x => r0 * x / s * cut), f = Math.min(1, mx / (g0[0] + g0[1] + g0[2] || 1)); let over = -mx; for (let k = 0; k < 3; k++) { g[k] = g0[k] * f + g[k] - g0[k]; over += g[k]; } for (let k = 0; k < 3 && over > 0; k++) { const c = Math.min(g[k], over); g[k] -= c; over -= c; } }   // at the err.max cap a weakness trims the mildest band first, so its bigger errors still grow (the plain part as the plain gate has it)
    return [Math.min(mx, g[0] + g[1] + g[2]), g];
  }
  const errGate = (pos, elo, style, legal, c) => errGateW(pos, elo, style, legal, c)[0];
  const inOpening = (pos, elo) => plyOf(pos) < (BRAIN.open ? Math.round(lerp(BRAIN.open.safe, elo)) : 0);   // the first plies of a game, where people (nearly) never err: BRAIN.open.safe (Nov 15, from data; was 3 plies under 700 and 6-12 from 700 up, which left 2100 bots with no opening mistakes at all). The book itself is openMove's
  /* Chess.brain(pos, lines, o): the one bot brain on any engine's top lines. lines = [{ m, cp }] best first (cp for the side to move; engine-neutral: the same lines give the same move whatever engine made them).
     o = { elo, style, rnd?, eng? ('sf' | 'builtin': BRAIN.eng row), scores? ([[move, cp]] trusted), until? } -> { move, score, slip?, why, band?, loss } or null with no lines. Order: backrank filter, copy; a mate or the no-handicap rating -> best; seeFree (a newcomer may not see a free capture);
     an error with the gate chance (slipRate x BRAIN.err phase / standing factors x the engine's cut, at most err.max; none when its top line is a tactic or free capture it saw): a band drawn by err rows,
       ina = a line losing 50-100 by its own score (softmax), mis / blu = humanMiss's pool in that loss range (hang / geo / quiet / long / back / recapture weights; a piece-dropping slip is caught with chance guard unless slip.hang > 0),
       on the trusted scores (o.scores, else the lines) when they hold such a move, else humanMiss's depth-2 search; an empty band falls to the next milder one, then to the normal pick (never a random move);
     else the leans (greed, trade, notrade, attack, queen, king, struct, shape, book pref; at most biasCap x level cp) choose among the lines within tol of the best (PERSONA.engTol when the bot has leans), softmax at BRAIN.T.
     A lean can only reach a move the engine rates within that window, so no attack or greed knob gives material away. Chess.enginePick is the old name. */
  /* how many plies just before this position were forcing (a capture, or a move that gave check), at most n; walks the move stack back and replays it, so pos is unchanged */
  function forcedRun(pos, n) {
    const undo = []; let run = 0; while (run < n && pos.stack.length) { const u = pos.stack[pos.stack.length - 1]; if (!u || u.m === undefined || u.nul || !(u.cap || pos.inCheck())) break; undo.push(u.m); pos.unmake(); run++; }
    while (undo.length) pos.make(undo.pop()); return run;
  }
  const forcedOf = (pos, o) => typeof (o && o.forced) === 'number' ? o.forced : forcedRun(pos, BRAIN.labs.forcedPlies);   // the call site's forcing run (style.forced: histOf on the page, the worker sees only the FEN), else the move stack's
  const hangingOwn = pos => { for (let i = 0; i < 64; i++) { const t = pos.b[i] * pos.side; if (t > 1 && t < 6 && pos.attacked(i, -pos.side) && !pos.attacked(i, pos.side)) return true; } return false; };   // one of the side to move's pieces is attacked and unguarded
  const LEANS = ['greed', 'trade', 'notrade', 'attack', 'queen', 'king', 'struct'];
  /* tactic ladder (BRAIN.motifs): the chance the bot sees kind id at rating e; a kind with no row, or an own / todo row, is always seen */
  const motifP = (id, e) => { const r = BRAIN.motifs.find(x => x[0] === id); return !r || r[3] ? 1 : Math.max(0, Math.min(1, (e - r[1]) / (r[2] - r[1]))); };
  const MATES = ['mate1', 'backrank', 'mate2', 'long'], tk = (id, T) => T && +T['t_' + (MATES.includes(id) ? 'mate' : id)] || 0;   // a tactic-kind trait's points for ladder row id
  const motifElo = (elo, stl, T) => { if (T) return traitE(elo, T.tact || 0); /* a number even at 3200, so t_* weaknesses still count under a tact strength */ const t = stl.skill && stl.skill.tact !== undefined ? Math.max(0, Math.min(BRAIN.labs.max, +stl.skill.tact)) : 1; return t > 0 ? elo - BRAIN.motifCfg.shift * Math.log2(t) : Infinity; };
  const motifOff = (e, T, elo) => BRAIN.motifs.every(r => r[3] || (e + tk(r[0], T) >= r[2] && !(T && e + tk(r[0], T) < elo)));   // nothing left to miss at this rating (a trait weakness below elo can still miss: motifTail)
  /* trait mode: the extra miss of a weakness past a row's fullElo (BRAIN.trait.motifTail), at the kind's rating x minus at the real elo, so a 2700 with t_fork -400 misses what the tail gives a 2300 */
  const tailOf = (r, x) => { const g = BRAIN.trait.motifTail; return g.miss * Math.pow(2, -Math.max(0, x - r[2]) / g.per); };
  /* m takes a piece that guarded another piece (knight to queen), and that piece is now attacked and unguarded */
  function takesGuard(pos, m) {
    const to = (m >> 6) & 63, me = pos.side; if (!pos.b[to] || Math.abs(pos.b[to]) === K) return false; const xs = [];
    for (let i = 0; i < 64; i++) { const a = -me * pos.b[i]; if (i !== to && a >= N && a <= Q && pos.attacked(i, -me)) xs.push(i); }
    if (!xs.length) return false; pos.make(m); const hit = xs.some(i => pos.attacked(i, me) && !pos.attacked(i, -me)); pos.unmake(); return hit;
  }
  /* the kinds of tactic move m is (ids of BRAIN.motifs). cp = the line's score for the mover (undefined for a reply to a slip: then mates are told from the board only). A free capture is no kind here (seeFree / guard cover it). */
  function motifKinds(pos, m, cp) {
    const n = cp >= MATE - 1000 ? (MATE - cp + 1) >> 1 : 0; if (n > 1) return [n === 2 ? 'mate2' : 'long'];
    if (cp <= 0 || (!n && freeCap(pos, m))) return [];
    const t = themes(pos, m); if (t.includes('Mate')) return [t.includes('Back-rank mate') ? 'backrank' : 'mate1'];
    const k = []; if (t.includes('Fork')) k.push('fork'); if (t.includes('Pin') || t.includes('Skewer')) k.push('pin'); if (t.includes('Discovered attack')) k.push('disc'); if (takesGuard(pos, m)) k.push('defender');
    if (!k.length && cp >= BRAIN.motifCfg.quietWin && !t.includes('Check') && !t.includes('Promotion') && !pos.b[(m >> 6) & 63] && !((m >> 15) & 1)) k.push('quiet');
    return k;
  }
  const motifSees = (ks, e, rnd, T, elo) => { const p = Math.max(0, ...ks.map(k => { const x = e + tk(k, T), r = BRAIN.motifs.find(y => y[0] === k); return motifP(k, x) - (T && r && !r[3] && x < elo ? Math.max(0, tailOf(r, x) - tailOf(r, elo)) : 0); })); return p >= 1 || (p > 0 && rnd() < p); };   // T: the t_* traits shift their own rows; elo = the real rating (the tail)
  /* side (a): drop the lines of a tactic kind the bot does not see (at least one line stays) */
  function motifFilter(pos, L, e, rnd, T, elo) {
    if (L.length < 2 || motifOff(e, T, elo)) return L; const G = BRAIN.motifCfg, cache = [], kinds = i => cache[i] || (cache[i] = motifKinds(pos, L[i].m, L[i].cp));
    const keep = L.filter((l, i) => {
      const ks = kinds(i); if (!ks.length) return true; const quiet = ks.length === 1 && ks[0] === 'quiet'; let j = i + 1; if (!quiet) while (j < L.length && kinds(j).some(k => ks.includes(k))) j++;
      /* a quiet move whose alternative loses (below quietFloor) is an only-move, not a subtle win: never dropped */
      return j >= L.length || l.cp - L[j].cp < (quiet ? G.quietGap : G.gap) || (quiet && L[j].cp < G.quietFloor) || motifSees(ks, e, rnd, T, elo);
    });
    return keep.length ? keep : L;
  }
  /* side (b): the slip m is dropped when the bot sees the kind of tactic its best reply r is; cp = what r wins (the slip's loss, given only from quietGap up so a plain positional slip is no 'quiet' tactic): lets a quiet win or a mate count */
  function motifCaught(pos, m, r, e, S, rnd, cp, T, elo) {
    if (motifOff(e, T, elo)) return false; pos.make(m); let ks = motifKinds(pos, r, cp); pos.unmake();
    if (S.geo > 0) ks = ks.filter(k => k !== 'fork' && k !== 'pin'); return ks.length > 0 && motifSees(ks, e, rnd, T, elo);
  }
  const repLines = (pos, L, rep, rnd) => { const R = BRAIN.draw.rep, set = new Set(rep.u), top = L[0].cp, worse = top <= -R.worseCp; if (!L.some(l => set.has(pos.uci(l.m))) || (!worse && top < R.betterCp) || (worse && !(rnd() < rep.take))) return L;   // shortcut: only re-scores lines the engine gave (Stockfish's top K may miss the repeating move)
    return L.map(l => set.has(pos.uci(l.m)) ? { m: l.m, cp: 0 } : l).sort((a, b) => b.cp - a.cp); };
  /* BRAIN.won (missed mates and won games): each returns [line, why, band, loss] or null (play on normally). g(kind) = the gate chance of that kind (errGateW c.kind). capL = the loss a move shows on the human eval scale (capped at evalCap 1000, a mate = 1000) */
  const capV = v => Math.max(-1000, Math.min(1000, v)), bandOf = d => d >= BRAIN.err.bands.blu[0] ? 'blu' : d >= BRAIN.err.bands.mis[0] ? 'mis' : 'ina';
  function mateMiss(pos, L, sc, legal, g, rnd, e) {   // a mate on the board, not played: the best non-mating move in the drawn band (mis = still winning, blu = a real blunder at the human share), the other band when it is empty
    const n = (MATE - L[0].cp + 1) >> 1, X = BRAIN.slips, d = distract(pos, legal, X.win); if (!(rnd() < g('mate' + Math.min(3, n)) * lerp(X.mate[n === 1 ? 'm1' : 'm2'][d.kind], e))) return null;   // a distraction makes the miss likelier, none rarer (BRAIN.slips.mate)
    const B = BRAIN.err.bands, nm = sc.filter(y => Math.abs(y[1]) <= MATE - 1000 && legal.includes(y[0])), loss = y => 1000 - capV(y[1]), pick = a => a.length ? a.reduce((x, y) => y[1] > x[1] ? y : x) : null;
    const pk = X.mate.pick[d.kind]; if (pk) {   // the distraction move humans then play: take the piece, play the tactic, defend (the worst line's score when the lines lack it; a mating line never)
      let r = rnd() * (pk[0] + pk[1] + pk[2] + pk[3]), j = 0; while (j < 3 && (r -= pk[j]) >= 0) j++;
      const set = j === 0 ? d.free : j === 1 ? d.tactic : j === 2 ? legal.filter(m => !mates(pos, m) && defends(pos, m, X.win)) : [], un = set.filter(m => !sc.some(y => y[0] === m));
      aborted = false; deadline = Date.now() + X.mate.ms; const rs = un.length ? rootScores(pos, un, 2) || [] : [];   // a distraction move the engine lines lack (real games: the top lines are all mates or crushing, so the old pick found no miss at all): a short own search scores it
      const c = pick(set.map(m => sc.find(y => y[0] === m) || rs.find(y => y[0] === m)).filter(Boolean).filter(y => Math.abs(y[1]) <= MATE - 1000 && loss(y) >= B.mis[0])); if (c) return [{ m: c[0], cp: c[1] }, 'mate', bandOf(loss(c)), loss(c)];
    }
    let pool = nm; if (!nm.some(y => loss(y) >= B.mis[0])) {   // the lines hold no real miss (all mates or crushing): score up to look other moves with a short own search, as a person would look at a few
      const o = legal.filter(m => !sc.some(y => y[0] === m) && !mates(pos, m)).sort(() => rnd() - .5).slice(0, X.mate.look); aborted = false; deadline = Date.now() + X.mate.ms; pool = nm.concat(o.length ? rootScores(pos, o, 2) || [] : []); }
    const mis = pool.filter(y => loss(y) >= B.mis[0] && loss(y) < B.blu[0]), blu = pool.filter(y => loss(y) >= B.blu[0]), y = rnd() < lerp(BRAIN.won.mate.blu, e) ? pick(blu) || pick(mis) : pick(mis) || pick(blu);
    return y ? [{ m: y[0], cp: y[1] }, 'mate', bandOf(loss(y)), loss(y)] : null;
  }
  const menOn = pos => { let n = 0; for (let i = 0; i < 64; i++) if (pos.b[i]) n++; return n; };
  /* the code of the BRAIN.acts entries the brain runs from the list (stage 'won', plan F3): when(F, x) = the F2 test; cand(x) = the move(s) it needs (null / undefined = no chance here); then the gate roll g(gk) (errGateW's kind: BRAIN.won rows x BRAIN.muls); pick(x, cand) = [line, why, band, loss], null = the next entry.
     x = { pos, L (the lines the bot saw), sc (trusted scores), legal (its legal moves), top, loss(cp) (on the 1000-capped scale) } */
  const ACT = {
    stale: { when: F => F.top >= BRAIN.won.stale.cp && F.men <= BRAIN.won.stale.men,   // a won ending: a move that stalemates (the human rate per such chance)
      cand: x => x.legal.find(m => { x.pos.make(m); const s = !x.pos.legal().length && !x.pos.inCheck(); x.pos.unmake(); return s; }), pick: (x, st) => [{ m: st, cp: 0 }, 'stale', bandOf(x.loss(0)), x.loss(0)] },
    race: { when: F => F.lines.length > 1 && F.gap >= BRAIN.won.race.gap && !!F.move(F.lines[0].m).race,   // misjudges a pawn race: the best line that is no race move (the counter's test on line 1)
      pick: x => { const l = x.L.find(y => !raceKind(x.pos, y.m, BRAIN.won.race.rank)); return l ? [l, 'race', bandOf(x.loss(l.cp)), x.loss(l.cp)] : null; } },
    count: { gk: 'cnt', when: F => F.ply >= BRAIN.won.cnt.fromPly,   // miscounts an exchange: a capture the simple count calls fine that loses >= loss (tools/only-move.js cnt)
      cand: x => { const c = x.sc.filter(y => y[0] !== x.L[0].m && x.top - y[1] >= BRAIN.won.cnt.loss && x.legal.includes(y[0]) && isCapM(x.pos, y[0])).map(y => [y, -givenUp(x.pos, y[0])]).filter(z => z[1] >= 0); return c.length ? c : null; },
      pick: (x, c) => { const y = c.reduce((a, b) => b[1] > a[1] || (b[1] === a[1] && b[0][1] > a[0][1]) ? b : a)[0]; return [{ m: y[0], cp: y[1] }, 'count', bandOf(x.loss(y[1])), x.loss(y[1])]; } },
    hope: { when: F => F.top <= BRAIN.won.hope.from && F.lines.length > 1 && !F.check,   // hope chess: clearly lost, a line within cost that sets a cheap threat over the stiffest defence
      pick: x => { const l = x.L.find(y => x.top - y.cp <= BRAIN.won.hope.cost && threatAfter(x.pos, y.m)); return l && l !== x.L[0] ? [l, 'hope', bandOf(x.loss(l.cp)), x.loss(l.cp)] : null; } } };
  /* P5 entries (p5Chance / p5Hit): a chance where line 1 is no such slip; the candidate = the best trusted move that is one (none: no chance here) */
  const p5Cand = k => x => { const c = p5Chance(x.pos, k, x.stl, x.sc); if (!c || p5Hit(x.pos, k, c, x.L[0].m)) return null; let b = null; for (const y of x.sc) if (y[0] !== x.L[0].m && (!b || y[1] > b[1]) && x.legal.includes(y[0]) && p5Hit(x.pos, k, c, y[0])) b = y; return b; };
  ['phantom', 'blind', 'zw', 'bait'].forEach(k => { ACT[k] = { when: (F, x) => !!BRAIN.won[k].on && !(x.stl && x.stl.off && x.stl.off[k]), cand: p5Cand(k), pick: (x, y) => [{ m: y[0], cp: y[1] }, k, bandOf(x.loss(y[1])), x.loss(y[1])] }; });
  /* P2 endings: the type's entry (gk eg<type>) at its own rating e (elo + its end and eg_* trait points, the one phase rule); the candidate = egChance on the trusted scores */
  const egOn = stl => !!(BRAIN.won.endgame && BRAIN.won.endgame.on) && !(stl && stl.off && stl.off.endgame);
  const egE = (stl, elo, pos, t) => { const T = traitsOf(stl); return T ? traitE(elo, (+T.end || 0) + (+T['eg_' + egTrait(pos, t)] || 0)) : undefined; };
  ACT.endgame = { skip0: true, gk: x => 'eg' + x.eg, when: (F, x) => { if (!egOn(x.stl)) return false; x.eg = F.ending; const R = x.eg && BRAIN.won['eg' + x.eg]; return !!(R && Array.isArray(R.p)); }, e: x => egE(x.stl, x.elo, x.pos, x.eg),
    miss: (x, c, eo) => { eo.drop = new Set(x.sc.filter(y => egWrong(x.pos, y[0], x.eg)).map(y => y[0])); },   // knows it: the normal pick never takes the wrong plan
    cand: x => egChance(x.pos, x.sc.filter(y => x.legal.includes(y[0])), BRAIN.won.endgame.win, x.eg), pick: (x, y) => [{ m: y[0], cp: y[1] }, 'endgame', bandOf(x.loss(y[1])), x.loss(y[1])] };
  /* conversion by material tag: the main gate x eg<type>.conv in a won ending (errStand 'win' of the top line), capped at err.max */
  const egConv = (pos, cp, g, e, stl) => { if (!egOn(stl) || errStand(cp) !== 'win') return g; const t = egType(pos), R = t && BRAIN.won['eg' + t]; return R && Array.isArray(R.conv) ? Math.min(BRAIN.err.max, g * lerp(R.conv, e)) : g; };
  /* A.skip0: a chance of 0 draws no random number; A.e(x): the entry's own rating for its gate; A.miss(x, cand, eo): run when the roll misses (P2: the bot knows the ending, eo.drop = the moves its pick leaves out) */
  function wonPick(pos, L, sc, legal, g, rnd, stl, elo, eo) {
    const top = L[0].cp, x = { pos, L, sc, legal, top, loss: cp => capV(top) - capV(cp), stl, elo }, F = features(pos, L, stl);
    for (const a of BRAIN.acts) { const A = a.stage === 'won' && ACT[a.id]; if (!A || !A.when(F, x)) continue; const c = A.cand ? A.cand(x) : true; if (c === undefined || c === null) continue; const gv = g(typeof A.gk === 'function' ? A.gk(x) : A.gk || a.id, A.e ? A.e(x) : undefined); if (!(A.skip0 && !(gv > 0) ? false : rnd() < gv)) { if (A.miss && eo) A.miss(x, c, eo); continue; } const r = A.pick(x, c); if (r) return r; }
    return null;
  }
  /* BRAIN.slips on a slip pool ([move, weight, label, best reply, loss], humanMiss): a blunder's cause is drawn by the human shares at elo (t_* traits shift them), then a move of it by the old weights; a mistake's weight x its look (kind.w) */
  function slipShape(pos, pool, nm, elo, T) {
    const X = BRAIN.slips; if (nm !== 'blu') { pool.forEach(y => { y[1] *= lerp(X.kind.w[moveKind(pos, y[0])], elo); }); return; }
    const cs = pool.map(y => { if (!y[3]) return 'other'; pos.make(y[0]); const c = slipCause(pos, y[3]); pos.unmake(); return c; }), W = {}; pool.forEach((y, i) => { W[cs[i]] = (W[cs[i]] || 0) + y[1]; });
    pool.forEach((y, i) => { const c = cs[i], tr = X.cause.trait[c], s = lerp(X.cause.share[c], elo) * (T && tr ? Math.pow(2, -(+T[tr] || 0) / BRAIN.trait.perDouble) : 1); y[1] = W[c] > 0 ? y[1] / W[c] * s : 0; y[2] = (y[2] ? y[2] + ' ' : '') + c; });
  }
  /* rules shared by Chess.brain and Chess.features: an only-move position (BRAIN.err.only: line 1 beats line 2 by gap and is not lost); the tactic kinds of line 1 when it beats line 2 by motifCfg.gap (motifKinds), else none */
  const onlyOf = L => L.length > 1 && L[0].cp - L[1].cp >= BRAIN.err.only.gap && L[0].cp >= BRAIN.err.only.floor;
  const tactOf = (pos, L) => L.length > 1 && L[0].cp - L[1].cp >= BRAIN.motifCfg.gap ? motifKinds(pos, L[0].m, L[0].cp) : [];
  /* Position facts (plan F2). Chess.features(pos, lines, o) -> one object per bot move, for new brain code and the tools (one rule per fact; the old fitted paths keep their own until Phase 4).
     lines = [{ m, cp }] best first, cp for the side to move ({ u: uci } is read too). o = the style, or any object with the facts only the game knows (the worker sees only the FEN; histOf works them out from the move stack):
       press (pressure), lastThreat (UCI list), forced (forcing plies just before), rep (BotMove's { u, take }), the clock: left (share), leftMs, oppLow. Missing = null.
     Cached per move: the same pos at the same move with the same lines array gives the same object (o is read on the first call).
     Eager: ply, side, phase (errPhase: the one phase rule), top, gap (line 1 minus line 2), standing (errStand of top: the one standing rule), only (onlyOf), lines, pressure, forced, rep, clock { left, leftMs, low (left < PERSONA.clockLow), bin (secBin), oppLow }.
     Lazy (worked out on the first read, then a plain value): legal, complexity, situation (Chess.situation), threats, tactics (tactOf), free (line 1 is a free capture: freeCap), endgame, passed { own, opp } (squares), castled { own, opp } ('k' | 'q' | null), men (men on the board), check (the side to move is in check).
       threats = against the side to move, as if the other side moved again (none in check): loose (squares of own pieces a capture takes loose: looseT), count (UCI: captures winning >= BRAIN.feat.win by the count), mate1 (UCI: mates), hanging (hangingOwn),
         phantoms / real (phantoms at feat.win: own pieces attacked where no capture wins / one does), last (o.lastThreat). endgame = 'KRK' | 'KRKP' | 'KBNK' | 'KQKP' (exact men) | 'race' (kings and pawns, a passed pawn each) | 'ocb' (egOf) | null. ending = egType (P2: the ending type on the one phase rule).
     F.move(m) -> the facts of one move (cached; wing eager, the rest lazy): wing ('q' | 'c' | 'k' by the file it lands on, BRAIN.feat.wing), kind (moveKind), givenUp, race (raceKind at BRAIN.won.race.rank: 'push' | 'stop' | null), trap ({ role 'fall' | 'set' | 'spring', id } of an opening trap, trapsAt; spring needs the last move on the stack),
       poison (a capture winning >= feat.bait.win by the count that loses >= feat.bait.loss against line 1, capped at 1000: true / false / null when m is not in the lines), traps (squares of enemy pieces m leaves trapped that were not), trapped (own pieces it leaves newly trapped).
     Read lazy fields while pos is at this move: a later read works on a copy from the FEN (no last move, so no trap spring). */
  const FEATS = new WeakMap(), lazy = (o, k, f) => Object.defineProperty(o, k, { configurable: true, enumerable: true, get() { const v = f(); Object.defineProperty(o, k, { value: v, enumerable: true }); return v; } });
  const wingOf = m => { const f = (m >> 6) & 7, W = BRAIN.feat.wing; return f < W[0] ? 'q' : f >= W[1] ? 'k' : 'c'; };
  const castledOf = (pos, s) => { const k = pos.ksq[s > 0 ? 0 : 1], f = k & 7; return relR(k, s) !== 1 ? null : f >= 6 ? 'k' : f <= 2 ? 'q' : null; };   // the wing a king stands castled on: its back rank, files g-h or a-c
  const passedOf = (b, s) => { const w = [], k = []; for (let i = 0; i < 64; i++) if (b[i] === P) w.push(i); else if (b[i] === -P) k.push(i); const pw = w.filter(i => passedAt(i, 0, k)), pb = k.filter(i => passedAt(i, 1, w)); return s > 0 ? { own: pw, opp: pb } : { own: pb, opp: pw }; };
  /* the side to move's threats: captures that win >= win by the simple count, and mates (a capture that mates counts as a mate) -> { count, mate1 } as UCI */
  const threatSet = (pos, win) => { const o = { count: [], mate1: [] }; for (const x of pos.legal()) { if (isCapM(pos, x) && -givenUp(pos, x) >= win) o.count.push(pos.uci(x)); if (mates(pos, x)) o.mate1.push(pos.uci(x)); } return o; };
  function threatsOf(pos, last) {
    const s = pos.side, W = BRAIN.feat.win, o = { loose: [], count: [], mate1: [], hanging: hangingOwn(pos), phantoms: [], real: [], last: Array.isArray(last) ? last : null }; if (pos.inCheck()) return o;
    const ph = phantoms(pos, W); o.phantoms = ph.ph; o.real = ph.real;
    pos.nullMake(); Object.assign(o, threatSet(pos, W)); for (const x of pos.legal()) if (looseT(pos, x, s) && !o.loose.includes((x >> 6) & 63)) o.loose.push((x >> 6) & 63); pos.nullUnmake();
    return o;
  }
  /* pieces (N B R Q) of side that are lost where they stand (attacked by a cheaper piece, or attacked and not defended) with no move to a square where they are not; taking the attacker is such a move.
     Static: pins, checks (pseudo-legal moves), desperado and tactics are ignored; side need not be to move. -> squares, sorted. From tools/only-move.js trappedAfter (its trap counters), so the brain and the counters share one test. */
  function trapped(pos, side) {
    const out = [], s0 = pos.side, v = sq => VAL[Math.abs(pos.b[sq])];
    const cheapest = (sq, by) => { const s = pos.side; pos.side = by; let c = 1e9; for (const x of pos.gen(true)) if (((x >> 6) & 63) === sq) c = Math.min(c, Math.abs(pos.b[x & 63]) === K ? 1e5 : v(x & 63)); pos.side = s; return c; };   // the king counts as dearer than everything (it only takes an undefended piece)
    const lost = sq => pos.attacked(sq, -side) && (!pos.attacked(sq, side) || cheapest(sq, -side) < v(sq));
    try { pos.side = side; for (let sq = 0; sq < 64; sq++) { const t = pos.b[sq] * side; if (t < N || t > Q || !lost(sq)) continue; pos.side = side;
      if (!pos.gen(false).some(m => { if ((m & 63) !== sq) return false; pos.make(m); const ok = !lost((m >> 6) & 63); pos.unmake(); return ok; })) out.push(sq); } } finally { pos.side = s0; }
    return out;
  }
  /* P2 endings (BRAIN.won.endgame, eg<type>; docs/bots/BOT-BUILD-PLAN.md Phase 2): one rule each, read by Chess.brain (ACT endgame, egConv) and by the counters (tools/ladder-stats.js countGame eg: / egc:, tools/p2-fit.js on B1), so a chance is the same for humans and bots.
     egType(pos) -> the ending type on the one phase rule (errPhase 'end', else null), by the pieces (N B R Q) left: p = none, q = queens only, r = rooks only, ocb = one bishop each on opposite colours (egOf), minor = knights / bishops only, rm = rooks on one side and minors on the other, else mixed.
     egWrong(pos, m, t) -> m is type t's typical wrong plan for the side to move: p / minor = the king steps away from the nearest pawn (king stays back); r / q = the rook / queen retreats onto its own first two ranks (goes passive); rm = the rook side as r, the minor side as p;
       ocb = a pawn moves onto its own bishop's colour; mixed = none. egChance(pos, sc, win, t) -> (win default won.endgame.win) the best scored move [m, cp] that is the wrong plan within win cp (capped) of the best of sc while the best is not (no wrong plan in the window: null). */
  const egType = pos => { if (errPhase(pos) !== 'end') return null; const c = [[0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0]]; for (let i = 0; i < 64; i++) { const p = pos.b[i]; if (p) c[p > 0 ? 0 : 1][Math.abs(p)]++; }
    const pc = x => x[N] + x[B] + x[R] + x[Q], only = (x, ...k) => [N, B, R, Q].every(t => k.includes(t) || !x[t]), [w, b] = c;
    if (!pc(w) && !pc(b)) return 'p'; if (only(w, Q) && only(b, Q)) return 'q'; if (only(w, R) && only(b, R)) return 'r'; if (only(w, N, B) && only(b, N, B)) return egOf(pos.b) === 'ocb' ? 'ocb' : 'minor';
    return (w[R] && only(w, R) && pc(b) && only(b, N, B)) || (b[R] && only(b, R) && pc(w) && only(w, N, B)) ? 'rm' : 'mixed'; };
  const egTrait = (pos, t) => { if (t !== 'minor') return t === 'rm' ? 'mixed' : t; let n = 0, bi = 0; for (let i = 0; i < 64; i++) { const a = Math.abs(pos.b[i]); if (a === N) n++; else if (a === B) bi++; } return !bi ? 'n' : !n ? 'b' : 'mixed'; };   // the eg_* trait of an ending type (situation's kinds)
  function egWrong(pos, m, t) {
    const s = pos.side, f = m & 63, to = (m >> 6) & 63, a = pos.b[f] * s, dk = (x, y) => Math.max(Math.abs((x >> 3) - (y >> 3)), Math.abs((x & 7) - (y & 7)));
    const away = () => { if (a !== K) return false; let df = 99, dt = 99; for (let i = 0; i < 64; i++) if (Math.abs(pos.b[i]) === P) { df = Math.min(df, dk(f, i)); dt = Math.min(dt, dk(to, i)); } return df < 99 && dt > df; };
    const passive = k => a === k && relR(to, s) <= 2 && relR(f, s) > 2;
    if (t === 'p' || t === 'minor') return away(); if (t === 'r') return passive(R); if (t === 'q') return passive(Q);
    if (t === 'rm') { let r = false; for (let i = 0; i < 64; i++) if (pos.b[i] === R * s) r = true; return r ? passive(R) : away(); }
    if (t === 'ocb') { if (a !== P) return false; for (let i = 0; i < 64; i++) if (pos.b[i] === B * s) return ((i + (i >> 3)) & 1) === ((to + (to >> 3)) & 1); }
    return false;
  }
  function egChance(pos, sc, win, t) {
    t = t === undefined ? egType(pos) : t; win = win === undefined ? BRAIN.won.endgame.win : win; if (!t || t === 'mixed' || !sc || !sc.length) return null; const S = sc.filter(y => y[0] != null && y[0] !== false).sort((x, y) => y[1] - x[1]); if (!S.length || egWrong(pos, S[0][0], t)) return null;
    for (const y of S) if (capV(S[0][1]) - capV(y[1]) < win && egWrong(pos, y[0], t)) return y; return null;
  }
  /* P3 plans (BRAIN.plan; docs/bots/BOT-BUILD-PLAN.md Phase 2 item 5): one aim a game, picked at the bot's first middlegame move (errPhase 'mid', the one phase rule) by BotGame.aim into the F4 state (st.plan), read by Chess.brain as style.game.plan;
     the same rule counts humans (tools/ladder-stats.js countGame pw / pa:) and the sim positions (tools/bot-sim.js, from the source game).
     planAim(pos, style) -> { aim, w?, f? } | null from the traits, first that fits: attack (slip.attack, the aggressive style or the 'atk' trait > 0) with the enemy king on a wing = opp (its own king not castled: castle on the other wing, then storm) or wing (storm that wing); trade (slip.trade or the 'end' trait > 0, a queen each) = trade queens;
       else a passed pawn on its 5th rank or further = push (f = that pawn's file); else the enemy king's wing when the kings stand on different wings; else the wing where it has more pawns than the other side (a tie: the enemy king's wing); none = null.
     planServes(pos, m, pl) -> m serves the aim: wing = lands on that wing (wingOf, BRAIN.feat.wing; no king move, no castling); opp = castling onto the other wing, or a move onto w; push = a move of the pawn on file f; trade = the queen takes the queen, or steps where the other queen can take it and it is guarded;
       hunt (a character's aim, BRAIN.plan.types) = takes a loose unit or the moved piece lands attacking one (freeCap: unguarded, or worth more than the attacker; not the king). */
  function planAim(pos, style, ch) {   // ch = a character aim (BRAIN.plan.types value) in place of the style's (tools/ladder-stats.js counts humans with it); undefined = from style.char while plan.chars
    const stl = styleOf(style), S = Object.assign({}, BRAIN.styleLean[typeof style === 'string' ? style : stl.base], stl.slip), T = traitsOf(stl) || {}, s = pos.side, b = pos.b, W = BRAIN.feat.wing, PL = BRAIN.plan, c = ch !== undefined ? ch : PL.chars && stl.char ? PL.types[stl.char] : null;
    const kw = sq => (sq & 7) < W[0] ? 'q' : (sq & 7) >= W[1] ? 'k' : null, ek = kw(pos.ksq[s > 0 ? 1 : 0]), ok = kw(pos.ksq[s > 0 ? 0 : 1]);
    let qo = 0, qe = 0, n = 0; for (let i = 0; i < 64; i++) { const v = b[i] * s; if (v === Q) qo++; else if (v === -Q) qe++; else if (Math.abs(v) === P && kw(i)) n += (kw(i) === 'q' ? 1 : -1) * (v > 0 ? 1 : -1); }   // n = its queenside minus kingside pawn majority
    const atk = ek ? { aim: castledOf(pos, s) === null && ok !== ek ? 'opp' : 'wing', w: ek } : null;
    if (c === 'hunt') return { aim: 'hunt' }; if (c === 'atk' && atk) return atk; if (c === 'trade' && qo && qe) return { aim: 'trade' };   // a character's own aim first
    if ((S.attack > 0 || T.atk > 0) && atk) return atk;
    if ((S.trade > 0 || T.end > 0) && qo && qe) return { aim: 'trade' };
    const pp = passedOf(b, s).own.filter(i => relR(i, s) >= 5).sort((x, y) => relR(y, s) - relR(x, s)); if (pp.length) return { aim: 'push', f: pp[0] & 7 };
    if (ek && ok && ok !== ek) return { aim: 'wing', w: ek };
    const w = n > 0 ? 'q' : n < 0 ? 'k' : ek; return w ? { aim: 'wing', w } : null;
  }
  function planServes(pos, m, pl) {
    if (!pl || !pl.aim) return false; const fr = m & 63, to = (m >> 6) & 63, p = Math.abs(pos.b[fr]);
    if (pl.aim === 'trade') { if (p !== Q) return false; if (Math.abs(pos.b[to]) === Q) return true; pos.make(m); const t = pos.legal().some(r => ((r >> 6) & 63) === to && Math.abs(pos.b[r & 63]) === Q) && pos.attacked(to, -pos.side); pos.unmake(); return t; }
    if (pl.aim === 'push') return p === P && (fr & 7) === pl.f;
    if (pl.aim === 'hunt') { if (freeCap(pos, m)) return true; pos.make(m); pos.nullMake(); let h = false; for (const r of pos.gen(false)) { const v = Math.abs(pos.b[(r >> 6) & 63]); if ((r & 63) === to && v && v !== K && freeCap(pos, r)) { h = true; break; } } pos.nullUnmake(); pos.unmake(); return h; }   // hunt: takes a loose unit (freeCap: unguarded, or worth more than the taker), or the moved piece now attacks one (not the king)
    if ((m >> 15) & 2) return pl.aim === 'opp' && wingOf(m) !== pl.w;
    return p !== K && wingOf(m) === pl.w;
  }
  function endgameOf(pos, pas) {
    const c = [[0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0]]; for (let i = 0; i < 64; i++) { const p = pos.b[i]; if (p) c[p > 0 ? 0 : 1][Math.abs(p)]++; }
    const sg = x => [Q, R, B, N, P].map((k, j) => 'QRBNP'[j].repeat(x[k])).join(''), a = sg(c[0]), b = sg(c[1]), is = (x, y) => (a === x && b === y) || (a === y && b === x);
    if (is('R', '')) return 'KRK'; if (is('R', 'P')) return 'KRKP'; if (is('BN', '')) return 'KBNK'; if (is('Q', 'P')) return 'KQKP';
    if (!/[QRBN]/.test(a + b)) return pas.own.length && pas.opp.length ? 'race' : null;
    return egOf(pos.b) === 'ocb' ? 'ocb' : null;
  }
  function moveFacts(at, m, L) {
    const o = { wing: wingOf(m) }, l = L.find(x => x.m === m), loss = l ? capV(L[0].cp) - capV(l.cp) : null, B9 = BRAIN.feat.bait;
    lazy(o, 'kind', () => moveKind(at(), m));
    lazy(o, 'givenUp', () => givenUp(at(), m)); lazy(o, 'race', () => raceKind(at(), m, BRAIN.won.race.rank));
    lazy(o, 'trap', () => { const pos = at(); for (const x of trapsAt(pos)) if (x.role === 'fall' ? trapFall(pos, x.t, m) : x.role === 'spring' ? trapSpring(pos, x.t, m) : pos.fromSan(x.mv) === m) return { role: x.role, id: x.t.id }; return null; });
    lazy(o, 'poison', () => !isCapM(at(), m) || -o.givenUp < B9.win ? false : loss === null ? null : loss >= B9.loss);
    lazy(o, 'traps', () => newTraps(at(), m)); lazy(o, 'trapped', () => newTrapped(at(), m));
    return o;
  }
  function features(pos, lines, o) {
    lines = lines || []; o = o || {}; if (o.off && o.off.clock) o = Object.assign({}, o, { left: undefined, leftMs: undefined, oppLow: undefined }); const fen = pos.fen(), n = pos.stack.length, c = FEATS.get(pos); if (c && c.fen === fen && c.n === n && c.lines === lines) return c.F;
    let own = null; const at = () => pos.stack.length === n && pos.fen() === fen ? pos : own || (own = new Pos().setFen(fen));
    const L = lines.map(l => l.m !== undefined ? l : { m: pos.fromUci(l.u), cp: l.cp }).filter(l => l.m != null && l.m !== false), top = L.length ? L[0].cp : null, s = pos.side, num = v => typeof v === 'number' ? v : null;
    const F = { ply: plyOf(pos), side: s, phase: errPhase(pos), top, gap: L.length > 1 ? top - L[1].cp : null, standing: top === null ? null : errStand(top), only: onlyOf(L), lines: L, pressure: num(o.press), forced: num(o.forced), rep: o.rep || null,
      clock: { left: num(o.left), leftMs: num(o.leftMs), low: typeof o.left === 'number' && o.left < PERSONA.clockLow, bin: typeof o.leftMs === 'number' ? secBin(o.leftMs / 1000) : null, oppLow: !!o.oppLow } };
    lazy(F, 'legal', () => at().legal()); lazy(F, 'complexity', () => complexity(at(), F.legal)); lazy(F, 'situation', () => situation(at(), F.legal)); lazy(F, 'threats', () => threatsOf(at(), o.lastThreat));
    lazy(F, 'tactics', () => tactOf(at(), L)); lazy(F, 'free', () => !!L.length && freeCap(at(), L[0].m)); lazy(F, 'passed', () => passedOf(at().b, s)); lazy(F, 'endgame', () => endgameOf(at(), F.passed)); lazy(F, 'ending', () => egType(at()));
    lazy(F, 'castled', () => ({ own: castledOf(at(), s), opp: castledOf(at(), -s) })); lazy(F, 'men', () => menOn(at())); lazy(F, 'check', () => at().inCheck());
    const mv = new Map(); F.move = m => { if (!mv.has(m)) mv.set(m, moveFacts(at, m, L)); return mv.get(m); };
    FEATS.set(pos, { fen, n, lines, F }); return F;
  }
  /* the history facts for features' o, from the move stack (the page, or a tool replaying a game): last (UCI of the other side's last move), press (pressure), forced (forcedRun up to BRAIN.labs.forcedPlies),
     lastThreat (UCI: the other side's threats, threatSet at feat.win, there now and not before its last move; [] in check). No last move: press and forced only. */
  /* againOf(pos) -> the UCIs of the legal moves into a position already seen this game (since the last capture or pawn move), or null: BRAIN.tip's winner never repeats (histOf's again; the worker has no move stack) */
  function againOf(pos) {
    const st = pos.stack, ks = new Set(), ms = [], h = pos.half; if (!BRAIN.tip || !BRAIN.tip.on) return null;
    while (st.length && ms.length < h) { const x = st[st.length - 1]; if (x.m === undefined || x.nul) break; ms.push(x.m); pos.unmake(); ks.add(pos.key()); }
    for (let i = ms.length - 1; i >= 0; i--) pos.make(ms[i]); if (!ks.size) return null;
    const out = []; for (const m of pos.legal()) { pos.make(m); if (ks.has(pos.key())) out.push(pos.uci(m)); pos.unmake(); } return out.length ? out : null;
  }
  function histOf(pos) {
    const u = pos.stack[pos.stack.length - 1], o = { press: pressure(pos), forced: forcedRun(pos, BRAIN.labs.forcedPlies) }; const ag = againOf(pos); if (ag) o.again = ag; if (!u || u.m === undefined || u.nul) return o;
    o.last = pos.uci(u.m); o.lastCap = !!u.cap; o.lastThreat = lastThreatOf(pos); const w = pos.stack[pos.stack.length - 2]; if (w && w.m !== undefined && !w.nul) o.own = pos.uci(w.m); return o;   // lastCap: P5 zw (was the other side's last move a capture); own: the side to move's own last move (aimless)
  }
  /* Aimless (feel fix part 2, Nov 19; tools/aimless-measure.js, docs/bots/archive/work/aimless-build/measure.txt): a quiet shuffle far from where the game is.
     actionOf(pos, o) -> the action squares: the last two moves' squares (o.last = the other side's, o.own = the side to move's own, UCI; missing = the move stack) and every piece attacking an enemy piece or attacked by one.
     aimless(pos, m, o, act) -> m is aimless: no pawn move, capture, promotion, castling or check; a rook / queen / king one square (the brief's 'or a piece straight back' never fires: the own last move's squares are action squares);
       the moved piece makes no new attack on an enemy piece or a square next to the enemy king and newly defends no attacked own piece; from and to both at Chebyshev distance >= 3 from every action square.
       shortcut: discovered attacks (not checks) are not seen, upgrade if the counters show aimless moves that unmask a piece. */
  const cheb = (a, b) => Math.max(Math.abs((a >> 3) - (b >> 3)), Math.abs((a & 7) - (b & 7)));
  const lastTwo = (pos, o) => { const st = pos.stack, u = i => { const x = st[st.length - i]; return x && x.m !== undefined && !x.nul ? pos.uci(x.m) : null; }; return [o && typeof o.last === 'string' ? o.last : u(1), o && typeof o.own === 'string' ? o.own : u(2)]; };
  function actionOf(pos, o) {
    const out = new Set(); for (const u of lastTwo(pos, o)) if (u) { out.add(sqIndex(u.slice(0, 2))); out.add(sqIndex(u.slice(2, 4))); }
    for (let x = 0; x < 64; x++) { const p = pos.b[x]; if (p) for (const y of pieceAttacks(pos, x)) if (pos.b[y] * p < 0) { out.add(x); out.add(y); } }
    return [...out];
  }
  function aimless(pos, m, o, act) {
    const s = pos.side, f = m & 63, t = (m >> 6) & 63, p = Math.abs(pos.b[f]); if (p === P || isCapM(pos, m) || ((m >> 12) & 7) || ((m >> 15) & 2)) return false;
    if (!((p === R || p === Q || p === K) && cheb(f, t) === 1)) return false;
    act = typeof act === 'function' ? act() : act || actionOf(pos, o); if (act.some(x => cheb(x, f) < 3 || cheb(x, t) < 3)) return false;
    const was = new Set(pieceAttacks(pos, f)), ek = pos.ksq[s > 0 ? 1 : 0]; pos.make(m); const chk = pos.inCheck(), now = pieceAttacks(pos, t).slice(); pos.unmake(); if (chk) return false;
    return !now.some(y => !was.has(y) && y !== f && (pos.b[y] * s < 0 || cheb(y, ek) <= 1 || (pos.b[y] * s > 0 && pos.attacked(y, -s))));
  }
  function lastThreatOf(pos) {   // histOf's lastThreat from the move stack ([] with no last move or in check)
    const u = pos.stack[pos.stack.length - 1]; if (!u || u.m === undefined || u.nul || pos.inCheck()) return [];
    const all = t => new Set(t.count.concat(t.mate1)), W = BRAIN.feat.win; pos.nullMake(); const now = all(threatSet(pos, W)); pos.nullUnmake(); pos.unmake(); const was = all(threatSet(pos, W)); pos.make(u.m);
    return [...now].filter(x => !was.has(x));
  }
  /* P5 (BRAIN.won phantom / blind / zw / bait; docs/bots/BOT-BUILD-PLAN.md Phase 2): one rule per slip, read by Chess.brain (ACT) and by the counters (tools/only-move.js on the B1 lines, tools/p5-fit.js on the B2 positions), so a chance is the same for humans and bots.
     o = the history facts (the style or Chess.histOf: last, lastCap, lastThreat; missing = read from the move stack); sc = scored moves [[m, cp]] in any order (the brain's trusted scores, a counter's lines); th = thresholds (default BRAIN.won[kind], BRAIN.feat.bait for bait).
     p5Chance(pos, kind, o, sc, th) -> the chance or null: phantom = own pieces (knight to queen) attacked where no capture wins >= th.win by the count and none truly en prise (phantoms; squares); blind = the threats the other side's last move made (lastThreat; UCI);
       zw = the other side just captured on t, line 1 (best of sc) is no capture on t and beats line 2 by >= th.gap (both capped at 1000): the recaptures on t; bait = captures winning >= th.win by the count that truly lose >= th.loss against the best of sc (baits).
     p5Hit(pos, kind, c, m) -> m is that slip: phantom = moves one of those pieces; blind = a threat still stands after m (the same capture still wins >= feat.win by the count, or still mates); zw / bait = m is one of them.
     The counters add the move's loss: phantom and blind count a hit losing >= 50 (TH.ina); zw (recaptured instead) and bait (its loss is in the rule) count every hit. */
  const p5Last = (pos, o) => { if (o && typeof o.lastCap === 'boolean') return o.lastCap && typeof o.last === 'string' ? sqIndex(o.last.slice(2, 4)) : -1; const u = pos.stack[pos.stack.length - 1]; return u && u.m !== undefined && !u.nul && u.cap ? (u.m >> 6) & 63 : -1; };
  /* captures of the side to move winning >= th.win by the simple count, best count first: [{ m, u, g, loss }], loss = lossOf(uci) (null = not known). The bait rule of only-move's bait counter and the brain's bait */
  const baits = (pos, lossOf, th) => { const out = pos.legal().filter(x => isCapM(pos, x)).map(x => ({ m: x, u: pos.uci(x), g: -givenUp(pos, x) })).filter(c => c.g >= th.win).sort((a, b) => b.g - a.g); for (const c of out) c.loss = lossOf(c.u); return out; };
  function p5Chance(pos, kind, o, sc, th) {
    th = th || (kind === 'bait' ? BRAIN.feat.bait : BRAIN.won[kind]); o = o || {};
    if (kind === 'phantom') { const P = phantoms(pos, th.win); return P.ph.length && !P.real.length ? P.ph : null; }
    if (kind === 'blind') { const t = Array.isArray(o.lastThreat) ? o.lastThreat : lastThreatOf(pos); return t.length ? t : null; }
    if (!sc || !sc.length) return null; const S = sc.slice().sort((a, b) => b[1] - a[1]);
    if (kind === 'zw') { const to = p5Last(pos, o); if (to < 0 || S.length < 2 || capV(S[0][1]) - capV(S[1][1]) < th.gap || S[0][0] == null) return null; const rc = pos.legal().filter(x => isCapM(pos, x) && ((x >> 6) & 63) === to); return rc.length && !rc.includes(S[0][0]) ? rc : null; }
    if (kind === 'bait') { const top = capV(S[0][1]), b = baits(pos, u => { const y = S.find(z => z[0] != null && pos.uci(z[0]) === u); return y ? top - capV(y[1]) : null; }, th).filter(c => c.loss !== null && c.loss >= th.loss).map(c => c.m); return b.length ? b : null; }
    return null;
  }
  function p5Hit(pos, kind, c, m) {
    if (kind === 'phantom') return c.includes(m & 63); if (kind !== 'blind') return c.includes(m);
    const W = BRAIN.feat.win; pos.make(m); const lg = pos.legal(); let hit = false; for (const t of c) { const x = lg.find(y => pos.uci(y) === t); if (x != null && ((isCapM(pos, x) && -givenUp(pos, x) >= W) || mates(pos, x))) { hit = true; break; } } pos.unmake(); return hit;
  }
  /* only-move.js's bait and trap counters (moved here, P5): lines = [{ u, cp }] best first (capped), played move m, pl = its loss from the game's scores (null = none), ext = { u, cp } one extra search of a capture (cp null = no answer), th = { win, loss, trapLoss, trapGain }
     -> { need: the capture to search (uci) | null, row: [baitChances, baitTaken, trapWalk, trapWalkBase, trapChances, trapFound] }: bait = baits() losing >= th.loss (true loss: m = pl, a line = the gap, else ext; a needed search counts nothing until it is done);
     trap walk = m loses >= trapLoss and leaves an own piece newly trapped (newTrapped); trap chance = line 1 is quiet, beats line 2 by >= trapGain and traps an enemy piece (newTraps), found = m is line 1. */
  const newTraps = (pos, m) => { const s = pos.side, was = trapped(pos, -s); pos.make(m); const now = trapped(pos, -s); pos.unmake(); return now.filter(q => !was.includes(q)); };   // enemy pieces m leaves trapped that were not
  const newTrapped = (pos, m) => { const s = pos.side, f = m & 63, t = (m >> 6) & 63, was = trapped(pos, s).map(q => q === f ? t : q); pos.make(m); const now = trapped(pos, s); pos.unmake(); return now.filter(q => !was.includes(q)); };   // own pieces m leaves newly trapped
  function baitTrap(pos, m, lines, pl, ext, th) {
    if (lines.length < 2) return { need: null, row: [0, 0, 0, 0, 0, 0] };
    const played = pos.uci(m), row = [0, 0, 0, 0, 0, 0];
    const lossOf = u => { if (u === played && pl != null) return pl; const l = lines.find(x => x.u === u); if (l) return lines[0].cp - l.cp; return ext && ext.u === u && ext.cp != null ? Math.max(0, lines[0].cp - ext.cp) : null; };
    const caps = baits(pos, lossOf, th), bad = caps.filter(c => c.loss !== null && c.loss >= th.loss), pc = caps.find(c => c.u === played), need = ext ? null : pc && pc.loss === null ? pc : !bad.length ? caps.find(c => c.loss === null) : null;
    if (!need) { row[0] = bad.length ? 1 : 0; row[1] = bad.some(c => c.u === played) ? 1 : 0; }
    if (pl != null) { row[3] = 1; if (pl >= th.trapLoss && newTrapped(pos, m).length) row[2] = 1; }
    const bm = pos.fromUci(lines[0].u);
    if (bm && !isCapM(pos, bm) && lines[0].cp - lines[1].cp >= th.trapGain && newTraps(pos, bm).length) { row[4] = 1; row[5] = played === lines[0].u ? 1 : 0; }
    return { need: need ? need.u : null, row };
  }
  /* P4 human move choice (BRAIN.human, docs/bots/archive/P4-DESIGN.md). humanW(pos, ms, stl, elo, band) -> a weight per move of ms (the window's moves; elo = the real rating, not the trait rating):
     band 'pick': null when off (src 'off', style.off.human), no rows, or all weights equal (the old softmax then runs untouched), else { w, full } (full: the policy replaces the cp softmax; net only);
     band 'ina': always the weights: lerp(BRAIN.slips.kind.w[moveKind]) while BRAIN.human.ina is null or P4 is off (the old numbers exactly), else exp of the ina rows by humanKind.
     humanNeutral(w0, loss, pr) -> the pick weights with the prior: w0 x pr.w (pr.full: pr.w alone) x exp(-s x line loss), s by bisection (20 steps in [-1/T, 4/T]) so the expected line loss is the old one (BRAIN.human.neutral 0: s = 0) */
  const HKINDS = KINDS.slice(0, 2).concat('recap', KINDS.slice(2)), rowAt = (R, x) => R[0].map((_, j) => j ? lerp(R.map(r => [r[0], r[j]]), x) : x);
  /* tiltLean(pos, stl, elo) -> null (BRAIN.human.tilt off, style.off.tiltkind, no tilt in style.game, or an all-zero row) or m -> the log-weight it adds in the tilt window (BRAIN.human.tilt; humanW adds it after the P4 cap) */
  function tiltLean(pos, stl, elo) {
    const T = BRAIN.human.tilt, g = stl && stl.game; if (!T || !T.on || !g || typeof g !== 'object' || !(+g.tilt > 0) || (stl.off && stl.off.tiltkind)) return null;
    const cl = stl.char && T.types[stl.char], c = cl ? Math.min(BRAIN.human.cap, lerp(T.size, elo)) : 0, r = cl ? T.dir[cl].map(x => x * c) : rowAt(T.plain, elo).slice(1); if (r.every(x => !x)) return null;
    let act; const calm = cl === 'calm', lo = Math.min(...r), get = () => act || (act = actionOf(pos, stl));
    return m => calm && aimless(pos, m, stl, get) ? lo : r[HKINDS.indexOf(humanKind(pos, m, stl.last))] || 0;
  }
  function humanW(pos, ms, stl, elo, band) {
    const H = BRAIN.human, off = !H || H.src === 'off' || !!(stl && stl.off && stl.off.human), last = stl && stl.last, tl = off ? null : tiltLean(pos, stl, elo), logW = (r, m) => Math.max(-H.cap, Math.min(H.cap, r[1 + HKINDS.indexOf(humanKind(pos, m, last))] || 0)) + (tl ? tl(m) : 0);
    if (band === 'ina') { if (off || !H.ina) return ms.map(m => lerp(BRAIN.slips.kind.w[moveKind(pos, m)], elo)); const r = rowAt(H.ina, elo); return ms.map(m => Math.exp(logW(r, m))); }
    if (off) return null;
    const P = H.src === 'net' && stl && stl.policy && stl.policy.p, v = P && typeof P === 'object' ? ms.map(m => P[pos.uci(m)]) : null;
    if (v && v.some(x => x !== undefined) && v.every(x => x === undefined || (typeof x === 'number' && isFinite(x) && x >= 0))) return { w: v.map(x => Math.pow(Math.max(x || 0, H.net.floor), H.net.beta)), full: !!stl.policy.full };   // a bad or missing policy: the kinds below
    const ph = errPhase(pos), R = H.pick && H.pick[ph === 'op' ? H.open : ph]; if (!R || !R.length) return null;
    const r = rowAt(R, elo), b = ms.map(m => logW(r, m)); return b.every(x => x === b[0]) ? null : { w: b.map(Math.exp), full: false };
  }
  /* aimW(pos, stl, elo) -> null (BRAIN.human.aim off, P4 off (src 'off', style.off.human), style.off.aimless, or its row is 0 at elo) or m -> the weight factor of m (exp(row) for an aimless move, else 1; the action squares worked out once, on first need) */
  function aimW(pos, stl, elo) {
    const H = BRAIN.human, A = H.aim; if (!A || !A.on || H.src === 'off' || (stl.off && (stl.off.aimless || stl.off.human))) return null; const lw = Math.max(-BRAIN.human.cap, Math.min(0, lerp(A.rows, elo))); if (!lw) return null;   // a part of P4: P4 off is aim off too
    let act; const get = () => act || (act = actionOf(pos, stl)), w = Math.exp(lw); return m => aimless(pos, m, stl, get) ? w : 1;
  }
  function humanNeutral(w0, loss, pr) {
    const base = pr.full ? pr.w : w0.map((v, i) => v * pr.w[i]); if (!BRAIN.human.neutral) return base;
    const at = s => base.map((v, i) => v * Math.exp(-s * loss[i])), E = w => { let a = 0, b = 0; w.forEach((v, i) => { a += v; b += v * loss[i]; }); return b / a; }, goal = E(w0);
    let lo = -1 / BRAIN.T, hi = 4 / BRAIN.T; for (let k = 0; k < 20; k++) { const s = (lo + hi) / 2; if (E(at(s)) > goal) lo = s; else hi = s; } return at((lo + hi) / 2);
  }
  /* tip (BRAIN.tip): tipOf(elo) -> the tipping point (cp); tipOn(L, stl, elo) -> past it now and in its last hold own scores (style.game.scores); tipPick(pos, L, legal, t) -> the line it plays past the tip (null = none qualifies: the normal brain) */
  const TIPV = [0, 1, 3, 3, 5, 9, 0], tipOf = elo => lerp(BRAIN.tip.pts, elo);
  function tipOn(L, stl, elo, pos) {   // -> the score its lines must keep (the tip; 0 against a bare king), or null = not past the tip
    const TP = BRAIN.tip; if (!TP || !TP.on || (stl.off && stl.off.tip)) return null;
    const top = Math.max(...L.map(l => l.cp)), t = tipOf(elo); if (pos && top > 0 && canMate(pos, pos.side, 1) && bareKing(pos, -pos.side)) return 0;   // a bare king against a piece that can mate (pawns alone: no): the lead is total whatever the engine's scale (the built-in scores K+R v K about +5); pawn endings stay with the normal brain (P2 rows: K+P v K has drawn pushes)
    const sc = stl.game && stl.game.scores; if (!Array.isArray(sc) || sc.length < TP.hold) return null;
    return top > t && sc.slice(-TP.hold).every(v => typeof v === 'number' && v > t) ? t : null;
  }
  const bareKing = (pos, s) => { for (let i = 0; i < 64; i++) if (pos.b[i] * s > 0 && pos.b[i] * s !== K) return false; return true; };
  const canMate = (pos, s, force) => { let mn = 0, pw = false; for (let i = 0; i < 64; i++) { const t = pos.b[i] * s; if (t === R || t === Q) return true; if (t === P) pw = true; if (t === N || t === B) mn++; } return mn >= 2 || (pw && (!force || mn > 0)); };   // s has mating material (a pawn, rook or queen, or two minors); force (the bare-king rule): pawns only with a piece beside them (pure pawn endings stay with the P2 rows: K+P v K has drawn pushes)
  function tipPick(pos, ag, L, legal, t) {   // ag = moves into a position seen before (style.again / againOf): left out while another qualifies
    if (ag && ag.length) { const A = new Set(ag), k = L.filter(l => !A.has(pos.uci(l.m)) && l.cp > t); if (k.length) L = k; }
    const s = pos.side, gt = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] > b[i]; return false; }, ok = [];
    for (const l of L) {
      if (!(l.cp > t) || !legal.includes(l.m)) continue;
      pos.make(l.m); const rep = pos.legal(); if (!rep.length && pos.inCheck()) { pos.unmake(); return l; }   // mate now
      if (rep.length && canMate(pos, s)) { const me = tipMat(pos, s); ok.push([l, [l.cp > MATE - 1000 ? l.cp : 0, me[0], me[1], l.cp]]); }   // never a stalemate, never short of mating material
      pos.unmake();
    }
    const hi = Math.max(...ok.map(x => x[0].cp)); let best = null, bk = null;
    for (const [l, k] of ok) if (l.cp >= hi - BRAIN.tip.win && (!bk || gt(k, bk))) { best = l; bk = k; }   // material counts one ply deep: only among lines near the best, so a defended piece is no prize
    return best;
  }
  const tipMat = (pos, s) => { let me = 0, pa = 0; for (let i = 0; i < 64; i++) { const p = pos.b[i]; if (!p) continue; me += (p * s > 0 ? 1 : -1) * TIPV[Math.abs(p)]; if (p === s * P) pa += s > 0 ? 6 - (i >> 3) : (i >> 3) - 1; } return [me, pa]; };   // [material s minus the other, s's pawn steps up]
  function brain(pos, lines, o) {
    if (!lines || !lines.length) return null; const rnd = o.rnd || Math.random, stl = styleOf(o.style), base = typeof o.style === 'string' ? o.style : stl.base, S = Object.assign({}, BRAIN.styleLean[base], stl.slip), elo = o.elo;
    let tried; const out = (l, why, slip, band, loss) => ({ move: l.m, score: l.cp, slip: slip ? 1 : undefined, tried, why, band, loss: loss !== undefined ? loss : L[0].cp - l.cp });   // tried: the error roll hit but no plausible mistake was there (the self-checks count the error chance by it); band = the error band drawn, loss = cp below the bot's top line
    const luft = m => { const p = pos.b[m & 63]; return Math.abs(p) === P && (m & 7) >= 6 && ((m & 63) >> 3) === (p > 0 ? 6 : 1) && !pos.b[(m >> 6) & 63]; };   // a g or h pawn push from its start square
    let legal = pos.legal(); if (S.backrank > 0) { const k = legal.filter(m => !luft(m)); if (k.length) legal = k; }
    if (S.copy > 0 && (S.copy > 1 || rnd() < PERSONA.copy)) { const t = pos.stack[pos.stack.length - 1], u = stl.last || (t && t.m !== undefined ? pos.uci(t.m) : null), m = u && pos.fromUci(u.replace(/\d/g, d => 9 - d), legal); if (m) return { move: m, score: 0, why: 'copy' }; }   // the mirror square of the opponent's last move
    let L = lines; if (S.backrank > 0) { const keep = L.filter(l => !luft(l.m)); if (keep.length) L = keep; }
    if (stl.avoid && stl.avoid.length) { const A = new Set(stl.avoid), lk = legal.filter(m => !A.has(pos.uci(m))), kl = L.filter(l => !A.has(pos.uci(l.m))); if (lk.length && kl.length) { legal = lk; L = kl; } }   // openMove: a trap it does not fall for, a book it has left (kept when nothing else is left)
    if (stl.rep && stl.rep.u && stl.rep.u.length) L = repLines(pos, L, stl.rep, rnd);   // the game knows the history, the FEN does not: a repeating move scored as the draw it is (BRAIN.draw.rep)
    if (BRAIN.draw.rep.again && !(stl.off && stl.off.again) && L[0].cp >= BRAIN.draw.rep.betterCp && L[0].cp < MATE - 1000) { const ag = stl.again || (pos.stack.length ? againOf(pos) : null); if (ag && ag.length) L = repLines(pos, L, { u: ag, take: 1 }, rnd); }   // better: a move back into a position seen before scores as the draw it offers (p4fix 1.5: built-in rounds, the winning side let the loser repeat)
    if (elo >= PERSONA.noHandicap) return out(L[0], 'best');
    const tt = tipOn(L, stl, elo, pos); if (tt !== null) { const tl = tipPick(pos, stl.again || (pos.stack.length ? againOf(pos) : null), o.scores ? L.concat(o.scores.filter(y => !L.some(l => l.m === y[0])).map(y => ({ m: y[0], cp: y[1] }))) : L, legal, tt); if (tl) return out(tl, 'tip'); }   // past its tipping point (BRAIN.tip): it finishes the win
    const T = traitsOf(stl), eq = eqShift(pos, stl, L[0].cp, rnd), eloM = motifElo(elo, stl, T) + eq; L = motifFilter(pos, L, eloM, rnd, T, elo);
    const ec = (o.eng && BRAIN.eng[o.eng]) || {}, gk = (press, e) => (k, e2) => errGate(pos, elo, o.style, legal, { kind: k, e: e2 === undefined ? e : e2, eng: o.eng, press });   // e2: an entry's own rating (P2 endgame)   // a BRAIN.won kind's gate at this part's pressure and rating
    if (L[0].cp > MATE - 1000) { const press = pressNeed(T, ec, stl) ? pressOf(pos, legal, stl) : 0, e = T || eq ? traitE(elo, (T ? traitD(pos, legal, T, { left: stl.left, cp: L[0].cp, press, forced: stl.forced }) + (+T.tact || 0) + (+T.t_mate || 0) : 0) + eq) : elo, r = mateMiss(pos, L, o.scores || L.map(l => [l.m, l.cp]), legal, gk(press, e), rnd, e); if (r) return out(r[0], r[1], 1, r[2], r[3]); }
    if (Math.abs(L[0].cp) > MATE - 1000) return out(L[0], 'best');
    const lv = brainLv(elo); if (lv.hang > (S.hang || 0)) S.hang = lv.hang; const aw = aimW(pos, stl, elo);   // aw: the aimless weight (BRAIN.human.aim), null = off
    const tm = stl.skill && stl.skill.tact !== undefined ? Math.max(0, Math.min(BRAIN.labs.max, +stl.skill.tact)) : 1;   // the tactics ratio also scales how often a free piece goes unseen
    const sf = T && T.tact ? brainLv(eloM).seeFree : tm === 1 ? lv.seeFree : 1 - (1 - lv.seeFree) * tm;   // a tact trait: the seeFree curve at its rating
    if ((T && T.tact ? sf : lv.seeFree) < 1 && L.length > 1 && freeCap(pos, L[0].m) && rnd() >= sf) { const to = (L[0].m >> 6) & 63, keep = L.filter(l => !(((l.m >> 6) & 63) === to && freeCap(pos, l.m))); if (keep.length) L = keep; }   // did not see it: every free capture of that piece
    const sk = stl.skill, slipOpen = !T && !!(stl.phase && stl.phase.op > 0) || !!(sk && sk.open > 1), tactic = !!(sk && sk.tact !== undefined && (L.length > 1 && L[0].cp - L[1].cp >= BRAIN.labs.tactGap || freeCap(pos, L[0].m))), forced = !!(sk && sk.forced !== undefined && forcedOf(pos, stl) >= BRAIN.labs.forcedPlies), threat = !!(sk && sk.def !== undefined && hangingOwn(pos));
    const miss = Math.min(1, T && T.def ? 1 - brainLv(traitE(elo, T.def)).guard : (1 - lv.guard) * (sk && sk.def !== undefined ? Math.max(0, Math.min(BRAIN.labs.max, +sk.def)) : 1));   // miss = chance a piece-dropping slip is not caught
    const press = pressNeed(T, ec, stl) ? pressOf(pos, legal, stl) : 0, e = T || eq ? traitE(elo, (T ? traitD(pos, legal, T, { left: stl.left, cp: L[0].cp, press, forced: stl.forced }) : 0) + eq) : elo, [gate0, gw] = errGateW(pos, elo, o.style, legal, { tactic, forced, threat, e, cp: L[0].cp, eng: o.eng, press }), gate = egConv(pos, L[0].cp, gate0, e, stl);   // the error chance and band weights (errGateW); e = this part's rating (traits)
    const seen = () => BRAIN.err.keepSeen && (freeCap(pos, L[0].m) || tactOf(pos, L).length > 0);   // a tactic or free capture the bot saw is played, never thrown away by an error
    const EO = BRAIN.err.only, only = onlyOf(lines);   // an only-move position (BRAIN.err.only)
    const eo = {};   // P2: eo.drop = the wrong-plan moves of an ending the bot knows (left out of the pick)
    if (legal.length > 1) { const gone = new Set(lines.filter(l => !L.includes(l)).map(l => l.m)), wk = wonPick(pos, L, (o.scores || lines.map(l => [l.m, l.cp])).filter(y => !gone.has(y[0])), legal, gk(press, e), rnd, stl, elo, eo); if (wk) return out(wk[0], wk[1], 1, wk[2], wk[3]); }   // BRAIN.won: stalemate, race, miscount, hope
    if (legal.length > 1 && (!inOpening(pos, T ? traitE(elo, T.op || 0) : elo) || slipOpen) && !(stl.complex > 0 && complexity(pos, legal) < stl.complex) && rnd() < gate && !(seen() && (!only || rnd() < lerp(EO.keep, elo)))) {
      tried = 1; const EB = BRAIN.err.bands, gone = new Set(lines.filter(l => !L.includes(l)).map(l => l.m)), sc = (o.scores || lines.map(l => [l.m, l.cp])).filter(y => legal.includes(y[0]) && !gone.has(y[0])), top = sc.length ? Math.max(...sc.map(y => y[1])) : L[0].cp;   // trusted scores: the engine's, minus what the bot did not see; losses from their own best
      const keep = y => S.hang > 0 || rnd() < miss || !looseAfter(pos, y[0]), until = o.until || Date.now() + capMs(elo) * BRAIN.cap.slip, stop = until + BRAIN.cap.fall, w = gw; let x = rnd() * (w[0] + w[1] + w[2]), b = 0; while (b < 2 && (x -= w[b]) >= 0) b++; if (!b && only && elo >= EO.misFrom) b = 1;   // stop: one hard end for every band's humanMiss; >= : a band of weight 0 is never drawn; only-move position: no move is 50-100 worse, so an ina draw misses the only move (mis) from misFrom up
      for (; b >= 0; b--) {   // the drawn band, else the next milder one (blu -> mis -> ina), else the normal pick
        const nm = ['ina', 'mis', 'blu'][b], lo = EB[nm][0], hi = EB[nm][1];
        if (!b) { const c = sc.filter(y => top - y[1] >= lo && top - y[1] < hi).filter(keep); if (!c.length) break; const h = Math.max(...c.map(y => y[1])), hw = humanW(pos, c.map(y => y[0]), stl, elo, 'ina'), cw = c.map((y, i) => Math.exp((y[1] - h) / BRAIN.T) * hw[i] * (aw ? aw(y[0]) : 1)); let r = rnd() * cw.reduce((a, v) => a + v, 0), j = 0; while (j < c.length - 1 && (r -= cw[j]) > 0) j++; tried = undefined; return out({ m: c[j][0], cp: c[j][1] }, 'ina', 0, 'ina', top - c[j][1]); }   // a good move, not the best
        const hg = !!(stl.slip && (stl.slip.hang > 0 || stl.slip.geo > 0)), own = !hg && sc.some(y => top - y[1] >= lo && top - y[1] <= hi), worst = sc.length ? top - Math.min(...sc.map(y => y[1])) : 0, fits = y => { const t = sc.find(z => z[0] === y[0]); if (!t) return hg || worst <= hi; return (hg ? t[1] < top && top - t[1] <= HUMAN.lossHit : top - t[1] >= lo && top - t[1] <= hi); }, st = Object.assign({}, typeof o.style === 'string' ? { base: o.style } : o.style, { lossMin: lo, lossMax: hi });   // the lines hold such a move: their scores; else (only some moves scored, or a hang / geo style, whose moves are seldom in the top lines) humanMiss's depth-2 search; fits: a move the trusted scores rate outside the band is never played as it (hang / geo: humanMiss's own wider rule, a fork may cost nothing yet); a move missing from the lines ranks below the worst line, so it fits only when that line is still inside the band
        const pool = (humanMiss(pos, gone.size ? legal.filter(m => !gone.has(m)) : legal, st, true, until, own || sc.length >= legal.length ? sc : null, rnd, stop) || []).filter(fits).filter(keep).filter(y => !y[3] || !motifCaught(pos, y[0], y[3], eloM, S, rnd, y[4] >= BRAIN.motifCfg.quietGap ? y[4] : undefined, T, elo));
        const af = pool.length && aw ? pool.map(y => aw(y[0])) : null; if (af && af.every(v => v < 1) && rnd() >= af[0]) continue;   // aimless: a pool of aimless moves only is kept with that chance, else the next milder band; a mixed pool weighs them down (after slipShape)
        if (pool.length) { slipShape(pos, pool, nm, elo, T); if (af) pool.forEach((y, i) => { y[1] *= af[i]; }); let r = rnd() * pool.reduce((a, c) => a + c[1], 0), i = 0; while (i < pool.length - 1 && (r -= pool[i][1]) > 0) i++; const t = sc.find(y => y[0] === pool[i][0]); tried = undefined; return out({ m: pool[i][0], cp: t ? t[1] : top - pool[i][4] }, 'slip', 1, nm, t ? top - t[1] : pool[i][4]); }
      }
    }
    const ew = stl.eq && +stl.eq.trade > 0 && eqX(stl, L[0].cp) >= 0 ? eqWin(pos, stl.eq) * (o.eng === 'builtin' ? BRAIN.trait.eq.tradeB : 1) : 0; if (ew) S.trade = Math.max(S.trade || 0, Math.min(3, +stl.eq.trade) * ew);   // "Plays to the score" trade lean: the plain trade lean, in its window, only at or above its aim (trading down while behind it threw games away), x tradeB on the built-in engine (its shallow scores overshot)
    if (stl.oppLow && elo < PERSONA.noHandicap && rnd() < lerp(BRAIN.clock.opp.keep, elo)) S.notrade = Math.max(S.notrade || 0, BRAIN.clock.opp.lvl);   // the player is short of time (BRAIN.clock.opp): keep pieces on, as humans do
    const PL = BRAIN.plan, off = stl.off || {}, kn = !!(PL && PL.knobs && !off.knobs) && (S.geo > 0 || S.backrank > 0 || S.greed > 0), pg = stl.game && stl.game.plan, ch = !!(PL && PL.chars && stl.char), pl = PL && (PL.on || ch) && !off.plan && pg && pg.aim && pg.n > 0 ? pg : null, pb = pl ? Math.max(0, Math.min(PL.cost, lerp(ch ? PL.ccp[PL.types[stl.char] || 'plain'] || [[0, 0]] : PL.cp, elo))) : 0;   // P3: the plan's bonus (0 = none; a character's own row, plan.chars), the dead-knob leans
    const sh = shapeOf(stl, pos.side), lvl = Math.max(0, ...LEANS.map(k => S[k] || 0), kn ? S.geo || 0 : 0, kn ? S.backrank || 0 : 0, sh ? sh.lvl : 0, stl.pref ? 1 : 0), top = L[0].cp, tol = ec.pick === 0 ? 0 : lv.tol, win = lvl > 0 ? Math.max(tol, PERSONA.engTolRow ? Math.min(PERSONA.engTol, lerp(PERSONA.engTolRow, elo)) : PERSONA.engTol) : tol, cap = BRAIN.biasCap * Math.max(1, lvl);
    const kx = kn ? { gb: S.geo > 0 && !pos.inCheck() ? geoPass(pos) : 0 } : null, reach = kn && S.greed > 0 ? Math.min(3, S.greed) / 3 * PL.cost : 0, grab = m => !((m >> 15) & 2) && (Math.abs(pos.b[(m >> 6) & 63]) === P || ((m >> 15) & 1) === 1);   // greed's reach: a pawn capture a little below the window
    const serve = new Set(pb > 0 ? L.filter(l => planServes(pos, l.m, pl)).map(l => l.m) : []), inWin = l => top - l.cp <= win || (serve.has(l.m) && top - l.cp <= pb) || (reach > 0 && top - l.cp <= win + reach && grab(l.m));
    const c = L.filter((l, i) => !i || (inWin(l) && !(eo.drop && eo.drop.has(l.m)))).map(l => [l, l.cp + (lvl > 0 ? Math.max(-cap, Math.min(cap, personaBias(pos, l.m, S, false, sh, stl.pref, kx))) : 0) + (serve.has(l.m) ? pb : 0)]);
    if (c.length < 2) return out(L[0], 'best');
    const hi = Math.max(...c.map(x => x[1])), pT = BRAIN.pickT && !off.pickt ? lerp(BRAIN.pickT, elo) : BRAIN.T, lt = BRAIN.leanT && !off.leant, e0 = c.map(x => lt ? (x[0].cp - top) / pT + (x[1] - x[0].cp) / BRAIN.T : (x[1] - hi) / pT), em = Math.max(...e0), w0 = e0.map(v => Math.exp(v - em)), pr = humanW(pos, c.map(x => x[0].m), stl, elo, 'pick'), w1 = pr ? humanNeutral(w0, c.map(x => top - x[0].cp), pr) : w0, w = aw ? w1.map((v, i) => v * aw(c[i][0].m)) : w1; let x = rnd() * w.reduce((a, b) => a + b, 0), j = 0; while (j < w.length - 1 && (x -= w[j]) > 0) j++; return out(c[j][0], j ? (serve.has(c[j][0].m) ? 'plan' : 'pick') : 'best');
  }
  /* the built-in engine as a bot: its top lines (analyzeMulti, depth capped by BRAIN.lv, at most 5) through Chess.brain; at the no-handicap rating the full search */
  /* biTop(elo, style) -> [depth cap, capMs factor] of the built-in top search (BRAIN.eng.builtin.top; null or style.off.bitop = [5, 1], the search of before) */
  const biTop = (elo, style) => { const t = BRAIN.eng.builtin.top; return !t || (style && typeof style === 'object' && style.off && style.off.bitop) ? [5, 1] : [Math.floor(lerp(t.depth, elo) + 1e-9), lerp(t.ms, elo)]; };
  function think(pos, elo, ms, style) { return withMop(style, () => think0(pos, elo, ms, style)); }
  function think0(pos, elo, ms, style) {
    const legal = pos.legal(); if (!legal.length) return null; const plain = !!(style && style.off && style.off.search);   // plain: no transposition table (BRAIN.search)
    if (legal.length === 1) {   // a forced move still gets its real score (the resign hold and draw offers read it; it was 0): the same depth and time as the bot's lines (full strength: level depth in ms), depth 1 if time runs out first
      const full = elo >= PERSONA.noHandicap, bt = biTop(elo, style), a = analyzeMulti(pos, full ? level(elo).d : Math.min(brainLv(elo).depth || 5, bt[0]), full ? ms : Math.min(ms || Infinity, capMs(elo) * bt[1]) * (1 - BRAIN.cap.slip), 1, plain).lines;
      if (a.length) return { move: legal[0], score: a[0][1] }; aborted = false; deadline = Date.now() + 60000; return { move: legal[0], score: rootScores(pos, legal, 1)[0][1] };
    }
    if (elo < PERSONA.noHandicap) {
      const bt = biTop(elo, style), cap = Math.min(ms || Infinity, capMs(elo) * bt[1]), until = Date.now() + cap, d0 = Math.min(brainLv(elo).depth || 5, bt[0]) + traitDepth(pos, legal, style), am = analyzeMulti(pos, d0, cap * (1 - BRAIN.cap.slip), 999, plain); let ls = am.lines;
      if (!ls.length) { aborted = false; deadline = Date.now() + 60000; ls = rootScores(pos, legal, 1).sort((a, c) => c[1] - a[1]); }   // ms ran out inside depth 1: finish depth 1 anyway
      const xd = am.depth >= d0 ? eqDeep(pos, style, ls[0][1]) : 0, left = until - Date.now() - cap * BRAIN.cap.slip * (1 - BRAIN.trait.eq.deep.take); if (xd && left > 0) { const b = analyzeMulti(pos, d0 + xd, left, 999, plain); if (b.depth > d0) ls = b.lines; }   // eq behind its aim: deeper, inside the cap (take = the part of the slip share it may use)
      return brain(pos, ls.slice(0, BRAIN.K).map(x => ({ m: x[0], cp: x[1] })), { elo, style, until, scores: ls, eng: 'builtin' });   // every move's score goes to the slip search, so it needs no search of its own
    }
    const cfg = level(elo); nodes = 0; killers.length = 0; aborted = false;
    deadline = Date.now() + ms; let best = null, bs = 0, ordered = order(pos, legal, 0); ttStart(!plain);
    try { for (let d = 1; d <= cfg.d; d++) {
      let cur = null, cs = -INF, alpha = -INF;
      for (const m of ordered) { pos.make(m); const s = -nega(pos, d - 1, -INF, -alpha, 1); pos.unmake(); if (aborted) break; if (s > cs) { cs = s; cur = m; } if (s > alpha) alpha = s; }
      if (aborted) break; best = cur; bs = cs; ordered = order(pos, ordered, 0, best); if (Math.abs(bs) > MATE - 50) break;
    } } finally { top = ttOn = false; }
    return { move: best || legal[0], score: bs };
  }
  /* fast analysis: iterative deepening for the best move, then score the move that was actually played at the same depth */
  const resetSearch = ms => { nodes = 0; killers.length = 0; hist[0].fill(0); hist[1].fill(0); aborted = false; deadline = Date.now() + (ms || 60000); };
  function analyzeMove(pos, played, maxDepth, ms) {
    const legal = pos.legal(); if (!legal.length) return { best: null, bs: 0, played: 0, depth: 0 }; resetSearch(ms);
    let best = legal[0], bs = 0, reached = 0, ordered = order(pos, legal, 0);
    if (legal.length === 1) { reached = 1; }
    else for (let d = 1; d <= maxDepth; d++) {
      let cur = null, cs = -INF, alpha = -INF;
      for (const m of ordered) { pos.make(m); const s = -nega(pos, d - 1, -INF, -alpha, 1); pos.unmake(); if (aborted) break; if (s > cs) { cs = s; cur = m; } if (s > alpha) alpha = s; }
      if (aborted) break; best = cur; bs = cs; reached = d; ordered = order(pos, ordered, 0, best); if (Math.abs(bs) > MATE - 50 && d >= 2) break;
    }
    let ps = bs; if (played != null && played !== best) { aborted = false; deadline = Date.now() + (ms || 60000); pos.make(played); ps = -nega(pos, Math.max(0, reached - 1), -INF, INF, 1); pos.unmake(); if (aborted) ps = null; }
    return { best, bs, played: ps, depth: reached };
  }
  /* the top n lines of a position (every legal move scored at each depth until time runs out) */
  function analyzeMulti(pos, maxDepth, ms, n, plain) {   // plain: no transposition table (style.off.search; BRAIN.search.tt 0 the same for everyone)
    const legal = pos.legal(); if (!legal.length) return { depth: 0, lines: [] }; resetSearch(ms); let ordered = order(pos, legal, 0), res = null, reached = 0;
    ttStart(!plain); try {
      for (let d = 1; d <= maxDepth; d++) {
        const sc = []; let ab = false; for (const m of ordered) { pos.make(m); const s = -nega(pos, d - 1, -INF, INF, 1); pos.unmake(); if (aborted) { ab = true; break; } sc.push([m, s]); }
        if (ab) break; sc.sort((a, c) => c[1] - a[1]); res = sc; reached = d; ordered = sc.map(x => x[0]); if (Math.abs(sc[0][1]) > MATE - 50 && d >= 3) break;
      }
    } finally { top = ttOn = false; }
    return { depth: reached, lines: (res || []).slice(0, n || 3), nodes };
  }
  /* a short best-play line from a position */
  function pvLine(pos, len, depth, ms) { const out = [], made = []; try { for (let i = 0; i < len; i++) { const r = analyzeMove(pos, null, depth, ms); if (!r.best) break; out.push(pos.uci(r.best)); pos.make(r.best); made.push(1); } } finally { while (made.pop()) pos.unmake(); } return out; }
  /* study helpers: score every legal move (mover's view, centipawns), UCI and SAN parsing */
  function analyze(pos, depth, ms) { const legal = pos.legal(); nodes = 0; killers.length = 0; aborted = false; deadline = Date.now() + (ms || 60000); if (!legal.length) return []; const sc = rootScores(pos, legal, depth); return sc ? sc.sort((a, b) => b[1] - a[1]) : null; }
  Pos.prototype.uci = function (m) { const pr = (m >> 12) & 7; return sqName(m & 63) + sqName((m >> 6) & 63) + (pr ? 'nbrq'[pr - 2] : ''); };
  Pos.prototype.fromUci = function (s, legal) { return (legal || this.legal()).find(m => this.uci(m) === s) || null; };
  const cleanSan = s => String(s).replace(/[+#!?]/g, '').replace(/0/g, 'O');
  Pos.prototype.fromSan = function (s, legal) { legal = legal || this.legal(); const want = cleanSan(s); return legal.find(m => cleanSan(this.san(m, legal)) === want) || null; };
  const sqIndex = n => (8 - +n[1]) * 8 + FILES.indexOf(n[0]);
  /* squares a piece attacks (including squares holding any piece) */
  function pieceAttacks(pos, sq) {
    const b = pos.b, p = b[sq], t = Math.abs(p), out = [];
    if (t === P) { const r = (sq >> 3) + (p > 0 ? -1 : 1), c = sq & 7; if (r >= 0 && r < 8) { if (c > 0) out.push(r * 8 + c - 1); if (c < 7) out.push(r * 8 + c + 1); } }
    else if (t === N) return KN[sq]; else if (t === K) return KG[sq];
    else for (let d = t === B ? 4 : 0; d < (t === R ? 4 : 8); d++) for (const x of RAY[sq][d]) { out.push(x); if (b[x]) break; }
    return out;
  }
  /* what is the idea of this move? (used to label puzzles) */
  function themes(pos, m) {
    const tags = [], b = pos.b, side = pos.side, f = m & 63, t = (m >> 6) & 63, pr = (m >> 12) & 7, fl = m >> 15, mover = Math.abs(b[f]), cap = Math.abs(b[t]) || (fl & 1 ? P : 0), enemy = -side;
    let nonPawn = 0; for (let i = 0; i < 64; i++) { const a = Math.abs(b[i]); if (a > P && a < K) nonPawn++; }
    pos.make(m);
    try {
      const chk = pos.inCheck(), mate = chk && pos.legal().length === 0, ek = pos.ksq[enemy > 0 ? 0 : 1], pt = Math.abs(b[t]);
      if (mate) {
        tags.push('Mate'); const br = enemy > 0 ? 7 : 0;
        if ((ek >> 3) === br && (t >> 3) === br && (pt === R || pt === Q)) tags.push('Back-rank mate');
        if (pt === N && KG[ek].every(x => b[x] * enemy > 0)) tags.push('Smothered mate');
      } else if (chk) tags.push('Check');
      if (!mate && pt !== P) {
        const tg = pieceAttacks(pos, t).filter(x => b[x] * enemy > 0 && (Math.abs(b[x]) === K || VAL[Math.abs(b[x])] > VAL[pt] || !pos.attacked(x, enemy)));
        if (tg.length >= 2) tags.push('Fork');
        if (pt === B || pt === R || pt === Q) for (let d = pt === B ? 4 : 0; d < (pt === R ? 4 : 8); d++) {
          const ray = RAY[t][d]; let x = -1, y = -1; for (const s of ray) { if (b[s]) { if (x < 0) x = s; else { y = s; break; } } }
          if (x >= 0 && y >= 0 && b[x] * enemy > 0 && b[y] * enemy > 0) { const vx = Math.abs(b[x]) === K ? 99 : VAL[Math.abs(b[x])], vy = Math.abs(b[y]) === K ? 99 : VAL[Math.abs(b[y])]; if (vy > vx) tags.push('Pin'); else if (vx > vy) tags.push('Skewer'); }
        }
      }
      for (let d = 0; d < 8; d++) { // discovered attack: a friendly slider behind the moved piece now sees an enemy piece
        let a = -1, e = -1; for (const s of RAY[f][d]) { if (b[s]) { a = s; break; } } for (const s of RAY[f][d ^ 1]) { if (b[s]) { e = s; break; } }
        if (a >= 0 && e >= 0 && a !== t && e !== t && b[a] * side > 0 && b[e] * enemy > 0) { const at = Math.abs(b[a]); if (at === Q || (d < 4 ? at === R : at === B)) { tags.push(Math.abs(b[e]) === K ? 'Discovered attack' : 'Discovered attack'); break; } }
      }
      if (cap >= 3 && !mate && !pos.attacked(t, enemy)) tags.push('Hanging piece');
      if (pr) tags.push('Promotion');
      if (VAL[mover] - VAL[cap] >= 200 && pos.attacked(t, enemy)) tags.push('Sacrifice');
      if (nonPawn <= 4) tags.push('Endgame');
    } finally { pos.unmake(); }
    return [...new Set(tags)];
  }
  /* ---------- puzzles: turn a position into a solvable line (one or several moves) ---------- */
  const material = (pos, side) => { let s = 0; for (let i = 0; i < 64; i++) { const p = pos.b[i]; if (p) s += (p * side > 0 ? 1 : -1) * VAL[Math.abs(p)]; } return s; };
  /* follows best play from the first move: mates run until mate, material wins run until the gain is safely banked (up to maxK of your moves) */
  function buildLine(pos, first, mate, n, maxK) {
    const side = pos.side, v = [], made = [], base = material(pos, side); let k = 0, ok = false;
    const push = m => { v.push(pos.uci(m)); pos.make(m); made.push(m); };
    try {
      push(first); k = 1;
      if (mate) {
        ok = true;
        while (k < n) {
          if (!pos.legal().length) { ok = false; break; }
          const ar = analyze(pos, 2 * (n - k), 5000); if (!ar || !ar.length) { ok = false; break; } push(ar[0][0]);
          const ap = analyze(pos, Math.max(2, 2 * (n - k) - 1), 5000); if (!ap || !ap.length || ap[0][1] <= MATE - 60) { ok = false; break; } push(ap[0][0]); k++;
        }
        if (ok && !(pos.inCheck() && pos.legal().length === 0)) ok = false;
      } else {
        for (;;) {
          const bal = material(pos, side) - base; if (!pos.legal().length) break;
          const ar = analyze(pos, 3, 3000); if (!ar || !ar.length) break;
          pos.make(ar[0][0]); const bal2 = material(pos, side) - base; pos.unmake();
          if (bal >= 200 && bal2 >= 150) { ok = true; break; }
          if (k >= maxK) break; push(ar[0][0]);
          const ap = analyze(pos, 3, 3000); if (!ap || !ap.length || ap[0][1] < 150) break; push(ap[0][0]); k++;
        }
      }
      return ok ? { v: v.slice(), k } : null;
    } finally { while (made.length) { pos.unmake(); made.pop(); } }
  }
  /* o.force: accept any position (for puzzles you create yourself); o.maxK: longest solution, in your moves */
  function puzzleFrom(pos, o) {
    o = o || {}; const legal = pos.legal(); if (legal.length < (o.force ? 1 : 2)) return null;
    const a3 = analyze(pos, 3, 5000); if (!a3 || !a3.length) return null;
    if (!o.force && a3.length < 2) return null;
    const best = a3[0][1], second = a3.length > 1 ? a3[1][1] : -INF, mate3 = best > MATE - 60;
    if (!o.force && !((best >= 280 || mate3) && (second <= best - 220 || (mate3 && second < MATE - 60)))) return null;
    const a4 = analyze(pos, 4, 9000); if (!a4 || !a4.length) return null; const b4 = a4[0], mate = b4[1] > MATE - 60;
    if (!o.force && !(b4[0] === a3[0][0] && (mate ? true : b4[1] >= 250) && a4[1][1] <= b4[1] - 200)) return null;
    const acc = a4.filter(x => x[1] >= b4[1] - 40 && (!mate || x[1] > MATE - 60)).map(x => pos.uci(x[0])), n = mate ? Math.ceil((MATE - b4[1] + 1) / 2) : 0;
    let line = buildLine(pos, b4[0], mate, n, o.maxK || 4);
    if (!line) { if (!o.force) return null; line = { v: [pos.uci(b4[0])], k: 1 }; }
    const ok = a => a && a.length && acc.includes(pos.uci(a[0][0])) && (mate ? a[0][1] > MATE - 60 : a[0][1] >= 200), a2 = analyze(pos, 2, 3000);
    /* difficulty follows how much you must calculate: one move seen at a glance = easy, two moves or a deeper idea = medium, three or more moves = hard */
    const lvl = (line.k >= 3 || n >= 3) ? 'hard' : (line.k === 2 || !ok(a2)) ? 'medium' : 'easy';
    return { f: pos.fen(), s: acc, v: line.v, k: line.k, l: lvl, t: mate ? 'Mate in ' + n : 'Win material', g: themes(pos, b4[0]), x: pos.san(b4[0], legal) };
  }
  /* page side: a bot move (think, or brain on another engine's lines) in a worker of this file, so the page never freezes; no Worker (node, a failed worker, a style that cannot be sent) = the same call here.
     -> Promise of the same result as think / brain (move = this position's move number; the same FEN gives the same numbers in the worker). style.last is filled from pos (the worker sees only the FEN). */
  let ow = null, oid = 0; const opend = {};
  function offAsk(msg, here) {
    return new Promise(res => {
      try { if (typeof Worker !== 'function' || typeof importScripts === 'function') return res(here());
        if (!ow) { ow = new Worker('/web/js/chess-engine.js'); ow.onmessage = e => { const f = opend[e.data.id]; if (f) { delete opend[e.data.id]; f(e.data); } }; ow.onerror = () => { const p = Object.assign({}, opend); ow = null; for (const k in p) { delete opend[k]; p[k](null); } }; }
        const id = ++oid; opend[id] = r => res(r && !r.error ? r : here()); ow.postMessage(Object.assign({ id }, msg));
      } catch (e) { res(here()); }
    });
  }
  const lastOf = (pos, style) => {   // the worker rebuilds the position from its FEN: the opponent's last move and the pressure (it needs the move history) go along in the style
    const t = pos.stack[pos.stack.length - 1], u = t && t.m !== undefined ? pos.uci(t.m) : undefined, add = {}; if (u && !(style && style.last)) add.last = u; if (pos.stack.length > 1 && !(style && typeof style.press === 'number')) add.press = pressure(pos);
    return !Object.keys(add).length ? style : typeof style === 'string' ? Object.assign({ base: style }, add) : Object.assign({}, style, add);
  };
  const thinkOff = (pos, elo, ms, style) => offAsk({ fen: pos.fen(), elo, ms, style: lastOf(pos, style) }, () => think(pos, elo, ms, style));
  const brainOff = (pos, lines, o) => offAsk({ cmd: 'brain', fen: pos.fen(), lines: lines.map(l => [pos.uci(l.m), l.cp]), elo: o.elo, style: lastOf(pos, o.style), eng: o.eng, until: o.until, scores: o.scores && o.scores.map(x => [pos.uci(x[0]), x[1]]) }, () => brain(pos, lines, o));
  root.Chess = { personaBias, Pos, think, capMs, biTop, forcedRun, RATING, rating, looseAfter, thinkOff, brainOff, trick, book, typeMove, typeStyle, TRAPS, trapsAt, trapIndex, trapFall, trapSpring, openBook, openGame, openMove, phaseOf, situation, PERSONA, analyze, analyzeMove, analyzeMulti, ttBits: () => TB, pvLine, evaluate, themes, puzzleFrom, material, level, humanMiss, slipRate, errGate, errGateW, errPhase, errStand, errAt, lerp, brainLv, traitD, traitE, traitDepth, pressAt, pressSum, pressure, pressBin, pressMul, secBin, clockMul, eqShift, eqWin, eqDeep, TRAIT_IN, traitParts, brain, enginePick: brain, BRAIN, motifKinds, givenUp, raceKind, threatAfter, slipCause, moveKind, humanKind, humanW, humanNeutral, tiltLean, distract, defends, phantoms, slipShape, CAUSES, KINDS, features, histOf, lastThreatOf, p5Chance, p5Hit, baits, baitTrap, newTraps, newTrapped, forcedOf, trapped, actionOf, aimless, tipOf, tipOn, tipPick, canMate, withMop, egType, egWrong, egChance, planAim, planServes, wingOf, thinBack, complexity, HUMAN, sqName, sqIndex, START, FILES, MATE };
  if (typeof importScripts === 'function') self.onmessage = e => {
    const d = e.data, pos = new Pos().setFen(d.fen);
    if (d.cmd === 'ana') { const p = d.played ? pos.fromUci(d.played) : null, r = analyzeMove(pos, p, d.depth || 4, d.ms || 3000); self.postMessage({ id: d.id, best: r.best == null ? null : pos.uci(r.best), bs: r.bs, played: r.played, depth: r.depth }); return; }
    if (d.cmd === 'multi') { const r = analyzeMulti(pos, d.depth || 5, d.ms || 4000, d.n || 3); self.postMessage({ id: d.id, depth: r.depth, lines: r.lines.map(x => [pos.uci(x[0]), x[1]]) }); return; }
    if (d.cmd === 'pv') { self.postMessage({ id: d.id, pv: pvLine(pos, d.len || 6, d.depth || 3, d.ms || 800) }); return; }
    if (d.cmd === 'puzzle') { const r = puzzleFrom(pos, { force: !!d.force, maxK: d.maxK || 4 }); self.postMessage({ id: d.id, puzzle: r }); return; }
    if (d.cmd === 'eval') { const a = analyze(pos, d.depth || 3, d.ms || 4000) || []; self.postMessage({ id: d.id, best: a.length ? a[0][0] : null, score: a.length ? a[0][1] : 0, list: a.slice(0, 4).map(x => [x[0], x[1]]), scores: a.map(x => [x[0], x[1]]) }); return; }
    if (d.cmd === 'brain') { const L = d.lines.map(([u, cp]) => ({ m: pos.fromUci(u), cp })).filter(l => l.m != null), r = brain(pos, L, { elo: d.elo, style: d.style, eng: d.eng, until: d.until, scores: d.scores && d.scores.map(([u, cp]) => [pos.fromUci(u), cp]).filter(x => x[0] != null && x[0] !== false) }); self.postMessage(r ? Object.assign({ id: d.id }, r) : { id: d.id, error: 1 }); return; }
    const r = think(pos, d.elo, d.ms, d.style); self.postMessage({ id: d.id, move: r ? r.move : null, score: r ? r.score : 0, loss: r ? r.loss : undefined });   // loss: the brain's, for BotMove.waitFor (BRAIN.clock.fit.loss) on the FEN-only route
  };
})(typeof self !== 'undefined' ? self : this);
