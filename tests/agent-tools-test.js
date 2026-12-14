// Agent settings › Tools (lib/agent-tools.js, lib/agent-sectools.js): one switch per agent tool, the security tools
// behind switches that start off, and both harnesses honouring them. No model, no Ghidra, no network: the engines are
// stand-ins, and the native harness is driven by a scripted "model".
const fs = require('fs'), os = require('os'), path = require('path');

module.exports = async ok => {
  const ROOT = path.join(__dirname, '..');
  const T = require(path.join(ROOT, 'lib', 'agent-tools.js'));
  const SEC = require(path.join(ROOT, 'lib', 'agent-sectools.js'));
  const N = require(path.join(ROOT, 'lib', 'harness-native.js'));
  const H = require(path.join(ROOT, 'lib', 'harness.js'));
  const wait = async (cond, ms = 3000) => { const end = Date.now() + ms; while (!cond() && Date.now() < end) await new Promise(r => setTimeout(r, 10)); return cond(); };

  /* ---- the switches ---- */
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'agt-'));
  const sw = T.create(data);
  ok('agent tools: the switch list names exactly the native harness\'s own tools', JSON.stringify(T.NATIVE.map(t => t.name).sort()) === JSON.stringify(N.TOOLS.map(t => t.function.name).sort()));
  ok('agent tools: the switch list names exactly the security tools that exist', JSON.stringify(T.SECURITY.map(t => t.name).sort()) === JSON.stringify(SEC.NAMES.slice().sort()));
  ok('agent tools: everyday tools start on', T.NATIVE.every(t => sw.enabled(t.name)) && T.CLAUDE.every(t => sw.enabled(t.name)));
  ok('agent tools: every security tool starts off', T.SECURITY.every(t => !sw.enabled(t.name)));
  ok('agent tools: every app tool starts off', T.APP.every(t => !sw.enabled(t.name)));
  ok('agent tools: the switch list names exactly the app tools that exist', JSON.stringify(T.APP.map(t => t.name).sort()) === JSON.stringify(require(path.join(ROOT, 'lib', 'agent-apptools.js')).NAMES.slice().sort()));
  ok('agent tools: a tool the list does not know (MCP, custom) is not switched here', sw.enabled('mcp__x__y') && sw.enabled('custom_words'));
  ok('agent tools: an unknown name is refused', !sw.set('rm_everything', true).ok);
  ok('agent tools: a value that is not on or off is refused', !sw.set('write_file', 'yes').ok && sw.enabled('write_file'));
  ok('agent tools: switching off saves', sw.set('write_file', false).ok && !sw.enabled('write_file'));
  ok('agent tools: switching a security tool on saves', sw.set('sec_arsenal', true).ok && sw.enabled('sec_arsenal'));
  const sw2 = T.create(data);
  ok('agent tools: the switches survive a restart', !sw2.enabled('write_file') && sw2.enabled('sec_arsenal') && !sw2.enabled('sec_ligolo'));
  ok('agent tools: the file only keeps changes from the start', JSON.stringify(JSON.parse(fs.readFileSync(sw.file, 'utf8')).on) === JSON.stringify({ write_file: false, sec_arsenal: true }));
  fs.writeFileSync(path.join(data, 'agent-tools.json'), '{ not json');
  ok('agent tools: a broken file means the starting switches', T.create(data).enabled('write_file') && !T.create(data).enabled('sec_ghidra'));
  fs.writeFileSync(path.join(data, 'agent-tools.json'), JSON.stringify({ on: { read_file: false, bogus: false, sec_ghidra: 'yes' } }));
  const sw3 = T.create(data);
  ok('agent tools: a hand-edited file keeps only real switches', !sw3.enabled('read_file') && !sw3.enabled('sec_ghidra'));
  sw3.set('Bash', false);
  ok('agent tools: Claude Code is started with the switched-on tools only', JSON.stringify(sw3.claudeTools()) === JSON.stringify(['Read', 'Glob', 'Grep', 'Write', 'Edit']));
  const ln = sw3.list('native'), lc = sw3.list('claude'), lj = sw3.list('jcode');
  ok('agent tools: the native list has every tool, security last', ln.groups.reduce((n, g) => n + g.tools.length, 0) === T.NATIVE.length + T.SECURITY.length + T.APP.length && ln.groups[ln.groups.length - 1].id === 'security');
  ok('agent tools: the Claude Code list has its six tools', lc.kind === 'claude' && lc.groups.reduce((n, g) => n + g.tools.length, 0) === 6 && lc.groups.some(g => g.tools.some(t => t.name === 'Bash' && !t.on)));
  ok('agent tools: jcode says plainly that the switches do not reach it', lj.groups.length === 0 && /jcode/.test(lj.note));
  ok('agent tools: reset goes back to the starting switches', sw3.reset().ok && sw3.enabled('read_file') && sw3.enabled('Bash') && !sw3.enabled('sec_ghidra'));

  /* ---- Claude Code's command line ---- */
  const toolsArg = c => { const a = H.argsFor(c, { playbooks: false }); return a[a.indexOf('--tools') + 1]; };
  ok('claude code: without switches it keeps all six tools', toolsArg({ agentModel: 'm' }) === 'Read,Write,Edit,Glob,Grep,Bash');
  ok('claude code: only switched-on tools are passed, and a made-up one is dropped', toolsArg({ agentModel: 'm', tools: ['Read', 'Bash', 'Evil'] }) === 'Read,Bash');
  ok('claude code: every tool off gives it none', toolsArg({ agentModel: 'm', tools: [] }) === '');

  /* ---- the security tools, with stand-in engines ---- */
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'agt-w-'));
  fs.writeFileSync(path.join(work, 'prog.exe'), Buffer.from('MZ fake program'));
  const calls = [];
  let gview = { state: 'idle' }, gpolls = 0;
  const ghidra = {
    MAX_BYTES: 1024, status: () => ({ installed: true }),
    start: (buf, name, o) => { calls.push(['ghidra', name, o.max, buf.length]); gview = { id: 7, state: 'running' }; gpolls = 0; return { id: 7, file: name, max: o.max }; },
    view: () => { if (gview.state === 'running' && ++gpolls > 2) gview = { id: 7, state: 'done', result: { program: 'prog.exe', language: 'x86:LE:64', total: 2, functions: [{ name: 'main', entry: '00401000', size: 90, c: 'int main(void) { return 0; }' }, { name: 'helper', entry: '00401100', size: 10, c: 'void helper(void) {}' }] } }; return gview; },
    cancel: () => { calls.push(['ghidra-cancel']); gview = { id: 7, state: 'cancelled' }; return gview; },
  };
  const erinyes = {
    scan: async p => { calls.push(['scan', p]); return { mode: 'scan', target: p, version: '0.2.0', signatures: 40, summary: { malicious: 1, suspicious: 0 }, results: [{ file: 'a.js', verdict: 'malicious', family: 'dropper', confidence: 'high', hits: [{ indicator: 'curl|sh', count: 2 }] }] }; },
    sweep: async r => { calls.push(['sweep', r]); return { mode: 'sweep', target: r, summary: {}, results: [] }; },
  };
  const arsenal = { status: () => ({ ready: true }), search: q => [{ tool: 'nmap', total: 3, actions: [{ title: 'ping scan', cmd: 'nmap -sn <net>' }] }], tool: n => n === 'nmap' ? { tool: 'nmap', tags: ['scan'], actions: [{ title: 'ping scan', cmd: 'nmap -sn <net>', desc: 'hosts up' }] } : null };
  const copilot = { status: () => ({ ready: true }), search: q => [{ label: 'Privilege escalation', desc: 'find a way up' }] };
  let lig = { running: false, port: 0 };
  const ligolo = { status: () => ({ ready: true, running: lig.running, port: lig.port }), start: async o => { calls.push(['ligolo-start', o.port]); lig = { running: true, port: o.port }; return { ok: true, port: o.port }; }, stop: () => { const was = lig.running; lig = { running: false, port: 0 }; return { ok: true, already: !was }; } };
  const sec = SEC.create({ ghidra, erinyes, arsenal, copilot, ligolo, sleep: () => Promise.resolve(), pollMs: 0 });
  const place = p => ({ ok: true, full: path.resolve(work, p) });
  const ctx = (o) => Object.assign({ place, ask: async () => true, web: false, note: () => { }, dead: () => false }, o || {});

  const g1 = await sec.run('sec_ghidra', { path: 'prog.exe' }, ctx());
  ok('security: Ghidra decompiles the file and lists its functions', g1.ok && /main @ 00401000/.test(g1.text) && /int main/.test(g1.text) && calls.some(c => c[0] === 'ghidra' && c[1] === 'prog.exe' && c[2] === 200));
  const g2 = await sec.run('sec_ghidra', { path: 'prog.exe', function: 'helper' }, ctx());
  ok('security: Ghidra can show one function in full', g2.ok && /void helper/.test(g2.text) && !/int main\(void\)/.test(g2.text));
  ok('security: Ghidra keeps to the reach the harness allows', !(await sec.run('sec_ghidra', { path: 'x.exe' }, ctx({ place: () => ({ ok: false, error: 'Folder-only reach' }) }))).ok);
  ok('security: Ghidra refuses a folder', /folder/.test((await sec.run('sec_ghidra', { path: '.' }, ctx())).error || ''));
  fs.writeFileSync(path.join(work, 'big.exe'), Buffer.alloc(2048));
  ok('security: Ghidra refuses a file over its size limit', /over/.test((await sec.run('sec_ghidra', { path: 'big.exe' }, ctx())).error || ''));
  let stopNow = false; gview = { state: 'idle' };
  const slow = SEC.create({ ghidra: Object.assign({}, ghidra, { view: () => gview }), sleep: async () => { stopNow = true; }, pollMs: 0 });
  const g3 = await slow.run('sec_ghidra', { path: 'prog.exe' }, ctx({ dead: () => stopNow }));
  ok('security: stopping the agent cancels a Ghidra run', !g3.ok && calls.some(c => c[0] === 'ghidra-cancel'));
  const m1 = await sec.run('sec_malware_scan', { path: '.' }, ctx());
  ok('security: a malware scan reports the worst findings first', m1.ok && /MALICIOUS a\.js/.test(m1.text) && /curl\|sh x2/.test(m1.text));
  ok('security: a GitHub sweep needs internet access switched on', /Internet access is off/.test((await sec.run('sec_malware_scan', { github_repo: 'a/b' }, ctx())).error || '') && !calls.some(c => c[0] === 'sweep'));
  ok('security: with internet on, a GitHub sweep runs', (await sec.run('sec_malware_scan', { github_repo: 'a/b' }, ctx({ web: true }))).ok && calls.some(c => c[0] === 'sweep' && c[1] === 'a/b'));
  ok('security: arsenal looks commands up', /nmap -sn/.test((await sec.run('sec_arsenal', { query: 'scan' }, ctx())).text) && /hosts up/.test((await sec.run('sec_arsenal', { tool: 'nmap' }, ctx())).text));
  ok('security: the pentest reference answers a search', /Privilege escalation/.test((await sec.run('sec_pentest_reference', { query: 'priv' }, ctx())).text));
  ok('security: ligolo refuses a port below 1024', /1024/.test((await sec.run('sec_ligolo', { action: 'start', port: 80 }, ctx())).error || ''));
  ok('security: ligolo does not start when the person says no', !(await sec.run('sec_ligolo', { action: 'start' }, ctx({ ask: async () => false }))).ok && !lig.running);
  const asked = []; const l1 = await sec.run('sec_ligolo', { action: 'start', port: 11700 }, ctx({ ask: async (t, i, w) => { asked.push([t, i, w]); return true; } }));
  ok('security: ligolo asks first, then starts on the chosen port', l1.ok && lig.running && lig.port === 11700 && asked.length === 1 && /11700/.test(asked[0][2]));
  ok('security: ligolo status and stop need no question', /running on port 11700/.test((await sec.run('sec_ligolo', { action: 'status' }, ctx({ ask: async () => { throw new Error('asked'); } }))).text) && (await sec.run('sec_ligolo', { action: 'stop' }, ctx())).ok && !lig.running);

  /* ---- the native harness honours the switches ---- */
  const nd = fs.mkdtempSync(path.join(os.tmpdir(), 'agt-n-'));
  const swn = T.create(fs.mkdtempSync(path.join(os.tmpdir(), 'agt-nd-')));
  swn.set('write_file', false); swn.set('sec_arsenal', true);
  let script = [], seen = [];
  const h = N.create({ tools: swn, sec, prepare: async () => ({ ok: true }), askTimeoutMs: 2000, ask: async (messages, tools) => {
    seen.push({ tools: (tools || []).map(t => t.function.name), messages: JSON.parse(JSON.stringify(messages)) });
    return script.shift() || { ok: true, text: 'Done.', calls: [] };
  } });
  await h.start({ check: { model: 'm', agentModel: 'm', ctx: 32768, guard: false }, dir: nd });
  const turn = async (text, calls1) => { seen = []; script = [{ ok: true, text: '', calls: calls1 }, { ok: true, text: 'Done.', calls: [] }]; h.send(text); await wait(() => !h.state(0).busy && !h.state(0).pending.length); };
  const toolMsg = () => { const m = seen[1] && seen[1].messages.filter(x => x.role === 'tool'); return m && m.length ? String(m[m.length - 1].content) : ''; };
  await turn('make a file', [{ function: { name: 'write_file', arguments: { path: 'a.txt', content: 'hi' } } }]);
  ok('native: a switched-off tool is not offered to the model', seen[0] && !seen[0].tools.includes('write_file') && seen[0].tools.includes('read_file'));
  ok('native: a switched-on security tool is offered, the others are not', seen[0] && seen[0].tools.includes('sec_arsenal') && !seen[0].tools.includes('sec_ligolo') && !seen[0].tools.includes('sec_ghidra'));
  ok('native: a call to a switched-off tool is refused and changes nothing', /switched off/.test(toolMsg()) && !fs.existsSync(path.join(nd, 'a.txt')));
  await turn('make it another way', [{ function: { name: 'create_file', arguments: { path: 'b.txt', content: 'hi' } } }]);
  ok('native: another name for a switched-off tool is refused too', /switched off/.test(toolMsg()) && !fs.existsSync(path.join(nd, 'b.txt')));
  await turn('look up nmap', [{ function: { name: 'sec_arsenal', arguments: { tool: 'nmap' } } }]);
  ok('native: a switched-on security tool runs and its answer goes back', /nmap -sn/.test(toolMsg()));
  await turn('start the tunnel', [{ function: { name: 'sec_ligolo', arguments: { action: 'start' } } }]);
  ok('native: a switched-off security tool is refused even when the model names it', /switched off/.test(toolMsg()) && !lig.running);
  swn.set('sec_ligolo', true);
  seen = []; script = [{ ok: true, text: '', calls: [{ function: { name: 'sec_ligolo', arguments: { action: 'start', port: 11800 } } }] }, { ok: true, text: 'Done.', calls: [] }];
  h.send('start the tunnel now');
  await wait(() => h.state(0).pending.length > 0);
  const p = h.state(0).pending[0];
  ok('native: switching a tool on counts from the next step, and ligolo waits for a yes', p && p.tool === 'sec_ligolo' && !lig.running && seen[0].tools.includes('sec_ligolo'));
  if (p) h.answer(p.id, false);
  await wait(() => !h.state(0).busy);
  ok('native: a no leaves the proxy stopped', !lig.running && /did not allow/.test(toolMsg()));
  seen = []; script = [{ ok: true, text: '', calls: [{ function: { name: 'sec_ligolo', arguments: { action: 'start', port: 11800 } } }] }, { ok: true, text: 'Done.', calls: [] }];
  h.send('start it, I approve');
  await wait(() => h.state(0).pending.length > 0);
  const p2 = h.state(0).pending[0]; if (p2) h.answer(p2.id, true);
  await wait(() => !h.state(0).busy);
  ok('native: a yes starts the proxy on the chosen port', lig.running && lig.port === 11800);
  ligolo.stop();
  h.stop && h.stop();

  /* nobody at the PC (routines): ligolo is refused without waiting */
  const hu = N.create({ tools: swn, sec, unattended: true, prepare: async () => ({ ok: true }), ask: async (messages, tools) => script.shift() || { ok: true, text: 'Done.', calls: [] } });
  await hu.start({ check: { model: 'm', agentModel: 'm', ctx: 32768, guard: false }, dir: nd });
  script = [{ ok: true, text: '', calls: [{ function: { name: 'sec_ligolo', arguments: { action: 'start' } } }] }, { ok: true, text: 'Done.', calls: [] }];
  hu.send('start the tunnel'); await wait(() => !hu.state(0).busy);
  ok('native: unattended, ligolo is refused and never starts', !lig.running && hu.state(0).events.some(e => e.kind === 'answer' && e.tool === 'sec_ligolo' && e.allow === false));
  hu.stop && hu.stop();

  /* a harness made without switches (the team runner, old callers) behaves as before */
  const plain = N.create({ prepare: async () => ({ ok: true }), ask: async (m, tools) => { seen = [{ tools: (tools || []).map(t => t.function.name) }]; return { ok: true, text: 'Done.', calls: [] }; } });
  await plain.start({ check: { model: 'm', agentModel: 'm', ctx: 32768, guard: false }, dir: nd });
  plain.send('hello'); await wait(() => !plain.state(0).busy);
  ok('native: without switches every everyday tool is offered and no security tool', seen[0] && N.TOOLS.every(t => seen[0].tools.includes(t.function.name)) && !seen[0].tools.some(n => n.startsWith('sec_')));
  plain.stop && plain.stop();

  /* ---- the server and the page are wired to them ---- */
  const srv = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8'), page = fs.readFileSync(path.join(ROOT, 'web', 'js', 'agent.js'), 'utf8');
  ok('server: the native harness gets the switches, the security tools and the app tools', /nativeLib\.create\(\{[^}]*tools: agentTools, sec: require\('\.\/lib\/agent-apptools'\)\.combine\(secTools, appTools\)/.test(srv));
  ok('server: the app tools are given the app\'s own engines', /require\('\.\/lib\/agent-apptools'\)\.create\(\{ kiwix, docs, bible: bibleLib, toolkit, office, godot, brain: /.test(srv));
  ok('server: Claude Code sessions and routines get the switched-on tools', /harnessKind === 'claude'\) c\.tools = agentTools\.claudeTools\(\)/.test(srv) && /c\.tools = agentTools\.claudeTools\(\);\s+\/\* routines/.test(srv));
  ok('server: the switches can be read, changed and reset', /url === '\/api\/agent-tools' && req\.method === 'GET'/.test(srv) && /agentTools\.set\(/.test(srv) && /agentTools\.reset\(\)/.test(srv));
  ok('page: Agent settings shows the tool switches and saves each change', /id="agtools"/.test(page) && /post\('\/api\/agent-tools', \{ name, on \}\)/.test(page) && /if \(v === 'set'\) loadTools\(\)/.test(page));
};
