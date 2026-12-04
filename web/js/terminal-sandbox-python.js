// python3 / pip inside the Terminal playground's sandbox.
// A command typed at the sandbox prompt is read from the shell's own virtual disk and executed by the bundled Pyodide
// runtime (web/vendor/pyodide), so real Python runs while the PC is never touched and the sandbox stays offline.
// The library set is what ships with the app: numpy, pandas, matplotlib, scipy, pillow, plus the bundled chess package and the
// headless pygame, turtle and tkinter shims.
// pip install adds more: the app's server downloads the wheels once (lib/pylibs.js) and every Python sandbox unpacks them.
(() => {
  const TP = window.TerminalPlayground = window.TerminalPlayground || {};
  const VERSION = 'Python 3.12.2 (Pyodide, offline sandbox)';
  const PIP = 'pip 24.0 (offline sandbox)';
  const BUNDLED = ['numpy', 'pandas', 'matplotlib', 'scipy', 'pillow', 'chess'];
  const LIBS = [{ name: 'chess.zip', url: '/web/vendor/python-libs/chess.zip' }];
  const MAX_FILES = 40, MAX_BYTES = 2 * 1024 * 1024;

  /* ---- reading the shell's virtual disk ---- */
  const textOf = node => node == null ? null : typeof node === 'string' ? node
    : typeof node === 'object' && typeof node.text === 'string' ? node.text : null;
  const isDir = node => node && typeof node === 'object' && !('text' in node);

  function nodeAt(tree, parts) {
    let node = tree;
    for (const part of parts) {
      if (!node || typeof node !== 'object' || 'text' in node) return undefined;
      const key = Object.keys(node).find(name => name === part);
      if (key == null) return undefined;
      node = node[key];
    }
    return node;
  }

  function resolvePath(target, ctx) {
    const raw = String(target).replace(/\\/g, '/');
    let parts = raw.startsWith('/') ? [] : (ctx.cwd || []).slice();
    if (/^~(?:\/|$)/.test(raw) && Array.isArray(ctx.home)) parts = ctx.home.slice();
    for (const step of raw.replace(/^~(?=\/|$)/, '').split('/')) {
      if (!step || step === '.') continue;
      if (step === '..') parts.pop();
      else parts.push(step);
    }
    return parts;
  }

  /* the text files next to the script, handed to Python as /data/<name> */
  function filesOf(dir) {
    const out = [];
    if (!dir || typeof dir !== 'object') return out;
    let bytes = 0;
    for (const name of Object.keys(dir).sort()) {
      if (out.length >= MAX_FILES) break;
      const text = textOf(dir[name]);
      if (text == null || bytes + text.length > MAX_BYTES) continue;
      bytes += text.length;
      out.push({ name, text });
    }
    return out;
  }

  /* ---- the command line ---- */
  function words(text) {
    const out = [];
    let current = '', quote = null, escaped = false, started = false;
    for (const ch of text) {
      if (escaped) { current += ch; escaped = false; started = true; continue; }
      if (ch === '\\' && quote !== "'") { escaped = true; continue; }
      if (quote) { if (ch === quote) quote = null; else current += ch; continue; }
      if (ch === '"' || ch === "'") { quote = ch; started = true; continue; }
      if (/\s/.test(ch)) { if (started || current) { out.push(current); current = ''; started = false; } continue; }
      current += ch; started = true;
    }
    if (started || current) out.push(current);
    return out;
  }

  /* a line that pipes, redirects or chains is left to the shell's own pipeline engine */
  function shellSyntax(text) {
    let quote = null, escaped = false;
    for (const ch of text) {
      if (escaped) { escaped = false; continue; }
      if (ch === '\\' && quote !== "'") { escaped = true; continue; }
      if (quote) { if (ch === quote) quote = null; continue; }
      if (ch === '"' || ch === "'") { quote = ch; continue; }
      if ('|&;<>`'.includes(ch)) return true;
    }
    return false;
  }

  const spec = (code, args, files, name) => ({ code, argv: [name, ...args], files });

  function python(args, ctx) {
    if (!args.length) return { text: VERSION + '\nRun a file:  python3 script.py   ·   one line:  python3 -c "print(2**10)"' };
    const first = args[0];
    if (first === '-V' || first === '--version') return { text: VERSION };
    if (first === '-h' || first === '--help') {
      return { text: 'usage: python3 [-c code | file.py] [arguments…]\n\n' +
        '  -c code      run one line of Python\n' +
        '  -V           print the version\n' +
        '  file.py      run a file from this sandbox disk (its folder\'s files are copied to /data)\n\n' +
        'Bundled libraries: ' + BUNDLED.join(', ') + '.' };
    }
    if (first === '-c') {
      if (args[1] == null) return { text: 'python3: argument expected for -c' };
      return spec(args[1], args.slice(2), [], '-c');
    }
    if (first === '-m') return { text: 'python3: -m is not available in this sandbox — run a script file instead' };
    if (first === '-') return { text: 'python3: reading a script from stdin is not available in this sandbox' };
    if (first.startsWith('-') && !/^-/.test(first.slice(1))) {
      return { text: 'python3: unknown option: ' + first };
    }
    const parts = resolvePath(first, ctx);
    const node = nodeAt(ctx.tree, parts);
    if (node === undefined) return { text: "python3: can't open file '" + first + "': [Errno 2] No such file or directory" };
    if (isDir(node)) return { text: "python3: can't open file '" + first + "': [Errno 21] Is a directory" };
    const code = textOf(node);
    if (code == null) return { text: "python3: can't open file '" + first + "': [Errno 13] Permission denied" };
    const folder = nodeAt(ctx.tree, parts.slice(0, -1));
    return spec(code, args.slice(1), filesOf(folder), parts.at(-1));
  }

  /* The packages that ship with the sandbox, as pip list shows them */
  const SHIPPED = [['matplotlib', '3.5.2', '/web/vendor/pyodide'], ['numpy', '1.26.4', '/web/vendor/pyodide'], ['pandas', '2.2.0', '/web/vendor/pyodide'],
    ['pillow', '10.2.0', '/web/vendor/pyodide'], ['scipy', '1.12.0', '/web/vendor/pyodide'], ['chess', '1.11.1', '/libs/chess.zip']];
  const baseName = req => String(req).split(/[\[=<>~!;\s]/)[0].toLowerCase().replace(/[-_.]+/g, '-');

  /* pip install downloads real wheels: the app's server fetches them (PyPI, or the Pyodide 0.26.4 build of a compiled
     package), checks their SHA-256 and keeps them in data\python-libs. Every Python sandbox then unpacks them: this
     terminal, the Code playground, the code lessons and the chat's Run button. The sandbox itself stays offline. */
  function pip(args, ctx) {
    const sub = args[0] || '';
    if (!sub || sub === '-h' || sub === '--help' || sub === 'help') {
      return { text: 'usage: pip <install|uninstall|list|freeze|show> [package ...]\n\n' +
        '  pip install flask          download flask and its dependencies for every Python sandbox\n' +
        '  pip install -r reqs.txt    install every line of a requirements file\n' +
        '  pip install -U flask       upgrade to the newest version\n' +
        '  pip uninstall flask        remove it again\n\n' +
        'Pure-Python packages (py3-none-any wheels) and packages built for Pyodide 0.26.4 work. ' +
        'Bundled with the sandbox: ' + BUNDLED.join(', ') + '.' };
    }
    if (sub === '--version' || sub === '-V') return { text: PIP };
    if (sub === 'install' || sub === 'download') {
      const rest = args.slice(1), names = [];
      let upgrade = false;
      for (let i = 0; i < rest.length; i++) {
        const a = rest[i];
        if (a === '-U' || a === '--upgrade') { upgrade = true; continue; }
        if (a === '-r' || a === '--requirement') {
          const file = rest[++i];
          const node = file == null ? undefined : nodeAt(ctx.tree, resolvePath(file, ctx));
          const text = textOf(node);
          if (text == null) return { text: 'ERROR: Could not open requirements file: [Errno 2] No such file or directory: \'' + (file || '') + '\'' };
          text.split(/\r?\n/).map(l => l.replace(/#.*/, '').trim()).filter(l => l && !l.startsWith('-')).forEach(l => names.push(l));
          continue;
        }
        if (a.startsWith('-')) continue;
        names.push(a);
      }
      if (!names.length) return { text: 'ERROR: You must give at least one requirement to install (see "pip help install")' };
      return { pip: { op: 'install', names, upgrade } };
    }
    if (sub === 'uninstall') {
      const names = args.slice(1).filter(a => !a.startsWith('-'));
      if (!names.length) return { text: 'ERROR: You must give at least one requirement to uninstall (see "pip help uninstall")' };
      return { pip: { op: 'uninstall', names } };
    }
    if (sub === 'list' || sub === 'freeze') return { pip: { op: sub } };
    if (sub === 'show') {
      if (!args[1]) return { text: 'ERROR: Please provide a package name or names.' };
      return { pip: { op: 'show', names: args.slice(1) } };
    }
    return { text: 'ERROR: unknown command "' + sub + '" (try pip help)' };
  }

  async function pipCall(path, body) {
    const r = await fetch(path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' });
    if (!r.ok) throw new Error('the app server answered ' + r.status);
    return r.json();
  }
  async function pipRun(job) {
    try {
      if (job.op === 'install') {
        const lines = [], send = [];
        for (const n of job.names) {
          if (BUNDLED.includes(baseName(n))) lines.push('Requirement already satisfied: ' + n + ' (bundled with the sandbox)');
          else send.push(n);
        }
        if (send.length) {
          const res = await pipCall('/api/pylibs/install', { names: send, upgrade: !!job.upgrade });
          lines.push(...(res.lines || []));
          if (res.installed && res.installed.length) { A.interp.refreshLibs?.(); close(); }
        }
        return { ok: true, text: lines.join('\n') };
      }
      if (job.op === 'uninstall') {
        const res = await pipCall('/api/pylibs/uninstall', { names: job.names.filter(n => !BUNDLED.includes(baseName(n))) });
        const lines = job.names.filter(n => BUNDLED.includes(baseName(n))).map(n => 'ERROR: ' + n + ' is bundled with the sandbox and cannot be removed');
        lines.push(...(res.lines || []));
        A.interp.refreshLibs?.(); close();
        return { ok: true, text: lines.join('\n') };
      }
      const installed = (await pipCall('/api/pylibs')).packages || [];
      if (job.op === 'freeze') {
        return { ok: true, text: SHIPPED.map(([n, v]) => [n, v]).concat(installed.map(p => [p.name, p.version]))
          .sort((a, b) => a[0].localeCompare(b[0])).map(([n, v]) => n + '==' + v).join('\n') };
      }
      if (job.op === 'list') {
        const rows = SHIPPED.concat(installed.map(p => [p.name, p.version, 'data\\python-libs'])).sort((a, b) => a[0].localeCompare(b[0]));
        const w0 = Math.max(7, ...rows.map(r => r[0].length)), w1 = Math.max(7, ...rows.map(r => r[1].length));
        const line = r => r[0].padEnd(w0) + ' ' + r[1].padEnd(w1) + ' ' + r[2];
        return { ok: true, text: [line(['Package', 'Version', 'Location']), '-'.repeat(w0) + ' ' + '-'.repeat(w1) + ' ' + '-'.repeat(20), ...rows.map(line)].join('\n') };
      }
      if (job.op === 'show') {
        const out = [];
        for (const n of job.names) {
          const s = SHIPPED.find(r => r[0] === baseName(n));
          const p = installed.find(x => baseName(x.name) === baseName(n));
          if (s) out.push('Name: ' + s[0] + '\nVersion: ' + s[1] + '\nLocation: ' + s[2] + '\nRequires: \nInstaller: bundled');
          else if (p) out.push('Name: ' + p.name + '\nVersion: ' + p.version + '\nLocation: data\\python-libs\\' + p.file + '\nRequires: ' + (p.requires || []).join(', ') + '\nTop-level: ' + (p.top || []).join(', ') + '\nSource: ' + (p.source || ''));
          else out.push('WARNING: Package(s) not found: ' + n);
        }
        return { ok: true, text: out.join('\n---\n') };
      }
      return { ok: false, text: 'pip: unknown command' };
    } catch (e) {
      return { ok: false, text: 'ERROR: pip could not reach the app server (' + (e && e.message || e) + '). Packages can only be installed in the Moundshroud app with its server running.' };
    }
  }

  function parse(cmd, ctx) {
    const line = String(cmd == null ? '' : cmd).trim();
    const match = /^(python3?|py|pip3?)(?=$|\s)/.exec(line);
    if (!match) return null;
    if (ctx.shell !== 'bash') return null;
    const tail = line.slice(match[0].length).trim();
    if (shellSyntax(tail)) return null;
    const args = words(tail);
    return /^pip/.test(match[1]) ? pip(args, ctx) : python(args, ctx);
  }

  /* ---- running it ---- */
  let session = null, libsPromise = null;

  function close() {
    if (session) { try { session.close(); } catch (e) { } session = null; }
  }

  function libs() {
    if (!libsPromise) {
      libsPromise = Promise.all(LIBS.map(async lib => {
        const response = await fetch(A.interpreterAssets ? A.interpreterAssets + 'python-libs/' + lib.name : lib.url);
        if (!response.ok) throw new Error(lib.url + ' is missing');
        return { name: lib.name, data: await response.arrayBuffer() };
      })).catch(() => []);
    }
    return libsPromise;
  }

  /* Pyodide frames above the user's own line are noise in a terminal: keep the traceback from the script's frame. */
  function tidy(error) {
    const lines = String(error || '').split('\n');
    const at = lines.findIndex(line => /File "<exec>"/.test(line));
    if (at <= 0) return String(error || '');
    return ['Traceback (most recent call last):', ...lines.slice(at)].join('\n');
  }

  async function run(spec) {
    if (typeof A === 'undefined' || !A.interp || !A.interp.session) return { ok: false, text: 'python: the code interpreter is not loaded.' };
    if (spec.pip) return pipRun(spec.pip);
    if (!session) session = A.interp.session();
    try {
      const libsReady = await libs();
      /* a shell that has a simulated target in scope hands in a prelude (its `requests` module): run it once */
      if (spec.prelude && !session.__msPrelude) {
        const boot = await session.run(spec.prelude, { files: [], libs: libsReady, argv: ['-'], collectFigures: false, hostCall: spec.hostCall, noScan: ['requests'] });
        if (boot && boot.ok) session.__msPrelude = true;
      }
      const result = await session.run(spec.code, { files: spec.files, libs: libsReady, argv: spec.argv, collectFigures: false, hostCall: spec.hostCall, noScan: spec.hostCall ? ['requests'] : null });
      const stdout = String(result.stdout || '').trim();
      const error = result.ok ? '' : tidy(result.error).trim();
      return { ok: !!result.ok, text: [stdout, error].filter(Boolean).join('\n') };
    } catch (e) {
      return { ok: false, text: 'python: ' + (e && e.message || e) };
    }
  }

  TP.python = { parse, run, reset: close, version: VERSION, bundled: BUNDLED.slice() };
})();
