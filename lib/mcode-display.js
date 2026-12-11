// Measures, clips, pads, and wraps text for the native Moundshroud Code terminal.
const RESET = '\u001b[0m';

const plain = s => String(s == null ? '' : s).replace(/\u001b\[[0-9;]*m/g, '');
const wide = cp => cp >= 0x1100 && (cp <= 0x115f || (cp >= 0x2e80 && cp <= 0xa4cf) || (cp >= 0xac00 && cp <= 0xd7a3) || (cp >= 0xf900 && cp <= 0xfaff) || (cp >= 0xfe30 && cp <= 0xfe6f) || (cp >= 0xff00 && cp <= 0xff60) || (cp >= 0x1f300 && cp <= 0x1faff) || (cp >= 0x20000 && cp <= 0x3fffd)) ? 2 : 1;
const sw = s => { let n = 0; for (const ch of plain(s)) n += wide(ch.codePointAt(0)); return n; };
const spaces = n => ' '.repeat(Math.max(0, n));
/* cut to a width, keeping the colours that came before it and closing them properly */
function clip(s, w) {
  if (w <= 0) return '';
  if (sw(s) <= w) return s;        // it fits: nothing to cut, and no stray ellipsis at the end
  let out = '', n = 0, i = 0;
  while (i < s.length) {
    const m = /^\u001b\[[0-9;]*m/.exec(s.slice(i));
    if (m) { out += m[0]; i += m[0].length; continue; }
    const ch = String.fromCodePoint(s.codePointAt(i)), cw = wide(ch.codePointAt(0));
    if (n + cw > w - 1) { return out + '…' + RESET; }
    out += ch; n += cw; i += ch.length;
  }
  return out;
}
const padTo = (s, w) => sw(s) > w ? clip(s, w) : s + spaces(w - sw(s));
const padStart = (s, w) => sw(s) > w ? clip(s, w) : spaces(w - sw(s)) + s;
/* word wrap that never breaks a word unless it has to, and keeps blank lines */
function wrap(s, w) {
  w = Math.max(8, w);
  const out = [];
  for (const raw of String(s == null ? '' : s).replace(/\r/g, '').replace(/\t/g, '    ').split('\n')) {
    const line = raw.replace(/\u001b\[[0-9;]*m/g, '');
    if (!line.trim()) { out.push(''); continue; }
    let cur = '';
    for (const word of line.split(/(\s+)/)) {
      if (!word) continue;
      if (sw(cur) + sw(word) <= w) { cur += word; continue; }
      if (cur.trim()) { out.push(cur.replace(/\s+$/, '')); cur = ''; }
      if (sw(word) > w) {               // one long word: cut it
        let piece = '';
        for (const ch of word) { if (sw(piece + ch) > w) { out.push(piece); piece = ''; } piece += ch; }
        cur = piece;
      } else cur = word.replace(/^\s+/, '');
    }
    if (cur.trim()) out.push(cur.replace(/\s+$/, ''));
  }
  return out;
}

module.exports = { plain, wide, sw, spaces, clip, padTo, padStart, wrap };
