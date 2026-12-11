// One place for everything that differs between Windows and Linux.
// Every module that kills a process tree, looks for a program, names an executable, opens a file, keeps a secret,
// starts at login or picks a data folder asks this module, so the rest of the app has no `taskkill`, `where`,
// hard-coded `.exe` or AppData path of its own. Each function reads process.platform when it is called, so the tests
// can switch it to 'linux' or 'win32' and check both paths on either machine.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const cp = require('child_process');
const crypto = require('crypto');

const plat = () => process.platform;
const isWin = () => plat() === 'win32';
const isLinux = () => plat() === 'linux';
const isMac = () => plat() === 'darwin';
const osName = () => isWin() ? 'windows' : isMac() ? 'mac' : 'linux';
const arch = () => process.arch === 'arm64' ? 'arm64' : 'x64';
const env = k => process.env[k] || '';
const home = () => env(isWin() ? 'USERPROFILE' : 'HOME') || os.homedir();

/* ---- executable names ---- */
/** 'llama-server' -> 'llama-server.exe' on Windows, unchanged elsewhere; a name that already has .exe is stripped first */
function exe(name) {
  const base = String(name || '').replace(/\.exe$/i, '');
  return isWin() ? base + '.exe' : base;
}
/** a dynamic library name: 'vec0' -> vec0.dll / libvec0.so style names are not guessed, the extension is */
const libExt = () => isWin() ? '.dll' : isMac() ? '.dylib' : '.so';
/** the folder of a Python virtual environment's programs and its python */
const venvBin = dir => path.join(dir, isWin() ? 'Scripts' : 'bin');
const venvPython = dir => path.join(venvBin(dir), isWin() ? 'python.exe' : 'python');
/** the separator of the PATH variable */
const pathSep = () => isWin() ? ';' : ':';

/* ---- finding programs (the job of `where` on Windows and `which` on Linux), done in Node so nothing is spawned ---- */
function isExecFile(p) {
  try {
    const st = fs.statSync(p);
    if (!st.isFile()) return false;
    if (isWin()) return true;
    fs.accessSync(p, fs.constants.X_OK);
    return true;
  } catch (e) { return false; }
}
/** full path of a program on PATH (or in the extra folders), or '' when it is not installed */
function which(name, extraDirs) {
  if (!name) return '';
  const n = String(name);
  if (/[\\/]/.test(n)) return isExecFile(n) ? n : '';
  const dirs = [...(extraDirs || []), ...String(env('PATH') || env('Path')).split(pathSep())].filter(Boolean);
  const exts = isWin()
    ? (/\.[a-z0-9]+$/i.test(n) ? [''] : String(env('PATHEXT') || '.EXE;.CMD;.BAT;.COM').split(';').map(e => e.toLowerCase()))
    : [''];
  for (const d of dirs) {
    for (const e of exts) {
      const p = path.join(d, n + e);
      if (isExecFile(p)) return p;
    }
  }
  return '';
}
/** the first program of a list that is installed: firstOf(['wpctl', 'pactl']) */
const firstOf = (names, extraDirs) => { for (const n of names) { const p = which(n, extraDirs); if (p) return p; } return ''; };

/* ---- killing a process and everything it started ---- */
/** the child pids of every process (Linux, from /proc) */
function procChildren() {
  const kids = new Map();
  let ents = [];
  try { ents = fs.readdirSync('/proc'); } catch (e) { return kids; }
  for (const d of ents) {
    if (!/^\d+$/.test(d)) continue;
    try {
      const st = fs.readFileSync('/proc/' + d + '/stat', 'utf8');
      const ppid = Number(st.slice(st.lastIndexOf(')') + 2).split(' ')[1]);
      if (!kids.has(ppid)) kids.set(ppid, []);
      kids.get(ppid).push(Number(d));
    } catch (e) { }
  }
  return kids;
}
/** pid and all of its descendants, deepest first */
function descendants(pid) {
  if (isMac()) {
    const out = [];
    const walk = p => {
      try {
        const res = cp.spawnSync('pgrep', ['-P', String(p)], { encoding: 'utf8', timeout: 3000 });
        for (const line of String(res.stdout || '').split(/\r?\n/)) {
          const c = Number(line.trim());
          if (c > 1) { walk(c); out.push(c); }
        }
      } catch (e) { }
    };
    walk(Number(pid));
    return out;
  }
  const kids = procChildren(), out = [];
  const walk = p => { for (const c of kids.get(p) || []) { walk(c); out.push(c); } };
  walk(Number(pid));
  return out;
}
/**
 * End a process and every process it started.
 * Windows: taskkill /T /F. Linux: the process group when the child was started detached (its own group), plus every
 * descendant found in /proc, so a tree started without a group still ends; SIGTERM first, SIGKILL after `graceMs`.
 * Accepts a pid or a ChildProcess. Never throws.
 */
