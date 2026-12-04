// Whole-PC shell backend for MoundShell.
// Discovers the real OS command shells installed on this PC (PowerShell, PowerShell 7, Command Prompt,
// Git Bash / Bash, POSIX sh, WSL, Zsh, Fish) and runs commands in the chosen shell while preserving
// working directory, session environment variables, and PowerShell variables across calls.
// Only reachable from the Moundshroud window (server.js enforces loopback + allowedCaller) and only
// invoked when the user explicitly toggles MoundShell into Whole-PC mode.
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const cp = require('child_process');
const crypto = require('crypto');
const { BINS } = require('./microtools');
const interactive = require('./pcshell-terminal');
const platform = require('./platform');

const isWin = () => platform.isWin();
const sysRoot = () => platform.systemRoot();
const ROOT = path.join(__dirname, '..');
const SHIMS_PATH = path.join(__dirname, 'pcshell-shims.js');
const MICRO_DIR = path.dirname(BINS.rg);
const TOOL_NAMES = ['rg', 'fd', 'jq', 'sd', 'sqlite3'];
const DEFAULT_TIMEOUT_MS = 120000;
const MAX_OUTPUT_BYTES = 512 * 1024;

let cmdShimDirCache = null;
function ensureCmdShimDir() {
  if (cmdShimDirCache && dirExists(cmdShimDirCache)) return cmdShimDirCache;
  try {
    const dir = path.join(os.tmpdir(), 'mnd-cmd-shims');
    fs.mkdirSync(dir, { recursive: true });
    const treeCmd = '@echo off\r\n"' + process.execPath + '" "' + SHIMS_PATH + '" tree %*\r\n';
    const treePath = path.join(dir, 'tree.cmd');
    if (!exists(treePath) || fs.readFileSync(treePath, 'utf8') !== treeCmd) {
      fs.writeFileSync(treePath, treeCmd, 'utf8');
    }
    cmdShimDirCache = dir;
    return dir;
  } catch (e) {
    return null;
  }
}

function toPosixPath(p) {
  if (!isWin()) return p;
  const norm = String(p || '').replace(/\\/g, '/');
  const m = /^([a-zA-Z]):\/(.*)$/.exec(norm);
  return m ? '/' + m[1].toLowerCase() + '/' + m[2] : norm;
}

function prependPath(env, dirs) {
  if (!dirs || !dirs.length) return;
  const key = Object.keys(env).find(k => k.toLowerCase() === 'path') || 'PATH';
  const cur = env[key] || '';
  env[key] = dirs.join(path.delimiter) + (cur ? path.delimiter + cur : '');
}

const UNIX_SHIM_CMDS = [
  'free', 'lscpu', 'uptime', 'lsblk', 'ip', 'ifconfig', 'ss', 'dig', 'host', 'whois', 'traceroute',
  'nc', 'ncat', 'jq', 'strings', 'rev', 'tac', 'nl', 'xxd', 'hexdump', 'cal', 'bc', 'zip', 'unzip',
  'base32', 'rot13', 'hex', 'shasum', 'md5', 'md5sum', 'sha1sum', 'sha256sum', 'sha512sum',
  'pbcopy', 'pbpaste', 'open', 'xdg-open', 'mdfind', 'mdls', 'ditto', 'sw_vers', 'sysctl',
  'system_profiler', 'vm_stat', 'pmset', 'scutil', 'networksetup', 'launchctl', 'say', 'textutil',
  'plutil', 'brew', 'dscl', 'dscacheutil', 'defaults', 'xattr', 'chflags', 'sips', 'codesign',
  'softwareupdate', 'pkgutil', 'hdiutil', 'csrutil', 'spctl', 'tmutil', 'nvram', 'dot_clean',
  'caffeinate', 'osascript', 'screencapture', 'afplay', 'man'
];

