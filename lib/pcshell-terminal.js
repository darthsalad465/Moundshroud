// MoundShell's interactive terminal: xterm.js in the page, a real shell session behind it (PowerShell on Windows, $SHELL/bash on Linux), closed when idle.
'use strict';

const crypto = require('crypto');
const path = require('path');
const { execFile, spawn } = require('child_process');
const platform = require('./platform');

const resources = process.resourcesPath || path.resolve(__dirname, '..', '..');
const roots = [path.join(__dirname, '..', 'desktop'), path.join(resources, 'app.asar')];
const nativeRoots = [path.join(resources, 'app.asar.unpacked'), ...roots];

const assets = {
  'xterm.js': ['@xterm/xterm', 'lib/xterm.js'],
  'xterm.css': ['@xterm/xterm', 'css/xterm.css'],
  'fit.js': ['@xterm/addon-fit', 'lib/addon-fit.js']
};
const terminals = new Map();
const IDLE_MS = 120000;
const MAX_OUTPUT = 256 * 1024;

function asset(name) {
  if (!Object.hasOwn(assets, name)) return null;
  const [packageName, file] = assets[name];
  try {
    const entry = require.resolve(packageName, { paths: roots });
    return path.join(path.dirname(entry), '..', file);
  } catch (e) { return null; }
}

function stop(id) {
  const session = terminals.get(id);
  if (!session) return;
  terminals.delete(id);
  clearTimeout(session.expiry);
  if (session.exit) return;
  if (platform.isWin()) {
    // Ending the shell tree first lets ConPTY drain its output and close its own handles.
    const taskkill = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'taskkill.exe');
    return new Promise(resolve => {
      execFile(taskkill, ['/PID', String(session.pty.pid), '/T', '/F'], { windowsHide: true, timeout: 5000 }, error => {
        if (error && !session.exit) {
          try { process.kill(session.pty.pid); }
          catch (killError) {
            if (killError.code !== 'ESRCH') {
              try { session.pty.kill(); } catch (e) { }
            }
          }
        }
        resolve();
      });
    });
  }
  return platform.killTreeAsync(session.pty.pid, { graceMs: 200 }).then(() => {
    try { session.pty.kill(); } catch (e) { }
  });
}

function keepAlive(id, session) {
  clearTimeout(session.expiry);
  session.expiry = setTimeout(() => stop(id), IDLE_MS);
  session.expiry.unref();
}

function size(opts) {
  const clamp = (n, fallback, max) => Math.min(max, Math.max(2, Math.trunc(Number(n)) || fallback));
  return { cols: clamp(opts.cols, 80, 400), rows: clamp(opts.rows, 24, 150) };
}

function spawnPipeFallback(shell, args, cwd, env) {
  const child = spawn(shell, args, { cwd, env, stdio: ['pipe', 'pipe', 'pipe'], detached: !platform.isWin() });
  const dataListeners = [];
  const exitListeners = [];
  const emit = chunk => {
    const str = Buffer.isBuffer(chunk) ? chunk.toString('utf8') : String(chunk || '');
    for (const fn of dataListeners) fn(str);
  };
  child.stdout.on('data', emit);
  child.stderr.on('data', emit);
  child.on('close', (exitCode, signal) => {
    for (const fn of exitListeners) fn({ exitCode: exitCode == null ? 0 : exitCode, signal });
  });
  child.on('error', err => {
    emit('\r\n' + String(err && err.message || err) + '\r\n');
    for (const fn of exitListeners) fn({ exitCode: 1 });
  });
  return {
    pid: child.pid,
    onData: fn => dataListeners.push(fn),
    onExit: fn => exitListeners.push(fn),
    write: data => { try { child.stdin.write(data); } catch (e) { } },
    resize: () => { },
    kill: () => { platform.killTree(child); }
  };
}

function start(shell, args, cwd, env, opts) {
  if (terminals.size >= 8) return { ok: false, error: 'Close an interactive terminal before opening another.' };
  const targetShell = shell || platform.userShell();
  const cleanEnv = Object.assign({ TERM: 'xterm-256color' }, env || {});
  if (!platform.isWin()) {
    if (!cleanEnv.HOME) cleanEnv.HOME = platform.home();
    if (!cleanEnv.PATH) cleanEnv.PATH = process.env.PATH || '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin';
  }

  let terminal = null;
  let pty = null;
  try { pty = require(require.resolve('node-pty', { paths: nativeRoots })); } catch (e) { pty = null; }

  if (pty) {
    try {
      terminal = pty.spawn(targetShell, args || [], { name: 'xterm-256color', cwd, env: cleanEnv, ...size(opts || {}) });
    } catch (e) {
      if (platform.isWin()) return { ok: false, error: 'Interactive terminal failed to start: ' + (e.message || e) };
      terminal = null;
    }
  } else if (platform.isWin()) {
    return { ok: false, error: 'Interactive terminal support is missing. From the app folder run npm ci --omit=dev --prefix desktop.' };
  }

  if (!terminal) {
    terminal = spawnPipeFallback(targetShell, args || [], cwd, cleanEnv);
  }

  const id = crypto.randomUUID();
  const session = { pty: terminal, output: '', truncated: false, exit: null, waiter: null };
  terminals.set(id, session);
  keepAlive(id, session);
  terminal.onData(data => {
    const output = session.output + data;
    session.output = output.slice(-MAX_OUTPUT);
    if (output.length > MAX_OUTPUT) session.truncated = true;
    session.waiter?.();
  });
  terminal.onExit(exit => {
    session.exit = exit;
    session.waiter?.();
  });
  return { ok: true, id };
}

async function control(opts) {
  const { id, action } = opts;
  const session = terminals.get(id);
  if (!session) return { ok: false, error: 'The interactive session has ended.' };
  if (action === 'close') {
    session.waiter?.();
    await stop(id);
    return { ok: true };
  }
  keepAlive(id, session);
  if (action === 'poll') {
    if (session.waiter) return { ok: false, error: 'An interactive output request is already pending.' };
    if (!session.output && !session.exit) {
      await new Promise(resolve => {
        const done = () => { clearTimeout(timer); session.waiter = null; resolve(); };
        const timer = setTimeout(done, 700);
        session.waiter = done;
      });
    }
    const result = { ok: true, output: session.output, truncated: session.truncated, exit: session.exit };
    session.output = '';
    session.truncated = false;
    if (session.exit) stop(id);
    return result;
  }
  if (session.exit) return { ok: false, error: 'The interactive session has ended.' };
  if (action === 'input' && typeof opts.data === 'string' && opts.data.length <= 8192) {
    session.pty.write(opts.data);
    return { ok: true };
  }
  if (action === 'resize') {
    const { cols, rows } = size(opts);
    session.pty.resize(cols, rows);
    return { ok: true };
  }
  return { ok: false, error: 'Unknown interactive terminal operation.' };
}

function stopAll() {
  for (const id of terminals.keys()) stop(id);
}

module.exports = { asset, start, control, stopAll };
