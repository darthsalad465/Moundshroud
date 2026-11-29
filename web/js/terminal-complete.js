// Shared high-powered Tab Completion engine for every terminal simulator in Moundshroud:
// - MoundShell (App-only virtual tree & Whole-PC live filesystem, Bash / PowerShell / CMD / Zsh / POSIX sh / WSL)
// - Terminal Playground (Sandbox, Puzzle Studio, Labyrinth, Security ranges, all 11+ shells)
// - Help Manual embedded playground & navigation prompt
// - Command Explorer, Terminal Ops, and Cyber Games Lab Terminal
//
// Features:
// - Cursor-aware, pipe-aware (|), chain-aware (&&, ||, ;, &), redirect-aware (>, >>, <), quote-aware parsing
// - Context-sensitive completion for: commands & aliases, flags/switches (read from TP.MAN & TP.manualContent),
//   subcommands (git, docker, brew, app, tor, vpn, browser, breach, virus, juice, tools, guide, sc, net, reg,
//   diskutil, launchctl, defaults, winget, ip, openssl, job, curio, mcode /commands, help/man topics),
//   environment variables ($VAR, $env:VAR, %VAR%), virtual filesystem trees, and async Whole-PC live paths
// - Directory-only filtering for cd / Set-Location / pushd / rmdir / rd
// - Longest common prefix insertion on first Tab, Zsh-style cycling on repeated Tab / Shift+Tab,
//   interactive visual popup menu with icons + short descriptions, click-to-insert, and Esc dismissal.
(() => {
  'use strict';

  const DIR_ONLY_CMDS = new Set(['cd', 'chdir', 'pushd', 'rmdir', 'rd', 'set-location', 'sl', 'push-location', 'tree']);
  const HELP_CMDS = new Set(['help', 'man', 'get-help', 'which', 'whence', 'type', 'whatis', 'whereis']);

  /* Subcommand catalogs for popular multi-verb CLI tools & MoundShell built-ins */
  const SUBCOMMANDS = {
    git: ['init', 'status', 'add', 'commit', 'push', 'pull', 'fetch', 'log', 'diff', 'branch', 'checkout', 'switch', 'merge', 'rebase', 'stash', 'restore', 'reset', 'show', 'tag', 'remote', 'rm', 'blame', 'reflog', 'cherry-pick', 'rev-parse', 'ls-files', 'version', 'help'],
    docker: ['ps', 'run', 'images', 'exec', 'logs', 'stop', 'start', 'restart', 'pause', 'unpause', 'rm', 'rmi', 'build', 'inspect', 'stats', 'top', 'port', 'history', 'search', 'tag', 'pull', 'compose', 'network', 'volume', 'container', 'image', 'system', 'info', 'version', 'help'],
    'docker compose': ['up', 'down', 'ps', 'logs', 'build', 'config', 'restart', 'stop'],
    'docker system': ['df', 'prune', 'info'],
    brew: ['list', 'search', 'install', 'uninstall', 'remove', 'info', 'update', 'upgrade', 'doctor', 'services', '--version', '--prefix', 'help'],
    defaults: ['domains', 'read', 'write', 'delete'],
    diskutil: ['list', 'info', 'apfs'],
    launchctl: ['list', 'print', 'start', 'stop', 'bootstrap', 'bootout'],
    hdiutil: ['info', 'attach', 'detach', 'verify'],
    tmutil: ['status', 'listlocalsnapshots'],
    csrutil: ['status'],
    ip: ['a', 'addr', 'r', 'route', 'link', 'neigh'],
    openssl: ['version', 's_client', 'rand', 'dgst', 'enc', 'x509', 'rsa'],
    systemctl: ['status', 'start', 'stop', 'restart', 'list-units', 'is-active'],
    apt: ['list', 'search', 'show', 'install', 'remove', 'update', 'upgrade'],
    sc: ['query', 'qc', 'start', 'stop', 'config', 'delete'],
    net: ['user', 'localgroup', 'share', 'start', 'stop', 'use'],
    reg: ['query', 'add', 'delete', 'export'],
    route: ['print', 'add', 'delete'],
    netsh: ['interface', 'advfirewall', 'wlan', 'http'],
    winget: ['list', 'search', 'install', 'upgrade', 'uninstall', 'show'],
    certutil: ['-hashfile', '-encode', '-decode', '-verify'],
    /* MoundShell & Playground built-ins */
    app: ['tabs', 'open', 'theme', 'status', 'note', 'ask', 'search', 'settings', 'toast', 'play', 'stop'],
    'app open': ['home', 'chat', 'web', 'lib', 'files', 'notes', 'study', 'lang', 'studio', 'sky', 'lab', 'timeline', 'tools', 'cyber', 'play', 'settings'],
    browser: ['list', 'tabs', 'sites', 'dark', 'read', 'source', 'open', 'virus'],
    tor: ['on', 'off', 'status', 'circuit', 'newid', 'sites', 'gov', 'wiki', 'check', 'open', 'more'],
    vpn: ['on', 'off', 'status', 'list', 'connect'],
    virus: ['status', 'list', 'scan', 'clean'],
    breach: ['current', 'web', 'virus', 'end', 'juice'],
    pentest: ['on', 'off', 'help'],
    juice: ['status', 'start', 'stop', 'open', 'pentest', 'guide'],
    guide: ['list', 'next', 'intro', 'off'],
    difficulty: ['current', 'dark', 'gov', 'all'],
    leaked: ['current', 'web', 'bank'],
    paths: ['current', 'web', 'virus'],
    targets: ['all', 'virus'],
    tools: ['dns', 'whois', 'portscan', 'headers', 'hashcrack', 'mynetwork', 'connections'],
    job: ['start', 'next', 'reset', 'submit', 'leave', 'status'],
    curio: ['hint', 'list'],
    '/swarm': ['run', 'add', 'set', 'roles', 'help'],
    '/autonomy': ['careful', 'normal', 'auto'],
    '/think': ['on', 'off'],
    '/whip': ['on', 'off'],
    '/theme': ['aurora', 'ember', 'ocean', 'forest', 'candy', 'mono', 'matrix', 'plain']
  };

  const COMMON_ENV_VARS = {
    bash: ['HOME', 'PWD', 'OLDPWD', 'USER', 'SHELL', 'PATH', 'TERM', 'EDITOR', 'LANG', 'HOSTNAME'],
    zsh: ['HOME', 'PWD', 'OLDPWD', 'USER', 'SHELL', 'ZSH_VERSION', 'PATH', 'HOMEBREW_PREFIX', 'OSTYPE', 'TERM', 'EDITOR', 'LANG'],
    powershell: ['PWD', 'HOME', 'PSVersionTable', 'env:PATH', 'env:USERPROFILE', 'env:USERNAME', 'env:COMPUTERNAME', 'env:TEMP', 'env:OS'],
    cmd: ['PATH', 'USERPROFILE', 'USERNAME', 'COMPUTERNAME', 'TEMP', 'TMP', 'SystemRoot', 'ComSpec', 'CD', 'ERRORLEVEL']
  };

  /* Extract the active command segment right before the cursor (splitting on unquoted |, &&, ||, ;, &) */
  function parseContext(value, cursor) {
    const pos = Math.max(0, Math.min(value.length, cursor == null ? value.length : cursor));
    const left = value.slice(0, pos);
    const right = value.slice(pos);

    let segStart = 0, quote = null;
    for (let i = 0; i < left.length; i++) {
      const ch = left[i];
      if (quote) {
        if (ch === '\\' && quote === '"' && i + 1 < left.length) { i++; continue; }
        if (ch === quote) quote = null;
        continue;
      }
      if (ch === '"' || ch === "'") { quote = ch; continue; }
      if (ch === '\\' && i + 1 < left.length) { i++; continue; }
      if (ch === '|' || ch === ';' || ch === '&') {
        segStart = i + 1;
        if ((ch === '|' || ch === '&') && left[i + 1] === ch) { i++; segStart = i + 1; }
      } else if (ch === '$' && left[i + 1] === '(') {
        segStart = i + 2; i++;
      }
    }

    const seg = left.slice(segStart);
    /* Tokenize segment while tracking token start index and open quote */
    const tokens = [];
    let cur = '', tokStart = -1, tokQuote = null, inTok = false;
    for (let i = 0; i < seg.length; i++) {
      const ch = seg[i];
      if (tokQuote) {
        if (ch === '\\' && tokQuote === '"' && i + 1 < seg.length) { cur += seg[++i]; continue; }
        if (ch === tokQuote) { tokQuote = null; continue; }
        cur += ch;
        continue;
      }
      if (/\s/.test(ch)) {
        if (inTok) { tokens.push({ raw: seg.slice(tokStart, i), text: cur, start: segStart + tokStart, end: segStart + i, quoted: null }); cur = ''; inTok = false; tokStart = -1; }
        continue;
      }
      if (!inTok) { inTok = true; tokStart = i; }
      if (ch === '"' || ch === "'") { tokQuote = ch; continue; }
      if (ch === '\\' && i + 1 < seg.length && seg[i + 1] === ' ') { cur += seg[++i]; continue; }
      cur += ch;
    }
    const endsWithSpace = !inTok;
    if (inTok) {
      tokens.push({ raw: seg.slice(tokStart), text: cur, start: segStart + tokStart, end: pos, quoted: tokQuote });
    }
    const active = endsWithSpace ? { raw: '', text: '', start: pos, end: pos, quoted: null } : tokens[tokens.length - 1];
    const prior = endsWithSpace ? tokens : tokens.slice(0, -1);
    const prevRaw = prior.length ? prior[prior.length - 1].raw : '';
    const afterRedirect = /^(?:>>?|<|1>|2>)$/.test(prevRaw);
    const isCommandPos = prior.length === 0 && !afterRedirect;
    const cmdName = prior.length ? prior[0].text : '';
    const subName = prior.length >= 2 ? prior[1].text : '';

    return { left, right, pos, seg, prior, active, isCommandPos, afterRedirect, cmdName, subName };
  }

  /* Gather all documented flags/options for a command from TP.MAN, TP.manualContent, and extraCommands */
  function flagsForCommand(shellId, cmdName, extraCommands) {
    const out = new Map();
    const low = String(cmdName || '').toLowerCase();
    if (!low) return [];
    const addOpt = (rawLabel, desc) => {
      for (const piece of String(rawLabel || '').split(/[,|]/)) {
        const tok = piece.trim().split(/[\s=:]/)[0];
        if (!tok || (!tok.startsWith('-') && !(shellId === 'cmd' && tok.startsWith('/')))) continue;
        const key = (shellId === 'powershell' || shellId === 'cmd') ? tok.toLowerCase() : tok;
        if (!out.has(key)) out.set(key, { value: tok, kind: 'flag', desc: String(desc || '').slice(0, 72) });
      }
    };
    const TP = typeof window !== 'undefined' ? window.TerminalPlayground : null;
    if (TP) {
      const manBag = (TP.MAN && (TP.MAN[shellId] || (shellId === 'zsh' && TP.MAN.bash))) || null;
      const m = manBag && manBag[low];
      if (m && Array.isArray(m.o)) for (const [f, d] of m.o) addOpt(f, d);
      const mc = TP.manualContent && TP.manualContent.pages && (TP.manualContent.pages[shellId] || (shellId === 'zsh' && TP.manualContent.pages.bash));
      const p = mc && mc[low];
      if (p && Array.isArray(p.options)) for (const [f, d] of p.options) addOpt(f, d);
    }
    if (Array.isArray(extraCommands)) {
      const ex = extraCommands.find(c => c && String(c.name || '').toLowerCase() === low);
      if (ex && Array.isArray(ex.options)) for (const [f, d] of ex.options) addOpt(f, d);
    }
    return [...out.values()];
  }

  /* Walk a virtual filesystem tree ({ dir: { file: { text } } }) */
  function completeVirtualTree(treeInfo, rawWord, win, dirsOnly) {
    if (!treeInfo || !treeInfo.tree) return [];
    const cwd = Array.isArray(treeInfo.cwd) ? treeInfo.cwd : [];
    const home = Array.isArray(treeInfo.home) ? treeInfo.home : [];
    const cut = Math.max(rawWord.lastIndexOf('/'), rawWord.lastIndexOf('\\'));
    const dirPart = cut >= 0 ? rawWord.slice(0, cut + 1) : '';
    const base = cut >= 0 ? rawWord.slice(cut + 1) : rawWord;
    const step = (parts, name) => {
      if (!name || name === '.') return;
      if (name === '..') { if (parts.length) parts.pop(); } else parts.push(name);
    };
    let parts;
    if (/^~[\\/]?/.test(dirPart) && home.length) {
      parts = home.slice();
      dirPart.replace(/^~[\\/]?/, '').split(/[\\/]/).forEach(s => step(parts, s));
    } else if (/^(?:[a-z]:)?[\\/]/i.test(dirPart)) {
      parts = (win && treeInfo.rootPrefix && treeInfo.rootPrefix.length) ? treeInfo.rootPrefix.slice() : [];
      dirPart.replace(/^(?:[a-z]:)?[\\/]/i, '').split(/[\\/]/).forEach(s => step(parts, s));
    } else {
      parts = cwd.slice();
      dirPart.split(/[\\/]/).forEach(s => step(parts, s));
    }
    let dir = treeInfo.tree;
    for (const seg of parts) {
      if (!dir || typeof dir !== 'object' || 'text' in dir) return [];
      const found = Object.keys(dir).find(k => win ? k.toLowerCase() === seg.toLowerCase() : k === seg);
      if (found == null) return [];
      dir = dir[found];
    }
    if (!dir || typeof dir !== 'object' || 'text' in dir) return [];
    const matches = [];
    const exactMatch = (name, p) => win ? name.toLowerCase().startsWith(p.toLowerCase()) : name.startsWith(p);
    const ciMatch = (name, p) => name.toLowerCase().startsWith(p.toLowerCase());
    const keys = Object.keys(dir).filter(k => base.startsWith('.') || !k.startsWith('.'));
    let filtered = keys.filter(k => exactMatch(k, base));
    if (!filtered.length && !win && base) filtered = keys.filter(k => ciMatch(k, base));
    for (const name of filtered) {
      const node = dir[name];
      const isDir = !!(node && typeof node === 'object' && !('text' in node));
      if (dirsOnly && !isDir) continue;
      matches.push({ name, dir: isDir, dirPart, base, kind: isDir ? 'dir' : 'file' });
    }
    matches.sort((a, b) => (a.dir === b.dir ? a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) : a.dir ? -1 : 1));
    return matches;
  }

  function formatPathToken(dirPart, name, isDir, win, openQuote) {
    const sep = win ? '\\' : '/';
    const suffix = isDir ? sep : ' ';
    const full = dirPart + name;
    if (openQuote) return openQuote + full + (isDir ? sep : openQuote + ' ');
    if (/\s/.test(full)) {
      return win ? '"' + full + (isDir ? sep : '" ') : full.replace(/([\s'"\\$&;|<>()])/g, '\\$1') + suffix;
    }
    return full + suffix;
  }

  function commonPrefix(list, ci) {
    if (!list.length) return '';
    let pre = list[0];
    for (let i = 1; i < list.length; i++) {
      const s = list[i];
      while (pre.length && !(ci ? s.toLowerCase().startsWith(pre.toLowerCase()) : s.startsWith(pre))) {
        pre = pre.slice(0, -1);
      }
      if (!pre) break;
    }
    return pre;
  }

  /* Core pure completion resolver (supports sync or async path providers) */
  async function resolve(value, cursor, opts) {
    const o = opts || {};
    const shellId = String(o.shell || 'bash').toLowerCase();
    const win = shellId === 'powershell' || shellId === 'cmd';
    const ctx = parseContext(String(value == null ? '' : value), cursor);
    const word = ctx.active.text;
    const lowCmd = ctx.cmdName.toLowerCase();
    const dirsOnly = !ctx.afterRedirect && DIR_ONLY_CMDS.has(lowCmd);

    const filterStrings = (list, prefix, kind, descFn) => {
      const seen = new Set();
      const uniq = [];
      for (const item of list) {
        const val = typeof item === 'string' ? item : item.value;
        if (!val) continue;
        const k = win ? val.toLowerCase() : val;
        if (seen.has(k)) continue;
        seen.add(k);
        uniq.push(typeof item === 'string' ? { value: val, kind, desc: descFn ? descFn(val) : '' } : item);
      }
      const pLow = prefix.toLowerCase();
      let hits = uniq.filter(x => win ? x.value.toLowerCase().startsWith(pLow) : x.value.startsWith(prefix));
      if (!hits.length && prefix) hits = uniq.filter(x => x.value.toLowerCase().startsWith(pLow));
      hits.sort((a, b) => a.value.localeCompare(b.value, undefined, { sensitivity: 'base' }));
      return hits;
    };

    /* 1. Environment / shell variable completion: $VAR, ${VAR, $env:VAR, %VAR */
    if (/^\$(?:env:)?[A-Za-z0-9_]*$/i.test(word) && shellId !== 'cmd') {
      const isEnvPrefix = /^\$env:/i.test(word);
      const stripped = word.replace(/^\$(?:env:)?/i, '');
      const envObj = typeof o.env === 'function' ? (o.env() || {}) : (o.env || {});
      const names = [...new Set([...(COMMON_ENV_VARS[shellId] || COMMON_ENV_VARS.bash), ...Object.keys(envObj)])];
      const cands = names.map(n => {
        const clean = isEnvPrefix ? '$env:' + n.replace(/^env:/i, '') : (n.startsWith('env:') ? '$' + n : '$' + n);
        return { value: clean, kind: 'var', desc: envObj[n] ? String(envObj[n]).slice(0, 48) : 'environment variable' };
      });
      const hits = filterStrings(cands, word, 'var');
      if (hits.length) {
        return {
          ctx,
          items: hits.slice(0, 80).map(h => ({ label: h.value, insert: h.value, kind: 'var', desc: h.desc })),
          ci: true
        };
      }
    }
    if (shellId === 'cmd' && /^%[A-Za-z0-9_]*$/.test(word)) {
      const stripped = word.slice(1);
      const envObj = typeof o.env === 'function' ? (o.env() || {}) : (o.env || {});
      const names = [...new Set([...COMMON_ENV_VARS.cmd, ...Object.keys(envObj)])];
      const hits = filterStrings(names.map(n => ({ value: '%' + n + '%', kind: 'var', desc: 'CMD variable' })), '%' + stripped, 'var');
      if (hits.length) {
        return { ctx, items: hits.slice(0, 80).map(h => ({ label: h.value, insert: h.value, kind: 'var', desc: h.desc })), ci: true };
      }
    }

    /* 2. Command position (first word of line, or right after |, &&, ||, ;, $( ) */
    if (ctx.isCommandPos) {
      /* If typing a path to an executable (./script.sh or /usr/bin/...), complete files! */
      if (/[\\/]/.test(word) && !/^\/[\w-]*$/.test(word)) {
        // fall through to path completion below
      } else {
        const cmdList = typeof o.commands === 'function' ? (o.commands() || []) : (o.commands || []);
        const TP = typeof window !== 'undefined' ? window.TerminalPlayground : null;
        const manBag = TP && TP.MAN && (TP.MAN[shellId] || (shellId === 'zsh' && TP.MAN.bash));
        const descOf = name => {
          const m = manBag && manBag[name.toLowerCase()];
          if (m && m.s) return m.s;
          if (Array.isArray(o.extraCommands)) {
            const ex = o.extraCommands.find(c => c && String(c.name || '').toLowerCase() === name.toLowerCase());
            if (ex) return Array.isArray(ex.description) ? String(ex.description[0] || '').slice(0, 68) : String(ex.description || '').slice(0, 68);
          }
          return '';
        };
        const hits = filterStrings(cmdList, word, 'cmd', descOf);
        if (hits.length) {
          return {
            ctx,
            items: hits.slice(0, 100).map(h => ({ label: h.value, insert: h.value + ' ', kind: 'cmd', desc: h.desc })),
            ci: win || (!!word && !hits.some(h => h.value.startsWith(word)))
          };
        }
      }
    }

    /* 3. Flags / switches completion when token starts with - (or / in CMD) */
    if (!ctx.isCommandPos && !ctx.afterRedirect && ((word.startsWith('-') && !/^-\d/.test(word)) || (shellId === 'cmd' && word.startsWith('/')))) {
      const flags = flagsForCommand(shellId, ctx.cmdName, o.extraCommands);
      const hits = filterStrings(flags, word, 'flag');
      if (hits.length) {
        return {
          ctx,
          items: hits.slice(0, 60).map(h => ({ label: h.value, insert: h.value + ' ', kind: 'flag', desc: h.desc })),
          ci: win
        };
      }
    }

    /* 4. `help <cmd>`, `man <cmd>`, `Get-Help <cmd>`, `which <cmd>`, `whence <cmd>` */
    if (!ctx.isCommandPos && !ctx.afterRedirect && HELP_CMDS.has(lowCmd) && ctx.prior.length <= 2 && !word.startsWith('-')) {
      const cmdList = typeof o.commands === 'function' ? (o.commands() || []) : (o.commands || []);
      const hits = filterStrings(cmdList, word, 'cmd');
      if (hits.length) {
        return {
          ctx,
          items: hits.slice(0, 100).map(h => ({ label: h.value, insert: h.value + ' ', kind: 'cmd', desc: '' })),
          ci: true
        };
      }
    }

    /* 5. Subcommand completion (git status, docker ps, brew list, app open cyber, tor on, etc.) */
    if (!ctx.isCommandPos && !ctx.afterRedirect && !/[\\/]/.test(word)) {
      const twoKey = (lowCmd + ' ' + ctx.subName.toLowerCase()).trim();
      const customSubs = typeof o.subcommands === 'function' ? o.subcommands(lowCmd, ctx.prior.map(t => t.text)) : null;
      const subPool = customSubs || (ctx.prior.length === 2 && SUBCOMMANDS[twoKey]) || (ctx.prior.length === 1 && SUBCOMMANDS[lowCmd]) || null;
      if (subPool && subPool.length) {
        const hits = filterStrings(subPool, word, 'sub');
        if (hits.length) {
          return {
            ctx,
            items: hits.slice(0, 60).map(h => ({ label: h.value, insert: h.value + ' ', kind: 'sub', desc: h.desc || '' })),
            ci: true
          };
        }
      }
    }

    /* 6. Live async path completion (e.g. MoundShell Whole-PC mode via /api/pcshell/complete) */
    if (typeof o.completePaths === 'function') {
      try {
        const res = await o.completePaths(word, { dirsOnly, shell: shellId });
        if (res && Array.isArray(res.entries) && res.entries.length) {
          const dp = res.dirPart || '';
          const sep = win ? '\\' : '/';
          return {
            ctx,
            pathMode: true,
            dirPart: dp,
            base: res.base || '',
            items: res.entries.slice(0, 100).map(e => ({
              label: e.name + (e.dir ? sep : ''),
              rawName: e.name,
              dir: !!e.dir,
              insert: formatPathToken(dp, e.name, !!e.dir, win, ctx.active.quoted),
              kind: e.dir ? 'dir' : 'file',
              desc: e.dir ? 'folder' : ''
            })),
            ci: win
          };
        }
      } catch (e) { /* fall through */ }
    }

    /* 7. Virtual filesystem tree completion */
    const treeInfo = typeof o.tree === 'function' ? o.tree() : o.tree;
    if (treeInfo) {
      const hits = completeVirtualTree(treeInfo, word, win, dirsOnly);
      if (hits.length) {
        const sep = win ? '\\' : '/';
        return {
          ctx,
          pathMode: true,
          dirPart: hits[0].dirPart,
          base: hits[0].base,
          items: hits.slice(0, 100).map(m => ({
            label: m.name + (m.dir ? sep : ''),
            rawName: m.name,
            dir: m.dir,
            insert: formatPathToken(m.dirPart, m.name, m.dir, win, ctx.active.quoted),
            kind: m.dir ? 'dir' : 'file',
            desc: m.dir ? 'folder' : ''
          })),
          ci: win
        };
      }
    }

    /* 8. Extra dynamic word candidates (e.g. hosts, IPs, targets, SQL tables, custom room palette words) */
    if (typeof o.extraWords === 'function') {
      const extra = o.extraWords(ctx) || [];
      const hits = filterStrings(extra, word, 'word');
      if (hits.length) {
        return {
          ctx,
          items: hits.slice(0, 60).map(h => ({ label: h.value, insert: h.value + ' ', kind: 'word', desc: h.desc || '' })),
          ci: true
        };
      }
    }

    return { ctx, items: [], ci: win };
  }

  /* Apply a single completion replacement into input value at ctx.active range */
  function spliceValue(value, ctx, replacement) {
    const before = value.slice(0, ctx.active.start);
    const after = value.slice(ctx.active.end);
    /* Avoid doubling a trailing space if the text right after the cursor already starts with space */
    const rep = (replacement.endsWith(' ') && after.startsWith(' ')) ? replacement.slice(0, -1) : replacement;
    return { value: before + rep, tail: after, full: before + rep + after, caret: before.length + rep.length };
  }

  /* Interactive Zsh-style DOM widget attached to any terminal <input> or <textarea> */
  const KIND_ICON = { dir: '📁', file: '📄', cmd: '⌘', flag: '🚩', sub: '▸', var: '$', word: '·' };

  function attach(input, getProvider) {
    if (!input) return { handleKey: () => false, close: () => {}, isOpen: () => false };
    let state = null; /* { baseValue, ctx, items, idx, ci } */
    let popup = null;
    let pending = false;

    const targetHost = () => (input.closest && input.closest('dialog')) || document.body;

    const ensurePopup = () => {
      const host = targetHost();
      if (popup && popup.isConnected && popup.parentNode === host) return popup;
      if (popup && popup.parentNode) popup.parentNode.removeChild(popup);
      if (typeof document === 'undefined' || !document.createElement || !host) return null;
      popup = document.createElement('div');
      popup.className = 'tc-popup';
      popup.setAttribute('role', 'listbox');
      popup.hidden = true;
      popup.addEventListener('mousedown', e => {
        /* keep focus in the terminal prompt */
        e.preventDefault();
        const btn = e.target.closest && e.target.closest('[data-tc-idx]');
        if (!btn || !state) return;
        const idx = parseInt(btn.dataset.tcIdx, 10);
        if (!Number.isNaN(idx) && state.items[idx]) {
          applyItem(state.items[idx]);
          close();
        }
      });
      host.appendChild(popup);
      return popup;
    };

    const positionPopup = () => {
      if (!popup || popup.hidden || !input.getBoundingClientRect) return;
      const r = input.getBoundingClientRect();
      const vw = window.innerWidth || 1024, vh = window.innerHeight || 768;
      const maxW = Math.min(640, vw - 24);
      popup.style.maxWidth = maxW + 'px';
      const left = Math.max(8, Math.min(r.left, vw - maxW - 8));
      popup.style.left = left + 'px';
      const spaceAbove = r.top - 12;
      const spaceBelow = vh - r.bottom - 12;
      if (spaceAbove >= 160 || spaceAbove > spaceBelow) {
        popup.style.bottom = (vh - r.top + 6) + 'px';
        popup.style.top = 'auto';
        popup.style.maxHeight = Math.min(240, Math.max(90, spaceAbove)) + 'px';
      } else {
        popup.style.top = (r.bottom + 6) + 'px';
        popup.style.bottom = 'auto';
        popup.style.maxHeight = Math.min(240, Math.max(90, spaceBelow)) + 'px';
      }
    };

    const renderPopup = () => {
      if (!state || !state.items.length) { close(); return; }
      const el = ensurePopup();
      if (!el) return;
      const shown = state.items.slice(0, 36);
      const more = state.items.length - shown.length;
      const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      el.innerHTML =
        '<div class="tc-head"><span>Tab completion · ' + state.items.length + ' match' + (state.items.length === 1 ? '' : 'es') +
        (more > 0 ? ' (showing 36)' : '') + '</span><span class="tc-hint">Tab / Shift+Tab cycle · Click insert · Esc close</span></div>' +
        '<div class="tc-grid">' + shown.map((item, i) =>
          '<button type="button" class="tc-item' + (i === state.idx ? ' on' : '') + '" data-tc-idx="' + i + '" title="' + esc(item.desc || item.label) + '">' +
          '<span class="tc-ic">' + (KIND_ICON[item.kind] || '·') + '</span>' +
          '<span class="tc-lbl">' + esc(item.label) + '</span>' +
          (item.desc ? '<span class="tc-desc">' + esc(item.desc) + '</span>' : '') +
          '</button>'
        ).join('') + '</div>';
      el.hidden = false;
      positionPopup();
      const activeEl = el.querySelector('.tc-item.on');
      if (activeEl && activeEl.scrollIntoView) activeEl.scrollIntoView({ block: 'nearest' });
    };

    const close = () => {
      state = null;
      if (popup) popup.hidden = true;
    };

    const setInputValue = (val, caret) => {
      input.value = val;
      try { input.setSelectionRange(caret, caret); } catch (e) { }
      if (typeof input.oninput === 'function') input.oninput({ target: input });
    };

    const applyItem = item => {
      if (!state || !item) return;
      const next = spliceValue(state.baseValue, state.ctx, item.insert);
      setInputValue(next.full, next.caret);
    };

    const cycle = dir => {
      if (!state || !state.items.length) return false;
      if (state.idx < 0) state.idx = dir > 0 ? 0 : state.items.length - 1;
      else state.idx = (state.idx + dir + state.items.length) % state.items.length;
      applyItem(state.items[state.idx]);
      renderPopup();
      return true;
    };

    const trigger = async backwards => {
      if (pending) return;
      /* If menu is already open for this completion session, Tab / Shift+Tab cycles cleanly */
      if (state && state.items.length > 1) {
        cycle(backwards ? -1 : 1);
        return;
      }
      pending = true;
      try {
        const provider = typeof getProvider === 'function' ? getProvider() : (getProvider || {});
        if (provider && provider.disabled) return;
        const curVal = String(input.value || '');
        const caret = typeof input.selectionStart === 'number' ? input.selectionStart : curVal.length;
        const res = await resolve(curVal, caret, provider);
        if (!res || !res.items || !res.items.length) { close(); return; }

        if (res.items.length === 1) {
          const next = spliceValue(curVal, res.ctx, res.items[0].insert);
          setInputValue(next.full, next.caret);
          close();
          return;
        }

        /* Multiple matches: extend longest common prefix first; also show visual menu right away */
        const labels = res.pathMode
          ? res.items.map(it => it.rawName)
          : res.items.map(it => it.label);
        const lcp = commonPrefix(labels, res.ci);
        const curPrefix = res.pathMode ? (res.base || '') : res.ctx.active.text;
        let nextBaseVal = curVal;
        let nextCtx = res.ctx;
        if (lcp.length > curPrefix.length) {
          const win = provider && (provider.shell === 'powershell' || provider.shell === 'cmd');
          const partial = res.pathMode
            ? (res.ctx.active.quoted ? res.ctx.active.quoted + (res.dirPart || '') + lcp : (res.dirPart || '') + (win && /\s/.test(lcp) ? '"' + lcp : lcp))
            : lcp;
          const applied = spliceValue(curVal, res.ctx, partial);
          setInputValue(applied.full, applied.caret);
          nextBaseVal = applied.full;
          nextCtx = parseContext(nextBaseVal, applied.caret);
        }
        state = { baseValue: nextBaseVal, ctx: nextCtx, items: res.items, idx: -1, ci: res.ci };
        renderPopup();
        if (typeof provider.onList === 'function') provider.onList(res.items);
      } finally {
        pending = false;
      }
    };

    const handleKey = e => {
      if (!e) return false;
      if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey) {
        const prov = typeof getProvider === 'function' ? getProvider() : getProvider;
        if (prov && prov.disabled) return false;
        e.preventDefault();
        trigger(!!e.shiftKey);
        return true;
      }
      if (e.key === 'Escape' && state) {
        e.preventDefault();
        e.stopPropagation();
        close();
        return true;
      }
      if (e.key === 'Enter' && state) {
        /* If user cycled to a candidate or just wants to run the completed line, dismiss menu and let Enter run normally */
        close();
        return false;
      }
      if (!['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) close();
      return false;
    };

    const destroy = () => {
      close();
      if (popup && popup.parentNode) popup.parentNode.removeChild(popup);
      popup = null;
    };

    if (input.addEventListener) {
      input.addEventListener('blur', () => { setTimeout(close, 120); });
    }

    return { handleKey, close, destroy, isOpen: () => !!(state && popup && !popup.hidden), trigger };
  }

  const api = { resolve, attach, parseContext, flagsForCommand, completeVirtualTree, SUBCOMMANDS };
  if (typeof window !== 'undefined') window.TerminalComplete = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
