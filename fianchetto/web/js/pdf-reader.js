// PDF books in the Library: the pages shown big and readable (fit to width, zoom in/out), with the board panel beside them.
// Uses PDF.js (Mozilla, Apache 2.0 licence) from web/vendor/pdfjs, loaded only when a PDF is opened. Works offline.
// Only the pages near the screen are drawn; pages far away are let go, so a 300-page scan stays light.
//   PdfReader.open(host, panel, book, saved, remember)   saved = { page, zoom }; remember({ page, zoom }) is called as you read
//   PdfReader.pageCanvas(n)                              the drawn canvas of page n (1-based) or null (for the diagram scanner)
//   Scan page (button): finds the diagrams on the page and reads them with PdfScan; "Set up" on a result saves it as a true position so the next scan reads better.
//   PdfReader.truths()                                   positions the person set for a pinned diagram: [{ id, n, x, y, w, h, fen }] (page n, box as fractions of the page). True by definition.
//   PdfReader.truthFigs()                                -> { figs: [{ src, el }], known: { src: fen } }: those diagrams as pictures, ready for the scanner (BookScan env.figs / env.known)
(() => {
  const LIB = '/web/vendor/pdfjs/pdf.min.js', WORKER = '/web/vendor/pdfjs/pdf.worker.min.js';
  let libP = null, cur = null;
  const loadLib = () => libP || (libP = new Promise((ok, no) => {
    if (window.pdfjsLib) return ok(window.pdfjsLib);
    const s = document.createElement('script'); s.src = LIB; s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = WORKER; ok(window.pdfjsLib); }; s.onerror = () => { libP = null; no(new Error('PDF.js did not load')); };
    document.head.appendChild(s);
  }));
  /* only the byte ranges the pages you look at need; a PDF with a damaged index is read whole once and repaired in memory (pdf-fix.js) */
  const openDoc = (lib, url) => { const src = { url, disableAutoFetch: true, disableStream: true }; return window.PdfFix ? PdfFix.open(lib, src, async () => new Uint8Array(await (await fetch(url)).arrayBuffer())) : lib.getDocument(src).promise; };

  /* Nov 18: nothing may leave "Opening the book..." standing for good. An error after the file opened is said in the bar, a slow open says it is still at it, and a server that has stopped is named as the cause. */
  async function open(host, panel, book, saved, remember) {
    try { return await open1(host, panel, book, saved, remember); }
    catch (e) { try { console.warn('pdf reader', e); } catch (e2) { } const l = host.querySelector('.pdr-pg'); if (l) l.textContent = 'This PDF could not be shown here (' + String((e && e.message) || e).slice(0, 90) + '). Use "Open in new tab" instead.'; }
  }
  async function open1(host, panel, book, saved, remember) {
    if (cur) cur.close(); saved = saved || {};
    host.innerHTML = '<div class="row pdr-bar" style="gap:6px;padding:6px 10px;border-bottom:1px solid var(--line);flex:none;align-items:center;flex-wrap:wrap">' +
      '<button class="ib" data-z="-" title="Smaller">&minus;</button><button class="ib" data-z="fit" title="Fit the page width">Fit</button><button class="ib" data-z="+" title="Bigger">+</button><button class="ib" data-z="pin" title="Drag a box round a diagram to keep it above the board">Pin diagram</button><button class="ib" data-z="scan" title="Find the diagrams on this page and read them">Scan page</button><button class="ib" data-z="text" title="This PDF has real text: read it as a page of text, so its chess moves can be clicked" style="display:none">Read as text</button><button class="ib" data-z="mark" title="Bookmark this page">&#128278;</button><select class="pdr-mk" title="Jump to a bookmark in this book" style="display:none;max-width:180px"></select>' +
      '<span class="small mute pdr-pg" style="margin-left:8px"></span></div><div class="pdr-pages" style="flex:1;overflow:auto;background:#777;padding:12px 0"></div>';
    host.style.display = 'flex'; host.style.flexDirection = 'column';
    const scroller = host.querySelector('.pdr-pages'), pgLabel = host.querySelector('.pdr-pg');
    pgLabel.textContent = 'Opening the book...';
    let lib, doc; const slow = setTimeout(() => { if (pgLabel.textContent === 'Opening the book...') pgLabel.textContent = 'Still opening the book... (a big PDF, or Fianchetto is busy)'; }, 8000);
    try { lib = await loadLib(); doc = await openDoc(lib, '/books/' + book.path.split('/').map(encodeURIComponent).join('/')); }
    catch (e) { clearTimeout(slow); let gone = false; try { const W = window.ServerWatch; gone = !!W && !(await W.check()) && W.state().seen; } catch (e2) { }
      pgLabel.textContent = gone ? 'Fianchetto has stopped, so this book cannot be opened. Start it again (START-Fianchetto.bat), then open the book again.' : 'This PDF could not be opened here. Use "Open in new tab" instead.'; return; }
    clearTimeout(slow);
    const N = doc.numPages, first = await doc.getPage(1), vp1 = first.getViewport({ scale: 1 }), ratio = vp1.height / vp1.width;
    /* readable: as wide as the space allows, but not wider than a comfortable reading width; zoom multiplies that */
    let zoom = +saved.zoom || 1;
    let pins = (Array.isArray(saved.pins) ? saved.pins : []).filter(p => p && p.id && p.n >= 1 && p.n <= N && p.w > 0 && p.h > 0).slice(-12), pinAct = pins.length - 1;
    let truths = (Array.isArray(saved.truths) ? saved.truths : []).filter(t => t && t.id && t.fen && t.n >= 1 && t.n <= N && t.w > 0 && t.h > 0).slice(-500);   // true positions of boxed diagrams (kept even when the pin is removed)
    const truthOf = id => truths.find(t => t.id === id);   // pinned diagrams: page + box as fractions of the page
    const baseW = () => Math.min(scroller.clientWidth - 24, 980);
    const pages = [];
    for (let n = 1; n <= N; n++) { const d = document.createElement('div'); d.className = 'pdr-page'; d.dataset.n = n; d.style.cssText = 'margin:0 auto 12px;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.4);position:relative'; scroller.appendChild(d); pages.push({ n, el: d, canvas: null, task: null }); }
    const size = () => { const w = Math.round(baseW() * zoom); pages.forEach(p => { p.el.style.width = w + 'px'; p.el.style.height = Math.round(w * ratio) + 'px'; }); };
    const drop = p => { if (p.task) { try { p.task.cancel(); } catch (e) { } p.task = null; } if (p.canvas) { p.canvas.width = p.canvas.height = 0; p.canvas.remove(); p.canvas = null; } p.drawnW = 0; };
    const draw = async p => {
      const w = parseFloat(p.el.style.width); if (p.canvas && p.drawnW === w) return; drop(p);
      const page = await doc.getPage(p.n), dpr = Math.min(2, window.devicePixelRatio || 1), vp = page.getViewport({ scale: w * dpr / page.getViewport({ scale: 1 }).width });
      const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height); c.style.cssText = 'width:100%;height:100%;display:block';
      p.task = page.render({ canvasContext: c.getContext('2d'), viewport: vp });
      try { await p.task.promise; } catch (e) { return; } p.task = null; p.el.appendChild(c); p.canvas = c; p.drawnW = w;
    };
    /* draw what is on screen (and one screen around it); let go of pages far away */
    let near = new Set(), pageNow = 1;
    const io = new IntersectionObserver(es => { es.forEach(e => { const p = pages[+e.target.dataset.n - 1]; if (e.isIntersecting) { near.add(p); draw(p); } else { near.delete(p); drop(p); } }); }, { root: scroller, rootMargin: '100% 0px' });
    pages.forEach(p => io.observe(p.el));
    let t = null;
    const onScroll = () => {
      const mid = scroller.scrollTop + scroller.clientHeight / 3; let n = 1; for (const p of pages) { if (p.el.offsetTop <= mid) n = p.n; else break; }
      pageNow = n; pgLabel.textContent = 'Page ' + n + ' of ' + N;
      clearTimeout(t); t = setTimeout(() => { try { remember && remember({ page: pageNow, zoom, pins, truths }); } catch (e) { } saveRead(); }, 400);
    };
    scroller.addEventListener('scroll', onScroll);
    const goTo = n => { const p = pages[Math.max(1, Math.min(N, n)) - 1]; scroller.scrollTop = p.el.offsetTop - 12; };
    const rezoom = z => { const n = pageNow; zoom = Math.max(0.5, Math.min(3, z)); size(); near.forEach(draw); goTo(n); onScroll(); };
    host.querySelector('.pdr-bar').onclick = e => { const b = e.target.closest('[data-z]'); if (!b) return; const z = b.dataset.z; if (z === 'pin') { setPinMode(!pinOn); return; } if (z === 'scan') { scanPage(); return; } if (z === 'text') { readAsText(); return; } if (z === 'mark') { if (BM) markMenu(); return; } rezoom(z === 'fit' ? 1 : z === '+' ? zoom * 1.2 : zoom / 1.2); };
    const ro = new ResizeObserver(() => { const n = pageNow; size(); near.forEach(draw); goTo(n); }); ro.observe(scroller);
    /* reading progress for the Library (store bookread:<id>: pct = furthest page, pages = page count; page bookmarks sit at page / pages) and page bookmarks (BookMarks, { page, kind }) */
    const S = window.ChessApp && ChessApp.store, RK = 'bookread:' + book.id, BM = window.BookMarks;
    const saveRead = () => { try { if (!S) return; const r = S.get(RK, null) || {}, p = Math.round(100 * pageNow / N); if (r.pages !== N || p > (r.pct || 0)) S.set(RK, Object.assign(r, { pages: N, pct: Math.max(p, r.pct || 0) })); } catch (e) { } };
    const mkSel = host.querySelector('.pdr-mk'), drawMarks = () => { if (!BM) { host.querySelector('[data-z="mark"]').style.display = 'none'; return; } const L = BM.list(book.id).map((m, i) => ({ m, i })).filter(x => x.m.page);
      mkSel.style.display = L.length ? '' : 'none'; mkSel.innerHTML = '<option value="">Bookmarks (' + L.length + ')</option>' + L.sort((a, b) => a.m.page - b.m.page).map(x => '<option value="' + x.m.page + '">p. ' + x.m.page + ' · ' + String(BM.kind(x.m.kind).label).replace(/[<&]/g, ' ') + (x.m.note ? ': ' + String(x.m.note).slice(0, 30).replace(/[<&]/g, ' ') : '') + '</option>').join(''); };
    mkSel.onchange = () => { if (mkSel.value) goTo(+mkSel.value); mkSel.value = ''; };
    const markMenu = () => { const old = host.querySelector('.pdr-mkk'); if (old) { old.remove(); return; } const d = document.createElement('div'); d.className = 'row pdr-mkk'; d.style.cssText = 'gap:6px;padding:4px 10px;border-bottom:1px solid var(--line);flex:none;flex-wrap:wrap;align-items:center';
      d.innerHTML = '<span class="small">Bookmark page ' + pageNow + ' as:</span>' + BM.KINDS.map(k => '<button class="ib" data-mk="' + k.id + '"><span style="color:' + k.color + '">&#9679;</span> ' + k.label + '</button>').join('') + '<button class="ib" data-mk="">Cancel</button>';
      d.onclick = e => { const b = e.target.closest('[data-mk]'); if (!b) return; const k = b.dataset.mk; d.remove(); if (!k) return; const n = pageNow;
        if (!BM.list(book.id).some(m => m.page === n && m.kind === k)) BM.add(book.id, { page: n, kind: k, label: 'Page ' + n, title: book.title }); drawMarks(); if (typeof A !== 'undefined' && A.toast) A.toast('Bookmarked page ' + n); };
      host.querySelector('.pdr-bar').after(d); };
    drawMarks();
    size(); goTo(+saved.page || 1); onScroll();
    { const tk = BM && BM.take && BM.take(book.id); if (tk && tk.page) setTimeout(() => goTo(tk.page), 0); }   // a page bookmark you came from (Library, Training plan)

    /* ---- real-text PDFs: read the text layer as one page of text, so the book reader can make the moves clickable (PdfText) ---- */
    let secs = null;
    const sections = async () => {   // [{ t, from, to }]: top-level contents entries (or the level below when there are only one or two), else 30-page parts
      if (secs) return secs; let L = [];
      try { const ol = (await doc.getOutline()) || [], lv = ol.length > 2 ? ol : [].concat(...ol.map(o => o.items || [])).length > 2 ? [].concat(...ol.map(o => o.items || [])) : ol;
        for (const o of lv) { try { const d = typeof o.dest === 'string' ? await doc.getDestination(o.dest) : o.dest; if (d && d[0]) L.push({ t: String(o.title || '').trim() || 'Section', from: (await doc.getPageIndex(d[0])) + 1 }); } catch (e) { } } } catch (e) { }
      L = L.sort((a, b) => a.from - b.from).filter((s, i, a) => !i || s.from > a[i - 1].from);
      if (L.length < 2) { L = []; for (let p = 1; p <= N; p += 30) L.push({ t: 'Pages ' + p + '-' + Math.min(N, p + 29), from: p }); }
      else if (L[0].from > 1) L.unshift({ t: 'Start', from: 1 });
      L.forEach((s, i) => { s.to = i + 1 < L.length ? Math.max(s.from, L[i + 1].from - 1) : N; }); return (secs = L);
    };
    const readAsText = async sec => {
      if (!window.PdfText) return; const prevLabel = pgLabel.textContent;
      try {
        const SC = await sections(); if (sec == null) sec = SC.length > 1 ? Math.max(0, SC.findIndex(s => s.from <= pageNow && pageNow <= s.to)) : 'all';
        const part = sec === 'all' ? null : SC[sec], bk = part ? Object.assign({}, book, { id: book.id + '~s' + sec }) : book;   // a section is its own little book for the reader (marks, linking); its marks open the PDF again (BookMarks '~s')
        const r = PdfText.book ? await PdfText.book(doc, (n, T) => { pgLabel.textContent = 'Reading the text: page ' + n + ' of ' + T; }, part) : { show: await PdfText.html(doc), diagrams: 0 }, h = r.show;
        /* diagrams set in a chess font came out as exact positions: the reader gets them right away (local store), and the whole book is saved to the Library when the server is running */
        if (r.diagrams) { try { const S = window.ChessApp && ChessApp.store, k = 'bookpos:' + bk.id, o = (S && S.get(k, {})) || {}; if (S) S.set(k, Object.assign(o, r.positions)); } catch (e) { } }
        if (part) try { const k = 'bookread:' + bk.id, o = (S && S.get(k, null)) || {}; if (S) S.set(k, Object.assign(o, { from: part.from, to: part.to, of: N })); } catch (e) { }   // where this section's marks sit on the PDF's bar
        scroller.style.display = 'none'; host.querySelectorAll('[data-z]').forEach(b => { b.style.display = b.dataset.z === 'text' ? '' : 'none'; }); mkSel.style.display = 'none'; const mk0 = host.querySelector('.pdr-mkk'); if (mk0) mk0.remove();
        const old = host.querySelector('.pdr-txt'); if (old) old.remove();
        const ifr = document.createElement('iframe'); ifr.className = 'pdr-txt'; ifr.style.cssText = 'flex:1;border:0;width:100%;background:#fff'; host.appendChild(ifr);
        const tb = host.querySelector('[data-z="text"]'); tb.textContent = 'Back to the pages'; pgLabel.textContent = (part ? 'Pages ' + part.from + '-' + part.to : 'The text of this PDF') + (r.diagrams ? ' · ' + r.diagrams + ' diagrams read exactly from the chess font' : '');
        tb.onclick = e => { e.stopPropagation(); open(host, panel, book, { page: part ? part.from : pageNow, zoom, pins, truths }, remember); };       // back to the pages: open the reader again where it was
        let sb = host.querySelector('.pdr-secs'); if (!sb && SC.length > 1) { sb = document.createElement('span'); sb.className = 'pdr-secs row'; sb.style.cssText = 'gap:4px;align-items:center'; tb.after(sb); }
        if (sb) { sb.innerHTML = '<button class="ib" data-sx="-1" title="Previous section"' + (part && sec > 0 ? '' : ' disabled') + '>&#9664;</button><select title="Read one section at a time, or the whole book" style="max-width:220px">' + SC.map((s, i) => '<option value="' + i + '"' + (i === sec ? ' selected' : '') + '>' + String(s.t).replace(/[<&]/g, ' ').slice(0, 60) + ' (p. ' + s.from + ')</option>').join('') + '<option value="all"' + (part ? '' : ' selected') + '>Whole book (slower, saves it to the Library)</option></select><button class="ib" data-sx="1" title="Next section"' + (part && sec < SC.length - 1 ? '' : ' disabled') + '>&#9654;</button>';
          sb.querySelector('select').onchange = e => readAsText(e.target.value === 'all' ? 'all' : +e.target.value); sb.onclick = e => { const x = e.target.closest('[data-sx]'); if (x && !x.disabled) { e.stopPropagation(); readAsText(sec + +x.dataset.sx); } }; }
        const nextBtn = part && sec < SC.length - 1 ? '<p style="text-align:center;margin:2em 0"><button id="pdrnext" style="font:600 15px system-ui;padding:8px 16px;cursor:pointer">Next section: ' + String(SC[sec + 1].t).replace(/[<&]/g, ' ').slice(0, 60) + ' &#9654;</button></p>' : '';
        ifr.onload = () => { try { if (panel && window.BookReader) BookReader.attach(ifr, panel, bk); } catch (e) { console.warn('book reader', e); } try { const nb = ifr.contentDocument.getElementById('pdrnext'); if (nb) nb.onclick = () => readAsText(sec + 1); } catch (e) { } };
        ifr.srcdoc = nextBtn ? h.replace('</body>', nextBtn + '</body>') : h;
        if (!part && r.diagrams && window.PdfConvert && PdfConvert.save && !/-text$/.test(book.id || '')) PdfConvert.save({ html: r.html, images: r.images, positions: r.positions, kind: 'text' }, book.title || 'Book').then(s => { if (s && s.where === 'folder' && typeof A !== 'undefined' && A.toast) A.toast('Saved in the Library as "' + (book.title || 'Book') + ' (text)" with ' + r.diagrams + ' exact diagrams. Press ↻ Rescan to see it.'); }).catch(() => { });
      } catch (e) { pgLabel.textContent = prevLabel; if (typeof A !== 'undefined' && A.toast) A.toast('Could not read the text of this PDF.'); }
    };
    if (window.PdfText) PdfText.hasText(doc).then(ok => { const tb = host.querySelector('[data-z="text"]'); if (ok && tb && tb.isConnected) tb.style.display = '';
      const pd = ok && BM && BM.pending, m = pd && /~s(\d+)$/.exec(pd.bookId || ''); if (m && pd.bookId === book.id + '~s' + m[1]) readAsText(+m[1]); }).catch(() => { });   // a mark made in a text section: open that section (the reader then takes the mark)
    /* ---- pinned diagrams: drag a box on a page, the crop sits above the board in the panel ---- */
    let board = null, flipped = false, curFen = Chess_START(), folded = false, pinTok = 0, pinOn = false, showPin = () => { }, scanPage = () => { };
    function Chess_START() { return (window.Chess && Chess.START) || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'; }
    const save = () => { try { remember && remember({ page: pageNow, zoom, pins, truths }); } catch (e) { } };
    const cropCache = new Map();
    const cropOf = async pin => {                 // draws just the boxed part of the page, sharp (about 900 px wide)
      if (cropCache.has(pin.id)) return cropCache.get(pin.id);
      const page = await doc.getPage(pin.n), v1 = page.getViewport({ scale: 1 }), scale = Math.max(1.5, Math.min(6, 900 / Math.max(1, pin.w * v1.width))), vp = page.getViewport({ scale });
      const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(pin.w * vp.width)); c.height = Math.max(1, Math.round(pin.h * vp.height));
      await page.render({ canvasContext: c.getContext('2d'), viewport: vp, transform: [1, 0, 0, 1, -Math.round(pin.x * vp.width), -Math.round(pin.y * vp.height)], background: '#fff' }).promise;
      const url = c.toDataURL('image/png'); c.width = c.height = 0; cropCache.set(pin.id, url); return url;
    };
    const renderFull = async n => {                 // a whole page drawn about 1700 px wide, for the scanner
      const page = await doc.getPage(n), v1 = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: Math.max(1.5, Math.min(4, 1700 / v1.width)) }), c = document.createElement('canvas');
      c.width = Math.round(vp.width); c.height = Math.round(vp.height); await page.render({ canvasContext: c.getContext('2d'), viewport: vp, background: '#fff' }).promise; return c;
    };
    const setTruth = t => { truths = truths.filter(x => x.id !== t.id); truths.push(t); truths = truths.slice(-500); save(); showPin(); };
    const zoomImg = src => { const o = document.createElement('div'); o.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.85);display:flex;align-items:center;justify-content:center;cursor:zoom-out;padding:16px'; const i = new Image(); i.src = src; i.style.cssText = 'max-width:100%;max-height:100%;background:#fff;object-fit:contain'; o.appendChild(i); o.onclick = () => { o.remove(); numZoomImages = (numZoomImages || 1) - 1; if (numZoomImages <= 0) document.removeEventListener('keydown', keyH); }; document.body.appendChild(o); let numZoomImages = (numZoomImages || 1) + 1; };
    const pinBtn = host.querySelector('[data-z="pin"]');
    const setPinMode = on => { pinOn = on; scroller.style.cursor = on ? 'crosshair' : ''; scroller.style.touchAction = on ? 'none' : ''; pinBtn.classList.toggle('on', on); pinBtn.textContent = on ? 'Drag a box round the diagram...' : 'Pin diagram'; };
    const H = window.Hotkeys; if (H) { H.def('reader', 'next', 'Next page', 'PageDown|]'); H.def('reader', 'prev', 'Previous page', 'PageUp|['); }
    const keyH = e => { if (e.key === 'Escape' && pinOn) setPinMode(false); else if (H && host.isConnected && host.offsetParent && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName)) { const id = H.which(e, 'reader'); if (id) { e.preventDefault(); goTo(pageNow + (id === 'next' ? 1 : -1)); } } };
    document.addEventListener('keydown', keyH);
    const addPin = (n, x, y, w, h) => { pins.push({ id: Date.now(), n, x, y, w, h }); pins = pins.slice(-12); pinAct = pins.length - 1; folded = false; save(); showPin(); };
    scroller.addEventListener('pointerdown', e => {
      if (!pinOn || e.button) return; const pe = e.target.closest('.pdr-page'); if (!pe) return; e.preventDefault();
      const r = pe.getBoundingClientRect(), cl = (v, m) => Math.max(0, Math.min(m, v)), x0 = cl(e.clientX - r.left, r.width), y0 = cl(e.clientY - r.top, r.height);
      const box = document.createElement('div'); box.style.cssText = 'position:absolute;border:2px dashed #ffb400;background:rgba(255,180,0,.15);pointer-events:none;z-index:5;left:' + x0 + 'px;top:' + y0 + 'px;width:0;height:0'; pe.appendChild(box);
      let b = { l: x0, t: y0, w: 0, h: 0 };
      const upd = ev => { const x1 = cl(ev.clientX - r.left, r.width), y1 = cl(ev.clientY - r.top, r.height); b = { l: Math.min(x0, x1), t: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) }; box.style.left = b.l + 'px'; box.style.top = b.t + 'px'; box.style.width = b.w + 'px'; box.style.height = b.h + 'px'; };
      const up = ev => { document.removeEventListener('pointermove', upd); document.removeEventListener('pointerup', up); upd(ev); box.remove(); setPinMode(false); if (b.w > 24 && b.h > 24) addPin(+pe.dataset.n, b.l / r.width, b.t / r.height, b.w / r.width, b.h / r.height); };
      document.addEventListener('pointermove', upd); document.addEventListener('pointerup', up);
    });

    /* the board beside the book. Reading the book's diagrams onto it comes with Scan diagrams for PDFs. */
    if (panel && window.ChessUI && window.Chess) {
      panel.classList.remove('bkp-closed');
      panel.innerHTML = '<div class="pdr-pin" style="display:none;flex:none;border:1px solid var(--line);border-radius:8px;overflow:hidden;background:var(--panel2,#222)"><div class="row" style="gap:4px;align-items:center;padding:3px 6px"><button class="ib" data-pn="fold" title="Fold away or open">&#9662;</button><span class="small pdr-pt" style="flex:1"></span><button class="ib" data-pn="prev" title="Earlier pin">&#8249;</button><button class="ib" data-pn="next" title="Later pin">&#8250;</button><button class="ib" data-pn="show" title="Put the saved position of this diagram on the board" style="display:none">Show</button><button class="ib" data-pn="go" title="Go to this page">Page</button><button class="ib" data-pn="del" title="Remove this pin">&#10005;</button></div><img alt="Pinned diagram" title="Click to make it big" style="display:block;width:100%;background:#fff;cursor:zoom-in"></div>' +
        '<div class="bkp-bd"></div><div class="row" style="gap:6px;justify-content:center;margin-top:6px;flex-wrap:wrap"><button class="ib" data-b="edit" title="Edit this board: place the pieces yourself">&#9998; Edit</button><button class="ib" data-b="flip">Flip</button><button class="ib" data-b="start">Start position</button><button class="ib" data-b="setup" title="Clear, start or current, then place pieces">Set up position</button></div><div class="pdr-res" style="display:none;margin-top:8px;border-top:1px solid var(--line);padding-top:6px"></div>' +
        '<div class="small mute" style="margin-top:6px;text-align:center">A board to follow along on. Use Pin diagram above the page to keep a diagram here.</div>';
      board = new ChessUI.Board(panel.querySelector('.bkp-bd')); board.set(curFen, { flipped });
      const pinBox = panel.querySelector('.pdr-pin'), pinImg = pinBox.querySelector('img'), pinTitle = pinBox.querySelector('.pdr-pt');
      showPin = async () => {
        if (!pins.length) { pinBox.style.display = 'none'; return; }
        pinAct = Math.max(0, Math.min(pins.length - 1, pinAct)); const p = pins[pinAct], tok = ++pinTok;
        pinBox.style.display = ''; pinTitle.textContent = 'Pinned: page ' + p.n + (pins.length > 1 ? ' (' + (pinAct + 1) + ' of ' + pins.length + ')' : '') + (truthOf(p.id) ? ' \u00b7 position saved' : ''); pinBox.querySelector('[data-pn=show]').style.display = truthOf(p.id) ? '' : 'none';
        pinBox.querySelector('[data-pn=fold]').innerHTML = folded ? '&#9656;' : '&#9662;'; pinImg.style.display = folded ? 'none' : '';
        if (folded) return;
        try { const u = await cropOf(p); if (tok === pinTok) pinImg.src = u; } catch (e) { if (tok === pinTok) pinTitle.textContent += ' (could not draw it)'; }
      };
      pinImg.onclick = () => { if (pinImg.src) zoomImg(pinImg.src); };
      /* Scan page: find the diagrams on the page and read them with the offline scanner; the positions you set up teach it what this book's pieces look like */
      const resBox = panel.querySelector('.pdr-res'), esc2 = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); let scanRes = null;
      const drawRes = () => {
        if (!scanRes) { resBox.style.display = 'none'; return; }
        const { n, r } = scanRes; resBox.style.display = '';
        resBox.innerHTML = '<div class="small" style="margin-bottom:4px"><b>Page ' + n + '</b>: ' + (r.boards.length ? r.boards.length + ' diagram' + (r.boards.length > 1 ? 's' : '') + ' found' : 'no diagrams found') + (r.taught ? ' (learning from ' + r.taught + ' set-up diagram' + (r.taught > 1 ? 's' : '') + ')' : '') + '</div>' + (r.note ? '<div class="small mute" style="margin-bottom:4px">' + esc2(r.note) + '</div>' : '') +
          r.boards.map((b, i) => '<div class="row" style="gap:6px;align-items:center;margin-bottom:6px"><img src="' + b.crop + '" alt="Diagram ' + (i + 1) + '" style="width:84px;background:#fff;flex:none"><div class="small" style="flex:1">Diagram ' + (i + 1) + '<br><span class="mute">' + (b.fen ? (b.unsure ? b.unsure + ' square' + (b.unsure > 1 ? 's' : '') + ' unsure: ' + (b.unsureSq || []).slice(0, 8).join(' ') : 'read') : 'not read yet') + '</span></div>' + (b.fen ? '<button class="ib" data-sc="board:' + i + '">On board</button>' : '') + '<button class="ib" data-sc="edit:' + i + '">Set up</button></div>').join('');
      };
      scanPage = async () => {
        if (!window.PdfScan || !window.DiagramScan) { if (typeof A !== 'undefined' && A.toast) A.toast('The scanner is not loaded.'); return; }
        const n = pageNow; scanRes = null; resBox.style.display = ''; resBox.innerHTML = '<div class="small">Scanning page ' + n + '... (this runs on this computer)</div>';
        try { const c = await renderFull(n), r = await PdfScan.scan(c, await truthFigs()); c.width = c.height = 0; scanRes = { n, r }; drawRes(); }
        catch (e) { resBox.innerHTML = '<div class="small" style="color:var(--bad,#e55)">Could not scan this page: ' + esc2(e.message || e) + '</div>'; }
      };
      /* the board must never be wider than its panel: shrink it to fit now, when it redraws, and when the window or panel changes */
      { const bd = panel.querySelector('.bkp-bd'), fit = () => { const el = bd.firstElementChild; if (!el) return; el.style.zoom = 1; const w = Math.max(el.offsetWidth, el.scrollWidth), a = bd.clientWidth; if (a > 40 && w > a + 1) el.style.zoom = (a / w).toFixed(3); }; let lw = 0;
        fit(); try { new MutationObserver(fit).observe(bd, { childList: true }); if (window.ResizeObserver) new ResizeObserver(() => { if (panel.clientWidth !== lw) { lw = panel.clientWidth; fit(); } }).observe(panel); } catch (e) { } window.addEventListener('resize', () => { requestAnimationFrame(fit); setTimeout(fit, 150); }); }
      panel.onclick = async e => {
        const sc = e.target.closest('[data-sc]');
        if (sc && scanRes) {
          const [kind, ix] = sc.dataset.sc.split(':'), sr = scanRes, b = sr.r.boards[+ix]; if (!b) return;
          if (kind === 'board') { curFen = b.fen; board.set(curFen, { flipped }); return; }
          if (!window.SetupEditor) return;
          SetupEditor.open({ title: 'Check this diagram', hint: b.fen ? 'This is what the scanner read. Fix any square, then save.' : 'Set up what the picture shows.', fen: b.fen || '8/8/8/8/8/8/8/8 w - - 0 1', skipChoose: true, ref: b.crop, saveLabel: 'Use this position', truthLabel: 'Save as the TRUE POSITION of this diagram: tick this when the board matches the picture exactly (the scanner learns from it)', truthDefault: true,
            onSave: (fen, rr) => { curFen = fen; board.set(curFen, { flipped }); if (rr && rr.truth) { setTruth({ id: Date.now(), n: sr.n, x: b.box.x, y: b.box.y, w: b.box.w, h: b.box.h, fen }); if (typeof A !== 'undefined' && A.toast) A.toast('Saved. Press Scan page again to read the other diagrams with it.'); } } });
          return;
        }
        const pn = e.target.closest('[data-pn]');
        if (pn) {
          const v = pn.dataset.pn;
          if (v === 'fold') folded = !folded; else if (v === 'prev') pinAct--; else if (v === 'next') pinAct++;
          else if (v === 'go') { if (pins[pinAct]) goTo(pins[pinAct].n); return; }
          else if (v === 'show') { const t = pins[pinAct] && truthOf(pins[pinAct].id); if (t) { curFen = t.fen; board.set(curFen, { flipped }); } return; }
          else if (v === 'del') { pins.splice(pinAct, 1); pinAct = Math.min(pinAct, pins.length - 1); save(); }
          showPin(); return;
        }
        const b = e.target.closest('[data-b]'); if (!b) return; const v = b.dataset.b;
        if (v === 'setup' || v === 'edit') {
          if (!window.SetupEditor) return;
          const pin = pins.length ? pins[Math.max(0, Math.min(pins.length - 1, pinAct))] : null, ref = pin ? await cropOf(pin).catch(() => null) : null;
          SetupEditor.open({ title: v === 'edit' ? 'Edit this board' : 'Set up a position', current: curFen, fen: v === 'edit' ? curFen : undefined, skipChoose: v === 'edit', ref, truthLabel: pin ? 'Save as the TRUE POSITION of the pinned diagram: tick this when the board matches the picture exactly (the scanner learns from it)' : '', truthDefault: true,
            onSave: (fen, r) => {
              curFen = fen; board.set(curFen, { flipped });
              if (r && r.truth && pin) { setTruth({ id: pin.id, n: pin.n, x: pin.x, y: pin.y, w: pin.w, h: pin.h, fen }); if (typeof A !== 'undefined' && A.toast) A.toast('Saved as the true position of this diagram.'); }
            } }); return;
        }
        if (v === 'flip') flipped = !flipped; else if (v === 'start') curFen = Chess_START();
        board.set(curFen, { flipped });
      };
      showPin();
    } else { if (pinBtn) pinBtn.style.display = 'none'; const sb = host.querySelector('[data-z="scan"]'); if (sb) sb.style.display = 'none'; }
    const truthFigs = async () => {
      const figs = [], known = {};
      for (const t of truths) { try { const el = new Image(); el.src = await cropOf(t); await el.decode(); const src = 'pdf:' + t.id; figs.push({ src, el }); known[src] = t.fen; } catch (e) { } }
      return { figs, known };
    };
    cur = { doc, pages, pageNow: () => pageNow, truths: () => truths.slice(), truthFigs, close: () => { document.removeEventListener('keydown', keyH); io.disconnect(); ro.disconnect(); pages.forEach(drop); try { doc.destroy(); } catch (e) { } cur = null; } };
  }
  const count = async u => { const lib = await loadLib(), d = await openDoc(lib, u); const n = d.numPages; try { d.destroy(); } catch (e) { } return n; };   // page count only (the Library's progress bar)
  const pageCanvas = n => (cur && cur.pages[n - 1] && cur.pages[n - 1].canvas) || null;
  window.PdfReader = { open, count, pageCanvas, doc: () => cur && cur.doc, page: () => cur && cur.pageNow ? cur.pageNow() : 0, truths: () => cur ? cur.truths() : [], truthFigs: () => cur ? cur.truthFigs() : Promise.resolve({ figs: [], known: {} }), close: () => cur && cur.close() };
})();
