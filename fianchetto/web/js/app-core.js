// ChessApp foundation: the small shared pieces that new features (Home, training, sync, import) build on.
//
//   ChessApp.store   saved data in one place (get/set/remove, plus export/import for backups). Later this is where cloud sync plugs in.
//   ChessApp.bus     events. ChessApp.bus.on('game', fn) hears every ChessAch.event('game', data); features can also emit their own.
//   ChessApp.env     online/offline mode, what kind of device this is, and what the server has (Stockfish, AI model).
//   ChessApp.net     the one way features should fetch things from outside (it refuses when offline mode is on).
//
// Loaded after all the chess files, before looks.js.
(() => {
  const PREFIX = 'oa_';   // same prefix as the rest of the app, so one backup covers everything

  /* ---------- store ---------- */
  const store = {
    get(key, def) { try { const v = localStorage.getItem(PREFIX + key); return v === null ? def : JSON.parse(v); } catch (e) { return def; } },
    set(key, val) { try { localStorage.setItem(PREFIX + key, JSON.stringify(val)); bus.emit('store:' + key, val); return true; } catch (e) { if (e.name === 'QuotaExceededError') throw new Error('Storage is full. Some data could not be saved.'); return false; } },
    remove(key) { try { if (localStorage.getItem(PREFIX + key) !== null) { localStorage.removeItem(PREFIX + key); } } catch (e) { } },
    keys() { const out = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(PREFIX)) out.push(k.slice(PREFIX.length)); } } catch (e) { } return out; },
    /* everything the app has saved, as one plain object (for backups). Keys and login tokens stay in this browser (Leif, Nov 14): the file never holds them (SECRET items are left out, the connections list goes out with every key blank, and not at all if it cannot be read), and a restore keeps the ones saved here; an old backup that still holds one fills in only what this browser lacks */
    exportAll() { const C = window.Connections, data = {}; store.keys().forEach(k => { if (SECRET.includes(k)) return; const v = localStorage.getItem(PREFIX + k); if (k !== 'connections') data[k] = v; else try { data[k] = JSON.stringify(C.noKeys(C.norm(JSON.parse(v)))); } catch (e) { } }); return { app: 'Fianchetto', version: 1, saved: new Date().toISOString(), data }; },
    importAll(obj) { if (!obj || (obj.app !== 'Fianchetto' && obj.app !== 'ChessApp') || !obj.data) throw new Error('This is not a Fianchetto backup file.'); let n = 0; Object.keys(obj.data).forEach(k => { let v = obj.data[k]; if (typeof v !== 'string' || (SECRET.includes(k) && store.get(k, ''))) return;
      if (k === 'connections') try { const C = window.Connections; v = JSON.stringify(C.keepKeys(C.norm(JSON.parse(v)), C.norm(store.get(k, null)))); } catch (e) { return; }
      localStorage.setItem(PREFIX + k, v); if (localStorage.getItem(PREFIX + k) === v) n++; else throw new Error('Import cancelled - data corrupted and not saved.'); }); return n; }
  };
  const SECRET = ['CHESSAPP_LICHESS_TOKEN', 'lichess.token'];   // the Lichess API token (Settings > Connections) and the Lichess play login (lichess-play.js)

  /* ---------- bus ---------- */
  const subs = {};
  const bus = {
    on(name, fn) { (subs[name] = subs[name] || []).push(fn); return () => { subs[name] = (subs[name] || []).filter(f => f !== fn); }; },
    emit(name, data) { (subs[name] || []).slice().forEach(f => { try { f(data); } catch (e) { console.error('bus', name, e); } }); (subs['*'] || []).slice().forEach(f => { try { f(name, data); } catch (e) { } }); }
  };
  // every achievement event the chess code already sends also goes out on the bus
  const hook = () => {
    const A_ = window.ChessAch; if (!A_ || A_.__bus) return; const orig = A_.event; A_.__bus = true;
    A_.event = function (name, d) { const r = orig.apply(this, arguments); try { bus.emit(name, d || {}); } catch (e) { } return r; };
  };

  /* ---------- env ---------- */
  const ua = navigator.userAgent || '';
  const env = {
    platform: /Android/i.test(ua) ? 'android' : /iPhone|iPad|iPod/i.test(ua) ? 'ios' : /Windows/i.test(ua) ? 'windows' : /Mac/i.test(ua) ? 'mac' : 'other',
    touch: 'ontouchstart' in window || navigator.maxTouchPoints > 0,
    installed: (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true,
    caps: { server: false, stockfish: false, ai: false },
    get mode() { return store.get('mode', 'online'); },
    get online() { return env.mode !== 'offline'; },
    setMode(m) { store.set('mode', m === 'offline' ? 'offline' : 'online'); bus.emit('mode', env.mode); },
    async refresh() {
      try { const r = await fetch('/api/ping'); env.caps.server = r.ok; } catch (e) { env.caps.server = false; }
      /* a hosted community server (Settings > Connections; none exists yet): every community screen, card and button shows only when it answers */
      try { const u = String(store.get('community.url', '') || '').trim().replace(/\/$/, ''); env.community = u; env.caps.community = false; if (u) { const r = await fetch(u + '/api/ping', { signal: AbortSignal.timeout(4000) }); env.caps.community = r.ok; } } catch (e) { env.caps.community = false; }
      try { env.caps.stockfish = !!(window.ChessSF && ChessSF.status() && ChessSF.status().available); } catch (e) { }
      try { const m = document.getElementById('model'); env.caps.ai = ai.models.length > 0; document.documentElement.classList.toggle('ai-off', !(ai.on && env.caps.ai)); } catch (e) { }
      bus.emit('env', env.caps); return env.caps;
    }
  };

  /* ---------- net ---------- */
  const net = {
    /* fetch JSON from the app's own server (always allowed) or from outside (only when online mode is on) */
    async json(url, opts) {
      const external = /^https?:\/\//i.test(url) || url.startsWith('/api/ext/');
      if (external && !env.online) throw new Error('Online features are switched off (offline mode).');
      const r = await fetch(url, opts); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json();
    }
  };

  /* ---------- ai (optional): one on/off switch and an optional server address ---------- */
  const ai = {
    get on() { return store.get('ai_on', true) !== false; },
    /* the first switched-on entry in Settings > Connections wins; no entry on = the old address setting */
    get active() { try { const C = window.Connections, c = store.get('connections', null); return C && c ? C.activeAi(C.norm(c)) : null; } catch (e) { return null; } },
    get url() { const a = ai.active; return a ? window.Connections.aiUrl(a) : String(store.get('ai_url', '') || '').replace(/\/+$/, ''); },
    set(on, url) { store.set('ai_on', !!on); store.set('ai_url', String(url || '').trim().replace(/\/+$/, '')); },
    models: [],
    available() { return ai.on && env.caps.ai; },
    /* the model to ask for: the picker if there is one on screen, else the saved choice, else the first one found */
    model() { const sel = document.getElementById('model'); let saved = ''; try { saved = ls.get('model', ''); } catch (e) { } return (sel && sel.value) || (ai.models.includes(saved) ? saved : ai.models[0]) || ''; },
    /* fills the model list from the AI server (this PC's server, or the address typed in Settings). Returns the list of models. */
    async loadModels() {
      const sel = document.getElementById('model'); let list = [];
      if (ai.on) { try { const r = await fetch('/api/tags'); if (r.ok) list = (await r.json()).models || []; } catch (e) { } }
      if (sel) {
        sel.innerHTML = list.map(m => '<option>' + esc(m.name) + '</option>').join('');
        let saved = ''; try { saved = ls.get('model', ''); } catch (e) { } if (saved && [...sel.options].some(o => o.value === saved)) sel.value = saved;
        const am = ai.active; if (am && am.model && [...sel.options].some(o => o.value === am.model)) sel.value = am.model;
        sel.onchange = () => { try { ls.set('model', sel.value); } catch (e) { } }; sel.style.display = list.length ? '' : 'none';
      }
      ai.models = list.map(m => m.name); env.caps.ai = list.length > 0; document.documentElement.classList.toggle('ai-off', !ai.available()); bus.emit('env', env.caps); return list;
    }
  };
  /* llama.cpp (OpenAI-style /v1) and the Claude API (Leif, Nov 10): same answers as Ollama's /api/tags and /api/chat, so no caller changes. The Claude model list is fixed (no call): nothing is sent until an AI button is used. */
  const ndjson = o => new Response(JSON.stringify(o) + '\n', { status: 200, headers: { 'Content-Type': 'application/x-ndjson' } });
  const otherAi = async (a, K, u, init) => {
    const url = K.aiUrl(a), claude = a.kind === 'claude';
    if (u === '/api/tags') { if (claude) return ndjson({ models: a.key ? K.CLAUDE_MODELS.map(name => ({ name })) : [] }); const r = await rawFetch(url + '/v1/models'); const j = await r.json(); return ndjson({ models: (j.data || j.models || []).map(m => ({ name: m.id || m.name || m.model || 'model' })) }); }
    let b = {}; try { b = JSON.parse((init && init.body) || '{}'); } catch (e) { }
    const model = a.model || b.model || '', req = claude ? K.toClaude(b, K.CLAUDE_MODELS.includes(model) ? model : '') : K.toOpenAi(b, model);
    const r = await rawFetch(url + (claude ? '/v1/messages' : '/v1/chat/completions'), { method: 'POST', signal: init && init.signal, headers: claude ? K.claudeHeaders(a.key) : { 'Content-Type': 'application/json' }, body: JSON.stringify(req) });
    const j = await r.json().catch(() => ({})); if (!r.ok) { console.warn((claude ? 'Claude API: ' : 'llama.cpp: ') + ((j.error && (j.error.message || j.error)) || r.status)); throw new Error(claude ? 'The Claude API did not answer. Check the key in Settings, or turn AI off.' : 'The AI server did not answer. Check its address in Settings, or turn AI off.'); }
    return ndjson(claude ? K.fromClaude(j) : K.fromOpenAi(j));
  };
  /* every AI call goes through here: off means refused, and an address in Settings sends it to that server instead */
  const rawFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const u = typeof input === 'string' ? input : (input && input.url) || '';
    if (u === '/api/chat' || u === '/api/tags') { if (!ai.on) return Promise.reject(new Error('AI is switched off. Turn it on in Settings.')); if (u === '/api/chat' && init && typeof init.body === 'string') { try { const j = JSON.parse(init.body); if (!j.model) { j.model = ai.model(); init = Object.assign({}, init, { body: JSON.stringify(j) }); } } catch (e) { } }
      const a = ai.active, K = window.Connections;
      if (a && K && (a.kind === 'openai' || a.kind === 'claude')) return otherAi(a, K, u, init);   // llama.cpp or the Claude API: their own routes, answered in Ollama's shape
      if (ai.url) return rawFetch(ai.url + u, init); }
    return rawFetch(input, init);
  };

  /* ---------- backup helpers (used by the Settings dialog) ---------- */
  const backup = {
    download() { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(store.exportAll())], { type: 'application/json' })); a.download = 'chessapp-backup-' + new Date().toISOString().slice(0, 10) + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); },
    restore() { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = () => { const f = i.files[0]; if (!f) return; f.text().then(t => { const n = store.importAll(JSON.parse(t)); if (window.A && A.toast) A.toast('Restored ' + n + ' items. Reloading...', 2500); setTimeout(() => location.reload(), 1200); }).catch(e => { if (window.A && A.toast) A.toast('Could not read that file. Pick a Fianchetto backup (.json) and try again.', 4000); }); }; i.click(); }
  };

  /* lift the shared dialog (#ov) above a full-screen game for one open; the lift ends when the dialog closes */
  let liftMo = null;   // one observer: the lift ends when #ov closes or another dialog replaces this one
  const liftDlg = () => { const o = document.getElementById('ov'), d = document.getElementById('dlg'); if (!o || !d) return; if (liftMo) liftMo.disconnect(); o.style.zIndex = 9100; const mine = d.firstChild; const mo = liftMo = new MutationObserver(() => { if (!o.classList.contains('on') || d.firstChild !== mine) { o.style.zIndex = ''; mo.disconnect(); if (liftMo === mo) liftMo = null; } }); mo.observe(o, { attributes: true, attributeFilter: ['class'] }); mo.observe(d, { childList: true }); };
  /* ---------- sym: status symbols that explain themselves on tap or click (hover fails on touch; Leif is colourblind, so the shape carries the state). sym.html(kind) draws one; the one listener below explains it: what it means and what to do ---------- */
  const SYMS = {
    done: { s: '✓', name: 'Done', means: 'You have finished this.', fix: 'Nothing to fix. It stays done.' },
    locked: { s: '✗', name: 'Locked', means: 'This is not unlocked yet.', fix: 'Train the skill named next to it until you reach the level shown.' },
    saved: { s: '★', name: 'Saved', means: 'You saved this.', fix: 'Open it and choose Remove to unsave it.' },
    unsaved: { s: '☆', name: 'Not saved', means: 'This is not saved yet.', fix: 'Open it and choose Save to keep it.' }
  };
  const sym = {
    kinds: SYMS,
    info(kind) { const k = SYMS[kind]; return k ? { symbol: k.s, name: k.name, means: k.means, fix: k.fix } : null; },
    text(kind) { const k = SYMS[kind]; return k ? k.name + '. ' + k.means + ' What to do: ' + k.fix : ''; },
    html(kind) { const k = SYMS[kind]; return k ? '<span class="sym" role="button" tabindex="0" data-sym="' + kind + '" aria-label="' + k.name + ' (tap to see what it means)">' + k.s + '</span>' : ''; },
    explain(el) { const k = el && el.dataset && SYMS[el.dataset.sym]; if (!k) return false; const A = window.A; if (A && A.pop) A.pop(el, '<div style="max-width:280px"><div><b>' + k.s + ' ' + k.name + '</b></div><div style="margin-top:4px">' + k.means + '</div><div class="small" style="margin-top:6px"><b>What to do:</b> ' + k.fix + '</div></div>', 'left'); else if (A && A.toast) A.toast(sym.text(el.dataset.sym), 5000); return true; }
  };
  if (typeof document !== 'undefined' && document.head) {
    const sc = document.createElement('style'); sc.textContent = '.sym{display:inline-block;min-width:1.2em;text-align:center;padding:.35em .3em;margin:-.35em -.1em;cursor:help;text-decoration:underline dotted;text-underline-offset:3px}.sym:focus-visible{outline:2px solid var(--acc);outline-offset:1px;border-radius:4px}'; document.head.appendChild(sc);
    const hit = e => { const t = e.target && e.target.closest && e.target.closest('[data-sym]'); if (t && sym.explain(t)) { e.preventDefault(); e.stopPropagation(); } };
    document.addEventListener('click', hit, true); document.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') hit(e); }, true);
  }
  window.ChessApp = { store, bus, env, net, backup, ai, liftDlg, sym };

  addEventListener('load', () => {
    hook(); ai.loadModels().then(() => env.refresh()); setInterval(env.refresh, 60000);
    if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !(window.LOOKS && LOOKS.preview)) navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready).then(async reg => {
      /* when the app files have changed since last time, ask the service worker to save the new set for offline use */
      try { const j = await (await fetch('/web/precache.json', { cache: 'no-store' })).json(); if (reg.active && store.get('pc_ver', '') !== j.version) { reg.active.postMessage({ cmd: 'precache' }); store.set('pc_ver', j.version); } } catch (e) { }
    }).catch(() => { });
  });
  hook();
})();

