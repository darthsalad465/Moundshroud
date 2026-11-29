// Piece maker: make, save, share and pick your own piece sets. Opens from Settings > Board > Pieces > Make your own (the picker in chess-board-ui.js). No server, no AI.
// Saved: ChessApp.store 'piece-mine' = [{ id: 'my-...', name, made, from, params (the full P, so Edit reopens it; params.r3 = easy-mode picks of a 3D set) | null, svgs: { wK..bP: SVG text | PNG/WEBP data URL }, author?, licence?, source? (a downloaded add-on or a shared file keeps its credit) }];
// ChessSet.html draws them (chess-settings.js). Every control is built from window.PieceMaker (piece-maker-core.js: RENDERS, KNOBS, KNIGHTS, FAMILIES, PALS) when the screen opens.
// Pieces are only ever shown as <img src="data:...">: an SVG's scripts run when it is put in the page, never inside an img. The pure part (top) is tested by tools/piece-maker-test.js.
(() => {
// ---------- pure part (no DOM) ----------
const NAMES = ['wK', 'wQ', 'wR', 'wB', 'wN', 'wP', 'bK', 'bQ', 'bR', 'bB', 'bN', 'bP'], TYPES = 'KQRBNP';
const PN = { K: 'king', Q: 'queen', R: 'rook', B: 'bishop', N: 'knight', P: 'pawn' }, CN = { w: 'white', b: 'black' };
const nm = k => CN[k[0]] + ' ' + PN[k[1]], cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const LIM = { sets: 24, setB: 400000, svgB: 65536, imgB: 300000, total: 1500000, px: 512, name: 40, author: 60, img: 256, params: 16384 };
const CFG = { box: 128, small: 24, alpha: 128, ring: 2, iouMax: 0.92, readsMin: 1.1, fillDiffMin: 1.3 };   // the sums and FAIL limits of tools/piece-scan.js
const IMG_RE = /^data:image\/(png|webp);base64,[A-Za-z0-9+/]+=*$/, SVG_RE = /^\s*(<\?xml[^>]*\?>\s*)?(<!--[\s\S]*?-->\s*|<!DOCTYPE svg[^>[]*>\s*)*<svg[\s>]/i;   // comments and a plain doctype may come first (Inkscape, Illustrator); a doctype with [ ] (entities) is refused
const url = v => IMG_RE.test(v) ? v : 'data:image/svg+xml,' + encodeURIComponent(v);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// same as tools/piece-scan.js (the test compares them)
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lum = c => { const f = v => (v /= 255) <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
function analyse(buf, S) {   // RGBA bytes of an S x S picture -> filled mask, bounding box, mean colour of the outline ring and of the inside
  const A = CFG.alpha, m = new Uint8Array(S * S);
  for (let i = 0; i < S * S; i++) m[i] = buf[i * 4 + 3] > A ? 1 : 0;
  let x0 = S, x1 = -1, y0 = S, y1 = -1, n = 0;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (m[y * S + x]) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const r = { mask: m, n, bbox: n ? [x0, y0, x1, y1] : null };
  if (!n) return r;
  let inner = m; for (let k = 0; k < CFG.ring; k++) { const o = new Uint8Array(S * S); for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) { const i = y * S + x; o[i] = inner[i] && inner[i - 1] && inner[i + 1] && inner[i - S] && inner[i + S] ? 1 : 0; } inner = o; }
  const sum = sel => { const a = [0, 0, 0]; let c = 0; for (let i = 0; i < S * S; i++) if (sel(i)) { a[0] += buf[i * 4]; a[1] += buf[i * 4 + 1]; a[2] += buf[i * 4 + 2]; c++; } return c ? a.map(v => v / c) : null; };
  const ringC = sum(i => m[i] && !inner[i]), fillC = sum(i => inner[i]);
  r.edge = ringC; r.fill = fillC || ringC;
  return r;
}
const iou = (a, b) => { let i = 0, u = 0; for (let k = 0; k < a.length; k++) { if (a[k] && b[k]) i++; if (a[k] || b[k]) u++; } return u ? i / u : 1; };
const say = a => a.length > 3 ? a.slice(0, 3).join(', ') + ' and ' + (a.length - 3) + ' more' : a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0];
function judge(px, boards) {   // px[name][size] = RGBA bytes | null, boards [[id, light, dark, name]] -> { metrics, words: plain sentences (none = looks good) }
  const big = {}, small = {}, words = [], met = { iou: {}, reads: {}, fillDiff: null };
  for (const k of NAMES) if (px[k] && px[k][CFG.box] && px[k][CFG.small]) { big[k] = analyse(px[k][CFG.box], CFG.box); small[k] = analyse(px[k][CFG.small], CFG.small); }
  const gone = NAMES.filter(k => !big[k] || !big[k].n);
  if (gone.length) words.push(cap(say(gone.map(nm))) + (gone.length > 1 ? ' do' : ' does') + ' not show.');
  for (const c of 'wb') for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
    const a = small[c + TYPES[i]], b = small[c + TYPES[j]]; if (!a || !b || !a.n || !b.n) continue;
    const v = iou(a.mask, b.mask); met.iou[c + TYPES[i] + TYPES[j]] = +v.toFixed(3);
    if (v >= CFG.iouMax) words.push(cap(CN[c]) + ' ' + PN[TYPES[i]] + ' and ' + PN[TYPES[j]] + ' look alike when small.');
  }
  const col = {}; for (const c of 'wb') col[c] = TYPES.split('').map(t => big[c + t]).filter(p => p && p.n);
  if (col.w.length && col.b.length) {
    const mean = (ps, f) => [0, 1, 2].map(i => ps.reduce((a, p) => a + p[f][i], 0) / ps.length);
    const fd = cr(mean(col.w, 'fill'), mean(col.b, 'fill')); met.fillDiff = +fd.toFixed(2);
    if (fd < CFG.fillDiffMin) words.push('White and black are too close in colour.');
    for (const c of 'wb') {
      const bad = [];
      for (const [id, lt, dk, name] of boards) for (const [sn, sq] of [['light', lt], ['dark', dk]]) {
        const q = hex(sq); let worst = 99;
        for (const p of col[c]) worst = Math.min(worst, Math.max(cr(p.edge, q), cr(p.fill, q)));
        met.reads[id + '/' + sn + '/' + c] = +worst.toFixed(2);
        if (worst < CFG.readsMin) bad.push((name || id) + ' (' + sn + ' squares)');
      }
      if (bad.length) words.push(cap(CN[c]) + ' pieces are hard to see on ' + say(bad) + '.');
    }
  }
  return { metrics: met, words };
}

// a set file from someone else: the trust boundary, so only exactly what toFile writes gets in
const KEYS = ['format', 'v', 'name', 'made', 'author', 'licence', 'source', 'params', 'svgs'], BADKEY = /^(__proto__|constructor|prototype)$/;
const plain = (s, max, may0) => typeof s === 'string' && s.length <= max && (may0 || s.trim().length > 0) && !/[\u0000-\u001f\u007f]/.test(s);
const deepOk = (x, d) => typeof x === 'number' ? isFinite(x) : typeof x === 'boolean' || (typeof x === 'string' ? x.length <= 100 :
  !!x && typeof x === 'object' && d < 4 && (Array.isArray(x) || Object.getPrototypeOf(x) === Object.prototype) && Object.keys(x).length <= 64 && Object.keys(x).every(k => !BADKEY.test(k) && deepOk(x[k], d + 1)));
function picDims(v) {   // [w, h] read from the PNG / WEBP header without decoding it, or null when the header is not one we know
  let b; try { const t = atob(v.slice(v.indexOf(',') + 1, v.indexOf(',') + 57).replace(/=+$/, '').slice(0, 52)); b = Array.from(t, c => c.charCodeAt(0)); } catch (e) { return null; }
  const s = (i, n) => String.fromCharCode(...b.slice(i, i + n)), u = (i, n) => { let x = 0; for (let k = n - 1; k >= 0; k--) x = x * 256 + b[i + k]; return x; };
  if (s(1, 3) === 'PNG') return b.length >= 24 ? [u(16, 1) * 16777216 + u(17, 1) * 65536 + u(18, 1) * 256 + u(19, 1), u(20, 1) * 16777216 + u(21, 1) * 65536 + u(22, 1) * 256 + u(23, 1)] : null;
  if (s(0, 4) !== 'RIFF' || s(8, 4) !== 'WEBP') return null;
  const k = s(12, 4);
  if (k === 'VP8X' && b.length >= 30) return [1 + u(24, 3), 1 + u(27, 3)];
  if (k === 'VP8 ' && b.length >= 30) return [u(26, 2) & 0x3fff, u(28, 2) & 0x3fff];
  if (k === 'VP8L' && b.length >= 25) return [1 + (b[21] | (b[22] & 0x3f) << 8), 1 + (b[22] >> 6 | b[23] << 2 | (b[24] & 15) << 10)];
  return null;
}
function pieceWhy(v) {   // '' when v is a piece picture we take
  if (typeof v !== 'string') return 'is not a picture';
  if (/^\s*data:/i.test(v)) return !IMG_RE.test(v) ? 'is not a PNG or WEBP picture' : v.length > LIM.imgB ? 'is a picture over 300 KB' : (d => !d || d[0] > LIM.px || d[1] > LIM.px ? 'is a picture over ' + LIM.px + ' px' : '')(picDims(v));
  if (!SVG_RE.test(v)) return 'is not an SVG, PNG or WEBP picture';
  if (v.length > LIM.svgB) return 'is an SVG over 64 KB';
  return /<script|<foreignObject|\son[a-z]+\s*=|javascript:/i.test(v) ? 'has a script in it' : '';
}
const fits = L => JSON.stringify(L).length <= LIM.total;   // all saved sets share one storage key and the browser quota with the rest of the app
const sizeKB = s => Math.ceil(JSON.stringify(s).length / 1000);
function validate(j) {   // -> { ok: true, set: { name, made, author, params, svgs } } | { ok: false, why }
  const no = why => ({ ok: false, why });
  if (!j || typeof j !== 'object' || Array.isArray(j) || j.format !== 'fianchetto-pieces') return no('This is not a Fianchetto piece set file.');
  if (j.v !== 1) return no('This file is from another version of Fianchetto.');
  const extra = Object.keys(j).filter(k => !KEYS.includes(k));
  if (extra.length) return no('The file has parts a piece set does not have (' + extra.slice(0, 3).map(k => k.slice(0, 20)).join(', ') + ').');
  if (!plain(j.name, LIM.name)) return no('The set name must be plain text, 1 to 40 characters.');
  if (j.made !== undefined && !plain(j.made, 40)) return no('The date in the file is not valid.');
  if (j.author !== undefined && !plain(j.author, LIM.author, true)) return no('The maker name must be plain text, up to 60 characters.');
  for (const k of ['licence', 'source']) if (j[k] !== undefined && !plain(j[k], 100, true)) return no('The ' + k + ' in the file must be plain text, up to 100 characters.');
  if (j.params != null && (typeof j.params !== 'object' || Array.isArray(j.params) || !deepOk(j.params, 0) || JSON.stringify(j.params).length > LIM.params)) return no('The shape settings in the file are not valid.');
  const s = j.svgs;
  if (!s || typeof s !== 'object' || Array.isArray(s) || Object.keys(s).length !== 12 || !NAMES.every(k => Object.prototype.hasOwnProperty.call(s, k))) return no('The file must have exactly 12 pieces, wK to bP.');
  for (const k of NAMES) { const w = pieceWhy(s[k]); if (w) return no('The ' + nm(k) + ' ' + w + '.'); }
  const set = { name: j.name.trim(), made: j.made || '', author: (j.author || '').trim(), params: j.params || null, svgs: {} };
  NAMES.forEach(k => { set.svgs[k] = s[k]; }); ['licence', 'source'].forEach(k => { if (j[k] && j[k].trim()) set[k] = j[k].trim(); });
  const kb = sizeKB(set); if (kb > LIM.setB / 1000) return no('This set is ' + kb + ' KB; a set can be 400 KB at most.');
  return { ok: true, set };
}
const toFile = s => Object.assign({ format: 'fianchetto-pieces', v: 1, name: s.name, made: s.made }, s.author ? { author: s.author } : {}, s.licence ? { licence: s.licence } : {}, s.source ? { source: s.source } : {}, { params: s.params || null, svgs: s.svgs });
function clampP(P, M) {   // shape settings from a file, before they are drawn: every knob inside its range and every pick one we have (an out-of-range count could hang the drawing)
  let o = M.merge(M.DEF, P);
  for (const k of M.KNOBS) {
    const v = M.get(o, k.key); if (v === undefined) continue;
    if (k.options) { if (!k.options.some(x => x.id === v)) o = M.set(o, k.key, k.options[0].id); }
    else if (typeof v !== 'number' || v < k.min || v > k.max) o = M.set(o, k.key, Math.min(k.max, Math.max(k.min, +v || k.min)));
  }
  if (!o.N || !M.KNIGHTS[o.N.id]) o = M.set(o, 'N.id', Object.keys(M.KNIGHTS)[0]);
  if (!M.RENDERS.some(r => r.id === o.render)) o = M.set(o, 'render', M.RENDERS[0].id);
  const hx = c => /^#[0-9a-f]{6}$/i.test(c);
  if (typeof o.pal === 'object' ? !'wb'.split('').every(c => o.pal[c] && hx(o.pal[c].fill) && hx(o.pal[c].edge)) : !M.PALS[o.pal]) o = M.set(o, 'pal', Object.keys(M.PALS)[0]);
  return o;
}
function slots(names, filled) {   // picked file names -> the piece each fills: wK.svg / bq.png by name, the rest in order, empty places first
  const by = names.map(n => { const m = /^([wb])([kqrbnp])\.(svg|png|webp)$/i.exec(String(n).split(/[\\/]/).pop()); return m ? m[1].toLowerCase() + m[2].toUpperCase() : null; });
  const free = NAMES.filter(k => !by.includes(k)), order = free.filter(k => !filled[k]).concat(free.filter(k => filled[k]));
  let i = 0; return by.map(k => k || order[i++] || null);
}
// easy mode: a 3D set (web/js/piece-render3d.js) from a shape, a material and a colour pair. Every pick here passes judge() on every board (tools/piece-maker-test.js).
// Saved as params.r3 = { fam, mat, col, w?, b? } beside the shape, and the 12 pieces as PNG / WEBP data URLs.
const EASY = { px: 128, ss: 2, bMax: 0.02, tune: { marble: { b: { c2: '#45444c' } }, metal: { wMin: 0.7, w: { metal: 0, env: 0.6 } }, glass: { wMin: 0.78, w: { alpha: 0.5 } }, ice: { wMin: 0.78, wMax: 0.84, bMax: 0.008, b: { alpha: 0.92, tex: null } } },   // tuned with the scanner sums: white metal and glass read on mid squares, black ice on the darkest
  fams: [['staunton', 'Classic'], ['regal', 'Ornate'], ['tourney', 'Tournament'], ['chunky', 'Club'], ['flow', 'Smooth'], ['deco', 'Deco'], ['mono', 'Modern'], ['capsule', 'Round']],
  pairs: [['own', 'Material', null, null], ['ivory', 'Ivory and ebony', '#efe6d2', '#2b2724'], ['snow', 'White and black', '#f5f5f3', '#232326'], ['cream', 'Cream and walnut', '#ecd9b4', '#55301f'],
    ['gold', 'Gold and black', '#edd28c', '#2a2a2e'], ['pearl', 'Pearl and navy', '#eef0f3', '#253456'], ['bone', 'Bone and red', '#efe4cc', '#7c2424'], ['sand', 'Sand and green', '#e8dcc0', '#2d4a38']] };
const hx6 = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c), toHex = a => '#' + a.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const baseMats = R3 => R3.MATERIALS.filter(m => !/^u-/.test(m.id));
function easyOf(p, R3) {   // stored r3 (maybe from a stranger's file) -> picks we have; null when the set is not an easy one
  const e = p && p.r3; if (!e || typeof e !== 'object') return null;
  const o = { fam: EASY.fams.some(f => f[0] === e.fam) ? e.fam : EASY.fams[0][0], mat: baseMats(R3).some(m => m.id === e.mat) ? e.mat : baseMats(R3)[0].id, col: EASY.pairs.some(c => c[0] === e.col) ? e.col : 'own' };
  if (e.col === 'custom' && hx6(e.w) && hx6(e.b)) Object.assign(o, { col: 'custom', w: e.w.toLowerCase(), b: e.b.toLowerCase() });
  return o;
}
const ownCols = (R3, mat) => { const m = baseMats(R3).find(x => x.id === mat) || baseMats(R3)[0]; return [m.w.c, m.b.c]; };
const colsOf = (E, R3) => E.col === 'custom' ? [E.w, E.b] : (p => p && p[2] ? [p[2], p[3]] : ownCols(R3, E.mat))(EASY.pairs.find(c => c[0] === E.col));
const darkTo = (c, L) => { let a = hex(c); while (lum(a) > L) a = a.map(v => v * 0.95); return toHex(a); }, lightTo = (c, L) => { let a = hex(c); while (lum(a) < L) a = a.map(v => v + (255 - v) * 0.08); return toHex(a); };
function matFor(R3, mat, w, b) {   // -> a material id drawn in these colours, tuned to read on every board. The renderer only reads its own list, so a copy is added to it once per pair.
  const base = baseMats(R3).find(m => m.id === mat) || baseMats(R3)[0], t = EASY.tune[base.id] || {}; w = darkTo(lightTo(w || base.w.c, t.wMin || 0), t.wMax || 1); b = darkTo(b || base.b.c, t.bMax || EASY.bMax);   // black pieces stay dark: the darkest boards have mid-grey dark squares
  const id = 'u-' + base.id + w.slice(1) + b.slice(1); if (R3.MATERIALS.some(m => m.id === id)) return id;   // shortcut: copies are never removed (a few hundred bytes each), fine for one page visit
  const side = (s, c, x) => { const o = Object.assign({}, s, { c }); if (s.c2) { const k = hex(s.c2).reduce((a, v) => a + v, 0) / Math.max(1, hex(s.c).reduce((a, v) => a + v, 0)); o.c2 = toHex(hex(c).map(v => k <= 1 ? v * k : 255 - (255 - v) / k)); } return Object.assign(o, x); };   // texture colour keeps its lightness step from the base colour
  R3.MATERIALS.push({ id, name: base.name, w: side(base.w, w, t.w), b: side(base.b, b, t.b) }); return id;
}
const mix = (a, b, t) => toHex(hex(a).map((v, i) => v + (hex(b)[i] - v) * t));
function fixCols(E, words, R3) {   // one "Fix contrast" step: the failing side moves 40% toward the material's own colour (which passes), and lands on it once close
  const [ow, ob] = ownCols(R3, E.mat), all = words.some(w => /too close/.test(w)), go = (c, o) => { const n = mix(c, o, 0.4); return cr(hex(n), hex(o)) < 1.15 ? o : n; };
  return Object.assign({}, E, { col: 'custom', w: all || words.some(w => /^White pieces/.test(w)) ? go(E.w, ow) : E.w, b: all || words.some(w => /^Black pieces/.test(w)) ? go(E.b, ob) : E.b });
}
// add-on sets: downloaded by the user's browser from Lichess (lila public/piece/<id>) and kept only in its storage; nothing of theirs is in our files.
// Lichess sets we do not ship because the licence is copyleft, freeware or not stated (lila COPYING.md, read Nov 22). Non-commercial (NC) sets are in with nc = 1 (Leif, Nov 22) and show Personal use only. One row per set: [id, name, author, licence, licence link, nc].
const GPL2 = 'https://www.gnu.org/licenses/gpl-2.0.txt', GPL3 = 'https://www.gnu.org/licenses/quick-guide-gplv3.en.html', AGPL = 'https://www.gnu.org/licenses/agpl-3.0.html', NS = 'licence not stated', NC4 = 'https://creativecommons.org/licenses/by-nc-sa/4.0/', NCSA = 'CC BY-NC-SA 4.0';
const ADDONS = [
  ['alpha', 'Alpha', 'Eric Bentzen', 'free for personal non commercial use', 'http://www.enpassant.dk/chess/downl/alpha.zip', 1],
  ['anarcandy', 'Anarcandy', 'caderek', NCSA, NC4, 1],
  ['caliente', 'Caliente', 'avi', NCSA, NC4, 1],
  ['california', 'California', 'Jerry S.', NCSA, NC4, 1],
  ['cardinal', 'Cardinal', 'sadsnake1', NCSA, NC4, 1],
  ['chess7', 'Chess7', 'Style-7', 'Freeware', 'http://www.styleseven.com/'],
  ['chessboart', 'Chessboart', 'Michał Fudalej / ChessboArt', NCSA, NC4, 1],
  ['companion', 'Companion', 'David L. Brown', 'Freeware', 'http://www.enpassant.dk/chess/fonteng.htm#GC'],
  ['cooke', 'Cooke', 'fejfar', NCSA, NC4, 1],
  ['dubrovny', 'Dubrovny', 'sadsnake1', NCSA, NC4, 1],
  ['fresca', 'Fresca', 'sadsnake1', NCSA, NC4, 1],
  ['gioco', 'Gioco', 'sadsnake1', NCSA, NC4, 1],
  ['governor', 'Governor', '', NS, ''],
  ['horsey', 'Horsey', 'cham, michael1241', NCSA, NC4, 1],
  ['icpieces', 'IC Pieces', 'sadsnake1', NCSA, NC4, 1],
  ['kosal', 'Kosal', '', NS, ''],
  ['leipzig', 'Leipzig', 'Armando Hernandez Marroquin', 'Freeware', 'http://www.enpassant.dk/chess/fonteng.htm#LEIPZIG'],
  ['letter', 'Letter', 'usolando', 'AGPLv3+', AGPL],
  ['maestro', 'Maestro', 'sadsnake1', NCSA, NC4, 1],
  ['merida', 'Merida', 'Armando Hernandez Marroquin', 'GPLv2+', GPL2],
  ['mpchess', 'MPChess', 'Maxime Chupin', 'GPLv3+', GPL3],
  ['pirouetti', 'Pirouetti', 'pirouetti', 'AGPLv3+', AGPL],
  ['pixel', 'Pixel (Lichess)', 'therealqtpi', 'AGPLv3+', AGPL],
  ['reillycraig', 'Reilly Craig', 'Reilly Craig', NS, ''],
  ['riohacha', 'Riohacha', '', NS, ''],
  ['staunty', 'Staunty', 'sadsnake1', NCSA, NC4, 1],
  ['tatiana', 'Tatiana', 'sadsnake1', NCSA, NC4, 1],
  ['xkcd', 'xkcd', 'Randall Munroe', 'CC BY-NC-SA 2.5', 'https://xkcd.com/license.html', 1]
].map(([id, name, author, licence, licUrl, nc]) => ({ id, name, author, licence, licUrl, nc: !!nc, from: 'Lichess', source: 'https://github.com/lichess-org/lila/tree/master/public/piece/' + id, raw: 'https://raw.githubusercontent.com/lichess-org/lila/master/public/piece/' + id + '/' }));
async function fetchAddon(a, get) {   // get = fetch -> validate()'s result for the 12 pictures, held to the same checks as a shared set file
  const svgs = {};
  try { await Promise.all(NAMES.map(async k => { const r = await get(a.raw + k + '.svg'); if (!r || !r.ok) throw new Error('http'); svgs[k] = await r.text(); })); }
  catch (e) { return { ok: false, why: 'Could not download ' + a.name + '. Check the internet connection; the source may also have moved.' }; }
  const r = validate({ format: 'fianchetto-pieces', v: 1, name: a.name, made: new Date().toISOString(), author: a.author, licence: a.licence, source: a.source, params: null, svgs });
  return r.ok ? r : { ok: false, why: 'The download of ' + a.name + ' did not pass the checks, so nothing was saved. ' + r.why };
}
const link = (h, t) => '<a href="' + esc(h) + '" target="_blank" rel="noopener noreferrer">' + esc(t) + '</a>';
const NCTAG = '<span class="pmy-nc" style="display:inline-block;border:1px solid var(--line);border-radius:6px;padding:0 5px;color:var(--text);white-space:nowrap">Personal use only</span>';
const credit = s => {   // 'by X · licence · from Lichess' (HTML, escaped), plus the Personal use only tag for a non-commercial add-on; only our own add-on list gives links, a shared file's text stays text
  const a = ADDONS.find(x => x.source === s.source);
  return [s.author && 'by ' + esc(s.author), s.licence && (a && a.licUrl ? link(a.licUrl, s.licence) : esc(s.licence)), s.source && (a ? link(a.source, 'from ' + a.from) : 'from ' + esc(s.source)), a && a.nc && NCTAG].filter(Boolean).join(' · ');
};
const pure = { ADDONS, fetchAddon, credit, fits, picDims, NAMES, LIM, CFG, url, esc, hex, lum, cr, analyse, iou, judge, validate, toFile, sizeKB, clampP, slots, pieceWhy, EASY, easyOf, colsOf, matFor, fixCols, baseMats };
if (typeof module !== 'undefined' && module.exports) { module.exports = pure; return; }

