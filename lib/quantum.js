// Quantum tab: runs circuits on Qiskit Aer through one long-lived Python worker (py/quantumworker.py).
// The worker starts on first use (importing Qiskit takes a few seconds), answers requests by id,
// and stops after 10 idle minutes or when the app closes.
const fs = require('fs'), path = require('path'), cp = require('child_process');
const platform = require('./platform');
const ROOT = path.join(__dirname, '..');
const pyExe = () => platform.venvPython(path.join(ROOT, 'pyenv'));
const WORKER = path.join(ROOT, 'py', 'quantumworker.py');
const IDLE_MS = 10 * 60 * 1000, RUN_MS = 60 * 1000, START_MS = 90 * 1000;
let proc = null, ready = null, buf = '', nextId = 1, idleTimer = null, info = null, lastError = '';
const waiting = new Map();   // id -> { res, timer }

let installed = null, installedPlat = '';   // cached: does the app's Python have qiskit and qiskit_aer?
function sitePackages() {
  if (platform.isWin()) return path.join(ROOT, 'pyenv', 'Lib', 'site-packages');
  try {
    const lib = path.join(ROOT, 'pyenv', 'lib');
    const py = fs.readdirSync(lib).find(d => /^python\d/i.test(d));
    if (py) return path.join(lib, py, 'site-packages');
  } catch (e) { }
  return path.join(ROOT, 'pyenv', 'Lib', 'site-packages');
}
function available() {
  if (!fs.existsSync(pyExe()) || !fs.existsSync(WORKER)) return false;
  if (installed === null || installedPlat !== process.platform) {
    installedPlat = process.platform;
    const sp = sitePackages();
    installed = fs.existsSync(path.join(sp, 'qiskit')) && fs.existsSync(path.join(sp, 'qiskit_aer'));
  }
  return installed;
}

function finishAll(msg) { for (const [id, w] of waiting) { clearTimeout(w.timer); w.res({ ok: false, error: msg }); waiting.delete(id); } }

function start() {
  if (ready) return ready;
  ready = new Promise((resolve, reject) => {
    const startTimer = setTimeout(() => { reject(new Error('The quantum simulator did not start in time.')); stop(); }, START_MS);
    proc = cp.spawn(pyExe(), [WORKER], platform.spawnOpts({ stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, PYTHONIOENCODING: 'utf-8' } }));
    proc.stdout.setEncoding('utf8');
    let errText = '';
    proc.stderr.setEncoding('utf8'); proc.stderr.on('data', d => { errText = (errText + d).slice(-2000); });
    proc.stdout.on('data', d => {
      buf += d; let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 1); let j; try { j = JSON.parse(line); } catch (e) { continue; }
        if (j.ready) { info = { qiskit: j.qiskit, aer: j.aer }; clearTimeout(startTimer); resolve(true); continue; }
        const w = waiting.get(j.id); if (!w) continue;
        waiting.delete(j.id); clearTimeout(w.timer); delete j.id; w.res(j);
      }
    });
    proc.on('error', e => { lastError = String(e.message || e); });
    proc.on('exit', code => {
      clearTimeout(startTimer);
      if (code) lastError = (errText.trim().split(/\r?\n/).pop() || 'exit code ' + code).slice(0, 300);
      proc = null; ready = null; buf = '';
      finishAll('The quantum simulator stopped' + (lastError ? ': ' + lastError : '.'));
      reject(new Error(lastError || 'stopped'));
    });
  });
  ready.catch(() => { });
  return ready;
}

function touch() { clearTimeout(idleTimer); idleTimer = setTimeout(stop, IDLE_MS); if (idleTimer.unref) idleTimer.unref(); }

async function ask(msg) {
  if (!available()) return { ok: false, error: 'Qiskit is not installed in Moundshroud\'s Python. Run: ' + platform.venvPython('pyenv') + ' -m pip install qiskit qiskit-aer', missing: true };
  try { await start(); } catch (e) { return { ok: false, error: String(e.message || e) }; }
  touch();
  const id = nextId++;
  return new Promise(res => {
    const timer = setTimeout(() => { waiting.delete(id); res({ ok: false, error: 'The simulation took longer than a minute. Try fewer qubits or shots.' }); stop(); }, RUN_MS);
    waiting.set(id, { res, timer });
    try { proc.stdin.write(JSON.stringify({ ...msg, id }) + '\n'); }
    catch (e) { waiting.delete(id); clearTimeout(timer); res({ ok: false, error: 'Could not reach the quantum simulator.' }); }
  });
}

/* only the fields the worker reads go through; it validates them again */
function run(b) {
  b = b || {};
  return ask({ cmd: 'run', n: b.n | 0, ops: Array.isArray(b.ops) ? b.ops.slice(0, 600) : [], shots: b.shots | 0 || 1024, noise: b.noise || null, seed: Number.isInteger(b.seed) ? b.seed : undefined });
}

function status() { return { available: available(), running: !!proc, versions: info, lastError }; }

function stop() {
  clearTimeout(idleTimer);
  if (proc && proc.pid) platform.killTree(proc);
  proc = null; ready = null; buf = '';
  finishAll('The quantum simulator was stopped.');
}

module.exports = { run, status, stop, available, ping: () => ask({ cmd: 'ping' }) };
