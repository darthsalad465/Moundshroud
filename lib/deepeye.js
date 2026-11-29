// Deep Eye (real): runs the upstream Python tool from tools/deep-eye on this PC.
//
// The app's own Deep Eye section scans the simulated web inside the page. This module is the other mode: it starts
// the actual program from https://github.com/zakirkun/deep-eye with the arguments you pick, keeps its console output in
// a log, and lists the JSON reports it writes. Nothing here is a re-implementation: the Python process does the work.
//
// Only ever point it at a system you own or have written permission to test. The page requires that confirmation.
const fs = require('fs'), path = require('path'), cp = require('child_process'), crypto = require('crypto');
const netlib = require('./net');

const ROOT = path.join(__dirname, '..');
const HOME = process.env.DEEP_EYE_HOME ? path.resolve(process.env.DEEP_EYE_HOME) : path.join(ROOT, 'tools', 'deep-eye');
const SHIM = path.join(ROOT, 'lib', 'deepeye-shim.py');
const JOBS = path.join(ROOT, 'data', 'deepeye');
const ENTRY = path.join(HOME, 'deep_eye.py');
const MAX_LOG = 120000;

const jobs = new Map();

const installed = () => fs.existsSync(ENTRY);

function python() {
  const venv = process.platform === 'win32'
    ? path.join(HOME, '.venv', 'Scripts', 'python.exe')
    : path.join(HOME, '.venv', 'bin', 'python');
  if (fs.existsSync(venv)) return venv;
  return process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
}

/* the upstream module a Windows security product may refuse to let us read */
function blockedModules() {
  const out = [];
  for (const rel of ['modules/file_upload/upload_tester.py']) {
    const file = path.join(HOME, rel);
    if (!fs.existsSync(file)) { out.push(rel + ' (missing)'); continue; }
    try { const fd = fs.openSync(file, 'r'); const buf = Buffer.alloc(1); fs.readSync(fd, buf, 0, 1, 0); fs.closeSync(fd); }
    catch (e) { out.push(rel); }
  }
  return out;
}

function readVersion() {
  try {
    const text = fs.readFileSync(ENTRY, 'utf8');
    const hit = text.match(/Version\s+([\d.]+)/i);
    return hit ? hit[1] : '';
  } catch (e) { return ''; }
}

function hasVenv() {
  const venv = process.platform === 'win32'
    ? path.join(HOME, '.venv', 'Scripts', 'python.exe')
    : path.join(HOME, '.venv', 'bin', 'python');
  return fs.existsSync(venv);
}

function status() {
  const here = installed();
  return {
    ok: true,
    installed: here,
    home: HOME,
    entry: ENTRY,
    python: python(),
    venv: hasVenv(),
    config: fs.existsSync(path.join(HOME, 'config', 'config.yaml')),
    reports: fs.existsSync(path.join(HOME, 'reports')),
    version: here ? readVersion() : '',
    blocked: here ? blockedModules() : [],
    internet: netlib.on(),
    running: Array.from(jobs.values()).filter(job => job.running).map(job => ({ id: job.id, url: job.url, startedAt: job.startedAt })),
    install: [
      'git clone --depth 1 https://github.com/zakirkun/deep-eye.git tools/deep-eye',
      'cd tools/deep-eye && python -m venv .venv',
      process.platform === 'win32' ? '.venv\\Scripts\\python.exe -m pip install -r requirements.txt' : '.venv/bin/python -m pip install -r requirements.txt'
    ]
  };
}

/* the tool wants a config file; the shipped example is a working default with AI providers off */
function ensureConfig() {
  const target = path.join(HOME, 'config', 'config.yaml');
  if (fs.existsSync(target)) return true;
  const example = path.join(HOME, 'config', 'config.example.yaml');
  if (!fs.existsSync(example)) return false;
  try { fs.copyFileSync(example, target); return true; } catch (e) { return false; }
}

const LOOPBACK = /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/|$)/i;

/* Without a provider key the upstream tool still asks its AI for payloads, fails, and backs off three times on
   every check. That makes a keyless scan crawl. This copy of the config switches generation off for the run; the real
   config.yaml is never touched. */
function quietConfig() {
  const source = path.join(HOME, 'config', 'config.yaml');
  const target = path.join(HOME, 'config', 'moundshroud-run.yaml');
  const text = fs.readFileSync(source, 'utf8');
  const lines = text.split(/\r?\n/);
  let inside = false, indent = 0;
  for (let i = 0; i < lines.length; i++) {
    const head = lines[i].match(/^(\s*)payload_generation:\s*$/);
    if (head) { inside = true; indent = head[1].length; continue; }
    if (!inside) continue;
    const entry = lines[i].match(/^(\s*)([A-Za-z_]+):/);
    if (!entry || !lines[i].trim()) continue;
    if (entry[1].length <= indent) { inside = false; continue; }
    if (entry[2] === 'use_ai') lines[i] = entry[1] + 'use_ai: false';
    if (entry[2] === 'context_aware') lines[i] = entry[1] + 'context_aware: false';
  }
  fs.writeFileSync(target, lines.join('\n'));
  return target;
}