// ---------- the screen ----------
const PM = () => window.PieceMaker, CS = () => window.ChessSet, $ = id => document.getElementById(id);
const st = () => window.ChessApp && ChessApp.store;
const list = () => { const L = st() ? st().get('piece-mine', []) : []; return Array.isArray(L) ? L.filter(s => s && /^my-[a-z0-9]+$/.test(s.id) && s.svgs) : []; };
const keep = L => { if (!st() || !st().set('piece-mine', L)) throw new Error('not saved'); if (CS() && CS().mineRefresh) CS().mineRefresh(); };   // throws when storage is full or off
const newId = () => 'my-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const toast = m => window.A && A.toast(m, 4500);
const FULL = 'You have 24 sets, the most there is room for. Delete one first.', NOROOM = 'There is no room left in this browser to save it. Delete a set first.', ALLUSED = 'Your sets use all the room set aside for them. Delete one first.';
const GN = { All: 'All pieces', K: 'King', Q: 'Queen', R: 'Rook', B: 'Bishop', N: 'Knight', P: 'Pawn' }, GO = ['All', 'K', 'Q', 'R', 'B', 'N', 'P'];
const icon = d => '<svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true"><path d="' + d + '" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const UPIC = icon('M20 8V26M12 15L20 7L28 15M9 27V33H31V27'), PLUS = icon('M20 9V31M9 20H31');
const fmt = v => String(+(+v).toFixed(2));
let S = null; const thumbs = {};

