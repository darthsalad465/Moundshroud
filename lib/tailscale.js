// Built-in Tailscale manager: detects bundled (runtime/tailscale) or system Tailscale,
// can download/bundle static Tailscale binaries into runtime/tailscale, starts userspace
// tailscaled when bundled (zero admin/root required), connects/disconnects, lists tailnet peers,
// and routes directly to a friend or group's Tailscale IP when in Tailscale mode.
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const cp = require('child_process');
const platform = require('./platform');

const ROOT = path.resolve(__dirname, '..');
const TS_DIR = path.join(ROOT, 'runtime', 'tailscale');
const TS_VERSION = '1.82.5';
const isTsIp = ip => /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}$/.test(String(ip || ''));

let daemon = null;
let installJob = { running: false, status: '', error: '' };

function bundledCli() {
  const candidates = [
    path.join(TS_DIR, platform.exe('tailscale')),
    path.join(TS_DIR, 'bin', platform.exe('tailscale'))
  ];
  for (const p of candidates) if (fs.existsSync(p)) return p;
  return '';
}
function bundledDaemon() {
  const candidates = [
    path.join(TS_DIR, platform.exe('tailscaled')),
    path.join(TS_DIR, 'bin', platform.exe('tailscaled'))
  ];
  for (const p of candidates) if (fs.existsSync(p)) return p;
  return '';
}
function systemCli() {
  if (platform.isWin()) {
    const p = 'C:\\Program Files\\Tailscale\\tailscale.exe';
    if (fs.existsSync(p)) return p;
  }
  return platform.which('tailscale', ['/opt/homebrew/bin', '/usr/local/bin', '/Applications/Tailscale.app/Contents/MacOS', '/usr/bin']) || '';
}
function cliPath() { return bundledCli() || systemCli(); }
function sockPath(dataDir) {
  const dir = path.join(dataDir || path.join(ROOT, 'data'), 'tailscale');
  return path.join(dir, 'tailscaled.sock');
}
function cliArgs(baseArgs, dataDir) {
  if (bundledCli() && !systemCli()) {
    return ['--socket=' + sockPath(dataDir), ...baseArgs];
  }
  return baseArgs;
}

function runCli(args, dataDir, timeout = 8000) {
  const bin = cliPath();
  if (!bin) return Promise.resolve({ ok: false, error: 'Tailscale is not installed.' });
  return new Promise(resolve => {
    cp.execFile(bin, cliArgs(args, dataDir), { windowsHide: true, timeout, maxBuffer: 4e6 }, (err, out, errOut) => {
      if (err) return resolve({ ok: false, out: String(out || ''), err: String(errOut || err.message || '') });
      resolve({ ok: true, out: String(out || ''), err: String(errOut || '') });
    });
  });
}

function interfaceTsIp() {
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.family === 'IPv4' && !a.internal && isTsIp(a.address)) return a.address;
    }
  }
  return '';
}

async function ensureUserspaceDaemon(dataDir) {
  const dBin = bundledDaemon();
  if (!dBin || systemCli()) return true;
  if (daemon && daemon.exitCode === null) return true;
  const stateDir = path.join(dataDir || path.join(ROOT, 'data'), 'tailscale');
  fs.mkdirSync(stateDir, { recursive: true });
  const sock = sockPath(dataDir);
  try { if (fs.existsSync(sock)) fs.unlinkSync(sock); } catch { }
  daemon = cp.spawn(dBin, [
    '--tun=userspace-networking',
    '--statedir=' + stateDir,
    '--socket=' + sock
  ], platform.spawnOpts({ stdio: 'ignore' }));
  daemon.on('exit', () => { daemon = null; });
  await new Promise(r => setTimeout(r, 900));
  return true;
}

async function status(dataDir) {
  const bundled = Boolean(bundledCli());
  const installed = Boolean(cliPath());
  const ifaceIp = interfaceTsIp();
  const base = {
    installed,
    bundled,
    running: false,
    connected: Boolean(ifaceIp),
    backendState: ifaceIp ? 'Running' : (installed ? 'Stopped' : 'NotInstalled'),
    selfIp: ifaceIp,
    selfHost: '',
    tailnet: '',
    authUrl: '',
    peers: [],
    installing: installJob.running,
    installStatus: installJob.status,
    installError: installJob.error
  };
  if (!installed) return base;
  const r = await runCli(['status', '--json'], dataDir, 5000);
  if (!r.ok || !r.out.trim()) return base;
  try {
    const j = JSON.parse(r.out);
    const st = String(j.BackendState || '');
    const selfIps = (j.Self && Array.isArray(j.Self.TailscaleIPs)) ? j.Self.TailscaleIPs : [];
    const selfIp = selfIps.find(isTsIp) || ifaceIp || '';
    const peers = [];
    for (const p of Object.values(j.Peer || {})) {
      const ip = (Array.isArray(p.TailscaleIPs) ? p.TailscaleIPs : []).find(isTsIp) || '';
      if (!ip) continue;
      peers.push({
        id: String(p.ID || ip),
        name: String(p.HostName || p.DNSName || ip).replace(/\.$/, ''),
        dnsName: String(p.DNSName || '').replace(/\.$/, ''),
        ip,
        online: Boolean(p.Online),
        os: String(p.OS || '')
      });
    }
    peers.sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name));
    return {
      ...base,
      running: st === 'Running' || st === 'NeedsLogin',
      connected: st === 'Running' && Boolean(selfIp),
      backendState: st || base.backendState,
      selfIp,
      selfHost: String((j.Self && j.Self.HostName) || ''),
      tailnet: String((j.CurrentTailnet && j.CurrentTailnet.Name) || ''),
      authUrl: String(j.AuthURL || ''),
      peers
    };
  } catch {
    return base;
  }
}

