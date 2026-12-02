// Library tab: the Classics (every installed Project Gutenberg collection: literature, geography, medicine, farming, military and naval science), the Chess books and the Bible reader (moved here from Entertainment). Books open in a reader inside this tab.
// Everything else that used to be here (encyclopedias, dictionary, medical, tech help, the tabbed offline browser) now lives in the Browser tab (lib.js + websearch.js).
(() => {
  const root = $('p-lib'); if (!root) return;
  const esc2 = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  root.innerHTML = '<div id="lyhead"><button type="button" class="ly-brand" id="lyhome"><span aria-hidden="true">▥</span> Library</button><nav class="ly-nav" aria-label="Library shelves"><button class="ib" id="lyc">Classics</button><button class="ib" id="lylib">Librarian</button><button class="ib" id="lywb">Wikibooks</button><button class="ib" id="lyb">Chess books</button><button class="ib" id="lybi">Bible</button><button class="ib" id="lyopb">OPSEC Bible</button><button class="ib" id="lytl">Timeline</button></nav><div class="ly-personal"><button class="ib" id="lybk">Bookmarks</button><button class="ib" id="lyf">Favorites</button></div></div><div id="lybody"></div>' +
    '<div id="lybible"><div class="ly-rbar"><button class="ib" id="lybback">← Shelves</button><b style="flex:1">📖 Bible</b><button class="ib" id="lybspk" title="Read the current Bible passage aloud">🔊 Read aloud</button><button class="ib" id="lybbm" title="Bookmark this passage or jump to any book bookmark">🔖 Bookmark</button></div><div id="lybhost" data-focus="full" style="flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden"></div></div><div id="lytline" data-focus="full" style="position:absolute;left:0;right:0;top:var(--lhh,52px);bottom:0;z-index:8;background:var(--bg);display:none;flex-direction:column"><div class="ly-rbar"><button class="ib" id="lytback">← Shelves</button><b style="flex:1">🏛️ Timeline of history</b></div><div id="lythost" style="flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden"></div></div><div id="lyread"><div class="ly-rbar"><button class="ib" id="lyback">← Shelves</button><b id="lyrt" style="flex:1;min-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"></b><button class="ib" id="lyrspk" title="Read this book aloud">🔊 Read aloud</button><button class="ib" id="lyrask" title="Ask the assistant about this page">💬 Ask about this page</button><button class="ib" id="lyrbm" title="Bookmark this spot in the book">🔖 Bookmark</button><button class="ib" id="lyrfav">☆ Favorite</button></div><iframe id="lyframe" data-focus="full" title="Book"></iframe></div>';
  const head = $('lyhead'); const setHead = () => root.style.setProperty('--lhh', head.offsetHeight + 'px'); try { new ResizeObserver(setHead).observe(head); } catch (e) { } setHead();
  let cur = { u: '', t: '' }, reading = false;
  const recent = () => { try { return JSON.parse(ls.get('lib_recent', '[]')); } catch (e) { return []; } };
  const addRecent = (u, t) => { const l = [{ u, t: t || u }].concat(recent().filter(x => x.u !== u)).slice(0, 8); ls.set('lib_recent', JSON.stringify(l)); };
  /* the Timeline (moved here from its own tab): its page is moved into this tab and opened like the Bible */
  let tlOpen = false;
  function closeViews() {
    for (const name of ['classics', 'wikibooks', 'chessbooks', 'opsecBible', 'librarian']) A[name]?.close?.();
    closeBible(); closeTimeline(); $('lyread').style.display = 'none'; reading = false;
  }
  function openTimeline() { A.showTab('lib'); closeViews(); const h = $('lythost'), tl = document.getElementById('p-timeline'); if (tl && tl.parentElement !== h) h.appendChild(tl); if (tl) tl.style.display = 'flex'; $('lytline').style.display = 'flex'; tlOpen = true; reading = true; setTimeout(() => A.timeline && A.timeline.show(), 30); }
  function closeTimeline() { if (!tlOpen) return; tlOpen = false; $('lytline').style.display = 'none'; }
  function home() {
    try { A.speech?.stop(); } catch (e) { }
    closeViews(); $('lyframe').src = 'about:blank';
    const r = recent();
    const shelves = [
      ['lycc', 'Classics', 'Novels, plays, history and reference from Project Gutenberg.', '▤', 'oxblood'],
      ['lycw', 'Wikibooks', 'Community textbooks and practical manuals by subject.', '▱', 'green'],
      ['lysm', 'Sheet music', '7,600 scores by 360 composers, from Bach and Mozart to Chopin and Debussy. Each opens as sheet music and plays at once.', '♪', 'blue'],
      ['lycb', 'Chess books', 'Openings, endgames, tactics and the old masters.', '♞', 'blue'],
      ['lycbi', 'Bible', 'Find passages and chapters in two offline translations.', '✧', 'ochre'],
      ['lyop', 'OPSEC Bible', 'Reference material on digital privacy and operational security.', '◇', 'green'],
      ['lyct', 'Timeline', 'Explore historical events in chronological order.', '◷', 'oxblood']
    ];
    const card = ([id, title, desc, mark, color]) => '<button type="button" class="ly-card" id="' + id + '" data-spine="' + color + '"><span class="ly-card-symbol" aria-hidden="true">' + mark + '</span><span class="ly-card-text"><strong>' + title + '</strong><span>' + desc + '</span></span><span class="ly-card-arrow" aria-hidden="true">↗</span></button>';
    $('lybody').innerHTML = '<div class="ly-wrap"><section class="ly-hero" aria-labelledby="lytitle"><div class="ly-hero-copy"><h1 id="lytitle">The Library</h1><p>Browse your offline collection or ask the Librarian what to read next.</p><div class="ly-hero-actions"><button type="button" class="ly-primary" id="lyclib">Ask the Librarian <span aria-hidden="true">↗</span></button><button type="button" class="ly-quiet" id="lybrowse">Browse Classics</button></div></div></section>' +
      '<section class="ly-shelves" aria-labelledby="lyshelves"><div class="ly-section-line"><h2 id="lyshelves">Browse the shelves</h2><button type="button" class="ly-link" id="lytob">Encyclopedias and dictionaries ↗</button></div><div class="ly-cards">' + shelves.map(card).join('') + '</div></section>' +
      (r.length ? '<section class="ly-recent" aria-labelledby="lyrecent"><h2 id="lyrecent">Continue reading</h2><div class="ly-reading-list">' + r.map((x, i) => '<button type="button" data-rd="' + i + '"><span>' + esc2(x.t) + '</span><span aria-hidden="true">↗</span></button>').join('') + '</div></section>' : '') + '<div id="lybms"></div></div>';
    $('lycc').onclick = $('lybrowse').onclick = () => openShelf('classics'); $('lyclib').onclick = () => openShelf('librarian'); $('lycw').onclick = () => openShelf('wikibooks'); $('lycb').onclick = () => openShelf('chessbooks');
    if (A.opsecBible) { $('lyop').onclick = () => openShelf('opsecBible'); A.opsecBible.badge($('lyop')); } else $('lyop').hidden = true;
    if (A.sheetmusic) $('lysm').onclick = () => A.sheetmusic.open(); else $('lysm').hidden = true;
    $('lycbi').onclick = () => openBible(); $('lyct').onclick = openTimeline; $('lytob').onclick = () => A.showTab('web');
    $('lybody').querySelectorAll('[data-rd]').forEach(el => { el.onclick = () => { const x = recent()[+el.dataset.rd]; if (x) read(x.u, x.t, { resume: true }); }; });
    try { A.bm.render($('lybms'), 'lib', openBookmark); } catch (e) { }
  }
  let bibleOpen = false;
  function openBible(opts) { A.showTab('lib'); closeViews(); const h = $('lybhost'); h.innerHTML = ''; $('lybible').style.display = 'flex'; bibleOpen = true; reading = true; if (A.bibleReader) A.bibleReader.render(h, opts); else h.innerHTML = '<div class="scroll pad"><div class="card">The Bible reader is not available.</div></div>'; }
  function closeBible() { if (!bibleOpen) return; bibleOpen = false; try { A.speech && A.speech.stop(); } catch (e) { } const h = $('lybhost'); if (h && h._cleanup) { try { h._cleanup(); } catch (e) { } h._cleanup = null; } $('lybible').style.display = 'none'; if (h) h.innerHTML = ''; }
  function openBookmark(b) {
    if (!b || !b.u) return;
    const u = String(b.u);
    if (/^opsec:\/\//i.test(u) && A.opsecBible && A.opsecBible.openBookmark) { closeViews(); return A.opsecBible.openBookmark(u, b); }
    if (/^bible:\/\//i.test(u)) {
      const ref = decodeURIComponent(u.slice('bible://'.length));
      if (bibleOpen && A.bibleReader && A.bibleReader.openRef) return A.bibleReader.openRef(ref, b);
      return openBible({ ref, bm: b });
    }
    return read(u, b.t, { bm: b });
  }
  function read(url, title, opts) {
    A.showTab('lib'); closeViews();
    cur = { u: url, t: title || url }; reading = true; $('lyrt').textContent = cur.t; $('lyread').style.display = 'flex'; const fr = $('lyframe');
    if (!fr.lf) A.libframe.attach(fr, { ready: () => fr.lf.text().then(x => { fr._text = x; }), key: m => { if (m.key === 'Escape') home(); } });
    if (A.libframe.isLib(url)) { fr._text = ''; fr.onload = null; fr.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms'); fr._lfh.load = () => { fr.lf.css(A.lib && A.lib.dark ? A.lib.dark() : 'html,body{background:#0e1016!important;color:#dfe4f7!important}a{color:#a99bff!important}'); if (opts && opts.bm) A.bm.restore(fr, opts.bm); try { A.bm.track(fr, url); } catch (e) { } }; fr.src = A.libframe.src(url); addRecent(url, cur.t); try { A.fav.visit(url, cur.t); } catch (e) { } favState(); return; }
    fr.removeAttribute('sandbox'); fr._lfh.load = null;
    fr.onload = () => { try { const d = fr.contentDocument; if (!d || !d.head || !/html/i.test(d.contentType || 'text/html')) return; if (/\.pdf($|\?)/i.test(url)) return; const st = d.createElement('style'); st.textContent = A.lib && A.lib.dark ? A.lib.dark() : 'html,body{background:#0e1016!important;color:#dfe4f7!important}a{color:#a99bff!important}'; d.head.appendChild(st); d.addEventListener('keydown', e => { if (e.key === 'Escape') home(); }); if (opts && opts.bm) A.bm.restore(fr, opts.bm); else if (opts && opts.resume) { const lp = A.bm.lastPos(url); if (lp) A.bm.restore(fr, lp); } A.bm.track(fr, url); } catch (e) { } };
    fr.src = url; addRecent(url, cur.t); try { A.fav.visit(url, cur.t); } catch (e) { } favState();
  }
  const favState = () => { const b = $('lyrfav'); if (b) b.textContent = A.fav && A.fav.has(cur.u) ? '⭐ Favorited' : '☆ Favorite'; };
  $('lyrfav').onclick = () => { if (!cur.u) return; A.fav.toggle({ u: cur.u, t: cur.t, k: 'page' }); favState(); };
  const activeSpot = () => {
    if (A.opsecBible && A.opsecBible.isOpen && A.opsecBible.isOpen() && A.opsecBible.currentSpot) {
      const s = A.opsecBible.currentSpot();
      if (s && s.url) return s;
    }
    if (bibleOpen && A.bibleReader && A.bibleReader.currentSpot) {
      const s = A.bibleReader.currentSpot();
      if (s && s.url) return s;
    }
    if (reading && cur.u && $('lyread').style.display !== 'none') return { url: cur.u, title: cur.t, el: $('lyframe') };
    return { url: '', title: '', el: null };
  };
  const bmCtx = () => ({ where: 'lib', frame: () => activeSpot().el, url: () => activeSpot().url, title: () => activeSpot().title, open: openBookmark });
  $('lyrbm').onclick = () => A.bm.menu($('lyrbm'), bmCtx()); $('lybbm').onclick = () => A.bm.menu($('lybbm'), bmCtx()); $('lybk').onclick = () => A.bm.menu($('lybk'), bmCtx());
  const readerText = () => { const fr = $('lyframe'); if (fr._text && A.libframe.isLib(cur.u)) return fr._text; try { const sel = fr.contentWindow && fr.contentWindow.getSelection ? String(fr.contentWindow.getSelection()).trim() : ''; return sel || fr.contentDocument.body.innerText.trim(); } catch (e) { return ''; } };
  $('lyrspk').onclick = () => { if (!A.speech) return A.toast('Read aloud is not available.'); const t = readerText(); if (!t) return A.toast('Wait a moment for the book text to load, or open a text book.'); A.speech.speak(t, $('lyrspk')); };
  $('lybspk').onclick = () => { if (!A.speech) return A.toast('Read aloud is not available.'); const t = A.bibleReader && A.bibleReader.currentText ? A.bibleReader.currentText() : ''; if (!t) return A.toast('Open a Bible passage first.'); A.speech.speak(t, $('lybspk')); };
  $('lyrask').onclick = () => { const t = readerText(); if (!t) return A.toast('This page has no text the assistant can read.'); A.showTab('chat'); A.chat.ask('Summarize "' + cur.t + '" in a few clear paragraphs.\n\nTEXT:\n' + t.slice(0, 9000), { noLocal: true, sources: [] }); };
  function openShelf(name) { if (A[name]?.open) { closeViews(); A[name].open(); } }
  $('lyhome').onclick = $('lyback').onclick = $('lybback').onclick = $('lytback').onclick = home;
  $('lybi').onclick = () => openBible(); $('lytl').onclick = openTimeline; $('lyc').onclick = () => openShelf('classics'); $('lylib').onclick = () => openShelf('librarian'); $('lywb').onclick = () => openShelf('wikibooks'); $('lyb').onclick = () => openShelf('chessbooks'); $('lyopb').onclick = () => openShelf('opsecBible'); $('lyf').onclick = () => A.fav.open('all');
  document.addEventListener('favchange', favState);
  A.library = { read, home, bible: openBible, timeline: openTimeline, openBookmark, reading: () => reading, pending: () => reading ? readerText() : null };
  A.registerTab('lib', 'Library', () => { if (!$('lybody').innerHTML && !reading) home(); });      // not while a page you just opened is showing (it would blank it)
})();
