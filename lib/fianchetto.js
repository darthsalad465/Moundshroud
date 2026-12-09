// Fianchetto mode: runs Leif's chess app (fianchetto/server.js) as a hidden child server on its own port, so the chess section can show it in an iframe.
// A different port is a different browser origin, so Fianchetto's saved data never mixes with Moundshroud's (both use the oa_ prefix).
// The child shares Moundshroud's books (nomad/chessbooks), Stockfish (engines/) and keeps its own data in data/fianchetto. It is started
// only when the chess section asks for it, and stopped by stop(), by Moundshroud's cleanup, or by itself: lib/fianchetto-child.js exits
// when Moundshroud's process is gone, and Fianchetto exits 10 s after its last page closes.
//   start({ port?, timeout?, app? }) -> Promise<{ ok, port } | { ok: false, error }>   (a second call while starting gets the same promise)
//   stop()     kills the child and everything it started (Stockfish included)
//   status()   { running, starting, port, pid, error }
'use strict';
const cp = require('child_process'), fs = require('fs'), path = require('path');
const platform = require('./platform');
const ROOT = path.join(__dirname, '..'), DATA = () => path.join(process.env.MOUNDSHROUD_DATA ? path.resolve(process.env.MOUNDSHROUD_DATA) : path.join(ROOT, 'data'), 'fianchetto'), APP = path.join(ROOT, 'fianchetto', 'server.js'), WRAP = path.join(__dirname, 'fianchetto-child.js');
const PORTS = Array.from({ length: 10 }, (_, i) => 47260 + i);   /* the only ports the app's Content-Security-Policy lets it frame (server.js CSP, desktop/main.js APP_CSP) */
const FRAME_SRC = PORTS.map(p => 'http://127.0.0.1:' + p).join(' ');
let child = null, port = 0, starting = null, lastError = '';

function envFor(p, books) {
  return Object.assign({}, process.env, {
    ELECTRON_RUN_AS_NODE: '1',   /* in the desktop app process.execPath is Moundshroud itself: run it as plain Node, never a second window */
    CHESSAPP_PORT: String(p), CHESSAPP_NOOPEN: '1', CHESSAPP_NOSTUDY: '1', CHESSAPP_EMBEDDED: '1',
    CHESSAPP_BOOKS: books, GETBOOKS_DIR: books,
    CHESSAPP_ENGINES: path.join(ROOT, 'engines'), CHESSAPP_DATA: DATA(),
  });
}

function kill(p) {
  if (!p || p.exitCode !== null) return;
  platform.killTree(p);
}

function start(opts) {
  opts = opts || {};
  if (child && port) return Promise.resolve({ ok: true, port });
  if (starting) return starting;
  const app = opts.app || APP;
  if (!fs.existsSync(app)) return Promise.resolve({ ok: false, error: 'Fianchetto is not installed (' + path.relative(ROOT, app) + ' is missing).' });
  let books = path.join(ROOT, 'nomad', 'chessbooks');
  try {
    fs.mkdirSync(DATA(), { recursive: true });
    if (!fs.statSync(books, { throwIfNoEntry: false })?.isDirectory()) {
      books = path.join(DATA(), 'books');
      fs.mkdirSync(books, { recursive: true });
    }
  } catch (error) {
    return Promise.resolve({ ok: false, error: 'Could not prepare Fianchetto storage: ' + error.message });
  }
  starting = new Promise(resolve => {
    let done = false, out = '';
    const p = cp.spawn(process.execPath, [WRAP, app, String(process.pid)], platform.spawnOpts({ cwd: path.dirname(app), env: envFor(opts.port || 47260, books), stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true }));
    child = p;
    const finish = r => { if (done) return; done = true; clearTimeout(timer); starting = null; if (!r.ok) { lastError = r.error; if (child === p) { kill(p); child = null; port = 0; } } else lastError = ''; resolve(r); };
    const timer = setTimeout(() => finish({ ok: false, error: 'Fianchetto did not start within ' + Math.round((opts.timeout || 15000) / 1000) + ' seconds.' }), opts.timeout || 15000);
    const read = d => { out = (out + d).slice(-20000); const m = /running at http:\/\/127\.0\.0\.1:(\d+)/.exec(out); if (m && !done) { const at = +m[1]; if (!opts.port && !PORTS.includes(at)) return finish({ ok: false, error: 'Ports ' + PORTS[0] + ' to ' + PORTS[PORTS.length - 1] + ' are all taken by other programs, so Fianchetto cannot be shown.' }); port = at; finish({ ok: true, port }); } };
    p.stdout.on('data', read); p.stderr.on('data', d => { out = (out + d).slice(-20000); });
    p.on('error', e => finish({ ok: false, error: 'Fianchetto could not start: ' + e.message }));
    p.on('exit', code => { if (child === p) { child = null; port = 0; } const last = out.trim().split(/\r?\n/).slice(-2).join(' ').slice(0, 300); finish({ ok: false, error: 'Fianchetto stopped (exit code ' + code + ')' + (last ? ': ' + last : '.') }); });
  });
  return starting;
}

function stop() { const p = child; child = null; port = 0; kill(p); }
function status() { return { running: !!(child && port), starting: !!starting, port, pid: child ? child.pid : 0, error: lastError }; }

/* the routes: POST /api/fianchetto/start, POST /api/fianchetto/stop, GET /api/fianchetto/status. Returns true when it answered. */
async function handle(url, req, res, json) {
  if (url === '/api/fianchetto/start' && req.method === 'POST') { json(res, 200, await start()); return true; }
  if (url === '/api/fianchetto/stop' && req.method === 'POST') { stop(); json(res, 200, { ok: true }); return true; }
  if (url === '/api/fianchetto/status') { json(res, 200, status()); return true; }
  return false;
}

module.exports = { start, stop, status, handle, PORTS, FRAME_SRC };
