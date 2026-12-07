// Jellyfin media server manager (github.com/jellyfin/jellyfin) for the TV section:
// detects local or system Jellyfin, installs the official portable server from repo.jellyfin.org / GitHub,
// manages start/stop lifecycle with isolated data/jellyfin storage, and supports local, LAN, and Tailscale servers.
'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const cp = require('child_process');
const net = require('./net');
const platform = require('./platform');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const CONFIG_FILE = path.join(DATA_DIR, 'jellyfin.json');
const JF_DATA = path.join(DATA_DIR, 'jellyfin');
const RUNTIME_DIR = path.join(ROOT, 'runtime', 'jellyfin');

const PORT = 8096;
const DEFAULT_URL = 'http://127.0.0.1:' + PORT;
const FRAME_SRC = 'http://127.0.0.1:' + PORT + ' http://localhost:' + PORT;
const GITHUB_URL = 'https://github.com/jellyfin/jellyfin';
const REPO_BASE = 'https://repo.jellyfin.org/files/server/';
const UA = 'Moundshroud/2.0 (Jellyfin-Integration; +https://github.com/darthsalad465/Moundshroud)';

let proc = null;
let procLogs = [];
let installJob = {
  active: false,
  phase: '',
  pct: 0,
  bytes: 0,
  total: 0,
  version: '',
  error: '',
  done: false
};

function clean(s, max = 300) {
  return String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
}

function readConfig() {
  try {
    const j = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
    const servers = Array.isArray(j.servers) ? j.servers.filter(s => s && s.url) : [];
    return {
      activeUrl: normalizeServerUrl(j.activeUrl) || DEFAULT_URL,
      servers
    };
  } catch (e) {
    return { activeUrl: DEFAULT_URL, servers: [] };
  }
}

function writeConfig(cfg) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = CONFIG_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(cfg, null, 2), 'utf8');
    fs.renameSync(tmp, CONFIG_FILE);
  } catch (e) { }
}

