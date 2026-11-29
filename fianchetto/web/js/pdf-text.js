// Real-text PDFs (not scans): reads the PDF's own text layer and turns it into one readable HTML page, so the book reader can make its chess moves clickable.
// No OCR, no server, works offline. Diagrams set in a chess font (glyph rows, as Quality Chess books are) are decoded EXACTLY into positions, no scanning, and drawn as small SVG pictures;
// figurine moves (the symbols ¢ £ ¦ ¥ ¤ or the font's own letter codes) become K Q R B N. PDFs whose diagrams are pictures keep them as text only (pin one and use Set up position, or Scan page).
//   PdfText.hasText(doc)              -> Promise<boolean>   does this PDF have real text (a few pages are checked)?
//   PdfText.book(doc, progress(n, N)) -> Promise<{ html, show, images: [{ name, blob }], positions: { 'images/FigN.svg': { fen, by: 'text', verified: true } }, diagrams }>
//        html = the page with images/FigN.svg (saved as a book folder by PdfConvert.save), show = the same page with the pictures inline, to show right away
//   PdfText.book(doc, progress, { from, to }) reads only those pages (a section of the book; progress then counts within it)
//   PdfText.html(doc, progress)       -> Promise<string>    the show page (older callers)
//   PdfText.clean(text), PdfText.decode(chars) -> the two pure parts, for the self-check (tools/pdf-text-test.js)
(() => {
  const FIG = { '♔': 'K', '♚': 'K', '♕': 'Q', '♛': 'Q', '♖': 'R', '♜': 'R', '♗': 'B', '♝': 'B', '♘': 'N', '♞': 'N', '♙': '', '♟': '' };   // figurine notation -> letters
  const FIGSYM = { '¢': 'K', '£': 'Q', '¦': 'R', '¥': 'B', '¤': 'N' };                                      // a figurine font mapped onto symbols (Quality Chess)
  const SQ = '(?=\\s?[a-h]?[1-8]?x?[a-h][1-8])';
  const clean = t => t.replace(/[♔-♟]/g, c => FIG[c])
    .replace(new RegExp('[¢£¥¤¦]' + SQ, 'g'), c => FIGSYM[c]).replace(/=\s?([£¥¤¦])/g, (m, c) => '=' + FIGSYM[c])   // "c8=£" = c8=Q
    .replace(new RegExp('[-]' + SQ, 'g'), c => ({ K: 'K', Q: 'Q', R: 'R', B: 'B', N: 'N' })[String.fromCharCode(c.charCodeAt(0) - 0xF000)] || '')   // the font's own letter codes (K = U+F04B ...; P = a pawn, no letter)
    .replace(/([KQRBN]) (?=[a-h]?[1-8]?x?[a-h][1-8])/g, '$1').replace(/([a-h][1-8]) ([+#])/g, '$1$2')              // "B xf7 +" -> "Bxf7+"
    .replace(/†/g, '+').replace(/‡/g, '#').replace(/[-]/g, ' ')
    .replace(/ﬀ/g, 'ff').replace(/ﬁ/g, 'fi').replace(/ﬂ/g, 'fl').replace(/ﬃ/g, 'ffi').replace(/ﬄ/g, 'ffl').replace(/­/g, '').replace(/[ \t ]+/g, ' ');
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const med = a => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
  const CSS = 'body{max-width:820px;margin:0 auto;padding:24px 20px 60px;font:18px/1.7 Georgia,"Times New Roman",serif;color:#222;background:#fbfaf6}h1,h2,h3{font-family:system-ui,sans-serif;line-height:1.3;margin:1.6em 0 .5em}p{margin:0 0 1em}.pagenum{color:#999;font:12px system-ui,sans-serif;text-align:center;margin:18px 0}.figcenter{text-align:center;margin:12px 0}.figcenter img{width:280px;max-width:100%}';

  async function hasText(doc) {
    let chars = 0; const N = doc.numPages, pick = [1, 2, 3, 4, Math.ceil(N / 2)].filter((n, i, a) => n >= 1 && n <= N && a.indexOf(n) === i);
    for (const n of pick) { try { const tc = await (await doc.getPage(n)).getTextContent(); tc.items.forEach(i => { chars += (i.str || '').trim().length; }); } catch (e) { } if (chars > 400) return true; }
    return chars > 400;
  }

  /* ----- diagrams set in a chess font: rows of glyphs, a rank marker (U+F0C0..U+F0C7 = ranks 1..8) at the left, U+F035 at the right, 8 squares between.
     Pieces: white p n b r q k, black o m v t w l; lowercase on light squares, uppercase on dark; '+' or a space = empty. decode(chars) -> [{ fen, x0, x1, yTop, yBot }] */
  const PIECE = { p: 'P', n: 'N', b: 'B', r: 'R', q: 'Q', k: 'K', o: 'p', m: 'n', v: 'b', t: 'r', w: 'q', l: 'k' };
  function decode(chars) {
    const rows = chars.filter(c => c.c >= 0xF0C0 && c.c <= 0xF0C7).map(left => {
      const right = chars.filter(c => c.c === 0xF035 && Math.abs(c.y - left.y) < 2 && c.x > left.x).sort((a, b) => a.x - b.x)[0]; if (!right) return null;
      const w = (right.x - left.x) / 9, sq = Array(8).fill(0x20);
      for (const c of chars) { if (Math.abs(c.y - left.y) >= 2 || c.x <= left.x || c.x >= right.x || c.c < 0xF000 || c.c > 0xF0FF) continue; const col = Math.round((c.x - left.x) / w); if (col >= 1 && col <= 8) sq[col - 1] = c.c; }
      return { x: left.x, y: left.y, x1: right.x, rank: left.c - 0xF0C0 + 1, sq };
    }).filter(Boolean), used = new Set(), out = [];
    for (const top of rows) {
      if (top.rank !== 8 || used.has(top)) continue;
      const col = rows.filter(r => Math.abs(r.x - top.x) < 4 && r.y <= top.y && !used.has(r)).sort((a, b) => b.y - a.y).slice(0, 8);
      if (col.length !== 8 || col.map(r => r.rank).join('') !== '87654321') continue;
      col.forEach(r => used.add(r));
      let fen = '', ok = true; for (const row of col) { let e = 0; for (const c of row.sq) { const ch = c === 0x20 ? ' ' : String.fromCharCode(c - 0xF000), p = ch === '+' || ch === ' ' ? '' : PIECE[ch.toLowerCase()]; if (p === undefined) ok = false; if (!p) e++; else { if (e) fen += e; e = 0; fen += p; } } if (e) fen += e; fen += '/'; }
      fen = fen.slice(0, -1); if (!ok || (fen.match(/K/g) || []).length !== 1 || (fen.match(/k/g) || []).length !== 1) continue;
      const h = (top.y - col[7].y) / 7 || 10; out.push({ fen, x0: top.x - 4, x1: top.x1 + 4, yTop: top.y + 1.5 * h, yBot: col[7].y - 1.5 * h });   // the box includes the border rows one row above and below, not the caption above them
    }
    return out;
  }
  /* the same on plain letters (Polgar's 5334 Problems; a chess font whose rows read "0sblkZ0s" in the text layer): one text item of 8 characters per rank, from rank 8 down. Light-square forms
     0 P N B R Q K p n b r q k (0 = empty), dark-square forms Z O M A S L J o m a s l j (Z = empty). Every character must fit its square's colour, so a word is never taken for a rank. */
  const A_LIGHT = '0PNBRQKpnbrqk', A_DARK = 'ZOMASLJomasl' + 'j', A_P = 'PNBRQKpnbrqk';
  function decodeAscii(items) {          // items: [{ str, transform, width }] -> [{ fen, x0, x1, yTop, yBot, rx }] as decode()
    const rows = items.filter(i => i.transform && /^[0ZPNBRQKOMASLJpnbrqkomaslj]{8}$/.test(i.str)).map(i => ({ s: i.str, x: i.transform[4], y: i.transform[5], w: i.width || 0 })).sort((a, b) => a.x - b.x || b.y - a.y), out = [];
    for (let a = 0; a < rows.length;) {
      const g = rows.slice(a, a + 8); let ok = g.length === 8 && g.every(r => Math.abs(r.x - g[0].x) < 3);
      if (ok) { const p = g[0].y - g[1].y; ok = p > 0 && g.every((r, i) => !i || Math.abs(g[i - 1].y - r.y - p) < 0.15 * p); }
      let fen = '';
      if (ok) {
        for (let i = 0; i < 8 && ok; i++) {
          let e = 0; for (let j = 0; j < 8; j++) {
            const c = g[i].s[j], light = (i + j) % 2 === 0, set = light ? A_LIGHT : A_DARK; if (!set.includes(c)) { ok = false; break; }
            if (c === '0' || c === 'Z') e++; else { if (e) fen += e; e = 0; fen += A_P[set.indexOf(c) - 1]; }
          }
          if (e) fen += e; fen += '/';
        }
      }
      if (ok) fen = fen.slice(0, -1);
      if (!ok || (fen.match(/K/g) || []).length !== 1 || (fen.match(/k/g) || []).length !== 1) { a++; continue; }
      const h = g[0].y - g[1].y, w = Math.max(...g.map(r => r.w)); out.push({ fen, x0: g[0].x - 14, x1: g[0].x + w + 14, yTop: g[0].y + 1.5 * h, yBot: g[7].y - 1.5 * h, rx: g[0].x }); a += 8;
    }
    return out;
  }
  const GL = { P: '♙', N: '♘', B: '♗', R: '♖', Q: '♕', K: '♔', p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚' };
  const svgOf = fen => {
    let s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320" width="320" height="320">', r = 0, c = 0;
    const put = p => { s += '<rect x="' + c * 40 + '" y="' + r * 40 + '" width="40" height="40" fill="' + (((r + c) & 1) ? '#769656' : '#eeeed2') + '"/>'; if (p) s += '<text x="' + (c * 40 + 20) + '" y="' + (r * 40 + 32) + '" font-size="32" text-anchor="middle" font-family="DejaVu Sans,Segoe UI Symbol,Arial Unicode MS,sans-serif"' + (p === p.toUpperCase() ? ' fill="#fff" stroke="#000" stroke-width="1"' : ' fill="#000"') + '>' + GL[p] + '</text>'; c++; };
    for (const ch of fen) { if (ch === '/') { r++; c = 0; continue; } if (/\d/.test(ch)) { for (let k = 0; k < +ch; k++) put(''); continue; } put(ch); }
    return s + '</svg>';
  };

  /* one page -> its characters (with positions), then its lines (top to bottom as the PDF lists them): { y, x0, x1, size, t } or { y, fig } for a diagram */
  async function pageParts(page, figBase) {
    const H = page.getViewport({ scale: 1 }).height, tc = await page.getTextContent(), chars = [], lines = [], figs = []; let cur = null;
    for (const it of tc.items) { if (!it.str || !it.transform) continue; const adv = (it.width || 0) / Math.max(1, it.str.length); [...it.str].forEach((ch, k) => chars.push({ x: it.transform[4] + k * adv, y: it.transform[5], c: ch.charCodeAt(0) })); }
    const dia = decode(chars).concat(decodeAscii(tc.items)), inBox = (x, y) => dia.some(d => x >= d.x0 && x <= d.x1 && y >= d.yBot && y <= d.yTop);
    dia.forEach((d, i) => { const name = figBase + (figs.length + 1); figs.push({ name, fen: d.fen }); lines.push({ y: d.yTop, x0: d.x0, x1: d.x1, size: 0, t: '', fig: name }); });
    for (const it of tc.items) {
      if (it.str === undefined || !it.transform) continue; if (!it.str && !it.hasEOL) continue;
      const x = it.transform[4], y = it.transform[5], size = Math.abs(it.transform[3]) || it.height || 10;
      const nb = dia.find(d => d.rx !== undefined && x >= d.rx && x <= d.x1 && y >= d.yBot && y <= d.yTop);
      if (nb && /^\d{1,4}$/.test(it.str.trim())) { lines.push({ y: nb.yTop + 1, x0: x, x1: x + (it.width || 0), size, t: it.str.trim() }); continue; }   // the number printed over a diagram: a line before it
      if (inBox(x, y)) continue;                                                                               // the glyphs of a diagram
      if (cur && Math.abs(y - cur.y) <= 0.45 * Math.max(size, cur.size)) {
        const gap = x - cur.x1; cur.t += (gap > 0.18 * size && !/\s$/.test(cur.t) && !/^\s/.test(it.str) ? ' ' : '') + it.str; cur.x1 = Math.max(cur.x1, x + (it.width || 0)); cur.size = Math.max(cur.size, size);
      } else if (it.str.trim()) { cur = { y, x0: x, x1: x + (it.width || 0), size, t: it.str }; lines.push(cur); }
    }
    return { lines: lines.map(l => (l.fig ? l : (l.t = clean(l.t).trim(), l))).filter(l => l.fig || l.t), H, W: page.getViewport({ scale: 1 }).width, figs };
  }
  /* a page set in two columns (puzzle pages are): the left column first, then the right, so a caption stays with its diagram and the text reads in order */
  const columns = pg => {
    const W = pg.W || 0, L = pg.lines, by = a => a.sort((p, q) => q.y - p.y), xs = L.filter(l => l.fig).map(l => l.x0).sort((a, b) => a - b); let mid = 0;
    if (xs.length >= 2 && xs[xs.length - 1] - xs[0] > 0.25 * W) { const gaps = xs.map((x, i) => i ? x - xs[i - 1] : 0), k = gaps.indexOf(Math.max(...gaps)); mid = (xs[k - 1] + xs[k]) / 2; }   // diagrams in two columns: split between them
    else { const right = L.filter(l => l.x0 > 0.5 * W).length, left = L.filter(l => l.x1 < 0.52 * W && !l.fig).length; if (W && L.length >= 6 && right >= 0.25 * L.length && left >= 0.25 * L.length) mid = 0.5 * W; }
    if (!mid) return by(L.slice());
    return by(L.filter(l => l.x0 <= mid)).concat(by(L.filter(l => l.x0 > mid)));
  };

  /* Is the text layer real? A scan can carry a hidden layer of bad OCR. sane(text) = a page's layer reads like a book page (stop words in prose, or move tokens); agree(layer, ocr) = the share of the layer's
     words and moves that the OCR of the same page also read (a hidden junk layer shares little with what is printed). The converter takes the layer only when both hold on the sampled pages. Pure. */
  const STOP = new Set('the and of to in is that it was for on are as with his they at be this from have or by one had not but what all were when we there can an your which their said if do will each about how up out them then she many some so these would other into has more her two like him see time could no make than first been its who now people my made over did down only way find use may water long little very after words called just where most know'.split(' '));
  const toks = t => String(t || '').normalize('NFKD').toLowerCase().match(/[a-z]{3,}|[a-h]x?[a-h]?[1-8]/g) || [];
  function sane(text) {
    const w = String(text || '').split(/\s+/).filter(Boolean); if (w.length < 30) return false;
    const stop = w.filter(x => STOP.has(x.toLowerCase().replace(/[^a-z]/g, ''))).length / w.length, mv = w.filter(x => /^(\d{1,3}\.{1,3})?[KQRBN]?[a-h]?x?[a-h][1-8][+#]?$/.test(x)).length / w.length;
    return stop >= 0.1 || mv >= 0.3;
  }
  function agree(layer, ocr) {
    const a = toks(layer), b = new Set(toks(ocr)); if (a.length < 15 || b.size < 10) return 0;
    return a.filter(x => b.has(x)).length / a.length;
  }
  /* piece marks in a layer: moves with a K Q R B N letter, and moves with some other mark where the piece letter belongs (a figurine the layer's OCR misread: "lOf3", "�c4", ".i.xd6"). A layer with many of the
     second kind and none of the first cannot give lettered moves: the pictures have to be read (OCR path). Pure. */
  function pieceMarks(text) {
    let letter = 0, unk = 0;
    for (const m of String(text || '').matchAll(/(?<![A-Za-z0-9])(?:\d{1,3}\.{0,3}\s?)?(\S{0,3}?)(x?[a-h][1-8])(?=[+#!?]*(?:\s|$))/g)) { const p = m[1]; if (!p || /^[a-h]$/.test(p) || /^[\d.,:;()[\]]*$/.test(p)) continue; if (/^[KQRBN]$/.test(p)) letter++; else unk++; }
    return { letter, unk };
  }
  /* running header / footer: a short line in the top or bottom margin that stands at the same height on 30%+ of the pages (3 at least) is dropped; pages = [{ H, lines: [{ y, t, fig? }] }], changed in place */
  function stripHeaders(pages) {
    const zone = (l, H) => !l.fig && l.t.length <= 90 && (l.y > 0.91 * H || l.y < 0.07 * H), bin = l => Math.round(l.y / 3), n = new Map();
    pages.forEach(p => new Set(p.lines.filter(l => zone(l, p.H)).map(bin)).forEach(b => n.set(b, (n.get(b) || 0) + 1)));
    const lim = Math.max(3, 0.3 * pages.length); pages.forEach(p => { p.lines = p.lines.filter(l => !(zone(l, p.H) && n.get(bin(l)) >= lim)); });
  }
  /* Hybrid page: the layer's text lines (in reading order, y up from the page bottom) and diagram pictures cut from the page ({ fig, ext, x0, x1, y = top, yBot }). A picture goes before the first line below its top
     that overlaps it sideways (so each column keeps its own order); text lines whose middle is inside a picture (the hidden OCR of the diagram) are dropped. Pure. */
  function mergeFigs(lines, figs) {
    const inside = (l, f) => { const x = (l.x0 + l.x1) / 2; return !l.fig && x >= f.x0 && x <= f.x1 && l.y <= f.y && l.y >= f.yBot; };
    const out = lines.filter(l => !figs.some(f => inside(l, f)));
    for (const f of figs.slice().sort((a, b) => b.y - a.y)) {
      const ov = out.map((l, i) => ({ l, i })).filter(a => !a.l.fig && a.l.x1 > f.x0 && a.l.x0 < f.x1), nx = ov.find(a => a.l.y <= f.y);
      out.splice(nx ? nx.i : ov.length ? ov[ov.length - 1].i + 1 : out.length, 0, f);
    }
    return out;
  }
  /* which lines of a page are headings ('h1' / 'h2' / null): a line well above the body size, with letters, no moves in it, that is one or two big lines in a row (a longer run is body text whose size jitters, as in a
     scan's hidden layer) and does not carry on a sentence (lower case start after a line that did not end). Pure: lines = [{ t, size, fig? }]. */
  function headTags(lines, body) {
    const big = lines.map(l => !l.fig && /\p{L}{3}/u.test(l.t) && !/^\d{1,4}$/.test(l.t) && l.size >= body * 1.22 && l.t.length < 140 && !/\b\d{1,3}\.{1,3}\s?[KQRBNOa-h]/.test(l.t));
    return lines.map((l, i) => {
      if (!big[i]) return null; let a = i, z = i; while (a > 0 && big[a - 1]) a--; while (z < big.length - 1 && big[z + 1]) z++;
      const cont = i > 0 && !lines[i - 1].fig && !/[.!?:"”)]$/.test(lines[i - 1].t) && /^[a-z]/.test(l.t);
      return z - a + 1 > 2 || cont ? null : l.size >= body * 1.6 ? 'h1' : 'h2';
    });
  }
  async function book(doc, progress, part) {
    const N = doc.numPages, pages = [], images = [], positions = {}, a = part ? Math.max(1, part.from) : 1, z = part ? Math.min(N, part.to) : N;
    for (let n = a; n <= z; n++) {
      const pg = await pageParts(await doc.getPage(n), 'Fig' + n + '_'); pg.n = n;
      pg.lines = pg.lines.filter(l => l.fig || !((l.y > 0.95 * pg.H || l.y < 0.05 * pg.H) && /^\s*[\divxlc]{1,6}\s*$/i.test(l.t)));        // page numbers
      pg.lines = columns(pg);
      if (part && part.pics) {                                                   // hybrid: the layer's text, the diagrams as pictures cut from the page (the scanner reads them later), each where the text puts it
        let ps = []; try { ps = await part.pics(n); } catch (e) { }
        const s = ps.scale || 1, pf = ps.map((q, k) => { const name = 'Fig' + n + '_p' + (k + 1); images.push({ name: name + '.png', blob: q.blob }); return { fig: name, ext: '.png', x0: q.x0 / s, x1: q.x1 / s, y: pg.H - q.y0 / s, yBot: pg.H - q.y1 / s, size: 0, t: '' }; });
        pg.lines = mergeFigs(pg.lines, pf);
      }
      pg.figs.forEach(f => { images.push({ name: f.name + '.svg', svg: svgOf(f.fen) }); positions['images/' + f.name + '.svg'] = { fen: f.fen + ' w - - 0 1', by: 'text', verified: true }; });
      pages.push(pg); if (progress) progress(n - a + 1, z - a + 1); await new Promise(r => setTimeout(r, 0));
    }
    stripHeaders(pages);
    const all = pages.flatMap(p => p.lines.filter(l => !l.fig)), body = med(all.map(l => l.size)) || 10, gaps = [];
    pages.forEach(p => p.lines.forEach((l, i) => { const q = p.lines[i - 1]; if (q && !q.fig && !l.fig && q.y - l.y > 0 && q.y - l.y < 3 * body) gaps.push(q.y - l.y); }));
    const lead = med(gaps) || body * 1.2; let out = '', para = null, headTag = null, prevLine = null;
    const flush = () => { if (para != null && para.trim()) out += '<' + (headTag || 'p') + '>' + esc(para.trim()) + '</' + (headTag || 'p') + '>\n'; para = null; headTag = null; };
    const join = (a, t) => /[a-z]-$/.test(a) && /^[a-z]/.test(t) ? a.slice(0, -1) + t : a + ' ' + t;
    for (const p of pages) {
      const left = Math.min(...p.lines.filter(l => !l.fig).map(l => l.x0), Infinity); prevLine = null;
      out += '<div class="pagenum" id="pdfp' + p.n + '">&mdash; page ' + p.n + ' &mdash;</div>\n';
      const tags = headTags(p.lines, body);
      p.lines.forEach((l, i) => {
        if (l.fig) { flush(); out += '<div class="figcenter"><img src="images/' + l.fig + (l.ext || '.svg') + '" alt="Diagram"></div>\n'; prevLine = null; return; }
        const tag = tags[i], q = prevLine;
        const newPara = !q || tag !== headTag || tag || /^\d{1,4}$/.test(l.t) || /^\d{1,4}$/.test(q.t) || (q.y - l.y) > 1.5 * lead || (l.x0 - left) > 1.0 * l.size && /[.!?:;)]$/.test(q.t);
        if (para != null && !newPara) para = join(para, l.t);
        else if (para != null && i === 0 && !tag && !headTag && !/[.!?:;)"”]$/.test(para) && /^[a-z]/.test(l.t)) para = join(para, l.t);   // a sentence running over the page break
        else { flush(); para = l.t; headTag = tag; }
        prevLine = l;
      });
    }
    flush();
    const html = '<!doctype html><html><head><meta charset="utf-8"><title>Book text</title><style>' + CSS + '</style></head><body>' + out + '</body></html>';
    const show = html.replace(/<img src="images\/([^"]+)\.svg" alt="Diagram">/g, (m, n) => { const im = images.find(x => x.name === n + '.svg'); return im ? '<img src="data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(im.svg))) + '" data-bksrc="images/' + n + '.svg" alt="Diagram">' : m; });
    return { html, show, images: images.map(im => ({ name: im.name, blob: im.blob || new Blob([im.svg], { type: 'image/svg+xml' }) })), positions, diagrams: images.length };
  }
  /* ----- EPUB: a zip of XHTML and pictures. Read, never run: the zip is only parsed (sizes capped), the XHTML is cut into blocks by a small tag reader (no script, no DOM, no fetch of anything inside it).
     Same shape as a PDF conversion, so PdfConvert.save writes the same book folder: { html, images: [{ name, blob }], positions: {}, pages, figs, headings, blocks, failed }. No OCR. Figurine glyphs go through clean(). */
  const ZIP_MAX = 80e6, ZIP_TOTAL = 600e6;
  function zipList(b) {                       // b: Uint8Array -> Map name -> { method, csize, usize, off } from the central directory
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength); let e = -1;
    for (let i = b.length - 22; i >= Math.max(0, b.length - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('Not a zip file.');
    const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true), tot = 0; const out = new Map();
    for (let i = 0; i < n && p + 46 <= b.length && dv.getUint32(p, true) === 0x02014b50; i++) {
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), usize = dv.getUint32(p + 24, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      const name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nl)); tot += usize; if (usize > ZIP_MAX || tot > ZIP_TOTAL) throw new Error('The book is too big.');
      if (!name.endsWith('/')) out.set(name, { method, csize, usize, off }); p += 46 + nl + xl + cl;
    }
    return out;
  }
  async function zipRead(b, en, inflate) {      // -> Uint8Array
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength), s = en.off + 30 + dv.getUint16(en.off + 26, true) + dv.getUint16(en.off + 28, true), raw = b.subarray(s, s + en.csize);
    if (en.method === 0) return raw; if (en.method !== 8) throw new Error('Unknown zip method.'); return inflate(raw);
  }
  const browserInflate = async raw => new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  const unent = s => s.replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(+d)).replace(/&(amp|lt|gt|quot|apos|nbsp|mdash|ndash|hellip|rsquo|lsquo|rdquo|ldquo);/g, (m, k) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', mdash: '—', ndash: '–', hellip: '…', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“' })[k]);
  const dirOf = p => p.includes('/') ? p.slice(0, p.lastIndexOf('/') + 1) : '';
  const joinPath = (dir, href) => { const out = []; for (const s of (dir + decodeURIComponent(href.split('#')[0])).split('/')) { if (s === '..') out.pop(); else if (s && s !== '.') out.push(s); } return out.join('/'); };
  function spineOrder(opf, opfPath) {          // the OPF text -> the full zip paths of the spine's XHTML files, in reading order
    const man = {}; for (const m of opf.matchAll(/<item\b[^>]*>/g)) { const id = /\bid="([^"]*)"/.exec(m[0]), hr = /\bhref="([^"]*)"/.exec(m[0]); if (id && hr) man[id[1]] = hr[1]; }
    return [...opf.matchAll(/<itemref\b[^>]*>/g)].map(m => { const r = /\bidref="([^"]*)"/.exec(m[0]); return r && man[r[1]] ? joinPath(dirOf(opfPath), man[r[1]]) : null; }).filter(Boolean);
  }
  const BLOCK = /^(p|div|li|blockquote|tr|section|article|pre|figure|figcaption|dd|dt|br|td|th|header|footer|ul|ol|table|body)$/;
  function xhtmlBlocks(x) {                    // XHTML text -> [{ k: 'h', lvl, text } | { k: 'p', text } | { k: 'fig', src }] (tags are read, never run)
    x = x.replace(/<!--[\s\S]*?-->/g, '').replace(/<\?[\s\S]*?\?>/g, '').replace(/<!DOCTYPE[^>]*>/gi, '').replace(/<(script|style|head)\b[\s\S]*?<\/\1>/gi, ''); const out = []; let buf = '', head = 0;
    const flush = () => { const t = unent(buf).replace(/\s+/g, ' ').trim(); if (t) out.push(head ? { k: 'h', lvl: head, text: t } : { k: 'p', text: t }); buf = ''; };
    for (const m of x.matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>|([^<]+)/g)) {
      if (m[4] !== undefined) { buf += m[4]; continue; }
      const close = m[1] === '/', tag = m[2].toLowerCase(), at = m[3];
      if (tag === 'img' || tag === 'image') { const s = /\b(?:src|xlink:href|href)="([^"]*)"/.exec(at); if (s && !/^(https?:|data:)/i.test(s[1])) { flush(); out.push({ k: 'fig', src: s[1] }); } continue; }
      if (/^h[1-6]$/.test(tag)) { flush(); head = close ? 0 : +tag[1]; continue; }
      if (BLOCK.test(tag)) flush();
    }
    flush(); return out;
  }
  async function epub(bytes, o) {
    o = o || {}; const inflate = o.inflate || browserInflate, z = zipList(bytes), rd = async n => { const en = z.get(n); if (!en) throw new Error('Missing ' + n); return zipRead(bytes, en, inflate); }, txt = async n => new TextDecoder().decode(await rd(n));
    const cont = await txt('META-INF/container.xml'), rf = /full-path="([^"]*)"/.exec(cont); if (!rf) throw new Error('Not an EPUB.');
    const spine = spineOrder(await txt(rf[1]), rf[1]), items = [], images = [], names = new Map(); let fig = 0, heads = 0, failed = [];
    for (const f of spine) {
      let x; try { x = await txt(f); } catch (e) { failed.push(f); continue; }
      for (const b of xhtmlBlocks(x)) {
        if (b.k === 'fig') {
          const full = joinPath(dirOf(f), b.src); if (!z.has(full)) continue; let nm = names.get(full);
          if (!nm) {                             // the book folder keeps png and svg only: other formats are redrawn as png
            const ext = (/\.(png|jpe?g|gif|svg|webp)$/i.exec(full) || [, 'png'])[1].toLowerCase(), data = await rd(full); let blob = new Blob([data], { type: ext === 'svg' ? 'image/svg+xml' : 'image/' + (ext === 'jpg' || ext === 'jpeg' ? 'jpeg' : ext) }), out = ext === 'svg' ? 'svg' : 'png';
            if (ext !== 'png' && ext !== 'svg') { try { const bm = await createImageBitmap(blob), c = document.createElement('canvas'); c.width = bm.width; c.height = bm.height; c.getContext('2d').drawImage(bm, 0, 0); blob = await new Promise(ok => c.toBlob(ok, 'image/png')); c.width = c.height = 0; } catch (e) { names.set(full, ''); continue; } }
            nm = 'Fig' + (++fig) + '.' + out; names.set(full, nm); images.push({ name: nm, blob });
          }
          if (nm) items.push({ k: 'fig', name: nm });
        } else { const t = clean(b.text).trim(); if (t) { items.push({ k: b.k, lvl: Math.min(3, Math.max(2, b.lvl || 2)), text: t }); if (b.k === 'h') heads++; } }
      }
    }
    const body = items.map(it => it.k === 'fig' ? '<div class="figcenter"><img src="images/' + it.name + '" alt="Diagram"></div>' : it.k === 'h' ? '<h' + it.lvl + '>' + esc(it.text) + '</h' + it.lvl + '>' : '<p>' + esc(it.text) + '</p>');
    const title = o.title || 'Book', html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + esc(title) + '</title></head><body>\n<h1>' + esc(title) + '</h1>\n' + body.join('\n') + '\n</body></html>';
    return { html, images, positions: {}, pages: spine.length, figs: fig, headings: heads, blocks: items.length, failed };
  }
  const html = (doc, progress) => book(doc, progress).then(r => r.show);
  window.PdfText = { hasText, html, book, clean, decode, decodeAscii, stripHeaders, sane, agree, pieceMarks, mergeFigs, headTags, epub, spineOrder, xhtmlBlocks, zipList };
})();
