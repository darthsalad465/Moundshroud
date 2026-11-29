// Look system: the Settings dialog (layout + theme with live preview, also the start screen), the always-visible Settings button, and the navigation helper the layouts share.
// Layouts (web/layouts/<id>/layout.js) register LOOKS.impl[id] = { init(Look) } and use A.look to build their menus.
(() => {
  const L = window.LOOKS; if (!L) return;
  const html = document.documentElement, byId = id => document.getElementById(id);
  const listeners = [];

  /* ---------- navigation helper ---------- */
  const Look = A.look = {
    layouts: L.layouts, themes: L.themes, groups: L.groups, icons: L.icons, id: L.layout,
    menuId(tab) { return L.parent[tab] || tab; },
    groupOf(tab) { tab = L.parent[tab] || tab; return L.groups.find(g => g.tabs.some(t => t[0] === tab)) || L.groups[0]; },
    current() {
      if (A.cur === 'library') return 'library';
      const b = document.querySelector('#actabs button.on'), t = b ? b.dataset.t : ls.get('actab', 'home'); return L.parent[t] || t;
    },
    currentGroup() { return Look.groupOf(Look.current()); },
    label(tab) { for (const g of L.groups) for (const t of g.tabs) if (t[0] === tab) return t[1]; return tab; },
    go(tab) {
      if (tab === 'library' || tab === 'books') return A.showPage('library');
      A.showPage('chess'); const b = document.querySelector('#actabs [data-t="' + tab + '"]'); if (b) b.click(); else if (window.ChessUI && ChessUI.show) ChessUI.show(tab); fire();   /* tabs that are only reached from a menu (Board Sense) have no button in the tab strip */
    },
    onChange(fn) { listeners.push(fn); },
    /* a "Settings" button for layouts to place wherever they like (there is also a round one that is always on screen) */
    button(cls, text) { const b = document.createElement('button'); b.className = cls || 'ib'; b.textContent = text || 'Settings'; b.title = 'Settings: layout, colours, preview'; b.onclick = () => Look.open(); return b; },
    open: first => openPicker(!!first),
    /* remove emojis from the screen as it draws (plain symbols such as chess pieces and arrows are kept) */
    noEmoji() {
      const re = /[\p{Emoji_Presentation}\uFE0F\u200D]/gu, strip = n => { if (n.nodeType === 3) { if (re.test(n.nodeValue)) { re.lastIndex = 0; n.nodeValue = n.nodeValue.replace(re, '').replace(/^\s{2,}/, ' '); const pb = n.parentNode; if (pb && !n.nodeValue.trim() && pb.tagName === 'BUTTON' && pb.childNodes.length === 1 && pb.title) n.nodeValue = pb.title.split(/[.,(:]/)[0].trim().split(/\s+/).slice(0, 2).join(' '); } re.lastIndex = 0; } else if (n.nodeType === 1 && !/^(SCRIPT|STYLE|TEXTAREA|INPUT)$/.test(n.tagName)) for (const c of n.childNodes) strip(c); };
      let pend = new Set(), raf = 0; const run = () => { raf = 0; const p = pend; pend = new Set(); p.forEach(n => { if (n.isConnected) strip(n); }); };
      new MutationObserver(ms => { for (const m of ms) { if (m.type === 'characterData') pend.add(m.target); else m.addedNodes.forEach(n => pend.add(n)); } if (!raf) raf = requestAnimationFrame(run); }).observe(document.body, { childList: true, subtree: true, characterData: true });
      strip(document.body);
    }
  };
  const fire = () => { try { html.classList.remove('mb-open'); } catch (e) { } listeners.forEach(f => { try { f(Look.current()); } catch (e) { console.error(e); } }); };
  const wrap = A.showPage; A.showPage = n => { wrap(n); fire(); };

  /* ---------- settings dialog (also the start screen) ---------- */
  const CSS = '<style>' +
    '#lookpick{position:fixed;inset:0;z-index:2000;background:rgba(18,18,20,.9);color:#f3ead8;font:14px/1.45 "Segoe UI",system-ui,sans-serif;display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:24px 16px}' +
    '#lookpick *{box-sizing:border-box}#lookpick .lp{width:min(1180px,100%);background:#2b2b30;border:1px solid #45454c;border-radius:10px;padding:20px 24px}' +
    '#lookpick h2{margin:0 0 4px;font-size:22px;font-weight:600}#lookpick h3{margin:20px 0 8px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#b3ab9a;font-weight:600}' +
    '#lookpick .sub{color:#b3ab9a}#lookpick .lpg{display:grid;grid-template-columns:minmax(0,1fr) 460px;gap:26px;align-items:start}@media(max-width:1000px){#lookpick .lpg{grid-template-columns:1fr}}' +
    '#lookpick .lpr{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px}' +
    '#lookpick .opt{background:#35353b;border:2px solid #45454c;border-radius:8px;padding:10px;cursor:pointer;text-align:left;color:inherit;font:inherit}#lookpick .opt:hover{border-color:#8a8270}#lookpick .opt.on{border-color:#f3ead8;background:#3a372f}' +
    '#lookpick .opt b{display:block;font-size:14px;margin:7px 0 2px}#lookpick .opt span{font-size:12px;color:#b3ab9a;display:block}' +
    '#lookpick .pv{height:54px;border-radius:5px;overflow:hidden;display:flex;background:#3a3d46;border:1px solid #4a4d57}#lookpick .pv i{display:block;background:#555964}' +
    '#lookpick .sw{display:flex;height:30px;border-radius:5px;overflow:hidden;border:1px solid #4a4d57}#lookpick .sw i{flex:1}' +
    '#lookpick .pvbox{position:sticky;top:0}#lookpick .pvf{width:460px;height:290px;border:1px solid #4a4d57;border-radius:6px;overflow:hidden;background:#000;position:relative}' +
    '#lookpick .pvf iframe{width:1300px;height:820px;border:0;transform:scale(.3538);transform-origin:0 0;pointer-events:none;background:#fff}' +
    '#lookpick .pvn{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#b3ab9a;font-size:13px;pointer-events:none}' +
    '@media(max-width:480px){#lookpick .lpt button{padding:8px 10px}#lookpick{padding:8px}#lookpick .lp{padding:14px 12px}#lookpick .lpr{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}#lookpick .pvbox{display:none}}' +
    '#lookpick .xtra{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}#lookpick .hint{font-size:12px;color:#9a9282;margin-top:10px}' +
    '#lookpick .lpc button.b{min-height:44px}#lookpick .lpc button.b[aria-pressed=true]{border-color:#f3ead8;background:#3a372f;font-weight:600}' +
    '#lookpick button.b,#lookpick .lpb button{font:inherit;padding:8px 16px;border-radius:6px;border:1px solid #4a4d57;background:#35353b;color:#f3ead8;cursor:pointer}#lookpick button.b:hover,#lookpick .lpb button:hover{border-color:#f3ead8}' +
    '#lookpick .lph{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}#lookpick .lph h3{margin-right:auto}#lookpick .lpb{display:flex;gap:10px;align-items:center;position:sticky;top:0;z-index:5;background:#2b2b30;padding:10px 0;border-bottom:1px solid #45454c}#lookpick{padding-top:0!important}#lookpick .lp{margin-top:16px;padding-top:8px}#lookpick .lpb .go{background:#d4a017;border-color:#d4a017;color:#2b2b30;font-weight:600}' +
    '#lookpick{--bg:#2b2b30;--panel:#2b2b30;--panel2:#35353b;--line:#45454c;--text:#f3ead8;--mute:#b3ab9a;--acc:#d4a017;--onacc:#2b2b30}#lookpick [hidden]{display:none!important}' +
    '#lookpick .lpt{display:flex;gap:2px;margin:14px 0 4px;border-bottom:1px solid #45454c;overflow-x:auto}#lookpick .lpt button{background:none;border:0;border-bottom:3px solid transparent;color:#b3ab9a;font:inherit;padding:8px 16px;cursor:pointer;white-space:nowrap}#lookpick .lpt button:hover{color:#f3ead8}#lookpick .lpt button.on{color:#f3ead8;border-bottom-color:#f3ead8;font-weight:600}' +
    '#lookpick .lpw{margin:10px 0 0;padding:8px 12px;border:1px solid #f3ead8;border-radius:8px;background:#3a372f}#lookpick .lpw .b{margin-left:6px;padding:4px 12px}' +
    '#lookpick .lpcl{display:block;width:100%;max-width:520px}#lookpick .lpcl b{font-size:17px}' +
    '#look-fab{position:fixed;right:var(--fab-r,14px);bottom:var(--fab-b,14px);z-index:1500;width:var(--fab-s,42px);height:var(--fab-s,42px);border-radius:var(--fab-radius,50%);border:1px solid var(--fab-bd,rgba(255,255,255,.28));background:var(--fab-bg,rgba(20,22,28,.82));color:var(--fab-fg,#f0f0f4);cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;opacity:.78;box-shadow:0 2px 8px #0007}#look-fab:hover{opacity:1}' +
    'html.lookpreview #look-fab{display:none}' +
    '</style>';
  const pvs = {   // tiny sketches of each layout
    fianchetto: '<div class="pv"><i style="width:22%;background:#1f1f23"></i><i style="width:78%;background:#2b2b30"></i></div>',
    dragon: '<div class="pv"><i style="width:22%;background:#17111d"></i><i style="width:78%;background:#261d2f"></i></div>',
    classic: '<div class="pv"><i style="width:26%;background:#d8d8d8"></i><i style="width:74%;background:#f2f2f2"></i></div>',
    moundshroud: '<div class="pv" style="flex-direction:column"><i style="height:22%;background:#2a2150"></i><i style="height:78%;background:#171a28"></i></div>',
    webtheme1: '<div class="pv"><i style="width:20%;background:#262421"></i><i style="width:50%;background:#312e2b"></i><i style="width:30%;background:#2b2825"></i></div>',
    webtheme2: '<div class="pv" style="flex-direction:column"><i style="height:20%;background:#3a3a3a"></i><i style="height:80%;background:#e8e6e1"></i></div>'
  };

  /* Settings > Connections: engines (engines folder, UCI) and AI models (Ollama style), each with a switch and a Test button. Saved in ChessApp.store 'connections'. */
  function connUi(host, CA) {
    const K = window.Connections, esc = x => String(x == null ? '' : x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    let c = K.ensureDefaults(K.norm(CA.store.get('connections', null)), CA.store.get('ai_url', '')), srv = null, res = {}, bad = {};
    const save = n => { c = n; CA.store.set('connections', c); if (CA.ai) CA.ai.loadModels(); draw(); };
    const row = (kind, e, sub) => '<div class="xtra" style="align-items:center;margin:3px 0" data-k="' + kind + '" data-i="' + esc(e.id) + '"><b style="min-width:90px">' + esc(e.name) + '</b><span class="hint" style="flex:1;margin:0;min-width:120px">' + sub + '</span><button class="b" data-a="tg">' + (e.on ? 'On' : 'Off') + '</button>' + (kind === 'ai' || srv ? '<button class="b" data-a="ts">Test</button>' : '') + (kind === 'ai' || e.id[0] === 'x' ? '<button class="b" data-a="rm">Remove</button>' : '') + '<span class="hint" style="margin:0;flex-basis:100%">' + esc(res[e.id] || '') + '</span>' + (bad[e.id] ? '<button class="b" data-a="ts">Retry</button>' : '') + '</div>';
    const inp = (id, ph, w) => '<input type="text" id="' + id + '" placeholder="' + ph + '" style="width:' + w + 'px">';
    let ge = [], gl = '';   // Get engines: the list from GitHub and its html (kept across draws)
    const drawGe = () => {
      gl = '<div class="hint">Open-source engines from their GitHub releases (GPL). Not part of Fianchetto; each has its own licence.</div>' + ge.filter(it => it.asset || it.have || it.state || it.error || !it.id).map(it => it.skel ? '<div class="xtra" style="align-items:center;margin:3px 0"><span class="skel" style="width:90px;height:16px"></span><span class="skel" style="flex:1;height:16px"></span><span class="skel" style="width:140px;height:34px"></span></div>' : it.fail ? '<div class="xtra" style="align-items:center;margin:3px 0"><span class="hint" style="margin:0">Could not get the engine list. Check your internet connection.</span><button class="b" data-gr="1">Retry</button></div>' : '<div class="xtra" style="align-items:center;margin:3px 0"><b style="min-width:90px">' + esc(it.name) + '</b><span class="hint" style="flex:1;margin:0;min-width:120px">' + esc([it.version, it.licence, it.desc].filter(Boolean).join(' · ')) + '</span>' +
        (it.state || it.have || it.error || !it.asset ? '<span class="hint" style="margin:0">' + esc(it.state || (it.have ? 'Installed' : it.error || 'No Windows build')) + '</span>' : (it.dfail ? '<span class="hint" style="margin:0">Could not download it.</span>' : '') + '<button class="b" data-ge="' + esc(it.id) + '">' + (it.dfail ? 'Retry' : 'Download (' + Math.round(it.asset.size / 1e6) + ' MB)') + '</button>') + '</div>').join('');
      draw();
    };
    /* a redraw (Test, On/Off, Remove, the engine list arriving) keeps what is typed in the Add boxes (Leif, Nov 15: a half-typed key was wiped); only a finished Add empties its own boxes. The key boxes are text shown as dots, not type=password: the browser then never offers to save a key as a password */
    const ADD_E = ['cnEn', 'cnEp'], ADD_A = ['cnAk', 'cnAn', 'cnAa', 'cnAm', 'cnAkey'], wipe = ids => ids.forEach(id => { const el = byId(id); if (el) el.value = ''; });
    const dots = 'type="text" autocomplete="off" spellcheck="false" autocapitalize="off" style="-webkit-text-security:disc;';
    function draw() {
      const typed = {}; ADD_E.concat(ADD_A).forEach(id => { const el = byId(id); if (el && el.value) typed[id] = el.value; });
      drawNow(); Object.keys(typed).forEach(id => { const el = byId(id); if (el) el.value = typed[id]; });
    }
    function drawNow() {
      host.innerHTML = '<div class="hint"><b>Engines</b> (UCI, from the engines folder). The first one switched on is used by Engine Lab.</div>' +
        (srv && window.EngineHub ? '<div class="xtra" id="cnAe" style="align-items:center"></div>' : '') +
        (srv ? c.engines.map(e => row('engines', e, esc(e.path))).join('') + '<div class="xtra">' + inp('cnEn', 'Name', 110) + inp('cnEp', 'Path inside engines, e.g. myengine/myengine.exe', 230) + '<button class="b" id="cnEa">Add engine</button><button class="b" id="cnGe">Get engines</button></div>' + gl : '<div class="hint">Engines need the Fianchetto program running (START-Fianchetto.bat).</div>') +
        '<div class="hint" style="margin-top:8px"><b>AI models</b>. The first one switched on is used by the AI buttons. The AI switch above turns all of them off. <b>llama.cpp</b> needs no install: put llama-server.exe (from the llama.cpp releases, with its .dll files) and one .gguf model in the <code>ai</code> folder; START-Fianchetto.bat starts it and it stops with the app. <b>Claude API</b> uses your own key: internet, paid per message, the key stays in this browser.</div>' +
        c.ai.map(e => row('ai', e, esc(e.kind === 'claude' ? 'Claude API' : (e.kind === 'openai' ? 'llama.cpp · ' : '') + (e.address || 'this PC')) + (e.model ? ' · ' + esc(e.model) : ''))).join('') + '<div class="xtra"><select id="cnAk" title="Kind of AI server">' + Object.keys(K.KINDS).map(k => '<option value="' + k + '">' + esc(K.KINDS[k].name) + '</option>').join('') + '</select>' + inp('cnAn', 'Name', 90) + inp('cnAa', 'Address (empty = this PC)', 170) + inp('cnAm', 'Model (optional)', 120) + '<input ' + dots + 'width:170px" id="cnAkey" placeholder="API key (Claude only)"><button class="b" id="cnAa2">Add AI</button></div>' +
        '<div class="hint" style="margin-top:8px"><b>chess.com login</b>: client ID chess.com gives you after approving your OAuth request. Empty = no "Log in with chess.com" button.</div><div class="xtra"><input type="text" id="cnCc" placeholder="chess.com client ID" style="width:230px" value="' + esc(CA.store.get('chesscom.client', '')) + '"><button class="b" id="cnCs">Save</button></div>' +
        '<div class="hint" style="margin-top:8px"><b>Lichess API token</b>. Optional. Lets the reader look up master games on lichess.org. Make a token at lichess.org/account/oauth/token, no permissions needed.</div><div class="xtra"><input ' + dots + 'width:230px" id="cnLt" placeholder="Lichess API token" value="' + esc(CA.store.get('CHESSAPP_LICHESS_TOKEN', '')) + '"><button class="b" id="cnLts">Save</button></div>' +
        '<div class="hint" style="margin-top:8px"><b>Community server</b> (none public yet): the address of a Fianchetto community server. Empty = no community features anywhere in the app.' + (CA.store.get('community.url', '') ? (CA.env.caps.community ? ' <b>Connected.</b>' : ' <b>No answer.</b>') : '') + '</div><div class="xtra"><input type="text" id="cnCm" placeholder="https://..." style="width:230px" value="' + esc(CA.store.get('community.url', '')) + '"><button class="b" id="cnCms">Save</button></div>' + (window.LanPlay ? LanPlay.settings() : '');
      const ae = byId('cnAe'); if (ae) EngineHub.list().then(l => { if (byId('cnAe') !== ae) return; ae.innerHTML = '<b style="min-width:90px">Analysis engine</b><select id="cnAes">' + l.map(e => '<option value="' + esc(e.id) + '"' + (e.id === EngineHub.current() ? ' selected' : '') + '>' + esc(e.name) + '</option>').join('') + '</select><span class="hint" style="margin:0 0 0 8px">Also used by the strong bots and Engine Lab.</span>'; byId('cnAes').onchange = ev => EngineHub.set(ev.target.value); });
    }
    host.onclick = async ev => {
      const v = id => (byId(id).value || '').trim(), b = ev.target.closest('button'); if (!b) return;
      if (b.id === 'cnEa') { const n = K.addEngine(c, v('cnEn'), v('cnEp')); if (n === c) { alert('Type a name and a path that is inside the engines folder.'); return; } wipe(ADD_E); return save(n); }
      if (b.id === 'cnCs') { CA.store.set('chesscom.client', v('cnCc')); CA.bus.emit('importer'); return draw(); }
      if (b.id === 'cnLts') { CA.store.set('CHESSAPP_LICHESS_TOKEN', v('cnLt')); return draw(); }
      if (b.id === 'cnCms') { CA.store.set('community.url', v('cnCm')); try { await CA.env.refresh(); } catch (er) { } return draw(); }
      if (b.id === 'cnGe' || b.dataset.gr) { ge = [{ skel: 1 }]; drawGe(); try { ge = (await (await fetch('/api/getengines/list')).json()).items || []; } catch (er) { ge = [{ fail: 1 }]; } return drawGe(); }
      if (b.dataset.ge) {
        const it = ge.find(x => x.id === b.dataset.ge); it.dfail = 0; it.state = 'Downloading...'; drawGe(); const bb = A.bar(null, 'Downloading ' + it.name);
        const t = setInterval(async () => { try { const s = await (await fetch('/api/getengines/status')).json(); if (s.busy && s.id === it.id) { it.state = 'Downloading ' + Math.round(s.got / 1e6) + (s.total ? ' of ' + Math.round(s.total / 1e6) : '') + ' MB'; bb.set(s.total ? s.got / s.total : null); drawGe(); } } catch (er) { } }, 1000);
        let j; try { j = await (await fetch('/api/getengines/download', { method: 'POST', body: JSON.stringify({ id: it.id }) })).json(); } catch (er) { j = {}; }
        clearInterval(t); bb.done(); it.state = j.ok ? 'Installed: ' + j.file : ''; it.dfail = !j.ok; drawGe(); if (j.ok) sync(); return;
      }
      if (b.id === 'cnAa2') { const kind = v('cnAk'), n = K.addAi(c, { kind, name: v('cnAn'), address: v('cnAa'), model: v('cnAm'), key: v('cnAkey') }); if (n === c) { alert(kind === 'claude' ? 'Type a name and your Claude API key.' : 'Type a name first.'); return; } wipe(ADD_A); return save(n); }
      const r = b.closest('[data-k]'); if (!r) return; const k = r.dataset.k, id = r.dataset.i, e = c[k].find(x => x.id === id); if (!e) return;
      if (b.dataset.a === 'tg') return save(K.toggle(c, k, id));
      if (b.dataset.a === 'rm') return save(K.remove(c, k, id));
      res[id] = 'Testing...'; bad[id] = 0; draw();
      try {
        if (k === 'engines') { const j = await (await fetch('/api/sf/test', { method: 'POST', body: JSON.stringify({ path: e.path }) })).json(); res[id] = j.ok ? 'Works: ' + (j.name || 'engine') : 'This engine did not start. Check its path.'; bad[id] = !j.ok; }
        else if (!CA.ai.on) res[id] = 'AI is switched off above.';
        else { const q = K.testReq(e), other = e.kind === 'claude' || e.kind === 'openai', r = await fetch(q.url || new URL('/api/tags', location.origin).href, q.headers ? { headers: q.headers } : undefined), j = await r.json().catch(() => ({})), l = K.modelNames(j);
          bad[id] = other && !r.ok; res[id] = other && !r.ok ? 'The server did not accept the request (code ' + r.status + '). Check the address and key.' : j.ollama === false || !l.length ? 'No models found there.' + (other ? '' : ' For another computer, start Ollama with OLLAMA_HOST=0.0.0.0 and OLLAMA_ORIGINS=* set, and allow it through its firewall.') : 'Connected. Found: ' + l.slice(0, 4).join(', ') + (l.length > 4 ? '...' : ''); }
      } catch (er) { res[id] = 'Could not reach it. Check the address and that it is running.'; bad[id] = 1; }
      draw();
    };
    draw();
    const sync = () => fetch('/api/sf/status').then(r => r.json()).then(j => { if (j && 'available' in j) { srv = j; c = K.syncEngines(c, j.engines || []); if (c !== K.norm(CA.store.get('connections', null))) CA.store.set('connections', c); draw(); } }).catch(() => { });
    sync();
  }

  function openPicker(first, at) {
    if (byId('lookpick')) return;
    const saved = L.saved() || {}, cur = { layout: saved.layout || L.layout, theme: saved.theme || (L.find(L.layouts, L.layout) || {}).defaultTheme };
    if (!L.themes.some(t => t.id === cur.theme)) cur.theme = L.themes[0].id;
    const MFr = window.ModeFrame, CM = window.ChessMode, curSp = CM && CM.cur().special ? CM.cur().id : null, curM = curSp && CM.cur();
    const sel = { layout: cur.layout, theme: cur.theme, special: curSp };   // special = the world you are in, or null for a normal theme (mode 'free'); picking a normal theme + Apply leaves the world
    const o = document.createElement('div'); o.id = 'lookpick'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Settings');
    document.body.appendChild(o);
    const fab = byId('look-fab'); if (fab) fab.style.display = 'none';
    const close = () => { o.remove(); document.removeEventListener('keydown', esc, true); if (fab) fab.style.display = ''; };
    const esc = e => { if (e.key === 'Escape' && !first) { e.stopPropagation(); close(); } };
    document.addEventListener('keydown', esc, true);
    const enter = id => { if (first) L.save(cur); if (MFr) MFr.enter(id); };   // a world on the very first start: keep the default look so this screen does not come back

    /* first start: "How do you want to play?" Classic app (then the look picker) or a world */
    const intro = () => {
      o.innerHTML = CSS + '<div class="lp"><h2>How do you want to play?</h2><div class="sub">Free, offline, no ads. Change any time with the round Settings button.</div>' +
        '<h3>Classic app</h3><button class="opt lpcl" data-first="classic"><b>&#9822; Classic app</b><span>Menus for play, puzzles, courses, books and training. You pick how it looks next.</span></button>' +
        '<h3>Or step into a world</h3><div class="hint" style="margin:0 0 8px">A world turns the whole app into a place: the same puzzles, bots and courses, inside a story.</div>' + (MFr ? MFr.worldsHtml() : '') + '</div>';
      o.onclick = e => {
        if (e.target.closest('[data-first]')) return build();
        const sp = e.target.closest('[data-sp]'); if (sp && !sp.disabled) enter(sp.dataset.sp);
      };
    };

    const BOTSET = [['resign', 'Bots resign'], ['draw', 'Bots offer and accept draws'], ['clock', 'Human-like clock (move timing, time scrambles, playing for a flag)', 'Off: bots move at a steady pace and never panic or lose on time, so they play slightly stronger than their rating.'], ['memory', 'Bots remember your openings', 'A bot you beat tries a different line next time. Off: every game starts fresh.']];   // Leif, Nov 14: clock and resign / draw togglable in Settings
    /* choices in the Bots tab: ChessApp.store 'bot' + id, the first word is the default. chat: BotGame.chat (Leif, Nov 15: default Less chatty). scale: Opponents.scale (Leif, Nov 15: default chess.com; only the shown bot ratings change) */
    const BOTCHO = [['chat', 'Bot chat', [['chatty', 'Chatty'], ['less', 'Less chatty'], ['off', 'No chat']], 'How often bots talk about the game, in the chat and above the board. No chat: no greetings or remarks; they still answer when you write to them. Works with AI off.', 'less'],
      ['scale', 'Rating scale for bot ratings', [['chess.com', 'chess.com'], ['lichess', 'Lichess'], ['fide', 'FIDE-like']], 'Bots are fitted on Lichess games; this only changes the number you see (one table, ChessGoals.com rating comparison). Your saved games and ratings stay as they are.', 'chess.com']];
    const TABS = [['look', 'Look'], ['board', 'Board'], ['sound', 'Sound'], ['worlds', 'Worlds'], ['ai', 'AI'], ['bots', 'Bots'], ['adv', 'Advanced'], ['more', 'Privacy and access']];   // every setting lives here (Leif, Nov 9): the often-changed ones first, the rest under Advanced
    const build = () => {
      o.innerHTML = CSS + '<div class="lp"><div class="lpb">' + (first ? '' : '<button id="lpX" title="Close without changing the look">← Cancel</button>') + '<h2 style="margin:0;flex:1">' + (first ? 'Welcome to Fianchetto' : 'Settings') + '</h2>' + '<button class="go" id="lpG">' + (first ? 'Start' : 'Apply') + '</button></div>' +   // Leif, Nov 9: back top left, submit top right, always in view

        (curM ? '<div class="lpw" id="lpW">You\'re in <b>' + MFr.label(curM).replace(/[<>&]/g, '') + '</b> &middot; <button class="b" id="lpLv">Leave world</button></div>' : '') +
        (first ? '<div class="sub">Pick how it looks. You can change this any time with the round Settings button.</div>' : '<div class="lpt" role="tablist">' + TABS.filter(t => t[0] !== 'more' || window.SettingsExtra).map(t => '<button role="tab"' + (t[0] === 'ai' ? ' class="ai-ui"' : '') + ' data-tab="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>') +
        '<div class="lpp" data-p="look"><div class="lpg"><div><div class="lph"><h3>Layout</h3>' + (L.dragonUnlocked() ? '<button class="b" id="lpLkL" aria-pressed="false"></button>' : '') + '</div><div class="lpr" id="lpL"></div><div id="lpG2"></div><div class="lph"><h3>Colour themes</h3>' + (L.dragonUnlocked() ? '<button class="b" id="lpLkT" aria-pressed="false"></button>' : '') + '</div><div class="lpr" id="lpT"></div>' + (curSp ? '<div class="hint">You are in a world. Pick a colour theme and Apply to go back to the normal app.</div>' : '') + '</div>' +
        '<div class="pvbox"><h3 style="margin-top:20px">Preview</h3><div class="pvf"><iframe id="lpF" title="Preview" tabindex="-1"></iframe><div class="pvn" id="lpN"><span class="skel" style="width:100%;height:100%;border-radius:0" role="status" aria-label="Preview is getting ready"></span></div></div><div class="sub" id="lpC" style="margin-top:8px"></div></div></div></div>' +
        '<div class="lpp" data-p="worlds" hidden><div class="hint" style="margin:10px 0">A world changes the whole app, not only the colours. Your puzzles, bots and courses all work inside it. The round Settings button stays on screen, so you can come back here and leave.</div>' + (MFr ? MFr.worldsHtml() : '') +
          (CM && CM.pack ? '<h3>Worlds pack</h3><div class="hint" style="margin:0 0 8px">' + (CM.pack() ? 'Installed: the worlds above, Career and Story mode. Removing it hides them; your saves stay.' : 'The worlds (World, School, Café, Career, Night Express) and Story mode come as a free extra. The app works fully without them.') + '</div><div class="xtra"><button class="b" id="lpPk">' + (CM.pack() ? 'Remove worlds pack' : 'Get the worlds pack (free)') + '</button></div>' : '') + '</div>' +
        '<div class="lpp" data-p="board" hidden>' + (window.ChessSet && ChessSet.follow ? '<div class="lph" style="margin-top:10px"><button class="b" id="lpLk" aria-pressed="false"></button></div>' : '') + '<div id="lpBd" style="margin-top:10px"></div></div>' +
        '<div class="lpp" data-p="sound" hidden><h3>Sound</h3><div class="xtra"><button class="b" id="lpSn"></button></div><div id="lpMu"></div></div>' +
        '<div class="lpp" data-p="adv" hidden><h3>Look</h3><div class="xtra"><button class="b" id="lpR">Reset look to default</button><button class="b" id="lpLv2" title="Home asks where you stand again: Beginner, Know the rules, Intermediate or Advanced (the instructor test)">Ask my level again</button></div><div class="xtra">Board in books <select id="lpBb" title="Where the board shows in the book reader"><option value="">Automatic by screen size</option><option value="page">In the page</option><option value="separate">Separate</option></select></div>' +
        '<h3>Data and connection</h3><div class="xtra"><button class="b" id="lpO"></button><button class="b" id="lpK">Back up my data</button><button class="b" id="lpS">Restore a backup</button></div><div class="hint">A backup file holds no API keys and no logins. After a restore on another device, add them again in Connections.</div><div class="hint" id="lpOh"></div><details><summary style="cursor:pointer"><h3 style="display:inline-block">Hotkeys</h3></summary><div id="lpHk"></div></details><h3>AI (optional)</h3><div class="xtra"><button class="b" id="lpA"></button></div><div class="hint" id="lpAh"></div><h3>Connections</h3><div id="lpCn"></div></div>' +
        '<div class="lpp" data-p="bots" hidden><h3>How bots behave</h3><div class="hint" style="margin:0 0 8px">For every bot: Play bots, My bots and Bot players. Click a switch to turn it on or off.</div>' + BOTSET.map(x => '<div class="xtra"><button class="b" id="lpB' + x[0] + '" aria-pressed="true" style="white-space:normal;text-align:left"></button></div>' + (x[2] ? '<div class="hint" style="margin:0 0 8px">' + x[2] + '</div>' : '')).join('') +
          BOTCHO.map(x => '<div class="lpc" role="group" aria-labelledby="lpC' + x[0] + 'h"><div id="lpC' + x[0] + 'h" style="margin-top:12px"><b>' + x[1] + '</b></div><div class="xtra" id="lpC' + x[0] + '" style="margin-top:6px">' + x[2].map(o => '<button class="b" data-v="' + o[0] + '" aria-pressed="false"></button>').join('') + '</div><div class="hint" style="margin:6px 0 8px">' + x[3] + '</div></div>').join('') + '</div>' +
        '<div class="lpp ai-ui" data-p="ai" hidden><h3>AI model</h3><div class="xtra" id="lpAmw" style="display:none">Model <select id="lpAm" title="AI model (same choice as the one in the layout menu)"></select></div>' +
        '</div><div class="lpp" data-p="more" hidden><div id="lpEx"></div></div>' +
        '<div class="hint">Lost? Add <b>?resetlook=1</b> to the address (127.0.0.1:port/?resetlook=1) or press Ctrl+Shift+L to open this window.</div><div class="hint"><span data-ver title="Hold 1 s for advanced settings" style="cursor:help">Fianchetto' + (window.A && A.version ? ' v' + A.version : '') + '</span></div>' +
        '</div>';
      let bdOn = 0, exOn = 0; const tab = id => { if (id === 'more' && !exOn && window.SettingsExtra) { exOn = 1; SettingsExtra.render(byId('lpEx')); } if (id === 'board' && !bdOn && window.ChessUI && ChessUI.sections && ChessUI.sections.settings) { bdOn = 1; ChessUI.sections.settings(byId('lpBd')); } o.querySelectorAll('.lpp').forEach(p => { p.hidden = p.dataset.p !== id; }); o.querySelectorAll('[data-tab]').forEach(b => { b.classList.toggle('on', b.dataset.tab === id); b.setAttribute('aria-selected', b.dataset.tab === id ? 'true' : 'false'); }); };
      tab(at && !first ? at : 'look'); if (window.LooksPick && LooksPick.fontPanel) LooksPick.fontPanel(o.querySelector('.lpp[data-p="look"]'));   // first start: no tab bar, the look picker only
      let tm = 0;
      const preview = () => {
        const f = byId('lpF'), n = byId('lpN'); if (!f) return;
        f.style.visibility = ''; n.innerHTML = '<span class="skel" style="width:100%;height:100%;border-radius:0" role="status" aria-label="Preview is getting ready"></span>'; n.style.display = 'flex';
        clearTimeout(tm); tm = setTimeout(() => { f.onload = () => { n.style.display = 'none'; }; f.src = '/?preview=1&look=' + encodeURIComponent(sel.layout) + '&theme=' + encodeURIComponent(sel.theme); }, 250);
        const l = L.find(L.layouts, sel.layout), t = L.find(L.themes, sel.theme); byId('lpC').textContent = (l ? l.name : '') + ' with ' + (t ? t.name : '');
      };
      const draw = () => {
        byId('lpL').innerHTML = L.layoutsVisible().map(l => '<button class="opt' + (l.id === sel.layout ? ' on' : '') + '" data-l="' + l.id + '">' + (pvs[l.id] || '<div class="pv"></div>') + '<b>' + l.name + '</b><span>' + l.desc + '</span></button>').join('');
        byId('lpG2').innerHTML = L.dragonUnlocked() ? '<h3>Logo</h3><div class="lpr">' + ['bishop', 'dragon'].map(i => '<button class="opt' + (L.logoId() === i ? ' on' : '') + '" data-g="' + i + '"><b>' + (i === 'bishop' ? 'Bishop' : 'Dragon') + '</b></button>').join('') + '</div>' : '';
        byId('lpT').innerHTML = L.themesVisible().map(t => '<button class="opt' + (t.id === sel.theme && !sel.special ? ' on' : '') + '" data-t="' + t.id + '"><div class="sw">' + ['bg', 'panel', 'acc', 'sqL', 'sqD'].map(k => '<i style="background:' + t.vars[k] + '"></i>').join('') + '</div><b>' + t.name + '</b></button>').join('');
      };
      draw(); preview();
      o.onclick = e => {
        const l = e.target.closest('[data-l]'), t = e.target.closest('[data-t]'), sp = e.target.closest('[data-sp]'), tb = e.target.closest('[data-tab]');
        if (tb) return tab(tb.dataset.tab);
        const lg = e.target.closest('[data-g]'); if (lg) { L.setLogo(lg.dataset.g); return draw(); }
        if (sp) { if (!sp.disabled && sp.dataset.sp !== curSp) enter(sp.dataset.sp); return; }
        if (l) { sel.layout = l.dataset.l; const d = L.find(L.layouts, sel.layout).defaultTheme; if (d && l.dataset.l !== cur.layout) sel.theme = d; draw(); preview(); }
        if (t) { sel.theme = t.dataset.t; sel.special = null; draw(); preview(); }   // any normal theme = mode 'free'
      };
      if (byId('lpLv')) byId('lpLv').onclick = () => MFr.leave();
      if (byId('lpPk')) byId('lpPk').onclick = () => { if (CM.pack() && curSp) ls.set('appmode', 'free'); CM.setPack(!CM.pack()); };   // removing it while in a world: back to the normal app
      const CA = window.ChessApp, oq = () => { byId('lpO').textContent = 'Online features: ' + (CA && CA.env.online ? 'on' : 'off'); byId('lpOh').textContent = CA && CA.env.online ? 'Online features (news, game imports later) can reach the internet. Everything else works offline.' : 'Offline mode: nothing outside this PC is contacted.'; };
      if (CA) { oq(); byId('lpO').onclick = () => { CA.env.setMode(CA.env.online ? 'offline' : 'online'); oq(); }; byId('lpK').onclick = CA.backup.download; byId('lpS').onclick = CA.backup.restore; }
      { const S = window.ChessApp && ChessApp.store, s = byId('lpBb'); if (S && s) { try { s.value = S.get('bookboard', '') || ''; } catch (er) { } s.onchange = () => { try { S.set('bookboard', s.value || null); } catch (er) { } }; } else if (s) s.parentNode.style.display = 'none'; }   // the reader reads it when a book opens
      const sn = () => { byId('lpSn').textContent = 'Sound effects: ' + (A.sfx && A.sfx.on ? 'on' : 'off'); };   // was the speaker button above every chess tab (play-shim.js)
      if (A.music) A.music.panel(byId('lpMu'));
      sn(); byId('lpSn').onclick = () => { if (A.sfx) { A.sfx.on = !A.sfx.on; sn(); if (A.sfx.on) A.sfx.play('good'); } };
      if (CA && CA.ai) {
        const ah = t => { byId('lpAh').textContent = t; };
        const aq = () => { byId('lpA').textContent = 'AI: ' + (CA.ai.on ? 'on' : 'off'); ah(CA.ai.on ? (CA.env.caps.ai ? 'AI is on and a model was found.' : 'AI is on, but no model was found yet. Install Ollama and a model, or type the address of a computer that has one.') : 'AI is off. No AI buttons show, and nothing else changes.'); };
        /* model picker: same saved choice ('model') and same #model element as the layout menu's picker */
        const am = () => {
          const s = byId('lpAm'), w = byId('lpAmw'), ms = CA.ai.available() ? CA.ai.models : []; w.style.display = ms.length ? '' : 'none';
          let sv = ''; try { sv = ls.get('model', ''); } catch (e) { }
          s.innerHTML = ms.map(m => '<option>' + m.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])) + '</option>').join(''); s.value = ms.includes(sv) ? sv : (CA.ai.model() || '');
        };
        byId('lpAm').onchange = e => { try { ls.set('model', e.target.value); } catch (er) { } const m = document.getElementById('model'); if (m) m.value = e.target.value; };
        aq(); am();
        byId('lpA').onclick = () => { CA.ai.set(!CA.ai.on, CA.store.get('ai_url', '')); ah('...'); CA.ai.loadModels().then(() => { aq(); am(); }); };
      }
      BOTSET.forEach(x => { const b = byId('lpB' + x[0]), S = CA && CA.store; if (!b) return; if (!S) { b.parentNode.style.display = 'none'; return; }   // ChessApp.store 'bot' + key, read by BotMove.on (bot-move.js); on by default
        const get = () => { try { return S.get('bot' + x[0], true) !== false; } catch (e) { return true; } }, d = () => { const v = get(); b.textContent = x[1] + ': ' + (v ? 'on' : 'off'); b.setAttribute('aria-pressed', v ? 'true' : 'false'); };
        d(); b.onclick = () => { try { S.set('bot' + x[0], !get()); } catch (e) { } d(); }; });
      BOTCHO.forEach(x => { const w = byId('lpC' + x[0]), S = CA && CA.store; if (!w) return; if (!S) { w.parentNode.style.display = 'none'; return; }   // one of three, in words: the chosen one says so (a tick and aria-pressed), not colour alone
        const get = () => { try { const v = S.get('bot' + x[0], x[4]); return x[2].some(o => o[0] === v) ? v : x[4]; } catch (e) { return x[4]; } };
        const d = () => { const v = get(); w.querySelectorAll('button').forEach(b => { const o = x[2].find(y => y[0] === b.dataset.v), on = o[0] === v; b.textContent = (on ? '✓ ' : '') + o[1]; b.setAttribute('aria-pressed', on ? 'true' : 'false'); }); };
        d(); w.onclick = e => { const b = e.target.closest('button[data-v]'); if (!b) return; try { S.set('bot' + x[0], b.dataset.v); } catch (er) { } d(); }; });
      if (CA && window.Connections) connUi(byId('lpCn'), CA);
      if (window.Hotkeys) Hotkeys.ui(byId('lpHk'));
      
      byId('lpLv2').onclick = () => { try { window.ChessApp.store.set('startlevel', null); window.ChessApp.store.set('startlevel-asked', 0); } catch (e) { } close(); Look.go('home'); };
      byId('lpR').onclick = () => { try { localStorage.removeItem('oa_look'); } catch (e) { } location.reload(); };
      if (byId('lpX')) byId('lpX').onclick = close;
      { const b = byId('lpLk'), CSx = window.ChessSet;   // the board follows the look (chess-settings.js follow) unless locked here
        const lk = () => { const on = !!CSx.cfg().boardLock; b.textContent = 'Board ' + (on ? 'locked' : 'follows the look'); b.title = on ? 'Your board stays as it is when you change the look. Click to let it follow.' : 'A new look brings its own board. Click to keep your board.'; b.setAttribute('aria-pressed', on ? 'true' : 'false'); };
        if (b) { lk(); b.onclick = () => { CSx.set('boardLock', CSx.cfg().boardLock ? 0 : 1); lk(); }; } }
      // layout and colour locks (Leif, Nov 10): what switching the logo may change; shown once the dragon logo is known (the switch is a hidden gesture)
      [['lpLkL', 'layout', 'Layout'], ['lpLkT', 'theme', 'Colours']].forEach(x => {
        const b = byId(x[0]); if (!b) return;
        const draw = () => { const on = L.locks()[x[1]]; b.textContent = x[2] + (on ? ' locked' : ' follows the logo'); b.title = on ? 'Switching the logo keeps your ' + x[2].toLowerCase() + '. Click to let it follow.' : 'Switching the logo also switches the ' + x[2].toLowerCase() + '. Click to keep yours.'; b.setAttribute('aria-pressed', on ? 'true' : 'false'); };
        draw(); b.onclick = () => { L.setLock(x[1], !L.locks()[x[1]]); draw(); };
      });
      byId('lpG').onclick = () => {
        L.save(Object.assign(L.saved() || {}, { layout: sel.layout, theme: sel.theme }));
        if (sel.layout === 'fianchetto' || sel.layout === 'dragon') L.setLogo(sel.layout === 'dragon' ? 'dragon' : 'bishop', true);   // our layouts come with their logo
        if (CM && (sel.special || 'free') !== CM.cur().id && CM.set(sel.special || 'free')) return;   // back to a normal theme from a world: ChessMode.set reloads
        if (sel.layout !== L.layout || html.classList.contains('nolook')) location.reload();
        else { L.applyTheme(sel.theme); html.classList.remove('nolook'); close(); }
      };
    };
    if (first && MFr && MFr.specials().length) intro(); else build();
  }
  Look.open = (first, at) => openPicker(!!first, at);
  // Jump box (Leif, Nov 9, layout A): one field to reach any page; recent places show before you type. Ctrl+K.
  // shortcut: pages only, no books or famous games; add them as more sources if the box gets used
  const recent = () => { try { return JSON.parse(localStorage.getItem('oa_recent') || '[]'); } catch (e) { return []; } };
  Look.onChange(cur => { try { const r = recent().filter(t => t !== cur); r.unshift(cur); localStorage.setItem('oa_recent', JSON.stringify(r.slice(0, 5))); } catch (e) { } });
  Look.jump = () => {
    if (byId('lkjump')) return;
    const all = []; L.groups.forEach(g => g.tabs.forEach(t => all.push({ id: t[0], text: g.tabs.length > 1 && g.label !== t[1] ? g.label + ' > ' + t[1] : t[1] })));
    const o = document.createElement('div'); o.id = 'lkjump'; o.innerHTML = '<div class="lkj" role="dialog" aria-label="Jump to a page"><input type="text" placeholder="Jump to a page..." aria-label="Jump to a page"><div class="lkjl"></div></div>'; document.body.appendChild(o);
    const inp = o.querySelector('input'), list = o.querySelector('.lkjl'), close = () => o.remove(); let rows = [], sel = 0;
    const draw = () => { const q = inp.value.trim().toLowerCase(), rc = recent().slice(1);   // recent()[0] is the page you are on
      rows = q ? all.filter(x => x.text.toLowerCase().includes(q)) : rc.map(id => all.find(x => x.id === id)).filter(Boolean).concat(all.filter(x => !rc.includes(x.id))); sel = Math.min(sel, Math.max(0, rows.length - 1));
      list.innerHTML = rows.length ? rows.map((x, i) => '<button data-i="' + i + '"' + (i === sel ? ' class="on"' : '') + '>' + x.text.replace(/[<&]/g, '') + (!q && rc.includes(x.id) ? '<span>recent</span>' : '') + '</button>').join('') : '<div class="lkjn">No page matches.</div>'; };
    const go = i => { const x = rows[i]; close(); if (x) Look.go(x.id); };
    inp.oninput = () => { sel = 0; draw(); };
    inp.onkeydown = e => { if (e.key === 'Escape') close(); else if (e.key === 'Enter') go(sel); else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % Math.max(1, rows.length); draw(); const b = list.querySelector('.on'); if (b) b.scrollIntoView({ block: 'nearest' }); } };
    o.onclick = e => { const b = e.target.closest('[data-i]'); if (b) go(+b.dataset.i); else if (e.target === o) close(); };
    draw(); inp.focus();
  };
  addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); Look.jump(); } });

  /* ---------- logo: click = Home; right-click or 600 ms hold = switch bishop/dragon (hidden on purpose) ---------- */
  { let t = 0, last = 0;
    const lg = e => e.target.closest && e.target.closest('.app-logo'), tog = () => { if (Date.now() - last > 1000) { last = Date.now(); L.toggleLogo(); } };
    document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.app-logo,.brand,.cl-title,.w1-logo,.w2-brand'); if (!b) return; e.preventDefault(); if (Date.now() - last > 700) Look.go('home'); });
    document.addEventListener('contextmenu', e => { if (lg(e)) { e.preventDefault(); tog(); } });
    document.addEventListener('pointerdown', e => { if (lg(e)) t = setTimeout(tog, 600); });
    ['pointerup', 'pointercancel', 'pointermove'].forEach(n => document.addEventListener(n, () => clearTimeout(t)));
  }

  /* ---------- start ---------- */
  addEventListener('load', () => {
    const impl = L.impl[L.layout]; try { impl && impl.init && impl.init(Look); } catch (e) { console.error('layout init failed', e); }
    if (!L.preview) {
      // the round Settings button: on every layout, always on screen
      document.head.insertAdjacentHTML('beforeend', CSS.replace(/#lookpick[^}]*}/g, '').replace('<style>', '<style id="look-fab-css">'));
      const fab = document.createElement('button'); fab.id = 'look-fab'; fab.className = 'look-fab'; fab.dataset.role = 'settings'; fab.setAttribute('aria-label', 'Settings'); fab.title = 'Settings (Ctrl+Shift+L)';
      fab.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 01-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 01-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 01-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 010-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 012.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 014 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 012.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 010 4h-.1a1.7 1.7 0 00-1.5 1z"/></svg>';
      fab.onclick = () => Look.open(); document.body.appendChild(fab);
      addEventListener('keydown', e => { if (e.ctrlKey && e.shiftKey && (e.key === 'L' || e.key === 'l')) { e.preventDefault(); Look.open(); } });
      if (html.classList.contains('nolook')) openPicker(true);
    }
    // narrow screens: layouts with a side menu get a top bar with a Menu button (the menu slides in over the page)
    const side = byId('cl-side') || byId('w1-side');
    if (side && !L.preview) {
      const bar = document.createElement('div'); bar.id = 'mb-bar'; bar.innerHTML = '<button id="mb-btn" aria-label="Menu" aria-expanded="false">Menu</button><b id="mb-title"></b>';
      const back = document.createElement('div'); back.id = 'mb-back';
      const host = byId('w1-main') || document.querySelector('main').parentNode; host.parentNode === document.body && !byId('w1-main') ? document.body.insertBefore(bar, document.querySelector('main')) : host.insertBefore(bar, host.firstChild);
      document.body.appendChild(back);
      const set = v => { html.classList.toggle('mb-open', v); byId('mb-btn').setAttribute('aria-expanded', v ? 'true' : 'false'); };
      byId('mb-btn').onclick = () => set(!html.classList.contains('mb-open')); back.onclick = () => set(false);
      side.addEventListener('click', e => { if (e.target.closest('[data-t]') || (e.target.closest('[data-g]') && !side.querySelector('.cl-sub,.w1-sub'))) set(false); });
      listeners.push(cur => { byId('mb-title').textContent = Look.label(cur); const g = Look.currentGroup(); if (g.tabs.length > 1 && !side.querySelector('.cl-sub,.w1-sub')) { /* nothing */ } });
      L._mbSet = set;
    }
    // keep the layouts in step when the chess page changes its own tab
    const ab = byId('actabs'); if (ab) new MutationObserver(fire).observe(ab, { childList: true });
    fire();
  });
})();
