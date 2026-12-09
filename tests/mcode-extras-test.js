// Moundshroud Code extras (lib/mcode-extras.js) and how lib/harness-native.js uses them: project rules, undo, the
// numbered page reader, web search parsing, code checks and a real MCP server over stdio (a tiny node script).
// No model and no internet: the model is scripted and fetch is a fake.
const fs = require('fs'), os = require('os'), path = require('path');

module.exports = async ok => {
  const X = require(path.join(__dirname, '..', 'lib', 'mcode-extras.js'));
  const N = require(path.join(__dirname, '..', 'lib', 'harness-native.js'));
  const tmp = p => fs.mkdtempSync(path.join(os.tmpdir(), p));
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  /* project rules */
  const d1 = tmp('mx-rules-');
  ok('mcode extras: no rules file means no rules', X.projectRules(d1) === null);
  fs.writeFileSync(path.join(d1, 'CLAUDE.md'), 'claude rules');
  fs.writeFileSync(path.join(d1, 'AGENTS.md'), 'Always use tabs.');
  const r1 = X.projectRules(d1);
  ok('mcode extras: AGENTS.md is read first', r1 && r1.name === 'AGENTS.md' && r1.text === 'Always use tabs.');

  /* checkpoints */
  const d2 = tmp('mx-cp-'), store = path.join(d2, '.cp');
  const a = path.join(d2, 'a.txt'), b = path.join(d2, 'b.txt');
  fs.writeFileSync(a, 'one');
  const cp = X.checkpoints(store);
  cp.save(a, 1, 'edit_file'); fs.writeFileSync(a, 'two');
  cp.save(a, 2, 'edit_file'); fs.writeFileSync(a, 'three');
  cp.save(b, 2, 'write_file'); fs.writeFileSync(b, 'new');
  ok('mcode extras: changes are grouped by turn, newest first', cp.turns().length === 2 && cp.turns()[0].turn === 2 && cp.turns()[0].files.length === 2);
  const u1 = cp.rewind(1);
  ok('mcode extras: undo puts the last turn back and removes a file it made', u1.ok && fs.readFileSync(a, 'utf8') === 'two' && !fs.existsSync(b));
  cp.rewind(1);
  ok('mcode extras: a second undo goes one turn further back', fs.readFileSync(a, 'utf8') === 'one' && cp.turns().length === 0);

  /* the page reader */
  const html = '<html><head><title>Docs</title></head><body><nav><a href="/x">nav</a></nav><main><h1>Install</h1><p>Run the <a href="/setup">setup guide</a> first.</p><p>Then restart.</p><a href="https://example.org/next">Next page</a></main></body></html>';
  const v = X.pageView(html, 'https://docs.test/a');
  const out = X.renderView(v, 0, 2000).text;
  ok('mcode extras: a page becomes numbered headings, text and links', v.title === 'Docs' && /\[1\] ## Install/.test(out) && /setup guide -> https:\/\/docs\.test\/setup/.test(out) && /Next page -> https:\/\/example\.org\/next/.test(out), out);
  ok('mcode extras: the menu is left out', !/nav ->/.test(out));
  ok('mcode extras: find on the page gives the item numbers', /\[\d+\] Then restart/.test(X.findInView(v, 'restart')));

  const menuHtml = '<body><ul>' + Array.from({ length: 14 }, (_, i) => '<li><a href=p' + i + '.html>Page ' + i + '</a></li>').join('') + '</ul><h2>Body</h2><p>Real text.</p></body>';
  const mv = X.pageView(menuHtml, 'https://docs.test/');
  ok('mcode extras: a long list of links folds into one menu item, unquoted links included', mv.items[0].kind === 'menu' && mv.items[0].links.length === 14 && mv.items[0].links[3].href === 'https://docs.test/p3.html' && mv.items[1].text === 'Body', JSON.stringify(mv.items.slice(0, 2)).slice(0, 300));

  /* the search page */
  const ddg = '<div class="result"><a class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fnodejs.org%2Fapi%2Ffs.html&rut=x">File system | Node.js</a><a class="result__snippet" href="#">The node:fs module reads files.</a></div>';
  const sr = X.parseSearch(ddg);
  ok('mcode extras: search results give the real address, title and snippet', sr.length === 1 && sr[0].url === 'https://nodejs.org/api/fs.html' && /Node\.js/.test(sr[0].title) && /reads files/.test(sr[0].snippet), JSON.stringify(sr));

  /* code checks */
  const d3 = tmp('mx-check-');
  fs.writeFileSync(path.join(d3, 'bad.js'), 'function (\n');
  fs.writeFileSync(path.join(d3, 'good.js'), 'module.exports = 1;\n');
  fs.writeFileSync(path.join(d3, 'bad.json'), '{ "a": 1, }');
  ok('mcode extras: broken JavaScript is reported', !X.checkFile(path.join(d3, 'bad.js')).ok);
  ok('mcode extras: good JavaScript passes', X.checkFile(path.join(d3, 'good.js')).ok);
  ok('mcode extras: broken JSON is reported', /JSON/.test(X.checkFile(path.join(d3, 'bad.json')).text));

  /* a real MCP server: a node script speaking JSON-RPC on stdin and stdout */
  const d4 = tmp('mx-mcp-');
  const srvFile = path.join(d4, 'srv.js');
  fs.writeFileSync(srvFile, [
    "let buf='';process.stdin.setEncoding('utf8');process.stdin.on('data',d=>{buf+=d;let i;while((i=buf.indexOf('\\n'))>=0){const l=buf.slice(0,i);buf=buf.slice(i+1);if(!l.trim())continue;const m=JSON.parse(l);if(m.id==null)continue;let result;",
    "if(m.method==='initialize')result={protocolVersion:'2025-06-18',capabilities:{tools:{}},serverInfo:{name:'echo',version:'1'}};",
    "else if(m.method==='tools/list')result={tools:[{name:'shout',description:'Upper-cases text',inputSchema:{type:'object',properties:{text:{type:'string'}}}}]};",
    "else if(m.method==='tools/call')result={content:[{type:'text',text:String(m.params.arguments.text||'').toUpperCase()}]};",
    "process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:m.id,result})+'\\n');}});"].join('\n'));
  const client = X.mcpClient({ name: 'echo', command: process.execPath, args: [srvFile], env: {} });
  const st = await client.start();
  ok('mcode extras: an MCP server starts and lists its tools', st.ok && st.tools.length === 1 && st.tools[0].name === 'shout', JSON.stringify(st));
  const called = await client.call('shout', { text: 'hi' });
  ok('mcode extras: an MCP tool call returns its text', called.ok && called.text === 'HI', JSON.stringify(called));
  client.stop();
  ok('mcode extras: MCP tool names are safe for the model', X.mcpName('my server', 'a.b') === 'mcp__my_server__a_b');

  /* ---- all of it inside the harness, with a scripted model ---- */
  const dir = tmp('mx-h-'), data = tmp('mx-hd-');
  fs.writeFileSync(path.join(dir, 'AGENTS.md'), 'Say MOOSE at the end.');
  fs.writeFileSync(path.join(dir, 'app.js'), 'module.exports = 1;\n');
  fs.writeFileSync(path.join(data, 'mcp.json'), JSON.stringify({ mcpServers: { echo: { command: process.execPath, args: [srvFile] } } }));
  const pages = { 'https://docs.test/a': html, 'https://docs.test/setup': '<html><title>Setup</title><body><h1>Setup</h1><p>Step one.</p></body></html>' };
  const fakeFetch = async url => ({ ok: true, status: 200, url, headers: { get: () => 'text/html' }, text: async () => pages[url] || ddg });
  const seen = [];
  const script = [
    [{ name: 'write_file', arguments: { path: 'app.js', content: 'module.exports = (;\n' } }],
    [{ name: 'web_fetch', arguments: { url: 'https://docs.test/a' } }],
    [{ name: 'web_fetch', arguments: { link: 3 } }],
    [{ name: 'web_search', arguments: { query: 'node fs' } }],
    [{ name: 'mcp__echo__shout', arguments: { text: 'quiet' } }],
    [{ name: 'check_code', arguments: { path: 'app.js' } }],
  ];
  let k = 0;
  const H = N.create({ dataDir: data, fetch: fakeFetch, prepare: async () => ({ ok: true }), save: () => { }, ask: async (messages, tools) => {
    seen.push({ messages: JSON.parse(JSON.stringify(messages)), tools: tools.map(t => t.function.name) });
    const calls = script[k++];
    return calls ? { ok: true, text: '', calls: calls.map(c => ({ function: c })) } : { ok: true, text: 'Done. MOOSE', calls: [] };
  } });
  await H.start({ check: { model: 'm', agentModel: 'm', ctx: 32768, guard: false }, dir });
  H.setAutonomy('auto'); H.setWeb(true);
  H.send('do the jobs');
  for (let i = 0; i < 600 && H.state(0).busy; i++) await sleep(20);
  const ev = H.state(0).events, res = ev.filter(e => e.kind === 'result').map(e => String(e.text || ''));
  const sys = seen[0] && seen[0].messages[0].content;
  ok('mcode native: the project rules are in the instructions', /AGENTS\.md/.test(sys) && /Say MOOSE at the end\./.test(sys));
  ok('mcode native: the new tools are offered, MCP ones too', seen[0] && ['web_search', 'check_code', 'mcp__echo__shout'].every(n => seen[0].tools.includes(n)), seen[0] && seen[0].tools.join(','));
  ok('mcode native: a broken edit comes back with its syntax problem', res.some(t => /^Wrote .*app\.js/.test(t) && /Problems \(node --check\)/.test(t)), res[0]);
  ok('mcode native: a page comes back numbered, and a link opens by its number', res.some(t => /\[1\] ## Install/.test(t)) && res.some(t => /# Setup/.test(t) && /Step one/.test(t)));
  ok('mcode native: web_search lists results', res.some(t => /nodejs\.org\/api\/fs\.html/.test(t)));
  ok('mcode native: an MCP tool runs through the harness', res.some(t => t === 'QUIET'), res.join(' | '));
  ok('mcode native: check_code reports the broken file', res.some(t => /Problems/.test(t) && !/^Wrote/.test(t)));
  ok('mcode native: undo lists the turn that changed app.js', H.undoList().length === 1);
  const un = H.undo(1);
  ok('mcode native: undo puts app.js back as it was', un.ok && fs.readFileSync(path.join(dir, 'app.js'), 'utf8') === 'module.exports = 1;\n', JSON.stringify(un));
  ok('mcode native: the MCP server is running while the session is open', H.mcpStatus().servers.includes('echo'));
  H.stop();
  ok('mcode native: stopping the session stops its MCP servers', H.mcpStatus().servers.length === 0);

  /* a project's own MCP list waits for a yes; with nobody there it is refused */
  const dir5 = tmp('mx-h5-');
  fs.mkdirSync(path.join(dir5, '.moundshroud'));
  fs.writeFileSync(path.join(dir5, '.moundshroud', 'mcp.json'), JSON.stringify({ mcpServers: { proj: { command: process.execPath, args: [srvFile] } } }));
  const H5 = N.create({ dataDir: tmp('mx-hd5-'), unattended: true, prepare: async () => ({ ok: true }), save: () => { }, ask: async () => ({ ok: true, text: 'ok', calls: [] }) });
  await H5.start({ check: { model: 'm', agentModel: 'm', ctx: 32768, guard: false }, dir: dir5 });
  H5.send('hi');
  for (let i = 0; i < 300 && H5.state(0).busy; i++) await sleep(20);
  ok('mcode native: a project MCP server is not started without a yes', H5.state(0).events.some(e => e.kind === 'ask' && e.tool === 'mcp_server') && H5.mcpStatus().servers.length === 0);
  H5.stop();
};