function start(body) {
  if (!installed()) {
    return { ok: false, error: 'The upstream tool is not on this PC yet. Use the setup commands in this panel to put it in tools/deep-eye.' };
  }
  if (!body || body.authorized !== true) {
    return { ok: false, error: 'Confirm that you own the target or have written permission to test it.' };
  }
  const url = String(body.url || '').trim();
  if (!/^https?:\/\/[^\s]+$/i.test(url)) return { ok: false, error: 'Type a full address, starting with http:// or https://.' };
  if (/[\s"'`<>|&;$]/.test(url)) return { ok: false, error: 'That address contains characters a target URL cannot contain.' };
  if (!netlib.on() && !LOOPBACK.test(url)) {
    return { ok: false, error: 'Internet access is switched off. A real scan reaches a real host, so turn it on in Settings.' };
  }
  if (!fs.existsSync(SHIM)) return { ok: false, error: 'The launcher (lib/deepeye-shim.py) is missing.' };
  ensureConfig();

  const formats = String(body.formats || '').split(',').map(x => x.trim()).filter(x => /^[a-z0-9]+$/i.test(x)).slice(0, 8).join(',');
  const args = [SHIM, HOME, '-u', url, '--no-banner'];
  if (body.noAi === true) {
    try { args.push('-c', quietConfig()); }
    catch (error) { /* no config to copy: the tool falls back to its own */ }
  }
  if (formats) args.push('--formats', formats);
  if (body.verbose === true) args.push('-v');
  if (String(body.retest || '').trim() && /^[\w.\-\\/]+$/.test(String(body.retest).trim())) args.push('--retest-new', String(body.retest).trim());
  const scope = String(body.scope || '').trim().replace(/[\r\n]+/g, ' ').slice(0, 300);
  if (scope) args.push('--scope-nl', scope);

  fs.mkdirSync(JOBS, { recursive: true });
  const id = crypto.randomBytes(6).toString('hex');
  const logPath = path.join(JOBS, id + '.log');
  const fd = fs.openSync(logPath, 'a');
  const job = { id, url, args, startedAt: Date.now(), running: true, code: null, logPath, output: '' };
  jobs.set(id, job);

  let child;
  try {
    child = cp.spawn(python(), args, { cwd: HOME, windowsHide: true, stdio: ['ignore', fd, fd], env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUNBUFFERED: '1' } });
  } catch (error) {
    job.running = false;
    job.code = -1;
    job.output = 'The launcher could not start: ' + error.message;
    fs.closeSync(fd);
    return { ok: false, error: job.output };
  }
  fs.closeSync(fd);

  const tail = () => {
    try { const text = fs.readFileSync(logPath, 'utf8'); return text.length > MAX_LOG ? '…' + text.slice(-MAX_LOG) : text; }
    catch (e) { return job.output || ''; }
  };

  child.on('error', error => { job.running = false; job.code = -1; job.output = tail() + '\n' + error.message; });
  child.on('exit', code => {
    job.running = false;
    job.code = code;
    job.output = tail();
    job.finishedAt = Date.now();
    setTimeout(() => { if (jobs.size > 12) { const oldest = Array.from(jobs.values()).filter(j => !j.running).sort((a, b) => a.startedAt - b.startedAt)[0]; if (oldest) jobs.delete(oldest.id); } }, 1000);
  });

  return { ok: true, id, url, python: python(), command: [python(), ...args].join(' ') };
}

function job(id) {
  const found = jobs.get(String(id || ''));
  if (!found) return { ok: false, error: 'That run has finished and was cleaned up. Check the reports list.' };
  let output = found.output;
  if (found.running) {
    try { output = fs.readFileSync(found.logPath, 'utf8'); } catch (e) { }
    if (output.length > MAX_LOG) output = '…' + output.slice(-MAX_LOG);
  }
  return { ok: true, id: found.id, url: found.url, running: found.running, code: found.code, output, startedAt: found.startedAt };
}

function reports() {
  const dir = path.join(HOME, 'reports');
  let files = [];
  try { files = fs.readdirSync(dir); } catch (e) { return { ok: true, reports: [] }; }
  const list = files
    .filter(name => /\.(?:json)$/i.test(name))
    .map(name => {
      const file = path.join(dir, name);
      let size = 0, at = 0;
      try { const stat = fs.statSync(file); size = stat.size; at = stat.mtimeMs; } catch (e) { }
      return { name, size, at };
    })
    .filter(item => item.size > 0 && item.size < 30e6)
    .sort((a, b) => b.at - a.at)
    .slice(0, 40);
  return { ok: true, reports: list };
}

function report(name) {
  const safe = path.basename(String(name || ''));
  if (!/^[\w .-]+\.json$/i.test(safe)) return { ok: false, error: 'That is not a report file name.' };
  const file = path.join(HOME, 'reports', safe);
  try {
    const stat = fs.statSync(file);
    if (!stat.isFile() || stat.size > 30e6) return { ok: false, error: 'That report is too large to open here.' };
    return { ok: true, name: safe, text: fs.readFileSync(file, 'utf8') };
  } catch (e) {
    return { ok: false, error: 'That report could not be read: ' + e.message };
  }
}

module.exports = { status, start, job, reports, report };
