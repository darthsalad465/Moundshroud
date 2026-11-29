'use strict';
// Piece maker core: draws our generated piece sets from a parameter object P. One file for both the Node tool
// (tools/make-piece-shapes.js) and the in-app maker (window.PieceMaker). No randomness: same P, same SVGs.
// New render = one branch in svgFor (a gradient one: one GRADS row) + one RENDERS row. New knob = one KNOBS row. New silhouettes: P.prof (see profile()).
(() => {
const CX = 50, Y0 = 91, K = 0.5523;   // viewBox 0 0 100 100: centre line, baseline (bottom of every base), quarter-circle control factor
const rd1 = v => Math.round(v * 10) / 10;
const n1 = v => String(rd1(v) || 0);

// ---- lathe: a right half outline from the bottom centre (0, y0) up to the top centre, in (r = distance from the centre, y) coordinates
class Lathe {
  constructor(y0 = Y0) { this.y0 = y0; this.segs = []; this.r = 0; this.y = y0; this.rings = []; }
  L(r, y) { this.segs.push(['L', r, y]); this.r = r; this.y = y; return this; }
  C(a, b, c, d, r, y) { this.segs.push(['C', a, b, c, d, r, y]); this.r = r; this.y = y; return this; }
  step(r) { return this.L(r, this.y); }
  up(h) { return h ? this.L(this.r, this.y - h) : this; }
  // curve to (r, y - h); k > 0 bends toward the corner reached by moving across first, k < 0 toward the corner reached by moving up first
  cv(r, h, k) {
    const r0 = this.r, y0 = this.y, y1 = y0 - h, a = Math.abs(k), [cr, cy] = k >= 0 ? [r, y0] : [r0, y1];
    return this.C(r0 + a * (cr - r0), y0 + a * (cy - y0), r + a * (cr - r), y1 + a * (cy - y1), r, y1);
  }
  ring(r = this.r) { this.rings.push([this.y, r]); return this; }
  arc(cr, cy, rad, t1, t2) {   // circle arc, angles in radians (0 = outward, pi/2 = up)
    const n = Math.max(1, Math.ceil(Math.abs(t2 - t1) / (Math.PI / 2) - 1e-9)), dt = (t2 - t1) / n, k = 4 / 3 * Math.tan(dt / 4);
    const P = t => [cr + rad * Math.cos(t), cy - rad * Math.sin(t)], D = t => [-rad * Math.sin(t), -rad * Math.cos(t)];
    for (let i = 0; i < n; i++) {
      const a = t1 + i * dt, b = a + dt, p = P(a), q = P(b), u = D(a), v = D(b);
      this.C(p[0] + k * u[0], p[1] + k * u[1], q[0] - k * v[0], q[1] - k * v[1], q[0], q[1]);
    }
    return this;
  }
  ball(b) {   // a ball resting on the current neck; ends on the axis
    const rn = Math.min(this.r, b * 0.9); if (rn < this.r) this.step(rn);
    return this.arc(0, this.y - Math.sqrt(b * b - rn * rn), b, -Math.acos(rn / b), Math.PI / 2);
  }
}
function mirrorPath(L) {   // full closed outline: right half, then the same segments reversed and mirrored
  const pt = (side, r, y) => n1(CX + side * rd1(r)) + ',' + n1(y);
  let p = [0, L.y0], out = 'M' + pt(1, 0, L.y0); const starts = [];
  for (const s of L.segs) {
    starts.push(p); p = s.slice(-2);
    out += s[0] === 'L' ? 'L' + pt(1, s[1], s[2]) : 'C' + pt(1, s[1], s[2]) + ' ' + pt(1, s[3], s[4]) + ' ' + pt(1, s[5], s[6]);
  }
  if (Math.abs(p[0]) > 1e-6) throw new Error('profile does not end on the axis');
  for (let i = L.segs.length - 1; i >= 0; i--) {
    const s = L.segs[i], q = starts[i];
    out += s[0] === 'L' ? 'L' + pt(-1, q[0], q[1]) : 'C' + pt(-1, s[3], s[4]) + ' ' + pt(-1, s[1], s[2]) + ' ' + pt(-1, q[0], q[1]);
  }
  return out + 'Z';
}
const ringLines = (L, inset = 0) => L.rings.filter(([, r]) => r > inset + 1).map(([y, r]) => 'M' + n1(CX - rd1(r - inset)) + ',' + n1(y) + 'H' + n1(CX + rd1(r - inset))).join('');

// ---- shared parts: base, stem, collar
function base(L, P, s) {
  const b = P.base, R = b.r * s * P.W, rd = b.round;
  b.tiers.forEach((t, i) => {
    const r = R * t[0], r2 = R * (t[2] || t[0]), yt = L.y - t[1], rt = Math.min(rd, t[1] / 2);
    if (i === 0) { L.L(r - rd, L.y); if (rd) L.cv(r, rd, K); }
    else { const fl = Math.max(0, Math.min(rd * 0.6, (L.r - r) * 0.8)); if (b.rings) L.ring(r2); L.step(r + fl); if (fl) L.cv(r, fl, K); }
    L.L(r2, yt + rt); if (rt) L.cv(r2 - rt, rt, -K);
  });
  return R;
}
function collar(L, R, c) {
  if (!c || c.kind === 'none') return;
  const rn = L.r; L.ring();
  const disc = (Rc, h, rd) => { rd = Math.min(rd, h / 2); L.step(Rc - rd); if (rd) L.cv(Rc, rd, K); L.up(h - 2 * rd); if (rd) L.cv(Rc - rd, rd, -K); };
  if (c.kind === 'torus') { L.cv(R * c.r, c.h / 2, K); L.cv(rn, c.h / 2, -K); }
  else {
    disc(R * c.r, c.h, c.round ?? 1.3);
    if (c.kind === 'double') { L.ring(Math.min(L.r, R * c.r2)); disc(R * c.r2, c.h2, c.round ?? 1.3); }
    L.step(rn);
  }
  L.ring();
}
function stem(L, P, R, h, w = P.waist) { L.cv(R * w, h, P.stemK); }

// ---- tops
function cross(L, c) {   // from the current point (stem half width) up; ends on the axis
  const cs = c.w / 2, y0 = L.y, a0 = y0 - c.h * c.armY, a1 = a0 - c.armH, top = y0 - c.h;
  if (L.r !== cs) L.step(cs);
  if (c.kind === 'pattee') {   // arms and top flare outward
    L.L(cs, a0 + 1.2); L.L(c.arm, a0 + 2.2); L.L(c.arm, a1 - 2.2); L.L(cs, a1 - 1.2); L.L(cs * 1.6, top); L.step(0);
  } else { L.L(cs, a0); L.step(c.arm); L.L(c.arm, a1); L.step(cs); L.L(cs, top); L.step(0); }
}
function crown(L, Rc, q, extras) {   // zigzag points seen from the front, from the outer edge in; ends on the axis
  const y = L.y, half = 180 / Math.min(24, Math.max(2, q.n)), pts = [];
  for (let a = 90, tip = true; a >= -1e-6; a -= half, tip = !tip) {
    const s = Math.sin(a * Math.PI / 180), x = (Rc + (tip ? q.lean || 0 : 0)) * s;
    const h = tip ? q.tipH * (1 - (q.drop || 0) * s) + (q.peak || 0) * (1 - s) : q.valH || 0;
    pts.push([Math.abs(x) < 1e-6 ? 0 : x, y - h, tip]);
  }
  for (const [x, yy, tip] of pts) {
    L.L(x, yy);
    if (tip && q.tipBall) extras.push(x ? [x, yy - q.tipBall * 0.6, q.tipBall] : [0, yy - q.tipBall * 0.6, q.tipBall]);
  }
  if (L.r) L.step(0);
  return pts;
}
function crenels(L, Rb, c) {   // battlement from (Rb, y): m merlons with gaps between; ends on the axis
  const y = L.y, yM = y - c.h, yG = yM + c.gapD, m = Math.min(8, Math.max(1, Math.round(c.merlons))), gw = c.gap, mw = (2 * Rb - (m - 1) * gw) / m, iv = [];
  for (let i = 0, x = -Rb; i < 2 * m - 1; i++) { const w = i % 2 ? gw : mw; iv.push([x, x + w, i % 2 ? 'g' : 'm']); x += w; }
  L.L(Rb + (c.flare || 0), yM);
  for (const [a0, b, t] of iv.filter(v => v[1] > 1e-6).reverse()) {
    const a = Math.max(0, a0), mid = (a0 + b) / 2;
    if (t === 'm') {
      if (c.top === 'point') { if (mid >= 0) { L.L(Math.max(0, mid), yM - c.ph); if (a > 0) L.L(a, yM); } }
      else if (c.top === 'round') { if (mid > 1e-6) { L.cv(mid, c.ph, -K); L.cv(a, -c.ph, K); } else L.cv(0, c.ph, -K); }
      else L.L(a, yM);
    } else { L.L(b, yG); L.L(a, yG); if (a > 0) L.L(a, yM); }
  }
  if (L.r) L.step(0);
}

// ---- pieces: each returns { shapes: [{d} | {c:[cx,cy,r]}], lines: 'M..', marks: [{d}|{c}], asym: [names] }
function king(P) {
  const k = P.K, L = new Lathe(), R = base(L, P, k.s), shapes = [];
  stem(L, P, R, k.stem); collar(L, R, P.collar);
  if (k.collar2) collar(L, R, k.collar2);
  L.cv(R * k.headR, k.body, -k.flare);
  if (k.rim) { L.ring(); L.step(R * k.headR + k.rimOut); L.up(k.rim); L.step(R * k.headR * k.domeR); L.ring(); }
  if (k.top === 'orb') {   // ball with a small cross behind it
    L.up(k.dome * 0.3); L.cv(k.neck || 2.6, k.dome * 0.7, -K); L.ball(k.orb);
    const top = L.y, C = new Lathe(top + k.orb * 0.8); cross(C, k.cross); shapes.push({ d: mirrorPath(C) });
  } else if (k.top === 'ball') {
    L.cv(k.neck || 2.6, k.dome, -K); L.ball(k.orb);
  } else {
    if (k.dome) L.cv(k.cross.w / 2, k.dome, -(k.domeK ?? K)); else L.step(k.cross.w / 2);
    if (k.knob) { L.cv(k.cross.w / 2 + k.knob, k.knob * 0.7, K); L.cv(k.cross.w / 2, k.knob * 0.7, -K); }
    cross(L, k.cross);
  }
  shapes.push({ d: mirrorPath(L) });
  return { shapes, lines: ringLines(L) };
}
function queen(P) {
  const q = P.Q, L = new Lathe(), R = base(L, P, q.s), extras = [];
  stem(L, P, R, q.stem); collar(L, R, P.collar);
  if (q.collar2) collar(L, R, q.collar2);
  const Rc = R * q.headR;
  L.cv(Rc, q.body, -q.flare);
  if (q.rim) { L.ring(); L.step(Rc + q.rimOut); L.up(q.rim); }
  let shapes;
  if (q.crown === 'ball') {   // a cap and one big ball
    L.step(Rc * 0.8); L.cv(q.neck || 3, q.cap, -K); L.ball(q.topBall); shapes = [{ d: mirrorPath(L) }];
  } else {
    const pts = crown(L, L.r, q, extras), tipY = pts[pts.length - 1][1];
    shapes = [{ d: mirrorPath(L) }];
    if (q.topBall) extras.push([0, tipY - q.topBall * (q.ballLift ?? 0.7), q.topBall]);
  }
  for (const [x, y, r] of extras) { shapes.push({ c: [CX + rd1(x), y, r] }); if (x) shapes.push({ c: [CX - rd1(x), y, r] }); }
  return { shapes, lines: ringLines(L) };
}
function rook(P) {
  const o = P.R, L = new Lathe(), R = base(L, P, o.s);
  L.cv(R * o.foot, o.footH, P.stemK * 0.9); L.ring();
  if (o.collar) collar(L, R, o.collar);
  L.L(R * o.neck, L.y - o.tower); L.ring();
  if (o.band) { L.step(R * o.band); L.up(o.bandH); L.ring(R * o.band); }
  L.step(R * o.top); if (o.turret) L.cv(R * o.top * o.turret, o.turretH, -K * 0.6); else if (o.lip) L.up(o.lip);
  L.ring();
  crenels(L, L.r, o.cren);
  return { shapes: [{ d: mirrorPath(L) }], lines: ringLines(L) };
}
function bishop(P) {
  const b = P.B, L = new Lathe(), R = base(L, P, b.s), shapes = [], marks = [];
  stem(L, P, R, b.stem, b.waist || P.waist); collar(L, R, b.collar || P.collar);
  L.step(R * b.neck); L.up(b.neckH || 0); if (b.neckH) L.ring();
  const Rb = R * b.mitreR, [h1, h2] = b.mitreH, yb = L.y;
  L.cv(Rb, h1, b.belly ?? 0.6);
  if (b.tip === 'round') L.cv(0, h2, -K);
  else if (b.tip === 'kite') L.L(0, L.y - h2);
  else L.C(Rb, L.y - h2 * 0.45, Rb * (b.tipW ?? 0.3), L.y - h2 * 0.86, 0, L.y - h2);
  const tip = L.y; shapes.push({ d: mirrorPath(L) });
  if (b.finial) shapes.push({ c: [CX, tip - b.finial * (b.finialLift ?? 0.55), b.finial] });
  const ym = yb - h1, sl = b.slit, sw = P.sw * 0.7;
  if (sl === 'diag') marks.push({ line: 'M' + n1(CX - Rb * 0.18) + ',' + n1(ym - h2 * 0.42) + 'L' + n1(CX + Rb * 0.62) + ',' + n1(ym + h1 * 0.2), w: sw * 1.5, asym: 1 });
  else if (sl === 'cross') marks.push({ line: 'M' + n1(CX) + ',' + n1(ym - h2 * 0.36) + 'V' + n1(ym + h1 * 0.36) + 'M' + n1(CX - Rb * 0.36) + ',' + n1(ym) + 'L' + n1(CX + Rb * 0.36) + ',' + n1(ym), w: sw * 1.3 });
  else if (sl === 'vert') marks.push({ line: 'M' + n1(CX) + ',' + n1(ym - h2 * 0.5) + 'V' + n1(ym + h1 * 0.45), w: sw * 1.5 });
  return { shapes, lines: ringLines(L), marks };
}
function pawn(P) {
  const p = P.P, L = new Lathe(), R = base(L, P, p.s);
  stem(L, P, R, p.stem, p.waist || P.waist); collar(L, R, p.collar || P.collar);
  L.step(R * p.neck); L.up(p.neckH);
  if (p.head === 'disc') { const h = p.ball; L.cv(p.ball, h * 0.5, K); L.cv(0, h * 0.5, -K); }
  else if (p.head === 'flat') { L.cv(p.ball, p.ball * 0.6, K); L.up(p.ball * 0.4); L.cv(0, p.ball * 0.5, -K * 0.7); }
  else if (p.head === 'gem') { L.L(p.ball, L.y - p.ball * 0.8); L.L(0, L.y - p.ball * 1.3); }
  else L.ball(p.ball);
  return { shapes: [{ d: mirrorPath(L) }], lines: ringLines(L) };
}

// ---- knights: our own heads, drawn facing left in a frame where the head spans y 8 (top) to 80 (bottom, hidden in the base), x centred on 50
const KNIGHTS = {
  classic: {
    d: 'M31 80C30 71 33 63 41 57C36 56.5 30 57.5 25 58.5C19.5 59.5 15 58 14 54.5C13 51 13.5 48 15.5 46C18 41.5 21 37.5 25 33C29 28.5 33 23.5 37.5 20.5C39 16 41.5 11 45.5 8C47.5 10.5 49.5 13.5 51 16.5C59.5 17.5 67.5 22.5 71.5 30.5C76 40 76.5 52 73.5 62C72 69 72.5 75 73.5 80Z',
    eye: [33, 30, 2, 2.9, 35], nostril: [18, 47.5, 1.3, 1.6], lines: 'M15 53.5C17.5 53 19.5 53.5 21.5 55M53.5 19.5C62 21.5 68 27 70.5 35',
  },
  slim: {
    d: 'M35 80C34 71 36.5 63 43 57.5C38 57 33 57.5 28.5 58C23.5 58.5 19.5 56.5 19 52.5C18.5 49.5 19.5 47 21 45C24 39.5 27.5 32.5 31.5 26.5C34 22.5 37 17.5 40.5 13C41.5 10.5 43 8.5 45 7C47 9.5 48.5 12.5 49.5 15.5C56 16.5 62 21 65.5 28.5C69.5 38 70 51 67.5 61.5C66 69 66.5 75 67.5 80Z',
    eye: [36.5, 26, 1.7, 2.6, 30], nostril: [22.3, 47, 1.1, 1.4], lines: 'M19.6 51.5C21.6 51.3 23.5 52 25 53.2M51.5 18C58 19.8 62.5 24.5 64.5 31',
  },
  toy: {
    d: 'M29 80C27 73 29.5 66 35.5 61.5C29.5 62.5 22.5 62 17.5 58.5C11.5 54.5 10.5 46.5 14.5 41.5C18 37 23.5 35.5 27.5 32.5C29.5 26 33.5 19.5 39 16C39.5 11 42.5 7.5 47 7.5C51.5 7.5 54 10.5 54 14.5C65.5 15.5 75.5 23 77.5 36C79.5 48 77.5 60 75 68C74 73 75 77 76 80Z',
    eye: [35.5, 30.5, 4, 4, 0], glint: [36.9, 29, 1.3], nostril: [16.5, 47.5, 1.6, 1.6], lines: 'M15.5 54C19 56.8 23.5 57.3 27 56',
  },
  geo: {
    d: 'M31 80L35 63L43 57L24 59L14 52L15 44L27 31L36 21L45 8L51 16L63 19L72 30L76 47L73 62L75 80Z',
    eye: [32.5, 30, 1.9, 1.9, 45, 'diamond'], lines: 'M27 31L43 57M51 16L60 36L73 62',
  },
  swirl: {
    d: 'M33 80C31 68 37 61 45 55C35 57 23 57 17 51.5C12.5 47.5 14 41 19.5 38C26 34 30 27 35 19C39 12 46 8 53 8L49 15C64 16 75 28 76 45C77 59 71 69 72 80Z',
    lines: 'M29.5 31.5C31.5 29.8 34 29.8 36 31.5M48 15C58 22 64 32 64.5 46',
  },
  spiky: {
    d: 'M32 80C31 71 34 63 41.5 57.5C36 57 30 58 25 59C19.5 60 15 58.5 14 55C13 51.5 13.5 48.5 15.5 46.5C18.5 41.5 22 37 26 32.5C30 28 33.5 23.5 37.5 20L41 7L48 15L57 11L59 19L68 17L67 26L76 27L72 35L79 40L74 46C75 56 72.5 64 72 70C72 74 72.5 77 73 80Z',
    eye: [32.5, 31, 1.6, 3, 50], nostril: [18, 48, 1.2, 1.5], lines: 'M15 54C17.5 53.5 19.5 54 21.5 55.5',
  },
  stepped: {
    d: 'M32 80L32 66C32 61 36 58 41 57L24 58C18 58 14 55 14 50L14 45L24 34L34 22L42 8L50 16L60 16L60 23L67 23L67 31L73 31L73 42L76 42L76 80Z',
    eye: [31, 32, 2, 2, 0], lines: 'M14 50H23M50 16L50 28',
  },
  plain: {   // minimal: straight face, one ear, smooth arc of a mane, no detail lines
    d: 'M32 80C32 68 36 61 44 56L22 59C17 59.7 14 57 14 53C14 49 16 47 19 44L36 22L44 9L51 17C64 19 74 30 74 46C74 60 71 70 72 80Z',
    eye: [34, 32, 1.9, 1.9, 0],
  },
  noble: {   // arched neck, open mouth, scalloped mane
    d: 'M30 80C29 70 32 62 40 57.5C35 57 29.5 58.5 24 60C19 61.3 14.5 60 13 56.5L18 54.5L12.5 52C12.5 49 14 46.5 16.5 44.5C20 40.5 24 35 28 30.5C31 26.5 35 22.5 38.5 19.5C40 15 42.5 10 46.5 7.5C48.5 10 50 13 51 16C54 13 58 15.5 59 19.5C62.5 17.5 66 21 66 24.5C69.5 24 72.5 27.5 72 31.5C75.5 33 77 37.5 75.5 41.5C78.5 45 78.5 50.5 76 54C77 62 74 70 74 80Z',
    eye: [34, 30, 1.8, 2.6, 35], nostril: [16.8, 48.5, 1.2, 1.5], lines: 'M26 46.5C30 45.5 33 47.5 34.5 51M53 20C61 23.5 66.5 30 69 39',
  },
  stout: {   // short thick neck, big round head, blunt nose
    d: 'M28 80C27 70 30 63 38 58.5C32 59.5 25 60 20 59C14 58 11 54 11.5 49.5C12 45 14.5 42 18.5 39C23 35 26 30 30 25C32 21 35 17 38 15L40 8L47 14C62 14 76 24 78 42C79.5 56 76 68 77 80Z',
    eye: [31, 30, 2.4, 2.6, 20], nostril: [15, 47.5, 1.5, 1.7], lines: 'M12.5 53.5C15.5 53.5 18 54.5 20 56M50 17C61 20 69 28 72 39',
  },
  // simple heads (one clear outline, an eye, nothing else)
  round: {   // soft: round muzzle, round ear, one big curve of a back
    d: 'M30 80C29 70 33 62 40 58C33 61 24 62 18 58C11 54 11 44 17 40C22 36 27 31 31 25C34 19 38 12 44 9C49 6 53 9 52 15C66 17 77 29 77 46C77 61 72 70 73 80Z',
    eye: [35, 28, 3, 3, 0],
  },
  block: {   // right angles only: muzzle, face, ear and a stepped mane
    d: 'M34 80L34 62L14 62L14 46L26 46L26 26L38 26L38 8L48 8L48 18L58 18L58 28L66 28L66 40L74 40L74 80Z',
    eye: [32, 34, 2.2, 2.2, 0, 'square'],
  },
  wedge: {   // nine straight lines
    d: 'M32 80L39 58L14 55L15 45L37 18L43 6L50 16L71 31L75 80Z',
    eye: [33, 31, 2.1, 2.1, 0],
  },
  arc: {   // tall and narrow: long face, one smooth arc of a neck
    d: 'M36 80C35 66 38 60 44 56L24 54C19 53.5 17 51 18 48L36 18L42 7L49 15C60 18 66 30 66 48C66 62 64 72 65 80Z',
    eye: [35, 28, 1.8, 1.8, 0],
  },
};
function knight(P) {
  const nk = P.N, kn = KNIGHTS[nk.id], L = new Lathe(), pb = P.prof && P.prof.N && profile(P, P.prof.N);   // a profile set gives only the base
  if (!pb) base(L, P, nk.s);
  const yb = pb ? pb.top : L.y; L.step(0);
  const sx = nk.w * P.W, sy = (yb + 2 - nk.top) / 72;
  const fx = x => CX + (x - CX) * sx, fy = y => yb + 2 - (80 - y) * sy;
  const tf = d => d.replace(/(-?\d*\.?\d+)[ ,]+(-?\d*\.?\d+)/g, (m, x, y) => n1(fx(+x)) + ',' + n1(fy(+y)));
  const marks = [];
  if (kn.eye) {
    const [x, y, rx, ry, rot, kind] = kn.eye, X = fx(x), Y = fy(y), a = rx * sx, b = ry * sy;
    marks.push(kind === 'diamond' ? { d: 'M' + n1(X) + ',' + n1(Y - b * 1.4) + 'L' + n1(X + a * 1.4) + ',' + n1(Y) + 'L' + n1(X) + ',' + n1(Y + b * 1.4) + 'L' + n1(X - a * 1.4) + ',' + n1(Y) + 'Z' }
      : kind === 'square' ? { d: 'M' + n1(X - a) + ',' + n1(Y - b) + 'H' + n1(X + a) + 'V' + n1(Y + b) + 'H' + n1(X - a) + 'Z' }
      : { e: [X, Y, a, b, rot] });
  }
  if (kn.glint) marks.push({ c: [fx(kn.glint[0]), fy(kn.glint[1]), kn.glint[2] * sx], fill: 'fill' });
  if (kn.nostril) marks.push({ e: [fx(kn.nostril[0]), fy(kn.nostril[1]), kn.nostril[2] * sx, kn.nostril[3] * sy, 0] });
  if (kn.lines) marks.push({ line: tf(kn.lines), w: P.sw * 0.6, asym: 1 });
  const clipW = tf('M53 0L100 0L100 100L60 100Z'), clipB = tf('M53 0L0 0L0 100L60 100Z');
  return { shapes: [{ d: tf(kn.d), asym: 1 }, ...(pb ? pb.shapes : [{ d: mirrorPath(L) }])], lines: pb ? pb.lines : ringLines(L), marks, facetClip: { w: clipW, b: clipB }, knight: 1 };
}
const BUILD = { K: king, Q: queen, R: rook, B: bishop, N: knight, P: pawn };

// ---- profile parts (the simple sets): a piece written as segments from the bottom centre up, in place of the Staunton recipe.
// r = half width (times P.W), h = height up; a string with a dot is a key into P ('K.stem'), so the height knobs still work.
// ['S', r] across | ['U', h] up (negative: down) | ['L', r, h] straight | ['C', r, h, k] curve (k as Lathe.cv) | ['R', r, h, rd] block with round
// corners (rd = h/2: a capsule) | ['O', b] ball | ['tip', h, 'point'|'round'|'ogive'] to the axis | ['cross'] ['crown'] ['cren'] the usual tops, read from
// P.K.cross, P.Q, P.R.cren (an object after it overrides) | ['ring'] a detail line here | ['slit', 'diag'|'vert'|'cross'] mitre mark around here |
// ['new', ov] close this part and start another one ov below the current point (stacked parts each get their own outline)
function profile(P, segs) {
  const v = x => typeof x === 'string' && x.includes('.') ? get(P, x) : x, W = P.W, shapes = [], lines = [], marks = [], extras = [];
  let L = new Lathe();
  const close = () => { if (!L.segs.length) return; if (L.r) L.step(0); shapes.push({ d: mirrorPath(L) }); lines.push(ringLines(L)); };
  for (const [k, ...args] of segs) {
    const [a, b, c] = args.map(v), ov = typeof args[0] === 'object' && args[0] ? args[0] : {};   // crown/cross/cren take a literal object only, never a path into the file
    if (k === 'S') L.step(a * W);
    else if (k === 'U') L.up(a);
    else if (k === 'L') L.L(a * W, L.y - b);
    else if (k === 'C') L.cv(a * W, b, c ?? K);
    else if (k === 'R') { const r = a * W, rd = Math.min(c || 0, b / 2, r); L.step(r - rd); if (rd) L.cv(r, rd, K); L.up(b - 2 * rd); if (rd) L.cv(r - rd, rd, -K); }
    else if (k === 'O') L.ball(a);
    else if (k === 'tip') { if (b === 'round') L.cv(0, a, -K); else if (b === 'ogive') L.C(L.r, L.y - a * 0.45, L.r * 0.3, L.y - a * 0.86, 0, L.y - a); else L.L(0, L.y - a); }
    else if (k === 'cross') cross(L, merge(P.K.cross, ov));
    else if (k === 'crown') { const q = merge(P.Q, ov), pts = crown(L, L.r, q, extras); if (q.topBall) extras.push([0, pts[pts.length - 1][1] - q.topBall * (q.ballLift ?? 0.7), q.topBall]); }
    else if (k === 'cren') crenels(L, L.r, merge(P.R.cren, ov));
    else if (k === 'ring') L.ring();
    else if (k === 'slit') {
      const r = L.r, y = L.y, w = P.sw * 1.05;
      marks.push(a === 'diag' ? { line: 'M' + n1(CX - r * 0.2) + ',' + n1(y - r * 0.9) + 'L' + n1(CX + r * 0.6) + ',' + n1(y + r * 0.3), w, asym: 1 }
        : a === 'vert' ? { line: 'M' + n1(CX) + ',' + n1(y - r * 0.9) + 'V' + n1(y + r * 0.7), w }
        : { line: 'M' + n1(CX) + ',' + n1(y - r * 0.8) + 'V' + n1(y + r * 0.6) + 'M' + n1(CX - r * 0.4) + ',' + n1(y - r * 0.1) + 'L' + n1(CX + r * 0.4) + ',' + n1(y - r * 0.1), w: w * 0.85 });
    }
    else if (k === 'new') { const y = L.y + (a || 0); close(); L = new Lathe(y); }
    else throw new Error('unknown profile part ' + k);
  }
  close();
  for (const [x, y, r] of extras) { shapes.push({ c: [CX + rd1(x), y, r] }); if (x) shapes.push({ c: [CX - rd1(x), y, r] }); }
  return { shapes, lines: lines.join(''), marks, top: L.y };
}

// ---- colours and rendering
// P.pal is a PALS key or a palette object { w: { fill, edge }, b: { fill, edge } }
const palOf = P => typeof P.pal === 'object' ? P.pal : PALS[P.pal];
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => '#' + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
// fill and edge (outline). Black pieces get a dark fill and a light edge: the fill reads on light squares, the edge on dark ones
// (midnight, neon, fnight). No dark hair outside the light edge: it turns the outer ring grey and the piece vanishes on mid squares.
const PALS = {
  ivory: { w: { fill: '#f4ede0', edge: '#2b241d' }, b: { fill: '#302a25', edge: '#c2b49c' } },
  pure: { w: { fill: '#ffffff', edge: '#1c1c1c' }, b: { fill: '#2b2b2b', edge: '#b4b4b4' } },
  box: { w: { fill: '#f0d6a8', edge: '#3a2714' }, b: { fill: '#55301e', edge: '#d8ab7a' } },
  toy: { w: { fill: '#fff6e4', edge: '#3a342d' }, b: { fill: '#34466e', edge: '#b9c7ea' } },
  deco: { w: { fill: '#f3ead6', edge: '#1c1b1a' }, b: { fill: '#1c1b1a', edge: '#d4ad55' } },
  pewter: { w: { fill: '#ecebe7', edge: '#2c2f34' }, b: { fill: '#363b43', edge: '#b4bcc8' } },
  slate: { w: { fill: '#eceaf3', edge: '#25222f' }, b: { fill: '#2b2836', edge: '#bab3d8' } },
  sea: { w: { fill: '#eef6f5', edge: '#163238' }, b: { fill: '#1d4a52', edge: '#a6d6d8' } },
  cherry: { w: { fill: '#f7ead2', edge: '#3d2a18' }, b: { fill: '#6e2420', edge: '#f2c1a6' } },
  pixel: { w: { fill: '#ececec', edge: '#1b1b24' }, b: { fill: '#30304a', edge: '#c3c7dc' } },
  arcade: { w: { fill: '#ffe9b8', edge: '#3b2410' }, b: { fill: '#3c2a63', edge: '#f2c46d' } },
  neon: { w: { fill: '#eef0ff', edge: '#3a2a8a' }, b: { fill: '#160f2e', edge: '#ff6ad5' } },
  bold: { w: { fill: '#fafafa', edge: '#141414' }, b: { fill: '#262626', edge: '#ececec' } },
  plum: { w: { fill: '#fff6ee', edge: '#3f3346' }, b: { fill: '#5b3f70', edge: '#f0dcf7' } },
  chalk: { w: { fill: '#f4f1e8', edge: '#24221d' }, b: { fill: '#30343c', edge: '#cdd3dc' } },
  ink: { w: { fill: '#ffffff', edge: '#2a2e36' }, b: { fill: '#454b58', edge: '#f1f3f7' } },
  duo: { w: { fill: '#fbf6ec', edge: '#2a2520' }, b: { fill: '#2c2a35', edge: '#d9d4e8' } },
  army: { w: { fill: '#f2efe4', edge: '#27261f' }, b: { fill: '#33372c', edge: '#d4d8c6' } },
  card: { w: { fill: '#fdf8ef', edge: '#4b3e31' }, b: { fill: '#2f4a5f', edge: '#dbe7f0' } },
  ice: { w: { fill: '#e6f5fc', edge: '#1c3a4e' }, b: { fill: '#1f3444', edge: '#a8d8f0' } },
  steel: { w: { fill: '#dfe4ea', edge: '#242a32' }, b: { fill: '#3b434e', edge: '#c5cfdb' } },
  maple: { w: { fill: '#efd09e', edge: '#4a2a10' }, b: { fill: '#5e3219', edge: '#f2c895' } },
  reed: { w: { fill: '#f7f3ea', edge: '#2b2723' }, b: { fill: '#2b2723', edge: '#d8cfc2' } },
  print: { w: { fill: '#ffffff', edge: '#111111' }, b: { fill: '#111111', edge: '#f0f0f0' } },
};
// ---- pixel render: the piece's own outline sampled on a grid of P.px cells, a one-cell outline around it, light from the left
function flatten(d, N = 12) {   // our path data (absolute M L C H V Z) -> polygons; N = steps per curve (the 3D render asks for more)
  const tk = d.match(/[MLCHVZ]|-?\d*\.?\d+/g), polys = []; let poly = null, x = 0, y = 0, i = 0;
  const num = () => +tk[i++];
  while (i < tk.length) {
    const c = tk[i++];
    if (c === 'M') { poly = []; polys.push(poly); x = num(); y = num(); poly.push([x, y]); }
    else if (c === 'L') { x = num(); y = num(); poly.push([x, y]); }
    else if (c === 'H') { x = num(); poly.push([x, y]); }
    else if (c === 'V') { y = num(); poly.push([x, y]); }
    else if (c === 'C') {
      const a = [num(), num()], b = [num(), num()], e = [num(), num()], s = [x, y];
      for (let k = 1; k <= N; k++) { const t = k / N, u = 1 - t; poly.push([0, 1].map(j => u * u * u * s[j] + 3 * u * u * t * a[j] + 3 * u * t * t * b[j] + t * t * t * e[j])); }
      [x, y] = e;
    }
  }
  return polys;
}
const inPolys = (polys, x, y) => { let n = 0; for (const p of polys) for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if ((yi > y) !== (yj > y) && x < xj + (y - yj) * (xi - xj) / (yi - yj)) n++; } return n % 2 === 1; };
const pxDims = G => [Math.floor(48 / G), Math.floor(88 / G)];   // columns each side of the centre line, rows up from the baseline: the outline cells stay in the box
function pixelGrid(pc, P) {   // -> { F: filled, D: detail cells } as row arrays, row 0 at the baseline, column 0 at the left
  const G = P.px, [PXC, PXR] = pxDims(G), cy = j => Y0 - (j + 0.5) * G;
  const cx = i => { const x = CX + (i - PXC + 0.5) * G; return x - Math.sign(x - CX) * 1e-6; };   // nudged to the centre: a sample on an edge falls the same way on both sides
  const tests = pc.shapes.map(s => s.c ? (x, y) => (x - s.c[0]) ** 2 + (y - s.c[1]) ** 2 <= s.c[2] ** 2 : (polys => (x, y) => inPolys(polys, x, y))(flatten(s.d)));
  const F = [], D = [];
  for (let j = 0; j < PXR; j++) { F.push([]); D.push([]); for (let i = 0; i < 2 * PXC; i++) { F[j].push(tests.some(t => t(cx(i), cy(j)))); D[j].push(false); } }
  const cell = (x, y) => { const i = Math.floor((x - CX) / G + PXC), j = Math.floor((Y0 - y) / G); if (F[j] && F[j][i]) D[j][i] = true; };
  for (const m of pc.marks || []) {
    if (m.line) for (const poly of flatten(m.line)) for (let k = 1; k < poly.length; k++) {   // shortcut: lines are sampled, not walked cell by cell; fine at our cell sizes
      const [a, b] = [poly[k - 1], poly[k]], n = Math.min(400, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (G / 3)));
      for (let s = 0; s <= n; s++) cell(a[0] + (b[0] - a[0]) * s / n, a[1] + (b[1] - a[1]) * s / n);
    } else if (m.e || m.c) cell((m.e || m.c)[0], (m.e || m.c)[1]);
    else if (m.d) { const p = flatten(m.d)[0]; cell(p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length); }
  }
  return { F, D };
}
function pixelSvg(pc, col, P) {
  const C = palOf(P)[col], G = P.px, [PXC, PXR] = pxDims(G), { F, D } = pixelGrid(pc, P), f = (j, i) => !!(F[j] && F[j][i]);
  const hi = col === 'w' ? '#ffffff' : mix(C.fill, '#ffffff', 0.2), lo = col === 'w' ? mix(C.fill, C.edge, 0.22) : mix(C.fill, '#000000', 0.4);
  const cls = {}, put = (k, j, i) => (cls[k] = cls[k] || []).push([j, i]);
  for (let j = -1; j <= PXR; j++) for (let i = -1; i <= 2 * PXC; i++) {
    if (f(j, i)) put(D[j][i] ? 'edge' : !f(j, i - 1) ? 'hi' : !f(j, i + 1) ? 'lo' : 'fill', j, i);
    else if (f(j - 1, i) || f(j + 1, i) || f(j, i - 1) || f(j, i + 1)) put('edge', j, i);
  }
  const X = i => n1(CX + (i - PXC) * G), Yt = j => n1(Y0 - (j + 1) * G), Yb = j => n1(Y0 - j * G);
  const runs = cells => {   // horizontal runs per row -> one path
    let d = ''; const rows = {}; for (const [j, i] of cells) (rows[j] = rows[j] || []).push(i);
    for (const j of Object.keys(rows).map(Number).sort((a, b) => b - a)) {
      const is = rows[j].sort((a, b) => a - b);
      for (let s = 0; s < is.length;) { let e = s; while (e + 1 < is.length && is[e + 1] === is[e] + 1) e++; d += 'M' + X(is[s]) + ',' + Yt(j) + 'H' + X(is[e] + 1) + 'V' + Yb(j) + 'H' + X(is[s]) + 'Z'; s = e + 1; }
    }
    return d;
  };
  const colour = { edge: C.edge, fill: C.fill, hi, lo }, out = [];
  for (const k of ['edge', 'fill', 'hi', 'lo']) if (cls[k]) out.push(`<path d="${runs(cls[k])}" fill="${colour[k]}"/>`);
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g shape-rendering="crispEdges">' + out.join('') + '</g></svg>\n';
}
function svgFor(pc, col, P) {
  if (P.render === 'pixel') return pixelSvg(pc, col, P);
  const C = palOf(P)[col], sw = P.sw, defs = [], out = [];
  let fill = C.fill;
  if (P.render === 'shade') {
    const st = col === 'w' ? [[0, mix(C.fill, C.edge, 0.22)], [0.32, mix(C.fill, '#ffffff', 0.75)], [0.62, C.fill], [1, mix(C.fill, C.edge, 0.3)]]
      : [[0, mix(C.fill, '#000000', 0.2)], [0.32, mix(C.fill, '#ffffff', 0.2)], [0.62, C.fill], [1, mix(C.fill, '#000000', 0.4)]];
    defs.push('<linearGradient id="g">' + st.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('') + '</linearGradient>'); fill = 'url(#g)';
  }
  const G = GRADS[P.render];
  if (G) { defs.push(`<linearGradient id="g" x2="${G.x2}" y2="${G.y2}">` + G.st(C, col).map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}"${a < 1 ? ` stop-opacity="${a}"` : ''}/>`).join('') + '</linearGradient>'); fill = 'url(#g)'; }
  const facet = P.render === 'facet' || P.render === 'split';
  const fc = P.render === 'split' ? (col === 'w' ? mix(C.fill, C.edge, 0.4) : mix(C.fill, '#ffffff', 0.28)) : col === 'w' ? mix(C.fill, C.edge, 0.16) : mix(C.fill, '#ffffff', 0.13);
  if (facet) defs.push(`<clipPath id="h"><path d="${pc.facetClip ? pc.facetClip[col] : col === 'w' ? 'M50,0H100V100H50Z' : 'M0,0H50V100H0Z'}"/></clipPath>`);
  const strokes = P.render === 'inline' ? [[sw * 2.2, C.edge], [sw * 0.8, C.fill]] : [[sw, C.edge]];
  const el = s => s.c ? `<circle cx="${n1(s.c[0])}" cy="${n1(s.c[1])}" r="${n1(s.c[2])}"` : `<path d="${s.d}"`;
  if (P.render === 'paper') {   // the same shapes again, offset and blurred, as a shadow under the paper
    defs.push('<filter id="s"><feGaussianBlur stdDeviation="0.9"/></filter>');
    out.push('<g transform="translate(1.6 2.2)" fill="#000000" opacity="0.3" filter="url(#s)">' + pc.shapes.map(s => el(s) + '/>').join('') + '</g>');
  }
  for (const s of pc.shapes) {
    out.push(el(s) + ` fill="${fill}"/>`);
    if (facet) out.push(el(s) + ` fill="${fc}" clip-path="url(#h)"/>`);
    for (const [w, c] of strokes) out.push(el(s) + ` fill="none" stroke="${c}" stroke-width="${n1(w)}"/>`);
  }
  const detail = (det, fl) => {   // ring lines and marks; the stencil draws them black into a mask, so they become gaps
    const o = [], dw = n1(sw * (P.ringW || 0.55));
    if (pc.lines) o.push(`<path d="${pc.lines}" fill="none" stroke="${det}" stroke-width="${dw}"/>`);
    for (const m of pc.marks || []) {
      const f = m.fill === 'fill' ? fl : det;
      if (m.line) o.push(`<path d="${m.line}" fill="none" stroke="${det}" stroke-width="${n1(m.w)}" stroke-linecap="round"/>`);
      else if (m.c) o.push(`<circle cx="${n1(m.c[0])}" cy="${n1(m.c[1])}" r="${n1(m.c[2])}" fill="${f}"/>`);
      else if (m.e) o.push(`<ellipse cx="${n1(m.e[0])}" cy="${n1(m.e[1])}" rx="${n1(m.e[2])}" ry="${n1(m.e[3])}"${m.e[4] ? ` transform="rotate(${m.e[4]} ${n1(m.e[0])} ${n1(m.e[1])})"` : ''} fill="${f}"/>`);
      else if (m.d) o.push(`<path d="${m.d}" fill="${f}"/>`);
    }
    return o.join('');
  };
  const stencil = P.render === 'stencil';
  if (stencil) defs.push('<mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100"><rect width="100" height="100" fill="#ffffff"/>' + detail('#000000', '#ffffff') + '</mask>');
  else out.push(detail(C.edge, C.fill));
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">' + (defs.length ? '<defs>' + defs.join('') + '</defs>' : '') +
    '<g stroke-linejoin="round"' + (stencil ? ' mask="url(#m)"' : '') + '>' + out.join('') + '</g></svg>\n';
}
// gradient renders: (palette colours, 'w'|'b') -> stops [offset, colour, opacity]; x2, y2: the direction across each shape's own box
const GRADS = {
  glass: { x2: 1, y2: 0.35, st: (C, c) => { const a = c === 'w' ? 0.56 : 0.72, hl = c === 'w' ? '#ffffff' : mix(C.fill, '#ffffff', 0.62);
    return [[0, C.fill, a], [0.16, C.fill, a], [0.2, hl, 0.95], [0.27, hl, 0.95], [0.31, C.fill, a], [1, mix(C.fill, c === 'w' ? C.edge : '#000000', 0.3), a + 0.12]]; } },
  metal: { x2: 1, y2: 0, st: (C, c) => { const [l1, l2, d1, d2] = c === 'w' ? [0.7, 0.45, 0.12, 0.3] : [0.32, 0.2, 0.25, 0.42];
    return [[0, mix(C.fill, '#000000', d2)], [0.22, mix(C.fill, '#ffffff', l1)], [0.4, C.fill], [0.58, mix(C.fill, '#000000', d1)], [0.78, mix(C.fill, '#ffffff', l2)], [1, mix(C.fill, '#000000', d2)]]; } },
  wood: { x2: 1, y2: 0.6, st: (C, c) => { const [l1, l2, d1, d2] = c === 'w' ? [0.35, 0.2, 0.1, 0.25] : [0.18, 0.1, 0.18, 0.32], dk = c === 'w' ? C.edge : '#000000';
    return [[0, mix(C.fill, dk, d2)], [0.3, mix(C.fill, '#ffffff', l1)], [0.45, C.fill], [0.6, mix(C.fill, dk, d1)], [0.75, mix(C.fill, '#ffffff', l2)], [1, mix(C.fill, dk, d2)]]; } },
};

// ---- families: DEF is the classic preset; each family overrides parts of it
const DEF = {
  render: 'shade', pal: 'ivory', sw: 2.4, W: 1, px: 4,
  base: { r: 30, tiers: [[1, 5], [0.84, 3.5]], round: 1.5, rings: true },
  waist: 0.34, stemK: 0.72,
  collar: { kind: 'disc', r: 0.6, h: 5, round: 1.4, r2: 0.48, h2: 2.4 },   // r2, h2: only read by kind 'double'
  K: { s: 1, stem: 28, body: 20, flare: 0.85, headR: 0.6, rim: 3, rimOut: 1.6, domeR: 0.84, dome: 4.5, top: 'cross',
    cross: { w: 4.6, arm: 9.5, armH: 4.6, h: 15.5, armY: 0.42 } },
  Q: { s: 0.98, stem: 28, body: 21, flare: 0.9, headR: 0.7, rim: 1.6, rimOut: 0.8, crown: 'coronet', n: 8, tipH: 6.5, lean: 0.9,
    tipBall: 1.9, topBall: 5 },
  R: { s: 0.94, foot: 0.64, footH: 5, neck: 0.56, tower: 25, top: 0.72, lip: 4, cren: { h: 10, gapD: 5.5, merlons: 3, gap: 5, top: 'square' } },
  B: { s: 0.9, stem: 26, neck: 0.3, mitreR: 0.5, mitreH: [12, 19], tip: 'point', finial: 3.2, slit: 'diag' },
  N: { id: 'classic', s: 0.96, top: 15, w: 1 },
  P: { s: 0.8, stem: 14, neck: 0.3, neckH: 1.5, ball: 10, collar: { kind: 'disc', r: 0.52, h: 3.6, round: 1.2 } },
};
const merge = (a, b) => { const o = { ...a }; for (const k in b) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object' ? merge(a[k], b[k]) : b[k]; return o; };
const FAMILIES = [
  { id: 'staunton', name: 'Staunton', tags: ['classic', '3d'], look: 'classic club set: ivory and ebony, cylinder shading, coronet queen, cross king' },
  { id: 'tourney', name: 'Tourney', tags: ['classic'], look: 'slim tournament set: tall and narrow, flat white and black, torus collars, slim knight',
    o: { render: 'flat', pal: 'pure', W: 0.86, sw: 2.2, collar: { kind: 'torus', r: 0.62, h: 5 }, waist: 0.3,
      K: { stem: 31, body: 19 }, Q: { stem: 31, body: 20, crown: 'spikes', n: 10, tipH: 9, drop: 0.3, lean: 2, tipBall: 2, topBall: 3.4 },
      B: { stem: 29, mitreH: [12, 19] }, N: { id: 'slim', top: 14, w: 1.06 }, R: { tower: 27 } } },
  { id: 'toy', name: 'Toy', tags: ['fun', 'colour'], look: 'rounded toy set: cream and navy, fat-cross king, ball queen, big-eyed knight',
    o: { render: 'flat', pal: 'toy', sw: 3, W: 1.04, base: { tiers: [[1, 7]], round: 3.4 }, waist: 0.42, stemK: 0.5,
      collar: { kind: 'torus', r: 0.66, h: 6 },
      K: { stem: 24, body: 20, headR: 0.62, dome: 4, rim: 0, cross: { w: 6, arm: 10.5, armH: 6, h: 18, armY: 0.42 } },
      Q: { stem: 22, body: 19, crown: 'ball', headR: 0.66, rim: 0, cap: 4, topBall: 10.5, neck: 4 },
      R: { tower: 21, cren: { top: 'round', ph: 2.5, h: 9, gapD: 4.5 } }, B: { stem: 20, tip: 'round', mitreH: [12, 17], slit: 'none', finial: 4.2 },
      N: { id: 'toy', top: 16, w: 1.04 }, P: { stem: 11, ball: 11.5 } } },
  { id: 'deco', name: 'Deco', tags: ['ornate', 'modern', 'colour'], look: 'art deco: stepped bases, gold double lines on black, fan crown, stepped knight',
    o: { render: 'inline', pal: 'deco', sw: 1.9, base: { tiers: [[1, 4], [0.86, 3], [0.72, 3]], round: 0.4 }, stemK: 0.15, waist: 0.38,
      collar: { kind: 'double', r: 0.62, h: 3.2, r2: 0.5, h2: 2.4, round: 0.3 },
      K: { stem: 22, body: 20, flare: 0.4, rim: 3, dome: 0, cross: { kind: 'pattee', w: 5, arm: 9.5, armH: 6, h: 17, armY: 0.38 } },
      Q: { stem: 22, body: 21, flare: 0.4, crown: 'spikes', n: 6, tipH: 10, peak: 5, drop: 0, lean: 1, tipBall: 0, topBall: 0 },
      R: { foot: 0.6, tower: 22, cren: { top: 'point', ph: 3, merlons: 3 } }, B: { stem: 22, slit: 'vert', tipW: 0.1, belly: 0.25, finial: 0 },
      N: { id: 'stepped', top: 15 }, P: { stem: 11, collar: { kind: 'double', r: 0.54, h: 2.6, r2: 0.44, h2: 2, round: 0.3 } } } },
  { id: 'gothic', name: 'Gothic', tags: ['ornate', 'classic', '3d'], look: 'gothic: tall spire king, rising spiked crown, pointed merlons, slate shading, thorn-maned knight',
    o: { pal: 'slate', W: 0.9, sw: 2.2, base: { tiers: [[1, 4], [0.82, 3], [0.68, 2.5, 0.6]], round: 0.8 }, waist: 0.3, stemK: 0.85,
      collar: { kind: 'double', r: 0.62, h: 3, r2: 0.5, h2: 2.4, round: 0.5 },
      K: { stem: 24, body: 18, flare: 0.9, headR: 0.58, rim: 2.5, rimOut: 1.2, domeR: 0.8, dome: 9, cross: { kind: 'pattee', w: 4.4, arm: 8.5, armH: 5, h: 15, armY: 0.4 } },
      Q: { stem: 24, body: 19, headR: 0.68, n: 8, tipH: 11, drop: 0.25, peak: 2, lean: 2.2, tipBall: 0, topBall: 2.6 },
      R: { tower: 26, foot: 0.62, top: 0.74, lip: 0, turret: 1.08, turretH: 4, cren: { h: 11, gapD: 6, merlons: 3, gap: 4.5, top: 'point', ph: 4 } },
      B: { stem: 26, mitreR: 0.48, mitreH: [12, 19], tipW: 0.12, belly: 0.4, finial: 2.4, slit: 'cross' },
      N: { id: 'spiky', top: 12 }, P: { stem: 13, neckH: 2, ball: 9.5, collar: { kind: 'double', r: 0.56, h: 2.6, r2: 0.46, h2: 2, round: 0.4 } } } },
  { id: 'mono', name: 'Mono', tags: ['minimal', 'modern'], look: 'minimal modern: straight cones, no collars, flat white and black, plain knight',
    o: { render: 'flat', pal: 'pure', sw: 2, W: 0.92, base: { tiers: [[1, 4]], round: 1, rings: false }, waist: 0.28, stemK: 0.1, collar: { kind: 'none' },
      K: { stem: 34, body: 22, flare: 0.3, headR: 0.55, rim: 0, dome: 0, cross: { w: 4.2, arm: 8, armH: 4.2, h: 16, armY: 0.45 } },
      Q: { stem: 34, body: 22, flare: 0.3, headR: 0.64, rim: 0, n: 6, tipH: 7, lean: 1.5, tipBall: 0, topBall: 4, ballLift: 1 },
      R: { foot: 0.6, footH: 3, tower: 28, neck: 0.58, top: 0.66, lip: 0, cren: { h: 7, gapD: 4, merlons: 3, gap: 4.5 } },
      B: { stem: 28, waist: 0.26, collar: { kind: 'none' }, neck: 0.26, mitreR: 0.46, mitreH: [12, 18], tip: 'round', slit: 'vert', finial: 0 },
      N: { id: 'plain', top: 14, w: 0.96 }, P: { stem: 16, waist: 0.3, collar: { kind: 'none' }, neck: 0.3, neckH: 0, ball: 9 } } },
  { id: 'facet', name: 'Facet', tags: ['modern'], look: 'geometric: straight lines only, cut-gem pawn, kite bishop, half-shaded faces, angular knight',
    o: { render: 'facet', pal: 'pure', sw: 2, W: 0.96, base: { tiers: [[1, 5, 0.9], [0.8, 3, 0.74]], round: 0 }, waist: 0.3, stemK: 0,
      collar: { kind: 'disc', r: 0.6, h: 4, round: 0 },
      K: { stem: 26, body: 20, flare: 0, headR: 0.6, rim: 3, rimOut: 1.2, domeR: 0.8, dome: 5, domeK: 0, cross: { w: 5, arm: 9, armH: 5, h: 15, armY: 0.42 } },
      Q: { stem: 26, body: 21, flare: 0, headR: 0.7, n: 6, tipH: 9, lean: 1.5, peak: 2.5, tipBall: 0, topBall: 0 },
      R: { foot: 0.66, tower: 24, cren: { h: 9, gapD: 5, merlons: 3, gap: 5 } },
      B: { stem: 25, mitreR: 0.5, mitreH: [12, 18], belly: 0, tip: 'kite', finial: 0 },
      N: { id: 'geo', top: 14 }, P: { stem: 13, head: 'gem', ball: 9, collar: { kind: 'disc', r: 0.52, h: 3.6, round: 0 } } } },
  { id: 'chunky', name: 'Chunky', tags: ['fun', 'colour'], look: 'short and wide: thick outlines, cream and cherry red, big heads, stout knight',
    o: { render: 'flat', pal: 'cherry', sw: 3.2, W: 1.12, base: { tiers: [[1, 6], [0.82, 3]], round: 2.4 }, waist: 0.46, stemK: 0.6,
      collar: { kind: 'disc', r: 0.66, h: 5, round: 2 },
      K: { stem: 18, body: 16, flare: 0.8, headR: 0.66, rim: 3.5, rimOut: 1.6, dome: 4, cross: { w: 6.5, arm: 11, armH: 6.5, h: 17, armY: 0.4 } },
      Q: { stem: 18, body: 17, headR: 0.74, n: 6, tipH: 7, lean: 1.5, tipBall: 2.6, topBall: 5.5 },
      R: { tower: 18, foot: 0.7, neck: 0.64, top: 0.78, lip: 3, cren: { h: 9, gapD: 5, merlons: 3, gap: 5.5 } },
      B: { stem: 17, mitreR: 0.54, mitreH: [12, 16], finial: 3.8 },
      N: { id: 'stout', w: 0.98, top: 18 }, P: { stem: 10, ball: 11, neck: 0.34 } } },
  { id: 'regal', name: 'Regal', tags: ['classic', 'ornate', '3d'], look: 'tall and ornate: boxwood shading, stacked collars, ten-point crown, noble knight with open mouth',
    o: { pal: 'box', W: 0.9, sw: 2.2, base: { tiers: [[1, 4.5], [0.84, 3], [0.7, 2.5]], round: 1.2 }, waist: 0.3, stemK: 0.78,
      collar: { kind: 'double', r: 0.6, h: 3.4, r2: 0.48, h2: 2.4, round: 1 },
      K: { stem: 26, body: 18, headR: 0.62, rim: 3, dome: 3.5, knob: 2, collar2: { kind: 'torus', r: 0.46, h: 3 }, cross: { kind: 'pattee', w: 4.6, arm: 9, armH: 5.5, h: 14, armY: 0.42 } },
      Q: { stem: 26, body: 19, headR: 0.72, rim: 2, n: 10, tipH: 7, lean: 1.2, drop: 0.1, peak: 1, tipBall: 1.6, topBall: 4.4, collar2: { kind: 'torus', r: 0.46, h: 3 } },
      R: { tower: 24, foot: 0.62, band: 0.62, bandH: 2.5, top: 0.74, turret: 1.06, turretH: 3, lip: 0, cren: { h: 9, gapD: 5, merlons: 3, gap: 4.5 } },
      B: { stem: 26, neckH: 2, mitreR: 0.5, mitreH: [12, 18], finial: 3, collar: { kind: 'double', r: 0.58, h: 3, r2: 0.46, h2: 2.2, round: 0.8 } },
      N: { id: 'noble', top: 12 }, P: { stem: 15, ball: 9.5, collar: { kind: 'double', r: 0.54, h: 2.8, r2: 0.44, h2: 2, round: 0.6 } } } },
  { id: 'barley', name: 'Barley', tags: ['classic', 'ornate'], look: 'tall and slim old style: pewter shading, ball finials, orb-and-cross king, round merlons',
    o: { pal: 'pewter', W: 0.84, sw: 2.1, base: { tiers: [[1, 4], [0.78, 2.5]], round: 1.4 }, waist: 0.24, stemK: 0.82, collar: { kind: 'torus', r: 0.56, h: 4 },
      K: { stem: 30, body: 16, headR: 0.56, rim: 2, top: 'orb', orb: 5.5, dome: 4, neck: 2.2, cross: { w: 3.8, arm: 7.5, armH: 3.8, h: 12, armY: 0.5 } },
      Q: { stem: 30, body: 17, headR: 0.64, n: 6, tipH: 6, tipBall: 2.2, topBall: 6, ballLift: 0.9 },
      R: { tower: 30, neck: 0.5, top: 0.66, foot: 0.58, cren: { top: 'round', ph: 2.5, h: 8, gapD: 4.5, merlons: 3, gap: 4 } },
      B: { stem: 30, mitreR: 0.48, mitreH: [11, 15], tip: 'round', finial: 3.4, slit: 'none' },
      N: { id: 'classic', w: 0.9, top: 13 }, P: { stem: 18, ball: 8.5, collar: { kind: 'torus', r: 0.5, h: 3.2 } } } },
  { id: 'flow', name: 'Flow', tags: ['modern', 'colour'], look: 'smooth and flowing: sea-green shading, round collars, tulip crown, curled-mane knight',
    o: { pal: 'sea', W: 0.96, sw: 2.4, base: { tiers: [[1, 6, 0.86]], round: 3 }, waist: 0.3, stemK: 0.9, collar: { kind: 'torus', r: 0.6, h: 5 },
      K: { stem: 26, body: 20, flare: 1, headR: 0.62, rim: 0, dome: 6, cross: { w: 5, arm: 9, armH: 5, h: 14, armY: 0.42 } },
      Q: { stem: 26, body: 21, flare: 1, headR: 0.72, rim: 0, n: 6, tipH: 8, lean: 3, tipBall: 2.2, topBall: 4.6 },
      R: { tower: 24, foot: 0.64, footH: 6, neck: 0.54, top: 0.72, turret: 1.04, turretH: 5, lip: 0, cren: { top: 'round', ph: 2, h: 8, gapD: 4.5 } },
      B: { stem: 26, mitreR: 0.5, mitreH: [13, 19], belly: 0.8, tipW: 0.4, finial: 3.2 },
      N: { id: 'swirl', top: 13 }, P: { stem: 14, ball: 10, collar: { kind: 'torus', r: 0.52, h: 4 } } } },
  { id: 'pixel', name: 'Pixel', tags: ['pixel', 'fun'], look: 'pixel art: the shapes drawn on a 4-unit grid, one-cell outline, light from the left',
    o: { render: 'pixel', px: 4, pal: 'pixel', W: 1.05, base: { tiers: [[1, 6], [0.8, 4]], round: 0 }, waist: 0.4, stemK: 0.4,
      collar: { kind: 'disc', r: 0.62, h: 4, round: 0 },
      K: { stem: 22, body: 18, flare: 0.6, headR: 0.6, rim: 0, dome: 4, cross: { w: 6, arm: 10, armH: 6, h: 18, armY: 0.4 } },
      Q: { stem: 22, body: 19, flare: 0.6, headR: 0.72, rim: 0, n: 4, tipH: 10, lean: 2, peak: 2, tipBall: 0, topBall: 0 },
      R: { tower: 22, foot: 0.68, neck: 0.6, top: 0.8, cren: { h: 9, gapD: 6, merlons: 3, gap: 7 } },
      B: { stem: 22, mitreR: 0.54, mitreH: [12, 18], finial: 4 },
      N: { id: 'classic', top: 13 }, P: { stem: 12, ball: 11, neck: 0.36 } } },
  { id: 'bit', name: 'Bit', tags: ['pixel', 'fun', 'colour'], look: 'coarse arcade sprites: cream and purple, two-cell cross, three-spike crown, big-eyed knight',
    o: { render: 'pixel', px: 5, pal: 'arcade', W: 1.05, base: { tiers: [[1, 7]], round: 3 }, waist: 0.44, stemK: 0.5,
      collar: { kind: 'disc', r: 0.66, h: 5, round: 0 },
      K: { stem: 20, body: 16, headR: 0.64, rim: 0, dome: 4, cross: { w: 10, arm: 15, armH: 9, h: 26, armY: 0.38 } },
      Q: { stem: 24, body: 16, headR: 0.74, rim: 0, n: 4, tipH: 15, lean: 3, peak: 3, tipBall: 0, topBall: 0 },
      R: { tower: 20, foot: 0.7, neck: 0.62, top: 0.82, lip: 5, cren: { h: 10, gapD: 6, merlons: 3, gap: 8 } },
      B: { stem: 14, mitreR: 0.6, mitreH: [15, 19], tip: 'round', finial: 4, slit: 'vert' },
      N: { id: 'toy', top: 14 }, P: { stem: 12, ball: 12, neck: 0.36 } } },
  { id: 'neon', name: 'Neon', tags: ['dark', 'colour', 'modern'], look: 'night-club glow: double neon lines, pink on near-black and indigo on white, slim modern shapes',
    o: { render: 'inline', pal: 'neon', sw: 1.8, W: 0.94, base: { tiers: [[1, 4], [0.78, 3]], round: 2 }, waist: 0.26, stemK: 0.3,
      collar: { kind: 'torus', r: 0.56, h: 4 },
      K: { stem: 30, body: 20, flare: 0.5, headR: 0.56, rim: 0, dome: 5, cross: { w: 4.6, arm: 9, armH: 4.6, h: 15, armY: 0.42 } },
      Q: { stem: 30, body: 20, flare: 0.5, headR: 0.66, rim: 0, n: 8, tipH: 8, lean: 2.5, drop: 0.2, peak: 2, tipBall: 2, topBall: 3.6 },
      R: { tower: 27, foot: 0.6, neck: 0.52, top: 0.7, turret: 1.06, turretH: 4, lip: 0, cren: { h: 9, gapD: 5, merlons: 3, gap: 5 } },
      B: { stem: 28, mitreR: 0.46, mitreH: [12, 19], belly: 0.5, tipW: 0.2, finial: 3, slit: 'vert' },
      N: { id: 'slim', top: 13 }, P: { stem: 15, ball: 9, head: 'disc', collar: { kind: 'torus', r: 0.5, h: 3.4 } } } },
  // simple sets: one idea each, drawn from profile parts (P.prof) instead of the Staunton recipe
  { id: 'bold', name: 'Bold', tags: ['simple', 'flat'], look: 'bold silhouettes: one solid fill, a thick even outline, no inner lines',
    o: { render: 'flat', pal: 'bold', sw: 4.4, K: { stem: 34, cross: { w: 8, arm: 13, armH: 8, h: 20, armY: 0.42 } },
      Q: { stem: 32, n: 6, tipH: 10, lean: 2, drop: 0, peak: 0, tipBall: 3.2, topBall: 0 }, R: { tower: 26, cren: { h: 10, gapD: 6, merlons: 3, gap: 7, top: 'square' } },
      B: { stem: 12 }, N: { id: 'plain', top: 25, w: 1.04 }, P: { stem: 14, ball: 12 },
      prof: {
        K: [['S', 27], ['U', 5], ['C', 12, 9, 0.8], ['L', 9, 'K.stem'], ['C', 17, 10, -0.7], ['cross']],
        Q: [['S', 27], ['U', 5], ['C', 12, 9, 0.8], ['L', 9, 'Q.stem'], ['C', 19, 12, -0.7], ['crown']],
        R: [['S', 27], ['U', 5], ['C', 18, 6, 0.8], ['U', 'R.tower'], ['S', 22], ['U', 5], ['cren']],
        B: [['S', 25], ['U', 5], ['C', 10, 8, 0.8], ['L', 8, 'B.stem'], ['C', 17, 14, 0.55], ['tip', 20, 'ogive'], ['new', 2], ['O', 4.5]],
        N: [['S', 27], ['U', 7]],
        P: [['S', 22], ['U', 5], ['C', 10, 7, 0.8], ['L', 8, 'P.stem'], ['O', 'P.ball']] } } },
  { id: 'capsule', name: 'Capsule', tags: ['simple', 'round'], look: 'soft and round: every piece stacked from capsules and balls',
    o: { render: 'flat', pal: 'plum', sw: 3, K: { stem: 40, cross: { h: 22 } }, Q: { stem: 40, n: 6, tipH: 5, lean: 0, drop: 0, peak: 0, valH: 1, tipBall: 4, topBall: 4.6 },
      R: { tower: 28, cren: { h: 6, gapD: 3.5, merlons: 3, gap: 4.5, top: 'round', ph: 3.5 } }, B: { stem: 14 }, N: { id: 'round', top: 27, w: 1.02 }, P: { stem: 16, ball: 12 },
      prof: {
        K: [['R', 26, 10, 5], ['new', 1], ['R', 12, 'K.stem', 6], ['new', 1], ['R', 15, 8, 4], ['new', 1], ['R', 3.8, 'K.cross.h', 3.8], ['new', 14], ['R', 10, 7, 3.5]],
        Q: [['R', 26, 10, 5], ['new', 1], ['R', 14, 'Q.stem', 7], ['new', 1], ['R', 22, 9, 4.5], ['S', 18], ['crown']],
        R: [['R', 26, 10, 5], ['new', 1], ['R', 18, 'R.tower', 7], ['new', 1], ['R', 23, 7, 2.5], ['cren']],
        B: [['R', 25, 10, 5], ['new', 1], ['R', 9, 'B.stem', 4.5], ['new', 1.5], ['C', 11.5, 12], ['tip', 22, 'round'], ['new', 1.5], ['O', 4.5]],
        N: [['R', 26, 10, 5]],
        P: [['R', 21, 9, 4.5], ['new', 1], ['R', 9, 'P.stem', 4.5], ['new', 1.5], ['O', 'P.ball']] } } },
  { id: 'block', name: 'Block', tags: ['simple', 'block'], look: 'square cut: straight lines and right angles only',
    o: { render: 'flat', pal: 'chalk', sw: 2.6, K: { stem: 38, cross: { w: 7, arm: 12, armH: 7, h: 20, armY: 0.42 } }, Q: { stem: 38 },
      R: { tower: 27, cren: { h: 9, gapD: 5.5, merlons: 3, gap: 6, top: 'square' } }, B: { stem: 18 }, N: { id: 'block', top: 27 }, P: { stem: 20 },
      prof: {
        K: [['S', 26], ['U', 7], ['S', 21], ['U', 4], ['S', 10], ['U', 'K.stem'], ['S', 17], ['U', 8], ['cross']],
        Q: [['S', 26], ['U', 7], ['S', 21], ['U', 4], ['S', 10], ['U', 'Q.stem'], ['S', 18], ['U', 5], ['S', 20], ['U', 9], ['S', 14], ['U', -5], ['S', 6], ['U', 13], ['S', 0]],
        R: [['S', 26], ['U', 7], ['S', 21], ['U', 4], ['S', 17], ['U', 'R.tower'], ['S', 21], ['U', 5], ['cren']],
        B: [['S', 25], ['U', 7], ['S', 20], ['U', 4], ['S', 8], ['U', 'B.stem'], ['S', 15], ['U', 10], ['S', 11], ['U', 9], ['S', 7], ['U', 8], ['S', 3], ['U', 6], ['S', 0]],
        N: [['S', 26], ['U', 7], ['S', 21], ['U', 4]],
        P: [['S', 21], ['U', 6], ['S', 16], ['U', 4], ['S', 6], ['U', 'P.stem'], ['S', 10], ['U', 16], ['S', 0]] } } },
  { id: 'line', name: 'Line', tags: ['simple', 'line'], look: 'line art: thin even strokes and a light fill, drawn like a clean icon',
    o: { render: 'flat', pal: 'ink', sw: 1.7, ringW: 1, K: { stem: 44, cross: { w: 5, arm: 9.5, armH: 5, h: 16, armY: 0.42 } },
      Q: { stem: 40, n: 8, tipH: 8, lean: 1.5, drop: 0, peak: 0, tipBall: 2, topBall: 3.6 }, R: { tower: 36, cren: { h: 8, gapD: 4.5, merlons: 3, gap: 5, top: 'square' } },
      B: { stem: 22 }, N: { id: 'arc', top: 27 }, P: { stem: 26, ball: 10 },
      prof: {
        K: [['R', 25, 4, 1.5], ['ring'], ['S', 12], ['L', 7, 'K.stem'], ['ring'], ['L', 15, 13], ['ring'], ['cross']],
        Q: [['R', 25, 4, 1.5], ['ring'], ['S', 12], ['L', 7, 'Q.stem'], ['ring'], ['L', 16, 14], ['ring'], ['crown']],
        R: [['R', 24, 4, 1.5], ['ring'], ['S', 16], ['L', 14, 'R.tower'], ['ring'], ['S', 18], ['U', 4], ['ring'], ['cren']],
        B: [['R', 23, 4, 1.5], ['ring'], ['S', 11], ['L', 6, 'B.stem'], ['ring'], ['C', 13, 13, 0.6], ['slit', 'diag'], ['tip', 19, 'ogive'], ['new', 1], ['O', 3.2]],
        N: [['R', 25, 4, 1.5]],
        P: [['R', 20, 4, 1.5], ['ring'], ['S', 11], ['L', 6.5, 'P.stem'], ['ring'], ['O', 'P.ball']] } } },
  { id: 'split', name: 'Split', tags: ['simple', 'flat'], look: 'two-tone: every piece split down the middle into a light and a dark half',
    o: { render: 'split', pal: 'duo', sw: 2.2, K: { stem: 50, cross: { w: 8, arm: 12, armH: 7, h: 19, armY: 0.42 } }, Q: { stem: 50, n: 6, tipH: 10, lean: 2, drop: 0, peak: 2, tipBall: 0, topBall: 0 },
      R: { tower: 35, cren: { h: 10, gapD: 5.5, merlons: 3, gap: 6, top: 'square' } }, B: { stem: 26 }, N: { id: 'wedge', top: 27 }, P: { stem: 28, ball: 9 },
      prof: {
        K: [['S', 27], ['U', 3], ['C', 8, 'K.stem', 0.8], ['S', 14], ['U', 5], ['cross']],
        Q: [['S', 27], ['U', 3], ['C', 8, 'Q.stem', 0.8], ['S', 16], ['U', 4], ['crown']],
        R: [['S', 27], ['U', 3], ['C', 17, 'R.tower', 0.7], ['S', 21], ['U', 4], ['cren']],
        B: [['S', 26], ['U', 3], ['C', 7, 'B.stem', 0.8], ['C', 13, 12, 0.6], ['tip', 16, 'ogive'], ['new', 1], ['O', 4]],
        N: [['S', 27], ['U', 3], ['C', 18, 6, 0.8]],
        P: [['S', 22], ['U', 3], ['C', 6, 'P.stem', 0.8], ['O', 'P.ball']] } } },
  { id: 'stencil', name: 'Stencil', tags: ['simple', 'flat'], look: 'stencil: solid straight-cut shapes with a few clean gaps',
    o: { render: 'stencil', pal: 'army', sw: 2.4, ringW: 1.9, K: { stem: 46, cross: { w: 8, arm: 13, armH: 8, h: 18, armY: 0.42 } },
      Q: { stem: 40, n: 6, tipH: 9, lean: 2, drop: 0, peak: 1, tipBall: 0, topBall: 0 }, R: { tower: 30, cren: { h: 10, gapD: 6, merlons: 3, gap: 6, top: 'square' } },
      B: { stem: 24 }, N: { id: 'stout', top: 27 }, P: { stem: 18, ball: 12 },
      prof: {
        K: [['S', 28], ['L', 25, 7], ['ring'], ['S', 18], ['L', 11, 'K.stem'], ['ring'], ['S', 16], ['U', 6], ['ring'], ['cross']],
        Q: [['S', 28], ['L', 25, 7], ['ring'], ['S', 18], ['L', 11, 'Q.stem'], ['ring'], ['L', 19, 12], ['crown']],
        R: [['S', 28], ['L', 25, 7], ['ring'], ['S', 21], ['L', 19, 'R.tower'], ['ring'], ['S', 23], ['U', 5], ['cren']],
        B: [['S', 26], ['L', 23, 7], ['ring'], ['S', 14], ['L', 9, 'B.stem'], ['ring'], ['C', 17, 14, 0.5], ['slit', 'diag'], ['tip', 18, 'point']],
        N: [['S', 28], ['L', 25, 7], ['ring']],
        P: [['S', 23], ['L', 20, 7], ['ring'], ['S', 12], ['L', 8, 'P.stem'], ['ring'], ['O', 'P.ball']] } } },
  { id: 'cutout', name: 'Cutout', tags: ['simple', 'flat'], look: 'cut paper: flat colour, a thin crisp edge and a soft shadow behind',
    o: { render: 'paper', pal: 'card', sw: 1.4, K: { stem: 36, cross: { w: 7, arm: 11, armH: 7, h: 18, armY: 0.4 } },
      Q: { stem: 36, n: 6, tipH: 9, lean: 2.5, drop: 0.2, peak: 0, tipBall: 2.6, topBall: 4 }, R: { tower: 26, cren: { h: 9, gapD: 5, merlons: 3, gap: 5.5, top: 'round', ph: 2.5 } },
      B: { stem: 16 }, N: { id: 'round', top: 27 }, P: { stem: 14, ball: 11 },
      prof: {
        K: [['R', 24, 8, 3], ['S', 11], ['C', 8, 'K.stem', 0.3], ['R', 16, 7, 3], ['C', 12, 8, -0.4], ['cross']],
        Q: [['R', 24, 8, 3], ['S', 11], ['C', 8, 'Q.stem', 0.3], ['R', 16, 6, 3], ['C', 18, 8, -0.5], ['crown']],
        R: [['R', 24, 8, 3], ['S', 16], ['U', 'R.tower'], ['R', 21, 6, 2.5], ['S', 19], ['cren']],
        B: [['R', 22, 8, 3], ['S', 10], ['C', 7, 'B.stem', 0.3], ['R', 12, 5, 2.5], ['S', 9], ['C', 14, 10, 0.6], ['tip', 18, 'ogive'], ['new', 1], ['O', 3.6]],
        N: [['R', 24, 8, 3]],
        P: [['R', 20, 8, 3], ['S', 9], ['C', 7, 'P.stem', 0.3], ['R', 11, 4, 2], ['S', 6], ['O', 'P.ball']] } } },
  { id: 'clear', name: 'Clear', tags: ['simple', 'material'], look: 'glass: a see-through tint with one bright highlight on round blown shapes',
    o: { render: 'glass', pal: 'ice', sw: 2, K: { stem: 16, cross: { w: 6, arm: 10, armH: 6, h: 17, armY: 0.42 } },
      Q: { stem: 14, n: 6, tipH: 8, lean: 1.5, drop: 0, peak: 0, tipBall: 2.2, topBall: 4 }, R: { tower: 29, cren: { h: 8, gapD: 4.5, merlons: 3, gap: 5, top: 'square' } },
      B: { stem: 18 }, N: { id: 'arc', top: 27, w: 1.06 }, P: { stem: 18, ball: 12 },
      prof: {
        K: [['R', 24, 5, 2.5], ['S', 5], ['U', 5], ['C', 16, 15, 0.55], ['C', 6, 15, -0.55], ['U', 'K.stem'], ['R', 10, 4, 2], ['cross']],
        Q: [['R', 24, 5, 2.5], ['S', 5], ['U', 5], ['C', 15, 14, 0.55], ['C', 6, 13, -0.55], ['U', 'Q.stem'], ['L', 15, 8], ['crown']],
        R: [['R', 24, 5, 2.5], ['S', 6], ['U', 3], ['C', 18, 7, 0.55], ['U', 'R.tower'], ['cren']],
        B: [['R', 22, 5, 2.5], ['S', 5], ['U', 'B.stem'], ['C', 14, 14, 0.55], ['tip', 22, 'ogive'], ['new', 1], ['O', 3.5]],
        N: [['R', 24, 7, 3]],
        P: [['R', 20, 5, 2.5], ['S', 5], ['U', 'P.stem'], ['O', 'P.ball']] } } },
  { id: 'alloy', name: 'Alloy', tags: ['simple', 'material'], look: 'machined metal: cool brushed shading, crisp edges, straight cylinders and chamfers',
    o: { render: 'metal', pal: 'steel', sw: 1.8, K: { stem: 36, cross: { w: 7, arm: 11, armH: 6, h: 18, armY: 0.42 } },
      Q: { stem: 40, n: 6, tipH: 9, lean: 0, drop: 0, peak: 0, tipBall: 0, topBall: 3.6 }, R: { tower: 26, cren: { h: 9, gapD: 5, merlons: 3, gap: 5, top: 'square' } },
      B: { stem: 20 }, N: { id: 'wedge', top: 27 }, P: { stem: 20, ball: 10 },
      prof: {
        K: [['S', 24], ['L', 27, 3], ['U', 4], ['L', 24, 3], ['S', 9], ['U', 'K.stem'], ['L', 13, 4], ['U', 6], ['L', 10, 3], ['cross']],
        Q: [['S', 24], ['L', 27, 3], ['U', 4], ['L', 24, 3], ['S', 9], ['U', 'Q.stem'], ['L', 15, 6], ['U', 4], ['crown']],
        R: [['S', 24], ['L', 27, 3], ['U', 4], ['L', 24, 3], ['S', 16], ['U', 'R.tower'], ['L', 19, 3], ['U', 4], ['cren']],
        B: [['S', 23], ['L', 26, 3], ['U', 4], ['L', 23, 3], ['S', 8], ['U', 'B.stem'], ['L', 13, 5], ['U', 12], ['L', 0, 16]],
        N: [['S', 24], ['L', 27, 3], ['U', 4], ['L', 24, 3]],
        P: [['S', 21], ['L', 24, 3], ['U', 3], ['L', 21, 3], ['S', 7], ['U', 'P.stem'], ['O', 'P.ball']] } } },
  { id: 'maple', name: 'Maple', tags: ['simple', 'material'], look: 'warm wood: soft grain shading on plain turned shapes with ball tops',
    o: { render: 'wood', pal: 'maple', sw: 1.8, K: { stem: 28, cross: { w: 5, arm: 8.5, armH: 5, h: 13, armY: 0.42 } },
      Q: { stem: 18 }, R: { tower: 30, cren: { h: 7, gapD: 4, merlons: 3, gap: 4.5, top: 'square' } }, B: { stem: 12 }, N: { id: 'round', top: 27, w: 0.98 }, P: { stem: 12, ball: 11 },
      prof: {
        K: [['R', 23, 6, 3], ['C', 9, 12, 0.8], ['U', 'K.stem'], ['C', 14, 9, 0.55], ['C', 5, 9, -0.55], ['cross']],
        Q: [['R', 23, 6, 3], ['C', 9, 12, 0.8], ['U', 'Q.stem'], ['C', 17, 10, 0.55], ['C', 5, 10, -0.55], ['new', 1], ['O', 7]],
        R: [['R', 24, 6, 3], ['C', 15, 6, 0.8], ['U', 'R.tower'], ['S', 19], ['U', 3], ['cren']],
        B: [['R', 22, 6, 3], ['C', 8, 11, 0.8], ['U', 'B.stem'], ['C', 13, 10, 0.55], ['tip', 17, 'round'], ['new', 1], ['O', 3.5]],
        N: [['R', 23, 6, 3], ['C', 18, 4, 0.8]],
        P: [['R', 20, 6, 3], ['C', 7, 9, 0.8], ['U', 'P.stem'], ['O', 'P.ball']] } } },
  { id: 'reed', name: 'Reed', tags: ['simple', 'minimal'], look: 'tall and slim: thin straight stems and small clear tops, almost nothing else',
    o: { render: 'flat', pal: 'reed', sw: 2, K: { stem: 53, cross: { w: 5, arm: 9, armH: 5, h: 16, armY: 0.42 } }, Q: { stem: 49, n: 6, tipH: 8, lean: 1.5, drop: 0, peak: 0, tipBall: 2.2, topBall: 3 },
      R: { tower: 38, cren: { h: 8, gapD: 4.5, merlons: 3, gap: 3.5, top: 'square' } }, B: { stem: 40 }, N: { id: 'arc', top: 27, w: 0.62 }, P: { stem: 29, ball: 8 },
      prof: {
        K: [['R', 15, 4, 2], ['S', 5], ['U', 'K.stem'], ['S', 8], ['U', 3], ['cross']],
        Q: [['R', 15, 4, 2], ['S', 5], ['U', 'Q.stem'], ['L', 10, 6], ['crown']],
        R: [['R', 15, 4, 2], ['S', 6], ['U', 'R.tower'], ['S', 12], ['U', 3], ['cren']],
        B: [['R', 15, 4, 2], ['S', 5], ['U', 'B.stem'], ['C', 10, 7, 0.5], ['tip', 14, 'ogive']],
        N: [['R', 15, 4, 2]],
        P: [['R', 13, 4, 2], ['S', 5], ['U', 'P.stem'], ['O', 'P.ball']] } } },
  { id: 'diagram', name: 'Diagram', tags: ['simple', 'classic'], look: 'printed diagram: black and white, a clean classic outline, white lines on the black pieces',
    o: { render: 'flat', pal: 'print', sw: 2.2, ringW: 0.8, K: { stem: 36, cross: { w: 5, arm: 9.5, armH: 5, h: 15, armY: 0.42 } },
      Q: { stem: 32, n: 8, tipH: 7, lean: 1.5, drop: 0.1, peak: 1, tipBall: 2, topBall: 3.6 }, R: { tower: 25, cren: { h: 9, gapD: 5, merlons: 3, gap: 5, top: 'square' } },
      B: { stem: 20 }, N: { id: 'classic', top: 27 }, P: { stem: 19, ball: 9.5 },
      prof: {
        K: [['S', 27], ['U', 5], ['ring'], ['S', 22], ['U', 3], ['ring'], ['C', 9, 'K.stem', 0.7], ['ring'], ['S', 15], ['U', 3], ['ring'], ['S', 10], ['C', 16, 14, -0.8], ['ring'], ['cross']],
        Q: [['S', 27], ['U', 5], ['ring'], ['S', 22], ['U', 3], ['ring'], ['C', 9, 'Q.stem', 0.7], ['ring'], ['S', 15], ['U', 3], ['ring'], ['S', 10], ['C', 18, 15, -0.8], ['ring'], ['crown']],
        R: [['S', 27], ['U', 5], ['ring'], ['S', 22], ['U', 3], ['ring'], ['C', 16, 6, 0.7], ['U', 'R.tower'], ['ring'], ['S', 20], ['U', 4], ['ring'], ['cren']],
        B: [['S', 25], ['U', 5], ['ring'], ['S', 20], ['U', 3], ['ring'], ['C', 8, 'B.stem', 0.7], ['ring'], ['S', 13], ['U', 3], ['ring'], ['S', 8], ['C', 14, 10, 0.6], ['slit', 'cross'], ['tip', 16, 'ogive'], ['new', 1], ['O', 3]],
        N: [['S', 27], ['U', 5], ['ring'], ['S', 22], ['U', 3]],
        P: [['S', 22], ['U', 5], ['ring'], ['S', 18], ['U', 3], ['ring'], ['C', 7, 'P.stem', 0.7], ['ring'], ['S', 12], ['U', 3], ['ring'], ['S', 6], ['O', 'P.ball']] } } },
];
function family(f) { const P = merge(DEF, f.o || {}); P.id = f.id; return P; }

function build(P) {   // full param object -> { files: { 'wK.svg': text, ... 12 }, geo: pieces by letter }
  const files = {}, geo = {};
  for (const t of 'KQRBNP') { const pc = P.prof && P.prof[t] && t !== 'N' ? profile(P, P.prof[t]) : BUILD[t](P); geo[t] = pc; for (const c of 'wb') files[c + t + '.svg'] = svgFor(pc, c, P); }
  return { files, geo };
}

// ---- for the in-app maker: the controls come from these lists
const RENDERS = [{ id: 'shade', name: 'Shaded' }, { id: 'flat', name: 'Flat' }, { id: 'inline', name: 'Double line' }, { id: 'facet', name: 'Half shaded' }, { id: 'pixel', name: 'Pixel' },
  { id: 'split', name: 'Two-tone' }, { id: 'stencil', name: 'Stencil' }, { id: 'paper', name: 'Cut paper' }, { id: 'glass', name: 'Glass' }, { id: 'metal', name: 'Metal' }, { id: 'wood', name: 'Wood' }];
const pick = (...a) => a.map(([id, name]) => ({ id, name }));
// key = dot path into P; group = which piece it changes ('All' = every piece); a pick knob has options instead of min/max
const KNOBS = [
  { key: 'W', label: 'Overall width', group: 'All', min: 0.8, max: 1.15, step: 0.01 },
  { key: 'sw', label: 'Outline width', group: 'All', min: 1.2, max: 4.6, step: 0.1 },
  { key: 'base.r', label: 'Base width', group: 'All', min: 24, max: 36, step: 1 },
  { key: 'base.round', label: 'Base roundness', group: 'All', min: 0, max: 3.4, step: 0.2 },
  { key: 'waist', label: 'Waist', group: 'All', min: 0.22, max: 0.46, step: 0.01 },
  { key: 'stemK', label: 'Stem curve', group: 'All', min: 0, max: 0.9, step: 0.05 },
  { key: 'collar.kind', label: 'Collar', group: 'All', options: pick(['disc', 'Disc'], ['torus', 'Round'], ['double', 'Double'], ['none', 'None']) },
  { key: 'collar.h', label: 'Collar size', group: 'All', min: 2.5, max: 6, step: 0.5 },
  { key: 'px', label: 'Pixel size', group: 'All', min: 3, max: 6, step: 1 },
  { key: 'K.stem', label: 'King height', group: 'K', min: 14, max: 56, step: 1 },
  { key: 'K.cross.h', label: 'King cross height', group: 'K', min: 10, max: 26, step: 0.5 },
  { key: 'Q.stem', label: 'Queen height', group: 'Q', min: 14, max: 52, step: 1 },
  { key: 'Q.n', label: 'Crown points', group: 'Q', min: 4, max: 12, step: 2 },
  { key: 'Q.tipH', label: 'Crown tip height', group: 'Q', min: 4, max: 16, step: 0.5 },
  { key: 'R.tower', label: 'Rook height', group: 'R', min: 16, max: 40, step: 1 },
  { key: 'R.cren.merlons', label: 'Rook merlons', group: 'R', min: 2, max: 4, step: 1 },
  { key: 'B.stem', label: 'Bishop height', group: 'B', min: 10, max: 42, step: 1 },
  { key: 'B.slit', label: 'Bishop slit', group: 'B', options: pick(['diag', 'Diagonal'], ['vert', 'Vertical'], ['cross', 'Cross'], ['none', 'None']) },
  { key: 'N.id', label: 'Knight head', group: 'N', options: pick(['classic', 'Classic'], ['slim', 'Slim'], ['toy', 'Toy'], ['geo', 'Angular'], ['swirl', 'Swirl'], ['spiky', 'Spiky'], ['stepped', 'Stepped'], ['plain', 'Plain'], ['noble', 'Noble'], ['stout', 'Stout'], ['round', 'Round'], ['block', 'Block'], ['wedge', 'Wedge'], ['arc', 'Arc']) },
  { key: 'N.top', label: 'Knight height', group: 'N', min: 10, max: 28, step: 1, invert: true },   // N.top is the y of the head's top: smaller = taller, so the slider runs the other way
  { key: 'P.stem', label: 'Pawn height', group: 'P', min: 8, max: 30, step: 1 },
  { key: 'P.ball', label: 'Pawn ball size', group: 'P', min: 7, max: 12, step: 0.5 },
];
const get = (P, key) => key.split('.').reduce((o, k) => o?.[k], P);
const set = (P, key, v) => { const o = JSON.parse(JSON.stringify(P)), ks = key.split('.'); ks.slice(0, -1).reduce((x, k) => x[k] = x[k] || {}, o)[ks[ks.length - 1]] = v; return o; };   // returns a copy

const api = { Lathe, mirrorPath, KNIGHTS, BUILD, PALS, GRADS, DEF, FAMILIES, RENDERS, KNOBS, CX, Y0, hex, mix, flatten, inPolys, pixelGrid, svgFor, profile, merge, family, build, get, set };
if (typeof module !== 'undefined') module.exports = api; else window.PieceMaker = api;
})();
