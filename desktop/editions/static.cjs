'use strict';

const { app, BrowserWindow, Menu, protocol } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
const edition = require('./edition.json');
const testing = process.argv.includes('--edition-smoke');
const assets = app.isPackaged ? path.join(process.resourcesPath, 'app-core', 'web') : path.join(__dirname, 'app-core', 'web');
const origin = 'app://moundshroud';
const files = new Map([
  ['/', ['security-review/index.html', 'text/html']],
  ['/web/security-review/review.css', ['security-review/review.css', 'text/css']],
  ['/web/security-review/review.js', ['security-review/review.js', 'text/javascript']]
]);
if (edition.codingMissions) {
  files.set('/coding', ['coding.html', 'text/html']);
  for (const file of ['edition-coding.css', 'code-missions.css']) files.set('/web/' + file, [file, 'text/css']);
  for (const file of ['edition-coding-catalog.js', 'code-missions.js', 'code-first-steps.js', 'code-mission-player.js', 'edition-coding.js']) {
    files.set('/web/js/' + file, ['js/' + file, 'text/javascript']);
  }
}
const csp = "default-src 'self'; connect-src 'none'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

app.setName(edition.name);
app.setAppUserModelId('org.moundshroud.' + edition.id);
if (testing && process.env.MOUNDSHROUD_EDITION_PROFILE) app.setPath('userData', process.env.MOUNDSHROUD_EDITION_PROFILE);
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  protocol.handle('app', async request => {
    const url = new URL(request.url);
    const asset = url.host === 'moundshroud' && request.method === 'GET' && files.get(url.pathname);
    if (!asset) return new Response(null, { status: 404 });
    const [file, type] = asset;
    let body = await fs.readFile(path.join(assets, file));
    if (url.pathname === '/' && edition.codingMissions) {
      body = body.toString('utf8').replace('<main>', '<main><nav><a href="/coding">Coding missions →</a></nav>');
    }
    return new Response(body, {
      headers: { 'Content-Type': type, 'Content-Security-Policy': csp, 'X-Content-Type-Options': 'nosniff' }
    });
  });
  const win = new BrowserWindow({
    title: edition.name, width: 1160, height: 800, minWidth: 560, minHeight: 480, show: !testing,
    icon: path.join(assets, 'moundshroud.ico'),
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false }
  });
  win.webContents.on('will-navigate', event => {
    if (event.url !== origin + '/' && (!edition.codingMissions || event.url !== origin + '/coding')) event.preventDefault();
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.loadURL(origin + '/');
  if (testing) require('./smoke.cjs')(win, edition);
}).catch(error => { console.error(error); app.exit(1); });
app.on('window-all-closed', () => app.quit());
