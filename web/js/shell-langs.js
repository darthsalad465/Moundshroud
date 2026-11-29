// Real interpreters inside the simulated shells (moundshell, the breach range's local shell, a leaked PC).
// python3/pip use the bundled Pyodide runtime, JavaScript uses the sealed JS sandbox, SQLite uses the SQL sandbox and
// Scheme/Prolog/Forth/BASIC plus the esoteric languages use the app's built-in interpreters. Everything runs in the
// page: no host process, no filesystem outside the shell's own tree, and no network. A command with a pipe, redirect
// or chain is left to the shell so `python3 -c "..." | grep x` behaves like a shell line.
//   ShellLangs.execute(line, ctx) -> { text } | null        ctx = { shell:'bash', tree, cwd, home }
//   ShellLangs.startPython(ctx) -> { kind, prompt, banner, push(line) }   (the >>> REPL)
//   ShellLangs.list() -> the `langs` page
(() => {
  'use strict';
  const G = (window.ShellLangs = window.ShellLangs || {});
  const TP = () => window.TerminalPlayground || {};
  /* core.js declares the app object as a top-level `const A` (a lexical global, not a window property), and every
     later script — interp.js, code-runner.js — attaches to that same object. Read that binding, with window.A as
     the fallback for pages built differently (and for the Node harness). */
  const APP = () => typeof A !== 'undefined' ? A : (window.A || {});
  const VERSION = 'Python 3.12.2 (Pyodide, offline sandbox)';

  const CLASSIC = {
    scheme: 'scm', scm: 'scm', prolog: 'pro', pro: 'pro', forth: 'forth', f: 'forth',
    basic: 'bas', bas: 'bas', bf: 'bf', brainfuck: 'bf', ook: 'ook'
  };
  const EXT_LANG = {
    py: 'python', pyw: 'python', js: 'javascript', mjs: 'javascript', cjs: 'javascript',
    sql: 'sql', scm: 'scheme', pro: 'prolog', forth: 'forth', f: 'forth', bas: 'basic',
    bf: 'brainfuck', ook: 'ook'
  };

  /* ---- reading the shell's own tree (same shape as the playground's) ---- */
  function words(text) {
    const out = [];
    let cur = '', q = null, esc = false, started = false;
    for (const ch of String(text == null ? '' : text)) {
      if (esc) { cur += ch; esc = false; started = true; continue; }
      if (ch === '\\' && q !== "'") { esc = true; continue; }
      if (q) { if (ch === q) q = null; else cur += ch; continue; }
      if (ch === '"' || ch === "'") { q = ch; started = true; continue; }
      if (/\s/.test(ch)) { if (started || cur) { out.push(cur); cur = ''; started = false; } continue; }
      cur += ch; started = true;
    }
    if (started || cur) out.push(cur);
    return out;
  }

  function shellSyntax(text) {
    let q = null, esc = false;
    for (const ch of String(text || '')) {
      if (esc) { esc = false; continue; }
      if (ch === '\\' && q !== "'") { esc = true; continue; }
      if (q) { if (ch === q) q = null; continue; }
      if (ch === '"' || ch === "'") { q = ch; continue; }
      if ('|&;<>`'.includes(ch)) return true;
    }
    return false;
  }

  function base(p) {
    const s = String(p || '').replace(/\\/g, '/').replace(/\/+$/, '');
    return s.split('/').pop() || s;
  }

  function resolvePath(target, ctx) {
    const raw = String(target).replace(/\\/g, '/');
    let parts = raw.startsWith('/') ? [] : ((ctx && ctx.cwd) || []).slice();
    if (/^~(?:$|\/)/.test(raw) && ctx && Array.isArray(ctx.home)) parts = ctx.home.slice();
    for (const step of raw.replace(/^~(?=\/|$)/, '').split('/')) {
      if (!step || step === '.') continue;
      if (step === '..') parts.pop();
      else parts.push(step);
    }
    return parts;
  }

  function nodeAt(tree, parts) {
    let node = tree;
    for (const p of parts) {
      if (!node || typeof node !== 'object' || 'text' in node) return undefined;
      const key = Object.keys(node).find(k => k === p);
      if (key == null) return undefined;
      node = node[key];
    }
    return node;
  }

  function textOf(node) {
    if (node == null) return null;
    if (typeof node === 'string') return node;
    if (typeof node === 'object' && typeof node.text === 'string') return node.text;
    return null;
  }

  function readText(p, ctx) {
    if (!ctx || !ctx.tree) return null;
    return textOf(nodeAt(ctx.tree, resolvePath(p, ctx)));
  }

  function filesNear(ctx, p) {
    if (!ctx || !ctx.tree) return [];
    const dir = nodeAt(ctx.tree, resolvePath(p == null ? '.' : p, ctx));
    if (!dir || typeof dir !== 'object' || 'text' in dir) return [];
    const out = [];
    let bytes = 0;
    for (const name of Object.keys(dir).sort()) {
      const text = textOf(dir[name]);
      if (text == null || out.length >= 40 || bytes + text.length > 2 * 1024 * 1024) continue;
      bytes += text.length;
      out.push({ name, text });
    }
    return out;
  }

  /* ---- the sandboxes ---- */
  async function runFile(name, code) {
    const cr = APP().codeRunner;
    if (!cr || !cr.run) return { ok: false, text: 'The code sandbox is not loaded in this page.' };
    const r = await cr.run({ name, code: String(code || ''), input: '' });
    const out = [r.stdout, r.stderr, r.ok ? '' : r.error].map(x => String(x == null ? '' : x).trim()).filter(Boolean).join('\n');
    if (r.ok && r.html) return { ok: true, text: 'HTML rendered in the Code Playground only: the shell has no page to draw (' + String(code || '').length + ' bytes of markup).' };
    return { ok: !!r.ok, text: out || (r.ok ? '(no output)' : 'The program did not run.') };
  }

  async function runPython(spec) {
    const py = TP().python;
    if (!py) return { ok: false, text: 'python3: the bundled interpreter is not loaded in this page.' };
    try {
      const r = await py.run(spec);
      return { ok: !!(r && r.ok), text: (r && r.text) || '(python finished with no output)' };
    } catch (e) {
      return { ok: false, text: 'python3: ' + String(e && e.message || e) };
    }
  }

  async function runJS(code) {
    if (!APP().interp || !APP().interp.run) return { ok: false, text: 'node: the JavaScript sandbox is not loaded in this page.' };
    try {
      const r = await APP().interp.run('js', String(code || ''), { isolated: true });
      return { ok: !!(r && r.ok), text: [r && r.stdout, r && r.value, r && !r.ok ? (r.error || 'The program did not run.') : ''].map(x => String(x == null ? '' : x).trim()).filter(Boolean).join('\n') || '(no output)' };
    } catch (e) {
      return { ok: false, text: 'node: ' + String(e && e.message || e) };
    }
  }

  async function runSQL(code) {
    return runFile('query.sql', code);
  }

  function missingFile(cmd, p) {
    return { text: cmd + ": can't open file '" + p + "': [Errno 2] No such file or directory" };
  }

  /* ---- Python against the simulated target ------------------------------------------------------------ */
  /* Inside a breach range the page hands in a `hostCall`, and Python gets a `requests` module that reaches the
     same fake server the range's curl talks to. Everything is awaited: `r = await requests.get(url)`.
     Nothing here opens a socket — the page answers from the simulation, exactly as curl does. */
  const PY_PRELUDE = [
    "if not globals().get('__ms_ready'):",
    "    __ms_ready = True",
    "    import sys as _sys, types as _types, json as _json",
    "    class MSPHTTPError(Exception):",
    "        pass",
    "    class MSPResponse(object):",
    "        def __init__(self, d):",
    "            self.status_code = int(d.get('status') or 0)",
    "            self.reason = str(d.get('reason') or '')",
    "            self.headers = dict((str(k).lower(), str(v)) for k, v in (d.get('headers') or {}).items())",
    "            self.text = str(d.get('body') or '')",
    "            self.content = self.text.encode('utf-8')",
    "            self.url = str(d.get('url') or '')",
    "            self.cookies = {}",
    "            for part in str(self.headers.get('set-cookie') or '').split(','):",
    "                if '=' in part:",
    "                    k, v = part.split('=', 1)",
    "                    if k.strip(): self.cookies[k.strip()] = v.split(';')[0].strip()",
    "        @property",
    "        def ok(self):",
    "            return self.status_code < 400",
    "        def json(self):",
    "            return _json.loads(self.text)",
    "        def raise_for_status(self):",
    "            if self.status_code >= 400:",
    "                raise MSPHTTPError('HTTP ' + str(self.status_code) + ' for ' + self.url)",
    "        def __repr__(self):",
    "            return '<Response [' + str(self.status_code) + ']>'",
    "    class MSPSession(object):",
    "        def __init__(self):",
    "            self.cookies = {}",
    "            self.headers = {}",
    "        async def request(self, method, url, headers=None, data=None, json=None, **kw):",
    "            import js",
    "            h = dict(self.headers)",
    "            h.update(headers or {})",
    "            if self.cookies:",
    "                h['Cookie'] = '; '.join(k + '=' + v for k, v in self.cookies.items())",
    "            body = data",
    "            if body is None and json is not None:",
    "                body = _json.dumps(json)",
    "            u = str(url)",
    "            if u.startswith('/'):",
    "                u = 'http://' + str(await js.msHost('host', '')) + u",
    "            req = _json.dumps({'method': str(method).upper(), 'url': u, 'headers': h, 'body': '' if body is None else str(body)})",
    "            raw = await js.msHost('http', req)",
    "            out = _json.loads(str(raw))",
    "            if out.get('error'):",
    "                raise ConnectionError(str(out['error']))",
    "            r = MSPResponse(out)",
    "            self.cookies.update(r.cookies)",
    "            return r",
    "        async def get(self, url, **kw): return await self.request('GET', url, **kw)",
    "        async def post(self, url, **kw): return await self.request('POST', url, **kw)",
    "        async def put(self, url, **kw): return await self.request('PUT', url, **kw)",
    "        async def patch(self, url, **kw): return await self.request('PATCH', url, **kw)",
    "        async def delete(self, url, **kw): return await self.request('DELETE', url, **kw)",
    "        async def head(self, url, **kw): return await self.request('HEAD', url, **kw)",
    "    _mod = _types.ModuleType('requests')",
    "    _mod.__moundshell__ = True",
    "    _mod.Response = MSPResponse",
    "    _mod.Session = MSPSession",
    "    _mod.HTTPError = MSPHTTPError",
    "    _mod.ConnectionError = ConnectionError",
    "    async def _req(method, url, **kw):",
    "        return await MSPSession().request(method, url, **kw)",
    "    _mod.request = _req",
    "    _mod.get = lambda url, **kw: _req('GET', url, **kw)",
    "    _mod.post = lambda url, **kw: _req('POST', url, **kw)",
    "    _mod.put = lambda url, **kw: _req('PUT', url, **kw)",
    "    _mod.patch = lambda url, **kw: _req('PATCH', url, **kw)",
    "    _mod.delete = lambda url, **kw: _req('DELETE', url, **kw)",
    "    _mod.head = lambda url, **kw: _req('HEAD', url, **kw)",
    "    _sys.modules['requests'] = _mod"
  ].join('\n');

  /* ---- command forms ---- */
  async function python(cmd, args, ctx, raw) {
    const py = TP().python;
    if (!py) return { text: 'python3: the bundled interpreter is not loaded in this page.' };
    if (!args.length) {
      return { text: VERSION + '\nRun a file:  ' + cmd + ' hello.py   ·   one line:  ' + cmd + ' -c "print(2**10)"\nType python3 with no arguments to open the >>> REPL.' };
    }
    /* parse the line the learner typed, not a rebuilt one: -c code is a single token in their shell even when it
       contains quotes, spaces or parentheses */
    const spec = py.parse(raw != null ? raw : cmd + ' ' + args.join(' '), ctx || { shell: 'bash', tree: {}, cwd: [], home: [] });
    if (!spec) return { text: 'python3: this line uses shell syntax; let the shell run it.' };
    if (spec.text != null) return { text: spec.text };
    /* inside a breach range the script can reach the simulated target: `await requests.get(url)` */
    if (ctx && typeof ctx.hostCall === 'function') { spec.hostCall = ctx.hostCall; spec.prelude = PY_PRELUDE; }
    return runPython(spec);
  }

  async function node(args, ctx) {
    if (!args.length) {
      return { text: 'JavaScript sandbox (sealed browser worker — no Node.js fs, net, process or child_process).\nRun a file:  node script.js   ·   one line:  node -e "console.log(2+2)"   ·   node -p "6*7"' };
    }
    const first = args[0];
    if (first === '-v' || first === '--version') return { text: 'JavaScript sandbox (browser) — a Node.js runtime is not installed in this page.' };
    if (first === '-h' || first === '--help') return { text: 'usage: node [-e code | -p expression | file.js] [arguments…]' };
    if (first === '-e' || first === '--eval') {
      if (args[1] == null) return { text: 'node: argument expected for -e' };
      return runJS(args[1]);
    }
    if (first === '-p' || first === '--print') {
      if (args[1] == null) return { text: 'node: argument expected for -p' };
      return runJS(args[1]);
    }
    if (first.startsWith('-')) return { text: 'node: unknown option: ' + first };
    const code = readText(first, ctx);
    if (code == null) return missingFile('node', first);
    return runJS(code);
  }

  async function sqlite(args) {
    if (!args.length) return { text: 'SQLite sandbox (a fresh in-memory database for every command).\n  sqlite3 "SELECT 2 + 2 AS answer;"\n  sqlite3 "CREATE TABLE t(n); INSERT INTO t VALUES (42); SELECT * FROM t;"' };
    let rest = args.slice();
    if (/\.(?:db|sqlite3?|sql)$/i.test(rest[0]) && rest[0] !== '.tables') rest = rest.slice(1);
    const query = rest.join(' ').trim();
    if (!query) return { text: 'SQLite sandbox: give a statement, for example  sqlite3 "SELECT 2 + 2 AS answer;"' };
    if (query === '.tables') return runSQL("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name;");
    if (query === '.schema') return runSQL('SELECT sql FROM sqlite_master WHERE sql IS NOT NULL ORDER BY name;');
    return runSQL(/;\s*$/.test(query) ? query : query + ';');
  }

  async function byFile(p, ctx) {
    const ext = (String(p).match(/\.([a-z0-9]+)$/i) || [])[1];
    const kind = ext && EXT_LANG[ext.toLowerCase()];
    const name = base(p);
    if (!kind) return { text: p + ': this shell does not know that file type. Type langs for the languages it runs.' };
    const code = readText(p, ctx);
    if (code == null) return missingFile(name, p);
    if (kind === 'python') return python('python3', [p], ctx);
    if (kind === 'javascript') return runJS(code);
    if (kind === 'sql') return runSQL(code);
    return runFile(name, code);
  }

  const NATIVE_NOTE = {
    'C': 'C and C++ need a compiler on the PC, which a page cannot start. Use Cyber › Coding › Code playground for native builds.',
    'C++': 'C and C++ need a compiler on the PC, which a page cannot start. Use Cyber › Coding › Code playground for native builds.',
    'Rust': 'Rust needs a compiler on the PC, which a page cannot start. Use Cyber › Coding › Code playground for native builds.',
    'Java': 'Java needs a JDK on the PC, which a page cannot start. Use Cyber › Coding › Code playground for it.',
    'C#': 'C# needs the .NET SDK on the PC, which a page cannot start. Use Cyber › Coding › Code playground for it.',
    'TypeScript': 'TypeScript is compiled by a toolchain on the PC. Use Cyber › Coding › Code playground; this shell runs JavaScript directly.',
    'Ruby': 'Ruby is not bundled in this shell. Python and JavaScript run offline here; Ruby belongs to the Code playground\'s native set.',
    'Perl': 'Perl is not bundled in this shell. Python and JavaScript run offline here; Perl belongs to the Code playground\'s native set.',
    'PHP': 'PHP is not bundled in this shell. Python and JavaScript run offline here; PHP belongs to the Code playground\'s native set.',
    'Lua': 'Lua is not bundled in this shell. Python and JavaScript run offline here; Lua belongs to the Code playground\'s native set.',
    'Go': 'Go needs its toolchain on the PC, which a page cannot start. Use Cyber › Coding › Code playground.'
  };

  G.list = function () {
    return [
      'LANGUAGES THAT RUN IN THIS SHELL',
      '  All of them execute inside the page: no program starts on the PC and no traffic leaves it.',
      '',
      '  python3 hello.py            real CPython 3.12 (Pyodide), plus numpy, pandas, matplotlib, scipy and chess',
      '  python3 -c "print(2**10)"   one line; the script\'s own folder is mounted as /data in Python',
      '  python3                     interactive REPL (exit() or quit() leaves it)',
      '  pip list | pip install ...  the offline package view (nothing is downloaded)',
      '  node -e "console.log(1)"    JavaScript in the sealed JS sandbox (no Node fs/net/process)',
      '  node script.js              a .js/.mjs file from this shell\'s own tree',
      '  sqlite3 "SELECT 2 + 2 AS answer;"   the SQL sandbox (a fresh in-memory database per command)',
      '  scheme x.scm · prolog x.pro · forth x.f · basic x.bas · bf x.bf   built-in interpreters',
      '  ./script.py · ./script.js · script.sql                             run by file extension',
      '  python3 -c "import requests; print((await requests.get(\'/robots.txt\')).status_code)"',
      '    inside a breach range: requests reaches the simulated target (same fake server, same objectives)',
      '  run script.py               the same, without ./',
      '',
      '  NOT RUNNABLE HERE (the page cannot start a native toolchain):',
      '  C, C++, Rust, Java, C#, TypeScript, Ruby, Perl, PHP, Lua, Go.',
      '  Those live in Cyber › Coding › Code playground; Python, JavaScript, SQL, HTML and the',
      '  built-in interpreters run here with no extra setup.',
      '',
      'EXAMPLES',
      '  echo "print(sum(range(10)))" > total.py',
      '  python3 total.py',
      '  python3 -c "import hashlib; print(hashlib.sha256(b\'flag\').hexdigest())"',
      '  node -e "console.log(Buffer.from(\'aGk=\',\'base64\').toString())"',
      '  sqlite3 "CREATE TABLE t(n); INSERT INTO t VALUES (42); SELECT * FROM t;"'
    ].join('\n');
  };

  /* ---- a language line may still be a shell line: pipes, redirects and && must not swallow it ------- */
  /* split on a separator that is outside quotes, so `python3 -c "print('a|b')"` stays one command */
  function splitTop(text, sep) {
    const out = [];
    let cur = '', q = null, esc = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (esc) { cur += ch; esc = false; continue; }
      if (ch === '\\' && q !== "'") { cur += ch; esc = true; continue; }
      if (q) { cur += ch; if (ch === q) q = null; continue; }
      if (ch === '"' || ch === "'") { q = ch; cur += ch; continue; }
      if (text.startsWith(sep, i)) { out.push(cur); cur = ''; i += sep.length - 1; continue; }
      cur += ch;
    }
    out.push(cur);
    return out;
  }

  /* the trailing `> file` / `>> file` of a line, if it has one outside quotes */
  function splitRedirect(text) {
    let q = null, esc = false, at = -1, append = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (esc) { esc = false; continue; }
      if (ch === '\\' && q !== "'") { esc = true; continue; }
      if (q) { if (ch === q) q = null; continue; }
      if (ch === '"' || ch === "'") { q = ch; continue; }
      if (ch === '>') {
        if (text[i + 1] === '>') { at = i; append = true; i++; }
        else if (text[i + 1] !== '&') { at = i; append = false; }
      }
    }
    if (at < 0) return null;
    const file = words(text.slice(at + (append ? 2 : 1)))[0] || '';
    if (!file) return null;
    return { line: text.slice(0, at).trim(), file, append };
  }

  /* text filters a pipe can feed — the same set the breach range pipes through */
  const FILTER = /^(?:grep|egrep|head|tail|wc|sort|uniq|cut|tr|cat|nl|rev|tee)$/i;
  function filterText(seg, stdin) {
    const w = words(seg), cmd = (w.shift() || '').toLowerCase();
    if (!FILTER.test(cmd)) return null;
    const text = String(stdin == null ? '' : stdin);
    const lines = text.split('\n');
    const has = re => w.some(x => re.test(x));
    const count = (flag, dflt) => { const i = w.indexOf(flag); return i >= 0 ? (Number(w[i + 1]) || dflt) : dflt; };
    switch (cmd) {
      case 'cat': return text;
      case 'rev': return lines.map(l => l.split('').reverse().join('')).join('\n');
      case 'nl': return lines.map((l, i) => String(i + 1).padStart(6) + '\t' + l).join('\n');
      case 'grep': case 'egrep': {
        const ignore = has(/^-\w*i/), invert = has(/^-\w*v/), only = has(/^-\w*c/);
        const pattern = w.find(x => !x.startsWith('-')) || '';
        let re;
        try { re = new RegExp(pattern, ignore ? 'i' : ''); } catch (e) { re = new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), ignore ? 'i' : ''); }
        const hits = lines.filter(l => re.test(l) !== invert);
        return only ? String(hits.length) : hits.join('\n');
      }
      case 'head': {
        const n = /^-\d+$/.test(w[0] || '') ? Number(w[0].slice(1)) : count('-n', 10);
        return lines.slice(0, Math.max(0, n)).join('\n');
      }
      case 'tail': {
        const n = /^-\d+$/.test(w[0] || '') ? Number(w[0].slice(1)) : count('-n', 10);
        return lines.slice(-Math.max(0, n)).join('\n');
      }
      case 'wc': {
        if (has(/^-\w*c/)) return String(text.length);
        if (has(/^-\w*w/)) return String(text.split(/\s+/).filter(Boolean).length);
        return String(lines.length);
      }
      case 'sort': {
        let rows = lines.slice();
        rows.sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
        if (has(/^-\w*r/)) rows.reverse();
        if (has(/^-\w*u/)) rows = rows.filter((l, i) => i === 0 || l !== rows[i - 1]);
        return rows.join('\n');
      }
      case 'uniq': {
        const out = [];
        for (const l of lines) {
          const last = out[out.length - 1];
          if (last && last.text === l) last.n++;
          else out.push({ text: l, n: 1 });
        }
        return out.map(x => has(/^-\w*c/) ? String(x.n).padStart(7) + ' ' + x.text : x.text).join('\n');
      }
      case 'cut': {
        const at = w.findIndex(x => /^-d/.test(x));
        const d = at < 0 ? '\t' : (w[at].length > 2 ? w[at].slice(2) : (w[at + 1] || '\t'));
        const f = w.find(x => /^-f/.test(x));
        const field = Math.max(1, parseInt(!f ? '1' : (f.length > 2 ? f.slice(2) : (w[w.indexOf(f) + 1] || '1')), 10) || 1);
        return lines.map(l => String(l.split(d)[field - 1] || '')).join('\n');
      }
      case 'tr': {
        if (has(/^-d/)) {
          const i = w.findIndex(x => /^-d/.test(x));
          const chars = (i >= 0 && w[i].length > 2 ? w[i].slice(2) : w[i + 1]) || '';
          const set = new Set(chars.split(''));
          return text.split('').filter(ch => !set.has(ch)).join('');
        }
        const [from = '', to = ''] = w.filter(x => !x.startsWith('-'));
        const a = from.length === 3 && from[1] === '-' ? from.charCodeAt(0) : null;
        const b = to.length === 3 && to[1] === '-' ? to.charCodeAt(0) : null;
        if (a != null && b != null) {
          return text.split('').map(ch => {
            const c = ch.charCodeAt(0);
            return c >= a && c <= a + (b - a) ? String.fromCharCode(c - a + b) : ch;
          }).join('');
        }
        const map = {};
        for (let i = 0; i < from.length; i++) map[from[i]] = to[i] || from[i];
        return text.split('').map(ch => map[ch] != null ? map[ch] : ch).join('');
      }
      case 'tee': {
        const name = w.find(x => !x.startsWith('-'));
        if (name && ctxWrite) { try { ctxWrite(name, text, false); } catch (e) { } }
        return text;
      }
      default: return null;
    }
  }

  /* the writer a redirect uses: the shell hands one in, so `python3 x.py > out.txt` really creates out.txt */
  let ctxWrite = null;
  const LANG_WORDS = /^(?:langs|languages|python3?|py|pip3?|node|nodejs|js|sqlite3|sqlite|scheme|scm|prolog|forth|basic|bf|brainfuck|ook|run|gcc|cc|g\+\+|rustc|javac|java|ruby|perl|php|lua|go|dotnet|tsc)$/i;
  function isLang(raw) {
    const head = String(raw || '').trim().split(/\s+/)[0] || '';
    return LANG_WORDS.test(head) || /^(?:\.{0,2}\/)?[^\s/]+\.(?:py|pyw|js|mjs|cjs|sql|scm|pro|forth|f|bas|bf|ook)$/i.test(head);
  }

  async function dispatch(raw, ctx) {
    const w = words(raw);
    const cmd = (w[0] || '').toLowerCase();
    const args = w.slice(1);
    try {
      if (cmd === 'langs' || cmd === 'languages') return { text: G.list() };
      if (cmd === 'python3' || cmd === 'python' || cmd === 'py') return python(cmd === 'py' ? 'python3' : cmd, args, ctx, raw);
      if (cmd === 'pip' || cmd === 'pip3') {
        const py = TP().python;
        if (!py) return { text: 'pip: the bundled interpreter is not loaded in this page.' };
        const spec = py.parse(raw, ctx || { shell: 'bash', tree: {}, cwd: [], home: [] });
        return spec ? { text: spec.text != null ? spec.text : '(pip has no output)' } : { text: 'pip: this line uses shell syntax; let the shell run it.' };
      }
      if (cmd === 'node' || cmd === 'nodejs') return node(args, ctx);
      if (cmd === 'js' && args.length) return node(args, ctx);
      if (cmd === 'sqlite3' || cmd === 'sqlite') return sqlite(args);
      if (CLASSIC[cmd]) {
        const code = args.length ? readText(args[0], ctx) : null;
        if (args.length && code == null) return missingFile(cmd, args[0]);
        if (!args.length) return { text: cmd + ': give a script file, for example  ' + cmd + ' hello.' + (CLASSIC[cmd] || 'scm') };
        return runFile('script.' + (CLASSIC[cmd] || 'scm'), code);
      }
      const nativeKey = Object.keys(NATIVE_NOTE).find(k => k.toLowerCase() === cmd);
      if (nativeKey) {
        return { text: cmd + ': ' + NATIVE_NOTE[nativeKey] + '\nType langs to see what this shell really runs.' };
      }
      if (cmd === 'run') {
        if (!args.length) return { text: 'usage: run <file>   (for example run hello.py)' };
        return byFile(args[0], ctx);
      }
      if (/^\.{0,2}\//.test(w[0]) || /^[^\s/]+\.(?:py|pyw|js|mjs|cjs|sql|scm|pro|forth|f|bas|bf|ook)$/i.test(w[0])) {
        return byFile(w[0].replace(/^\.{0,2}\//, ''), ctx);
      }
      return null;
    } catch (e) {
      return { text: cmd + ': ' + String(e && e.message || e) };
    }
  }

  /* ---- a full command line: `python3 x.py > out.txt`, `python3 -c … | grep token`, `node a.js && python3 b.py` ---- */
  /* one command line: `python3 x.py`, `python3 -c … | grep token`, `./a.js > out.txt` */
  async function runLine(raw, ctx) {
    const redirect = splitRedirect(raw);
    const body = redirect ? redirect.line : raw;
    if (!body) return null;
    const segs = splitTop(body, '|').map(x => x.trim());
    if (!isLang(segs[0])) return null;
    /* every stage after the first must be a filter, or the whole line belongs to the shell */
    for (const seg of segs.slice(1)) if (seg && !FILTER.test(words(seg)[0] || '')) return null;
    ctxWrite = ctx && typeof ctx.write === 'function' ? ctx.write : null;
    try {
      const first = await dispatch(segs[0], ctx);
      if (!first) return null;
      let out = first.text == null ? '' : String(first.text);
      for (const seg of segs.slice(1)) {
        if (!seg) continue;
        out = filterText(seg, out) || '';
      }
      return redirect ? writeOut(out, redirect, ctx) : { text: out };
    } finally { ctxWrite = null; }
  }

  G.execute = async function (line, ctx) {
    const raw = String(line == null ? '' : line).trim();
    if (!raw) return null;
    /* && chains run only when this shell wrote at least one of them, so plain shell lines stay the shell's.
       Each part carries its own redirect: `echo … > t.py && python3 t.py` creates t.py and then runs it. */
    const chain = splitTop(raw, '&&').map(x => x.trim()).filter(Boolean);
    if (chain.length > 1) {
      if (!chain.some(part => { const r = splitRedirect(part); return isLang(r ? r.line : part); })) return null;
      const texts = [];
      for (const part of chain) {
        const redirect = splitRedirect(part);
        const cmdline = redirect ? redirect.line : part;
        if (!cmdline) continue;
        if (isLang(cmdline)) {
          const r = await runLine(part, ctx);
          if (r === null) return null;
          texts.push(r.text == null ? '' : String(r.text));
        } else if (ctx && typeof ctx.shellRun === 'function') {
          try { texts.push(String(ctx.shellRun(part) || '')); } catch (e) { texts.push('bash: ' + String(e && e.message || e)); }
          /* a shell half can create the file the next half runs */
          if (typeof ctx.refresh === 'function') { try { ctx.refresh(); } catch (e) { } }
        } else return null;
      }
      return { text: texts.filter(Boolean).join('\n') };
    }
    return runLine(raw, ctx);
  };

  /* `> file` / `>> file`: the shell hands in a writer for its own tree; without one the text is still returned */
  function writeOut(text, redirect, ctx) {
    const value = String(text == null ? '' : text);
    const write = ctx && typeof ctx.write === 'function' ? ctx.write : null;
    if (!write) return { text: value + '\n(could not write ' + redirect.file + ': this shell has no file layer)' };
    try {
      const ok = write(redirect.file, redirect.append ? value + '\n' : value + '\n', redirect.append);
      if (ok === false) return { text: 'bash: ' + redirect.file + ': cannot write here' };
      return { text: '' };
    } catch (e) {
      return { text: 'bash: ' + redirect.file + ': ' + String(e && e.message || e) };
    }
  }

  /* ---- the Python REPL (a persistent namespace; expressions echo their value like real Python) ---- */
  G.startPython = function (ctx) {
    if (!APP().interp || !APP().interp.session) return null;
    let session = null, buffer = [], booted = false;
    const files = filesNear(ctx);
    const hostCall = ctx && typeof ctx.hostCall === 'function' ? ctx.hostCall : null;
    const run = async code => {
      try {
        if (!session) session = APP().interp.session();
        if (hostCall && !booted) {
          const b = await session.run(PY_PRELUDE, { files: [], argv: ['-'], collectFigures: false, hostCall, noScan: ['requests'] });
          booted = !!(b && b.ok);
        }
        const r = await session.run(code, { files, argv: ['-'], collectFigures: false, hostCall, noScan: hostCall ? ['requests'] : null });
        const out = [r && r.stdout, r && r.value, r && !r.ok ? (r.error || 'The program did not run.') : '']
          .map(x => String(x == null ? '' : x).trim()).filter(Boolean).join('\n');
        return out;
      } catch (e) {
        return 'python3: ' + String(e && e.message || e);
      }
    };
    const api = {
      kind: 'python',
      prompt: '>>> ',
      banner: VERSION + '\nThe same sealed sandbox as Cyber › Coding: variables persist until you leave, /data holds this folder\'s text files.\n' +
        (hostCall ? 'A simulated target is in scope: `import requests` then `r = await requests.get(url)` (the sandbox has no network of its own).\n' : '') +
        'exit() or quit() leaves the interpreter; Ctrl+C is handled by the terminal.',
      async push(line) {
        const text = String(line == null ? '' : line);
        const t = text.trim();
        if (!buffer.length && /^(?:exit\(\)|quit\(\)|exit|quit|\.exit|\.quit)$/.test(t)) {
          try { if (session) session.close(); } catch (e) { }
          return { exit: true, text: 'Leaving the Python interpreter.' };
        }
        if (!buffer.length && t.endsWith(':')) { buffer.push(text); return { cont: true, text: '' }; }
        if (buffer.length) {
          if (!t) {
            const code = buffer.join('\n');
            buffer = [];
            return { text: await run(code) };
          }
          buffer.push(text);
          return { cont: true, text: '' };
        }
        if (!t) return { text: '' };
        return { text: await run(text) };
      }
    };
    return api;
  };

  G.supported = Object.keys(EXT_LANG);
})();
