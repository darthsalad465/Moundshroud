// pip install for the Python sandboxes (lib/pylibs.js): version and marker rules, dependency resolution against a fake
// package index, the SHA-256 check, uninstall, and the wiring in the server, the interpreter and the moundshell.
// No network: every download is answered by the fake index below.
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');

/* a minimal stored zip holding the given file names (central directory only matters to pylibs) */
function zip(names) {
  const parts = [], central = []; let off = 0;
  for (const n of names) {
    const nb = Buffer.from(n), local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(nb.length, 26);
    parts.push(local, nb);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(nb.length, 28); c.writeUInt32LE(off, 42);
    central.push(c, nb); off += 30 + nb.length;
  }
  const cd = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(names.length, 8); end.writeUInt16LE(names.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cd, end]);
}

module.exports = async ok => {
  const eq = (name, got, want) => ok(name, JSON.stringify(got) === JSON.stringify(want), 'got ' + JSON.stringify(got) + ', wanted ' + JSON.stringify(want));
  const L = require(path.join(__dirname, '..', 'lib', 'pylibs.js'));
  const root = path.join(__dirname, '..');

  ok('pylibs: >= and < bound a version', L.satisfies('3.1.3', '>=3.1,<4') && !L.satisfies('4.0', '>=3.1,<4'));
  ok('pylibs: ~= keeps the release series', L.satisfies('2.2.5', '~=2.2.0') && !L.satisfies('2.3.0', '~=2.2.0'));
  ok('pylibs: == with a wildcard', L.satisfies('1.4.9', '==1.4.*') && !L.satisfies('1.5.0', '==1.4.*'));
  ok('pylibs: an extra-only dependency is skipped', !L.parseReq('asgiref>=3.2; extra == "async"').ok);
  ok('pylibs: a python_version marker is read for 3.12', !L.parseReq('importlib-metadata>=3.6; python_version < "3.10"').ok && L.parseReq('tomli; python_version < "3.13"').ok);
  ok('pylibs: sys_platform is emscripten', L.parseReq('x; sys_platform == "emscripten"').ok && !L.parseReq('pywin32; sys_platform == "win32"').ok);
  eq('pylibs: top-level names come from the wheel', L.topLevel(L.zipNames(zip(['flask/__init__.py', 'flask/app.py', 'six.py', 'flask-3.1.3.dist-info/METADATA']))), ['flask', 'six']);

  /* the fake index: alpha needs beta (pure) and gamma (only a Pyodide build); beta 2.0 is too new for Python 3.12 */
  const files = {
    alpha: zip(['alpha/__init__.py', 'alpha-1.0.dist-info/RECORD']),
    beta1: zip(['beta.py', 'beta-1.5.dist-info/RECORD']),
    gamma: zip(['gamma/__init__.py', 'gamma/_speed.cpython-312-wasm32-emscripten.so'])
  };
  const sha = b => crypto.createHash('sha256').update(b).digest('hex');
  const rel = (fn, b, rp) => [{ filename: fn, packagetype: 'bdist_wheel', url: 'https://files.pythonhosted.org/' + fn, digests: { sha256: sha(b) }, requires_python: rp || null, yanked: false }];
  const pypi = {
    alpha: { info: { name: 'alpha', version: '1.0', requires_dist: ['beta>=1.0', 'gamma', 'delta; extra == "x"'] }, releases: { '1.0': rel('alpha-1.0-py3-none-any.whl', files.alpha) } },
    beta: { info: { name: 'beta', version: '2.0', requires_dist: [] }, releases: { '1.5': rel('beta-1.5-py3-none-any.whl', files.beta1), '2.0': rel('beta-2.0-py3-none-any.whl', files.beta1, '>=3.13') } },
    gamma: { info: { name: 'gamma', version: '0.9', requires_dist: [] }, releases: { '0.9': [] } }
  };
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pylibs-test-'));
  const web = path.join(tmp, 'web'), vend = path.join(web, 'vendor', 'pyodide');
  fs.mkdirSync(vend, { recursive: true });
  fs.writeFileSync(path.join(vend, 'pyodide-lock.json'), JSON.stringify({ packages: {
    gamma: { name: 'gamma', version: '0.9', file_name: 'gamma-0.9-cp312-cp312-pyodide_2024_0_wasm32.whl', sha256: sha(files.gamma), depends: [] },
    numpy: { name: 'numpy', version: '1.26.4', file_name: 'numpy-1.26.4-cp312-cp312-pyodide_2024_0_wasm32.whl', sha256: 'x', depends: [] } } }));
  fs.writeFileSync(path.join(vend, 'numpy-1.26.4-cp312-cp312-pyodide_2024_0_wasm32.whl'), 'stub');
  let tamper = false;
  const fetched = [];
  const fetchUrl = async url => {
    fetched.push(url);
    let m = /pypi\.org\/pypi\/([^/]+)\/json$/.exec(url);
    if (m) return pypi[m[1]] ? Buffer.from(JSON.stringify(pypi[m[1]])) : null;
    m = /pypi\.org\/pypi\/([^/]+)\/([^/]+)\/json$/.exec(url);
    if (m) return Buffer.from(JSON.stringify({ info: { requires_dist: [] } }));
    if (url.endsWith('alpha-1.0-py3-none-any.whl')) return files.alpha;
    if (url.endsWith('beta-1.5-py3-none-any.whl')) return tamper ? Buffer.from('changed') : files.beta1;
    if (url.includes('cdn.jsdelivr.net/pyodide/v0.26.4/full/gamma-0.9')) return files.gamma;
    return null;
  };
  const P = L.create({ dataDir: tmp, webDir: web, fetchUrl });
  const r = await P.install(['alpha', 'numpy']);
  ok('pylibs: install resolves alpha, beta and gamma', r.ok && r.installed.join(' ') === 'alpha-1.0 beta-1.5 gamma-0.9', JSON.stringify(r));
  ok('pylibs: a package shipped in web/vendor/pyodide is not downloaded', r.lines.some(l => /numpy \(bundled/.test(l)) && !fetched.some(u => /numpy/.test(u)));
  ok('pylibs: beta 2.0 needs Python 3.13, so 1.5 is chosen', P.list().find(p => p.name === 'beta').version === '1.5');
  ok('pylibs: a package with no pure wheel comes from the Pyodide 0.26.4 build', P.list().find(p => p.name === 'gamma').source === 'Pyodide 0.26.4');
  ok('pylibs: the wheels are kept in data/python-libs', ['alpha-1.0-py3-none-any.whl', 'beta-1.5-py3-none-any.whl'].every(f => fs.existsSync(path.join(tmp, 'python-libs', f))));
  ok('pylibs: only the requested package is marked as requested', P.list().filter(p => p.requested).map(p => p.name).join() === 'alpha');
  ok('pylibs: file() serves only manifest entries', !!P.file('alpha-1.0-py3-none-any.whl') && P.file('../manifest.json') === null && P.file('nope.whl') === null);
  const again = await P.install(['alpha']);
  ok('pylibs: a second install reports already satisfied', again.ok && again.lines[0].startsWith('Requirement already satisfied: alpha==1.0') && !again.installed.length);
  const missing = await P.install(['nosuchpkg']);
  ok('pylibs: an unknown package fails with no matching distribution', !missing.ok && missing.lines.some(l => /No matching distribution found for nosuchpkg/.test(l)));
  P.uninstall(['beta']); tamper = true;
  const bad = await P.install(['beta']);
  ok('pylibs: a wheel that fails its SHA-256 check is refused', !bad.ok && bad.lines.some(l => /SHA-256/.test(l)) && !P.list().some(p => p.name === 'beta'));
  const un = P.uninstall(['alpha', 'zzz']);
  ok('pylibs: uninstall removes the wheel and warns about unknown names', !fs.existsSync(path.join(tmp, 'python-libs', 'alpha-1.0-py3-none-any.whl')) && un.lines.some(l => /Skipping zzz/.test(l)));
  const off = await L.create({ dataDir: tmp, webDir: web, fetchUrl, isOffline: () => true }).install(['alpha']);
  ok('pylibs: App Offline Lockdown blocks installs', !off.ok && /Offline Lockdown/.test(off.lines[0]));
  fs.rmSync(tmp, { recursive: true, force: true });

  /* wiring */
  const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
  ok('pylibs: the server has the list, file, install and uninstall routes', ['/api/pylibs', '/api/pylibs/file', '/api/pylibs/install', '/api/pylibs/uninstall'].every(r => server.includes("'" + r + "'")));
  const interp = fs.readFileSync(path.join(root, 'web', 'js', 'interp.js'), 'utf8');
  ok('pylibs: the interpreter unpacks installed wheels into /libs/site', /unpackArchive\(new Uint8Array\(l\.data\),"zip",\{extractDir:"\/libs\/site"\}\)/.test(interp) && interp.includes("fetch('/api/pylibs'"));
  ok('pylibs: installed import names skip the bundled package loader', interp.includes('l.top'));
  ok('pylibs: a missing module tells the user to pip install it', interp.includes('pip install ') && interp.includes("PIL: 'pillow'"));
  ok('pylibs: Flask app.run() is replaced with a test-client request', interp.includes('_fl.Flask.run = _sandbox_run'));
  const shell = fs.readFileSync(path.join(root, 'web', 'js', 'terminal-sandbox-python.js'), 'utf8');
  ok('pylibs: moundshell pip install calls the server', shell.includes("'/api/pylibs/install'") && shell.includes("'/api/pylibs/uninstall'") && shell.includes('if (spec.pip) return pipRun(spec.pip);'));

  /* the moundshell's pip parser, in a fake window */
  global.window = {}; global.A = { interp: { session() { }, refreshLibs() { } } };
  delete require.cache[require.resolve(path.join(root, 'web', 'js', 'terminal-sandbox-python.js'))];
  require(path.join(root, 'web', 'js', 'terminal-sandbox-python.js'));
  const TP = global.window.TerminalPlayground;
  const ctx = { shell: 'bash', tree: { home: { 'reqs.txt': 'flask==3.1.3\n# comment\nrequests\n' } }, cwd: ['home'] };
  eq('pylibs: pip install flask becomes an install job', TP.python.parse('pip install flask', ctx).pip, { op: 'install', names: ['flask'], upgrade: false });
  eq('pylibs: pip install -r reads the requirements file', TP.python.parse('pip install -r reqs.txt', ctx).pip.names, ['flask==3.1.3', 'requests']);
  ok('pylibs: pip install -U upgrades', TP.python.parse('pip3 install -U flask', ctx).pip.upgrade === true);
  eq('pylibs: pip uninstall -y flask', TP.python.parse('pip uninstall -y flask', ctx).pip, { op: 'uninstall', names: ['flask'] });
  ok('pylibs: pip help mentions install', /pip install flask/.test(TP.python.parse('pip help', ctx).text));
  const bundled = await TP.python.run({ pip: { op: 'install', names: ['numpy'] } });
  ok('pylibs: a bundled package is reported without a download', bundled.ok && /numpy \(bundled/.test(bundled.text));
  delete global.window; delete global.A;
};