function buildUnixPreamble(shellInfo) {
  const lines = [];
  if (isWin()) {
    /* Replace broken Windows tree.com with our real UTF-8 Unix/Windows tree shim */
    lines.push('tree() { "$__MND_NODE" "$__MND_SHIMS" tree "$@"; }');
    /* Allow Unix `ping -c N host` on Windows by translating -c to -n */
    lines.push('ping() { "$__MND_NODE" "$__MND_SHIMS" ping "$@"; }');
    lines.push('ll() { ls -la "$@"; }');
    lines.push('la() { ls -A "$@"; }');
  }
  lines.push('for __mnd_c in ' + UNIX_SHIM_CMDS.join(' ') + '; do type "$__mnd_c" >/dev/null 2>&1 || eval "$__mnd_c() { \\"\\$__MND_NODE\\" \\"\\$__MND_SHIMS\\" $__mnd_c \\"\\$@\\"; }" 2>/dev/null || true; done');
  if (shellInfo.id !== 'sh') {
    lines.push('type xcode-select >/dev/null 2>&1 || eval \'xcode-select() { "$__MND_NODE" "$__MND_SHIMS" xcode-select "$@"; }\' 2>/dev/null || true');
  }
  if (shellInfo.zshCompat) {
    lines.push(
      'export ZSH_VERSION="5.9"',
      'setopt() { if [ $# -eq 0 ]; then printf "autocd\\nextendedglob\\nhistignoredups\\ninteractivecomments\\nnomatch\\npromptsubst\\nsharehistory\\n"; fi; }',
      'unsetopt() { :; }',
      'print() { local nl=1 sep=" " pexp=0; while [ $# -gt 0 ]; do case "$1" in -n) nl=0; shift;; -l) sep="\\n"; shift;; -r) shift;; -P) pexp=1; shift;; -[rnPl]*) case "$1" in *n*) nl=0;; esac; case "$1" in *l*) sep="\\n";; esac; case "$1" in *P*) pexp=1;; esac; shift;; --) shift; break;; *) break;; esac; done; local out="" i=0; for arg in "$@"; do [ $pexp -eq 1 ] && arg="${arg//%n/${USER:-user}}" && arg="${arg//%m/$(hostname)}" && arg="${arg//%~/${PWD}}"; [ $i -gt 0 ] && out+="$sep"; out+="$arg"; i=$((i+1)); done; if [ $nl -eq 1 ]; then printf "%b\\n" "$out"; else printf "%b" "$out"; fi; }',
      'whence() { local mode="p"; while [ $# -gt 0 ]; do case "$1" in -v) mode="v"; shift;; -w) mode="w"; shift;; -p|-a) shift;; *) break;; esac; done; for n in "$@"; do if [ "$mode" = "v" ]; then type "$n" 2>/dev/null || echo "$n not found"; elif [ "$mode" = "w" ]; then local t; t=$(type -t "$n" 2>/dev/null); echo "$n: ${t:-none}"; else which "$n" 2>/dev/null || type -P "$n" 2>/dev/null || echo "$n not found"; fi; done; }',
      'autoload() { :; }',
      'compinit() { echo "zsh compinit: completion system initialized"; }',
      'zstyle() { [ $# -eq 0 ] && echo "zstyle \':completion:*\' menu select" || true; }',
      'zmodload() { [ $# -eq 0 ] && printf "zsh/main\\nzsh/zle\\nzsh/complete\\nzsh/parameter\\n" || true; }',
      'rehash() { hash -r 2>/dev/null || true; }',
      'bindkey() { [ "$1" = "-l" ] && printf "emacs\\nviins\\nvicmd\\n" || echo \'"^A" beginning-of-line  "^E" end-of-line  "^R" history-search\'; }',
      'emulate() { [ $# -eq 0 ] && echo "zsh" || true; }',
      'vared() { [ -n "$1" ] && eval "printf \'%s=%s\\n\' \\"$1\\" \\"\\${$1}\\"" || echo "vared: not enough arguments"; }',
      'zsh() { if [ "$1" = "-c" ]; then shift; eval "$*"; else echo "zsh 5.9 (Windows compat via MoundShell)"; fi; }'
    );
  }
  return lines.join('\n') + '\n';
}

const exists = p => { try { return !!p && fs.existsSync(p) && fs.statSync(p).isFile(); } catch (e) { return false; } };
const dirExists = p => { try { return !!p && fs.existsSync(p) && fs.statSync(p).isDirectory(); } catch (e) { return false; } };

function which(name, env = process.env) {
  const exts = isWin() ? (env.PATHEXT || '.EXE;.CMD;.BAT').split(';') : [''];
  const pathKey = Object.keys(env).find(key => key.toLowerCase() === 'path');
  for (const rawDir of String(env[pathKey] || '').split(path.delimiter)) {
    const dir = rawDir.replace(/^"|"$/g, '').trim();
    if (!dir) continue;
    for (const ext of [''].concat(exts)) {
      const candidate = path.join(dir, name + ext);
      if (exists(candidate)) return candidate;
    }
  }
  return null;
}

function shellEnv(shellInfo, session) {
  const env = { ...process.env };
  for (const [key, value] of Object.entries(session.env)) {
    const original = isWin() && Object.keys(env).find(name => name.toLowerCase() === key.toLowerCase());
    env[original || key] = value;
  }
  if (isWin() && !shellInfo.isWsl) {
    const dirs = [MICRO_DIR];
    if (shellInfo.gitRoot) dirs.push(path.join(shellInfo.gitRoot, 'mingw64', 'bin'));
    if (shellInfo.gitUsr) dirs.push(shellInfo.gitUsr);
    if (shellInfo.gitRoot) dirs.push(path.join(shellInfo.gitRoot, 'cmd'));
    prependPath(env, dirs.filter(dirExists));
  } else if (!isWin()) {
    if (!env.HOME) env.HOME = platform.home();
    if (!env.TERM) env.TERM = 'xterm-256color';
    if (dirExists(MICRO_DIR)) prependPath(env, [MICRO_DIR]);
  }
  return env;
}

function toolList(opts = {}) {
  const shell = detectShells().shells.find(item => item.id === opts.shell) || {};
  if (shell.isWsl) return { wsl: true, tools: [] };
  const env = shellEnv(shell, getSession(opts.sessionId));
  const tools = TOOL_NAMES.map(name => {
    const executable = which(name, env);
    const directory = executable && path.dirname(executable);
    const portable = directory && directory.toLowerCase() === MICRO_DIR.toLowerCase();
    const shim = !executable && name === 'jq' && ['bash', 'sh', 'zsh'].includes(shell.id);
    return { name, path: executable, source: portable ? (name === 'sqlite3' ? 'portable' : 'Moundshroud') : executable ? 'PATH' : shim ? 'compatibility shim' : 'unavailable' };
  });
  return { tools };
}

