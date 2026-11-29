// The OPSEC Bible in the Library tab (server side: lib/opsec-bible.js). Public-domain privacy, anonymity and deniability
// tutorials by the Nowhere community, downloaded into this PC's data folder and read offline.
// Posts come from the server already rendered and escaped (lib/opsec-render.js), so only that HTML is inserted here.
// Links: data-op opens another post here, data-ext opens Moundshroud's Browser tab, data-copy copies an onion address.
// The toggle "Download updates by themselves" is saved as opsecb_auto and mirrored to the server, which runs the daily check.
(() => {
  if (typeof A === 'undefined') return;
  const root = $('p-lib'); if (!root) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const api = (u, body) => fetch(u, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json()).catch(() => null);
  const auto = () => ls.get('opsecb_auto', '0') === '1';
  const SEC = { opsec: 'OPSEC', productivity: 'Productivity' };
  let built = false, st = null, posts = null, view = { t: 'home', sec: 'opsec', tag: '', q: '', path: '', title: '' }, poll = null;

  const css =
    '#opb{position:absolute;left:0;right:0;top:var(--lhh,52px);bottom:0;z-index:7;background:var(--bg);display:none;flex-direction:column;container-type:inline-size}' +
    '#opb .op-top{padding:10px 16px;border-bottom:1px solid var(--line);background:var(--panel);flex:none}' +
    '#opb .op-wrap{max-width:min(1360px,100%);width:100%;margin:0 auto}' +
    '#opb .op-shell{flex:1;min-height:0;display:flex;overflow:hidden}' +
    '#opb .op-side{width:248px;flex:none;border-right:1px solid var(--line);background:var(--panel);overflow:auto;padding:10px 8px;display:flex;flex-direction:column;gap:2px}' +
    '#opb .op-side-h{font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--mute);padding:4px 10px 6px}' +
    '#opb .op-nav{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;text-align:left;background:transparent;border:1px solid transparent;border-radius:8px;padding:7px 10px;color:var(--fg);font-size:13px;cursor:pointer;transition:background .12s,border-color .12s}' +
    '#opb .op-nav:hover{background:var(--panel2)}' +
    '#opb .op-nav.on{background:color-mix(in srgb,var(--acc) 16%,var(--panel2));border-color:color-mix(in srgb,var(--acc) 45%,var(--line));color:var(--fg);font-weight:600}' +
    '#opb .op-nav-c{font-size:11.5px;color:var(--mute);flex:none}' +
    '#opb .op-main{flex:1;min-width:0;overflow:auto;padding:18px 22px 32px}' +
    '#opb .op-hero{background:linear-gradient(135deg,color-mix(in srgb,var(--acc) 14%,var(--panel)),var(--panel));border:1px solid var(--line);border-radius:16px;padding:24px 26px;margin:14px auto;max-width:min(980px,100%);line-height:1.65;box-shadow:0 8px 28px rgba(0,0,0,.18)}' +
    '#opb .op-hero h2{margin:0 0 10px;font-size:22px;display:flex;align-items:center;gap:10px}' +
    '#opb .op-hero-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin:16px 0 20px}' +
    '#opb .op-feat{background:var(--panel2);border:1px solid var(--line);border-radius:12px;padding:12px 14px;font-size:13px;line-height:1.5}' +
    '#opb .op-feat b{display:block;margin-bottom:4px;font-size:13.5px}' +
    '#opb .op-sec{margin-bottom:22px}' +
    '#opb .op-sec:last-child{margin-bottom:0}' +
    '#opb .op-grp{margin:0 0 10px;padding:0 2px 6px;border-bottom:1px solid var(--line);font-weight:700;color:var(--acc);font-size:12.5px;text-transform:uppercase;letter-spacing:.05em;display:flex;align-items:center;justify-content:space-between}' +
    '#opb .op-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:8px}' +
    '#opb .op-post{cursor:pointer;padding:10px 12px;border-radius:10px;display:flex;gap:10px;align-items:center;justify-content:space-between;background:var(--panel);border:1px solid var(--line);transition:background .12s,border-color .12s,transform .12s;min-height:46px}' +
    '#opb .op-post:hover{background:var(--panel2);border-color:var(--acc);transform:translateY(-1px)}' +
    '#opb .op-post-t{font-weight:500;font-size:13.5px;line-height:1.35;min-width:0}' +
    '#opb .op-post-m{white-space:nowrap;flex:none;font-size:11.5px}' +
    '#opb .op-body{max-width:min(980px,100%);width:100%;margin:0 auto;background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:24px 28px;line-height:1.7;font-size:15px}' +
    '#opb .op-meta{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid var(--line)}' +
    '#opb .op-pill{background:var(--panel2);border:1px solid var(--line);border-radius:999px;padding:2px 10px;font-size:12px;color:var(--mute)}' +
    '#opb .op-body h1,#opb .op-body h2,#opb .op-body h3{margin-top:1.3em;margin-bottom:.5em;line-height:1.3}' +
    '#opb .op-body h1:first-of-type{margin-top:0}' +
    '#opb .op-body img{max-width:100%;height:auto;border-radius:10px;border:1px solid var(--line);margin:10px 0;background:#fff}' +
    '#opb .op-body pre{background:var(--panel2);border:1px solid var(--line);border-radius:10px;padding:12px 14px;overflow:auto;font-size:13px;line-height:1.5}' +
    '#opb .op-body code{font-family:var(--mono,Consolas,monospace);font-size:.92em}' +
    '#opb .op-body :not(pre)>code{background:var(--panel2);padding:2px 6px;border-radius:5px;border:1px solid color-mix(in srgb,var(--line) 70%,transparent)}' +
    '#opb .op-tw{overflow:auto;margin:12px 0}#opb .op-body table{border-collapse:collapse;font-size:14px;width:100%}#opb .op-body th,#opb .op-body td{border:1px solid var(--line);padding:7px 10px;text-align:left;vertical-align:top}#opb .op-body th{background:var(--panel2)}' +
    '#opb .op-body blockquote{margin:10px 0;padding:8px 14px;border-left:3px solid var(--acc);background:var(--panel2);border-radius:0 8px 8px 0;color:var(--mute)}' +
    '#opb .op-adm{border:1px solid var(--line);border-left:4px solid var(--acc);border-radius:10px;padding:10px 14px;margin:12px 0;background:var(--panel2)}' +
    '#opb .op-adm.warning,#opb .op-adm.danger,#opb .op-adm.caution{border-left-color:#e0a030}#opb .op-adm-t{font-weight:700;margin-bottom:4px}#opb .op-body a{color:var(--acc);cursor:pointer}#opb .op-onion{font-family:var(--mono,Consolas,monospace);font-size:.9em;word-break:break-all}' +
    '#opb .op-copy{font-size:11px;padding:1px 7px;margin-left:2px}' +
    '#opb .op-foot{border-top:1px solid var(--line);background:var(--panel);padding:9px 18px;flex:none;display:flex;gap:10px;align-items:center;flex-wrap:wrap;font-size:12px}#opb .op-up{color:var(--acc);font-weight:700}' +
    '@container (max-width:760px){#opb .op-shell{flex-direction:column}#opb .op-side{width:100%;max-height:110px;flex-direction:row;flex-wrap:nowrap;overflow-x:auto;overflow-y:hidden;border-right:0;border-bottom:1px solid var(--line);padding:8px 10px;align-items:center}#opb .op-side-h{display:none}#opb .op-nav{width:auto;white-space:nowrap;flex:none;padding:5px 10px}#opb .op-list{grid-template-columns:1fr}#opb .op-main{padding:12px}#opb .op-body{padding:16px}#opb .op-hero{padding:18px}}';

  function build() {
    if (built) return; built = true;
    const ov = document.createElement('div'); ov.id = 'opb';
    ov.innerHTML = '<style>' + css + '</style><div class="op-top"><div class="row" style="gap:8px;flex-wrap:wrap;align-items:center">' +
      '<b style="font-size:16.5px">🛡️ OPSEC Bible</b><span class="small mute" id="opn"></span><span class="sp"></span><button class="ib" id="opspk" style="display:none" title="Read this OPSEC Bible article aloud">🔊 Read aloud</button><button class="ib" id="opbm" title="Bookmark this OPSEC Bible post or jump to any book bookmark">🔖 Bookmark</button><button class="ib" id="ophome" style="display:none">← All posts</button><button class="ib" id="opx">← Shelves</button></div>' +
      '<div class="row" id="opbar" style="gap:8px;margin-top:8px;flex-wrap:wrap"><input id="opq" type="text" placeholder="Search the OPSEC Bible... (try tor, simplex, monero, metadata)" style="flex:1;min-width:220px">' +
      '<button class="ib" data-sec="opsec">🛡️ OPSEC</button><button class="ib" data-sec="productivity">⚡ Productivity</button></div></div>' +
      '<div class="op-shell"><aside class="op-side" id="opside" style="display:none"></aside><div class="scroll op-main" id="opbody" data-focus="read"></div></div><div class="op-foot" id="opfoot"></div>';
    root.appendChild(ov);
    $('opx').onclick = close;
    $('opspk').onclick = () => {
      if (!A.speech) return A.toast('Read aloud is not available.');
      const bodyEl = $('opbody') && $('opbody').querySelector('.op-body');
      const sel = window.getSelection ? String(window.getSelection()).trim() : '';
      const txt = sel || (bodyEl ? bodyEl.innerText.trim() : '');
      if (!txt) return A.toast('Open an article first to read it aloud.');
      A.speech.speak(txt, $('opspk'));
    };
    $('opbm').onclick = () => {
      if (!A.bm) return;
      A.bm.menu($('opbm'), {
        where: 'lib',
        frame: () => view.t === 'post' ? $('opbody') : null,
        url: () => currentSpot().url,
        title: () => currentSpot().title,
        open: b => A.library && A.library.openBookmark ? A.library.openBookmark(b) : null
      });
    };
    $('ophome').onclick = () => { try { A.speech && A.speech.stop(); } catch (e) { } view.t = 'home'; view.path = ''; view.title = ''; draw(); };
    let t = null; $('opq').oninput = e => { clearTimeout(t); t = setTimeout(() => { view.q = e.target.value.trim(); view.t = 'home'; draw(); }, 150); };
    $('opbar').onclick = e => { const b = e.target.closest('[data-sec]'); if (!b) return; view.sec = b.dataset.sec; view.tag = ''; view.t = 'home'; draw(); };
    $('opside').onclick = e => {
      const b = e.target.closest('[data-tag]'); if (!b) return;
      view.tag = b.dataset.tag; view.q = ''; const qEl = $('opq'); if (qEl) qEl.value = '';
      view.t = 'home'; view.path = ''; view.title = ''; draw();
    };
    ov.addEventListener('click', onClick);
    ov.addEventListener('change', e => { if (e.target.id === 'opauto') setAuto(e.target.checked); });
  }

  function onClick(e) {
    const a = e.target.closest('[data-op],[data-ext],[data-copy],[data-file],[data-post],[data-do]');
    if (!a) return;
    e.preventDefault();
    if (a.dataset.post != null) return openPost(a.dataset.s, a.dataset.post);
    if (a.dataset.op) { const i = a.dataset.op.indexOf('/'); return openPost(a.dataset.op.slice(0, i), a.dataset.op.slice(i + 1)); }
    /* a web address is read by Moundshroud's real page reader (internet access on); the Browser tab would show a made-up site */
    if (a.dataset.ext) return A.net.open({ url: a.dataset.ext, title: a.textContent });
    /* a video plays here; any other file is never opened as a page of the app */
    if (a.dataset.file) {
      if (!/\.(webm|mp4)$/i.test(a.dataset.file)) return A.toast('That file is not a picture or a video, so the reader does not open it.');
      const v = document.createElement('video'); v.controls = true; v.src = a.dataset.file; v.style.cssText = 'max-width:100%;border-radius:8px;display:block;margin:6px 0';
      a.replaceWith(v); v.play().catch(() => { }); return;
    }
    if (a.dataset.copy) { try { navigator.clipboard.writeText(a.dataset.copy); A.toast('Address copied. Onion addresses open in Tor Browser.'); } catch (x) { } return; }
    if (a.dataset.do === 'download' || a.dataset.do === 'update') return startUpdate();
    if (a.dataset.do === 'check') return checkNow(a);
  }

  async function refreshStatus() { st = await api('/api/opsec-bible/status'); return st; }
  const when = t => { const d = t ? new Date(t) : null; return d && !isNaN(d) ? d.toISOString().slice(0, 10) : ''; };
  function foot() {
    const f = $('opfoot'); if (!f || !st) return;
    const secs = Object.entries(st.sections || {}).map(([k, v]) => SEC[k] + ' ' + esc(String(v.commit).slice(0, 7)) + ' (' + when(v.time) + ', ' + (v.source === 'official' ? 'official, via Tor' : 'GitHub copy') + ')').join(' · ');
    const busy = st.busy ? '<span>' + (st.busy === 'downloading' ? 'Downloading' + (st.progress && st.progress.total ? ' ' + st.progress.done + ' of ' + st.progress.total + ' files' : '') : 'Checking') + '…</span>' : '';
    f.innerHTML = '<span class="mute">The OPSEC Bible, public domain (CC0), by the Nowhere community</span>' + (secs ? '<span class="mute">' + secs + '</span>' : '') + '<span class="sp" style="flex:1"></span>' +
      (st.available && st.installed && !st.busy ? '<span class="op-up">Update available</span><button class="pri" data-do="update">Update</button>' : '') + busy +
      (st.installed ? '<button class="ib" data-do="check"' + (st.busy ? ' disabled' : '') + '>Check for updates</button>' : '') +
      '<label class="chk" style="margin:0;gap:6px" title="Off: the daily check only tells you. On: it downloads the new version."><input type="checkbox" id="opauto"' + (auto() ? ' checked' : '') + '> Download updates by themselves</label>' +
      (st.error && !st.busy ? '<span style="color:#e07070;flex-basis:100%">' + esc(st.error) + '</span>' : '');
  }

  async function loadPosts(force) { if (!posts || force) { const r = await api('/api/opsec-bible/index'); posts = (r && r.posts) || []; } return posts; }

  function renderSide(secPosts, groups, names) {
    const side = $('opside'); if (!side) return;
    if (!st || !st.installed) { side.style.display = 'none'; return; }
    side.style.display = 'flex';
    const mk = (tag, label, count) => '<button type="button" class="op-nav' + (!view.q && view.tag === tag ? ' on' : '') + '" data-tag="' + esc(tag) + '"><span>' + esc(label) + '</span><span class="op-nav-c">' + count + '</span></button>';
    side.innerHTML = '<div class="op-side-h">' + esc(SEC[view.sec] || 'Topics') + ' Topics</div>' +
      mk('', 'All topics', secPosts.length) +
      names.map(g => mk(g, g, groups.get(g).length)).join('');
  }

  async function draw() {
    const b = $('opbody'), side = $('opside'); if (!b) return;
    $('ophome').style.display = view.t === 'post' ? '' : 'none';
    if ($('opspk')) $('opspk').style.display = view.t === 'post' ? '' : 'none';
    document.querySelectorAll('#opbar [data-sec]').forEach(x => x.classList.toggle('pri', x.dataset.sec === view.sec && !view.q));
    foot();
    if (!st || !st.installed) {
      if (side) side.style.display = 'none';
      $('opn').textContent = '';
      b.innerHTML = '<div class="op-wrap"><div class="op-hero"><h2>🛡️ The OPSEC Bible</h2>' +
        '<p style="margin:0 0 12px">Tutorials on privacy, anonymity and deniability by the Nowhere community: about 280 posts on Tor, SimpleX, Monero, metadata, self-hosting, operational security mistakes and productivity. It is public domain (CC0).</p>' +
        '<div class="op-hero-grid">' +
        '<div class="op-feat"><b>📚 280+ Offline Tutorials</b>Covers Tor, SimpleX, Monero, metadata hygiene, self-hosting, threat modeling, and real-world OPSEC case studies.</div>' +
        '<div class="op-feat"><b>🔒 Stored Locally on This PC</b>Downloads once into your local data folder and reads completely offline with full-text search.</div>' +
        '<div class="op-feat"><b>🔄 Optional Auto-Updates</b>Updates come from the GitHub copy, or from the official source through Tor when Tor Browser is installed (Prepare › Stock up).</div>' +
        '</div>' +
        '<p class="mute small" style="margin:0 0 16px">Downloading needs internet access switched on in Settings › AI &amp; power.</p>' +
        (st && !st.sources ? '<p><b>Downloading it here needs Tor Browser.</b> Install it from Prepare › Stock up, then come back. (This copy of Moundshroud has no GitHub copy of the OPSEC Bible set yet.)</p>' :
        st && st.busy ? '<p><b>' + (st.busy === 'downloading' ? 'Downloading' : 'Checking') + '…</b> ' + (st.progress && st.progress.total ? st.progress.done + ' of ' + st.progress.total + ' files' : 'connecting (Tor can take a minute)') + '</p>' : '<button class="pri" data-do="download">Download the OPSEC Bible (about 240 MB)</button>') +
        (st && st.error && !st.busy ? '<p style="color:#e07070;margin-top:12px">' + esc(st.error) + '</p>' : '') + '</div></div>';
      return;
    }
    const allPosts = await loadPosts();
    const secPosts = allPosts.filter(p => p.section === view.sec);
    const groups = new Map();
    secPosts.forEach(p => { const g = (p.tags && p.tags[0]) || 'Other'; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(p); });
    const names = [...groups.keys()].sort((a, c) => a === 'Other' ? 1 : c === 'Other' ? -1 : a.localeCompare(c));
    renderSide(secPosts, groups, names);
    $('opn').textContent = allPosts.length + ' posts';
    if (view.t === 'post') return;
    const row = p => '<div class="op-post" data-s="' + esc(p.section) + '" data-post="' + esc(p.path) + '"><span class="op-post-t">' + esc(p.title) + '</span><span class="small mute op-post-m">' + esc([p.date, view.q ? SEC[p.section] : ''].filter(Boolean).join(' · ')) + '</span></div>';
    if (view.q) {
      const list = ((await api('/api/opsec-bible/search?q=' + encodeURIComponent(view.q))) || {}).posts || [];
      b.innerHTML = '<div class="op-wrap"><div class="op-sec">' +
        '<div class="op-grp"><span>Search results for “' + esc(view.q) + '”</span><span>' + list.length + ' found</span></div>' +
        (list.length ? '<div class="op-list">' + list.map(row).join('') + '</div>' : '<p class="mute" style="margin:8px 0">Nothing found for "' + esc(view.q) + '".</p>') +
        '</div></div>';
      return;
    }
    const visible = view.tag && groups.has(view.tag) ? [view.tag] : names;
    b.innerHTML = '<div class="op-wrap">' +
      visible.map(g => '<section class="op-sec"><div class="op-grp"><span>' + esc(g) + '</span><span>' + groups.get(g).length + '</span></div><div class="op-list">' + groups.get(g).map(row).join('') + '</div></section>').join('') +
      '</div>';
    b.scrollTop = 0;
  }

  function currentSpot() {
    if (!isOpen() || view.t !== 'post' || !view.path) return { url: '', title: '', el: null };
    return {
      url: 'opsec://' + view.sec + '/' + view.path,
      title: '🛡️ ' + (view.title || view.path) + ' · OPSEC Bible',
      el: $('opbody')
    };
  }

  async function openPost(section, p, opts) {
    try { A.speech && A.speech.stop(); } catch (e) { }
    const r = await api('/api/opsec-bible/post?s=' + encodeURIComponent(section) + '&p=' + encodeURIComponent(p));
    const b = $('opbody'); if (!b) return;
    view.t = 'post'; view.sec = section; view.path = p; $('ophome').style.display = '';
    if ($('opspk')) $('opspk').style.display = '';
    if (!r || r.error || !r.html) { view.title = ''; b.innerHTML = '<div class="op-wrap"><div class="op-card"><p class="mute">That post is not in your copy.</p></div></div>'; return; }
    const m = r.meta || {};
    view.title = m.title || (posts && (posts.find(x => x.section === section && x.path === p) || {}).title) || p.replace(/\.md$/i, '');
    const pills = [SEC[section], m.author, m.date].concat(m.tags || []).filter(Boolean).map(x => '<span class="op-pill">' + esc(x) + '</span>').join('');
    b.innerHTML = '<div class="op-wrap"><div class="op-body">' + (pills ? '<div class="op-meta">' + pills + '</div>' : '') + r.html + '</div></div>';
    b.scrollTop = 0;
    const u = 'opsec://' + section + '/' + p;
    if (A.bm) {
      if (opts && opts.bm) A.bm.restore(b, opts.bm);
      A.bm.track(b, u);
    }
  }

  function watch() {
    clearInterval(poll);
    poll = setInterval(async () => {
      await refreshStatus();
      if (!st || !st.busy) { clearInterval(poll); poll = null; posts = null; seen(st, true); if (isOpen()) draw(); return; }
      if (isOpen()) { foot(); if (!st.installed) draw(); }
    }, 1500);
  }
  async function startUpdate() { const r = await api('/api/opsec-bible/update', {}); if (r) st = r; draw(); watch(); }
  async function checkNow(btn) {
    btn.disabled = true; btn.textContent = 'Checking…';
    const r = await api('/api/opsec-bible/check', {}); if (r) st = r;
    if (r && !r.error && !r.available) A.toast('The OPSEC Bible is up to date.');
    foot();
  }
  function setAuto(v) { ls.set('opsecb_auto', v ? '1' : '0'); api('/api/opsec-bible/settings', { auto: !!v }); const c = $('opauto'); if (c) c.checked = !!v; }

  /* the newest commit time in the copy, remembered so an update made by the daily check is announced once */
  function seen(s, quiet) {
    if (!s || !s.installed) return;
    const t = Math.max(0, ...Object.values(s.sections || {}).map(x => Date.parse(x.time) || 0));
    const prev = +ls.get('opsecb_seen', '0') || 0;
    if (prev && t > prev && !quiet) A.toast('The OPSEC Bible was updated', 5000);
    if (t > prev) ls.set('opsecb_seen', String(t));
  }
  function badge(card) { if (!card || !st) return; if (st.available && st.installed) { const s = document.createElement('div'); s.className = 'small op-up'; s.style.cssText = 'color:var(--acc);font-weight:700;margin-top:6px'; s.textContent = 'Update available'; card.appendChild(s); } }

  async function open() { A.showTab('lib'); build(); $('opb').style.display = 'flex'; $('opbody').innerHTML = '<p class="mute" style="text-align:center;margin-top:40px">Loading...</p>'; await refreshStatus(); if (st && st.busy) watch(); draw(); }
  function close() { try { A.speech && A.speech.stop(); } catch (e) { } const ov = $('opb'); if (ov) ov.style.display = 'none'; }
  const isOpen = () => !!$('opb') && $('opb').style.display !== 'none';

  async function openBookmark(url, bm) {
    const raw = String(url || '').replace(/^opsec:\/\//i, '');
    const i = raw.indexOf('/');
    if (i < 0) return open();
    const sec = raw.slice(0, i), p = raw.slice(i + 1);
    A.showTab('lib'); build(); $('opb').style.display = 'flex';
    await refreshStatus();
    if (!st || !st.installed) return draw();
    await loadPosts();
    view.sec = sec; view.tag = ''; view.t = 'post';
    await draw();
    await openPost(sec, p, { bm });
    foot();
  }

  A.opsecBible = { open, close, isOpen, setAuto, badge, currentSpot, openBookmark };
  /* after start: mirror the toggle to the server and announce an update the daily check made */
  setTimeout(async () => { await api('/api/opsec-bible/settings', { auto: auto() }); await refreshStatus(); seen(st); }, 20000);
})();
