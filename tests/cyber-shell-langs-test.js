// Checks that moundshell's shared language layer really runs scripts in the app's sandboxes:
// python3 / pip through the bundled interpreter, node through the JS sandbox, sqlite3 through
// the SQL sandbox, file dispatch, honest native-language refusals, and the persistent >>> REPL.
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const fail = [];
const check = (cond, msg) => { if (!cond) fail.push(msg); };

let lastSpec = null;
const ctx = {
  console, Math, Date, JSON, Array, Object, String, Number, Boolean, RegExp, Error, Map, Set, Promise,
  setTimeout, clearTimeout, encodeURIComponent, decodeURIComponent
};
ctx.window = ctx;
ctx.TerminalPlayground = {
  python: {
    parse: (cmd, c) => {
      const line = String(cmd).trim().replace(/^python3?\s*/, '');
      if (!line) return null;
      if (/^-c\s+/.test(line)) return { code: line.slice(3).replace(/^(["'])([\s\S]*)\1$/, '$2'), argv: ['-c'], files: [] };
      if (/^--version|-V$/.test(line)) return { text: 'Python 3.12.2 (Pyodide, offline sandbox)' };
      const m = /^([^\s]+)/.exec(line);
      const raw = String(m[1]);
      const parts = c && c.tree ? (raw.startsWith('/') ? [] : ((c.cwd || []).slice())).concat(raw.split('/').filter(p => p && p !== '.')) : [];
      let node = c && c.tree;
      for (const p of parts) node = node && node[p];
      if (node == null) return { text: "python3: can't open file '" + m[1] + "': [Errno 2] No such file or directory" };
      const code = typeof node === 'string' ? node : node.text;
      return { code, argv: [m[1]], files: [] };
    },
    run: async spec => { lastSpec = spec; return { ok: true, text: 'PYOUT:' + spec.code }; }
  }
};
ctx.A = {
  codeRunner: { run: async ({ name, code }) => ({ ok: true, stdout: 'FILE:' + name + ':' + code }) },
  interp: {
    run: async (lang, code) => ({ ok: true, value: 'JSVAL:' + code }),
    session: () => ({
      run: async code => ({ ok: true, stdout: 'REPL:' + code, value: code === '1+1' ? '2' : '' }),
      close() { }
    })
  }
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'web/js/shell-langs.js'), 'utf8'), ctx, { filename: 'shell-langs.js' });
const L = ctx.ShellLangs;
const cwd = { shell: 'bash', tree: { home: { app: { 'hi.py': 'print(1)', 'hi.js': '1+2', 'x.scm': '(display 1)' } } }, cwd: ['home', 'app'], home: ['home', 'app'] };

(async () => {
  check(!!L, 'ShellLangs loaded');
  const pyc = await L.execute('python3 -c "print(1)"', cwd);
  check(pyc && /PYOUT:print\(1\)/.test(pyc.text), 'python3 -c runs: ' + (pyc && pyc.text));
  const pyf = await L.execute('python3 hi.py', cwd);
  check(pyf && /PYOUT:print\(1\)/.test(pyf.text), 'python3 file runs: ' + (pyf && pyf.text));
  const missing = await L.execute('python3 nope.py', cwd);
  check(missing && /can't open file/.test(missing.text), 'python3 missing file is honest: ' + (missing && missing.text));
  const ver = await L.execute('python3 --version', cwd);
  check(ver && /Python 3\.12/.test(ver.text), 'python3 --version: ' + (ver && ver.text));
  const nodeE = await L.execute('node -e "1+2"', cwd);
  check(nodeE && /JSVAL:1\+2/.test(nodeE.text), 'node -e runs: ' + (nodeE && nodeE.text));
  const nodeF = await L.execute('node hi.js', cwd);
  check(nodeF && /JSVAL:1\+2/.test(nodeF.text), 'node file runs: ' + (nodeF && nodeF.text));
  const sql = await L.execute('sqlite3 "SELECT 1;"', cwd);
  check(sql && /FILE:query\.sql:SELECT 1;/.test(sql.text), 'sqlite3 runs: ' + (sql && sql.text));
  const scm = await L.execute('scheme x.scm', cwd);
  check(scm && /FILE:script\.scm:\(display 1\)/.test(scm.text), 'scheme file runs: ' + (scm && scm.text));
  const dot = await L.execute('./hi.py', cwd);
  check(dot && /PYOUT:print\(1\)/.test(dot.text), './file dispatch runs: ' + (dot && dot.text));
  const run = await L.execute('run hi.js', cwd);
  check(run && /JSVAL:1\+2/.test(run.text), 'run <file> runs: ' + (run && run.text));
  const langs = await L.execute('langs', cwd);
  check(langs && /python3 hello\.py/.test(langs.text) && /node -e/.test(langs.text) && /sqlite3/.test(langs.text) && /NOT RUNNABLE HERE/.test(langs.text), 'langs page');
  const ruby = await L.execute('ruby x.rb', cwd);
  check(ruby && /not bundled in this shell/.test(ruby.text), 'native language is honest: ' + (ruby && ruby.text));
  const piped = await L.execute('echo x | python3', cwd);
  check(piped === null, 'a pipeline is left to the shell');

  const repl = L.startPython(cwd);
  check(!!repl, 'startPython returns a session');
  if (repl) {
    const one = await repl.push('1+1');
    check(one && /REPL:1\+1/.test(one.text) && /2/.test(one.text), 'REPL echoes a value: ' + (one && one.text));
    const def = await repl.push('for i in range(2):');
    check(def && def.cont, 'REPL waits for an indented block');
    const body = await repl.push('    print(i)');
    check(body && body.cont, 'REPL keeps collecting the block');
    const empty = await repl.push('');
    check(empty && /REPL:for i in range\(2\):\n    print\(i\)/.test(empty.text), 'REPL runs the block on a blank line: ' + (empty && empty.text));
    const bye = await repl.push('exit()');
    check(bye && bye.exit, 'REPL leaves on exit()');
  }

  console.log('shell languages: ' + (fail.length ? 'FAILURES ' + fail.length : 'ALL OK'));
  fail.forEach(f => console.log('  FAIL ' + f));
  process.exitCode = fail.length ? 1 : 0;
})();
