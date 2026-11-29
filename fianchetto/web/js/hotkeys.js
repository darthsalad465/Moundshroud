// Shared hotkey list. Hotkeys.def(area, id, label, defaultKey) registers a key, Hotkeys.match(e, area, id) tests a keydown, Hotkeys.which(e, area) = the id that matches.
//   A key is written "Ctrl+Shift+Z", "Digit1", "Space", "?"; "A|B" = two keys for one action. Ctrl also counts Cmd. A lone symbol (? / ,) ignores Shift.
//   Changed keys are saved in ls 'hotkeys' (JSON { "area.id": key }). Hotkeys.help() = the '?' screen, Hotkeys.ui(host) = the Settings list with Change buttons.
//   Other files only add keys: they keep their own old keys, so nothing needs this file to work.
(() => {
  const defs = [], NAMES = { global: 'Everywhere', editor: 'Position editor', library: 'Library', reader: 'PDF reader', boardsense: 'Board Sense', play: 'Play board', moves: 'Move list' };
  let ov = null;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const load = () => { if (ov) return ov; try { const v = JSON.parse(ls.get('hotkeys', '{}')); ov = v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (e) { ov = {}; } return ov; };
  const save = () => { try { ls.set('hotkeys', JSON.stringify(ov)); } catch (e) { } };
  const def = (area, id, label, key) => { const d = defs.find(x => x.area === area && x.id === id); if (d) { d.label = label; d.def = key; } else defs.push({ area, id, label, def: key }); };
  const get = (area, id) => { const d = defs.find(x => x.area === area && x.id === id); return d ? (typeof load()[area + '.' + id] === 'string' ? ov[area + '.' + id] : d.def) : ''; };
  const set = (area, id, key) => { load()[area + '.' + id] = key; save(); };
  const reset = () => { ov = {}; save(); };
  const one = (s, e) => {
    const p = s.split('+'), main = p.pop(), has = m => p.includes(m), k = e.key === ' ' ? 'Space' : String(e.key);
    if (!(e.code === main || k.toLowerCase() === main.toLowerCase())) return false;
    if (has('Ctrl') !== !!(e.ctrlKey || e.metaKey) || has('Alt') !== !!e.altKey) return false;
    return (main.length === 1 && !/[a-z0-9]/i.test(main)) || has('Shift') === !!e.shiftKey;
  };
  const match = (e, area, id) => get(area, id).split('|').some(s => s && one(s, e));
  const which = (e, area) => { const d = defs.find(x => x.area === area && match(e, area, x.id)); return d ? d.id : null; };
  const fromEvent = e => {
    const k = String(e.key); if (/^(Control|Shift|Alt|Meta|AltGraph|CapsLock)$/.test(k)) return '';
    const m = /^Digit\d$/.test(e.code || '') ? e.code : k === ' ' ? 'Space' : k.length === 1 ? k.toUpperCase() : k;
    return (e.ctrlKey || e.metaKey ? 'Ctrl+' : '') + (e.altKey ? 'Alt+' : '') + (e.shiftKey && !(m.length === 1 && !/[A-Z0-9]/.test(m)) ? 'Shift+' : '') + m;
  };
  const list = () => defs.map(d => ({ area: d.area, id: d.id, label: d.label, def: d.def, key: get(d.area, d.id) }));
  const show = k => esc(k.replace(/Digit/g, '').replace(/\|/g, '  or  '));
  const rows = (fn) => { let a = '', h = ''; for (const r of list()) { if (r.area !== a) { a = r.area; h += '<div style="font-weight:700;margin:10px 0 2px">' + esc(NAMES[a] || a) + '</div>'; } h += fn(r); } return h; };

  /* the '?' screen: its own layer, so it also works on top of an open window (the position editor) */
  const help = () => {
    if (typeof document === 'undefined' || document.getElementById('hkhelp')) return;
    const o = document.createElement('div'); o.id = 'hkhelp'; o.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px';
    o.innerHTML = '<div style="background:var(--panel,#222);color:var(--fg,#eee);border:1px solid var(--line,#555);border-radius:10px;padding:14px 18px;max-width:520px;width:100%;max-height:88vh;overflow:auto;font-size:13px"><h3 style="margin:0 0 4px">Keys</h3><div class="small mute">Change them in Settings (round button) under Hotkeys. Press ? , Esc or click to close.</div>' +
      rows(r => '<div style="display:flex;gap:10px;padding:1px 0"><span style="flex:1">' + esc(r.label) + '</span><b style="font-family:monospace">' + show(r.key) + '</b></div>') + '</div>';
    const close = () => { o.remove(); window.removeEventListener('keydown', k, true); };
    const k = e => { if (e.key === 'Escape' || e.key === '?') { e.preventDefault(); e.stopPropagation(); close(); } };
    o.onclick = close; window.addEventListener('keydown', k, true); document.body.appendChild(o);
  };

  /* the Settings list: one row per key with a Change button (press a key; Esc cancels) and Reset all */
  const ui = host => {
    if (!host) return;
    const draw = () => {
      host.innerHTML = '<div style="max-height:260px;overflow:auto">' + rows(r => '<div style="display:flex;gap:8px;align-items:center;padding:2px 0"><span style="flex:1">' + esc(r.label) + '</span><b style="font-family:monospace">' + show(r.key) + '</b><button class="b" data-hk="' + esc(r.area + '.' + r.id) + '">Change</button></div>') + '</div><button class="b" data-hk="reset" style="margin-top:8px">Reset all</button>';
    };
    host.onclick = e => {
      const b = e.target.closest('[data-hk]'); if (!b) return; if (b.dataset.hk === 'reset') { reset(); draw(); return; }
      b.textContent = 'Press a key... (Esc cancels)';
      const k = ev => { const s = fromEvent(ev); ev.preventDefault(); ev.stopPropagation(); if (ev.key === 'Escape') { window.removeEventListener('keydown', k, true); draw(); return; } if (!s) return; window.removeEventListener('keydown', k, true); const i = b.dataset.hk.indexOf('.'); set(b.dataset.hk.slice(0, i), b.dataset.hk.slice(i + 1), s); draw(); };
      window.addEventListener('keydown', k, true);   // window capture runs before the Settings window's own Esc handler
    };
    draw();
  };

  def('global', 'help', 'Show this key list', '?');
  if (typeof document !== 'undefined') document.addEventListener('keydown', e => { if (!/^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || '') && match(e, 'global', 'help')) { e.preventDefault(); help(); } });
  window.Hotkeys = { def, get, set, reset, match, which, fromEvent, list, help, ui };
})();
