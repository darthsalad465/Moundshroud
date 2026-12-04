// Tor for the OPSEC Bible's official source, which is only reachable as an onion service.
//   - startTor() runs Tor Browser's own tor.exe with no window, a private data folder and a free SOCKS port, and resolves once
//     Tor prints "Bootstrapped 100%". __OwningControllerProcess makes Tor exit by itself if Moundshroud goes away.
//   - socksGet() sends one plain HTTP GET through that SOCKS port. The host name goes to Tor (SOCKS5 domain address), so an
//     onion name is never looked up by this PC's DNS.
// Nothing here opens a window or a browser.
const fs = require('fs'), path = require('path'), net = require('net'), http = require('http'), cp = require('child_process');
const platform = require('./platform');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:128.0) Gecko/20100101 Firefox/128.0';

const torExe = root => {
  if (platform.isWin()) {
    const p = path.join(root, 'tor-browser', 'Browser', 'TorBrowser', 'Tor', 'tor.exe');
    return fs.existsSync(p) ? p : null;
  }
  if (platform.isMac()) {
    const cands = [
      path.join(root, 'tor-browser', 'Tor Browser.app', 'Contents', 'MacOS', 'Tor', 'tor'),
      '/Applications/Tor Browser.app/Contents/MacOS/Tor/tor',
      '/opt/homebrew/bin/tor',
      '/usr/local/bin/tor',
      platform.which('tor')
    ].filter(Boolean);
    for (const p of cands) { if (fs.existsSync(p)) return p; }
    return null;
  }
  const cands = [
    path.join(root, 'tor-browser', 'Browser', 'TorBrowser', 'Tor', 'tor'),
    path.join(root, 'tor-browser', 'tor-browser', 'Browser', 'TorBrowser', 'Tor', 'tor'),
    platform.which('tor')
  ].filter(Boolean);
  for (const p of cands) { if (fs.existsSync(p)) return p; }
  return null;
};

const freePort = () => new Promise((res, rej) => { const s = net.createServer(); s.unref(); s.on('error', rej); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });

/* open a TCP stream to host:port through the SOCKS5 proxy on 127.0.0.1:socksPort */
function socksConnect(socksPort, host, port, timeout) {
  return new Promise((res, rej) => {
    const c = net.connect(socksPort, '127.0.0.1');
    let step = 0, buf = Buffer.alloc(0);
    const fail = e => { c.destroy(); rej(e instanceof Error ? e : new Error(e)); };
    c.setTimeout(timeout, () => fail('Tor did not answer in time'));
    c.on('error', fail);
    c.on('connect', () => c.write(Buffer.from([5, 1, 0])));
    const onData = d => {
      buf = Buffer.concat([buf, d]);
      if (step === 0) {
        if (buf.length < 2) return;
        if (buf[0] !== 5 || buf[1] !== 0) return fail('the Tor proxy refused the connection');
        buf = buf.slice(2); step = 1;
        const h = Buffer.from(host);
        if (h.length > 255) return fail('host name too long');
        c.write(Buffer.concat([Buffer.from([5, 1, 0, 3, h.length]), h, Buffer.from([port >> 8, port & 255])]));
      }
      if (step === 1) {
        if (buf.length < 5) return;
        if (buf[1] !== 0) return fail('Tor could not reach ' + host + ' (SOCKS error ' + buf[1] + ')');
        const need = buf[3] === 1 ? 10 : buf[3] === 4 ? 22 : 7 + buf[4];
        if (buf.length < need) return;
        c.removeListener('data', onData); c.setTimeout(0);
        if (buf.length > need) c.unshift(buf.slice(need));
        res(c);
      }
    };
    c.on('data', onData);
  });
}

