/* The terminal owns the host, and this module owns note storage and editing. */
const MoundShellNotepad = {
  create({ getHost, refocus, escape: esc }) {
    /* A notepad that belongs to moundshell alone. Its notes live in this browser under their own key, so nothing here
       reads or writes the Notes tab or the Assistant Notes folder. Everything is local, so every button answers at once. */
    const SHELL_NOTES_KEY = 'ms_shell_notes_v1';
    let notesUI = null;
    function shellNotesRead() {
      try {
        const raw = localStorage.getItem(SHELL_NOTES_KEY);
        const list = raw ? JSON.parse(raw) : [];
        return Array.isArray(list) ? list : [];
      } catch (e) { return []; }
    }
    function shellNotesWrite(list) {
      try { localStorage.setItem(SHELL_NOTES_KEY, JSON.stringify(list.slice(0, 500))); } catch (e) { }
    }
    async function open() {
      if (notesUI && notesUI.root.isConnected) {
        notesUI.root.style.display = 'flex';
        notesUI.reload();
        const t = notesUI.root.querySelector('#antext');
        if (t) t.focus();
        return;
      }
      const root = document.createElement('div');
      root.id = 'aeshellnotes';
      root.style.cssText = 'position:absolute;inset:48px 10px 10px;display:flex;flex-direction:column;background:#04080a;border:1px solid #1d7a4d;border-radius:8px;box-shadow:0 0 26px rgba(34,197,94,.18);font-family:ui-monospace,Consolas,"Courier New",monospace;color:#7cf0ad;overflow:hidden;z-index:40';
      root.innerHTML =
        '<div style="display:flex;gap:8px;align-items:center;padding:7px 10px;border-bottom:1px solid #113a26;background:#07120c">' +
        '<b style="letter-spacing:.04em">🗒 MOUNDSHELL NOTEPAD</b><span id="anfolder" style="font-size:11px;opacity:.6">kept inside moundshell · not the Notes tab</span><span style="flex:1"></span>' +
        '<input id="anq" placeholder="filter" style="width:130px;background:#020605;border:1px solid #17452c;color:#8ef5bd;border-radius:4px;padding:3px 6px;font-family:inherit;font-size:11.5px">' +
        '<button type="button" class="ib" id="annew">＋ New</button><button type="button" class="ib" id="anclose" title="Close the notepad (Esc)">✕</button></div>' +
        '<div style="display:flex;flex:1;min-height:0">' +
        '<div id="anlist" style="width:216px;overflow:auto;border-right:1px solid #113a26;background:#03070a"></div>' +
        '<div style="flex:1;display:flex;flex-direction:column;min-width:0">' +
        '<div style="display:flex;gap:6px;align-items:center;padding:6px 8px;border-bottom:1px solid #0e2a1c">' +
        '<input id="antitle" placeholder="untitled note" style="flex:1;min-width:80px;background:#020605;border:1px solid #17452c;color:#a8ffd0;border-radius:4px;padding:3px 6px;font-family:inherit;font-size:12.5px">' +
        '<span id="anst" style="font-size:11px;opacity:.7;white-space:nowrap"></span>' +
        '<button type="button" class="ib" id="ansave">💾 Save</button><button type="button" class="ib" id="andel">🗑 Delete</button></div>' +
        '<textarea id="antext" spellcheck="false" placeholder="> write anything here. These notes stay in moundshell; the Notes tab never sees them." style="flex:1;min-height:0;background:#020506;border:0;outline:0;color:#8ef5bd;padding:10px 12px;font-family:inherit;font-size:12.5px;line-height:1.55;resize:none"></textarea>' +
        '<div id="anfoot" style="font-size:11px;opacity:.62;padding:5px 9px;border-top:1px solid #0e2a1c"></div>' +
        '</div></div>';
      getHost().appendChild(root);
      const q = id => root.querySelector('#' + id);
      const text = q('antext'), title = q('antitle'), listEl = q('anlist');
      let list = shellNotesRead(), cur = null, dirty = false, saveTimer = 0, delAt = 0;
      const status = m => { q('anst').textContent = m; };
      const words = () => {
        const w = text.value.trim() ? text.value.trim().split(/\s+/).length : 0;
        return w + ' word' + (w === 1 ? '' : 's') + ' · ' + text.value.length + ' chars';
      };
      const foot = m => { q('anfoot').textContent = m || (words() + ' · Ctrl+S saves · Esc closes · this notepad is moundshell’s own; the Notes tab is separate'); };
      const disarm = () => { if (delAt) { delAt = 0; q('andel').textContent = '🗑 Delete'; } };
      const mark = () => { status(dirty ? '● unsaved' : cur ? 'saved' : 'new'); foot(); };
      function draw() {
        const f = q('anq').value.trim().toLowerCase();
        const rows = list.slice().sort((a, b) => (b.at || 0) - (a.at || 0)).filter(n => !f || ((n.title || '') + ' ' + (n.body || '')).toLowerCase().includes(f));
        listEl.innerHTML = rows.length ? rows.map(n =>
          '<button type="button" data-note="' + esc(n.id) + '" style="display:block;width:100%;text-align:left;padding:7px 9px;background:' + (cur && cur.id === n.id ? '#0d2a1c' : 'transparent') + ';border:0;border-bottom:1px solid #0b2417;color:' + (cur && cur.id === n.id ? '#b9ffd9' : '#7cf0ad') + ';font-family:inherit;font-size:12px;cursor:pointer">' +
            '<b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(n.title || 'untitled note') + '</b>' +
            '<span style="display:block;opacity:.55;font-size:10.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(String(n.body || '').replace(/\s+/g, ' ').slice(0, 60)) + '</span></button>').join('') :
          '<div style="padding:10px;font-size:11.5px;opacity:.6">' + (list.length ? 'nothing matches' : 'empty notepad — press ＋ New') + '</div>';
        listEl.querySelectorAll('[data-note]').forEach(b => b.onclick = () => pick(b.dataset.note));
        foot();
      }
      function save(quiet) {
        clearTimeout(saveTimer);
        if (!cur) {
          if (!title.value.trim() && !text.value.trim()) return false;
          cur = { id: 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: Date.now() };
          list.push(cur);
        }
        cur.title = title.value.trim() || 'untitled note';
        cur.body = text.value;
        cur.at = Date.now();
        shellNotesWrite(list);
        dirty = false; mark(); draw();
        if (!quiet) status('saved ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        return true;
      }
      function pick(id) {
        if (dirty) save(true);
        const n = list.find(x => x.id === id);
        if (!n) return status('that note is gone');
        cur = n; title.value = n.title || ''; text.value = n.body || '';
        dirty = false; disarm(); mark(); draw();
        text.focus();
      }
      q('anclose').onclick = () => { if (dirty) save(true); root.style.display = 'none'; refocus(); };
      q('anq').oninput = draw;
      q('annew').onclick = () => {
        if (dirty && cur) save(true);
        cur = null; title.value = ''; text.value = ''; dirty = false; disarm(); mark(); draw();
        text.focus();
      };
      q('ansave').onclick = () => { if (!save(false)) status('write something first'); };
      q('andel').onclick = () => {
        if (!cur) return status('nothing selected');
        if (!delAt) {
          delAt = Date.now();
          q('andel').textContent = '🗑 Confirm';
          status('press Delete again to remove “' + (cur.title || 'untitled note') + '”');
          return;
        }
        disarm();
        list = list.filter(x => x.id !== cur.id);
        shellNotesWrite(list);
        cur = null; title.value = ''; text.value = ''; dirty = false;
        mark(); draw();
        status('note deleted');
        text.focus();
      };
      text.addEventListener('input', () => {
        dirty = true; disarm(); mark();
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => { if (dirty) save(true); }, 900);
      });
      title.addEventListener('input', () => { dirty = true; disarm(); mark(); });
      root.addEventListener('keydown', e => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); q('anclose').click(); }
        else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(false); }
        e.stopPropagation();
      });
      notesUI = { root, reload: () => { list = shellNotesRead(); draw(); }, hide: () => { root.style.display = 'none'; } };
      mark();
      draw();
      text.focus();
    }
    return { open };
  }
};
