// Exercise the standalone zero-localhost backend with the exact Electron runtime distributed by NSIS.
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

async function main() {
  const app = path.resolve(process.argv[2] || path.join(__dirname, 'dist', 'win-unpacked'));
  const core = path.join(app, 'resources', 'app-core');
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'moundshroud-smoke-'));
  const bridgePath = path.join(__dirname, 'inprocess-bridge.js');

  const script = `
    const path = require('path');
    const { dispatchToHandler } = require(${JSON.stringify(bridgePath)});
    const embedded = require(path.join(${JSON.stringify(core)}, 'server.js'));
    (async () => {
      const st = await dispatchToHandler(embedded.handleAppRequest, new Request('app://moundshroud/api/status'));
      const sj = await st.json();
      if (!st.ok || !sj.ok) throw new Error('Status failed: HTTP ' + st.status);
      const pg = await dispatchToHandler(embedded.handleAppRequest, new Request('app://moundshroud/'));
      const html = await pg.text();
      if (!pg.ok || !/Moundshroud/i.test(html)) throw new Error('Missing app UI: HTTP ' + pg.status);
      const roomStatus = await dispatchToHandler(embedded.handleAppRequest, new Request('app://moundshroud/api/collab/status'));
      if (!roomStatus.ok || !(await roomStatus.json()).supported || !html.includes('/web/js/collab-workspace.js')) {
        throw new Error('Packaged multiplayer workspace or post-quantum runtime is unavailable.');
      }
      const api = async (endpoint, data) => {
        const response = await dispatchToHandler(embedded.handleAppRequest, new Request('app://moundshroud/api/pcshell/' + endpoint, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
        }));
        if (!response.ok) throw new Error(endpoint + ' failed: HTTP ' + response.status);
        return response.json();
      };
      const inventory = await api('tools', { shell: 'powershell' });
      for (const name of ['rg', 'fd', 'jq', 'sd']) {
        if (!inventory.tools.some(tool => tool.name === name && tool.source === 'Moundshroud')) throw new Error('Missing packaged ' + name);
      }
      for (const asset of ['xterm.js', 'xterm.css', 'fit.js']) {
        const response = await dispatchToHandler(embedded.handleAppRequest, new Request('app://moundshroud/api/pcshell/terminal-assets/' + asset));
        if (!response.ok || !(await response.text()).length) throw new Error('Missing terminal asset ' + asset);
      }
      const terminal = await api('terminal', { action: 'start', shell: 'cmd', cwd: ${JSON.stringify(core)} });
      if (!terminal.ok) throw new Error(terminal.error);
      const id = terminal.id;
      try {
        const deadline = Date.now() + 20000;
        let output = '';
        let inputSent = false;
        while (Date.now() < deadline && !output.includes('MOUNDSHELL_Windows_NT_SMOKE')) {
          const update = await api('terminal', { action: 'poll', id });
          if (!update.ok || update.exit) throw new Error('Interactive terminal ended before the echo test.');
          output += update.output;
          if (!inputSent && output.includes('app-core>')) {
            const sent = await api('terminal', { action: 'input', id, data: 'echo MOUNDSHELL_%OS%_SMOKE\\r' });
            if (!sent.ok) throw new Error(sent.error);
            inputSent = true;
          }
        }
        if (!output.includes('MOUNDSHELL_Windows_NT_SMOKE')) throw new Error('Interactive terminal did not return command output.');
      } finally {
        await api('terminal', { action: 'close', id });
      }
      embedded.shutdown();
      console.log('Packaged runtime served the app UI, MoundShell tools and an interactive terminal on app://moundshroud.');
      process.exit(0);
    })().catch(err => { console.error(err); process.exit(1); });
  `;

  try {
    await new Promise((resolve, reject) => {
      const child = spawn(path.join(app, 'Moundshroud.exe'), ['-e', script], {
        cwd: core,
        stdio: 'inherit',
        windowsHide: true,
        env: { ...process.env, USERPROFILE: data, OS: 'Windows_NT', PROMPT: '$P$G', ELECTRON_RUN_AS_NODE: '1', MOUNDSHROUD_DATA: data, MOUNDSHROUD_EMBEDDED: '1', MOUNDSHROUD_DESKTOP: '1' }
      });
      child.once('error', reject);
      child.once('close', code => code === 0 ? resolve() : reject(new Error('Smoke test exited with code ' + code)));
    });
  } finally {
    fs.rmSync(data, { recursive: true, force: true });
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
