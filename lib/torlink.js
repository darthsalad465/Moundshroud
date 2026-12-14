// Tools > 🧲 Torrents: torlink (github.com/baairon/torlink, MIT, npm package torlnk 1.12.0 in engines\torlink).
// Search runs `torlnk search <q> --category <c>`, which prints one JSON document of merged results from its curated
// sources (YTS, The Pirate Bay, EZTV, Nyaa, SubsPlease, FitGirl, BitTorrented). Downloads run in one hidden
// `torlnk serve` child on 127.0.0.1:9161 (its own HTTP API: /add, /downloads, /control). Nothing opens a window:
// in the desktop app process.execPath is Moundshroud itself, so the child runs with ELECTRON_RUN_AS_NODE=1.
// torlink keeps its queue and settings in data\torlink; files land in Downloads\torlink unless the page sets a folder.
const cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const platform = require('./platform');

const ROOT = path.join(__dirname, '..');
const CLI = path.join(ROOT, 'engines', 'torlink', 'node_modules', 'torlnk', 'dist', 'cli.cjs');
const PORT = 9161;
const CATEGORIES = ['all', 'games', 'movies', 'tv', 'anime'];
const ACTIONS = ['pause', 'resume', 'start-seed', 'stop-seed', 'remove', 'delete'];
const OFFLINE = 'Offline mode is on. Turn it off in Settings to search and download torrents.';
const offlineNow = () => { try { return require('./offline').isAppOffline(); } catch (e) { return false; } };

