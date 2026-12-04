// Coding › Playground runner for POST /api/code-playground/run. Native code only runs in a real isolation boundary:
// Windows Sandbox (lib/code-sandbox-windows.js) for Windows-native scripts, or the Playground's Docker image for
// Linux toolchains. When neither backend is ready the run is refused; lib/code-playground-local.js is deliberately
// not imported here, because it runs programs as the signed-in Windows user.
'use strict';

const { spawn, execFile, execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { StringDecoder } = require('node:string_decoder');
const platform = require('./platform');
const sandbox = require('./code-sandbox-windows');

const IMAGE = 'moundshroud-code-playground:2';
/* the languages the optional Docker image (lib/code-playground/run.sh) can run */
const LANGS = new Set(['bash', 'powershell', 'c', 'cpp', 'holyc', 'java', 'csharp', 'go',
  'rust', 'typescript', 'kotlin', 'swift', 'php', 'ruby', 'lua', 'asm']);
const SANDBOX = new Set(sandbox.LANGS);
const NATIVE = new Set([...LANGS, ...SANDBOX]);
const TIME_LIMIT = 30_000;
const OUTPUT_LIMIT = 64 * 1024;
const environment = { ...process.env };
delete environment.DOCKER_CONTEXT;
let busy = false;
let dockerCache = null, dockerAt = 0;
let buildJob = null;

function validate(input) {
  return !!input && NATIVE.has(input.lang) && typeof input.code === 'string' &&
    Buffer.byteLength(input.code) <= 200_000 && !!input.code.trim() &&
    (input.backend === undefined || (input.backend === 'docker' && LANGS.has(input.lang))) &&
    (input.input === undefined || (typeof input.input === 'string' && Buffer.byteLength(input.input) <= 100_000));
}

function dockerPath() {
  return platform.which('docker') || null;
}

const quoteCmd = value => '"' + String(value).replace(/"/g, '""') + '"';
function dockerInvocation(args) {
  const exe = dockerPath();
  if (!exe) return null;
  if (/\.(cmd|bat)$/i.test(exe)) {
    const line = [exe, ...args].map(quoteCmd).join(' ');
    return {
      file: process.env.ComSpec || 'cmd.exe',
      args: ['/d', '/s', '/c', '"' + line + '"'],
      windowsVerbatimArguments: true,
    };
  }
  return { file: exe, args, windowsVerbatimArguments: false };
}

function dockerCall(args, timeout) {
  const inv = dockerInvocation(args);
  if (!inv) throw new Error('Docker is not installed.');
  return execFileSync(inv.file, inv.args, {
    env: environment, windowsHide: true, timeout, stdio: ['ignore', 'pipe', 'ignore'], encoding: 'utf8',
    windowsVerbatimArguments: inv.windowsVerbatimArguments,
  });
}

/* Installed, engine running, and the Playground image built. Kept for 30 seconds so opening the page is quick. */
function dockerStatus(refresh = false) {
  const now = Date.now();
  if (dockerCache && (buildJob?.running || (!refresh && now - dockerAt < 30_000))) return dockerCache;
  const out = {
    installed: !!dockerPath(), running: false, local: false, linux: false, image: false, ready: false,
    languages: [...LANGS], reason: '',
  };
  if (out.installed) {
    try {
      const host = environment.DOCKER_HOST || dockerCall(['context', 'inspect', '--format', '{{.Endpoints.docker.Host}}'], 5000).trim();
      out.local = /^(unix:\/\/\/|npipe:\/\/\/\/\.\/pipe\/)/i.test(host);
      if (out.local) {
        const serverOs = dockerCall(['version', '--format', '{{.Server.Os}}'], 5000).trim();
        out.running = !!serverOs;
        out.linux = serverOs === 'linux';
      } else {
        out.reason = 'Select a local Docker engine to run Playground code on this PC.';
      }
    } catch (e) { }
    if (out.linux) {
      try { dockerCall(['image', 'inspect', IMAGE], 3000); out.image = true; } catch (e) { }
    }
  }
  out.ready = out.linux && out.image;
  out.reason = out.reason || (out.ready ? '' : !out.installed ? 'Docker is not installed.'
    : !out.running ? 'Docker is installed, but its engine is not running.'
    : !out.linux ? 'Switch Docker to Linux containers.'
      : 'Docker is running, but the Playground image is not built.');
  dockerCache = out; dockerAt = now;
  return out;
}

function setupDocker() {
  if (buildJob?.running) return { ok: true, job: buildJob };
  const docker = dockerStatus(true);
  if (docker.ready) return { ok: true, ready: true };
  if (!docker.linux) return { ok: false, error: docker.reason };
  const inv = dockerInvocation(['build', '--progress=plain', '--platform=linux/amd64', '-t', IMAGE, '.']);
  if (!inv) return { ok: false, error: 'Docker could not be found.' };
  const job = buildJob = { running: true, log: '', error: '' };
  const child = spawn(inv.file, inv.args, {
    cwd: path.join(__dirname, 'code-playground'), env: environment, windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'], windowsVerbatimArguments: inv.windowsVerbatimArguments,
  });
  for (const stream of [child.stdout, child.stderr]) {
    stream.setEncoding('utf8').on('data', text => { job.log = (job.log + text).slice(-4000); });
  }
  child.on('error', error => { job.error = error.message; });
  child.on('close', code => {
    job.running = false;
    if (code !== 0 && !job.error) job.error = 'Docker image build failed. See the build output below.';
    dockerCache = null;
  });
  return { ok: true, job };
}

/* ---- Linux bubblewrap (bwrap) sandbox: read-only system dirs, writable temp /work, no network, isolated PID/IPC/UTS ---- */
const BWRAP_LANGS = {
  bash: { file: 'main.sh', find: () => platform.which('bash'), cmd: b => [b, '--noprofile', '--norc', '/work/main.sh'] },
  c: { file: 'main.c', find: () => platform.firstOf(['gcc', 'clang']), cmd: cc => ['/bin/sh', '-c', cc + ' -std=c17 -O2 -Wall /work/main.c -o /work/main && exec /work/main'] },
  cpp: { file: 'main.cpp', find: () => platform.firstOf(['g++', 'clang++']), cmd: cxx => ['/bin/sh', '-c', cxx + ' -std=c++20 -O2 -Wall /work/main.cpp -o /work/main && exec /work/main'] },
  rust: { file: 'main.rs', find: () => platform.which('rustc'), cmd: rc => ['/bin/sh', '-c', rc + ' --edition=2021 -o /work/main /work/main.rs && exec /work/main'] },
  go: { file: 'main.go', find: () => platform.which('go'), cmd: g => ['/bin/sh', '-c', g + ' build -o /work/main /work/main.go && exec /work/main'] },
  java: { file: 'Main.java', find: () => (platform.which('javac') && platform.which('java')) ? platform.which('javac') : '', cmd: () => ['/bin/sh', '-c', 'javac /work/Main.java && exec java -cp /work Main'] },
  typescript: { file: 'main.ts', find: () => { const [maj, min] = process.versions.node.split('.').map(Number); return (maj > 22 || (maj === 22 && min >= 6)) ? process.execPath : ''; }, cmd: n => [n, '--experimental-transform-types', '--disable-warning=ExperimentalWarning', '/work/main.ts'] },
  php: { file: 'main.php', find: () => platform.which('php'), cmd: p => [p, '/work/main.php'] },
  ruby: { file: 'main.rb', find: () => platform.which('ruby'), cmd: r => [r, '/work/main.rb'] },
  lua: { file: 'main.lua', find: () => platform.which('lua'), cmd: l => [l, '/work/main.lua'] },
  powershell: { file: 'main.ps1', find: () => platform.which('pwsh'), cmd: p => [p, '-NoLogo', '-NoProfile', '-NonInteractive', '-File', '/work/main.ps1'] },
};

function bwrapStatus() {
  if (!platform.isLinux()) return { available: false, exe: '', languages: [] };
  const exe = platform.which('bwrap');
  if (!exe) return { available: false, exe: '', languages: [] };
  const languages = Object.keys(BWRAP_LANGS).filter(id => !!BWRAP_LANGS[id].find());
  return { available: languages.length > 0, exe, languages };
}

async function runBwrap({ lang, code, input }, signal, onChunk) {
  const bw = bwrapStatus();
  const spec = BWRAP_LANGS[lang];
  const tool = spec && spec.find();
  if (!bw.exe || !spec || !tool) {
    return { ok: false, unavailable: true, error: 'Install bubblewrap (bwrap) and the ' + lang + ' toolchain, or use Docker.' };
  }
  if (signal?.aborted) return { ok: false, error: 'Run stopped.' };
  const workDir = path.join(os.tmpdir(), 'moundshroud-bwrap', randomUUID());
  fs.mkdirSync(workDir, { recursive: true, mode: 0o700 });
  try {
    const src = lang === 'bash' ? code.replace(/\r\n/g, '\n') : code;
    fs.writeFileSync(path.join(workDir, spec.file), src, 'utf8');
    const inner = spec.cmd(tool);
    const args = [
      '--ro-bind', '/usr', '/usr',
      '--ro-bind', '/lib', '/lib',
      '--ro-bind-try', '/lib64', '/lib64',
      '--ro-bind', '/bin', '/bin',
      '--ro-bind-try', '/sbin', '/sbin',
      '--ro-bind-try', '/etc/alternatives', '/etc/alternatives',
      '--ro-bind-try', '/etc/ld.so.cache', '/etc/ld.so.cache',
      '--bind', workDir, '/work',
      '--chdir', '/work',
      '--tmpfs', '/tmp',
      '--proc', '/proc',
      '--dev', '/dev',
      '--unshare-net', '--unshare-pid', '--unshare-uts', '--unshare-ipc',
      '--die-with-parent', '--new-session',
      '--setenv', 'HOME', '/work',
      '--setenv', 'TMPDIR', '/tmp',
      '--setenv', 'NO_COLOR', '1',
      '--', ...inner,
    ];
    return await new Promise(resolve => {
      const child = spawn(bw.exe, args, platform.spawnOpts({ stdio: 'pipe' }));
      const output = { stdout: '', stderr: '' };
      let bytes = 0, stopped = '', spawnError;
      function stop(reason) {
        if (stopped) return;
        stopped = reason;
        if (!platform.killTree(child)) { try { child.kill('SIGKILL'); } catch (e) { } }
      }
      const abort = () => stop('Run stopped.');
      const timeout = setTimeout(() => stop('Stopped after 30 seconds.'), TIME_LIMIT);
      signal?.addEventListener('abort', abort, { once: true });
      for (const stream of ['stdout', 'stderr']) {
        const decoder = new StringDecoder('utf8');
        child[stream].on('data', chunk => {
          const remaining = Math.max(0, OUTPUT_LIMIT - bytes);
          const text = decoder.write(chunk.subarray(0, remaining));
          output[stream] += text;
          bytes += chunk.length;
          if (text && onChunk) { try { onChunk(stream, text); } catch (e) { } }
          if (bytes > OUTPUT_LIMIT) stop('Stopped after reaching the 64 KB output limit.');
        });
        child[stream].on('end', () => { output[stream] += decoder.end(); });
      }
      child.stdin.on('error', () => { });
      child.on('error', error => { spawnError = error; });
      child.on('close', exitCode => {
        clearTimeout(timeout);
        signal?.removeEventListener('abort', abort);
        if (stopped) return resolve({ ...output, ok: false, error: stopped, backend: 'linux-sandbox' });
        if (spawnError) return resolve({ ...output, ok: false, error: spawnError.message, backend: 'linux-sandbox' });
        resolve({
          ...output,
          ok: exitCode === 0,
          error: exitCode === 0 ? '' : 'Program exited with status ' + exitCode + '.',
          backend: 'linux-sandbox',
        });
      });
      child.stdin.end(String(input || ''), 'utf8');
    });
  } finally {
    fs.rm(workDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }, () => { });
  }
}

/* 'windows-sandbox', 'docker', 'linux-sandbox', or '' when none can contain this language. */
function backendFor(lang, sb, dk, bw) {
  if (SANDBOX.has(lang) && sb.available) return 'windows-sandbox';
  if (LANGS.has(lang) && dk.ready) return 'docker';
  if (bw && bw.available && bw.languages.includes(lang)) return 'linux-sandbox';
  return '';
}

function unavailableText(lang, dk) {
  const windowsOnly = SANDBOX.has(lang) && !LANGS.has(lang);
  if (windowsOnly) {
    return 'Windows Sandbox is not turned on, so Windows-native code is refused. The Playground never runs it as your Windows user.';
  }
  if (LANGS.has(lang)) return dk.linux && !dk.image ? 'Build the Playground Docker image in Stock Up.' : dk.reason;
  return 'This language has no safe sandbox on this PC, so it is refused. The Playground never runs native code as your user.';
}

/* what can run: the safe backends and, per language, which one is ready (GET /api/code-playground/status) */
function status(refresh = false) {
  const sb = sandbox.status(), dk = dockerStatus(refresh), bw = bwrapStatus();
  const backend = {};
  for (const lang of NATIVE) {
    const b = backendFor(lang, sb, dk, bw);
    if (b) backend[lang] = b;
  }
  return { sandbox: sb, docker: { ...dk, job: buildJob }, linuxSandbox: bw, dockerInstalled: dk.installed, backend };
}

function removeContainer(name, done) {
  const inv = dockerInvocation(['rm', '-f', name]);
  if (!inv) return done();
  execFile(inv.file, inv.args, {
    env: environment, windowsHide: true, timeout: 5000,
    windowsVerbatimArguments: inv.windowsVerbatimArguments,
  }, () => done());
}

async function runDocker({ lang, code, input }, signal, onChunk) {
  const dk = dockerStatus();
  if (!dk.ready) return { ok: false, unavailable: true, error: unavailableText(lang, dk) };
  if (signal?.aborted) return { ok: false, error: 'Run stopped.' };
  const name = 'moundshroud-playground-' + randomUUID();
  const args = ['run', '--rm', '--interactive', '--name', name, '--pull=never',
    '--platform=linux/amd64', '--network=none', '--read-only', '--cap-drop=ALL',
    '--security-opt=no-new-privileges', '--user=65534:65534', '--pids-limit=128',
    '--memory=1g', '--memory-swap=1g', '--cpus=2', '--ulimit', 'core=0',
    '--log-driver=none', '--tmpfs', '/work:rw,exec,nosuid,nodev,size=256m,mode=1777',
    '--tmpfs', '/tmp:rw,noexec,nosuid,nodev,size=128m,mode=1777', IMAGE, lang];
  const inv = dockerInvocation(args);
  if (!inv) return { ok: false, unavailable: true, error: 'Docker is not installed.' };
  const source = Buffer.from(lang === 'bash' ? code.replace(/\r\n/g, '\n') : code, 'utf8');
  const extra = Buffer.from(String(input || ''), 'utf8');

  return await new Promise(resolve => {
    const child = spawn(inv.file, inv.args, {
      env: environment, windowsHide: true, stdio: 'pipe',
      windowsVerbatimArguments: inv.windowsVerbatimArguments,
    });
    const output = { stdout: '', stderr: '' };
    let bytes = 0, stopped = '', spawnError;
    function stop(reason) {
      if (stopped) return;
      stopped = reason;
      if (!platform.killTree(child)) { try { child.kill(); } catch (e) { } }
    }
    const abort = () => stop('Run stopped.');
    const timeout = setTimeout(() => stop('Stopped after 30 seconds.'), TIME_LIMIT);
    signal?.addEventListener('abort', abort, { once: true });
    for (const stream of ['stdout', 'stderr']) {
      const decoder = new StringDecoder('utf8');
      child[stream].on('data', chunk => {
        const remaining = Math.max(0, OUTPUT_LIMIT - bytes);
        const text = decoder.write(chunk.subarray(0, remaining));
        output[stream] += text;
        bytes += chunk.length;
        /* live output: the Playground draws this chunk while the program is still running */
        if (text && onChunk) { try { onChunk(stream, text); } catch (e) { } }
        if (bytes > OUTPUT_LIMIT) stop('Stopped after reaching the 64 KB output limit.');
      });
      child[stream].on('end', () => { output[stream] += decoder.end(); });
    }
    child.stdin.on('error', () => { }); // Docker may exit before reading stdin.
    child.on('error', error => { spawnError = error; });
    child.on('close', exitCode => {
      clearTimeout(timeout);
      signal?.removeEventListener('abort', abort);
      if (stopped) {
        return removeContainer(name, () => resolve({ ...output, ok: false, error: stopped, backend: 'docker' }));
      }
      if (spawnError?.code === 'ENOENT' || exitCode === 125) {
        const text = output.stderr;
        let error;
        if (spawnError?.code === 'ENOENT' || /Unable to find image|No such image|pull access denied/i.test(text)) {
          error = 'Build the Playground Docker image in Stock Up.';
        } else if (/Cannot connect to the Docker daemon|error during connect|Is the docker daemon running|permission denied/i.test(text)) {
          error = 'Docker is installed, but its engine is not running.';
        } else {
          error = 'The Docker sandbox could not start.';
        }
        dockerCache = null;
        return resolve({ ...output, ok: false, unavailable: true, error, backend: 'docker' });
      }
      if (spawnError) return resolve({ ...output, ok: false, error: spawnError.message, backend: 'docker' });
      resolve({
        ...output,
        ok: exitCode === 0,
        error: exitCode === 0 ? '' : 'Program exited with status ' + exitCode + '.',
        backend: 'docker',
      });
    });
    child.stdin.end(Buffer.concat([
      Buffer.from(source.length + ' ' + extra.length + '\n'),
      source,
      extra,
    ])); /* worker reads the envelope, then feeds the second part to the program as stdin */
  });
}

async function run({ lang, code, input, backend: requested }, signal, onChunk) {
  if (!validate({ lang, code, input, backend: requested })) {
    return { ok: false, error: 'Choose a supported sandboxed language and enter up to 200 KB of code.' };
  }
  if (busy) return { ok: false, error: 'Another Playground program is still running.' };
  const dk = dockerStatus(), bw = bwrapStatus();
  const backend = requested === 'docker' ? (dk.ready ? 'docker' : '') : backendFor(lang, sandbox.status(), dk, bw);
  if (!backend) return { ok: false, unavailable: true, error: unavailableText(lang, dk) };
  if (signal?.aborted) return { ok: false, error: 'Run stopped.' };
  busy = true;
  try {
    if (backend === 'windows-sandbox') return await sandbox.run({ lang, code, input }, signal);
    if (backend === 'linux-sandbox') return await runBwrap({ lang, code, input }, signal, onChunk);
    return await runDocker({ lang, code, input }, signal, onChunk);
  } finally {
    busy = false;
  }
}

module.exports = { LANGS, SANDBOX, validate, run, status, setupDocker };
