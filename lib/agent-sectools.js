// The security tools the agent may use in Moundshroud Code, each behind its own switch in Agent settings › Tools
// (lib/agent-tools.js keeps the switches; they all start off). They drive the same engines the Cyber pages use:
//   sec_ghidra             Ghidra, headless: a program file in, readable C out (lib/ghidra.js)
//   sec_malware_scan       erinyes: a folder or file on this PC checked against malware signatures (lib/erinyes.js)
//   sec_arsenal            arsenal-ng: commands looked up in 254 tools' cheat sheets; nothing is run (lib/arsenal.js)
//   sec_pentest_reference  Pentest Copilot's capability reference; nothing is run (lib/pentest-copilot.js)
//   sec_ligolo             ligolo-ng's tunnel proxy: status, start, stop (lib/ligolo.js)
// Safety is decided here and in the harness, never by the model: a path goes through the harness's own reach check,
// a GitHub sweep needs the session's internet switch, and starting ligolo always waits for the person's yes, whatever
// the autonomy setting, and is refused when nobody is there to answer.
const fs = require('fs'), path = require('path');

const DEFS = [
  { type: 'function', function: { name: 'sec_ghidra', description: 'Decompile a program file (.exe, .dll, .so, .elf, firmware) with Ghidra and read it as C. Give the path. The first call lists the functions with the start of their code; call again with function set to read one function in full. Takes a minute or more.', parameters: { type: 'object', properties: { path: { type: 'string', description: 'The program file, relative to the working folder or a full path.' }, function: { type: 'string', description: 'Show only this function, by name, in full.' }, max_functions: { type: 'number', description: 'How many functions Ghidra decompiles (default 200, at most 2000).' } }, required: ['path'] } } },
  { type: 'function', function: { name: 'sec_malware_scan', description: 'Check a folder or file on this PC for malware with erinyes: trojanized Python and JavaScript, npm install hooks, VS Code auto-run tasks, build-event droppers, hidden Unicode. Or give github_repo (owner/repo) to check a GitHub repository, which needs internet access to be on. Reads only.', parameters: { type: 'object', properties: { path: { type: 'string', description: 'The folder or file to scan.' }, github_repo: { type: 'string', description: 'A GitHub repository instead, like owner/repo.' } } } } },
  { type: 'function', function: { name: 'sec_arsenal', description: 'Look up commands in the arsenal-ng cheat sheets (254 security tools, 3016 commands). Give query to search, or tool to list one tool\'s commands. It only shows commands; it runs nothing.', parameters: { type: 'object', properties: { query: { type: 'string', description: 'Words to search for, like "smb enumeration".' }, tool: { type: 'string', description: 'One tool\'s exact name, like nmap.' } } } } },
  { type: 'function', function: { name: 'sec_pentest_reference', description: 'Search the Pentest Copilot reference: 112 capabilities in 9 areas, with what each one is for. It runs nothing.', parameters: { type: 'object', properties: { query: { type: 'string', description: 'Words to search for, like "privilege escalation".' } }, required: ['query'] } } },
  { type: 'function', function: { name: 'sec_ligolo', description: 'The ligolo-ng tunnel proxy on this PC. action status says whether it runs; start starts it (the person is always asked first); stop stops it.', parameters: { type: 'object', properties: { action: { type: 'string', enum: ['status', 'start', 'stop'], description: 'status, start or stop.' }, port: { type: 'number', description: 'The port for start (default 11601).' } }, required: ['action'] } } },
];
const NAMES = DEFS.map(d => d.function.name);

const cut = (s, n) => { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n - 30) + '\n... (the rest is not shown)' : s; };
const OFF = n => ({ ok: false, error: 'The ' + n + ' tool is not available here.' });

