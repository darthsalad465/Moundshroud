// Wikibooks shelf: search the installed Wikibooks collection, see matching books (grouped from chapter hits) and open one in the Library reader. Lives inside the Library tab.
(() => {
  const root = $('p-lib'); if (!root) return;
  let built = false, token = 0, matches = new Map();
  const SUBJ = [['Programming', 'programming'], ['Python', 'python'], ['Web', 'html css javascript'], ['Computing', 'computer'], ['Math', 'mathematics'], ['Physics', 'physics'], ['Chemistry', 'chemistry'], ['Biology', 'biology'], ['Cooking', 'cookbook'], ['Languages', 'language learning'], ['History', 'history'], ['Electronics', 'electronics'], ['Medicine', 'medicine'], ['Music', 'music'], ['Law', 'law'], ['Business', 'business']];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const recents = () => { try { return JSON.parse(ls.get('wbkrecent', '[]')); } catch (e) { return []; } };
  function build() {
    if (built) return; built = true;
    const ov = document.createElement('div'); ov.id = 'wbk'; ov.style.cssText = 'position:absolute;left:0;right:0;top:var(--lhh,92px);bottom:0;z-index:6;background:var(--bg);display:none;flex-direction:column';
    ov.innerHTML =
      '<div style="padding:10px 14px;border-bottom:1px solid var(--line);flex:none"><div class="row" style="gap:8px;flex-wrap:wrap"><b style="font-size:16px">📘 Wikibooks</b><span class="small mute" id="wbkn"></span><span class="sp"></span><button class="ib" id="wbkx">Close</button></div>' +
      '<div class="row" style="gap:8px;margin-top:8px"><input id="wbkq" type="text" placeholder="Search free textbooks... (try python, algebra, cooking, spanish)" style="flex:1;min-width:200px"><button class="ib" id="wbkgo">Search</button></div><div class="chips" id="wbkc" style="margin-top:8px"></div></div><div class="scroll" id="wbkb" style="flex:1;padding:12px 14px"></div>';
    root.appendChild(ov);
    $('wbkc').innerHTML = SUBJ.map(s => '<span class="chip" data-q="' + s[1] + '">' + s[0] + '</span>').join('');
    $('wbkc').onclick = e => { const c = e.target.closest('[data-q]'); if (c) { $('wbkq').value = c.dataset.q; go(c.dataset.q); } };
    $('wbkq').onkeydown = e => { if (e.key === 'Enter') go($('wbkq').value); };
    $('wbkgo').onclick = () => go($('wbkq').value); $('wbkx').onclick = close;
    A.bookPreview?.attach($('wbkb'), '.wr', card => ({ title: card.dataset.t, shelf: 'Wikibooks', url: card.dataset.u, lookup: true, chapters: matches.get(card.dataset.u)?.chapters,
      open: (resume, options) => openBook(card.dataset.u, card.dataset.t, !!resume, options) }));
    $('wbkb').onclick = e => { const r = e.target.closest('[data-u]'); if (!r) return; openBook(r.dataset.u, r.dataset.t); };
  }
  const row = b => '<div class="wr bs-slot" tabindex="0" role="group" aria-label="' + esc(b.book) + '" data-u="' + esc(b.link) + '" data-t="' + esc(b.book) + '">' + A.bookStage.spine(b.book) +
    '<div class="bs-tools">' + A.bookPreview.details(b.book) + '</div></div>';
  function home() {
    const r = recents();
    matches = new Map();
    $('wbkn').textContent = ''; $('wbkb').innerHTML = '<div style="max-width:640px;margin:20px 0"><h3 style="margin:0 0 6px">Free open textbooks</h3><div class="mute" style="line-height:1.55">Search Wikibooks by title or pick a subject.</div></div>' + (r.length ? '<h3>Recently opened</h3><div class="bs-shelves">' + r.map(b => row({ link: b.u, book: b.t })).join('') + '</div>' : '');
  }
  async function go(q) {
    A.bookPreview?.close();
    q = String(q || '').trim(); if (!q) return home(); const my = ++token, b = $('wbkb');
    b.innerHTML = '<p class="mute" style="text-align:center;margin-top:40px">Searching Wikibooks...</p>';
    let d; try { d = await A.api('/api/lib/wikibooks?q=' + encodeURIComponent(q)); } catch (e) { d = { error: String(e.message || e) }; }
    if (my !== token) return;
    if (d.installed === false) { b.innerHTML = '<div style="max-width:520px;margin:40px auto;text-align:center"><div style="font-size:42px">📘</div><h3>Wikibooks is not installed</h3><p class="mute">Get it from Prepare &rarr; Stock up &rarr; Wikibooks, then close and reopen Moundshroud.</p></div>'; $('wbkn').textContent = ''; return; }
    if (d.up === false || d.error) { b.innerHTML = '<p class="mute" style="text-align:center;margin-top:40px">The offline library is not running yet. Try again in a moment.</p>'; return; }
    const l = d.books || []; matches = new Map(l.map(book => [book.link, book])); $('wbkn').textContent = l.length + ' book' + (l.length === 1 ? '' : 's');
    b.innerHTML = l.length ? '<div class="bs-shelves">' + l.map(row).join('') + '</div>' : '<p class="mute" style="text-align:center;margin-top:40px">No book matches "' + esc(q) + '". Try one or two simpler words.</p>';
    b.scrollTop = 0;
  }
  function openBook(u, t, resume = false, options) { const r = [{ u, t }].concat(recents().filter(x => x.u !== u)).slice(0, 12); ls.set('wbkrecent', JSON.stringify(r)); close(); A.library.read(u, t, { resume, ...options }); }
  function open(q) { A.showTab('lib'); build(); try { A.classics && A.classics.close(); } catch (e) { } $('wbk').style.display = 'flex'; if (q) { $('wbkq').value = q; go(q); } else if (!$('wbkq').value) home(); setTimeout(() => $('wbkq').focus(), 50); }
  function close() { const ov = $('wbk'); if (ov?.style.display === 'flex') { A.bookPreview?.close(); ov.style.display = 'none'; } }
  A.wikibooks = { open, close, isOpen: () => !!$('wbk') && $('wbk').style.display !== 'none' };
})();
