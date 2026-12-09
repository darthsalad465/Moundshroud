/* Gambit Road (forked from Middle Watch's engine). */
/* Gambit Road — palette: a chess set. The family names are kept from the engine,
 * but the colours are new: moss = baize green, slate = ebony, ember = brass,
 * parch = ivory, violet = claret, wood = walnut, stone = marble. */
window.GR = window.GR || {};
GR.PAL = {
  ink: '#0e0c0b', ink2: '#24201c', white: '#fbf7ec', red: '#b5333b', red2: '#6e1c22',
  moss0: '#0f2a22', moss1: '#1a3d32', moss2: '#285444', moss3: '#3c705a', moss4: '#79a88a',
  slate0: '#121418', slate1: '#1f2329', slate2: '#323843', slate3: '#58606e', slate4: '#9aa2b0',
  ember0: '#43300f', ember1: '#7c5b1e', ember2: '#b08a35', ember3: '#d8b45e', ember4: '#f1dc9c',
  parch0: '#968a70', parch1: '#cbbf9f', parch2: '#e6dcc2', parch3: '#f6f0df',
  violet0: '#1c090e', violet1: '#3a101d', violet2: '#661d30', violet3: '#9c3a50', violet4: '#d98293',
  wood0: '#2b1a10', wood1: '#4f301c', wood2: '#784e2f', wood3: '#ab7d4c',
  stone0: '#2f2f33', stone1: '#4c4c52', stone2: '#77777d', stone3: '#a5a5a9', stone4: '#d2d2d4',
  dirt0: '#4d3b26', dirt1: '#6d5638', dirt2: '#8c724c', dirt3: '#ad966b',
  ghost: '#a9d8c6', ghost2: '#5e9c86',
  skin: ['#efd9b8', '#d6b48a', '#a5794c', '#6a4a2c']
};

/* Gambit Road — original procedural pixel art.
 * Everything visual in the game is generated here at boot: tiles, walking
 * characters, battle monsters, portraits, and item/intent icons.
 * Nothing is loaded from image files, so the game runs offline from disk. */
