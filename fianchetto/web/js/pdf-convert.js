// In-app "Convert to HTML" for scanned PDFs: page pictures -> OCR -> index.html + images/FigN.png, the same book format the HTML reader opens
// (a port of the old pdf2book.py, Python, deleted Nov 1). Runs in the browser, offline: PDF.js (web/vendor/pdfjs) draws the pages, Tesseract.js (web/vendor/tesseract, Apache 2.0:
// tesseract.js + tesseract.js-core + English data) reads them, PdfScan.findBoards cuts the diagrams out. No AI, no Node server needed.
//   PdfConvert.convert(bytes, opts)  -> { html, images: [{ name, blob }], pages, figs, headings }     opts: { title, from, to, workers, dpi (default 200), onProgress(p), cancelled() }
//   PdfConvert.save(result, title)   -> { where: 'folder' | 'device', id }     folder = the server's books\ folder (new folder, nothing overwritten); else IndexedDB on this device
//   PdfConvert.list() / prepare(book) / manage(book, ctx)   the Library hooks (books.js): device books on the shelf, opening them, the button in Manage
(() => {
  const V = '/web/vendor/tesseract/', PDFJS = '/web/vendor/pdfjs/', DPI = 200;
  /* text-reading languages shipped in web/vendor/tesseract/lang (tessdata_best int). To add one: put <code>.traineddata.gz there and add a line. Key = Tesseract code, tr = BookTranslate code. */
  const OCR_LANGS = { eng: { name: 'English', tr: 'en', load: 'chess' }, deu: { name: 'German', tr: 'de' }, fra: { name: 'French', tr: 'fr' }, spa: { name: 'Spanish', tr: 'es' }, ita: { name: 'Italian', tr: 'it' },
    rus: { name: 'Russian', tr: 'ru', load: 'rus+eng' }, nld: { name: 'Dutch', tr: 'nl' }, pol: { name: 'Polish', tr: 'pl' }, ces: { name: 'Czech', tr: 'cs' }, hun: { name: 'Hungarian', tr: 'hu' },
    swe: { name: 'Swedish', tr: 'sv' }, dan: { name: 'Danish', tr: 'da' }, por: { name: 'Portuguese', tr: 'pt' } };   // load: more than one data file (Russian books mix Cyrillic letters and Latin squares)
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
  const abs = p => new URL(p, location.href).href;
  const tick = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });      // a pause that a hidden tab does not slow down (timers are)
  /* PDF.js draws a page on the browser's animation frames, which stop in a hidden tab. While a conversion runs, a frame that would never come is run straight away. */
  let rafOrig = null; const rafWait = new Set();
  const rafFlush = () => { [...rafWait].forEach(f => f()); };
  function rafShim(on) {
    if (on && !rafOrig) {
      rafOrig = window.requestAnimationFrame; document.addEventListener('visibilitychange', rafFlush);
      window.requestAnimationFrame = cb => {
        let fired = false; const run = t => { if (fired) return; fired = true; rafWait.delete(run); cb(t == null ? performance.now() : t); };
        if (document.hidden) { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); run(); }; c.port2.postMessage(0); return 0; }
        rafWait.add(run); return rafOrig.call(window, t => run(t));
      };
    } else if (!on && rafOrig) { window.requestAnimationFrame = rafOrig; rafOrig = null; document.removeEventListener('visibilitychange', rafFlush); rafWait.clear(); }
  }
  const scripts = {};
  const loadScript = src => scripts[src] || (scripts[src] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete scripts[src]; no(new Error('Could not load ' + src)); }; document.head.appendChild(s); }));
  async function pdfjs() { if (!window.pdfjsLib) await loadScript(PDFJS + 'pdf.min.js'); window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js'; return window.pdfjsLib; }
  let tplP = null; const templates = () => tplP || (tplP = fetch(V + 'figurines.json').then(r => r.json()).then(t => { if (!Array.isArray(t) || !t.length || !Array.isArray(t[0].v) || typeof t[0].l !== "string" || t.some(x => !Array.isArray(x.v) || typeof x.l !== "string")) throw new Error('Invalid figurines.json'); return { TV: t.map(x => Float32Array.from(x.v)), TL: t.map(x => x.l) }; }));

  /* ---------- the chess piece pictures (figurines) inside moves ----------
     Tesseract reads a piece picture as some junk character ("%", "H", "2") or drops it. For every move word (['(' ] [12.] <picture> [x] e4 [marks]) the picture is found by its pixels,
     cut out and shrunk to 20 x 28; it is kept with the page (word.gl). After the last page, learnFigs() groups all pictures of the book by shape, names the groups and writes the letters. */
  const WORD_MOVE = /^(\(?(?:\d*\.+)?)(.*?)([a-h][1-8])([-–x][a-h][1-8])?([+#!?tf}=.,;:)\-7F2Zi{|%]{0,6})$/;      // move number, the picture (read as junk) with an optional file or rank and x, the square, (long form: - or x and a second square), check marks and so on
  const SEEK_H_FRAC = 0.5, SEEK_W_FRAC = 0.3;      // pictures are looked for with these loose sizes; learnFigs() then keeps the ones that fit the sizes below
  const MIN_FIG_PX = 360;         // a diagram picture is saved at least this wide: a small printed diagram is drawn again at a higher scale (the scanner skips pictures under 200 px)
  const SKEW_DEG = 0.9;           // a page with no diagram is looked at again turned by +/- this much (a slightly crooked scan has no straight frame lines)
  const figScale = w => Math.min(4, Math.max(1, MIN_FIG_PX / Math.max(1, w)));   // how much bigger a crop of width w is drawn again
  /* The cover (Nov 21): page 1 drawn whole, 600 px tall, saved as images/cover.jpg and shown once at the top of the book as <img class="bkcover" data-cover="1">; the reader's block list skips that tag,
     so the diagram scanner and the linker never see it. A title page cut into "diagrams" (A First Book of Morphy: Fig1-4 and the same four again as Fig61-64) is no diagram:
     page 1 never gives figures, and a later page gives none when it has frames, no frame passes the board test, and little text (isTitlePage). */
  const COVER_H = 600, COVER_Q = 0.85, TITLE_WORDS = 30;
  const COVER_HTML = '<div class="bkcoverbox" style="text-align:center;margin:0 0 1em"><img class="bkcover" data-cover="1" src="images/cover.jpg" alt="Cover" style="width:auto;max-width:100%;max-height:70vh"></div>';
  function isTitlePage(p) {                           // p = { n, boards: frames found, ok: frames that pass the board test, words: OCR words outside the frames }
    if (!p || !(p.boards > 0)) return false;
    if (p.n === 1) return true;                       // the first page of a book is its cover, never a diagram page
    return !(p.ok > 0) && p.words <= TITLE_WORDS;
  }
  async function coverOf(doc) {                       // page 1 whole as one small JPEG (null when it cannot be drawn); the canvas is freed at once
    let cv = null;
    try {
      const page = await doc.getPage(1), v1 = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: COVER_H / Math.max(1, v1.height) });
      cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(vp.width)); cv.height = Math.max(1, Math.round(vp.height));
      const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);      // a JPEG has no see-through: white behind
      if (!(await drawScan(page, cv, vp, null))) await page.render({ canvasContext: cx, viewport: vp, background: '#fff' }).promise;
      const blob = await new Promise(ok => cv.toBlob(ok, 'image/jpeg', COVER_Q)); page.cleanup(); return blob && blob.size ? blob : null;
    } catch (e) { return null; } finally { if (cv) cv.width = cv.height = 0; }
  }
  function addCover(res, blob) {                      // the cover picture + its tag after the book's title; no cover leaves the result as it was
    if (!blob || !res || typeof res.html !== 'string' || /class="bkcover"/.test(res.html)) return res;
    res.images = (res.images || []).concat([{ name: 'cover.jpg', blob }]); res.cover = true;
    res.html = /<\/h1>/.test(res.html) ? res.html.replace('</h1>', '</h1>\n' + COVER_HTML) : res.html.replace(/<body[^>]*>/, m => m + '\n' + COVER_HTML);
    return res;
  }
  async function coverFromPdf(bytes) {                // a PDF's page 1 as a cover picture, nothing else (the shelf's "make a cover" button)
    const lib = await pdfjs(), doc = await lib.getDocument({ data: bytes, isOffscreenCanvasSupported: false }).promise;
    try { return await coverOf(doc); } finally { try { doc.destroy(); } catch (e) { } }
  }
  /* Pixels per PDF point for a page: the dpi asked for, but never so many that the page's long side passes MAX_SIDE pixels (18 inches at 200 dpi; a book page is 11 or 12).
     A PDF that states its pages in scan pixels (The Art of Attack in Chess: 1725 x 2475 "points" = 24 x 34 inches, one fax picture a page) was drawn 4,792 x 6,875: 33 million
     pixels a page, several pages and their OCR copies at once, and on the 16 GB laptop the convert ran out of memory in 40 seconds (Nov 19). The picture inside such a page holds
     no more than its stated size, so nothing is lost by drawing it smaller. */
  const MAX_SIDE = 3600, pxPerPt = (page, dpi) => { const v = page.getViewport({ scale: 1 }); return Math.min(dpi / 72, MAX_SIDE / Math.max(1, v.width, v.height)); };
  /* A scan is a page that holds one picture (sometimes with a small second one). PDF.js draws such a picture through copies at the picture's full size (a 4,092 x 5,677 scan is 23 million
     pixels, 4 bytes each: with the copies in the page and in the graphics process 1.9 GB of browser memory for one reader, Nov 20; the same on the 5 books that stopped with "low memory"),
     only to shrink it. drawScan() has the browser shrink the decoded picture (the ImageBitmap PDF.js already holds) straight onto the page canvas: no copy at the full size.
     It takes only pages made of nothing but upright pictures; any other page (text, lines, turned pictures, soft masks, a picture PDF.js gave as raw pixels) returns false and PDF.js
     draws it as before. mul(m, n) = the matrix m followed by n inside it (canvas transform order, as PDF.js applies the viewport and the page's own matrices). */
  const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
  const smooth = (t, img) => img.interpolate === true || Math.hypot(t[0], t[1]) / img.width <= 4 / 3 || Math.hypot(t[2], t[3]) / img.height <= 4 / 3;   // PDF.js: smooth when the picture is shrunk or enlarged by less than 96/72, else crisp pixels
  function spans(nDst, nSrc, p, q, crisp) {                  // for each output pixel x the source pixels (index, weight) it is made of; source coordinate t(x) = p + q * x
    const st = [0], idx = [], wt = []; let first = -1, last = -1;
    for (let x = 0; x < nDst; x++) {
      const t0 = p + q * x, t1 = p + q * (x + 1), lo = Math.min(t0, t1), hi = Math.max(t0, t1), c = (lo + hi) / 2;
      if (c >= 0 && c < nSrc) {
        if (first < 0) first = x; last = x;
        if (hi - lo >= 1) { const a = Math.max(0, lo), b = Math.min(nSrc, hi); let sum = 0; const at = idx.length; for (let i = Math.floor(a); i < Math.ceil(b); i++) { const w = Math.min(i + 1, b) - Math.max(i, a); if (w > 0) { idx.push(i); wt.push(w); sum += w; } } for (let k = at; k < idx.length; k++) wt[k] /= sum; }      // shrinking: the average of the source pixels it covers
        else if (crisp) { idx.push(Math.floor(c)); wt.push(1); }      // enlarged a lot: square pixels, as PDF.js
        else { const u = c - 0.5, i0 = Math.floor(u), fr = u - i0; idx.push(Math.max(0, i0)); wt.push(1 - fr); idx.push(Math.min(nSrc - 1, i0 + 1)); wt.push(fr); }      // enlarging: the two nearest pixels
      }
      st.push(idx.length);
    }
    return { st, idx, wt, first, last };
  }
  /* The same from raw pixels (PDF.js gives them when it is told not to use OffscreenCanvas, see convert()): 1 bit a pixel (kind 1) or RGB (kind 2), or a mask (1 bit; a set bit = no ink). */
  function drawRaw(cx, W, H, t, img, mask) {
    const w = img.width, h = img.height, d = img.data, crisp = !smooth(t, img), cs = spans(W, w, -t[4] * w / t[0], w / t[0], crisp), rs = spans(H, h, h + t[5] * h / t[3], -h / t[3], crisp);
    if (cs.first < 0 || rs.first < 0) return;
    const out = cx.getImageData(0, 0, W, H), px = out.data, stride = (w + 7) >> 3, rgb = !mask && img.kind === 2;
    for (let y = rs.first; y <= rs.last; y++) {
      const r0 = rs.st[y], r1 = rs.st[y + 1]; if (r0 === r1) continue;
      for (let x = cs.first; x <= cs.last; x++) {
        const c0 = cs.st[x], c1 = cs.st[x + 1]; if (c0 === c1) continue;
        let s0 = 0, s1 = 0, s2 = 0;
        for (let r = r0; r < r1; r++) {
          const j = rs.idx[r], wy = rs.wt[r];
          for (let c = c0; c < c1; c++) {
            const i = cs.idx[c], wv = wy * cs.wt[c];
            if (rgb) { const k = 3 * (j * w + i); s0 += wv * d[k]; s1 += wv * d[k + 1]; s2 += wv * d[k + 2]; } else s0 += wv * (((d[j * stride + (i >> 3)] >> (7 - (i & 7))) & 1) * 255);
          }
        }
        const k = 4 * (y * W + x);
        if (rgb) { px[k] = s0; px[k + 1] = s1; px[k + 2] = s2; } else if (mask) { const fr = s0 / 255; px[k] *= fr; px[k + 1] *= fr; px[k + 2] *= fr; } else px[k] = px[k + 1] = px[k + 2] = s0;
      }
    }
    cx.putImageData(out, 0, 0);
  }
  async function drawScan(page, cv, vp, ext) {        // true when the page was drawn here; ext = the transform given to page.render (a crop), or null
    const lib = window.pdfjsLib, O = lib && lib.OPS; if (!O || window.PDFCONV_NOFAST) return false;      // PDFCONV_NOFAST: benches, to compare with PDF.js's own drawing
    let ol; try { ol = await page.getOperatorList(); } catch (e) { return false; }
    if (!ol || ol.separateAnnots) return false;
    let m = ext ? mul(ext, vp.transform) : vp.transform.slice(); const stack = [], imgs = [];
    for (let i = 0; i < ol.fnArray.length; i++) {
      const fn = ol.fnArray[i], a = ol.argsArray[i];
      if (fn === O.save) stack.push(m); else if (fn === O.restore) { if (!stack.length) return false; m = stack.pop(); } else if (fn === O.transform) m = mul(m, a);
      else if (fn === O.paintImageXObject || fn === O.paintImageMaskXObject) {
        const mask = fn === O.paintImageMaskXObject, id = mask ? a[0] && a[0].data : a[0]; let img = null;
        if (typeof id === 'string') { const store = id.startsWith('g_') ? page.commonObjs : page.objs; if (store.has(id)) img = store.get(id); }
        if (!img || !img.width || !img.height || !(img.bitmap || (img.data && (mask || img.kind === 1 || img.kind === 2)))) return false;
        if (Math.abs(m[1]) > 1e-6 * Math.abs(m[0]) || Math.abs(m[2]) > 1e-6 * Math.abs(m[3]) || !m[0] || !m[3]) return false;      // turned or skewed: PDF.js draws it
        imgs.push({ m, img, mask });
      } else if (fn === O.setGState) { if (!a[0].every(e => e[0] === 'TR' && e[1] == null)) return false; }
      else if (fn !== O.dependency && fn !== O.beginMarkedContent && fn !== O.beginMarkedContentProps && fn !== O.endMarkedContent) return false;
    }
    if (!imgs.length) return false;
    const W = cv.width, H = cv.height, cx = cv.getContext('2d', { willReadFrequently: true });
    cx.fillStyle = '#fff'; cx.fillRect(0, 0, W, H);
    for (const { m: t, img, mask } of imgs) {
      if (!img.bitmap) { drawRaw(cx, W, H, t, img, mask); continue; }
      let to = cx, mc = null;
      if (mask) { mc = document.createElement('canvas'); mc.width = W; mc.height = H; to = mc.getContext('2d'); }       // a mask picture holds only how much ink there is: painted black
      to.save(); to.setTransform(t[0], t[1], t[2], t[3], t[4], t[5]); to.scale(1 / img.width, -1 / img.height); to.imageSmoothingEnabled = smooth(t, img); to.imageSmoothingQuality = 'high'; to.drawImage(img.bitmap, 0, -img.height); to.restore();
      if (mc) { to.globalCompositeOperation = 'source-in'; to.fillStyle = '#000'; to.fillRect(0, 0, W, H); cx.drawImage(mc, 0, 0); mc.width = mc.height = 0; }
    }
    return true;
  }
  const MIN_BLOB_PX = 6;          // a dark patch smaller than this many pixels is dust
  const DOT_FRAC = 0.35;          // a patch no bigger than this share of the line height is a dot (of a move number or an i)
  const FIG_H_FRAC = 0.62;        // a piece picture is at least this tall ... (share of the page's line height)
  const FIG_W_FRAC = 0.46;        // ... and this wide, and at least FIG_ASPECT as wide as it is tall; the letters b d h are narrower
  const FIG_ASPECT = 0.66;
  const MORE_SHAPES = 1;          // a picture with no character read for it needs this many more shapes after it than there are characters after it (else its first shape is the file letter of a pawn move)
  const MATCH_D = 130;            // a picture this close (squared distance) to a fixed shape may take its letter
  function comps(mask, w, h) {                        // 8-connected blobs of dark pixels: [{ x, y, w, h, n }]
    const seen = new Uint8Array(w * h), out = [], st = [];
    for (let s = 0; s < w * h; s++) {
      if (!mask[s] || seen[s]) continue; seen[s] = 1; st.push(s); let x0 = w, y0 = h, x1 = 0, y1 = 0, n = 0;
      while (st.length) {
        const p = st.pop(), x = p % w, y = (p / w) | 0; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue; const q = ny * w + nx; if (mask[q] && !seen[q]) { seen[q] = 1; st.push(q); } }
      }
      out.push({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, n });
    }
    return out;
  }
  function areaResize(src, sw, bx, by, bw, bh, dw, dh) {   // the box (bx,by,bw,bh) of a grey picture shrunk or stretched to dw x dh by averaging, 0..1
    const out = new Float32Array(dw * dh);
    for (let j = 0; j < dh; j++) for (let i = 0; i < dw; i++) {
      const fx0 = bx + i * bw / dw, fx1 = bx + (i + 1) * bw / dw, fy0 = by + j * bh / dh, fy1 = by + (j + 1) * bh / dh; let sum = 0, wt = 0;
      for (let y = Math.floor(fy0); y < Math.ceil(fy1); y++) { const wy = Math.min(y + 1, fy1) - Math.max(y, fy0); for (let x = Math.floor(fx0); x < Math.ceil(fx1); x++) { const wx = Math.min(x + 1, fx1) - Math.max(x, fx0), ww = wx * wy; sum += src[y * sw + x] * ww; wt += ww; } }
      out[j * dw + i] = wt ? sum / wt / 255 : 1;
    }
    return out;
  }
  function wordBlobs(P, b) {                          // the separate dark shapes in a word box, left to right (shapes standing on top of each other, like the dot of "!", count as one)
    const xa = Math.max(0, Math.floor(b.x0) - 4), xb = Math.min(P.w, Math.ceil(b.x1) + 2), ya = Math.max(0, Math.floor(b.y0) - 2), yb = Math.min(P.h, Math.ceil(b.y1) + 2), w = xb - xa, h = yb - ya; if (w <= 0 || h <= 0) return [];
    const mask = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) mask[y * w + x] = P.g[(ya + y) * P.w + xa + x] < 140 ? 1 : 0;
    const out = [];
    for (const c of comps(mask, w, h).filter(c => c.n >= MIN_BLOB_PX).sort((a, c) => a.x - c.x || a.y - c.y)) {
      const l = out[out.length - 1];
      if (l && Math.min(l.x + l.w, c.x + c.w) - Math.max(l.x, c.x) > 0.5 * Math.min(l.w, c.w)) { const x1 = Math.max(l.x + l.w, c.x + c.w), y0 = Math.min(l.y, c.y), y1 = Math.max(l.y + l.h, c.y + c.h); l.w = x1 - l.x; l.y = y0; l.h = y1 - y0; }
      else out.push({ x: c.x, y: c.y, w: c.w, h: c.h });
    }
    return out.map(c => ({ x: c.x + xa, y: c.y + ya, w: c.w, h: c.h }));
  }
  function cutPicture(P, c) {                        // the picture's own part of a shape that runs into the next character: cut at the thinnest column 0.55-1.25 heights in, trimmed to its ink
    const ink = (x0, y0, w, h, col) => { let n = 0; for (let y = 0; y < h; y++) if (P.g[(y0 + y) * P.w + x0 + col] < 140) n++; return n; };
    let best = 1e9, cut = c.w; for (let x = Math.round(0.55 * c.h); x <= Math.min(c.w - 2, Math.round(1.25 * c.h)); x++) { const k = ink(c.x, c.y, c.w, c.h, x); if (k < best) { best = k; cut = x; } }
    let y0 = c.y, y1 = c.y + c.h, x1 = c.x + cut; while (y0 < y1 - 1 && !rowInk(P, c.x, y0, cut)) y0++; while (y1 > y0 + 1 && !rowInk(P, c.x, y1 - 1, cut)) y1--; while (x1 > c.x + 1 && !ink(x1 - 1, y0, 1, y1 - y0, 0)) x1--;
    return { x: c.x, y: y0, w: x1 - c.x, h: y1 - y0 };
  }
  const rowInk = (P, x0, y, w) => { for (let x = 0; x < w; x++) if (P.g[y * P.w + x0 + x] < 140) return true; return false; };
  function pictureAt(blobs, pre, lh) {                // index of the shape right after the move number (and '(' and dots): the piece picture, or the file letter of a pawn move
    const dot = c => c.w <= DOT_FRAC * lh && c.h <= DOT_FRAC * lh;
    let i = (pre[0] === '(' ? 1 : 0) + (pre.match(/\d/g) || []).length;
    while (i < blobs.length - 1 && dot(blobs[i])) i++;
    return i;
  }
  const nearest = (T, v) => { let best = 1e9, k = -1; for (let i = 0; i < T.TV.length; i++) { let d = 0; const tv = T.TV[i]; for (let j = 0; j < 560; j++) { const e = tv[j] - v[j]; d += e * e; } if (d < best) { best = d; k = i; } } return { i: k, d: best }; };
  function fixGlyphs(words, P, T, lh) {               // finds the piece pictures in the move words of a paragraph; keeps them on the word (w._g), changes no text yet
    for (const w of words) {
      const t = w.text.trim(), pm = WORD_MOVE.exec(t); if (!pm || pm[2].length > 6) continue;
      const blobs = wordBlobs(P, w.bbox), bi = pictureAt(blobs, pm[1], lh); let c = blobs[bi]; if (!c || c.h < SEEK_H_FRAC * lh || c.w < SEEK_W_FRAC * lh) continue;      // a pawn move (the shape is a letter), or nothing to cut out
      if (c.w > 1.25 * c.h) c = cutPicture(P, c);                               // the picture touches the next character (bold print): one ink shape
      const seen = blobs.length - bi - 1 - pm[5].length;                       // shapes after the picture, without the marks: they tell how many of the characters before the square were the picture (it can be read as a letter such as "f")
      let jl = -1, bestE = 1e9; for (let j = 0; j <= Math.min(3, pm[2].length); j++) { if (!/^[a-h1-8]?x?$/.test(pm[2].slice(j))) continue; const e = Math.abs(pm[2].length - j + 2 - seen); if (e < bestE) { bestE = e; jl = j; } }
      if (jl === pm[2].length && jl >= 2 && pm[2][jl - 1] === 'x') jl--;       // an x read after the picture's own characters is the capture ("8xf7"), even when the shapes touch and count as one
      if (jl < 0) continue; const ca = pm[2].length - jl + 2 + (pm[4] ? 3 : 0);
      const v = areaResize(P.g, P.w, c.x, c.y, c.w, c.h, 20, 28), n = nearest(T, v), q = new Uint8Array(560); for (let j = 0; j < 560; j++) q[j] = Math.round(v[j] * 255);
      const tf = /^[tf}]+$/.test(pm[5]);
      w._g = { v: q, k: T.TL[n.i], d: Math.round(n.d * 10) / 10, pre: pm[1].length, jl, l0: pm[2].slice(0, jl), sf: tf ? t.length - pm[5].length : -1, sl: tf ? pm[5].length : 0, wr: Math.round(100 * c.w / lh), hr: Math.round(100 * c.h / lh), sn: seen, ca };
    }
  }

  /* ---------- learning the piece pictures of one book ----------
     All pictures of the book are grouped by shape (one group per piece picture and print style). Each group gets ONE letter. Three kinds of proof:
       1. the fixed shapes (figurines.json): which letter the group's average looks most like (weak: a book's font is usually not one of them);
       2. the letters Tesseract wrote, when it wrote the same piece letter for nearly the whole group (a book that prints plain letters keeps them);
       3. the moves (strong): in a game from the start position a move is only legal with some letters, and a piece that moves twice in a row moves like a king, rook, bishop ...
     Every tunable number is a named constant here. Pure code (no page, no canvas), so tools/figurine-learn-test.js can run it in Node. */
  const LETTERS = ['K', 'Q', 'R', 'B', 'N'];
  const CLUSTER_D = 40;          // a picture closer than this (squared distance of the 20 x 28 shapes) to a group's average joins it
  const MERGE_D = 25;            // groups whose averages are closer than this become one group
  const SMALL_N = 4;             // a group with fewer pictures than this copies the nearest big group, if it is close enough:
  const ATTACH_D = 70;           // ... closer than this
  const TPL_T = 20;              // proof 1: every 20 of extra distance to a letter's nearest fixed shape costs 1 point
  const OCR_PURE = 0.9;          // proof 2: Tesseract wrote the same piece letter for this share of the group ...
  const W_OCR = 6;               // ... and that earns the letter this many points
  const W_LEG = 3;               // proof 3: points for each move that is legal only with that letter (shared when several letters fit)
  const W_GEO = 1;               // proof 3: points per log-likelihood of a piece moving twice in a row the way it did
  const ROUNDS = 3;              // naming is repeated this many times (a better name lets a game be followed further, which finds more proof)
  const SURE_MARGIN = 3;         // a group whose best letter beats the next by less than this many points is marked unsure
  const MAX_PLAY = 60000;        // never replay more than this many moves in one round (a huge book)
  const dist2 = (a, b) => { let d = 0; for (let j = 0; j < 560; j++) { const e = a[j] - b[j]; d += e * e; } return d; };
  function clusterShapes(vecs, cd = CLUSTER_D, md = MERGE_D) {                      // vecs: Float32Array(560)[] -> { label: int[], cents: Float32Array[], size: int[] }
    const cents = [], label = new Array(vecs.length).fill(0);
    vecs.forEach((v, i) => { let best = 1e9, k = -1; cents.forEach((c, j) => { const d = dist2(c.m, v); if (d < best) { best = d; k = j; } }); if (k >= 0 && best < cd) { const c = cents[k]; c.n++; for (let j = 0; j < 560; j++) c.m[j] += (v[j] - c.m[j]) / c.n; label[i] = k; } else { cents.push({ m: Float32Array.from(v), n: 1 }); label[i] = cents.length - 1; } });
    for (let it = 0; it < 3; it++) {                  // settle: every picture to its nearest average, averages recomputed
      cents.forEach(c => { c.s = new Float32Array(560); c.n = 0; });
      vecs.forEach((v, i) => { let best = 1e9, k = 0; cents.forEach((c, j) => { const d = dist2(c.m, v); if (d < best) { best = d; k = j; } }); label[i] = k; const c = cents[k]; c.n++; for (let j = 0; j < 560; j++) c.s[j] += v[j]; });
      cents.forEach(c => { if (c.n) for (let j = 0; j < 560; j++) c.m[j] = c.s[j] / c.n; });
    }
    for (; ;) {                                       // merge the closest pair while they are closer than MERGE_D
      let bd = md, a = -1, b = -1; for (let i = 0; i < cents.length; i++) if (cents[i].n) for (let j = i + 1; j < cents.length; j++) if (cents[j].n) { const d = dist2(cents[i].m, cents[j].m); if (d < bd) { bd = d; a = i; b = j; } }
      if (a < 0) break; const A = cents[a], B = cents[b], n = A.n + B.n; for (let j = 0; j < 560; j++) A.m[j] = (A.m[j] * A.n + B.m[j] * B.n) / n; A.n = n; B.n = 0; for (let i = 0; i < label.length; i++) if (label[i] === b) label[i] = a;
    }
    const keep = []; cents.forEach((c, j) => { if (c.n) keep.push(j); }); const remap = {}; keep.forEach((j, i) => { remap[j] = i; });
    return { label: label.map(l => remap[l]), cents: keep.map(j => cents[j].m), size: keep.map(j => cents[j].n) };
  }
  /* A group that Tesseract's letters call mixed is grouped again by shape (Nov 22: My System came out as one group of B, K, N, R and Recognizing as ONE group of all five pieces, so every piece got one letter).
     Only Tesseract's piece letters (K Q R B N) JUDGE a split; the SHAPES make the parts. The split is kept only when it makes the parts clearly purer by Tesseract's letters; else the group stays whole, as before. */
  const SPLIT_MIN_N = 40;        // a group smaller than this is never split
  const SPLIT_MIN_LETTERED = 20; // ... and at least this many of its pictures need a Tesseract piece letter (else Tesseract says nothing about it)
  const SPLIT_MIXED = 0.9;       // mixed: its top piece letter is under this share of the lettered pictures ...
  const SPLIT_SECOND = 0.1;      // ... and a second letter holds at least this share
  const SPLIT_GAIN = 0.2;        // a split is kept when the parts' purity is at least this much higher than the group's
  const SPLIT_LEVELS = 4;        // the limits are halved at most this many times (CLUSTER_D 40, 20, 10, 5)
  const SPLIT_UNSURE = 0.75;     // a group that stays under this purity (and Tesseract read half of it) is marked unsure
  const SPLIT_COVER = 0.5;
  function splitMixed(vecs, cl, l0) {                 // -> same shape as clusterShapes, plus mixed: bool[] (a group still mixed by Tesseract's letters: name it unsure)
    const lett = i => (l0[i] && l0[i].length === 1 && LETTERS.includes(l0[i])) ? l0[i] : null;
    const stat = idx => { const c = {}; let n = 0; idx.forEach(i => { const L_ = lett(i); if (L_) { c[L_] = (c[L_] || 0) + 1; n++; } }); const v = Object.keys(c).map(k => c[k]).sort((a, b) => b - a); return { n, top: v[0] || 0, second: v[1] || 0 }; };
    const isMixed = idx => { if (idx.length < SPLIT_MIN_N) return false; const st = stat(idx); return st.n >= SPLIT_MIN_LETTERED && st.top < SPLIT_MIXED * st.n && st.second >= SPLIT_SECOND * st.n; };
    const purity = parts => { let n = 0, top = 0; parts.forEach(q => { const st = stat(q); n += st.n; top += st.top; }); return n ? top / n : 1; };
    const split = (idx, cd, md, level) => {
      if (level >= SPLIT_LEVELS || !isMixed(idx)) return [idx];
      const cd2 = cd / 2, md2 = md / 2, sub = clusterShapes(idx.map(i => vecs[i]), cd2, md2), parts = sub.cents.map(() => []);
      sub.label.forEach((l, k) => parts[l].push(idx[k]));
      const bigs = parts.map((q, j) => j).filter(j => parts[j].length >= SMALL_N);
      if (bigs.length < 2) return split(idx, cd2, md2, level + 1);                  // still one part (or crumbs only): finer limits
      parts.forEach((q, j) => { if (q.length && q.length < SMALL_N) { let best = 1e9, b = bigs[0]; bigs.forEach(h => { const d = dist2(sub.cents[j], sub.cents[h]); if (d < best) { best = d; b = h; } }); parts[b] = parts[b].concat(q); parts[j] = []; } });   // crumbs join the nearest part
      return [].concat.apply([], bigs.map(j => split(parts[j], cd2, md2, level + 1)));
    };
    const label = new Array(vecs.length), cents = [], size = [], mixed = [];
    const put = (idx, m) => { const k = cents.length; idx.forEach(i => { label[i] = k; }); cents.push(m); size.push(idx.length); const st = stat(idx); mixed.push(idx.length >= SPLIT_MIN_N && st.n >= SPLIT_MIN_LETTERED && st.n >= SPLIT_COVER * idx.length && st.top < SPLIT_UNSURE * st.n); };
    for (let g = 0; g < cl.cents.length; g++) {
      const idx = []; cl.label.forEach((l, i) => { if (l === g) idx.push(i); });
      let parts = [idx]; if (isMixed(idx)) { const sp = split(idx, CLUSTER_D, MERGE_D, 0); if (sp.length > 1 && purity(sp) >= purity([idx]) + SPLIT_GAIN) parts = sp; }
      if (parts.length === 1) put(idx, cl.cents[g]); else parts.forEach(q => { const m = new Float32Array(560); q.forEach(i => { for (let j = 0; j < 560; j++) m[j] += vecs[i][j] / q.length; }); put(q, m); });
    }
    return { label, cents, size, mixed };
  }
  /* A free check on the letters named: one piece letter holding far too much, or a letter every chess book uses nearly missing, in a book with enough pictures. */
  const MIX_MIN_N = 300;         // fewer named pictures than this: no verdict
  const MIX_TOP = 0.6;           // one letter above this share of the named pictures: wrong
  const MIX_LOW = 0.03;          // N, B or R under this share: wrong (every book uses them; normal print is about 18 to 28 each)
  function letterMix(names, size, use) {
    const mix = { K: 0, Q: 0, R: 0, B: 0, N: 0 }; let total = 0; names.forEach((L_, g) => { if (use[g]) { mix[L_] += size[g]; total += size[g]; } });
    let warn = null; if (total >= MIX_MIN_N) {
      const top = LETTERS.slice().sort((a, b) => mix[b] - mix[a])[0], low = ['N', 'B', 'R'].filter(L_ => mix[L_] < MIX_LOW * total);
      if (mix[top] > MIX_TOP * total) warn = { why: 'one letter', letter: top, share: Math.round(100 * mix[top] / total) };
      else if (low.length) warn = { why: 'letter missing', letter: low.join(''), share: Math.round(100 * Math.min.apply(null, low.map(L_ => mix[L_])) / total) };
      if (warn) { warn.total = total; warn.mix = mix; }
    }
    return { mix, warn };
  }
  const warnText = w => w.why === 'one letter' ? w.letter + ' is ' + w.share + '% of all piece letters' : 'almost no ' + w.letter + ' (' + w.share + '%)';
  const learnLine = r => r ? 'figures: ' + r.pictures + ' pictures, ' + r.groups + ' groups, letters ' + LETTERS.map(L_ => L_ + ' ' + (r.mix ? r.mix[L_] : 0)).join(' ') + ', unsure ' + r.unsure + (r.mixWarn ? '. CHECK THE PIECE LETTERS: ' + warnText(r.mixWarn) + '; the pieces may be misnamed' : '') : '';
  /* proof 3b: a piece that moves twice in a row (same side, next move number). Class of the step between the two target squares:
     a = one square straight, d = one square diagonal, n = knight jump, D = long diagonal, O = long straight, X = none of these, Z = same square */
  function stepClass(s1, s2) {
    const dx = Math.abs(s1.charCodeAt(0) - s2.charCodeAt(0)), dy = Math.abs(s1.charCodeAt(1) - s2.charCodeAt(1));
    if (!dx && !dy) return 'Z'; if (Math.max(dx, dy) === 1) return dx && dy ? 'd' : 'a'; if (dx * dy === 2) return 'n'; if (dx === dy) return 'D'; if (!dx || !dy) return 'O'; return 'X';
  }
  const STEP_P = {                                    // how likely each step class is for each piece (rows add up to 1; X is common because two pieces of one kind may alternate)
    K: { a: 0.46, d: 0.46, n: 0.01, D: 0.01, O: 0.01, X: 0.03, Z: 0.02 },
    Q: { a: 0.08, d: 0.08, n: 0.02, D: 0.34, O: 0.34, X: 0.12, Z: 0.02 },
    R: { a: 0.15, d: 0.02, n: 0.03, D: 0.03, O: 0.5, X: 0.25, Z: 0.02 },
    B: { a: 0.02, d: 0.2, n: 0.03, D: 0.45, O: 0.03, X: 0.25, Z: 0.02 },
    N: { a: 0.04, d: 0.04, n: 0.55, D: 0.04, O: 0.04, X: 0.27, Z: 0.02 }
  };
  const destOf = raw => { const m = /([a-h][1-8])(?![\s\S]*[a-h][1-8])/.exec(raw); return m ? m[1] : null; };
  /* The move runs of the book with the group of every picture: [{ items: [{ raw, num, black, g }] }]; raw = the move as written with a K where the picture was; g = its group or -1 (a move without picture). */
  function groupRuns(pars, label) {                    // pars: [{ text, gl: [{ s, e }], gi: index of its first picture }]
    const BC = window.BookCompile, runs = [];
    for (const p of pars) {
      let work = '', at = 0; const wpos = [];
      p.gl.forEach(g => { work += p.text.slice(at, g.s); wpos.push(work.length); work += 'K'; at = g.e; }); work += p.text.slice(at);
      let rs = []; try { rs = BC.findRuns(work, 'alg'); } catch (e) { }
      for (const r of rs) runs.push({ items: r.items.map(it => { const gi = wpos.indexOf(it.ms); return { raw: it.raw, num: it.num, black: it.black, g: gi >= 0 ? label[p.gi + gi] : -1 }; }) });
    }
    return runs;
  }
  function stepEvents(runs, ng) {                      // ev[g][class] = how often group g moved twice in a row by such a step
    const ev = []; for (let g = 0; g < ng; g++) ev.push({});
    for (const r of runs) for (let i = 0; i < r.items.length; i++) for (let j = i + 1; j < r.items.length && j <= i + 2; j++) {
      const a = r.items[i], b = r.items[j]; if (a.g < 0 || a.g !== b.g || a.black !== b.black || a.num == null || b.num !== a.num + 1) continue;
      const s1 = destOf(a.raw), s2 = destOf(b.raw); if (!s1 || !s2) continue; const c = stepClass(s1, s2); ev[a.g][c] = (ev[a.g][c] || 0) + 1;
    }
    return ev;
  }
  /* Play the games that start from the first position, run after run, and for every picture find the letters that make its move legal.
     letterOf(g) = the letter group g has now; lean(g, L) = how much group g leans to letter L before the moves are counted. votes[g][letter] += 1 / (number of letters that fit this move).
     When several letters fit a move, each is followed LOOK moves ahead and the one that keeps the game legal longest is taken (then the group's own letter, then the one it leans to). */
  const LOOK = 6;                // moves looked ahead to choose between letters that all make a move legal
  function playRuns(runs, letterOf, ng, lean) {
    const C = window.Chess, BN = window.BookNotation, votes = []; for (let g = 0; g < ng; g++) votes.push({});
    let cur = null, played = 0, plies = 0;
    const fits = (it, fen) => {
      const tok = it.raw.replace(/\s+/g, ''), fit = [];
      if (it.g < 0) { const x = BN.parse(tok, fen); if (x.ok && x.moves.length === 1) fit.push({ L: null, fen: x.fen }); return fit; }
      for (const L of LETTERS) { const x = BN.parse(L + tok.slice(1), fen); if (x.ok && x.moves.length === 1) fit.push({ L, fen: x.fen }); }
      return fit;
    };
    const ahead = (items, i, fen, depth) => {           // how many moves from i on can be played (at most depth)
      if (i >= items.length || depth <= 0) return 0; plies++; let best = 0;
      for (const q of fits(items[i], fen)) { const n = 1 + ahead(items, i + 1, q.fen, depth - 1); if (n > best) best = n; if (best >= depth) break; }
      return best;
    };
    for (const r of runs) {
      const f = r.items[0]; if (!f || f.num == null) continue; let fen = null;
      if (f.num === 1 && !f.black) fen = C.START; else if (cur && cur.num === f.num && cur.black === f.black) fen = cur.fen; if (!fen) continue;
      let ok = true, last = null;
      for (let i = 0; i < r.items.length; i++) {
        const it = r.items[i]; if ((plies += 1) > MAX_PLAY) return { votes, played };
        const fit = fits(it, fen); if (!fit.length) { ok = false; break; }
        let pick = fit[0];
        if (it.g >= 0) {
          fit.forEach(q => { votes[it.g][q.L] = (votes[it.g][q.L] || 0) + 1 / fit.length; });
          if (fit.length > 1) {
            const mine = letterOf(it.g), sc = q => ahead(r.items, i + 1, q.fen, LOOK) * 1000 + (q.L === mine ? 500 : 0) + lean(it.g, q.L) + W_LEG * (votes[it.g][q.L] || 0);
            pick = fit.slice().sort((a, b) => sc(b) - sc(a))[0];
          }
        }
        fen = pick.fen; played++; last = it;
      }
      cur = ok && last ? { fen, num: last.black ? last.num + 1 : last.num, black: !last.black } : null;
    }
    return { votes, played };
  }
  /* Name the groups. inp: { cents, size, ocr: [{ letter }|null], T (the fixed shapes), runs (or null) } -> { names, margin, rounds, played } */
  function nameGroups(inp) {
    const ng = inp.cents.length, T = inp.T, names = new Array(ng), margin = new Array(ng).fill(0), use = new Array(ng).fill(true), prior = [];
    for (let g = 0; g < ng; g++) {
      const dl = {}; LETTERS.forEach(L => { dl[L] = 1e9; }); for (let i = 0; i < T.TV.length; i++) { const d = dist2(inp.cents[g], T.TV[i]); if (d < dl[T.TL[i]]) dl[T.TL[i]] = d; }
      const dmin = Math.min.apply(null, LETTERS.map(L => dl[L])), p = {}; LETTERS.forEach(L => { p[L] = -(dl[L] - dmin) / TPL_T; }); if (inp.ocr && inp.ocr[g]) p[inp.ocr[g].letter] += W_OCR; prior.push(p);
    }
    const step = inp.runs ? stepEvents(inp.runs, ng) : null;
    const score = (g, votes) => { const s = {}; LETTERS.forEach(L => { s[L] = prior[g][L] + (votes ? W_LEG * (votes[g][L] || 0) : 0); }); if (step) for (const c in step[g]) LETTERS.forEach(L => { s[L] += W_GEO * step[g][c] * Math.log(STEP_P[L][c]); }); return s; };
    const pick = (s, g) => { const o = LETTERS.slice().sort((a, b) => s[b] - s[a]); names[g] = o[0]; margin[g] = s[o[0]] - s[o[1]]; };
    for (let g = 0; g < ng; g++) pick(score(g), g);
    let rounds = 0, played = 0;
    if (inp.runs && window.Chess && window.BookNotation) {
      for (let r = 0; r < ROUNDS; r++) {
        const res = playRuns(inp.runs, g => names[g], ng, (g, L) => score(g)[L]); played = res.played; rounds++; let changed = false;
        for (let g = 0; g < ng; g++) { const old = names[g]; pick(score(g, res.votes), g); if (names[g] !== old) changed = true; }
        if (!changed) break;
      }
    }
    const big = inp.size.some(n => n >= SMALL_N);
    for (let g = 0; g < ng; g++) if (inp.size[g] < SMALL_N && big) {
      let best = ATTACH_D, k = -1; for (let h = 0; h < ng; h++) if (inp.size[h] >= SMALL_N) { const d = dist2(inp.cents[g], inp.cents[h]); if (d < best) { best = d; k = h; } }
      if (k >= 0) { names[g] = names[k]; margin[g] = margin[k]; } else use[g] = false;      // a few odd shapes that look like no group: not a piece picture (a pawn move's letter, a stain): leave the text alone
    }
    return { names, margin, use, rounds, played };
  }
  const usable = g => !(g.e === g.s && g.sn < g.ca + MORE_SHAPES) && !(g.wr < 100 * FIG_W_FRAC || g.hr < 100 * FIG_H_FRAC || g.wr < FIG_ASPECT * g.hr);      // no character was read for the picture, and too few shapes follow it: its first shape is the file letter of a pawn move
  const oldLetter = g => g.d < MATCH_D ? g.k : (g.l0 && LETTERS.includes(g.l0[0]) ? g.l0[0] : '');   // what the earlier rule wrote: the fixed-shape letter if close enough, else Tesseract's own
  /* The whole job on the pages that were read (results[].items[].gl = the pictures found by readPage). Writes the letters into the paragraph texts (item.text) and lists the unsure ones (item.fx = offsets).
     Returns the numbers, for the log and the tests. */
  function learnFigs(results, T) {
    const pars = [], vecs = [], recs = [];
    for (const r of results) { if (!r) continue; for (const it of r.items) { if (it.k !== 'p' || !it.gl || !it.gl.length) continue; const gl = it.gl.filter(usable); if (!gl.length) continue; pars.push({ text: it.text, gl, gi: vecs.length, it }); gl.forEach(g => { vecs.push(Float32Array.from(g.v, x => x / 255)); recs.push(g); }); } }
    const rep = { pictures: vecs.length, groups: 0, changed: 0, unsure: 0, rounds: 0, played: 0, names: [] };
    if (!vecs.length) return rep;
    const cl = splitMixed(vecs, clusterShapes(vecs), recs.map(q => q.l0)), ng = cl.cents.length, ocr = [], pawn = [];
    for (let g = 0; g < ng; g++) {
      const cnt = {}, low = {}; let n = 0; recs.forEach((q, i) => { if (cl.label[i] === g) { n++; if (q.l0.length === 1 && LETTERS.includes(q.l0)) cnt[q.l0] = (cnt[q.l0] || 0) + 1; if (/^[a-h]$/.test(q.l0)) low.n = (low.n || 0) + 1; } });
      const top = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0]; ocr.push(top && cnt[top] >= OCR_PURE * n ? { letter: top } : null); pawn.push((low.n || 0) >= OCR_PURE * n);
    }
    let runs = null; if (window.BookCompile && window.BookCompile.findRuns) runs = groupRuns(pars, cl.label);
    const nm = nameGroups({ cents: cl.cents, size: cl.size, ocr, T, runs }); pawn.forEach((p, g) => { if (p) nm.use[g] = false; }); cl.mixed.forEach((m, g) => { if (m && nm.margin[g] >= SURE_MARGIN) nm.margin[g] = SURE_MARGIN - 0.1; });   // a group Tesseract still calls mixed is never named silently: unsure   // shapes read as small file letters nearly every time are bold pawn moves ("bxa4"), no pictures
    rep.groups = ng; rep.rounds = nm.rounds; rep.played = nm.played; rep.names = nm.names.map((L, g) => ({ n: cl.size[g], letter: L, margin: Math.round(nm.margin[g] * 10) / 10, ocr: ocr[g] && ocr[g].letter, mixed: !!cl.mixed[g] }));
    const lm = letterMix(nm.names, cl.size, nm.use); rep.mix = lm.mix; if (lm.warn) rep.mixWarn = lm.warn;
    for (const p of pars) {
      let text = p.text; p.gl.forEach((g, i) => { if (nm.use[cl.label[p.gi + i]] && g.sf >= 0) text = text.slice(0, g.sf) + '+'.repeat(g.sl) + text.slice(g.sf + g.sl); });      // 't' 'f' '}' after the square are check marks
      const asc = p.gl.map((g, i) => ({ g, grp: cl.label[p.gi + i] })).filter(x => nm.use[x.grp]).sort((a, b) => a.g.s - b.g.s); let out = '', at = 0; const fx = [];
      for (const x of asc) {
        const L = nm.names[x.grp]; out += text.slice(at, x.g.s); if (nm.margin[x.grp] < SURE_MARGIN) { fx.push(out.length); rep.unsure++; } out += L; at = x.g.e;
        if (L !== oldLetter(x.g)) rep.changed++;
      }
      p.it.text = out + text.slice(at); if (fx.length) p.it.fx = fx;
      if (p.it.al) { const sh = pos => { let d = 0; for (const x of asc) { if (x.g.e <= pos) d += nm.names[x.grp].length - (x.g.e - x.g.s); else if (x.g.s < pos) return x.g.s + d; else break; } return pos + d; }; p.it.al = p.it.al.map(a => ({ s: sh(a.s), vars: a.vars })); }
    }
    learnFigs.last = { recs, cl, ocr, nm, runs, pars, vecs, T };      // read-only, for the lab (tools/book-bench/lab/figs-nov21)
    return rep;
  }
  /* no learning possible (an error, or no pictures): write the earlier rule's letters */
  function plainFigs(results) {
    for (const r of results) { if (!r) continue; for (const it of r.items) { if (it.k !== 'p' || !it.gl || !it.gl.length) continue; let text = it.text, out = '', at = 0; for (const g of it.gl.filter(usable).sort((a, b) => a.s - b.s)) { out += text.slice(at, g.s) + (oldLetter(g) || text.slice(g.s, g.e)); at = g.e; } it.text = out + text.slice(at); } }
  }

  /* ---------- one page ---------- */
  const median = a => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
  /* Cyrillic books: the reader puts Cyrillic look-alikes into squares (е4, аб, СЬ5). Inside move words they go back to Latin: a file letter before a rank, a rank after a file letter, О-О castling. */
  const CYR_FILE = { 'а': 'a', 'Ь': 'b', 'ь': 'b', 'с': 'c', 'д': 'd', 'е': 'e', 'Е': 'e' }, CYR_RANK = { 'б': '6', 'з': '3', 'З': '3', 'Б': '6' };
  function cyrMoves(s) {
    if (!/\d|[бзЗ]/.test(s) || /\p{L}{5,}/u.test(s)) return s;   // a word, not a move
    let o = s.replace(/([абЬьсдеЕa-h])([1-8бзЗБ])/g, (m, f, r) => (CYR_FILE[f] || f) + (CYR_RANK[r] || r));
    o = o.replace(/(^|[^\p{L}])[ОO]-[ОO](-[ОO])?/gu, (m, p, l) => p + '0-0' + (l ? '-0' : ''));
    o = o.replace(/(^|[.…(\s])(K[pр]|K|C)(?=[a-h1-8x:×\-–]*[a-h][1-8])/g, (m, p, k) => p + (k === 'K' ? 'К' : k === 'C' ? 'С' : 'Кр'));   // Latin look-alike piece letters: K = knight (the king is Кр), C = bishop
    return /[a-h][1-8]|0-0/.test(o) ? o : s;
  }
  /* The OCR's other readings of a move word (lstm_choice_mode 2 lists every character's choices): the 3 least sure characters (top choice below ALT_SURE) each swapped for their top-3 choices,
     at most ALT_MAX readings that still look like a move. The linker tries them when the printed move is illegal, and a diagram may prove one of them (data-alts on the paragraph). */
  const ALT_SURE = 85, ALT_MAX = 8;
  function wordAlts(w) {
    const sy = w.symbols || []; if (!sy.length || !/\d|O-O/.test(w.text || '')) return null;
    const unc = []; sy.forEach((s, i) => { const ch = (s.choices || []).slice().sort((a, b) => b.confidence - a.confidence); if (ch.length && ch[0].confidence < ALT_SURE) unc.push({ i, ch: ch.slice(0, 3).map(c => c.text), c: ch[0].confidence }); });
    if (!unc.length) return null;
    let v = [sy.map(s => s.text)]; for (const u of unc.sort((a, b) => a.c - b.c).slice(0, 3)) { const n = []; for (const a of v) for (const t of u.ch) { const c = a.slice(); c[u.i] = t; n.push(c); } v = n; }
    const top = sy.map(s => s.text).join(''), out = [...new Set(v.map(a => a.join('')))].filter(s => s !== top && /[a-h][1-8]|O-O/.test(s) && /^[A-Za-z0-9+#=!?.()x-]+$/.test(s)).slice(0, ALT_MAX);
    return out.length ? out : null;
  }
  /* Text next to diagrams. Tesseract's paragraphs by a board mix what is printed around it with what it reads out of the board: piece shapes read as letters, the board's coordinates,
     and the captions, often the captions of two boards side by side as one line. textParts() takes one paragraph apart: a word whose centre is in a board box is dropped (noise read out
     of the diagram), a line over (or under) two side-by-side boards is cut at the wide gap between them, a line part made only of coordinates ("a b c d e f g h", a lone rank digit) next
     to a board is dropped, and what is left stays together line by line (a new paragraph where the line's cut changes). Until Nov 4 a paragraph whose centre fell in a board box was
     dropped whole, captions with it. Pure (boxes in, word indices out): tools/pdf-convert-captions-test.js runs it in Node. */
  const BOARD_PAD = 0.3;     // a word whose centre is within this many line heights of a board box is read out of the board
  const NEAR_LH = 3;         // a line within this many line heights above, beside or below a board is printed with it (caption, coordinates)
  const CUT_GAP = 2;         // a line by two side-by-side boards is cut where two words stand at least this many line heights apart
  function textParts(lines, boards, lh) {        // lines: [{ b: box, ws: [{ t, b: box }] }]  ->  { parts: [[{ li, w: [word indices] }]], drop: [{ li, w, why: 'board' | 'coords' }] }
    const pad = BOARD_PAD * lh, inBoard = b => { const x = (b.x0 + b.x1) / 2, y = (b.y0 + b.y1) / 2; return boards.some(q => q.x0 - pad <= x && x <= q.x1 + pad && q.y0 - pad <= y && y <= q.y1 + pad); };
    const coord = t => /^[1-8]$/.test(t) || (/^[a-h]{1,8}$/.test(t) && [...t].every((c, i) => !i || c > t[i - 1]));      // a b c d e f g h (or run together), a rank digit
    const parts = [], drop = []; let open = {}, last = '';
    lines.forEach((l, li) => {
      const near = boards.filter(q => l.b.y1 >= q.y0 - NEAR_LH * lh && l.b.y0 <= q.y1 + NEAR_LH * lh), cols = [];
      near.slice().sort((a, b) => a.x0 - b.x0).forEach(q => { const c = cols[cols.length - 1]; if (c && q.x0 <= c.x1) c.x1 = Math.max(c.x1, q.x1); else cols.push({ x0: q.x0, x1: q.x1 }); });
      const col = b => { const x = (b.x0 + b.x1) / 2; let k = 0, best = Infinity; cols.forEach((c, j) => { const d = x < c.x0 ? c.x0 - x : x > c.x1 ? x - c.x1 : 0; if (d < best) { best = d; k = j; } }); return k; };
      const out = [], segs = []; let prev = null;
      l.ws.forEach((w, i) => {
        if (inBoard(w.b)) { out.push(i); return; }
        const k = cols.length >= 2 ? col(w.b) : 0, s = segs[segs.length - 1];
        if (s && (s.k === k || w.b.x0 - prev.b.x1 < CUT_GAP * lh)) s.w.push(i); else segs.push({ k, w: [i] });
        prev = w;
      });
      if (out.length) drop.push({ li, w: out, why: 'board' });
      const key = segs.length > 1 ? segs.map(s => s.k).join(',') : '-';                 // an uncut line continues the paragraph; a cut line continues the parts above the same boards
      if (key !== last) { open = {}; last = key; }
      for (const s of segs) {
        if (near.length && s.w.every(i => coord(l.ws[i].t))) { drop.push({ li, w: s.w, why: 'coords' }); continue; }
        const k = segs.length > 1 ? s.k : '-'; if (!open[k]) parts.push(open[k] = []); open[k].push({ li, w: s.w });
      }
    });
    return { parts, drop };
  }
  /* Two columns read as one row of text. Tesseract reads a key of short entries ("105 1.Qd6 131 1.Qhe5") across the page: every line holds an entry of each column. gutter() finds the empty strip
     between the columns (wide, in the middle of the page, no more than 3% of the lines run over it, 4+ lines with words on both sides); splitCols() cuts a paragraph's lines at it: the left column
     from top to bottom, then the right (a line across the strip stays alone, between them). Pure (boxes in): tools/pdf-convert-captions-test.js. */
  const GUT_LH = 4, GUT_W = 0.1, GUT_LINES = 4, KEY_NUMS = 6;       // KEY_NUMS: lone numbers in a column (same left edge) that are kept, not dropped as noise
  function gutter(lines, boards, W, lh) {         // lines: [{ ws: [{ b }] }] (the page's text lines) -> x of the strip's middle, or null
    const ws = []; lines.forEach((l, li) => l.ws.forEach(w => { const x = (w.b.x0 + w.b.x1) / 2, y = (w.b.y0 + w.b.y1) / 2; if (!boards.some(q => q.x0 <= x && x <= q.x1 && q.y0 <= y && y <= q.y1)) ws.push({ li, x0: w.b.x0, x1: w.b.x1 }); }));
    const n = new Set(ws.map(w => w.li)).size; if (n < 2 * GUT_LINES) return null;
    const lo = Math.round(0.3 * W), hi = Math.round(0.7 * W), d = new Array(hi - lo + 2).fill(0);
    for (const l of new Set(ws.map(w => w.li))) { const r = ws.filter(w => w.li === l).map(w => [Math.max(lo, Math.floor(w.x0)), Math.min(hi, Math.ceil(w.x1))]).filter(a => a[0] <= a[1]); r.sort((a, b) => a[0] - b[0]); let e = lo - 1; for (const a of r) { const s = Math.max(a[0], e + 1); if (s <= a[1]) { d[s - lo]++; d[a[1] - lo + 1]--; e = a[1]; } } }   // lines over each x
    let best = null, run = null, c = 0;
    for (let x = lo; x <= hi + 1; x++) { c += d[x - lo] || 0; const open = x <= hi && c <= 0.03 * n; if (open && !run) run = { a: x }; if (!open && run) { run.b = x - 1; if (!best || run.b - run.a > best.b - best.a) best = run; run = null; } }
    if (!best || best.b - best.a < Math.max(GUT_LH * lh, GUT_W * W)) return null;
    const gx = (best.a + best.b) / 2; let both = 0;
    for (const l of new Set(ws.map(w => w.li))) { const m = ws.filter(w => w.li === l); if (m.some(w => (w.x0 + w.x1) / 2 < gx) && m.some(w => (w.x0 + w.x1) / 2 > gx)) both++; }
    return both >= GUT_LINES ? gx : null;
  }
  function splitCols(lines, gx) {         // lines: [{ bbox, words: [{ bbox }] }] -> [[lines]]: one group per column part, in reading order
    const out = []; let L = [], R = [];
    const part = (l, w) => ({ bbox: { x0: Math.min(...w.map(a => a.bbox.x0)), y0: Math.min(...w.map(a => a.bbox.y0)), x1: Math.max(...w.map(a => a.bbox.x1)), y1: Math.max(...w.map(a => a.bbox.y1)) }, words: w });
    const flush = () => { if (L.length) out.push(L); if (R.length) out.push(R); L = []; R = []; };
    for (const l of lines) {
      const ws = l.words || []; if (ws.some(w => w.bbox.x0 < gx && w.bbox.x1 > gx)) { flush(); out.push([l]); continue; }
      const a = ws.filter(w => (w.bbox.x0 + w.bbox.x1) / 2 < gx), b = ws.filter(w => !a.includes(w));
      if (a.length) L.push(a.length === ws.length ? l : part(l, a)); if (b.length) R.push(b.length === ws.length ? l : part(l, b));
    }
    flush(); return out;
  }
  /* A number printed over a diagram (Polgar: 4985, 6 a page, big bold type) that Tesseract read as nothing: the strip above the board is read again on its own, one line, and kept only
     when it is a plain number of 1-4 digits (never an OCR guess at a word). numStrip() = the strip (boxes in, box out or null when text was read there already or the strip is too thin). */
  const NUM_LH = 3.5;
  function numStrip(q, boards, lines, lh) {      // q, boards: boxes; lines: boxes of every line Tesseract read
    let y0 = q.y0 - NUM_LH * lh; for (const r of boards) if (r !== q && r.y1 <= q.y0 && r.x1 > q.x0 && r.x0 < q.x1) y0 = Math.max(y0, r.y1 + 1.5 * lh);   // not into the board above and its coordinate letters
    const s = { x0: q.x0, x1: q.x1, y0: Math.max(0, y0), y1: q.y0 - 2 };
    if (s.y1 - s.y0 < lh) return null;
    return lines.some(l => l.x1 > s.x0 && l.x0 < s.x1 && l.y1 > s.y0 && l.y0 < s.y1) ? null : s;
  }
  async function readNumber(src, s, worker) {
    const w = Math.round(s.x1 - s.x0), h = Math.round(s.y1 - s.y0), M = 20, c = document.createElement('canvas'); c.width = w + 2 * M; c.height = h + 2 * M;
    const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, s.x0, s.y0, w, h, M, M, w, h);
    const d = x.getImageData(M, M, w, h).data; let ink = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 128) ink++;
    let t = ''; if (ink >= 40) { try { await worker.setParameters({ tessedit_pageseg_mode: '7' }); t = ((await worker.recognize(c)).data.text || '').trim(); } catch (e) { } try { await worker.setParameters({ tessedit_pageseg_mode: '3' }); } catch (e) { } }
    c.width = c.height = 0; return /^\d{1,4}$/.test(t) ? t : '';
  }
  async function readPage(doc, n, worker, T, cyr, dpi) {
    dpi = dpi || DPI;
    const page = await doc.getPage(n), S = pxPerPt(page, dpi), vp = page.getViewport({ scale: S }), cv = document.createElement('canvas'); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
    const cx = cv.getContext('2d', { willReadFrequently: true }); if (!(await drawScan(page, cv, vp, null))) await page.render({ canvasContext: cx, viewport: vp, background: '#fff' }).promise;
    const W = cv.width, H = cv.height, d = cx.getImageData(0, 0, W, H).data, g = new Uint8Array(W * H); for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2]) | 0;
    const P = { w: W, h: H, g };
    const PW = W > 1.2 * H ? W / 2 : W;          // a landscape page is a two-page spread: a diagram is sized against one page
    const look = c => { let r = []; try { r = window.PdfScan.findBoards(window.DiagramScan.read(c)).filter(b => b.x1 - b.x0 >= 0.18 * PW && b.y1 - b.y0 >= 0.12 * H); } catch (e) { } return r; };
    let boards = look(cv); boards.forEach(q => q.src = cv); const turned = [];
    for (const a of boards.length ? [] : [SKEW_DEG, -SKEW_DEG]) {
      const r = document.createElement('canvas'); r.width = W; r.height = H; const rc = r.getContext('2d'); rc.fillStyle = '#fff'; rc.fillRect(0, 0, W, H); rc.translate(W / 2, H / 2); rc.rotate(a * Math.PI / 180); rc.drawImage(cv, -W / 2, -H / 2);
      const f = look(r); if (f.length) { f.forEach(q => q.src = r); boards = f; turned.push(r); break; } r.width = r.height = 0;   // the picture is cut from the straightened page
    }
    const seq = [], heights = [];
    const res = await worker.recognize(cv, {}, { blocks: true });
    const wordsOf = r => (r.data.blocks || []).flatMap(b => (b.paragraphs || []).flatMap(p => (p.lines || []).flatMap(l => l.words || []))), linesOf = r => (r.data.blocks || []).flatMap(b => (b.paragraphs || []).flatMap(p => p.lines || []));
    const LH = median(linesOf(res).map(l => l.bbox.y1 - l.bbox.y0)) || 30;      // the page's usual line height
    if (boards.length) {                                  // a cover or title page cut into "diagrams" (isTitlePage): no figures from it
      const inB = w => boards.some(q => w.bbox.x1 > q.x0 && w.bbox.x0 < q.x1 && w.bbox.y1 > q.y0 && w.bbox.y0 < q.y1), words = wordsOf(res).filter(w => w.text.trim() && !inB(w)).length;
      const passes = q => { try { const c = document.createElement('canvas'); c.width = q.x1 - q.x0; c.height = q.y1 - q.y0; c.getContext('2d').drawImage(q.src, q.x0, q.y0, c.width, c.height, 0, 0, c.width, c.height); const D = window.DiagramScan, pic = D.read(c), bd = D.board(pic), ok = bd.found && D.isBoard(D.cells(pic, bd)); c.width = c.height = 0; return !!ok; } catch (e) { return true; } };   // a frame the test cannot judge counts as a board
      const ok = n === 1 || words > TITLE_WORDS ? 0 : boards.filter(passes).length;
      if (isTitlePage({ n, boards: boards.length, ok, words })) boards = [];
    }
    const st = window.PDFCONV_STATS ? { n, raw1: res.data.text, W, H, dpi, boards: boards.map(q => [q.x0, q.y0, q.x1, q.y1].map(Math.round)), lines: [], items: {} } : null;   // bench only (tools/book-bench/conv-drop.js): the text as read, every line and what became of it
    if (st) window.PDFCONV_STATS.push(st);
    const note = (ws, f) => { if (st && ws.length) st.lines.push({ t: ws.map(w => w.text.trim()).join(' '), b: [Math.min(...ws.map(w => w.bbox.x0)), Math.min(...ws.map(w => w.bbox.y0)), Math.max(...ws.map(w => w.bbox.x1)), Math.max(...ws.map(w => w.bbox.y1))], ws: ws.map(w => [w.text.trim(), w.bbox.x0, w.bbox.x1]), f }); };
    if (cyr) for (const w of wordsOf(res)) if (w.text) w.text = cyrMoves(w.text);
    fixGlyphs(wordsOf(res), P, T, LH);
    const TLH = median(linesOf(res).filter(l => { const x = (l.bbox.x0 + l.bbox.x1) / 2, y = (l.bbox.y0 + l.bbox.y1) / 2; return !boards.some(q => q.x0 <= x && x <= q.x1 && q.y0 <= y && y <= q.y1); }).map(l => l.bbox.y1 - l.bbox.y0)) || LH;   // line height of the text around the boards (what Tesseract reads inside a board makes huge lines)                                           // finds the piece pictures in the move words (learnFigs names them once the whole book is read)
    const inner = (res.data.blocks || []).filter(blk => !(blk.bbox.y1 < 0.075 * H || blk.bbox.y0 > 0.95 * H));
    const gx = gutter(inner.flatMap(blk => (blk.paragraphs || []).flatMap(p => p.lines || [])).map(l => ({ ws: (l.words || []).filter(w => w.text.trim()).map(w => ({ b: w.bbox })) })), boards, W, TLH);   // two columns read across: the strip between them
    for (const blk of (res.data.blocks || [])) {
      if (blk.bbox.y1 < 0.075 * H || blk.bbox.y0 > 0.95 * H) { (blk.paragraphs || []).forEach(p => (p.lines || []).forEach(l => note((l.words || []).filter(w => w.text.trim()), 'edge'))); continue; }   // running header / page number
      const pars = gx == null ? (blk.paragraphs || []) : (blk.paragraphs || []).flatMap(p => splitCols(p.lines || [], gx).map(ls => ({ lines: ls, bbox: { x0: Math.min(...ls.map(l => l.bbox.x0)), y0: Math.min(...ls.map(l => l.bbox.y0)), x1: Math.max(...ls.map(l => l.bbox.x1)), y1: Math.max(...ls.map(l => l.bbox.y1)) } })));
      for (const par of pars) {
        const plh = (par.lines || []).map(l => l.bbox.y1 - l.bbox.y0); plh.forEach(v => heights.push(v));
        const ls = (par.lines || []).map(l => ({ l, ws: (l.words || []).filter(w => w.text.trim()) })).filter(x => x.ws.length);
        const sp = textParts(ls.map(x => ({ b: x.l.bbox, ws: x.ws.map(w => ({ t: w.text.trim(), b: w.bbox })) })), boards, TLH), whole = sp.parts.length === 1 && !sp.drop.length;   // whole: nothing by a board changed it
        sp.drop.forEach(d => note(d.w.map(i => ls[d.li].ws[i]), d.why));
        for (const part of sp.parts) {
          let text = ''; const gl = [], al = [], b = whole ? par.bbox : { x0: W, y0: H, x1: 0, y1: 0 };          // the part's words in one line of text; gl: where each cut-out picture's letter sits in it
          for (const s of part) { if (text) text += ' '; s.w.forEach((i, j) => { const w = ls[s.li].ws[i], t = w.text.trim(); if (j) text += ' '; const vs = cyr ? null : wordAlts(w); if (vs) al.push({ s: text.length, vars: vs }); if (w._g) { const g = w._g, o = text.length; gl.push({ v: g.v, k: g.k, d: g.d, l0: g.l0, s: o + g.pre, e: o + g.pre + g.jl, sn: g.sn, ca: g.ca, sf: g.sf < 0 ? -1 : o + g.sf, sl: g.sl, wr: g.wr, hr: g.hr }); } text += t; if (!whole) { b.x0 = Math.min(b.x0, w.bbox.x0); b.y0 = Math.min(b.y0, w.bbox.y0); b.x1 = Math.max(b.x1, w.bbox.x1); b.y1 = Math.max(b.y1, w.bbox.y1); } }); }
          const nearB = boards.some(q => b.x1 >= q.x0 - NEAR_LH * TLH && b.x0 <= q.x1 + NEAR_LH * TLH && b.y1 >= q.y0 - NEAR_LH * TLH && b.y0 <= q.y1 + NEAR_LH * TLH), label = /^\d{1,2}[-\/]\d{1,3}$/.test(text) && nearB;   // "1-64", "1/19" by a board: the diagram's label (Dvoretsky)
          const key = !nearB && /^\d{1,4}$/.test(text);          // a number alone: dropped as noise below, unless the page has a column of them (the numbers of a key's entries, read as lines of their own)
          const why = !label && !key && (/^\d{1,3}$/.test(text) || !(/\p{L}{3,}/u.test(text) || /[a-h][1-8]/.test(text))) ? 'noise' : '';   // a diagram number, or noise
          part.forEach(s => note(s.w.map(i => ls[s.li].ws[i]), why || seq.length)); if (why) continue; if (st) st.items[seq.length] = text;
          seq.push({ k: 'p', x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, text, lh: whole ? median(plh) : median(part.map(s => { const lb = ls[s.li].l.bbox; return lb.y1 - lb.y0; })), nl: part.length, gl, al, key });
        }
      }
    }
    const nk = seq.filter(s => s.key);
    for (const n of nk) {                                // "1285" then "1...Rxf3+" on the same row: one paragraph
      if (gx == null && nk.filter(o => Math.abs(o.x0 - n.x0) <= 10).length < KEY_NUMS) { n.drop = true; continue; }          // a lone number, or a few: noise
      const m =seq.filter(s => s.k === 'p' && !s.key && Math.abs(s.y0 - n.y0) < 0.6 * TLH && s.x0 >= n.x1 - 5 && s.x0 - n.x1 <= 3 * TLH).sort((a, c) => a.x0 - c.x0)[0];
      if (m) { const d = n.text.length + 1; m.text = n.text + ' ' + m.text; m.x0 = Math.min(m.x0, n.x0); m.y0 = Math.min(m.y0, n.y0); m.gl.forEach(g => { g.s += d; g.e += d; if (g.sf >= 0) g.sf += d; }); m.al.forEach(a => { a.s += d; }); n.drop = true; }
    }
    for (let i = seq.length; i--;) if (seq[i].drop) seq.splice(i, 1); else delete seq[i].key;
    const rawLines = linesOf(res).filter(l => (l.words || []).some(w => w.text.trim())).map(l => l.bbox);       // lines with a word: Tesseract also gives empty ones over a picture
    for (const q of boards) {
      const ns = numStrip(q, boards, rawLines, TLH), num = ns ? await readNumber(q.src, ns, worker) : '';        // the number over the diagram, kept as a paragraph before it
      if (num) { seq.push({ k: 'p', x0: q.x0, y0: ns.y0, x1: q.x1, y1: ns.y1, text: num, lh: ns.y1 - ns.y0, nl: 1, gl: [], al: [] }); if (st) st.lines.push({ t: num, b: [ns.x0, ns.y0, ns.x1, ns.y1], ws: [[num, ns.x0, ns.x1]], f: 'num' }); }
      const c = document.createElement('canvas'), x = Math.max(0, q.x0 - 6), y = Math.max(0, q.y0 - 6), w = Math.min(W, q.x1 + 6) - x, h = Math.min(H, q.y1 + 6) - y, k = q.src === cv ? figScale(w) : 1; c.width = Math.round(w * k); c.height = Math.round(h * k);
      if (k > 1) { try { const vk = page.getViewport({ scale: S * k }), tk = [1, 0, 0, 1, -x * k, -y * k]; if (!(await drawScan(page, c, vk, tk))) await page.render({ canvasContext: c.getContext('2d'), viewport: vk, transform: tk, background: '#fff' }).promise; } catch (e) { c.getContext('2d').drawImage(q.src, x, y, w, h, 0, 0, c.width, c.height); } }   // too small: drawn again at a higher scale
      else c.getContext('2d').drawImage(q.src, x, y, w, h, 0, 0, w, h);
      const blob = await new Promise(ok => c.toBlob(ok, 'image/png')); c.width = c.height = 0; seq.push({ k: 'fig', x0: q.x0, y0: q.y0, x1: q.x1, y1: q.y1, blob });
    }
    turned.forEach(r => { r.width = r.height = 0; }); page.cleanup(); cv.width = cv.height = 0;
    /* reading order. A page with two text columns reads the left column, then the right; a wide block (a heading across the page) splits the page into bands. */
    const wide = s => s.x1 - s.x0 > 0.6 * W, narrow = seq.filter(s => !wide(s)), mid = W / 2;
    const two = narrow.filter(s => s.x1 < mid + 0.05 * W).length >= 2 && narrow.filter(s => s.x0 > mid - 0.05 * W).length >= 2;
    const wides = seq.filter(wide).sort((a, b) => a.y0 - b.y0);
    seq.forEach(s => { const above = wides.filter(q => q !== s && q.y0 < s.y0).length; s.band = wide(s) ? 2 * above + 1 : 2 * above; s.col = two && !wide(s) && (s.x0 + s.x1) / 2 >= mid ? 1 : 0; });
    seq.sort((a, b) => a.band - b.band || a.col - b.col || a.y0 - b.y0);
    return { n, items: seq, heights };
  }

  /* the PDF's own bookmarks: [{ page, title, depth }] (depth 1 = top level), empty when it has none */
  async function outline(doc) {
    const out = []; let ol = null; try { ol = await doc.getOutline(); } catch (e) { }
    const walk = async (items, depth) => {
      for (const it of items || []) {
        try {
          let dest = it.dest; if (typeof dest === 'string') dest = await doc.getDestination(dest);
          if (Array.isArray(dest) && dest[0] != null) { const page = typeof dest[0] === 'object' ? (await doc.getPageIndex(dest[0])) + 1 : dest[0] + 1; if (it.title && it.title.trim()) out.push({ page, title: it.title.replace(/\s+/g, ' ').trim(), depth }); }
        } catch (e) { }
        if (depth < 2 && it.items && it.items.length) await walk(it.items, depth + 1);
      }
    };
    await walk(ol, 1); return out;
  }

  /* ---------- the whole book ---------- */
  /* Resume: every page that is read is kept in this browser (database chessapp-convert) until the book is saved. A closed tab, a crash or Cancel loses nothing:
     the Convert window then offers "Resume (41 of 270 pages done)". Pages are stored by book id and page number; a changed PDF (different size) starts clean. */
  let cdbP = null;
  const cdb = () => cdbP || (cdbP = new Promise((ok, no) => {
    const q = indexedDB.open('chessapp-convert', 1);
    q.onupgradeneeded = () => { q.result.createObjectStore('pages'); q.result.createObjectStore('meta'); };
    q.onsuccess = () => ok(q.result); q.onerror = () => { cdbP = null; no(q.error); };
  }));
  function pageCache(id) {
    const range = () => IDBKeyRange.bound(id + '#', id + '#\uffff'), fin = t => new Promise((ok, no) => { t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error); });
    const one = async (store, mode, fn) => { try { const t = (await cdb()).transaction(store, mode), r = fn(t); await fin(t); return r && typeof r === 'object' && 'result' in r ? r.result : r; } catch (e) { return null; } };
    return {
      get: n => one('pages', 'readonly', t => t.objectStore('pages').get(id + '#' + n)),
      put: async (n, r) => (await one('pages', 'readwrite', t => { t.objectStore('pages').put(r, id + '#' + n); return true; })) === true,
      count: async () => (await one('pages', 'readonly', t => t.objectStore('pages').count(range()))) || 0,
      meta: async m => m === undefined ? one('meta', 'readonly', t => t.objectStore('meta').get(id)) : one('meta', 'readwrite', t => { t.objectStore('meta').put(m, id); return true; }),
      clear: () => one(['pages', 'meta'], 'readwrite', t => { t.objectStore('pages').delete(range()); t.objectStore('meta').delete(id); return true; })
    };
  }

  /* Text layer, hybrid or OCR? Seven pages across the range with a layer (200+ characters). Each is a text page (PdfText.sane: it reads like a book page) or a diagram page (a chess font decoded on it);
     any other page = the layer is not trusted. 2+ text pages needed, and on 2 of the first 3 of them the OCR of the same page must read 60%+ of the layer's words (PdfText.agree): a scan's hidden
     bad-OCR layer fails one of these. Then, if the OCR finds more boards on a sampled page than the layer decodes (diagrams are pictures):
       'text'   the layer's text and the diagrams decoded from its chess font (exact);   'hybrid'  the layer's text and the pictures cut from the page, each where the text puts it (the scanner reads them);
       'ocr'    everything read by OCR.   One choice for the whole run.
     pickMode(pages) is pure: pages = [{ sane, dg, agree?, pics? }]; { mode: 'check' } = the OCR sample (agree, pics) is still needed. */
  const TEXT_AGREE = 0.6;
  function pickMode(got) {
    const txt = got.filter(g => g.sane), no = why => ({ mode: 'ocr', why });
    if (got.length < 3) return no('no text layer');
    if (txt.length < 2 || got.some(g => !g.sane && !g.dg)) return no('the layer does not read like text');
    const fl = got.reduce((a, g) => a + (g.pm ? g.pm.letter : 0), 0), fu = got.reduce((a, g) => a + (g.pm ? g.pm.unk : 0), 0);
    if (fu >= 20 && fu > fl) return no("the layer's figurines are misread (no piece letters)");       // the pictures have to be read
    const s = txt.slice(0, 3); if (s.some(g => g.agree === undefined)) return { mode: 'check', why: '' };
    if (s.filter(g => g.agree >= TEXT_AGREE).length < 2) return no('the layer differs from the OCR of the same pages');
    return s.some(g => g.pics) ? { mode: 'hybrid', why: 'real text layer, diagrams are pictures' } : { mode: 'text', why: 'real text layer' };
  }
  async function textChoice(doc, from, to, worker, T, dpi) {
    const P = window.PdfText; if (!P || !P.sane) return { mode: 'ocr', use: false, why: 'no text reader', pages: [] };
    const span = to - from, pick = [0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95].map(f => from + Math.round(f * span)).filter((n, i, a) => a.indexOf(n) === i), got = [];
    for (const n of pick) {
      let s = ''; try { const tc = await (await doc.getPage(n)).getTextContent(); s = P.clean(tc.items.map(i => i.str + (i.hasEOL ? '\n' : '')).join(' ')); } catch (e) { }
      if (s.trim().length >= 200) got.push({ n, s, sane: P.sane(s), pm: P.pieceMarks ? P.pieceMarks(s) : null, dg: (await P.book(doc, null, { from: n, to: n })).diagrams });
    }
    let r = pickMode(got);
    if (r.mode === 'check') {
      for (const g of got.filter(g => g.sane).slice(0, 3)) {
        const o = await readPage(doc, g.n, worker, T, false, dpi); g.agree = P.agree(g.s, o.items.filter(s => s.k === 'p').map(s => s.text).join(' '));
        g.pics = o.items.filter(s => s.k === 'fig').length > g.dg;       // more boards than the chess font decodes: the diagrams are pictures
      }
      r = pickMode(got);
    }
    return { mode: r.mode, use: r.mode !== 'ocr', why: r.why, pages: got.map(g => ({ n: g.n, sane: g.sane, dg: g.dg, agree: g.agree, pics: g.pics })) };
  }
  async function readBoards(doc, n, dpi) {     // the diagram pictures of one page, no OCR: [{ x0, y0, x1, y1, blob }] in page pixels + .scale (pixels per PDF unit); the same finder and cut as readPage
    dpi = dpi || DPI; const page = await doc.getPage(n), S = pxPerPt(page, dpi), vp = page.getViewport({ scale: S }), cv = document.createElement('canvas'); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
    if (!(await drawScan(page, cv, vp, null))) await page.render({ canvasContext: cv.getContext('2d', { willReadFrequently: true }), viewport: vp, background: '#fff' }).promise;
    const W = cv.width, H = cv.height, PW = W > 1.2 * H ? W / 2 : W, turned = [], look = c => { let r = []; try { r = window.PdfScan.findBoards(window.DiagramScan.read(c)).filter(b => b.x1 - b.x0 >= 0.18 * PW && b.y1 - b.y0 >= 0.12 * H); } catch (e) { } return r; };
    let boards = look(cv); boards.forEach(q => q.src = cv);
    for (const a of boards.length ? [] : [SKEW_DEG, -SKEW_DEG]) {
      const r = document.createElement('canvas'); r.width = W; r.height = H; const rc = r.getContext('2d'); rc.fillStyle = '#fff'; rc.fillRect(0, 0, W, H); rc.translate(W / 2, H / 2); rc.rotate(a * Math.PI / 180); rc.drawImage(cv, -W / 2, -H / 2);
      const f = look(r); if (f.length) { f.forEach(q => q.src = r); boards = f; turned.push(r); break; } r.width = r.height = 0;
    }
    const out = [];
    for (const q of boards) {
      const c = document.createElement('canvas'), x = Math.max(0, q.x0 - 6), y = Math.max(0, q.y0 - 6), w = Math.min(W, q.x1 + 6) - x, h = Math.min(H, q.y1 + 6) - y, k = q.src === cv ? figScale(w) : 1; c.width = Math.round(w * k); c.height = Math.round(h * k);
      if (k > 1) { try { const vk = page.getViewport({ scale: S * k }), tk = [1, 0, 0, 1, -x * k, -y * k]; if (!(await drawScan(page, c, vk, tk))) await page.render({ canvasContext: c.getContext('2d'), viewport: vk, transform: tk, background: '#fff' }).promise; } catch (e) { c.getContext('2d').drawImage(q.src, x, y, w, h, 0, 0, c.width, c.height); } }
      else c.getContext('2d').drawImage(q.src, x, y, w, h, 0, 0, w, h);
      const blob = await new Promise(ok => c.toBlob(ok, 'image/png')); c.width = c.height = 0; out.push({ x0: q.x0, y0: q.y0, x1: q.x1, y1: q.y1, blob });
    }
    turned.forEach(r => { r.width = r.height = 0; }); page.cleanup(); cv.width = cv.height = 0; out.scale = S; return out;
  }
  async function convert(bytes, o) {
    o = o || {}; const nBytes = bytes.length;            // PDF.js takes over the buffer, so its length is read first
    const say = p => { try { o.onProgress && o.onProgress(p); } catch (e) { } }, stop = () => !!(o.cancelled && o.cancelled());
    say({ msg: 'Loading the reader…' });
    if (!window.PdfScan || !window.DiagramScan) throw new Error('The diagram finder is not loaded.');
    const lib = await pdfjs(); await loadScript(V + 'tesseract.min.js'); const T = await templates();
    const doc = await (window.PdfFix ? PdfFix.open(lib, { data: bytes, isOffscreenCanvasSupported: false }, o.again) : lib.getDocument({ data: bytes, isOffscreenCanvasSupported: false }).promise), total = doc.numPages, from = Math.max(1, Math.min(total, o.from || 1)), to = Math.max(from, Math.min(total, o.to || total)), pagesN = to - from + 1;   // o.again() reads the file once more: a damaged index is repaired in memory (pdf-fix.js)
    const lang = OCR_LANGS[o.ocrLang] ? o.ocrLang : 'eng';
    const cover = o.cover === false ? null : await coverOf(doc);          // page 1 whole, one small JPEG (freed at once); null when it cannot be drawn
    if (o.cache) await o.cache.meta({ total, title: o.title, bytes: nBytes, lang, t: Date.now() });
    const bm = await outline(doc), nW = Math.max(1, Math.min(o.workers || 3, (navigator.hardwareConcurrency || 4) - 1, pagesN));
    say({ msg: 'Starting the text reader…', done: 0, total: pagesN });
    const workers = []; let err = null;
    try {
      const mk = async () => { const w = await window.Tesseract.createWorker(OCR_LANGS[lang].load || lang, 1, { workerPath: abs(V + 'worker.min.js'), corePath: abs(V), langPath: abs(V + 'lang'), cacheMethod: 'none', gzip: true, logger: () => { } }, { lstm_choice_mode: '2' }); await w.setParameters({ tessedit_pageseg_mode: '3', lstm_choice_mode: '2' }); return w; };
      for (let i = 0; i < nW; i++) workers.push(await mk());   // lstm_choice_mode 2: every character comes with its other readings (wordAlts)
      if (o.text !== false && !stop()) {                       // a real text layer (a digital copy) is read as text: no OCR, exact diagrams from a chess font
        const ch = await textChoice(doc, from, to, workers[0], T, o.dpi); if (o.chooseOnly) return { choice: ch };            // benches: the choice alone
        if (ch.mode === 'text' || (ch.mode === 'hybrid' && o.hybrid)) {          // hybrid (layer text + picture diagrams) only when asked: on Lasker it linked worse than OCR
          const r = await window.PdfText.book(doc, (n, N) => say({ msg: 'Reading the text layer: page ' + n, done: n, total: N }), { from, to, pics: ch.mode === 'hybrid' ? n => readBoards(doc, n, o.dpi) : null });
          return addCover(Object.assign(r, { kind: ch.mode === 'text' ? 'text' : undefined, pages: pagesN, figs: r.diagrams, headings: (r.html.match(/<h[12]>/g) || []).length, blocks: (r.html.match(/<p>/g) || []).length, failed: [], learn: null, choice: ch }), cover);
        }
        if (o.onChoice) o.onChoice(ch);
      }
      const results = new Array(pagesN); let next = 0, done = 0, figs = 0;
      await Promise.all(workers.map(async (w, wi) => {
        for (; ;) {
          if (stop()) return; const i = next++; if (i >= pagesN) return;
          const hit = o.cache ? await o.cache.get(from + i) : null;
          if (hit && !hit.failed && hit.items) results[i] = hit;
          else {
            const rd = async () => { results[i] = await readPage(doc, from + i, w, T, /^(rus|ukr|bul|srp)$/.test(lang), o.dpi); if (o.cache) await o.cache.put(from + i, results[i]); };
            try { try { await rd(); } catch (e) { w.terminate().catch(() => { }); w = workers[wi] = await mk(); await rd(); } } catch (e) { results[i] = { n: from + i, items: [], heights: [], failed: String(e && e.message || e) }; } }   // a text reader that broke (out of memory after many pages) is replaced and the page tried once more
          done++; figs += results[i].items.filter(s => s.k === 'fig').length; say({ msg: 'Page ' + (from + i) + (hit && results[i] === hit ? ' restored' : ' read'), done, total: pagesN, figs, restored: hit && results[i] === hit }); await tick();
        }
      }));
      if (stop()) throw Object.assign(new Error('Stopped.'), { cancelled: true });
      say({ msg: 'Learning the piece pictures…' });
      let learn = null; if (!o.noLearn) { try { learn = learnFigs(results, T); } catch (e) { plainFigs(results); } }
      const out = addCover(assemble(results, bm, o), cover); out.learn = learn; if (learn) { try { console.log('[conv] ' + learnLine(learn)); } catch (e) { } } if (o.keepResults) out.results = results; return out;
    } finally { await Promise.all(workers.map(w => w.terminate().catch(() => { }))); try { doc.destroy(); } catch (e) { } }
  }

  /* ---------- OCR marks in move text ----------
     Tesseract garbles the marks around moves. Fixed here, only inside move-shaped tokens (never a real word); fx (offsets of unsure letters) moves with the text.
       castling 0-0 / O-0 / 0 - 0 / 00 -> O-O;  "Ne5t" "h4f" "e4†" (check) -> "+";  £ ¢ € before a rank digit -> f c e;  "1..Qe4" "1 . . . Qe4" "1…Qe4" -> "1...Qe4";
       ± ∓ ⩲ ⩱ and "+–" "−+" after a move -> +/- -/+ += =+ +- -+;  □ after a move is dropped;  look-alike rank characters ("Kel" "KbS" "Nbé") by BookNotation.symbols.
     Same rules read from the old conversions: BookCompile.norm (book-compile.js), which has to keep every offset. Returns { text, fx }. */
  const SQ_T = String.raw`(?:[KQRBN]?[a-h]?x?[a-h][1-8]|O-O(?:-O)?)`;
  function cleanMoves(text, fx, al) {
    text = String(text || ''); fx = (fx || []).slice(); al = (al || []).slice();
    const sub = (re, f) => {
      const cuts = []; text = text.replace(re, (...a) => { const m = a[0], r = f(...a); if (r === undefined || r === m) return m; if (r.length !== m.length) cuts.push({ at: a[a.length - 2], len: m.length, d: r.length - m.length }); return r; });
      if (cuts.length) { const sh = o => { let d = 0; for (const c of cuts) { if (c.at + c.len <= o) d += c.d; else if (c.at < o) return c.at + d; } return o + d; }; fx = fx.map(sh); al = al.map(a => ({ s: sh(a.s), vars: a.vars })); }
    };
    const moves = /\b[KQRBN]?[a-h]x?[a-h]?[1-8]\b/.test(text);                          // a score like "0-0" in a table is no castling
    if (moves) {
      sub(/(?<![\w-])([0O])\s?[-–—−]\s?([0O])(?:\s?[-–—−]\s?([0O]))?(?![\w-])/g, (m, a, b, c) => c ? 'O-O-O' : 'O-O');
      sub(/(?<![\w.,\/-])00(?![\w.,\/-])/g, () => 'O-O');
    }
    sub(/(?<![A-Za-z0-9])([KQRBN]?[a-h]?x?[a-h][1-8])[tf†](?=[\s.,;:!?)\]]|$)/g, (m, a) => a + '+');
    sub(/[£¢€](?=[1-8](?![0-9]))/g, c => c === '£' ? 'f' : c === '¢' ? 'c' : 'e');
    sub(new RegExp(String.raw`(?<![\w.])(\d{1,3})\s?(?:\.\s?\.\s?\.|…|\.{2,4})(\s?)(?=` + SQ_T + ')', 'g'), (m, n, sp) => n + '...' + sp);
    const AFTER = '(?<=' + SQ_T + String.raw`(?:[+#]|=[QRBN])?[!?]{0,2}\s?)`, EV = { '±': '+/-', '∓': '-/+', '⩲': '+=', '⩱': '=+' };
    sub(new RegExp(AFTER + '[±∓⩲⩱]', 'g'), m => EV[m]);
    sub(new RegExp(AFTER + String.raw`\+\s?[−–—‒]`, 'g'), () => '+-');
    sub(new RegExp(AFTER + String.raw`[−–—‒]\s?\+`, 'g'), () => '-+');
    sub(new RegExp('(?<=' + SQ_T + String.raw`(?:[+#]|=[QRBN])?[!?]{0,2})\s?[□▫◻]`, 'g'), () => '');
    const BN = window.BookNotation; if (BN && BN.symbols) text = BN.symbols(text, true);       // same length: fx stays right
    return al.length ? { text, fx, al } : { text, fx };
  }

  const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '');
  function assemble(results, bm, o) {
    const all = []; results.forEach(r => r && r.heights.forEach(h => all.push(h))); const M = median(all) || 1;
    const items = [], images = []; let fig = 0, nHead = 0;
    for (const r of results) {
      if (!r) continue; const here = bm.filter(b => b.page === r.n), ps = r.items.filter(s => s.k === 'p').slice(0, 3);
      for (const b of here) {                                                                       // a bookmark starts here: its title is the heading; the same words printed on the page are not repeated
        const nb = norm(b.title), dup = ps.find(p => { const np = norm(p.text); return np.length >= 3 && nb.length >= 3 && (np === nb || ((np.includes(nb) || nb.includes(np)) && p.text.length < 120)); });
        if (dup) dup.drop = true; items.push({ k: 'h', lvl: b.depth === 1 ? 2 : 3, text: b.title }); nHead++;
      }
      for (const s of r.items) {
        if (s.drop) continue;
        if (s.k === 'fig') { fig++; const name = 'Fig' + fig + '.png'; images.push({ name, blob: s.blob }); items.push({ k: 'fig', name }); continue; }
        const cl = cleanMoves(s.text, s.fx, s.al), t = cl.text, words = t.match(/\p{L}+/gu) || [], real = words.some(w => w.length >= 4) && (t.match(/[\p{L}\s]/gu) || []).length >= 0.8 * t.length && !/[,;]$/.test(t);      // letters, not scan noise
        const big = s.lh >= 1.4 * M && s.nl <= 2 && t.length <= 90 && real;
        if (big || (/^(chapter|part|section)\b/i.test(t) && t.length < 70) || (t.length < 55 && t === t.toUpperCase() && real)) { items.push({ k: 'h', lvl: 3, text: t }); nHead++; }
        else items.push({ k: 'p', text: t, fx: cl.fx, al: cl.al });
      }
    }
    const merged = [];                                                                               // glue paragraphs split by a column or page break
    for (const it of items) {
      const last = merged[merged.length - 1];
      if (it.k === 'p' && last && last.k === 'p' && !/[.?!:"”)]\s*$/.test(last.text) && /^[a-z(]/.test(it.text)) { if (it.fx) last.fx = (last.fx || []).concat(it.fx.map(o => o + last.text.length + 1)); if (it.al && it.al.length) last.al = (last.al || []).concat(it.al.map(a => ({ s: a.s + last.text.length + 1, vars: a.vars }))); last.text += ' ' + it.text; } else merged.push(Object.assign({}, it));
    }
    const title = (o && o.title) || 'Book', body = merged.map(it => it.k === 'fig' ? '<div class="figcenter"><img src="images/' + it.name + '" alt="Diagram"></div>' : it.k === 'h' ? '<h' + it.lvl + '>' + esc(it.text) + '</h' + it.lvl + '>' : '<p' + (it.fx && it.fx.length ? ' data-fx="' + it.fx.join(',') + '"' : '') + (it.al && it.al.length ? ' data-alts="' + it.al.map(a => a.s + ':' + a.vars.join('|')).join(',') + '"' : '') + '>' + esc(it.text) + '</p>');
    const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + esc(title) + '</title></head><body>\n<h1>' + esc(title) + '</h1>\n' + body.join('\n') + '\n</body></html>';
    return { html, images, pages: results.length, figs: fig, headings: nHead, blocks: merged.length, failed: results.filter(r => r && r.failed).map(r => r.n) };
  }

  /* ---------- saving ---------- */
  const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'book';
  async function saveToServer(res, title) {                           // the running server writes a NEW folder under books\ (never into an existing book)
    let r; try { r = await fetch('/api/books/convsave?start=1&name=' + encodeURIComponent(title) + (res.kind ? '&kind=' + res.kind : ''), { method: 'POST' }); } catch (e) { return null; }
    if (!r.ok) return null; const j = await r.json().catch(() => null); if (!j || !j.ok) return null; const id = j.id;
    for (const im of res.images) { const rr = await fetch('/api/books/convsave?id=' + encodeURIComponent(id) + '&file=' + encodeURIComponent('images/' + im.name), { method: 'POST', body: im.blob }); if (!rr.ok) throw new Error('The server could not save a picture.'); }
    if (res.positions) { const rr = await fetch('/api/books/convsave?id=' + encodeURIComponent(id) + '&file=positions.json', { method: 'POST', body: JSON.stringify(res.positions) }); if (!rr.ok) throw new Error('The server could not save the positions.'); }   // text-layer books bring their diagram positions (exact)
    const rr = await fetch('/api/books/convsave?id=' + encodeURIComponent(id) + '&file=index.html&done=1&title=' + encodeURIComponent(title), { method: 'POST', body: new Blob([res.html], { type: 'text/html' }) });
    if (!rr.ok) throw new Error('The server could not save the book.'); return id;
  }
  let dbP = null;
  const db = () => dbP || (dbP = new Promise((ok, no) => {
    const q = indexedDB.open('chessapp-books', 1);
    q.onupgradeneeded = () => { q.result.createObjectStore('books', { keyPath: 'id' }); q.result.createObjectStore('files'); };
    q.onsuccess = () => ok(q.result); q.onerror = () => { dbP = null; no(q.error); };
  }));
  const rq = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const tx = (names, mode) => db().then(d => d.transaction(names, mode));
  async function saveToDevice(res, title) {
    const id = 'device-' + slug(title) + '-' + Date.now().toString(36), t = await tx(['books', 'files'], 'readwrite'), fs = t.objectStore('files');
    res.images.forEach(im => fs.put(im.blob, id + '/' + im.name));
    t.objectStore('books').put({ id, title, html: res.html, figs: res.figs, pages: res.pages, created: Date.now() });
    await new Promise((ok, no) => { t.oncomplete = ok; t.onerror = () => no(t.error); t.onabort = () => no(t.error || new Error('The browser would not store it (is the disk full?)')); }); return id;
  }
  async function save(res, title) {
    title = (title || 'Book').trim() || 'Book'; let id = null, why = '';
    try { id = await saveToServer(res, title); } catch (e) { why = String(e.message || e); }
    if (id) return { where: 'folder', id };
    return { where: 'device', id: await saveToDevice(res, title), why };
  }

  /* ---------- device books on the Library shelf ---------- */
  const entry = r => ({ id: r.id, title: r.title, author: '', topic: 'My books', level: 'All levels', desc: 'Converted on this device', path: 'device/' + r.id + '/index.html', type: 'html', local: true });
  const coverUrl = new Map();                                       // device book id -> blob: address of its cover (made once, a small picture)
  async function list() {
    try {
      const t = await tx(['books', 'files'], 'readonly'), fl = t.objectStore('files'), out = [];
      for (const r of (await rq(t.objectStore('books').getAll())).filter(r => !r.removed)) {
        const e = entry(r); if (!coverUrl.has(r.id)) { let u = null; try { const bl = await rq(fl.get(r.id + '/cover.jpg')); if (bl) u = URL.createObjectURL(bl); } catch (x) { } coverUrl.set(r.id, u); }
        if (coverUrl.get(r.id)) e.cover = coverUrl.get(r.id); out.push(e);
      }
      return out;
    } catch (e) { return []; }
  }
  async function prepare(b) {                                       // a device book opens from blob links, so the reader treats it like any HTML book (data-bksrc keeps the picture's real name as its key)
    if (!b || !b.local || b.blobUrl) return b; const t = await tx(['books', 'files'], 'readonly'), rec = await rq(t.objectStore('books').get(b.id)); if (!rec) throw new Error('This book is no longer on this device.');
    const names = [...new Set([...rec.html.matchAll(/src="images\/([^"]+)"/g)].map(m => m[1]))], urls = {};
    await Promise.all(names.map(async f => { const blob = await rq(t.objectStore('files').get(b.id + '/' + f)); if (blob) urls[f] = URL.createObjectURL(blob); }));
    const html = rec.html.replace(/src="images\/([^"]+)"/g, (m, f) => urls[f] ? 'src="' + urls[f] + '" data-bksrc="images/' + f + '"' : m);
    b.blobUrl = URL.createObjectURL(new Blob([html], { type: 'text/html' })); return b;
  }
  async function patch(id, fn) { const t = await tx(['books'], 'readwrite'), s = t.objectStore('books'), r = await rq(s.get(id)); if (!r) return false; fn(r); s.put(r); await new Promise(ok => { t.oncomplete = ok; t.onerror = ok; }); return true; }

  /* ---------- the windows ---------- */
  const A_ = () => (typeof A !== 'undefined' && A) || {};
  /* ---------- the background job: one conversion at a time, held by the page (not by the window), so it goes on while you use the rest of the app ---------- */
  let job = null, wake = null;
  const bookUrl = b => '/books/' + b.path.split('/').map(encodeURIComponent).join('/');
  const left = j => { if (!j.total || !j.done) return ''; const s = Math.round((Date.now() - j.t0) / j.done * (j.total - j.done) / 1000); return ' · about ' + (s > 90 ? Math.round(s / 60) + ' min' : s + ' s') + ' left'; };
  async function keepAwake(on) { try { if (on) { if (!wake && navigator.wakeLock) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } else if (wake) { const w = wake; wake = null; await w.release(); } } catch (e) { wake = null; } }
  document.addEventListener('visibilitychange', () => { if (job && job.state === 'running' && !document.hidden) keepAwake(true); });     // the browser lets go of the screen lock when the tab is hidden
  window.addEventListener('beforeunload', e => { if (job && job.state === 'running') { e.preventDefault(); e.returnValue = ''; } });
  const doneText = j => (j.trNote ? j.trNote + ' ' : '') + 'Done: ' + j.res.pages + ' pages, ' + j.res.figs + ' diagrams, ' + j.res.headings + ' headings. ' + (j.saved.where === 'folder' ? 'Saved in your books folder.' : 'Saved on this device' + (j.saved.why ? ' (the books folder could not be used: ' + j.saved.why + ')' : ' (no Fianchetto program is running, so it is kept in this browser)') + '.') + (j.res.failed.length ? ' Pages that could not be read: ' + j.res.failed.join(', ') + '.' : '') + (j.res.learn && j.res.learn.mixWarn ? ' Check the piece letters: ' + warnText(j.res.learn.mixWarn) + '.' : '') + ' Next: open it, press Scan diagrams, then Make lessons.';
  const toast = t => { try { A_().toast && A_().toast(t); } catch (e) { } };

  function startJob(b, o, ctx) {
    if (job && job.state === 'running') return job;
    const j = job = { book: b, ctx, title: o.title, state: 'running', done: 0, total: 0, figs: 0, msg: 'Opening the book…', t0: Date.now(), cancel: false };
    paint();
    (async () => {
      try {
        keepAwake(true); rafShim(true);
        const r = await fetch(bookUrl(b)); if (!r.ok) throw new Error('Could not read the book (error ' + r.status + ').'); const bytes = new Uint8Array(await r.arrayBuffer()); j.t0 = Date.now();
        const cache = pageCache(b.id), old = await cache.meta(); if (o.fresh || (old && (old.bytes !== bytes.length || (old.lang || 'eng') !== (o.ocrLang || 'eng')))) await cache.clear();   // pages read in another language are read again j.cache = cache;
        const res = b.type === 'epub' ? await window.PdfText.epub(bytes, { title: o.title }) : await convert(bytes, { title: o.title, from: o.from, to: o.to, ocrLang: o.ocrLang, cache, again: async () => new Uint8Array(await (await fetch(bookUrl(b))).arrayBuffer()), cancelled: () => j.cancel, onProgress: p => { if (p.total) { j.total = p.total; j.done = p.done || 0; j.figs = p.figs || 0; } j.msg = p.msg || j.msg; paint(); } });
        if (o.tr && window.BookTranslate) {   /* translate to English before saving (moves kept, English letters) */
          j.msg = 'Getting the translator ready…'; j.total = 0; paint();
          const tr = await BookTranslate.translateHtml(res.html, { from: o.trFrom, mode: o.tr, polish: o.trAi, cancelled: () => j.cancel, onProgress: (d, n, m) => { j.msg = m; paint(); } });
          if (tr.skipped) j.trNote = 'Not translated: ' + tr.skipped + '.'; else { res.html = tr.html; j.trNote = 'Translated ' + tr.done + ' paragraphs from ' + (BookTranslate.LANGS[tr.lang] || tr.lang) + ' with ' + tr.engine + '.'; }
        }
        j.msg = 'Saving…'; paint(); j.saved = await save(res, o.title); await cache.clear(); j.res = res; j.state = 'done';
        /* one step (book-onestep.js): the scan and the linking follow by themselves; the book opens and reads its boards. Without that file, or when there is nothing to scan, the old message stays. */
        const more = window.BookOneStep && BookOneStep.afterSave(j, id => { try { return A_().chessbooks && A_().chessbooks.openById ? A_().chessbooks.openById(id) : false; } catch (e) { return false; } });
        if (more) { job = null; try { if (document.getElementById('pcv')) A_().closeDlg(); } catch (e) { } toast('Converted "' + o.title + '". Reading its boards is next.'); }
        else toast('Converted "' + o.title + '". Press "Show on shelf" at the bottom of the screen.');
      } catch (e) { if (e && e.cancelled) { j.state = 'cancelled'; toast('Conversion stopped.'); } else { j.state = 'error'; j.err = String(e && e.message || e); toast('The conversion did not work: ' + j.err); } }
      finally { keepAwake(false); rafShim(false); paint(); }
    })();
    return j;
  }
  const dismiss = () => { if (job && job.state !== 'running') { job = null; paint(); } };
  async function showShelf() { const j = job; A_().closeDlg && A_().closeDlg(); dismiss(); try { if (j && j.ctx && j.ctx.reload) await j.ctx.reload(); if (A_().showPage) A_().showPage('library'); } catch (e) { } }

  /* the small bar at the bottom of every screen while a conversion runs (and after, until you dismiss it) */
  function paint() {
    let el = document.getElementById('pcpill'); const j = job;
    if (!j || j.state === 'cancelled') { if (el) el.remove(); el = null; } else {
      if (!el) { el = document.createElement('div'); el.id = 'pcpill'; el.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:60;display:flex;gap:10px;align-items:center;max-width:94vw;padding:6px 8px 6px 14px;border:1px solid var(--acc,#7fa650);border-radius:999px;background:var(--panel,#262421);color:inherit;font-size:13px;box-shadow:0 4px 18px rgba(0,0,0,.45)'; document.body.appendChild(el); }
      const pct = j.total ? Math.round(100 * j.done / j.total) : 0, run = j.state === 'running';
      const txt = run ? 'Converting ' + esc(j.title) + ' · ' + (j.total ? j.done + ' of ' + j.total + ' pages' + left(j) : esc(j.msg)) : j.state === 'done' ? '✔ ' + esc(j.title) + ' is converted' : '⚠ Conversion did not work';
      el.innerHTML = '<span id="pcpt" style="cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="Show details">' + txt + '</span>' + (run ? '<span style="width:70px;height:6px;border-radius:3px;background:var(--line,#444);overflow:hidden;flex:none"><span style="display:block;height:100%;width:' + pct + '%;background:var(--acc,#7fa650)"></span></span><button class="ib" id="pcpc">Cancel</button>' : (j.state === 'done' ? '<button class="ib" id="pcps">Show on shelf</button>' : '') + '<button class="ib" id="pcpx" title="Dismiss">✕</button>');
      const $ = id => document.getElementById(id); $('pcpt').onclick = () => dialog(j.book, j.ctx); if ($('pcpc')) $('pcpc').onclick = () => { j.cancel = true; j.msg = 'Stopping…'; paint(); }; if ($('pcps')) $('pcps').onclick = showShelf; if ($('pcpx')) $('pcpx').onclick = dismiss;
    }
    const v = document.getElementById('pcv');                                                             // the window is open: keep it in step
    if (v) { if (!j || v.dataset.s !== j.state) { if (j) dialog(j.book, j.ctx); } else if (j.state === 'running') { const bar = document.getElementById('pcbar'), m = document.getElementById('pcmsg'); if (bar && j.total) bar.style.width = Math.round(100 * j.done / j.total) + '%'; if (m) m.textContent = j.total ? j.done + ' of ' + j.total + ' pages · ' + j.figs + ' diagrams' + left(j) : j.msg; } }
  }

  function dialog(b, ctx) {
    const $ = id => document.getElementById(id), j = job, close = () => A_().closeDlg && A_().closeDlg();
    const bar = '<div style="height:8px;background:var(--line);border-radius:4px;margin-top:12px;overflow:hidden"><div id="pcbar" style="height:100%;width:' + (j && j.total ? Math.round(100 * j.done / j.total) : 0) + '%;background:var(--acc)"></div></div>';
    if (j && j.state === 'running') {
      A_().dlg('<div id="pcv" data-s="running"><h3 style="margin-top:0">Converting ' + esc(j.title) + '</h3><div class="small mute">It keeps going if you close this window or use other parts of the app. A bar at the bottom of the screen shows how far it is. Keep this tab open: closing it stops the conversion.</div>' + bar + '<div class="small mute" id="pcmsg" style="margin-top:8px">' + esc(j.total ? j.done + ' of ' + j.total + ' pages · ' + j.figs + ' diagrams' + left(j) : j.msg) + '</div><div class="row" style="gap:8px;margin-top:12px"><button class="ib dang" id="pcc">Cancel conversion</button><span style="flex:1"></span><button class="pri" id="pcx">Hide this window</button></div></div>');
      $('pcx').onclick = close; $('pcc').onclick = () => { j.cancel = true; j.msg = 'Stopping…'; paint(); close(); }; return;
    }
    if (j && (j.state === 'done' || j.state === 'error')) {
      A_().dlg('<div id="pcv" data-s="' + j.state + '"><h3 style="margin-top:0">' + (j.state === 'done' ? 'Converted ' + esc(j.title) : 'The conversion did not work') + '</h3><div class="small" id="pcmsg">' + esc(j.state === 'done' ? doneText(j) : j.err) + '</div><div class="row" style="gap:8px;margin-top:12px"><button class="ib" id="pcx">Close</button><span style="flex:1"></span>' + (j.state === 'done' ? '<button class="pri" id="pcs">Show on shelf</button>' : '<button class="pri" id="pcr">Try again</button>') + '</div></div>');
      $('pcx').onclick = close; if ($('pcs')) $('pcs').onclick = showShelf; if ($('pcr')) $('pcr').onclick = () => { job = null; paint(); dialog(b, ctx); }; return;
    }
    A_().dlg('<div id="pcv" data-s="form"><h3 style="margin-top:0">Convert to HTML</h3><div class="small mute" style="margin-bottom:8px">Reads the PDF or EPUB <b>' + esc(b.title) + '</b>: the page pictures of a scan with built-in text reading (OCR), the text of a digital copy as it is; cuts out the diagrams, and makes a book you can open like any HTML book. It runs on this device, with no internet and no AI. A long book takes many minutes. It runs in the background: you can close this window and keep using the app, but keep this tab open. Have this book as EPUB or HTML too? Open that instead: it needs no converting and reads better.</div>' +
      '<label class="small">Name of the new book<input id="pcn" type="text" value="' + esc(b.title) + '" style="width:100%;margin-top:4px"></label>' +
      '<div class="row small" style="gap:8px;margin-top:8px;align-items:center">Book\'s language <select id="pcl" title="The language of the book\'s text, so letters like ä, é, ß are read right">' + Object.entries(OCR_LANGS).map(([k, v]) => '<option value="' + k + '">' + v.name + '</option>').join('') + '</select></div>' +
      '<div class="row small" style="gap:8px;margin-top:8px;align-items:center">Pages <input id="pcf" type="number" min="1" placeholder="first" style="width:80px"> to <input id="pct" type="number" min="1" placeholder="last" style="width:80px"><span class="mute">(empty = all)</span></div>' +
      (window.BookTranslate ? '<div class="row small" style="gap:8px;margin-top:8px;align-items:center;flex-wrap:wrap">Translate to English <select id="pctr"><option value="">No</option><option value="both">Yes, under each paragraph</option><option value="only">Yes, English only</option></select> from <select id="pctl"><option value="">Auto</option>' + Object.entries(BookTranslate.LANGS).map(([k, v]) => '<option value="' + k + '">' + esc(v) + '</option>').join('') + '</select>' + (BookTranslate.aiOn && BookTranslate.aiOn() ? '<label><input type="checkbox" id="pcai"> AI polish (slow)</label>' : '') + '</div><div class="small mute" style="margin-top:2px">Moves stay as moves (in English letters). Uses the browser translator or an offline language pack.</div>' : '') +
      '<div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap"><button class="pri" id="pcgo">Start</button><span style="flex:1"></span><button class="ib" id="pcx">Close</button></div><div class="small mute" id="pcmsg" style="margin-top:8px">Ready.</div></div>');
    $('pcx').onclick = close;
    const begin = fresh => { const title = ($('pcn').value || b.title).trim() || b.title; const ocrLang = $('pcl').value, trFrom = ($('pctl') && $('pctl').value) || (ocrLang !== 'eng' ? OCR_LANGS[ocrLang].tr : '');
      startJob(b, { title, from: +$('pcf').value || 0, to: +$('pct').value || 0, fresh, ocrLang, tr: $('pctr') ? $('pctr').value : '', trFrom, trAi: !!($('pcai') && $('pcai').checked) }, ctx); dialog(b, ctx); };
    $('pcgo').onclick = () => begin(false);
    if ($('pctl')) $('pctl').onchange = () => { const k = Object.keys(OCR_LANGS).find(x => OCR_LANGS[x].tr === $('pctl').value); if (k) $('pcl').value = k; };   // translating from German = the book is German
    if ($('pctr')) $('pctr').onchange = () => { if ($('pctr').value && $('pcl').value === 'eng' && !$('pctl').value) $('pcmsg').textContent = 'Tip: set "Book\'s language" to the book\'s language, so its text is read right.'; };
    const pc = pageCache(b.id);                                                                   // an earlier run that was stopped or lost? offer to go on from there
    pc.meta().then(async m => {
      const n = m ? await pc.count() : 0, v = $('pcv'); if (!n || !v || v.dataset.s !== 'form') return;
      $('pcgo').textContent = 'Resume (' + n + ' of ' + (m.total || '?') + ' pages done)';
      const so = document.createElement('button'); so.className = 'ib'; so.id = 'pcso'; so.textContent = 'Start over'; so.title = 'Forget the saved pages and read everything again'; so.onclick = () => begin(true); $('pcgo').after(so);
      $('pcmsg').textContent = 'An earlier run of this book did not finish. Its finished pages are kept in this browser, so Resume only reads the rest.';
    });
  }
  /* books.js calls this when the Manage window opens: a Convert button for PDFs, and rename / remove that work for books kept on this device */
  function manage(b, ctx) {
    const save1 = document.getElementById('bkns'), row = save1 && save1.parentNode, msg = t => { const e = document.getElementById('bkmsg'); if (e) e.textContent = t; }; if (!row) return;
    if (b.local) {
      save1.onclick = async () => { const t = (document.getElementById('bkn').value || '').replace(/\s+/g, ' ').trim().slice(0, 140); if (!t) return msg('Type a name first.'); await patch(b.id, r => { r.title = t; }); A_().closeDlg(); if (ctx.reload) await ctx.reload(); if (A_().toast) A_().toast('Renamed'); };
      const rm = document.getElementById('bkrm'); rm.textContent = 'Remove from shelf'; rm.onclick = async () => { if (rm.dataset.sure !== '1') { rm.dataset.sure = '1'; rm.textContent = 'Click again to remove'; return; } await patch(b.id, r => { r.removed = true; }); A_().closeDlg(); if (ctx.reload) await ctx.reload(); if (A_().toast) A_().toast('Removed from the shelf. The data stays in this browser.'); };
      const f = document.querySelector('#dlg .small.mute'); if (f && /^File:/.test(f.textContent)) f.textContent = 'Kept on this device (in this browser).'; msg('Removing hides the book; its data stays in this browser.');
    }
    try { coverButton(b, ctx, row); } catch (e) { }
    if ((b.type === 'pdf' || b.type === 'epub') && !b.local) {
      const btn = document.createElement('button'); btn.className = 'ib'; btn.textContent = 'Convert to HTML'; btn.title = 'Read this PDF or EPUB (scans with OCR, digital text as it is) and make an HTML book'; btn.onclick = () => dialog(b, ctx); row.insertBefore(btn, row.firstChild.nextSibling || null);
    }
  }
  function coverButton(b, ctx, row) {      // a converted copy with no cover and its PDF on the shelf: page 1 of the PDF becomes the copy's images/cover.jpg (adds one file, changes nothing else)
    const its = (ctx && ctx.items) || [b], pdf = its.find(c => c.type === 'pdf' && !c.local), dir = its.find(c => !c.local && c.type === 'html' && c.path.includes('/') && !c.cover);
    if (!pdf || !dir) return;
    const btn = document.createElement('button'); btn.className = 'ib'; btn.textContent = 'Make a cover picture'; btn.title = 'Draw page 1 of the PDF as the cover of this book on the shelf (adds one picture file; the book is not changed)';
    btn.onclick = async () => {
      const msg = t => { const e = document.getElementById('bkmsg'); if (e) e.textContent = t; }; btn.disabled = true; msg('Drawing page 1…');
      try {
        const r = await fetch(bookUrl(pdf)); if (!r.ok) throw new Error('Could not read the PDF.');
        const blob = await coverFromPdf(new Uint8Array(await r.arrayBuffer())); if (!blob) throw new Error('Page 1 could not be drawn.');
        const w = await fetch('/api/books/cover?id=' + encodeURIComponent(dir.path.split('/')[0]), { method: 'POST', body: blob }), j = await w.json().catch(() => ({}));
        if (!w.ok || !j.ok) throw new Error(j.error || (w.status === 404 || w.status === 405 ? 'The running Fianchetto program is the old version. Close its window, start START-Fianchetto.bat again, then refresh.' : 'The server could not save it.'));
        msg(j.had ? 'This book already has a cover.' : 'Cover saved.'); if (A_().toast) A_().toast(j.had ? 'Already had a cover' : 'Cover saved'); if (ctx.reload) { A_().closeDlg(); await ctx.reload(); }
      } catch (e) { msg(String(e && e.message || e)); btn.disabled = false; }
    };
    row.insertBefore(btn, row.firstChild.nextSibling || null);
  }
  window.PdfConvert = { _drawScan: drawScan, _learn: { clusterShapes, splitMixed, letterMix, learnLine, nameGroups, learnFigs, plainFigs, stepClass, groupRuns, LETTERS }, convert, save, list, prepare, manage, dialog, job: () => job, _assemble: assemble, _clean: cleanMoves, _cache: pageCache, _parts: textParts, _pickMode: pickMode, _gutter: gutter, _splitCols: splitCols, _numStrip: numStrip, _figScale: figScale, _isTitlePage: isTitlePage, _addCover: addCover, _coverHtml: COVER_HTML, coverFromPdf };
})();