function killTree(target, opts) {
  const pid = Number(target && typeof target === 'object' ? target.pid : target);
  if (!pid || pid < 2) return false;
  const o = opts || {};
  if (isWin()) {
    try {
      const result = cp.spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], {
        stdio: 'ignore', windowsHide: true, timeout: o.timeout || 8000,
      });
      if (result.status === 0) return true;
    } catch (e) { /* A restricted Windows host may deny taskkill. */ }
    // An owned ChildProcess gives a fallback without signalling an unverified numeric PID.
    try { return typeof target?.kill === 'function' && target.kill(); } catch { return false; }
  }
  const all = [...descendants(pid), pid];
  const send = sig => {
    try { process.kill(-pid, sig); } catch (e) { }          // the whole group, when the child leads one
    for (const p of all) { try { process.kill(p, sig); } catch (e) { } }
  };
  const graceMs = o.graceMs == null ? 0 : Number(o.graceMs);
  if (graceMs > 0) {
    send('SIGTERM');
    const t = setTimeout(() => send('SIGKILL'), graceMs);
    if (t.unref) t.unref();
  } else send('SIGKILL');
  return true;
}
/** the same, waiting until it is done (callback style used by a few modules) */
function killTreeAsync(target, opts) {
  return new Promise(resolve => { killTree(target, opts); setTimeout(() => resolve(true), 50); });
}
/** end every process of one program by name: killByName('llama-server') */
function killByName(name) {
  const base = String(name || '').replace(/\.exe$/i, '');
  if (!base) return false;
  if (isWin()) {
    try { cp.spawnSync('taskkill', ['/IM', base + '.exe', '/F'], { stdio: 'ignore', windowsHide: true, timeout: 8000 }); return true; } catch (e) { return false; }
  }
  if (isMac()) {
    try { cp.spawnSync('pkill', ['-9', '-x', base], { stdio: 'ignore', timeout: 8000 }); return true; } catch (e) { return false; }
  }
  /* only this user's processes, matched on the program name the kernel keeps (first 15 characters) */
  const uid = typeof process.getuid === 'function' ? process.getuid() : -1;
  let ents = [];
  try { ents = fs.readdirSync('/proc'); } catch (e) { return false; }
  for (const d of ents) {
    if (!/^\d+$/.test(d) || Number(d) === process.pid) continue;
    try {
      const comm = fs.readFileSync('/proc/' + d + '/comm', 'utf8').trim();
      if (comm !== base.slice(0, 15)) continue;
      if (uid >= 0 && fs.statSync('/proc/' + d).uid !== uid) continue;
      process.kill(Number(d), 'SIGKILL');
    } catch (e) { }
  }
  return true;
}
/** is any process of this program running (this user)? */
function isRunning(name) {
  const base = String(name || '').replace(/\.exe$/i, '');
  if (isWin()) {
    try { return cp.execFileSync('tasklist', ['/FI', 'IMAGENAME eq ' + base + '.exe', '/NH'], { windowsHide: true, encoding: 'utf8', timeout: 5000 }).toLowerCase().includes(base.toLowerCase() + '.exe'); } catch (e) { return false; }
  }
  if (isMac()) {
    try { return cp.spawnSync('pgrep', ['-x', base], { stdio: 'ignore', timeout: 5000 }).status === 0; } catch (e) { return false; }
  }
  try {
    return fs.readdirSync('/proc').some(d => { if (!/^\d+$/.test(d)) return false; try { return fs.readFileSync('/proc/' + d + '/comm', 'utf8').trim() === base.slice(0, 15); } catch (e) { return false; } });
  } catch (e) { return false; }
}
/** spawn options for a long-running helper: hidden on Windows, its own process group on Linux so killTree ends it all */
function spawnOpts(extra) {
  const o = Object.assign({ windowsHide: true }, extra || {});
  if (!isWin() && o.detached === undefined) o.detached = true;
  return o;
}

