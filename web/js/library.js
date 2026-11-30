// Library tab: the Classics (every installed Project Gutenberg collection: literature, geography, medicine, farming, military and naval science), the Chess books and the Bible reader (moved here from Entertainment). Books open in a reader inside this tab.
// Everything else that used to be here (encyclopedias, dictionary, medical, tech help, the tabbed offline browser) now lives in the Browser tab (lib.js + websearch.js).
(() => {
  const root = $('p-lib'); if (!root) return;
  const esc2 = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const css = '#lyhead{flex:none;display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:10px 16px;border-bottom:1px solid var(--line);background:var(--panel)}#lyhead b{font-size:17px}#lybody{flex:1;min-height:0;overflow:auto;padding:22px 20px 40px}.ly-wrap{max-width:min(1280px,100%);width:100%;margin:0 auto}.ly-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px;margin:18px 0}.ly-card{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:20px;cursor:pointer;transition:transform .15s,border-color .15s}.ly-card:hover{transform:translateY(-3px);border-color:var(--acc)}.ly-card .ic{font-size:40px}.ly-card h3{margin:6px 0 4px}' +
    '#lybible{position:absolute;left:0;right:0;top:var(--lhh,52px);bottom:0;z-index:8;background:var(--bg);display:none;flex-direction:column}#lyread{position:absolute;left:0;right:0;top:var(--lhh,52px);bottom:0;z-index:8;background:var(--bg);display:none;flex-direction:column}#lyread iframe{flex:1;width:100%;border:0;background:#0e1016}.ly-rbar{display:flex;gap:8px;align-items:center;padding:8px 14px;border-bottom:1px solid var(--line);background:var(--panel);flex-wrap:wrap}';
  if (!document.getElementById('lycss')) { const s = document.createElement('style'); s.id = 'lycss'; s.textContent = css; document.head.appendChild(s); }
  root.innerHTML = '<div id="lyhead"><b>📚 Library</b><span class="small mute">Classic books, textbooks and chess books</span><span class="sp"></span><button class="ib" id="lyc">📖 Classics</button><button class="ib" id="lylib">🧑‍🏫 Librarian</button><button class="ib" id="lywb">📘 Wikibooks</button><button class="ib" id="lyb">♟ Chess books</button><button class="ib" id="lybi">📖 Bible</button><button class="ib" id="lyopb">🛡️ OPSEC Bible</button><button class="ib" id="lytl">🏛️ Timeline</button><button class="ib" id="lybk" title="Your bookmarks in books">🔖 Bookmarks</button><button class="ib" id="lyf">⭐ Favorites</button></div><div id="lybody"></div>' +
    '<div id="lybible"><div class="ly-rbar"><button class="ib" id="lybback">← Shelves</button><b style="flex:1">📖 Bible</b><button class="ib" id="lybspk" title="Read the current Bible passage aloud">🔊 Read aloud</button><button class="ib" id="lybbm" title="Bookmark this passage or jump to any book bookmark">🔖 Bookmark</button></div><div id="lybhost" data-focus="full" style="flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden"></div></div><div id="lytline" data-focus="full" style="position:absolute;left:0;right:0;top:var(--lhh,52px);bottom:0;z-index:8;background:var(--bg);display:none;flex-direction:column"><div class="ly-rbar"><button class="ib" id="lytback">← Shelves</button><b style="flex:1">🏛️ Timeline of history</b></div><div id="lythost" style="flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden"></div></div><div id="lyread"><div class="ly-rbar"><button class="ib" id="lyback">← Shelves</button><b id="lyrt" style="flex:1;min-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"></b><button class="ib" id="lyrspk" title="Read this book aloud">🔊 Read aloud</button><button class="ib" id="lyrask" title="Ask the assistant about this page">💬 Ask about this page</button><button class="ib" id="lyrbm" title="Bookmark this spot in the book">🔖 Bookmark</button><button class="ib" id="lyrfav">☆ Favorite</button></div><iframe id="lyframe" data-focus="full" title="Book"></iframe></div>';
  const head = $('lyhead'); const setHead = () => root.style.setProperty('--lhh', head.offsetHeight + 'px'); try { new ResizeObserver(setHead).observe(head); } catch (e) { } setHead();
  let cur = { u: '', t: '' }, reading = false;
  const recent = () => { try { return JSON.parse(ls.get('lib_recent', '[]')); } catch (e) { return []; } };
  const addRecent = (u, t) => { const l = [{ u, t: t || u }].concat(recent().filter(x => x.u !== u)).slice(0, 8); ls.set('lib_recent', JSON.stringify(l)); };
  /* the Timeline (moved here from its own tab): its page is moved into this tab and opened like the Bible */
  let tlOpen = false;
  function openTimeline() { A.showTab('lib'); try { A.classics && A.classics.close(); A.wikibooks && A.wikibooks.close(); A.chessbooks && A.chessbooks.close(); A.opsecBible && A.opsecBible.close(); } catch (e) { } closeBible(); $('lyread').style.display = 'none'; const h = $('lythost'), tl = document.getElementById('p-timeline'); if (tl && tl.parentElement !== h) h.appendChild(tl); if (tl) tl.style.display = 'flex'; $('lytline').style.display = 'flex'; tlOpen = true; reading = true; setTimeout(() => A.timeline && A.timeline.show(), 30); }
  function closeTimeline() { if (!tlOpen) return; tlOpen = false; $('lytline').style.display = 'none'; }
  function home() {
    reading = false; try { A.speech && A.speech.stop(); } catch (e) { } closeBible(); closeTimeline(); $('lyread').style.display = 'none'; try { $('lyframe').src = 'about:blank'; } catch (e) { } try { A.classics && A.classics.close(); A.wikibooks && A.wikibooks.close(); A.chessbooks && A.chessbooks.close(); A.opsecBible && A.opsecBible.close(); } catch (e) { }
    const r = recent();
    $('lybody').innerHTML = '<div class="ly-wrap"><h2 style="margin:0">Your library</h2><div class="mute" style="margin-top:4px">Books to read, stored on this PC. For encyclopedias, the dictionary, medical and how-to guides, use the <a id="lytob" style="color:var(--acc);cursor:pointer">🌐 Browser</a> tab.</div>' +
      '<div class="ly-cards"><div class="ly-card" id="lycc"><div class="ic">📖</div><h3>Classics</h3><div class="small mute" style="line-height:1.5">Every Project Gutenberg book you have installed: novels, plays and poems, but also geography, medicine, farming, military and naval books, with covers. Search by title or author, pick a shelf, sort, and star your favourites.</div></div>' +
      '<div class="ly-card" id="lyclib"><div class="ic">🧑‍🏫</div><h3>Librarian</h3><div class="small mute" style="line-height:1.5">Ask an AI librarian what to read. It knows every installed Classic and its category, recommends real books on your shelf, and opens them for you. Try "What is there on Stoicism?"</div></div>' +
      '<div class="ly-card" id="lycw"><div class="ic">📘</div><h3>Wikibooks</h3><div class="small mute" style="line-height:1.5">Free community textbooks and manuals on computing, science, maths, languages, cooking and more. Search or pick a subject, then read offline.</div></div><div class="ly-card" id="lycb"><div class="ic">♟️</div><h3>Chess books</h3><div class="small mute" style="line-height:1.5">A shelf of public-domain chess books: openings, endgames, tactics and the old masters.</div></div><div class="ly-card" id="lycbi"><div class="ic">📖</div><h3>Bible</h3><div class="small mute" style="line-height:1.5">Look up any verse, passage, chapter or book the way an online Bible does, or jump to a random one. Two translations, stored on this PC.</div></div><div class="ly-card" id="lyop"><div class="ic">🛡️</div><h3>OPSEC Bible</h3><div class="small mute" style="line-height:1.5">About 280 public-domain tutorials on privacy, anonymity and deniability by the Nowhere community: Tor, SimpleX, Monero, metadata and real OPSEC mistakes. Downloads once, reads offline, updates itself.</div></div></div>' +
      '<div id="lybms" style="margin-bottom:14px"></div>' + (r.length ? '<div class="small mute" style="margin-bottom:6px">Continue reading (opens where you stopped)</div>' + r.map((x, i) => '<div class="hit" data-rd="' + i + '" style="cursor:pointer;padding:8px 10px;border-radius:8px">📄 ' + esc2(x.t) + '</div>').join('') : '') + '</div>';
    $('lycc').onclick = () => A.classics.open(); if (A.librarian) $('lyclib').onclick = () => A.librarian.open(); else { const c = $('lyclib'); if (c) c.style.display = 'none'; } $('lycw').onclick = () => A.wikibooks.open(); $('lycb').onclick = () => A.chessbooks.open(); if (A.opsecBible) { $('lyop').onclick = () => A.opsecBible.open(); A.opsecBible.badge($('lyop')); } else $('lyop').style.display = 'none'; $('lycbi').onclick = openBible; $('lytob').onclick = () => A.showTab('web');
    $('lybody').querySelectorAll('[data-rd]').forEach(el => { el.onclick = () => { const x = recent()[+el.dataset.rd]; if (x) read(x.u, x.t, { resume: true }); }; });
    try { A.bm.render($('lybms'), 'lib', openBookmark); } catch (e) { }
  }
  let bibleOpen = false;
  function openBible(opts) { A.showTab('lib'); try { A.classics && A.classics.close(); A.wikibooks && A.wikibooks.close(); A.chessbooks && A.chessbooks.close(); A.opsecBible && A.opsecBible.close(); } catch (e) { } $('lyread').style.display = 'none'; const h = $('lybhost'); h.innerHTML = ''; $('lybible').style.display = 'flex'; bibleOpen = true; reading = true; if (A.bibleReader) A.bibleReader.render(h, opts); else h.innerHTML = '<div class="scroll pad"><div class="card">The Bible reader is not available.</div></div>'; }
  function closeBible() { if (!bibleOpen) return; bibleOpen = false; try { A.speech && A.speech.stop(); } catch (e) { } const h = $('lybhost'); if (h && h._cleanup) { try { h._cleanup(); } catch (e) { } h._cleanup = null; } $('lybible').style.display = 'none'; if (h) h.innerHTML = ''; }
  function openBookmark(b) {
    if (!b || !b.u) return;
    const u = String(b.u);
    if (/^opsec:\/\//i.test(u) && A.opsecBible && A.opsecBible.openBookmark) { closeBible(); closeTimeline(); $('lyread').style.display = 'none'; return A.opsecBible.openBookmark(u, b); }
    if (/^bible:\/\//i.test(u)) {
      const ref = decodeURIComponent(u.slice('bible://'.length));
      if (bibleOpen && A.bibleReader && A.bibleReader.openRef) return A.bibleReader.openRef(ref, b);
      return openBible({ ref, bm: b });
    }
    return read(u, b.t, { bm: b });
  }
  function read(url, title, opts) {
    A.showTab('lib'); try { A.classics && A.classics.close(); A.wikibooks && A.wikibooks.close(); A.chessbooks && A.chessbooks.close(); A.opsecBible && A.opsecBible.close(); } catch (e) { }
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
  $('lyback').onclick = home; $('lybback').onclick = home; $('lybi').onclick = () => openBible(); $('lyopb').onclick = () => A.opsecBible && A.opsecBible.open(); $('lytl').onclick = openTimeline; $('lytback').onclick = home; $('lyc').onclick = () => A.classics.open(); $('lylib').onclick = () => A.librarian && A.librarian.open(); $('lywb').onclick = () => A.wikibooks.open(); $('lyb').onclick = () => A.chessbooks.open(); $('lyf').onclick = () => A.fav.open('all');
  document.addEventListener('favchange', favState);
  A.library = { read, home, bible: openBible, timeline: openTimeline, openBookmark, reading: () => reading, pending: () => reading ? readerText() : null };
  A.registerTab('lib', 'Library', () => { if (!$('lybody').innerHTML && !reading) home(); });      // not while a page you just opened is showing (it would blank it)
})();
