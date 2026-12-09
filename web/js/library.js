// Library tab: the Classics (every installed Project Gutenberg collection: literature, geography, medicine, farming, military and naval science), the Chess books and the Bible reader (moved here from Entertainment). Books open in a reader inside this tab.
// Everything else that used to be here (encyclopedias, dictionary, medical, tech help, the tabbed offline browser) now lives in the Browser tab (lib.js + websearch.js).
(() => {
  const root = $('p-lib'); if (!root) return;
  const esc2 = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  root.innerHTML = '<div id="lyhead"><button type="button" class="ly-brand" id="lyhome"><span aria-hidden="true">▥</span> Library</button><nav class="ly-nav" aria-label="Library shelves"><button class="ib" id="lyc">Classics</button><button class="ib" id="lylib">Librarian</button><button class="ib" id="lywb">Wikibooks</button><button class="ib" id="lyb">Chess books</button><button class="ib" id="lybi">Bible</button><button class="ib" id="lyopb">OPSEC Bible</button><button class="ib" id="lytl">Timeline</button></nav><div class="ly-personal"><button class="ib" id="lybk">Bookmarks</button><button class="ib" id="lyf">Favorites</button></div></div><div id="lybody"></div>' +
    '<div id="lybible"><div class="ly-rbar"><button class="ib" id="lybback">← Shelves</button><b style="flex:1">📖 Bible</b><button class="ib" id="lybspk" title="Read the current Bible passage aloud">🔊 Read aloud</button><button class="ib" id="lybbm" title="Bookmark this passage or jump to any book bookmark">🔖 Bookmark</button></div><div id="lybhost" data-focus="full" style="flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden"></div></div><div id="lytline" data-focus="full" style="position:absolute;left:0;right:0;top:var(--lhh,52px);bottom:0;z-index:8;background:var(--bg);display:none;flex-direction:column"><div class="ly-rbar"><button class="ib" id="lytback">← Shelves</button><b style="flex:1">🏛️ Timeline of history</b></div><div id="lythost" style="flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden"></div></div><div id="lyread"><div class="ly-rbar"><button class="ib" id="lyback">← Shelves</button><b id="lyrt" style="flex:1;min-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"></b><button class="ib" id="lyrspk" title="Read this book aloud">🔊 Read aloud</button><button class="ib" id="lyrask" title="Ask the assistant about this page">💬 Ask about this page</button><button class="ib" id="lyrbm" title="Bookmark this spot in the book">🔖 Bookmark</button><button class="ib" id="lyrfav">☆ Favorite</button></div><iframe id="lyframe" data-focus="full" title="Book"></iframe></div>';
  const head = $('lyhead'); const setHead = () => root.style.setProperty('--lhh', head.offsetHeight + 'px'); try { new ResizeObserver(setHead).observe(head); } catch (e) { } setHead();
  let cur = { u: '', t: '' }, reading = false;
  $('lyrask').textContent = 'Discuss this book';
  $('lyrask').title = 'Talk with the Librarian up to your current reading position';
  $('lyrfav').insertAdjacentHTML('afterend', '<button type="button" class="ib td-pin-control" id="lytoday" title="Pin this book to Today">Pin to Today</button>');
  $('lyrask').insertAdjacentHTML('afterend', '<button type="button" class="ib" id="lyrsend" title="Send the selected passage to another part of Moundshroud">Send to…</button>');
  $('lyrsend').onmousedown = event => event.preventDefault();
  $('lyrsend').onclick = async () => {
    const book = cur, frame = $('lyframe'), button = $('lyrsend');
    button.disabled = true;
    try {
      const picked = frame.lf ? await frame.lf.selection() : window.MoundshroudBookText.selection(frame.contentWindow);
      if (book !== cur || !reading) return;
      if (!picked?.text) { A.toast('Highlight a passage in the reader first.'); return; }
      A.sendTo.open({ text: picked.text, format: 'quote', title: book.t,
        source: { kind: 'book', url: picked.url || book.u, title: book.t, spot: picked.spot } });
    } catch (error) { A.toast('Could not read the selected passage.'); }
    finally { button.disabled = false; }
  };
  $('lyframe').insertAdjacentHTML('afterend', '<nav class="ly-page-turns" id="lypages" aria-label="Book pages" hidden><button type="button" class="ib" id="lyprevpage">← Previous page</button><span id="lypagenum" aria-live="polite"></span><button type="button" class="ib" id="lynextpage">Next page →</button></nav>');
  $('lyprevpage').onclick = () => turnReaderPage(-1);
  $('lynextpage').onclick = () => turnReaderPage(1);
  const recent = () => { try { return JSON.parse(ls.get('lib_recent', '[]')); } catch (e) { return []; } };
  const addRecent = (u, t) => { const l = [{ u, t: t || u }].concat(recent().filter(x => x.u !== u)).slice(0, 8); ls.set('lib_recent', JSON.stringify(l)); };
  /* the Timeline (moved here from its own tab): its page is moved into this tab and opened like the Bible */
  let tlOpen = false;
  function closeViews() {
    rememberPinnedBook();
    A.bookStage?.close(false);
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
    $('lybody').innerHTML = '<div class="ly-wrap"><section class="ly-hero" aria-labelledby="lytitle"><div class="ly-hero-copy"><h1 id="lytitle">The Library</h1><p>Find something to read or ask the Librarian to research a question in your offline collection.</p><div class="ly-hero-actions"><button type="button" class="ly-primary" id="lyclib">Ask the Librarian <span aria-hidden="true">↗</span></button><button type="button" class="ly-quiet" id="lybrowse">Browse Classics</button></div></div></section>' +
      '<section class="ly-shelves" aria-labelledby="lyshelves"><div class="ly-section-line"><h2 id="lyshelves">Browse the shelves</h2><button type="button" class="ly-link" id="lytob">Encyclopedias and dictionaries ↗</button></div><div class="ly-cards">' + shelves.map(card).join('') + '</div></section>' +
      (r.length ? '<section class="ly-recent" aria-labelledby="lyrecent"><h2 id="lyrecent">Continue reading</h2><div class="ly-reading-list">' + r.map((x, i) => {
        const spot = A.bm?.lastPos?.(x.u);
        const progress = Number.isFinite(spot?.p) && spot.p > 0 ? '<small>' + Math.round(spot.p * 100) + '% through this page</small>' : '';
        return '<button type="button" data-rd="' + i + '"><span>' + esc2(x.t) + progress + '</span><span aria-hidden="true">↗</span></button>';
      }).join('') + '</div></section>' : '') + '<div id="lybms"></div></div>';
    $('lycc').onclick = $('lybrowse').onclick = () => openShelf('classics'); $('lyclib').onclick = () => openShelf('librarian'); $('lycw').onclick = () => openShelf('wikibooks'); $('lycb').onclick = () => openShelf('chessbooks');
    $('lybrowse').insertAdjacentHTML('afterend', '<button type="button" class="ly-quiet" id="lyimport">Import text book</button><input type="file" id="lyimportfile" accept=".txt,.md,text/plain,text/markdown" hidden>');
    $('lyimport').onclick = () => $('lyimportfile').click();
    $('lyimportfile').onchange = async event => {
      const file = event.currentTarget.files[0];
      if (!file) return;
      if (!/\.(txt|md)$/i.test(file.name) || file.size > 1_500_000) return A.toast('Choose a TXT or Markdown book under 1.5 MB.');
      $('lyimport').disabled = true;
      try {
        const result = await A.api('/api/lib/mine/import', { title: file.name.replace(/\.[^.]+$/, ''), html: await file.text(), plainText: true });
        if (!result?.ok) return A.toast(result?.error || 'Could not import the book.');
        read('/api/lib/mine/' + encodeURIComponent(result.library.id) + '.html', result.library.title);
      } catch (e) { A.toast('Could not import the book.'); }
      finally { if ($('lyimport')) $('lyimport').disabled = false; }
    };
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
    cur = { u: url, t: title || url, key: opts?.bookKey || A.bookIndex?.wikiBook(url)?.root || url };
    reading = true; $('lyrt').textContent = cur.t; $('lyread').style.display = 'flex';
    setTodayButton();
    const book = cur;
    $('lypages').hidden = true;
    const fr = $('lyframe'), spot = opts?.spot || opts?.bm || (opts?.resume && A.bm.lastPos(url));
    let savedDiscussion = opts?.discussion;
    let endPage = !!opts?.endPage, focusPager = !!opts?.pageTurns;
    function updatePager() {
      const direction = endPage ? 'last' : 0;
      endPage = false;
      const target = fr.lf ? fr.lf.bookPage(direction) : window.MoundshroudBookText.turnPage(fr.contentWindow, direction);
      Promise.resolve(target).then(pages => {
        if (cur !== book || !pages) return;
        refreshPager(pages);
        if (focusPager) {
          focusPager = false;
          const next = $('lynextpage');
          if (!next.disabled) next.focus({ preventScroll: true });
        }
      }).catch(() => {});
    }
    const resumeDiscussion = () => {
      const saved = savedDiscussion;
      savedDiscussion = null;
      if (saved) discussReading(saved);
    };
    fr._text = ''; fr._url = ''; fr._snap = null;
    if (A.libframe.isLib(url)) {
      fr.onload = null;
      A.libframe.attach(fr, {
        load: m => {
          fr.lf.css(A.lib?.dark?.() || 'html,body{background:#0e1016!important;color:#dfe4f7!important}');
          if (spot && cur.u === url && !fr._restoredBook) { fr._restoredBook = true; A.bm.restore(fr, spot); }
          A.bm.track(fr, m.url || url);
        },
        ready: () => {
          if (cur !== book) return;
          book.ready = true;
          A.todayWidgets?.rememberBook(bookTarget(book));
          fr.lf.text().then(text => { fr._text = text; });
          updatePager();
          resumeDiscussion();
        },
        scroll: m => { if (cur === book && m.s?.pages) refreshPager(m.s.pages); },
        key: m => { if (m.key === 'Escape') leaveReading(); else if (m.key === 'PageDown' || m.key === 'PageUp') turnReaderPage(m.key === 'PageDown' ? 1 : -1); }
      });
      fr._restoredBook = false;
      fr.src = A.libframe.src(url); addRecent(url, cur.t); try { A.fav.visit(url, cur.t); } catch (e) { } favState(); return;
    }
    fr.removeAttribute('sandbox'); fr.lf = null; fr._lfh = {};
    fr.onload = () => {
      try {
        if (cur !== book) return;
        const d = fr.contentDocument;
        if (d?.location?.href === 'about:blank') return;
        book.ready = true;
        A.todayWidgets?.rememberBook(bookTarget(book));
        if (!d?.head || !/html/i.test(d.contentType || 'text/html') || /\.pdf($|\?)/i.test(url)) return;
        const st = d.createElement('style');
        st.textContent = A.lib?.dark?.() || 'html,body{background:#0e1016!important;color:#dfe4f7!important}a{color:#a99bff!important}';
        d.head.appendChild(st);
        d.addEventListener('keydown', event => {
          if (event.key === 'Escape') leaveReading();
          if (/^Page(?:Up|Down)$/.test(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey && !event.target.closest?.('input,textarea,select,[contenteditable]')) {
            event.preventDefault(); turnReaderPage(event.key === 'PageDown' ? 1 : -1);
          }
        });
        fr.contentWindow.addEventListener('scroll', () => { if (cur === book) refreshPager(window.MoundshroudBookText.turnPage(fr.contentWindow, 0)); }, { passive: true });
        if (spot) A.bm.restore(fr, spot);
        A.bm.track(fr, url);
        updatePager(); resumeDiscussion();
      } catch (e) { }
    };
    fr.src = url; addRecent(url, cur.t); try { A.fav.visit(url, cur.t); } catch (e) { } favState();
  }

  function refreshPager(pages) {
    if (!pages || !reading || $('lyread').style.display !== 'flex') return;
    const info = A.bookIndex?.wikiBook($('lyframe')._url || cur.u);
    $('lypages').hidden = false;
    $('lypagenum').textContent = 'Page ' + pages.page + ' of ' + pages.pages;
    $('lyprevpage').disabled = pages.atStart && (!info || info.root === info.url || cur.noPrevious);
    $('lynextpage').disabled = pages.atEnd && (!info || cur.noNext);
  }

  async function turnReaderPage(direction) {
    if (!reading || $('lypages').hidden || cur.turning || A.librarian?.isOpen?.()) return;
    const book = cur, frame = $('lyframe');
    book.turning = true;
    try {
      const pages = frame.lf ? await frame.lf.bookPage(direction) : window.MoundshroudBookText.turnPage(frame.contentWindow, direction);
      if (!pages || cur !== book) return;
      if (pages.atBoundary) {
        const next = await A.bookIndex?.neighbor(frame._url || book.u, direction);
        if (cur !== book || $('lyread').style.display !== 'flex') return;
        if (next) return read(next, book.t, { bookKey: book.key, endPage: direction < 0, pageTurns: true });
        if (direction < 0) book.noPrevious = true; else book.noNext = true;
      }
      refreshPager(pages);
    } catch (e) { A.toast('Could not turn to that page.'); }
    finally { book.turning = false; }
  }
  const favState = () => { const b = $('lyrfav'); if (b) b.textContent = A.fav && A.fav.has(cur.u) ? '⭐ Favorited' : '☆ Favorite'; };
  $('lyrfav').onclick = () => { if (!cur.u) return; A.fav.toggle({ u: cur.u, t: cur.t, k: 'page' }); favState(); };
  function bookTarget(book, spot) {
    const frame = $('lyframe');
    let url = frame._url || book.u;
    if (!frame.lf && book.ready) {
      try {
        const loc = frame.contentDocument?.location;
        if (loc?.pathname && loc.pathname !== '/') url = loc.pathname + loc.search + loc.hash;
      } catch (error) {}
    }
    return { kind: 'book', key: book.key, title: book.t, url, spot };
  }
  function rememberPinnedBook() {
    if (!cur.ready || $('lyread').style.display !== 'flex' || !A.todayWidgets?.hasPin('book', cur.key)) return;
    const spot = A.bm.snap($('lyframe'));
    if (spot) A.todayWidgets.rememberBook(bookTarget(cur, spot));
  }
  const setTodayButton = () => A.todayWidgets?.pinButton($('lytoday'), 'book', cur.key);
  $('lytoday').onclick = async () => {
    const button = $('lytoday'), frame = $('lyframe'), book = cur;
    if (!book.key) return;
    if (A.todayWidgets.hasPin('book', book.key)) { A.todayWidgets.togglePin(bookTarget(book)); return; }
    button.disabled = true;
    try {
      const spot = book.ready ? await (frame.lf?.snap() || A.bm.snap(frame)) : null;
      if (cur === book && $('lyread').style.display === 'flex') A.todayWidgets.togglePin(bookTarget(book, spot));
    } catch (error) { A.toast(error.message || 'Could not pin this book.'); }
    finally { setTodayButton(); }
  };
  A.on('today:pins', setTodayButton);
  A.on('tab:hide', tab => { if (tab === 'lib' || (tab === 'home' && A.todayWidgets?.isLive('lib'))) rememberPinnedBook(); });
  window.addEventListener('beforeunload', () => { if (A.cur === 'lib' || A.todayWidgets?.isLive('lib')) rememberPinnedBook(); });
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
  async function discussReading(savedDiscussion, rememberOnly = false) {
    if (!A.librarian?.discuss || !reading || $('lyread').style.display === 'none') return;
    const fr = $('lyframe'), book = cur;
    if ($('lyrask').disabled) return;
    $('lyrask').disabled = true;
    try {
      const snapshot = A.libframe.isLib(book.u) ? await fr.lf?.bookText(!rememberOnly) : {
        url: book.u, content: window.MoundshroudBookText?.capture(fr.contentWindow, !rememberOnly), spot: A.bm.snap(fr)
      };
      if (cur !== book || $('lyread').style.display === 'none') return;
      if (!snapshot?.content?.blocks?.length) {
        if (!rememberOnly) A.toast('Open a book with readable text and wait for the page to load.');
        return;
      }
      const content = savedDiscussion ? window.MoundshroudBookText.resume(snapshot.content, savedDiscussion.place) : snapshot.content;
      if (!content) return A.toast('The saved boundary could not be matched. Find your place in the reader and choose Discuss this book.');
      const url = snapshot.url || book.u;
      const source = A.bookIndex?.wikiBook(url);
      const key = source?.root || book.key;
      const title = source && key !== book.key ? decodeURIComponent(key.split('/').at(-1)).replace(/_/g, ' ') : book.t;
      const details = { key, title, url, spot: savedDiscussion?.spot || snapshot.spot };
      if (rememberOnly) A.librarian.remember(details, content);
      else A.librarian.discuss(details, content);
    } catch (e) { if (!rememberOnly) A.toast('The Librarian couldn’t read this book’s text.'); }
    finally { $('lyrask').disabled = false; }
  }
  async function leaveReading() {
    const book = cur;
    if (reading && $('lyread').style.display === 'flex' && A.librarian?.hasDiscussion(book.key)) await discussReading(null, true);
    if (cur === book) home();
  }
  $('lyrask').onclick = () => discussReading();
  function openShelf(name) { if (A[name]?.open) { closeViews(); A[name].open(); } }
  $('lyhome').onclick = $('lyback').onclick = leaveReading;
  $('lybback').onclick = $('lytback').onclick = home;
  $('lybi').onclick = () => openBible(); $('lytl').onclick = openTimeline; $('lyc').onclick = () => openShelf('classics'); $('lylib').onclick = () => reading && $('lyread').style.display === 'flex' ? discussReading() : openShelf('librarian'); $('lywb').onclick = () => openShelf('wikibooks'); $('lyb').onclick = () => openShelf('chessbooks'); $('lyopb').onclick = () => openShelf('opsecBible'); $('lyf').onclick = () => A.fav.open('all');
  document.addEventListener('favchange', favState);
  A.library = { read, home, recentBooks: recent, bible: openBible, timeline: openTimeline, openBookmark, reading: () => reading, pending: () => reading ? readerText() : null };
  A.registerTab('lib', 'Library', () => { if (!$('lybody').innerHTML && !reading) home(); });      // not while a page you just opened is showing (it would blank it)
})();
