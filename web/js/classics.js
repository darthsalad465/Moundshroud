// Classics shelf: browse, search and open every book in every installed Project Gutenberg collection (literature and the other subjects), with covers. Lives inside the Library tab.
(() => {
  const root = $('p-lib'); let data = null, loading = null, built = false, list = [], shown = 0, mode = 'books';
  const st = { q: '', sort: ls.get('clssort', 'pop'), shelf: '', author: '', fav: false, recent: false };
  const favs = () => { try { return new Set(JSON.parse(ls.get('clsfav', '[]'))); } catch (e) { return new Set(); } };
  const recents = () => { try { return JSON.parse(ls.get('clsrecent', '[]')); } catch (e) { return []; } };
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const enc = encodeURIComponent, PAGE = 60;
  const surname = a => { const w = String(a).replace(/\([^)]*\)/g, '').trim().split(/\s+/); return w[w.length - 1] || a; };
  const url = it => it.u ? it.u : '/wiki/content/' + it.b + '/' + enc(it.t.replace('/', '-').substring(0, 230)) + '.' + it.id;
  const cover = it => '/wiki/content/' + it.b + '/covers/' + it.id + '_cover_image.jpg';

  function build() {
    if (built) return; built = true;
    const ov = document.createElement('div'); ov.id = 'cls';
    const css =
      '#cls{position:absolute;left:0;right:0;top:var(--lhh,52px);bottom:0;z-index:6;background:var(--bg);display:none;flex-direction:column;container-type:inline-size}' +
      '#cls .cls-top{padding:10px 16px;border-bottom:1px solid var(--line);background:var(--panel);flex:none}' +
      '#cls .cls-shell{flex:1;min-height:0;display:flex;overflow:hidden}' +
      '#cls .cls-side{width:248px;flex:none;border-right:1px solid var(--line);background:var(--panel);overflow:auto;padding:10px 8px;display:flex;flex-direction:column;gap:2px}' +
      '#cls .cls-side-h{font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--mute);padding:8px 10px 4px}' +
      '#cls .cls-side-h:first-child{padding-top:4px}' +
      '#cls .cls-nav{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;text-align:left;background:transparent;border:1px solid transparent;border-radius:8px;padding:7px 10px;color:var(--fg);font-size:13px;cursor:pointer;transition:background .12s,border-color .12s}' +
      '#cls .cls-nav:hover{background:var(--panel2)}' +
      '#cls .cls-nav.on{background:color-mix(in srgb,var(--acc) 16%,var(--panel2));border-color:color-mix(in srgb,var(--acc) 45%,var(--line));color:var(--fg);font-weight:600}' +
      '#cls .cls-nav-c{font-size:11.5px;color:var(--mute);flex:none}' +
      '#cls .cls-main{flex:1;min-width:0;overflow:auto;padding:16px 20px 32px}' +
      '#cls .cls-sec{margin-bottom:22px}#cls .cls-grp{margin:0 0 10px;padding:0 2px 6px;border-bottom:1px solid var(--line);font-weight:700;color:var(--acc);font-size:12.5px;text-transform:uppercase;letter-spacing:.05em;display:flex;align-items:center;justify-content:space-between}' +
      '#cls .cls-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(168px,1fr));gap:16px;align-items:start}' +
      '#cls .cc{background:var(--panel);border:1px solid var(--line);border-radius:12px;overflow:hidden;cursor:pointer;position:relative;display:flex;flex-direction:column;transition:transform .12s,border-color .12s}#cls .cc:hover{transform:translateY(-3px);border-color:var(--acc)}' +
      '#cls .cv{aspect-ratio:2/3;background:var(--panel2);display:flex;align-items:center;justify-content:center;overflow:hidden;padding:4px}#cls .cv img{width:100%;height:100%;object-fit:contain;display:block;border-radius:4px}' +
      '#cls .ph{width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:10px;text-align:center;font:600 13px/1.3 Georgia,serif;color:#fff}' +
      '#cls .ct{padding:7px 9px 9px}#cls .ct b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:13px;line-height:1.3}#cls .ct span{display:block;font-size:12px;color:var(--mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '#cls .st{position:absolute;top:6px;right:6px;border:0;border-radius:50%;width:28px;height:28px;background:rgba(0,0,0,.55);color:#fff;font-size:15px;line-height:1;cursor:pointer}#cls .st.on{color:#ffd24a}' +
      '#cls .az{display:flex;flex-wrap:wrap;gap:2px;margin-top:6px}#cls .az b{cursor:pointer;font-size:12px;padding:1px 6px;border-radius:6px;color:var(--mute)}#cls .az b:hover{background:var(--acc);color:var(--onacc)}' +
      '#cls .rowitem{display:flex;gap:10px;padding:9px 12px;border-bottom:1px solid var(--line);cursor:pointer;align-items:center;border-radius:8px}#cls .rowitem:hover{background:var(--panel2)}' +
      '@container (max-width:760px){#cls .cls-shell{flex-direction:column}#cls .cls-side{width:100%;max-height:110px;flex-direction:row;flex-wrap:nowrap;overflow-x:auto;overflow-y:hidden;border-right:0;border-bottom:1px solid var(--line);padding:8px 10px;align-items:center}#cls .cls-side-h{display:none}#cls .cls-nav{width:auto;white-space:nowrap;flex:none;padding:5px 10px}#cls .cls-main{padding:12px}}';
    ov.innerHTML = '<style>' + css + '</style>' +
      '<div class="cls-top"><div class="row" style="gap:8px;flex-wrap:wrap;align-items:center"><b style="font-size:16.5px">📖 Classics</b><span class="small mute" id="clsn"></span><span class="sp"></span><button class="ib" id="clsx">← Shelves</button></div>' +
      '<div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><input id="clsq" type="text" placeholder="Search by title or author... (try Dostoevsky, Odyssey, ghost stories)" style="flex:1;min-width:220px"><select id="clss"><option value="pop">Most popular</option><option value="title">Title A–Z</option><option value="title_desc">Title Z–A</option><option value="author">Author A–Z</option><option value="shelf">Group by category</option></select><select id="clsm"><option value="books">Books</option><option value="authors">Authors</option></select></div>' +
      '<div class="az" id="clsaz"></div></div>' +
      '<div class="cls-shell"><aside class="cls-side" id="clsc"></aside><div class="scroll cls-main" id="clsb"></div></div>';
    root.appendChild(ov);
    const q = $('clsq'); let t = null; q.value = st.q; $('clss').value = st.sort;
    q.oninput = () => { clearTimeout(t); t = setTimeout(() => { st.q = q.value; mode = 'books'; $('clsm').value = 'books'; refresh(); }, 120); };
    $('clss').onchange = () => { st.sort = $('clss').value; ls.set('clssort', st.sort); refresh(); };
    $('clsm').onchange = () => { mode = $('clsm').value; refresh(); };
    $('clsx').onclick = close;
    $('clsc').onclick = e => {
      const c = e.target.closest('[data-k]'); if (!c) return; const k = c.dataset.k, v = c.dataset.v || '';
      if (k === 'shelf') { st.shelf = st.shelf === v ? '' : v; st.fav = false; st.recent = false; mode = 'books'; $('clsm').value = 'books'; }
      else if (k === 'fav') { st.fav = !st.fav; st.recent = false; st.shelf = ''; mode = 'books'; $('clsm').value = 'books'; }
      else if (k === 'recent') { st.recent = !st.recent; st.fav = false; st.shelf = ''; mode = 'books'; $('clsm').value = 'books'; }
      else if (k === 'authors') { mode = 'authors'; $('clsm').value = 'authors'; }
      else if (k === 'author') { st.author = ''; }
      else if (k === 'all') { st.shelf = ''; st.fav = false; st.recent = false; st.author = ''; st.q = ''; q.value = ''; mode = 'books'; $('clsm').value = 'books'; }
      refresh();
    };
    $('clsaz').onclick = e => { const b = e.target.closest('b'); if (b) jump(b.textContent); };
    const body = $('clsb');
    body.addEventListener('scroll', () => { if (body.scrollTop + body.clientHeight > body.scrollHeight - 600) more(); });
    body.addEventListener('error', e => { const im = e.target; if (im.tagName !== 'IMG' || im.dataset.f) return; im.dataset.f = 1; const cv = im.parentNode, it = data.items[+im.closest('.cc').dataset.i]; cv.innerHTML = '<div class="ph" style="background:hsl(' + hue(it.t) + ',38%,32%)"><span style="font-size:22px">📕</span>' + esc(it.t.slice(0, 60)) + '</div>'; }, true);
    body.onclick = e => {
      const s = e.target.closest('.st'); if (s) { e.stopPropagation(); const raw = s.dataset.id, id = /^\d+$/.test(raw) ? +raw : raw, f = favs(); f.has(id) ? f.delete(id) : f.add(id); ls.set('clsfav', JSON.stringify([...f])); s.classList.toggle('on', f.has(id)); s.textContent = f.has(id) ? '★' : '☆'; if (st.fav) refresh(); else chips(); return; }
      const au = e.target.closest('[data-au]'); if (au) { st.author = au.dataset.au; mode = 'books'; $('clsm').value = 'books'; refresh(); return; }
      const c = e.target.closest('.cc, .rowitem'); if (c && c.dataset.i !== undefined) openBook(data.items[+c.dataset.i]);
    };
  }
  /* typo-tolerant match so "Dostoevsky", "Tolstoi" or "Shakespear" still find the right shelf (distance 1-2, stops early) */
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9; let p = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { const c = [i]; let min = i; for (let j = 1; j <= b.length; j++) { const v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); c[j] = v; if (v < min) min = v; } if (min > 2) return 9; p = c; }
    return p[b.length];
  }
  const hue = s => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; };

  async function load() {
    if (data) return data; if (loading) return loading;
    loading = (async () => { try { data = await A.api('/api/lib/classics'); } catch (e) { data = { items: [], shelves: [] }; } data.items = data.items || []; data.items.forEach((it, i) => { it._i = i; it.k = norm(it.t + ' ' + it.a); it.tk = norm(it.t).replace(/^(the|a|an)\s+/, ''); it.sn = norm(surname(it.a)); }); loading = null; return data; })();
    return loading;
  }
  function filter() {
    let a = data.items; const f = favs(), rc = recents();
    if (st.shelf) a = a.filter(x => x.cat === st.shelf); if (st.author) a = a.filter(x => x.a === st.author); if (st.fav) a = a.filter(x => f.has(x.id)); if (st.recent) a = rc.map(id => data.items.find(x => x.id === id)).filter(Boolean);
    const words = norm(st.q).split(/\s+/).filter(Boolean);
    if (words.length) {
      const exact = a.filter(x => words.every(w => x.k.includes(w)));
      if (words.some(w => w.length >= 5)) { const have = new Set(exact), near = a.filter(x => !have.has(x) && words.every(w => x.k.includes(w) || (w.length >= 4 && (x.tok || (x.tok = x.k.split(/[^a-z0-9]+/))).some(t => lev(w, t) <= (w.length >= 7 ? 2 : 1))))); a = exact.concat(near); } else a = exact; var exs = new Set(exact); const nq = norm(st.q).trim(); a = a.map(x => [x, (exs.has(x) ? 0 : 10) + (x.tk === nq ? 0 : x.tk.startsWith(nq) ? 1 : x.k.startsWith(nq) ? 2 : x.sn === nq ? 2 : 3)]).sort((p, q) => p[1] - q[1] || p[0].r - q[0].r).map(p => p[0]); }
    else if (!st.recent) {
      a = a.slice();
      if (st.sort === 'pop') a.sort((x, y) => x.r - y.r || x.tk.localeCompare(y.tk));
      else if (st.sort === 'title') a.sort((x, y) => x.tk.localeCompare(y.tk));
      else if (st.sort === 'title_desc') a.sort((x, y) => y.tk.localeCompare(x.tk));
      else if (st.sort === 'shelf') a.sort((x, y) => String(x.cat || 'Other').localeCompare(String(y.cat || 'Other')) || x.r - y.r || x.tk.localeCompare(y.tk));
      else a.sort((x, y) => x.sn.localeCompare(y.sn) || x.tk.localeCompare(y.tk));
    }
    return a;
  }
  function chips() {
    const sh = (data.cats || data.shelves || []).slice().sort((a, b) => a.name === 'Stoicism' ? -1 : b.name === 'Stoicism' ? 1 : a.name.localeCompare(b.name));
    const f = favs().size, rc = recents().length, tot = (data.items || []).length;
    const isAll = mode === 'books' && !st.shelf && !st.fav && !st.recent && !st.author && !st.q;
    const btn = (k, v, label, count, on) => '<button type="button" class="cls-nav' + (on ? ' on' : '') + '" data-k="' + k + '"' + (v ? ' data-v="' + esc(v) + '"' : '') + '><span>' + label + '</span>' + (count != null ? '<span class="cls-nav-c">' + count + '</span>' : '') + '</button>';
    $('clsc').innerHTML =
      '<div class="cls-side-h">Browse</div>' +
      btn('all', '', '📚 All books', tot.toLocaleString(), isAll) +
      btn('fav', '', '★ My shelf', f, st.fav) +
      btn('recent', '', '🕘 Recently opened', rc, st.recent) +
      btn('authors', '', '✍️ Authors', null, mode === 'authors') +
      (st.author ? btn('author', '', '✕ ' + esc(st.author), null, true) : '') +
      (sh.length ? '<div class="cls-side-h">Categories (' + sh.length + ')</div>' + sh.map(s => btn('shelf', s.name, esc(s.name), s.n, st.shelf === s.name)).join('') : '');
  }
  function azbar() {
    const sorted = mode === 'authors' || (st.sort !== 'pop' && st.sort !== 'shelf'), show = sorted && !st.q && !st.recent;
    $('clsaz').style.display = show ? 'flex' : 'none'; if (show) $('clsaz').innerHTML = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(l => '<b>' + l + '</b>').join('') + '<b>#</b>';
  }
  const keyOf = it => mode === 'authors' ? it.sn : st.sort === 'author' ? it.sn : it.tk;
  function card(it) {
    const f = favs().has(it.id);
    const cv = it.local
      ? '<div class="ph" style="background:hsl(' + hue(it.t) + ',40%,30%)"><span style="font-size:22px">📜</span>' + esc(it.t.slice(0, 60)) + '</div>'
      : '<img loading="lazy" src="' + cover(it) + '" alt="">';
    return '<div class="cc" data-i="' + it._i + '" title="' + esc(it.t + ' - ' + it.a) + '"><div class="cv">' + cv + '</div><button class="st' + (f ? ' on' : '') + '" data-id="' + it.id + '" title="Add to My shelf">' + (f ? '★' : '☆') + '</button><div class="ct"><b>' + esc(it.t) + '</b><span>' + esc(it.a) + '</span></div></div>';
  }
  function row(a) { return '<div class="rowitem" data-au="' + esc(a[0]) + '"><b style="flex:1">' + esc(a[0]) + '</b><span class="small mute">' + a[1] + ' book' + (a[1] > 1 ? 's' : '') + '</span></div>'; }
  let authors = [];