(function () {
  const P = GR.PAL;
  const TS = 16;

  function cv(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    return [c, x];
  }
  function rng(seed) {
    let s = (seed * 2654435761) >>> 0 || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return (s % 100000) / 100000; };
  }

  /* A tiny pixel painter with shape helpers and an auto-outline pass. */
  function Painter(w, h) {
    const [c, x] = cv(w, h);
    const p = {
      c, x, w, h,
      px(X, Y, col) { if (col) { x.fillStyle = col; x.fillRect(X | 0, Y | 0, 1, 1); } return p; },
      rect(X, Y, W, H, col) { x.fillStyle = col; x.fillRect(X | 0, Y | 0, W | 0, H | 0); return p; },
      ell(cx, cy, rx, ry, col) {
        x.fillStyle = col;
        for (let j = Math.floor(cy - ry); j <= Math.ceil(cy + ry); j++)
          for (let i = Math.floor(cx - rx); i <= Math.ceil(cx + rx); i++) {
            const dx = (i + 0.5 - cx) / (rx + 0.01), dy = (j + 0.5 - cy) / (ry + 0.01);
            if (dx * dx + dy * dy <= 1) x.fillRect(i, j, 1, 1);
          }
        return p;
      },
      line(x0, y0, x1, y1, col) {
        x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
        const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
        let err = dx + dy; x.fillStyle = col;
        for (;;) {
          x.fillRect(x0, y0, 1, 1);
          if (x0 === x1 && y0 === y1) break;
          const e2 = 2 * err;
          if (e2 >= dy) { err += dy; x0 += sx; }
          if (e2 <= dx) { err += dx; y0 += sy; }
        }
        return p;
      },
      speck(cols, n, r, X = 0, Y = 0, W = w, H = h) {
        for (let i = 0; i < n; i++) p.px(X + Math.floor(r() * W), Y + Math.floor(r() * H), cols[Math.floor(r() * cols.length)]);
        return p;
      },
      outline(col = P.ink) {
        const d = x.getImageData(0, 0, w, h), a = d.data, add = [];
        const op = (i, j) => i >= 0 && j >= 0 && i < w && j < h && a[(j * w + i) * 4 + 3] > 40;
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++)
          if (!op(i, j) && (op(i - 1, j) || op(i + 1, j) || op(i, j - 1) || op(i, j + 1))) add.push([i, j]);
        x.fillStyle = col; add.forEach(([i, j]) => x.fillRect(i, j, 1, 1));
        return p;
      },
      shade(col, fromY) { // darken lower part for volume
        const d = x.getImageData(0, 0, w, h), a = d.data;
        x.fillStyle = col;
        for (let j = fromY; j < h; j++) for (let i = 0; i < w; i++) if (a[(j * w + i) * 4 + 3] > 200 && ((i + j) % 2 === 0)) x.fillRect(i, j, 1, 1);
        return p;
      }
    };
    return p;
  }

  /* ------------------------------------------------------------------ tiles */
  const T = {};
  const base = {
    grass(p, r) { p.rect(0, 0, 16, 16, P.moss2); for (let y = 1; y < 16; y += 4) p.rect(0, y, 16, 1, 'rgba(0,0,0,.06)'); p.speck([P.moss3, P.moss1], 6, r); },
    stone(p, r) {
      p.rect(0, 0, 16, 16, P.stone1);
      p.rect(0, 0, 16, 1, P.stone0).rect(0, 8, 16, 1, P.stone0).rect(0, 0, 1, 8, P.stone0).rect(8, 8, 1, 8, P.stone0);
      p.speck([P.stone2, P.stone0], 10, r);
    },
    dfloor(p, r) {
      p.rect(0, 0, 16, 16, P.slate0).rect(1, 1, 7, 7, '#232c3d').rect(9, 9, 6, 6, '#232c3d');
      p.speck([P.stone0, P.slate1], 12, r);
    },
    wood(p, r) {
      p.rect(0, 0, 16, 16, P.wood2);
      for (let y = 3; y < 16; y += 4) p.rect(0, y, 16, 1, P.wood1);
      p.px(r() * 15 | 0, 1 + (r() * 2 | 0), P.wood1).px(r() * 15 | 0, 9, P.wood3).speck([P.wood3], 4, r);
    }
  };
  T['.'] = (p, r) => base.grass(p, r);
  T[','] = (p, r) => { base.grass(p, r); const c = [P.parch3, P.ember3]; for (let i = 0; i < 3; i++) { const X = 2 + r() * 11 | 0, Y = 2 + r() * 11 | 0, k = c[i % 2]; p.px(X + 1, Y, k).px(X, Y + 1, k).px(X + 2, Y + 1, k).px(X + 1, Y + 2, k).px(X + 1, Y + 1, P.ember1); } };
  T['"'] = (p, r) => { base.grass(p, r); for (let i = 0; i < 5; i++) { const X = 1 + r() * 13 | 0, Y = 3 + r() * 10 | 0; p.rect(X, Y, 3, 1, P.moss1).px(X + 1, Y - 1, P.moss3); } };
  T[':'] = (p, r) => { p.rect(0, 0, 16, 16, P.dirt1).speck([P.dirt2, P.dirt2, P.dirt0, P.stone2], 20, r); };
  T['c'] = (p, r) => {   // polished marble flagstone with a vein
    p.rect(0, 0, 16, 16, P.stone3).rect(0, 15, 16, 1, P.stone1).rect(15, 0, 1, 16, P.stone1).rect(0, 0, 16, 1, P.stone4);
    let X = r() * 16 | 0, Y = 0; while (Y < 16) { p.px(X, Y, P.stone2); X = Math.max(0, Math.min(15, X + ((r() * 3) | 0) - 1)); Y++; }
    p.speck([P.stone4], 3, r);
  };
  T['T'] = (p, r) => {
    base.grass(p, r);
    p.ell(8, 15, 5, 1.5, 'rgba(0,0,0,.3)').rect(5, 12, 6, 3, P.parch1).rect(5, 12, 6, 1, P.parch3).rect(6, 15, 4, 1, P.parch0).rect(7, 8, 2, 4, P.wood1);
    p.ell(8, 6, 6, 5.6, P.moss0).ell(8, 6, 5.4, 5, P.moss1).ell(7, 5, 3.6, 3.2, P.moss3).px(6, 3, P.moss4).px(5, 4, P.moss4);
  };
  T['B'] = (p, r) => { base.grass(p, r); p.rect(2, 7, 12, 8, P.moss0).rect(3, 7, 10, 7, P.moss1).rect(3, 7, 10, 2, P.moss3).px(4, 7, P.moss4); if (r() < .5) p.px(10, 11, P.ember3).px(6, 12, P.ember3); };
  T['r'] = (p, r) => { T[p.under || '.'](p, r); p.ell(8, 10, 6, 4.6, P.stone0).ell(8, 10, 5.4, 4, P.stone2).ell(7, 9, 3, 2, P.stone3).px(10, 12, P.stone1).px(11, 11, P.stone1); };
  T['~'] = (p, r, f) => {
    p.rect(0, 0, 16, 16, P.slate2).speck([P.slate1], 10, r);
    for (let j = 0; j < 4; j++) { const X = ((j * 5 + f * 2) % 16), Y = j * 4 + 1; p.rect(X, Y, 4, 1, P.slate3).px((X + 4) % 16, Y, P.slate4); }
  };
  T['z'] = (p, r, f) => {
    p.rect(0, 0, 16, 16, '#2a3324').speck([P.moss0, P.violet1, '#384530'], 26, r);
    const b = [[3, 4], [11, 9], [6, 12]][f % 3]; p.ell(b[0], b[1], 1.5, 1.5, P.moss3).px(b[0] - 1, b[1] - 1, P.moss4);
  };
  T['y'] = (p, r) => { p.rect(0, 0, 16, 16, P.moss1).speck([P.slate1, '#2a3324'], 18, r); for (let i = 0; i < 6; i++) { const X = 1 + r() * 14 | 0, Y = 2 + r() * 8 | 0; p.rect(X, Y, 1, 5, P.moss3).px(X, Y - 1, P.parch1); } };
  T['='] = (p, r) => { p.rect(0, 0, 16, 16, P.slate1); for (let y = 0; y < 16; y += 4) p.rect(1, y, 14, 3, P.wood2).rect(1, y + 2, 14, 1, P.wood1).px(3 + (y % 8), y, P.wood3); p.rect(0, 0, 1, 16, P.wood0).rect(15, 0, 1, 16, P.wood0); };
  T['R'] = (p, r) => {
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) p.rect(i * 4, j * 4, 4, 4, (i + j) % 2 ? P.slate1 : P.wood1).rect(i * 4, j * 4 + 3, 4, 1, 'rgba(0,0,0,.35)');
    p.rect(0, 0, 16, 1, 'rgba(255,255,255,.08)');
  };
  T['H'] = (p, r) => {
    p.rect(0, 0, 16, 16, P.parch2);
    for (let j = 0; j < 4; j++) { p.rect(0, j * 4 + 3, 16, 1, P.parch0); for (let i = (j % 2) * 4; i < 16; i += 8) p.rect(i, j * 4, 1, 3, P.parch0); }
    p.rect(0, 0, 16, 1, P.parch3);
    if (r() < .55) { p.rect(5, 4, 6, 9, P.ink2).ell(8, 4.5, 3, 2.5, P.ink2).rect(6, 5, 4, 7, P.ember2).ell(8, 5, 2, 1.6, P.ember3).rect(8, 5, 1, 7, P.ink2).px(6, 5, P.ember4).rect(4, 13, 8, 1, P.stone2); }
  };
  const door = (p, r, open) => {
    T['H'](p, () => .9);
    p.rect(3, 6, 10, 10, P.ink2).ell(8, 6, 5, 4, P.ink2).rect(4, 6, 8, 10, open ? P.wood2 : P.wood1).ell(8, 6, 4, 3, open ? P.wood2 : P.wood1);
    p.rect(8, 3, 1, 13, P.wood0).ell(10.5, 11, 1.2, 1.2, P.ember3).px(10, 10, P.ember4).rect(2, 15, 12, 1, P.stone2);
  };
  T['D'] = (p, r) => door(p, r, true);
  T['d'] = (p, r) => door(p, r, false);
  T['f'] = (p, r) => { T[p.under || '.'](p, r); p.rect(2, 4, 2, 11, P.wood1).rect(12, 4, 2, 11, P.wood1).rect(0, 6, 16, 2, P.wood2).rect(0, 11, 16, 2, P.wood2).px(2, 4, P.wood3).px(12, 4, P.wood3); };
  T['w'] = (p, r) => { T['c'](p, r); p.ell(8, 9, 7, 6, P.stone0).ell(8, 9, 6, 5, P.stone2).ell(8, 9, 3.6, 3, P.slate1).px(7, 8, P.slate3).rect(1, 1, 1, 7, P.wood1).rect(14, 1, 1, 7, P.wood1).rect(1, 1, 14, 1, P.wood2); };
  T['m'] = (p, r) => {
    T['c'](p, r);
    p.rect(1, 8, 14, 7, P.wood1).rect(1, 8, 14, 2, P.wood3);
    for (let x = 0; x < 16; x += 4) { p.rect(x, 0, 2, 6, P.ember2).rect(x + 2, 0, 2, 6, P.parch3); }
    p.rect(0, 6, 16, 1, P.ember1).px(4, 7, P.red).px(5, 7, P.red).px(9, 7, P.moss4).px(11, 7, P.ember3);
  };
  T['s'] = (p, r) => { T[p.under || '.'](p, r); p.rect(7, 8, 2, 8, P.wood1).rect(2, 3, 12, 7, P.wood0).rect(3, 4, 10, 5, P.wood3).rect(4, 5, 8, 1, P.wood1).rect(4, 7, 6, 1, P.wood1); };
  T['G'] = (p, r) => { base.grass(p, r); p.ell(8, 15, 6, 2, P.moss0).rect(4, 6, 8, 9, P.stone0).rect(5, 5, 6, 10, P.stone2).ell(8, 6, 3, 2, P.stone2).rect(7, 7, 2, 6, P.stone1).rect(6, 8, 4, 1, P.stone1).px(5, 6, P.stone3); };
  T['#'] = (p, r) => { p.rect(0, 0, 16, 16, P.stone0); for (let j = 0; j < 4; j++) for (let i = -1; i < 3; i++) { const X = i * 8 + (j % 2 ? 4 : 0); p.rect(X + 1, j * 4 + 1, 6, 3, r() < .4 ? P.stone1 : P.stone2).px(X + 1, j * 4 + 1, P.stone3); } };
  T['X'] = (p, r) => { T['#'](p, r); for (let i = 0; i < 3; i++) p.ell(r() * 16, r() * 16, 2 + r() * 2, 1.5, P.moss2); p.line(4, 2, 7, 9, P.ink2); };
  T['_'] = (p, r) => base.stone(p, r);
  T['p'] = (p, r) => { base.stone(p, r); p.ell(8, 14, 6, 2, P.stone0).rect(4, 3, 8, 12, P.stone0).rect(5, 2, 6, 13, P.stone3).rect(9, 2, 2, 13, P.stone2).rect(3, 1, 10, 2, P.stone4).rect(4, 13, 8, 2, P.stone2); };
  T['v'] = (p, r, f, under) => {
    (under === 'o' ? base.dfloor : base.stone)(p, r);
    const glow = [P.violet3, P.violet4, P.violet3, P.violet2][f % 4];
    let X = r() * 6 + 2 | 0, Y = 1;
    while (Y < 15) { const nx = Math.max(1, Math.min(14, X + ((r() * 3) | 0) - 1)); p.px(X, Y, glow).px(nx, Y + 1, P.violet2); X = nx; Y += 2; }
    p.px(X, 14, P.violet4);
    if (f % 2) p.px(r() * 15 | 0, r() * 15 | 0, P.violet4);
  };
  T['%'] = (p, r, f, under) => { (under === 'o' ? base.dfloor : base.stone)(p, r); p.ell(6, 11, 4, 3, P.stone0).ell(6, 10, 3.4, 2.5, P.stone2).ell(11, 12, 3, 2, P.stone0).ell(11, 11, 2.4, 1.6, P.stone2).px(5, 9, P.stone3).px(8, 6, P.stone2).px(12, 7, P.stone1); };
  T['n'] = (p, r) => { base.grass(p, r); p.ell(8, 15, 7, 2, P.moss0); for (let y = 2; y < 15; y++) { const half = Math.floor((y - 2) * 0.55) + 1; p.rect(8 - half, y, half * 2, 1, y % 3 ? P.parch1 : P.parch0); } p.rect(7, 9, 2, 6, P.wood0).px(8, 1, P.wood1); };
  T['g'] = (p, r) => { p.rect(0, 0, 16, 16, P.ink); for (let x = 1; x < 16; x += 3) p.rect(x, 0, 1, 16, P.stone2); for (let y = 3; y < 16; y += 5) p.rect(0, y, 16, 1, P.stone1); p.rect(0, 15, 16, 1, P.stone0); };
  T['^'] = (p, r, f, under) => { p.rect(0, 0, 16, 16, P.ink); for (let i = 0; i < 4; i++) p.rect(1, i * 4, 14, 3, [P.stone2, P.stone1, P.stone0, P.slate0][i]); };
  T['F'] = (p, r) => base.wood(p, r);
  T['W'] = (p, r) => { p.rect(0, 0, 16, 16, P.wood0).rect(0, 0, 16, 10, '#6e5a44').speck(['#5f4c38'], 8, r, 0, 0, 16, 10).rect(0, 10, 16, 1, P.wood3).rect(0, 11, 16, 5, P.wood1); for (let x = 2; x < 16; x += 5) p.rect(x, 11, 1, 5, P.wood0); };
  T['W_top'] = (p) => { p.rect(0, 0, 16, 16, P.wood0).rect(0, 0, 16, 1, P.ink2); };
  T['t'] = (p, r) => { base.wood(p, r); p.rect(1, 3, 14, 8, P.wood0).rect(2, 3, 12, 6, P.wood3).rect(2, 11, 2, 4, P.wood0).rect(12, 11, 2, 4, P.wood0).rect(6, 4, 3, 3, P.parch3).px(7, 5, P.ember2).rect(10, 5, 2, 2, P.stone3); };
  T['k'] = (p, r) => { p.rect(0, 0, 16, 16, P.wood0).rect(1, 1, 14, 14, P.wood1); for (let y = 2; y < 15; y += 5) { p.rect(1, y + 4, 14, 1, P.wood0); for (let x = 2; x < 14; x += 2) p.rect(x, y, 2, 4, [P.red2, P.slate2, P.moss1, P.violet2, P.parch0][r() * 5 | 0]); } };
  T['b'] = (p, r) => { base.wood(p, r); p.rect(1, 1, 14, 15, P.wood0).rect(2, 2, 12, 4, P.parch3).rect(2, 6, 12, 9, P.ember1).rect(2, 6, 12, 1, P.ember2).px(4, 9, P.ember0).px(9, 12, P.ember0); };
  T['C'] = (p, r) => { base.wood(p, r); p.rect(0, 2, 16, 13, P.wood0).rect(0, 2, 16, 4, P.wood3).rect(0, 6, 16, 9, P.wood1).px(4, 3, P.parch3).px(5, 3, P.parch3).px(12, 3, P.ember3); };
  T['h'] = (p, r, f) => { p.rect(0, 0, 16, 16, P.stone1).rect(1, 1, 14, 14, P.stone2).rect(3, 5, 10, 11, P.ink); const fl = [[5, 9, 4], [7, 8, 5], [9, 10, 3]]; fl.forEach(([x, y, hgt], i) => { const o = (f + i) % 2; p.rect(x, y - o, 2, hgt + o, P.ember2).px(x, y - o, P.ember3).px(x + 1, y + 2, P.ember4); }); p.rect(3, 14, 10, 2, P.wood1); };
  T['o'] = (p, r) => base.dfloor(p, r);
  T['O'] = (p, r) => { p.rect(0, 0, 16, 16, '#141a26').speck([P.slate0, '#0e121b'], 14, r); };
  T['O_front'] = (p, r) => { p.rect(0, 0, 16, 16, P.slate0); for (let j = 0; j < 4; j++) for (let i = -1; i < 3; i++) { const X = i * 8 + (j % 2 ? 4 : 0); p.rect(X + 1, j * 4 + 1, 6, 3, r() < .5 ? P.slate1 : '#26324a').px(X + 1, j * 4 + 1, P.slate2); } p.rect(0, 0, 16, 1, '#0e121b'); if (r() < .3) p.rect(r() * 12 | 0, 6, 1, 6, P.moss1); };
  T['q'] = (p, r) => { p.rect(0, 0, 16, 16, P.slate0).rect(1, 1, 14, 15, P.stone0).rect(2, 2, 12, 14, P.stone1); for (let y = 3; y < 16; y += 4) for (let x = 3; x < 14; x += 4) p.px(x, y, P.stone3); p.rect(7, 8, 2, 3, P.ember3).px(7, 11, P.ember1); };
  T['a'] = (p, r, f) => { base.dfloor(p, r); p.rect(0, 4, 16, 12, P.stone1).rect(0, 4, 16, 2, P.stone3); const g = f % 2 ? P.violet4 : P.violet3; p.px(3, 9, g).px(4, 10, g).px(8, 8, g).px(12, 11, g).px(11, 10, g); };
  T[' '] = (p) => { p.rect(0, 0, 16, 16, P.ink); };

  /* --- Chapter Two tiles --- */
  T['P'] = (p, r) => {
    base.grass(p, r);
    p.ell(8, 15, 5, 1.5, 'rgba(0,0,0,.3)').rect(5, 13, 6, 2, P.parch1).rect(5, 13, 6, 1, P.parch3).rect(7, 11, 2, 2, P.wood1);
    for (let i = 0; i < 3; i++) { const w = 2 + i * 1.5, y = 1 + i * 3.5; p.ell(8, y + 2, w + 1, 2.4, P.moss0).ell(8, y + 2, w, 2, P.moss1).px(8 - (w | 0) + 1, y + 1, P.moss3); }
    p.px(8, 0, P.ember3);
  };
  T['J'] = (p, r) => {
    base.grass(p, r); p.rect(0, 0, 16, 16, 'rgba(40,30,30,.45)');
    for (let i = 0; i < 9; i++) { const x = r() * 16 | 0, y = r() * 16 | 0; p.line(x, y, x + 5 - (r() * 10 | 0), y + 6, P.wood0).line(x + 1, y, x + 6 - (r() * 10 | 0), y + 5, P.wood1); }
    for (let i = 0; i < 10; i++) p.px(r() * 16 | 0, r() * 16 | 0, i % 3 ? P.parch1 : P.red);
  };
  T['L'] = (p, r, f) => { p.rect(0, 0, 16, 16, P.slate3); for (let x = 0; x < 16; x += 2) { const o = (f * 4 + x * 3) % 16; p.rect(x, o, 1, 6, P.slate4).rect(x + 1, (o + 8) % 16, 1, 5, P.white); } p.rect(0, 0, 1, 16, P.slate1).rect(15, 0, 1, 16, P.slate1); };
  T['l'] = (p, r, f) => { T['L'](p, r, f); p.px(7, 9, P.ember4).px(8, 10, P.ember3); };
  T['e'] = (p, r) => { p.rect(0, 0, 16, 16, P.parch1).speck([P.parch2, P.parch0, P.dirt3], 22, r); if (r() < .3) p.px(r() * 15 | 0, r() * 15 | 0, P.white); };
  T['Y'] = (p, r, f) => { p.rect(0, 0, 16, 16, P.stone0).rect(1, 0, 14, 16, P.ember1).rect(2, 1, 12, 15, '#b8692a'); for (let y = 3; y < 16; y += 4) p.rect(2, y, 12, 1, P.ember0); p.ell(8, 8, 3, 3, P.ember3).px(8, 8, f % 2 ? P.violet4 : P.ink); };
  T['Q'] = (p, r, f) => { p.rect(0, 0, 16, 16, P.slate0).rect(1, 1, 14, 15, P.wood0).rect(2, 2, 12, 14, P.wood1); for (let y = 4; y < 16; y += 3) p.rect(3, y, 10, 1, P.parch0); p.rect(6, 7, 4, 4, P.violet2).px(7, 8, f % 2 ? P.violet4 : P.violet3); };
  T['x'] = (p, r) => { base.wood(p, r); p.rect(2, 4, 12, 10, P.wood0).rect(3, 5, 10, 7, P.parch2).rect(3, 9, 10, 3, P.violet3).rect(2, 3, 1, 12, P.wood2).rect(13, 3, 1, 12, P.wood2).px(5, 6, P.parch3); };

  const UNDER = { r: null, f: null, s: null, v: null, '%': null }; // filled per map biome in world.js
  const ANIM = { '~': 4, 'z': 3, 'v': 4, 'h': 2, 'a': 2, 'L': 4, 'l': 4, 'Y': 2, 'Q': 2 };
  const cache = {};
  /* getTile(ch, variant, frame, under) -> canvas (cached) */
  function getTile(ch, variant, frame, under) {
    const key = ch + '|' + variant + '|' + frame + '|' + (under || '');
    if (cache[key]) return cache[key];
    const fn = T[ch] || T[' '];
    const p = Painter(TS, TS);
    p.under = under;
    fn(p, rng(variant * 977 + ch.charCodeAt(0) * 131 + 7), frame, under);
    cache[key] = p.c;
    return p.c;
  }

  /* ------------------------------------------------------------- characters */
  const BODY = {
    down: [
      '................',
      '.....oooooo.....',
      '....ohhhhhho....',
      '...ohhhhhhhho...',
      '...ohhsssshho...',
      '...ohsessesho...',
      '....osssssso....',
      '....oaccccao....',
      '...occccccccо...'.replace('о', 'o'),
      '..oscccaacccso..',
      '..oscddddddcso..',
      '...oddddddddo...'
    ],
    up: [
      '................',
      '.....oooooo.....',
      '....ohhhhhho....',
      '...ohhhhhhhho...',
      '...ohhhhhhhho...',
      '...ohhhhhhhho...',
      '....ohhhhhho....',
      '....oaccccao....',
      '...occccccccо...'.replace('о', 'o'),
      '..oscccccccso...'.slice(0, 15) + '.',
      '..oscddddddcso..',
      '...oddddddddo...'
    ],
    right: [
      '................',
      '.....oooooo.....',
      '....ohhhhhho....',
      '...ohhhhhhhho...',
      '...ohhhhsssso...',
      '...ohhhssseso...',
      '....ohhsssssо...'.replace('о', 'o'),
      '.....occcao.....',
      '....occccccо....'.replace('о', 'o'),
      '....occcsaco....',
      '....occccsco....',
      '....odddddo.....'
    ]
  };
  const LEGS = {
    down: [['....odd..ddo....', '....obb..bbo....', '....oo....oo....'],
           ['....odd..ddo....', '....obb..oo.....', '....oo..........'],
           ['....odd..ddo....', '.....oo..bbo....', '..........oo....']],
    up: null,
    right: [['....odd.ddo.....', '....obb.bbo.....', '....oo..oo......'],
            ['...odd...ddo....', '...obb...bbo....', '...oo.....oo....'],
            ['.....oddddo.....', '.....obbbbo.....', '.....oo..oo.....']]
  };
  LEGS.up = LEGS.down;
  function drawPattern(x, rows, map, oy = 0, flip = false) {
    rows.forEach((row, j) => {
      for (let i = 0; i < 16; i++) {
        const ch = row[i]; const col = map[ch];
        if (!col) continue;
        x.fillStyle = col; x.fillRect(flip ? 15 - i : i, j + oy, 1, 1);
      }
    });
  }
  /* People are carved chess pieces on a round plinth: a turned body in their cloak colour,
   * a collar in their accent, a round head, and a top that says what they are:
   * crown (the heir), crenels (a helm), a mitre (a hat), a hood, or a band of hair.
   * opts: skin, hair, cloak, dark, accent, hood, beard, hat, helm, small, crown, glow */
  function makeChar(o) {
    const out = {}, cloak = o.cloak || P.parch1, dark = o.dark || P.wood1, acc = o.accent || P.ember3, skin = o.skin || P.skin[0];
    const draw = (dir, f) => {
      const p = Painter(16, 16), up = f === 1 ? 1 : 0, lean = f === 0 ? 0 : (f === 1 ? -1 : 1) * (dir === 'up' || dir === 'down' ? 0 : 1);
      const sm = o.small ? 2 : 0, by = up;
      // plinth
      p.ell(8, 13.6 - by, 5.6 - sm / 2, 1.9, dark).rect(3 + sm / 2, 12 - by, 10 - sm, 2, cloak).rect(3 + sm / 2, 12 - by, 10 - sm, 1, acc);
      // turned body, wider at the foot
      for (let y = 7 + sm; y < 12; y++) { const w = 2 + Math.round((y - 7 - sm) * 0.55); p.rect(8 - w + (y < 9 ? lean : 0), y - by, w * 2, 1, cloak).px(8 + w - 1 + (y < 9 ? lean : 0), y - by, dark).px(8 - w + 1 + (y < 9 ? lean : 0), y - by, 'rgba(255,255,255,.25)'); }
      // collar
      p.rect(5 + lean, 6 + sm - by, 6, 1, acc);
      // head
      const hx = 8 + lean, hy = 3.6 + sm - by;
      p.ell(hx, hy, 2.9, 2.7, skin).px(hx - 2, hy - 2, 'rgba(255,255,255,.45)');
      if (o.beard && dir !== 'up') p.rect(hx - (dir === 'down' ? 2 : dir === 'right' ? 0 : 3), hy + 1, dir === 'down' ? 4 : 3, 2, o.beard);
      // what sits on top
      if (o.crown) p.rect(hx - 3, hy - 4, 7, 2, P.ember3).px(hx - 3, hy - 5, P.ember3).px(hx, hy - 6, P.ember4).px(hx, hy - 5, P.ember3).px(hx + 3, hy - 5, P.ember3).px(hx, hy - 3, P.red);
      else if (o.helm) p.rect(hx - 3, hy - 4, 7, 3, P.stone3).rect(hx - 3, hy - 5, 2, 1, P.stone3).rect(hx + 2, hy - 5, 2, 1, P.stone3).rect(hx - 3, hy - 2, 7, 1, P.stone1);
      else if (o.hat) { p.rect(hx - 3, hy - 2, 7, 1, o.hat).rect(hx - 2, hy - 4, 5, 2, o.hat).rect(hx - 1, hy - 5, 3, 1, o.hat).px(hx, hy - 6, P.ember3).px(hx + 1, hy - 4, P.ink2); }
      else if (o.hood) p.ell(hx, hy - 1.2, 3.3, 2.4, cloak).px(hx, hy - 3, acc);
      else p.ell(hx, hy - 1.8, 2.9, 1.5, o.hair || dark);
      // eyes
      const ey = Math.round(hy + 0.3);
      if (dir === 'down') p.px(hx - 1, ey, o.eyes || P.ink).px(hx + 1, ey, o.eyes || P.ink);
      else if (dir === 'right') p.px(hx + 1, ey, o.eyes || P.ink).px(hx + 2, ey, o.eyes || P.ink);
      else if (dir === 'left') p.px(hx - 2, ey, o.eyes || P.ink).px(hx - 1, ey, o.eyes || P.ink);
      if (o.glow && dir !== 'up') p.px(dir === 'left' ? hx - 2 : hx + 1, ey, o.glow);
      p.outline(P.ink);
      const [c, x] = cv(16, 16);
      x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(4 + up, 15, 8 - up * 2, 1);
      x.drawImage(p.c, 0, 0);
      return c;
    };
    ['down', 'up', 'right', 'left'].forEach(dir => { out[dir] = [0, 1, 2].map(f => draw(dir, f)); });
    return out;
  }

  function makeGoat() {
    const out = {};
    const rowsR = [
      '................',
      '..........oo.o..',
      '.........oyyoyo.',
      '..........owwwo.',
      '.........owwewo.',
      '..oooooooowwwwo.',
      '.owwwwwwwwwwwo..',
      'owwwwwwwwwwwwo..',
      'owwwwwwwwwwwo...',
      '.owwwwwwwwwwo...',
      '..owo.owo.owo...',
      '..owo.owo.owo...',
      '..oko.oko.oko...'
    ];
    const map = { o: P.ink, w: P.parch3, y: P.ember3, e: P.ink, k: P.stone1 };
    ['right', 'left', 'down', 'up'].forEach(dir => {
      out[dir] = [0, 1, 2].map(f => {
        const [c, x] = cv(16, 16);
        x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(2, 14, 12, 2);
        drawPattern(x, rowsR, map, 2 + (f ? 1 : 0) - 1, dir === 'left');
        return c;
      });
    });
    return out;
  }

  function makeCat(col) {
    const rows = [
      '................',
      '................',
      '.........o...o..',
      '........oco.oco.',
      '........occcccо.'.replace('о', 'o'),
      '........ocecceo.',
      '........occpcco.',
      '.........occco..',
      '..o.....occcco..',
      '.oco...occccco..',
      '..oco.occccccco.',
      '...ooccccccccco.',
      '....occcccccco..',
      '....ocooccooco..',
      '....oo..oo..oo..',
      '................'
    ];
    const map = { o: P.ink, c: col || P.stone2, e: P.ember3, p: '#e89aa0' };
    const out = {};
    ['right', 'left', 'down', 'up'].forEach(dir => {
      out[dir] = [0, 1, 2].map(f => { const [c, x] = cv(16, 16); x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(4, 14, 10, 2); drawPattern(x, rows, map, f ? 1 : 0, dir === 'left'); return c; });
    });
    return out;
  }

  /* overworld Veil-echoes (roaming monsters) */
  function makeEcho(kind) {
    const frames = [0, 1].map(f => {
      const p = Painter(16, 16);
      const y = f ? 1 : 0;
      p.x.fillStyle = 'rgba(0,0,0,.25)'; p.x.fillRect(4, 14, 8, 2);
      if (kind === 'mothling') {
        p.ell(4, 6 + y, 3.5, 3, P.parch1).ell(12, 6 + y, 3.5, 3, P.parch1).px(4, 6 + y, P.violet3).px(12, 6 + y, P.violet3);
        p.ell(8, 8 + y, 2.4, 4, P.violet2).px(7, 6 + y, P.parch3).px(9, 6 + y, P.parch3).line(7, 3 + y, 5, 1 + y, P.ink2).line(9, 3 + y, 11, 1 + y, P.ink2);
      } else if (kind === 'unsent') {
        p.rect(4, 2 + y, 8, 10, P.parch2).rect(4, 12 + y, 2, 2, P.parch2).rect(8, 12 + y, 2, 1, P.parch2).rect(10, 12 + y, 2, 2, P.parch2);
        p.px(6, 5 + y, P.ink).px(9, 5 + y, P.ink).rect(5, 8 + y, 5, 1, P.slate2).ell(8, 10 + y, 1.4, 1.4, P.ember1);
      } else if (kind === 'oathkeeper') {
        p.rect(5, 1 + y, 6, 5, P.stone2).rect(5, 3 + y, 6, 1, P.ink).px(6, 3 + y, P.violet4).px(9, 3 + y, P.violet4).rect(4, 6 + y, 8, 6, P.stone1).rect(6, 7 + y, 4, 4, P.slate2).rect(5, 12 + y, 2, 2, P.stone0).rect(9, 12 + y, 2, 2, P.stone0).rect(13, 0, 1, 13, P.wood1).rect(12, 0, 3, 2, P.stone3);
      } else if (kind === 'auditor') {
        p.ell(8, 9 + y, 4.5, 4.5, P.ghost).rect(5, 11 + y, 7, 3, P.ghost).rect(4, 1 + y, 8, 4, P.ink2).rect(3, 4 + y, 10, 1, P.ink2).px(6, 8 + y, P.parch3).px(10, 8 + y, P.parch3).px(6, 8 + y, P.ink);
      } else if (kind === 'leech') {
        p.ell(8, 10 + y, 5, 3, P.violet2).ell(4, 9 + y, 2, 2, P.violet3).ell(8, 6 + y, 2, 2, P.ember3).px(8, 6 + y, P.ember4).px(5, 9 + y, P.ink).px(11, 11 + y, P.violet1).px(13, 10 + y, P.violet3);
      } else if (kind === 'hound') {
        p.ell(8, 10 + y, 5, 3, P.wood1).ell(13, 8 + y, 2.5, 2.5, P.wood1).px(14, 7 + y, P.ember3).rect(4, 12 + y, 1, 3, P.wood0).rect(10, 12 + y, 1, 3, P.wood0).line(3, 8 + y, 1, 5 + y, P.moss1).px(6, 8 + y, P.moss3).px(9, 9 + y, P.red);
      } else if (kind === 'hunter') {
        p.ell(8, 6 + y, 3, 3, P.moss1).rect(5, 8 + y, 6, 6, P.moss1).rect(7, 6 + y, 2, 1, P.ghost).rect(12, 3, 1, 11, P.wood2).line(12, 3, 14, 8, P.parch2).line(12, 13, 14, 8, P.parch2);
      } else if (kind === 'toad') {
        p.ell(8, 11 + y, 6, 4, P.moss3).ell(5, 7 + y, 2, 2, P.moss3).ell(11, 7 + y, 2, 2, P.moss3).px(5, 7 + y, P.ink).px(11, 7 + y, P.ink).rect(5, 12 + y, 6, 1, P.moss0).rect(6, 4 + y, 4, 2, P.ink2);
      } else if (kind === 'choir') {
        p.ell(5, 8 + y, 3, 5, P.slate4).ell(11, 7 + y, 3, 5, P.slate4).px(4, 7 + y, P.ink).px(6, 7 + y, P.ink).px(10, 6 + y, P.ink).px(12, 6 + y, P.ink).px(5, 9 + y, P.slate1).px(11, 8 + y, P.slate1);
      } else if (kind === 'golem') {
        p.rect(4, 3 + y, 8, 11, P.parch2).rect(5, 5 + y, 2, 1, P.ink).rect(9, 5 + y, 2, 1, P.ink).rect(5, 8 + y, 6, 1, P.slate2).rect(5, 10 + y, 5, 1, P.slate2).rect(2, 6 + y, 2, 5, P.parch1).rect(12, 6 + y, 2, 5, P.parch1);
      } else if (kind === 'wyrm') {
        p.line(2, 12 + y, 6, 8 + y, P.ink2).line(6, 8 + y, 10, 11 + y, P.ink2).line(10, 11 + y, 13, 6 + y, P.ink2).line(2, 13 + y, 6, 9 + y, P.violet1).ell(13, 5 + y, 2.5, 2, P.ink2).px(14, 4 + y, P.violet4);
      } else if (kind === 'candle') {
        p.rect(6, 7 + y, 4, 7, P.parch3).rect(6, 7 + y, 4, 1, P.parch1).ell(8, 4 + y, 2, 3, P.ember3).px(8, 4 + y, P.ember4).px(7, 9 + y, P.ink).px(9, 9 + y, P.ink);
      } else if (kind === 'mimic') {
        p.rect(2, 5, 12, 9, P.wood1).rect(2, 5, 12, 3, P.wood3).rect(2, 8, 12, 1, P.ember3).rect(7, 7, 2, 3, P.ember3).px(5, 6, y ? P.white : P.wood3).px(10, 6, y ? P.white : P.wood3);
      } else if (kind === 'wisp') {
        p.ell(8, 8 + y, 3.5, 3.5, P.parch3).ell(8, 8 + y, 2, 2, P.white).px(7, 7 + y, P.ink).px(9, 7 + y, P.ink).px(4, 12 + y, P.parch2).px(12, 4 + y, P.parch2);
      } else if (kind === 'gnawer') {
        p.ell(8, 10 + y, 6, 4, P.wood1).ell(13, 9 + y, 2.5, 2.5, P.wood2).px(14, 8 + y, P.ember3).line(2, 9 + y, 5, 7 + y, P.moss1).line(4, 13 + y, 4, 15, P.wood0).line(11, 13 + y, 11, 15, P.wood0).px(15, 10 + y, P.white);
      } else if (kind === 'bat') {
        p.line(1, 6 + y * 2, 6, 8, P.ink2).line(15, 6 + y * 2, 10, 8, P.ink2).line(1, 6 + y * 2, 4, 10, P.violet1).line(15, 6 + y * 2, 12, 10, P.violet1).ell(8, 8, 2.5, 3, P.ink2).ell(8, 5, 2.5, 2, P.ember2).px(8, 7, P.ember3);
      } else if (kind === 'crab') {
        p.ell(8, 10 + y, 5, 3, P.red).rect(4, 6 + y, 8, 3, P.slate2).ell(3, 8 + y, 2, 2, P.red).ell(13, 8 + y, 2, 2, P.red).px(6, 9 + y, P.ink).px(10, 9 + y, P.ink).line(4, 12 + y, 2, 14, P.red2).line(12, 12 + y, 14, 14, P.red2);
      } else if (kind === 'goat') {
        return null;
      } else {
        p.ell(8, 9 + y, 5, 5, P.violet3).ell(8, 7 + y, 3, 4, P.violet4).px(6, 8 + y, P.ink).px(10, 8 + y, P.ink);
      }
      p.outline(P.ink);
      return p.c;
    });
    return frames;
  }

  /* ------------------------------------------------------ battle sprites */
  function battleSprite(kind) {
    let p;
    if (kind === 'mothling') {
      p = Painter(48, 48);
      p.ell(13, 21, 11, 9, P.parch1).ell(35, 21, 11, 9, P.parch1).ell(15, 34, 8, 6, P.parch0).ell(33, 34, 8, 6, P.parch0);
      p.ell(12, 21, 4, 4, P.violet3).ell(36, 21, 4, 4, P.violet3).ell(12, 21, 1.6, 1.6, P.ember3).ell(36, 21, 1.6, 1.6, P.ember3);
      p.line(5, 15, 10, 26, P.parch2).line(43, 15, 38, 26, P.parch2);
      p.ell(24, 30, 5, 10, P.violet2); for (let y = 26; y < 40; y += 3) p.rect(20, y, 9, 1, P.violet1);
      p.ell(24, 22, 7, 2.5, P.parch3);
      p.ell(24, 17, 6.5, 5.5, P.violet2).ell(21, 16, 2.6, 2.8, P.parch3).ell(27, 16, 2.6, 2.8, P.parch3).px(21, 17, P.ink).px(27, 17, P.ink).px(20, 15, P.white).px(26, 15, P.white);
      p.line(21, 12, 15, 3, P.ink2).line(27, 12, 33, 3, P.ink2).ell(15, 3, 1.5, 1.5, P.parch3).ell(33, 3, 1.5, 1.5, P.parch3);
      p.px(24, 20, P.ink);
      p.outline(P.ink);
    } else if (kind === 'unsent') {
      p = Painter(48, 48);
      p.rect(12, 6, 24, 30, P.parch2).ell(24, 6, 12, 3, P.parch2);
      for (let x = 12; x < 36; x += 4) p.rect(x, 36, 3, 4 + ((x / 4) % 3) * 2, P.parch2);
      p.line(12, 18, 36, 18, P.parch1).line(12, 28, 36, 28, P.parch1);
      for (let y = 22; y < 34; y += 3) p.rect(15, y, 6 + (y % 7), 1, P.slate2);
      p.ell(19, 13, 2.5, 3.5, P.ink).ell(29, 13, 2.5, 3.5, P.ink).px(19, 12, P.violet4).px(29, 12, P.violet4);
      p.line(19, 17, 18, 26, P.slate1).line(29, 17, 30, 23, P.slate1);
      p.ell(24, 31, 4, 4, P.ember1).ell(23, 30, 1.5, 1.5, P.ember2);
      p.line(8, 22, 12, 20, P.parch2).line(40, 22, 36, 20, P.parch2);
      p.outline(P.ink);
    } else if (kind === 'oathkeeper') {
      p = Painter(48, 48);
      p.rect(39, 3, 2, 42, P.wood1).ell(40, 8, 4, 5, P.stone3).rect(36, 7, 4, 2, P.stone4);
      p.ell(13, 21, 6, 4, P.stone2).ell(35, 21, 6, 4, P.stone2);
      p.rect(16, 18, 16, 16, P.stone2).rect(18, 20, 12, 14, P.slate2).rect(22, 23, 4, 6, P.parch1).rect(20, 25, 8, 2, P.parch1);
      p.rect(9, 22, 5, 12, P.stone1).rect(34, 22, 5, 12, P.stone1).rect(36, 26, 4, 3, P.stone3);
      p.rect(18, 34, 5, 10, P.stone1).rect(25, 34, 5, 10, P.stone1).rect(17, 43, 7, 2, P.stone0).rect(24, 43, 7, 2, P.stone0);
      p.ell(24, 11, 7.5, 8, P.stone2).rect(17, 11, 15, 2, P.ink).px(21, 11, P.violet4).px(27, 11, P.violet4).px(22, 11, P.violet3).px(26, 11, P.violet3);
      p.rect(23, 1, 2, 4, P.ember1).rect(22, 0, 5, 2, P.ember2);
      p.speck([P.ember0, P.wood2, P.ember1], 30, rng(5), 10, 6, 28, 38);
      p.outline(P.ink);
    } else if (kind === 'auditor') {
      p = Painter(48, 48);
      p.ell(24, 26, 11, 13, P.ghost);
      for (let x = 14; x < 34; x += 5) p.ell(x + 2, 40, 2.5, 4, P.ghost);
      p.ell(24, 30, 7, 6, P.ghost2);
      p.rect(15, 2, 18, 10, P.ink2).rect(15, 9, 18, 2, P.ember1).rect(11, 12, 26, 3, P.ink2);
      p.ell(19, 21, 3.4, 3.4, P.parch3).ell(29, 21, 3.4, 3.4, P.parch3).ell(19, 21, 2.2, 2.2, P.ghost).ell(29, 21, 2.2, 2.2, P.ghost).px(19, 21, P.ink).px(29, 21, P.ink).rect(22, 21, 4, 1, P.parch3);
      p.rect(21, 28, 6, 1, P.ink2).px(20, 27, P.ink2);
      p.rect(31, 27, 12, 14, P.wood1).rect(32, 28, 10, 12, P.parch2).rect(33, 30, 7, 1, P.slate2).rect(33, 33, 6, 1, P.slate2).rect(33, 36, 7, 1, P.red);
      p.line(38, 20, 44, 12, P.parch3).px(44, 11, P.white);
      p.outline(P.ink);
    } else if (kind === 'mortimer') {
      p = Painter(48, 48);
      p.ell(27, 30, 14, 9, P.parch3).ell(27, 33, 12, 5, P.parch2);
      p.rect(17, 36, 4, 9, P.parch2).rect(23, 37, 4, 8, P.parch2).rect(31, 37, 4, 8, P.parch2).rect(36, 36, 4, 9, P.parch2);
      [17, 23, 31, 36].forEach(x => p.rect(x, 43, 4, 2, P.stone1));
      p.ell(13, 21, 7, 7, P.parch3).ell(9, 25, 4, 4, P.parch2);
      p.line(10, 15, 6, 9, P.stone3).line(6, 9, 9, 6, P.stone3).line(16, 15, 19, 8, P.stone3).line(19, 8, 22, 9, P.stone3);
      p.rect(11, 12, 7, 3, P.ember3).px(11, 10, P.ember3).px(14, 10, P.ember3).px(17, 10, P.ember3).px(14, 11, P.red);
      p.rect(12, 20, 3, 2, P.ember4).px(13, 20, P.ink);
      p.ell(10, 31, 2.5, 3.5, P.parch1);
      p.rect(2, 25, 7, 3, P.parch1).line(2, 25, 2, 28, P.wood1);
      p.rect(40, 25, 3, 2, P.parch3);
      p.outline(P.ink);
    } else if (kind === 'corvane') {
      p = Painter(64, 64);
      for (let y = 22; y < 62; y++) { const half = 9 + Math.floor((y - 22) * 0.45); p.rect(32 - half, y, half * 2, 1, y % 4 ? P.slate1 : P.slate0); }
      for (let x = 16; x < 50; x += 5) p.rect(x, 58, 3, 4, P.slate0);
      p.ell(32, 34, 10, 10, P.stone2).ell(30, 31, 5, 5, P.stone3).rect(28, 30, 8, 10, P.slate2);
      p.line(18, 26, 46, 52, P.violet3).line(46, 26, 20, 50, P.violet3);
      for (let i = 0; i < 6; i++) p.px(20 + i * 4, 28 + i * 4, P.violet4);
      p.ell(32, 14, 9, 10, P.slate2).rect(21, 20, 22, 4, P.slate2).rect(20, 23, 24, 2, P.slate3).ell(30, 10, 4, 4, P.slate3);
      p.rect(25, 15, 14, 2, P.ink).px(28, 15, P.violet4).px(35, 15, P.violet4).px(29, 15, P.violet3).px(36, 15, P.violet3);
      p.rect(31, 2, 2, 3, P.stone3).ell(32, 2, 2, 1.5, P.stone3);
      p.rect(48, 34, 2, 6, P.stone1).ell(49, 44, 4, 5, P.ember1).ell(49, 44, 2.5, 3.5, P.ember3).px(49, 43, P.ember4);
      p.rect(12, 38, 6, 12, P.stone1).rect(46, 30, 5, 10, P.stone1);
      for (let i = 0; i < 6; i++) p.rect(14 + i * 7, 46 + (i % 3) * 3, 1, 3, P.slate4);
      p.outline(P.ink);
    } else if (kind === 'leech') {
      p = Painter(48, 48);
      for (let i = 0; i < 6; i++) p.ell(10 + i * 6, 30 + Math.sin(i) * 4, 7 - Math.abs(i - 2.5), 6, i % 2 ? P.violet2 : P.violet3);
      p.ell(38, 22, 7, 7, P.violet2).ell(38, 22, 4, 4, P.ink).ell(38, 22, 2.5, 2.5, P.ember3).px(37, 21, P.ember4);
      for (let i = 0; i < 6; i++) p.line(36 + i, 15, 33 + i * 2, 12, P.violet1);
      p.ell(14, 26, 2, 2, P.ember4).ell(22, 28, 1.5, 1.5, P.ember3).ell(28, 25, 1.5, 1.5, P.ember4);
      p.outline(P.ink);
    } else if (kind === 'hound') {
      p = Painter(48, 48);
      p.ell(22, 28, 14, 8, P.wood1).ell(22, 24, 12, 5, P.wood2);
      p.rect(11, 32, 4, 11, P.wood1).rect(18, 33, 4, 10, P.wood1).rect(26, 33, 4, 10, P.wood1).rect(32, 32, 4, 11, P.wood1);
      p.ell(38, 20, 7, 6, P.wood1).ell(43, 23, 4, 3, P.wood2).px(44, 21, P.ink).rect(40, 26, 5, 1, P.parch3).px(41, 27, P.parch3).px(43, 27, P.parch3);
      p.ell(38, 18, 1.5, 1.5, P.ember3).line(33, 14, 31, 8, P.wood0).line(36, 14, 37, 8, P.wood0);
      for (let i = 0; i < 14; i++) { const x = 10 + i * 2, yy = 20 + (i % 3) * 2; p.line(x, yy, x - 2, yy - 5, P.moss1).px(x - 2, yy - 6, P.red); }
      p.line(8, 26, 2, 18, P.moss1).line(3, 18, 1, 14, P.moss3);
      p.outline(P.ink);
    } else if (kind === 'hunter') {
      p = Painter(48, 48);
      for (let y = 18; y < 46; y++) { const half = 8 + (y - 18) * 0.35; p.rect(22 - half, y, half * 2, 1, y % 5 ? P.moss1 : P.moss0); }
      p.ell(22, 14, 8, 9, P.moss0).ell(22, 15, 5, 6, P.ink).px(20, 15, P.ghost).px(24, 15, P.ghost);
      p.rect(36, 6, 2, 36, P.wood2).line(37, 6, 44, 24, P.parch2).line(37, 42, 44, 24, P.parch2);
      p.line(16, 30, 36, 24, P.wood1).rect(10, 30, 6, 4, P.moss1);
      p.ell(22, 30, 3, 3, P.ember1).px(22, 30, P.ember3);
      for (let i = 0; i < 5; i++) p.px(14 + i * 4, 44, P.ghost);
      p.outline(P.ink);
    } else if (kind === 'toad') {
      p = Painter(48, 48);
      p.ell(24, 32, 17, 11, P.moss3).ell(24, 36, 13, 6, P.parch1);
      p.ell(14, 18, 6, 6, P.moss3).ell(34, 18, 6, 6, P.moss3).ell(14, 18, 3.5, 3.5, P.ember4).ell(34, 18, 3.5, 3.5, P.ember4).rect(11, 18, 7, 2, P.ink).rect(31, 18, 7, 2, P.ink);
      p.rect(10, 14, 9, 2, P.moss1).rect(30, 14, 9, 2, P.moss1);
      p.rect(14, 28, 20, 2, P.moss0).px(13, 27, P.moss0).px(34, 27, P.moss0);
      p.ell(8, 40, 5, 3, P.moss3).ell(40, 40, 5, 3, P.moss3);
      p.speck([P.moss1, P.moss4], 30, rng(9), 10, 24, 28, 12);
      p.rect(18, 4, 12, 7, P.ink2).rect(15, 10, 18, 2, P.ink2).rect(18, 8, 12, 1, P.red);
      p.outline(P.ink);
    } else if (kind === 'choir') {
      p = Painter(48, 48);
      [[12, 22], [24, 18], [36, 22]].forEach(([x, y], i) => {
        p.ell(x, y + 10, 7, 14, P.slate4).ell(x, y, 6, 7, P.slate4).ell(x - 2, y, 1.5, 2, P.ink).ell(x + 2, y, 1.5, 2, P.ink).ell(x, y + 5, 2, 3 - i % 2, P.slate1);
        for (let k = 0; k < 4; k++) p.px(x - 4 + k * 3, y + 24, P.slate3);
      });
      p.line(4, 10, 8, 6, P.parch3).px(9, 5, P.parch3).line(40, 8, 44, 4, P.parch3).px(45, 3, P.parch3);
      p.outline(P.slate1);
    } else if (kind === 'golem') {
      p = Painter(48, 48);
      p.rect(13, 14, 22, 22, P.parch2).rect(10, 18, 4, 14, P.parch1).rect(34, 18, 4, 14, P.parch1);
      for (let y = 16; y < 36; y += 3) p.rect(15, y, 18, 1, P.parch1);
      p.rect(16, 2, 16, 12, P.parch3).rect(18, 6, 4, 3, P.ink).rect(26, 6, 4, 3, P.ink).px(19, 7, P.violet4).px(27, 7, P.violet4).rect(21, 11, 6, 1, P.slate2);
      p.rect(15, 36, 6, 9, P.parch1).rect(27, 36, 6, 9, P.parch1);
      for (let i = 0; i < 6; i++) p.rect(17 + (i % 3) * 5, 20 + Math.floor(i / 3) * 6, 3, 1, P.slate2);
      p.rect(4, 26, 8, 10, P.wood1).rect(5, 27, 6, 8, P.red2);
      p.outline(P.ink);
    } else if (kind === 'wyrm') {
      p = Painter(48, 48);
      const pts = [[6, 40], [12, 34], [18, 36], [24, 30], [28, 22], [32, 16], [36, 12]];
      pts.forEach(([x, y], i) => p.ell(x, y, 5 - i * 0.3, 5 - i * 0.3, i % 2 ? P.ink2 : P.violet1));
      p.ell(38, 10, 7, 5, P.ink2).ell(43, 12, 4, 2, P.ink2).ell(37, 8, 1.6, 1.6, P.violet4).line(44, 13, 46, 18, P.violet3).px(46, 19, P.violet4);
      p.line(33, 6, 30, 1, P.ink2).line(36, 5, 35, 0, P.ink2);
      for (let i = 0; i < 8; i++) p.px(8 + i * 4, 44 - (i % 3), P.violet3);
      p.rect(22, 26, 3, 1, P.parch2).rect(14, 33, 4, 1, P.parch2);
      p.outline(P.ink);
    } else if (kind === 'candle') {
      p = Painter(48, 48);
      p.rect(16, 18, 16, 26, P.parch3).rect(16, 18, 16, 3, P.parch1).ell(20, 20, 2, 5, P.parch2).ell(29, 22, 2, 6, P.parch2);
      p.ell(24, 10, 6, 9, P.ember2).ell(24, 12, 3.5, 6, P.ember3).ell(24, 13, 1.5, 3, P.white).rect(23, 16, 2, 3, P.ink2);
      p.rect(19, 28, 3, 3, P.ink).rect(26, 28, 3, 3, P.ink).px(20, 28, P.ember4).px(27, 28, P.ember4).rect(21, 35, 6, 1, P.ink2);
      p.rect(12, 42, 24, 4, P.stone2).rect(10, 44, 28, 2, P.stone1);
      p.outline(P.ink);
    } else if (kind === 'mimic') {
      p = Painter(48, 48);
      p.rect(6, 22, 36, 22, P.wood1).rect(6, 22, 36, 3, P.wood0).rect(6, 32, 36, 2, P.ember3).rect(21, 30, 6, 8, P.ember3).px(23, 33, P.ink).px(24, 34, P.ink);
      p.rect(6, 6, 36, 14, P.wood2).rect(6, 6, 36, 2, P.wood3);
      for (let x = 9; x < 40; x += 5) { p.rect(x, 20, 3, 4, P.white).rect(x + 1, 19, 1, 1, P.white); }
      p.ell(16, 12, 3, 3, P.white).ell(32, 12, 3, 3, P.white).px(16, 12, P.ink).px(32, 12, P.ink);
      p.ell(24, 24, 9, 2, P.red).ell(4, 40, 3, 2, P.red2);
      p.outline(P.ink);
    } else if (kind === 'curd') {
      p = Painter(64, 64);
      for (let y = 10; y < 58; y++) { const w = 6 + (y - 10) * 0.55; p.rect(32 - w, y, w * 2, 1, y < 14 ? P.ember4 : '#f3d36b'); }
      p.rect(6, 56, 52, 4, '#d9b54a');
      [[24, 30, 4], [38, 40, 3], [20, 46, 5], [42, 28, 2], [31, 50, 3]].forEach(([x, y, r]) => p.ell(x, y, r, r * 0.8, '#d9b54a'));
      p.ell(26, 22, 3, 4, P.ink).ell(38, 22, 3, 4, P.ink).px(25, 21, P.white).px(37, 21, P.white).rect(26, 33, 12, 2, P.ink).px(25, 32, P.ink).px(38, 32, P.ink);
      p.rect(24, 2, 16, 6, P.ember3).px(25, 0, P.ember3).px(32, 0, P.ember3).px(39, 0, P.ember3).px(32, 4, P.red);
      p.outline(P.ink);
    } else if (kind === 'ottoline') {
      p = Painter(64, 64);
      for (let y = 20; y < 62; y++) { const half = 10 + Math.floor((y - 20) * 0.5); p.rect(32 - half, y, half * 2, 1, y % 4 ? P.stone1 : P.ember1); }
      for (let i = 0; i < 14; i++) { const x = 12 + i * 3, yy = 44 + (i * 7) % 16; p.rect(x, yy, 2, 3, P.parch2); }
      p.ell(32, 14, 8, 10, P.parch3).ell(32, 16, 6, 7, P.skin[0]);
      p.rect(27, 15, 3, 2, P.ink).rect(34, 15, 3, 2, P.ink).px(28, 15, P.violet4).px(35, 15, P.violet4).rect(29, 21, 6, 1, P.red2);
      p.rect(22, 8, 20, 3, P.ember3).px(32, 7, P.violet4);
      for (let i = 0; i < 9; i++) p.line(32 - 14 + i * 3, 24, 32 - 20 + i * 4, 40, i % 2 ? P.parch2 : P.parch1);
      p.rect(46, 26, 3, 20, P.wood1).ell(47, 24, 4, 4, P.parch3).line(47, 20, 50, 12, P.parch3);
      p.ell(18, 34, 6, 7, P.wood1).rect(14, 30, 8, 9, P.parch2);
      for (let i = 0; i < 8; i++) p.px(10 + i * 6, 6 + (i * 5) % 12, P.violet4);
      p.outline(P.ink);
    } else if (kind === 'wisp') {
      p = Painter(48, 48);
      p.ell(24, 24, 14, 14, 'rgba(245,236,209,0.25)').ell(24, 24, 10, 10, P.parch3).ell(24, 22, 6, 6, P.white);
      p.ell(20, 22, 1.5, 2.5, P.ink).ell(28, 22, 1.5, 2.5, P.ink).rect(22, 28, 4, 1, P.parch0);
      for (let i = 0; i < 6; i++) p.ell(12 + i * 5, 40 + (i % 2) * 3, 1.5, 1.5, P.parch2);
      p.line(24, 36, 20, 46, P.parch2).line(24, 36, 28, 45, P.parch2);
      p.outline(P.parch0);
    } else if (kind === 'gnawer') {
      p = Painter(48, 48);
      p.ell(22, 30, 15, 10, P.wood1).ell(22, 33, 11, 6, P.wood2);
      for (let i = 0; i < 9; i++) p.line(10 + i * 3, 22, 8 + i * 3 + (i % 3), 14 + (i % 2) * 2, i % 2 ? P.moss1 : P.wood0);
      p.ell(38, 28, 8, 7, P.wood1).ell(44, 31, 3, 3, P.wood0).ell(39, 25, 2, 2, P.ember3).px(39, 25, P.ink);
      p.rect(42, 33, 2, 3, P.white).rect(45, 33, 2, 3, P.white);
      p.rect(12, 38, 5, 6, P.wood0).rect(28, 38, 5, 6, P.wood0);
      p.line(6, 30, 1, 36, P.moss1).line(7, 32, 3, 40, P.wood0);
      p.outline(P.ink);
    } else if (kind === 'bat') {
      p = Painter(48, 48);
      for (let i = 0; i < 4; i++) { p.line(24, 24, 2 + i * 2, 12 + i * 6, P.ink2).line(24, 24, 46 - i * 2, 12 + i * 6, P.ink2); }
      p.ell(12, 22, 10, 8, P.violet1).ell(36, 22, 10, 8, P.violet1);
      p.ell(24, 28, 6, 9, P.ink2);
      for (let y = 8; y < 22; y++) { const half = 3 + (y - 8) * 0.45; p.rect(24 - half, y, half * 2, 1, y % 4 ? P.ember2 : P.ember1); }
      p.rect(23, 5, 2, 3, P.stone2).line(26, 10, 22, 20, P.ink).ell(24, 23, 1.5, 1.5, P.ember3);
      p.ell(21, 30, 1.5, 1.5, P.ember3).ell(27, 30, 1.5, 1.5, P.ember3).rect(22, 34, 1, 2, P.white).rect(26, 34, 1, 2, P.white);
      p.outline(P.ink);
    } else if (kind === 'crab') {
      p = Painter(48, 48);
      p.ell(24, 32, 15, 9, P.red).ell(24, 34, 11, 5, P.red2);
      p.rect(10, 16, 28, 10, P.slate2).rect(10, 16, 28, 2, P.slate3); for (let x = 12; x < 38; x += 4) p.rect(x, 18, 1, 8, P.slate1);
      p.ell(6, 22, 6, 5, P.red).ell(42, 22, 6, 5, P.red).rect(3, 17, 4, 3, P.red2).rect(41, 17, 4, 3, P.red2);
      p.rect(19, 26, 2, 4, P.red).rect(27, 26, 2, 4, P.red).ell(20, 26, 2, 2, P.white).ell(28, 26, 2, 2, P.white).px(20, 26, P.ink).px(28, 26, P.ink);
      for (let i = 0; i < 3; i++) { p.line(12 - i * 2, 38, 6 - i * 2, 44, P.red2).line(36 + i * 2, 38, 42 + i * 2, 44, P.red2); }
      p.outline(P.ink);
    } else {
      p = Painter(48, 48); p.ell(24, 26, 12, 14, P.violet3).outline();
    }
    return p.c;
  }

  /* ------------------------------------------------------------ portraits */
  function portrait(o) {
    const p = Painter(48, 48);
    p.rect(0, 0, 48, 48, o.bg || P.slate1);
    for (let y = 0; y < 48; y += 4) p.rect(0, y, 48, 1, 'rgba(0,0,0,.12)');
    if (o.kind === 'goat') {
      p.ell(24, 30, 15, 13, P.parch3).ell(24, 40, 9, 6, P.parch2).line(13, 18, 6, 6, P.stone3).line(6, 6, 12, 3, P.stone3).line(35, 18, 42, 6, P.stone3).line(42, 6, 36, 3, P.stone3);
      p.rect(15, 13, 18, 5, P.ember3).px(17, 10, P.ember3).px(17, 11, P.ember3).px(24, 10, P.ember3).px(24, 11, P.ember3).px(31, 10, P.ember3).px(31, 11, P.ember3).px(24, 15, P.red);
      p.rect(15, 26, 5, 3, P.ember4).rect(28, 26, 5, 3, P.ember4).rect(16, 27, 3, 1, P.ink).rect(29, 27, 3, 1, P.ink);
      p.ell(24, 44, 4, 4, P.parch1).px(21, 38, P.ink).px(27, 38, P.ink);
      return p.c;
    }
    if (o.kind === 'cat') {
      p.ell(24, 34, 15, 13, P.stone2).ell(24, 24, 13, 11, P.stone2).line(12, 18, 14, 6, P.stone2).line(13, 18, 16, 7, P.stone2).line(36, 18, 34, 6, P.stone2).line(35, 18, 32, 7, P.stone2);
      for (let y = 6; y < 18; y++) { p.rect(14 - (18 - y) / 6, y, 3, 1, P.stone2); p.rect(32 + (18 - y) / 6, y, 3, 1, P.stone2); }
      p.rect(16, 22, 5, 4, P.ember3).rect(27, 22, 5, 4, P.ember3).rect(18, 22, 1, 4, P.ink).rect(29, 22, 1, 4, P.ink);
      p.rect(23, 28, 3, 2, '#e89aa0').line(14, 30, 6, 28, P.stone3).line(14, 31, 6, 32, P.stone3).line(34, 30, 42, 28, P.stone3).line(34, 31, 42, 32, P.stone3);
      p.rect(18, 40, 12, 2, P.red).ell(24, 43, 2, 2, P.ember3);
      return p.c;
    }
    if (o.kind === 'helm') {
      p.ell(24, 52, 22, 14, o.cloth || P.slate1);
      p.ell(24, 24, 14, 16, P.slate2).rect(10, 32, 28, 5, P.slate3).rect(13, 22, 22, 3, P.ink).px(18, 23, P.violet4).px(30, 23, P.violet4).px(19, 23, P.violet3).px(29, 23, P.violet3).ell(20, 16, 4, 4, P.slate3);
      p.line(5, 40, 43, 47, P.violet3);
      return p.c;
    }
    const skin = o.skin || P.skin[0], hair = o.hair || P.wood1, cloth = o.cloth || P.slate2;
    if (o.style === 'hood') p.ell(24, 26, 17, 20, o.hoodCol || cloth);
    if (o.style === 'long' || o.style === 'braid') p.rect(11, 16, 26, 26, hair);
    p.ell(24, 52, 22, 14, cloth).rect(14, 40, 20, 3, o.trim || P.parch1);
    p.rect(20, 34, 8, 6, skin);
    p.ell(24, 24, 11, 13, skin);
    p.rect(13, 30, 22, 1, 'rgba(0,0,0,0)');
    const st = o.style || 'short';
    if (st === 'short' || st === 'long' || st === 'braid') { p.ell(24, 15, 12, 7, hair).rect(12, 15, 4, 10, hair).rect(32, 15, 4, 8, hair); }
    if (st === 'bun') { p.ell(24, 15, 12, 6, hair).ell(24, 7, 5, 4, hair).rect(12, 15, 3, 8, hair).rect(33, 15, 3, 8, hair); }
    if (st === 'cropped') { p.ell(24, 14, 11, 5, hair); }
    if (st === 'wild') { p.ell(24, 14, 13, 7, hair); for (let i = 0; i < 6; i++) p.line(13 + i * 4, 12, 11 + i * 5, 4 + (i % 2) * 3, hair); }
    if (st === 'bald') { p.px(19, 13, P.white).px(20, 13, P.white); }
    if (st === 'hood') { p.ell(24, 12, 13, 6, o.hoodCol || cloth); }
    if (st === 'braid') { p.rect(33, 24, 5, 18, hair); for (let y = 26; y < 42; y += 3) p.rect(33, y, 5, 1, P.ink2); }
    // eyes
    const ey = 24;
    p.rect(17, ey, 4, 3, P.white).rect(27, ey, 4, 3, P.white).rect(19, ey, 2, 3, o.eyes || P.ink).rect(29, ey, 2, 3, o.eyes || P.ink);
    p.rect(16, ey - 3, 5, 1, o.brow || hair).rect(27, ey - 3, 5, 1, o.brow || hair);
    if (o.tired) p.rect(17, ey + 3, 4, 1, 'rgba(70,40,60,.5)').rect(27, ey + 3, 4, 1, 'rgba(70,40,60,.5)');
    p.px(24, 28, 'rgba(0,0,0,.25)').px(23, 29, 'rgba(0,0,0,.2)');
    const mouth = o.mouth || 'flat';
    if (mouth === 'smile') p.rect(21, 32, 6, 1, P.red2).px(20, 31, P.red2).px(27, 31, P.red2);
    else if (mouth === 'grin') p.rect(20, 31, 8, 2, P.white).rect(20, 33, 8, 1, P.red2);
    else if (mouth === 'frown') p.rect(21, 32, 6, 1, P.red2).px(20, 33, P.red2).px(27, 33, P.red2);
    else if (mouth === 'smirk') p.rect(22, 32, 5, 1, P.red2).px(27, 31, P.red2);
    else p.rect(21, 32, 6, 1, P.red2);
    if (o.blush) p.rect(15, 28, 3, 1, 'rgba(220,90,90,.45)').rect(30, 28, 3, 1, 'rgba(220,90,90,.45)');
    if (o.beard) { p.ell(24, 33, 10, 6, o.beard).rect(21, 31, 6, 1, P.red2); }
    if (o.scar) p.line(29, 18, 33, 29, 'rgba(120,50,40,.8)');
    if (o.specs) { p.rect(16, ey - 1, 6, 1, o.specs).rect(26, ey - 1, 6, 1, o.specs).rect(16, ey + 3, 6, 1, o.specs).rect(16, ey, 1, 3, o.specs).rect(21, ey, 1, 3, o.specs).rect(26, ey, 1, 3, o.specs).rect(31, ey, 1, 3, o.specs).rect(22, ey, 4, 1, o.specs); }
    if (o.circlet) p.rect(13, 16, 22, 2, o.circlet).px(24, 16, P.violet4);
    if (o.hat) { p.rect(6, 12, 36, 3, o.hat).ell(24, 8, 10, 6, o.hat).rect(14, 11, 20, 2, o.hatBand || P.ember1); }
    if (o.helm) { p.ell(24, 14, 13, 8, P.stone2).rect(11, 16, 26, 3, P.stone3).rect(22, 6, 4, 10, P.stone1); }
    if (o.feather) p.line(34, 12, 42, 2, o.feather).line(35, 12, 43, 3, o.feather);
    if (o.lantern) { p.rect(36, 36, 8, 10, P.wood0).rect(37, 37, 6, 8, P.ember3).px(39, 39, P.ember4); }
    if (o.map) { p.rect(4, 36, 12, 10, P.parch2).rect(5, 38, 8, 1, P.wood1).rect(5, 41, 5, 1, P.red); }
    return p.c;
  }

  /* A smooth carved bust for dialogue and shops: the speaker as a chess piece on a
   * two-tone board, drawn with antialiased paths at 96px (no pixel faces). */
  function bust(o, crown) {
    const [c, x] = cv(96, 96); x.imageSmoothingEnabled = true;
    const bg = o.bg || P.slate1, cloth = o.cloth || P.slate2, trim = o.trim || P.ember3, skin = o.skin || P.skin[0];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { x.fillStyle = (i + j) % 2 ? bg : 'rgba(255,255,255,.07)'; x.fillRect(i * 24, j * 24, 24, 24); }
    x.fillStyle = bg; x.globalAlpha = .55; x.fillRect(0, 0, 96, 96); x.globalAlpha = 1;
    const grad = (x0, x1, a, b) => { const g = x.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, a); g.addColorStop(.45, b); g.addColorStop(1, a); return g; };
    const shape = (fn, fill, line) => { x.beginPath(); fn(); x.fillStyle = fill; x.fill(); if (line) { x.lineWidth = 2; x.strokeStyle = line; x.stroke(); } };
    // turned body and collar
    shape(() => { x.moveTo(26, 96); x.bezierCurveTo(30, 78, 38, 70, 36, 60); x.lineTo(60, 60); x.bezierCurveTo(58, 70, 66, 78, 70, 96); x.closePath(); }, grad(26, 70, o.dark || cloth, cloth), P.ink);
    shape(() => x.ellipse(48, 60, 17, 5, 0, 0, Math.PI * 2), trim, P.ink);
    shape(() => x.ellipse(48, 86, 24, 4, 0, 0, Math.PI * 2), 'rgba(0,0,0,.22)');
    // head
    const hg = x.createRadialGradient(42, 34, 3, 48, 40, 20); hg.addColorStop(0, '#fff'); hg.addColorStop(.18, skin); hg.addColorStop(1, o.dark || P.wood1);
    shape(() => x.arc(48, 40, 17, 0, Math.PI * 2), hg, P.ink);
    // top: crown, crenels, mitre, hood or hair
    if (crown) shape(() => { x.moveTo(32, 28); x.lineTo(30, 12); x.lineTo(39, 20); x.lineTo(48, 6); x.lineTo(57, 20); x.lineTo(66, 12); x.lineTo(64, 28); x.closePath(); }, P.ember3, P.ink);
    else if (o.helm) shape(() => { x.rect(31, 14, 34, 14); x.rect(31, 8, 8, 6); x.rect(44, 8, 8, 6); x.rect(57, 8, 8, 6); }, P.stone3, P.ink);
    else if (o.hat) { shape(() => { x.moveTo(31, 30); x.bezierCurveTo(30, 14, 42, 6, 48, 2); x.bezierCurveTo(54, 6, 66, 14, 65, 30); x.closePath(); }, o.hat, P.ink); x.strokeStyle = P.ink; x.lineWidth = 2; x.beginPath(); x.moveTo(52, 10); x.lineTo(44, 22); x.stroke(); }
    else if (o.style === 'hood') shape(() => { x.arc(48, 38, 20, Math.PI * 1.05, Math.PI * 1.95); x.closePath(); }, cloth, P.ink);
    else shape(() => { x.ellipse(48, 30, 16.5, 9, 0, Math.PI, 0); x.closePath(); }, o.hair || P.wood1, P.ink);
    if (o.style === 'long' || o.style === 'braid') shape(() => { x.ellipse(32, 44, 4, 12, .2, 0, Math.PI * 2); x.ellipse(64, 44, 4, 12, -.2, 0, Math.PI * 2); }, o.hair || P.wood1, P.ink);
    // a carved face: two eyes, one mouth line
    x.fillStyle = P.ink; x.beginPath(); x.arc(42, 41, 2.2, 0, Math.PI * 2); x.arc(54, 41, 2.2, 0, Math.PI * 2); x.fill();
    if (o.tired) { x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(39, 45); x.lineTo(45, 45); x.moveTo(51, 45); x.lineTo(57, 45); x.stroke(); }
    const m = o.mouth || 'flat'; x.strokeStyle = P.red2; x.lineWidth = 2; x.beginPath();
    if (m === 'smile' || m === 'grin') { x.arc(48, 46, 6, .2 * Math.PI, .8 * Math.PI); } else if (m === 'frown') { x.arc(48, 55, 6, 1.2 * Math.PI, 1.8 * Math.PI); } else if (m === 'smirk') { x.moveTo(44, 50); x.lineTo(53, 48); } else { x.moveTo(44, 50); x.lineTo(52, 50); }
    x.stroke();
    if (o.blush) { x.fillStyle = 'rgba(200,80,80,.3)'; x.beginPath(); x.arc(37, 47, 3, 0, 7); x.arc(59, 47, 3, 0, 7); x.fill(); }
    if (o.beard) shape(() => { x.moveTo(37, 50); x.quadraticCurveTo(48, 70, 59, 50); x.quadraticCurveTo(48, 58, 37, 50); }, o.beard, P.ink);
    if (o.scar) { x.strokeStyle = 'rgba(110,40,40,.8)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(56, 32); x.lineTo(60, 46); x.stroke(); }
    // a brass frame line
    x.strokeStyle = P.ember2; x.lineWidth = 2; x.strokeRect(3, 3, 90, 90);
    return c;
  }

  /* ---------------------------------------------------------------- icons */
  function icon(kind) {
    const p = Painter(16, 16);
    const bottle = (liq, glow) => { p.rect(6, 1, 4, 2, P.wood2).rect(7, 3, 2, 3, P.slate4).ell(8, 10, 5, 5, P.slate4).ell(8, 11, 4, 3.4, liq).px(6, 8, P.white).px(6, 9, P.white); if (glow) p.px(9, 11, glow); };
    switch (kind) {
      case 'tonic': bottle(P.red, '#ff8b7a'); break;
      case 'focus': bottle(P.violet3, P.violet4); break;
      case 'courage': bottle(P.ember3, P.ember4); p.rect(3, 13, 10, 2, P.parch3).rect(4, 13, 4, 1, P.red); break;
      case 'salts': p.rect(4, 4, 8, 10, P.stone4).rect(4, 2, 8, 3, P.wood2).speck([P.white, P.parch2], 10, rng(3), 5, 6, 6, 7); break;
      case 'ember': bottle(P.ember2, P.ember4); p.line(7, 0, 9, 3, P.ember3).px(8, 0, P.ember4); break;
      case 'turnip': p.ell(8, 10, 5, 5, P.parch3).ell(8, 12, 4, 3, P.violet3).line(8, 15, 8, 14, P.parch1).line(8, 5, 5, 1, P.moss3).line(8, 5, 11, 1, P.moss3).line(8, 5, 8, 0, P.moss4); break;
      case 'herb': p.line(8, 15, 8, 4, P.moss1).ell(5, 6, 3, 2, P.moss3).ell(11, 8, 3, 2, P.moss3).ell(6, 11, 3, 2, P.moss4).ell(8, 3, 2, 2, P.violet4); break;
      case 'key': p.ell(5, 5, 4, 4, P.ember3).ell(5, 5, 1.6, 1.6, 'rgba(0,0,0,0)').rect(7, 7, 2, 2, P.ember3).line(8, 8, 14, 14, P.ember3).line(11, 13, 12, 12, P.ember3).line(12, 15, 13, 14, P.ember3); p.x.clearRect(4, 4, 2, 2); break;
      case 'ribbon': p.ell(5, 5, 3.5, 3, P.violet3).ell(11, 5, 3.5, 3, P.violet3).rect(7, 4, 2, 3, P.violet2).line(7, 7, 4, 14, P.violet3).line(9, 7, 12, 14, P.violet3).px(5, 5, P.violet1).px(11, 5, P.violet1); break;
      case 'page': p.rect(3, 1, 10, 14, P.parch2).rect(5, 4, 6, 1, P.slate2).rect(5, 7, 5, 1, P.slate2).rect(5, 10, 6, 1, P.slate2).px(12, 1, P.parch0); break;
      case 'erased': p.rect(3, 1, 10, 14, P.parch2).rect(5, 4, 6, 1, P.slate2).rect(5, 7, 2, 1, P.slate2).ell(9, 9, 3, 3, P.violet4).rect(5, 12, 6, 1, P.slate2); break;
      case 'scroll': p.rect(3, 3, 10, 10, P.parch2).rect(2, 2, 12, 2, P.parch1).rect(2, 12, 12, 2, P.parch1).rect(5, 6, 6, 1, P.slate2).rect(5, 8, 6, 1, P.slate2).rect(7, 12, 2, 4, P.red); break;
      case 'seal': p.ell(8, 8, 7, 7, P.stone3).ell(8, 8, 5, 5, P.stone2).rect(7, 4, 2, 8, P.ember2).rect(5, 6, 6, 2, P.ember2).px(5, 5, P.white); break;
      case 'fork': p.rect(7, 8, 2, 7, P.stone3).rect(4, 2, 2, 7, P.stone4).rect(10, 2, 2, 7, P.stone4).rect(4, 8, 8, 2, P.stone4).px(5, 1, P.violet4).px(11, 1, P.violet4); break;
      case 'horn': p.line(3, 13, 6, 6, P.parch1).line(4, 13, 7, 6, P.parch1).line(6, 6, 11, 3, P.parch2).line(7, 6, 12, 4, P.parch2).line(11, 3, 13, 5, P.parch3).px(5, 10, P.parch0).px(8, 5, P.parch0); break;
      case 'coin': p.ell(8, 8, 6, 6, P.ember3).ell(8, 8, 4, 4, P.ember2).rect(7, 5, 2, 6, P.ember4); break;
      case 'pit': p.ell(8, 9, 4, 5, P.wood2).line(8, 5, 8, 13, P.wood1).px(6, 7, P.wood3); break;
      case 'lantern': p.rect(7, 1, 2, 2, P.stone2).rect(4, 3, 8, 11, P.wood0).rect(5, 4, 6, 9, P.ember3).rect(7, 6, 2, 4, P.ember4).rect(3, 13, 10, 2, P.wood1); break;
      case 'charm': p.ell(8, 9, 5, 5, P.violet3).ell(8, 9, 3, 3, P.violet4).line(8, 1, 8, 4, P.parch1); break;
      case 'stew': p.ell(8, 10, 6, 4, P.wood1).ell(8, 9, 5, 2.5, P.ember1).px(6, 9, P.moss3).px(10, 9, P.parch2).line(6, 6, 7, 2, P.stone3).line(10, 6, 11, 2, P.stone3); break;
      // intent & ui glyphs
      case 'i_atk': p.line(3, 13, 12, 4, P.stone4).line(4, 13, 13, 4, P.stone3).line(12, 2, 14, 4, P.stone4).rect(3, 10, 4, 1, P.ember2).rect(5, 9, 1, 4, P.ember2).px(2, 14, P.wood2); break;
      case 'i_guard': p.rect(3, 2, 10, 7, P.slate3).ell(8, 9, 5, 5, P.slate3).rect(7, 3, 2, 10, P.parch2).rect(4, 5, 8, 2, P.parch2); break;
      case 'i_charge': for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; p.line(8, 8, 8 + Math.cos(a) * 7, 8 + Math.sin(a) * 7, i % 2 ? P.ember3 : P.ember4); } p.ell(8, 8, 2.5, 2.5, P.white); break;
      case 'i_debuff': p.ell(8, 8, 6, 6, P.violet2).ell(8, 8, 4, 4, P.violet3).ell(9, 7, 2, 2, P.violet1).px(4, 4, P.violet4); break;
      case 'i_heal': p.ell(5, 6, 3.5, 3.5, P.red).ell(11, 6, 3.5, 3.5, P.red).line(2, 7, 8, 14, P.red).line(14, 7, 8, 14, P.red); for (let y = 7; y < 14; y++) p.rect(2 + (y - 7), y, 13 - 2 * (y - 7), 1, P.red); p.px(4, 5, '#ff9c8f'); break;
      case 'i_wait': p.px(4, 8, P.parch2).px(8, 8, P.parch2).px(12, 8, P.parch2).rect(3, 7, 2, 2, P.parch2).rect(7, 7, 2, 2, P.parch2).rect(11, 7, 2, 2, P.parch2); break;
      case 'i_steal': p.ell(8, 9, 6, 6, P.ember3).ell(8, 9, 4, 4, P.ember2).line(1, 2, 6, 6, P.ghost).line(2, 1, 7, 5, P.ghost); break;
      case 'calm': p.ell(8, 9, 5, 4, P.parch3).ell(4, 6, 3, 2, P.parch2).ell(12, 6, 3, 2, P.parch2).px(10, 8, P.ink).line(13, 9, 15, 8, P.ember3); break;
      default: if (GR.Art && GR.Art.extraIcon[kind]) GR.Art.extraIcon[kind](p); else p.ell(8, 8, 5, 5, P.violet3);
    }
    p.outline(P.ink);
    return p.c;
  }

  const iconURL = {};
  function iconSrc(kind) { if (!iconURL[kind]) iconURL[kind] = icon(kind).toDataURL(); return iconURL[kind]; }

  /* --------------------------------------------------------------- export */
  GR.Art = {
    TS, Painter, cv, rng, getTile, makeChar, makeGoat, makeEcho, battleSprite, portrait, icon, iconSrc, ANIM, T, base,
    extraBattle: {}, extraEcho: {}, extraIcon: {},
    chars: {}, portraits: {}, battle: {}, echoes: {},
    /* build named sprite sets from data (called after data loads) */
    build() {
      const S = GR.DATA.speakers;
      Object.keys(S).forEach(id => {
        const s = S[id];
        if (s.sprite) this.chars[id] = s.sprite === 'goat' ? makeGoat() : s.sprite === 'cat' ? makeCat() : makeChar(id === 'player' ? Object.assign({ crown: true }, s.sprite) : s.sprite);
        if (s.portrait) this.portraits[id] = (s.portrait.kind ? portrait(s.portrait) : bust(s.portrait, id === 'player')).toDataURL();
      });
      Object.keys(this.extraEcho).forEach(k => {
        this.echoes[k] = [0, 1].map(f => { const p = Painter(16, 16); p.x.fillStyle = 'rgba(0,0,0,.25)'; p.x.fillRect(4, 14, 8, 2); this.extraEcho[k](p, f ? 1 : 0, f); p.outline(P.ink); return p.c; });
      });
    }
  };
})();

