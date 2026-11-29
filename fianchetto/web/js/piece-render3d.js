'use strict';
// 3D piece render: shades our generated pieces (PieceMaker geometry) per pixel like a studio render, no WebGL, no mesh.
// Lathe bodies get their true round normal from the profile: radius r(y) and slope dr/dy of the outline edge at that row,
// surface z = sqrt(r^2 - x^2). Flat parts (knight head, king cross) get a pillowed height field from the distance to their edge.
// Marks (eye, nostril, slits, mane line) are dents. Then studio light: key, fill, rim, specular, clearcoat, a horizon in the
// reflections, ambient occlusion from the depth buffer. Same math in Node and the browser; same P + material = same pixels.
(() => {
const PM = typeof module !== 'undefined' ? require('./piece-maker-core.js') : window.PieceMaker;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, sst = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const nrm = (x, y, z) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
const LK = nrm(-0.55, 0.62, 0.56), LF = nrm(0.8, 0.05, 0.6), HK = nrm(LK[0], LK[1], LK[2] + 1);   // key light up-left, fill right; y up, z toward the viewer
const lin = h => PM.hex(h).map(v => (v / 255) ** 2.2), GAM = new Uint8Array(4097);
for (let i = 0; i <= 4096; i++) GAM[i] = Math.round(255 * (i / 4096) ** (1 / 2.2));
const toS = v => GAM[v <= 0 ? 0 : v >= 1 ? 4096 : (v * 4096) | 0];

// ---- value noise (fixed seed): textures
const NS = 256, NT = new Float32Array(NS * NS);
{ let s = 12345; for (let i = 0; i < NT.length; i++) { s = (s * 1103515245 + 12345) >>> 0; NT[i] = (s >>> 8) / 16777216; } }
function noise(x, y) {
  const xf = Math.floor(x), yf = Math.floor(y), u = x - xf, v = y - yf, a = xf & 255, b = yf & 255, a1 = (a + 1) & 255, b1 = (b + 1) * NS & 65535, b0 = b * NS;
  const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v), t0 = NT[b0 + a] + (NT[b0 + a1] - NT[b0 + a]) * su;
  return t0 + (NT[b1 + a] + (NT[b1 + a1] - NT[b1 + a]) * su - t0) * sv;
}
const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1 + 17, y * 2.1 + 5) * 0.3 + noise(x * 4.3 + 31, y * 4.3 + 11) * 0.15;

