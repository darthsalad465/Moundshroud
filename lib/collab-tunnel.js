'use strict';

// Starts and monitors the transport used to connect collaboration peers across networks.
const { createHash, randomBytes } = require('node:crypto');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { setTimeout: delay } = require('node:timers/promises');
const fs = require('node:fs/promises');
const path = require('node:path');
const platform = require('./platform');
const { createRelay, RELAY_PROTOCOL } = require('./collab-relay');

// Upstream release checksums. The binary is installed only when a user hosts
// a room without supplying an existing public relay.
const VERSION = '2026.11.2';
const BINARIES = {
  'win32-x64': ['cloudflared-windows-amd64.exe', '555b46c85582461d189cac30d14ad05480d612613801be9f110b8ce08c5b2113'],
  'win32-ia32': ['cloudflared-windows-386.exe', '272154d4b8a83a2a9bd55502ab27e721838c42772396751eb5a5fc4739c9f23a'],
  'linux-x64': ['cloudflared-linux-amd64', '56f13335143ec0e22772963290683a84a04114a35ec64cbc794a4d39ff9bb8cf'],
  'linux-arm64': ['cloudflared-linux-arm64', '04a7b7f08bce85d56b26ffe1fdbfbb21a074495a363d16f0783c40e25b5c5281']
};
const MAX_BINARY = 100 * 1024 * 1024;
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

async function macTunnelBinary(dir, signal) {
  const installed = platform.which('cloudflared', ['/opt/homebrew/bin', '/usr/local/bin']);
  if (installed) return installed;
  const archName = process.arch === 'arm64' ? 'arm64' : process.arch === 'x64' ? 'amd64' : '';
  if (!archName) throw new Error('Automatic relay setup is unavailable on this platform. Enter a public HTTPS relay.');
  const asset = 'cloudflared-darwin-' + archName + '.tgz';
  const file = path.join(dir, VERSION + '-cloudflared-darwin-' + archName);
  const existing = await fs.stat(file).catch(() => null);
  if (existing && existing.isFile()) {
    await fs.chmod(file, 0o700).catch(() => {});
    return file;
  }
  const response = await fetch('https://github.com/cloudflare/cloudflared/releases/download/' + VERSION + '/' + asset, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(90_000)])
  });
  if (!response.ok || !response.body) throw new Error('Cloudflare’s relay helper download failed (HTTP ' + response.status + ').');
  let size = 0;
  const parts = [];
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > MAX_BINARY) throw new Error('The relay helper download is too large.');
    parts.push(chunk);
  }
  const bytes = Buffer.concat(parts);
  await fs.mkdir(dir, { recursive: true });
  const id = randomBytes(8).toString('hex');
  const tempArchive = path.join(dir, 'cloudflared.' + id + '.tgz');
  const tempExtract = path.join(dir, 'cloudflared-extract-' + id);
  try {
    await fs.writeFile(tempArchive, bytes, { mode: 0o600, flag: 'wx', signal });
    await platform.extractArchive(tempArchive, tempExtract, { timeout: 90_000 });
    const extracted = path.join(tempExtract, 'cloudflared');
    await fs.chmod(extracted, 0o700);
    await fs.rename(extracted, file);
  } finally {
    await fs.rm(tempArchive, { force: true }).catch(() => {});
    await fs.rm(tempExtract, { recursive: true, force: true }).catch(() => {});
  }
  return file;
}

async function tunnelBinary(dir, signal) {
  if (platform.isMac()) return macTunnelBinary(dir, signal);
  const entry = BINARIES[process.platform + '-' + process.arch];
  if (!entry) throw new Error('Automatic relay setup is unavailable on this platform. Enter a public HTTPS relay.');
  const [asset, checksum] = entry;
  const file = path.join(dir, VERSION + '-' + asset);
  const existing = await fs.readFile(file).catch(error => { if (error.code !== 'ENOENT') throw error; });
  if (existing && sha256(existing) === checksum) {
    if (!platform.isWin()) await fs.chmod(file, 0o700).catch(() => {});
    return file;
  }
  const response = await fetch('https://github.com/cloudflare/cloudflared/releases/download/' + VERSION + '/' + asset, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(90_000)])
  });
  if (!response.ok || !response.body) throw new Error('Cloudflare’s relay helper download failed (HTTP ' + response.status + ').');
  let size = 0;
  const parts = [];
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > MAX_BINARY) throw new Error('The relay helper download is too large.');
    parts.push(chunk);
  }
  const bytes = Buffer.concat(parts);
  if (sha256(bytes) !== checksum) throw new Error('The relay helper failed its checksum check.');
  await fs.mkdir(dir, { recursive: true });
  const temp = file + '.' + randomBytes(8).toString('hex') + '.tmp';
  try {
    await fs.writeFile(temp, bytes, { mode: 0o700, flag: 'wx', signal });
    await fs.rename(temp, file);
  } finally { await fs.rm(temp, { force: true }); }
  return file;
}