/* Tell the local server this page is open (so it can close its window when the last page is closed).
   Nov 18 (Leif: no book opened for minutes and nothing said why): a server that answered this page before and then stops answering is said in plain words at the top of the window;
   the notice leaves by itself when the server is back. A page that never had a server (hosted, installed with no program) shows nothing. Coming back to the tab asks at once.
   window.ServerWatch: check() -> Promise of true / false (asks now), state() -> { seen, down }. The window gets a 'fianchetto-server' event ({ detail: { up } }) when it changes. */
(() => {
  let id; try { id = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2)); } catch (e) { id = String(Math.random()).slice(2); }
  let seen = false, misses = 0, down = false, bar = null, timer = null, asking = null;
  const tell = up => { try { window.dispatchEvent(new CustomEvent('fianchetto-server', { detail: { up } })); } catch (e) { } };
  const show = busy => {
    if (!bar) { bar = document.createElement('div'); bar.id = 'srvgone'; bar.setAttribute('role', 'alert');
      bar.style.cssText = 'position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:99999;width:max-content;max-width:min(92vw,640px);background:var(--panel);color:var(--text);border:1px solid var(--warn);border-radius:10px;padding:10px 14px;font-size:14px;line-height:1.4;box-shadow:0 6px 24px rgba(0,0,0,.45);display:flex;gap:10px;align-items:center';
      (document.body || document.documentElement).appendChild(bar); }
    bar.innerHTML = '<div style="flex:1;min-width:0"><b>' + (busy ? 'Fianchetto is not answering.' : 'Fianchetto has stopped.') + '</b> ' + (busy ? 'It may be busy. If this stays, close its black window and start it again (START-Fianchetto.bat).' : 'Books, engines and saving need it. Start it again (START-Fianchetto.bat); this page reconnects by itself.') + '</div><button class="ib" style="flex:none">Try again</button>';
    bar.querySelector('button').onclick = () => { check(); };
  };
  const check = () => asking || (asking = (async () => {   // never rejects, whatever the page lacks (a test page has no timers or document)
    let ok = false, busy = false;
    try {
      clearTimeout(timer); const ac = window.AbortController ? new AbortController() : null, late = ac && setTimeout(() => { busy = true; ac.abort(); }, 8000); if (late && late.unref) late.unref();   // no answer in 8 s counts as not answering
      try { const r = await fetch('/api/ping?id=' + id, ac ? { signal: ac.signal } : {}); ok = !!r.ok; try { await r.text(); } catch (e) { } } catch (e) { } clearTimeout(late); if (ok) busy = false;
      if (ok) { seen = true; misses = 0; if (bar) { bar.remove(); bar = null; } if (down) { down = false; tell(true); } }
      else if (seen && ++misses >= 2) { show(busy); if (!down) { down = true; tell(false); } }
      timer = setTimeout(check, seen && !ok ? 4000 : 20000); if (timer && timer.unref) timer.unref();   // under Node (a test that loads this file) the next ask must not keep the program open
    } catch (e) { }
    asking = null; return ok;
  })());
  check();
  try { document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); }); } catch (e) { }
  window.addEventListener('pageshow', e => { if (e.persisted) check(); });
  window.addEventListener('pagehide', e => { if (!e.persisted) { try { navigator.sendBeacon('/api/bye?id=' + id); } catch (er) { } } });
  window.ServerWatch = { check, state: () => ({ seen, down }) };
})();
