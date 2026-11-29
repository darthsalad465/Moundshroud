// Downloads open-source UCI engines from their GitHub releases into engines\<id>\ (Settings > Connections > Get engines). Needs internet.
// shortcut: Windows x86-64 builds only; add a platform rule to score() when the app ships elsewhere.
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ENG = process.env.CHESSAPP_ENGINES || path.join(__dirname, '..', 'engines');
/* the list: add a line to offer another engine (repo = GitHub owner/name; its latest release must carry a Windows build) */
const CATALOG = [
  { id: 'stockfish', repo: 'official-stockfish/Stockfish', name: 'Stockfish', licence: 'GPL-3.0', desc: 'The strongest open-source engine.' },
  { id: 'lc0', repo: 'LeelaChessZero/lc0', name: 'Leela Chess Zero', licence: 'GPL-3.0', desc: 'Neural-net engine (CPU build). May need a network file.' },
  { id: 'koivisto', repo: 'Luecx/Koivisto', name: 'Koivisto', licence: 'GPL-3.0', desc: 'Strong and small.' },
  { id: 'viridithas', repo: 'cosmobobak/viridithas', name: 'Viridithas', licence: 'GPL-3.0', desc: 'Strong engine written in Rust.' },
  { id: 'berserk', repo: 'jhonnold/berserk', name: 'Berserk', licence: 'GPL-3.0', desc: 'Top-10 engine.' },
  { id: 'obsidian', repo: 'gab8192/Obsidian', name: 'Obsidian', licence: 'GPL-3.0', desc: 'Fast neural-net engine.' },
  { id: 'alexandria', repo: 'PGG106/Alexandria', name: 'Alexandria', licence: 'GPL-3.0', desc: 'Strong engine with an active community.' },
  { id: 'igel', repo: 'vshcherbyna/igel', name: 'Igel', licence: 'GPL-3.0', desc: 'Solid all-rounder.' },
  { id: 'ethereal', repo: 'AndyGrant/Ethereal', name: 'Ethereal', licence: 'GPL-3.0', desc: 'Classic, well documented.' },
  { id: 'rubichess', repo: 'Matthies/RubiChess', name: 'RubiChess', licence: 'GPL-3.0', desc: 'Strong, many CPU builds.' }
];
/* 0 = not a Windows x86-64 build; higher = better (avx2 > x86-64 > other; CPU over GPU) */
const score = n => { n = n.toLowerCase(); if (!/\.(zip|exe)$/.test(n) || !(/win/.test(n) || /\.exe$/.test(n)) || /arm64|aarch64/.test(n)) return 0; return 1 + (/avx2/.test(n) ? 4 : /x86-64|x64/.test(n) ? 2 : 0) - (/gpu|cuda|dx12/.test(n) ? 0.5 : 0); };
const pickAsset = assets => { const a = (assets || []).map(x => [score(x.name || ''), x]).filter(x => x[0] > 0).sort((p, q) => q[0] - p[0])[0]; return a ? { name: a[1].name, size: a[1].size || 0, url: a[1].browser_download_url } : null; };

let cache = null;
const gh = async repo => { const r = await fetch('https://api.github.com/repos/' + repo + '/releases/latest', { headers: { 'User-Agent': 'ChessApp/1.0', Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(r.status); return r.json(); };
async function list(force) {
  if (!cache || force || Date.now() - cache.at > 36e5) cache = { at: Date.now(), items: await Promise.all(CATALOG.map(async c => { const it = { id: c.id, name: c.name, licence: c.licence, desc: c.desc, repo: c.repo, version: '', asset: null }; try { const j = await gh(c.repo); it.version = j.tag_name || ''; it.asset = pickAsset(j.assets); } catch (e) { it.error = 'could not reach GitHub'; } return it; })) };
  return { items: cache.items.map(it => Object.assign({}, it, { have: fs.existsSync(path.join(ENG, it.id)) })) };
}

const exeIn = d => fs.readdirSync(d).find(f => /\.exe$/i.test(f));
function flatten(dir) {   // chess-sf listEngines reads only the folder's top level: lift a zip's subfolder up
  if (exeIn(dir)) return; const sub = fs.readdirSync(dir, { withFileTypes: true }).find(d => d.isDirectory() && exeIn(path.join(dir, d.name))); if (!sub) return;
  const s = path.join(dir, sub.name); for (const f of fs.readdirSync(s)) fs.renameSync(path.join(s, f), path.join(dir, f)); fs.rmdirSync(s);
}
let cur = null;   // the download running now (one at a time)
const status = () => cur ? { busy: true, id: cur.id, got: cur.got, total: cur.total } : { busy: false };
async function download(req) {
  if (cur) throw new Error('A download is already running (' + cur.id + '). Wait for it.');
  const c = CATALOG.find(x => x.id === String((req || {}).id)); if (!c) throw new Error('That engine is not on the list.');
  const it = (await list()).items.find(x => x.id === c.id); if (!it.asset) throw new Error(it.error || 'No Windows build in the latest release.');
  if (!it.asset.url.startsWith('https://github.com/' + c.repo + '/releases/download/')) throw new Error('Unexpected download address.');
  const dir = path.join(ENG, c.id), tmp = path.join(dir, '.download'); fs.mkdirSync(dir, { recursive: true });
  cur = { id: c.id, got: 0, total: 0 };
  try {
    const r = await fetch(it.asset.url, { headers: { 'User-Agent': 'ChessApp/1.0' }, signal: AbortSignal.timeout(1200000) }); if (!r.ok) throw new Error(r.status + ' from GitHub');
    cur.total = +r.headers.get('content-length') || it.asset.size; const out = fs.createWriteStream(tmp);
    for await (const ch of r.body) { cur.got += ch.length; if (cur.got > 300e6) throw new Error('That file is too big (over 300 MB).'); if (!out.write(ch)) await new Promise(ok => out.once('drain', ok)); }
    await new Promise((ok, no) => out.end(e => e ? no(e) : ok()));
    if (/\.exe$/i.test(it.asset.name)) fs.renameSync(tmp, path.join(dir, it.asset.name));
    else {
      const zip = tmp + '.zip', ps = s => "'" + s.replace(/'/g, "''") + "'"; fs.renameSync(tmp, zip);
      if (process.platform === 'win32') cp.execFileSync('powershell', ['-NoProfile', '-Command', 'Expand-Archive -LiteralPath ' + ps(zip) + ' -DestinationPath ' + ps(dir) + ' -Force']); else cp.execFileSync('unzip', ['-o', zip, '-d', dir]);
      fs.unlinkSync(zip); flatten(dir);
    }
    const file = exeIn(dir); if (!file) throw new Error('No .exe found in the download.'); return { id: c.id, file, version: it.version };
  } catch (e) { try { fs.unlinkSync(tmp); } catch (x) { } throw e; } finally { cur = null; }
}
async function handle(url, q, req, res, { json, jbody }) {
  const u = url.split('?')[0];
  if (u === '/api/getengines/list') { try { return json(res, 200, await list(q.get('force') === '1')); } catch (e) { return json(res, 200, { items: [], error: String(e.message || e) }); } }
  if (u === '/api/getengines/status') return json(res, 200, status());
  if (u === '/api/getengines/download' && req.method === 'POST') { try { return json(res, 200, Object.assign({ ok: true }, await download(await jbody(req, 1e3)))); } catch (e) { return json(res, 200, { ok: false, error: String(e.message || e) }); } }
  return json(res, 404, { error: 'unknown' });
}
module.exports = { CATALOG, pickAsset, list, download, status, handle, flatten };