/* Gambit Road — art for Chapters Three and Four: new tiles, objects,
 * overworld echoes, battle sprites and item icons. Everything is drawn with
 * the same Painter helpers as sprites.js. */
(function () {
  const A = GR.Art, P = GR.PAL, T = A.T, base = A.base, Painter = A.Painter, rng = A.rng;

  /* ------------------------------------------------------------ tiles */
  T['Z'] = (p, r) => {                      // sea cliff / mountain rock face: craggy, shaded, no brick lines
    p.rect(0, 0, 16, 16, P.stone1);
    for (let i = 0; i < 5; i++) { const x = r() * 12 | 0, y = r() * 12 | 0, w = 3 + (r() * 5 | 0), h = 2 + (r() * 4 | 0); p.rect(x, y, w, h, P.stone2).rect(x, y, w, 1, P.stone3).rect(x, y + h, w, 1, P.stone0); }
    for (let i = 0; i < 3; i++) { const x = r() * 15 | 0; p.line(x, r() * 6 | 0, x + (r() * 4 | 0) - 2, 10 + (r() * 6 | 0), P.stone0); }
    p.speck([P.stone0, P.stone3], 10, r);
    if (r() < .3) p.px(r() * 15 | 0, r() * 15 | 0, P.moss1);
  };
  const fog = (p, r, f, roadUnder) => {
    if (roadUnder) T[':'](p, r); else base.grass(p, r);
    p.rect(0, 0, 16, 16, 'rgba(225,230,240,0.72)');
    for (let i = 0; i < 5; i++) p.ell(r() * 16, r() * 16, 3 + r() * 4, 2 + r() * 2, 'rgba(246,241,228,0.5)');
    p.px((f * 5) % 16, 4, P.white).px((f * 3 + 8) % 16, 11, P.white);
  };
  T['K'] = (p, r, f) => fog(p, r, f, false);
  T['U'] = (p, r, f) => fog(p, r, f, true);
  const tide = (p, r, f) => {
    p.rect(0, 0, 16, 16, '#1d3550');
    for (let y = 2; y < 16; y += 5) p.rect((f * 3 + y) % 10, y, 6, 1, P.slate3);
    p.px((f * 7) % 16, 8, P.slate4);
  };
  T['1'] = T['2'] = T['3'] = tide;
  T['A'] = (p, r) => { p.rect(0, 0, 16, 16, '#7c7e87').speck([P.stone2, P.stone3, '#6c6e77', '#9a9ca4'], 30, r); if (r() < .4) p.px(r() * 15 | 0, r() * 15 | 0, P.stone4); if (r() < .2) p.px(r() * 15 | 0, r() * 15 | 0, P.ember2); };
  T['V'] = (p, r) => { T['A'](p, r); p.ell(8, 15, 5, 1.5, 'rgba(0,0,0,.25)').rect(7, 4, 2, 11, P.wood0).line(8, 7, 3, 2, P.wood0).line(8, 6, 13, 1, P.wood0).line(5, 4, 4, 1, P.wood0).px(12, 2, P.stone4); };
  T['j'] = (p, r) => { T['A'](p, r); p.rect(0, 2, 16, 13, P.stone0); for (let x = 1; x < 16; x += 3) p.rect(x, 2, 2, 13, P.stone2); p.rect(0, 2, 16, 2, P.stone3).rect(6, 6, 4, 4, P.ember1).px(7, 7, P.ember3); };
  T['u'] = (p, r) => { p.rect(0, 0, 16, 16, '#9a7a3e'); p.rect(0, 0, 16, 1, '#6e5426').rect(0, 0, 1, 16, '#6e5426').rect(8, 0, 1, 8, '#6e5426').rect(0, 8, 16, 1, '#6e5426'); p.speck(['#b8934c', '#c9a65a', '#7f6230'], 14, r); if (r() < .25) p.px(r() * 15 | 0, r() * 15 | 0, P.ember4); };
  T['N'] = (p, r) => { p.rect(0, 0, 16, 16, '#5c4320'); for (let j = 0; j < 4; j++) for (let i = -1; i < 3; i++) { const X = i * 8 + (j % 2 ? 4 : 0); p.rect(X + 1, j * 4 + 1, 6, 3, r() < .4 ? '#7a5a2a' : '#8d6b33').px(X + 1, j * 4 + 1, '#b8934c'); } if (r() < .2) p.rect(r() * 12 | 0, 4, 1, 8, P.violet2); };
  T['E'] = (p, r) => { T['u'](p, r); p.ell(8, 15, 5, 1.5, 'rgba(0,0,0,.3)'); p.ell(8, 4, 2.6, 2.6, '#c9a65a').rect(5, 7, 6, 7, '#b8934c').rect(4, 8, 2, 4, '#9a7a3e').rect(10, 8, 2, 4, '#9a7a3e').rect(6, 13, 2, 2, '#7f6230').rect(9, 13, 2, 2, '#7f6230').px(7, 4, '#6e5426').px(9, 4, '#6e5426').px(8, 9, P.violet3); };
  T['I'] = (p, r, f) => { p.rect(0, 0, 16, 16, '#3a2a12').rect(1, 0, 14, 16, '#8d6b33').rect(2, 1, 12, 15, '#b8934c'); for (let y = 3; y < 16; y += 4) p.rect(2, y, 12, 1, '#7f6230'); p.ell(8, 8, 3.5, 3.5, P.violet2).ell(8, 8, 2, 2, f % 2 ? P.violet4 : P.violet3); };
  T['M'] = (p, r, f) => { p.rect(0, 0, 16, 16, P.ember1); for (let i = 0; i < 6; i++) { const x = (r() * 16 + f * 2) % 16 | 0, y = r() * 16 | 0; p.ell(x, y, 2.5, 1.5, i % 2 ? P.ember2 : P.ember3); } p.px((f * 5) % 16, (f * 3) % 16, P.ember4); };
  Object.assign(A.ANIM, { K: 2, U: 2, '1': 3, '2': 3, '3': 3, I: 2, M: 3 });

  /* ------------------------------------------------------------ objects */
  A.extraObj = {
    beacon_unlit(p) { p.ell(8, 13, 6, 2.5, P.stone1).rect(4, 6, 8, 7, P.stone2).rect(5, 5, 6, 2, P.stone3).rect(6, 3, 4, 3, P.stone1).px(7, 4, P.ink2); },
    beacon_lit(p, f) { this.beacon_unlit(p); p.ell(8, 3, 3, 3 + (f % 2), P.ember2).ell(8, 3, 1.5, 2, P.ember4); },
    wheel(p) { p.ell(8, 8, 6.5, 6.5, P.wood1).ell(8, 8, 4.5, 4.5, '#1d3550').ell(8, 8, 1.6, 1.6, P.wood2); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; p.line(8 + Math.cos(a) * 2, 8 + Math.sin(a) * 2, 8 + Math.cos(a) * 6, 8 + Math.sin(a) * 6, P.wood3); } p.rect(7, 14, 2, 2, P.stone1); },
    wheel_turned(p) { this.wheel(p); p.ell(8, 8, 1.6, 1.6, P.ember3); },
    plaque(p) { p.rect(3, 3, 10, 11, '#7f6230').rect(4, 4, 8, 9, '#c9a65a'); for (let y = 6; y < 12; y += 2) p.rect(5, y, 6, 1, '#6e5426'); p.rect(7, 14, 2, 2, '#5c4320'); },
    anvil(p) { p.rect(2, 8, 12, 3, P.stone0).rect(4, 11, 8, 2, P.stone1).rect(5, 13, 6, 3, P.stone0).rect(2, 8, 12, 1, P.stone3).rect(0, 9, 3, 1, P.stone2).px(8, 7, P.ember3).px(5, 7, P.ember4); },
    tongues(p, f) { for (let i = 0; i < 4; i++) { p.rect(2 + i * 3, 4 + (i % 2), 2, 9, '#b8692a').ell(3 + i * 3, 13 + (i % 2), 1.5, 1.5, P.ember3); } p.px(8, 2, f % 2 ? P.violet4 : P.violet3); },
    mask(p, f) { p.ell(8, 8, 5, 6, '#c9a65a').ell(8, 9, 4, 4.5, '#e0bd6a').rect(5, 7, 2, 1, P.ink).rect(9, 7, 2, 1, P.ink).rect(7, 11, 2, 1, P.ink2).px(8, 3, f % 2 ? P.violet4 : P.white); },
    statue(p) { p.ell(8, 14, 5, 2, 'rgba(0,0,0,.3)').ell(8, 4, 2.6, 2.6, '#c9a65a').rect(5, 7, 6, 7, '#b8934c').rect(6, 13, 2, 2, '#7f6230').rect(9, 13, 2, 2, '#7f6230'); },
    shell(p, f) { p.ell(8, 10, 5, 4, P.parch3).ell(8, 10, 3, 2, '#e89aa0'); for (let i = -2; i <= 2; i++) p.line(8, 13, 8 + i * 2, 7, P.parch1); p.px(5, 9, f % 2 ? P.white : P.parch2); },
    sheepfold(p) { p.rect(2, 6, 12, 1, P.wood1).rect(2, 11, 12, 1, P.wood1).rect(2, 5, 1, 9, P.wood2).rect(13, 5, 1, 9, P.wood2); },
    lamp(p, f) { p.rect(5, 9, 6, 6, P.stone1).rect(4, 2, 8, 8, P.wood0).rect(5, 3, 6, 6, f % 2 ? P.ember4 : P.ember3).px(7, 5, P.white); }
  };

  /* ------------------------------------------------------------ overworld echoes (16x16, y = bob) */
  A.extraEcho = {
    veilsheep(p, y) { p.ell(8, 9 + y, 5.5, 4, P.white).ell(5, 7 + y, 3, 2.5, '#e8e4dc').ell(11, 7 + y, 3, 2.5, '#e8e4dc').ell(13, 9 + y, 2, 2, P.stone1).px(14, 8 + y, P.ink).rect(5, 12 + y, 1, 2, P.stone0).rect(10, 12 + y, 1, 2, P.stone0).px(3, 6 + y, P.violet4); },
    cairnwight(p, y) { p.ell(8, 12, 6, 3, P.stone1).ell(8, 8 + y, 4.5, 3.5, P.stone2).ell(8, 4 + y, 3, 2.5, P.stone3).px(7, 4 + y, P.ember3).px(9, 4 + y, P.ember3).rect(3, 7 + y, 2, 3, '#7a5a8a').rect(11, 7 + y, 2, 3, '#7a5a8a'); },
    gullwraith(p, y) { p.line(1, 6 + y, 7, 9, P.slate4).line(15, 6 + y, 9, 9, P.slate4).line(1, 7 + y, 6, 10, P.white).line(15, 7 + y, 10, 10, P.white).ell(8, 9, 2.5, 2, P.white).ell(10, 8, 1.5, 1.2, P.white).px(11, 8, P.ember3).px(9, 7, P.ink); },
    barghest(p, y) { p.ell(8, 10 + y, 5.5, 3, '#c8ccd6').ell(13, 8 + y, 2.5, 2.5, '#c8ccd6').px(14, 7 + y, P.ghost).rect(4, 12 + y, 1, 3, P.slate3).rect(10, 12 + y, 1, 3, P.slate3).line(3, 9 + y, 0, 6 + y, '#e1e6f0'); },
    sailor(p, y) { p.ell(8, 5 + y, 3, 3, P.ghost2).rect(5, 8 + y, 6, 6, P.slate2).rect(5, 8 + y, 6, 1, P.parch3).rect(6, 2 + y, 4, 1, P.slate1).px(7, 5 + y, P.ink).px(9, 5 + y, P.ink).line(12, 6 + y, 12, 14, P.wood2).px(12, 5 + y, P.stone3); },
    siren(p, y) { p.ell(8, 5 + y, 3, 3, P.slate4).rect(5, 2 + y, 6, 8, P.ghost2).ell(8, 11 + y, 4, 3, P.ghost).px(7, 5 + y, P.ink).px(9, 5 + y, P.ink).px(8, 7 + y, P.violet4).line(12, 12 + y, 14, 9 + y, P.ghost); },
    kelp(p, y) { for (let i = 0; i < 4; i++) p.line(4 + i * 3, 15, 3 + i * 3 + ((i + y) % 2) * 2, 3 + (i % 2) * 2, i % 2 ? P.moss1 : '#2f5a4a'); p.px(6, 6, P.ember3).px(10, 7, P.ember3); },
    ashwraith(p, y) { p.ell(8, 7 + y, 4, 5, '#a0a2a8').rect(5, 10 + y, 6, 4, '#8d8f97').px(7, 6 + y, P.ember3).px(9, 6 + y, P.ember3).px(3, 3, P.ember2).px(13, 5, P.ember2); },
    ram(p, y) { p.ell(8, 10 + y, 5.5, 3.5, P.stone3).ell(12, 7 + y, 2.5, 2.5, P.stone2).ell(13, 6 + y, 2, 2, P.ember2).px(13, 8 + y, P.ember4).rect(4, 12 + y, 1, 3, P.stone0).rect(10, 12 + y, 1, 3, P.stone0); },
    sentinel(p, y) { p.rect(5, 2 + y, 6, 5, '#c9a65a').rect(5, 4 + y, 6, 1, P.ink).px(7, 4 + y, P.violet4).px(9, 4 + y, P.violet4).rect(4, 7 + y, 8, 6, '#b8934c').rect(5, 13, 2, 2, '#7f6230').rect(9, 13, 2, 2, '#7f6230').rect(13, 1, 1, 13, '#8d6b33'); },
    citizen(p, y) { p.ell(8, 5 + y, 2.8, 2.8, '#d9b86a').rect(5, 8 + y, 6, 6, '#c9a65a').rect(5, 8 + y, 6, 1, P.violet3).px(7, 5 + y, P.violet1).px(9, 5 + y, P.violet1); },
    gildmoth(p, y) { p.ell(4, 6 + y, 3.5, 3, '#e0bd6a').ell(12, 6 + y, 3.5, 3, '#e0bd6a').px(4, 6 + y, P.violet3).px(12, 6 + y, P.violet3).ell(8, 8 + y, 2.2, 4, '#8d6b33').px(7, 6 + y, P.ember4).px(9, 6 + y, P.ember4); },
    anvilgolem(p, y) { p.rect(3, 4 + y, 10, 4, P.stone1).rect(5, 8 + y, 6, 4, P.stone0).rect(4, 12, 3, 3, P.stone0).rect(9, 12, 3, 3, P.stone0).px(6, 5 + y, P.ember3).px(9, 5 + y, P.ember3).rect(3, 4 + y, 10, 1, P.stone3); },
    tongue(p, y) { p.rect(7, 2 + y, 2, 9, '#b8692a').ell(8, 12 + y, 2.5, 2.5, P.ember2).px(8, 12 + y, P.ember4).px(6, 4 + y, P.violet4).px(10, 7 + y, P.violet4); }
  };

  /* ------------------------------------------------------------ battle sprites (48x48; bosses 64x64) */
  const done = p => { p.outline(P.ink); return p.c; };
  A.extraBattle = {
    veilsheep() {
      const p = Painter(48, 48);
      for (let i = 0; i < 9; i++) p.ell(14 + (i % 3) * 8, 22 + Math.floor(i / 3) * 6, 7, 6, i % 2 ? P.white : '#e8e4dc');
      p.ell(38, 22, 7, 6, P.stone1).ell(41, 21, 2, 2, P.violet4).px(41, 21, P.ink).ell(33, 17, 3, 2, P.stone2);
      [14, 20, 28, 34].forEach(x => p.rect(x, 36, 3, 9, P.stone0));
      p.speck(['rgba(201,163,235,0.8)'], 14, rng(4), 6, 10, 30, 26);
      return done(p);
    },
    cairnwight() {
      const p = Painter(48, 48);
      p.ell(24, 40, 17, 6, P.stone1).ell(24, 30, 13, 9, P.stone2).ell(24, 19, 10, 7, P.stone3).ell(24, 10, 7, 5, P.stone2);
      p.ell(20, 10, 2, 2, P.ember3).ell(28, 10, 2, 2, P.ember3).px(20, 10, P.ember4).px(28, 10, P.ember4);
      for (let i = 0; i < 10; i++) p.ell(8 + i * 3.5, 30 + (i % 3) * 3, 2.5, 2, i % 2 ? '#7a5a8a' : '#9a7aaa');
      p.line(7, 22, 2, 34, P.stone2).line(41, 22, 46, 34, P.stone2).rect(23, 14, 2, 4, P.ink2);
      return done(p);
    },
    gullwraith() {
      const p = Painter(48, 48);
      for (let i = 0; i < 5; i++) { p.line(24, 22, 2 + i * 3, 8 + i * 4, P.white).line(24, 22, 46 - i * 3, 8 + i * 4, P.white); }
      p.ell(12, 16, 10, 5, P.slate4).ell(36, 16, 10, 5, P.slate4);
      p.ell(24, 26, 7, 9, P.white).ell(24, 15, 6, 5, P.white).rect(26, 15, 9, 3, P.ember3).rect(26, 18, 7, 1, P.ember1);
      p.ell(22, 13, 1.6, 1.6, P.ink).px(21, 12, P.ghost);
      for (let i = 0; i < 6; i++) p.line(19 + i * 2, 34, 17 + i * 2.5, 44, i % 2 ? P.ghost : 'rgba(159,214,176,0.6)');
      return done(p);
    },
    barghest() {
      const p = Painter(48, 48);
      p.ell(22, 30, 15, 9, '#c8ccd6').ell(22, 33, 11, 5, '#aab0bc');
      p.ell(38, 22, 8, 7, '#c8ccd6').ell(44, 25, 4, 3, '#aab0bc').ell(39, 20, 2, 2, P.ghost).px(39, 20, P.ink);
      p.rect(42, 27, 1, 3, P.white).rect(45, 27, 1, 3, P.white).line(35, 15, 32, 9, '#c8ccd6').line(40, 15, 41, 8, '#c8ccd6');
      [11, 18, 26, 32].forEach(x => p.rect(x, 37, 4, 8, '#8f97a6'));
      for (let i = 0; i < 6; i++) p.ell(5 - i * 0.5, 24 + i * 2, 4 - i * 0.5, 2, 'rgba(225,230,240,0.7)');
      return done(p);
    },
    sailor() {
      const p = Painter(48, 48);
      p.ell(24, 13, 8, 8, P.ghost2).rect(16, 4, 16, 4, P.slate1).rect(14, 7, 20, 2, P.slate1);
      p.ell(21, 13, 2, 2.5, P.ink).ell(27, 13, 2, 2.5, P.ink).px(21, 12, P.ghost).px(27, 12, P.ghost).rect(21, 18, 6, 1, P.ink2);
      p.rect(14, 21, 20, 18, P.slate2); for (let y = 22; y < 38; y += 4) p.rect(14, y, 20, 2, P.parch3);
      p.rect(9, 22, 5, 14, P.slate2).rect(34, 22, 5, 14, P.slate2).rect(16, 39, 6, 7, P.slate1).rect(26, 39, 6, 7, P.slate1);
      p.rect(40, 8, 2, 36, P.wood2).line(36, 10, 46, 6, P.stone3).line(36, 12, 46, 16, P.stone3);
      p.speck([P.moss1, '#2f5a4a'], 30, rng(9), 12, 20, 24, 24);
      return done(p);
    },
    siren() {
      const p = Painter(48, 48);
      p.rect(14, 6, 20, 26, P.ghost2); for (let x = 14; x < 34; x += 3) p.line(x, 8, x - 4, 34, '#4c8a6a');
      p.ell(24, 13, 7, 8, P.slate4).ell(21, 12, 1.6, 2.4, P.ink).ell(27, 12, 1.6, 2.4, P.ink).ell(24, 18, 2, 2.5, P.ink2).px(24, 18, P.violet4);
      p.ell(24, 34, 11, 7, P.ghost).ell(24, 40, 7, 4, P.ghost2).line(35, 38, 44, 30, P.ghost).line(36, 40, 46, 36, P.ghost);
      for (let i = 0; i < 4; i++) p.ell(8 - i, 10 + i * 6, 2, 1.5, P.slate4);
      return done(p);
    },
    kelp() {
      const p = Painter(48, 48);
      for (let i = 0; i < 9; i++) { const x = 6 + i * 4.5; for (let y = 46; y > 6 + (i % 3) * 5; y -= 2) p.rect(x + Math.sin(y * 0.25 + i) * 3, y, 3, 2, i % 2 ? P.moss1 : '#2f5a4a'); }
      p.ell(24, 22, 9, 8, '#2f5a4a').ell(20, 20, 2.4, 2.4, P.ember3).ell(29, 21, 2.4, 2.4, P.ember3).px(20, 20, P.ink).px(29, 21, P.ink);
      p.speck([P.parch3, P.slate4], 12, rng(2), 4, 4, 40, 40);
      return done(p);
    },
    fathom() {
      const p = Painter(64, 64);
      for (let i = 0; i < 7; i++) { const x = 6 + i * 8.5; for (let y = 62; y > 34; y -= 2) p.rect(x + Math.sin(y * 0.2 + i) * 3, y, 4, 2, i % 2 ? '#1d3550' : '#24395a'); }
      p.ell(32, 30, 24, 22, '#24395a').ell(32, 26, 19, 17, '#2f4d6e').ell(32, 22, 13, 11, P.slate3);
      p.ell(24, 22, 3, 4, P.parch3).ell(40, 22, 3, 4, P.parch3).ell(24, 23, 1.5, 2, P.ghost).ell(40, 23, 1.5, 2, P.ghost);
      p.rect(25, 33, 14, 2, P.ink2); for (let x = 26; x < 39; x += 3) p.rect(x, 33, 1, 3, P.parch3);
      for (let i = 0; i < 5; i++) p.ell(14 + i * 9, 10 + (i % 2) * 3, 2.5, 4, P.parch2);
      p.line(10, 8, 6, 2, P.wood2).line(10, 8, 14, 1, P.wood2).rect(9, 8, 2, 14, P.wood1);
      p.speck([P.ghost, P.slate4, P.white], 30, rng(7), 8, 8, 48, 44);
      return done(p);
    },
    ashwraith() {
      const p = Painter(48, 48);
      p.ell(24, 22, 12, 14, '#a0a2a8').ell(24, 18, 9, 9, '#c4c6cc');
      for (let x = 13; x < 36; x += 4) p.line(x, 30, x - 2 + (x % 3) * 2, 46, '#8d8f97');
      p.ell(20, 17, 2.4, 3, P.ember3).ell(28, 17, 2.4, 3, P.ember3).px(20, 17, P.ember4).px(28, 17, P.ember4).rect(22, 24, 4, 2, P.ink2);
      p.speck([P.ember2, P.ember3, P.stone4], 24, rng(6), 4, 2, 40, 44);
      return done(p);
    },
    ram() {
      const p = Painter(48, 48);
      p.ell(22, 30, 15, 9, P.stone3).ell(22, 32, 11, 5, P.stone2);
      for (let i = 0; i < 10; i++) p.ell(10 + i * 2.6, 24 + (i % 2) * 2, 3, 2.5, '#c4c6cc');
      p.ell(37, 22, 7, 6, P.stone2).ell(42, 25, 3, 2.5, P.stone1).ell(37, 21, 1.5, 1.5, P.ember3);
      p.ell(33, 15, 5, 5, P.ember1).ell(33, 15, 3, 3, P.ember2).ell(32, 14, 1.5, 1.5, P.ember4);
      [11, 18, 26, 32].forEach(x => p.rect(x, 37, 4, 8, P.stone0));
      return done(p);
    },
    sentinel() {
      const p = Painter(48, 48);
      p.rect(39, 2, 2, 44, '#8d6b33').ell(40, 6, 4, 5, '#e0bd6a');
      p.ell(24, 11, 8, 8, '#c9a65a').rect(16, 10, 16, 2, P.ink).px(20, 10, P.violet4).px(28, 10, P.violet4);
      p.rect(15, 19, 18, 17, '#b8934c').rect(18, 22, 12, 12, '#d9b86a').ell(24, 28, 3, 3, P.violet3);
      p.rect(8, 20, 7, 14, '#9a7a3e').rect(33, 20, 6, 14, '#9a7a3e').rect(17, 36, 6, 10, '#8d6b33').rect(25, 36, 6, 10, '#8d6b33');
      p.speck([P.violet2, P.violet3], 10, rng(3), 15, 19, 18, 17);
      return done(p);
    },
    citizen() {
      const p = Painter(48, 48);
      p.ell(24, 12, 7, 8, '#d9b86a').rect(17, 11, 14, 1, 'rgba(0,0,0,0)');
      p.ell(21, 12, 1.6, 2, P.violet1).ell(27, 12, 1.6, 2, P.violet1).rect(22, 17, 4, 1, '#7f6230');
      p.rect(15, 20, 18, 22, '#c9a65a').rect(15, 20, 18, 3, P.violet3).rect(10, 22, 5, 12, '#b8934c').rect(33, 22, 5, 10, '#b8934c').line(37, 22, 44, 16, '#b8934c');
      p.rect(17, 42, 6, 4, '#8d6b33').rect(25, 42, 6, 4, '#8d6b33');
      for (let i = 0; i < 8; i++) p.px(12 + i * 4, 4 + (i % 3) * 2, i % 2 ? P.violet4 : P.ember4);
      return done(p);
    },
    gildmoth() {
      const p = Painter(48, 48);
      p.ell(13, 20, 11, 9, '#e0bd6a').ell(35, 20, 11, 9, '#e0bd6a').ell(15, 33, 8, 6, '#c9a65a').ell(33, 33, 8, 6, '#c9a65a');
      p.ell(12, 20, 4, 4, P.violet3).ell(36, 20, 4, 4, P.violet3).ell(12, 20, 1.6, 1.6, P.ember4).ell(36, 20, 1.6, 1.6, P.ember4);
      p.ell(24, 28, 5, 11, '#8d6b33'); for (let y = 22; y < 38; y += 3) p.rect(20, y, 9, 1, '#6e5426');
      p.ell(24, 16, 6, 5, '#8d6b33').ell(21, 15, 2.4, 2.6, P.ember4).ell(27, 15, 2.4, 2.6, P.ember4).px(21, 16, P.ink).px(27, 16, P.ink);
      p.line(21, 11, 15, 3, P.ink2).line(27, 11, 33, 3, P.ink2);
      return done(p);
    },
    anvilgolem() {
      const p = Painter(48, 48);
      p.rect(6, 8, 36, 10, P.stone1).rect(6, 8, 36, 2, P.stone3).rect(0, 11, 8, 4, P.stone2);
      p.rect(14, 18, 20, 12, P.stone0).rect(10, 30, 28, 6, P.stone1).rect(12, 36, 8, 10, P.stone0).rect(28, 36, 8, 10, P.stone0);
      p.ell(18, 13, 2.5, 2, P.ember3).ell(30, 13, 2.5, 2, P.ember3).px(18, 13, P.ember4).px(30, 13, P.ember4);
      p.rect(19, 22, 10, 4, P.ember1).rect(21, 23, 6, 2, P.ember3);
      p.speck([P.ember2, P.ember3], 16, rng(8), 6, 8, 36, 36);
      return done(p);
    },
    tongue() {
      const p = Painter(48, 48);
      p.rect(21, 2, 6, 30, '#b8692a').rect(22, 2, 2, 30, P.ember2).rect(20, 2, 8, 3, P.ember1);
      p.ell(24, 36, 9, 9, '#b8692a').ell(22, 34, 4, 4, P.ember3).ell(21, 33, 1.5, 1.5, P.ember4);
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; p.line(24 + Math.cos(a) * 12, 36 + Math.sin(a) * 12, 24 + Math.cos(a) * 17, 36 + Math.sin(a) * 17, P.violet4); }
      p.ell(24, 14, 2, 3, P.ink).px(24, 13, P.violet4);
      return done(p);
    },
    cantor() {
      const p = Painter(64, 64);
      p.ell(32, 46, 20, 18, P.violet1).ell(32, 44, 16, 15, P.violet2);
      for (let x = 14; x < 52; x += 4) p.line(x, 40, x - 3 + (x % 8), 63, P.violet1);
      p.rect(20, 34, 24, 3, '#c9a65a');
      p.ell(32, 22, 12, 15, '#c9a65a').ell(32, 24, 10, 12, '#e0bd6a');
      p.rect(25, 19, 5, 2, P.ink).rect(34, 19, 5, 2, P.ink).px(27, 19, P.violet4).px(36, 19, P.violet4);
      p.ell(32, 30, 3, 2, P.ink2);
      p.line(33, 9, 30, 36, P.ink2).line(34, 9, 31, 36, 'rgba(22,17,28,0.5)');
      for (let i = 0; i < 7; i++) { const a = -Math.PI * (0.15 + i * 0.12); p.rect(32 + Math.cos(a) * 24, 22 + Math.sin(a) * 22, 2, 6, '#b8692a'); }
      p.speck([P.violet4, P.ember4], 26, rng(13), 4, 2, 56, 30);
      return done(p);
    }
  };

  /* ------------------------------------------------------------ icons */
  Object.assign(A.extraIcon, {
    shell: p => { p.ell(8, 10, 6, 5, P.parch3).ell(8, 10, 3.5, 2.5, '#e89aa0'); for (let i = -2; i <= 2; i++) p.line(8, 14, 8 + i * 2, 6, P.parch1); },
    seaglass: p => { p.ell(8, 9, 5, 4, P.ghost).ell(7, 8, 2, 1.5, P.white).px(10, 11, P.ghost2); },
    mask: p => { p.ell(8, 8, 6, 7, '#c9a65a').ell(8, 9, 4.5, 5, '#e0bd6a').rect(5, 7, 2, 1, P.ink).rect(9, 7, 2, 1, P.ink).rect(7, 12, 2, 1, P.ink2); },
    gearkey: p => { p.ell(5, 5, 4, 4, P.slate3).ell(5, 5, 1.6, 1.6, P.slate1).line(7, 7, 14, 14, P.slate3).rect(11, 12, 2, 2, P.slate3); },
    chart: p => { p.rect(2, 3, 12, 10, P.parch2).line(3, 11, 7, 6, P.violet3).line(7, 6, 12, 8, P.violet3).px(12, 8, P.ember3).rect(2, 3, 12, 1, P.parch1); },
    hymnbook: p => { p.rect(3, 2, 10, 12, P.violet2).rect(4, 3, 8, 10, P.violet3).rect(7, 5, 2, 6, P.parch3).rect(5, 7, 6, 2, P.parch3); },
    handbell: p => { p.rect(7, 1, 2, 4, P.wood2); for (let y = 5; y < 13; y++) { const w = 2 + (y - 5) * 0.6; p.rect(8 - w, y, w * 2, 1, P.stone4); } p.ell(8, 14, 1.5, 1.5, P.stone3); },
    wool: p => { p.ell(6, 8, 4, 3, P.white).ell(10, 9, 4, 3, '#e8e4dc').ell(8, 6, 3, 2.5, P.white); },
    kite: p => { p.line(8, 1, 14, 7, P.red).line(14, 7, 8, 13, P.red).line(8, 13, 2, 7, P.red).line(2, 7, 8, 1, P.red); p.ell(8, 7, 4, 4, P.ember3).line(8, 13, 6, 16, P.parch2); }
  });
})();

