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
  let built = false, st = null, posts = null, view = { t: 'home', sec: 'opsec', q: '' }, poll = null;

  const css = '#opb .op-body{max-width:860px;margin:0 auto;line-height:1.65;font-size:15px}#opb .op-body img{max-width:100%;height:auto;border-radius:8px;border:1px solid var(--line);margin:6px 0;background:#fff}' +
    '#opb .op-body pre{background:var(--panel2);border:1px solid var(--line);border-radius:8px;padding:10px 12px;overflow:auto;font-size:13px;line-height:1.45}#opb .op-body code{font-family:var(--mono,Consolas,monospace);font-size:.92em}' +
    '#opb .op-body :not(pre)>code{background:var(--panel2);padding:1px 5px;border-radius:5px}#opb .op-tw{overflow:auto;margin:10px 0}#opb .op-body table{border-collapse:collapse;font-size:14px}#opb .op-body th,#opb .op-body td{border:1px solid var(--line);padding:5px 9px;text-align:left;vertical-align:top}' +
    '#opb .op-body blockquote{margin:8px 0;padding:4px 14px;border-left:3px solid var(--acc);color:var(--mute)}#opb .op-adm{border:1px solid var(--line);border-left:4px solid var(--acc);border-radius:8px;padding:8px 12px;margin:10px 0;background:var(--panel)}' +
    '#opb .op-adm.warning,#opb .op-adm.danger,#opb .op-adm.caution{border-left-color:#e0a030}#opb .op-adm-t{font-weight:700;margin-bottom:4px}#opb .op-body a{color:var(--acc);cursor:pointer}#opb .op-onion{font-family:var(--mono,Consolas,monospace);font-size:.9em;word-break:break-all}' +
    '#opb .op-copy{font-size:11px;padding:1px 7px;margin-left:2px}#opb .op-post{cursor:pointer;padding:8px 10px;border-radius:8px;display:flex;gap:10px;align-items:baseline}#opb .op-post:hover{background:var(--panel2)}#opb .op-grp{margin:14px 0 4px;font-weight:700;color:var(--mute);font-size:13px;text-transform:uppercase;letter-spacing:.04em}' +
    '#opb .op-foot{border-top:1px solid var(--line);padding:8px 14px;flex:none;display:flex;gap:10px;align-items:center;flex-wrap:wrap;font-size:12px}#opb .op-up{color:var(--acc);font-weight:700}';

  function build() {
    if (built) return; built = true;
    const ov = document.createElement('div'); ov.id = 'opb';
    ov.style.cssText = 'position:absolute;left:0;right:0;top:var(--lhh,92px);bottom:0;z-index:7;background:var(--bg);display:none;flex-direction:column';
    ov.innerHTML = '<style>' + css + '</style><div style="padding:10px 14px;border-bottom:1px solid var(--line);flex:none"><div class="row" style="gap:8px;flex-wrap:wrap;align-items:center">' +
      '<b style="font-size:16px">🛡 OPSEC Bible</b><span class="small mute" id="opn"></span><span class="sp"></span><button class="ib" id="ophome" style="display:none">← All posts</button><button class="ib" id="opx">Close</button></div>' +
      '<div class="row" id="opbar" style="gap:8px;margin-top:8px;flex-wrap:wrap"><input id="opq" type="text" placeholder="Search the OPSEC Bible... (try tor, simplex, monero, metadata)" style="flex:1;min-width:220px">' +
      '<button class="ib" data-sec="opsec">OPSEC</button><button class="ib" data-sec="productivity">Productivity</button></div></div>' +
      '<div class="scroll" id="opbody" style="flex:1;padding:12px 14px"></div><div class="op-foot" id="opfoot"></div>';
    root.appendChild(ov);
    $('opx').onclick = close;
    $('ophome').onclick = () => { view.t = 'home'; draw(); };
    let t = null; $('opq').oninput = e => { clearTimeout(t); t = setTimeout(() => { view.q = e.target.value.trim(); view.t = 'home'; draw(); }, 150); };
    $('opbar').onclick = e => { const b = e.target.closest('[data-sec]'); if (!b) return; view.sec = b.dataset.sec; view.t = 'home'; draw(); };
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

  async function draw() {
    const b = $('opbody'); if (!b) return;
    $('ophome').style.display = view.t === 'post' ? '' : 'none';
    document.querySelectorAll('#opbar [data-sec]').forEach(x => x.classList.toggle('pri', x.dataset.sec === view.sec && !view.q));
    foot();
    if (!st || !st.installed) {
      $('opn').textContent = '';
      b.innerHTML = '<div style="max-width:640px;margin:30px auto;line-height:1.6"><h2 style="margin:0 0 8px">The OPSEC Bible</h2>' +
        '<p>Tutorials on privacy, anonymity and deniability by the Nowhere community: about 280 posts on Tor, SimpleX, Monero, metadata, self-hosting, operational security mistakes and productivity. It is public domain (CC0).</p>' +
        '<p class="mute small">It downloads once into this PC\'s data folder and then reads with no internet. Updates come from the GitHub copy, or from the official source through Tor when Tor Browser is installed (Prepare › Stock up). Downloading needs internet access switched on in Settings › AI &amp; power.</p>' +
        (st && !st.sources ? '<p><b>Downloading it here needs Tor Browser.</b> Install it from Prepare › Stock up, then come back. (This copy of Moundshroud has no GitHub copy of the OPSEC Bible set yet.)</p>' :
        st && st.busy ? '<p><b>' + (st.busy === 'downloading' ? 'Downloading' : 'Checking') + '…</b> ' + (st.progress && st.progress.total ? st.progress.done + ' of ' + st.progress.total + ' files' : 'connecting (Tor can take a minute)') + '</p>' : '<button class="pri" data-do="download">Download the OPSEC Bible (about 240 MB)</button>') +
        (st && st.error && !st.busy ? '<p style="color:#e07070">' + esc(st.error) + '</p>' : '') + '</div>';
      return;
    }
    if (view.t === 'post') return;
    const list = view.q ? (((await api('/api/opsec-bible/search?q=' + encodeURIComponent(view.q))) || {}).posts || []) : (await loadPosts()).filter(p => p.section === view.sec);
    $('opn').textContent = (await loadPosts()).length + ' posts';
    const row = p => '<div class="op-post" data-s="' + esc(p.section) + '" data-post="' + esc(p.path) + '"><span>' + esc(p.title) + '</span><span class="small mute">' + esc([p.date, view.q ? SEC[p.section] : ''].filter(Boolean).join(' · ')) + '</span></div>';
    if (view.q) { b.innerHTML = '<div class="op-body">' + (list.length ? '<div class="small mute">' + list.length + ' found</div>' + list.map(row).join('') : '<p class="mute">Nothing found for "' + esc(view.q) + '".</p>') + '</div>'; return; }
    const groups = new Map();
    list.forEach(p => { const g = (p.tags && p.tags[0]) || 'Other'; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(p); });
    const names = [...groups.keys()].sort((a, c) => a === 'Other' ? 1 : c === 'Other' ? -1 : a.localeCompare(c));
    b.innerHTML = '<div class="op-body">' + names.map(g => '<div class="op-grp">' + esc(g) + ' (' + groups.get(g).length + ')</div>' + groups.get(g).map(row).join('')).join('') + '</div>';
  }

  async function openPost(section, p) {
    const r = await api('/api/opsec-bible/post?s=' + encodeURIComponent(section) + '&p=' + encodeURIComponent(p));
    const b = $('opbody'); if (!b) return;
    view.t = 'post'; $('ophome').style.display = '';
    if (!r || r.error || !r.html) { b.innerHTML = '<p class="mute">That post is not in your copy.</p>'; return; }
    const m = r.meta || {};
    b.innerHTML = '<div class="op-body"><div class="small mute" style="margin-bottom:6px">' + esc([SEC[section], m.author, m.date, (m.tags || []).join(', ')].filter(Boolean).join(' · ')) + '</div>' + r.html + '</div>';
    b.scrollTop = 0;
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
  function close() { const ov = $('opb'); if (ov) ov.style.display = 'none'; }
  const isOpen = () => !!$('opb') && $('opb').style.display !== 'none';

  A.opsecBible = { open, close, isOpen, setAuto, badge };
  /* after start: mirror the toggle to the server and announce an update the daily check made */
  setTimeout(async () => { await api('/api/opsec-bible/settings', { auto: auto() }); await refreshStatus(); seen(st); }, 20000);
})();