// ---- materials: per side c = base colour, c2 = texture colour, spec/shin = key highlight, coat = clearcoat, env = reflection of the
// studio (a bright sky over a dark floor), rough = how soft that reflection is, metal = tinted reflections, rim = back light on the edge,
// alpha = see-through body (glass, ice), tex = procedural texture, ol = outline strength (soft dark line that holds the piece on light squares)
const MATERIALS = [
  { id: 'plastic', name: 'Glossy', w: { c: '#ece2cf', spec: 0.5, shin: 60, coat: 0.6, env: 0.35, rough: 0.12, rim: 0.3, ol: 0.42 },
    b: { c: '#3e3b38', spec: 0.45, shin: 60, coat: 0.6, env: 0.5, rough: 0.12, rim: 0.6, ol: 0.35 } },
  { id: 'satin', name: 'Satin', w: { c: '#ebe3d5', spec: 0.14, shin: 14, coat: 0, env: 0.12, rough: 0.6, rim: 0.25, ol: 0.42 },
    b: { c: '#48433f', spec: 0.16, shin: 14, coat: 0, env: 0.2, rough: 0.6, rim: 0.55, ol: 0.35 } },
  { id: 'wood', name: 'Wood', w: { c: '#e6c28c', c2: '#b8813f', tex: 'wood', spec: 0.3, shin: 36, coat: 0.35, env: 0.22, rough: 0.3, rim: 0.25, ol: 0.42 },
    b: { c: '#6a3624', c2: '#2c140c', tex: 'wood', spec: 0.32, shin: 36, coat: 0.4, env: 0.3, rough: 0.3, rim: 0.55, ol: 0.35 } },
  { id: 'marble', name: 'Marble', w: { c: '#efece7', c2: '#8c8a90', tex: 'marble', spec: 0.45, shin: 70, coat: 0.5, env: 0.3, rough: 0.15, rim: 0.25, ol: 0.42 },
    b: { c: '#2c2b30', c2: '#c9c8ce', tex: 'marble', spec: 0.45, shin: 70, coat: 0.5, env: 0.45, rough: 0.15, rim: 0.55, ol: 0.35 } },
  { id: 'metal', name: 'Metal', w: { c: '#c8ccd2', tex: 'brushed', metal: 1, spec: 0.7, shin: 40, coat: 0, env: 1, rough: 0.35, rim: 0.3, ol: 0.45 },
    b: { c: '#5a6068', tex: 'brushed', metal: 1, spec: 0.6, shin: 40, coat: 0, env: 1, rough: 0.35, rim: 0.6, ol: 0.35 } },
  { id: 'glass', name: 'Glass', w: { c: '#dceef6', alpha: 0.3, spec: 0.9, shin: 120, coat: 0.6, env: 0.6, rough: 0.06, rim: 0.3, ol: 0.4 },
    b: { c: '#2a2f36', alpha: 0.6, spec: 0.9, shin: 120, coat: 0.6, env: 0.6, rough: 0.06, rim: 0.55, ol: 0.3 } },
  { id: 'stone', name: 'Stone', w: { c: '#e4ded4', c2: '#a69c8e', tex: 'speck', spec: 0.06, shin: 8, coat: 0, env: 0.05, rough: 0.9, rim: 0.2, ol: 0.42 },
    b: { c: '#4b4743', c2: '#24211f', tex: 'speck', spec: 0.08, shin: 8, coat: 0, env: 0.08, rough: 0.9, rim: 0.5, ol: 0.35 } },
  { id: 'ice', name: 'Ice', w: { c: '#d3ecf8', c2: '#ffffff', tex: 'frost', alpha: 0.6, spec: 0.8, shin: 90, coat: 0.5, env: 0.5, rough: 0.1, rim: 0.4, ol: 0.38 },
    b: { c: '#3f6f93', c2: '#b8dcf0', tex: 'frost', alpha: 0.72, spec: 0.8, shin: 90, coat: 0.5, env: 0.5, rough: 0.1, rim: 0.6, ol: 0.3 } },
];
const matCache = {};
const matOf = (id, col) => matCache[id + col] || (matCache[id + col] = (m => ({ ...m, A: lin(m.c), A2: m.c2 ? lin(m.c2) : null }))((MATERIALS.find(m => m.id === id) || MATERIALS[0])[col]));

// ---- exact distance transform (Felzenszwalb), squared, in place on a w*h grid: f = 0 at the seeds, big elsewhere
function edt(f, w, h) {
  const n = Math.max(w, h), g = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  const pass = len => {
    let k = 0; v[0] = 0; z[0] = -1e30; z[1] = 1e30;
    for (let q = 1; q < len; q++) {
      const sx = p => (g[q] + q * q - g[p] - p * p) / (2 * q - 2 * p);
      let s = sx(v[k]); while (s <= z[k]) { k--; s = sx(v[k]); }
      k++; v[k] = q; z[k] = s; z[k + 1] = 1e30;
    }
    k = 0; for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + g[v[k]]; }
  };
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) g[y] = f[y * w + x]; pass(h); for (let y = 0; y < h; y++) f[y * w + x] = d[y]; }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) g[x] = f[y * w + x]; pass(w); for (let x = 0; x < w; x++) f[y * w + x] = d[x]; }
}
function chamfer(D, w, h) {   // cheap distance (1, 1.41 steps) in place: 0 at the seeds; enough for a thin bevel
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * w + x; let d = D[o]; if (!d) continue;
    if (x > 0) d = Math.min(d, D[o - 1] + 1); if (y > 0) { d = Math.min(d, D[o - w] + 1); if (x > 0) d = Math.min(d, D[o - w - 1] + 1.414); if (x < w - 1) d = Math.min(d, D[o - w + 1] + 1.414); } D[o] = d; }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const o = y * w + x; let d = D[o]; if (!d) continue;
    if (x < w - 1) d = Math.min(d, D[o + 1] + 1); if (y < h - 1) { d = Math.min(d, D[o + w] + 1); if (x < w - 1) d = Math.min(d, D[o + w + 1] + 1.414); if (x > 0) d = Math.min(d, D[o + w - 1] + 1.414); } D[o] = d; }
}
function blur(a, w, h, r, mask) {   // two box passes each way, only inside mask (outside counts as 0: rounds the rim further)
  const t = new Float32Array(a.length);
  for (let it = 0; it < 2; it++) {
    for (let y = 0; y < h; y++) { let s = 0; const o = y * w; for (let x = -r; x < w + r; x++) { if (x + r < w) s += a[o + x + r]; if (x - r - 1 >= 0) s -= a[o + x - r - 1]; if (x >= 0 && x < w) t[o + x] = s / (2 * r + 1); } }
    for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y < h + r; y++) { if (y + r < h) s += t[(y + r) * w + x]; if (y - r - 1 >= 0) s -= t[(y - r - 1) * w + x]; if (y >= 0 && y < h) a[y * w + x] = mask[y * w + x] ? s / (2 * r + 1) : 0; } }
  }
}