/* ---- data, cache and config folders ---- */
/**
 * The per-user folders of an app: AppData on Windows, the XDG folders on Linux, Library on macOS.
 * dirs('Moundshroud') -> { data, config, cache, state, roaming }
 */
function dirs(appName) {
  const name = String(appName || 'Moundshroud');
  const h = home();
  if (isWin()) {
    const local = env('LOCALAPPDATA') || path.join(h, 'AppData', 'Local');
    const roaming = env('APPDATA') || path.join(h, 'AppData', 'Roaming');
    return { data: path.join(local, name), config: path.join(roaming, name), cache: path.join(local, name, 'Cache'), state: path.join(local, name), roaming: path.join(roaming, name), local: path.join(local, name) };
  }
  if (isMac()) {
    const lib = path.join(h, 'Library');
    return { data: path.join(lib, 'Application Support', name), config: path.join(lib, 'Preferences', name), cache: path.join(lib, 'Caches', name), state: path.join(lib, 'Application Support', name), roaming: path.join(lib, 'Application Support', name), local: path.join(lib, 'Application Support', name) };
  }
  const low = name.toLowerCase();
  const data = path.join(env('XDG_DATA_HOME') || path.join(h, '.local', 'share'), low);
  const config = path.join(env('XDG_CONFIG_HOME') || path.join(h, '.config'), low);
  const cache = path.join(env('XDG_CACHE_HOME') || path.join(h, '.cache'), low);
  const state = path.join(env('XDG_STATE_HOME') || path.join(h, '.local', 'state'), low);
  return { data, config, cache, state, roaming: config, local: data };
}
/** the base folders themselves (where other programs keep their own data): Windows Local/Roaming AppData, XDG on Linux */
function baseDirs() {
  const h = home();
  if (isWin()) {
    return { localAppData: env('LOCALAPPDATA') || path.join(h, 'AppData', 'Local'), roamingAppData: env('APPDATA') || path.join(h, 'AppData', 'Roaming'), programs: [env('ProgramFiles') || 'C:\\Program Files', env('ProgramFiles(x86)') || 'C:\\Program Files (x86)'] };
  }
  if (isMac()) {
    return { localAppData: path.join(h, 'Library', 'Application Support'), roamingAppData: path.join(h, 'Library', 'Preferences'), programs: ['/Applications', path.join(h, 'Applications'), '/opt/homebrew/bin', '/usr/local/bin', '/usr/bin'] };
  }
  return { localAppData: env('XDG_DATA_HOME') || path.join(h, '.local', 'share'), roamingAppData: env('XDG_CONFIG_HOME') || path.join(h, '.config'), programs: ['/usr/bin', '/usr/local/bin', '/opt', path.join(h, '.local', 'bin')] };
}
/** the user's Documents/Downloads/Pictures/Music/Videos/Desktop folders (Linux: user-dirs.dirs, then ~/Name) */
function userDir(kind) {
  const h = home();
  const want = String(kind || 'documents').toLowerCase();
  const NAMES = { documents: 'Documents', downloads: 'Downloads', pictures: 'Pictures', music: 'Music', videos: 'Videos', desktop: 'Desktop' };
  const fallback = path.join(h, NAMES[want] || 'Documents');
  if (isWin() || isMac()) return fallback;
  const XDG = { documents: 'XDG_DOCUMENTS_DIR', downloads: 'XDG_DOWNLOAD_DIR', pictures: 'XDG_PICTURES_DIR', music: 'XDG_MUSIC_DIR', videos: 'XDG_VIDEOS_DIR', desktop: 'XDG_DESKTOP_DIR' };
  try {
    const txt = fs.readFileSync(path.join(env('XDG_CONFIG_HOME') || path.join(h, '.config'), 'user-dirs.dirs'), 'utf8');
    const m = new RegExp('^' + XDG[want] + '="([^"]*)"', 'm').exec(txt);
    if (m) return m[1].replace(/^\$HOME/, h);
  } catch (e) { }
  return fallback;
}
/** folders a program must never write into (system and other apps' launch folders) */
function protectedDirs() {
  if (isWin()) {
    return [env('SystemRoot') || 'C:\\Windows', env('ProgramFiles'), env('ProgramFiles(x86)'), env('ProgramData'),
      env('APPDATA') && path.join(env('APPDATA'), 'Microsoft', 'Windows', 'Start Menu')].filter(Boolean);
  }
  if (isMac()) {
    return ['/System', '/Library', '/Applications', '/bin', '/sbin', '/usr', '/private/etc', '/private/var',
      path.join(home(), 'Library', 'LaunchAgents')];
  }
  return ['/bin', '/boot', '/dev', '/etc', '/lib', '/lib64', '/proc', '/sbin', '/sys', '/usr', '/var', '/opt', '/snap',
    path.join(home(), '.config', 'autostart'), path.join(home(), '.local', 'share', 'applications')];
}
/** the system folder (C:\Windows on Windows, / on Linux) */
const systemRoot = () => isWin() ? (env('SystemRoot') || 'C:\\Windows') : '/';

