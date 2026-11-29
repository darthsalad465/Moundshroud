// Mode frame = the shell for special themes. When a special theme is on (ChessMode.cur().special), the chess Home tab starts a FULL TAKEOVER: a full-page root (#mf-root) is drawn
// over the app, every piece of normal chrome (top bar, tabs, sub tabs, layout menus, mobile menu bar) is hidden by CSS on every layout, and only the round Settings button stays
// (#look-fab, class look-fab: style it in the theme's css; the Settings dialog still opens over the theme, so the player can pick another theme and get back).
//   theme with mount(root, ctx): the theme draws everything. ctx = see docs/THEMES.md (renderTool, open, onShow, onHome, playBot, leave, store, bus, tools, prog, show, home).
//   theme with only ways(host, ctx) (or nothing): a plain full-page skin with a mode bar (Home, Play, Board settings, Leave) and the old "Back to <mode>" bar over every tool.
// ChessUI.show / ChessUI.openGame / the Library page (A.showPage('library')) are wrapped while a theme is mounted, so jumps land in the theme and not in the hidden app; unmount puts them back.
// Free mode: Home and Ways to play show the Staircase (ModeFrame.staircase); Settings > Worlds, Ways to play and Home list the worlds (ModeFrame.cardHtml / worldsHtml / bindWorlds). Sets window.ModeFrame.
// Self-check: node tools/modeframe-test.js
//   ModeFrame.router(o)    pure part of the skin (no DOM): o = { ui, app, mode, api, drawHome(ctx) -> cleanup, drawTab(tab, ctx) -> cleanup | false, onLeave(), onView(view) }
//   ModeFrame.toolHost(o)  pure part of the theme ctx (no DOM): o = { ui, app, mode, api, render(tab, host, subctx) -> cleanup | null | false, library?(host), wrap?(host) -> inner, clear?(host), sheet?(tab) -> host,
//                          tools?, leave?, onError?(host, err), missing?(tab) }   returns { mount, unmount, renderTool, open, jump, goHome, onShow, onHome, claim, stop, ... }
//   ModeFrame.active(), specials(), cardHtml(m, on, small), worldsHtml(small), bindWorlds(host), staircase(host, ctx), enter(id), leave(), icon(mode), label(mode)
//   ModeFrame.varsStyle(vars) -> '--bg:..;--panel:..' (pure): a world's palette (register field `vars`: bg panel panel2 line text mute acc onacc sqL sqD). The shell sets it on #mf-root (and the page, so dialogs match),
//                          so every tool drawn inside the world inherits it. A tool window with title + Close for a world: ThemeKit.window (theme-kit.js); the fallback sheet and the plain skin use it.
(function (root) {
  const ICONS = { rpg: '🗺️', classroom: '🏫', coffeehouse: '☕', career: '🏆', express: '🚂' };   // a mode may set its own m.icon
  const HOME = ['home', 'ways'];   // these mean "the theme's home" inside a theme
  const noop = () => { };
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const LS = () => typeof ls !== 'undefined' ? ls : root.ls;
  const APP = () => typeof A !== 'undefined' ? A : root.A;
  const run = f => { if (typeof f === 'function') { try { f(); } catch (e) { console.error(e); } } };

  /* ---------- wraps ChessUI.show and A.showPage('library') while a theme is mounted; the returned function puts them back (only if nobody wrapped them after us) ---------- */
  function hookJumps(ui, app, onShow, onLibrary) {
    let oShow = null, wShow = null, oPage = null, wPage = null;
    if (ui) { oShow = ui.show; wShow = t => onShow(t); ui.show = wShow; }   // every ChessUI.show / openGame jump lands in the theme
    if (app && app.showPage) { oPage = app.showPage; wPage = n => n === 'library' ? onLibrary() : oPage.call(app, n); app.showPage = wPage; }   // the Library page opens in the theme too
    return () => { if (ui && ui.show === wShow) ui.show = oShow; if (app && app.showPage === wPage) app.showPage = oPage; };
  }

  /* ---------- pure router for the plain skin: which view is drawn, cleanups, and the wraps ---------- */
  function router(o) {
    let stop = null, view = null, on = false, off = null;
    const end = () => { const f = stop; stop = null; run(f); };
    const told = () => { if (o.onView) try { o.onView(view); } catch (e) { console.error(e); } };
    const R = {
      cur: () => view, mounted: () => on,
      home() { end(); view = 'home'; const r = o.drawHome(R.ctx); stop = typeof r === 'function' ? r : null; told(); },
      show(t) {
        if (!t || HOME.includes(t)) return R.home();
        end(); view = t; const r = o.drawTab(t, R.ctx);
        if (r === false) return R.home();   // no such tab: back to the mode home
        stop = typeof r === 'function' ? r : null; told();
      },
      leave() { R.unmount(); if (o.onLeave) o.onLeave(); },
      mount() { if (on) return; on = true; off = hookJumps(o.ui, o.app, t => R.show(t), () => R.show('books')); R.home(); },
      unmount() { if (!on) return; on = false; end(); view = null; if (off) off(); off = null; }
    };
    R.ctx = { mode: o.mode, api: o.api, show: t => R.show(t), home: () => R.home(), leave: () => R.leave() };
    return R;
  }

  /* ---------- pure tool host for themes: draws app tabs into hosts the theme places, keeps track of them, routes jumps ---------- */
  function toolHost(o) {
    let on = false, last = null, showFn = null, homeFn = null, off = null;
    const live = new Map();   // host -> { stop }
    const stopHost = (h, keep) => {   // keep = the host is about to be used again: do not clear it
      const e = live.get(h); live.delete(h); if (e) run(e.stop);
      if (h && h.mfTemp && last === h && !keep) last = null;
      if (o.clear && e && !keep) { try { o.clear(h); } catch (x) { console.error(x); } }
    };
    const T = {
      mounted: () => on, last: () => last, hosts: () => Array.from(live.keys()),
      onShow(f) { showFn = typeof f === 'function' ? f : null; },
      onHome(f) { homeFn = typeof f === 'function' ? f : null; },
      stop: h => stopHost(h),
      /* something else (a bot game) owns a host: it is stopped on every switch. Returns the release function. */
      claim(host, stop) { stopHost(host, true); const e = { stop }; live.set(host, e); last = host; return () => { if (live.get(host) === e) live.delete(host); }; },
      renderTool(tab, host, opts) {
        if (!host) return noop;
        if (!tab || HOME.includes(tab)) { T.goHome(host); return noop; }
        stopHost(host, true); const e = { stop: null }; live.set(host, e); last = host;
        const inner = o.wrap ? o.wrap(host) : host;   // a fresh element per tool, so no old handler or class stays on the theme's host
        const sub = { mode: o.mode, api: o.api, opts: opts || {}, show: t => T.jump(t, host), home: () => T.goHome(host), leave: () => o.leave && o.leave() };
        let r;
        try { r = (tab === 'books' || tab === 'library') && o.library ? o.library(inner) : o.render(tab, inner, sub); }
        catch (err) { console.error(err); if (o.onError) o.onError(inner, err); r = null; }
        if (r === false) { if (live.get(host) === e) live.delete(host); if (o.missing) o.missing(tab); return noop; }
        if (live.get(host) !== e) { run(r); return noop; }   // the tool itself jumped somewhere else while drawing
        e.stop = typeof r === 'function' ? r : null;
        return () => { if (live.get(host) === e) stopHost(host); };
      },
      /* ModeTools.open counting + renderTool into host. Returns the cleanup, or false for an unknown tool id. */
      open(id, host) {
        const MT = o.tools; if (!MT || !host) return false; let stop = null;
        const ok = MT.open(id, { show: t => { stop = T.renderTool(t, host); } });
        return ok ? (stop || noop) : false;
      },
      jump(t, from) {
        if (!t || HOME.includes(t)) return T.goHome(from);
        let h = from || last;
        if (showFn) { const r = showFn(t); if (r === false) return; if (r) h = r; }
        if (!h && o.sheet) h = o.sheet(t);
        if (!h) return; return T.renderTool(t, h);
      },
      goHome(from) { if (homeFn) return homeFn(); const h = from || last; if (h) stopHost(h); },
      mount() { if (on) return; on = true; off = hookJumps(o.ui, o.app, t => T.jump(t, null), () => T.jump('books', null)); },
      unmount() { if (!on) return; on = false; Array.from(live.keys()).forEach(h => stopHost(h)); live.clear(); run(off); off = null; last = null; showFn = homeFn = null; }
    };
    return T;
  }

  /* a world's palette as CSS custom properties (only plain names and values: no ; { } < > so a theme cannot inject rules) */
  const varsList = v => !v || typeof v !== 'object' ? [] : Object.keys(v).filter(k => /^[A-Za-z0-9_-]+$/.test(k) && v[k] != null && String(v[k]).trim() && !/[;{}<>]/.test(String(v[k]))).map(k => ['--' + k, String(v[k]).trim()]);
  const varsStyle = v => varsList(v).map(x => x[0] + ':' + x[1]).join(';');

  const MF = root.ModeFrame = {
    router, toolHost, hookJumps, ICONS, varsStyle, varsList,
    active() { const M = root.ChessMode, m = M && M.cur(); return !!(m && m.special); },
    icon: m => m.icon || ICONS[m.id] || '♟',
    label: m => m.label || m.name,
    specials() { const M = root.ChessMode; return M ? M.specials() : []; },
    enter(id) { const L = LS(), M = root.ChessMode; if (!M) return false; if (L) L.set('actab', 'home'); return M.set(id); },
    /* Leave the world: back to the normal app (reloads) */
    leave() { const L = LS(), M = root.ChessMode; if (L) L.set('actab', 'home'); return M ? M.set('free') : false; },
    /* A world card (Settings > Worlds, Ways to play): colour band + icon + name + description + Enter. small = one compact row. m.preview html replaces the colour band. */
    cardHtml(m, on, small) {
      const c = Array.isArray(m.colors) && m.colors.length ? m.colors : ['#3a3d46', '#555964', '#9a9ca6'];
      const band = m.preview ? '<span class="mfband mfpv">' + m.preview + '</span>' : '<span class="mfband" style="background:linear-gradient(135deg,' + esc(c[0]) + ',' + esc(c[1] || c[0]) + ')"><i class="mfi">' + esc(MF.icon(m)) + '</i><span class="mfdots">' + c.map(x => '<u style="background:' + esc(x) + '"></u>').join('') + '</span></span>';
      return '<button class="mfcard' + (small ? ' sm' : '') + (on ? ' on' : '') + '" data-sp="' + esc(m.id) + '"' + (m.soon ? ' disabled' : '') + '>' + band + '<span class="mfbody"><b>' + esc(MF.label(m)) + '</b><span class="mfd">' + esc(m.desc || '') + '</span>' +
        (m.soon ? '<span class="mfsoon">Coming soon</span>' : small ? '' : '<span class="mfent">' + (on ? 'You are here' : 'Enter') + '</span>') + '</span></button>';
    },
    /* all worlds as cards, or '' when there are none */
    worldsHtml(small) { const cur = root.ChessMode && root.ChessMode.cur(), l = MF.specials(); return l.length ? '<div class="mfcards' + (small ? ' sm' : '') + '">' + l.map(m => MF.cardHtml(m, cur && cur.id === m.id, small)).join('') + '</div>' : ''; },
    /* the worlds as small chips (icon + name), for a compact "Try a world" row; bind with bindWorlds */
    chipsHtml() { return MF.specials().map(m => '<button class="chip mfchip" data-sp="' + esc(m.id) + '"' + (m.soon ? ' disabled' : '') + ' title="' + esc(m.desc || '') + '">' + esc(MF.icon(m)) + ' ' + esc(MF.label(m)) + '</button>').join(''); },
    /* one click handler for every [data-sp] inside host: enter that world. Returns the unbind function. */
    bindWorlds(host, after) { const h = e => { const b = e.target.closest('[data-sp]'); if (!b || b.disabled || !host.contains(b)) return; e.preventDefault(); if (after) after(b.dataset.sp); MF.enter(b.dataset.sp); }; host.addEventListener('click', h); return () => host.removeEventListener('click', h); },
    /* The Staircase is the way to play for every normal theme. Hook: Staircase.tile(host, ctx) if it exists, else the old ChessMode 'staircase' ways(host, ctx). Returns a cleanup or null. */
    staircase(host, ctx) {
      const S = root.Staircase, M = root.ChessMode, st = M && M.list.find(x => x.id === 'staircase');
      try {
        if (S && typeof S.tile === 'function') { const r = S.tile(host, ctx); return typeof r === 'function' ? r : null; }
        if (st && typeof st.ways === 'function') { const r = st.ways(host, ctx); return typeof r === 'function' ? r : null; }
      } catch (e) { console.error(e); host.innerHTML = ''; }
      return null;
    }
  };

  if (!root.document) return;   // node self-check: the pure parts only
  const D = root.document;

  /* while a theme is on: always land on the chess page, Home tab (that tab starts the takeover), even after Ctrl+F5 with another tab saved */
  if (MF.active()) { const L = LS(); if (L) { L.set('actab', 'home'); L.set('page', 'chess'); } }

  const CHROME = 'body>header,body>nav,body>main,body>footer,#nav,#actabs,#acsub,#acengsw,#cl-side,#ms-menu,#w1-side,#w1-main,#w1-bar,#w2-top,#mb-bar,#mb-back,#model,#pgpop';   // #pgpop = progression pop-ups; special themes show their own
  const CSS = 'html[data-mode]:not([data-mode=free]) :is(' + CHROME + '){display:none!important}' +
    'html[data-mode]:not([data-mode=free]) body{overflow:hidden}' +
    '.mf-root{position:fixed;inset:0;z-index:10;overflow:auto;background:var(--bg,#262421);color:var(--text,#eee)}' +
    '.mf-tool{min-height:100%;box-sizing:border-box}' +
    '.mf-sheet{position:fixed;inset:0;z-index:500;display:flex;flex-direction:column;background:var(--bg,#262421);color:var(--text,#eee);padding:12px}.mf-sheet>.tk-win{flex:1;width:100%;max-width:1240px;margin:0 auto}.mf-sheet .mf-tool{max-width:1240px;margin:0 auto}' +
    '@media(max-width:480px){.mf-sheet{padding:6px}}' +
    '.mfw{width:100%;max-width:1240px;margin:0 auto;padding:12px}' +
    '.mfbar{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:8px 12px;margin:0 0 12px;border:1px solid var(--line);border-radius:12px;background:var(--panel2)}' +
    '.mfbar .mfn{display:flex;align-items:center;gap:8px;font-size:17px;font-weight:700;margin-right:auto}.mfbar .mfn i{font-style:normal;font-size:22px}' +
    '.mfback{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:0 0 10px;padding:0 0 8px;border-bottom:1px solid var(--line)}.mfback b{margin-left:6px}' +
    '.mflib{position:relative;height:calc(100vh - 210px);min-height:420px}.mflib>#p-library{display:flex!important;position:absolute!important;inset:0!important}' +
    '.mfcards{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}.mfcards.sm{grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px}' +
    '.mfcard{display:flex;flex-direction:column;text-align:left;padding:0;border:2px solid var(--line);border-radius:12px;overflow:hidden;background:var(--panel2);color:var(--text);font:inherit;cursor:pointer;min-width:0}.mfcard:hover{border-color:var(--acc)}.mfcard.on{border-color:var(--acc)}' +
    '.mfcard .mfband{display:flex;align-items:center;justify-content:space-between;gap:8px;height:54px;padding:0 12px}.mfcard .mfpv{display:block;padding:0;overflow:hidden}.mfcard .mfi{font-style:normal;font-size:28px;line-height:1}' +
    '.mfcard .mfdots{display:flex;gap:4px}.mfcard .mfdots u{display:block;width:12px;height:12px;border-radius:50%;border:1px solid rgba(255,255,255,.4)}' +
    '.mfcard .mfbody{display:flex;flex-direction:column;gap:3px;padding:9px 12px 11px;flex:1}.mfcard b{font-size:15px}.mfcard .mfd{font-size:12.5px;line-height:1.35;color:var(--mute);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}' +
    '.mfcard .mfent{margin-top:6px;align-self:flex-start;padding:5px 14px;border-radius:6px;background:var(--acc);color:var(--onacc,#fff);font-weight:600;font-size:13px}.mfcard.on .mfent{background:none;color:var(--mute);border:1px solid var(--line)}' +
    '.mfcard .mfsoon{color:#e0b060;font-size:12px}.mfcard:disabled{opacity:.6;cursor:default;border-style:dashed}' +
    '.mfcard.sm{flex-direction:row;align-items:center}.mfcard.sm .mfband{width:50px;height:auto;align-self:stretch;justify-content:center;padding:0}.mfcard.sm .mfdots{display:none}.mfcard.sm .mfbody{padding:7px 10px;gap:1px}.mfcard.sm .mfd{-webkit-line-clamp:1}' +
    '@media(max-width:480px){.mfcards:not(.sm){grid-template-columns:1fr 1fr}.mfcard .mfd{-webkit-line-clamp:3}.mfcard .mfband{height:46px}}' +
    '.hmworld{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px}.hmworld .mfchip{display:inline-flex;gap:5px;align-items:center}';
  const st = D.createElement('style'); st.id = 'mfcss'; st.textContent = CSS; (D.head || D.documentElement).appendChild(st);

  const tabName = t => { const UI = root.ChessUI, x = UI && UI.tabs && UI.tabs.find(r => r[0] === t); if (x) return x[1]; const Lk = APP() && APP().look; return Lk ? Lk.label(t) : t; };
  const errBox = (h, e) => { console.error(e); h.innerHTML = '<div class="acmsg no">This part could not open. Try again, or go back to the normal app.</div>'; };   // plain words; the details go to the console

  /* the Library page, moved into a host while it is open (it is one page with its own state); falls back to the Books tab */
  function libraryInto(h, ctx) {
    const UI = root.ChessUI, app = APP(), L = D.getElementById('p-library');
    if (!L || !app || !app.chessbooks) return UI.renderTab('books', h, ctx);
    const home = L.parentNode, next = L.nextSibling; h.classList.add('mflib'); h.appendChild(L);
    try { app.chessbooks.shown(); } catch (e) { console.error(e); }
    return () => { h.classList.remove('mflib'); if (home) home.insertBefore(L, next && next.parentNode === home ? next : null); };
  }

  /* the plain full-page skin for a theme with ways() (or nothing): mode bar + body, "Back to <mode>" bar over every tool */
  function skin(host, api) {
    const M = root.ChessMode, m = M.cur(), UI = root.ChessUI, app = APP(), lab = esc(MF.label(m));
    host.innerHTML = '<div class="mfw"><div class="mfbar"><span class="mfn"><i>' + MF.icon(m) + '</i>' + lab + '</span>' +
      '<button class="ib" data-mf="home">Home</button><button class="ib" data-mf="play">Play</button><button class="ib" data-mf="settings">Board settings</button><button class="ib" data-mf="leave" title="Back to the normal app">Leave theme</button></div><div class="mfbody"></div></div>';
    const bar = host.querySelector('.mfbar'), body = host.querySelector('.mfbody');
    const fallback = (h, ctx) => {   // a theme without its own home: its description and every tool
      const MT = root.ModeTools;
      h.innerHTML = '<h2 class="pbh">' + lab + '</h2><div class="small mute">' + esc(m.desc || '') + '</div><div class="wcards">' + (MT ? MT.list.map(t => '<button class="wcard" data-mt="' + t.id + '"><b>' + esc(t.name) + '</b><span></span><i class="wgo">Open</i></button>').join('') : '') + '</div>';
      h.onclick = e => { const b = e.target.closest('[data-mt]'); if (b) MT.open(b.dataset.mt, ctx); };
      return () => { h.onclick = null; };
    };
    const R = router({
      ui: UI, app, mode: m, api,
      drawHome(ctx) {
        api.hud(''); body.innerHTML = '<div class="mfhome"></div>'; const h = body.firstChild;
        if (typeof m.ways === 'function') { try { return m.ways(h, ctx); } catch (e) { console.error(e); h.innerHTML = '<div class="acmsg no">This part of the theme could not open. Try again, or go back to the normal app.</div>'; return null; } }
        return fallback(h, ctx);
      },
      drawTab(t, ctx) {
        const pl = t === 'play' || t === 'online';
        body.innerHTML = ''; const KT = root.ThemeKit;   // same window frame as the sheet: title bar + Close (here: back to the mode home)
        const h = KT && KT.window ? KT.window(body, { title: pl ? 'Play' : tabName(t), closeText: '← Back to ' + MF.label(m), bar: pl ? '<button class="ib' + (t === 'play' ? ' on' : '') + '" data-mf="play">Bots</button><button class="ib' + (t === 'online' ? ' on' : '') + '" data-mf="online">Online</button>' : '', onClose: () => R.home() }) : body.appendChild(D.createElement('div'));
        body.firstChild.onclick = onBar;
        if (t === 'books' || t === 'library') return libraryInto(h, R.ctx);
        let r; try { r = UI.renderTab(t, h, ctx); } catch (e) { console.error(e); errBox(h, e); return null; }
        if (r === false) { try { app.toast('That part of the app is not here yet.'); } catch (e) { } }
        return r;
      },
      onLeave() { const L = LS(); if (L) L.set('actab', 'home'); M.set('free'); },
      onView(v) { bar.querySelectorAll('[data-mf]').forEach(b => b.classList.toggle('on', b.dataset.mf === v || (b.dataset.mf === 'play' && v === 'online'))); }
    });
    function onBar(e) { const b = e.target.closest('[data-mf]'); if (!b) return; const a = b.dataset.mf; if (a === 'leave') return R.leave(); if (a === 'home') return R.home(); R.show(a); }
    bar.onclick = onBar;
    R.mount();
    return () => { R.unmount(); bar.onclick = null; };
  }

  const wrapHost = h => { h.innerHTML = ''; const d = D.createElement('div'); d.className = 'mf-tool'; h.appendChild(d); return d; };

  /* a theme with mount(root, ctx) */
  function themed(el, m, api) {
    const UI = root.ChessUI, app = APP(), CA = root.ChessApp;
    let sheet = null;
    const T = toolHost({
      ui: UI, app, mode: m, api, tools: root.ModeTools,
      render: (t, h, sub) => UI.renderTab(t, h, sub),
      library: h => libraryInto(h, null),
      wrap: h => wrapHost(h),
      clear: h => { if (h.mfTemp) { if (h.mfSheet) h.mfSheet.remove(); if (sheet === h) sheet = null; } else h.innerHTML = ''; },
      onError: (h, e) => errBox(h, e),
      missing: () => { try { app.toast('That part of the app is not here yet.'); } catch (e) { } },
      leave: () => leave(),
      /* a jump with no tool host (the theme has none open): open it in a sheet over the theme, with a Close button */
      sheet: t => {
        if (sheet && sheet.isConnected) return sheet;
        const s = D.createElement('div'); s.className = 'mf-sheet'; el.appendChild(s);
        const KT = root.ThemeKit, h = KT && KT.window ? KT.window(s, { title: tabName(t), onClose: () => T.stop(h) }) : s.appendChild(D.createElement('div'));   // same frame as every world's tool window
        h.mfTemp = true; h.mfSheet = s; sheet = h;
        return h;
      }
    });
    T.mount();
    const ctx = {
      mode: m, api,
      renderTool: (tab, host, opts) => T.renderTool(tab, host, opts),
      open: (id, host) => T.open(id, host),
      onShow: f => T.onShow(f), onHome: f => T.onHome(f),
      playBot: (host, o) => root.ThemeKit ? root.ThemeKit.playBot(host, o, { UI, api, show: t => T.jump(t, host), claim: (h, stop) => T.claim(h, stop), wrap: h => wrapHost(h) }) : Promise.resolve(null),
      leave: () => leave(), stop: h => T.stop(h),
      show: t => T.jump(t, null), home: () => T.goHome(null),
      store: CA && CA.store, bus: CA && CA.bus, tools: root.ModeTools, prog: root.Progression
    };
    let cleanup = null, gone = false;
    const stop = () => { if (gone) return; gone = true; run(cleanup); cleanup = null; T.unmount(); };
    function leave() { stop(); const L = LS(); if (L) L.set('actab', 'home'); root.ChessMode.set('free'); }
    try { const r = m.mount(el, ctx); cleanup = typeof r === 'function' ? r : null; }
    catch (e) {
      console.error(e);
      el.innerHTML = '<div class="mfw"><div class="acmsg no">This theme could not open. Try again, or go back to the normal app.</div><p><button class="ib" data-leave="1">Back to the normal app</button></p></div>';
      el.querySelector('[data-leave]').onclick = leave;
    }
    return stop;
  }

  /* the full takeover: a full-page root, chrome hidden by CSS (data-mode), one of the two drawers above */
  let live = null;
  function takeover(api) {
    const M = root.ChessMode, m = M.cur(), el = D.createElement('div');
    el.id = 'mf-root'; el.className = 'mf-root'; el.dataset.mode = m.id; el.style.cssText = varsStyle(m.vars); D.body.appendChild(el);
    const vl = varsList(m.vars), de = D.documentElement; vl.forEach(x => de.style.setProperty(x[0], x[1]));   // also on the page: dialogs and toasts outside #mf-root match the world
    const off = typeof m.mount === 'function' ? themed(el, m, api) : skin(el, api);
    const me = { el, stop: () => { if (live === me) live = null; run(off); el.remove(); vl.forEach(x => de.style.removeProperty(x[0])); } };
    live = me; return me.stop;
  }
  MF.root = () => live && live.el;

  /* the Home tab: the takeover in a special theme; the normal Home (chess-home.js) in free mode */
  const UI = root.ChessUI;
  if (UI && UI.sections && UI.sections.home) {
    const orig = UI.sections.home;
    UI.sections.home = (host, api, ctx) => {
      if (MF.active()) { host.innerHTML = ''; return live ? null : takeover(api); }
      return orig(host, api, ctx);
    };
  }
})(typeof window !== 'undefined' ? window : globalThis);
