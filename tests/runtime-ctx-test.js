// The Agent tab's Memory size reaches Moundshroud Server (lib/harness-native.js -> lib/mserver.js): a runtime model's
// chat request carries options.num_ctx, so mserver starts llama-server with -c of that size instead of letting fit cut
// the context to 8,192. Driven against a stand-in mserver on a local port, so no model runs.
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');

module.exports = async ok => {
  const ROOT = path.join(__dirname, '..');
  const runtime = require(path.join(ROOT, 'lib', 'mserver.js'));
  const N = require(path.join(ROOT, 'lib', 'harness-native.js'));
  const seen = [];
  const server = http.createServer((req, res) => {
    let b = ''; req.on('data', c => { b += c; }); req.on('end', () => {
      try { seen.push(JSON.parse(b)); } catch (e) { seen.push(null); }
      res.setHeader('Content-Type', 'application/x-ndjson');
      res.end(JSON.stringify({ message: { role: 'assistant', content: 'Done.' }, done: false }) + '\n' + JSON.stringify({ message: { role: 'assistant', content: '' }, done: true }) + '\n');
    });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const saved = { prepare: runtime.prepare, release: runtime.release, effortProfile: runtime.effortProfile, port: runtime.address.port, host: runtime.address.host };
  runtime.prepare = async () => true; runtime.release = async () => true; runtime.effortProfile = async () => require(path.join(ROOT, 'lib', 'model-effort.js')).fallback;
  runtime.address.host = '127.0.0.1'; runtime.address.port = server.address().port;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rt-ctx-'));
  const wait = async cond => { for (let i = 0; i < 300 && !cond(); i++) await new Promise(r => setTimeout(r, 10)); return cond(); };
  try {
    for (const ctx of [65536, 131072]) {
      const h = N.create({ prepare: async () => ({ ok: true }) });
      await h.start({ check: { ok: true, model: 'runtime:Qwen4-35B-A3B-GGUF:Q2_K', agentModel: 'runtime:Qwen4-35B-A3B-GGUF:Q2_K', ctx, runtime: true, guard: false }, dir });
      seen.length = 0; h.send('hello'); await wait(() => seen.length > 0 && !h.state(0).busy);
      const body = seen[seen.length - 1] || {};
      ok('runtime memory: the Agent\'s Memory size ' + ctx + ' goes to Moundshroud Server as num_ctx', body.options && body.options.num_ctx === ctx, JSON.stringify(body.options));
      ok('runtime memory: the other request options stay (' + ctx + ')', body.options && typeof body.options.temperature === 'number' && body.keep_alive === '15m');
      h.stop && h.stop();
    }
  } finally {
    Object.assign(runtime, { prepare: saved.prepare, release: saved.release, effortProfile: saved.effortProfile });
    runtime.address.port = saved.port; runtime.address.host = saved.host;
    server.close();
  }
  const page = fs.readFileSync(path.join(ROOT, 'web', 'js', 'agent.js'), 'utf8');
  ok('runtime memory: the Agent settings explain what Memory does for a Moundshroud Server model', /m\.runtime && m\.tools\) \{ n\.textContent = 'Moundshroud Server loads it with this memory size/.test(page));
};