/* Gambit Road — furniture and scenery tiles for the buyable houses.
 *  4 window (sky)     5 window (sea)     * painting          6 rug (walkable)
 *  ( royal rug        0 marble floor     $ terrace deck       ! balcony railing
 *  7 ) } potted plant (wood, marble, deck)     8 armchair         9 wardrobe           + piano
 *  & bathtub          ? telescope        ; sea of clouds      [ ornate door */
(function () {
  const A = GR.Art, P = GR.PAL, T = A.T, base = A.base;
  const wallFace = (p, r) => T['W'](p, r);
  const marble = (p, r) => {
    p.rect(0, 0, 16, 16, '#d9d2c3').rect(0, 0, 8, 8, '#e8e2d4').rect(8, 8, 8, 8, '#e8e2d4');
    p.rect(0, 15, 16, 1, '#b9b09c').rect(15, 0, 1, 16, '#b9b09c');
    if (r() < .6) p.line(r() * 6 | 0, r() * 16 | 0, 6 + (r() * 9 | 0), r() * 16 | 0, '#c7bfae');
  };
  const deck = (p, r) => {
    p.rect(0, 0, 16, 16, P.wood3);
    for (let x = 3; x < 16; x += 4) p.rect(x, 0, 1, 16, P.wood2);
    p.speck([P.parch1, P.wood2], 6, r).px(1, (r() * 15) | 0, P.wood1);
  };
  /* a window cut into the wall face: frame, glass, and whatever is outside */
  const win = (p, r, f, view) => {
    wallFace(p, r);
    p.rect(3, 1, 10, 8, P.wood0).rect(4, 2, 8, 6, view === 'sea' ? '#9cc4e4' : '#a9d0ea');
    if (view === 'sea') p.rect(4, 5, 8, 3, P.slate3).px(5 + (f % 2) * 3, 6, P.slate4).px(9, 7, P.white);
    else p.px(5, 3, P.white).px(6, 3, P.white).px(9, 4, P.white).rect(4, 6, 8, 2, P.moss3);
    p.rect(7, 2, 2, 6, P.wood1).rect(4, 4, 8, 1, P.wood1).rect(2, 9, 12, 1, P.wood3);
  };
  T['4'] = (p, r, f) => win(p, r, f, 'sky');
  T['5'] = (p, r, f) => win(p, r, f, 'sea');
  T['*'] = (p, r) => {
    wallFace(p, r);
    const scene = (r() * 3) | 0;
    p.rect(3, 1, 10, 8, '#b8934c').rect(4, 2, 8, 6, [P.slate3, P.moss2, P.violet2][scene]);
    if (scene === 0) p.rect(4, 5, 8, 3, P.slate1).px(9, 3, P.ember4);          // sea at dusk
    if (scene === 1) p.ell(8, 6, 3, 2, P.moss3).px(8, 3, P.parch3);            // hills
    if (scene === 2) p.ell(8, 5, 2, 2.5, P.parch2).rect(7, 7, 2, 1, P.parch1);  // a portrait
  };
  T['6'] = (p, r) => {
    base.wood(p, r);
    p.rect(0, 1, 16, 14, P.red2).rect(0, 2, 16, 12, '#9c3a32');
    for (let i = 0; i < 16; i += 4) p.px(i + 1, 5, P.ember3).px(i + 2, 6, P.ember3).px(i + 1, 7, P.ember3).px(i + 3, 10, P.parch2).px(i, 9, P.parch2);
    p.rect(0, 2, 16, 1, P.ember2).rect(0, 13, 16, 1, P.ember2);
  };
  T['('] = (p, r) => {
    marble(p, r);
    p.rect(0, 1, 16, 14, P.violet1).rect(0, 2, 16, 12, P.violet2);
    p.ell(8, 8, 4, 3, P.violet3).ell(8, 8, 2, 1.5, '#c9a65a');
    p.rect(0, 2, 16, 1, '#c9a65a').rect(0, 13, 16, 1, '#c9a65a');
  };
  T['0'] = (p, r) => marble(p, r);
  T['$'] = (p, r) => deck(p, r);
  T['!'] = (p, r) => {
    deck(p, r);
    p.rect(0, 3, 16, 2, P.wood1).rect(0, 3, 16, 1, P.wood3);
    for (let x = 1; x < 16; x += 4) p.rect(x, 5, 2, 9, P.wood1).px(x, 5, P.wood3);
    p.rect(0, 13, 16, 2, P.wood0);
  };
  const plant = floor => (p, r) => {
    floor(p, r);
    p.ell(8, 14, 4, 1.5, 'rgba(0,0,0,.25)').rect(5, 10, 6, 5, P.ember1).rect(5, 10, 6, 1, P.ember2);
    p.ell(8, 6, 5, 4.5, P.moss1).ell(6, 5, 2.5, 2, P.moss3).ell(10, 7, 2.5, 2, P.moss2).px(7, 3, P.moss4).px(11, 5, P.moss4);
    if (r() < .5) p.px(5, 7, P.red).px(10, 4, P.violet4);
  };
  T['7'] = plant((p, r) => base.wood(p, r));   // on wooden floors
  T[')'] = plant(marble);                       // on marble
  T['}'] = plant(deck);                         // out on a terrace
  T['8'] = (p, r) => {
    base.wood(p, r);
    p.ell(8, 15, 6, 1.5, 'rgba(0,0,0,.25)').rect(2, 3, 12, 11, P.wood0).rect(3, 3, 10, 6, P.moss1).rect(3, 9, 10, 4, P.moss2);
    p.rect(2, 7, 3, 7, P.moss1).rect(11, 7, 3, 7, P.moss1).px(5, 4, P.moss3).px(6, 10, P.moss3);
  };
  T['9'] = (p, r) => {
    base.wood(p, r);
    p.rect(2, 0, 12, 15, P.wood0).rect(3, 1, 10, 13, P.wood2).rect(8, 1, 1, 13, P.wood0);
    p.px(6, 7, P.ember3).px(10, 7, P.ember3).rect(3, 1, 10, 1, P.wood3);
  };
  T['+'] = (p, r) => {
    base.wood(p, r);
    p.ell(8, 15, 7, 1.5, 'rgba(0,0,0,.3)').rect(1, 2, 14, 11, P.ink).rect(2, 3, 12, 6, P.ink2);
    p.rect(2, 9, 12, 3, P.white); for (let x = 3; x < 14; x += 2) p.rect(x, 9, 1, 2, P.ink);
    p.rect(2, 13, 1, 2, P.ink).rect(13, 13, 1, 2, P.ink).px(4, 4, P.stone2);
  };
  T['&'] = (p, r) => {
    base.wood(p, r);
    p.ell(8, 9, 7, 5.5, P.stone3).ell(8, 9, 6, 4.5, P.white).ell(8, 9.5, 5, 3.5, '#9cc4e4').px(6, 8, P.white).px(10, 10, P.white);
    p.rect(2, 13, 2, 2, '#b8934c').rect(12, 13, 2, 2, '#b8934c').rect(7, 3, 2, 2, P.stone2);
  };
  T['?'] = (p, r) => {
    deck(p, r);
    p.line(8, 9, 4, 15, P.wood0).line(8, 9, 12, 15, P.wood0).line(8, 9, 8, 15, P.wood0);
    p.line(3, 8, 13, 3, '#b8934c').line(3, 9, 13, 4, '#9a7a3e').px(13, 3, P.slate4).px(3, 8, P.ink);
  };
  T[';'] = (p, r, f) => {
    p.rect(0, 0, 16, 16, '#c9d8ea');
    for (let i = 0; i < 4; i++) { const x = ((r() * 16) + f * 2) % 18 - 1, y = r() * 16; p.ell(x, y, 3 + r() * 3, 1.5 + r(), P.white); }
    if (r() < .25) p.px(r() * 15 | 0, r() * 15 | 0, P.ember4);
  };
  T['['] = (p, r) => {
    p.rect(0, 0, 16, 16, '#5c4320').rect(1, 1, 14, 15, '#b8934c').rect(3, 3, 10, 13, P.wood0).rect(4, 4, 8, 12, P.wood2);
    p.rect(8, 4, 1, 12, P.wood0).px(6, 10, P.ember4).px(10, 10, P.ember4).ell(8, 2, 3, 1.2, P.violet3);
  };
  Object.assign(A.ANIM, { '5': 2, ';': 3 });

  /* objects for the Long Watch */
  Object.assign(A.extraObj, {
    noticeboard(p) { p.rect(2, 9, 2, 7, P.wood0).rect(12, 9, 2, 7, P.wood0).rect(1, 1, 14, 10, P.wood1).rect(2, 2, 12, 8, P.wood3).rect(3, 3, 4, 3, P.parch3).rect(8, 3, 5, 4, P.parch2).rect(4, 7, 4, 2, P.parch2).px(5, 3, P.red).px(10, 3, P.red).rect(9, 5, 3, 1, P.slate2).rect(0, 0, 16, 1, P.wood0); },
    rift(p, f) { p.ell(8, 9, 6, 7, 'rgba(91,55,111,.35)').ell(8, 9, 3.5 + (f % 2) * 0.5, 6, P.violet2).ell(8, 9, 2, 4.5, P.violet3).ell(8, 9, 1, 3, P.violet4).px(3, 3 + (f % 3), P.violet4).px(13, 5 - (f % 2), P.violet4).px(8, 2, P.white); },
    /* a picnic blanket with a small lantern and a heart: the place a date or a family outing happens */
    datespot(p, f) { p.ell(8, 13, 7, 2.5, 'rgba(0,0,0,.18)').rect(1, 6, 14, 8, P.red2).rect(2, 7, 12, 6, P.red).rect(2, 7, 3, 2, P.parch3).rect(8, 7, 3, 2, P.parch3).rect(5, 9, 3, 2, P.parch3).rect(11, 9, 3, 2, P.parch3).rect(2, 11, 3, 2, P.parch3).rect(8, 11, 3, 2, P.parch3).rect(6, 3, 4, 4, P.wood1).rect(7, 2, 2, 1, P.wood0).px(7, 4, P.ember3 ).px(8, 4, P.ember4).px(8, 5 - (f % 2), P.ember4).px(3, 1 + (f % 2), P.red).px(5, 1 + (f % 2), P.red).rect(3, 2 + (f % 2), 3, 1, P.red).px(4, 3 + (f % 2), P.red); },
    statue(p) { p.rect(3, 12, 10, 4, P.stone1).rect(2, 14, 12, 2, P.stone0).rect(6, 5, 4, 7, P.stone2).ell(8, 3.5, 2, 2, P.stone3).rect(5, 6, 1, 4, P.stone2).rect(10, 1, 1, 6, P.stone2).rect(9, 0, 3, 2, P.ember3).px(10, 0, P.ember4).rect(4, 13, 8, 1, '#b8934c'); }
  });
})();


