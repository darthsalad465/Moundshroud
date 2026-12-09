// Ctrl+K searches saved content and the command registry without waiting for slower sources.
(() => {
  let hits = [], hi = 0, t, request, el, input, box, back;

  const ICONS = { 'Go to': '▸', 'Do': '⚡', 'Look': '🎨', 'Help': '💡' };
  const clip = (s, n) => esc(String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').slice(0, n));

  const open = () => {
    if (el) { input.focus(); return; }
    /* A palette that is still fading out is still in the page for a moment, and its inner #ksq / #ksres would be found by
       getElementById BEFORE the new ones - so the results (and the typing handler) went into a box that was about to be
       removed, and the palette looked empty and dead. Anything left over is taken out first. */
    document.querySelectorAll('#cmdx, .cmdbox').forEach(n => { const w = n.closest('#cmdx') || n; w.remove(); });
    /* where the caret was, so closing the palette puts you back where you were instead of nowhere */
    try { const a = document.activeElement; back = a && a !== document.body && a !== document.documentElement && document.contains(a) && a.focus ? a : null; } catch (e) { back = null; }
    el = document.createElement('div'); el.id = 'cmdx'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Search Everything'); el.setAttribute('aria-modal', 'true');
    el.innerHTML = '<div class="cmdbox"><div class="cmdhd"><span class="cmdic" aria-hidden="true">🔎</span><input id="ksq" type="text" role="combobox" aria-expanded="true" aria-controls="ksres" aria-label="Search Everything" autocomplete="off" spellcheck="false" maxlength="180" placeholder="Search chats, notes, files, books, or commands"><button type="button" class="ib" id="ksclose" aria-label="Close search">×</button></div><div class="cmdbd" id="ksres" role="listbox" aria-label="Search results"></div><div class="cmdf" id="ksf"></div></div>';
    document.body.appendChild(el);
    input = $('ksq'); box = $('ksres');
    document.documentElement.classList.add('cmding');
    el.onmousedown = e => { if (e.target === el) close(); };
    $('ksclose').onclick = () => close();
    box.onclick = e => { const h = e.target.closest('.hit'); if (h && hits[+h.dataset.i]) go(hits[+h.dataset.i]); };
    document.addEventListener('keydown', onDoc, true);                  // Escape beats the app's own back-out, and never lets it navigate away underneath
    input.oninput = () => {
      cancelSearch();
      const query = input.value.trim();
      const pending = query.length > 1 && !query.startsWith('>');
      hi = 0;
      draw(query, pending ? { pending: 1 } : null);
      if (pending) t = setTimeout(() => remote(query), 220);
    };
    input.onkeydown = e => {
      if (e.isComposing) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); hi = Math.max(0, Math.min(hits.length - 1, hi + 1)); mark(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); hi = Math.max(0, hi - 1); mark(); }
      else if (e.key === 'PageDown') { e.preventDefault(); hi = Math.max(0, Math.min(hits.length - 1, hi + 6)); mark(); }
      else if (e.key === 'PageUp') { e.preventDefault(); hi = Math.max(0, hi - 6); mark(); }
      else if (e.key === 'Home' && !input.value) { e.preventDefault(); hi = 0; mark(); }
      else if (e.key === 'Enter') { e.preventDefault(); if (hits[hi]) go(hits[hi]); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    };
    draw('', null);
    input.focus();
  };

  const onDoc = e => {
    if (!el) return;
    if (e.isComposing) return;
    if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); return; }
    if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === input ? $('ksclose') : input).focus(); return; }
    /* Alt+1 to 9 would jump to another area behind the palette, and Ctrl+K would open a second one. Everything else -
       including AltGr characters, paste and the keys that belong to the text box - is left alone. */
    if (e.altKey && /^[1-9]$/.test(e.key || '')) e.stopPropagation();
    if ((e.ctrlKey || e.metaKey) && String(e.key || '').toLowerCase() === 'k') { e.preventDefault(); e.stopPropagation(); input.focus(); }
  };

  function cancelSearch() {
    clearTimeout(t);
    request?.abort();
    request = null;
  }

  const close = (restore = true) => {
    if (!el) return;
    cancelSearch();
    document.removeEventListener('keydown', onDoc, true);
    el.classList.add('out');
    const gone = el; el = null; input = null; box = null;
    setTimeout(() => gone.remove(), 120);                           /* open() sweeps up anything still fading before it builds the new one */
    document.documentElement.classList.remove('cmding');
    if (restore && back?.isConnected) back.focus();
    back = null;
  };

  const go = async h => {
    if (!h) return;
    const fn = h.go || (h.cmd ? () => A.cmd.run(h.cmd) : null);
    if (!fn) return;
    close(false);
    try { await fn(); } catch (e) { A.toast(e.message || 'Could not open that result.'); }
  };

  const mark = () => {
    const rows = box ? box.querySelectorAll('.hit') : [];
    rows.forEach(r => {
      const selected = +r.dataset.i === hi;
      r.classList.toggle('hi', selected);
      r.setAttribute('aria-selected', String(selected));
    });
    const on = rows[hi]; if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest' });
    if (on) input.setAttribute('aria-activedescendant', on.id);
    else input.removeAttribute('aria-activedescendant');
  };

  function remote(query) {
    const current = request = new AbortController();
    const folders = [...new Set([ls.get('coding_search_folder', ''), ...(A.projects?.searchFolders() || [])].filter(Boolean))].slice(0, 8);
    const scopes = folders.length ? ['personal', 'coding', 'archive'] : ['personal', 'archive'];
    const result = { pending: scopes.length, errors: 0 };
    for (const scope of scopes) search(scope);

    async function search(scope) {
      try {
        const response = await fetch('/api/search', {
          method: 'POST', body: JSON.stringify({ q: query, scope, ...(scope === 'coding' ? { folders } : {}) }),
          signal: current.signal
        });
        if (!response.ok) throw new Error('Search request failed');
        Object.assign(result, await response.json());
      } catch (error) {
        if (current.signal.aborted) return;
        result.errors++;
      }
      if (current !== request || !box) return;
      result.pending--;
      draw(query, result, true);
    }
  }

  function draw(v, r, refresh = false) {
    if (!box) return;
    const selected = refresh && hi > 0 ? hits[hi]?.key : null;
    hits = [];
    let h = '';
    const grp = (name, items) => {
      if (!items.length) return;
      h += '<div role="group" aria-label="' + esc(name) + '"><div class="grp" aria-hidden="true">' + esc(name) + '</div>';
      items.forEach(it => {
        const index = hits.push(it) - 1;
        h += '<div class="hit" id="ks-hit-' + index + '" role="option" data-i="' + index + '">' + (it.ic || '') +
          '<span class="hbody">' + it.title + (it.sub ? '<span class="hsub">' + it.sub + '</span>' : '') + '</span>' +
          (it.keys ? '<kbd>' + esc(it.keys) + '</kbd>' : '') + '</div>';
      });
      h += '</div>';
    };
    const vt = v.trim(), first = (vt.split(/\s+/)[0].replace(/[^\p{L}'-]/gu, '') || vt).slice(0, 40);
    const cOnly = vt.charAt(0) === '>';

    if (vt) {
      const c = A.calc.try(vt); if (c) grp('Answer', [{ ic: '<span class="hic">🟰</span>', title: esc(c.label), sub: 'Click to copy', go: () => { A.copy(c.copy); } }]);
    }
    /* commands first: exact/prefix via A.cmd.find, topped up with MiniSearch fuzzy matching for typos */
    const qCmd = cOnly ? vt.slice(1) : vt;
    let found = vt ? A.cmd.find(qCmd, cOnly ? 26 : 7) : [];
    if (qCmd.length > 1 && typeof window.MiniSearch === 'function') {
      try {
        const list = A.cmd.list();
        if (!open._ms || open._msN !== list.length) {
          const ms = new window.MiniSearch({ fields: ['title', 'sub', 'kw', 'group'], storeFields: ['id'], searchOptions: { prefix: true, fuzzy: 0.25, boost: { title: 2 } } });
          ms.addAll(list.map(c => ({ id: c.id, title: c.title || '', sub: c.sub || '', kw: Array.isArray(c.kw) ? c.kw.join(' ') : String(c.kw || ''), group: c.group || '' })));
          open._ms = ms; open._msN = list.length;
        }
        const seen = new Set(found.map(f => f.cmd.id));
        const queryLimit = cOnly ? 26 : 7;
        const commands = new Map(list.map(cmd => [cmd.id, cmd]));
        for (const hit of open._ms.search(qCmd)) {
          if (found.length >= queryLimit) break;
          if (seen.has(hit.id)) continue;
          const cmd = commands.get(hit.id);
          if (cmd) { seen.add(hit.id); found.push({ cmd, at: [] }); }
        }
      } catch (e) { }
    }
    const commandRows = list => list.map(({ cmd, at }) => ({
      key: 'cmd:' + cmd.id, ic: '<span class="hic">' + esc(cmd.icon || ICONS[cmd.group] || '▸') + '</span>',
      title: A.cmd.mark(cmd.title, at), sub: esc(cmd.sub), keys: cmd.keys, cmd
    }));
    const exactCommand = ({ cmd }) => [cmd.title, 'Open ' + cmd.title].some(value => value.toLowerCase() === qCmd.toLowerCase());
    const topCommands = cOnly ? found : found.filter(exactCommand);
    grp('Commands', commandRows(topCommands));

    if (r) {
      const contentStart = hits.length;
      const previews = (where, snippet) => [clip(where, 110), clip(snippet, 170)].filter(Boolean).join(' · ');
      const rows = (group, items, icon, toRow) => grp(group, (items || []).map(item => ({
        title: esc(item.title), ic: '<span class="hic" aria-hidden="true">' + icon + '</span>', ...toRow(item)
      })));
      rows('Chats', r.chats, '💬', x => ({ key: 'chat:' + x.id, sub: previews(x.message >= 0 ? 'Message ' + (x.message + 1) : 'Saved chat', x.snippet), go: () => A.chat.openMatch(x.id, x.message) }));
      rows('Notes', r.notes, '📝', x => ({ key: 'note:' + x.path, sub: previews('', x.snippet), go: async () => {
        await A.lazy?.load('notes');
        A.showTab('notes');
        await (x.id ? A.notes.open(x.id) : A.notes.openByPath(x.path));
      } }));
      rows('Coding files', r.coding, '⌨️', x => ({ key: 'code:' + x.path, sub: previews(x.root, x.relative), go: async () => {
        await A.lazy?.load('coding');
        A.showTab('coding');
        await A.coding.openProject(x.folder, x.path);
      } }));
      rows('Indexed files', r.docs, '📄', x => ({ key: 'doc:' + x.path + ':' + x.page, sub: previews(x.page ? 'Page ' + x.page : x.path, x.snippet),
        go: () => A.viewer.open({ path: x.path, title: x.title, page: x.page, text: x.text }, vt) }));
      rows('Books', r.books, '📕', x => ({ key: 'book:' + x.url, sub: previews(x.author, x.book), go: async () => {
        await A.lazy?.load('lib');
        A.library.read(x.url, x.title, { resume: true });
      } }));
      const bookLinks = new Set((r.books || []).map(book => book.url));
      rows('Offline library', (r.library || []).filter(item => !bookLinks.has(item.url)), '📚', x => ({
        key: 'book:' + x.url, sub: previews(x.book, x.snippet), go: () => A.lib.openUrl(x.url, x.title)
      }));
      if (r.pending || r.errors) h += '<div class="cmdstatus" role="status">' +
        (r.pending ? 'Searching saved content…' : 'Some sources could not be searched.') + '</div>';
      else if (hits.length === contentStart) h += '<div class="cmdstatus" role="status">No saved results.</div>';
    }
    if (!cOnly) grp('Commands', commandRows(found.filter(result => !exactCommand(result))));

    if (!cOnly) {
      if (vt && !r?.pending) grp('Look up', [
        { ic: '<span class="hic">📚</span>', title: 'Search the library for "' + esc(vt.slice(0, 60)) + '"', go: () => A.lib.search(vt) },
        { ic: '<span class="hic">💬</span>', title: 'Ask the AI: ' + esc(vt.slice(0, 80)), sub: 'Send this query to Chat', go: () => { A.showTab('chat'); return A.chat.ask(vt); } },
        { ic: '<span class="hic">📖</span>', title: 'Define "' + esc(first) + '"', go: () => A.lib.define(first) },
        { ic: '<span class="hic">🔤</span>', title: 'Synonyms for "' + esc(first) + '"', go: () => A.thes.open(first) },
        { ic: '<span class="hic">🎵</span>', title: 'Rhymes for "' + esc(first) + '"', go: () => A.rhyme.open(first) }
      ]);
      if (vt.length > 1 && A.finder) { const fr = A.finder.find(vt, 9); if (fr.length) grp('Find in Moundshroud', fr.map(e => ({ ic: '<span class="hic">' + esc(e.ic) + '</span>', title: esc(e.t), sub: esc(e.where), go: e.go }))); }
    }
    /* an empty box: what you used last, then the areas of the app */
    if (!vt) {
      const rec = A.cmd.recent().map(id => A.cmd.byId(id)).filter(Boolean).slice(0, 5);
      grp(rec.length ? 'Recently used' : 'Start here', (rec.length ? rec : ['Settings', 'Open the guide', 'Search everything', 'New chat'].map(t => A.cmd.list().find(c => c.title === t))).filter(Boolean).map(c => ({
        ic: '<span class="hic">' + esc(c.icon || '▸') + '</span>', title: A.cmd.mark(c.title, []), sub: c.sub ? esc(c.sub) : '', keys: c.keys, cmd: c
      })));
      grp('Go to', A.cmd.list().filter(c => (c.id || '').indexOf('tab:') === 0).slice(0, 14).map(c => ({
        ic: '<span class="hic">' + esc(c.icon || '▸') + '</span>', title: esc(c.title), sub: 'Open this area', cmd: c
      })));
    }

    box.innerHTML = h || '<div class="mute small" style="padding:14px 12px">Nothing matches "' + esc(vt) + '".</div>';
    hi = selected ? Math.max(0, hits.findIndex(hit => hit.key === selected)) : 0;
    mark();
    const f = $('ksf');
    if (f) f.innerHTML = '<span><kbd>↑</kbd><kbd>↓</kbd> choose</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span><span class="sp"></span><span>' + (hits.length ? hits.length + ' result' + (hits.length === 1 ? '' : 's') : '') + '</span><span class="mute">start with <b>&gt;</b> for commands only</span>';
  }

  A.search = { open, close };
  $('gs').onclick = open;
})();