/* one GET through Tor; plain http only (onion services), 200 required, body capped */
async function socksGet(socksPort, url, cap, timeout = 120000) {
  const u = new URL(url);
  if (u.protocol !== 'http:') throw new Error('only http addresses go through Tor here');
  const sock = await socksConnect(socksPort, u.hostname, Number(u.port) || 80, Math.min(timeout, 90000));
  return new Promise((res, rej) => {
    const req = http.request({ host: u.hostname, port: Number(u.port) || 80, path: u.pathname + u.search, method: 'GET', createConnection: () => sock,
      headers: { 'User-Agent': UA, 'Accept': '*/*', 'Accept-Encoding': 'identity', 'Connection': 'close' } }, r => {
      if (r.statusCode !== 200) { r.resume(); return rej(Object.assign(new Error('HTTP ' + r.statusCode + ' from ' + u.hostname.slice(0, 12) + '…'), { code: r.statusCode })); }
      const parts = []; let n = 0;
      r.on('data', d => { n += d.length; if (cap && n > cap) { req.destroy(); rej(new Error('the reply was too big')); } else parts.push(d); });
      r.on('end', () => r.complete ? res(Buffer.concat(parts)) : rej(new Error('the download broke off')));
      r.on('aborted', () => rej(new Error('the download broke off')));
      r.on('error', rej);
    });
    req.setTimeout(timeout, () => req.destroy(new Error('Tor was too slow')));
    req.on('error', rej);
    req.end();
  });
}

/* start a hidden Tor; pre = arguments placed before Tor's own (tests run a stand-in script with process.execPath) */
async function startTor({ exe, dataDir, timeout = 90000, pre = [], onSpawn } = {}) {
  if (!exe) throw new Error('Tor Browser is not installed');
  fs.mkdirSync(dataDir, { recursive: true });
  const port = await freePort(), dir = path.dirname(exe);
  const args = pre.concat(['--SocksPort', String(port), '--DataDirectory', dataDir]);
  const geo = [path.join(dir, 'geoip'), path.join(dir, '..', 'Data', 'Tor', 'geoip'), path.join(dir, '..', '..', 'Resources', 'TorBrowser', 'Tor', 'geoip')].find(p => fs.existsSync(p));
  const geo6 = [path.join(dir, 'geoip6'), path.join(dir, '..', 'Data', 'Tor', 'geoip6'), path.join(dir, '..', '..', 'Resources', 'TorBrowser', 'Tor', 'geoip6')].find(p => fs.existsSync(p));
  if (platform.isWin()) {
    args.push('--GeoIPFile', path.join(dir, 'geoip'), '--GeoIPv6File', path.join(dir, 'geoip6'));
  } else {
    if (geo) args.push('--GeoIPFile', geo);
    if (geo6) args.push('--GeoIPv6File', geo6);
  }
  args.push('--__OwningControllerProcess', String(process.pid), '--Log', 'notice stdout');
  const env = Object.assign({}, process.env);
  if (platform.isMac()) env.DYLD_LIBRARY_PATH = dir + (env.DYLD_LIBRARY_PATH ? ':' + env.DYLD_LIBRARY_PATH : '');
  else if (!platform.isWin()) env.LD_LIBRARY_PATH = dir + (env.LD_LIBRARY_PATH ? ':' + env.LD_LIBRARY_PATH : '');
  const child = cp.spawn(exe, args, { cwd: dir, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'], env });
  try { onSpawn && onSpawn(child); } catch (e) { }
  const stop = () => { try { child.kill(); } catch (e) { } try { platform.killTree(child); } catch (e) { } };
  return new Promise((res, rej) => {
    let done = false, out = '';
    const timer = setTimeout(() => { if (done) return; done = true; stop(); rej(new Error('Tor did not connect within ' + Math.round(timeout / 1000) + ' s')); }, timeout);
    child.stdout.on('data', d => {
      out = (out + d.toString()).slice(-4000);
      if (!done && /Bootstrapped 100%/.test(out)) { done = true; clearTimeout(timer); res({ port, pid: child.pid, stop }); }
    });
    child.on('error', e => { if (done) return; done = true; clearTimeout(timer); rej(new Error('Tor could not start: ' + e.message)); });
    child.on('exit', code => { if (done) return; done = true; clearTimeout(timer); rej(new Error('Tor stopped before it connected (code ' + code + ')')); });
  });
}

module.exports = { torExe, startTor, socksGet, UA };
