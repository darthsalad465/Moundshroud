// Chess mode switch: Classic (Moundshroud's own chess section) or Fianchetto (Leif's chess app, github.com/Sneak3/Fianchetto, shown in a frame).
// Fianchetto runs from its own hidden server (lib/fianchetto.js) on another port, so it is another browser origin and its saved data never
// touches Moundshroud's. The frame is sandboxed without allow-popups, so nothing in it can open a window. A "Classic chess" button that this
// page owns always sits over the frame, so the way back never depends on Fianchetto's own menus.
//   A.chessMode.get() -> 'classic' | 'fianchetto'  (ls chess_mode, Fianchetto by default)   set(mode)   switchHtml()   frame(host, { book, page }) -> { destroy }
//   openBook(id)   the shelf's book in Fianchetto's reader (an overlay over the Library)      openPdf(url, title)   a PDF book in Classic mode
// First time Fianchetto opens, the classic chess progress (ls keys ch*, an*, cb*, ck_*, ol*, pz*, sf_*, actab and the chat model) is copied into it once
// (ls chess_mode_copied). Classic keys are only ever read here.
(() => {
  const KEY = 'chess_mode', COPIED = 'chess_mode_copied';
  const SANDBOX = 'allow-scripts allow-same-origin allow-forms allow-downloads allow-modals';
  const THEME_VARS = ['--bg', '--bg2', '--panel', '--panel2', '--line', '--acc', '--acc2', '--onacc', '--mute', '--text', '--fg', '--ink', '--sqL', '--sqD'];
  const frames = new Set();
  const get = () => ls.get(KEY, 'fianchetto') === 'classic' ? 'classic' : 'fianchetto';
  const switchHtml = () => { const m = get(); return '<span class="cmsw" role="group" aria-label="Chess app" title="Classic: Moundshroud\'s own chess. Fianchetto: Leif\'s chess app, with books you can play through."><button class="ib' + (m === 'classic' ? ' on' : '') + '" data-cm="classic">Classic</button><button class="ib' + (m === 'fianchetto' ? ' on' : '') + '" data-cm="fianchetto">Fianchetto</button></span>'; };
  const refreshSwitches = () => document.querySelectorAll('.cmsw').forEach(s => { s.outerHTML = switchHtml(); });

  /* the classic chess progress, as Fianchetto's importAll wants it: keys without the oa_ prefix */
  function classicData() {
    const out = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i); if (!k || !k.startsWith('oa_')) continue; const s = k.slice(3);
      if (s.startsWith('chess_mode')) continue;
      if (/^(ch|an|cb|ck_|ol|pz|sf_)/.test(s) || s === 'actab' || s === 'model') out[s] = localStorage.getItem(k);   /* model: both apps keep the chat model under the same key */
    }
    return out;
  }
  const themeVars = () => { const cs = getComputedStyle(document.documentElement), v = {}; THEME_VARS.forEach(k => { const x = cs.getPropertyValue(k).trim(); if (x) v[k] = x; }); return v; };
  new MutationObserver(() => { const v = themeVars(); frames.forEach(f => f.send({ ms: 'theme', vars: v })); }).observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class', 'data-theme', 'data-style'] });

  /* Fianchetto in a frame inside host. opts.book = a book id to open, opts.page = a Fianchetto page (chess, library ...) */
  function frame(host, opts) {
    opts = opts || {}; let dead = false, f = null, origin = '', onMsg = null;
    const me = { send: m => { if (f && f.contentWindow && origin) try { f.contentWindow.postMessage(m, origin); } catch (e) { } }, destroy() { dead = true; frames.delete(me); if (onMsg) window.removeEventListener('message', onMsg); window.removeEventListener('resize', fit); if (f) f.src = 'about:blank'; host.innerHTML = ''; } };
    /* a thin bar of our own above the frame holds the way back, so it never covers anything Fianchetto draws */
    host.innerHTML = '<div class="cmwrap" style="display:flex;flex-direction:column;width:100%;min-height:320px">' +
      '<div class="row" style="flex:none;gap:8px;justify-content:flex-end;align-items:center;padding:0 2px 6px"><span class="small mute">Fianchetto, Leif\'s chess app</span><button class="ib" id="cmback" title="Back to Moundshroud\'s own chess section">&#9822; Classic chess</button></div>' +
      '<div class="cmstage" data-focus="full" style="position:relative;flex:1;min-height:0"><div class="cmmsg mute" style="padding:40px;text-align:center">Starting Fianchetto...</div></div></div>';
    const wrap = host.firstChild, stage = wrap.querySelector('.cmstage'), msg = wrap.querySelector('.cmmsg');
    wrap.querySelector('#cmback').onclick = () => set('classic');
    const fit = () => { const top = wrap.getBoundingClientRect().top; wrap.style.height = Math.max(320, window.innerHeight - Math.max(0, top) - 8) + 'px'; };
    window.addEventListener('resize', fit); fit();
    const fail = err => {
      if (dead) return;
      msg.innerHTML = '<b>Fianchetto could not start</b><p class="small" style="margin:8px auto;max-width:520px">' + A.esc(err || 'No reason was given.') + '</p><button class="ib" data-cmretry>Retry</button>';
      msg.querySelector('[data-cmretry]').onclick = () => { me.destroy(); const n = frame(host, opts); Object.assign(me, n); };
    };
    fetch('/api/fianchetto/start', { method: 'POST' }).then(r => r.json()).catch(e => ({ ok: false, error: 'Moundshroud did not answer (' + e.message + ').' })).then(r => {
      if (dead) return; if (!r || !r.ok) return fail(r && r.error);
      origin = 'http://127.0.0.1:' + r.port;
      f = document.createElement('iframe'); f.className = 'cmframe'; f.setAttribute('sandbox', SANDBOX); f.setAttribute('allow', 'fullscreen; clipboard-write'); f.title = 'Fianchetto';
      f.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;border-radius:10px;background:var(--bg)';
      onMsg = e => {
        if (e.source !== f.contentWindow || e.origin !== origin) return; const m = e.data || {};
        if (m.ms === 'ready') {
          msg.style.display = 'none'; me.send({ ms: 'theme', vars: themeVars() });
          if (typeof A !== 'undefined' && A.power && A.power.on) me.send({ ms: 'low-power', on: true });
          if (ls.get(COPIED, '') !== '1') me.send({ ms: 'import', data: classicData() });
          if (opts.book) me.send({ ms: 'open-book', id: opts.book }); else if (opts.page) me.send({ ms: 'tab', id: opts.page });
        } else if (m.ms === 'my-ai-agents' && !opts.book && !opts.page && host.closest('#plstage')) {
          if (window.ChessFair?.live) return;
          window.ChessUI.pickAIAgent = true;
          window.ChessUI.startTab = 'play';   /* classic chess opens on Play; its own tab key is never written here */
          set('classic');
        } else if (m.ms === 'imported') { ls.set(COPIED, '1'); if (m.n) A.toast('Copied your chess progress into Fianchetto (' + m.n + ' items).', 3500); }
        else if (m.ms === 'book-opened' && !m.ok) A.toast('Fianchetto could not find that book. Press Rescan in its Library.', 4000);
        else if (m.ms === 'error') A.toast('Fianchetto: ' + m.error, 4000);
      };
      window.addEventListener('message', onMsg);
      f.src = origin + '/?ms=' + encodeURIComponent(location.origin);
      stage.appendChild(f); frames.add(me);
    });
    return me;
  }

  /* an overlay over the Library tab (the same place the Chess books shelf sits) */
  function overlay(id, title) {
    const root = $('p-lib'); let ov = $(id); if (ov) ov.remove();
    ov = document.createElement('div'); ov.id = id; ov.style.cssText = 'position:absolute;left:0;right:0;top:var(--lhh,92px);bottom:0;z-index:8;background:var(--bg);display:flex;flex-direction:column';
    ov.innerHTML = '<div class="row" style="gap:8px;padding:8px 14px;border-bottom:1px solid var(--line);flex:none"><b style="font-size:15px;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"></b>' + switchHtml() + '<button class="ib" data-cmclose>&larr; Back to the shelf</button></div><div class="cmhost" style="flex:1;min-height:0;padding:8px"></div>';
    ov.querySelector('b').textContent = title; root.appendChild(ov);
    return ov;
  }
  let bookFrame = null;
  const closeOverlays = () => { if (bookFrame) { bookFrame.destroy(); bookFrame = null; } ['cmbk', 'cmpdf'].forEach(i => { const o = $(i); if (o) o.remove(); }); };
  function openBook(id, title) {
    A.showTab('lib'); closeOverlays(); if (A.chessbooks) A.chessbooks.close();
    const ov = overlay('cmbk', '♟ ' + (title || 'Chess book') + ' · Fianchetto reader');
    ov.querySelector('[data-cmclose]').onclick = () => { closeOverlays(); if (A.chessbooks) A.chessbooks.open(); };
    bookFrame = frame(ov.querySelector('.cmhost'), { book: id });
  }
  function openPdf(url, title) {
    A.showTab('lib'); closeOverlays(); if (A.chessbooks) A.chessbooks.close();
    const ov = overlay('cmpdf', '♟ ' + (title || 'Chess book'));
    ov.querySelector('[data-cmclose]').onclick = () => { closeOverlays(); if (A.chessbooks) A.chessbooks.open(); };
    const f = document.createElement('iframe'); f.title = title || 'Chess book'; f.src = url; f.style.cssText = 'width:100%;height:100%;border:0;border-radius:8px;background:#fff'; f.dataset.focus = 'full';
    ov.querySelector('.cmhost').appendChild(f);
  }

  function set(m) {
    m = m === 'classic' ? 'classic' : 'fianchetto'; if (m === get()) return refreshSwitches();
    ls.set(KEY, m); refreshSwitches();
    const st = $('plstage'), chessOpen = !!(st && st.querySelector('#actabs, .cmwrap'));
    if (chessOpen && A.play && A.play.exit && A.play.start) { A.play.exit(); A.play.start('chess'); }   /* reopen the chess stage in the new mode */
    if (m === 'classic') {
      const book = $('cmbk'); if (book) { closeOverlays(); if (A.chessbooks) A.chessbooks.open(); }
      fetch('/api/fianchetto/stop', { method: 'POST' }).catch(() => { });
    }
    A.toast(m === 'classic' ? 'Chess is back to Moundshroud\'s own chess section.' : 'Chess now opens in Fianchetto.', 2800);
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('.cmsw [data-cm]'); if (b) { e.preventDefault(); set(b.dataset.cm); return; }
    if (e.target.closest('[data-cm-copy]')) { ls.set(COPIED, ''); A.toast('Your classic chess progress will be copied again the next time Fianchetto opens.', 3500); }
  });

  /* the chess game in Entertainment: Classic gets the switch above its tabs, Fianchetto replaces the whole stage */
  function wrapChess() {
    const g = typeof A !== 'undefined' && A.play && A.play.games && A.play.games.chess; if (!g) return false; if (g.__cm) return true;
    const orig = g.mount;
    g.mount = function (el, api) {
      if (get() === 'classic') {
        const r = orig.call(this, el, api), tabs = el.querySelector('#actabs');
        if (tabs) { const d = document.createElement('div'); d.className = 'row'; d.style.cssText = 'justify-content:flex-end;margin-bottom:6px'; d.innerHTML = switchHtml(); tabs.parentNode.insertBefore(d, tabs); }
        return r;
      }
      const fr = frame(el, {}); return () => fr.destroy();
    };
    g.__cm = 1; return true;
  }
  if (!wrapChess()) document.addEventListener('DOMContentLoaded', wrapChess);

  A.chessMode = { get, set, switchHtml, frame, openBook, openPdf, close: closeOverlays, classicData, SANDBOX };
})();
