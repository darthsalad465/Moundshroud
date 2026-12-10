// OS Multitasking: Open-app tracking, quick app switcher (Alt+Q or header 🪟 button), closeable apps,
// and real draggable/resizable floating overlay windows so you can stack any app on top of another (e.g. Chat/Notes over Music).
(() => {
  if (typeof window === 'undefined' || !window.A) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const tabLabel = n => (A.tabs[n] && A.tabs[n].label) || n;
  const iconOf = n => (A.icon && A.icon(n)) || '<span>' + esc(A.NAVIC[n] || '•') + '</span>';

  const css = `
    #os-apps-btn { display:inline-flex; align-items:center; gap:5px; position:relative; }
    #os-apps-btn .oa-cnt { display:inline-flex; align-items:center; justify-content:center; min-width:18px; height:18px; padding:0 5px; border-radius:999px; background:color-mix(in srgb, var(--acc) 26%, var(--panel2)); color:var(--text); font-size:11px; font-weight:700; line-height:1; }
    #os-switcher {
      position:fixed; top:54px; right:14px; z-index:9200; width:min(440px, calc(100vw - 24px)); max-height:min(76vh, 640px);
      display:none; flex-direction:column; border-radius:14px; border:1px solid color-mix(in srgb, var(--text) 16%, var(--line));
      background:color-mix(in srgb, var(--panel) 95%, #070b14); color:var(--text);
      box-shadow:0 24px 64px rgba(0,0,0,.62); backdrop-filter:blur(18px); overflow:hidden;
    }
    #os-switcher.on { display:flex; }
    .osw-hd { display:flex; align-items:center; gap:8px; padding:11px 14px; border-bottom:1px solid var(--line); }
    .osw-hd b { font-size:14px; flex:1; }
    .osw-body { overflow:auto; padding:10px 12px 14px; display:flex; flex-direction:column; gap:10px; }
    .osw-sec { font-size:11px; font-weight:700; letter-spacing:.06em; text-transform:uppercase; color:var(--mute); margin:2px 2px 4px; display:flex; align-items:center; justify-content:space-between; }
    .osw-list { display:flex; flex-direction:column; gap:4px; }
    .osw-row {
      display:flex; align-items:center; gap:8px; padding:7px 9px; border-radius:10px;
      border:1px solid transparent; background:var(--panel2); cursor:pointer;
    }
    .osw-row:hover { border-color:color-mix(in srgb, var(--acc) 45%, var(--line)); }
    .osw-row.active { border-color:var(--acc); background:color-mix(in srgb, var(--acc) 14%, var(--panel2)); }
    .osw-row .osw-ic { width:20px; height:20px; display:inline-flex; align-items:center; justify-content:center; flex:none; }
    .osw-row .osw-ic svg { width:18px; height:18px; }
    .osw-row .osw-nm { flex:1; min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-size:13.5px; font-weight:600; }
    .osw-badge { font-size:10.5px; padding:2px 6px; border-radius:999px; border:1px solid var(--line); color:var(--mute); flex:none; }
    .osw-badge.flt { border-color:var(--acc); color:var(--acc); }
    .osw-act { background:none; border:1px solid transparent; color:var(--mute); border-radius:7px; padding:3px 7px; cursor:pointer; font-size:12px; flex:none; }
    .osw-act:hover { background:var(--panel); border-color:var(--line); color:var(--text); }
    .osw-act.cls:hover { color:var(--bad, #e55); border-color:color-mix(in srgb, var(--bad, #e55) 45%, var(--line)); }
    .osw-search { width:100%; box-sizing:border-box; padding:8px 10px; border-radius:9px; border:1px solid var(--line); background:var(--panel2); color:var(--text); font:inherit; font-size:13px; }
    .osw-grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(124px, 1fr)); gap:6px; }
    .osw-pick {
      display:flex; align-items:center; gap:7px; padding:7px 9px; border-radius:9px; border:1px solid var(--line);
      background:var(--panel); color:var(--text); cursor:pointer; text-align:left; font:inherit; font-size:12.5px; min-width:0;
    }
    .osw-pick:hover { border-color:var(--acc); background:var(--panel2); }
    .osw-pick span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .osw-pick .osw-ic { width:18px; height:18px; display:inline-flex; align-items:center; justify-content:center; flex:none; }
    .osw-pick .osw-ic svg { width:16px; height:16px; }

    /* Real draggable, resizable floating overlay windows */
    section.panel.os-float {
      display:flex !important;
      flex-direction:column !important;
      pointer-events:auto !important;
      position:fixed !important;
      inset:auto !important;
      contain:none !important;
      border-radius:13px !important;
      border:1px solid color-mix(in srgb, var(--acc) 35%, var(--line)) !important;
      background:var(--bg) !important;
      box-shadow:0 26px 70px rgba(0,0,0,.62), 0 0 0 1px rgba(255,255,255,.06) !important;
      overflow:hidden !important;
      min-width:340px;
      min-height:240px;
      animation:none !important;
    }
    section.panel.os-float.os-fmin { display:none !important; pointer-events:none !important; }
    section.panel.os-float.os-fdrag { user-select:none; transition:none !important; }
    .os-fbar {
      flex:none; height:36px; display:flex; align-items:center; gap:8px; padding:0 8px 0 12px;
      background:color-mix(in srgb, var(--panel2) 85%, #090d16); border-bottom:1px solid var(--line);
      cursor:grab; user-select:none; touch-action:none;
    }
    .os-fbar:active { cursor:grabbing; }
    .os-fbar .os-fic { width:18px; height:18px; display:inline-flex; align-items:center; justify-content:center; flex:none; }
    .os-fbar .os-fic svg { width:16px; height:16px; }
    .os-fbar .os-ftitle { flex:1; min-width:0; font-size:13px; font-weight:650; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    .os-fbar button {
      width:28px; height:24px; border:0; border-radius:6px; background:transparent; color:var(--text);
      cursor:pointer; display:inline-flex; align-items:center; justify-content:center; font-size:13px; flex:none;
    }
    .os-fbar button:hover { background:var(--panel); }
    .os-fbar button.os-fcls:hover { background:var(--bad, #d44); color:#fff; }
    .os-frz { position:absolute; z-index:40; touch-action:none; }
    .os-frz.e { top:36px; right:0; bottom:10px; width:7px; cursor:ew-resize; }
    .os-frz.w { top:36px; left:0; bottom:10px; width:7px; cursor:ew-resize; }
    .os-frz.s { left:10px; right:10px; bottom:0; height:7px; cursor:ns-resize; }
    .os-frz.se { right:0; bottom:0; width:14px; height:14px; cursor:nwse-resize; }
    .os-frz.sw { left:0; bottom:0; width:14px; height:14px; cursor:nesw-resize; }

    /* Running dot indicator on the OS taskbar */
    #osbar .osb.running { position:relative; }
    #osbar .osb.running::after {
      content:''; position:absolute; left:50%; bottom:2px; width:6px; height:3px; border-radius:3px;
      transform:translateX(-50%); background:var(--acc, #8b7cff); opacity:.75;
    }
    #osbar .osb.on::after { width:16px; opacity:1; }
    #osbar .osb.floating::after { width:10px; background:var(--ok, #4ade80); opacity:1; }
  `;
  if (!document.getElementById('os-mt-css')) {
    const st = document.createElement('style'); st.id = 'os-mt-css'; st.textContent = css; document.head.appendChild(st);
  }

  /* ---------- state ---------- */
  const openApps = [];           // ordered list of currently open tab IDs
  const mru = [];                // most-recently-used stack
  const floats = new Map();      // id -> { el, bar, min, z, rect }
  let zTop = 7420;
  const pending = new Set();     // ids whose overlay is still being set up
  /* bring an overlay to the front; the layers are packed again before they climb over the Start menu (8100) or the lock screen (9000) */
  const raise = f => {
    f.z = ++zTop;
    if (zTop > 8000) {
      zTop = 7420;
      [...floats.values()].sort((a, b) => a.z - b.z).forEach(x => { x.z = ++zTop; x.el.style.zIndex = String(x.z); });
    }
    f.el.style.zIndex = String(f.z);
  };
  let swEl = null, btnEl = null;

  const touchMru = id => {
    const i = mru.indexOf(id);
    if (i >= 0) mru.splice(i, 1);
    mru.push(id);
  };
  const markOpen = id => {
    if (!id || !A.tabs[id]) return;
    if (!openApps.includes(id)) openApps.push(id);
    touchMru(id);
    updateUi();
  };

  /* ---------- floating overlay window lifecycle ---------- */
  const focusFloat = id => {
    const f = floats.get(id); if (!f) return;
    f.min = false;
    f.el.classList.remove('os-fmin');
    raise(f);
    touchMru(id);
    updateUi();
  };

  /* with the taskbar at the top of the screen, an overlay's title bar stays below it */
  const barTopH = () => {
    const root = document.documentElement;
    if (!root.classList.contains('os') || !root.classList.contains('os-bar-top')) return 0;
    return parseInt(root.style.getPropertyValue('--os-bar-h'), 10) || 0;
  };
  const clampRect = r => {
    const w = Math.max(340, Math.min(Math.round(r.w), innerWidth - 16));
    const h = Math.max(240, Math.min(Math.round(r.h), innerHeight - 24));
    const l = Math.max(8, Math.min(Math.round(r.l), innerWidth - Math.min(w, 120)));
    const t = Math.max(barTopH() + 8, Math.min(Math.round(r.t), innerHeight - 64));
    return { l, t, w, h };
  };
  const applyFloatRect = (f, r) => {
    f.rect = clampRect(r);
    f.el.style.left = f.rect.l + 'px';
    f.el.style.top = f.rect.t + 'px';
    f.el.style.width = f.rect.w + 'px';
    f.el.style.height = f.rect.h + 'px';
  };

  async function ensurePanelReady(id) {
    try { if (A.lazy && A.lazy.load) await A.lazy.load(id); } catch (e) { }
    try { if (A.tabs[id] && A.tabs[id].onShow) await A.tabs[id].onShow(); } catch (e) { }
  }

  async function floatApp(id) {
    if (!id || !A.tabs[id]) return;
    const panel = document.getElementById('p-' + id);
    if (!panel) return;
    closeSwitcher();
    if (floats.has(id)) { focusFloat(id); return; }
    if (pending.has(id)) return;
    A.todayWidgets?.release(id);

    /* If floating the currently active main panel, switch the background main view to the previous open app (or home) */
    if (A.cur === id) {
      const fallback = mru.slice().reverse().find(x => x !== id && !floats.has(x) && A.tabs[x]) || (id !== 'home' && A.tabs.home ? 'home' : null);
      if (fallback) {
        origShowTab(fallback);
      } else {
        panel.classList.remove('on');
      }
    }

    markOpen(id);
    pending.add(id);
    try { await ensurePanelReady(id); } finally { pending.delete(id); }
    if (floats.has(id)) { focusFloat(id); return; }
    A.todayWidgets?.release(id);

    const bar = document.createElement('div');
    bar.className = 'os-fbar';
    bar.innerHTML = '<span class="os-fic">' + iconOf(id) + '</span>' +
      '<span class="os-ftitle">' + esc(tabLabel(id)) + '</span>' +
      '<button type="button" data-fa="dock" title="Switch to full main window" aria-label="Dock to main window">⤢</button>' +
      '<button type="button" data-fa="min" title="Minimise overlay" aria-label="Minimise">▁</button>' +
      '<button type="button" class="os-fcls" data-fa="close" title="Close app" aria-label="Close">✕</button>';
    panel.insertBefore(bar, panel.firstChild);

    const handles = ['e', 'w', 's', 'se', 'sw'].map(dir => {
      const h = document.createElement('div');
      h.className = 'os-frz ' + dir;
      h.dataset.rz = dir;
      panel.appendChild(h);
      return h;
    });

    const offset = (floats.size % 6) * 28;
    const w = Math.min(820, Math.max(460, Math.round(innerWidth * 0.56)));
    const h = Math.min(620, Math.max(380, Math.round(innerHeight * 0.68)));
    const f = { id, el: panel, bar, handles, min: false, z: 0, rect: { l: Math.round((innerWidth - w) / 2) + offset, t: Math.max(54, Math.round((innerHeight - h) / 2) + offset), w, h } };
    floats.set(id, f);

    panel.classList.add('os-float');
    raise(f);
    applyFloatRect(f, f.rect);

    const onDownFocus = () => { if (floats.has(id)) focusFloat(id); };
    panel.addEventListener('pointerdown', onDownFocus, true);
    f.onDownFocus = onDownFocus;

    /* Dragging by title bar */
    let dg = null;
    bar.addEventListener('pointerdown', e => {
      if (e.target.closest('button') || e.button !== 0) return;
      e.preventDefault();
      focusFloat(id);
      dg = { dx: e.clientX - f.rect.l, dy: e.clientY - f.rect.t };
      panel.classList.add('os-fdrag');
      try { bar.setPointerCapture(e.pointerId); } catch (x) { }
    });
    bar.addEventListener('pointermove', e => {
      if (!dg) return;
      applyFloatRect(f, { l: e.clientX - dg.dx, t: e.clientY - dg.dy, w: f.rect.w, h: f.rect.h });
    });
    const endDg = () => { if (!dg) return; dg = null; panel.classList.remove('os-fdrag'); };
    bar.addEventListener('pointerup', endDg);
    bar.addEventListener('pointercancel', endDg);
    bar.addEventListener('dblclick', e => { if (!e.target.closest('button')) dockApp(id); });

    bar.onclick = e => {
      const b = e.target.closest('[data-fa]'); if (!b) return;
      e.stopPropagation();
      const act = b.dataset.fa;
      if (act === 'dock') dockApp(id);
      else if (act === 'min') minimizeFloat(id);
      else if (act === 'close') closeApp(id);
    };

    /* Resizing by edges/corners */
    let rs = null;
    const onRzDown = e => {
      const g = e.target.closest('.os-frz'); if (!g || e.button !== 0) return;
      e.preventDefault(); e.stopPropagation();
      focusFloat(id);
      rs = { d: g.dataset.rz, x: e.clientX, y: e.clientY, r: Object.assign({}, f.rect) };
      panel.classList.add('os-fdrag');
      try { g.setPointerCapture(e.pointerId); } catch (x) { }
    };
    const onRzMove = e => {
      if (!rs) return;
      const dx = e.clientX - rs.x, dy = e.clientY - rs.y;
      let { l, t, w: rw, h: rh } = rs.r;
      if (rs.d.includes('e')) rw = rs.r.w + dx;
      if (rs.d.includes('s')) rh = rs.r.h + dy;
      if (rs.d.includes('w')) { rw = Math.max(340, rs.r.w - dx); l = rs.r.l + (rs.r.w - rw); }
      applyFloatRect(f, { l, t, w: rw, h: rh });
    };
    const endRz = () => { if (!rs) return; rs = null; panel.classList.remove('os-fdrag'); };
    panel.addEventListener('pointerdown', onRzDown);
    panel.addEventListener('pointermove', onRzMove);
    panel.addEventListener('pointerup', endRz);
    panel.addEventListener('pointercancel', endRz);
    f.cleanupRz = () => {
      panel.removeEventListener('pointerdown', onRzDown);
      panel.removeEventListener('pointermove', onRzMove);
      panel.removeEventListener('pointerup', endRz);
      panel.removeEventListener('pointercancel', endRz);
    };

    updateUi();
  }

  function unfloat(id) {
    const f = floats.get(id); if (!f) return;
    f.el.classList.remove('os-float', 'os-fmin', 'os-fdrag');
    f.el.style.left = ''; f.el.style.top = ''; f.el.style.width = ''; f.el.style.height = ''; f.el.style.zIndex = '';
    if (f.bar) f.bar.remove();
    (f.handles || []).forEach(h => h.remove());
    if (f.onDownFocus) f.el.removeEventListener('pointerdown', f.onDownFocus, true);
    if (f.cleanupRz) f.cleanupRz();
    floats.delete(id);
  }

  function dockApp(id) {
    unfloat(id);
    closeSwitcher();
    if (A.tabs[id]) A.showTab(id);
    updateUi();
  }

  function minimizeFloat(id) {
    const f = floats.get(id); if (!f) return;
    f.min = true;
    f.el.classList.add('os-fmin');
    updateUi();
  }

  function closeApp(id) {
    if (!id) return;
    const wasFloat = floats.has(id);
    if (wasFloat) unfloat(id);
    const oi = openApps.indexOf(id); if (oi >= 0) openApps.splice(oi, 1);
    const mi = mru.indexOf(id); if (mi >= 0) mru.splice(mi, 1);

    if (!wasFloat && A.cur === id) {
      const next = mru.slice().reverse().find(x => !floats.has(x) && A.tabs[x]);
      if (next) {
        origShowTab(next);
      } else if (A.os && A.os.desk && A.os.on) {
        A.os.desk();
      } else if (id !== 'home' && A.tabs.home) {
        origShowTab('home');
      }
    }
    updateUi();
  }

  function switchApp(id) {
    closeSwitcher();
    if (floats.has(id)) return focusFloat(id);
    if (A.tabs[id]) A.showTab(id);
  }

  /* ---------- intercept A.showTab so every open app is tracked ---------- */
  const origShowTab = A.showTab;
  A.showTab = n => {
    if (floats.has(n)) unfloat(n);
    const r = origShowTab(n);
    markOpen(n);
    return r;
  };
  if (A.cur) markOpen(A.cur);

  /* ---------- header button + App Switcher & Overlay Drawer ---------- */
  function closeSwitcher() { if (swEl) swEl.classList.remove('on'); }
  function toggleSwitcher() {
    ensureUi();
    if (!swEl) return;
    if (swEl.classList.contains('on')) return closeSwitcher();
    drawSwitcher();
    swEl.classList.add('on');
    const q = swEl.querySelector('#osw-q'); if (q) { q.value = ''; q.focus(); }
  }

  function drawSwitcher(filterText) {
    if (!swEl) return;
    const q = (filterText || '').trim().toLowerCase();
    const allTabs = (A.order || Object.keys(A.tabs)).filter(n => A.tabs[n]);
    const filtered = allTabs.filter(n => !q || tabLabel(n).toLowerCase().includes(q) || n.toLowerCase().includes(q));
    const openHtml = openApps.length ? openApps.map(id => {
      const isFlt = floats.has(id), isMin = isFlt && floats.get(id).min, isMain = A.cur === id && !isFlt;
      const badge = isFlt ? (isMin ? '<span class="osw-badge">Minimised</span>' : '<span class="osw-badge flt">Overlay</span>') : (isMain ? '<span class="osw-badge flt">Main</span>' : '');
      return '<div class="osw-row' + (isMain ? ' active' : '') + '" data-sw="' + esc(id) + '">' +
        '<span class="osw-ic">' + iconOf(id) + '</span>' +
        '<span class="osw-nm">' + esc(tabLabel(id)) + '</span>' + badge +
        '<button type="button" class="osw-act" data-act="' + (isFlt ? 'dock' : 'float') + '" data-id="' + esc(id) + '" title="' + (isFlt ? 'Dock into main window' : 'Pop out as floating overlay') + '">' + (isFlt ? '⤢' : '⧉') + '</button>' +
        '<button type="button" class="osw-act cls" data-act="close" data-id="' + esc(id) + '" title="Close ' + esc(tabLabel(id)) + '">✕</button>' +
        '</div>';
    }).join('') : '<div class="small mute" style="padding:6px">No open apps yet.</div>';

    const body = swEl.querySelector('.osw-body');
    if (!body) return;
    const listBox = body.querySelector('#osw-open');
    const gridBox = body.querySelector('#osw-grid');
    if (listBox) listBox.innerHTML = openHtml;
    if (gridBox) {
      gridBox.innerHTML = filtered.map(id =>
        '<button type="button" class="osw-pick" data-overlay="' + esc(id) + '" title="Overlay ' + esc(tabLabel(id)) + ' on top of current app">' +
        '<span class="osw-ic">' + iconOf(id) + '</span><span>⧉ ' + esc(tabLabel(id)) + '</span></button>'
      ).join('') || '<div class="small mute">No matching apps.</div>';
    }
  }

  function ensureUi() {
    if (!btnEl) {
      const hdr = document.querySelector('header');
      const cog = document.getElementById('cog');
      if (hdr) {
        btnEl = document.createElement('button');
        btnEl.type = 'button';
        btnEl.className = 'ib';
        btnEl.id = 'os-apps-btn';
        btnEl.title = 'Open apps & floating overlays (Alt+Q)';
        btnEl.innerHTML = '🪟 <span class="hl">Apps</span> <span class="oa-cnt">1</span>';
        btnEl.onclick = e => { e.stopPropagation(); toggleSwitcher(); };
        if (cog && cog.parentNode === hdr) hdr.insertBefore(btnEl, cog);
        else hdr.appendChild(btnEl);
      }
    }
    if (!swEl) {
      swEl = document.createElement('div');
      swEl.id = 'os-switcher';
      swEl.setAttribute('role', 'dialog');
      swEl.setAttribute('aria-label', 'Open apps and overlays');
      swEl.innerHTML = '<div class="osw-hd"><b>🪟 Open Apps &amp; Overlays</b><span class="small mute">Alt+Q</span><button type="button" class="osw-act" id="osw-x" aria-label="Close">✕</button></div>' +
        '<div class="osw-body">' +
        '<div class="osw-sec"><span>Open apps</span><span class="small mute">Click to switch · ⧉ overlay · ✕ close</span></div>' +
        '<div class="osw-list" id="osw-open"></div>' +
        '<div class="osw-sec" style="margin-top:6px"><span>Overlay another app on top</span></div>' +
        '<input id="osw-q" class="osw-search" type="search" data-ownkeys="" placeholder="Filter apps to float on top (e.g. Chat, Notes, Music, Cyber)…" autocomplete="off">' +
        '<div class="osw-grid" id="osw-grid"></div>' +
        '</div>';
      document.body.appendChild(swEl);
      swEl.querySelector('#osw-x').onclick = closeSwitcher;
      swEl.querySelector('#osw-q').addEventListener('input', e => drawSwitcher(e.target.value));
      swEl.onclick = e => {
        const act = e.target.closest('[data-act]');
        if (act) {
          e.stopPropagation();
          const a = act.dataset.act, id = act.dataset.id;
          if (a === 'float') floatApp(id);
          else if (a === 'dock') dockApp(id);
          else if (a === 'close') closeApp(id);
          return;
        }
        const ov = e.target.closest('[data-overlay]');
        if (ov) { floatApp(ov.dataset.overlay); return; }
        const row = e.target.closest('[data-sw]');
        if (row) switchApp(row.dataset.sw);
      };
    }
  }

  function updateUi() {
    ensureUi();
    if (btnEl) {
      const c = btnEl.querySelector('.oa-cnt');
      if (c) c.textContent = String(openApps.length);
    }
    if (swEl && swEl.classList.contains('on')) {
      const q = swEl.querySelector('#osw-q');
      drawSwitcher(q ? q.value : '');
    }
    if (A.os && A.os.refreshBar) { try { A.os.refreshBar(); } catch (e) { } }
  }

  document.addEventListener('click', e => {
    if (swEl && swEl.classList.contains('on') && !swEl.contains(e.target) && e.target !== btnEl && !btnEl?.contains(e.target)) {
      closeSwitcher();
    }
  });
  document.addEventListener('keydown', e => {
    if (e.altKey && (e.key === 'q' || e.key === 'Q')) { e.preventDefault(); toggleSwitcher(); }
    else if (e.key === 'Escape' && swEl && swEl.classList.contains('on')) { e.preventDefault(); closeSwitcher(); }
  });
  window.addEventListener('resize', () => {
    floats.forEach(f => applyFloatRect(f, f.rect));
  });

  A.apps = {
    open: switchApp,
    float: floatApp,
    dock: dockApp,
    minimize: minimizeFloat,
    close: closeApp,
    toggleSwitcher,
    list: () => openApps.slice(),
    floats: () => [...floats.keys()],
    isOpen: id => openApps.includes(id),
    isFloating: id => floats.has(id),
    isMinimized: id => !!(floats.has(id) && floats.get(id).min),
    isTop: id => !!(floats.has(id) && !floats.get(id).min && floats.get(id).z === Math.max(...[...floats.values()].filter(x => !x.min).map(x => x.z)))
  };
  setTimeout(updateUi, 0);
})();
