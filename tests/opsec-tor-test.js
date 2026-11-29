// OPSEC Bible over Tor (lib/opsec-tor.js): a GET through SOCKS5 that hands the host name to the proxy (so .onion names are
// resolved by Tor), the size cap, and starting and stopping a hidden Tor. A small SOCKS5 server and a stand-in Tor
// (a Node script that prints Tor's "Bootstrapped 100%" line) take the place of the real ones.
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), net = require('net');

const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return false; } };
const wait = ms => new Promise(r => setTimeout(r, ms));
const errOf = async f => { try { await f(); return ''; } catch (e) { return e.message || String(e); } };

module.exports = async ok => {
  const T = require(path.join(__dirname, '..', 'lib', 'opsec-tor.js'));
  const src = fs.readFileSync(path.join(__dirname, '..', 'lib', 'opsec-tor.js'), 'utf8');

  const web = http.createServer((q, s) => { if (q.url === '/big') { s.writeHead(200); s.end('x'.repeat(5000)); } else { s.writeHead(200, { 'Transfer-Encoding': 'chunked' }); s.write('h'); s.end('i'); } });
  await new Promise(r => web.listen(0, '127.0.0.1', r));
  let seenHost = '';
  const socks = net.createServer(c => {
    c.once('data', () => {
      c.write(Buffer.from([5, 0]));
      c.once('data', d => {
        const len = d[4]; seenHost = d.slice(5, 5 + len).toString();
        const up = net.connect(web.address().port, '127.0.0.1', () => { c.write(Buffer.from([5, 0, 0, 1, 127, 0, 0, 1, 0, 0])); c.pipe(up); up.pipe(c); });
        up.on('error', () => c.destroy());
      });
    });
    c.on('error', () => { });
  });
  await new Promise(r => socks.listen(0, '127.0.0.1', r));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'opsect-'));
  try {
    const body = (await T.socksGet(socks.address().port, 'http://abc.onion/hello', 1000)).toString();
    ok('opsec tor: GET through SOCKS5 with the host name sent to the proxy', body === 'hi' && seenHost === 'abc.onion', body + ' ' + seenHost);
    const e1 = await errOf(() => T.socksGet(socks.address().port, 'http://abc.onion/big', 1000));
    ok('opsec tor: a reply over the cap is refused', /too big/.test(e1), e1);

    const good = path.join(tmp, 'tor-ok.js'), bad = path.join(tmp, 'tor-stuck.js');
    fs.writeFileSync(good, "setTimeout(() => console.log('Nov 28 [notice] Bootstrapped 100% (done): Done'), 300); setInterval(() => {}, 1000);");
    fs.writeFileSync(bad, "console.log('Bootstrapped 10%'); setInterval(() => {}, 1000);");
    const t = await T.startTor({ exe: process.execPath, pre: [good], dataDir: path.join(tmp, 'd1'), timeout: 5000 });
    ok('opsec tor: start waits for 100% and reports a port', t.port > 0 && t.pid > 0);
    const pid = t.pid; t.stop(); await wait(800);
    ok('opsec tor: stop leaves no process', !alive(pid));
    let pid2 = 0;
    const e2 = await errOf(async () => { const p = T.startTor({ exe: process.execPath, pre: [bad], dataDir: path.join(tmp, 'd2'), timeout: 1200, onSpawn: c => { pid2 = c.pid; } }); await p; });
    await wait(500);
    ok('opsec tor: a tor that never connects gives a plain error', /did not connect/.test(e2) && pid2 > 0 && !alive(pid2), e2);
    ok('opsec tor: runs hidden and exits with Moundshroud', /windowsHide: true/.test(src) && /__OwningControllerProcess/.test(src));
    ok('opsec tor: finds Tor Browser or says it is missing', T.torExe(tmp) === null);
  } finally { web.close(); socks.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
};
