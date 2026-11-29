// Focus mode for every page: only the page you are looking at stays on screen. Everything around it goes: the top bar,
// the tab menu, the window frame, the taskbar, and the page's own header, search bar and side lists.
//   - Which element is "the page": a page can mark its content with data-focus="read" (text, shown in a reading column)
//     or data-focus="full" (boards, frames, players, edge to edge); otherwise the largest scrolling area is used, and
//     failing that the page itself (web/js/focus-pick.js decides).
//   - That element is pinned over the whole window; on the way from it up to <body> every other child is hidden
//     (.afx-hid). Things added to <body> later (Settings, the Ask panel, menus, messages, the lock screen) are not
//     touched, so they still show above the page.
//   - ⤢ in the top bar or the window title bar, or Ctrl+Shift+F, turns it on. A small control (top right) fades in only
//     when the mouse moves and cannot be clicked while it is hidden; a 6 px strip along the top edge also shows it (for
//     frames whose mouse moves the app cannot see). Esc leaves (after any open dialog closes). Not remembered on reload.
(() => {
  const css = `
.afx-target{position:fixed!important;inset:0!important;width:100%!important;height:100%!important;min-width:0!important;min-height:0!important;max-width:none!important;max-height:none!important;margin:0!important;z-index:1!important;overflow:auto!important;background:var(--bg)!important;border:0!important;border-radius:0!important;box-shadow:none!important;transform:none!important;box-sizing:border-box!important;flex:none!important}
.afx-read{padding:40px max(28px,calc((100vw - 900px) / 2)) 64px!important}
.afx-auto{padding:16px!important}
.afx-full{padding:0!important}
.afx-anc{transform:none!important;filter:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;contain:none!important;perspective:none!important;will-change:auto!important;animation:none!important;container-type:normal!important;content-visibility:visible!important}
.afx-hid{visibility:hidden!important}
#afx{position:fixed;top:12px;right:12px;z-index:2147483000;display:flex;gap:2px;align-items:center;padding:4px;border-radius:999px;background:rgba(14,16,22,.86);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.12);box-shadow:0 6px 24px rgba(0,0,0,.45);opacity:0;pointer-events:none;transform:translateY(-6px);transition:opacity .22s ease,transform .22s ease}
#afx.show{opacity:1;pointer-events:auto;transform:none}
#afx button{all:unset;cursor:pointer;font:600 12.5px/1 system-ui,sans-serif;color:#e8eaf0;padding:7px 12px;border-radius:999px;white-space:nowrap}
#afx button:hover,#afx button:focus-visible{background:rgba(255,255,255,.12)}
#afx kbd{font:600 10.5px/1 system-ui,sans-serif;color:#9aa0ad;border:1px solid rgba(255,255,255,.18);border-radius:4px;padding:1px 4px;margin-left:6px}
#afx-edge{position:fixed;top:0;left:0;right:0;height:6px;z-index:2147482999;background:transparent}
#afbtn.on{background:var(--acc);color:#fff}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const h = document.documentElement;
  /* dialogs, menus and messages are never hidden, even when they already sit in <body> when focus mode starts */
  const DIALOG = '#setx, #ov.on, #cmpc.on, #ctxm, [role="menu"], .nw-read, .modal.on, .pop, [role="dialog"], [role="alertdialog"], #cmdk, .overlay.on, #pfx';
  const KEEP = /^(nts|oslock|setx|cmdk|pfx|afx|afx-edge)$|toast|notif|modal|dialog|popup|ctxm|context-menu/i;

  let on = false, target = null, layout = '', touched = [], savedY = 0, ctl = null, edge = null, hideT = 0, hover = false, obs = null, refreshT = 0;
  const frames = new WeakSet(), frameEls = new WeakSet();
  /* the panel the user last clicked: a floating window (os-multitask.js) can be in front without being the open tab */
  let lastPanel = null;
  document.addEventListener('pointerdown', e => { const p = e.target && e.target.closest && e.target.closest('.panel'); if (p) lastPanel = p; }, true);

  /* the page in front: a floating window the user last clicked, or the open tab's panel (inside the desktop window) */
  const frontRoot = () => {
    if (lastPanel && lastPanel.classList.contains('os-float') && !lastPanel.classList.contains('os-fmin') && visible(lastPanel)) return lastPanel;
    try { const p = document.getElementById('p-' + A.cur); if (p) return p; } catch (e) { } return document.querySelector('#oswin > main, body > main') || document.body; };
  const visible = el => { if (!el || !el.isConnected || !el.getClientRects().length) return false; const cs = getComputedStyle(el); return cs.visibility !== 'hidden' && cs.display !== 'none'; };
  function area(el) {
    const r = el.getBoundingClientRect(), w = Math.min(r.right, innerWidth) - Math.max(r.left, 0), hh = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
    return w > 0 && hh > 0 ? w * hh : 0;
  }
  function pick() {
    const root = frontRoot(), els = [], seen = new Set();
    root.querySelectorAll('[data-focus]').forEach(el => { els.push(el); seen.add(el); });
    let n = 0;
    for (const el of root.querySelectorAll('*')) {
      if (n > 400) break;
      if (seen.has(el) || el.scrollHeight <= el.clientHeight + 20) continue;
      const oy = getComputedStyle(el).overflowY;
      if (oy === 'auto' || oy === 'scroll') { els.push(el); n++; }
    }
    const cands = els.map(el => ({ mark: el.dataset.focus === 'read' || el.dataset.focus === 'full' ? el.dataset.focus : '', visible: visible(el), area: area(el), scrolls: true }));
    const r = FocusPick.choose(cands, innerWidth, innerHeight);
    return r ? { el: els[r.i], layout: r.layout } : (visible(root) ? { el: root, layout: 'auto' } : null);
  }

  const mark = (el, cls) => { el.classList.add(cls); touched.push([el, cls]); };
  function apply(p) {
    target = p.el; layout = p.layout;
    mark(target, 'afx-target'); mark(target, 'afx-' + layout);
    for (let node = target; node && node !== document.body && node.parentElement; node = node.parentElement) {
      const parent = node.parentElement;
      if (parent !== document.body && parent !== h) mark(parent, 'afx-anc');
      for (const sib of parent.children) {
        if (sib === node || sib.tagName === 'SCRIPT' || sib.tagName === 'STYLE') continue;
        if (KEEP.test(sib.id || '') || KEEP.test(typeof sib.className === 'string' ? sib.className : '') || sib.matches(DIALOG)) continue;
        /* closed already (a dialog that has not opened yet, another tab): leave it alone, so it can open over the page later */
        if (getComputedStyle(sib).display === 'none') continue;
        mark(sib, 'afx-hid');
      }
    }
    listenFrames();
  }
  function undo() { touched.forEach(([el, cls]) => { try { el.classList.remove(cls); } catch (e) { } }); touched = []; target = null; }

  /* a dialog that was already in <body> when focus mode started and opens now must not stay hidden */
  function freeDialogs() { touched.forEach(([el, cls]) => { if (cls === 'afx-hid' && (el.matches(DIALOG) || el.querySelector(DIALOG))) el.classList.remove('afx-hid'); }); }

  function refresh() {
    if (!on) return;
    if (typeof FocusPick !== 'undefined' && FocusPick.blocked(h.classList)) return set(false);   /* a game or terminal took its own full screen */
    freeDialogs();
    if (target && target.isConnected && target.getClientRects().length && getComputedStyle(target).display !== 'none') { listenFrames(); return; }
    undo();
    const p = pick();
    if (!p) return set(false);
    apply(p);
  }

  /* the control */
  function show() {
    if (!ctl) return;
    ctl.classList.add('show'); clearTimeout(hideT);
    hideT = setTimeout(() => { if (!hover) ctl.classList.remove('show'); }, 2000);
  }
  function fullLabel() { const b = ctl && ctl.querySelector('[data-f="full"]'); if (b) b.textContent = document.fullscreenElement ? '⤡ Leave full screen' : '⛶ Full screen'; }
  function build() {
    ctl = document.createElement('div'); ctl.id = 'afx'; ctl.setAttribute('role', 'toolbar'); ctl.setAttribute('aria-label', 'Focus mode');
    ctl.innerHTML = '<button data-f="exit" title="Show everything again">Exit focus<kbd>Esc</kbd></button><button data-f="full" title="Use the whole monitor">⛶ Full screen</button>';
    ctl.onclick = e => { const b = e.target.closest('[data-f]'); if (!b) return; if (b.dataset.f === 'exit') set(false); else full(); };
    ctl.onmouseenter = () => { hover = true; show(); };
    ctl.onmouseleave = () => { hover = false; show(); };
    edge = document.createElement('div'); edge.id = 'afx-edge'; edge.onmouseenter = show;
    document.body.appendChild(edge); document.body.appendChild(ctl);
    fullLabel();
  }
  function full() {
    try { if (document.fullscreenElement) document.exitFullscreen(); else h.requestFullscreen(); } catch (e) { A.toast('Full screen is not available here. F11 may work.'); }
  }

  /* mouse moves and Esc inside frames from this app (the Library reader, the Browser page, TV) */
  function listenFrames() {
    if (!target) return;
    const list = target.tagName === 'IFRAME' ? [target] : Array.from(target.querySelectorAll('iframe'));
    /* keyed on the frame's document: a frame that loads a new page keeps its window object but gets a new document */
    list.forEach(fr => {
      const hook = () => { try { const w = fr.contentWindow, d = w && w.document; if (!d || frames.has(d)) return; w.addEventListener('mousemove', show, true); w.addEventListener('keydown', onKey, true); frames.add(d); } catch (e) { } };
      hook(); if (!frameEls.has(fr)) { fr.addEventListener('load', hook); frameEls.add(fr); }
    });
  }

  function set(want) {
    want = !!want;
    if (want === on) return;
    if (want) {
      if (typeof FocusPick !== 'undefined' && FocusPick.blocked(h.classList)) { A.toast('This page has its own full screen on. Use its own exit first.'); return; }
      const p = pick(); if (!p) { A.toast('Nothing on this page to focus on.'); return; }
      on = true; savedY = scrollY;
      apply(p); h.classList.add('afocus'); build(); show();
      /* at most one re-pick every 300 ms: a page that changes all the time (Today's clock) cannot postpone it */
      obs = new MutationObserver(() => { if (!refreshT) refreshT = setTimeout(() => { refreshT = 0; refresh(); }, 300); });
      obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
      if (!ls.get('focus_told', '')) { ls.set('focus_told', '1'); A.toast('Esc or move the mouse to the top right to leave', 5000); }
    } else {
      on = false; clearTimeout(refreshT); refreshT = 0; clearTimeout(hideT);
      if (obs) { obs.disconnect(); obs = null; }
      undo(); h.classList.remove('afocus');
      if (ctl) ctl.remove(); if (edge) edge.remove(); ctl = edge = null; hover = false;
      if (document.fullscreenElement) { try { document.exitFullscreen(); } catch (e) { } }
      scrollTo(0, savedY);
    }
    document.querySelectorAll('.afbtn,#afbtn').forEach(b => b.classList.toggle('on', on));
    try { window.dispatchEvent(new Event('resize')); } catch (e) { }
  }
  A.focusMode = { set, toggle: () => set(!on), on: () => on, refresh };

  /* the button, at the right of the top bar */
  const add = () => {
    const head = document.querySelector('body>header, #oswin>header'); if (!head || document.getElementById('afbtn')) return;
    const b = document.createElement('button'); b.className = 'ib afbtn'; b.id = 'afbtn'; b.textContent = '⤢'; b.title = 'Focus mode: show only this page (Ctrl+Shift+F)';
    b.onclick = () => A.focusMode.toggle(); head.appendChild(b);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add); else add();

  /* keys: Ctrl+Shift+F toggles; Esc leaves when no dialog is open (Esc in monitor full screen leaves that first) */
  function onKey(e) {
    if (e.ctrlKey && e.shiftKey && !e.altKey && (e.key === 'F' || e.key === 'f')) { e.preventDefault(); e.stopImmediatePropagation(); A.focusMode.toggle(); return; }
    if (e.key === 'Escape' && on && !dialogOpen() && !document.fullscreenElement) { e.preventDefault(); e.stopImmediatePropagation(); set(false); }
  }
  /* a dialog counts only while it is on screen: the desktop's window switcher is always in the page, hidden */
  function dialogOpen() { return Array.from(document.querySelectorAll(DIALOG)).some(d => d.getClientRects().length && getComputedStyle(d).visibility !== 'hidden'); }
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('mousemove', () => { if (on) show(); }, { passive: true });
  document.addEventListener('fullscreenchange', () => { if (on) { fullLabel(); show(); } });
})();
