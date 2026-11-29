// Your chess library: a bookshelf (search, favourites, folders) and a reader for PDF, HTML and text books kept in the books\ folder.
// Also provides A.chessbooks, which the chess pages (Books tab, Mini-games) call.
(() => {
  const root = $('p-library'); let data = null, dir = '', view = 'shelf';
  const st = { q: '', fav: false, folder: '' }; let gl = [], dragI = -1;
  const H = window.Hotkeys;   // shared key list; the shelf works without it
  if (H) { H.def('library', 'search', 'Search the shelf', '/'); H.def('library', 'open', 'Open the first book (in the search box)', 'Enter');
    document.addEventListener('keydown', e => { const i = $('cbq'); if (i && i.offsetParent && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName) && H.match(e, 'library', 'search')) { e.preventDefault(); i.focus(); } }); }
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const hue = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
  const favs = () => { try { const s = ls.get('cbfav', '[]'); if (typeof s === 'string') return new Set(JSON.parse(s)); } catch (e) { } return new Set(); };
  const pos = () => { try { const s = ls.get('cbpos', '{}'); if (typeof s === 'string') return JSON.parse(s); } catch (e) { } return {}; };
  const jget = (k, d) => { try { const s = ls.get(k, d); if (typeof s === 'string') return JSON.parse(s); } catch (e) { } return JSON.parse(d); };
  /* the same book under two titles? One rule for the reading list, Recommendations and Get books (pure; tools/bookgroup-test.js). Ignores case, accents, punctuation, "(…)", a leading "The", a trailing "series" / "v2" / "1 and 2".
     "A / B" is two titles. Equal titles match. A shorter title claims a longer one only as a run of words inside it (2+ words, one of them not a general chess word), as its first 4+ words, or with all its words inside it in any order and 2+ of them not general.
     So "Chess Strategy" does not claim "Secrets of Modern Chess Strategy". An author named on both sides (the author field or the brackets) must share a name. x.a = the author, when known. */
  const rkey = s => ' ' + norm(s).replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim().replace(/^the /, '') + ' ';   // groups Get books search results by title
  const STOPW = new Set('the a an of in at on to for and with from by'.split(' ')), GENW = new Set([...STOPW].concat('chess strategy tactics opening openings ending endings endgame endgames middlegame training play positional game games best book guide course manual complete modern practical my your how'.split(' ')));
  const bwords = s => norm(s).replace(/['’`]/g, '').replace(/\bend game/g, 'endgame').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
  const memo = f => { const m = new Map(); return (s, a) => { const k = s + '\n' + (a || ''); let v = m.get(k); if (v === undefined) m.set(k, v = f(s, a)); return v; }; };   // Get books asks for every row against every shelf book on each redraw
  const talts = memo(t => { const p = String(t || '').replace(/\([^)]*\)/g, ' ').split(' / ').map(x => { const w = bwords(x.replace(/\s\d+\s*(?:and|&|–|-)\s*\d+\.?\s*$/, '')); if (w[0] === 'the') w.shift(); while (w.length > 1 && /^(series|v\d+)$/.test(w[w.length - 1])) w.pop(); return w; }).filter(w => w.length);
    if (p.length > 1 && p[0].length === 1 && p[p.length - 1].length > 1) p.push(p[0].concat(p[p.length - 1].slice(1))); return p; });   // "Positional / Dynamic Decision Making" is also "Positional Decision Making"
  const tauth = memo((t, a) => new Set(bwords([a || ''].concat((String(t || '').match(/\(([^)]*)\)/g) || []).filter(b => !/\d|\b(text|sample|volumes?|edition|summary|endings)\b/i.test(b))).join(' ')).filter(w => w.length > 2 && !/^(and|unknown|various|anonymous)$/.test(w))));
  const ALIAS = { 'yusupovs series': 'Build Up Your Chess / Boost Your Chess / Chess Evolution (Yusupov)', 'my life and games tal': 'The Life and Games of Mikhail Tal (Tal)' }, ali = x => { const t = ALIAS[bwords(x.t).join(' ')]; return t ? { t, a: x.a } : x; };   // a list entry that names a series, or the book by another title
  const claims = (a, b) => { if (a.length === b.length) return a.join(' ') === b.join(' '); if (a.length < 2) return false; const d = a.filter(w => !GENW.has(w)).length;
    return (d >= 1 && (' ' + b.join(' ') + ' ').includes(' ' + a.join(' ') + ' ')) || (a.length >= 4 && b.slice(0, a.length).join(' ') === a.join(' ')) || (d >= 2 && a.every(w => STOPW.has(w) || b.includes(w))); };   // 4+ general words count only as the start ("My Best Games of Chess" is not "Anand: My Best Games of Chess")
  const sameBook = (x, y) => { x = ali(x); y = ali(y); const ax = tauth(x.t, x.a), ay = tauth(y.t, y.a); if (ax.size && ay.size && ![...ax].some(w => ay.has(w))) return false;
    const cut = (w, au) => { const r = w.filter(v => !au.has(v)); return r.length ? r : w; }, X = talts(x.t).map(w => cut(w, ay)), Y = talts(y.t).map(w => cut(w, ax));   // the other side's author inside a title ("Shereshevsky Endgame Strategy") is not part of the title
    return X.some(p => Y.some(q => p.length <= q.length ? claims(p, q) : claims(q, p))); };
  const onList = (title, L, author) => L.some(x => sameBook({ t: title, a: author }, x));
  /* is a copy of this title on the shelf? groups = the shelf (group()), any copy counts */
  const owned = (t, groups, author) => groups.some(g => g.items.some(c => sameBook({ t: c.title, a: c.author }, { t, a: author })));
  /* reading list state (pure; tools/bookgroup-test.js): owned = a shelf book with a matching title, read = ticked or 95%+ read. rd(ids) gives the reading record. */
  const listState = (L, groups, rd) => L.map((x, k) => { const m = groups.filter(g => owned(x.t, [g], x.a)), g = m[0] || null, ids = [].concat(...m.map(g => g.items.map(c => c.id))), r = g ? rd(ids) : null; return { x, k, g, ids, r, read: !!x.done || !!(r && r.pct >= 95) }; });   // every matching shelf book counts (a PDF and its unjoined converted copy)
  const nextStudy = S => S.find(s => s.g && !s.read) || null;
  const rdGet = id => { try { return (window.ChessApp && ChessApp.store.get('bookread:' + id, null)) || null; } catch (e) { return null; } };
  const readOf = ids => ids.map(rdGet).filter(Boolean).sort((a, b) => (b.pct || 0) - (a.pct || 0))[0] || null;   // the copy read furthest
  /* progress bar with each copy's bookmarks as ticks (block index of nb blocks, or scroll px of height h, both saved by book-reader.js) */
  /* page marks sit at page / pages (pdf-reader.js), a mark in a PDF text section at its place inside the section's pages (bookread:<id>~s<k> = { from, to, of, nb }) */
  const pbar = (ids, sm) => { const r = readOf(ids) || {}, p = r.pct || 0; let t = '';
    const tick = (f, m) => { if (f == null || !(f >= 0)) return; const d = BookMarks.kind(m.kind); t += '<span title="' + esc(m.label || d.label) + '" style="position:absolute;top:-3px;bottom:-3px;width:3px;border-radius:1px;left:calc(' + Math.min(100, Math.round(f * 100)) + '% - 1px);background:' + esc(d.color) + '"></span>'; };
    try { if (window.BookMarks) { ids.forEach(id => { const q = rdGet(id) || {}; BookMarks.list(id).forEach(m => tick(m.page && q.pages ? (m.page - 1) / q.pages : m.bi != null && q.nb ? m.bi / q.nb : m.y != null && q.h ? m.y / q.h : null, m)); });
      (sm || BookMarks.all()).filter(x => /~s\d+$/.test(x.bookId) && ids.includes(x.bookId.replace(/~s\d+$/, ''))).forEach(x => { const q = rdGet(x.bookId) || {}; if (q.of && q.nb && x.mark.bi != null) tick((q.from - 1 + x.mark.bi / q.nb * (q.to - q.from + 1)) / q.of, x.mark); }); } } catch (e) { }
    return '<span title="' + p + '% read" style="position:relative;display:block;height:6px;border-radius:3px;background:var(--line);margin-top:5px"><span style="display:block;height:100%;width:' + p + '%;background:var(--acc);border-radius:3px"></span>' + t + '</span>'; };
  /* ready-made folders: a new book (one never filed, by you or by this) goes into the first that its title + topic fits; none = it stays loose. Pure; tools/bookgroup-test.js */
  const CATS = [['Endgames', /\bend ?games?\b|\bendings?\b|\bstudies\b/], ['Puzzles & tactics', /puzzle|tactic|combination|exercise|woodpecker|calculation|\bproblems?\b|\bmates?\b|checkmate|invisible chess|spectacular/],
    ['Openings', /opening|gambit|repertoire|sicilian|caro ?kann|french defen|king s indian|nimzo ?indian|ruy lopez|london system|petroff|petrov|grunfeld|benoni|najdorf|catalan|\bpirc\b|slav defen|dutch defen|scandinavian defen/],
    ['Game collections', /best games|memorable games|games of|life and games|predecessors|half a century|masters of the chess ?board|move by move|tournament book|chess career|tournament.{0,12}\b(1[89]|20)\d\d\b/],
    ['Training & thinking', /\bthink|training|instructor|manual of chess|\blessons?\b|build up your chess|potential|skills|deadly|practical chess|common sense|resources|analy[sz]e|teaches/],
    ['Strategy', /strateg|positional|middlegame|structure|\bsystem\b|reassess|amateur|primer|fundamental|planning|\bpawns?\b|perfect your chess|attack|simple chess/]];
  const autoCat = b => { const k = ' ' + norm([b.title, b.topic].join(' ')).replace(/['’]/g, ' ').replace(/[^a-z0-9]+/g, ' ') + ' '; const c = CATS.find(x => x[1].test(k) && !(x[0] === 'Openings' && /middlegame/.test(k))); return c ? c[0] : null; };   // "Opening and Middlegame" is not an opening book
  /* a book the server retitled from its file (c.was = the listed title): the ready-made folder to move it to, once, if it still sits where its old title filed it; else null */
  const refileTo = (c, F) => { if (!c.was || (F.moved || {})[c.id]) return null; const o = autoCat({ title: c.was, topic: c.topic }), n = autoCat(c), fo = F.folders.find(x => x.id === F.books[c.id]); return n && n !== o && fo && fo.name === o ? n : null; };
  const listFirst = (arr, L) => L.length ? arr.map(c => (c.onl = onList(c.title, L), c)).sort((a, b) => b.onl - a.onl) : arr;
  const joins = () => jget('cbjoin', '{}'), fold = () => { const f = jget('cbfold', '{}'); return { folders: f.folders || [], books: f.books || {}, made: f.made || [], moved: f.moved || {}, tt: f.tt }; };   // books[id] = '' : you took it out of a folder (auto-sort leaves it); made: ready-made folders already made once
  /* copies of one book share a key: cleaned title + author surname. Format words are cut only from the END of the title. */
  const FMT = /(?:[\s._,(\[-])+(?:\(\d+\)|\[\d+\]|pdf|epub|html?|txt|converted|copy(?:[\s._-]*\d+)?|text|test|v\d+)[)\]]?\s*$/;   // also the converter's "text" copy, "copy 2", "v2", "v3 test": all one book (Nov 18)
  /* the best copy shows as the card: highest score = saved boards + the move lines that play under them (the server list gives it from positions.json as item.score; bookpos:<id> for boards saved on this device; no book loaded), ties the newest (item.mtime if the list has one), then list order. Pure: n(item) gives the score. Returns a new array, best first. */
  const copyScore = o => Object.values(o || {}).reduce((s, p) => s + (p && p.fen && !p.interim ? 1 + Math.max(0, (p.lines || 0) - (p.bad || 0)) : 0), 0);   // the same sum as copyScore in server.js
  const bestFirst = (items, n) => items.map((b, i) => ({ b, i, n: n(b), m: b.mtime || 0 })).sort((x, y) => y.n - x.n || y.m - x.m || x.i - y.i).map(x => x.b);
  const boardsOf = b => { let n = 0; try { n = copyScore(window.ChessApp && ChessApp.store.get('bookpos:' + b.id, {})); } catch (e) { } return Math.max(n, b.score || 0); };
  const stripFmt = t => { let s = norm(t).replace(/['’`]/g, ' '), p; do { p = s; s = s.replace(FMT, ''); } while (s !== p); return s; }, tidyT = s => s.replace(/[^a-z0-9]+/g, ' ').trim().replace(/^(the|a|an) /, '');
  const cleanTitle = t => tidyT(stripFmt(t));
  const surname = a => { a = norm(a); const w = (a.includes(',') ? a.split(',')[0] : a.replace(/[^a-z0-9 ]/g, ' ').trim().split(/\s+/).pop()) || ''; return w.replace(/[^a-z0-9]/g, ''); };
  const oldKey = b => cleanTitle(b.title) + '|' + surname(b.author);   // the key before Nov 18: joins saved in cbjoin may still hold it
  /* Nov 18 (Leif opened "Pawn Structure Chess (Soltis)", got the PDF and no way to its converted copy "Pawn Structure Chess"): with no author given, a name in brackets at the end of the title (up to 3 words, no digits: how the shelf's PDFs are named) is the author. */
  const groupKey = b => { const a = surname(b.author), s = stripFmt(b.title).trim(), m = /^(.*\S)\s*\(([^()\d]{2,40})\)$/.exec(s), n = m && tidyT(m[1]) && m[2].trim().split(/\s+/).length <= 3 ? surname(m[2]) : ''; return n && (!a || a === n) ? tidyT(m[1]) + '|' + n : tidyT(s) + '|' + a; };   // an author given and another name in the brackets: the brackets stay part of the title
  const group = (list, jn) => {
    const m = new Map(), was = new Map(); (list || []).forEach(b => { const o = oldKey(b), k = groupKey(b); if (o !== k) was.set(o, k); });
    (list || []).forEach(b => { let k = (jn || {})[b.id] || groupKey(b); if (was.has(k)) k = was.get(k); if (!m.has(k)) m.set(k, { key: k, items: [] }); m.get(k).items.push(b); });
    /* a copy with no author ("Title": what the converter names its book) joins the one book of that title that has an author ("Title (Soltis)"); two authors for one title, or a copy you split off: it stays alone */
    const parts = k => { const i = k.lastIndexOf('|'); return i > 0 ? [k.slice(0, i), k.slice(i + 1)] : null; }, one = new Map();
    m.forEach((g, k) => { const p = parts(k); if (p && p[1]) one.set(p[0], one.has(p[0]) ? null : k); });
    [...m.keys()].forEach(k => { const p = parts(k), to = p && !p[1] ? one.get(p[0]) : null; if (to) { const g = m.get(k); m.get(to).items.push(...g.items); m.delete(k); } });
    return [...m.values()]; };
  const url = b => b.blobUrl || '/books/' + b.path.split('/').map(encodeURIComponent).join('/');

  /* Books get smaller by themselves (Leif, Nov 15: "seamlessly ... autocompressing" is good): when the shelf is new or has changed, the program is asked to shrink every book not done yet, in the background, with the same pixels (server: /api/books/space {auto:1}). Off: the switch in the Space window. Never from a test browser (a bench must not rewrite the books). */
  const autoOn = () => { try { return ChessApp.store.get('books:autosmall', true) !== false; } catch (e) { return true; } };
  function autoSmall() { const k = data.map(b => b.id).join(); if (!dir || k === autoSmall.k || !autoOn() || navigator.webdriver) return; autoSmall.k = k; return fetch('/api/books/space', { method: 'POST', body: JSON.stringify({ auto: 1 }) }).catch(() => { }); }
  async function load(force) {
    if (data && !force) return data;
    try { const j = await (await fetch('/api/books')).json(); data = j.books || []; dir = j.dir || ''; autoSmall(); }
    catch (e) { try { const j = await (await fetch('/books/books.json')).json(); data = j.books || []; } catch (e2) { data = []; } }   /* no server: the list written by node server.js --build */
    try { if (window.PdfConvert) data = data.concat(await PdfConvert.list()); } catch (e) { }   /* books converted in the app and kept on this device */
    data.forEach(b => { b.k = norm([b.title, b.author, b.topic, b.level, b.desc, b.year].join(' ')); });
    try { ls.set('cbfav', JSON.stringify([...favs()])); ls.set('cbpos', JSON.stringify(pos())); }
    catch (e) { if (e.name === 'QuotaExceededError' && window.A && A.toast) A.toast('Storage is full. Some data could not be saved.', 4000); }   /* a full storage must never stop the shelf from showing */
    return data;
  }
  /* drop targets: a folder chip or folder tile, or the temporary "No folder" chip while dragging a book */
  const dropT = e => dragI >= 0 && e.target.closest && e.target.closest('[data-k="folder"],[data-k="nofold"],.fdt');
  const dropFid = t => t.dataset.k === 'nofold' ? '' : t.dataset.k === 'folder' ? t.dataset.v : t.dataset.fd;
  function dragTargets(el) {
    el.addEventListener('dragover', e => { const t = dropT(e); if (!t) return; e.preventDefault(); document.querySelectorAll('#p-library .dov').forEach(x => x !== t && x.classList.remove('dov')); t.classList.add('dov'); });
    el.addEventListener('drop', e => { const t = dropT(e); if (!t) return; e.preventDefault(); const g = gl[dragI]; if (g) { setFolder(g, dropFid(t)); A.toast('Folder saved'); shelf(); } });
  }
  const hideF = () => jget('cbhidefold', 'false') === true;
  const compact = () => jget('cbcompact', 'false') === true;   // the shelf as short rows instead of cover cards
  const tilesOn = () => !hideF() && !st.folder && !st.q && !st.fav && fold().folders.length > 0;   // folder tiles sit among the books
  const filter = () => { const f = favs(), fd = fold().books, tl = tilesOn(), w = norm(st.q).split(/\s+/).filter(Boolean); return group(data, joins()).filter(g => g.items.some(b => (!st.fav || f.has(b.id)) && (st.folder ? fd[b.id] === st.folder : !(tl && fd[b.id])) && w.every(x => b.k.includes(x)))).map(g => (g.items = bestFirst(g.items, boardsOf), g)); };   // best copy first = the card

  function autoFile() {
    const F = fold(), made = F.made || [], want = {}; let ch = false;
    const TT = 'Training & thinking';   // once: a book the old rules filed under Strategy moves to the folder added Nov 16, so copies of one book stay together
    group(data, joins()).forEach(g => { if (g.items.some(c => c.id in F.books)) { if (!F.tt) g.items.forEach(c => { const fo = F.folders.find(x => x.id === F.books[c.id]); if (fo && fo.name === 'Strategy' && autoCat(c) === TT) (want[TT] = want[TT] || []).push(c); });
      g.items.forEach(c => { if (!c.was || F.moved[c.id]) return; const n = refileTo(c, F); F.moved[c.id] = 1; ch = true; if (n) (want[n] = want[n] || []).push(c); }); return; } const n = autoCat(g.items[0]); if (n) (want[n] = want[n] || []).push(...g.items); });
    if (!F.tt) { F.tt = 1; ch = true; }
    Object.keys(want).forEach((n, i) => { let fo = F.folders.find(x => x.name === n); if (!fo) { if (made.includes(n)) return; fo = { id: 'fa' + Date.now().toString(36) + i, name: n }; F.folders.push(fo); }
      if (!made.includes(n)) made.push(n); want[n].forEach(c => { F.books[c.id] = fo.id; }); ch = true; });
    if (ch) { F.made = made; ls.set('cbfold', JSON.stringify(F)); }
  }
  function shelf() {
    view = 'shelf'; if (data) try { autoFile(); } catch (e) { }
    const f = favs(), fo = fold().folders;
    const chip = (k, v, label, on) => '<button class="ib' + (on ? ' on' : '') + '" data-k="' + k + '" data-v="' + esc(v) + '">' + esc(label) + '</button>';
    root.innerHTML = '<style>#p-library .bk{background:var(--panel);border:1px solid var(--line);border-radius:12px;overflow:hidden;cursor:pointer;display:flex;flex-direction:column;transition:transform .15s,border-color .15s}#p-library .bk:hover{transform:translateY(-3px);border-color:var(--acc)}' +
      '#p-library .cv{height:130px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;text-align:center;padding:8px;font-size:13px;color:#fff;position:relative}#p-library .cv img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}#p-library .cv.hascv{height:auto;aspect-ratio:3/4}#p-library .cv.hascv .st{background:rgba(0,0,0,.6);border-radius:6px;padding:1px 6px;line-height:1.3}#p-library .st{position:absolute;top:6px;right:8px;font-size:18px;cursor:pointer;z-index:2;color:#ffd75e;text-shadow:0 1px 3px #000}' +
      '#p-library .bi{padding:8px 10px;font-size:12.5px}#p-library .dov{outline:2px solid var(--acc);background:var(--acc);color:#fff}#p-library .bkrow{flex-direction:row;align-items:center;gap:8px;padding:2px 10px;position:relative;font-size:12.5px;border-radius:6px;min-height:26px}#p-library .bkrow:hover{transform:none}#p-library .bkrow .st{position:static;font-size:13px}#p-library .bkrow .bkmg{padding:0 6px;min-height:0;font-size:12px}#p-library .bkrow [title$="% read"]{height:3px!important;margin-top:2px!important}</style>' +
      '<div style="padding:10px 14px;border-bottom:1px solid var(--line);flex:none"><div class="row" style="gap:8px;flex-wrap:wrap"><b style="font-size:16px">📚 Chess library</b><span class="small mute">' + filter().length + ' of ' + group(data, joins()).length + ' books</span><span style="flex:1"></span><button class="ib" id="cbg" title="Download public-domain books into your books folder">➕ Get books</button><button class="ib" id="cba" title="Pick book files on this computer and put them in the books folder">📁 Add books</button><button class="ib" id="cbr" title="Look in the books folder again">↻ Rescan</button>' + (dir ? '<button class="ib" id="cbs" title="See what your books take on disk, make them smaller with no loss, and put removed books back">Space</button>' : '') + (bmN() ? '<button class="ib" id="cbm" title="Your smart bookmarks from all books">🔖 Bookmarks</button>' : '') + '</div>' +
      '<div class="row" style="gap:8px;margin-top:8px"><input id="cbq" type="text" value="' + esc(st.q) + '" placeholder="Search by title, author or topic..." style="flex:1;min-width:200px"></div>' +
      '<div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap" id="cbc">' + chip('fav', '', '★ Favourites' + (f.size ? ' (' + f.size + ')' : ''), st.fav) + fo.map(x => chip('folder', x.id, '📁 ' + x.name, st.folder === x.id)).join('') + (fo.some(x => x.id === st.folder) ? chip('foldmg', '', '⋯', false) : '') + chip('newfold', '', '+ New folder', false) + '<label class="small" style="display:flex;gap:4px;align-items:center;margin-left:4px" title="Show every book on one shelf, no folder tiles"><input type="checkbox" id="cbhf"' + (hideF() ? ' checked' : '') + '> Hide folders</label><label class="small" style="display:flex;gap:4px;align-items:center" title="Books as short rows instead of covers"><input type="checkbox" id="cbcmp"' + (compact() ? ' checked' : '') + '> Compact</label></div></div>' +
      '<div class="scroll" id="cbb" style="flex:1;padding:14px"></div>';
    $('cbg').onclick = getDlg;
    $('cba').onclick = () => {
      const inp = document.createElement('input'); inp.type = 'file'; inp.multiple = true; inp.accept = '.pdf,.epub,.html,.htm,.txt';
      inp.onchange = async () => {
        const files = [...inp.files]; if (!files.length) return; let ok = 0, msg = '';
        for (const f of files) {
          A.toast('Adding ' + f.name + '...');
          try { const r = await fetch('/api/books/add?name=' + encodeURIComponent(f.name), { method: 'POST', body: f }); const j = await r.json().catch(() => ({})); if (r.ok && j.ok) ok++; else msg = j.error || 'Could not add ' + f.name; }
          catch (e) { msg = 'Adding books needs the Fianchetto program running. Without it, put the files in the books folder by hand.'; break; }
        }
        if (ok) { await load(true); shelf(); } A.toast(ok ? ok + ' book' + (ok > 1 ? 's' : '') + ' added to the books folder' + (msg ? '. ' + msg : '') : msg);
      };
      inp.click();
    };
    if ($('cbm')) $('cbm').onclick = () => bmDlg();
    if ($('cbs')) $('cbs').onclick = spaceDlg;
    $('cbr').onclick = () => A.busy($('cbr'), async () => { const bar = A.bar(); try { await load(true); shelf(); } finally { bar.done(); } A.toast(data.length + ' books found'); });
    $('cbq').onkeydown = e => { if (H && H.match(e, 'library', 'open')) { const c = root.querySelector('.bk'); if (c) { e.preventDefault(); c.click(); } } };
    let t = null; $('cbq').oninput = e => { clearTimeout(t); t = setTimeout(() => { st.q = e.target.value; grid(); }, 120); };
    $('cbc').onclick = e => { const c = e.target.closest('[data-k]'); if (!c) return; const k = c.dataset.k, v = c.dataset.v; if (k === 'newfold') return foldDlg(); if (k === 'foldmg') return foldDlg(st.folder); if (k === 'fav') st.fav = !st.fav; else st[k] = st[k] === v ? '' : v; shelf(); };
    dragTargets($('cbc'));
    $('cbhf').onchange = e => { ls.set('cbhidefold', JSON.stringify(e.target.checked)); shelf(); };
    $('cbcmp').onchange = e => { ls.set('cbcompact', JSON.stringify(e.target.checked)); shelf(); };
    grid();
  }

  /* the Get books window: a hand-picked list, the big list (every chess book on Gutenberg + older Internet Archive books), or paste a link.
     The server saves the book into the books folder. */
  /* reads a server answer made of JSON lines: { part } lines go to onPart as they arrive, the last other line is the result (an old server's single JSON works too) */
  const streamJson = async (u, onPart, signal) => {
    const r = await fetch(u, { signal }), rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', last = null;
    const line = t => { if (!t.trim()) return; const o = JSON.parse(t); if (o.part) onPart(o.part); else last = o; };
    for (;;) { const { value, done } = await rd.read(); if (value) buf += dec.decode(value, { stream: true }); let i; while ((i = buf.indexOf('\n')) >= 0) { line(buf.slice(0, i)); buf = buf.slice(i + 1); } if (done) break; }
    line(buf); return last || { ok: false, error: 'The search stopped early.' };
  };
  /* redraws the list but keeps the book at the top of your view where it was, so the list never jumps while results arrive */
  const pin = (l, f) => {
    let sc = l; while (sc && sc.scrollHeight <= sc.clientHeight) sc = sc.parentElement;
    const rows = () => [...l.querySelectorAll('[data-rk]')], top = sc && sc.scrollTop ? sc.getBoundingClientRect().top : null;
    const a = top === null ? null : rows().find(e => e.getBoundingClientRect().bottom > top), k = a && a.dataset.rk, y = a && a.getBoundingClientRect().top;
    f(); if (!a) return; sc.style.overflowAnchor = 'none';   // the browser's own anchoring would move it a second time
    const b = rows().find(e => e.dataset.rk === k); if (b) sc.scrollTop += b.getBoundingClientRect().top - y;
  };
  let gbLast = null, gbBusy = null, gbQ = null, gbQNew = true, gbRun = 0, gbAbort = null;   // gbRun: the newest search; an older one still answering is ignored   // last Get books search: kept until a new search or the app is closed
  async function getDlg() {
    const CA = window.ChessApp; if (CA && !CA.env.online) { A.toast('Online features are off. Turn them on in Settings (round button).', 4500); return; }
    if (jget('cbgbok', 'false') !== true) {   // one-time agreement before any downloading
      A.dlg('<h3 style="margin-top:0">Before you get books</h3><div class="small">Fianchetto comes with no books. You choose what you download, and you are responsible for it.</div><div class="small" style="margin-top:8px"><b>I agree to only download books that are public domain where I live, or that I have the right to download, and not to share or sell copyrighted books.</b></div><div class="row" style="margin-top:12px;justify-content:flex-end;gap:6px"><button class="ib" id="gbna">Cancel</button><button class="pri" id="gbya">I agree</button></div>');
      $('gbna').onclick = A.closeDlg; $('gbya').onclick = () => { ls.set('cbgbok', 'true'); A.closeDlg(); getDlg(); }; return;
    }
    let cat = null, siteL = []; try { const r = await fetch('/api/getbooks/catalog'); if (r.ok) { const j = await r.json(); cat = j.items; siteL = j.sites || []; } } catch (e) { }
    if (!cat) { A.dlg('<h3 style="margin-top:0">Get books</h3><div class="small">Downloading books needs the Fianchetto server (the desktop version). In this version, put book files into your books folder instead.</div><div class="row" style="margin-top:12px;justify-content:flex-end"><button class="ib" id="gbx">Close</button></div>'); $('gbx').onclick = A.closeDlg; return; }
    let poll = null, busy = false, curK = '', curB = null, sr = null, sMsg = '', sFree = false, tab = 'in', extL = [];
    const queue = gbQ || (gbQ = jget('cbgbq', '[]'));   // downloads waiting their turn ({ k, body }); keeps going after the window is closed; saved, so after a reload it carries on when Get books is opened
    const trQ = () => jget('cbgbtr', 'false') === true ? '&tr=1' : '';   // "Other languages too" box, remembered
    const lg = c => c.lang && window.BookTranslate && BookTranslate.LANGS[c.lang] ? BookTranslate.LANGS[c.lang] + ', can be read translated in the app' : '';
    /* gbsites = { off: [site names not searched], hide: [site names whose results are not shown], fmt: any|PDF|EPUB|HTML, how: both|app|link, pref: pdf|epub }; sites() = the user's own added sites */
    const gs = () => Object.assign({ off: [], hide: [], fmt: 'any', how: 'both', pref: 'pdf' }, jget('gbsites', '{}')), gsSet = (k, v) => { const o = gs(); o[k] = v; ls.set('gbsites', JSON.stringify(o)); };
    const hostOf = s => ((String(s).match(/^(?:https?:\/\/)?(?:www\.)?([^\/]+)/i) || [])[1] || '').toLowerCase();
    /* on the shelf already: the server said so, or a shelf book has the same title (other edition, other site) */
    const has = c => c.have || onList(c.title, (data || []).map(b => ({ t: b.title, a: b.author })), c.author);
    const own = c => has(c) ? mute('✓ A copy is on your shelf') + ' ' : '';   // a search result keeps its buttons: you may want this copy too
    const shown = new Set(); let nPop = 0;   // nPop: new rows in this redraw
    const pop = k => { if (shown.has(k)) return ''; shown.add(k); return ' style="animation:cardIn .4s ease-out both;animation-delay:' + Math.min(nPop++, 25) * 40 + 'ms"'; };   // each result fades in once, 30 ms after the one before
    const vis = c => { const g = gs(); if (g.hide.includes(c.site) || (g.mine && has(c))) return false; if (g.how === 'app' && !c.dl) return false; if (g.how === 'link' && c.dl) return false; return g.fmt === 'any' || c.fmt === g.fmt || (c.fmt === 'Page' && g.fmt !== 'HTML'); };
    const K = b => JSON.stringify(b), sites = () => jget('cbgbsites', '[]'), mute = t => '<span class="small mute" style="white-space:nowrap">' + t + '</span>';
    const dlBtn = dl => { const k = K(dl); return k === curK ? mute('Downloading...') : queue.some(x => x.k === k) ? mute('Queued') : '<button class="ib gbb" data-dl="' + esc(k) + '">Download</button>'; };
    const ext = (u, t) => '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(t) + '</a>';
    /* every copy of a book stays its own line (other editions, other sites); copies with the same name sit under one heading */
    /* several books in one result (an Internet Archive item, a web page with PDF links): "Look inside" asks the server when pressed; 2+ books -> "N books inside" and a list, each with its own Download */
    const canIn = c => c.dl && (c.dl.archive || (c.dl.web && c.fmt === 'Page')), insIdx = c => sr ? sr.items.indexOf(c) : -1;
    const lookBtn = c => c._in && c._in.err ? mute('Could not look inside') : c._in && c._in.books && !c._in.books.length ? mute('No book file on this page') : c._in && c._in.books && c._in.books.length === 1 ? mute('Just one book inside') : canIn(c) && !(c._in && c._in.books) ? (c._in && c._in.loading ? mute('Looking inside...') : '<button class="ib" data-in="' + insIdx(c) + '" title="See whether this holds several books">Look inside ▾</button>') : '';
    const inBtn = c => c._in && c._in.books && c._in.books.length > 1 ? '<button class="ib" data-in="' + insIdx(c) + '">' + c._in.books.length + ' books inside ' + (c._in.open ? '▴' : '▾') + '</button>' : '';
    const bkBody = (c, b) => { const P = gs().pref.toUpperCase(), f = b.files.find(x => x.fmt === P) || b.files[0]; return c.dl.archive ? { archive: c.dl.archive, file: f.name, title: b.title } : { web: c.dl.web, file: f.name, title: b.title }; };
    const bkBtn = (c, b, i) => { const k = K(bkBody(c, b)); return b.have ? mute('✓ On your shelf') : k === curK ? mute('Downloading...') : queue.some(x => x.k === k) ? mute('Queued') : '<button class="ib gbb" data-bk="' + insIdx(c) + ',' + i + '">Download</button>'; };
    const pageBtn = c => c._in && c._in.books && c._in.books.length === 1 ? bkBtn(c, c._in.books[0], 0) : lookBtn(c);
    const inList = c => { const s = c._in; if (!s || !s.open || !s.books || s.books.length < 2) return '';
      return '<div style="margin-left:14px;border-left:2px solid var(--line);padding-left:8px">' + s.books.map((b, i) => { const k = K(bkBody(c, b)); return '<div class="row" style="gap:8px;padding:4px 2px"><div style="flex:1;min-width:0" class="small">' + esc(b.title) + '</div>' + b.files.map(f => '<span class="small mute" style="border:1px solid var(--line);border-radius:4px;padding:0 4px">' + esc(f.fmt) + '</span>').join('') + bkBtn(c, b, i) + '</div>'; }).join('') +
        '<div style="padding:4px 2px"><button class="ib" data-bkall="' + insIdx(c) + '">Download all</button></div></div>'; };
    const copy = (c, title, sub) => copy0(c, title, sub) + inList(c);
    const copy0 = (c, title, sub) => '<div class="row" style="gap:8px;padding:6px 2px;' + (sub ? 'margin-left:14px;' : 'border-bottom:1px solid var(--line);') + '"><div style="flex:1;min-width:0">' + title + '<div class="small mute">' + esc([c.author, c.year, c.site + (c.dl ? '' : c.src === 'archive' ? ' (borrow only)' : ''), lg(c)].filter(Boolean).join(' · ')) + '</div></div>' + '<span class="small mute" style="border:1px solid var(--line);border-radius:4px;padding:0 4px;white-space:nowrap" title="' + (c.fmt === 'Page' ? 'A web page: Look inside finds the book files on it' : c.dl ? 'Downloads in the app' : 'Link only: opens on the site') + '">' + esc(c.fmt || 'Link') + '</span>' +
      (c.have ? mute('✓ On your shelf' + (c.freeFrom ? ' (free copy, ' + esc(c.freeFrom) + ')' : '')) : own(c) + (c.dl ? (c.freeFrom ? mute('Free copy on ' + esc(c.freeFrom)) + ' ' : '') + (inBtn(c) || (c.fmt === 'Page' ? pageBtn(c) : dlBtn(c.dl) + lookBtn(c))) +(c.src === 'web' && c.url ? ' <a class="ib" href="' + esc(c.url) + '" target="_blank" rel="noopener" style="white-space:nowrap;text-decoration:none" title="Open this page on ' + esc(c.site) + '">Open site ↗</a>' : '') : '<span class="row" style="gap:4px;flex:none">' + (c.noFree ? mute('No free copy') : c.looking ? mute('Looking...') : '<button class="ib" data-ff="' + sr.items.indexOf(c) + '" title="Look for a free, public-domain copy of this book that can be downloaded">Find free copy</button>') + '<a class="ib" href="' + esc(c.url) + '" target="_blank" rel="noopener" style="white-space:nowrap;text-decoration:none" title="Open this book on ' + esc(c.site) + '">Open site ↗</a></span>')) + '</div>';
    const openCopies = new Set();
    const srow = g => { const onl = g.onl ? ' <span class="small" style="color:var(--acc,#6c6)">📝 On your list</span>' : '';
      if (g.srcs.length === 1) return copy(g.srcs[0], '<b class="small">' + esc(g.srcs[0].title) + '</b>' + onl);
      return '<div style="border-bottom:1px solid var(--line);padding-bottom:4px"><div class="small" style="padding:6px 2px 0"><b>' + esc(g.title) + '</b>' + onl + ' <span class="mute">· ' + (new Set(g.srcs.map(c => c.site)).size > 1 ? 'on ' + new Set(g.srcs.map(c => c.site)).size + ' sites' : g.srcs.length + ' copies') + '</span></div>' + (openCopies.has(g.k) ? g.srcs : g.srcs.slice(0, 1)).map(c => copy(c, c.title === g.title ? '' : '<span class="small">' + esc(c.title) + '</span>', true)).join('') + '<div style="margin-left:14px;padding:2px"><button class="ib" data-oc="' + esc(g.k) + '">' + (openCopies.has(g.k) ? 'Hide other copies ▴' : 'Other copies (' + (g.srcs.length - 1) + ') ▾') + '</button></div></div>'; };
    /* one book = one group (same title + author surname from the server); copies: preferred format and in-app Download first; groups: best match first (scores within 0.05 count as equal) */
    const groups = items => { const m = new Map(), p = gs().pref.toUpperCase(), r = c => (c.fmt === p ? 2 : 0) + (c.dl ? 1 : 0);
      items.forEach(c => { const k = c.mk || rkey(c.title); const base = c.title.replace(/(\S)\/(?=\D).*$/, '$1');   // Wikisource chapters ("Book/Chapter 2") head their book
      if (!m.has(k)) m.set(k, { k, title: base, srcs: [], sc: -1 }); const g = m.get(k); g.srcs.push(c); if ((c.score || 0) > g.sc) { g.sc = c.score || 0; g.title = base; } });
      const L = [...m.values()]; L.forEach(g => g.srcs.sort((a, b) => r(b) - r(a))); return L.sort((a, b) => (Math.round(b.sc * 20) - Math.round(a.sc * 20)) || (r(b.srcs[0]) - r(a.srcs[0]))); };
    /* every book the last search found on that site, each linked straight to its page, with whether a login is needed */
    const ACC = { free: 'No login (Download in the app)', login: '🔒 Login needed', view: 'View only, no login', site: 'Open on site, may need login' };
    const extBooks = x => { if (!sr) return ''; const L = sr.items.filter(c => c.site === x.site); if (!L.length) return x.why ? '<div class="small mute">No list (the app could not search it).</div>' : '<div class="small mute">No books found here.</div>';
      return L.map(c => '<div class="small" style="margin:3px 0 0 10px">' + (c.url ? ext(c.url, c.title) : esc(c.title)) + ' <span class="mute">· ' + (has(c) ? '✓ On your shelf' : ACC[c.access] || ACC.site) + (lg(c) ? ' · ' + esc(lg(c)) : '') + '</span></div>').join(''); };
    const extRow = x => '<div class="row" style="gap:8px;padding:6px 2px;border-bottom:1px solid var(--line);align-items:flex-start"><div style="flex:1;min-width:0"><b class="small">' + esc(x.site) + '</b>' + (x.why ? '<div class="small" style="color:var(--bad)">The app could not search it: ' + esc(x.why) + '</div>' : '') + extBooks(x) + '</div><a class="ib" href="' + esc(x.url) + '" target="_blank" rel="noopener" style="white-space:nowrap;text-decoration:none">Search on ' + esc(x.site) + ' ↗</a>' + (sites().map(hostOf).includes(hostOf(x.site)) ? '<button class="ib" data-rmsite="' + sites().map(hostOf).indexOf(hostOf(x.site)) + '" title="Remove this site">✕</button>' : '') + '</div>';
    const extBody = () => { const E = extL.length ? extL : (sr && sr.external) || [], need = E.filter(x => x.why), rest = E.filter(x => !x.why);
      if (!E.length) return '<div class="small mute">Loading...</div>';
      return '<div class="small mute" style="margin-bottom:6px">Opens each site\'s own search in your browser. Use it for sites the app cannot search. Books found there can be added with 📁 Add books.</div>' + (need.length ? '<div class="small" style="font-weight:700;margin:6px 0 2px">Needed now (' + need.length + ')</div>' + need.map(extRow).join('') + '<div class="small" style="font-weight:700;margin:10px 0 2px">All other sites</div>' : '') + rest.map(extRow).join(''); };
    /* the hand-picked list (/api/getbooks/catalog), best-ranked first, filtered by the words in the search box (title, author, topic, level); advice entries have no copy: a link only */
    const recL = () => { const w = (($('gbq') || {}).value || '').toLowerCase().split(/\s+/).filter(Boolean), L = cat.filter(c => w.every(x => [c.title, c.author, c.topic, c.level].join(' ').toLowerCase().includes(x)) && c.src !== 'advice' && !(gs().mine && has(c))).sort((a, b) => (a.rank || 99) - (b.rank || 99));
      return L.length ? '<div class="small" style="font-weight:700;margin:6px 0 2px">Recommended books (' + L.length + ')</div>' + L.map(c => '<div' + pop('r' + (c.id || c.title)) + '><div class="row" style="gap:8px;padding:6px 2px;border-bottom:1px solid var(--line)"><div style="flex:1;min-width:0"><b class="small">' + esc(c.title) + '</b> <span class="small mute">' + esc(c.author) + '</span><div class="small">' + esc(c.why || '') + '</div><div class="small mute">' + esc(c.desc) + '</div><div class="small mute">' + esc(c.mixEst || '') + ' (estimate)</div></div>' + (has(c) ? mute('✓ On your shelf') : c.src === 'advice' ? '<a class="ib" href="' + esc(c.url) + '" target="_blank" rel="noopener" style="white-space:nowrap;text-decoration:none">Where to get it ↗</a>' : dlBtn({ id: c.id })) + '</div></div>').join('') : ''; };
    const body = () => {
      if (tab === 'ex') return extBody();
      nPop = 0; const R = recL();
      if (sMsg || !sr) return '<div class="small mute">' + esc(sMsg) + '</div>' + R;   // search results first, the hand-picked list under them
      const vi = sr.items.filter(vis), G = listFirst(groups(vi), jget('cbmylist', '[]'));   // reading-list matches on top
      const F = sr.failed || [];
      return '<div class="small mute" style="margin-bottom:6px">' + G.length + ' books' + (gbLast && !gbLast.q ? ' for your reading list' : '') +(vi.length < sr.items.length ? ' (' + (sr.items.length - vi.length) + ' copies hidden by your filters)' : '') + (sr.left ? ' · still searching, ' + sr.left + ' sites left...' : '') + (sr.notes.length ? ' · ' + esc(sr.notes.join(' / ')) : '') + '</div>' + (F.length ? '<div class="row" style="gap:6px;margin-bottom:6px;flex-wrap:wrap"><button class="ib" id="gbrt" title="Ask only the sites that did not answer">↻ Retry failed sites (' + F.length + ')</button><button class="ib" id="gbtx" title="Search those sites in your browser">🌐 Search them in your browser</button></div>' : '') + G.map(g => '<div data-rk="' + esc(rkey(g.title)) + '"' + pop('s' + g.k) + '>' + srow(g) + '</div>').join('') + ((sr.more || []).length && !sr.left && !gbBusy ? '<div style="margin-top:8px"><button class="ib" id="gbmore" title="Ask the sites that gave a full page for the next page">More results</button></div>' : '') + (R ? '<div style="margin-top:14px"></div>' + R : '');
    };
    /* Sites panel: a Search switch (asked or not) and a Hide results switch (shown or not) per site; sites without a Search switch are searched together as "Other sites" */
    const siteList = () => { const g = gs(), add = sites().map(hostOf), ask = siteL.concat(add), gone = g.gone || [], all = [...new Set(ask.concat(sr ? sr.items.map(c => c.site) : []))].filter(n => !gone.includes(n));
      const sw = (t, n, on, lab) => '<label style="white-space:nowrap"><input type="checkbox" data-gs="' + t + '" data-n="' + esc(n) + '"' + (on ? ' checked' : '') + '> ' + lab + '</label>';
      return all.map(n => '<div class="row small" style="gap:12px;padding:2px 0;flex-wrap:wrap"><span style="flex:1;min-width:120px">' + esc(n) + '</span>' + (ask.includes(n) ? sw('s', n, !g.off.includes(n), 'Search') : '<span class="mute" style="white-space:nowrap">(in Other sites)</span>') + sw('h', n, g.hide.includes(n), 'Hide results') + (add.includes(n) ? '<button class="ib" data-rmsite="' + add.indexOf(n) + '" title="Remove this site" style="padding:0 5px">✕</button>' : ask.includes(n) ? '' : '<button class="ib" data-gone="' + esc(n) + '" title="Remove this site: its books are not shown" style="padding:0 5px">✕</button>') + '</div>').join('') + (gone.length ? '<button class="ib small" data-ungone="1" style="margin-top:4px">Bring back removed sites (' + gone.length + ')</button>' : '') || '<span class="small mute">None yet.</span>'; };
    const tabs = () => ['in', 'ex'].forEach(k => { const b = $('gbt' + k); if (b) { b.className = tab === k ? 'pri' : 'ib'; } }), keep = () => { gbLast = { q: ($('gbq') || {}).value || (gbLast && gbLast.q) || '', free: sFree, sr, sMsg, tab }; };
    const draw = () => { ls.set('cbgbq', JSON.stringify((curK ? [{ k: curK, body: curB }] : []).concat(queue))); const l = $('gbl'); if (l) pin(l, () => { l.innerHTML = body(); }); const s = $('gbes'); if (s) s.innerHTML = siteList(); tabs(); };
    A.dlg('<div class="gbw" style="overflow:auto;min-height:0"><h3 style="margin-top:0">Get books</h3><div class="small mute" style="margin-bottom:8px">Books saved into your books folder so they work offline. One search looks in about 25 book sites and libraries. With the box empty it looks for every book on your reading list.</div>' +
      '<div class="row" style="gap:6px;margin-bottom:8px"><button class="pri" id="gbtin" title="The app asks the sites itself and shows the books here">🔎 Search in the app</button><button class="ib" id="gbtex" title="Open each site\'s own search in your browser">🌐 Search in your browser</button></div>' +
      '<div class="row" style="gap:6px;margin-bottom:8px;flex-wrap:wrap"><input id="gbq" type="text" placeholder="Title or author (empty = your reading list)..." style="flex:1;min-width:160px"><label class="small" style="white-space:nowrap"><input type="checkbox" id="gbf"> Free only</label><label class="small" style="white-space:nowrap" title="Also search with the word for chess in German, French, Spanish, Russian and more. Those books can be read translated in the app. More searches, so a site may ask the app to wait sooner."><input type="checkbox" id="gbtr"> Other languages too</label><button class="ib" id="gbqb">Search</button></div>' +
      '<details style="margin:0 0 8px"><summary style="cursor:pointer;font-weight:700">Sites</summary><div class="small mute" style="margin:6px 0 4px">Search = ask this site. Hide results = ask it but do not show its books (switch back any time). Add a site by its address: the app searches it, downloads its PDF or EPUB files, and gives an Open site link.</div><div id="gbes" style="margin-bottom:4px"></div><div class="row" style="gap:6px"><input id="gbsite" type="text" placeholder="Add a site: example.com" style="flex:1"><button class="ib" id="gbsa">Add site</button></div></details>' +
      '<div class="row small" style="gap:10px;margin:0 0 8px;flex-wrap:wrap;align-items:center"><label>Format <select id="gbfmt"><option value="any">Any</option><option>PDF</option><option>EPUB</option><option>HTML</option></select></label><label>How <select id="gbhow"><option value="both">Download and link</option><option value="app">Download in app</option><option value="link">Link only</option></select></label><label title="When a book comes as both PDF and EPUB, download this one">Prefer <select id="gbpref"><option value="pdf">PDF</option><option value="epub">EPUB</option></select></label><label title="Leave out books already on your shelf"><input type="checkbox" id="gbmine"> Hide books I have</label></div>' +
      '<div id="gbbar"></div><div class="small" id="gbp" style="margin:0 0 2px;min-height:18px"></div><div class="small" id="gbm" style="margin:0 0 6px"></div><div id="gbl" style="max-height:48vh;overflow:auto"></div>' +
      '<details style="margin-top:10px"><summary style="cursor:pointer;font-weight:700">Advanced</summary>' +
      '<div class="small" style="margin:10px 0 4px"><b>Paste a link</b> from gutenberg.org or archive.org (a Gutenberg number works too):</div><div class="row" style="gap:6px"><input id="gbu" type="text" placeholder="https://www.gutenberg.org/ebooks/33870" style="flex:1"><button class="ib" id="gbd">Download</button></div></details>' +
      '<div class="small mute" style="margin-top:6px">Only download books that are public domain where you live, or that you have the right to download.</div><div class="row" style="margin-top:10px;justify-content:flex-end"><button class="ib" id="gbx">Close</button></div></div>', true);
    draw();
    const msg = (t, bad) => { const m = $('gbp'); if (m) { m.textContent = t; m.style.color = bad ? 'var(--bad)' : ''; } };
    const done = (t, bad) => { const m = $('gbm'); if (m) { m.textContent = t; m.style.color = bad ? 'var(--bad)' : ''; } };   // last result stays put while the next download runs
    /* what the server is downloading right now: shown with a Cancel button, so a stuck download can always be stopped (also after the window was closed and opened again) */
    const mb = n => (n / 1e6).toFixed(1), stopPoll = () => { clearInterval(poll); poll = null; };
    const watch = () => {
      if (poll) return;
      const tick = async () => {
        let s = null; try { s = await (await fetch('/api/getbooks/status')).json(); } catch (e) { } if (!poll) return; const m = $('gbp'); if (!m) { stopPoll(); return; }
        if (s && s.busy) { m.style.color = ''; if (!$('gbcan')) m.innerHTML = '<span id="gbpt"></span> <button class="ib" id="gbcan">Cancel</button>'; $('gbpt').textContent = 'Downloading ' + (s.title || s.id) + (s.total ? ': ' + mb(s.got) + ' of ' + mb(s.total) + ' MB' : s.got ? ': ' + mb(s.got) + ' MB' : '...') + (queue.length ? ' · ' + queue.length + ' queued' : ''); }
        else if (!busy) { stopPoll(); if (/^Downloading/.test(m.textContent)) m.textContent = ''; }
      };
      poll = setInterval(tick, 1000); tick();
    };
    const next = () => { const n = queue.shift(); if (n) go(n.body, n.k); };
    const go = async (body, k) => {
      k = k || K(body);
      if (busy) { if (k !== curK && !queue.some(x => x.k === k)) queue.push({ k, body }); draw(); return; }
      busy = true; curK = k; curB = body; draw(); msg('Downloading. Big books can take a minute...'); watch();
      let r = null, res = null; try { res = await fetch('/api/getbooks/download', { method: 'POST', body: JSON.stringify(Object.assign({ pref: gs().pref }, body)) }); r = await res.json(); } catch (e) { r = { ok: false, error: !res ? 'Could not reach the Fianchetto server. Is it still running? (START-Fianchetto.bat)' : 'The server had a problem (error ' + res.status + '). Try again; if it repeats, restart the app.' }; }   // say which side failed
      busy = false; curK = ''; stopPoll(); msg('');
      if (!r.ok && /already running/.test(r.error || '')) { queue.unshift({ k, body }); draw(); watch(); setTimeout(next, 3000); return; }   // another window is downloading: try again shortly
      if (!r.ok) { if (body.web && sr) sr.items.forEach(x => { if (x.dl && K(x.dl) === k) x.dl = null; }); done((body.title ? body.title + ': ' : '') + (r.error || 'Download failed.'), true); draw(); next(); return; }   // a page with no file becomes "Open on site"
      done('Saved "' + r.title + '"' + (r.author ? ' by ' + r.author : '') + '. It is on your shelf.'); await load(true); if (view === 'shelf') shelf();
      if (sr) sr.items.forEach(x => { if (r.id === 'ia-' + x.id || (x.dl && K(x.dl) === k)) x.have = true; ((x._in && x._in.books) || []).forEach(b => { if (b.k === k) b.have = true; }); }); draw(); next();
    };
    if (gbQNew) { gbQNew = false; if (queue.length) next(); }   // first open after a reload: resume the saved queue
    const loadExt = async () => { const q = $('gbq').value.trim(); let j = null; try { j = await (await fetch('/api/getbooks/external?q=' + encodeURIComponent(q) + sites().map(s => '&s=' + encodeURIComponent(s)).join(''))).json(); } catch (e) { } const why = {}; ((sr && sr.external) || []).forEach(x => { if (x.why) why[x.site] = x.why; }); extL = ((j && j.items) || []).map(x => why[x.site] ? Object.assign(x, { why: why[x.site] }) : x); draw(); };
    const setTab = k => { tab = k; keep(); draw(); if (k === 'ex') loadExt(); };
    const retry = async () => {
      if (gbBusy || !sr || !(sr.failed || []).length) return; const old = sr, q = gbLast ? gbLast.q : $('gbq').value.trim(), L = q ? [] : jget('cbmylist', '[]').filter(x => !x.done).slice(0, 50);
      const b = $('gbrt'); if (b) { b.disabled = true; b.textContent = 'Asking ' + old.failed.length + ' sites again...'; }
      const u = '/api/getbooks/all?q=' + encodeURIComponent(q) + (sFree ? '&free=1' : '') + trQ() + L.map(x => '&l=' + encodeURIComponent(x.t)).join('') + sites().map(s => '&s=' + encodeURIComponent(s)).join('') + old.failed.map(n => '&only=' + encodeURIComponent(n)).join('');
      const bar = A.bar($('gbbar'), 'Asking ' + old.failed.length + ' sites again...'); let j = null; const me = ++gbRun, ac = gbAbort = new AbortController(); gbBusy = fetch(u, { signal: ac.signal }).then(r => r.json()).catch(() => null); try { j = await gbBusy; } finally { if (me === gbRun) { gbBusy = null; gbAbort = null; } bar.done(); }
      if (me !== gbRun) return;
      if (!j || !j.ok) { if (b) { b.disabled = false; b.textContent = '↻ Retry failed sites (' + old.failed.length + ')'; } return; }
      const seen = new Set(old.items.map(c => c.site + '|' + (c.url || c.title))); j.items.forEach(c => { if (!seen.has(c.site + '|' + (c.url || c.title))) old.items.push(c); });
      old.failed = j.failed; old.notes = j.notes; old.more = [...new Set((old.more || []).concat(j.more || []))]; const why = {}; j.external.forEach(x => { if (x.why) why[x.site] = x.why; }); old.external.forEach(x => { if (why[x.site]) x.why = why[x.site]; else delete x.why; });
      keep(); draw();
    };
    /* "More results": the next page from every site that gave a full page; new books join the same list */
    const moreResults = async () => {
      if (gbBusy || !sr || !(sr.more || []).length) return; const old = sr, q = gbLast ? gbLast.q : $('gbq').value.trim(), L = q ? [] : jget('cbmylist', '[]').filter(x => !x.done).slice(0, 50), ask = old.more.slice(), pg = (old.page || 1) + 1;
      const bar = A.bar($('gbbar'), 'Searching...'), seen = new Set(old.items.map(c => c.site + '|' + (c.url || c.title)));
      const me = ++gbRun, ac = gbAbort = new AbortController();
      const part = p => { if (me !== gbRun) return; if (p.total) bar.set((p.total - p.left) / p.total, (p.total - p.left) + ' of ' + p.total + ' sites'); p.items.forEach(c => { const k = c.site + '|' + (c.url || c.title); if (!seen.has(k)) { seen.add(k); old.items.push(c); } }); old.left = p.left; draw(); };
      const u = '/api/getbooks/all?stream=1&page=' + pg + '&q=' + encodeURIComponent(q) + (sFree ? '&free=1' : '') + trQ() + L.map(x => '&l=' + encodeURIComponent(x.t)).join('') + ask.map(n => '&only=' + encodeURIComponent(n)).join('');
      let j = null; gbBusy = streamJson(u, part, ac.signal).catch(() => null); draw();
      try { j = await gbBusy; } finally { if (me === gbRun) { gbBusy = null; gbAbort = null; } bar.done(); }
      if (me !== gbRun) return;
      old.left = 0; if (j && j.ok) { old.page = pg; old.more = j.more || []; }
      keep(); draw();
    };
    const runSearch = async () => {
      if (gbAbort) gbAbort.abort();   // a new search replaces one still running (also a Retry or More results)
      const me = ++gbRun, ac = gbAbort = new AbortController(); shown.clear();   // the same results pop in again
      const q = $('gbq').value.trim(); sFree = $('gbf').checked; tab = 'in';
      const L = q ? [] : jget('cbmylist', '[]').filter(x => !x.done).slice(0, 50);   // empty box = every unread reading-list title
      sr = null; sMsg = L.length ? 'Searching every site for your ' + L.length + ' reading-list books (a long list takes a while)...' : 'Searching every site...'; draw();
      const off = gs().off, ask = siteL.concat(sites().map(hostOf)).filter(n => !off.includes(n));   // only the sites switched on are asked
      if (siteL.length && !ask.length) { sMsg = 'No site is switched on. Open Sites and switch some on.'; keep(); draw(); return; }
      const l = L.map(x => '&l=' + encodeURIComponent(x.t)).join('') + sites().map(s => '&s=' + encodeURIComponent(s)).join('') + (siteL.length && off.length ? ask.map(n => '&only=' + encodeURIComponent(n)).join('') : '');
      gbLast = { q, free: sFree, sr: null, sMsg, tab }; const bar = A.bar($('gbbar'), 'Searching...');
      const part = p => {   // one site answered: show its books now, the rest keep searching
        if (me !== gbRun) return;
        if (p.total) bar.set((p.total - p.left) / p.total, (p.total - p.left) + ' of ' + p.total + ' sites');
        if (!sr && !p.items.length) { sMsg = 'Searching every site... ' + p.left + ' left'; draw(); return; }
        if (!sr) { sr = { items: [], notes: [], failed: [], external: [] }; sMsg = ''; }
        sr.items.push(...p.items); sr.left = p.left; gbLast = { q, free: sFree, sr, sMsg, tab }; draw();
      };
      let j = null; gbBusy = streamJson('/api/getbooks/all?stream=1&q=' + encodeURIComponent(q) + (sFree ? '&free=1' : '') + trQ() + l, part, ac.signal).catch(() => ({ ok: false, error: 'Could not reach the server.' }));
      try { j = await gbBusy; } finally { if (me === gbRun) { gbBusy = null; gbAbort = null; } bar.done(); }
      if (me !== gbRun) return;
      if (!j.ok) { sMsg = j.error || 'Search failed.'; keep(); draw(); return; }
      if (sr) j.items = sr.items;   // keep the order they arrived in, so nothing reshuffles at the end
      sMsg = j.items.length ? '' : 'Nothing found. Try fewer words.' + (j.notes.length ? ' (' + j.notes.join(' / ') + ')' : ''); sr = j; extL = []; gbLast = { q, free: sFree, sr, sMsg, tab }; draw();
    };
    const addSite = () => { const i = $('gbsite'), v = i.value.trim(), s = sites(); if (v && !s.includes(v)) { s.push(v); ls.set('cbgbsites', JSON.stringify(s)); } i.value = ''; draw(); };
    fetch('/api/getbooks/status').then(r => r.json()).then(s => { if (s && s.busy) watch(); }).catch(() => { });
    $('gbq').onkeydown = e => { if (e.key === 'Enter') runSearch(); };
    $('gbq').oninput = draw;   // the recommended list narrows as you type
    $('gbsite').onkeydown = e => { if (e.key === 'Enter') addSite(); };
    $('gbtr').checked = !!trQ(); $('gbtr').onchange = e => ls.set('cbgbtr', JSON.stringify(e.target.checked));
    [['gbfmt', 'fmt'], ['gbhow', 'how'], ['gbpref', 'pref']].forEach(([id, k]) => { $(id).value = gs()[k]; $(id).onchange = e => { gsSet(k, e.target.value); draw(); }; });
    $('gbmine').checked = !!gs().mine; $('gbmine').onchange = e => { gsSet('mine', e.target.checked); draw(); };
    if (gbLast) {   // the last search is still here: show it, no new search
      $('gbq').value = gbLast.q; $('gbf').checked = sFree = gbLast.free; sr = gbLast.sr; sMsg = gbLast.sMsg; tab = gbLast.tab || 'in'; draw(); if (tab === 'ex') loadExt();
      if (gbBusy) { if (!sr) { sMsg = 'Still searching...'; draw(); } const b2 = A.bar($('gbbar'), 'Still searching...'); gbBusy.then(() => { b2.done(); if (gbLast) { sr = gbLast.sr; sMsg = gbLast.sMsg; draw(); } }); }   // results already found stay on screen
    } else runSearch();
    const findFree = async i => {
      const c = sr && sr.items[i]; if (!c || c.looking) return; c.looking = true; draw();
      let j = null; try { j = await (await fetch('/api/getbooks/free?title=' + encodeURIComponent(c.title) + '&author=' + encodeURIComponent(c.author || ''))).json(); } catch (e) { }
      c.looking = false; const f = j && j.copy; if (f) { c.dl = f.dl; c.freeFrom = f.site; c.have = !!f.have; } else c.noFree = true; draw();
      A.toast(!f ? 'No free copy found for ' + c.title : f.have ? 'Free copy found on ' + f.site + ', and it is already on your shelf' : 'Free copy found on ' + f.site + ': press Download', 4000);
    };
    const lookIn = async i => {
      const c = sr && sr.items[i]; if (!c || !canIn(c)) return; if (c._in && c._in.books) { c._in.open = !c._in.open; draw(); return; } if (c._in && c._in.loading) return;
      c._in = { loading: true }; draw(); const bar = A.bar(null, 'Looking inside...'); let j = null;
      try { j = await (await fetch('/api/getbooks/files?' + (c.dl.archive ? 'archive=' + encodeURIComponent(c.dl.archive) : 'web=' + encodeURIComponent(c.dl.web)))).json(); } catch (e) { } finally { bar.done(); }
      c._in = j && j.ok ? { books: j.books || [], open: (j.books || []).length > 1 } : { err: true }; draw();
    };
    $('dlg').onclick = e => {
      const t = e.target, dl = t.closest('[data-dl]'); if (dl) { A.busy(dl, () => go(JSON.parse(dl.dataset.dl))); return; }
      const oc = t.closest('[data-oc]'); if (oc) { const k = oc.dataset.oc; openCopies.has(k) ? openCopies.delete(k) : openCopies.add(k); draw(); return; }
      const li = t.closest('[data-in]'); if (li) { lookIn(+li.dataset.in); return; }
      const bk = t.closest('[data-bk]'); if (bk) { const [i, n] = bk.dataset.bk.split(',').map(Number), c = sr && sr.items[i], b = c && c._in && c._in.books[n]; if (b) { const body = bkBody(c, b); b.k = K(body); go(body); } return; }
      const ba = t.closest('[data-bkall]'); if (ba) { const c = sr && sr.items[+ba.dataset.bkall]; if (c && c._in && c._in.books) c._in.books.forEach(b => { if (!b.have) { const body = bkBody(c, b); b.k = K(body); go(body); } }); return; }
      const sw = t.closest('[data-gs]'); if (sw) { const o = gs(), a = sw.dataset.gs === 's' ? 'off' : 'hide', n = sw.dataset.n, on = sw.dataset.gs === 's' ? !sw.checked : sw.checked; o[a] = o[a].filter(x => x !== n).concat(on ? [n] : []); ls.set('gbsites', JSON.stringify(o)); draw(); return; }
      const go1 = t.closest('[data-gone]'); if (go1) { const o = gs(), n = go1.dataset.gone; o.gone = (o.gone || []).concat([n]); o.hide = o.hide.filter(x => x !== n).concat([n]); ls.set('gbsites', JSON.stringify(o)); draw(); return; }   // removed = results hidden + row gone
      if (t.closest('[data-ungone]')) { const o = gs(); o.hide = o.hide.filter(x => !(o.gone || []).includes(x)); o.gone = []; ls.set('gbsites', JSON.stringify(o)); draw(); return; }
      const rm = t.closest('[data-rmsite]'); if (rm) { const s = sites(); const h = hostOf(s.splice(+rm.dataset.rmsite, 1)[0]), keepX = x => hostOf(x.site) !== h; ls.set('cbgbsites', JSON.stringify(s)); extL = extL.filter(keepX); if (sr && sr.external) sr.external = sr.external.filter(keepX); draw(); return; }
      const ff = t.closest('[data-ff]'); if (ff) { findFree(+ff.dataset.ff); return; }
      if (t.id === 'gbqb') A.busy(t, runSearch);
      else if (t.id === 'gbtin') setTab('in');
      else if (t.id === 'gbtex' || t.id === 'gbtx') setTab('ex');
      else if (t.id === 'gbrt') retry();
      else if (t.id === 'gbmore') moreResults();
      else if (t.id === 'gbsa') addSite();
      else if (t.id === 'gbd') { const v = $('gbu').value.trim(); if (v) A.busy(t, () => go({ url: v })); }
      else if (t.id === 'gbcan') { t.disabled = true; t.textContent = 'Stopping...'; fetch('/api/getbooks/cancel', { method: 'POST' }).catch(() => { }); }
      else if (t.id === 'gbx') { stopPoll(); $('dlg').onclick = null; A.closeDlg(); }
    };
  }

  function grid() {
    const b = $('cbb'); if (!b) return; const list = gl = filter(), f = favs(), p = pos();
    b.oncontextmenu = e => {   // right-click: book = manage/remove, folder = open/rename/delete, empty shelf = new folder
      if (e.target.closest('a,button,input,#cbrl')) return; e.preventDefault();
      const bk = e.target.closest('.bk[data-i]'), fd = e.target.closest('.fdt');
      ctxMenu(e, bk ? [['Rename or remove…', () => manageGroup(gl[+bk.dataset.i])]].concat(fold().folders.map(x => ['Move to 📁 ' + x.name, () => { setFolder(gl[+bk.dataset.i], x.id); shelf(); }]), [['Take out of its folder', () => { setFolder(gl[+bk.dataset.i], ''); shelf(); }]]) : fd ? [['Open', () => { st.folder = fd.dataset.fd; shelf(); }], ['Rename or delete folder…', () => foldDlg(fd.dataset.fd)]] : [['New folder…', () => foldDlg()]]);
    };
    /* the reading list: a fold above the main shelf (books and folders stay in view), books you own in their own group with reading progress; the recommendations stay folded inside it */
    const L = jget('cbmylist', '[]'), GR = !st.folder && !st.fav ? group(data, joins()) : null, S = GR ? listState(L, GR, readOf) : null;
    const rlRow = s => { const x = s.x, k = s.k;
      return '<div class="row" style="gap:8px;align-items:center;margin:4px 0"><input type="checkbox" data-mld="' + k + '"' + (x.done ? ' checked' : '') + ' title="Read"><span style="flex:1;min-width:0' + (s.read ? ';opacity:.6' : '') + '">' + (s.g ? '<a href="#" data-mlo="' + k + '" title="Open this book" style="color:inherit;font-weight:600">' + esc(x.t) + '</a>' : esc(x.t)) + (x.a ? ' <span class="small mute">' + esc(x.a) + '</span>' : '') +
        (s.g ? ' <span class="small mute">' + (s.read ? '✓ Read' : s.r && s.r.pct ? s.r.pct + '% read' : 'Not started') + '</span>' + (s.r ? pbar(s.ids) : '') : '') + '</span><button class="ib" data-mle="' + k + '">Edit</button><button class="ib dang" data-mlr="' + k + '">Remove</button></div>'; };
    const rlHtml = !S ? '' : (() => { const own = S.filter(s => s.g), want = S.filter(s => !s.g), sub = t => '<div class="small" style="font-weight:700;margin:10px 0 2px">' + t + '</div>';
      return '<div id="cbrl" style="max-width:760px;margin-bottom:14px"><details id="cbrld"' + (jget('cbrlopen', 'false') === true ? ' open' : '') + '><summary style="cursor:pointer;font-weight:700">📝 My reading list <span class="small mute" style="font-weight:400">' + L.length + ' books' + (own.length ? ' · ' + own.length + ' in your library · ' + S.filter(s => s.read).length + ' read' : '') + '</span></summary>' +
        '<div class="row" style="gap:6px;flex-wrap:wrap;margin:8px 0 6px"><input id="mlt" placeholder="Title" style="flex:2;min-width:160px"><input id="mla" placeholder="Author (optional)" style="flex:1;min-width:120px"><button class="pri" id="mlad">Add</button></div>' +
        (L.length ? (want.length ? sub('To get (' + want.length + ')') + want.map(rlRow).join('') : '') + (own.length ? sub('In your library (' + own.length + ')') + own.map(rlRow).join('') : '') : '<div class="small mute">Your list is empty. Add books you want to read.</div>') +
        '</details><details style="margin-top:10px"><summary style="cursor:pointer;font-weight:700">📚 Recommendations</summary><div class="small mute" style="margin:6px 0">From well-known reading lists. Titles only: most are not public domain, so they are not downloadable here.' + ' <button class="ib" data-mlall="all" title="Add every title here that is not on your list yet" style="padding:0 6px;font-weight:400">+ Add all</button>' + '</div>' + (window.BookRecs || []).map((r, ri) => '<details' + (/^My /.test(r.h) ? ' open' : '') + ' style="margin-bottom:8px"><summary style="cursor:pointer;font-weight:700">' + esc(r.h) + ' <button class="ib" data-mlall="' + ri + '" title="Add every title here that is not on your list yet" style="padding:0 6px;font-weight:400">+ Add all</button>' + '</summary>' + r.g.map(g => (g.s ? '<div class="small" style="font-weight:600;margin:6px 0 2px">' + esc(g.s) + '</div>' : '') + '<ul style="margin:4px 0;padding-left:20px">' + g.b.map(t => '<li class="small">' + esc(t) + ' ' + (owned(t, GR) ? '<span class="mute" title="A copy of this book is on your shelf">✓ in your library</span> ' : '') + (L.some(x => x.t === t) ? '<span class="mute">✓ on your list</span>' : '<button class="ib" data-mlrec="' + esc(t) + '" title="Add to my reading list" style="padding:0 6px">+ Add</button>') + '</li>').join('') + '</ul>').join('') + '</details>').join('') + '</details></div>'; })();
    const rlWire = () => { const e = $('cbrl'); if (!e) return;
      const save = () => {   // redraw, keeping open folds and scroll where they were
        const op = [...b.querySelectorAll('details')].map(d => d.open), y = b.scrollTop; ls.set('cbmylist', JSON.stringify(L)); shelf();
        const nb = $('cbb'); if (!nb) return; nb.querySelectorAll('details').forEach((d, i) => { if (i < op.length) d.open = op[i]; }); nb.scrollTop = y; };
      const d = $('cbrld'); d.ontoggle = () => ls.set('cbrlopen', JSON.stringify(d.open));
      const add = () => { const t = $('mlt').value.trim(); if (!t) return; L.push({ t, a: $('mla').value.trim(), done: false }); save(); };
      $('mlad').onclick = add; $('mlt').onkeydown = ev => { if (ev.key === 'Enter') add(); };
      e.onchange = ev => { const c = ev.target.closest('[data-mld]'); if (c) { L[+c.dataset.mld].done = c.checked; save(); } };
      e.onclick = ev => { const r = ev.target.closest('[data-mlr]'), ed = ev.target.closest('[data-mle]'), rc = ev.target.closest('[data-mlrec]'), o = ev.target.closest('[data-mlo]'), al = ev.target.closest('[data-mlall]');
        if (al) { ev.preventDefault(); const R = window.BookRecs || [], v = al.dataset.mlall, ts = [...new Set((v === 'all' ? R : [R[+v]]).flatMap(x => x.g.flatMap(g => g.b)))].filter(t => !L.some(x => x.t === t)); if (ts.length) { ts.forEach(t => L.push({ t, a: '', done: false })); save(); } return; }
        if (o) { ev.preventDefault(); return openGroup(S[+o.dataset.mlo].g); }
        if (rc) { L.push({ t: rc.dataset.mlrec, a: '', done: false }); save(); }
        if (r) { L.splice(+r.dataset.mlr, 1); save(); }
        if (ed) { const x = L[+ed.dataset.mle], t = prompt('Title', x.t); if (t === null || !t.trim()) return; const a = prompt('Author', x.a || ''); x.t = t.trim(); if (a !== null) x.a = a.trim(); save(); } };
    };
    const F = fold(), cm = compact(), sm = (() => { try { return window.BookMarks ? BookMarks.all() : []; } catch (e) { return []; } })(), tiles = !tilesOn() ? '' : cm ? F.folders.map(x => '<div class="bk fdt bkrow" data-fd="' + esc(x.id) + '" title="Open this folder"><span>📁</span><b style="flex:1">' + esc(x.name) + '</b><span class="small mute">' + group(data, joins()).filter(g => g.items.some(c => F.books[c.id] === x.id)).length + ' books</span></div>').join('') : F.folders.map(x => '<div class="bk fdt" data-fd="' + esc(x.id) + '" title="Open this folder"><div class="cv" style="background:var(--panel2,#334)"><span style="font-size:34px">📁</span><b>' + esc(x.name) + '</b></div><div class="bi mute">' + group(data, joins()).filter(g => g.items.some(c => F.books[c.id] === x.id)).length + ' books</div></div>').join('');
    if (!data.length) { b.innerHTML = rlHtml + '<div class="card" style="max-width:560px"><b>Your shelf is empty.</b><div class="small" style="margin-top:6px">Put chess books (PDF, HTML or text files) into this folder, then press ↻ Rescan:</div><div class="small mute" style="margin-top:6px;word-break:break-all"><code>' + esc(dir || 'books') + '</code></div><div class="small" style="margin-top:8px">Or press <b>➕ Get books</b> above to download public-domain classics.</div></div>'; rlWire(); return; }
    if (!list.length && !tiles) { b.innerHTML = rlHtml + '<div class="mute" style="padding:20px">No books match.</div>'; rlWire(); return; }
    b.innerHTML = rlHtml + '<div style="' + (cm ? 'display:flex;flex-direction:column;gap:2px' : 'display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:14px') + '">' + tiles + list.map((g, i) => {
      const x = g.items[0], seen = g.items.some(c => p[c.id] && p[c.id].t), ty = [...new Set(g.items.map(c => c.type.toUpperCase()))].join(' · '), ids = g.items.map(c => c.id);
      const rdp = (() => { try { const r = window.ChessApp && ChessApp.store.get('bookread:' + x.id, null); return r ? [r.pzTotal ? (r.pzDone || 0) + '/' + r.pzTotal + ' puzzles' : ''].filter(Boolean).join(', ') : ''; } catch (e) { return ''; } })();   // reading progress (book-reader.js)
      const fin = (() => { try { const k = ids.find(i => window.BookOneStep && BookOneStep.shelfText(i)); return k ? BookOneStep.shelfText(k) : ''; } catch (e) { return ''; } })();   /* a converted book whose boards or moves are not done yet (book-onestep.js): opening it goes on by itself */
      const cps = g.items.length > 1 ? ' <span class="bkcp" data-i="' + i + '" title="Shows the best copy. Pick another copy" style="cursor:pointer;text-decoration:underline">' + g.items.length + ' copies</span>' : '';   // the other copies stay one click away
      if (cm) return '<div class="bk bkrow" draggable="true" data-i="' + i + '"><span class="st" data-id="' + esc(x.id) + '">' + (g.items.some(c => f.has(c.id)) ? '★' : '☆') + '</span><div style="flex:1;min-width:0"><b>' + esc(x.title) + '</b> <span class="small mute">' + esc([x.author, x.level, x.topic, ty].filter(Boolean).join(' · ')) + (seen ? ' · opened' : '') + (rdp ? ' · ' + rdp : '') + (fin ? ' · <b>Finish:</b> ' + fin : '') + '</span>' + cps + (readOf(ids) ? pbar(ids, sm) : '') + '</div>' + bmDots(ids) + '<span class="bkmg ib" data-i="' + i + '" title="Rename or remove this book" style="cursor:pointer">⋯</span></div>';
      return '<div class="bk" draggable="true" data-i="' + i + '"><div class="cv' + (x.cover ? ' hascv' : '') + '" style="--bkh:' + hue(x.title) + ';background:hsl(' + hue(x.title) + ',38%,30%)"><span class="st" data-id="' + esc(x.id) + '">' + (g.items.some(c => f.has(c.id)) ? '★' : '☆') + '</span><span class="bkmg" data-i="' + i + '" title="Rename or remove this book" style="position:absolute;left:6px;top:6px;z-index:2;cursor:pointer;font-size:14px;line-height:1;font-weight:700;background:rgba(0,0,0,.6);color:#fff;border-radius:6px;padding:3px 7px;border:1px solid rgba(255,255,255,.35)">⋯</span>' + bmDots(g.items.map(c => c.id)) + '<span class="cvp" style="font-size:26px">♟</span><b class="cvt">' + esc(x.title) + '</b>' + (x.cover ? '<img src="' + esc(/^(https?:|blob:)/.test(x.cover) ? x.cover : '/books/' + encodeURI(x.cover)) + '" alt="" loading="lazy" onerror="this.remove()">' : '') + '</div>' +
        '<div class="bi"><div>' + esc(x.author || '') + '</div><div class="mute">' + esc([x.level, x.topic, ty].filter(Boolean).join(' · ')) + (seen ? ' · opened' : '') + (rdp ? ' · ' + rdp : '') + (fin ? ' · <b>Finish:</b> ' + fin : '') + cps + '</div>' + (readOf(ids) ? pbar(ids, sm) : '') + '</div></div>';
    }).join('') + '</div>';
    rlWire(); fillRead(); if (!b.dataset.dt) { b.dataset.dt = 1; dragTargets(b); }
    b.ondragstart = e => { const c = e.target.closest && e.target.closest('.bk[data-i]'); if (!c) return; e.dataTransfer.setData('text/plain', c.dataset.i); e.dataTransfer.effectAllowed = 'move'; dragI = +c.dataset.i;
      const cc = $('cbc'); if (cc && !cc.querySelector('[data-k="nofold"]')) cc.insertAdjacentHTML('afterbegin', '<button class="ib" data-k="nofold" data-v="">No folder</button>'); };
    b.ondragend = () => { dragI = -1; const n = document.querySelector('#cbc [data-k="nofold"]'); if (n) n.remove(); document.querySelectorAll('#p-library .dov').forEach(x => x.classList.remove('dov')); };
    b.onclick = e => {
      const s = e.target.closest('.st'); if (s) { e.stopPropagation(); const id = s.dataset.id, ff = favs(), its = gl.find(g => g.items[0].id === id).items.map(c => c.id), on = its.some(c => ff.has(c)); if (on) its.forEach(c => ff.delete(c)); else ff.add(id); ls.set('cbfav', JSON.stringify([...ff])); if (st.fav) shelf(); else { s.textContent = on ? '☆' : '★'; } return; }
      const m = e.target.closest('.bkmg'); if (m) { e.stopPropagation(); return manageGroup(gl[+m.dataset.i]); }
      const fdt = e.target.closest('.fdt'); if (fdt) { st.folder = fdt.dataset.fd; return shelf(); }
      const cp = e.target.closest('.bkcp'); if (cp) { e.stopPropagation(); return openGroup(gl[+cp.dataset.i]); }
      const c = e.target.closest('.bk'); if (c) openCopy(gl[+c.dataset.i].items[0]);   // the card = the best copy
    };
  }

  /* progress and bookmark places for books not opened since these were saved: a PDF's page count (PDF.js reads only a few byte ranges), an HTML book's block count (the reader's own split). Once per book per session. */
  const tried = new Set();
  async function fillRead() {
    const S = window.ChessApp && ChessApp.store, BM = window.BookMarks; if (!S || !data) return; let got = 0; const P = pos();
    for (const b of data.slice()) { if (tried.has(b.id)) continue; tried.add(b.id); const r = rdGet(b.id) || {}, pg = P[b.id] && P[b.id].page;
      try {
        if (b.type === 'pdf' && !r.pages && window.PdfReader && PdfReader.count && (pg || (BM && BM.list(b.id).some(m => m.page)))) { const n = await PdfReader.count(url(b)); if (n) { S.set('bookread:' + b.id, Object.assign(r, { pages: n, pct: Math.max(r.pct || 0, pg ? Math.round(100 * pg / n) : 0) })); got++; } }
        else if (/^html?$/.test(b.type) && !r.nb && window.BookReader && BookReader.blocks && BM && BM.list(b.id).some(m => m.bi != null)) { const d = new DOMParser().parseFromString(await (await fetch(url(b))).text(), 'text/html'); S.set('bookread:' + b.id, Object.assign(r, { nb: BookReader.blocks(d).length })); got++; }
      } catch (e) { }
    }
    if (got && view === 'shelf' && $('cbb')) grid();
  }
  /* smart bookmarks outside the book: toolbar button + dialog, coloured dots on cards, opener for BookMarks.jump */
  const bmN = () => { try { return window.BookMarks ? BookMarks.all().length : 0; } catch (e) { return 0; } };
  const bmDots = ids => { try { const c = {}; if (window.BookMarks) [].concat(ids).forEach(id => { const n = BookMarks.counts(id); Object.keys(n).forEach(k => { c[k] = (c[k] || 0) + n[k]; }); }); /* marks from every copy of the book */ return '<span style="position:absolute;right:6px;bottom:6px;display:flex;gap:3px">' + Object.keys(c).map(k => { const d = k === 'plain' ? BookMarks.PLAIN : BookMarks.kind(k); return '<span title="' + c[k] + ' ' + esc(d.label) + '" style="width:9px;height:9px;border-radius:50%;background:' + esc(d.color) + ';border:1px solid rgba(255,255,255,.6)"></span>'; }).join('') + '</span>'; } catch (e) { return ''; } };
  const bmBook = id => (data || []).find(b => b.id === id) || (/~s\d+$/.test(id) ? (data || []).find(b => b.id === id.replace(/~s\d+$/, '')) : null);   // '~s<k>': a mark in a PDF's text section
  function bmDlg(kind) {
    const all = BookMarks.all(), kinds = BookMarks.KINDS.filter(k => all.some(m => m.mark.kind === k.id)), rows = all.filter(m => !kind || m.mark.kind === kind);
    A.dlg('<h3 style="margin-top:0">🔖 Bookmarks</h3><div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:8px"><button class="ib' + (kind ? '' : ' on') + '" data-bk="">All</button>' + kinds.map(k => '<button class="ib' + (kind === k.id ? ' on' : '') + '" data-bk="' + k.id + '"><span style="color:' + esc(k.color) + '">●</span> ' + esc(k.label) + '</button>').join('') + '</div><div style="max-height:60vh;overflow:auto">' +
      (rows.map(m => { const d = BookMarks.kind(m.mark.kind) || BookMarks.PLAIN, bk = bmBook(m.bookId); return '<div class="row" style="gap:8px;align-items:flex-start;margin:4px 0;padding:6px;border:1px solid var(--line);border-radius:8px;cursor:pointer" data-go="' + all.indexOf(m) + '"><span style="color:' + esc(d.color) + '">●</span><span style="flex:1;min-width:0"><b>' + esc(m.mark.title || (bk && bk.title) || m.bookId) + '</b> <span class="small mute">' + esc(m.mark.label || d.label) + '</span>' + (m.mark.note ? '<div class="small">' + esc(m.mark.note) + '</div>' : '') + '</span><button class="ib dang" data-rm="' + all.indexOf(m) + '" title="Remove">×</button></div>'; }).join('') || '<div class="small mute">No bookmarks here.</div>') + '</div><div class="row" style="margin-top:12px;justify-content:flex-end"><button class="ib" id="bmx">Close</button></div>');
    $('dlg').onclick = e => { const r = e.target.closest('[data-rm]'), g = e.target.closest('[data-go]'), c = e.target.closest('[data-bk]');
      if (r) { const m = all[+r.dataset.rm]; BookMarks.remove(m.bookId, m.i); bmDlg(kind); }
      else if (c) bmDlg(c.dataset.bk);
      else if (g) { const m = all[+g.dataset.go]; $('dlg').onclick = null; A.closeDlg(); BookMarks.jump(m.bookId, m.mark.bi, m.mark.y, m.mark.page); }
      else if (e.target.id === 'bmx') { $('dlg').onclick = null; A.closeDlg(); } };
  }
  const openCopy = bk => (bk.local && window.PdfConvert ? PdfConvert.prepare(bk) : Promise.resolve()).then(() => read(bk), () => A.toast('This book is no longer on this device.'));
  /* what each format is like to read and convert: shown when picking a copy and in Manage */
  const fmtTip = b => b.type === 'html' ? 'Reads best: real text, moves you can click. No converting needed.' : b.type === 'epub' ? 'Reads well right away: real text, no converting needed.' : b.type === 'pdf' ? (b.local ? 'Made on this device.' : 'Opens as page pictures. Convert to HTML for clickable moves: it reads every page (OCR) and takes the longest, many minutes for a long book.') : '';
  /* one copy goes straight on; several copies ask which one (open, or manage / convert) */
  function pickCopy(g, then, ask) {
    if (g.items.length === 1) return then(g.items[0]);
    A.dlg('<h3 style="margin-top:0">' + esc(g.items[0].title) + '</h3><div class="small mute" style="margin-bottom:8px">You have ' + g.items.length + ' copies. ' + ask + '</div>' +
      g.items.map((b, i) => '<button class="ib" data-cp="' + i + '" style="display:block;width:100%;text-align:left;margin-bottom:6px"><b>' + esc(b.type.toUpperCase()) + '</b> · ' + (b.local ? 'on this device' : 'books folder') + '<div class="small mute">' + fmtTip(b) + '</div><div class="small mute" style="word-break:break-all">' + esc(b.path || b.title) + '</div></button>').join('') +
      '<div class="row" style="margin-top:8px;justify-content:flex-end"><button class="ib" id="cpx">Cancel</button></div>');
    $('dlg').onclick = e => { const t = e.target.closest('[data-cp]'); if (t) { $('dlg').onclick = null; A.closeDlg(); then(g.items[+t.dataset.cp]); } else if (e.target.id === 'cpx') { $('dlg').onclick = null; A.closeDlg(); } };
  }
  const openGroup = g => pickCopy(g, openCopy, 'Which one do you want to open?');
  const manageGroup = g => pickCopy(g, manage, 'Which one do you want to manage or convert?');

  /* make a folder (no id), or rename / delete the one with this id. Deleting only unfiles its books. */
  function ctxMenu(e, items) {   // small right-click menu; closes on any click or Esc
    document.querySelectorAll('.cbctx').forEach(m => m.remove());
    const m = document.createElement('div'); m.className = 'cbctx card';
    m.style.cssText = 'position:fixed;z-index:9999;margin:0;padding:4px;min-width:170px;left:' + Math.min(e.clientX, innerWidth - 190) + 'px;top:' + Math.min(e.clientY, innerHeight - 40 * items.length - 10) + 'px';
    items.forEach(([t, f]) => { const x = document.createElement('button'); x.className = 'ib'; x.textContent = t; x.style.cssText = 'display:block;width:100%;text-align:left;margin:2px 0'; x.onclick = () => { close(); f(); }; m.appendChild(x); });
    const close = () => { m.remove(); removeEventListener('mousedown', out, true); removeEventListener('keydown', esc1, true); };
    const out = ev => { if (!m.contains(ev.target)) close(); }, esc1 = ev => { if (ev.key === 'Escape') close(); };
    document.body.appendChild(m); addEventListener('mousedown', out, true); addEventListener('keydown', esc1, true);
  }
  /* put every copy of a book in a folder ('' = no folder) */
  function setFolder(mine, fid) { const f = fold(); mine.items.forEach(c => { f.books[c.id] = fid || ''; }); ls.set('cbfold', JSON.stringify(f)); }
  function foldDlg(id) {
    const F = fold(), cur = F.folders.find(x => x.id === id), save = () => ls.set('cbfold', JSON.stringify(F));
    A.dlg('<h3 style="margin-top:0">' + (cur ? 'Folder' : 'New folder') + '</h3><label class="small">Name<input id="fdn" type="text" value="' + esc(cur ? cur.name : '') + '" style="width:100%;margin-top:4px"></label>' +
      '<div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap"><button class="pri" id="fds">' + (cur ? 'Save name' : 'Make folder') + '</button>' + (cur ? '<button class="ib dang" id="fdd">Delete folder</button>' : '') + '<span style="flex:1"></span><button class="ib" id="fdx">Cancel</button></div>' + (cur ? '<div class="small mute" style="margin-top:8px">Deleting a folder only takes the books out of it. No files are touched.</div>' : ''));
    $('fdx').onclick = A.closeDlg;
    $('fds').onclick = () => { const n = $('fdn').value.trim(); if (!n) return; if (cur) cur.name = n; else { const f = { id: 'f' + Date.now().toString(36), name: n }; F.folders.push(f); st.folder = f.id; } save(); A.closeDlg(); shelf(); };
    if (cur) $('fdd').onclick = () => { F.folders = F.folders.filter(x => x.id !== id); Object.keys(F.books).forEach(k => { if (F.books[k] === id) F.books[k] = ''; }); save(); if (st.folder === id) st.folder = ''; A.closeDlg(); shelf(); };
  }

  /* Space (needs the Fianchetto program; the button is hidden without it): what the books take on disk, the pictures of the books the user ticks saved again smaller with the same pixels (server: lib/png-grey.js; never all books by itself, Leif Nov 15), and removed books put back on the shelf. Nothing is deleted here. */
  async function spaceDlg() {
    A.dlg('<div class="hd"><b>Space</b></div><div class="bd"><div id="spb" class="small" style="min-height:120px">Measuring your books...</div><div class="row"><button class="ib" id="spx">Close</button></div></div>');
    $('spx').onclick = A.closeDlg;
    const mb = n => Math.round(n / 1048576).toLocaleString() + ' MB', me = spaceDlg.n = (spaceDlg.n || 0) + 1, box = () => me === spaceDlg.n ? document.getElementById('spb') : null;   // the window was closed (or opened again) = no box: every step of this one stops
    const ask = async (body, qs) => { try { const r = await fetch('/api/books/space' + (qs || ''), body ? { method: 'POST', body: JSON.stringify(body) } : {}), j = await r.json().catch(() => ({})); return r.ok && j.ok ? j : { error: j.error || (r.status === 404 ? 'The running Fianchetto program is the old version and does not know this yet. Close its window, start START-Fianchetto.bat again, then refresh.' : 'That did not work (error ' + r.status + ').') }; } catch (e) { return { error: 'This needs the Fianchetto program running.' }; } };
    let note = ''; const sel = new Set(), title = n => { const k = (data || []).find(x => x.id === n); return k ? k.title : n; };   // sel: the books the user ticked ('s:' on the shelf, 'r:' removed); nothing is ticked to begin with
    const line = job => 'Working on ' + job.name + ': picture ' + job.done + ' of ' + job.files + ', ' + job.left + ' book' + (job.left === 1 ? '' : 's') + ' to go. Saved so far: ' + mb(job.before - job.after) + '.';
    const draw = j => {
      const b = box(); if (!b) return; if (j.error) { b.textContent = j.error; return; }
      const job = j.job, run = job && job.run, saved = job ? job.before - job.after : 0, bySize = (x, y) => y.bytes - x.bytes, books = j.books.slice().sort(bySize), gone = j.removed.slice().sort(bySize);
      const row = (k, x, more) => '<div class="row" style="gap:8px"><label style="display:flex;align-items:center;gap:8px;min-height:44px;flex:1;min-width:0;cursor:pointer">' + (k ? '<input type="checkbox" data-pick="' + esc(k) + '"' + (sel.has(k) ? ' checked' : '') + (run ? ' disabled' : '') + '>' : '') +
        '<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="' + esc(x.name) + '">' + esc(title(x.name)) + '</span><span class="mute">' + mb(x.bytes) + '</span></label>' + (more || '') + '</div>';
      b.innerHTML = '<div>Your books take <b>' + mb(j.books.reduce((s, x) => s + x.bytes, 0) + j.loose) + '</b> on this computer' + (j.removed.length ? ', removed books another <b>' + mb(j.removed.reduce((s, x) => s + x.bytes, 0)) + '</b>' : '') + '.</div>' +
        '<div style="margin-top:12px"><b>Make books smaller, nothing lost</b><div class="mute" style="margin:4px 0 8px">Book pictures are saved again in a tighter form. Every pixel stays the same, so reading and scanning do not change. A book of scanned pages often drops to half. A big book takes a few minutes; you can keep using the app.</div>' +
        '<label style="display:flex;align-items:center;gap:8px;min-height:44px;cursor:pointer"><input type="checkbox" id="spa"' + (autoOn() ? ' checked' : '') + '><span>Do this by itself for every book, new ones too</span></label><div class="mute" style="margin:0 0 8px">' + (autoOn() ? 'On: nothing to tick. You can still tick a book to do it right now.' : 'Off: only the books you tick are made smaller.') + '</div>' +
        '<div style="max-height:230px;overflow:auto">' + (books.map(x => row('s:' + x.name, x)).join('') || '<div class="mute">No converted books on the shelf yet.</div>') + '</div></div>' +
        (gone.length ? '<div style="margin-top:12px"><b>Removed books</b><div class="mute" style="margin:4px 0 6px">Kept in the books folder\'s _removed folder. Tick one to make it smaller too, or put it back to read it again.</div><div style="max-height:160px;overflow:auto">' + gone.map((x, i) => row(x.dir ? 'r:' + x.name : '', x, '<button class="ib" data-back="' + i + '">Put back</button>')).join('') + '</div></div>' : '') +
        '<div style="margin-top:12px">' + (run ? '<div id="spr">' + esc(line(job)) + '</div><button class="ib" id="sps" style="margin-top:8px">Stop</button>'
          : (job ? '<div id="spr" style="margin-bottom:8px">' + (job.stop ? 'Stopped' + (job.auto && autoOn() ? ' (it carries on the next time the app opens)' : '') : 'Done') + ': ' + job.changed + ' picture' + (job.changed === 1 ? '' : 's') + ' made smaller, ' + mb(saved) + ' saved.</div>' : '') + '<button class="pri" id="spg"' + (sel.size ? '' : ' disabled') + '>Make the ticked books smaller</button>') + '</div>' +
        (note ? '<div style="margin-top:8px">' + esc(note) + '</div>' : '');
      const go = document.getElementById('spg'), stop = document.getElementById('sps'), picked = p => [...sel].filter(k => k[0] === p).map(k => k.slice(2));
      b.querySelectorAll('[data-pick]').forEach(e => { e.onchange = () => { sel[e.checked ? 'add' : 'delete'](e.dataset.pick); if (go) go.disabled = !sel.size; }; });
      if (go) go.onclick = async () => { go.disabled = true; const r = await ask({ shrink: picked('s'), gone: picked('r') }); note = r.error || ''; if (!r.error) sel.clear(); tick(); };
      if (stop) stop.onclick = async () => { stop.disabled = true; await ask({ stop: 1 }); };
      document.getElementById('spa').onchange = async e => { try { ChessApp.store.set('books:autosmall', e.target.checked); } catch (x) { } if (e.target.checked) { autoSmall.k = null; await autoSmall(); } else if (run && job.auto) await ask({ stop: 1 }); tick(); };   // off while the automatic pass is on = it stops after the picture in hand
      b.querySelectorAll('[data-back]').forEach(e => { e.onclick = async () => { e.disabled = true; const n = gone[+e.dataset.back].name, r = await ask({ restore: n }); note = r.error || 'Back on the shelf.'; if (!r.error) { sel.delete('r:' + n); await load(true); shelf(); } tick(); }; });
    };
    const tick = async () => { const j = await ask(); if (!box()) return; draw(j); if (j.job && j.job.run) poll(); };
    let pt = 0; const poll = () => { clearTimeout(pt); pt = setTimeout(async () => { if (!box()) return; const j = await ask(null, '?job=1'), e = document.getElementById('spr'); if (j.job && j.job.run && e) { e.textContent = line(j.job); poll(); } else tick(); }, 1500); };   // while a run is on, only its line moves (the light question); the sizes are measured again at the end
    tick();
  }

  /* rename a book's title, or take it off the shelf (the file is moved into books\_removed, so nothing is lost) */
  function manage(b) {
    const gs = group(data, joins()), mine = gs.find(g => g.items.includes(b)), F = fold(), cf = F.books[b.id] || '';
    A.dlg('<h3 style="margin-top:0">' + esc(b.title) + '</h3><div class="small mute" style="margin-bottom:6px">File: ' + esc(b.path) + '</div>' + (fmtTip(b) ? '<div class="small mute" style="margin-bottom:6px">' + esc(b.type.toUpperCase()) + ': ' + fmtTip(b) + '</div>' : '') + '<label class="small">Name shown on the shelf<input id="bkn" type="text" value="' + esc(b.title) + '" style="width:100%;margin-top:4px"></label>' +
      '<label class="small" style="display:block;margin-top:8px">Folder (all copies of this book)<select id="bkf" style="width:100%;margin-top:4px"><option value="">(none)</option>' + F.folders.map(x => '<option value="' + esc(x.id) + '"' + (x.id === cf ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</select></label>' +
      '<label class="small" style="display:block;margin-top:8px">Same book as another one?<span class="row" style="gap:6px;margin-top:4px"><select id="bkj" style="flex:1;min-width:0"><option value="">Join with...</option>' + gs.filter(g => g !== mine).map(g => '<option value="' + esc(g.key) + '">' + esc(g.items[0].title) + (g.items[0].author ? ' - ' + esc(g.items[0].author) : '') + '</option>').join('') + '</select><button class="ib" id="bkjb">Join</button>' + (mine.items.length > 1 ? '<button class="ib" id="bksp">Split off</button>' : '') + '</span></label>' +
      '<div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap"><button class="pri" id="bkns">Save name</button><button class="ib dang" id="bkrm">Remove from shelf</button><span style="flex:1"></span><button class="ib" id="bkx">Cancel</button></div><div class="small mute" id="bkmsg" style="margin-top:8px">Removing moves the file into the books folder\'s _removed folder. You can move it back by hand.</div>');
    const msg = t => { const e = document.getElementById('bkmsg'); if (e) e.textContent = t; }, call = async (url, body) => { try { const r = await fetch(url, { method: 'POST', body: JSON.stringify(body) }), j = await r.json().catch(() => ({})); if (r.ok && j.ok) return j; msg(j.error || (r.status === 404 || r.status === 405 ? 'The running Fianchetto program is the old version and does not know this yet. Close its window, start START-Fianchetto.bat again, then refresh.' : 'That did not work (error ' + r.status + ').')); } catch (e) { msg('This needs the Fianchetto program running.'); } return null; };
    document.getElementById('bkx').onclick = A.closeDlg;
    document.getElementById('bkf').onchange = e => { setFolder(mine, e.target.value); shelf(); A.toast('Folder saved'); };
    const setJoin = (ids, key) => { const j = joins(); ids.forEach(id => { j[id] = key; }); ls.set('cbjoin', JSON.stringify(j)); A.closeDlg(); shelf(); };
    document.getElementById('bkjb').onclick = () => { const k = document.getElementById('bkj').value; if (k) setJoin(mine.items.map(c => c.id), k); };
    const sp = document.getElementById('bksp'); if (sp) sp.onclick = () => setJoin([b.id], 'solo:' + b.id);
    document.getElementById('bkns').onclick = async () => { const j = await call('/api/books/rename', { id: b.id, title: document.getElementById('bkn').value }); if (j) { A.closeDlg(); await load(true); shelf(); A.toast('Renamed'); } };
    document.getElementById('bkrm').onclick = async () => { const b2 = document.getElementById('bkrm'); if (b2.dataset.sure !== '1') { b2.dataset.sure = '1'; b2.textContent = 'Click again to remove'; return; } const j = await call('/api/books/remove', { id: b.id }); if (j) { A.closeDlg(); await load(true); shelf(); A.toast('Removed. The file is in books\\_removed.'); } };
    try { window.PdfConvert && PdfConvert.manage(b, { items: mine.items, reload: async () => { await load(true); shelf(); } }); } catch (e) { }   /* Convert to HTML button, and rename/remove for books kept on this device (pdf-convert.js) */
  }

  if (window.BookMarks) BookMarks.opener = id => { const b = bmBook(id); if (b) openCopy(b); else A.toast('That book is not in your Library now.'); };
  function read(b) {
    if (!b) return; view = 'read'; const dk = /^(html?|epub)$/.test(b.type);   // dk: the book's own boards carry the moves (BookReader): tools in the top bar, board dock over the page
    try { window.ChessAch && ChessAch.event('book', { id: b.id }); } catch (e) { }
    try { window.ProgSources && ProgSources.readWatch(b.id, () => view === 'read', () => { const q = pos()[b.id]; return q && q.page ? 'p' + Math.ceil(q.page / 10) : 'text'; }); } catch (e) { }   /* P9 XP: Study per 10 min of reading */
    /* Nov 18 (Leif: "i wanted to look at the scan convert but i havent been given the option anymore"): the other copies of the open book (its PDF pages, its converted copies) are one pick away, in the bar, in every copy */
    let cps = []; try { const g = group(data || [], joins()).find(x => x.items.some(c => c.id === b.id)); if (g && g.items.length > 1) cps = bestFirst(g.items, boardsOf); } catch (e) { }
    const cpName = c => (c.type === 'pdf' ? 'PDF pages' : c.type === 'epub' ? 'EPUB' : c.type === 'txt' ? 'Text' : 'Converted copy') + ': ' + c.title;
    root.innerHTML = '<div class="row" style="padding:6px 12px;border-bottom:1px solid var(--line);gap:6px;flex:none;flex-wrap:wrap"><button class="ib" id="cbk">&larr; Shelf</button><b style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(b.title) + (b.author ? ' <span class="mute small">· ' + esc(b.author) + '</span>' : '') + '</b>' + (cps.length ? '<select id="cbcp" title="This book has ' + cps.length + ' copies. Pick the one to read" style="flex:none;max-width:min(240px,60vw)">' + cps.map((c, i) => '<option value="' + i + '"' + (c.id === b.id ? ' selected' : '') + '>' + esc(cpName(c)) + '</option>').join('') + '</select>' : '') + (dk ? '<span id="cbstat" class="small mute" style="flex:none"></span>' : '') + '<button class="ib" id="cbtg" title="Show or hide the reading tools" aria-expanded="false">Reading tools &#9662;</button><span id="cbmore" class="row" style="display:none;width:100%;gap:6px;flex-wrap:wrap">' + (dk ? '<span id="cbtools" style="flex:none;position:relative"></span>' : '') + (window.BookTranslate && /^(html?|txt|epub|pdf)$/.test(b.type) ? '<button class="ib" id="cbtr" title="Read this book in English: translated on this computer, moves kept and put in English letters">🌐 Translate</button>' : '') + (window.BookTheme ? '<select id="cbth" title="Page colours" style="flex:none">' + BookTheme.NAMES.map(([k, n]) => '<option value="' + k + '"' + (BookTheme.get() === k ? ' selected' : '') + '>' + n + '</option>').join('') + '</select>' : '') + '<a class="ib" href="' + url(b) + '" target="_blank" rel="noopener" style="text-decoration:none">Open in new tab</a></span></div>' + (dk ? '<div id="cbbar" style="flex:none"></div>' : '') + '<div id="cbtrb" style="display:none"></div>' +
      '<div class="bkr">' + (b.type === 'pdf' && window.PdfReader ? '<div id="cbf" style="flex:1;min-width:0;overflow:hidden"></div>' : (dk ? '<div class="bkw">' : '') + '<iframe id="cbf" ' + (b.type === 'epub' ? '' : 'src="' + url(b) + '" ') + 'style="flex:1;border:0;width:100%;background:#fff"></iframe>') + (dk || (b.type === 'pdf' && window.PdfReader) ? '<div class="bkp bkp-closed' + (dk ? ' bkdock' : '') + '" id="cbp"></div>' : '') + (dk ? '</div>' : '') + '</div>';
    $('cbk').onclick = () => shelf();
    if ($('cbcp')) $('cbcp').onchange = e => { const c = cps[+e.target.value]; if (!c || c.id === b.id) return; try { if (b.type === 'pdf' && window.PdfReader) PdfReader.close(); } catch (er) { } openCopy(c); };
    { const tg = $('cbtg'), more = $('cbmore'), setT = on => { more.style.display = on ? 'flex' : 'none'; tg.setAttribute('aria-expanded', on ? 'true' : 'false'); tg.innerHTML = 'Reading tools ' + (on ? '&#9652;' : '&#9662;'); try { ls.set('cbtoolsopen', on ? '1' : '0'); } catch (e) { } };   /* Leif Nov 9: the reading tools fold behind one button for every user; the choice is remembered */
      let tOn = false; try { tOn = ls.get('cbtoolsopen', '0') === '1'; } catch (e) { } setT(tOn); tg.onclick = () => setT(more.style.display === 'none'); }
    if ($('cbth')) { BookTheme.pdf(); $('cbth').onchange = e => { BookTheme.set(e.target.value); BookTheme.pdf(); root.querySelectorAll('iframe').forEach(f => { try { BookTheme.apply(f.contentDocument); } catch (er) { } }); }; }   // page theme: book pages and PDF pages, changed at once
    /* Translate: the page you read (HTML, EPUB, PDF read as text) or, for PDF pages, the page you are on */
    const trTarget = () => { const f = $('cbf'); if (!f) return null; const doc = x => { try { const d = x.contentDocument; return d && d.body ? { doc: d } : null; } catch (e) { return null; } };
      if (f.tagName === 'IFRAME') return doc(f); const ifr = f.querySelector('iframe'); if (ifr) return doc(ifr); return window.PdfReader && PdfReader.doc && PdfReader.doc() ? { pdf: { doc: PdfReader.doc(), page: PdfReader.page, host: f } } : null; };
    if ($('cbtr')) $('cbtr').onclick = () => BookTranslate.bar($('cbtrb'), b, trTarget);
    const fr = $('cbf'), P = pos(), saved = P[b.id] || {}; let epubReady = true;
    P[b.id] = { t: Date.now(), y: saved.y || 0 }; ls.set('cbpos', JSON.stringify(P));
    if (b.type === 'pdf' && window.PdfReader) {            /* PDFs: our own reader (big, readable pages, board beside them); it remembers the page and zoom */
      $('cbk').onclick = () => { PdfReader.close(); shelf(); };
      PdfReader.open(fr, $('cbp'), b, saved, st => { const q = pos(); q[b.id] = { t: Date.now(), y: 0, page: st.page, zoom: st.zoom, pins: st.pins, truths: st.truths }; ls.set('cbpos', JSON.stringify(q)); });
      P[b.id] = { t: Date.now(), y: 0, page: saved.page, zoom: saved.zoom }; ls.set('cbpos', JSON.stringify(P));
    }
    if (b.type === 'html' || b.type === 'htm' || b.type === 'txt' || b.type === 'epub') {
      if (b.type === 'epub') {            /* EPUB: turned into one readable page right here (EpubBook), so its chess moves become clickable like any HTML book */
        const oops = m => { fr.srcdoc = '<p style="font:16px system-ui;padding:20px">This EPUB could not be opened: ' + String(m).replace(/[<&]/g, ' ') + '</p>'; };
        const say = m => { fr.srcdoc = '<p style="font:16px system-ui;padding:20px;color:#888">' + m + '</p>'; };
        epubReady = false; say('Opening the book...');
        if (window.EpubBook) EpubBook.html(url(b), (i, n) => { if (i === 1 || i % 5 === 0) say('Opening the book... chapter ' + i + ' of ' + n); }).then(h => { epubReady = true; fr.srcdoc = h; }).catch(e => { epubReady = true; oops(e.message || e); }); else oops('the EPUB reader did not load.');
      }            // same origin, so we can remember where you stopped reading
      fr.onload = () => { if (b.type === 'epub' && !epubReady) return; try { if ($('cbp') && window.BookReader) BookReader.attach(fr, $('cbp'), b); } catch (e) { console.warn('book reader', e); } try { const w = fr.contentWindow; if (saved.y) w.scrollTo(0, saved.y); let t = null; w.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(() => { const q = pos(); q[b.id] = { t: Date.now(), y: w.scrollY }; ls.set('cbpos', JSON.stringify(q)); }, 400); }); } catch (e) { } };
    }
  }

  const api = A.chessbooks = {
    async count() { await load(); return data.length; },
    open() { A.showPage('library'); }, close() { A.showPage('chess'); },
    async openById(id) { await load(true); const b = (data || []).find(x => x.id === id); if (!b) return false; A.showPage('library'); openCopy(b); return true; },   /* book-onestep.js: open a book just converted, so its boards are read */
    isOpen: () => A.cur === 'library', groupKey, group, bestFirst, copyScore, onList, owned, listState, nextStudy, autoCat, refileTo,
    /* Training plan: the next owned, unread book on the reading list. views: 'lessons' / 'scroll' (HTML/EPUB copy) or 'pdf'. marks(v): its Read again / Puzzle to retry bookmarks, the chosen format's first, each opening right there. */
    async study() {
      await load(); const n = nextStudy(listState(jget('cbmylist', '[]'), group(data, joins()), readOf)); if (!n) return null;
      const ids = n.ids, all = data.filter(c => ids.includes(c.id)), dk = all.find(c => /^(html?|epub)$/.test(c.type)), pdf = all.find(c => c.type === 'pdf'), base = id => id.replace(/~s\d+$/, '');
      let mk = []; try { mk = BookMarks.all().filter(x => ids.includes(base(x.bookId)) && (x.mark.kind === 'again' || x.mark.kind === 'retry')); } catch (e) { }
      const isPdf = x => { const b = data.find(c => c.id === base(x.bookId)); return !!(b && b.type === 'pdf'); };
      return { title: n.g.items[0].title, pct: (n.r && n.r.pct) || 0, again: mk.length, views: (dk ? ['lessons', 'scroll'] : []).concat(pdf ? ['pdf'] : []),
        marks: v => mk.slice().sort((a, b) => (isPdf(b) === (v === 'pdf')) - (isPdf(a) === (v === 'pdf'))).slice(0, 3).map(x => ({ label: x.mark.page ? 'p. ' + x.mark.page + ' · ' + (x.mark.note || BookMarks.kind(x.mark.kind).label) : x.mark.note || x.mark.label || BookMarks.kind(x.mark.kind).label, kind: x.mark.kind, open: () => { A.showPage('library'); BookMarks.jump(x.bookId, x.mark.bi, x.mark.y, x.mark.page); } })),
        open(v) { const b = v === 'pdf' ? pdf || dk : dk || pdf; if (!b) return openGroup(n.g); if (v !== 'pdf') try { ChessApp.store.set('bookviewmode:' + b.id, v); } catch (e) { } A.showPage('library'); openCopy(b); } };
    },
    async shown() { await load(true); view === 'read' ? null : shelf(); }
  };
})();
