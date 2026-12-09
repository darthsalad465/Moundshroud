// Move content between app sections and reopen local sources from saved notes.
(() => {
  const fence = String.fromCharCode(96).repeat(3);
  const linkPrefix = '/?open-source=';
  const localBook = /^\/(?:wiki\/content\/|api\/lib\/(?:greatbook|mine)\/|web\/data\/classics-local\/)/;
  const aliases = { bash: 'sh', javascript: 'js', python: 'py', typescript: 'ts', markdown: 'md',
    powershell: 'ps1', shell: 'sh', rust: 'rs', 'c++': 'cpp', 'c#': 'cs', csharp: 'cs' };
  const clean = (text, n) => String(text || '').replace(/\s+/g, ' ').trim().slice(0, n);
  let dialog, focusBack;

  function validSource(source) {
    if (!source || typeof source !== 'object') return null;
    const title = clean(source.title, 180);
    if (source.kind === 'chat' && typeof source.id === 'string' && /^[\w.-]{1,130}$/.test(source.id)) {
      const message = Number.isInteger(source.message) && source.message >= 0 ? source.message : -1;
      const signature = typeof source.signature === 'string' && /^[a-z0-9]{1,24}$/.test(source.signature) ? source.signature : '';
      return { kind: 'chat', title, id: source.id, message, signature };
    }
    if (source.kind === 'note' && typeof source.id === 'string' && /^[^\\/:\u0000-\u001f]{1,250}$/.test(source.id)) {
      return { kind: 'note', title, id: source.id };
    }
    if (source.kind === 'book' && typeof source.url === 'string' && source.url.length <= 1300 && localBook.test(source.url)) {
      try {
        const target = new URL(source.url, location.href);
        if (target.protocol !== location.protocol || target.host !== location.host || !localBook.test(target.pathname)) return null;
        const p = Math.max(0, Math.min(1, Number(source.spot?.p) || 0));
        const q = String(source.spot?.q || '').slice(0, 120);
        return { kind: 'book', title, url: target.pathname + target.search, spot: { p, q, quote: true } };
      } catch (error) { return null; }
    }
    return null;
  }

  function sourceLink(source) {
    const checked = validSource(source);
    return checked ? linkPrefix + encodeURIComponent(JSON.stringify(checked)).replace(/[!'()*~]/g, c => '%' + c.charCodeAt(0).toString(16)) : '';
  }

  async function openSource(href) {
    if (typeof href !== 'string' || !href.startsWith(linkPrefix) || href.length > 12000) return;
    let source;
    try { source = validSource(JSON.parse(decodeURIComponent(href.slice(linkPrefix.length)))); } catch (error) {}
    if (!source) { A.toast('This source link is unavailable.'); return; }
    const tab = { book: 'lib', chat: 'chat', note: 'notes' }[source.kind];
    await A.lazy?.load(tab);
    if (tab === 'lib') return A.library.read(source.url, source.title, { spot: source.spot });
    if (tab === 'chat') return A.chat.openMatch(source.id, source.message, source.signature);
    A.showTab('notes');
    await A.notes.open(source.id);
  }

  function noteText(item) {
    let text = item.text;
    if (item.format === 'quote') text = text.split(/\r?\n/).map(line => '> ' + line).join('\n');
    if (item.format === 'code') text = fence + item.lang + '\n' + text + '\n' + fence;
    const href = sourceLink(item.source);
    const title = clean(item.source?.title || item.title, 120).replace(/[[\]\x60<>]/g, '');
    return text + (href ? '\n\nSource: [' + (title || 'Open original') + '](' + href + ')' : '');
  }

  function forElement(text, target, options = {}) {
    const message = target?.closest('.m[data-i]');
    const source = message?.closest('#msgs') ? A.chat?.sourceFor(+message.dataset.i) :
      target?.closest('#p-notes') ? A.notes?.source() : null;
    return open({ text, source, title: source?.title, ...options });
  }

  function open(data) {
    const raw = String(data?.text || '');
    if (!raw.trim()) { A.toast('Select something to send.'); return; }
    if (raw.length > 500000) { A.toast('Select a smaller excerpt before sending.'); return; }
    if (dialog?.open) return;
    const title = clean(data.title || data.source?.title || raw, 95);
    const lang = /^[a-z0-9+#.-]{1,18}$/i.test(data.lang || '') ? data.lang.toLowerCase() : '';
    const item = { text: data.format === 'code' ? raw : raw.trim(), title, lang, format: data.format, source: data.source };
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.id = 'send-to';
      dialog.setAttribute('aria-labelledby', 'send-to-title');
      document.body.append(dialog);
    }
    focusBack = document.activeElement;
    dialog.innerHTML = '<form><header><h2 id="send-to-title">Send to…</h2><button class="ib" type="button" data-close>Close</button></header>' +
      '<p class="send-preview"></p><label for="send-dest">Destination</label><select id="send-dest">' +
      '<option value="new">New note</option><option value="append">Existing note</option><option value="chat">Chat draft</option>' +
      (item.format === 'code' ? '<option value="coding">Coding draft</option>' : '') +
      '</select><label id="send-name-label" for="send-name">Note title</label><input id="send-name" maxlength="100">' +
      '<select id="send-note" aria-label="Choose a note" hidden></select><p class="small send-error" role="status"></p>' +
      '<footer><button type="submit" class="pri">Save to Notes</button></footer></form>';
    const q = selector => dialog.querySelector(selector);
    const form = q('form'), dest = q('#send-dest'), name = q('#send-name'), picker = q('#send-note');
    const submit = q('[type=submit]'), status = q('.send-error'), close = q('[data-close]');
    q('.send-preview').textContent = clean(item.text, 220);
    name.value = title;
    close.onclick = () => dialog.close();
    dialog.onkeydown = event => { if (event.key === 'Escape') event.stopPropagation(); };
    dialog.onclose = () => { if (focusBack?.isConnected) focusBack.focus(); focusBack = null; };
    let loading = false, loaded = false, saving = false;
    const sync = () => {
      const existing = dest.value === 'append', newNote = dest.value === 'new';
      name.hidden = q('#send-name-label').hidden = !newNote;
      picker.hidden = !existing;
      close.disabled = dest.disabled = name.disabled = picker.disabled = saving;
      submit.disabled = saving || (existing && (loading || !picker.value));
      submit.textContent = newNote ? 'Save to Notes' : existing ? 'Add to note' : 'Open draft';
    };
    dest.onchange = async () => {
      status.textContent = '';
      if (dest.value === 'append' && !loaded && !loading) {
        loading = true;
        picker.replaceChildren(new Option('Loading notes…', ''));
        sync();
        try {
          const response = await A.api('/api/notes');
          if (!Array.isArray(response.notes)) throw new Error('Could not load notes.');
          const notes = response.notes.filter(note => !note.code && !note.inert && !(item.source?.kind === 'note' && note.id === item.source.id));
          picker.replaceChildren(new Option(notes.length ? 'Choose a note…' : 'No other text notes available', ''),
            ...notes.map(note => new Option(note.title, note.id)));
          loaded = true;
        } catch (error) {
          picker.replaceChildren(new Option('Notes unavailable', ''));
          if (dest.value === 'append') status.textContent = error.message || 'Could not load notes.';
        } finally { loading = false; }
      }
      if (form.isConnected) sync();
    };
    picker.onchange = sync;
    form.onsubmit = async event => {
      event.preventDefault();
      if (saving) return;
      const destination = dest.value;
      if (destination === 'new' && !name.value.trim()) { name.focus(); return; }
      saving = true;
      status.textContent = '';
      sync();
      try {
        if (destination === 'new' || destination === 'append') {
          await A.lazy?.load('notes');
          const result = await A.notes.capture({ title: name.value.trim(), id: destination === 'append' ? picker.value : '', content: noteText(item) });
          dialog.close();
          A.toast(destination === 'append' ? 'Added to ' + result.title : 'Saved to Notes: ' + result.title);
        } else {
          await A.lazy?.load(destination);
          focusBack = null;
          dialog.close();
          A.showTab(destination);
          if (destination === 'chat') A.chat.addToDraft(noteText(item));
          else {
            const ext = Object.hasOwn(aliases, item.lang) ? aliases[item.lang] :
              /^(?:c|cpp|css|cs|go|html|java|js|json|jsx|lua|md|php|py|rb|rs|sh|sql|ts|tsx|xml|yaml|yml)$/.test(item.lang) ? item.lang : 'txt';
            A.coding.newDraft({ name: 'snippet.' + ext, text: item.text, source: sourceLink(item.source) });
          }
        }
      } catch (error) { status.textContent = error.message || 'Could not send this content.'; }
      finally { saving = false; if (form.isConnected) sync(); }
    };
    dialog.oncancel = event => { if (saving) event.preventDefault(); };
    dialog.showModal();
    dest.focus();
  }

  document.addEventListener('click', event => {
    const href = event.target.closest?.('a')?.getAttribute('href');
    if (!href?.startsWith(linkPrefix)) return;
    event.preventDefault();
    event.stopPropagation();
    openSource(href).catch(error => A.toast(error.message || 'Could not open this source.'));
  }, true);
  document.addEventListener('DOMContentLoaded', () => {
    const current = new URL(location.href), source = current.searchParams.get('open-source');
    if (!source) return;
    current.searchParams.delete('open-source');
    history.replaceState(null, '', current.pathname + current.search + current.hash);
    openSource(linkPrefix + encodeURIComponent(source)).catch(error => A.toast(error.message || 'Could not open this source.'));
  }, { once: true });
  A.sendTo = { open, forElement, openSource };
})();
