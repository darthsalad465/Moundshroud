// Link saved chats, notes and coding folders in projects that can resume from Today.
(() => {
  const key = 'projects_v1';
  const labels = { chat: 'Chat', note: 'Notes', coding: 'Coding' };
  const options = (items, value, label) => items.map(item =>
    '<option value="' + esc(value(item)) + '">' + esc(label(item)) + '</option>').join('');
  const pathKey = path => A.platform.isWin ? path.replace(/\\/g, '/').toLowerCase() : path;
  const contains = (folder, path) => {
    if (!folder) return false;
    const base = pathKey(folder).replace(/\/+$/, '');
    const target = pathKey(path).replace(/\/+$/, '');
    return target === base || target.startsWith(base + '/');
  };
  const read = () => {
    try {
      const saved = JSON.parse(ls.get(key, '{}'));
      if (Array.isArray(saved.items)) return saved;
    } catch (error) {}
    return { items: [], active: '' };
  };
  const state = read();
  const active = () => state.items.find(p => p.id === state.active) || state.items[0];
  let dialog, catalog, loading = false, catalogError = false;

  function save() {
    ls.set(key, JSON.stringify(state));
    renderToday();
  }

  function renderToday() {
    const host = $('td-project-resume');
    if (!host) return;
    const p = active();
    host.innerHTML = '<div class="prj-today"><div><b>' + esc(p?.name || 'Projects') +
      '</b><div class="small mute">' + esc(p?.last?.title || (p ? 'Open linked work' : 'Keep chats, notes, and a coding folder together')) +
      '</div></div><button type="button" class="ib" data-project="manage">' +
      (p ? 'Projects' : 'Create project') + '</button>' +
      (p?.last ? '<button type="button" class="pri" data-project="resume">Resume</button>' : '') + '</div>';
    host.onclick = e => {
      const action = e.target.closest('[data-project]')?.dataset.project;
      if (action === 'manage') show();
      if (action === 'resume' && p?.last) openItem(p, p.last);
    };
  }

  async function refreshCatalog() {
    loading = true;
    catalogError = false;
    render();
    try {
      const [notes, savedChats] = await Promise.all([
        A.api('/api/notes'), A.chat ? A.chat.projectHistory() : A.api('/api/chats')
      ]);
      catalog = { note: notes.notes || [], chat: Array.isArray(savedChats) ? savedChats : [] };
    } catch (error) {
      catalogError = true;
    } finally {
      loading = false;
      if (dialog.open) render();
    }
  }

  function show() {
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.id = 'projects-dialog';
      dialog.setAttribute('aria-labelledby', 'projects-title');
      dialog.addEventListener('click', handleClick);
      dialog.addEventListener('change', handleChange);
      dialog.addEventListener('submit', handleSubmit);
      document.body.append(dialog);
    }
    if (dialog.open) return;
    render();
    dialog.showModal();
    if (!loading) refreshCatalog();
    else render();
  }

  function section(p, kind, heading) {
    const linked = p[kind];
    const items = catalog?.[kind] || [];
    const remaining = items.filter(item => !linked.some(link => link.id === item.id));
    const rows = linked.map(link => {
      const live = items.find(item => item.id === link.id);
      return '<li><button type="button" class="ib prj-item" data-action="open" data-kind="' + kind + '" data-id="' + esc(link.id) + '">' +
        esc(live?.title || link.title) + '</button><button type="button" class="ib" data-action="unlink" data-kind="' + kind +
        '" data-id="' + esc(link.id) + '" aria-label="' + esc('Unlink ' + (live?.title || link.title)) + '">Unlink</button></li>';
    }).join('');
    return '<section class="prj-section"><h4>' + heading + '</h4>' +
      (rows ? '<ul>' + rows + '</ul>' : '') +
      (remaining.length ? '<div class="prj-line"><select data-picker="' + kind + '" aria-label="Existing ' + kind + '">' +
        options(remaining, item => item.id, item => item.title) + '</select><button type="button" class="ib" data-action="link" data-kind="' +
        kind + '">Link ' + kind + '</button></div>' :
        '<div class="small mute">' + (loading ? 'Loading…' : catalogError ? 'Items could not be loaded.' :
          linked.length ? 'All available items are linked.' : 'Create a ' + kind + ' in ' + labels[kind] + ' to link it here.') + '</div>') + '</section>';
  }

  function render() {
    const p = active();
    const list = p ? '<div class="prj-line"><label for="projects-select">Project</label><select id="projects-select" data-select-project>' +
      state.items.map(item => '<option value="' + esc(item.id) + '"' + (item === p ? ' selected' : '') + '>' + esc(item.name) + '</option>').join('') +
      '</select><button type="button" class="ib" data-action="rename">Rename</button>' +
      '<button type="button" class="ib" data-action="remove">Remove</button></div>' : '';
    dialog.innerHTML = '<header class="prj-line"><h2 id="projects-title">Projects</h2><button type="button" class="ib" data-action="close">Close</button></header>' +
      list + '<form class="prj-line"><label class="sr-only" for="project-name">New project name</label><input id="project-name" name="name" maxlength="100" placeholder="New project name" required>' +
      '<button type="submit" class="pri">Create project</button></form>' + (p ?
        '<section class="prj-section"><h4>Coding folder</h4>' + (p.folder ? '<p class="small mute">' + esc(p.folder) + '</p>' : '') +
        '<div class="prj-line">' + (p.folder ? '<button type="button" class="ib" data-action="open" data-kind="coding">Open in Coding</button>' : '') +
        '<button type="button" class="ib" data-action="folder">' + (p.folder ? 'Change folder' : 'Choose folder') + '</button></div></section>' +
        section(p, 'chat', 'Chats') + section(p, 'note', 'Notes') +
        '<label class="prj-context"><input type="checkbox" data-context' + (p.useNotes ? ' checked' : '') +
        '> Use linked notes as sources in linked chats</label>' +
        '<p class="small mute">Chats that use linked notes stay on installed Ollama models.</p>' : '') +
      (catalogError ? '<button type="button" class="ib" data-action="refresh">Retry loading chats and notes</button>' : '');
  }

  function handleSubmit(e) {
    e.preventDefault();
    const field = e.target.elements.name;
    const name = field.value.trim();
    if (!name) { field.focus(); return; }
    const id = crypto.randomUUID();
    state.items.push({ id, name, folder: '', chat: [], note: [], useNotes: false, last: null });
    state.active = id;
    save();
    render();
    dialog.querySelector('[data-select-project]').focus();
  }

  function handleChange(e) {
    if (e.target.matches('[data-select-project]')) {
      state.active = e.target.value;
      save();
      render();
      dialog.querySelector('[data-select-project]').focus();
    } else if (e.target.matches('[data-context]')) {
      active().useNotes = e.target.checked;
      save();
    }
  }

  async function handleClick(e) {
    const b = e.target.closest('[data-action]');
    if (!b) return;
    const { action, kind, id } = b.dataset;
    if (action === 'close') { dialog.close(); return; }
    if (action === 'refresh') { if (!loading) refreshCatalog(); return; }
    const p = active();
    if (!p) return;
    if (action === 'rename' || action === 'remove') {
      dialog.close();
      if (action === 'rename') {
        const name = await A.prompt('Project name', p.name, { title: 'Rename project' });
        if (name?.trim()) p.name = name.trim().slice(0, 100);
      } else if (await A.confirm('Remove “' + p.name + '”? Your chats, notes, and files will stay in place.',
        { title: 'Remove project', okLabel: 'Remove', danger: true })) {
        state.items = state.items.filter(item => item !== p);
        state.active = active()?.id || '';
      }
      save();
      show();
      return;
    }
    if (action === 'open') {
      const item = kind === 'coding' ? { kind, id: p.folder, title: 'Coding folder' } :
        { ...p[kind].find(link => link.id === id), kind };
      return openItem(p, item);
    }
    if (action === 'folder') {
      b.disabled = true;
      try {
        const result = await A.api('/api/pick-folder', {});
        if (result.error) throw new Error(result.error);
        if (!result.path) return;
        p.folder = result.path;
        if ((p.last?.kind === 'coding' || p.last?.kind === 'codeFile') && !contains(p.folder, p.last.id)) p.last = null;
      } catch (error) {
        A.toast(error.message || 'Could not choose a folder.');
        return;
      } finally { b.disabled = false; }
    }
    if (action === 'link') {
      const selected = dialog.querySelector('[data-picker="' + kind + '"]').value;
      const item = catalog[kind].find(x => x.id === selected);
      if (!item) return;
      p[kind].push({ id: item.id, title: item.title });
    }
    if (action === 'unlink') {
      p[kind] = p[kind].filter(item => item.id !== id);
      if (p.last?.kind === kind && p.last.id === id) p.last = null;
    }
    save();
    if (dialog.open) render();
  }

  let opening = false;
  async function openItem(project, item) {
    if (opening) return;
    if (item.kind === 'chat' && A.chat?.busy()) {
      A.toast('Finish or stop the current reply before opening another chat.');
      return;
    }
    opening = true;
    state.active = project.id;
    if (dialog?.open) dialog.close();
    try {
      const tab = item.kind === 'codeFile' ? 'coding' : item.kind === 'note' ? 'notes' : item.kind;
      await A.lazy?.load(tab);
      await A.showTab(tab);
      if (A.cur !== tab) return;
      let opened;
      if (tab === 'chat' && A.chat) {
        await A.chat.projectHistory();
        if (A.cur !== tab) return;
        opened = A.chat.load(item.id, { navigate: false });
      }
      if (tab === 'notes') opened = await A.notes?.open(item.id);
      if (tab === 'coding') opened = await A.coding?.openProject(
        item.kind === 'coding' ? item.id : project.folder, item.kind === 'codeFile' ? item.id : '');
      if (opened) save();
      else {
        A.toast('Could not open the linked item.');
        if (A.cur === tab) show();
      }
    } catch (error) {
      A.toast(error.message || 'Could not open the linked item.');
      show();
    } finally { opening = false; }
  }

  function remember(kind, id, title) {
    const matches = p => kind === 'coding' || kind === 'codeFile' ? contains(p.folder, id) :
      p[kind].some(item => item.id === id);
    const selected = active();
    const p = selected && matches(selected) ? selected : state.items.find(matches);
    if (!p) return;
    const item = p[kind]?.find(link => link.id === id);
    if (item) item.title = title;
    state.active = p.id;
    p.last = { kind, id, title };
    save();
  }

  function renameNote(id, newId, title) {
    let changed = false;
    for (const p of state.items) {
      const item = p.note.find(link => link.id === id);
      if (!item) continue;
      Object.assign(item, { id: newId, title });
      if (p.last?.kind === 'note' && p.last.id === id) Object.assign(p.last, { id: newId, title });
      changed = true;
    }
    if (changed) save();
  }

  function contextProject(chatId) {
    const linked = p => p.chat.some(item => item.id === chatId);
    const selected = active();
    const p = selected && linked(selected) ? selected : state.items.find(linked);
    return p?.useNotes && p.note.length ? p : null;
  }

  async function chatSources(project, query) {
    const words = new Set(query.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || []);
    const notes = await Promise.all(project.note.slice(0, 32).map(async link => {
      try { return await A.api('/api/notes/get?id=' + encodeURIComponent(link.id)); }
      catch (error) { return null; }
    }));
    const excerpts = [];
    for (const note of notes) {
      if (!note?.content) continue;
      let best = '', bestScore = -1;
      for (let start = 0; start < note.content.length; start += 1400) {
        const excerpt = note.content.slice(start, start + 1800).trim();
        if (!excerpt) continue;
        const content = (note.title + ' ' + excerpt).toLowerCase();
        const score = [...words].filter(word => content.includes(word)).length;
        if (score > bestScore) { best = excerpt; bestScore = score; }
      }
      if (best) excerpts.push({ score: bestScore, title: note.title, text: best, kind: 'note', path: note.path, where: project.name + ' · linked note' });
    }
    return excerpts.sort((a, b) => b.score - a.score).slice(0, 5);
  }

  function searchFolders() {
    const selected = active();
    return [selected, ...state.items.filter(p => p !== selected)].filter(p => p?.folder).map(p => p.folder);
  }

  A.projects = { show, renderToday, remember, renameNote, contextProject, chatSources, searchFolders };
})();