const files = () => {   // the 12 pictures now on screen, { wK: svg text | data URL }
  if (S.easy) { S.err = S.e3 || ''; return S.r3f || {}; }
  if (S.mode === 'up') { S.err = ''; return S.up; }
  try { const f = PM().build(S.P).files, o = {}; NAMES.forEach(k => { o[k] = f[k + '.svg']; }); S.last = o; S.err = ''; } catch (e) { S.err = 'These settings do not draw. Move the last slider back.'; }
  return S.last || {};
};
const boardsAll = () => (CS() ? CS().THEMES : []).filter(t => t[2] && t[3]).map(t => [t[0], t[2], t[3], t[1]]);
const strip = () => { const T = CS() ? CS().THEMES : []; return [['Your board', 'var(--sqL)', 'var(--sqD)']].concat(['mono', 'midnight', 'neon'].map(id => T.find(t => t[0] === id)).filter(Boolean).map(t => [t[1], t[2], t[3]])); };
const sec = (t, body) => '<div class="pmk-sec"><div class="pmk-l">' + t + '</div>' + body + '</div>';
const tile = (attr, on, pic, name, title) => '<button class="pmk-t" ' + attr + ' aria-pressed="' + !!on + '"' + (title ? ' title="' + esc(title) + '"' : '') + '><i class="pmk-ph">' + pic + '</i><span>' + esc(name) + '</span></button>';
const chips = (opts, attr, cur) => '<div class="pmk-chips">' + opts.map(([id, h]) => '<button class="chip" data-' + attr + '="' + esc(id) + '" aria-pressed="' + (id === cur) + '">' + h + '</button>').join('') + '</div>';
const palOf = P => typeof P.pal === 'object' ? P.pal : PM().PALS[P.pal] || PM().PALS[Object.keys(PM().PALS)[0]];
const famOf = id => PM().FAMILIES.find(f => f.id === id) || PM().FAMILIES[0];
const knob = k => {
  const v0 = PM().get(S.P, k.key), v = k.invert && v0 != null ? k.min + k.max - v0 : v0, id = 'pmk-' + k.key.replace(/\W/g, '-');   // invert: the slider runs the other way from the stored number
  return '<label class="pmk-k" for="' + id + '"><span>' + esc(k.label) + '</span>' + (k.options
    ? '<select id="' + id + '" data-k="' + esc(k.key) + '">' + k.options.map(o => '<option value="' + esc(o.id) + '"' + (o.id === v ? ' selected' : '') + '>' + esc(o.name) + '</option>').join('') + '</select>'
    : '<input type="range" id="' + id + '" data-k="' + esc(k.key) + '" min="' + k.min + '" max="' + k.max + '" step="' + k.step + '" value="' + esc(v ?? k.min) + '"><b>' + fmt(v ?? k.min) + '</b>') + '</label>';
};
const applies = k => {   // a knob that changes nothing on this set is hidden; compared in the cheap flat look (px only matters in the pixel look)
  if (k.key === 'px') return S.P.render === 'pixel';
  const c = S.live || (S.live = {});
  if (!(k.key in c)) { try { const M = PM(), Q = M.set(S.P, 'render', 'flat'), a = M.build(M.set(Q, k.key, k.options ? k.options[0].id : k.min)).files, b = M.build(M.set(Q, k.key, k.options ? k.options[k.options.length - 1].id : k.max)).files; c[k.key] = NAMES.some(n => a[n + '.svg'] !== b[n + '.svg']); } catch (e) { c[k.key] = true; } }
  return c[k.key];
};
const shell = () => '<div class="hd"><b>Piece maker</b></div><div class="pmk-pv">' +
  '<div class="pmk-row">' + NAMES.map(k => '<i><img data-pc="' + k + '" alt="' + nm(k) + '"></i>').join('') + '</div>' +
  '<div class="pmk-strip">' + strip().map(([n, l, d]) => '<div class="pmk-b"><span class="pmk-b4">' + [['wK', l], ['bK', d], ['wN', d], ['bN', l]].map(([k, bg]) => '<i style="background:' + bg + '"><img data-pc="' + k + '" alt=""></i>').join('') + '</span><span class="small mute">' + esc(n) + '</span></div>').join('') + '</div>' +
  '<div class="pmk-chk small" id="pmkChk" aria-live="polite"></div><div class="small mute" id="pmkDraw" aria-live="polite"></div><div class="pmk-msg small" id="pmkMsg" role="alert"></div></div>' +
  '<div class="bd" id="pmk"><div id="pmkCtl"></div>' + sec('Save', '<div class="pmk-save"><label>Name <input type="text" id="pmkName" maxlength="40" placeholder="My set"></label><label>Made by (optional) <input type="text" id="pmkAuth" maxlength="60"></label></div>') +
  '<div class="row"><button class="ib" id="pmkNo">Cancel</button><button class="pri" id="pmkOk">Save</button></div></div>';