// ---- geometry: one piece at S x S samples (viewBox 0..100). Returns depth, normal, bump (height detail) and shape id per sample.
const pieceOf = (P, t) => P.prof && P.prof[t] && t !== 'N' ? PM.profile(P, P.prof[t]) : PM.BUILD[t](P);
function crossH(P) {   // height of the flat cross on the king, 0 when the king has none in its main outline
  if (P.prof && P.prof.K) { const c = P.prof.K.find(s => s[0] === 'cross'); return c ? PM.merge(P.K.cross, typeof c[1] === 'object' ? c[1] : {}).h : 0; }
  return P.K.top === 'cross' || !P.K.top ? P.K.cross.h : 0;
}
function geometry(P, t, S) {
  const pc = pieceOf(P, t), k = S / 100, N = S * S, Z = new Float32Array(N).fill(-1e9), NX = new Float32Array(N), NY = new Float32Array(N), NZ = new Float32Array(N);
  const B = new Float32Array(N), ID = new Int16Array(N).fill(-1), DK = new Float32Array(N);   // DK: darkening from marks (eye socket)
  const orb = t === 'K' && !(P.prof && P.prof.K) && P.K.top === 'orb', cH = t === 'K' ? crossH(P) : 0;
  const paths = pc.shapes.map((s, i) => [s, i]).filter(([s]) => s.d), topY = Math.min(...paths.map(([s]) => Math.min(...PM.flatten(s.d)[0].map(p => p[1]))));
  for (const [s, id] of paths) {
    const polys = PM.flatten(s.d, 40), rows = Array.from({ length: S }, () => []);
    for (const p of polys) for (let a = 0, b = p.length - 1; a < p.length; b = a++) {
      const [x1, y1] = p[b], [x2, y2] = p[a]; if (y1 === y2) continue;
      const j0 = Math.max(0, Math.ceil(Math.min(y1, y2) * k - 0.5)), j1 = Math.min(S - 1, Math.ceil(Math.max(y1, y2) * k - 0.5) - 1);
      for (let j = j0; j <= j1; j++) { const y = (j + 0.5) / k, x = x1 + (y - y1) * (x2 - x1) / (y2 - y1); rows[j].push(x, (x2 - x1) / (y2 - y1)); }
    }
    const flat = s.asym || (orb && id === 0), sTop = Math.min(...polys[0].map(q => q[1])), mask = new Uint8Array(N);
    let x0 = S, x1 = 0, y0 = S, y1 = 0;
    for (let j = 0; j < S; j++) {
      const r = rows[j]; if (!r.length) continue;
      const xs = []; let R = 0, sl = 0;
      for (let q = 0; q < r.length; q += 2) { xs.push(r[q]); const dx = Math.abs(r[q] - PM.CX); if (dx > R + 1e-9 || (dx > R - 1e-9 && r[q] > PM.CX)) { R = dx; sl = r[q] > PM.CX ? r[q + 1] : -r[q + 1]; } }
      xs.sort((a, b) => a - b);
      const y = (j + 0.5) / k, fr = flat || (cH && Math.abs(sTop - topY) < 0.5 && y < sTop + cH), cn = Math.sqrt(1 + sl * sl);
      for (let q = 0; q + 1 < xs.length; q += 2) {
        const i0 = Math.max(0, Math.ceil(xs[q] * k - 0.5)), i1 = Math.min(S - 1, Math.floor(xs[q + 1] * k - 0.5));
        for (let i = i0; i <= i1; i++) {
          const o = j * S + i; mask[o] = 1; if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j;
          if (fr) { if (Z[o] < 0) { Z[o] = 0; NX[o] = 0; NY[o] = 0; NZ[o] = 1; ID[o] = id; } continue; }   // flat: height comes from the pillow below
          const dx = (i + 0.5) / k - PM.CX, z = Math.sqrt(Math.max(0, R * R - dx * dx));
          if (z > Z[o]) { Z[o] = z; const rr = R || 1; NX[o] = dx / rr / cn; NY[o] = sl / cn; NZ[o] = z / rr / cn; ID[o] = id; }
        }
      }
    }
    if (x1 < x0) continue;
    // distance to this shape's edge -> bevel on lathe parts, pillow on flat parts
    const bx = Math.max(0, x0 - 2), by = Math.max(0, y0 - 2), bw = Math.min(S, x1 + 3) - bx, bh = Math.min(S, y1 + 3) - by, D = new Float32Array(bw * bh), M = new Uint8Array(bw * bh);
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const o = (y + by) * S + x + bx; M[y * bw + x] = mask[o]; D[y * bw + x] = mask[o] ? 1e12 : 0; }
    const kn = s.asym, pil = kn || flat || cH;
    if (pil) { edt(D, bw, bh); for (let q = 0; q < D.length; q++) D[q] = Math.sqrt(D[q]); } else { for (let q = 0; q < D.length; q++) if (D[q]) D[q] = 1e6; chamfer(D, bw, bh); }
    const Rp = kn ? 6.5 * k : 1.7 * k, bev = 0.9 * k;
    if (pil) {   // pillow: round rim of radius Rp, then a gentle rise to the middle; blurred so the middle has no crease
      const H = new Float32Array(bw * bh);
      const m = kn ? 0.14 : 0;   // R*sqrt(1 - e^(-2d/R)): a circle of radius R at the rim easing smoothly to flat (no crease line), plus a slight rise inward
      for (let q = 0; q < H.length; q++) if (M[q]) { const d = D[q]; H[q] = (Rp * Math.sqrt(1 - Math.exp(-2 * d / Rp)) + m * d) / k; }
      blur(H, bw, bh, Math.max(1, Math.round((kn ? 1.4 : 0.35) * k)), M);
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const o = (y + by) * S + x + bx, q = y * bw + x; if (ID[o] === id && NZ[o] === 1 && Z[o] === 0) { B[o] = H[q]; Z[o] = H[q]; } }
    }
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {   // bevel on the lathe edges (cut edges of crowns and merlons get a highlight)
      const o = (y + by) * S + x + bx, q = y * bw + x; if (ID[o] !== id || B[o]) continue;
      const d = D[q]; if (d < bev) { const u = 1 - d / bev; B[o] = -0.9 * u * u; }
    }
  }
  for (const [s, id] of pc.shapes.map((s, i) => [s, i]).filter(([s]) => s.c)) {   // balls: spheres sitting on whatever is under them
    const [cx, cy, r] = s.c; let zc = 0;
    for (const yy of [cy + r, cy + 1.5 * r]) { const o = Math.min(S - 1, Math.round(yy * k - 0.5)) * S + Math.round(cx * k - 0.5); if (ID[o] >= 0) { zc = Math.max(0, Z[o]); break; } }
    const i0 = Math.max(0, Math.floor((cx - r) * k)), i1 = Math.min(S - 1, Math.ceil((cx + r) * k)), j0 = Math.max(0, Math.floor((cy - r) * k)), j1 = Math.min(S - 1, Math.ceil((cy + r) * k));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = (i + 0.5) / k - cx, dy = (j + 0.5) / k - cy, q = r * r - dx * dx - dy * dy; if (q < 0) continue;
      const zz = Math.sqrt(q), o = j * S + i; if (zc + zz > Z[o]) { Z[o] = zc + zz; NX[o] = dx / r; NY[o] = -dy / r; NZ[o] = zz / r; ID[o] = id; B[o] = 0; }
    }
  }
  marks(pc, S, k, B, DK, ID, P);
  // bump -> normals (same shape only: no slope across a seam)
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const o = j * S + i, id = ID[o]; if (id < 0) continue;
    const L = i > 0 && ID[o - 1] === id ? B[o - 1] : B[o], Rr = i < S - 1 && ID[o + 1] === id ? B[o + 1] : B[o];
    const U = j > 0 && ID[o - S] === id ? B[o - S] : B[o], Dn = j < S - 1 && ID[o + S] === id ? B[o + S] : B[o];
    const hx = (Rr - L) * k / 2, hy = (U - Dn) * k / 2; if (!hx && !hy) continue;
    const a = NX[o] - hx, b = NY[o] - hy, c = NZ[o] || 1e-3, l = Math.sqrt(a * a + b * b + c * c); NX[o] = a / l; NY[o] = b / l; NZ[o] = c / l;
  }
  // ambient occlusion from the depth buffer: nearby samples well in front of this one (under collars, behind the knight's neck)
  const AO = new Float32Array(N).fill(1), rr = Math.round(2.2 * k), dirs = Int32Array.from([[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]].map(([a, b]) => Math.round(b * rr) * S + Math.round(a * rr)));
  for (let j = rr; j < S - rr; j++) {
    const foot = 1 - 0.35 * sst(PM.Y0 - 4, PM.Y0, (j + 0.5) / k);   // plus contact darkening at the foot
    for (let i = rr; i < S - rr; i++) {
      const o = j * S + i; if (ID[o] < 0) continue; let oc = 0; const z = Z[o] + 0.4;
      for (let n = 0; n < 8; n++) { const v = (Z[o + dirs[n]] - z) / 3; if (v > 0) oc += v < 1 ? v : 1; }
      AO[o] = foot - 0.55 * oc / 8;
    }
  }
  return { S, k, Z, NX, NY, NZ, ID, AO, DK };
}
function marks(pc, S, k, B, DK, ID, P) {   // eye, nostril, slits, mane line: dents into the surface
  const ell = (X, Y, a, b, rot, depth, dark) => {
    const c = Math.cos(-rot * Math.PI / 180), s = Math.sin(-rot * Math.PI / 180), m = Math.max(a, b);
    for (let j = Math.max(0, Math.floor((Y - m) * k)); j <= Math.min(S - 1, Math.ceil((Y + m) * k)); j++) for (let i = Math.max(0, Math.floor((X - m) * k)); i <= Math.min(S - 1, Math.ceil((X + m) * k)); i++) {
      const o = j * S + i; if (ID[o] < 0) continue;
      const dx = (i + 0.5) / k - X, dy = (j + 0.5) / k - Y, u = (dx * c - dy * s) / a, v = (dx * s + dy * c) / b, q = u * u + v * v; if (q >= 1) continue;
      B[o] += depth * (1 - q) * (1 - q); DK[o] = Math.max(DK[o], dark * (1 - q));
    }
  };
  const line = (d, w, depth) => {
    for (const p of PM.flatten(d, 16)) {
      const xs = p.map(q => q[0]), ys = p.map(q => q[1]);
      for (let j = Math.max(0, Math.floor((Math.min(...ys) - w) * k)); j <= Math.min(S - 1, Math.ceil((Math.max(...ys) + w) * k)); j++) for (let i = Math.max(0, Math.floor((Math.min(...xs) - w) * k)); i <= Math.min(S - 1, Math.ceil((Math.max(...xs) + w) * k)); i++) {
        const o = j * S + i; if (ID[o] < 0) continue;
        const x = (i + 0.5) / k, y = (j + 0.5) / k; let best = 1e9;
        for (let q = 1; q < p.length; q++) { const [ax, ay] = p[q - 1], [bx, by] = p[q], ex = bx - ax, ey = by - ay, l2 = ex * ex + ey * ey || 1, t = clamp(((x - ax) * ex + (y - ay) * ey) / l2), dx = x - ax - t * ex, dy = y - ay - t * ey; best = Math.min(best, dx * dx + dy * dy); }
        const u = Math.sqrt(best) / w; if (u < 1) { B[o] += depth * (1 - u * u); DK[o] = Math.max(DK[o], 0.25 * (1 - u)); }
      }
    }
  };
  const eye = pc.knight && (pc.marks || []).find(m => m.e || m.d);
  if (eye) {   // knight: a cheek swelling below and behind the eye, so the head reads carved rather than pressed flat
    const [X, Y] = eye.e || [0, 0]; const ex = eye.e ? X : PM.flatten(eye.d)[0][0][0], ey = eye.e ? Y : PM.flatten(eye.d)[0][0][1], cx = ex + 9, cy = ey + 13;
    for (let j = Math.max(0, Math.floor((cy - 22) * k)); j <= Math.min(S - 1, Math.ceil((cy + 22) * k)); j++) for (let i = Math.max(0, Math.floor((cx - 26) * k)); i <= Math.min(S - 1, Math.ceil((cx + 26) * k)); i++) {
      const o = j * S + i; if (ID[o] < 0 || ID[o] !== ID[Math.round(cy * k) * S + Math.round(cx * k)]) continue;
      const dx = (i + 0.5) / k - cx, dy = (j + 0.5) / k - cy; B[o] += 1.8 * Math.exp(-(dx * dx / 70 + dy * dy / 50));
    }
  }
  for (const m of pc.marks || []) {
    if (m.line) line(m.line, Math.max(0.9, m.w * 0.55), -0.9);
    else if (m.e) ell(m.e[0], m.e[1], m.e[2] * 1.15, m.e[3] * 1.15, m.e[4] || 0, -1.2, pc.knight ? 0.55 : 0.4);
    else if (m.c) ell(m.c[0], m.c[1], m.c[2], m.c[2], 0, m.fill === 'fill' ? 0.6 : -1, m.fill === 'fill' ? 0 : 0.4);
    else if (m.d) { const p = PM.flatten(m.d)[0], X = p.reduce((a, q) => a + q[0], 0) / p.length, Y = p.reduce((a, q) => a + q[1], 0) / p.length, r = Math.max(...p.map(q => Math.hypot(q[0] - X, q[1] - Y))); ell(X, Y, r * 0.8, r * 0.8, 0, -1.2, 0.5); }
  }
}