// Cloudflare can print the URL before the connector can serve requests. Check
// reachability before releasing an invitation that someone else will paste.
async function waitForRelay(origin, signal) {
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(28_000)]);
  let reason;
  while (!deadline.aborted) {
    try {
      const response = await fetch(origin + '/health', {
        redirect: 'error', signal: AbortSignal.any([deadline, AbortSignal.timeout(3500)])
      });
      if (response.ok && (await response.json())?.protocol === RELAY_PROTOCOL) return;
      await response.body?.cancel().catch(() => {});
      reason = 'HTTP ' + response.status;
    } catch (error) { reason = error.cause?.code || error.message; }
    await delay(900, undefined, { signal: deadline }).catch(() => {});
  }
  signal.throwIfAborted();
  throw Object.assign(new Error('The temporary relay did not become reachable (' + (reason || 'timeout') + '). Try again or use a public HTTPS relay.'), {
    retryable: reason === 'ENOTFOUND' || reason === 'EAI_AGAIN'
  });
}

async function openTunnel(binary, dir, config, signal) {
  const creationKey = randomBytes(32).toString('base64url');
  const relay = createRelay({ maxRooms: 1, creationKey });
  let child;
  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    relay.close();
    relay.closeAllConnections();
    if (child) platform.killTree(child);
  }
  try {
    signal.throwIfAborted();
    relay.listen(0, '127.0.0.1');
    await once(relay, 'listening', { signal });
    const localOrigin = 'http://127.0.0.1:' + relay.address().port;
    child = spawn(binary, ['tunnel', '--config', config, '--no-autoupdate', '--metrics', '127.0.0.1:0', '--url', localOrigin], platform.spawnOpts({
      stdio: ['ignore', 'ignore', 'pipe'], cwd: dir
    }));
    child.once('exit', close);
    const origin = await new Promise((resolve, reject) => {
      let tail = '';
      const deadline = AbortSignal.any([signal, AbortSignal.timeout(35_000)]);
      const timeout = () => finish(new Error('Could not start the temporary relay. The network may block Cloudflare Tunnel.'));
      const exited = () => finish(new Error('The temporary relay helper stopped. Try a public HTTPS relay.'));
      const read = chunk => {
        tail = (tail + chunk).slice(-8192);
        const match = tail.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/);
        if (match) finish(null, match[0]);
      };
      function finish(error, url) {
        deadline.removeEventListener('abort', timeout);
        child.stderr.off('data', read);
        child.off('exit', exited);
        // Drain remaining connector logs without retaining connection details.
        child.stderr.resume();
        if (error) reject(error); else resolve(url);
      }
      child.stderr.on('data', read);
      child.once('error', finish);
      child.once('exit', exited);
      deadline.addEventListener('abort', timeout, { once: true });
      if (deadline.aborted) timeout();
    });
    await waitForRelay(origin, signal);
    return { origin, localOrigin, creationKey, close, isClosed: () => closed };
  } catch (error) { close(); throw error; }
}

async function provision(data, signal) {
  const dir = path.join(data, 'collab-tools');
  const binary = await tunnelBinary(dir, signal);
  const config = path.join(dir, 'quick-tunnel.yml');
  await fs.writeFile(config, '{}\n', { signal });
  try { return await openTunnel(binary, dir, config, signal); }
  catch (error) {
    if (!error.retryable) throw error;
    return openTunnel(binary, dir, config, signal);
  }
}

const os = require('node:os');
const isTailscaleIp = ip => /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}$/.test(String(ip || ''));
const isPrivateLanIp = ip => /^(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})$/.test(String(ip || ''));

function networkInfo() {
  let tailscaleIp = '', lanIp = '';
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    if (/^(lo|docker|br-|veth|virbr|wsl|hyper-v)/i.test(name)) continue;
    for (const a of list || []) {
      if (a.family !== 'IPv4' || a.internal) continue;
      if (!tailscaleIp && isTailscaleIp(a.address)) tailscaleIp = a.address;
      else if (!lanIp && isPrivateLanIp(a.address) && !isTailscaleIp(a.address)) lanIp = a.address;
    }
  }
  const tailscaleInstalled = platform.isWin()
    ? (require('node:fs').existsSync('C:\\Program Files\\Tailscale\\tailscale.exe') || !!platform.which('tailscale'))
    : !!platform.which('tailscale', ['/opt/homebrew/bin', '/usr/local/bin', '/Applications/Tailscale.app/Contents/MacOS']);
  const installHint = platform.isWin()
    ? 'winget install Tailscale.Tailscale'
    : platform.isMac()
      ? 'brew install --cask tailscale'
      : 'curl -fsSL https://tailscale.com/install.sh | sh';
  return { tailscaleInstalled, tailscaleIp, lanIp, installHint };
}

async function provisionDirect(mode, signal) {
  const net = networkInfo();
  const bindIp = mode === 'tailscale' ? net.tailscaleIp : net.lanIp;
  if (!bindIp) {
    throw new Error(mode === 'tailscale'
      ? 'Tailscale is not connected on this device. Start Tailscale (or switch to Local Wi-Fi / LAN or Internet).'
      : 'No local Wi-Fi/LAN IPv4 address was found on this device.');
  }
  const creationKey = randomBytes(32).toString('base64url');
  const relay = createRelay({ maxRooms: 1, creationKey });
  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    try { relay.close(); relay.closeAllConnections(); } catch { }
  }
  try {
    if (signal) signal.throwIfAborted();
    relay.listen(0, bindIp);
    await once(relay, 'listening', signal ? { signal } : undefined);
    const origin = 'http://' + bindIp + ':' + relay.address().port;
    return { origin, localOrigin: origin, creationKey, direct: true, mode, bindIp, close, isClosed: () => closed };
  } catch (error) { close(); throw error; }
}

module.exports = { provision, provisionDirect, networkInfo, isTailscaleIp, isPrivateLanIp };