// ---- easy mode: shape, material, colours; the 12 pieces drawn in 3D one per tick (the page stays live, a newer pick drops the old run)
const R3 = () => window.PieceRender3D, T3 = {};
let cv3 = null;
const enc = b => {   // WEBP where the browser makes it (a third of the PNG size), else PNG
  const c = cv3 || (cv3 = document.createElement('canvas')); c.width = b.w; c.height = b.h; c.getContext('2d').putImageData(new ImageData(b.data, b.w, b.h), 0, 0);
  const u = c.toDataURL('image/webp', 0.92); return /^data:image\/webp;/.test(u) ? u : c.toDataURL('image/png');
};
const sw = c => '<span class="pmk-sw" style="background:' + esc(c) + '"></span>';
const tile2 = (attr, on, th, name) => tile(attr, on, '', name).replace('<i class="pmk-ph"></i>', '<span class="pmk-ph2"><i><img data-th="' + th + ':0" alt=""></i><i><img data-th="' + th + ':1" alt=""></i></span>');
const easyCtl = () => {
  const E = S.e, R = R3(), [w, b] = colsOf(E, R), h = [];
  h.push(sec('1. Shape', '<div class="pmk-g pmk-e">' + EASY.fams.map(([id, n]) => tile2('data-ef="' + id + '"', E.fam === id, 'f:' + id, n)).join('') + '</div>'));
  h.push(sec('2. Material', '<div class="pmk-g pmk-e">' + baseMats(R).map(m => tile2('data-em="' + m.id + '"', E.mat === m.id, 'm:' + m.id, m.name)).join('') + '</div>'));
  h.push(sec('3. Colours <span class="small mute">(optional)</span>', chips(EASY.pairs.map(([id, n, pw, pb]) => [id, sw(pw || colsOf({ mat: E.mat, col: 'own' }, R)[0]) + sw(pb || colsOf({ mat: E.mat, col: 'own' }, R)[1]) + esc(n)]).concat([['custom', 'Custom']]), 'ep', E.col) +
    (E.col === 'custom' ? '<div class="pmk-cols">' + [['w', 'White pieces', w], ['b', 'Black pieces', b]].map(([c, l, v]) => '<label>' + l + ' <input type="color" data-ec="' + c + '" value="' + esc(v) + '"></label>').join('') + '</div>' : '')));
  h.push('<div class="pmk-sec row pmk-more"><button class="ib" id="pmkMore">More options</button><span class="small mute">Sliders, knight heads, flat looks or your own pictures.</span></div>');
  return h.join('');
};
const paintTh = () => { const d = $('pmkCtl'); if (d && S && S.thk) d.querySelectorAll('img[data-th]').forEach(i => { const [k, n] = i.dataset.th.split(/:(?=\d$)/), u = T3[S.thk[k]] && T3[S.thk[k]][n]; if (u && i.getAttribute('src') !== u) i.src = u; }); };
function draw3d() {
  if (!S || !S.easy) return; const R = R3(), M = PM(), E = S.e, tok = S.job = (S.job || 0) + 1, out = {}, steps = [];
  const [w, b] = colsOf(E, R), mid = matFor(R, E.mat, w, b), P = M.family(famOf(E.fam)), thumb = (key, Q, m, pcs) => { if (!(key in T3)) steps.push(() => { T3[key] = pcs.map(k => enc(R.render(Q, m, k[1], k[0], 48, 2))); paintTh(); }); return key; };
  NAMES.forEach(k => steps.push(() => { out[k] = enc(R.render(P, mid, k[1], k[0], EASY.px, EASY.ss)); }));
  steps.push(() => { S.r3f = out; S.drawn = tok; S.e3 = ''; $('pmkDraw').textContent = ''; paint(); const a = S.after; S.after = null; if (a) a(); });
  S.thk = {};
  EASY.fams.forEach(([id]) => { S.thk['f:' + id] = thumb('f' + id + mid, M.family(famOf(id)), mid, ['wK', 'wN']); });
  baseMats(R).forEach(m => { const c = E.col === 'own' ? [null, null] : [w, b], m2 = matFor(R, m.id, c[0], c[1]); S.thk['m:' + m.id] = thumb('m' + E.fam + m2, P, m2, ['wK', 'bK']); });
  clearTimeout(S.dw); S.dw = setTimeout(() => { if (S && S.job === tok && S.drawn !== tok && $('pmkDraw')) $('pmkDraw').textContent = 'Drawing...'; }, 300);
  const run = () => {
    if (!S || S.job !== tok) return;
    try { steps.shift()(); } catch (e) { S.e3 = 'This set did not draw. Pick another shape or material.'; S.after = null; $('pmkDraw').textContent = ''; return msg(S.e3); }
    if (steps.length) setTimeout(run, 0);
  };
  setTimeout(run, 0);
}
const easyPick = (e, fo) => { S.e = e; ctl(fo); draw3d(); };
const fix = () => { if (!S || !S.easy || !S.words) return; S.fixing--; easyPick(fixCols(S.e, S.words, R3())); };
const ctl = fo => {
  if (S.easy) { $('pmkCtl').innerHTML = easyCtl(); paint(); paintTh(); if (fo) { const x = $('pmkCtl').querySelector(fo); if (x) x.focus(); } return; }
  const M = PM(), P = S.P, h = [];
  if (R3()) h.push('<div class="pmk-sec row pmk-more"><button class="ib" id="pmkEasy">Back to simple</button><span class="small mute">Shape, material and colours, drawn in 3D.</span></div>');
  h.push(sec('Start from', '<div class="pmk-g">' + M.FAMILIES.map(f => {
    if (!(f.id in thumbs)) { try { const Q = M.family(f); thumbs[f.id] = url(M.build(Q).files['wK.svg']); } catch (e) { thumbs[f.id] = ''; } }
    return tile('data-fam="' + esc(f.id) + '"', S.mode === 'shape' && S.from === f.id, thumbs[f.id] ? '<img src="' + thumbs[f.id] + '" alt="">' : '', f.name, f.look);
  }).join('') + tile('data-up="1"', S.mode === 'up', UPIC, 'Your own pictures', 'Upload SVG, PNG or WEBP files') + '</div>'));
  if (S.mode === 'up') h.push(sec('Your pictures', '<div class="small mute">SVG, PNG or WEBP. Files named like wK.svg or bq.png go to their own place; other files fill the empty places in order. PNG and WEBP are made 256 px at most.</div>' +
    '<div class="row" style="margin:6px 0"><button class="ib" id="pmkPick">Pick up to 12 files</button></div><div class="pmk-g pmk-slots">' + NAMES.map(k => '<button class="pmk-t" data-slot="' + k + '" title="Pick the ' + nm(k) + ' picture"><i class="pmk-ph"><img data-pc="' + k + '" alt=""></i><span>' + cap(nm(k)) + '</span></button>').join('') + '</div>'));
  else {
    const pal = palOf(P), kn = M.KNOBS.find(k => k.key === 'N.id'), kname = id => ((kn && kn.options && kn.options.find(o => o.id === id)) || { name: cap(id) }).name;
    const groups = [...new Set(M.KNOBS.map(k => k.group))].sort((a, b) => (GO.indexOf(a) + 1 || 99) - (GO.indexOf(b) + 1 || 99)), tab = groups.includes(S.tab) ? S.tab : groups[0];
    h.push(sec('Look', chips(M.RENDERS.map(r => [r.id, esc(r.name)]), 'rd', P.render)));
    h.push(sec('Colours', chips(Object.keys(M.PALS).map(id => [id, '<span class="pmk-sw" style="background:' + esc(M.PALS[id].w.fill) + '"></span><span class="pmk-sw" style="background:' + esc(M.PALS[id].b.fill) + '"></span>' + esc(cap(id))]), 'pal', typeof P.pal === 'string' ? P.pal : '') +
      '<div class="pmk-cols">' + [['w', 'fill', 'White fill'], ['w', 'edge', 'White edge'], ['b', 'fill', 'Black fill'], ['b', 'edge', 'Black edge']].map(([c, f, l]) => '<label>' + l + ' <input type="color" data-col="' + c + f + '" value="' + esc(pal[c][f]) + '"></label>').join('') + '</div>'));
    h.push(sec('Knight head', '<div class="pmk-g pmk-kn">' + Object.keys(M.KNIGHTS).map(id => tile('data-kn="' + esc(id) + '"', P.N && P.N.id === id, '<img data-kt="' + esc(id) + '" alt="">', kname(id))).join('') + '</div>'));
    const ks = M.KNOBS.filter(k => k.group === tab && k.key !== 'N.id' && applies(k));
    h.push(sec('Shape', chips(groups.map(g => [g, esc(GN[g] || g)]), 'tab', tab) + '<div class="pmk-knobs">' + (ks.length ? ks.map(knob).join('') : '<div class="small mute">Nothing to change here for this set.</div>') + '</div>' +
      '<div class="row" style="margin-top:8px"><button class="ib" id="pmkReset">Reset to ' + esc(famOf(S.from).name) + '</button></div>'));
  }
  $('pmkCtl').innerHTML = h.join(''); paint();
  if (fo) { const x = $('pmkCtl').querySelector(fo); if (x) x.focus(); }
};
const paint = () => {
  const d = $('pmk') && $('dlg'); if (!d) return; const f = files(), M = PM(), set = (i, u) => { if (!u) i.removeAttribute('src'); else if (i.getAttribute('src') !== u) i.src = u; };
  d.querySelectorAll('img[data-pc]').forEach(i => set(i, f[i.dataset.pc] && url(f[i.dataset.pc])));
  if (S.mode !== 'up') d.querySelectorAll('img[data-kt]').forEach(i => { try { const Q = M.set(S.P, 'N.id', i.dataset.kt); set(i, url(M.svgFor(M.BUILD.N(Q), 'w', Q))); } catch (e) { } });
  msg(S.err); clearTimeout(S.ct); S.ct = setTimeout(check, 250);
};
const later = () => { clearTimeout(S.dt); S.dt = setTimeout(paint, 60); };
const msg = t => { const m = $('pmkMsg'); if (m) m.textContent = t || ''; };
async function check() {   // the scanner's checks, live: rasterize each piece at 128 and 24 px from an <img>, then the pure sums above
  const out = $('pmkChk'); if (!out || !S) return; const tok = S.ck = (S.ck || 0) + 1, f = files(), miss = NAMES.filter(k => !f[k]);
  if (S.easy && S.drawn !== S.job) return;   // the end of the drawing paints and checks again
  if (miss.length) { out.innerHTML = '<b>' + miss.length + ' of 12 pictures missing.</b> Add them to check the set.'; return; }
  const px = {}, cv = {};
  try {
    for (const s of [CFG.box, CFG.small]) { const c = document.createElement('canvas'); c.width = c.height = s; cv[s] = c.getContext('2d', { willReadFrequently: true }); }
    for (const k of NAMES) {
      const im = new Image(); im.src = url(f[k]); const ok = await im.decode().then(() => 1, () => 0); px[k] = {};
      if (!S || tok !== S.ck) return;   // closed, or a newer change started its own check
      for (const s of [CFG.box, CFG.small]) {
        const x = cv[s]; x.clearRect(0, 0, s, s); if (!ok) { px[k][s] = null; continue; }
        let w = s, h = s; if (IMG_RE.test(f[k]) && im.naturalWidth && im.naturalHeight) { const r = Math.min(s / im.naturalWidth, s / im.naturalHeight); w = im.naturalWidth * r; h = im.naturalHeight * r; }   // a picture keeps its shape; SVG fills the box as in the scanner
        x.drawImage(im, (s - w) / 2, (s - h) / 2, w, h); px[k][s] = x.getImageData(0, 0, s, s).data;
      }
    }
  } catch (e) { if (out.isConnected) out.textContent = 'The checks could not run in this browser.'; return; }
  if (!S || tok !== S.ck || !out.isConnected) return;
  const r = judge(px, boardsAll()), cu = S.easy && S.e.col === 'custom' && r.words.length;
  out.innerHTML = r.words.length ? '<b>Check:</b><ul>' + r.words.map(w => '<li>' + esc(w) + '</li>').join('') + '</ul>' + (cu ? '<button class="ib" id="pmkFix">Fix contrast</button>' : '') : '<b>Looks good.</b> Every piece reads on every board, and no two look alike when small.';
  S.words = r.words; if (cu) $('pmkFix').onclick = () => { S.fixing = 6; fix(); };
  if (cu && S.fixing > 0) fix(); else S.fixing = 0;   // Fix contrast keeps nudging until the check passes (6 steps at most)
}
const pickFiles = (multi, on) => { const i = document.createElement('input'); i.type = 'file'; i.multiple = multi; i.accept = '.svg,.png,.webp,image/svg+xml,image/png,image/webp'; i.onchange = () => on([...i.files]); i.click(); };
async function readPic(f) {   // SVG kept as text; PNG / WEBP redrawn through a canvas to at most 256 px
  const n = f.name.toLowerCase();
  if (/\.svg$/.test(n) || f.type === 'image/svg+xml') { if (f.size > LIM.svgB) throw new Error('an SVG over 64 KB'); const t = await f.text(), w = pieceWhy(t); if (w) throw new Error('this file ' + w); return t; }
  if (!/\.(png|webp)$/.test(n) && !/^image\/(png|webp)$/.test(f.type)) throw new Error('not an SVG, PNG or WEBP file');
  if (f.size > 15e6) throw new Error('a picture over 15 MB');
  const b = await createImageBitmap(f), r = Math.min(1, LIM.img / Math.max(b.width, b.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(b.width * r)); c.height = Math.max(1, Math.round(b.height * r)); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); if (b.close) b.close();
  const u = c.toDataURL('image/png'); if (u.length > LIM.imgB) throw new Error('still over 300 KB at 256 px'); return u;
}
async function addFiles(fs, slot) {
  const notes = []; if (fs.length > 12) { notes.push('Only the first 12 files were used.'); fs = fs.slice(0, 12); }
  const to = slot ? [slot] : slots(fs.map(f => f.name), S.up);
  for (let i = 0; i < fs.length; i++) { if (!to[i]) continue; try { S.up[to[i]] = await readPic(fs[i]); } catch (e) { notes.push(fs[i].name.slice(0, 40) + ': ' + e.message + '.'); } }
  ctl(); msg(notes.join(' '));
}
function save() {
  const name = $('pmkName').value.trim(), au = $('pmkAuth').value.trim(), f = files();
  if (!name) { $('pmkName').focus(); return msg('Give the set a name first.'); }
  if (!plain(name, LIM.name) || !plain(au, LIM.author, true)) return msg('Names are plain text: up to 40 characters for the set, 60 for the maker.');
  if (S.easy && S.drawn !== S.job && !S.e3) { S.after = save; return msg('Still drawing. It saves in a moment.'); }
  const miss = NAMES.filter(k => !f[k]); if (miss.length) return msg('Add a picture for the ' + say(miss.map(nm)) + ' first.');
  if (S.err) return msg(S.err);
  const up = !S.easy && S.mode === 'up', L = list(), s = { id: S.edit || newId(), name, made: new Date().toISOString(), from: S.easy ? S.e.fam : up ? 'upload' : S.from, params: S.easy ? Object.assign({}, PM().family(famOf(S.e.fam)), { r3: S.e }) : up ? null : S.P, svgs: Object.assign({}, f) };
  if (au) s.author = au;
  const was = S.edit && L.find(x => x.id === S.edit); if (was) ['licence', 'source'].forEach(k => { if (was[k]) s[k] = was[k]; });   // an edited download keeps its credit
  const kb = sizeKB(s); if (kb > LIM.setB / 1000) return msg('This set is ' + kb + ' KB; a set can be 400 KB at most. Use smaller pictures or SVG files.');
  const i = L.findIndex(x => x.id === s.id); if (i < 0 && L.length >= LIM.sets) return msg(FULL);
  if (i >= 0) L[i] = s; else L.unshift(s);
  if (!fits(L)) return msg(ALLUSED);
  try { keep(L); } catch (e) { return msg(NOROOM); }
  const done = S.done, fresh = i < 0; A.closeDlg(); S = null;
  if (fresh && CS()) CS().setMany({ pieces: s.id, pw: '', pb: '' });
  toast(fresh ? 'Saved "' + name + '". Your boards use it now.' : 'Saved "' + name + '".'); if (done) done();
}
const wire = () => {
  const M = PM(), b = $('pmk');
  $('pmkNo').onclick = () => { A.closeDlg(); S = null; }; $('pmkOk').onclick = save;
  b.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t || !S) return; const d = t.dataset;
    if (d.fam || d.rd || d.kn || t.id === 'pmkReset') S.live = null;   // which knobs do something can change
    if (d.ef || d.em || d.ep) { S.fixing = 0; const R = R3(), c = d.ep === 'custom' ? colsOf(S.e, R) : []; return easyPick(Object.assign({}, S.e, d.ef ? { fam: d.ef } : d.em ? { mat: d.em } : d.ep === 'custom' ? { col: 'custom', w: c[0], b: c[1] } : { col: d.ep }), '[data-' + (d.ef ? 'ef="' + d.ef : d.em ? 'em="' + d.em : 'ep="' + d.ep) + '"]'); }
    if (t.id === 'pmkMore') { S.easy = false; S.mode = 'shape'; S.from = S.e.fam; S.P = M.family(famOf(S.e.fam)); S.live = null; S.job++; $('pmkDraw').textContent = ''; return ctl('#pmkEasy'); }
    if (t.id === 'pmkEasy') { S.easy = true; return easyPick(S.e, '#pmkMore'); }
    if (d.fam) { S.mode = 'shape'; S.from = d.fam; S.P = M.family(famOf(d.fam)); ctl('[data-fam="' + d.fam + '"]'); }
    else if (d.up) { S.mode = 'up'; ctl('[data-up]'); }
    else if (d.rd) { S.P = M.set(S.P, 'render', d.rd); ctl('[data-rd="' + d.rd + '"]'); }
    else if (d.pal) { S.P = M.set(S.P, 'pal', d.pal); ctl('[data-pal="' + d.pal + '"]'); }
    else if (d.kn) { S.P = M.set(S.P, 'N.id', d.kn); ctl('[data-kn="' + d.kn + '"]'); }
    else if (d.tab) { S.tab = d.tab; ctl('[data-tab="' + d.tab + '"]'); }
    else if (d.slot) pickFiles(false, fs => fs.length && addFiles(fs, d.slot));
    else if (t.id === 'pmkPick') pickFiles(true, fs => fs.length && addFiles(fs));
    else if (t.id === 'pmkReset') { S.P = M.family(famOf(S.from)); ctl('#pmkReset'); }
  });
  b.addEventListener('input', e => {
    const t = e.target, d = t.dataset; if (!S) return;
    if (d.ec) { S.fixing = 0; S.e = Object.assign({}, S.e, { [d.ec]: t.value.toLowerCase() }); clearTimeout(S.et); S.et = setTimeout(draw3d, 120); return; }   // the colour well stays open while dragging, so no redraw of the controls
    if (d.k && t.tagName === 'SELECT') { S.P = M.set(S.P, d.k, t.value); S.live = null; ctl('[data-k="' + d.k + '"]'); }   // a pick can turn a part on or off, so the knob list is redrawn
    else if (d.k) { const k = M.KNOBS.find(x => x.key === d.k) || {}; S.P = M.set(S.P, d.k, k.invert ? k.min + k.max - +t.value : +t.value); const v = t.nextElementSibling; if (v && v.tagName === 'B') v.textContent = fmt(t.value); later(); }
    else if (d.col) { const p = JSON.parse(JSON.stringify(palOf(S.P))); p[d.col[0]][d.col.slice(1)] = t.value; S.P = M.set(S.P, 'pal', p); b.querySelectorAll('[data-pal]').forEach(x => x.setAttribute('aria-pressed', 'false')); later(); }
  });
};
function open(o = {}) {   // o.edit = a saved set's id; o.done() runs after a save
  const M = PM(); if (!M || !window.A) return toast && toast('The piece maker did not load.');
  const ed = o.edit ? list().find(s => s.id === o.edit) : null, f0 = M.FAMILIES[0];
  S = { done: o.done, edit: ed ? ed.id : null, tab: 'All', mode: ed && !ed.params ? 'up' : 'shape', up: ed && !ed.params ? Object.assign({}, ed.svgs) : {}, from: ed && ed.params ? ed.from : f0.id };
  try { S.P = ed && ed.params ? (ed.from === 'file' ? clampP(ed.params, M) : M.merge(M.DEF, ed.params)) : M.family(f0); M.build(S.P); } catch (e) { S.P = M.family(f0); S.from = f0.id; }
  const e3 = R3() && (ed ? ed.params && easyOf(S.P, R3()) : { fam: EASY.fams[0][0], mat: baseMats(R3())[0].id, col: 'own' });   // a new set and a saved 3D set open in easy mode
  S.easy = !!e3; S.e = e3 || { fam: EASY.fams[0][0], mat: 'plastic', col: 'own' };
  if (e3) { S.P = M.family(famOf(e3.fam)); S.from = e3.fam; }
  A.dlg(shell()); $('pmkName').value = ed ? ed.name : ''; $('pmkAuth').value = (ed && ed.author) || '';
  wire(); ctl(); draw3d();
}
const ov = $('ov'); if (ov) ov.addEventListener('mousedown', e => { if (e.target === ov && $('pmk')) e.stopImmediatePropagation(); }, true);   // a click beside the maker does not throw the set away (core.js closes a dialog on a backdrop click)