function create(dataDir) {
  const home = path.join(dataDir, 'torlink');
  const settingsFile = path.join(home, 'moundshroud.json');
  let child = null, starting = null, lastError = '';

  const settings = () => { try { return JSON.parse(fs.readFileSync(settingsFile, 'utf8')); } catch (e) { return {}; } };
  const folder = () => settings().folder || path.join(os.homedir(), 'Downloads', 'torlink');
  const env = () => Object.assign({}, process.env, { ELECTRON_RUN_AS_NODE: '1', TORLINK_STATE_DIR: home, NO_COLOR: '1' });
  const installed = () => fs.existsSync(CLI);

  /* one local request to the torlink child; answers are small JSON documents */
  function call(method, route, body, timeout = 8000) {
    return new Promise(resolve => {
      const data = body ? Buffer.from(JSON.stringify(body)) : null;
      const req = http.request({ host: '127.0.0.1', port: PORT, path: route, method, timeout,
        headers: Object.assign({ host: '127.0.0.1:' + PORT }, data ? { 'content-type': 'application/json', 'content-length': data.length } : {}) }, r => {
        const chunks = []; r.on('data', c => chunks.push(c));
        r.on('end', () => { let j = null; try { j = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch (e) { } resolve({ status: r.statusCode, body: j }); });
      });
      req.on('error', e => resolve({ status: 0, error: e.message }));
      req.on('timeout', () => { req.destroy(); resolve({ status: 0, error: 'torlink did not answer in time.' }); });
      if (data) req.write(data);
      req.end();
    });
  }
  const alive = async () => { const r = await call('GET', '/health', null, 1500); return r.status === 200 && r.body && r.body.ok === true; };

  async function ensure() {
    if (!installed()) return { ok: false, error: 'torlink is not installed in engines\\torlink.' };
    if (await alive()) return { ok: true };
    if (starting) return starting;
    starting = (async () => {
      fs.mkdirSync(home, { recursive: true });
      fs.mkdirSync(folder(), { recursive: true });
      lastError = '';
      child = cp.spawn(process.execPath, [CLI, 'serve', '--port', String(PORT), '--host', '127.0.0.1', '--to', folder()],
        { env: env(), cwd: home, stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
      child.stderr.on('data', d => { const t = String(d).trim(); if (t && !/WebRTC peers unavailable/.test(t)) lastError = t.slice(-400); });
      child.on('exit', () => { child = null; });
      for (let i = 0; i < 40; i++) {
        await new Promise(r => setTimeout(r, 250));
        if (await alive()) return { ok: true };
        if (!child) break;
      }
      return { ok: false, error: lastError || 'torlink did not start.' };
    })();
    try { return await starting; } finally { starting = null; }
  }

  function search(q, category) {
    q = String(q || '').trim().slice(0, 200);
    if (!q) return Promise.resolve({ error: 'Type what you are looking for.' });
    if (offlineNow()) return Promise.resolve({ error: OFFLINE });
    if (!installed()) return Promise.resolve({ error: 'torlink is not installed in engines\\torlink.' });
    const cat = CATEGORIES.includes(category) ? category : 'all';
    const args = [CLI, 'search', q].concat(cat === 'all' ? [] : ['--category', cat]);
    return new Promise(resolve => {
      fs.mkdirSync(home, { recursive: true });
      cp.execFile(process.execPath, args, { env: env(), cwd: home, windowsHide: true, timeout: 60000, maxBuffer: 16 * 1024 * 1024 }, (err, stdout) => {
        try {
          const doc = JSON.parse(stdout);
          /* the magnet is enough to download; the rest is what the page shows */
          doc.results = (doc.results || []).slice(0, 300).map(r => ({
            name: String(r.name || ''), size: Number(r.sizeBytes) || 0, seeders: Number(r.seeders) || 0, leechers: Number(r.leechers) || 0, source: String(r.source || ''),
            magnet: r.magnet || '', link: r.link || '', infoHash: r.infoHash || '', category: r.category || '' }));
          resolve(doc);
        } catch (e) { resolve({ error: err && err.killed ? 'The search took too long.' : 'torlink gave no answer' + (err ? ': ' + err.message.split('\n')[0] : '.') }); }
      });
    });
  }

  async function add(b) {
    if (offlineNow()) return { error: OFFLINE };
    const magnet = String(b.magnet || '').trim(), link = String(b.link || '').trim();
    if (!magnet && !link) return { error: 'Paste a magnet link or an info hash.' };
    if (magnet && !/^(magnet:\?|[a-f0-9]{40}$|[a-z2-7]{32}$)/i.test(magnet)) return { error: 'That is not a magnet link or an info hash.' };
    const up = await ensure(); if (!up.ok) return { error: up.error };
    const r = await call('POST', '/add', magnet ? { magnet } : { link }, 20000);
    return r.status >= 200 && r.status < 300 ? Object.assign({ ok: true }, r.body) : { error: (r.body && r.body.error) || r.error || 'torlink refused it.' };
  }

  async function downloads() {
    if (!(await alive())) return { running: false, downloads: [], seeds: [], folder: folder() };
    const r = await call('GET', '/downloads');
    return Object.assign({ running: true, folder: folder() }, r.body || {});
  }

  async function control(b) {
    const id = String(b.id || '').trim(), action = String(b.action || '');
    if (!id || !ACTIONS.includes(action)) return { error: 'Unknown action.' };
    if (!(await alive())) return { error: 'torlink is not running.' };
    const r = await call('POST', '/control', { id, action, deleteFiles: action === 'delete' });
    return r.status >= 200 && r.status < 300 ? { ok: true } : { error: (r.body && r.body.error) || r.error || 'torlink refused it.' };
  }

  /* the finished files: top-level names and sizes in the download folder, read here so nothing opens Explorer */
  function files() {
    const dir = folder(), out = [];
    const size = p => { try { const s = fs.statSync(p); if (!s.isDirectory()) return s.size; return fs.readdirSync(p).reduce((n, f) => n + size(path.join(p, f)), 0); } catch (e) { return 0; } };
    try { for (const d of fs.readdirSync(dir, { withFileTypes: true })) out.push({ name: d.name, dir: d.isDirectory(), size: size(path.join(dir, d.name)) }); } catch (e) { }
    return { folder: dir, files: out.sort((a, b) => a.name.localeCompare(b.name)) };
  }

  function setFolder(dir) {
    dir = String(dir || '').trim();
    if (!dir || !path.isAbsolute(dir)) return { error: 'Give a full folder path, like D:\\Torrents.' };
    try { fs.mkdirSync(dir, { recursive: true }); } catch (e) { return { error: 'Could not use that folder: ' + e.message }; }
    fs.mkdirSync(home, { recursive: true });
    fs.writeFileSync(settingsFile, JSON.stringify(Object.assign(settings(), { folder: dir }), null, 2));
    stop();   /* the child takes the folder at start; the next download starts it again */
    return { ok: true, folder: dir };
  }

  function stop() { if (child) { platform.killTree(child); child = null; } return { ok: true }; }

  /* downloads and seeding stop with the app; torlink picks the queue up again from data\torlink next time */
  process.on('exit', stop);

  const status = async () => ({ installed: installed(), running: await alive(), folder: folder(), categories: CATEGORIES });

  return { status, search, add, downloads, control, files, setFolder, stop, ensure };
}

module.exports = { create, CATEGORIES, ACTIONS };
