// Cyber > Reverse engineering lab > "Decompile with Ghidra". Ghidra (github.com/NationalSecurityAgency/ghidra,
// Apache-2.0) is the NSA's reverse-engineering suite. Moundshroud never opens Ghidra's own window: it runs Ghidra's
// headless analyzer (support\analyzeHeadless) on the file you picked, with py\ghidra\MoundshroudDecompile.java as a
// post-script that writes every function's decompiled C to JSON, and the lab shows that JSON in its own panel.
//
// Everything lives in engines\ghidra: a private Java (Eclipse Temurin, from api.adoptium.net, the version
// Ghidra's application.properties asks for: 21 for Ghidra 11, 25 for Ghidra 12) in jdk\, Ghidra in
// ghidra\, and a scratch folder per run in work\ that is deleted afterwards. The picked file is only read: Ghidra
// parses and disassembles its bytes and never executes it.
const fs = require('fs'), path = require('path'), cp = require('child_process');
const platform = require('./platform');
const toolbox = require('./toolbox');

const APP = path.join(__dirname, '..');
const ROOT = path.join(APP, 'engines', 'ghidra');
const JDK_DIR = path.join(ROOT, 'jdk'), GH_DIR = path.join(ROOT, 'ghidra'), WORK = path.join(ROOT, 'work'), DL = path.join(ROOT, 'downloads');
const SCRIPTS = path.join(APP, 'py', 'ghidra');
const MAX_BYTES = 64 * 1024 * 1024;      /* bigger files take Ghidra many minutes to analyse */
const ANALYSIS_TIMEOUT = 900;           /* seconds Ghidra may spend analysing one file */

const isDir = p => { try { return fs.statSync(p).isDirectory(); } catch (e) { return false; } };
const isFile = p => { try { return fs.statSync(p).isFile(); } catch (e) { return false; } };
/* the one sub-folder an archive unpacked into (jdk-21.0.x+y, ghidra_11.x_PUBLIC) */
const only = (dir, re) => { try { return fs.readdirSync(dir).filter(n => re.test(n) && isDir(path.join(dir, n))).sort().pop() || ''; } catch (e) { return ''; } };