function normalizeServerUrl(raw) {
  let s = clean(raw, 400);
  if (!s) return '';
  if (!/^https?:\/\//i.test(s)) s = 'http://' + s;
  try {
    const u = new URL(s);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    if (!u.hostname) return '';
    return (u.origin + u.pathname).replace(/\/+$/, '');
  } catch (e) {
    return '';
  }
}

function isLocalOrMeshHost(urlStr) {
  try {
    const h = new URL(urlStr).hostname.toLowerCase();
    if (h === '127.0.0.1' || h === 'localhost' || h === '::1') return true;
    if (/^10\./.test(h) || /^192\.168\./.test(h)) return true;
    if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return true;
    if (/^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(h)) return true; // Tailscale CGNAT 100.64.0.0/10
    if (/\.ts\.net$|\.local$/i.test(h)) return true;
    return false;
  } catch (e) {
    return false;
  }
}

function isLoopbackUrl(urlStr) {
  try {
    const u = new URL(urlStr);
    return (u.hostname === '127.0.0.1' || u.hostname === 'localhost') && String(u.port || (u.protocol === 'https:' ? '443' : '80')) === String(PORT);
  } catch (e) {
    return false;
  }
}

function isFile(p) {
  try { return !!p && fs.statSync(p).isFile(); } catch (e) { return false; }
}

function isDir(p) {
  try { return !!p && fs.statSync(p).isDirectory(); } catch (e) { return false; }
}

function findInRuntime() {
  const exeName = platform.isWin() ? 'jellyfin.exe' : 'jellyfin';
  if (!isDir(RUNTIME_DIR)) return null;
  const direct = path.join(RUNTIME_DIR, exeName);
  if (isFile(direct)) return direct;
  try {
    for (const ent of fs.readdirSync(RUNTIME_DIR, { withFileTypes: true })) {
      if (!ent.isDirectory()) continue;
      const p1 = path.join(RUNTIME_DIR, ent.name, exeName);
      if (isFile(p1)) return p1;
      const p2 = path.join(RUNTIME_DIR, ent.name, 'bin', exeName);
      if (isFile(p2)) return p2;
    }
  } catch (e) { }
  return null;
}

function findBinary() {
  const bundled = findInRuntime();
  if (bundled) return { path: bundled, source: 'bundled' };

  const candidates = [];
  if (platform.isWin()) {
    for (const base of [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA]) {
      if (!base) continue;
      candidates.push(path.join(base, 'Jellyfin', 'Server', 'jellyfin.exe'));
      candidates.push(path.join(base, 'Jellyfin', 'jellyfin.exe'));
    }
  } else if (platform.isMac()) {
    candidates.push(
      '/Applications/Jellyfin.app/Contents/MacOS/jellyfin',
      '/Applications/Jellyfin Server.app/Contents/MacOS/jellyfin',
      '/opt/homebrew/bin/jellyfin',
      '/usr/local/bin/jellyfin'
    );
  } else {
    candidates.push(
      '/usr/bin/jellyfin',
      '/usr/lib/jellyfin/bin/jellyfin',
      '/usr/local/bin/jellyfin',
      '/snap/bin/jellyfin'
    );
  }

  for (const c of candidates) {
    if (isFile(c)) return { path: c, source: 'system' };
  }
  const onPath = platform.which('jellyfin');
  if (onPath) return { path: onPath, source: 'system' };
  return { path: '', source: '' };
}

function findWebDir(binPath) {
  if (!binPath) return '';
  const dir = path.dirname(binPath);
  const tries = [
    path.join(dir, 'jellyfin-web'),
    path.join(dir, '..', 'jellyfin-web'),
    path.join(RUNTIME_DIR, 'jellyfin-web'),
    '/usr/share/jellyfin/web',
    '/usr/lib/jellyfin/bin/jellyfin-web'
  ];
  for (const t of tries) {
    if (isFile(path.join(t, 'index.html'))) return t;
  }
  return '';
}

function findFfmpeg() {
  try {
    const mc = require('./mediaconv');
    if (mc && typeof mc.ffmpeg === 'function') {
      const p = mc.ffmpeg();
      if (p && isFile(p)) return p;
    }
  } catch (e) { }
  return platform.which('ffmpeg') || '';
}

function probeServer(baseUrl, timeoutMs = 1800) {
  return new Promise(resolve => {
    let u;
    try { u = new URL(baseUrl.replace(/\/+$/, '') + '/System/Info/Public'); }
    catch (e) { return resolve({ online: false, error: 'Invalid URL' }); }

    if (!isLocalOrMeshHost(baseUrl) && !net.on()) {
      return resolve({ online: false, offlineBlocked: true, error: 'Internet access is off.' });
    }

    const mod = u.protocol === 'https:' ? https : http;
    let settled = false;
    const done = res => { if (!settled) { settled = true; resolve(res); } };

    const req = mod.get(u, { timeout: timeoutMs, headers: { 'User-Agent': UA, 'Accept': 'application/json' } }, res => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { if (body.length < 32768) body += chunk; });
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 400) {
          try {
            const j = JSON.parse(body);
            return done({
              online: true,
              serverName: clean(j.ServerName || 'Jellyfin', 80),
              version: clean(j.Version || '', 40),
              id: clean(j.Id || '', 64),
              wizardDone: j.StartupWizardCompleted !== false
            });
          } catch (e) {
            return done({ online: true, serverName: 'Jellyfin', version: '', id: '', wizardDone: true });
          }
        }
        done({ online: false, error: 'HTTP ' + res.statusCode });
      });
    });
    req.on('timeout', () => { req.destroy(); done({ online: false, error: 'Timed out' }); });
    req.on('error', e => done({ online: false, error: e.code || e.message || 'Unreachable' }));
  });
}

async function status() {
  const cfg = readConfig();
  const bin = findBinary();
  const activeUrl = cfg.activeUrl || DEFAULT_URL;
  const [activeProbe, localProbe] = await Promise.all([
    probeServer(activeUrl, 1600),
    activeUrl === DEFAULT_URL ? Promise.resolve(null) : probeServer(DEFAULT_URL, 1000)
  ]);
  const lp = activeUrl === DEFAULT_URL ? activeProbe : localProbe;
  return {
    ok: true,
    installed: !!bin.path,
    binary: bin.path,
    source: bin.source,
    managedRunning: !!proc,
    localOnline: !!(lp && lp.online),
    localUrl: DEFAULT_URL,
    activeUrl,
    embeddable: isLoopbackUrl(activeUrl),
    active: activeProbe,
    servers: cfg.servers,
    install: { ...installJob },
    github: GITHUB_URL,
    dataDir: JF_DATA,
    internet: net.on(),
    logs: procLogs.slice(-20)
  };
}