/* Gambit Road — grey chess-piece statues (the blanked pieces that roam the map) and shrine/board objects.
 * Registered as extra overworld echoes g1..g6 (pawn..king) and gx (the Hollow Sovereign's herald, violet). */
(function () {
  const P = GR.PAL, A = GR.Art;
  function piece(p, t, bob, body, hi, eye) {
    const y0 = bob;
    p.ell(8, 13 + y0, 5, 1.6, body).rect(4, 11 + y0, 8, 2, body).rect(5, 10 + y0, 6, 1, hi);
    if (t === 1) { p.rect(6, 6 + y0, 4, 4, body).ell(8, 4 + y0, 2.5, 2.5, body).px(7, 4 + y0, eye).px(9, 4 + y0, eye); }
    else if (t === 2) { p.rect(6, 6 + y0, 4, 4, body).rect(5, 2 + y0, 5, 4, body).rect(9, 3 + y0, 3, 2, body).rect(6, 1 + y0, 2, 1, hi).px(8, 3 + y0, eye); }
    else if (t === 3) { p.rect(6, 5 + y0, 4, 5, body).ell(8, 3 + y0, 2.5, 3, body).px(8, 0 + y0, hi).line(7, 2 + y0, 9, 4 + y0, hi).px(7, 4 + y0, eye); }
    else if (t === 4) { p.rect(5, 4 + y0, 6, 6, body).rect(4, 1 + y0, 8, 3, body).px(5, 1 + y0, P.ink).px(8, 1 + y0, P.ink).px(10, 1 + y0, P.ink).px(6, 5 + y0, eye).px(9, 5 + y0, eye); }
    else if (t === 5) { p.rect(6, 5 + y0, 4, 5, body).ell(8, 4 + y0, 3, 2, body).px(5, 1 + y0, hi).px(8, 0 + y0, hi).px(11, 1 + y0, hi).rect(6, 2 + y0, 5, 1, hi).px(7, 4 + y0, eye).px(9, 4 + y0, eye); }
    else { p.rect(6, 5 + y0, 4, 5, body).ell(8, 4 + y0, 3, 2, body).rect(7, 0 + y0, 2, 3, hi).rect(6, 1 + y0, 4, 1, hi).px(7, 4 + y0, eye).px(9, 4 + y0, eye); }
  }
  [1, 2, 3, 4, 5, 6].forEach(t => { A.extraEcho['g' + t] = (p, bob, f) => piece(p, t, bob, P.stone2, P.stone3, f ? P.violet4 : P.violet3); });
  A.extraEcho.gx = (p, bob, f) => piece(p, 6, bob, P.violet1, P.violet3, f ? P.white : P.violet4);
  A.chessPiece = piece;
})();
