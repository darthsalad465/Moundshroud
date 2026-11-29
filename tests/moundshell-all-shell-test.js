// The combined MoundShell shell: one terminal that answers to bash, POSIX sh, Zsh/macOS, Command Prompt and
// PowerShell at once. This checks the command sets really are merged (not just relabelled), that the ambiguous
// names decide by what you type, that files/cwd carry across shells, and that the Help window is the union manual.
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

async function run(ok) {
  const root = path.join(__dirname, '..');
  const rd = f => fs.readFileSync(path.join(root, f), 'utf8');

  const store = new Map();
  const openedManuals = [];
  const shellWrites = [];
  let activeTab = 'cyber';

  function makeEl(tag) {
    const el = {
      tagName: String(tag || 'DIV').toUpperCase(),
      id: '', className: '', style: {}, dataset: {}, value: '', textContent: '', hidden: false,
      children: [], listeners: {},
      classList: {
        _set: new Set(),
        add(...a) { a.forEach(x => this._set.add(x)); },
        remove(...a) { a.forEach(x => this._set.delete(x)); },
        toggle(x, f) { const on = f === undefined ? !this._set.has(x) : !!f; if (on) this._set.add(x); else this._set.delete(x); return on; },
        contains(x) { return this._set.has(x); }
      },
      setAttribute(k, v) { this['_' + k] = v; },
      getAttribute(k) { return this['_' + k] || null; },
      addEventListener(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); },
      removeEventListener() { },
      focus() { }, blur() { }, remove() { }, click() { if (typeof this.onclick === 'function') this.onclick(); },
      appendChild(c) { this.children.push(c); return c; },
      querySelector(sel) {
        if (sel.startsWith('#')) return this._byId[sel.slice(1)] || null;
        if (sel.startsWith('[data-aeshell=')) return this._byAttr[sel] || makeEl('button');
        return null;
      },
      querySelectorAll() { return []; },
      closest() { return null; },
      _byId: {}, _byAttr: {}
    };
    let html = '';
    Object.defineProperty(el, 'innerHTML', {
      get: () => html,
      set: v => {
        html = String(v);
        el._byId = {};
        for (const m of html.matchAll(/id="([^"]+)"/g)) {
          const sub = makeEl('div');
          sub.id = m[1];
          el._byId[m[1]] = sub;
        }
      }
    });
    return el;
  }

  const body = makeEl('body');
  const document = {
    readyState: 'complete', body, createElement: makeEl,
    querySelector: () => null, querySelectorAll: () => [],
    addEventListener() { }, removeEventListener() { }, fullscreenElement: null
  };

  const A = {
    cur: 'cyber',
    tabs: { cyber: { label: 'Cyber' }, web: { label: 'Browser' }, chat: { label: 'Chat' } },
    showTab(id) { activeTab = id; A.cur = id; },
    toast() { },
    cyberVirus: { active: () => false, clean: () => { } },
    cyberDesktop: { api: { openSite: () => true } },
    lib: { init: async () => { }, openUrl: () => { }, openSite: () => { }, hub: () => { }, tabs: () => [], current: () => ({ url: '', title: '' }), libraryOf: () => null }
  };

  const mockFiles = {
    'server.js': '// Moundshroud server\nconst PORT = 47231;\n',
    'notes.txt': 'patch Thursday\nalpha line\nbeta line\n',
    'todo.txt': 'ship now\nfix bug\n',
    'web/js/sample.js': '// terminal sample\nconsole.log("hi");\n'
  };

  const fetch = async (url, opts) => {
    const u = String(url);
    if (u.startsWith('/api/appedit/shell?meta=1')) {
      return { ok: true, status: 200, json: async () => ({ files: Object.entries(mockFiles).map(([rel, text]) => ({ rel, size: text.length, at: 1, text: true })), pcShells: { shells: [] } }) };
    }
    if (u.startsWith('/api/appedit/shell?brief=1')) return { ok: true, status: 200, json: async () => ({ sig: 'sig1' }) };
    if (u.startsWith('/api/appedit/shellfiles')) {
      const b = JSON.parse((opts && opts.body) || '{}');
      const out = {};
      for (const rel of (b.files || [])) if (rel in mockFiles) out[rel] = mockFiles[rel];
      return { ok: true, status: 200, json: async () => ({ files: out }) };
    }
    if (u.startsWith('/api/appedit/shellwrite')) {
      const b = JSON.parse((opts && opts.body) || '{}');
      shellWrites.push(b);
      const save = (b.save || []).map(f => f.rel);
      return { ok: true, status: 200, json: async () => ({ saved: save, created: save, removed: b.remove || [], folders: b.mkdir || [], refused: [], at: {}, sig: 'sig2' }) };
    }
    if (u.startsWith('/api/pcshell/shells')) return { ok: true, status: 200, json: async () => ({ shells: [] }) };
    if (u.startsWith('/api/lib/mine')) return { ok: true, status: 200, json: async () => ({ libraries: [] }) };
    if (u.startsWith('/api/lib/books')) return { ok: true, status: 200, json: async () => ({ books: [] }) };
    return { ok: true, status: 200, json: async () => ({}) };
  };

  const ctx = {
    window: {}, globalThis: {}, self: {}, document, A, fetch,
    navigator: { platform: 'Win32', userAgent: 'Mozilla/5.0', hardwareConcurrency: 8, onLine: true, language: 'en-US' },
    screen: { width: 1920, height: 1080 }, innerWidth: 1400, innerHeight: 900,
    addEventListener() { }, removeEventListener() { },
    console, Math, Date, JSON, Array, Object, String, Number, Boolean, RegExp, Error, TypeError, RangeError,
    Map, Set, Promise, Uint8Array, Uint32Array, Int32Array, TextEncoder, URL, URLSearchParams, AbortController,
    parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent,
    btoa: s => Buffer.from(s, 'binary').toString('base64'),
    atob: s => Buffer.from(s, 'base64').toString('binary'),
    setTimeout: () => 1, clearTimeout() { }, setInterval: () => 1, clearInterval() { },
    MutationObserver: class { observe() { } disconnect() { } },
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) }
  };
  ctx.self = ctx.window = ctx.globalThis = ctx;
  vm.createContext(ctx);

  const scripts = [
    'web/js/repo-store.js', 'web/js/cyber-crack.js', 'web/js/terminal-unix.js',
    'web/js/terminal-commands-shared.js', 'web/js/terminal-windows-commands.js', 'web/js/terminal-complete.js',
    'web/js/terminal-pc-profile.js', 'web/js/terminal-ops-training.js', 'web/js/terminal-ops-rules.js',
    'web/js/terminal-playground-data.js', 'web/js/terminal-playground-data2.js', 'web/js/terminal-playground-data3.js',
    'web/js/terminal-labyrinth-data.js', 'web/js/terminal-labyrinth-data2.js', 'web/js/terminal-labyrinth.js',
    'web/js/terminal-puzzles.js', 'web/js/terminal-pentest.js', 'web/js/cyber-tor.js',
    'web/js/cyber-web-universe.js',
    'web/js/moundshell-view.js', 'web/js/moundshell-sandbox-controls.js', 'web/js/moundshell-notepad.js',
    'web/js/moundshell.js'
  ];
  for (const f of scripts) vm.runInContext(rd(f), ctx, { filename: f });

  /* the help window: catch what the shell hands it, and give each sandbox shell a one-page manual so the merged
     list has something from every shell to merge */
  ctx.TerminalPlayground.manual = {
    buildIndex(shell) {
      const one = { bash: ['ls'], sh: ['printf'], zsh: ['brew'], cmd: ['certutil'], powershell: ['Get-ChildItem'] }[shell.id] || [];
      return { pages: one.map(name => ({ key: name.toLowerCase(), name, chapter: shell.name + ' commands', syntax: name, description: ['from ' + shell.name], aliases: [], options: [], examples: [] })) };
    },
    create() {
      return {
        open(shellObj, mode, palette, topic) { openedManuals.push({ shellObj, mode, topic, choices: ctx.TerminalPlayground.manual && shellObj }); },
        close() { }
      };
    }
  };

  await ctx.AppShell.open();
  ok('the shell dropdown offers MoundShell (all shells) next to every other shell',
    ctx.AppShell.state().shells.some(s => s.id === 'all' && /all shells/i.test(s.name)));

  ctx.AppShell.setShell('all');
  ok('picking it switches the terminal to the combined shell in App-only mode',
    ctx.AppShell.state().shell === 'all' && ctx.AppShell.state().scope === 'app');

  const sh = async c => String(await ctx.AppShell.exec(c) || '');

  /* ---- bash & POSIX sh ------------------------------------------------------------------------------ */
  const ls = await sh('ls');
  const grep = await sh('grep -c PORT server.js');
  const findUnix = await sh('find . -name "*.js"');
  const awk = await sh('awk \'{print $1}\' notes.txt');
  const treeUnix = await sh('tree -L 1');
  ok('bash & sh commands run in the combined shell (ls, grep, find, awk, tree -L)',
    ls.includes('server.js') && grep.trim() === '1' && findUnix.includes('./server.js') &&
    awk.includes('patch') && treeUnix.includes('web/') && !treeUnix.includes('sample.js'),
    JSON.stringify({ grep, findUnix: findUnix.slice(0, 60), awk: awk.slice(0, 40) }));

  /* ---- Command Prompt --------------------------------------------------------------------------------- */
  const dir = await sh('dir /b');
  const typeWin = await sh('type notes.txt');
  const findWin = await sh('find "patch" notes.txt');
  const findstr = await sh('findstr /i "ship" todo.txt');
  const sortWin = await sh('sort /r todo.txt');
  const ipconfig = await sh('ipconfig');
  const tasklist = await sh('tasklist');
  const certutil = await sh('certutil -hashfile notes.txt SHA256');
  const setVar = await sh('set ALLSHELL_TEST=combined77');
  const echoVar = await sh('echo %ALLSHELL_TEST%');
  const whereWin = await sh('where notes.txt');
  ok('Command Prompt commands run in the combined shell (dir, type, find, findstr, sort /r, ipconfig, tasklist, certutil, %VAR%, where)',
    dir.includes('server.js') && typeWin.includes('patch Thursday') && findWin.includes('patch Thursday') &&
    findstr.includes('ship') && sortWin.split('\n')[0].includes('todo') === false &&
    ipconfig.includes('Windows IP Configuration') && /Image Name|PID/.test(tasklist) &&
    /SHA256/.test(certutil) && echoVar.trim() === 'combined77' && whereWin.includes('notes.txt'),
    JSON.stringify({ dir: dir.slice(0, 30), ipconfig: ipconfig.slice(0, 30), echoVar, whereWin }));

  /* ---- PowerShell -------------------------------------------------------------------------------------- */
  const gci = await sh('Get-ChildItem');
  const gc = await sh('Get-Content notes.txt');
  const gps = await sh('Get-Process');
  const gsv = await sh('Get-Service');
  const sls = await sh('Select-String -Pattern "PORT" -Path server.js');
  const gfh = await sh('Get-FileHash notes.txt');
  const wo = await sh('Write-Output "ps-ok"');
  const tp = await sh('Test-Path server.js');
  const setContent = await sh('Set-Content ps-made.txt "made by powershell"');
  const readBack = await sh('gc ps-made.txt');
  const pipe = await sh('Get-Process | Sort-Object CPU -Descending | Select-Object -First 2');
  ok('PowerShell cmdlets run in the combined shell (Get-ChildItem, Get-Content, Get-Process, Get-Service, Select-String, Get-FileHash, Write-Output, Test-Path, Set-Content, pipelines)',
    gci.includes('server.js') && gc.includes('patch Thursday') && /explorer|chrome|code/.test(gps) &&
    gsv.includes('Dhcp') && sls.includes('47231') && gfh.includes('Hash') && wo.trim() === 'ps-ok' &&
    tp.trim() === 'True' && readBack.includes('made by powershell') && /ProcessName/.test(pipe),
    JSON.stringify({ gci: gci.slice(0, 40), pipe: pipe.slice(0, 60), sls: sls.slice(0, 40) }));

  /* ---- Zsh / macOS ------------------------------------------------------------------------------------- */
  const swVers = await sh('sw_vers');
  const brew = await sh('brew list');
  const pick = await sh('echo "copied-in-all" | pbcopy');
  const pbpaste = await sh('pbpaste');
  const mdfind = await sh('mdfind patch');
  const sysctl = await sh('sysctl -n hw.ncpu');
  ok('Zsh & macOS tools run in the combined shell (sw_vers, brew, pbcopy/pbpaste, mdfind, sysctl)',
    swVers.includes('ProductName') && brew.includes('ripgrep') && pbpaste.includes('copied-in-all') &&
    mdfind.includes('notes.txt') && /^\d+$/.test(sysctl.trim()),
    JSON.stringify({ swVers: swVers.slice(0, 30), pbpaste, sysctl }));

  /* ---- the same word, decided by what you type ---------------------------------------------------------- */
  const typeFile = await sh('type notes.txt');
  const typeCmd = await sh('type ls');
  const findText = await sh('find "patch" notes.txt');
  const findPath = await sh('find . -name "*.txt"');
  ok('commands that mean different things in different shells decide by what you type (type/find, /switches)',
    typeFile.includes('patch Thursday') && /is \/usr\/bin\/ls|builtin/.test(typeCmd) &&
    findText.includes('patch Thursday') && !findText.includes('./') && findPath.includes('./notes.txt') && !findPath.includes('patch'),
    JSON.stringify({ typeCmd: typeCmd.slice(0, 50), findText: findText.slice(0, 40), findPath: findPath.slice(0, 40) }));

  /* ---- one disk, one cwd, whichever shell wrote the file ------------------------------------------------ */
  const wroteInPs = await sh('Set-Content cross.txt "from powershell"');
  const readInCmd = await sh('type cross.txt');
  const copyInCmd = await sh('copy cross.txt cross-copy.txt');
  const readInBash = await sh('cat cross-copy.txt');
  const delInCmd = await sh('del cross-copy.txt');
  const goneInBash = await sh('ls cross-copy.txt');
  ok('files and folders are shared by every shell in the combined shell (Set-Content → type → copy → cat → del)',
    readInCmd.includes('from powershell') && copyInCmd.includes('1 file(s) copied') &&
    readInBash.includes('from powershell') && /cannot access|No such file/.test(goneInBash),
    JSON.stringify({ readInCmd, copyInCmd, goneInBash }));

  const unknown = await sh('definitely-not-a-command-xyz');
  ok('an unknown command says it is unknown in every shell, and points at help',
    /not found in any shell/i.test(unknown) && /help/.test(unknown), unknown);

  /* ---- the Help window is the union manual ------------------------------------------------------------- */
  await sh('help');
  const help = openedManuals[openedManuals.length - 1];
  const extras = (help && help.shellObj.extraCommands) || [];
  const names = extras.map(e => String(e.name || '').toLowerCase());
  const chapters = new Set(extras.map(e => String(e.chapter || '')));
  ok('Help in the combined shell lists every command from every shell, each saying which shells it belongs to',
    names.includes('ls') && names.includes('brew') && names.includes('certutil') &&
    names.includes('get-childitem') && names.includes('git') &&
    extras.some(e => /Available in: .*PowerShell/.test(String((e.description || []).join(' ')))),
    JSON.stringify({ count: extras.length, has: ['ls', 'brew', 'certutil', 'get-childitem', 'git'].map(n => n + ':' + names.includes(n)), chapters: [...chapters].slice(0, 6) }));

  ok('Help in the combined shell names itself as the combined shell',
    /all shells/i.test(String(help && help.shellObj.modeName || '')) && help.shellObj.helpId === 'moundshell',
    JSON.stringify({ modeName: help && help.shellObj.modeName, helpId: help && help.shellObj.helpId }));

  /* ---- the other shells are untouched ------------------------------------------------------------------ */
  ctx.AppShell.setShell('bash');
  const bashStillBash = await sh('ls');
  const bashNoCmdlet = await sh('certutil -hashfile notes.txt SHA256');
  ctx.AppShell.setShell('cmd');
  const cmdStillCmd = await sh('dir /b');
  ctx.AppShell.setShell('all');
  ok('the single-shell modes still behave exactly as before (bash has no Windows certutil, cmd still has dir)',
    bashStillBash.includes('server.js') && /not found|No such file/i.test(bashNoCmdlet) && cmdStillCmd.includes('server.js'),
    JSON.stringify({ bashNoCmdlet: bashNoCmdlet.slice(0, 60) }));

  ok('the combined shell wrote through the app\'s own file API, like every other shell',
    shellWrites.some(w => (w.save || []).some(f => f.rel === 'ps-made.txt')), JSON.stringify(shellWrites.length));
}

module.exports = run;

if (require.main === module) {
  let pass = 0, fail = 0;
  const ok = (name, cond, detail) => {
    if (cond) { pass++; console.log('  ok   ' + name); }
    else { fail++; console.log('  FAIL ' + name + (detail ? '  ->  ' + detail : '')); }
  };
  run(ok).then(() => {
    console.log('\n' + pass + ' passed, ' + fail + ' failed');
    process.exit(fail ? 1 : 0);
  }).catch(e => { console.error(e); process.exit(1); });
}