async function start() {
  const bin = findBinary();
  if (!bin.path) {
    return { error: 'Jellyfin is not installed yet. Click "Install Jellyfin" first.' };
  }
  const already = await probeServer(DEFAULT_URL, 1000);
  if (already.online) {
    return { ok: true, alreadyRunning: true, url: DEFAULT_URL, server: already };
  }
  if (proc) {
    return { ok: true, starting: true, url: DEFAULT_URL };
  }

  const dirs = {
    data: path.join(JF_DATA, 'data'),
    config: path.join(JF_DATA, 'config'),
    cache: path.join(JF_DATA, 'cache'),
    log: path.join(JF_DATA, 'log')
  };
  for (const d of Object.values(dirs)) {
    fs.mkdirSync(d, { recursive: true });
  }

  const args = [
    '--datadir', dirs.data,
    '--configdir', dirs.config,
    '--cachedir', dirs.cache,
    '--logdir', dirs.log,
    '--nowebclient=false'
  ];
  const webDir = findWebDir(bin.path);
  if (webDir) args.push('--webdir', webDir);
  const ff = findFfmpeg();
  if (ff) args.push('--ffmpeg', ff);

  procLogs = [];
  const env = Object.assign({}, process.env, {
    JELLYFIN_PublishedServerUrl: DEFAULT_URL,
    DOTNET_CLI_TELEMETRY_OPTOUT: '1'
  });

  try {
    const child = cp.spawn(bin.path, args, {
      cwd: path.dirname(bin.path),
      env,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe']
    });
    proc = child;
    const pushLog = buf => {
      const lines = String(buf || '').split(/\r?\n/).filter(Boolean);
      for (const l of lines) {
        procLogs.push(l.slice(0, 240));
        if (procLogs.length > 80) procLogs.shift();
      }
    };
    if (child.stdout) child.stdout.on('data', pushLog);
    if (child.stderr) child.stderr.on('data', pushLog);
    child.on('exit', code => {
      pushLog('[jellyfin exited with code ' + code + ']');
      if (proc === child) proc = null;
    });
    child.on('error', err => {
      pushLog('[jellyfin error: ' + err.message + ']');
      if (proc === child) proc = null;
    });
  } catch (e) {
    proc = null;
    return { error: 'Could not start Jellyfin: ' + e.message };
  }

  // Wait up to 18s for Jellyfin HTTP API to come online
  for (let i = 0; i < 36; i++) {
    if (!proc) break;
    await new Promise(r => setTimeout(r, 500));
    const p = await probeServer(DEFAULT_URL, 900);
    if (p.online) {
      const cfg = readConfig();
      cfg.activeUrl = DEFAULT_URL;
      writeConfig(cfg);
      return { ok: true, url: DEFAULT_URL, server: p };
    }
  }
  if (!proc) {
    return { error: 'Jellyfin exited before starting. ' + (procLogs.slice(-3).join(' | ') || 'Check system requirements (.NET runtime).') };
  }
  return { ok: true, starting: true, url: DEFAULT_URL };
}

function stop() {
  if (!proc) return { ok: true, wasRunning: false };
  const pid = proc.pid;
  proc = null;
  try { platform.killTree(pid); } catch (e) { }
  return { ok: true, wasRunning: true };
}