function ghidraHome() {
  const sub = only(GH_DIR, /^ghidra_/i); if (!sub) return '';
  const home = path.join(GH_DIR, sub);
  return isFile(path.join(home, 'support', platform.isWin() ? 'analyzeHeadless.bat' : 'analyzeHeadless')) ? home : '';
}
/* the Java version this Ghidra asks for: Ghidra 11 needs 21, Ghidra 12 needs 25 (Ghidra/application.properties) */
function requiredJava(home) {
  try {
    const m = /^application\.java\.min=(\d+)/m.exec(fs.readFileSync(path.join(home || ghidraHome(), 'Ghidra', 'application.properties'), 'utf8'));
    if (m) return +m[1];
  } catch (e) { }
  return 21;
}
/* major version of an unpacked JDK, from its "release" file: JAVA_VERSION="25.0.1" */
function javaMajor(home) {
  try { const m = /^JAVA_VERSION="(\d+)/m.exec(fs.readFileSync(path.join(home, 'release'), 'utf8')); return m ? +m[1] : 0; } catch (e) { return 0; }
}
/* the private JDK, only when it is new enough for the installed Ghidra */
function javaHome() {
  const sub = only(JDK_DIR, /^jdk/i); if (!sub) return '';
  const home = path.join(JDK_DIR, sub);
  if (!isFile(path.join(home, 'bin', platform.isWin() ? 'java.exe' : 'java'))) return '';
  return javaMajor(home) >= requiredJava() ? home : '';
}

/* Ghidra's launcher ignores JAVA_HOME when it looks for a JDK and, finding none in the usual places, stops at an
   "Enter path to JDK home directory" prompt. Its own JAVA_HOME_OVERRIDE setting points it at the private Java instead.
   Java .properties files treat "\" as an escape, so the path is written with forward slashes. */
function pinJava() {
  const jh = javaHome(), gh = ghidraHome(); if (!jh || !gh) return false;
  const f = path.join(gh, 'support', 'launch.properties');
  let text = ''; try { text = fs.readFileSync(f, 'utf8'); } catch (e) { return false; }
  const want = 'JAVA_HOME_OVERRIDE=' + jh.replace(/\\/g, '/');
  if (text.split(/\r?\n/).includes(want)) return true;
  text = /^JAVA_HOME_OVERRIDE=.*$/m.test(text) ? text.replace(/^JAVA_HOME_OVERRIDE=.*$/m, want) : want + '\r\n' + text;
  fs.writeFileSync(f, text);
  return true;
}

/* ---------- install: Ghidra, then the Java it asks for, each downloaded once, with progress ---------- */
let setup = null;
function status() {
  const jh = javaHome(), gh = ghidraHome();
  return {
    installed: !!(jh && gh), java: jh ? javaMajor(jh) : 0, javaNeeded: gh ? requiredJava(gh) : 0, ghidra: gh ? path.basename(gh) : '',
    setup: setup ? { state: setup.state, step: setup.step, pct: setup.pct || 0, error: setup.error || '' } : null,
    busy: !!(job && job.state === 'running'), maxBytes: MAX_BYTES,
  };
}
function jdkUrl(major) {
  const os = platform.isWin() ? 'windows' : process.platform === 'darwin' ? 'mac' : 'linux';
  const arch = process.arch === 'arm64' ? 'aarch64' : 'x64';
  return 'https://api.adoptium.net/v3/binary/latest/' + (major || 21) + '/ga/' + os + '/' + arch + '/jdk/hotspot/normal/eclipse';
}
/* Windows 10 and 11 ship bsdtar, which unpacks a big zip far faster than Expand-Archive */
function unpack(archive, dest) {
  fs.mkdirSync(dest, { recursive: true });
  const tar = platform.isWin() ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe') : '';
  if (!(tar && isFile(tar))) return platform.extractArchive(archive, dest, { timeout: 900000 });
  return new Promise((resolve, reject) => {
    let err = '';
    const p = cp.spawn(tar, ['-xf', archive, '-C', dest], { windowsHide: true });
    const t = setTimeout(() => { platform.killTree(p); reject(new Error('unpacking took over 15 minutes')); }, 900000);
    p.stderr.on('data', d => { err = (err + d).slice(-2000); });
    p.on('error', e => { clearTimeout(t); reject(e); });
    p.on('close', c => { clearTimeout(t); c === 0 ? resolve() : reject(new Error('tar could not unpack ' + path.basename(archive) + ': ' + err.trim())); });
  });
}
function install() {
  if (setup && setup.state === 'running') return status();
  const s = setup = { state: 'running', step: 'starting', pct: 0, error: '' };
  (async () => {
    fs.mkdirSync(DL, { recursive: true });
    if (!ghidraHome()) {
      s.step = 'Looking up the newest Ghidra release'; s.pct = 0;
      const rel = await toolbox.latest('NationalSecurityAgency/ghidra');
      const a = (rel.assets || []).find(x => /^ghidra_.*_PUBLIC.*\.zip$/i.test(x.name));
      if (!a) throw new Error('the newest Ghidra release has no PUBLIC zip');
      s.step = 'Downloading ' + a.name + ' (about 400 MB)';
      const zip = path.join(DL, 'ghidra.zip');
      await toolbox.download(a.browser_download_url, zip, s);
      s.step = 'Unpacking Ghidra (a few minutes: it is 30,000 files)'; s.pct = 100;
      fs.rmSync(GH_DIR, { recursive: true, force: true });
      await unpack(zip, GH_DIR);
      fs.rmSync(zip, { force: true });
      if (!ghidraHome()) throw new Error('Ghidra unpacked, but support\\analyzeHeadless was not found inside it');
    }
    if (!javaHome()) {
      const v = requiredJava();
      s.step = 'Downloading Java ' + v + ' (Eclipse Temurin, about 200 MB)'; s.pct = 0;
      const zip = path.join(DL, 'jdk' + v + (platform.isWin() ? '.zip' : '.tar.gz'));
      await toolbox.download(jdkUrl(v), zip, s);
      s.step = 'Unpacking Java ' + v; s.pct = 100;
      fs.rmSync(JDK_DIR, { recursive: true, force: true });
      await unpack(zip, JDK_DIR);
      fs.rmSync(zip, { force: true });
      if (!javaHome()) throw new Error('Java ' + v + ' unpacked, but a working Java ' + v + ' was not found inside it');
    }
    if (!pinJava()) throw new Error('could not point Ghidra at the private Java (support\\launch.properties)');
  })().then(() => { s.state = 'done'; s.step = 'Ready'; s.pct = 100; },
    e => { s.state = 'error'; s.error = String((e && e.message) || e); });
  return status();
}

/* ---------- one decompile job at a time ---------- */
let job = null, seq = 0;
const safeName = n => (String(n || 'program').split(/[\\/]/).pop().replace(/[^\w.\-]/g, '_').replace(/^\.+/, '').slice(0, 80) || 'program');

/* Windows runs .bat files through cmd.exe: quote every argument and hand cmd the whole line verbatim */
function headless(home, args, opts) {
  if (platform.isWin()) {
    const bat = path.join(home, 'support', 'analyzeHeadless.bat');
    const line = [bat].concat(args).map(a => '"' + String(a).replace(/"/g, '') + '"').join(' ');
    return cp.spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', '"' + line + '"'], Object.assign({ windowsVerbatimArguments: true }, opts));
  }
  return cp.spawn(path.join(home, 'support', 'analyzeHeadless'), args, opts);
}

/* the parts of Ghidra's log worth showing while it works */
function phaseOf(line) {
  if (/MOUNDSHROUD_PROGRESS (\d+)/.test(line)) return null;
  if (/IMPORTING:/.test(line)) return 'Loading the file';
  if (/ANALYZING all memory and code/.test(line)) return 'Analysing: finding functions, data and references';
  if (/Decompiler Switch Analysis|Decompiler Parameter ID/.test(line)) return 'Analysing: recovering parameters and switch tables';
  if (/REPORT: Analysis succeeded/.test(line)) return 'Analysis done, decompiling functions';
  if (/SCRIPT:.*MoundshroudDecompile/.test(line)) return 'Decompiling functions';
  return undefined;
}

function start(buf, name, opts) {
  opts = opts || {};
  const st = status();
  if (!st.installed) return { error: 'Ghidra is not installed yet. Use “Install Ghidra” first.' };
  if (job && job.state === 'running') return { error: 'A decompile is already running. Wait for it or cancel it.' };
  if (!buf || !buf.length) return { error: 'The file is empty.' };
  if (buf.length > MAX_BYTES) return { error: 'That file is over ' + (MAX_BYTES / 1048576) + ' MB, which would take Ghidra too long.' };
  if (!pinJava()) return { error: 'Ghidra could not be pointed at its Java. Use Install Ghidra again.' };
  const max = Math.max(1, Math.min(5000, Math.round(+opts.max) || 400));
  const id = ++seq, dir = path.join(WORK, 'run-' + Date.now() + '-' + id);
  const file = safeName(name), input = path.join(dir, file), out = path.join(dir, 'functions.json');
  fs.mkdirSync(path.join(dir, 'project'), { recursive: true });
  fs.writeFileSync(input, buf);
  const j = job = { id, state: 'running', file, bytes: buf.length, started: Date.now(), phase: 'Starting Ghidra', done: 0, max, log: [], result: null, error: null, proc: null, dir };
  const args = [path.join(dir, 'project'), 'mound', '-import', input, '-scriptPath', SCRIPTS,
    '-postScript', 'MoundshroudDecompile.java', out, String(max), '30',
    '-deleteProject', '-analysisTimeoutPerFile', String(ANALYSIS_TIMEOUT)];
  /* Ghidra keeps its settings, logs and script cache under APPDATA / LOCALAPPDATA (XDG folders on Linux). Pointing those
     at engines\ghidra\userdata keeps Ghidra self-contained, and avoids Windows app-package redirection of AppData,
     which makes Ghidra's script loader (Felix) reject its own cache folder when Moundshroud runs inside a packaged app. */
  const USER = path.join(ROOT, 'userdata');
  const env = Object.assign({}, process.env, {
    JAVA_HOME: javaHome(),
    APPDATA: path.join(USER, 'roaming'), LOCALAPPDATA: path.join(USER, 'local'),
    XDG_CONFIG_HOME: path.join(USER, 'config'), XDG_CACHE_HOME: path.join(USER, 'cache'),
  });
  for (const k of ['APPDATA', 'LOCALAPPDATA', 'XDG_CONFIG_HOME', 'XDG_CACHE_HOME']) fs.mkdirSync(env[k], { recursive: true });
  env.PATH = path.join(env.JAVA_HOME, 'bin') + path.delimiter + (env.PATH || env.Path || '');
  /* no stdin: if Ghidra ever asks a question, it gets end-of-input and stops instead of waiting forever */
  const p = j.proc = headless(ghidraHome(), args, platform.spawnOpts({ cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] }));
  let tail = '';
  const onData = x => {
    tail = (tail + x).slice(-20000);
    String(x).split(/\r?\n/).forEach(line => {
      const m = /MOUNDSHROUD_PROGRESS (\d+)/.exec(line); if (m) { j.done = +m[1]; j.phase = 'Decompiling functions'; return; }
      const ph = phaseOf(line); if (ph) j.phase = ph;
      const t = line.trim(); if (t) { j.log.push(t.slice(0, 300)); if (j.log.length > 40) j.log.shift(); }
    });
  };
  p.stdout.on('data', onData); p.stderr.on('data', onData);
  p.on('error', e => { if (j.state === 'running') { j.state = 'error'; j.error = e.message; } });
  p.on('close', code => {
    j.proc = null;
    if (j.state === 'running') {
      let r = null; try { r = JSON.parse(fs.readFileSync(out, 'utf8')); } catch (e) { }
      if (r && Array.isArray(r.functions)) { j.state = 'done'; j.result = r; j.phase = 'Done'; }
      else {
        j.state = 'error';
        const why = (tail.match(/(ERROR .*|Exception.*|No load spec found.*|Import failed.*)/g) || []).slice(-2).join(' ');
        j.error = why ? 'Ghidra could not finish: ' + why.slice(0, 400) : 'Ghidra stopped (code ' + code + ') without writing results.';
      }
    }
    fs.rm(dir, { recursive: true, force: true }, () => { });
  });
  return { id, file, max };
}
function view() {
  if (!job) return { state: 'idle' };
  const { proc, dir, ...v } = job; return Object.assign(v, { elapsed: Date.now() - job.started });
}
function cancel() {
  if (job && job.state === 'running') { job.state = 'cancelled'; job.phase = 'Cancelled'; if (job.proc) platform.killTree(job.proc); }
  return view();
}
function stopAll() { cancel(); }

module.exports = { status, install, start, view, cancel, stopAll, safeName, phaseOf, jdkUrl, pinJava, requiredJava, ROOT, MAX_BYTES };
