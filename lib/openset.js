// openset-llm: a 27B ternary CPU model run inside WSL2 (opensetlabs/openset-llm), reached over its
// OpenAI-compatible server on 127.0.0.1:8080. WSL2 forwards localhost, so Windows reaches it directly.
// Bigger than the small Ollama models this PC runs natively; answers in the same Ollama ndjson shape the
// whole app reads, by reusing openai-bridge's relay(). Windows-only (needs WSL); nothing leaves this PC.
const http = require('http'), cp = require('child_process');
const bridge = require('./openai-bridge');
const platform = require('./platform');

const DISTRO = process.env.OPENSET_WSL_DISTRO || 'Ubuntu';
const WSL_HOME = process.env.OPENSET_WSL_HOME || '/home/darthsalad';
const PORT = +process.env.OPENSET_PORT || 8080;
const MODEL_ID = 'openset-llm';
const PREFIX = WSL_HOME + '/.openset-llm';
const SERVE = WSL_HOME + '/.local/share/openset-llm/serve';

const handles = name => { const n = String(name || '').toLowerCase(); return n === 'openset' || n === MODEL_ID || n.startsWith('openset:'); };

function wsl(cmd, ms) {
  return new Promise(done => cp.execFile('wsl.exe', ['-d', DISTRO, '--', 'bash', '-lc', cmd],
    { encoding: 'utf8', timeout: ms || 15000, windowsHide: true }, (e, out) => done({ ok: !e, out: String(out || '') })));
}
const up = () => bridge.up(PORT);   // GET /v1/models == 200 once the model is loaded

let installedCache = null, installedAt = 0;
async function installed(fresh) {
  if (!platform.isWin()) return false;
  if (!fresh && installedCache != null && Date.now() - installedAt < 30000) return installedCache;
  const r = await wsl('test -f ' + PREFIX + '/models/model.gguf && test -x ' + PREFIX + '/bin/llama-server && echo YES', 12000);
  installedCache = /YES/.test(r.out); installedAt = Date.now();
  return installedCache;
}

let starting = null;
function ensureUp() {
  if (starting) return starting;
  starting = (async () => {
    if (await up()) return true;
    if (!(await installed())) return false;
    const cmd = 'export HOME=' + WSL_HOME + '; cd "' + PREFIX + '"; exec "' + SERVE + '" --host 0.0.0.0 --port ' + PORT;
    try { const c = cp.spawn('wsl.exe', ['-d', DISTRO, '--', 'bash', '-lc', cmd], { detached: true, stdio: 'ignore', windowsHide: true }); c.unref(); }
    catch (e) { return false; }
    for (let i = 0; i < 180; i++) { if (await up()) return true; await new Promise(t => setTimeout(t, 1000)); }  // model load is slow on CPU (~90 s cold)
    return false;
  })().finally(() => { starting = null; });
  return starting;
}

/* one chat whose model is openset…; true when handled here. Same contract as openai-bridge.chat. */
async function chat(b, res) {
  const fail = msg => {
    if (b.stream === false) { res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }); return res.end(JSON.stringify({ error: msg })); }
    res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify({ error: msg }) + '\n');
  };
  if (!(await installed())) return fail('openset-llm is not installed. Run its WSL installer first.');
  if (!(await ensureUp())) return fail('The openset-llm server did not start. Open WSL and run: openset-llm serve');
  return bridge.relay(PORT, MODEL_ID, b, res);
}

async function status() {
  const inst = await installed();
  return { installed: inst, running: inst ? await up() : false, model: MODEL_ID, port: PORT };
}

module.exports = { handles, chat, status, ensureUp, installed, MODEL_ID, PORT };