function refresh() {
    chips(); azbar(); const b = $('clsb'); b.scrollTop = 0;
    if (!data.items.length) { b.innerHTML = '<div style="max-width:520px;margin:40px auto;text-align:center"><div style="font-size:42px">📚</div><h3>No Gutenberg books here yet</h3><p class="mute">No Project Gutenberg collection is installed, or the library has not been restarted since they were added. Close and reopen Moundshroud, or get them from Prepare &rarr; Stock up &rarr; Classics.</p></div>'; $('clsn').textContent = ''; return; }
    if (mode === 'authors') {
      const m = {}; data.items.forEach(x => { if (!st.shelf || x.s === st.shelf) m[x.a] = (m[x.a] || 0) + 1; }); const w = norm(st.q);
      authors = Object.entries(m).filter(x => !w || norm(x[0]).includes(w)).sort((p, q) => norm(surname(p[0])).localeCompare(norm(surname(q[0]))));
      list = authors; shown = 0; $('clsn').textContent = authors.length.toLocaleString() + ' authors';
      b.innerHTML = '<div id="clsg"></div>';
      more(PAGE);
      return;
    }
    list = filter(); shown = 0; $('clsn').textContent = list.length.toLocaleString() + ' of ' + data.items.length.toLocaleString() + ' books';
    if (!list.length) { b.innerHTML = '<p class="mute" style="text-align:center;margin-top:40px">Nothing matches' + (st.q ? ' "' + A.esc(st.q) + '"' : '') + '. Try fewer words, or just an author\'s surname.</p>'; return; }
    if (st.sort === 'shelf' && !st.shelf && !st.q && !st.recent && !st.fav && !st.author) {
      const grp = new Map();
      list.forEach(it => { const k = it.cat || 'Other'; if (!grp.has(k)) grp.set(k, []); grp.get(k).push(it); });
      const keys = [...grp.keys()].sort((a, c) => a === 'Other' ? 1 : c === 'Other' ? -1 : a.localeCompare(c));
      b.innerHTML = keys.map(k => {
        const arr = grp.get(k), preview = arr.slice(0, 18);
        return '<section class="cls-sec"><div class="cls-grp"><span>' + esc(k) + '</span><span>' + arr.length + ' book' + (arr.length === 1 ? '' : 's') + (arr.length > 18 ? ' · showing top 18' : '') + '</span></div><div class="cls-grid">' + preview.map(card).join('') + '</div></section>';
      }).join('');
      return;
    }
    b.innerHTML = '<div id="clsg" class="cls-grid"></div>';
    more(PAGE);
  }
  function more(upto) {
    const g = $('clsg'); if (!g) return; const end = Math.min(list.length, upto || shown + PAGE); if (end <= shown) return;
    const part = list.slice(shown, end); g.insertAdjacentHTML('beforeend', part.map(x => mode === 'authors' ? row(x) : card(x)).join('')); shown = end;
  }
  function jump(letter) {
    const sorted = mode === 'authors' ? list.map(a => norm(surname(a[0]))) : list.map(keyOf); let idx = sorted.findIndex(k => letter === '#' ? !/^[a-z]/.test(k) : k.startsWith(letter.toLowerCase()));
    if (idx < 0) return A.toast('Nothing under ' + letter); more(idx + PAGE); const g = $('clsg'), el = g && g.children[idx]; if (el) el.scrollIntoView({ block: 'start' });
  }
  function openBook(it) {
    if (!it) return; const r = recents().filter(x => x !== it.id); r.unshift(it.id); ls.set('clsrecent', JSON.stringify(r.slice(0, 40)));
    close(); A.library.read(url(it), it.t);
  }
  async function open() {
    A.showTab('lib'); build(); try { A.wikibooks && A.wikibooks.close(); } catch (e) { } const ov = $('cls'); ov.style.display = 'flex'; $('clsb').innerHTML = '<p class="mute" style="text-align:center;margin-top:40px">Loading the shelves...</p>';
    await load(); refresh(); setTimeout(() => $('clsq').focus(), 50);
  }
  function close() { const ov = $('cls'); if (ov) ov.style.display = 'none'; }
  A.classics = { open, close, isOpen: () => !!$('cls') && $('cls').style.display !== 'none', count: async () => (await load()).items.length };
})();