/* ---- opening files, folders and links with the person's own programs ---- */
/** the command that opens a file, folder or URL with its default program: [cmd, args] */
function openCommand(target) {
  const t = String(target);
  if (isWin()) return ['explorer.exe', [t]];
  if (isMac()) return ['open', [t]];
  return [which('xdg-open') || 'xdg-open', [t]];
}
/** the command that shows a file selected in its folder */
function revealCommand(target) {
  const t = String(target);
  if (isWin()) return ['explorer.exe', ['/select,', t]];
  if (isMac()) return ['open', ['-R', t]];
  /* the freedesktop file-manager interface selects the file in Nautilus, Dolphin, Nemo and Thunar; xdg-open opens its folder otherwise */
  if (which('dbus-send')) return ['dbus-send', ['--session', '--dest=org.freedesktop.FileManager1', '--type=method_call', '/org/freedesktop/FileManager1', 'org.freedesktop.FileManager1.ShowItems', 'array:string:file://' + encodeURI(t), 'string:']];
  return [which('xdg-open') || 'xdg-open', [path.dirname(t)]];
}
function runDetached(cmd, args) {
  try { const c = cp.spawn(cmd, args, { detached: true, stdio: 'ignore', windowsHide: true }); c.on('error', () => { }); c.unref(); return true; } catch (e) { return false; }
}
const open = target => { const [c, a] = openCommand(target); return runDetached(c, a); };
const reveal = target => { const [c, a] = revealCommand(target); return runDetached(c, a); };

/* ---- the credential store: Windows DPAPI, libsecret (secret-tool) on Linux ---- */
/*
 * protect(text) gives back an opaque string that is safe to store in a JSON file; unprotect(blob) gives the text back.
 * Windows: DPAPI for the current Windows user (the blob is the encrypted bytes).
 * Linux: the secret goes into the login keyring through libsecret's secret-tool (GNOME Keyring, KWallet's Secret
 * Service), and the blob is only a key that finds it again ("ss1:<id>"). With no keyring running (a server, a bare
 * window manager) it falls back to AES-256-GCM with a key file readable only by this user ("fk1:..."), the same idea
 * as Chromium's basic password store, and says so in secretBackend().
 */
