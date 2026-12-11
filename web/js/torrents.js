// Tools > 🧲 Torrents: search torlink's curated sources and download inside Moundshroud (server side: lib/torlink.js).
// Search -> one list of results with size and seeders; Download sends the magnet to the hidden torlink child; the
// Downloads card polls its progress every two seconds while this page is on screen. Files land in Downloads\torlink
// (or the folder set at the bottom) and are listed here; nothing opens Explorer or another window.
(() => {
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const get = async p => { try { return await (await fetch(p, { cache: 'no-store' })).json(); } catch (e) { return { error: e.message }; } };
  const post = async (p, b) => { try { return await (await fetch(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b || {}) })).json(); } catch (e) { return { error: e.message }; } };
  const bytes = n => { n = Number(n) || 0; const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0; while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; } return (i ? n.toFixed(n < 10 ? 1 : 0) : n) + ' ' + u[i]; };
  const SOURCES = { yts: 'YTS', 'tpb-movies': 'The Pirate Bay', 'tpb-tv': 'The Pirate Bay', tpb: 'The Pirate Bay', eztv: 'EZTV', nyaa: 'Nyaa', subsplease: 'SubsPlease', fitgirl: 'FitGirl', bittorrented: 'BitTorrented' };
  const srcName = s => SOURCES[s] || s;

  const CSS = `.tl-in{box-sizing:border-box;font:13px/1.5 inherit;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:var(--panel2);color:var(--text)}
.tl-card{border:1px solid var(--line);border-radius:12px;padding:14px;margin:12px 0;background:var(--panel)}
.tl-card h3{margin:0 0 6px;font-size:15px}
.tl-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0}
.tl-tab{width:100%;border-collapse:collapse;font-size:13px}
.tl-tab th{text-align:left;font-weight:600;color:var(--mute);border-bottom:1px solid var(--line);padding:6px 8px;white-space:nowrap}
.tl-tab td{border-bottom:1px solid var(--line);padding:6px 8px;vertical-align:middle}
.tl-tab td.n{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
.tl-bar{height:6px;border-radius:3px;background:var(--panel2);overflow:hidden;min-width:120px}
.tl-bar i{display:block;height:100%;background:var(--accent,#3b82f6)}
.tl-err{border:1px solid var(--bad,#e5484d);background:rgba(229,72,77,.10);border-radius:10px;padding:10px 12px;margin:10px 0}
.tl-mute{color:var(--mute)}`;
  const inject = () => { if (!document.getElementById('torrents-css')) { const s = document.createElement('style'); s.id = 'torrents-css'; s.textContent = CSS; document.head.appendChild(s); } };

  function render(el) {
    inject();
    el.innerHTML = '<div class="scroll pad" style="flex:1"><div style="max-width:1000px">' +
      '<h2 style="margin:0 0 4px">🧲 Torrents</h2>' +
      '<div class="small tl-mute" style="max-width:80ch;line-height:1.55">Searches a short, fixed list of torrent sites at once and downloads right here, using <b>torlink</b> (github.com/baairon/torlink). Games come from FitGirl only; movies from YTS, The Pirate Bay and BitTorrented; TV from EZTV; anime from Nyaa and SubsPlease. Only download what you have the right to.</div>' +

      '<div class="tl-card"><h3>Search</h3><div class="tl-row">' +
      '<input class="tl-in" id="tl-q" placeholder="what are you looking for?" style="flex:1;min-width:240px" spellcheck="false">' +
      '<select class="tl-in" id="tl-c"><option value="all">Everything</option><option value="movies">Movies</option><option value="tv">TV</option><option value="anime">Anime</option><option value="games">Games</option></select>' +
      '<button class="pri" id="tl-go">Search</button></div><div id="tl-res"></div></div>' +

      '<div class="tl-card"><h3>Add a magnet link</h3><div class="tl-row"><input class="tl-in" id="tl-mag" placeholder="magnet:?xt=urn:btih:… or a 40-character info hash" style="flex:1;min-width:240px" spellcheck="false"><button class="ib" id="tl-add">Download</button></div><div id="tl-addout"></div></div>' +

      '<div class="tl-card"><h3>Downloads</h3><div id="tl-dl" class="small tl-mute">Nothing is downloading.</div></div>' +

      '<div class="tl-card"><h3>Finished files</h3><div class="tl-row"><span class="small tl-mute">Folder:</span><input class="tl-in" id="tl-dir" style="flex:1;min-width:240px" spellcheck="false"><button class="ib" id="tl-dirset">Use this folder</button><button class="ib" id="tl-ref">Refresh</button></div><div id="tl-files"></div></div>' +
      '</div></div>';
    const $ = s => el.querySelector(s);
    let results = [];

    const search = async () => {
      const q = $('#tl-q').value.trim(); if (!q) return;
      $('#tl-res').innerHTML = '<div class="small tl-mute">Asking every source…</div>'; $('#tl-go').disabled = true;
      const r = await get('/api/torlink/search?q=' + encodeURIComponent(q) + '&c=' + $('#tl-c').value);
      $('#tl-go').disabled = false;
      if (r.error) { $('#tl-res').innerHTML = '<div class="tl-err">' + esc(r.error) + '</div>'; return; }
      results = r.results || [];
      const down = Object.entries(r.sources || {}).filter(([, v]) => !v.ok).map(([k, v]) => srcName(k) + ' (' + (v.code || v.error || 'no answer') + ')');
      $('#tl-res').innerHTML = '<div class="small tl-mute" style="margin:4px 0 8px">' + results.length + ' results' + (down.length ? ' · did not answer: ' + esc(down.join(', ')) : '') + '</div>' +
        (results.length ? '<table class="tl-tab"><tr><th>Name</th><th>Size</th><th>Seeders</th><th>Leechers</th><th>Source</th><th></th></tr>' +
          results.map((x, i) => '<tr><td>' + esc(x.name) + '</td><td class="n">' + bytes(x.size) + '</td><td class="n">' + (Number(x.seeders) || 0) + '</td><td class="n">' + (Number(x.leechers) || 0) + '</td><td>' + esc(srcName(x.source)) + '</td><td><button class="ib" data-dl="' + i + '">Download</button></td></tr>').join('') + '</table>' : '');
    };
    $('#tl-go').onclick = search;
    $('#tl-q').onkeydown = e => { if (e.key === 'Enter') search(); };
    $('#tl-res').onclick = async e => {
      const b = e.target.closest('[data-dl]'); if (!b) return;
      const x = results[+b.dataset.dl]; if (!x) return;
      b.disabled = true; b.textContent = 'Starting…';
      const r = await post('/api/torlink/add', x.magnet ? { magnet: x.magnet } : { link: x.link });
      b.textContent = r.error ? 'Failed' : 'Added ✓';
      if (r.error) A.toast(r.error, 4000); else poll();
    };
    $('#tl-add').onclick = async () => {
      const m = $('#tl-mag').value.trim(); if (!m) return;
      const r = await post('/api/torlink/add', { magnet: m });
      $('#tl-addout').innerHTML = r.error ? '<div class="tl-err">' + esc(r.error) + '</div>' : '<div class="small tl-mute">Added. It shows under Downloads.</div>';
      if (!r.error) { $('#tl-mag').value = ''; poll(); }
    };

    const STATUS = { downloading: 'Downloading', queued: 'Waiting', paused: 'Paused', seeding: 'Sharing', stopped: 'Stopped', done: 'Done', error: 'Error' };
    const drawDl = d => {
      const list = (d.downloads || []), seeds = (d.seeds || []);
      if (!list.length && !seeds.length) { $('#tl-dl').innerHTML = d.running ? 'Nothing is downloading.' : 'Nothing is downloading. torlink starts when you add something.'; return; }
      $('#tl-dl').innerHTML = '<table class="tl-tab"><tr><th>Name</th><th>Status</th><th>Progress</th><th>Speed</th><th>Peers</th><th></th></tr>' +
        list.map(x => { const p = Math.max(0, Math.min(1, (Number(x.progress) || 0) / 100));   /* torlink reports a percent, 0 to 100 */ return '<tr><td>' + esc(x.name || x.id) + '</td><td>' + esc(STATUS[x.status] || x.status) + (x.trackerError ? '<div class="small tl-mute">' + esc(x.trackerError) + '</div>' : '') + '</td><td><div class="tl-bar"><i style="width:' + (p * 100).toFixed(1) + '%"></i></div><span class="small tl-mute">' + (p * 100).toFixed(1) + '%</span></td><td class="n">' + bytes(x.speed) + '/s</td><td class="n">' + (Number(x.peers) || 0) + '</td><td style="white-space:nowrap">' +
          (x.status === 'paused' ? '<button class="ib" data-a="resume" data-id="' + esc(x.id) + '">Resume</button>' : '<button class="ib" data-a="pause" data-id="' + esc(x.id) + '">Pause</button>') +
          ' <button class="ib" data-a="remove" data-id="' + esc(x.id) + '" title="Forget it, keep the files">Remove</button> <button class="ib dang" data-a="delete" data-id="' + esc(x.id) + '" title="Forget it and delete its files">Delete</button></td></tr>'; }).join('') +
        seeds.map(x => '<tr><td>' + esc(x.name || x.id) + '</td><td>' + esc(STATUS[x.status] || x.status) + '</td><td class="small tl-mute">finished</td><td class="n">' + bytes(x.uploaded) + ' sent</td><td class="n">' + (Number(x.peers) || 0) + '</td><td style="white-space:nowrap">' +
          (x.status === 'seeding' ? '<button class="ib" data-a="stop-seed" data-id="' + esc(x.id) + '">Stop sharing</button>' : '<button class="ib" data-a="start-seed" data-id="' + esc(x.id) + '">Share</button>') +
          ' <button class="ib" data-a="remove" data-id="' + esc(x.id) + '" title="Forget it, keep the files">Remove</button> <button class="ib dang" data-a="delete" data-id="' + esc(x.id) + '" title="Forget it and delete its files">Delete</button></td></tr>').join('') + '</table>';
    };
    $('#tl-dl').onclick = async e => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      if (b.dataset.a === 'delete' && !(await A.confirm('Delete this download and its files from the disk?'))) return;
      const r = await post('/api/torlink/control', { id: b.dataset.id, action: b.dataset.a });
      if (r.error) A.toast(r.error, 4000);
      poll(); if (b.dataset.a === 'delete') files();
    };

    const files = async () => {
      const r = await get('/api/torlink/files');
      if (document.activeElement !== $('#tl-dir')) $('#tl-dir').value = r.folder || '';
      $('#tl-files').innerHTML = (r.files || []).length ? '<table class="tl-tab">' + r.files.map(f => '<tr><td>' + (f.dir ? '📁 ' : '📄 ') + esc(f.name) + '</td><td class="n">' + bytes(f.size) + '</td></tr>').join('') + '</table>' : '<div class="small tl-mute">No files yet.</div>';
    };
    $('#tl-ref').onclick = files;
    $('#tl-dirset').onclick = async () => { const r = await post('/api/torlink/folder', { folder: $('#tl-dir').value }); if (r.error) A.toast(r.error, 4000); else { A.toast('New downloads go to ' + r.folder, 3000); files(); } };

    /* poll only while this page is the one on screen */
    let timer = 0, lastDone = -1;
    const live = () => el.isConnected && !!el.closest('.panel.on');
    async function poll() {
      clearTimeout(timer);
      if (!el.isConnected) return;
      if (live()) {
        const d = await get('/api/torlink/downloads');
        if (!d.error) { drawDl(d); const done = (d.seeds || []).length; if (done !== lastDone) { lastDone = done; files(); } }
      }
      timer = setTimeout(poll, 2000);
    }
    el._cleanup = () => clearTimeout(timer);
    files(); poll();
    setTimeout(() => $('#tl-q').focus(), 50);
  }

  window.A = window.A || {};
  A.torrents = { render };
})();
