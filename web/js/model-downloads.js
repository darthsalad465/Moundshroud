// Tools > ⬇ Model downloads: OpenFace without the command line (server side: lib/openface.js). Search the verified
// catalog, choose a model, see each size it comes in with how it fits this PC, and press Download. The model lands in
// the Hugging Face cache, where Moundshroud Server picks it up for Chat and the Agent. Downloads use HTTPS unless P2P is
// ticked, and nothing is shared afterwards. The Download card polls every 1.5 seconds while this page is on screen.
(() => {
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const get = async p => { try { return await (await fetch(p, { cache: 'no-store' })).json(); } catch (e) { return { error: e.message }; } };
  const post = async (p, b) => { try { return await (await fetch(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b || {}) })).json(); } catch (e) { return { error: e.message }; } };
  const bytes = n => { n = Number(n) || 0; const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0; while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; } return (i ? n.toFixed(n < 10 ? 1 : 0) : n) + ' ' + u[i]; };
  /* how a size fits: the model has to sit in RAM plus graphics memory, or it is read from the SSD and runs slowly */
  const fit = (size, mem) => !mem ? '' : size <= mem.total * 0.55 ? ['ok', 'Fits comfortably'] : size <= mem.total * 0.9 ? ['tight', 'Tight: close other apps'] : ['big', 'Bigger than this PC\'s memory: runs from the SSD, slowly'];

  const CSS = `.md-in{box-sizing:border-box;font:13px/1.5 inherit;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:var(--panel2);color:var(--text)}
.md-card{border:1px solid var(--line);border-radius:12px;padding:14px;margin:12px 0;background:var(--panel)}
.md-card h3{margin:0 0 6px;font-size:15px}
.md-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0}
.md-tab{width:100%;border-collapse:collapse;font-size:13px}
.md-tab th{text-align:left;font-weight:600;color:var(--mute);border-bottom:1px solid var(--line);padding:6px 8px;white-space:nowrap}
.md-tab td{border-bottom:1px solid var(--line);padding:6px 8px;vertical-align:middle}
.md-tab td.n{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
.md-bar{height:8px;border-radius:4px;background:var(--panel2);overflow:hidden;margin:8px 0}
.md-bar i{display:block;height:100%;background:var(--accent,#3b82f6);transition:width .4s}
.md-bar.busy i{width:35%!important;animation:md-slide 1.2s linear infinite}
@keyframes md-slide{from{margin-left:-35%}to{margin-left:100%}}
.md-err{border:1px solid var(--bad,#e5484d);background:rgba(229,72,77,.10);border-radius:10px;padding:10px 12px;margin:10px 0}
.md-mute{color:var(--mute)}
.md-fit{font-size:12px;padding:2px 8px;border-radius:10px;white-space:nowrap}
.md-fit.ok{background:rgba(48,164,108,.15)}.md-fit.tight{background:rgba(245,166,35,.18)}.md-fit.big{background:rgba(229,72,77,.15)}
.md-log{max-height:160px;overflow:auto;font:12px/1.45 ui-monospace,Consolas,monospace;white-space:pre-wrap;background:var(--panel2);border-radius:8px;padding:8px;margin-top:8px}`;
  const inject = () => { if (!document.getElementById('modeldl-css')) { const s = document.createElement('style'); s.id = 'modeldl-css'; s.textContent = CSS; document.head.appendChild(s); } };

  function render(el) {
    inject();
    el.innerHTML = '<div class="scroll pad" style="flex:1"><div style="max-width:1000px">' +
      '<h2 style="margin:0 0 4px">⬇ Model downloads</h2>' +
      '<div class="small md-mute" style="max-width:80ch;line-height:1.55">Find an AI model, pick a size and press Download. It uses <b>OpenFace</b>, which checks every file against its verified fingerprint. ' +
      'Models go to the Hugging Face folder, where Moundshroud Server finds them for Chat and the Agent. Downloads use plain HTTPS unless you tick P2P, and nothing is shared from your PC afterwards.</div>' +
      '<div id="md-state"></div>' +
      '<div class="md-card"><h3>1. Find a model</h3><div class="md-row">' +
      '<input class="md-in" id="md-q" placeholder="qwen, gemma, llama, mistral…" style="flex:1;min-width:240px" spellcheck="false">' +
      '<button class="pri" id="md-go">Search</button></div><div id="md-res"></div></div>' +
      '<div class="md-card" id="md-pickcard" style="display:none"><h3>2. Choose a size</h3><div id="md-pick"></div>' +
      '<label class="md-row small" style="gap:6px"><input type="checkbox" id="md-p2p"> Use P2P (can be faster for popular models; other users see your IP address while it downloads)</label></div>' +
      '<div class="md-card"><h3>3. Download</h3><div id="md-job" class="small md-mute">Nothing is downloading.</div></div>' +
      '<div class="md-card"><h3>Sharing</h3><div class="small md-mute" style="margin-bottom:8px">Downloads here never share. If OpenFace was set to share from the command line, this stops it; your files stay.</div>' +
      '<button class="ib" id="md-seedoff">Stop all sharing</button> <span id="md-seedout" class="small md-mute"></span></div>' +
      '</div></div>';
    const $ = s => el.querySelector(s);
    let results = [], picked = null, mem = null;

    const state = async () => {
      const s = await get('/api/openface/status');
      mem = s.memory || null;
      $('#md-state').innerHTML = s.error ? '<div class="md-err">' + esc(s.error) + '</div>' : s.installed
        ? '<div class="small md-mute" style="margin:6px 0">OpenFace: ' + esc(s.path) + ' · models go to ' + esc(s.hfCache) + (mem ? ' · this PC: ' + bytes(mem.ram) + ' RAM' + (mem.gpu ? ' + ' + bytes(mem.gpu) + ' graphics' : '') : '') + '</div>'
        : '<div class="md-err">OpenFace is not installed. Put openface.exe in an <b>OpenFace</b> folder on your Desktop or in engines\\openface, then open this page again.</div>';
      drawJob(s.job || { state: 'idle' });
    };

    const search = async () => {
      const q = $('#md-q').value.trim(); if (!q) return;
      $('#md-res').innerHTML = '<div class="small md-mute">Searching the verified catalog…</div>'; $('#md-go').disabled = true;
      const r = await post('/api/openface/search', { q });
      $('#md-go').disabled = false;
      if (r.error) { $('#md-res').innerHTML = '<div class="md-err">' + esc(r.error) + '</div>'; return; }
      results = (r.items || []).filter(x => x.type !== 'dataset');
      $('#md-res').innerHTML = '<div class="small md-mute" style="margin:4px 0 8px">' + results.length + ' models' + (r.total > results.length ? ' (of ' + r.total + ' matches)' : '') + '</div>' +
        (results.length ? '<table class="md-tab"><tr><th>Model</th><th>All sizes together</th><th>Sharers</th><th></th></tr>' +
          results.map((x, i) => '<tr><td>' + esc(x.repo) + (x.official ? ' <span class="md-fit ok" title="Published by the model\'s own maker">official</span>' : '') +
            (x.pickle || x.python ? ' <span class="md-fit big" title="' + (x.pickle ? 'Has pickle files, which can run code when loaded. ' : '') + (x.python ? 'Has Python code.' : '') + '">code inside</span>' : '') +
            '</td><td class="n">' + bytes(x.size) + '</td><td class="n">' + (Number(x.seeders) || 0) + '</td><td><button class="ib" data-pick="' + i + '">Choose</button></td></tr>').join('') + '</table>'
          : '<div class="small md-mute">Nothing matched. Try a shorter word, like the model family.</div>');
    };
    $('#md-go').onclick = search;
    $('#md-q').onkeydown = e => { if (e.key === 'Enter') search(); };
    $('#md-res').onclick = async e => {
      const b = e.target.closest('[data-pick]'); if (!b) return;
      const x = results[+b.dataset.pick]; if (!x) return;
      $('#md-pickcard').style.display = ''; $('#md-pick').innerHTML = '<div class="small md-mute">Reading the sizes of ' + esc(x.repo) + '…</div>';
      const r = await post('/api/openface/files', { repo: x.repo });
      if (r.error) { picked = null; $('#md-pick').innerHTML = '<div class="md-err">' + esc(r.error) + '</div>'; return; }
      picked = r;
      const rows = (r.quants || []).map((q, i) => { const f = fit(q.size, mem); return '<tr><td><b>' + esc(q.quant) + '</b>' + (q.files.length > 1 ? ' <span class="small md-mute">(' + q.files.length + ' parts)</span>' : '') + '</td><td class="n">' + bytes(q.size) + '</td><td>' + (f ? '<span class="md-fit ' + f[0] + '">' + esc(f[1]) + '</span>' : '') + '</td><td><button class="pri" data-q="' + i + '">Download</button></td></tr>'; }).join('');
      $('#md-pick').innerHTML = '<div class="small md-mute" style="margin-bottom:6px">' + esc(r.repo) + ' · ' + r.files + ' files · ' + bytes(r.total) + ' in all. Smaller sizes run faster and use less memory; larger ones answer better.</div>' +
        (rows ? '<table class="md-tab"><tr><th>Size</th><th>File size</th><th>On this PC</th><th></th></tr>' + rows + '</table>'
          : '<div class="md-row"><span class="small md-mute">This model is not split into sizes.</span><button class="pri" data-q="all">Download the whole model (' + bytes(r.total) + ')</button></div>');
    };
    $('#md-pick').onclick = async e => {
      const b = e.target.closest('[data-q]'); if (!b || !picked) return;
      const q = b.dataset.q === 'all' ? null : picked.quants[+b.dataset.q];
      const size = q ? q.size : picked.total, f = fit(size, mem);
      if (f && f[0] === 'big' && !(await A.confirm('This size (' + bytes(size) + ') is bigger than this PC\'s memory. It will download, but it will run slowly from the SSD.\n\nDownload it anyway?'))) return;
      b.disabled = true;
      const r = await post('/api/openface/pull', { repo: picked.repo, quant: q ? q.quant : '', files: q ? q.files : [], p2p: $('#md-p2p').checked });
      b.disabled = false;
      if (!r.ok) { A.toast(r.error || 'The download did not start.', 5000); return; }
      drawJob(r.job); poll();
    };

    const STATE = { running: 'Downloading', done: 'Finished', error: 'Stopped with a problem', cancelled: 'Cancelled', idle: '' };
    function drawJob(j) {
      if (!j || j.state === 'idle') { $('#md-job').innerHTML = 'Nothing is downloading.'; return; }
      const pct = j.pct == null ? null : Math.max(0, Math.min(100, j.pct));
      $('#md-job').innerHTML = '<div><b>' + esc(j.repo) + '</b>' + (j.quant ? ' · ' + esc(j.quant) : '') + (j.p2p ? ' · P2P' : '') + ' — ' + esc(STATE[j.state] || j.state) + (pct != null && j.state === 'running' ? ' ' + pct.toFixed(0) + '%' : '') + '</div>' +
        (j.state === 'running' ? '<div class="md-bar' + (pct == null ? ' busy' : '') + '"><i style="width:' + (pct || 0) + '%"></i></div><button class="ib" id="md-cancel">Cancel</button>' : '') +
        (j.state === 'done' ? '<div style="margin-top:6px">Done. Open Chat or the Agent and pick it from the model list (it shows as “· Moundshroud Server”).</div>' : '') +
        (j.state === 'error' ? '<div class="md-err">' + esc(j.error || 'OpenFace stopped.') + '</div>' : '') +
        (j.lines && j.lines.length ? '<details' + (j.state === 'error' ? ' open' : '') + '><summary class="small md-mute">What OpenFace said</summary><div class="md-log">' + esc(j.lines.join('\n')) + '</div></details>' : '');
      const c = $('#md-cancel'); if (c) c.onclick = async () => { if (!(await A.confirm('Cancel this download?'))) return; const r = await post('/api/openface/cancel'); drawJob(r.job); };
    }

    $('#md-seedoff').onclick = async () => { const r = await post('/api/openface/seed-off'); $('#md-seedout').textContent = r.error || r.text || 'Sharing is off.'; };

    /* poll only while this page is on screen and a download runs */
    let timer = 0;
    const live = () => el.isConnected && !!el.closest('.panel.on');
    async function poll() {
      clearTimeout(timer); if (!el.isConnected) return;
      if (live()) { const j = await get('/api/openface/job'); drawJob(j); if (j.state !== 'running') return; }
      timer = setTimeout(poll, 1500);
    }
    state().then(() => poll());
  }

  window.A = window.A || {};
  A.modelDownloads = { render };
})();