function diagnostics(opts = {}) {
  const args = Array.isArray(opts.args) ? opts.args.map(String) : [];
  const [task, first, second] = args;
  const parent = getSession(opts.sessionId);
  const cwd = dirExists(opts.cwd) ? opts.cwd : parent.cwd;
  const make = {
    events: () => {
      const count = second === undefined ? 15 : Number(second);
      if (!Number.isInteger(count) || count < 1 || count > 100) return null;
      return `Get-WinEvent -FilterHashtable @{LogName=$first} -MaxEvents ${count} | Select-Object TimeCreated, Id, LevelDisplayName, ProviderName, Message | ConvertTo-Json -Depth 3`;
    },
    hash: () => first && second === undefined && 'Get-FileHash -LiteralPath $first -Algorithm SHA256 | ConvertTo-Json -Depth 2',
    signature: () => first && second === undefined && "Get-AuthenticodeSignature -LiteralPath $first | Select-Object Path, @{Name='Status';Expression={$_.Status.ToString()}}, StatusMessage, @{Name='Signer';Expression={$_.SignerCertificate.Subject}} | ConvertTo-Json -Depth 2",
    'copy-preview': () => first && second && '& "$env:SystemRoot\\System32\\robocopy.exe" $first $second /L /E /XJ /R:0 /W:0; if ($LASTEXITCODE -lt 8) { $global:LASTEXITCODE = 0 }'
  };
  if (!isWin()) {
    const shQ = s => "'" + String(s || '').replace(/'/g, "'\\''") + "'";
    if (task === 'events') {
      const count = second === undefined ? 15 : Number(second);
      if (!Number.isInteger(count) || count < 1 || count > 100) return { ok: false, output: 'Usage: pcdiag events [UNIT [COUNT]]' };
      const unitFlag = first ? ' -u ' + shQ(first) : '';
      return exec({ shell: 'bash', sessionId: opts.sessionId, cwd, command: 'journalctl -n ' + count + ' --no-pager' + unitFlag });
    }
    if (task === 'hash' && first && second === undefined) {
      return exec({ shell: 'bash', sessionId: opts.sessionId, cwd, command: 'sha256sum ' + shQ(path.resolve(cwd, first)) });
    }
    if (task === 'copy-preview' && first && second) {
      return exec({ shell: 'bash', sessionId: opts.sessionId, cwd, command: 'rsync -avn ' + shQ(path.resolve(cwd, first)) + ' ' + shQ(path.resolve(cwd, second)) });
    }
    if (task === 'signature' && first && second === undefined) {
      return exec({ shell: 'bash', sessionId: opts.sessionId, cwd, command: 'file ' + shQ(path.resolve(cwd, first)) });
    }
    return { ok: false, output: 'Usage: pcdiag events [UNIT [COUNT]] | hash FILE | signature FILE | copy-preview SOURCE DESTINATION' };
  }
  const command = args.length <= 3 && Object.hasOwn(make, task) && make[task]();
  if (!command) return { ok: false, output: 'Usage: pcdiag events [LOG [COUNT]] | hash FILE | signature FILE | copy-preview SOURCE DESTINATION' };
  const values = task === 'copy-preview' ? [path.resolve(cwd, first), path.resolve(cwd, second)] : [first || 'System'];
  const encoded = Buffer.from(JSON.stringify(values), 'utf8').toString('base64');
  const script = '$ErrorActionPreference = \'Stop\'\n' +
    `$first, $second = ConvertFrom-Json ([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${encoded}')))\n` +
    'try { ' + command + ' } catch { [Console]::Error.WriteLine($_.Exception.Message); exit 1 }';
  const shell = detectShells().shells.some(item => item.id === 'pwsh' && item.available) ? 'pwsh' : 'powershell';
  return exec({ shell, sessionId: opts.sessionId, cwd, command: script });
}

function findGitRoot() {
  if (!isWin()) return null;
  const git = which('git');
  if (git) {
    let dir = path.dirname(git);
    if (/\\(cmd|bin)$/i.test(dir)) dir = path.dirname(dir);
    if (/\\mingw64$/i.test(dir)) dir = path.dirname(dir);
    if (dirExists(path.join(dir, 'usr', 'bin'))) return dir;
  }
  const candidates = [
    path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Git'),
    path.join(process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', 'Git'),
    path.join(process.env.LOCALAPPDATA || path.join(platform.home(), 'AppData', 'Local'), 'Programs', 'Git')
  ];
  return candidates.find(d => dirExists(path.join(d, 'usr', 'bin'))) || null;
}

let shellCache = null;
let shellCacheAt = 0;

function detectShells(force) {
  if (!force && shellCache && shellCache.platform === process.platform && Date.now() - shellCacheAt < 60000) return shellCache;
  const list = [];
  const add = (id, name, icon, exe, family, extra) => {
    list.push(Object.assign({ id, name, icon, exe: exe || null, available: !!exe, family }, extra || {}));
  };

  if (isWin()) {
    const SYS = sysRoot();
    const gitRoot = findGitRoot();
    const gitBash = gitRoot && (exists(path.join(gitRoot, 'bin', 'bash.exe')) ? path.join(gitRoot, 'bin', 'bash.exe')
      : exists(path.join(gitRoot, 'usr', 'bin', 'bash.exe')) ? path.join(gitRoot, 'usr', 'bin', 'bash.exe') : null);
    const gitSh = gitRoot && (exists(path.join(gitRoot, 'bin', 'sh.exe')) ? path.join(gitRoot, 'bin', 'sh.exe')
      : exists(path.join(gitRoot, 'usr', 'bin', 'sh.exe')) ? path.join(gitRoot, 'usr', 'bin', 'sh.exe') : null);
    const msysZsh = ['C:\\msys64\\usr\\bin\\zsh.exe', 'C:\\msys32\\usr\\bin\\zsh.exe'].find(exists) || which('zsh');
    const msysFish = ['C:\\msys64\\usr\\bin\\fish.exe', 'C:\\msys32\\usr\\bin\\fish.exe'].find(exists) || which('fish');

    const psExe = exists(path.join(SYS, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'))
      ? path.join(SYS, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
      : which('powershell');
    const pwshExe = which('pwsh')
      || [path.join(process.env.ProgramFiles || 'C:\\Program Files', 'PowerShell', '7', 'pwsh.exe'),
        path.join(process.env.ProgramFiles || 'C:\\Program Files', 'PowerShell', '7-preview', 'pwsh.exe')].find(exists)
      || null;
    const cmdExe = (process.env.ComSpec && exists(process.env.ComSpec) ? process.env.ComSpec : null)
      || (exists(path.join(SYS, 'System32', 'cmd.exe')) ? path.join(SYS, 'System32', 'cmd.exe') : which('cmd'));
    const wslExe = exists(path.join(SYS, 'System32', 'wsl.exe')) ? path.join(SYS, 'System32', 'wsl.exe') : which('wsl');
    const bashExe = gitBash || which('bash');
    const shExe = gitSh || which('sh');

    const gitExtra = gitRoot ? { gitRoot, gitUsr: path.join(gitRoot, 'usr', 'bin') } : {};
    add('bash', 'Bash / Linux', '🐧', bashExe, 'bash', gitExtra);
    add('powershell', 'PowerShell', '🪟', psExe || pwshExe, 'powershell');
    if (pwshExe && pwshExe !== psExe) add('pwsh', 'PowerShell 7 (pwsh)', '⚡', pwshExe, 'powershell');
    add('cmd', 'Command Prompt (CMD)', '⌨️', cmdExe, 'cmd');
    if (msysZsh) add('zsh', 'Zsh / macOS', '🍎', msysZsh, 'zsh', gitExtra);
    else if (bashExe) add('zsh', 'Zsh / macOS', '🍎', bashExe, 'zsh', Object.assign({ zshCompat: true }, gitExtra));
    if (shExe) add('sh', 'POSIX sh', '🐚', shExe, 'bash', gitExtra);
    if (wslExe) add('wsl', 'WSL (Linux)', '🐧', wslExe, 'bash', { isWsl: true });
    if (msysFish) add('fish', 'Fish', '🐟', msysFish, 'bash');
  } else {
    const bashExe = exists('/bin/bash') ? '/bin/bash' : (platform.which('bash') || which('bash'));
    const shExe = exists('/bin/sh') ? '/bin/sh' : (platform.which('sh') || which('sh'));
    const zshExe = exists('/bin/zsh') ? '/bin/zsh' : (platform.which('zsh') || which('zsh'));
    const fishExe = platform.which('fish') || which('fish');
    const pwshExe = platform.which('pwsh') || which('pwsh');
    add('bash', 'Bash / Linux', '🐧', bashExe, 'bash');
    if (pwshExe) add('powershell', 'PowerShell', '🪟', pwshExe, 'powershell');
    if (zshExe) add('zsh', 'Zsh / macOS', '🍎', zshExe, 'zsh');
    if (shExe) add('sh', 'POSIX sh', '🐚', shExe, 'bash');
    if (fishExe) add('fish', 'Fish', '🐟', fishExe, 'bash');
  }

  shellCache = {
    platform: process.platform,
    hostname: os.hostname(),
    user: (() => { try { return os.userInfo().username; } catch (e) { return process.env.USERNAME || process.env.USER || 'user'; } })(),
    homeDir: platform.home(),
    appDir: ROOT,
    shells: list
  };
  shellCacheAt = Date.now();
  return shellCache;
}

/* Per-session state: cwd, extra env vars, PowerShell scalar vars, active child process */
const sessions = new Map();
const DEFAULT_SID = 'default';

function getSession(sid) {
  const key = String(sid || DEFAULT_SID).slice(0, 64) || DEFAULT_SID;
  if (!sessions.has(key)) {
    sessions.set(key, {
      cwd: platform.home(),
      wslCwd: '',
      env: {},
      psVars: {},
      active: null
    });
  }
  return sessions.get(key);
}

function killTree(pid) {
  if (!pid) return;
  platform.killTree(pid);
}

function killSession(sid) {
  const s = sessions.get(String(sid || DEFAULT_SID));
  if (!s || !s.active) return { ok: true, killed: false };
  const child = s.active;
  s.active = null;
  killTree(child.pid);
  return { ok: true, killed: true };
}

function resetSession(sid, startCwd) {
  killSession(sid);
  const key = String(sid || DEFAULT_SID).slice(0, 64) || DEFAULT_SID;
  const cwd = startCwd && dirExists(startCwd) ? path.resolve(startCwd) : platform.home();
  sessions.set(key, { cwd, wslCwd: '', env: {}, psVars: {}, active: null });
  return { ok: true, cwd };
}

function stopAll() {
  for (const s of sessions.values()) {
    if (s.active) {
      killTree(s.active.pid);
      s.active = null;
    }
  }
  stopPcWatchers();
  interactive.stopAll();
}

function openTerminal(opts) {
  const detected = detectShells().shells;
  let shellId = opts.shell;
  if (!shellId || shellId === 'all') {
    if (isWin()) {
      shellId = 'powershell';
    } else {
      const base = path.basename(platform.userShell()).toLowerCase();
      const match = detected.find(item => item.id === base && item.available);
      shellId = match ? match.id : (detected.find(item => item.available)?.id || 'bash');
    }
  }
  let shell = detected.find(item => item.id === shellId && item.available);
  if (!shell && !isWin()) {
    shell = detected.find(item => item.available) || { id: 'sh', exe: platform.userShell(), family: 'bash', available: true };
  }
  if (!shell) return { ok: false, error: 'Select an installed shell before opening the interactive terminal.' };
  const session = getSession(opts.sessionId);
  const cwd = dirExists(opts.cwd) ? path.resolve(opts.cwd) : session.cwd;
  const args = shell.family === 'powershell' ? ['-NoLogo', '-NoProfile'] : shell.id === 'cmd' ? ['/d'] : shell.id === 'bash' || shell.zshCompat ? ['--noprofile', '--norc', '-i'] : [];
  const env = shellEnv(shell, session);
  env.TERM = 'xterm-256color';
  return interactive.start(shell.exe, args, cwd, env, opts);
}

function psSingleQuote(s) {
  return "'" + String(s == null ? '' : s).replace(/'/g, "''") + "'";
}

function normalizeWinPath(p) {
  let s = String(p || '').trim();
  if (!s) return '';
  /* Git Bash / MSYS2 `/c/Users/user/...` -> `C:\Users\user\...` */
  const msys = /^\/([a-zA-Z])(?:\/(.*))?$/.exec(s);
  if (isWin() && msys) s = msys[1].toUpperCase() + ':\\' + String(msys[2] || '').replace(/\//g, '\\');
  else if (isWin() && /^[a-zA-Z]:\//.test(s)) s = s.replace(/\//g, '\\');
  return s;
}

/* Parse sentinel lines emitted after the user command finishes */
function extractMarkers(rawText, token) {
  const cwdTag = '__MND_CWD_' + token + '__';
  const ecTag = '__MND_EC_' + token + '__';
  const lines = String(rawText || '').replace(/\r\n/g, '\n').split('\n');
  let cwd = null, code = null;
  const kept = [];
  for (const line of lines) {
    const ci = line.indexOf(cwdTag);
    if (ci >= 0) {
      const before = line.slice(0, ci);
      if (before) kept.push(before);
      cwd = line.slice(ci + cwdTag.length).trim();
      continue;
    }
    const ei = line.indexOf(ecTag);
    if (ei >= 0) {
      const before = line.slice(0, ei);
      if (before) kept.push(before);
      const parsed = parseInt(line.slice(ei + ecTag.length).trim(), 10);
      if (!Number.isNaN(parsed)) code = parsed;
      continue;
    }
    kept.push(line);
  }
  while (kept.length && kept[kept.length - 1] === '') kept.pop();
  return { text: kept.join('\n'), cwd, code };
}

/* Capture simple session-persistent variable assignments so `set FOO=bar` / `export FOO=bar` / `$x = 1` survive across turns */
function rememberEnvHints(shellId, command, session) {
  const line = String(command || '').trim();
  if (shellId === 'cmd') {
    const m = /^set\s+(?:\/a\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/i.exec(line);
    if (m) {
      const val = m[2].trim().replace(/^"(.*)"$/, '$1');
      if (val === '') delete session.env[m[1]];
      else session.env[m[1]] = val;
    }
  } else if (shellId === 'powershell' || shellId === 'pwsh') {
    const envM = /^\$env:([A-Za-z_][A-Za-z0-9_]*)\s*=\s*([\s\S]+)$/i.exec(line);
    if (envM) {
      const val = envM[2].trim().replace(/^['"]|['"]$/g, '');
      session.env[envM[1]] = val;
    }
    const varM = /^\$([A-Za-z_][A-Za-z0-9_]*)\s*=\s*([\s\S]+)$/.exec(line);
    if (varM && !/^env$/i.test(varM[1]) && !/[|;&`]|\$\(/.test(varM[2])) {
      session.psVars[varM[1]] = varM[2].trim();
    }
  } else {
    const expM = /^export\s+([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(line);
    if (expM) {
      session.env[expM[1]] = expM[2].trim().replace(/^['"]|['"]$/g, '');
    }
    const unsetM = /^unset\s+([A-Za-z_][A-Za-z0-9_]*)$/.exec(line);
    if (unsetM) delete session.env[unsetM[1]];
  }
}

function buildInvocation(shellInfo, command, session, token) {
  const id = shellInfo.id;
  const cwd = dirExists(session.cwd) ? session.cwd : os.homedir();
  const cwdTag = '__MND_CWD_' + token + '__';
  const ecTag = '__MND_EC_' + token + '__';
  const env = shellEnv(shellInfo, session);
  let tempFile = null;

  if (id === 'powershell' || id === 'pwsh') {
    env.__MND_NODE = process.execPath;
    env.__MND_SHIMS = SHIMS_PATH;
    const varLines = Object.entries(session.psVars).slice(-30).map(([k, expr]) => 'try { $' + k + ' = ' + expr + ' } catch {}');
    const script = [
      '$ProgressPreference = \'SilentlyContinue\'',
      'try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8; $OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}',
      'try { Set-Location -LiteralPath ' + psSingleQuote(cwd) + ' } catch {}',
      'function global:tree { & $env:__MND_NODE $env:__MND_SHIMS tree @args }',
      ...varLines,
      '$global:LASTEXITCODE = 0',
      command,
      '$__mnd_ok = $?',
      '$__mnd_ec = if ($LASTEXITCODE -is [int] -and $LASTEXITCODE -ne 0) { $LASTEXITCODE } elseif ($__mnd_ok) { 0 } else { 1 }',
      '[Console]::Out.WriteLine(' + psSingleQuote(cwdTag) + ' + (Get-Location).ProviderPath)',
      '[Console]::Out.WriteLine(' + psSingleQuote(ecTag) + ' + $__mnd_ec)'
    ].join('\r\n');
    const encoded = Buffer.from(script, 'utf16le').toString('base64');
    return {
      exe: shellInfo.exe,
      args: ['-NoLogo', '-NoProfile', '-NonInteractive', '-OutputFormat', 'Text', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
      cwd,
      env,
      cleanup: () => { }
    };
  }

  if (id === 'cmd') {
    const shimDir = ensureCmdShimDir();
    if (shimDir) prependPath(env, [shimDir]);
    tempFile = path.join(os.tmpdir(), 'mnd-cmd-' + token + '.cmd');
    const script = [
      '@echo off',
      'chcp 65001 >nul 2>&1',
      command,
      'set "__mnd_ec=%ERRORLEVEL%"',
      'echo ' + cwdTag + '%CD%',
      'echo ' + ecTag + '%__mnd_ec%'
    ].join('\r\n') + '\r\n';
    fs.writeFileSync(tempFile, script, 'utf8');
    return {
      exe: shellInfo.exe,
      args: ['/d', '/c', tempFile],
      cwd,
      env,
      cleanup: () => { try { fs.unlinkSync(tempFile); } catch (e) { } }
    };
  }

  if (id === 'wsl') {
    const startDir = session.wslCwd || '';
    const cdPart = startDir ? 'cd ' + psSingleQuote(startDir) + ' 2>/dev/null || true\n' : '';
    const script = cdPart + command + '\n__mnd_ec=$?\nprintf "\\n' + cwdTag + '%s\\n' + ecTag + '%s\\n" "$(pwd)" "$__mnd_ec"\n';
    return {
      exe: shellInfo.exe,
      args: ['--', 'sh', '-c', script],
      cwd,
      env,
      cleanup: () => { }
    };
  }

  if (id === 'fish') {
    const script = command + '\nset __mnd_ec $status\nprintf "\\n' + cwdTag + '%s\\n' + ecTag + '%s\\n" (pwd) $__mnd_ec\n';
    return {
      exe: shellInfo.exe,
      args: ['-c', script],
      cwd,
      env,
      cleanup: () => { }
    };
  }

  /* bash, sh, zsh */
  env.__MND_NODE = toPosixPath(process.execPath);
  env.__MND_SHIMS = toPosixPath(SHIMS_PATH);
  const preamble = buildUnixPreamble(shellInfo);
  const pwdExpr = isWin() ? '$(pwd -W 2>/dev/null || pwd)' : '$(pwd)';
  const script = preamble + command + '\n__mnd_ec=$?\nprintf "\\n' + cwdTag + '%s\\n' + ecTag + '%s\\n" "' + pwdExpr + '" "$__mnd_ec"\n';
  return {
    exe: shellInfo.exe,
    args: ['-c', script],
    cwd,
    env,
    cleanup: () => { }
  };
}

function exec(opts) {
  const o = opts || {};
  const shellId = String(o.shell || (isWin() ? 'powershell' : 'bash')).toLowerCase();
  const command = String(o.command == null ? '' : o.command);
  const sid = o.sessionId || DEFAULT_SID;
  const timeoutMs = Math.max(1000, Math.min(300000, Number(o.timeoutMs) || DEFAULT_TIMEOUT_MS));

  const info = detectShells();
  const shellInfo = info.shells.find(s => s.id === shellId);
  if (!shellInfo || !shellInfo.available || !shellInfo.exe) {
    return Promise.resolve({
      ok: false,
      error: 'Shell "' + shellId + '" is not installed on this PC.',
      output: shellId + ': not installed on this PC. Pick another shell from the dropdown.',
      cwd: getSession(sid).cwd,
      code: 127
    });
  }

  const session = getSession(sid);
  if (o.cwd && dirExists(o.cwd)) session.cwd = path.resolve(o.cwd);

  if (!command.trim()) {
    return Promise.resolve({ ok: true, output: '', cwd: shellInfo.isWsl ? (session.wslCwd || '~') : session.cwd, code: 0 });
  }

  rememberEnvHints(shellId, command, session);

  const token = crypto.randomBytes(6).toString('hex');
  let inv;
  try {
    inv = buildInvocation(shellInfo, command, session, token);
  } catch (e) {
    return Promise.resolve({
      ok: false,
      error: String(e && e.message || e),
      output: 'shell: ' + String(e && e.message || e),
      cwd: session.cwd,
      code: 1
    });
  }

  return new Promise(resolve => {
    let stdout = '';
    let stderr = '';
    let bytes = 0;
    let truncated = false;
    let timedOut = false;
    let settled = false;

    const finish = (exitCode, extraErr) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (session.active === child) session.active = null;
      inv.cleanup();

      const combined = extractMarkers(stdout, token);
      let nextCwd = session.cwd;
      if (combined.cwd) {
        if (shellInfo.isWsl) {
          session.wslCwd = combined.cwd;
          nextCwd = combined.cwd;
        } else {
          const norm = normalizeWinPath(combined.cwd);
          if (norm && dirExists(norm)) {
            session.cwd = norm;
            nextCwd = norm;
          }
        }
      } else if (shellInfo.isWsl && session.wslCwd) {
        nextCwd = session.wslCwd;
      }

      const errText = stderr.replace(/\r\n/g, '\n').replace(/\n$/, '');
      const parts = [];
      if (combined.text) parts.push(combined.text);
      if (errText) parts.push(errText);
      if (extraErr) parts.push(extraErr);
      if (truncated) parts.push('... (output truncated at ' + Math.round(MAX_OUTPUT_BYTES / 1024) + ' KB)');
      if (timedOut) parts.push('(command timed out after ' + Math.round(timeoutMs / 1000) + 's)');

      const finalCode = combined.code != null ? combined.code : (typeof exitCode === 'number' ? exitCode : 0);
      resolve({
        ok: !timedOut && !extraErr,
        output: parts.join('\n'),
        cwd: nextCwd,
        code: finalCode,
        shell: shellId,
        timedOut
      });
    };

    let child;
    try {
      child = cp.spawn(inv.exe, inv.args, platform.spawnOpts({
        cwd: inv.cwd,
        env: inv.env,
        stdio: ['ignore', 'pipe', 'pipe']
      }));
    } catch (e) {
      return finish(1, 'Failed to start ' + shellInfo.name + ': ' + String(e && e.message || e));
    }

    session.active = child;

    const append = (chunk, isErr) => {
      const s = Buffer.isBuffer(chunk) ? chunk.toString('utf8') : String(chunk || '');
      if (bytes >= MAX_OUTPUT_BYTES) { truncated = true; return; }
      const room = MAX_OUTPUT_BYTES - bytes;
      const piece = s.length > room ? (truncated = true, s.slice(0, room)) : s;
      bytes += piece.length;
      if (isErr) stderr += piece; else stdout += piece;
    };

    child.stdout.on('data', d => append(d, false));
    child.stderr.on('data', d => append(d, true));
    child.on('error', e => finish(1, 'Failed to run ' + shellInfo.name + ': ' + String(e && e.message || e)));
    child.on('close', code => finish(code));

    const timer = setTimeout(() => {
      timedOut = true;
      killTree(child.pid);
      finish(124);
    }, timeoutMs);
  });
}

function completePath(opts) {
  const o = opts || {};
  const sid = o.sessionId || DEFAULT_SID;
  const session = getSession(sid);
  const baseCwd = (o.cwd && dirExists(o.cwd)) ? path.resolve(o.cwd) : (dirExists(session.cwd) ? session.cwd : platform.home());
  const raw = String(o.prefix || '');
  const dirsOnly = !!o.dirsOnly;
  const cut = Math.max(raw.lastIndexOf('/'), raw.lastIndexOf('\\'));
  const dirPart = cut >= 0 ? raw.slice(0, cut + 1) : '';
  const base = cut >= 0 ? raw.slice(cut + 1) : raw;

  let searchDir = baseCwd;
  if (dirPart) {
    let resolved = dirPart;
    if (/^~[\\/]?/.test(resolved)) resolved = path.join(platform.home(), resolved.slice(1).replace(/^[\\/]/, ''));
    else if (isWin() && /^\/([a-zA-Z])(?:\/(.*))?$/.test(resolved)) {
      const m = /^\/([a-zA-Z])(?:\/(.*))?$/.exec(resolved);
      resolved = m[1].toUpperCase() + ':\\' + (m[2] || '').replace(/\//g, '\\');
    } else if (!path.isAbsolute(resolved)) {
      resolved = path.resolve(baseCwd, resolved);
    }
    searchDir = resolved;
  }

  if (!dirExists(searchDir)) return { ok: true, dirPart, base, entries: [] };
  let items = [];
  try {
    const ents = fs.readdirSync(searchDir, { withFileTypes: true });
    const wantLow = base.toLowerCase();
    for (const ent of ents) {
      if (!base.startsWith('.') && ent.name.startsWith('.')) continue;
      if (dirsOnly && !ent.isDirectory()) continue;
      if (wantLow && !ent.name.toLowerCase().startsWith(wantLow)) continue;
      items.push({ name: ent.name, dir: ent.isDirectory() });
      if (items.length >= 200) break;
    }
    items.sort((a, b) => (a.dir === b.dir ? a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) : a.dir ? -1 : 1));
  } catch (e) {
    items = [];
  }
  return { ok: true, dirPart, base, cwd: baseCwd, entries: items };
}

/* ---- Whole-PC live update monitor (files across key PC folders + cwd, drives, network & OS) ---- */
const pcWatchers = new Map(); /* resolvedDir -> { watcher, pinned } */
const pcRecentFiles = new Map(); /* key -> timestamp for debounce */
let pcUpdateSeq = 0;
let pcUpdates = [];
let pcEnvInit = false;
let pcKnownDrives = new Set();
let pcKnownNets = new Set();
let pcKnownOsSig = '';

const PC_NOISE_RE = /(?:^|[\\/])(?:\.git|node_modules|AppData|\$RECYCLE\.BIN|System Volume Information)(?:$|[\\/])|(?:^|[\\/])(?:desktop\.ini|thumbs\.db|\.ds_store|~\$)|(?:\.tmp|\.temp|\.crdownload|\.part|\.swp|\.swx|~)$/i;

function pushPcUpdate(kind, summary, detail) {
  pcUpdateSeq++;
  pcUpdates.push({
    seq: pcUpdateSeq,
    at: Date.now(),
    kind,
    summary: String(summary || ''),
    detail: detail || null
  });
  if (pcUpdates.length > 150) pcUpdates = pcUpdates.slice(-120);
}

function prettyPcPath(fullPath) {
  const home = platform.home();
  const normFull = path.resolve(fullPath);
  const normHome = path.resolve(home);
  if (normFull === normHome) return '~';
  if (normFull.toLowerCase().startsWith((normHome + path.sep).toLowerCase())) {
    return '~/' + normFull.slice(normHome.length + 1).replace(/\\/g, '/');
  }
  return normFull.replace(/\\/g, '/');
}

function watchPcDir(dirPath, pinned) {
  if (!dirPath || !dirExists(dirPath)) return;
  const resolved = path.resolve(dirPath);
  if (pcWatchers.has(resolved)) {
    if (pinned) pcWatchers.get(resolved).pinned = true;
    return;
  }
  /* Cap dynamic (non-pinned) cwd watchers so long sessions stay lean */
  if (!pinned) {
    const dyn = [...pcWatchers.entries()].filter(([, v]) => !v.pinned);
    while (dyn.length >= 4) {
      const [oldDir, oldRec] = dyn.shift();
      try { oldRec.watcher.close(); } catch (e) { }
      pcWatchers.delete(oldDir);
    }
  }
  try {
    const w = fs.watch(resolved, { persistent: false }, (eventType, filename) => {
      if (!filename) return;
      const name = String(filename);
      const full = path.join(resolved, name);
      if (PC_NOISE_RE.test(name)) return;
      const now = Date.now();
      const key = full.toLowerCase();
      if (now - (pcRecentFiles.get(key) || 0) < 1500) return;
      pcRecentFiles.set(key, now);
      if (pcRecentFiles.size > 300) {
        for (const [k, ts] of pcRecentFiles) if (now - ts > 15000) pcRecentFiles.delete(k);
      }
      let action = 'changed';
      try {
        if (!fs.existsSync(full)) action = 'removed';
        else action = eventType === 'rename' ? 'updated' : 'modified';
      } catch (e) { action = 'changed'; }
      pushPcUpdate('file', prettyPcPath(full), { path: prettyPcPath(full), action });
    });
    w.on('error', () => {
      try { w.close(); } catch (e) { }
      pcWatchers.delete(resolved);
    });
    pcWatchers.set(resolved, { watcher: w, pinned: !!pinned });
  } catch (e) { }
}

function ensurePcWatchers(extraCwd) {
  const home = platform.home();
  const baseDirs = [
    home,
    platform.userDir('desktop'),
    platform.userDir('downloads'),
    platform.userDir('documents'),
    ROOT
  ];
  for (const d of baseDirs) watchPcDir(d, true);
  if (extraCwd && dirExists(extraCwd)) watchPcDir(extraCwd, false);
}

function scanDrives() {
  const out = new Set();
  if (isWin()) {
    for (let c = 65; c <= 90; c++) {
      const drv = String.fromCharCode(c) + ':\\';
      try { if (fs.existsSync(drv)) out.add(drv); } catch (e) { }
    }
  } else {
    const h = platform.home();
    for (const r of platform.fsRoots()) {
      if (r !== '/' && r !== h) out.add(r);
    }
  }
  return out;
}

function scanNetworks() {
  const out = new Set();
  try {
    const ifaces = os.networkInterfaces() || {};
    for (const [name, list] of Object.entries(ifaces)) {
      for (const item of (list || [])) {
        if (!item || item.internal) continue;
        if (item.family === 'IPv4' || item.family === 4) {
          out.add(name + ' (' + item.address + ')');
        }
      }
    }
  } catch (e) { }
  return out;
}

function checkPcEnvironment() {
  const drives = scanDrives();
  const nets = scanNetworks();
  const osSig = os.hostname() + '|' + os.release();
  if (!pcEnvInit) {
    pcKnownDrives = drives;
    pcKnownNets = nets;
    pcKnownOsSig = osSig;
    pcEnvInit = true;
    return;
  }
  for (const d of drives) {
    if (!pcKnownDrives.has(d)) pushPcUpdate('drive', '💾 Drive connected: ' + d, { drive: d, action: 'added' });
  }
  for (const d of pcKnownDrives) {
    if (!drives.has(d)) pushPcUpdate('drive', '⏏ Drive removed: ' + d, { drive: d, action: 'removed' });
  }
  pcKnownDrives = drives;

  for (const n of nets) {
    if (!pcKnownNets.has(n)) pushPcUpdate('network', '🌐 Network connected: ' + n, { net: n, action: 'added' });
  }
  for (const n of pcKnownNets) {
    if (!nets.has(n)) pushPcUpdate('network', '🌐 Network disconnected: ' + n, { net: n, action: 'removed' });
  }
  pcKnownNets = nets;

  if (osSig !== pcKnownOsSig) {
    pushPcUpdate('system', '🖥️ System updated: ' + os.hostname() + ' (' + os.release() + ')', { osSig });
    pcKnownOsSig = osSig;
  }
}

function pollUpdates(opts) {
  const o = opts || {};
  ensurePcWatchers(o.cwd || '');
  checkPcEnvironment();
  const since = o.since != null ? parseInt(o.since, 10) : -1;
  if (Number.isNaN(since) || since < 0) {
    return { ok: true, seq: pcUpdateSeq, updates: [], watched: [...pcWatchers.keys()].map(prettyPcPath) };
  }
  const fresh = pcUpdates.filter(u => u.seq > since);
  return { ok: true, seq: pcUpdateSeq, updates: fresh, watched: [...pcWatchers.keys()].map(prettyPcPath) };
}

function stopPcWatchers() {
  for (const rec of pcWatchers.values()) {
    try { rec.watcher.close(); } catch (e) { }
  }
  pcWatchers.clear();
}

module.exports = {
  toolList,
  diagnostics,
  openTerminal,
  terminalControl: interactive.control,
  terminalAsset: interactive.asset,
  detectShells,
  exec,
  completePath,
  pollUpdates,
  killSession,
  resetSession,
  stopAll
};