function runInput(cmd, args, input, timeout) {
  return new Promise((resolve, reject) => {
    let p;
    try { p = cp.spawn(cmd, args, { windowsHide: true }); } catch (e) { return reject(e); }
    let out = '', err = '';
    const t = setTimeout(() => { try { p.kill('SIGKILL'); } catch (e) { } reject(new Error(cmd + ' did not answer')); }, timeout || 15000);
    p.stdout.on('data', d => out += d); p.stderr.on('data', d => err += d);
    p.on('error', e => { clearTimeout(t); reject(e); });
    p.on('close', c => { clearTimeout(t); c === 0 ? resolve(out) : reject(new Error((err || out || (cmd + ' failed')).trim())); });
    p.stdin.end(input == null ? '' : input);
  });
}
function psSecret(script, input) {
  return runInput('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', '[Console]::OutputEncoding=[Text.Encoding]::UTF8; Add-Type -AssemblyName System.Security; ' + script], input)
    .then(o => { if (!o.trim()) throw new Error('empty'); return o.trim(); })
    .catch(() => { throw new Error('Windows could not protect or unlock the secret.'); });
}
const DPAPI = '[Security.Cryptography.DataProtectionScope]::CurrentUser';
function keyFile() { return path.join(dirs('Moundshroud').config, 'secret.key'); }
function fileKey() {
  const f = keyFile();
  try { const k = fs.readFileSync(f); if (k.length === 32) return k; } catch (e) { }
  const k = crypto.randomBytes(32);
  fs.mkdirSync(path.dirname(f), { recursive: true, mode: 0o700 });
  fs.writeFileSync(f, k, { mode: 0o600 });
  return k;
}
function fileProtect(text) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', fileKey(), iv);
  const enc = Buffer.concat([c.update(String(text), 'utf8'), c.final()]);
  return 'fk1:' + Buffer.concat([iv, c.getAuthTag(), enc]).toString('base64');
}
function fileUnprotect(blob) {
  const b = Buffer.from(String(blob).slice(4), 'base64');
  const d = crypto.createDecipheriv('aes-256-gcm', fileKey(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
}
/** which store protects secrets here: 'dpapi', 'keychain', 'libsecret' or 'file' */
function secretBackend() {
  if (isWin()) return 'dpapi';
  if (env('MOUNDSHROUD_SECRET_BACKEND') === 'file') return 'file';
  if (isMac()) return which('security') ? 'keychain' : 'file';
  return which('secret-tool') && (env('DBUS_SESSION_BUS_ADDRESS') || env('XDG_RUNTIME_DIR')) ? 'libsecret' : 'file';
}
async function protect(text) {
  if (isWin()) return psSecret('$b=[Convert]::FromBase64String([Console]::In.ReadToEnd().Trim()); [Convert]::ToBase64String([Security.Cryptography.ProtectedData]::Protect($b,$null,' + DPAPI + '))', Buffer.from(String(text), 'utf8').toString('base64'));
  if (secretBackend() === 'keychain') {
    const id = crypto.randomBytes(12).toString('hex');
    try {
      await runInput(which('security'), ['add-generic-password', '-U', '-s', 'moundshroud', '-a', id, '-w', String(text)], '');
      return 'kc1:' + id;
    } catch (e) { /* locked keychain: fall through to key file */ }
  }
  if (secretBackend() === 'libsecret') {
    const id = crypto.randomBytes(12).toString('hex');
    try {
      await runInput(which('secret-tool'), ['store', '--label=Moundshroud secret', 'application', 'moundshroud', 'secret-id', id], String(text));
      return 'ss1:' + id;
    } catch (e) { /* no unlocked keyring: fall through to the key file */ }
  }
  return fileProtect(text);
}
async function unprotect(blob) {
  const b = String(blob || '');
  if (b.startsWith('fk1:')) { try { return fileUnprotect(b); } catch (e) { throw new Error('The secret could not be unlocked.'); } }
  if (b.startsWith('kc1:')) {
    const sec = which('security');
    if (!sec) throw new Error('macOS Keychain tool (security) is not available.');
    const out = await runInput(sec, ['find-generic-password', '-s', 'moundshroud', '-a', b.slice(4), '-w'], '').catch(() => '');
    if (!out) throw new Error('macOS Keychain did not return the secret. Unlock your login keychain and try again.');
    return out.replace(/\r?\n$/, '');
  }
  if (b.startsWith('ss1:')) {
    const tool = which('secret-tool');
    if (!tool) throw new Error('The keyring tool (secret-tool from libsecret) is not installed.');
    const out = await runInput(tool, ['lookup', 'application', 'moundshroud', 'secret-id', b.slice(4)], '').catch(() => '');
    if (!out) throw new Error('The keyring did not give the secret back. Unlock the login keyring and try again.');
    return out.replace(/\n$/, '');
  }
  if (!isWin()) throw new Error('This secret was saved on Windows and cannot be unlocked on this computer. Type it again.');
  const o = await psSecret('$b=[Security.Cryptography.ProtectedData]::Unprotect([Convert]::FromBase64String([Console]::In.ReadToEnd().Trim()),$null,' + DPAPI + '); [Convert]::ToBase64String($b)', b);
  return Buffer.from(o, 'base64').toString('utf8');
}
/** remove a stored secret from the keyring (a no-op for DPAPI and key-file blobs, which live in the app's own files) */
async function forget(blob) {
  const b = String(blob || '');
  if (b.startsWith('kc1:')) {
    const sec = which('security');
    if (!sec) return false;
    try { await runInput(sec, ['delete-generic-password', '-s', 'moundshroud', '-a', b.slice(4)], ''); return true; } catch (e) { return false; }
  }
  if (!b.startsWith('ss1:')) return true;
  const tool = which('secret-tool');
  if (!tool) return false;
  try { await runInput(tool, ['clear', 'application', 'moundshroud', 'secret-id', b.slice(4)], ''); return true; } catch (e) { return false; }
}

/* ---- starting at login ---- */
/** the freedesktop autostart entry (Linux): ~/.config/autostart/moundshroud.desktop */
function autostartFile() { return path.join(env('XDG_CONFIG_HOME') || path.join(home(), '.config'), 'autostart', 'moundshroud.desktop'); }
function desktopEntry(execPath, args, opts) {
  const o = opts || {};
  const q = s => /[\s"'\\$`]/.test(s) ? '"' + String(s).replace(/(["\\$`])/g, '\\$1') + '"' : String(s);
  return ['[Desktop Entry]', 'Type=Application', 'Name=' + (o.name || 'Moundshroud'), 'Comment=' + (o.comment || 'Private offline AI assistant'),
    'Exec=' + [execPath, ...(args || [])].map(q).join(' '), o.icon ? 'Icon=' + o.icon : '', 'Terminal=false', 'Categories=' + (o.categories || 'Utility;Education;'),
    'X-GNOME-Autostart-enabled=true', 'StartupWMClass=Moundshroud', ''].filter(l => l !== '').join('\n') + '\n';
}
/** is autostart on? (Linux reads the autostart file; Windows asks Electron, so this returns null there) */
function autostartEnabled() {
  if (isWin() || isMac()) return null;
  try { const t = fs.readFileSync(autostartFile(), 'utf8'); return !/^Hidden=true/m.test(t) && !/X-GNOME-Autostart-enabled=false/.test(t); } catch (e) { return false; }
}
/** turn autostart on or off (Linux). An AppImage is started through its own file ($APPIMAGE), which survives updates in place */
function setAutostart(on, execPath, args, opts) {
  if (isWin() || isMac()) return false;
  const f = autostartFile();
  try {
    if (!on) { fs.rmSync(f, { force: true }); return true; }
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, desktopEntry(env('APPIMAGE') || execPath, args, opts));
    return true;
  } catch (e) { return false; }
}

/* ---- running a small script in the system shell ---- */
/** [cmd, args] that run a one-line script: PowerShell on Windows, sh on Linux */
function shellCommand(script) {
  if (isWin()) return ['powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script]];
  return ['/bin/sh', ['-c', script]];
}
/** the person's interactive shell for a terminal: PowerShell on Windows, $SHELL (or bash) on Linux */
function userShell() {
  if (isWin()) return 'powershell.exe';
  if (isMac()) return env('SHELL') || which('zsh') || '/bin/zsh';
  return env('SHELL') || which('bash') || '/bin/sh';
}

/* ---- desktop session facts (Linux) ---- */
/** 'gnome', 'kde', 'xfce', 'cinnamon', 'mate', 'lxqt', other lower-case name, or '' */
function desktopName() {
  if (isWin()) return 'windows';
  const d = (env('XDG_CURRENT_DESKTOP') || env('DESKTOP_SESSION') || '').toLowerCase();
  if (/gnome|unity|ubuntu|pop/.test(d)) return 'gnome';
  if (/kde|plasma/.test(d)) return 'kde';
  for (const n of ['xfce', 'cinnamon', 'mate', 'lxqt', 'lxde', 'budgie', 'deepin', 'sway', 'hyprland']) if (d.includes(n)) return n;
  return d.split(':')[0] || '';
}
/** true in a Wayland session */
const isWayland = () => !isWin() && !isMac() && (env('XDG_SESSION_TYPE') === 'wayland' || !!env('WAYLAND_DISPLAY'));
/** the distribution family from /etc/os-release: { id, like, name, pkg } where pkg is 'apt', 'dnf', 'pacman', 'zypper' or '' */
function distro() {
  if (isWin()) return { id: 'windows', like: '', name: 'Windows', pkg: 'winget' };
  if (isMac()) return { id: 'macos', like: 'darwin', name: 'macOS', pkg: 'brew' };
  let txt = '';
  try { txt = fs.readFileSync('/etc/os-release', 'utf8'); } catch (e) { }
  const get = k => { const m = new RegExp('^' + k + '="?([^"\\n]*)"?', 'm').exec(txt); return m ? m[1] : ''; };
  const id = get('ID').toLowerCase(), like = get('ID_LIKE').toLowerCase(), all = id + ' ' + like;
  const pkg = /debian|ubuntu/.test(all) ? 'apt' : /fedora|rhel|centos/.test(all) ? 'dnf' : /arch/.test(all) ? 'pacman' : /suse/.test(all) ? 'zypper' : '';
  return { id, like, name: get('PRETTY_NAME') || id || 'Linux', pkg };
}
/** the install command for system packages on this distribution: installHint({apt:'tesseract-ocr', dnf:'tesseract'}) */
function installHint(pkgs) {
  const d = distro(), p = pkgs || {};
  const name = p[d.pkg] || p.apt || p.default || '';
  if (!name) return '';
  if (d.pkg === 'apt') return 'sudo apt install ' + name;
  if (d.pkg === 'dnf') return 'sudo dnf install ' + name;
  if (d.pkg === 'pacman') return 'sudo pacman -S ' + name;
  if (d.pkg === 'zypper') return 'sudo zypper install ' + name;
  if (d.pkg === 'brew') return 'brew install ' + (p.brew || p.default || name);
  if (d.pkg === 'winget') return 'winget install ' + name;
  return 'install ' + name + ' with your package manager';
}

/* ---- archive extraction and creation (Expand-Archive / Compress-Archive on Windows, tar/unzip/python3 on Linux) ---- */
/** extract a .zip, .tar.gz, .tgz, .tar.xz, or .tar.bz2 archive into destDir */
function extractArchive(archivePath, destDir, opts) {
  const src = String(archivePath), dst = String(destDir), timeout = (opts && opts.timeout) || 300000;
  fs.mkdirSync(dst, { recursive: true });
  const low = src.toLowerCase();
  if (/\.tar\.(gz|xz|bz2|zst)$|\.tgz$|\.txz$|\.tar$/.test(low)) {
    const tar = which('tar') || 'tar';
    return runInput(tar, ['-xf', src, '-C', dst], '', timeout);
  }
  if (isWin()) {
    const ps = 'Expand-Archive -LiteralPath ' + JSON.stringify(src) + ' -DestinationPath ' + JSON.stringify(dst) + ' -Force';
    return runInput('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], '', timeout);
  }
  const unzip = which('unzip');
  if (unzip) return runInput(unzip, ['-oq', src, '-d', dst], '', timeout);
  const py = firstOf(['python3', 'python']);
  if (py) return runInput(py, ['-c', 'import sys,zipfile; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])', src, dst], '', timeout);
  const tar = which('tar');
  if (tar) return runInput(tar, ['-xf', src, '-C', dst], '', timeout);
  return Promise.reject(new Error('No archive extractor found. Install unzip or python3.'));
}
/** synchronous archive extraction */
function extractArchiveSync(archivePath, destDir, opts) {
  const src = String(archivePath), dst = String(destDir), timeout = (opts && opts.timeout) || 300000;
  fs.mkdirSync(dst, { recursive: true });
  const low = src.toLowerCase();
  let r;
  if (/\.tar\.(gz|xz|bz2|zst)$|\.tgz$|\.txz$|\.tar$/.test(low)) {
    r = cp.spawnSync(which('tar') || 'tar', ['-xf', src, '-C', dst], { windowsHide: true, timeout });
  } else if (isWin()) {
    const ps = 'Expand-Archive -LiteralPath ' + JSON.stringify(src) + ' -DestinationPath ' + JSON.stringify(dst) + ' -Force';
    r = cp.spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { windowsHide: true, timeout });
  } else {
    const unzip = which('unzip');
    const py = firstOf(['python3', 'python']);
    if (unzip) r = cp.spawnSync(unzip, ['-oq', src, '-d', dst], { windowsHide: true, timeout });
    else if (py) r = cp.spawnSync(py, ['-c', 'import sys,zipfile; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])', src, dst], { windowsHide: true, timeout });
    else r = cp.spawnSync(which('tar') || 'tar', ['-xf', src, '-C', dst], { windowsHide: true, timeout });
  }
  if (!r || r.status !== 0) throw new Error((r && r.stderr && String(r.stderr).trim()) || 'Archive extraction failed');
  return true;
}
/** filesystem roots for browsing (Windows drive letters; Linux home + mounted volumes) */
function fsRoots() {
  if (isWin()) {
    const out = [];
    for (let c = 65; c <= 90; c++) {
      const root = String.fromCharCode(c) + ':\\';
      try { if (fs.existsSync(root)) out.push(root); } catch (e) { }
    }
    return out;
  }
  const h = home();
  const out = [h, '/'];
  const user = path.basename(h);
  const mounts = isMac() ? ['/Volumes'] : ['/media/' + user, '/run/media/' + user, '/mnt'];
  for (const m of mounts) {
    try {
      if (!fs.existsSync(m)) continue;
      for (const e of fs.readdirSync(m)) {
        const full = path.join(m, e);
        try { if (fs.statSync(full).isDirectory()) out.push(full); } catch (e2) { }
      }
    } catch (e) { }
  }
  return [...new Set(out)];
}

/* ---- words for the interface ---- */
/** the names the UI should show: the file manager, the terminal, the shell, the key that matches Windows' Win key */
function labels() {
  if (isWin()) return { os: 'Windows', fileManager: 'File Explorer', shell: 'PowerShell', terminal: 'Windows Terminal', startAtLogin: 'Start with Windows', settings: 'Windows Settings', trash: 'Recycle Bin', dataDir: '%LOCALAPPDATA%\\Moundshroud', exeSuffix: '.exe' };
  if (isMac()) return { os: 'macOS', fileManager: 'Finder', shell: 'Zsh', terminal: 'Terminal', startAtLogin: 'Start at login', settings: 'System Settings', trash: 'Trash', dataDir: '~/Library/Application Support/Moundshroud', exeSuffix: '' };
  return { os: 'Linux', fileManager: 'Files', shell: 'Bash', terminal: 'Terminal', startAtLogin: 'Start at login', settings: 'System Settings', trash: 'Trash', dataDir: '~/.local/share/moundshroud', exeSuffix: '' };
}

module.exports = {
  isWin, isLinux, isMac, osName, arch, home,
  exe, libExt, venvBin, venvPython, pathSep,
  which, firstOf, isExecFile,
  killTree, killTreeAsync, killByName, isRunning, descendants, spawnOpts,
  dirs, baseDirs, userDir, protectedDirs, systemRoot,
  openCommand, revealCommand, open, reveal,
  protect, unprotect, forget, secretBackend,
  autostartFile, desktopEntry, autostartEnabled, setAutostart,
  shellCommand, userShell, desktopName, isWayland, distro, installHint, labels,
  extractArchive, extractArchiveSync, fsRoots
};