// ---- shading of one sample -> linear rgb + alpha into out[o*4..]
function shade(g, M, col, out) {
  const { S, k, Z, NX, NY, NZ, ID, AO, DK } = g, A = M.A, A2 = M.A2, black = col === 'b', a0 = M.alpha;
  const keyI = 0.85, fillI = 0.1, sky = 0.24, gnd = 0.05, rim = M.rim, wrap = 0.2;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const o = j * S + i; if (ID[o] < 0) { out[o * 4 + 3] = 0; continue; }
    const nx = NX[o], ny = NY[o], nz = Math.max(0, NZ[o]), ao = AO[o] * (1 - DK[o]);
    let r = A[0], gg = A[1], b = A[2];
    if (M.tex) {   // texture in object space: x across, y down the piece, z toward the viewer
      const x = (i + 0.5) / k - PM.CX, y = (j + 0.5) / k, z = Z[o]; let t = 0;
      if (M.tex === 'wood') { const d = Math.hypot(x * 0.9 + 9, z - 14) + 2.4 * fbm(x * 0.07 + z * 0.05, y * 0.045); const f = d * (0.45 + 0.2 * noise(y * 0.03, 3)) % 1; t = 0.45 * sst(0, 0.3, f) * sst(1, 0.5, f) * (0.6 + 0.6 * noise(x * 0.2, y * 0.02 + 7)) + 0.4 * noise(x * 1.1 + z * 0.5, y * 0.04); }
      else if (M.tex === 'marble') { const v = y * 0.11 + x * 0.09 + z * 0.05 + 4.2 * fbm(x * 0.05 + z * 0.03, y * 0.05); const e = 1 - Math.abs(Math.sin(v * 2.2)); t = Math.pow(e, 7) * 0.6 + Math.pow(e, 30) * 0.3 + 0.22 * fbm(x * 0.12 + 40, y * 0.12); }
      else if (M.tex === 'brushed') t = 0.5 * noise(x * 0.12 + z * 0.12, y * 5.5) + 0.5 * noise(x * 0.3, y * 13);
      else if (M.tex === 'speck') { const n = noise(x * 2.3 + z * 1.7, y * 2.3); t = 0.35 * fbm(x * 0.12, y * 0.12) + (n > 0.86 ? 0.7 : 0); }
      else if (M.tex === 'frost') t = 0.6 * fbm(x * 0.09 + z * 0.06, y * 0.09) * fbm(x * 0.3, y * 0.3 + 9);
      if (A2) { r += (A2[0] - r) * t; gg += (A2[1] - gg) * t; b += (A2[2] - b) * t; }
      else { const s = 1 + (t - 0.5) * 0.22; r *= s; gg *= s; b *= s; }
    }
    const ndl = nx * LK[0] + ny * LK[1] + nz * LK[2], dif = Math.max(0, (ndl + wrap) / (1 + wrap)), fil = Math.max(0, nx * LF[0] + ny * LF[1] + nz * LF[2]);
    const hemi = gnd + (sky - gnd) * (0.5 + 0.5 * ny), lD = (hemi * ao + keyI * dif * (0.55 + 0.45 * ao) + fillI * fil) * (M.metal ? 0.18 : 1);
    const nh = Math.max(0, nx * HK[0] + ny * HK[1] + nz * HK[2]), fr = Math.pow(1 - nz, 4);
    const rx = 2 * nz * nx, ry = 2 * nz * ny, w = 0.04 + M.rough * 0.6;   // reflection of the view: sky over a dark floor, a tall softbox left, a thin strip right
    const env = 0.05 + 0.3 * sst(-w, w, ry - 0.05) + 0.85 * sst(w, -w, Math.abs(rx + 0.55) - 0.16) * sst(-0.7, 0.1, ry) + 0.35 * sst(w, -w, Math.abs(rx - 0.7) - 0.07);
    const sp = M.spec * Math.pow(nh, M.shin) * (0.5 + 0.5 * ao) + M.coat * Math.pow(nh, M.shin * 5) * 1.6;
    const rf = M.env * (M.metal ? 0.55 + 0.45 * fr : 0.04 + 0.96 * fr) * env * ao;
    const rm = rim * Math.pow(1 - nz, 2.2) * (0.35 + 0.65 * clamp(nx * 0.75 + ny * 0.45 + 0.3)) * (black ? 1 : 0.55);
    const sc = M.metal ? 1 : 0;   // metal: highlight and reflection take the metal's colour
    let R = r * lD + (sp + rf) * (sc ? r * 1.6 + 0.08 : 1) + rm * (black ? 0.55 : 0.9);
    let G = gg * lD + (sp + rf) * (sc ? gg * 1.6 + 0.08 : 1) + rm * (black ? 0.6 : 0.92);
    let Bb = b * lD + (sp + rf) * (sc ? b * 1.6 + 0.08 : 1) + rm * (black ? 0.68 : 0.95);
    let al = 1;
    if (a0) {   // see-through: body tint thin in the middle, thicker (darker, more opaque) at the edge; highlights stay solid
      const th = 1 - nz, body = a0 + (1 - a0) * Math.pow(th, 1.3) * 0.9, hl = Math.min(1, (sp + rf + rm) * 0.9);
      al = clamp(body + hl * (1 - body));
      const tint = 0.8 - 0.65 * th * th;   // thicker glass at the edge: darker, like light bent away there R = (r * tint * lD * body + sp + rf + rm * 0.9) / al; G = (gg * tint * lD * body + sp + rf + rm * 0.92) / al; Bb = (b * tint * lD * body + sp + rf + rm * 0.95) / al;
    }
    out[o * 4] = R; out[o * 4 + 1] = G; out[o * 4 + 2] = Bb; out[o * 4 + 3] = al;
  }
}