function fetchText(urlStr, redirects = 5) {
  return new Promise((resolve, reject) => {
    const u = new URL(urlStr);
    const mod = u.protocol === 'https:' ? https : http;
    const req = mod.get(u, { timeout: 20000, headers: { 'User-Agent': UA } }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && redirects > 0) {
        res.resume();
        return resolve(fetchText(new URL(res.headers.location, u).toString(), redirects - 1));
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error('HTTP ' + res.statusCode + ' from ' + u.hostname));
      }
      let body = '';
      res.setEncoding('utf8');
      res.on('data', c => { if (body.length < 2e6) body += c; });
      res.on('end', () => resolve(body));
    });
    req.on('timeout', () => { req.destroy(); reject(new Error('Request timed out')); });
    req.on('error', reject);
  });
}

function downloadFile(urlStr, destPath, onProgress, redirects = 5) {
  return new Promise((resolve, reject) => {
    const u = new URL(urlStr);
    const mod = u.protocol === 'https:' ? https : http;
    const req = mod.get(u, { timeout: 60000, headers: { 'User-Agent': UA } }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && redirects > 0) {
        res.resume();
        return resolve(downloadFile(new URL(res.headers.location, u).toString(), destPath, onProgress, redirects - 1));
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error('Download failed with HTTP ' + res.statusCode));
      }
      const total = parseInt(res.headers['content-length'] || '0', 10) || 0;
      let bytes = 0;
      fs.mkdirSync(path.dirname(destPath), { recursive: true });
      const out = fs.createWriteStream(destPath);
      res.on('data', chunk => {
        bytes += chunk.length;
        if (onProgress) onProgress(bytes, total);
      });
      res.pipe(out);
      out.on('finish', () => out.close(() => resolve({ bytes, total })));
      out.on('error', err => { try { fs.unlinkSync(destPath); } catch (e) { } reject(err); });
    });
    req.on('timeout', () => { req.destroy(); reject(new Error('Download timed out')); });
    req.on('error', reject);
  });
}

async function resolveArchiveUrl() {
  const arch = process.arch === 'arm64' ? 'arm64' : 'amd64';
  const osDir = platform.isWin() ? 'windows' : platform.isMac() ? 'macos' : 'linux';
  const dirUrl = REPO_BASE + osDir + '/latest-stable/' + arch + '/';
  const html = await fetchText(dirUrl);
  const extRe = platform.isWin() ? /\.zip$/i : /\.tar\.gz$/i;
  const hrefs = [];
  const re = /href="([^"]+)"/gi;
  let m;
  while ((m = re.exec(html))) {
    const href = m[1];
    if (!href || href.startsWith('?') || href.startsWith('/') || href.includes('..')) continue;
    if (!extRe.test(href)) continue;
    if (/sha256|asc|sig|installer|combined/i.test(href)) continue;
    if (/^jellyfin[_-]/i.test(href)) hrefs.push(href);
  }
  if (!hrefs.length) {
    throw new Error('No portable Jellyfin archive found at ' + dirUrl);
  }
  hrefs.sort();
  const pick = hrefs[hrefs.length - 1];
  const vm = /jellyfin[_-](\d+\.\d+\.\d+(?:-[a-z0-9.]+)?)/i.exec(pick);
  return {
    url: new URL(pick, dirUrl).toString(),
    filename: pick,
    version: vm ? vm[1] : 'latest'
  };
}

function install() {
  if (installJob.active) {
    return { ok: true, alreadyInstalling: true, install: { ...installJob } };
  }
  if (!net.on()) {
    return { error: 'Internet access is off. Turn on internet access to download Jellyfin from repo.jellyfin.org / GitHub.' };
  }
  installJob = { active: true, phase: 'Checking latest Jellyfin release…', pct: 2, bytes: 0, total: 0, version: '', error: '', done: false };

  (async () => {
    const tmpArchive = path.join(ROOT, 'runtime', '.jellyfin-download' + (platform.isWin() ? '.zip' : '.tar.gz'));
    try {
      stop();
      const target = await resolveArchiveUrl();
      installJob.version = target.version;
      installJob.phase = 'Downloading Jellyfin ' + target.version + '…';
      installJob.pct = 5;

      await downloadFile(target.url, tmpArchive, (bytes, total) => {
        installJob.bytes = bytes;
        installJob.total = total;
        installJob.pct = total > 0 ? Math.min(82, Math.max(5, Math.round((bytes / total) * 77) + 5)) : 40;
      });

      installJob.phase = 'Extracting Jellyfin ' + target.version + '…';
      installJob.pct = 86;
      fs.rmSync(RUNTIME_DIR, { recursive: true, force: true });
      fs.mkdirSync(RUNTIME_DIR, { recursive: true });
      platform.extractArchive(tmpArchive, RUNTIME_DIR);
      try { fs.unlinkSync(tmpArchive); } catch (e) { }

      const bin = findInRuntime();
      if (!bin) {
        throw new Error('Archive extracted, but jellyfin executable was not found inside runtime/jellyfin.');
      }
      if (!platform.isWin()) {
        try { fs.chmodSync(bin, 0o755); } catch (e) { }
      }
      installJob.phase = 'Installed Jellyfin ' + target.version;
      installJob.pct = 100;
      installJob.done = true;
      installJob.active = false;
    } catch (e) {
      try { fs.unlinkSync(tmpArchive); } catch (x) { }
      installJob.error = String(e.message || e);
      installJob.phase = 'Install failed';
      installJob.active = false;
    }
  })();

  return { ok: true, started: true, install: { ...installJob } };
}