async function connect(dataDir) {
  if (!cliPath()) {
    return { ok: false, error: 'Tailscale is not installed yet. Click "Install Bundled Tailscale" first.' };
  }
  await ensureUserspaceDaemon(dataDir);
  const r = await runCli(['up', '--accept-routes', '--timeout=12s'], dataDir, 15000);
  const combined = (r.out + '\n' + r.err).trim();
  const urlMatch = combined.match(/https:\/\/login\.tailscale\.com\/[^\s]+/);
  const st = await status(dataDir);
  if (urlMatch && !st.connected) {
    return { ok: true, needsLogin: true, authUrl: urlMatch[0], status: st };
  }
  if (!st.connected && !r.ok) {
    return { ok: false, error: combined.slice(0, 240) || 'Could not bring Tailscale online.', status: st };
  }
  return { ok: true, connected: st.connected, selfIp: st.selfIp, status: st };
}

async function disconnect(dataDir) {
  if (!cliPath()) return { ok: true, connected: false };
  await runCli(['down'], dataDir, 8000);
  const st = await status(dataDir);
  return { ok: true, connected: st.connected, status: st };
}

async function routeTo(targetIp, dataDir) {
  const ip = String(targetIp || '').trim();
  if (!isTsIp(ip)) return { ok: false, error: 'Target must be a valid Tailscale IP (100.64.0.0/10).' };
  let st = await status(dataDir);
  if (!st.installed) return { ok: false, error: 'Install or connect Tailscale first to route to ' + ip + '.' };
  if (!st.connected) {
    const conn = await connect(dataDir);
    if (!conn.ok || conn.needsLogin) return conn;
    st = conn.status;
  }
  const ping = await runCli(['ping', '--c=1', '--timeout=4s', ip], dataDir, 6000);
  const direct = /via\s+\d+\.\d+\.\d+\.\d+/i.test(ping.out);
  const relay = /via\s+DERP/i.test(ping.out);
  const msMatch = ping.out.match(/in\s+(\d+(?:\.\d+)?\s*ms)/i);
  return {
    ok: true,
    targetIp: ip,
    selfIp: st.selfIp,
    reachable: ping.ok,
    mode: direct ? 'direct-p2p' : relay ? 'derp-encrypted' : 'tailnet',
    latency: msMatch ? msMatch[1] : '',
    summary: ping.ok
      ? ('Routed to ' + ip + (msMatch ? ' (' + msMatch[1] + ')' : '') + (direct ? ' · direct P2P' : ''))
      : ('Tailscale connected (' + st.selfIp + '); waiting for ' + ip + ' to come online.')
  };
}

async function installBundled() {
  if (installJob.running) return { ok: true, running: true, status: installJob.status };
  if (platform.isWin() || platform.isMac()) {
    const url = platform.isWin()
      ? 'https://pkgs.tailscale.com/stable/tailscale-setup-latest.exe'
      : 'https://pkgs.tailscale.com/stable/Tailscale-latest-macos.zip';
    if (platform.isWin()) {
      platform.open('https://tailscale.com/download/windows');
      return { ok: true, openedDownload: true, status: 'Opened official Tailscale download (or run: winget install Tailscale.Tailscale).' };
    }
  }
  installJob = { running: true, status: 'Downloading static Tailscale package…', error: '' };
  const arch = process.arch === 'arm64' ? 'arm64' : 'amd64';
  const asset = platform.isLinux()
    ? ('tailscale_' + TS_VERSION + '_' + arch + '.tgz')
    : ('Tailscale-latest-macos.zip');
  const url = 'https://pkgs.tailscale.com/stable/' + asset;
  const tmpFile = path.join(os.tmpdir(), 'ms-' + asset);
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(120_000) });
    if (!res.ok) throw new Error('Tailscale download failed (HTTP ' + res.status + ').');
    const buf = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(tmpFile, buf);
    installJob.status = 'Extracting Tailscale into runtime/tailscale…';
    const extractTmp = path.join(os.tmpdir(), 'ms-ts-ext-' + Date.now());
    await platform.extractArchive(tmpFile, extractTmp);
    fs.mkdirSync(TS_DIR, { recursive: true });
    const walkCopy = dir => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) walkCopy(full);
        else if (/^tailscaled?(\.exe)?$/i.test(e.name)) {
          const dst = path.join(TS_DIR, e.name);
          fs.copyFileSync(full, dst);
          if (!platform.isWin()) { try { fs.chmodSync(dst, 0o755); } catch { } }
        }
      }
    };
    walkCopy(extractTmp);
    try { fs.rmSync(extractTmp, { recursive: true, force: true }); } catch { }
    try { fs.unlinkSync(tmpFile); } catch { }
    installJob = { running: false, status: 'Bundled Tailscale ready in runtime/tailscale.', error: '' };
    return { ok: true, installed: Boolean(bundledCli()), status: installJob.status };
  } catch (e) {
    installJob = { running: false, status: '', error: String(e && e.message || e) };
    return { ok: false, error: installJob.error };
  }
}

function stop() {
  if (daemon) { platform.killTree(daemon); daemon = null; }
}

module.exports = { status, connect, disconnect, routeTo, installBundled, stop, isTsIp, TS_DIR };