// ---- downsample (box, premultiplied), then a soft dark outline under the piece, -> sRGB bytes
function finish(g, buf, size, ss, M, col) {
  const { S } = g, data = new Uint8ClampedArray(size * size * 4), pr = new Float32Array(size * size * 3), al = new Float32Array(size * size), n = ss * ss;
  const tm = v => v / (1 + v * 0.18) * 1.18;   // gentle shoulder so highlights roll off instead of clipping
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let r = 0, gg = 0, b = 0, a = 0;
    for (let v = 0; v < ss; v++) for (let u = 0; u < ss; u++) { const o = ((y * ss + v) * S + x * ss + u) * 4, aa = buf[o + 3]; if (aa > 0) { r += tm(buf[o]) * aa; gg += tm(buf[o + 1]) * aa; b += tm(buf[o + 2]) * aa; a += aa; } }
    const q = y * size + x; pr[q * 3] = r / n; pr[q * 3 + 1] = gg / n; pr[q * 3 + 2] = b / n; al[q] = a / n;
  }
  const rad = Math.max(0.9, size / 150), R = Math.ceil(rad + 1), oc = col === 'w' ? lin('#2a2520') : lin('#0d0d0d'), os = M.ol ?? 0.4, OL = new Float32Array(size * size), ker = [];
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const w = clamp(rad + 0.5 - Math.hypot(dx, dy)); if (w > 0) ker.push(dx, dy, w); }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {   // outline = alpha spread by a small disc (max), drawn under the piece
    const a = al[y * size + x]; if (!a) continue;
    for (let n = 0; n < ker.length; n += 3) { const xx = x + ker[n], yy = y + ker[n + 1]; if (xx < 0 || yy < 0 || xx >= size || yy >= size) continue; const q = yy * size + xx, w = ker[n + 2] * a; if (w > OL[q]) OL[q] = w; }
  }
  for (let q = 0; q < size * size; q++) {
    const a = al[q], oa = OL[q] * os * (1 - a), A = a + oa;
    if (A <= 0) continue;
    if (!(A === A && pr[q * 3] === pr[q * 3] && pr[q * 3 + 1] === pr[q * 3 + 1] && pr[q * 3 + 2] === pr[q * 3 + 2])) throw new Error('piece-render3d: NaN in the shading');
    for (let c = 0; c < 3; c++) data[q * 4 + c] = toS((pr[q * 3 + c] + oc[c] * oa) / A);
    data[q * 4 + 3] = Math.round(A * 255);
  }
  return { w: size, h: size, data };
}