function create(deps) {
  const d = Object.assign({
    readFile: p => fs.readFileSync(p), statSize: p => fs.statSync(p).size, isDir: p => { try { return fs.statSync(p).isDirectory(); } catch (e) { return false; } },
    sleep: ms => new Promise(r => setTimeout(r, ms)), pollMs: 1500, ghidraTimeoutMs: 20 * 60000,
  }, deps || {});

  /* ---- Ghidra: the engine runs one job at a time, so the agent starts it, then waits for that same job ---- */
  async function ghidraRun(a, ctx) {
    const g = d.ghidra; if (!g) return OFF('Ghidra');
    const w = ctx.place(a.path); if (!w.ok) return w;
    if (d.isDir(w.full)) return { ok: false, error: w.full + ' is a folder. Give one program file.' };
    let size; try { size = d.statSize(w.full); } catch (e) { return { ok: false, error: 'There is no file at ' + w.full + '.' }; }
    if (g.MAX_BYTES && size > g.MAX_BYTES) return { ok: false, error: 'That file is over ' + Math.round(g.MAX_BYTES / 1048576) + ' MB, which would take Ghidra too long.' };
    const st = g.status(); if (!st.installed) return { ok: false, error: 'Ghidra is not installed. The person can install it in Cyber › Reverse engineering.' };
    const max = Math.max(1, Math.min(2000, Math.round(+a.max_functions) || 200));
    const r = g.start(d.readFile(w.full), path.basename(w.full), { max });
    if (!r || r.error) return { ok: false, error: (r && r.error) || 'Ghidra did not start.' };
    if (ctx.note) ctx.note('Ghidra is decompiling ' + path.basename(w.full) + ' (this takes a minute or more)');
    const until = Date.now() + d.ghidraTimeoutMs;
    let v = g.view();
    while (v && v.id === r.id && v.state === 'running') {
      if (ctx.dead && ctx.dead()) { g.cancel(); return { ok: false, error: 'Stopped: the Ghidra run was cancelled.' }; }
      if (Date.now() > until) { g.cancel(); return { ok: false, error: 'Ghidra was still working after ' + Math.round(d.ghidraTimeoutMs / 60000) + ' minutes, so it was stopped.' }; }
      await d.sleep(d.pollMs); v = g.view();
    }
    if (!v || v.id !== r.id) return { ok: false, error: 'Another decompile replaced this one before it finished.' };
    if (v.state !== 'done' || !v.result) return { ok: false, error: v.error || ('Ghidra ended: ' + (v.state || 'unknown')) };
    return { ok: true, text: ghidraText(v.result, a.function) };
  }
  function ghidraText(res, only) {
    const fns = Array.isArray(res.functions) ? res.functions : [];
    const head = 'Program: ' + (res.program || '?') + (res.language ? ' · ' + res.language : '') + (res.compiler ? ' · ' + res.compiler : '') +
      '\nFunctions: ' + (res.total != null ? res.total : fns.length) + ' found, ' + fns.length + ' decompiled.';
    if (only) {
      const want = String(only).trim().toLowerCase();
      const f = fns.find(x => String(x.name || '').toLowerCase() === want) || fns.find(x => String(x.name || '').toLowerCase().includes(want));
      if (!f) return head + '\nNo function called "' + only + '". Some names: ' + fns.slice(0, 30).map(x => x.name).join(', ');
      return head + '\n\n// ' + f.name + ' at ' + (f.entry || '?') + '\n' + cut(f.c || ('(not decompiled: ' + (f.error || 'no result') + ')'), 14000);
    }
    let out = head + '\n\nFunctions (name, address, size):\n' + fns.slice(0, 150).map(f => '- ' + f.name + ' @ ' + (f.entry || '?') + ' (' + (f.size || 0) + ' bytes)').join('\n');
    if (fns.length > 150) out += '\n... and ' + (fns.length - 150) + ' more';
    let budget = 8000; const parts = [];
    for (const f of fns.slice().sort((a, b) => (b.size || 0) - (a.size || 0))) {
      if (!f.c || budget <= 0) continue;
      const s = '// ' + f.name + '\n' + cut(f.c, 1500); parts.push(s); budget -= s.length;
    }
    if (parts.length) out += '\n\nThe largest functions, shortened (ask for one by name to read it whole):\n\n' + parts.join('\n\n');
    return out;
  }

  /* ---- erinyes ---- */
  async function malwareScan(a, ctx) {
    const e = d.erinyes; if (!e) return OFF('malware scan');
    const repo = String(a.github_repo || '').trim();
    let r;
    if (repo) {
      if (!ctx.web) return { ok: false, error: 'Internet access is off, so GitHub was not checked. The person can allow it with /net on.' };
      r = await e.sweep(repo);
    } else {
      const w = ctx.place(a.path || '.'); if (!w.ok) return w;
      r = await e.scan(w.full);
    }
    if (!r || r.error) return { ok: false, error: (r && r.error) || 'erinyes gave no report.' };
    const s = r.summary || {}, list = Array.isArray(r.results) ? r.results : [];
    const counts = Object.keys(s).filter(k => typeof s[k] === 'number').map(k => k + ' ' + s[k]).join(', ');
    let out = 'erinyes ' + (r.version || '') + ' ' + (r.mode || 'scan') + ' of ' + (r.target || repo || '') + '\n' + (counts ? 'Summary: ' + counts + '\n' : '') + (r.signatures ? r.signatures + ' signatures loaded.\n' : '');
    if (!list.length) return { ok: true, text: out + 'Nothing suspicious was found.' };
    out += '\nFindings, worst first:\n' + list.slice(0, 25).map(x => '- ' + String(x.verdict || 'flagged').toUpperCase() + ' ' + (x.repo ? x.repo + ': ' : '') + x.file + (x.family ? ' (' + x.family + ')' : '') + (x.confidence ? ', confidence ' + x.confidence : '') +
      (x.hits && x.hits.length ? '\n    indicators: ' + x.hits.slice(0, 6).map(h => h.indicator + ' x' + h.count).join(', ') : '')).join('\n');
    if (list.length > 25) out += '\n... and ' + (list.length - 25) + ' more';
    return { ok: true, text: out };
  }

  /* ---- reference libraries: nothing runs ---- */
  function arsenalLook(a) {
    const ar = d.arsenal; if (!ar) return OFF('arsenal');
    const st = ar.status(); if (!st.ready) return { ok: false, error: 'arsenal-ng is not installed in engines\\arsenal-ng.' };
    if (a.tool) {
      const t = ar.tool(a.tool);
      if (!t) return { ok: false, error: 'No tool called "' + a.tool + '". Search with query first.' };
      return { ok: true, text: cut(t.tool + (t.tags && t.tags.length ? ' [' + t.tags.join(', ') + ']' : '') + '\n' + (t.actions || []).slice(0, 40).map(x => '- ' + x.title + ': ' + x.cmd + (x.desc ? '\n    ' + x.desc : '')).join('\n'), 12000) };
    }
    const q = String(a.query || '').trim(); if (!q) return { ok: false, error: 'Give a query or a tool name.' };
    const hits = ar.search(q, 8);
    if (!hits.length) return { ok: true, text: 'Nothing in arsenal-ng matches "' + q + '".' };
    return { ok: true, text: cut(hits.map(h => h.tool + ' (' + h.total + ' commands)' + '\n' + h.actions.slice(0, 6).map(x => '- ' + x.title + ': ' + x.cmd).join('\n')).join('\n\n'), 12000) };
  }
  function pentestRef(a) {
    const c = d.copilot; if (!c) return OFF('Pentest Copilot reference');
    const st = c.status(); if (!st.ready) return { ok: false, error: 'The Pentest Copilot reference is not installed in engines\\pentest-copilot.' };
    const q = String(a.query || '').trim(); if (!q) return { ok: false, error: 'Give a query.' };
    const hits = c.search(q, 20);
    if (!hits.length) return { ok: true, text: 'Nothing in the Pentest Copilot reference matches "' + q + '".' };
    return { ok: true, text: cut(hits.map(h => '- ' + (h.label || h.name) + (h.desc ? ': ' + h.desc : '')).join('\n'), 10000) };
  }

  /* ---- ligolo-ng: starting it opens a port on every network address, so the person always decides ---- */
  async function ligoloRun(a, ctx) {
    const l = d.ligolo; if (!l) return OFF('ligolo-ng');
    const act = String(a.action || '').trim().toLowerCase();
    if (act === 'status') { const s = l.status(); return { ok: true, text: 'ligolo-ng proxy: ' + (s.ready ? 'installed' : 'not installed') + ', ' + (s.running ? 'running on port ' + s.port : 'not running') + '.' }; }
    if (act === 'stop') { const r = l.stop(); return r && r.ok ? { ok: true, text: r.already ? 'The proxy was not running.' : 'The proxy is stopped.' } : { ok: false, error: (r && r.error) || 'It did not stop.' }; }
    if (act !== 'start') return { ok: false, error: 'action must be status, start or stop.' };
    const port = a.port == null || a.port === '' ? 11601 : Math.round(+a.port);
    if (!(port >= 1024 && port <= 65535)) return { ok: false, error: 'Choose a port from 1024 to 65535.' };
    if (!l.status().ready) return { ok: false, error: 'ligolo-ng is not installed in engines\\ligolo-ng.' };
    const yes = await ctx.ask('sec_ligolo', { action: 'start', port }, 'It starts the ligolo-ng tunnel proxy, listening on port ' + port + ' on every network address of this PC, until it is stopped.');
    if (!yes) return { ok: false, error: 'The person did not allow that, so the proxy was not started.', refused: true };
    const r = await l.start({ port });
    return r && r.ok ? { ok: true, text: r.already ? 'The proxy was already running on port ' + r.port + '.' : 'The proxy is running on port ' + r.port + '.' + (r.warning ? ' (' + r.warning + ')' : '') } : { ok: false, error: (r && r.error) || 'The proxy did not start.' };
  }

  /* ctx: place(path) -> {ok, full}, ask(tool, input, why) -> Promise<bool>, web, note(text), dead() */
  async function run(name, args, ctx) {
    const a = args && typeof args === 'object' ? args : {};
    try {
      if (name === 'sec_ghidra') return await ghidraRun(a, ctx);
      if (name === 'sec_malware_scan') return await malwareScan(a, ctx);
      if (name === 'sec_arsenal') return arsenalLook(a);
      if (name === 'sec_pentest_reference') return pentestRef(a);
      if (name === 'sec_ligolo') return await ligoloRun(a, ctx);
    } catch (e) { return { ok: false, error: 'That tool failed: ' + (e && e.message || e) }; }
    return { ok: false, error: 'There is no security tool called "' + name + '".' };
  }
  return { definitions: () => DEFS, run, names: NAMES };
}

module.exports = { create, DEFS, NAMES };
