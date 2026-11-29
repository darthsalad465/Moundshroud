// Comprehensive test suite for MoundShell multi-shell dropdown, Whole-PC toggle,
// PowerShell/CMD/Bash/sh command parity, Help popup coverage, and real PC shell execution.
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const pcshell = require('../lib/pcshell');

async function run(ok) {
  const root = path.join(__dirname, '..');
  const rd = f => fs.readFileSync(path.join(root, f), 'utf8');

  /* ---- 1. Real PC shell backend (lib/pcshell.js) ---- */
  const detected = pcshell.detectShells(true);
  ok('pcshell: detects installed OS shells on this PC (incl. Zsh compat on Windows)',
    Array.isArray(detected.shells) && detected.shells.some(s => s.id === 'powershell' && s.available) &&
    detected.shells.some(s => s.id === 'cmd' && s.available) &&
    detected.shells.some(s => s.id === 'zsh' && s.available),
    JSON.stringify(detected.shells.map(s => s.id + ':' + s.available)));

  const sid = 'test-multishell-' + Date.now();
  pcshell.resetSession(sid, root);
  const ps1 = await pcshell.exec({ sessionId: sid, shell: 'powershell', command: '$n = 21' });
  const ps2 = await pcshell.exec({ sessionId: sid, shell: 'powershell', command: 'Write-Output ($n * 2)' });
  const ps3 = await pcshell.exec({ sessionId: sid, shell: 'powershell', command: 'Get-ChildItem server.js | Select-Object -ExpandProperty Name' });
  const psTree = await pcshell.exec({ sessionId: sid, shell: 'powershell', command: 'tree -L 1 lib' });
  ok('pcshell: real PowerShell runs commands, pipes, tree -L 1, and preserves variables cleanly without CLIXML',
    ps1.ok && ps2.ok && ps2.output.trim() === '42' && !ps2.output.includes('CLIXML') && ps3.output.trim() === 'server.js' &&
    psTree.ok && psTree.output.includes('pcshell.js') && psTree.output.includes('├── '),
    JSON.stringify({ ps1: ps1.output, ps2: ps2.output, ps3: ps3.output, psTree: psTree.output.slice(0, 120) }));

  const cmd1 = await pcshell.exec({ sessionId: sid, shell: 'cmd', command: 'cd lib && echo in-lib' });
  const cmd2 = await pcshell.exec({ sessionId: sid, shell: 'cmd', command: 'dir /b pcshell.js' });
  const cmdTree = await pcshell.exec({ sessionId: sid, shell: 'cmd', command: 'tree -L 1 .' });
  const cmd3 = await pcshell.exec({ sessionId: sid, shell: 'cmd', command: 'set MS_TEST=works99' });
  const cmd4 = await pcshell.exec({ sessionId: sid, shell: 'cmd', command: 'echo %MS_TEST%' });
  ok('pcshell: real Command Prompt preserves cwd across calls, runs tree/pipes/dir, and remembers set variables',
    cmd1.ok && cmd1.output.trim() === 'in-lib' && cmd1.cwd.toLowerCase().endsWith(path.sep + 'lib') &&
    cmd2.output.trim() === 'pcshell.js' && cmdTree.ok && cmdTree.output.includes('pcshell.js') && cmdTree.output.includes('├── ') &&
    cmd3.ok && cmd4.output.trim() === 'works99',
    JSON.stringify({ cmd1, cmd2, cmdTree: cmdTree.output.slice(0, 120), cmd4 }));

  /* Verify live PC shims used by Bash, POSIX sh, and Zsh in Whole-PC mode */
  const cp = require('child_process');
  const shimPath = path.join(root, 'lib', 'pcshell-shims.js');
  const runShim = (args, input) => cp.spawnSync(process.execPath, [shimPath, ...args], { cwd: root, encoding: 'utf8', input, windowsHide: true });
  const shimChecks = [
    ['tree -L 1 lib', runShim(['tree', '-L', '1', 'lib']).stdout.includes('pcshell-shims.js')],
    ['tree -d -L 1 web', runShim(['tree', '-d', '-L', '1', 'web']).stdout.includes('js/')],
    ['free -h', runShim(['free', '-h']).stdout.includes('Mem:')],
    ['lscpu', runShim(['lscpu']).stdout.includes('CPU(s):')],
    ['uptime', runShim(['uptime']).stdout.includes('up ')],
    ['ip a', runShim(['ip', 'a']).stdout.includes('inet ')],
    ['jq pipe', runShim(['jq', '-r', '.name'], '{"name":"moundshroud"}').stdout.trim() === 'moundshroud'],
    ['rev pipe', runShim(['rev'], 'hello').stdout.trim() === 'olleh'],
    ['tac pipe', runShim(['tac'], 'a\nb\nc\n').stdout.trim() === 'c\nb\na'],
    ['nl pipe', runShim(['nl'], 'one\ntwo\n').stdout.includes('1\tone')],
    ['xxd -p', runShim(['xxd', '-p'], 'hi').stdout.trim() === '6869'],
    ['shasum -a 256', /^[0-9a-f]{64}\s+server\.js$/.test(runShim(['shasum', '-a', '256', 'server.js']).stdout.trim())],
    ['md5 -q -s abc', runShim(['md5', '-q', '-s', 'abc']).stdout.trim() === '900150983cd24fb0d6963f7d28e17f72'],
    ['mdls server.js', runShim(['mdls', 'server.js']).stdout.includes('kMDItemFSName')],
    ['mdfind -name', runShim(['mdfind', '-name', 'pcshell-shims', '-onlyin', 'lib']).stdout.includes('pcshell-shims.js')],
    ['sw_vers', runShim(['sw_vers']).stdout.includes('ProductName:')],
    ['sysctl hw.ncpu', runShim(['sysctl', '-n', 'hw.ncpu']).stdout.trim().match(/^\d+$/) !== null],
    ['vm_stat', runShim(['vm_stat']).stdout.includes('Mach Virtual Memory')],
    ['scutil --get', runShim(['scutil', '--get', 'ComputerName']).stdout.trim().length > 0],
    ['cal', runShim(['cal']).stdout.includes('Su Mo Tu We Th Fr Sa')],
    ['bc', runShim(['bc'], '6*7').stdout.trim() === '42'],
    ['rot13', runShim(['rot13', 'hello']).stdout.trim() === 'uryyb'],
    ['hex -d', runShim(['hex', '-d', '6869']).stdout.trim() === 'hi'],
    ['base32', runShim(['base32', '-d', runShim(['base32', 'mound']).stdout.trim()]).stdout.trim() === 'mound']
  ];
  const badShims = shimChecks.filter(([, pass]) => !pass).map(([name]) => name);
  ok('pcshell-shims: all ' + shimChecks.length + ' Whole-PC Unix/macOS shims (tree, free, lscpu, ip, jq, rev, shasum, md5, mdfind, sw_vers, sysctl, bc, …) work live',
    badShims.length === 0, badShims.join(', '));

  /* ---- 2. Full MoundShell DOM + API harness ---- */
  const store = new Map();
  const shellWrites = [];
  const pcExecCalls = [];
  const openedManuals = [];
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
        if (!el._preserveChildren) {
          el._byId = {};
          for (const m of html.matchAll(/id="([^"]+)"/g)) {
            const sub = makeEl('div');
            sub.id = m[1];
            el._byId[m[1]] = sub;
          }
          el._byAttr = {};
          for (const m of html.matchAll(/data-aeshell="([^"]+)"/g)) el._byAttr['[data-aeshell="' + m[1] + '"]'] = makeEl('button');
        }
      }
    });
    return el;
  }

  const body = makeEl('body');
  const document = {
    readyState: 'complete',
    body,
    createElement: makeEl,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() { },
    removeEventListener() { },
    fullscreenElement: null
  };

  const A = {
    cur: 'cyber',
    tabs: { cyber: { label: 'Cyber' }, web: { label: 'Browser' }, chat: { label: 'Chat' } },
    showTab(id) { activeTab = id; A.cur = id; },
    toast() { },
    cyberVirus: { active: () => false, clean: () => { } },
    cyberDesktop: { api: { openSite: () => true } },
    lib: {
      init: async () => { }, openUrl: () => { }, openSite: () => { }, hub: () => { },
      tabs: () => [], current: () => ({ url: '', title: '' }), libraryOf: () => null
    }
  };

  const mockFiles = {
    'server.js': '// Moundshroud server\nconst PORT = 47231;\n',
    'notes.txt': 'patch Thursday\nalpha line\nbeta line\n',
    'runbook.txt': 'step 1\nstep 2\nship release\n',
    'todo.txt': 'ship now\nfix bug\n',
    'web/js/sample.js': '// terminal sample\nconsole.log("hi");\n',
    'Documents/readme.txt': 'hello docs\n',
    'Scripts/build.ps1': 'Write-Output "ok"\n'
  };

  const fetch = async (url, opts) => {
    const u = String(url);
    if (u.startsWith('/api/appedit/shell?meta=1')) {
      return {
        ok: true, status: 200,
        json: async () => ({
          files: Object.entries(mockFiles).map(([rel, text]) => ({ rel, size: text.length, at: 1, text: true })),
          pcShells: detected
        })
      };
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
    if (u.startsWith('/api/pcshell/shells')) return { ok: true, status: 200, json: async () => detected };
    if (u.startsWith('/api/pcshell/exec')) {
      const b = JSON.parse((opts && opts.body) || '{}');
      pcExecCalls.push(b);
      const res = await pcshell.exec({ sessionId: sid, shell: b.shell, command: b.command, cwd: b.cwd });
      return { ok: true, status: 200, json: async () => res };
    }
    if (u.startsWith('/api/pcshell/complete')) {
      const b = JSON.parse((opts && opts.body) || '{}');
      const res = pcshell.completePath({ sessionId: sid, cwd: b.cwd || process.cwd(), prefix: b.prefix || '', dirsOnly: !!b.dirsOnly, shell: b.shell });
      return { ok: true, status: 200, json: async () => res };
    }
    if (u.startsWith('/api/pcshell/kill')) return { ok: true, status: 200, json: async () => ({ ok: true, killed: false }) };
    if (u.startsWith('/api/lib/mine')) return { ok: true, status: 200, json: async () => ({ libraries: [] }) };
    if (u.startsWith('/api/lib/books')) return { ok: true, status: 200, json: async () => ({ books: [] }) };
    return { ok: true, status: 200, json: async () => ({}) };
  };

  const ctx = {
    window: {}, globalThis: {}, self: {}, document, A, fetch,
    navigator: { platform: 'Win32', userAgent: 'Mozilla/5.0', hardwareConcurrency: 8, onLine: true, language: 'en-US' },
    screen: { width: 1920, height: 1080 },
    innerWidth: 1400, innerHeight: 900,
    addEventListener() { }, removeEventListener() { },
    console, Math, Date, JSON, Array, Object, String, Number, Boolean, RegExp, Error, TypeError, RangeError,
    Map, Set, Promise, Uint8Array, Uint32Array, Int32Array, TextEncoder, URL, URLSearchParams, AbortController,
    parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent,
    btoa: s => Buffer.from(s, 'binary').toString('base64'),
    atob: s => Buffer.from(s, 'base64').toString('binary'),
    setTimeout: fn => { return 1; }, clearTimeout() { },
    setInterval: () => 1, clearInterval() { },
    MutationObserver: class { observe() { } disconnect() { } },
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    sessionStorage: { getItem: () => null, setItem() { }, removeItem() { } }
  };
  ctx.self = ctx.window = ctx.globalThis = ctx;
  vm.createContext(ctx);

  const scripts = [
    'web/js/repo-store.js',
    'web/js/cyber-crack.js',
    'web/js/terminal-unix.js',
    'web/js/terminal-commands-shared.js',
    'web/js/terminal-windows-commands.js',
    'web/js/terminal-complete.js',
    'web/js/terminal-pc-profile.js',
    'web/js/terminal-ops-training.js',
    'web/js/terminal-ops-rules.js',
    'web/js/terminal-playground-data.js',
    'web/js/terminal-playground-data2.js',
    'web/js/terminal-playground-data3.js',
    'web/js/terminal-labyrinth-data.js',
    'web/js/terminal-labyrinth-data2.js',
    'web/js/terminal-labyrinth.js',
    'web/js/terminal-puzzles.js',
    'web/js/terminal-pentest.js',
    'web/js/cyber-tor.js',
    'web/js/cyber-web-universe.js',
    'web/js/moundshell-view.js',
    'web/js/moundshell-sandbox-controls.js',
    'web/js/moundshell-notepad.js',
    'web/js/moundshell.js'
  ];
  for (const f of scripts) vm.runInContext(rd(f), ctx, { filename: f });

  /* stub TerminalPlayground.manual.create so we can inspect what `help` passes to the Help popup */
  ctx.TerminalPlayground.manual = {
    create(host, opts) {
      return {
        open(shellObj, mode, palette, topic) { openedManuals.push({ shellObj, mode, topic, choices: opts.shellChoices() }); },
        close() { }
      };
    }
  };

  await ctx.AppShell.open();
  const wrapEl = body.children[0];
  const selEl = wrapEl.querySelector('#aeshelltype');
  const scopeBtn = wrapEl.querySelector('#aeshellscope');
  const promptEl = wrapEl.querySelector('#aeshellprompt');

  ok('moundshell UI: renders shell dropdown with Bash, PowerShell, Command Prompt, POSIX sh & detected PC shells + scope toggle',
    !!selEl && !!scopeBtn && selEl.innerHTML.includes('value="bash"') && selEl.innerHTML.includes('value="powershell"') &&
    selEl.innerHTML.includes('value="cmd"') && scopeBtn.textContent.includes('App only'),
    selEl && selEl.innerHTML.slice(0, 200));

  /* ---- 3. Switch to PowerShell and verify EVERY PowerShell feature & Help popup command ---- */
  ctx.AppShell.setShell('powershell');
  ok('moundshell PowerShell: prompt and state update cleanly',
    ctx.AppShell.state().shell === 'powershell' && /^PS C:\\app> /.test(promptEl.textContent),
    promptEl.textContent);

  const psGci = await ctx.AppShell.exec('Get-ChildItem | Where-Object Name -like "*.txt" | Sort-Object Name -Descending | Select-Object -First 2');
  const psProc = await ctx.AppShell.exec('Get-Process | Sort-Object CPU -Descending | Select-Object -First 2');
  const psSvc = await ctx.AppShell.exec('Get-Service | Where-Object Status -eq Running');
  const psVar1 = await ctx.AppShell.exec('$myval = hello_ps');
  const psVar2 = await ctx.AppShell.exec('$myval');
  const psSls = await ctx.AppShell.exec('Select-String -Pattern "PORT" -Path server.js');
  const psHash = await ctx.AppShell.exec('Get-FileHash notes.txt');
  const psJson = await ctx.AppShell.exec('Get-Service | Select-Object -First 1 | ConvertTo-Json');
  const psWrite = await ctx.AppShell.exec('Set-Content ps-created.txt "from powershell"');
  const psRead = await ctx.AppShell.exec('gc ps-created.txt');
  ok('moundshell PowerShell: object pipeline, Where-Object, Sort-Object, Select-Object, variables, aliases, Select-String, Get-FileHash, ConvertTo-Json & disk persistence all work',
    psGci.includes('todo.txt') && psGci.includes('runbook.txt') &&
    psProc.includes('chrome') && psSvc.includes('Dhcp') && !psSvc.includes('Spooler') &&
    psVar2.includes('hello_ps') && psSls.includes('47231') && psHash.includes('SHA256') &&
    psJson.includes('"Status"') && psRead.includes('from powershell') &&
    shellWrites.some(w => (w.save || []).some(f => f.rel === 'ps-created.txt')),
    JSON.stringify({ psGci: psGci.slice(0, 80), psVar2, psSls, psRead }));

  /* Verify EVERY PowerShell alias and Help popup command works in MoundShell */
  const psAliasCmds = [
    'gci', 'gl', 'gc notes.txt', 'ni ps-ni.txt', 'cpi notes.txt ps-cp.txt', 'mi ps-cp.txt ps-mv.txt',
    'rni ps-mv.txt ps-rn.txt', 'gi ps-rn.txt', 'gp ps-rn.txt', 'rvpa ps-rn.txt', 'ri ps-rn.txt',
    'ac ps-ni.txt "more"', 'clc ps-ni.txt', 'ri ps-ni.txt',
    'gps', 'gsv', 'gcm Get-Child*', 'gal gci', 'gv', 'h', 'gwmi Win32_OperatingSystem',
    'iwr https://api.internal/health', 'irm https://api.internal/health', 'tnc api.internal -Port 443',
    'Get-Process | gm', 'Get-Process | group ProcessName', 'Get-Process | foreach { $_.ProcessName }',
    'Get-Process | measure', 'Get-Process | ft', 'Get-Process | fl', 'Get-Date', 'Get-Random -Minimum 1 -Maximum 10',
    'Get-Host', 'Get-Uptime', 'Get-Culture', 'Get-TimeZone', 'Get-ExecutionPolicy', 'Get-Module',
    'Get-PSDrive', 'Get-Volume', 'Get-Disk', 'Get-Partition', 'Get-PhysicalDisk', 'Get-Printer',
    'Get-SmbShare', 'Get-SmbSession', 'Get-WindowsFeature', 'Get-AppxPackage', 'Get-ComputerInfo',
    'Get-LocalUser', 'Get-LocalGroup', 'Get-Acl notes.txt', 'Get-HotFix', 'Get-EventLog', 'Get-WinEvent',
    'Get-ScheduledTask', 'Get-NetTCPConnection', 'Get-NetIPAddress', 'Get-NetIPConfiguration',
    'Get-NetAdapter', 'Get-NetRoute', 'Get-NetFirewallRule', 'Resolve-DnsName api.internal',
    'Test-Connection 10.0.0.5', 'Test-Path notes.txt', 'Split-Path -Leaf web\\js\\sample.js',
    'Join-Path web js', 'Write-Output "ok"', 'Write-Host "hi" -ForegroundColor Green',
    'Write-Warning "warn"', 'Write-Verbose "verb"', 'Get-MpComputerStatus', 'Get-Verb'
  ];
  const psFails = [];
  for (const c of psAliasCmds) {
    const out = String(await ctx.AppShell.exec(c) || '');
    if (/not recognized|command not found|Cannot find path/i.test(out)) psFails.push(c + ' => ' + out.slice(0, 80));
  }
  ok('moundshell PowerShell: all ' + psAliasCmds.length + ' Help popup cmdlets & aliases execute cleanly',
    psFails.length === 0, psFails.join(' | '));

  /* Verify MoundShell features in PowerShell: Help popup, Cyber Desktop sites, Tor/VPN, App, Git */
  await ctx.AppShell.exec('help');
  const lastHelpPs = openedManuals[openedManuals.length - 1];
  const psFakeWeb = await ctx.AppShell.exec('iwr https://search.moundshroud.example/');
  const psTor = await ctx.AppShell.exec('tor on');
  const psApp = await ctx.AppShell.exec('app open chat');
  await ctx.AppShell.exec('tor off');
  ok('moundshell PowerShell: Help popup opens PowerShell manual + Cyber Desktop web, Tor, and app commands all work',
    lastHelpPs && lastHelpPs.shellObj.id === 'powershell' && lastHelpPs.shellObj.extraCommands.length > 10 &&
    psFakeWeb.includes('StatusCode') && psTor.includes('circuit up') && activeTab === 'chat',
    JSON.stringify({ helpId: lastHelpPs && lastHelpPs.shellObj.id, activeTab }));

  /* ---- 4. Switch to Command Prompt (CMD) — preserves files & cwd! ---- */
  await ctx.AppShell.exec('Set-Location web\\js');
  ctx.AppShell.setShell('cmd');
  const cmdPwdInSub = promptEl.textContent;
  await ctx.AppShell.exec('cd ..\\..');
  const cmdReadPsFile = await ctx.AppShell.exec('type ps-created.txt');
  ok('moundshell CMD: switching shells preserves cwd (C:\\app\\web\\js>) and files created in PowerShell',
    cmdPwdInSub === 'C:\\app\\web\\js>' && cmdReadPsFile.includes('from powershell'),
    JSON.stringify({ cmdPwdInSub, cmdReadPsFile }));

  const cmdList = [
    'dir', 'dir /a', 'dir /s /b', 'type notes.txt', 'more runbook.txt',
    'find "patch" notes.txt', 'find /i /c "PATCH" notes.txt', 'findstr /i "ship" todo.txt',
    'sort /r notes.txt', 'copy notes.txt cmd-copy.txt', 'ren cmd-copy.txt cmd-ren.txt',
    'move cmd-ren.txt cmd-mov.txt', 'del cmd-mov.txt', 'md cmd-dir', 'rd cmd-dir',
    'tree', 'fc notes.txt notes.txt', 'attrib notes.txt', 'icacls notes.txt',
    'set CMDTEST=ok77', 'echo %CMDTEST%', 'path', 'ver', 'vol', 'label', 'date', 'time',
    'hostname', 'whoami', 'where notes.txt', 'systeminfo', 'tasklist', 'taskkill /PID 2210',
    'sc query', 'schtasks', 'reg query HKLM\\Software', 'net user', 'net localgroup', 'net share',
    'wmic os get caption', 'gpresult', 'driverquery', 'powercfg', 'wevtutil el',
    'certutil -hashfile notes.txt SHA256', 'certutil -encode notes.txt notes.b64', 'certutil -decode notes.b64 notes.dec',
    'ipconfig', 'ipconfig /all', 'ping -n 2 dev-box', 'tracert dev-box', 'netstat -ano',
    'nslookup api.internal', 'arp -a', 'route print', 'nbtstat', 'getmac', 'netsh',
    'winget list', 'fsutil', 'chkdsk', 'sfc', 'dism', 'bcdedit', 'diskpart',
    'timeout /t 1', 'rem this is a comment', 'call echo called-ok', 'chcp', 'assoc', 'ftype', 'cmd'
  ];
  const cmdFails = [];
  let sawEnvExpand = false, sawCertDecode = false, sawCallOk = false;
  for (const c of cmdList) {
    const out = String(await ctx.AppShell.exec(c) || '');
    if (c === 'echo %CMDTEST%' && out.includes('ok77')) sawEnvExpand = true;
    if (c === 'call echo called-ok' && out.includes('called-ok')) sawCallOk = true;
    if (/not recognized|command not found|File not found|Cannot open|command FAILED/i.test(out)) cmdFails.push(c + ' => ' + out.slice(0, 80));
  }
  const decText = await ctx.AppShell.exec('type notes.dec');
  sawCertDecode = decText.includes('patch Thursday');
  await ctx.AppShell.exec('help');
  const lastHelpCmd = openedManuals[openedManuals.length - 1];
  ok('moundshell CMD: all ' + cmdList.length + ' Help popup commands work (incl. find, findstr, %VAR%, certutil -encode/-decode, call, rem, Help popup)',
    cmdFails.length === 0 && sawEnvExpand && sawCertDecode && sawCallOk && lastHelpCmd && lastHelpCmd.shellObj.id === 'cmd',
    JSON.stringify({ cmdFails, sawEnvExpand, sawCertDecode, sawCallOk, helpId: lastHelpCmd && lastHelpCmd.shellObj.id }));

  /* ---- 5. Switch to Zsh / macOS (4th OS shell) ---- */
  ctx.AppShell.setShell('zsh');
  const zshPrompt = promptEl.textContent;
  const zshCmds = [
    'sw_vers', 'sw_vers -productName', 'uname -a', 'arch', 'zsh --version',
    'brew list', 'brew search jq', 'brew info jq', 'brew install fzf', 'brew doctor', 'brew services list',
    'echo "copied-in-zsh" | pbcopy', 'pbpaste',
    'mdfind patch', 'mdls notes.txt',
    'defaults domains', 'defaults read com.apple.finder', 'defaults write com.apple.finder ShowPathbar YES',
    'launchctl list', 'diskutil list', 'diskutil info disk3s1', 'sysctl hw.ncpu',
    'system_profiler SPHardwareDataType', 'scutil --get ComputerName', 'networksetup -listallhardwareports',
    'pmset -g batt', 'caffeinate -t 10', 'say "hello mac"', 'osascript -e "return 42"',
    'shasum -a 256 notes.txt', 'md5 notes.txt', 'vm_stat', 'xcode-select -p', 'codesign -dv /Applications/Moundshroud.app',
    'softwareupdate -l', 'dscl . -list /Users', 'dscacheutil -flushcache', 'pkgutil --pkgs', 'hdiutil info',
    'ditto notes.txt zsh-copy.txt', 'xattr -w com.apple.quarantine demo zsh-copy.txt', 'xattr -l zsh-copy.txt',
    'chflags hidden zsh-copy.txt', 'sips -g all screen.png', 'textutil -info notes.txt', 'afplay chime.aiff',
    'csrutil status', 'spctl --status', 'tmutil status', 'nvram -p', 'dot_clean .', 'open -a Safari https://moundhub.com',
    'setopt', 'setopt autocd', 'unsetopt nomatch', 'print -l one two', 'print -P "%n@%m %~"',
    'whence -v ls', 'whence -w setopt', 'autoload -Uz compinit', 'compinit', 'zstyle', 'zmodload',
    'rehash', 'dirs -v', 'pushd web', 'popd', 'fc -l', 'typeset', 'emulate', 'vared SHELL', 'bindkey -l'
  ];
  const zshFails = [];
  let sawClip = false, sawMdfind = false;
  for (const c of zshCmds) {
    const out = String(await ctx.AppShell.exec(c) || '');
    if (c === 'pbpaste' && out.includes('copied-in-zsh')) sawClip = true;
    if (c === 'mdfind patch' && out.includes('notes.txt')) sawMdfind = true;
    if (/command not found|not recognized/i.test(out)) zshFails.push(c + ' => ' + out.slice(0, 80));
  }
  await ctx.AppShell.exec('help');
  const lastHelpZsh = openedManuals[openedManuals.length - 1];
  const zshCopiedRead = await ctx.AppShell.exec('cat zsh-copy.txt');
  ok('moundshell Zsh / macOS: % prompt, all ' + zshCmds.length + ' Zsh & macOS Help popup commands, clipboard, Spotlight, disk persistence & Zsh Help manual all work',
    ctx.AppShell.state().shell === 'zsh' && zshPrompt.includes('~/app % ') &&
    zshFails.length === 0 && sawClip && sawMdfind && zshCopiedRead.includes('patch Thursday') &&
    shellWrites.some(w => (w.save || []).some(f => f.rel === 'zsh-copy.txt')) &&
    lastHelpZsh && lastHelpZsh.shellObj.id === 'zsh',
    JSON.stringify({ zshPrompt, zshFails, sawClip, sawMdfind, helpId: lastHelpZsh && lastHelpZsh.shellObj.id }));

  /* ---- 6. POSIX sh & back to Bash ---- */
  ctx.AppShell.setShell('sh');
  const shLs = await ctx.AppShell.exec('ls server.js');
  ctx.AppShell.setShell('bash');
  const bashCat = await ctx.AppShell.exec('cat ps-created.txt');
  const bashTree = await ctx.AppShell.exec('tree');
  const bashTreeL1 = await ctx.AppShell.exec('tree -L 1');
  const bashTreeD = await ctx.AppShell.exec('tree -d');
  ok('moundshell POSIX sh & Bash: switching across all shells keeps files, tree (-L/-d), and commands working',
    shLs.includes('server.js') && bashCat.includes('from powershell') &&
    bashTree.includes('sample.js') && bashTreeL1.includes('web/') && !bashTreeL1.includes('sample.js') &&
    bashTreeD.includes('web/') && !bashTreeD.includes('server.js'),
    JSON.stringify({ shLs, bashCat, bashTreeL1, bashTreeD }));

  /* ---- 7. Whole-PC toggle button in MoundShell ---- */
  await ctx.AppShell.setScope('pc');
  ctx.AppShell.setShell('powershell');
  const pcPsOut = await ctx.AppShell.exec('Write-Output "WHOLE_PC_PS_OK"');
  ctx.AppShell.setShell('cmd');
  const pcCmdOut = await ctx.AppShell.exec('echo WHOLE_PC_CMD_OK');
  const pcAppCmd = await ctx.AppShell.exec('app open cyber');
  await ctx.AppShell.setScope('app');
  ok('moundshell Whole-PC toggle: runs real PowerShell & CMD commands on the PC while keeping MoundShell commands working, and toggles back cleanly',
    pcPsOut.includes('WHOLE_PC_PS_OK') && pcCmdOut.includes('WHOLE_PC_CMD_OK') &&
    pcExecCalls.length >= 2 && activeTab === 'cyber' && ctx.AppShell.state().scope === 'app',
    JSON.stringify({ pcPsOut, pcCmdOut, pcExecCount: pcExecCalls.length, scope: ctx.AppShell.state().scope }));

  /* ---- 8. Strong Tab completion across MoundShell (App-only & Whole-PC), all 4 shells, pipes, flags, subcommands & Terminal Ops ---- */
  const pcCompReal = pcshell.completePath({ cwd: process.cwd(), prefix: 'web/js/terminal-comp', dirsOnly: false });
  const pcCompDirs = pcshell.completePath({ cwd: process.cwd(), prefix: 'web/', dirsOnly: true });
  ok('pcshell completePath: resolves live files and dirs-only entries on disk',
    pcCompReal.ok && pcCompReal.entries.some(e => e.name === 'terminal-complete.js' && !e.dir) &&
    pcCompDirs.ok && pcCompDirs.entries.some(e => e.name === 'js' && e.dir) &&
    pcCompDirs.entries.every(e => e.dir),
    JSON.stringify({ real: pcCompReal.entries && pcCompReal.entries.slice(0, 5), dirs: pcCompDirs.entries && pcCompDirs.entries.slice(0, 5) }));

  ctx.AppShell.setShell('bash');
  const tcCmd = await ctx.AppShell.complete('gr');
  const tcPipe = await ctx.AppShell.complete('cat notes.txt | gr');
  const tcFlag = await ctx.AppShell.complete('grep -');
  const tcTreeFlag = await ctx.AppShell.complete('tree -');
  const tcSubApp = await ctx.AppShell.complete('app open cy');
  const tcSubGit = await ctx.AppShell.complete('git st');
  const tcSlash = await ctx.AppShell.complete('/sw');
  const tcVar = await ctx.AppShell.complete('echo $HO');
  const tcFile = await ctx.AppShell.complete('cat ser');
  const tcCdDir = await ctx.AppShell.complete('cd w');
  ok('Tab completion (Bash App-only): commands, post-pipe commands, flags, subcommands, mcode /commands, $VARS, files & dir-only cd all resolve',
    tcCmd.items.some(i => i.label === 'grep') &&
    tcPipe.items.some(i => i.label === 'grep') &&
    tcFlag.items.some(i => i.label === '-i' || i.label === '-n' || i.label === '-r') &&
    tcTreeFlag.items.some(i => i.label === '-L' || i.label === '-d') &&
    tcSubApp.items.some(i => i.label === 'cyber') &&
    tcSubGit.items.some(i => i.label === 'status') &&
    tcSlash.items.some(i => i.label === '/swarm') &&
    tcVar.items.some(i => i.label === '$HOME') &&
    tcFile.items.some(i => i.label === 'server.js') &&
    tcCdDir.items.some(i => i.label === 'web/' && i.dir) && tcCdDir.items.every(i => i.dir),
    JSON.stringify({
      cmd: tcCmd.items.slice(0, 3).map(i => i.label),
      pipe: tcPipe.items.slice(0, 3).map(i => i.label),
      flag: tcFlag.items.slice(0, 3).map(i => i.label),
      sub: tcSubApp.items.map(i => i.label),
      cd: tcCdDir.items.map(i => i.label)
    }));

  ctx.AppShell.setShell('zsh');
  const tcZshCmd = await ctx.AppShell.complete('sw_');
  const tcZshSub = await ctx.AppShell.complete('brew in');
  ctx.AppShell.setShell('powershell');
  const tcPsCmd = await ctx.AppShell.complete('Get-Child');
  const tcPsVar = await ctx.AppShell.complete('echo $env:U');
  ctx.AppShell.setShell('cmd');
  const tcCmdSw = await ctx.AppShell.complete('dir /');
  const tcCmdVar = await ctx.AppShell.complete('echo %PA');
  ok('Tab completion (Zsh, PowerShell & CMD): shell-specific commands, subcommands, /switches & env vars resolve accurately',
    tcZshCmd.items.some(i => i.label === 'sw_vers') &&
    tcZshSub.items.some(i => i.label === 'install') &&
    tcPsCmd.items.some(i => i.label.toLowerCase() === 'get-childitem') &&
    tcPsVar.items.some(i => i.label === '$env:USERNAME' || i.label === '$env:USERPROFILE') &&
    tcCmdSw.items.length > 0 && tcCmdSw.items.every(i => i.label.startsWith('/')) &&
    tcCmdVar.items.some(i => i.label === '%PATH%'),
    JSON.stringify({
      zsh: tcZshCmd.items.map(i => i.label),
      ps: tcPsCmd.items.slice(0, 3).map(i => i.label),
      cmdSw: tcCmdSw.items.slice(0, 4).map(i => i.label),
      cmdVar: tcCmdVar.items.map(i => i.label)
    }));

  /* Whole-PC live path completion in MoundShell */
  await ctx.AppShell.setScope('pc');
  ctx.AppShell.setShell('bash');
  const repoDir = process.cwd().replace(/\\/g, '/');
  const tcWholePc = await ctx.AppShell.complete('cat "' + repoDir + '/lib/pcshell-sh');
  await ctx.AppShell.setScope('app');
  ok('Tab completion (MoundShell Whole-PC): resolves live files from the real PC disk via /api/pcshell/complete',
    tcWholePc.items.some(i => i.label === 'pcshell-shims.js'),
    JSON.stringify({ cwd: ctx.AppShell.state().pcCwd, items: tcWholePc.items.map(i => i.label) }));

  /* Live Tab / Shift+Tab cycling & Escape dismissal via TerminalComplete.attach */
  const mockInp = {
    value: 'git st',
    selectionStart: 6,
    setSelectionRange(a) { this.selectionStart = a; },
    addEventListener() { },
    closest() { return null; }
  };
  const attached = ctx.TerminalComplete.attach(mockInp, () => ({ shell: 'bash', commands: ['git'] }));
  await attached.trigger(false); /* first Tab: opens menu with status / stash (lcp 'st' already present) */
  await attached.trigger(false); /* second Tab: cycles to first candidate */
  const afterTab1 = mockInp.value;
  await attached.trigger(false); /* third Tab: cycles to second candidate */
  const afterTab2 = mockInp.value;
  await attached.trigger(true);  /* Shift+Tab: cycles back to first candidate */
  const afterShiftTab = mockInp.value;
  attached.handleKey({ key: 'Escape', preventDefault() { }, stopPropagation() { } });
  ok('TerminalComplete.attach: Tab opens & cycles candidates, Shift+Tab cycles backward, Escape dismisses cleanly',
    afterTab1 !== afterTab2 && afterShiftTab === afterTab1 && afterTab1.startsWith('git st') && !attached.isOpen(),
    JSON.stringify({ afterTab1, afterTab2, afterShiftTab, open: attached.isOpen() }));

  /* Terminal Ops completeInfo integration */
  const TerminalOps = require('../web/js/terminal-ops-rules.js');
  const opsMis = TerminalOps.generate(1, 0);
  const opsSes = TerminalOps.session(opsMis);
  const opsInfo = opsSes.completeInfo();
  const opsComp = await ctx.TerminalComplete.resolve('nm', 2, {
    shell: 'bash',
    commands: opsInfo.commands,
    tree: { tree: opsInfo.tree, cwd: opsInfo.cwd, home: opsInfo.home },
    extraWords: () => opsInfo.hosts
  });
  ok('Terminal Ops Tab completion: exposes session commands, virtual filesystem & target hosts',
    opsInfo.commands.includes('nmap') && opsInfo.hosts.includes(opsMis.targetIp) &&
    opsComp.items.some(i => i.label === 'nmap'),
    JSON.stringify({ hosts: opsInfo.hosts, items: opsComp.items.map(i => i.label) }));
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
  });
}