// ---------- the Pieces picker part (chess-board-ui.js calls these) ----------
const download = (name, text) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
const exportSet = id => { const s = list().find(x => x.id === id); if (!s) return; download((s.name.replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'pieces') + '.pieces.json', JSON.stringify(toFile(s))); toast('Saved "' + s.name + '" as a file. Share it; anyone can open it with Open a set file.'); };
async function importFile(f, done) {
  if (!f) return; if (f.size > 4e6) return toast('That file is too big to be a piece set.');
  let j; try { j = JSON.parse(await f.text()); } catch (e) { return toast('That is not a piece set file.'); }
  const r = validate(j); if (!r.ok) return toast('Could not open the set. ' + r.why);
  addSet(r.set, 'file', 'Opened', done);
}
function addSet(set, from, said, done) {   // a checked set from validate() -> saved as one of yours
  const L = list(); if (L.length >= LIM.sets) return toast(FULL);
  const s = { id: newId(), name: set.name, made: set.made || new Date().toISOString(), from, params: set.params, svgs: set.svgs }; ['author', 'licence', 'source'].forEach(k => { if (set[k]) s[k] = set[k]; });
  L.unshift(s); if (!fits(L)) return toast(ALLUSED);
  try { keep(L); } catch (e) { return toast(NOROOM); }
  toast(said + ' "' + s.name + '". Press Use to play with it.'); if (done) done();
}
async function getAddon(id, done) {
  const a = ADDONS.find(x => x.id === id); if (!a || list().some(s => s.source === a.source)) return done();
  const r = await fetchAddon(a, u => fetch(u, { cache: 'no-store' }));
  if (!r.ok) { toast(r.why); return done(); }
  addSet(r.set, 'addon', 'Downloaded', done);
}
const pickerHtml = cell => {
  const L = list(), cur = CS() ? CS().cfg().pieces : '';
  return '<div class="pmy"><div class="pmy-top"><button class="pmy-new" data-pm="new">' + PLUS + '<span>Make your own<span class="small mute">Pick a shape, material and colours</span></span></button>' +
    '<button class="ib" data-pm="open" title="Open a .json piece set file someone shared">Open a set file</button></div>' +
    (L.length ? '<div class="small mute" style="margin:8px 0 2px">Yours (' + L.length + ' of ' + LIM.sets + ')</div>' + L.map(s => '<div class="pmy-r"><div class="pmy-p">' + cell(s.id, 2) + cell(s.id, -5) + '</div><div class="pmy-n"><b>' + esc(s.name) + '</b>' + (credit(s) ? ' <span class="small mute">' + credit(s) + '</span>' : '') + '</div>' +
      '<div class="pmy-b"><button class="ib" data-s="' + s.id + '" aria-pressed="' + (s.id === cur) + '">' + (s.id === cur ? 'In use' : 'Use') + '</button><button class="ib" data-pme="' + s.id + '">Edit</button><button class="ib" data-pmx="' + s.id + '">Copy as file</button><button class="ib dang" data-pmd="' + s.id + '">Delete</button></div></div>').join('') : '') +
    '<details class="pmy-more"' + (moreOpen ? ' open' : '') + '><summary class="small mute" style="cursor:pointer;margin:8px 0 2px">Get more sets (' + ADDONS.length + ')</summary><div class="small mute">Downloaded from Lichess into this browser only, with each maker\'s credit and licence.</div>' + (!moreOpen ? '' : ADDONS.map(a => { const m = L.find(s => s.source === a.source);
      return '<div class="pmy-r"><img src="' + esc(m ? url(m.svgs.wN) : a.raw + 'wN.svg') + '" alt="" width="40" height="40" loading="lazy" style="flex:none"><div class="pmy-n"><b>' + esc(a.name) + '</b> <span class="small mute">' + credit(a) + '</span></div><div class="pmy-b">' + (m ? '<span class="small mute" style="align-self:center">In your sets</span><button class="ib" data-s="' + m.id + '" aria-pressed="' + (m.id === cur) + '">' + (m.id === cur ? 'In use' : 'Use') + '</button>' : '<button class="ib" data-pma="' + a.id + '">Download</button>') + '</div></div>'; }).join('')) + '</details></div>';
};
let moreOpen = false;   // the Get more sets group: nothing is fetched until it is opened
const pickerClick = (e, done) => {   // true when the click was ours
  if (e.target.closest('.pmy-more > summary')) { e.preventDefault(); moreOpen = !moreOpen; done(); const x = document.querySelector('.pmy-more > summary'); if (x) x.focus(); return true; }
  const b = e.target.closest('[data-pm],[data-pme],[data-pmx],[data-pmd],[data-pma]'); if (!b) return false; const d = b.dataset;
  if (d.pm === 'new') open({ done });
  else if (d.pm === 'open') { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = () => importFile(i.files[0], done); i.click(); }
  else if (d.pme) open({ edit: d.pme, done });
  else if (d.pmx) exportSet(d.pmx);
  else if (d.pma) { b.disabled = true; b.textContent = 'Downloading...'; getAddon(d.pma, done); }
  else if (d.pmd) { const s = list().find(x => x.id === d.pmd); if (s) A.confirm('Delete your set "' + s.name + '"? This cannot be undone.', () => { try { keep(list().filter(x => x.id !== s.id)); } catch (e) { return toast('Could not delete it.'); } if (CS() && CS().cfg().pieces === s.id) CS().setMany({ pieces: 'fianchetto', pw: '', pb: '' }); done(); }, 'Delete'); }
  return true;
};
window.PieceMakerUI = Object.assign({ open, pickerHtml, pickerClick, list, importFile, exportSet }, pure);
})();
