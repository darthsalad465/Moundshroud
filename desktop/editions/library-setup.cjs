'use strict';

const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');
const { app, dialog, ipcMain } = require('electron');

function createSetup(core, getWindow) {
  const file = path.join(app.getPath('userData'), 'offline-library.json');
  let saved;
  try { saved = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { saved = {}; }
  const engine = saved?.engine || process.env.MOUNDSHROUD_KIWIX_EXE;
  const archives = saved?.archives || process.env.MOUNDSHROUD_LIBDIR || process.env.ATLAS_LIBDIR;
  const original = {
    engine: typeof engine === 'string' && path.isAbsolute(engine) && path.basename(engine).toLowerCase() === 'kiwix-serve.exe'
      ? engine : path.join(core, 'nomad', 'kiwix-tools', 'kiwix-serve.exe'),
    archives: typeof archives === 'string' && path.isAbsolute(archives) ? archives : path.join(core, 'nomad', 'library')
  };
  const pending = { ...original };
  let busy = false;

  function status() {
    let archiveCount = 0;
    let engineFound = false;
    try { archiveCount = fs.readdirSync(pending.archives, { withFileTypes: true })
      .filter(entry => entry.isFile() && /\.zim$/i.test(entry.name)).length; } catch {}
    try { engineFound = path.basename(pending.engine).toLowerCase() === 'kiwix-serve.exe' &&
      fs.statSync(pending.engine).isFile(); } catch {}
    return { ...pending, archiveCount, engineFound,
      changed: pending.engine !== original.engine || pending.archives !== original.archives };
  }

  ipcMain.handle('edition:library-setup', async (event, action) => {
    const win = getWindow();
    const frame = event.senderFrame;
    if (!win || event.sender !== win.webContents || frame !== win.webContents.mainFrame ||
        !/^app:\/\/moundshroud\/(?:[?#].*)?$/.test(frame.url)) {
      throw new Error('Setup is available from the Library window.');
    }
    if (action === 'status') return status();
    if (busy) throw new Error('Finish the current setup action first.');
    if (action === 'apply') {
      const { archiveCount, engineFound, changed } = status();
      if (!archiveCount || !engineFound || !changed) throw new Error('Choose Kiwix and an archive folder first.');
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file + '.tmp', JSON.stringify(pending), 'utf8');
      fs.renameSync(file + '.tmp', file);
      busy = true;
      app.relaunch();
      setImmediate(() => app.quit());
      return;
    }
    if (action !== 'engine' && action !== 'archives') throw new Error('Unknown setup action.');
    const engine = action === 'engine';
    busy = true;
    try {
      const result = await dialog.showOpenDialog(win, {
        title: engine ? 'Choose kiwix-serve.exe' : 'Choose the folder containing your ZIM archives',
        defaultPath: pending[action],
        properties: [engine ? 'openFile' : 'openDirectory'],
        ...(engine && { filters: [{ name: 'Kiwix Server executable', extensions: ['exe'] }] })
      });
      if (result.canceled) return status();
      const selected = result.filePaths[0];
      if (engine && path.basename(selected).toLowerCase() !== 'kiwix-serve.exe') {
        throw new Error('Select kiwix-serve.exe from the extracted Kiwix Server download.');
      }
      pending[action] = selected;
      return status();
    } finally {
      busy = false;
    }
  });

  return async function workerEnvironment() {
    const port = await new Promise((resolve, reject) => {
      const server = net.createServer();
      server.once('error', reject);
      server.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        server.close(error => error ? reject(error) : resolve(port));
      });
    });
    return {
      MOUNDSHROUD_KIWIX_EXE: original.engine,
      MOUNDSHROUD_LIBDIR: original.archives,
      MOUNDSHROUD_KIWIX_PORT: String(port)
    };
  };
}

module.exports = createSetup;
