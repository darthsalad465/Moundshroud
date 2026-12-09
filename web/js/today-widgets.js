// Today's widget catalogue, saved grid, and live views of existing app sections.
(() => {
  const storageKey = 'today_widgets_v1';
  const maxWidth = 4, maxHeight = 14;
  const native = [
    ['ask', 'Ask Moundshroud', 'tdask', 4, 2], ['alerts', 'Backup and storage', 'tdalert', 4, 1],
    ['day', 'Your day', 'tdday', 2, 4], ['reminders', 'Reminders', 'tdrem', 1, 4],
    ['resume', 'Pick up where you left off', 'tdresume', 1, 4],
    ['spiritual', 'Spiritual', 'tdsp', 4, 6], ['music', 'Music', 'tdmu', 4, 5],
    ['study', 'Study', 'tdstudy', 1, 2], ['journal', 'Journal', 'tdjr', 1, 2],
    ['language', 'Language', 'tdlang', 1, 2], ['history', 'This day in history', 'tdhist', 1, 3],
    ['community', 'Community', 'tdcom', 2, 3], ['routines', 'Agent routines', 'tdrt', 2, 3], ['tip', 'Tip', 'tdtip', 2, 2]
  ];
  const clamp = (value, max, fallback) => Number.isFinite(value) ? Math.max(1, Math.min(max, Math.round(value))) : fallback;
  const initializedTabs = new Set(), live = new Map();
  const types = {
    chat: { label: 'Chat', icon: '💬', tab: 'chat' },
    note: { label: 'Note', icon: '📝', tab: 'notes' },
    book: { label: 'Book', icon: '📚', tab: 'lib' }
  };
  let view = null, layout = null, library, editing = false, shortcuts = [];

  function localBookUrl(value) {
    if (typeof value !== 'string' || value.length > 1800) return '';
    try {
      const url = new URL(value, location.href);
      const local = url.protocol === location.protocol && url.host === location.host;
      const archive = A.libframe?.isLib(value) && url.pathname.startsWith('/wiki/content/');
      if ((!local && !archive) || !/^\/(?:wiki\/content\/|api\/lib\/(?:greatbook|mine)\/|web\/data\/classics-local\/|chessbooks\/)/.test(url.pathname)) return '';
      return url.pathname + url.search + url.hash;
    } catch (error) { return ''; }
  }

  function targetOf(raw) {
    if (!raw || !Object.hasOwn(types, raw.kind) || typeof raw.key !== 'string' || !raw.key.trim() || raw.key.length > 1800) return null;
    const title = String(raw.title || '').replace(/\s+/g, ' ').trim().slice(0, 180) || types[raw.kind].label;
    if (raw.kind !== 'book') return { kind: raw.kind, key: raw.key, title };
    const url = localBookUrl(raw.url), key = localBookUrl(raw.key);
    if (!url || !key) return null;
    const p = Number(raw.spot?.p);
    const spot = Number.isFinite(p) ? { p: Math.min(1, Math.max(0, p)), q: String(raw.spot.q || '').slice(0, 120) } : null;
    return { kind: 'book', key, title, url, spot };
  }

  function readLayout(defaults) {
    try {
      const saved = JSON.parse(ls.get(storageKey, 'null'));
      if (Array.isArray(saved)) {
        const seen = new Set();
        return saved.flatMap(item => {
          if (!item || typeof item.id !== 'string' || !/^(?:card|section|shortcut|item):[\w-]+$/.test(item.id) || seen.has(item.id)) return [];
          const target = item.id.startsWith('item:') ? targetOf(item.target) : null;
          if (item.id.startsWith('item:') && !target) return [];
          seen.add(item.id);
          return [{ id: item.id, w: clamp(item.w, maxWidth, 1), h: clamp(item.h, maxHeight, 2),
            ...(item.id.startsWith('section:') ? { live: item.live !== false } : {}), ...(target ? { target } : {}) }];
        });
      }
    } catch (error) {}
    return defaults.map(({ id, w, h }) => ({ id, w, h }));
  }

  function save() { ls.set(storageKey, JSON.stringify(layout)); }

  function catalogue() {
    const entries = native.map(([key, label, node, w, h]) => ({ id: 'card:' + key, key, label, node, w, h, category: 'Today cards' }));
    const defaults = new Map(shortcuts.map(([key, icon, label, detail]) => [key, { icon, label, detail }]));
    const tabs = [...new Set([...A.order, ...Object.keys(A.tabs)])].filter(id =>
      id !== 'home' && !A.tabs[id]?.hidden && !!document.getElementById('p-' + id));
    for (const key of tabs) {
      const fallback = defaults.get(key);
      const label = A.tabs[key].label;
      const icon = A.NAVIC[key] || fallback?.icon || '↗';
      entries.push({ id: 'section:' + key, key, label, icon, w: 2, h: 6, category: 'Sections' });
      entries.push({ id: 'shortcut:' + key, key, label: fallback?.label || label, icon,
        detail: fallback?.detail, w: 1, h: 1, category: 'Shortcuts' });
    }
    return new Map(entries.map(entry => [entry.id, entry]));
  }

  function ensureLayout(entries) {
    if (layout) return;
    entries ||= catalogue();
    const defaults = ['card:ask', 'card:alerts', 'card:day', 'card:reminders', 'card:resume',
      ...shortcuts.map(([id]) => 'shortcut:' + id), ...native.slice(5).filter(([key]) => key !== 'community' && key !== 'routines').map(([id]) => 'card:' + id)];
    layout = readLayout(defaults.map(id => entries.get(id)).filter(Boolean));
  }

  function findItem(kind, key) {
    ensureLayout();
    if (kind === 'book') key = localBookUrl(key);
    return layout.find(item => item.target?.kind === kind && item.target.key === key);
  }

  function itemEntry(item) {
    return { label: item.target.title, category: 'Pinned item', icon: types[item.target.kind].icon };
  }

  function pinButton(button, kind, key) {
    if (!button) return;
    const pinned = !!key && !!findItem(kind, key);
    button.textContent = pinned ? 'On Today' : 'Pin to Today';
    button.title = pinned ? 'Unpin this ' + kind + ' from Today' : 'Pin this ' + kind + ' to Today';
    button.setAttribute('aria-label', button.title);
    button.setAttribute('aria-pressed', String(pinned));
    button.disabled = !key;
  }

  function forget(kind, keys) {
    ensureLayout();
    const selected = new Set(keys);
    const removed = layout.filter(item => item.target?.kind === kind && selected.has(item.target.key));
    if (!removed.length) return false;
    for (const item of removed) {
      view?.cards.get(item.id)?.remove();
      view?.cards.delete(item.id);
    }
    layout = layout.filter(item => !removed.includes(item));
    if (view) updateEmpty();
    save();
    A.emit('today:pins');
    return true;
  }

  function togglePin(raw) {
    const target = targetOf(raw);
    if (!target) { A.toast('This item cannot be pinned to Today.'); return; }
    if (forget(target.kind, [target.key])) { A.toast('Removed from Today'); return; }
    const item = { id: 'item:' + crypto.randomUUID(), target, w: 1, h: 2 };
    layout.unshift(item);
    if (view) {
      const first = view.grid.firstChild;
      const card = addCard(item, itemEntry(item));
      if (first) move(card, view.grid, first);
      updateEmpty();
    }
    save();
    A.emit('today:pins');
    A.toast('Pinned to Today');
  }

  function updateTarget(kind, key, patch) {
    const item = findItem(kind, key);
    if (!item) return;
    const updated = targetOf({ ...item.target, ...patch, kind });
    if (!updated || JSON.stringify(updated) === JSON.stringify(item.target)) return;
    const duplicate = updated.key === key ? null : findItem(kind, updated.key);
    if (duplicate) forget(kind, [updated.key]);
    const titleChanged = item.target.title !== updated.title;
    item.target = updated;
    const card = view?.cards.get(item.id);
    if (card && titleChanged) {
      card.dataset.label = updated.title;
      card.setAttribute('aria-label', updated.title);
      card.querySelector('.td-pinned-open b').textContent = updated.title;
      card.querySelector('.td-widget-edit b').textContent = updated.title;
      labelControls(card, item);
    }
    save();
  }

  function rememberBook(raw) {
    const target = targetOf(raw), item = target && findItem('book', target.key);
    if (!item || (!target.spot && item.target.url === target.url)) return;
    updateTarget('book', target.key, { url: target.url, spot: target.spot });
  }

  async function openPinned(item) {
    const { kind, key, title, url, spot } = item.target;
    const tab = types[kind].tab;
    if (await A.lazy?.load(tab) === false) throw new Error('Could not open ' + title);
    if (kind === 'chat') return A.chat.openMatch(key, -1);
    if (kind === 'book') {
      return A.library.read(url, title, { bookKey: key, spot: spot || A.bm.lastPos(url) });
    }
    A.showTab(tab);
    await A.notes.open(key);
  }

  function move(node, parent, next = null) {
    if (typeof parent.moveBefore === 'function' && node.isConnected && parent.isConnected) parent.moveBefore(node, next);
    else parent.insertBefore(node, next);
  }

  function unmount(key) {
    const item = live.get(key);
    if (!item) return;
    const { panel, mark, slot, start } = item;
    live.delete(key);
    panel.classList.remove('td-section-panel');
    if (mark.parentNode) move(panel, mark.parentNode, mark);
    mark.remove();
    slot.hidden = true;
    start.textContent = 'Use here';
  }

  async function activate(card, entry, focus = true) {
    const key = entry.key, slot = card.querySelector('.td-section-slot'), start = card.querySelector('[data-widget-use]');
    if (live.has(key) || start.disabled || A.cur !== 'home') return;
    if (A.apps?.isFloating(key)) { if (focus) A.toast('Dock the floating window before using it on Today.'); return; }
    start.disabled = true;
    start.textContent = 'Loading…';
    try {
      const loaded = await A.lazy?.load(key);
      const panel = document.getElementById('p-' + key);
      if (A.cur !== 'home' || editing || !card.isConnected || live.has(key)) return;
      if (loaded === false || !panel) throw new Error('Could not load this section.');
      if (A.apps?.isFloating(key)) return;
      const mark = document.createComment('Today widget: ' + key);
      panel.before(mark);
      panel.classList.add('td-section-panel');
      move(panel, slot);
      slot.hidden = false;
      start.textContent = 'Hide here';
      live.set(key, { panel, mark, slot, start });
      if (!initializedTabs.has(key)) {
        initializedTabs.add(key);
        try { await A.tabs[key].onShow?.(); }
        catch (error) { if (focus) A.toast(error.message || 'Could not start this section.'); }
      }
      if (focus && live.has(key) && (document.activeElement === start || document.activeElement === document.body)) {
        slot.focus({ preventScroll: true });
      }
    } catch (error) {
      if (focus) A.toast(error.message || 'Could not open this widget.');
    } finally { start.disabled = false; start.textContent = live.has(key) ? 'Hide here' : 'Use here'; }
  }

  function columns() {
    if (!view) return;
    const width = view.grid.clientWidth;
    view.cols = width < 480 ? 1 : width < 750 ? 2 : width < 1000 ? 3 : 4;
    view.grid.style.setProperty('--td-columns', view.cols);
    for (const entry of layout) if (view.cards.has(entry.id)) applySize(view.cards.get(entry.id), entry);
  }

  function applySize(card, item) {
    card.style.setProperty('--td-width', Math.min(item.w, view.cols));
    card.style.setProperty('--td-height', item.h);
    const handle = card.querySelector('[data-widget-size]');
    handle.setAttribute('aria-label', 'Resize ' + card.dataset.label + ', ' + item.w + ' wide by ' + item.h + ' high. Use arrow keys to change size.');
  }

  function labelControls(card, item) {
    for (const button of card.querySelectorAll('[data-widget-action]')) button.setAttribute('aria-label', button.title + ' — ' + card.dataset.label);
    applySize(card, item);
  }

  function resize(event, card, control) {
    if (!editing || event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const item = layout.find(entry => entry.id === card.dataset.widget);
    const style = getComputedStyle(view.grid), gap = parseFloat(style.gap) || 10;
    const column = (view.grid.clientWidth + gap) / view.cols;
    const row = (parseFloat(style.getPropertyValue('--td-row-size')) || 74) + gap;
    const from = { w: item.w, h: item.h }, x = event.clientX, y = event.clientY;
    const controller = new AbortController(), signal = controller.signal;
    control.setPointerCapture(event.pointerId);
    card.classList.add('td-resizing');
    control.addEventListener('pointermove', ev => {
      const dx = Math.round((ev.clientX - x) / column), dy = Math.round((ev.clientY - y) / row);
      item.w = dx && view.cols > 1 ? clamp(Math.min(from.w, view.cols) + dx, view.cols, from.w) : from.w;
      item.h = clamp(from.h + dy, maxHeight, from.h);
      applySize(card, item);
    }, { signal });
    function finish(ev) {
      controller.abort();
      card.classList.remove('td-resizing');
      if (ev.type === 'pointerup') save();
      else { Object.assign(item, from); if (view) applySize(card, item); }
    }
    control.addEventListener('pointerup', finish, { signal });
    control.addEventListener('pointercancel', finish, { signal });
    control.addEventListener('lostpointercapture', finish, { signal });
  }

  function adjust(card, action) {
    const index = layout.findIndex(item => item.id === card.dataset.widget), item = layout[index];
    if (action === 'remove') {
      if (item.id.startsWith('section:')) {
        const key = item.id.slice(8);
        unmount(key);
      }
      const body = card.querySelector('.td-widget-body');
      const nativeNode = body.querySelector('[data-td-native]');
      if (nativeNode) view.source.append(nativeNode);
      layout.splice(index, 1);
      view.cards.delete(item.id);
      card.remove();
      view.add.focus();
      updateEmpty();
      if (item.target) A.emit('today:pins');
    } else {
      const next = action === 'earlier' ? card.previousElementSibling : card.nextElementSibling;
      if (!next) return;
      move(card, view.grid, action === 'earlier' ? next : next.nextElementSibling);
      return saveOrder();
    }
    save();
  }

  function saveOrder() {
    const ordered = new Map(layout.map(entry => [entry.id, entry]));
    const placed = [...view.grid.children].map(card => card.dataset.widget).filter(id => ordered.has(id));
    const visible = new Set(placed);
    layout = placed.map(id => ordered.get(id)).concat(layout.filter(entry => !visible.has(entry.id)));
    save();
  }

  function addCard(item, entry) {
    const card = document.createElement('article');
    card.className = 'td-widget td-card';
    card.dataset.widget = item.id;
    card.dataset.label = entry.label;
    card.setAttribute('aria-label', entry.label);
    card.innerHTML = '<div class="td-widget-edit"><span class="td-grip" title="Drag to move" aria-hidden="true">⠿</span><b></b>' +
      '<button type="button" class="ib" data-widget-action="earlier" title="Move earlier">↑</button>' +
      '<button type="button" class="ib" data-widget-action="later" title="Move later">↓</button>' +
      '<button type="button" class="ib" data-widget-action="remove" title="Remove widget">×</button></div>' +
      '<div class="td-widget-body"></div><button type="button" class="td-resize" data-widget-size title="Drag to resize, or use arrow keys">◢</button>';
    card.querySelector('.td-widget-edit b').textContent = entry.label;
    const body = card.querySelector('.td-widget-body'), size = card.querySelector('[data-widget-size]');
    if (item.target) {
      card.classList.add('td-pinned');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'td-pinned-open';
      button.innerHTML = '<span class="td-widget-icon" aria-hidden="true"></span><span class="td-widget-label"><small class="mute"></small><b></b></span><span class="td-pinned-arrow" aria-hidden="true">↗</span>';
      button.querySelector('.td-widget-icon').textContent = entry.icon;
      button.querySelector('small').textContent = types[item.target.kind].label;
      button.querySelector('b').textContent = entry.label;
      button.onclick = () => openPinned(item).catch(error => A.toast(error.message || 'Could not open this pin.'));
      body.append(button);
    } else if (entry.node) {
      const source = document.getElementById(entry.node);
      if (source) {
        source.dataset.tdNative = '';
        source.classList.remove('td-card', 'td-wide');
        body.append(source);
      }
    } else if (entry.category === 'Shortcuts') {
      card.classList.add('td-shortcut');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'td-shortcut-open';
      button.innerHTML = '<span class="td-widget-icon" aria-hidden="true"></span><span class="td-widget-label"><b></b><small class="mute" hidden></small></span>';
      button.querySelector('.td-widget-icon').textContent = entry.icon;
      button.querySelector('b').textContent = entry.label;
      if (entry.detail) {
        const detail = button.querySelector('small');
        detail.textContent = entry.detail;
        detail.hidden = false;
      }
      button.onclick = () => A.showTab(entry.key);
      body.append(button);
    } else {
      card.classList.add('td-section-widget');
      body.innerHTML = '<div class="td-section-bar"><span class="td-widget-icon" aria-hidden="true"></span><b></b>' +
        '<button type="button" class="ib" data-widget-use>Use here</button><button type="button" class="ib" data-widget-full>Open section</button></div>' +
        '<div tabindex="-1" class="td-section-slot" hidden></div>';
      body.querySelector('.td-widget-icon').textContent = entry.icon;
      body.querySelector('b').textContent = entry.label;
      body.querySelector('[data-widget-use]').onclick = () => {
        if (live.has(entry.key)) {
          item.live = false;
          unmount(entry.key);
        } else {
          item.live = true;
          activate(card, entry);
        }
        save();
      };
      body.querySelector('[data-widget-full]').onclick = () => A.showTab(entry.key);
    }
    for (const button of card.querySelectorAll('[data-widget-action]')) button.onclick = () => adjust(card, button.dataset.widgetAction);
    size.onpointerdown = event => resize(event, card, size);
    size.onkeydown = event => {
      const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
      if (!step || !editing) return;
      event.preventDefault();
      if (step[0] && view.cols > 1) item.w = clamp(Math.min(item.w, view.cols) + step[0], view.cols, item.w);
      if (step[1]) item.h = clamp(item.h + step[1], maxHeight, item.h);
      applySize(card, item);
      save();
    };
    body.inert = editing;
    view.cards.set(item.id, card);
    view.grid.append(card);
    labelControls(card, item);
    if (entry.node) view.init(entry.node);
    if (item.live && !editing) activate(card, entry, false);
    return card;
  }

  function updateEmpty() { view.empty.hidden = !!view.cards.size; }

  function toggleEdit(on) {
    editing = on;
    if (on) for (const key of live.keys()) unmount(key);
    view.grid.classList.toggle('td-editing', on);
    view.edit.textContent = on ? 'Done' : 'Edit layout';
    view.edit.setAttribute('aria-pressed', String(on));
    view.sort?.option('disabled', !on);
    const entries = on ? null : catalogue();
    for (const card of view.cards.values()) {
      card.querySelector('.td-widget-body').inert = on;
      const entry = entries?.get(card.dataset.widget);
      if (entry?.category === 'Sections' && layout.find(item => item.id === entry.id)?.live) activate(card, entry, false);
    }
  }

  function picker() {
    if (library?.open) return;
    library = document.createElement('dialog');
    library.className = 'td-widget-picker';
    library.setAttribute('aria-labelledby', 'td-picker-title');
    library.innerHTML = '<div class="td-picker-head"><h2 id="td-picker-title">Add widgets</h2><button type="button" class="ib">Close</button></div>' +
      '<div class="td-picker-filter"><input type="search" aria-label="Find a widget" placeholder="Find a section or widget">' +
      '<select aria-label="Widget type"><option>Sections</option><option>Today cards</option><option>Shortcuts</option><option>All</option></select></div>' +
      '<div class="td-picker-items"></div>';
    document.body.append(library);
    const input = library.querySelector('input'), filter = library.querySelector('select'), items = library.querySelector('.td-picker-items');
    const draw = () => {
      const query = input.value.trim().toLowerCase(), selected = filter.value, added = new Set(layout.map(item => item.id));
      const options = [...catalogue().values()].filter(entry => (selected === 'All' || selected === entry.category) &&
        (entry.label + ' ' + entry.key + ' ' + entry.category).toLowerCase().includes(query))
        .sort((a, b) => a.label.localeCompare(b.label));
      items.innerHTML = options.length ? options.map(entry => '<button type="button" class="ib" data-add-widget="' + esc(entry.id) + '"' +
        (added.has(entry.id) ? ' disabled' : '') + '><b>' + esc(entry.label) + '</b><span>' +
        (added.has(entry.id) ? 'Added' : selected === 'All' ? esc(entry.category) : 'Add') + '</span></button>').join('') : '<p class="mute">No matching widgets.</p>';
    };
    library.querySelector('.td-picker-head button').onclick = () => library.close();
    const dialog = library;
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (library === dialog) library = null;
      if (A.cur === 'home') view?.add.focus();
    });
    input.oninput = filter.onchange = draw;
    items.onclick = event => {
      const id = event.target.closest('[data-add-widget]')?.dataset.addWidget, entry = catalogue().get(id);
      if (!entry || layout.some(item => item.id === id)) return;
      const item = { id, w: entry.w, h: entry.h, ...(entry.category === 'Sections' ? { live: true } : {}) };
      layout.push(item);
      addCard(item, entry);
      save();
      updateEmpty();
      draw();
      input.focus();
    };
    draw();
    library.showModal();
    input.focus();
  }

  function detach() {
    if (library?.open) library.close();
    for (const key of live.keys()) unmount(key);
    if (!view) return;
    view.sort?.destroy();
    view.observer.disconnect();
    view = null;
    editing = false;
  }

  function attach(root, init = () => {}) {
    const grid = root.querySelector('#td-widgets'), source = root.querySelector('#td-widget-source');
    const add = root.querySelector('#td-widget-add'), edit = root.querySelector('#td-widget-edit');
    view = { grid, source, add, edit, empty: root.querySelector('#td-widget-empty'), init, cards: new Map(), cols: maxWidth };
    const entries = catalogue();
    ensureLayout(entries);
    columns();
    for (const item of layout) {
      if (item.target) addCard(item, itemEntry(item));
      else if (entries.has(item.id)) addCard(item, entries.get(item.id));
    }
    if (window.Sortable) view.sort = new window.Sortable(grid, {
      handle: '.td-grip', animation: 140, disabled: true, forceFallback: true, fallbackOnBody: true,
      fallbackTolerance: 4, onEnd: saveOrder
    });
    view.observer = new ResizeObserver(columns);
    view.observer.observe(grid);
    add.onclick = picker;
    edit.onclick = () => toggleEdit(!editing);
    updateEmpty();
  }

  A.on('tab:hide', tab => { if (tab === 'home') detach(); });
  A.todayWidgets = { attach, detach, shortcuts: rows => { shortcuts = rows; }, release: unmount, isLive: id => live.has(id),
    pinButton, togglePin, updateTarget, forget, rememberBook, hasPin: (kind, key) => !!findItem(kind, key) };
})();
