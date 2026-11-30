// Library > Librarian: an AI assistant you ask for reading help. It knows the installed Classics catalogue
// (every Project Gutenberg book and its category) and recommends only real books on the shelf, each one clickable.
// Answers stream from the local model picked at the top of the window (#model); books come from /api/lib/classics.
(() => {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const enc = encodeURIComponent;
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  let built = false, data = null, loading = null, busy = false, ctl = null;
  const log = [];
  const bookUrl = it => it.u ? it.u : '/wiki/content/' + it.b + '/' + enc(String(it.t).replace('/', '-').substring(0, 230)) + '.' + it.id;

  const css =
    '#lylibrarian{position:absolute;left:0;right:0;top:var(--lhh,52px);bottom:0;z-index:9;background:var(--bg);display:none;flex-direction:column}' +
    '#lylibrarian .lb-top{display:flex;align-items:center;gap:8px;padding:10px 16px;border-bottom:1px solid var(--line);background:var(--panel);flex:none}' +
    '#lylibrarian .lb-top b{font-size:16.5px}' +
    '#lylibrarian .lb-log{flex:1;min-height:0;overflow:auto;padding:16px;display:flex;flex-direction:column;gap:12px;max-width:900px;width:100%;margin:0 auto}' +
    '#lylibrarian .lb-m{max-width:88%;padding:10px 14px;border-radius:14px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}' +
    '#lylibrarian .lb-m.u{align-self:flex-end;background:color-mix(in srgb,var(--acc) 26%,var(--panel2));border:1px solid color-mix(in srgb,var(--acc) 35%,var(--line))}' +
    '#lylibrarian .lb-m.a{align-self:flex-start;background:var(--panel);border:1px solid var(--line)}' +
    '#lylibrarian .lb-books{align-self:flex-start;display:flex;flex-wrap:wrap;gap:8px;max-width:88%}' +
    '#lylibrarian .lb-book{display:flex;gap:8px;align-items:center;background:var(--panel2);border:1px solid var(--line);border-radius:10px;padding:7px 11px;cursor:pointer;font-size:13px;transition:border-color .12s,transform .12s;max-width:340px}' +
    '#lylibrarian .lb-book:hover{border-color:var(--acc);transform:translateY(-2px)}' +
    '#lylibrarian .lb-book b{font-weight:600;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '#lylibrarian .lb-book span{color:var(--mute);font-size:11.5px}' +
    '#lylibrarian .lb-sug{display:flex;flex-wrap:wrap;gap:8px;align-self:flex-start}' +
    '#lylibrarian .lb-sug button{background:var(--panel2);border:1px solid var(--line);border-radius:999px;padding:6px 12px;font-size:12.5px;color:var(--fg);cursor:pointer}' +
    '#lylibrarian .lb-sug button:hover{border-color:var(--acc)}' +
    '#lylibrarian .lb-bar{flex:none;display:flex;gap:8px;padding:12px 16px;border-top:1px solid var(--line);background:var(--panel);max-width:900px;width:100%;margin:0 auto;box-sizing:border-box}' +
    '#lylibrarian .lb-bar input{flex:1;min-width:0}' +
    '#lylibrarian .lb-hint{align-self:center;color:var(--mute);font-size:12px;text-align:center;max-width:520px;margin:6px auto}';

  function build() {
    if (built) return; built = true;
    const ov = document.createElement('div'); ov.id = 'lylibrarian';
    ov.innerHTML = '<style>' + css + '</style>' +
      '<div class="lb-top"><b>🧑‍🏫 Librarian</b><span class="small mute">Ask what to read; answers come from your installed Classics</span><span class="sp"></span><button class="ib" id="lb-clear" title="Start over">🧹 Clear</button><button class="ib" id="lb-x">← Library</button></div>' +
      '<div class="lb-log" id="lb-log"></div>' +
      '<div class="lb-bar"><input id="lb-in" type="text" placeholder="e.g. What is there on Stoicism? Recommend a short adventure novel." autocomplete="off"><button class="btn" id="lb-send">Send</button></div>';
    $('p-lib').appendChild(ov);
    $('lb-x').onclick = close;
    $('lb-clear').onclick = () => { log.length = 0; render(); };
    $('lb-send').onclick = () => ask($('lb-in').value);
    $('lb-in').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ask($('lb-in').value); } });
  }

  async function load() {
    if (data) return data; if (loading) return loading;
    loading = (async () => {
      try { data = await A.api('/api/lib/classics'); } catch (e) { data = { items: [], cats: [] }; }
      data.items = data.items || [];
      data.items.forEach(it => { it._k = norm(it.t + ' ' + it.a + ' ' + (it.cat || '')); });
      loading = null; return data;
    })();
    return loading;
  }

  const STOP = new Set('the and for are was what which who this that these those some any book books read reading about something anything everything recommend suggest give want would like need novel novels story stories tale tales good best short long new old please with from into you your can could where there here have has more most other another short how guide guides manual practical complete introduction handbook lessons lesson tutorial course learn learned learning teach reference find looking recommended anything title titles'.split(/\s+/));
  const SYN = { funny: 'Satire & Humor', humor: 'Satire & Humor', humour: 'Satire & Humor', comic: 'Satire & Humor', scary: 'Horror & Gothic', horror: 'Horror & Gothic', ghost: 'Horror & Gothic', spooky: 'Horror & Gothic', kids: "Children's & Fairy Tales", child: "Children's & Fairy Tales", children: "Children's & Fairy Tales", fairy: "Children's & Fairy Tales", war: 'Military Science', military: 'Military Science', naval: 'Naval Science', sea: 'Naval Science', philosophy: 'Philosophy (other)', philosophical: 'Philosophy (other)', stoic: 'Stoicism', stoicism: 'Stoicism', religion: 'Religion & Theology', religious: 'Religion & Theology', bible: 'Religion & Theology', science: 'Science & Nature', nature: 'Science & Nature', math: 'Mathematics', mathematics: 'Mathematics', poem: 'Poetry', poems: 'Poetry', poetry: 'Poetry', verse: 'Poetry', play: 'Drama & Plays', plays: 'Drama & Plays', mystery: 'Mystery & Detective', detective: 'Mystery & Detective', crime: 'Mystery & Detective', romance: 'Romance', love: 'Romance', adventure: 'Adventure', travel: 'Travel & Geography', history: 'History', cooking: 'Cookery & Home', cookery: 'Cookery & Home', recipe: 'Cookery & Home', medicine: 'Medicine & Health', medical: 'Medicine & Health' };

  // Pick the books most relevant to the question: topic categories dominate, then title/author word overlap.
  function retrieve(q) {
    const words = norm(q).split(/\s+/).filter(w => w.length >= 3 && !STOP.has(w));
    if (!words.length) return [];
    const names = (data.cats || []).map(c => c.name);
    const matched = new Set();
    for (const w of words) {
      if (SYN[w] && names.includes(SYN[w])) matched.add(SYN[w]);
      for (const name of names) { const n = norm(name); if (n.includes(w) || n.split(/[ &,]+/).some(tok => tok.length >= 4 && (tok.startsWith(w) || w.startsWith(tok)))) matched.add(name); }
    }
    const scored = data.items.map(it => {
      let s = 0;
      for (const w of words) { if (norm(it.t).includes(w)) s += 3; else if (it._k.includes(w)) s += 1; }
      if (matched.has(it.cat)) s += 8;
      if (it.local && matched.has(it.cat)) s += 1;
      return [it, s];
    }).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1] || (a[0].r || 1) - (b[0].r || 1));
    return scored.slice(0, 14).map(x => x[0]);
  }

  // The whole Library: Classics plus the other shelves, each with its own search and way of opening.
  const chessBase = () => (window.CHESSBOOKS_BASE || '/chessbooks/');
  let chessIdx = null;
  async function chessBooks() {
    if (chessIdx) return chessIdx;
    try { const r = await fetch(chessBase() + 'index.json'); chessIdx = r.ok ? await r.json() : []; } catch (e) { chessIdx = []; }
    chessIdx.forEach(b => b._k = norm([b.title, b.author, b.topic, b.level, b.desc].join(' ')));
    return chessIdx;
  }
  const kw = q => { const w = norm(q).split(/\s+/).filter(x => x.length >= 3 && !STOP.has(x)); return (w.length ? w : norm(q).split(/\s+/).filter(Boolean)).slice(0, 8).join(' '); };
  const withTimeout = (p, ms) => Promise.race([Promise.resolve(p).catch(() => null), new Promise(res => setTimeout(() => res(null), ms))]);

  const classicCands = q => retrieve(q).map(it => ({ title: it.t, author: it.a, shelf: it.cat || 'Classics', kind: 'classic', url: bookUrl(it) }));

  // Ask every other shelf in parallel; a slow or missing one times out and is skipped.
  async function otherCands(q) {
    const words = norm(q).split(/\s+/).filter(w => w.length >= 3 && !STOP.has(w)), query = kw(q), out = [];
    await Promise.all([
      withTimeout((async () => { const d = await A.api('/api/lib/wikibooks?q=' + encodeURIComponent(query)); (d && d.books || []).slice(0, 4).forEach(b => out.push({ title: b.book, author: '', shelf: 'Wikibooks', kind: 'wiki', url: b.link })); })(), 4500),
      withTimeout((async () => { const bs = await chessBooks(); bs.filter(b => words.length && words.every(w => b._k.includes(w)) || (words.length && words.some(w => norm(b.title).includes(w)))).slice(0, 3).forEach(b => out.push({ title: b.title, author: b.author, shelf: 'Chess books', kind: 'chess', url: chessBase() + b.id + '/' + b.file })); })(), 4500),
      withTimeout((async () => { const d = await A.api('/api/bible/search', { q, n: 3 }); (d && d.results || []).slice(0, 3).forEach(r => out.push({ title: r.ref || r.reference || r.title || r.book || 'Bible passage', author: '', shelf: 'Bible', kind: 'bible', text: String(r.text || '').slice(0, 300) })); })(), 4500),
      withTimeout((async () => { const d = await A.api('/api/opsec-bible/search?q=' + encodeURIComponent(query)); (d && d.posts || []).slice(0, 3).forEach(p => out.push({ title: p.title || p.name || 'OPSEC post', author: '', shelf: 'OPSEC Bible', kind: 'opsec', text: String(p.snippet || p.excerpt || '').slice(0, 200) })); })(), 4500)
    ]);
    return out;
  }

  function openCand(c) {
    close();
    if (c.kind === 'bible') { if (A.library && A.library.bible) A.library.bible(); return; }
    if (c.kind === 'opsec') { if (A.opsecBible) A.opsecBible.open(); return; }
    if (c.url) A.library.read(c.url, c.title);
  }

  function books(cands) {
    if (!cands || !cands.length) return '';
    return '<div class="lb-books">' + cands.map(c =>
      '<div class="lb-book" data-kind="' + esc(c.kind) + '" data-url="' + esc(c.url || '') + '" data-title="' + esc(c.title) + '"><div style="min-width:0"><b>' + esc(c.title) + '</b><span>' + esc([c.author, c.shelf].filter(Boolean).join(' · ')) + '</span></div></div>'
    ).join('') + '</div>';
  }

  function render() {
    const el = $('lb-log'); if (!el) return;
    if (!log.length) {
      el.innerHTML = '<div class="lb-m a">Hello. Ask me what to read and I will point you across the whole Library: Classics (with an explicit Stoicism shelf), Wikibooks, Chess books, the Bible and the OPSEC Bible.</div>' +
        '<div class="lb-sug">' + ['What is there on Stoicism?', 'A chess book on endgames', 'Learn Python', 'Books about ancient Rome'].map(s => '<button>' + esc(s) + '</button>').join('') + '</div>';
      el.querySelectorAll('.lb-sug button').forEach(b => b.onclick = () => ask(b.textContent));
      return;
    }
    el.innerHTML = log.map(m =>
      m.role === 'user' ? '<div class="lb-m u">' + esc(m.content) + '</div>'
        : '<div class="lb-m a">' + (esc(m.content) || '<span class="mute">…</span>') + '</div>' + (m.books && m.books.length ? books(m.books) : '')
    ).join('');
    el.querySelectorAll('.lb-book').forEach(b => b.onclick = () => openCand({ kind: b.dataset.kind, url: b.dataset.url, title: b.dataset.title }));
    el.scrollTop = el.scrollHeight;
  }

  async function ask(text) {
    text = String(text || '').trim(); if (!text || busy) return;
    const model = (document.getElementById('model') || {}).value || '';
    if (!model) { log.push({ role: 'user', content: text }, { role: 'assistant', content: 'Pick a model at the top of the window first, then ask me again.' }); render(); return; }
    $('lb-in').value = '';
    log.push({ role: 'user', content: text });
    const am = { role: 'assistant', content: '', books: [] };
    log.push(am); render();
    await load();
    const cl = classicCands(text).slice(0, 8), others = await otherCands(text), seen = new Set(), cands = [];
    for (const c of cl.concat(others)) { const k = c.kind + '|' + norm(c.title); if (seen.has(k)) continue; seen.add(k); cands.push(c); }
    am.books = cands.slice(0, 10); render();
    const catLine = (data.cats || []).map(c => c.name + ' (' + c.n + ')').join(', ');
    const list = cands.map((c, i) => (i + 1) + '. "' + c.title + '"' + (c.author ? ' by ' + c.author : '') + ' [' + c.shelf + ']').join('\n') || '(no close matches found)';
    const sys = 'You are the librarian for an offline library with these shelves: Classics (' + data.items.length + ' public-domain books grouped by category), Wikibooks (community textbooks and manuals), Chess books, the Bible, and the OPSEC Bible (privacy and anonymity guides). '
      + 'Classics categories: ' + catLine + '. '
      + 'Recommend ONLY items from the CANDIDATES list below, by their exact title, and say which shelf each is on. Never invent a title or claim something is present if it is not listed. '
      + 'If the list is empty or thin, say what is on the shelf for that topic and suggest the closest category or shelf. '
      + 'Be warm and brief: two to five sentences, naming two or three items and why they fit. Do not use markdown headings or links.\n\nCANDIDATES:\n' + list;
    busy = true; ctl = new AbortController();
    $('lb-send').textContent = 'Stop'; $('lb-send').onclick = () => { if (ctl) ctl.abort(); };
    try {
      const body = { model, stream: true, think: false, keep_alive: '3m', options: { temperature: 0.3, num_predict: 500 }, messages: [{ role: 'system', content: sys }, { role: 'user', content: text }] };
      const r = await fetch('/api/chat?surface=main', { method: 'POST', body: JSON.stringify(body), signal: ctl.signal });
      if (!r.ok) { let e = ''; try { e = (await r.json()).error || ''; } catch (x) {} throw new Error(e || ('HTTP ' + r.status)); }
      const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '';
      for (;;) {
        const { value, done } = await rd.read(); if (done) break;
        buf += dec.decode(value, { stream: true }); let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const ln = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!ln) continue;
          let j; try { j = JSON.parse(ln); } catch (e) { continue; }
          if (j.error) throw new Error(j.error);
          const c = j.message && typeof j.message.content === 'string' ? j.message.content : '';
          if (c) { am.content += c; render(); }
        }
      }
      // Keep only the recommended books the answer actually names (fall back to top matches).
      const lc = am.content.toLowerCase();
      const named = cands.filter(c => lc.includes(String(c.title).toLowerCase().slice(0, 24)));
      am.books = named.length ? named : cands.slice(0, 5);
    } catch (e) {
      if (e.name !== 'AbortError') am.content += (am.content ? '\n\n' : '') + '(Could not reach the model: ' + (e.message || e) + ')';
    } finally {
      busy = false; ctl = null; $('lb-send').textContent = 'Send'; $('lb-send').onclick = () => ask($('lb-in').value); render(); $('lb-in').focus();
    }
  }

  function open() {
    A.showTab('lib'); build();
    try { A.classics && A.classics.close(); A.wikibooks && A.wikibooks.close(); A.chessbooks && A.chessbooks.close(); A.opsecBible && A.opsecBible.close(); A.library && A.library.home && A.library.home(); } catch (e) {}
    data = null; loading = null; chessIdx = null;   // refetch each time, so books installed since last open are included
    $('lylibrarian').style.display = 'flex'; render(); load(); setTimeout(() => $('lb-in') && $('lb-in').focus(), 50);
  }
  function close() { const ov = $('lylibrarian'); if (ov) ov.style.display = 'none'; }
  A.librarian = { open, close, isOpen: () => !!$('lylibrarian') && $('lylibrarian').style.display !== 'none' };
})();