function setActiveUrl(rawUrl) {
  const url = normalizeServerUrl(rawUrl);
  if (!url) return { error: 'Enter a valid http:// or https:// Jellyfin server address.' };
  const cfg = readConfig();
  cfg.activeUrl = url;
  writeConfig(cfg);
  return { ok: true, activeUrl: url };
}

function addServer(name, rawUrl) {
  const url = normalizeServerUrl(rawUrl);
  if (!url) return { error: 'Enter a valid http:// or https:// Jellyfin server address.' };
  const cfg = readConfig();
  const label = clean(name || new URL(url).host, 60) || 'Jellyfin Server';
  const id = 'jf-' + Math.random().toString(36).slice(2, 10);
  const existing = cfg.servers.find(s => s.url === url);
  if (existing) {
    existing.name = label;
  } else {
    cfg.servers.push({ id, name: label, url, addedAt: Date.now() });
  }
  cfg.activeUrl = url;
  writeConfig(cfg);
  return { ok: true, activeUrl: url, servers: cfg.servers };
}

function removeServer(idOrUrl) {
  const cfg = readConfig();
  const k = clean(idOrUrl, 400);
  cfg.servers = cfg.servers.filter(s => s.id !== k && s.url !== k);
  if (cfg.activeUrl === k) cfg.activeUrl = DEFAULT_URL;
  writeConfig(cfg);
  return { ok: true, activeUrl: cfg.activeUrl, servers: cfg.servers };
}

async function handle(url, req, res, json, jbody) {
  if (url === '/api/jellyfin/status') {
    json(res, 200, await status());
    return true;
  }
  if (url === '/api/jellyfin/install' && req.method === 'POST') {
    json(res, 200, install());
    return true;
  }
  if (url === '/api/jellyfin/start' && req.method === 'POST') {
    json(res, 200, await start());
    return true;
  }
  if (url === '/api/jellyfin/stop' && req.method === 'POST') {
    json(res, 200, stop());
    return true;
  }
  if (url === '/api/jellyfin/config' && req.method === 'POST') {
    const b = await jbody(req, 1e4);
    if (b.action === 'add') json(res, 200, addServer(b.name, b.url));
    else if (b.action === 'remove') json(res, 200, removeServer(b.id || b.url));
    else json(res, 200, setActiveUrl(b.url || DEFAULT_URL));
    return true;
  }
  if (url === '/api/jellyfin/open' && req.method === 'POST') {
    const b = await jbody(req, 1e4);
    const target = normalizeServerUrl(b.url) || readConfig().activeUrl || DEFAULT_URL;
    try { platform.openExternal(target); json(res, 200, { ok: true, url: target }); }
    catch (e) { json(res, 200, { error: 'Could not open browser: ' + e.message }); }
    return true;
  }
  return false;
}

module.exports = {
  PORT,
  DEFAULT_URL,
  FRAME_SRC,
  GITHUB_URL,
  status,
  install,
  start,
  stop,
  setActiveUrl,
  addServer,
  removeServer,
  handle
};