// ---- API
function renderSet(P, matId = 'plastic', size = 256, ss = 3) {   // all 12 -> { wK: {w,h,data}, ... }; geometry once per piece for both sides
  const out = {}, S = size * ss, buf = new Float32Array(S * S * 4);
  for (const t of 'KQRBNP') { const g = geometry(P, t, S); for (const c of 'wb') { const M = matOf(matId, c); shade(g, M, c, buf); out[c + t] = finish(g, buf, size, ss, M, c); } }
  return out;
}
function render(P, matId = 'plastic', type = 'K', colour = 'w', size = 256, ss = 3) {
  const S = size * ss, g = geometry(P, type, S), M = matOf(matId, colour), buf = new Float32Array(S * S * 4);
  shade(g, M, colour, buf); return finish(g, buf, size, ss, M, colour);
}
// PNG: RGBA 8-bit, one IDAT. Node only (zlib); the browser uses toDataURL.
let CRC; const crc32 = b => { if (!CRC) { CRC = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c; } } let c = -1; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function png(buf) {
  const zlib = require('zlib'), { w, h, data } = buf, raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; Buffer.from(data.buffer, data.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1); }
  const chunk = (type, body) => { const len = Buffer.alloc(4), tb = Buffer.concat([Buffer.from(type), body]), cr = Buffer.alloc(4); len.writeUInt32BE(body.length); cr.writeUInt32BE(crc32(tb)); return Buffer.concat([len, tb, cr]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}
function toDataURL(buf) { const c = document.createElement('canvas'); c.width = buf.w; c.height = buf.h; c.getContext('2d').putImageData(new ImageData(buf.data, buf.w, buf.h), 0, 0); return c.toDataURL('image/png'); }

const api = { MATERIALS, render, renderSet, png, toDataURL, crc32 };
if (typeof module !== 'undefined') module.exports = api; else window.PieceRender3D = api;
})();
