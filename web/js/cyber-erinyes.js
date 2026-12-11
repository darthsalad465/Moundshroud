// Cyber > 🐍 Malware hunter: erinyes (github.com/CarterPerez-dev/erinyes) reads source code against signatures for
// malware that hides in open-source projects (server side: lib/erinyes.js).
// 1. Scan a folder or file on this PC: no network calls at all.
// 2. Sweep a GitHub repository or owner: reads its files through the GitHub API with the gh login on this PC.
// Each flagged file shows its verdict, confidence, score against the signature's threshold, and the indicators that hit.
(() => {
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = n => Number(n) || 0;
  const post = async (p, b) => { try { return await (await fetch(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b || {}) })).json(); } catch (e) { return { error: e.message }; } };

  const CSS = `.ey-in{box-sizing:border-box;font:13px/1.5 Consolas,"Cascadia Mono",monospace;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:var(--panel2);color:var(--text)}
.ey-card{border:1px solid var(--line);border-radius:12px;padding:14px;margin:12px 0;background:var(--panel)}
.ey-card h3{margin:0 0 4px;font-size:15px}
.ey-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0}
.ey-chip{display:inline-block;border:1px solid var(--line);border-radius:999px;padding:2px 10px;margin:2px 4px 2px 0;font-size:12px}
.ey-file{border-top:1px solid var(--line);padding:8px 0;font-size:13px}
.ey-v{display:inline-block;border-radius:6px;padding:1px 8px;font-size:12px;font-weight:600;margin-right:6px}
.ey-v.malicious{background:rgba(229,72,77,.18);color:var(--bad,#e5484d)}
.ey-v.suspicious{background:rgba(245,158,11,.18);color:#d97706}
.ey-v.low_signal,.ey-v.low{background:var(--panel2);color:var(--mute)}
.ey-err{border:1px solid var(--bad,#e5484d);background:rgba(229,72,77,.10);border-radius:10px;padding:10px 12px;margin:10px 0}
.ey-good{border:1px solid var(--ok,#30a46c);background:rgba(48,164,108,.10);border-radius:10px;padding:10px 12px;margin:10px 0}
.ey-mono{font-family:Consolas,"Cascadia Mono",monospace;word-break:break-all}.ey-mute{color:var(--mute)}`;
  const inject = () => { if (!document.getElementById('erinyes-css')) { const s = document.createElement('style'); s.id = 'erinyes-css'; s.textContent = CSS; document.head.appendChild(s); } };

  const LABEL = { malicious: 'Malicious', suspicious: 'Suspicious', low_signal: 'Weak signal' };
  function report(r) {
    if (r.error) return '<div class="ey-err">' + esc(r.error) + '</div>';
    const s = r.summary || {};
    const chips = [['scanned', 'files read'], ['flagged', 'malicious'], ['suspicious', 'suspicious'], ['low_signal', 'weak signals'], ['clean', 'clean'], ['skipped', 'skipped'], ['errors', 'unreadable']]
      .filter(([k]) => s[k] !== undefined).map(([k, t]) => '<span class="ey-chip"><b>' + num(s[k]) + '</b> ' + t + '</span>').join('');
    const head = '<div class="ey-row">' + chips + '<span class="small ey-mute">' + num(r.signatures) + ' signatures · ' + (num(s.duration_ms) / 1000).toFixed(1) + ' s</span></div>';
    if (!r.results.length) return head + '<div class="ey-good">✅ Nothing matched a signature.</div>';
    const strong = r.results.filter(x => x.verdict !== 'low_signal').length;
    const lead = strong ? '' : '<div class="ey-good">✅ Nothing reached a malware verdict. The weak signals below are single indicators, worth a look but usually harmless.</div>';
    return head + lead + r.results.map(x => '<div class="ey-file"><span class="ey-v ' + esc(x.verdict) + '">' + esc(LABEL[x.verdict] || x.verdict) + '</span>' +
      '<span class="small ey-mute">' + esc(x.confidence) + ' confidence · score ' + num(x.score) + ' of ' + num(x.threshold) + (x.family ? ' · ' + esc(x.family) : '') + (x.signature ? ' · ' + esc(x.signature) : '') + '</span>' +
      '<div class="ey-mono" style="margin:4px 0">' + esc(x.repo ? x.repo + ' › ' : '') + esc(x.file) + '</div>' +
      (x.hits.length ? '<div class="small ey-mute">' + x.hits.map(h => esc(h.indicator.replace(/_/g, ' ')) + ' ×' + num(h.count) + ' (+' + num(h.weight) + ')').join(' · ') + '</div>' : '') + '</div>').join('');
  }

  function hunter(el) {
    inject();
    el.innerHTML = '<div class="lab"><div class="lab-wrap" style="max-width:920px">' +
      '<h2>🐍 Malware hunter</h2>' +
      '<div class="sub">Looks for malware hidden inside source code: trojanized Python and JavaScript, npm install hooks, VS Code tasks that run on open, MSBuild build events, download-and-run droppers, and invisible characters. It uses <b>erinyes</b> (github.com/CarterPerez-dev/erinyes) and its catalog of signatures. Use it on a project before you build or run it.</div>' +
      '<div class="ey-card"><h3>1 · Scan a folder on this PC</h3><div class="small ey-mute">Reads every source file under the folder. Nothing leaves the PC. Installed packages (node_modules, virtual environments) are skipped.</div>' +
      '<div class="ey-row"><input class="ey-in" id="ey-path" placeholder="C:\\Users\\you\\Downloads\\some-project" spellcheck="false" style="flex:1;min-width:260px"><button class="pri" id="ey-scan">Scan</button></div><div id="ey-scanout"></div></div>' +
      '<div class="ey-card"><h3>2 · Sweep a GitHub repository</h3><div class="small ey-mute">Reads a repository\'s files through the GitHub API before you download it. Give <span class="ey-mono">owner/repo</span>, or an owner to sweep up to 25 of their repositories. Uses the GitHub login of the gh tool on this PC.</div>' +
      '<div class="ey-row"><input class="ey-in" id="ey-repo" placeholder="owner/repo" spellcheck="false" style="flex:1;min-width:260px"><button class="pri" id="ey-sweep">Sweep</button></div><div id="ey-sweepout"></div></div>' +
      '</div></div>';
    const $ = s => el.querySelector(s);
    const go = async (btn, out, route, body, wait) => {
      $(btn).disabled = true; $(out).innerHTML = '<div class="small ey-mute">' + wait + '</div>';
      const r = await post(route, body);
      $(btn).disabled = false; $(out).innerHTML = report(r);
    };
    $('#ey-scan').onclick = () => go('#ey-scan', '#ey-scanout', '/api/erinyes/scan', { path: $('#ey-path').value }, 'Reading the files…');
    $('#ey-sweep').onclick = () => go('#ey-sweep', '#ey-sweepout', '/api/erinyes/sweep', { repo: $('#ey-repo').value }, 'Reading the repository from GitHub…');
    $('#ey-path').onkeydown = e => { if (e.key === 'Enter') $('#ey-scan').click(); };
    $('#ey-repo').onkeydown = e => { if (e.key === 'Enter') $('#ey-sweep').click(); };
  }

  /* the tests can check the report without the page */
  if (typeof A !== 'undefined') A.cyberLabs = Object.assign(A.cyberLabs || {}, { hunter, hunterReport: report });
})();
