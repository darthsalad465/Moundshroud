// A PDF whose index (the xref table) is damaged. PDF.js tries its own repair, and on some locked-for-printing files that repair ends in "No password given" although the file opens with no password.
//   PdfFix.reindex(bytes)             -> the same bytes with a fresh index at the end, or null when it cannot be done. The lock and the pages are left as they are.
//   PdfFix.open(lib, src, bytesOf)    -> the PDF.js document. Opens it the normal way; only when that fails it reads the whole file (bytesOf() -> Uint8Array), rebuilds the index and tries once more.
(() => {
  const MAX = 200e6;   // shortcut: a damaged file over 200 MB is not repaired (the repair holds it about 3 times in memory), scan the bytes without a string when such a book turns up
  const text = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return s; };   // one character per byte
  function reindex(u8) {
    if (!u8 || !u8.length || u8.length > MAX) return null;
    const s = text(u8), at = {}, re = /(?:^|[\r\n\t ])(\d{1,7}) (\d{1,5}) obj(?![A-Za-z0-9])/g; let max = 0, m;
    while ((m = re.exec(s))) { const n = +m[1]; at[n] = [m.index + m[0].indexOf(m[1]), +m[2]]; if (n > max) max = n; }   // a later copy of an object wins, as in a PDF that was saved twice
    // shortcut: only files with a classic "trailer" are repaired, a file that keeps its index in a stream (PDF 1.5 style) is left alone and fails as before
    const tr = (s.match(/trailer\s*<<([\s\S]{0,2000}?)>>\s*startxref/g) || []).map(t => t.replace(/^trailer\s*<<|>>\s*startxref$/g, '')).find(t => /\/Root\s/.test(t));
    const end = s.lastIndexOf('%%EOF') + 5; if (!tr || !max || end < 5) return null;
    const pad = (n, w) => String(n).padStart(w, '0'), rows = ['0000000000 65535 f \n'];
    for (let i = 1; i <= max; i++) rows.push(at[i] ? pad(at[i][0], 10) + ' ' + pad(at[i][1], 5) + ' n \n' : '0000000000 65535 f \n');
    const x = '\nxref\n0 ' + (max + 1) + '\n' + rows.join('') + 'trailer\n<< /Size ' + (max + 1) + ' ' + tr.replace(/\/(Prev|Size|XRefStm)\s+\d+/g, '').trim() + ' >>\nstartxref\n' + (end + 1) + '\n%%EOF\n';
    const out = new Uint8Array(end + x.length); out.set(u8.subarray(0, end)); for (let i = 0; i < x.length; i++) out[end + i] = x.charCodeAt(i);
    return out;
  }
  async function open(lib, src, bytesOf) {
    if (!bytesOf && src && src.data && src.data.length <= MAX) { const copy = src.data.slice(); bytesOf = () => copy; }   // no second read given: keep a copy (PDF.js empties the bytes it is handed). Nov 17: a tool without the second read failed on Chess Tactics for the Tournament Player with "No password given"
    try { return await lib.getDocument(src).promise; }
    catch (e) { let fixed = null; try { fixed = bytesOf && reindex(await bytesOf()); } catch (e2) { } if (!fixed) throw e; return lib.getDocument({ data: fixed }).promise; }
  }
  const api = { reindex, open };
  if (typeof module !== 'undefined') module.exports = api; else window.PdfFix = api;
})();
