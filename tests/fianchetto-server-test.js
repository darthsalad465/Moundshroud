// Fianchetto mode, server side: lib/fianchetto.js starts Leif's app as a hidden child server on its own port, shares one start
// between callers, moves to the next port when one is taken, and leaves no process behind when stopped. Starts a real child.
const path = require('path'), http = require('http'), fs = require('fs');

const get = port => new Promise(res => { const r = http.get({ host: '127.0.0.1', port, path: '/', timeout: 8000 }, x => { x.resume(); res(x.statusCode); }); r.on('error', () => res(0)); r.on('timeout', () => { r.destroy(); res(0); }); });
const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return false; } };
const wait = ms => new Promise(r => setTimeout(r, ms));

module.exports = async ok => {
  const F = require(path.join(__dirname, '..', 'lib', 'fianchetto.js'));
  const src = fs.readFileSync(path.join(__dirname, '..', 'lib', 'fianchetto.js'), 'utf8');
  ok('fianchetto server: the child is hidden and never opens a browser', /windowsHide: true/.test(src) && /CHESSAPP_NOOPEN: '1'/.test(src));
  ok('fianchetto server: books, downloads, engines and data point at Moundshroud folders', ['CHESSAPP_BOOKS', 'GETBOOKS_DIR', 'CHESSAPP_ENGINES', 'CHESSAPP_DATA'].every(k => src.includes(k)));
  ok('fianchetto server: his background study loop stays off', /CHESSAPP_NOSTUDY: '1'/.test(src));
  ok('fianchetto server: not running before anyone asks', !F.status().running);
  const srv = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8'), sf = fs.readFileSync(path.join(__dirname, '..', 'lib', 'chess-sf.js'), 'utf8');
  ok('fianchetto server: Moundshroud routes /api/fianchetto/ to it', /url\.startsWith\('\/api\/fianchetto\/'\) && await require\('\.\/lib\/fianchetto'\)\.handle/.test(srv));
  ok('fianchetto server: closing Moundshroud stops it', /function cleanup\(\) \{[\s\S]{0,4000}require\('\.\/lib\/fianchetto'\)\.stop\(\)/.test(srv));
  ok('fianchetto server: low power stops it', /setSuspended = v => \{[^\n]*require\('\.\/fianchetto'\)\.stop\(\)/.test(sf));
  ok('fianchetto server: PDF books are sent as PDF (the shelf shows them in the app)', /'\.pdf': 'application\/pdf'/.test(srv.slice(srv.indexOf('const MIME'), srv.indexOf('const MIME') + 2000)));
  ok('fianchetto server: the shelf can ask which books are gone', /url === '\/api\/chessbooks\/missing'/.test(srv));
  ok('fianchetto server: the app may frame exactly ports 47260 to 47269', F.PORTS.length === 10 && F.PORTS[0] === 47260 && F.FRAME_SRC.split(' ').length === 10 && /const FIANCHETTO_FRAMES = require\('\.\/lib\/fianchetto'\)\.FRAME_SRC;/.test(srv) && /frame-src[^;]*" \+ FIANCHETTO_FRAMES \+ "/.test(srv));
  {
    const dm = fs.readFileSync(path.join(__dirname, '..', 'desktop', 'main.js'), 'utf8'), m = /const FIANCHETTO_FRAMES = (.+?);/.exec(dm);
    const same = !!m && m[1] === "Array.from({ length: 10 }, (_, i) => 'http://127.0.0.1:' + (47260 + i)).join(' ')" && F.FRAME_SRC === Array.from({ length: 10 }, (_, i) => 'http://127.0.0.1:' + (47260 + i)).join(' ');
    ok('fianchetto server: the desktop app frames the same ports', same && /frame-src[^;]*" \+ FIANCHETTO_FRAMES \+ "/.test(dm));
  }
  ok('fianchetto server: in the desktop app the child runs as Node, never a second window', /ELECTRON_RUN_AS_NODE: '1'/.test(src));

  /* a dummy server holds the first port, so the child has to move up */
  const port0 = 47290, blocker = http.createServer((q, s) => s.end('x'));
  await new Promise(r => blocker.listen(port0, '127.0.0.1', r));
  try {
    const [a, b] = await Promise.all([F.start({ port: port0 }), F.start({ port: port0 })]);
    ok('fianchetto server: starts and reports its port', a.ok && a.port > port0 && a.port <= port0 + 30, JSON.stringify(a));
    ok('fianchetto server: two starts at once share one child', a.ok && b.ok && a.port === b.port && F.status().pid > 0);
    ok('fianchetto server: the app answers on that port', a.ok && (await get(a.port)) === 200);
    const pid = F.status().pid;
    F.stop(); await wait(1500);
    ok('fianchetto server: stop leaves no process behind', pid > 0 && !alive(pid) && !F.status().running);
    const c = await F.start({ port: port0 });
    ok('fianchetto server: starts again after a stop', c.ok && (await get(c.port)) === 200, JSON.stringify(c));
    F.stop();
  } finally { F.stop(); blocker.close(); }
  {   /* the wrapper exits when its parent process is gone (a stand-in parent and a stand-in app that would run forever) */
    const cp = require('child_process'), os = require('os'), tmp = path.join(os.tmpdir(), 'ms-fc-forever.js');
    fs.writeFileSync(tmp, "require('http').createServer(()=>{}).listen(0); setInterval(()=>{}, 1000);");
    const parent = cp.spawn(process.execPath, ['-e', 'setInterval(()=>{},1000)'], { stdio: 'ignore', windowsHide: true });
    const kid = cp.spawn(process.execPath, [path.join(__dirname, '..', 'lib', 'fianchetto-child.js'), tmp, String(parent.pid)], { stdio: 'ignore', windowsHide: true });
    await wait(1500); const upBefore = alive(kid.pid); parent.kill(); await wait(5000);
    ok('fianchetto server: the child exits when Moundshroud is gone', upBefore && !alive(kid.pid));
    try { kid.kill(); } catch (e) { } try { fs.unlinkSync(tmp); } catch (e) { }
  }
  const bad = await F.start({ port: port0, app: path.join(__dirname, 'no-such-server.js') });
  ok('fianchetto server: a missing app gives a plain error', !bad.ok && /not installed/i.test(bad.error || ''), JSON.stringify(bad));
};
