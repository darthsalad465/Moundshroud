// Cross-platform Windows + Linux port tests: verifies lib/platform.js, secrets, autostart, Electron packaging, and Linux scripts.
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const platform = require('../lib/platform');

const origPlatform = process.platform;
function withPlatform(p, fn) {
  Object.defineProperty(process, 'platform', { value: p, configurable: true });
  try { return fn(); } finally {
    Object.defineProperty(process, 'platform', { value: origPlatform, configurable: true });
  }
}
async function withPlatformAsync(p, fn) {
  Object.defineProperty(process, 'platform', { value: p, configurable: true });
  try { return await fn(); } finally {
    Object.defineProperty(process, 'platform', { value: origPlatform, configurable: true });
  }
}

async function run(test) {
  test('platform: exe, libExt, venv and pathSep adapt to win32 and linux', () => {
    withPlatform('win32', () => {
      assert.strictEqual(platform.isWin(), true);
      assert.strictEqual(platform.isLinux(), false);
      assert.strictEqual(platform.exe('llama-server'), 'llama-server.exe');
      assert.strictEqual(platform.exe('ffmpeg.exe'), 'ffmpeg.exe');
      assert.strictEqual(platform.libExt(), '.dll');
      assert.strictEqual(platform.pathSep(), ';');
      assert.ok(platform.venvPython('/tmp/v').endsWith(path.join('Scripts', 'python.exe')));
    });
    withPlatform('linux', () => {
      assert.strictEqual(platform.isWin(), false);
      assert.strictEqual(platform.isLinux(), true);
      assert.strictEqual(platform.exe('llama-server'), 'llama-server');
      assert.strictEqual(platform.exe('ffmpeg.exe'), 'ffmpeg');
      assert.strictEqual(platform.libExt(), '.so');
      assert.strictEqual(platform.pathSep(), ':');
      assert.ok(platform.venvPython('/tmp/v').endsWith(path.join('bin', 'python')));
    });
  });

  test('platform: dirs, protectedDirs, openCommand and shellCommand work on win32 and linux', () => {
    withPlatform('win32', () => {
      const d = platform.dirs('Moundshroud');
      assert.ok(d.data.includes('Moundshroud'));
      assert.strictEqual(platform.openCommand('C:\\tmp')[0], 'explorer.exe');
      assert.strictEqual(platform.revealCommand('C:\\tmp\\a.txt')[0], 'explorer.exe');
      assert.strictEqual(platform.shellCommand('echo hi')[0], 'powershell.exe');
      assert.strictEqual(platform.labels().fileManager, 'File Explorer');
      assert.strictEqual(platform.labels().startAtLogin, 'Start with Windows');
    });
    withPlatform('linux', () => {
      const prevHome = process.env.HOME;
      const prevXdg = process.env.XDG_CONFIG_HOME;
      process.env.HOME = '/home/tester';
      delete process.env.XDG_CONFIG_HOME;
      try {
        const d = platform.dirs('Moundshroud');
        assert.ok(d.data.replace(/\\/g, '/').includes('.local/share/moundshroud'));
        assert.ok(d.config.replace(/\\/g, '/').includes('.config/moundshroud'));
        assert.ok(platform.protectedDirs().includes('/etc'));
        assert.ok(platform.protectedDirs().includes('/usr'));
        assert.strictEqual(platform.systemRoot(), '/');
        assert.strictEqual(platform.openCommand('/tmp')[0].includes('xdg-open'), true);
        assert.strictEqual(platform.shellCommand('echo hi')[0], '/bin/sh');
        assert.strictEqual(platform.spawnOpts().detached, true);
        assert.strictEqual(platform.labels().fileManager, 'Files');
        assert.strictEqual(platform.labels().startAtLogin, 'Start at login');
        assert.strictEqual(platform.labels().trash, 'Trash');
      } finally {
        if (prevHome === undefined) delete process.env.HOME; else process.env.HOME = prevHome;
        if (prevXdg === undefined) delete process.env.XDG_CONFIG_HOME; else process.env.XDG_CONFIG_HOME = prevXdg;
      }
    });
  });

  test('platform: Linux freedesktop autostart entry can be enabled, read and removed', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-auto-'));
    const prevXdg = process.env.XDG_CONFIG_HOME;
    process.env.XDG_CONFIG_HOME = tmp;
    try {
      withPlatform('linux', () => {
        assert.strictEqual(platform.autostartEnabled(), false);
        assert.strictEqual(platform.setAutostart(true, '/opt/Moundshroud/moundshroud', ['--background']), true);
        assert.strictEqual(platform.autostartEnabled(), true);
        const content = fs.readFileSync(platform.autostartFile(), 'utf8');
        assert.ok(content.includes('[Desktop Entry]'));
        assert.ok(content.includes('--background'));
        assert.strictEqual(platform.setAutostart(false), true);
        assert.strictEqual(platform.autostartEnabled(), false);
      });
    } finally {
      if (prevXdg === undefined) delete process.env.XDG_CONFIG_HOME; else process.env.XDG_CONFIG_HOME = prevXdg;
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  await test('platform & winsecret: Linux key-file encryption round-trips and rejects Windows DPAPI blobs', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-sec-'));
    const prevXdg = process.env.XDG_CONFIG_HOME;
    const prevBackend = process.env.MOUNDSHROUD_SECRET_BACKEND;
    process.env.XDG_CONFIG_HOME = tmp;
    process.env.MOUNDSHROUD_SECRET_BACKEND = 'file';
    try {
      await withPlatformAsync('linux', async () => {
        const winsecret = require('../lib/winsecret');
        assert.strictEqual(winsecret.backend(), 'file');
        const blob = await winsecret.protect('super-secret-token-123');
        assert.ok(blob.startsWith('fk1:'));
        assert.ok(!blob.includes('super-secret-token-123'));
        const plain = await winsecret.unprotect(blob);
        assert.strictEqual(plain, 'super-secret-token-123');
        let failed = false;
        try { await winsecret.unprotect('AQAAANCMnd8BFdERjHoAwE='); } catch (e) { failed = /Windows/i.test(e.message); }
        assert.strictEqual(failed, true);
      });
    } finally {
      if (prevXdg === undefined) delete process.env.XDG_CONFIG_HOME; else process.env.XDG_CONFIG_HOME = prevXdg;
      if (prevBackend === undefined) delete process.env.MOUNDSHROUD_SECRET_BACKEND; else process.env.MOUNDSHROUD_SECRET_BACKEND = prevBackend;
      fs.rmSync(tmp, { recursive: true, force: true });
    }
    withPlatform('darwin', () => {
      assert.strictEqual(platform.isWin(), false);
      assert.strictEqual(platform.isLinux(), false);
      assert.strictEqual(platform.isMac(), true);
      assert.strictEqual(platform.exe('llama-server'), 'llama-server');
      assert.strictEqual(platform.libExt(), '.dylib');
      assert.strictEqual(platform.openCommand('/tmp')[0], 'open');
      assert.strictEqual(platform.revealCommand('/tmp/a.txt')[0], 'open');
      assert.strictEqual(platform.labels().fileManager, 'Finder');
      assert.strictEqual(platform.labels().shell, 'Zsh');
      assert.strictEqual(platform.distro().pkg, 'brew');
      assert.ok(platform.protectedDirs().includes('/System'));
    });
  });

  test('desktop/package.json: includes Windows, Linux and macOS build targets and node-pty prebuilds', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'desktop', 'package.json'), 'utf8'));
    assert.ok(pkg.scripts['dist:win']);
    assert.ok(pkg.scripts['dist:linux']);
    assert.ok(pkg.scripts['dist:mac']);
    assert.ok(pkg.build.win && Array.isArray(pkg.build.win.target));
    assert.ok(pkg.build.linux && Array.isArray(pkg.build.linux.target));
    assert.ok(pkg.build.mac && Array.isArray(pkg.build.mac.target));
    const linuxTargets = pkg.build.linux.target.map(t => t.target);
    assert.ok(linuxTargets.includes('AppImage'));
    assert.ok(linuxTargets.includes('deb'));
    assert.ok(linuxTargets.includes('rpm'));
    const macTargets = pkg.build.mac.target.map(t => t.target);
    assert.ok(macTargets.includes('dmg'));
    assert.ok(macTargets.includes('zip'));
    assert.ok(pkg.build.files.some(f => f.includes('win32-x64') && f.includes('linux-x64') && f.includes('darwin-arm64')));
  });

  test('Linux shell scripts exist with valid shebangs and LF line endings', () => {
    const scripts = [
      'setup.sh',
      'open-moundshroud.sh',
      'bin/mcode',
      'scripts/ft-setup.sh',
      'scripts/heretic-setup.sh',
      'scripts/toolkit-setup.sh'
    ];
    for (const rel of scripts) {
      const full = path.join(ROOT, rel);
      assert.ok(fs.existsSync(full), rel + ' missing');
      const raw = fs.readFileSync(full, 'utf8');
      assert.ok(raw.startsWith('#!/'), rel + ' missing shebang');
      assert.strictEqual(raw.includes('\r\n'), false, rel + ' must use LF line endings for Linux');
    }
  });

  test('code-sandbox-windows and agent-modes handle Linux platform cleanly', () => {
    withPlatform('linux', () => {
      const wsb = require('../lib/code-sandbox-windows');
      const st = wsb.status();
      assert.strictEqual(st.available, false);
      const am = require('../lib/agent-modes');
      assert.ok(am.protectedPaths().some(p => /(^|[\\/])etc$/i.test(p)));
    });
  });
}

if (require.main === module) {
  let pass = 0, fail = 0;
  const runOne = async (name, fn) => {
    try { await fn(); pass++; console.log('  ok  ', name); }
    catch (e) { fail++; console.error('  FAIL', name, '->', e && e.message || e); }
  };
  const tests = [];
  Promise.resolve(run((name, fn) => tests.push([name, fn]))).then(async () => {
    for (const [name, fn] of tests) await runOne(name, fn);
    console.log('\nlinux-port-test:', pass, 'passed,', fail, 'failed');
    process.exit(fail ? 1 : 0);
  });
}

module.exports = async function (ok) {
  const queue = [];
  await run((name, fn) => queue.push([name, fn]));
  for (const [name, fn] of queue) {
    try { await fn(); ok(name, true); }
    catch (e) { ok(name, false, e && e.message || String(e)); }
  }
};
module.exports.run = run;
