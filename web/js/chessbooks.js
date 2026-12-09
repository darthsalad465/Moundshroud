// Chess books shelf inside the Library tab: public-domain chess books stored on this PC (nomad/chessbooks), with covers, search and filters.
(() => {
  const root = $('p-lib'); let data = null, built = false, list = [];
  const BASE = () => window.CHESSBOOKS_BASE || '/chessbooks/';
  const st = { q: '', level: '', topic: '', fav: false };
  const favs = () => { try { return new Set(JSON.parse(ls.get('cbfav', '[]'))); } catch (e) { return new Set(); } };
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'All levels'];

  function build() {
    if (built) return; built = true;
    const ov = document.createElement('div'); ov.id = 'cbk'; ov.style.cssText = 'position:absolute;left:0;right:0;top:var(--lhh,92px);bottom:0;z-index:7;background:var(--bg);display:none;flex-direction:column';
    ov.innerHTML =
      '<div style="padding:10px 14px;border-bottom:1px solid var(--line);flex:none"><div class="row" style="gap:8px;flex-wrap:wrap"><b style="font-size:16px">♟ Chess books</b><span class="small mute" id="cbn"></span><span class="sp"></span>' + (A.chessMode ? A.chessMode.switchHtml() : '') + '<button class="ib" id="cbx">Close</button></div>' +
      '<div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><input id="cbq" type="text" placeholder="Search by title, author or topic... (try Capablanca, openings, endgame)" style="flex:1;min-width:220px"></div><div class="chips" id="cbc" style="margin-top:8px"></div></div><div class="scroll" id="cbb" data-focus="read" style="flex:1;padding:12px 14px"></div>';
    root.appendChild(ov);
    const q = $('cbq'); let t = null; q.oninput = () => { clearTimeout(t); t = setTimeout(() => { st.q = q.value; refresh(); }, 120); };
    $('cbx').onclick = close;
    $('cbc').onclick = e => { const c = e.target.closest('[data-k]'); if (!c) return; const k = c.dataset.k, v = c.dataset.v || ''; if (k === 'level') st.level = st.level === v ? '' : v; else if (k === 'topic') st.topic = st.topic === v ? '' : v; else if (k === 'fav') st.fav = !st.fav; else if (k === 'all') { st.level = st.topic = ''; st.fav = false; st.q = ''; q.value = ''; } refresh(); };
    A.bookPreview?.attach($('cbb'), '.bk', card => {
      const book = data?.books[+card.dataset.i];
      return book && { title: book.title, author: book.author, shelf: 'Chess books', category: book.topic, year: book.year,
        level: book.level, blurb: book.desc, cover: book.cover ? BASE() + book.id + '/' + book.cover : '',
        url: BASE() + book.id + '/' + book.file, open: (resume, options) => openBook(book, !!resume, options) };
    });
    $('cbb').onclick = e => {
      const s = e.target.closest('.st'); if (s) { e.stopPropagation(); const id = s.dataset.id, f = favs(); f.has(id) ? f.delete(id) : f.add(id); ls.set('cbfav', JSON.stringify([...f])); s.classList.toggle('on', f.has(id)); s.textContent = f.has(id) ? '★' : '☆'; if (st.fav) refresh(); else chips(); return; }
      const c = e.target.closest('.bk'); if (c) openBook(data.books[+c.dataset.i]);
    };
  }
  async function load() { if (data) return data; try { const r = await fetch(BASE() + 'index.json'); data = { books: r.ok ? await r.json() : [] }; } catch (e) { data = { books: [] }; } try { const gone = new Set(await (await fetch('/api/chessbooks/missing')).json()); if (gone.size) data.books = data.books.filter(b => !gone.has(b.id)); } catch (e) { }   /* a book Fianchetto removed (moved to _removed) leaves the shelf too */ data.books.forEach(b => { b.k = norm([b.title, b.author, b.topic, b.level, b.desc, b.year].join(' ')); }); return data; }
  function filter() { const f = favs(), w = norm(st.q).split(/\s+/).filter(Boolean); return data.books.filter(b => (!st.level || b.level === st.level) && (!st.topic || b.topic === st.topic) && (!st.fav || f.has(b.id)) && w.every(x => b.k.includes(x))); }
  function chips() {
    const lv = LEVELS.filter(l => data.books.some(b => b.level === l)), tp = [...new Set(data.books.map(b => b.topic))].sort(), f = favs().size, on = 'background:var(--acc);color:var(--onacc);border-color:var(--acc)';
    $('cbc').innerHTML = '<span class="chip" data-k="all">All</span>' + lv.map(l => '<span class="chip" data-k="level" data-v="' + l + '" style="' + (st.level === l ? on : '') + '">' + l + '</span>').join('') + '<span class="mute small" style="align-self:center">|</span>' + tp.map(t => '<span class="chip" data-k="topic" data-v="' + esc(t) + '" style="' + (st.topic === t ? on : '') + '">' + esc(t) + '</span>').join('') + '<span class="chip" data-k="fav" style="' + (st.fav ? on : '') + '">★ My shelf ' + f + '</span>';
  }
function refresh() {
    A.bookPreview?.close();
    chips(); const b = $('cbb'); b.scrollTop = 0;
    if (!data.books.length) { b.innerHTML = '<div style="max-width:520px;margin:40px auto;text-align:center"><div style="font-size:42px">♟</div><h3>No chess books installed yet</h3><p class="mute">The books live in the <b>nomad\\chessbooks</b> folder inside Moundshroud. If you just added them, close and reopen Moundshroud.</p></div>'; $('cbn').textContent = ''; return; }
    list = filter(); $('cbn').textContent = list.length + ' of ' + data.books.length + ' books · free public-domain texts, stored on this PC';
    if (!list.length) { b.innerHTML = '<p class="mute" style="text-align:center;margin-top:40px">Nothing matches. Try fewer words.</p>'; return; }
    const f = favs();
    b.innerHTML = '<div class="bs-shelves">' + list.map(book => {
      const favourite = f.has(book.id);
      return '<div class="bk bs-slot" data-i="' + data.books.indexOf(book) + '" tabindex="0" role="group" aria-label="' + esc([book.title, book.author].filter(Boolean).join(', ')) + '">' +
        A.bookStage.spine(book.title, book.author) + '<div class="bs-tools"><button class="st' + (favourite ? ' on' : '') + '" data-id="' + esc(book.id) + '" title="Add to My shelf">' + (favourite ? '★' : '☆') + '</button>' + A.bookPreview.details(book.title) + '</div></div>';
    }).join('') + '</div>';
  }
  function openBook(b, resume = false, options) { if (!b) return; close(); try { window.ChessAch && ChessAch.event('book', { id: b.id }); } catch (e) { } if (A.chessMode && A.chessMode.get() === 'fianchetto') return A.chessMode.openBook(b.id, b.title);   /* Fianchetto mode: its reader, where printed moves and games play on a board */ if (/\.pdf$/i.test(b.file || '') && A.chessMode) return A.chessMode.openPdf(BASE() + b.id + '/' + b.file, b.title); A.library.read(BASE() + b.id + '/' + b.file, b.title, { resume, ...options }); }
  async function open() { A.showTab('lib'); build(); const ov = $('cbk'); ov.style.display = 'flex'; $('cbb').innerHTML = '<p class="mute" style="text-align:center;margin-top:40px">Loading the shelf...</p>'; await load(); refresh(); setTimeout(() => $('cbq').focus(), 50); }
  function close() { const ov = $('cbk'); if (ov?.style.display === 'flex') { A.bookPreview?.close(); ov.style.display = 'none'; } }
  A.chessbooks = { open, close, isOpen: () => !!$('cbk') && $('cbk').style.display !== 'none', count: async () => (await load()).books.length };
})();
