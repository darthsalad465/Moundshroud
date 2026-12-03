// ChessApp server: serves the chess UI (web\), the Stockfish routes (lib\chess-sf.js) and your chess books (books\).
// Run:  node server.js     (it prints the address and opens your browser)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const PORT0 = +process.env.CHESSAPP_PORT || 47260, OLLAMA = { host: '127.0.0.1', port: 11434 };
const ROOT = path.resolve(__dirname);  /* canonical path at startup */
const WEB = path.join(ROOT, 'web'), BOOKS = process.env.CHESSAPP_BOOKS || path.join(ROOT, 'books');   // CHESSAPP_BOOKS: another books folder (tools/reader-check.js works on a throwaway copy)
const MUSIC = path.join(ROOT, 'music');   /* background music: music/<world id>/ and music/any/, see web/js/music.js */
try { fs.mkdirSync(BOOKS, { recursive: true }); } catch (e) { }   /* a fresh install has no books folder yet: start with an empty shelf */
const BOOKS_REAL = fs.realpathSync(BOOKS);  /* actual storage location */
let lastPing = 0; const pages = new Map(); let pagesSeen = false, emptySince = 0, spaceJob = null;   /* spaceJob: the Library's "make books smaller" run, one at a time */

const MIME = { '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.pdf': 'application/pdf', '.epub': 'application/epub+zip', '.ttf': 'font/ttf', '.woff': 'font/woff', '.woff2': 'font/woff2', '.wasm': 'application/wasm' , '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.oga': 'audio/ogg', '.opus': 'audio/ogg', '.m4a': 'audio/mp4', '.wav': 'audio/wav', '.flac': 'audio/flac', '.webm': 'audio/webm' };
const body = (req, limit = 1e6) => new Promise((ok, no) => { let t = '', n = 0; req.on('data', c => { n += c.length; if (n > limit) { no(new Error('too big')); req.destroy(); } else t += c; }); req.on('end', () => ok(t)); req.on('error', no); });
const jbody = async (req, limit) => { const t = await body(req, limit); return t ? JSON.parse(t) : {}; };
const json = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };

/* a browser page request gets the styled web/404.html; scripts, images and the API keep the plain text */
function notFound(req, res) {
  const f = path.join(WEB, '404.html');
  if (req && (req.headers.accept || '').includes('text/html') && fs.existsSync(f)) { res.writeHead(404, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-store' }); return fs.createReadStream(f).pipe(res); }
  res.writeHead(404); res.end('not found');
}

function serveFile(res, root, rel, req) {
  const f = path.normalize(path.join(root, rel)), inside = path.relative(root, f);       // must really be inside the folder
  if (String(rel).includes('\0') || inside.startsWith('..') || path.isAbsolute(inside) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return notFound(req, res);
  const size = fs.statSync(f).size, h = { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Accept-Ranges': 'bytes' };
  const m = req && req.headers.range ? /^bytes=(\d*)-(\d*)$/.exec(req.headers.range) : null;
  if (m && (m[1] !== '' || m[2] !== '')) {
    const a = m[1] === '' ? Math.max(0, size - +m[2]) : +m[1], b = m[1] === '' || m[2] === '' ? size - 1 : Math.min(+m[2], size - 1);
    if (a > b || a >= size) { res.writeHead(416, { 'Content-Range': 'bytes */' + size }); return res.end(); }
    res.writeHead(206, Object.assign(h, { 'Content-Range': 'bytes ' + a + '-' + b + '/' + size, 'Content-Length': b - a + 1 }));
    return fs.createReadStream(f, { start: a, end: b }).pipe(res);
  }
  h['Content-Length'] = size; res.writeHead(200, h); fs.createReadStream(f).pipe(res);
}

/* ---------- books: books\index.json (optional) + every file or folder you drop into books\ ---------- */
const BOOK_EXT = ['.pdf', '.html', '.htm', '.txt', '.epub'];
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'book';
const nice = s => s.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
/* A converted book can arrive as one  name.book.zip  in books\ : it is unpacked into its own folder on start, and the zip is moved to books\_removed\ */
function unpackBooks() {
  if (BOOKS != BOOKS_REAL) { console.error('Books folder storage changed. Unpacking stopped for security.'); return; }
  let ents = []; try { ents = fs.readdirSync(BOOKS); } catch (e) { return; }
  for (const n of ents.filter(x => /\.book\.zip$/i.test(x))) {
    const zip = path.join(BOOKS, n), dir = path.join(BOOKS, n.replace(/\.book\.zip$/i, ''));
    try {
      const cp = require('child_process');
      if (process.platform === 'win32') cp.execFileSync('powershell', ['-NoProfile', '-Command', 'Expand-Archive -LiteralPath "' + zip + '" -DestinationPath "' + dir + '" -Force'], { stdio: 'ignore' });
      else cp.execFileSync('unzip', ['-oq', zip, '-d', dir], { stdio: 'ignore' });
      const rm = path.join(BOOKS, '_removed'); fs.mkdirSync(rm, { recursive: true }); fs.renameSync(zip, path.join(rm, n));
      console.log('Unpacked book: ' + n);
    } catch (e) { console.log('Could not unpack ' + n + ': ' + e.message); }
  }
}
unpackBooks();

/* Library, best copy of a book: saved boards + the move lines that play under them, from books<folder>positions.json; read again only when the file changed */
const copyScore = o => Object.values(o || {}).reduce((s, p) => s + (p && p.fen && !p.interim ? 1 + Math.max(0, (p.lines || 0) - (p.bad || 0)) : 0), 0);
const scoreSeen = {};
function scoreOf(rel) { if (!rel.includes('/')) return 0; const f = path.join(BOOKS, rel.split('/')[0], 'positions.json'); try { const m = fs.statSync(f).mtimeMs, c = scoreSeen[f]; if (c && c.m === m) return c.s; const s = copyScore(JSON.parse(fs.readFileSync(f, 'utf8'))); scoreSeen[f] = { m, s }; return s; } catch (e) { return 0; } }
function coverOf(b) { if (b.cover || !b.path || !b.path.includes('/')) return {}; const d = b.path.split('/')[0]; try { return fs.statSync(path.join(BOOKS, d, 'images', 'cover.jpg')).isFile() ? { cover: d + '/images/cover.jpg' } : {}; } catch (e) { return {}; } }   // a folder book with imagescover.jpg shows it on its Library card
function listBooks() {
  let idx = []; try { const j = JSON.parse(fs.readFileSync(path.join(BOOKS, 'index.json'), 'utf8')); if (Array.isArray(j) && j.length <= 1000) idx = j; } catch (e) { }
  const out = [], have = new Set(), files = new Set();
  const exists = rel => { try { return fs.statSync(path.join(BOOKS, rel)).isFile(); } catch (e) { return false; } };
  for (const b of idx) {                                  // books described in index.json (same layout as Moundshroud: <id>/<file>)
    if (!b || !b.title) continue; const id = String(b.id || slug(b.title)), rel = b.path || (b.file ? (b.id ? b.id + '/' : '') + b.file : '');
    if (!rel || !exists(rel)) continue; out.push(Object.assign({ author: '', topic: 'Other', level: 'All levels', desc: '' }, b, { id, path: rel.replace(/\\/g, '/') })); have.add(id); files.add(rel.replace(/\\/g, '/'));
  }
  let ents = []; try { ents = fs.readdirSync(BOOKS, { withFileTypes: true }); } catch (e) { }
  for (const e of ents) {                                 // anything else in books\
    if (e.name === 'index.json' || e.name === 'names.json' || e.name.startsWith('.') || e.name.startsWith('_')) continue;
    if (e.isFile() && BOOK_EXT.includes(path.extname(e.name).toLowerCase())) { if (files.has(e.name)) continue; const id = slug(e.name); if (have.has(id)) continue; have.add(id); out.push({ id, title: nice(e.name), author: '', topic: 'My books', level: 'All levels', desc: '', path: e.name }); }
    else if (e.isDirectory()) {
      if (have.has(e.name)) continue; let sub = []; try { sub = fs.readdirSync(path.join(BOOKS, e.name)); } catch (x) { }
      const pick = sub.find(f => /\.html?$/i.test(f)) || sub.find(f => /\.pdf$/i.test(f)) || sub.find(f => /\.txt$/i.test(f)); if (!pick) continue;
      const rel = e.name + '/' + pick; if (files.has(rel)) continue; have.add(e.name); out.push({ id: e.name, title: nice(e.name), author: '', topic: 'My books', level: 'All levels', desc: '', path: rel });
    }
  }
  let names = {}; try { names = JSON.parse(fs.readFileSync(path.join(BOOKS, 'names.json'), 'utf8')) || {}; } catch (e) { }          // titles you typed in (Rename)
  const fileTitle = require('./lib/getbooks.js').fileTitle;   // a mislabelled download shows its file's own title (was = the listed title; the shelf moves it once)
  out.forEach(b => { const t = !names[b.id] && fileTitle(b); if (t) { b.was = b.title; b.title = t; } });
  return out.map(b => Object.assign(b, names[b.id] && names[b.id] !== b.title ? { was: b.title, title: names[b.id] } : {}, { type: path.extname(b.path).toLowerCase().slice(1), score: scoreOf(b.path) }, coverOf(b)));   // was: a renamed book also moves once to the folder its real title fits
}

const gameDirs = id => { id = String(id || '').replace(/[^A-Za-z0-9._\-]/g, ''); return id ? [path.join(BOOKS, id, 'games'), path.join(BOOKS, '_games')] : []; };
const pgnFile = n => /\.pgn$/i.test(n) && n !== 'famous.pgn';   // books\_games\famous.pgn is the shipped set: it is read at offsets by /api/games/find, never served whole
const shippedGames = require('./lib/games-shipped.js')(path.join(BOOKS, '_games'));
const onlineGames = require('./lib/games-online.js')(path.join(BOOKS, '_games'));
const hasGames = id => gameDirs(id).some(d => { try { return fs.readdirSync(d).some(pgnFile); } catch (e) { return false; } });
function gamesText(id) {   // the book's own game records and the shared ones, '' when none
  return gameDirs(id).map(d => { let f = []; try { f = fs.readdirSync(d); } catch (e) { } return f.filter(pgnFile).sort().map(n => { try { return fs.readFileSync(path.join(d, n), 'utf8'); } catch (e) { return ''; } }).join('\n\n'); }).filter(Boolean).join('\n\n');
}

/* ---------- files for the offline package: every file under web\(the service worker saves them all) ---------- */
function precacheList() {
  const urls = ['/']; let total = 0, newest = 0;
  (function walk(dir, rel) {
    let ents = []; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { }
    for (const e of ents) {
      if (e.name.startsWith('.')) continue;
      if (e.isDirectory()) walk(path.join(dir, e.name), rel + e.name + '/');
      else if (rel + e.name !== 'precache.json' && rel + e.name !== 'sw.js') { urls.push('/web/' + rel + e.name); try { const s = fs.statSync(path.join(dir, e.name)); total += s.size; newest = Math.max(newest, s.mtimeMs); } catch (x) { } }
    }
  })(WEB, '');
  return { version: total + '-' + Math.round(newest), urls };
}
/* node server.js --build  writes web\precache.json and books\books.json, so a plain web host (no Node) can serve the app */
function buildStatic() {
  fs.mkdirSync(BOOKS, { recursive: true });
  fs.writeFileSync(path.join(WEB, 'precache.json'), JSON.stringify(precacheList()));
  const books = listBooks(); fs.writeFileSync(path.join(BOOKS, 'books.json'), JSON.stringify({ books }));
  console.log('Wrote web/precache.json (' + precacheList().urls.length + ' files) and books/books.json (' + books.length + ' books).');
}
if (process.argv.includes('--build')) { buildStatic(); process.exit(0); }

const lan = require('./lib/lan.js').fromEnv((rq, rs) => server.emit('request', rq, rs));   /* same-network play, off by default; requests from other devices are filtered in lan.gate */
/* a request from this PC must come from the app's own page, a typed address or a tool (Leif, Nov 14: saved keys stay safe). A web page in another tab may not write a book, switch LAN play on or call the API, and a site that points its own name at 127.0.0.1 gets nothing. No Origin header = a tool. Other devices are filtered in lan.gate. */
const foreign = req => { if (!require('./lib/lan.js').isLocal(req.socket.remoteAddress)) return false; const h = req.headers, host = String(h.host || '').toLowerCase(), p = req.socket.localPort === 80 ? '' : ':' + req.socket.localPort, site = h['sec-fetch-site'], dest = h['sec-fetch-dest'], path = new URL(req.url, 'http://x').pathname, api = /^\/api\//.test(path), mine = api || path === '/bench';   /* path = the one the routes below use, so /./api/ is no way round */
  return (host !== '127.0.0.1' + p && host !== 'localhost' + p) || (h.origin != null && h.origin !== 'http://' + host) || (mine && site != null && site !== 'same-origin' && site !== 'none')
    || (mine && site !== 'none' && dest != null && dest !== (api ? 'empty' : 'document')); };   /* the app calls its API from its own code and opens the bench as a page: a picture, frame or link inside a book reaches neither */
const server = http.createServer(async (req, res) => {
  try {
    if (foreign(req)) { res.writeHead(403, { 'Content-Type': 'text/plain' }); return res.end('forbidden'); }
    if (lan.gate(req, res, json, jbody)) return;
    const u = new URL(req.url, 'http://x'), url = u.pathname, q = u.searchParams;
    if (url === '/' || url === '/index.html') return serveFile(res, WEB, 'index.html', req);
    if (url === '/web/precache.json') return json(res, 200, precacheList());
    if (url.split('?')[0] === '/bench') return serveFile(res, ROOT, 'tools/scan-bench.html', req);   /* scanner test bench, see tools/scan-bench.html */
    if (url === '/books/books.json') return json(res, 200, { books: listBooks() });
    if (req.method === 'GET' && url.startsWith('/web/')) { let rel = ''; try { rel = decodeURIComponent(url.slice(5)); } catch (e) { res.writeHead(400); return res.end('bad path'); } return serveFile(res, WEB, rel, req); }
    if (url === '/api/music') { const folders = {}, AUD = /\.(mp3|ogg|oga|opus|m4a|wav|flac|webm)$/i; (function walk(dir, rel, top) { let ents = []; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { } for (const e of ents) { if (e.name.startsWith('.')) continue; const r = rel + e.name; if (e.isDirectory()) walk(path.join(dir, e.name), r + '/', top || e.name.toLowerCase()); else if (AUD.test(e.name)) (folders[top || 'any'] = folders[top || 'any'] || []).push({ url: '/music/' + r.split('/').map(encodeURIComponent).join('/'), name: e.name }); } })(MUSIC, '', ''); return json(res, 200, { folders }); }
    if (req.method === 'GET' && url.startsWith('/music/')) { let rel = ''; try { rel = decodeURIComponent(url.slice(7)); } catch (e) { res.writeHead(400); return res.end('bad path'); } return serveFile(res, MUSIC, rel, req); }
    if (req.method === 'GET' && url.startsWith('/books/')) { let rel = ''; try { rel = decodeURIComponent(url.slice(7)); } catch (e) { res.writeHead(400); return res.end('bad path'); } if (!/\.pdf$/i.test(rel)) res.setHeader('Content-Security-Policy', "script-src 'none'; form-action 'none'");   /* a book page is outside text: it may not run script or post a form in the app's address, also when opened in its own tab (the reader works on it from the app page, which still may). PDFs go to the browser's own viewer. */
      return serveFile(res, BOOKS, rel, req); }
    if (url === '/sw.js') { const f = path.join(WEB, 'sw.js'); if (!fs.existsSync(f)) { res.writeHead(404); return res.end('not found'); } res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Service-Worker-Allowed': '/', 'Cache-Control': 'no-store' }); return fs.createReadStream(f).pipe(res); }
    if (url === '/api/ext/news') { try { return json(res, 200, await require('./lib/news.js').news(q.get('force') === '1')); } catch (e) { return json(res, 200, { items: [], failed: true }); } }
    if (url.split('?')[0] === '/api/ping') { lastPing = Date.now(); const pid = q.get('id'); if (pid) { pages.set(pid, Date.now()); pagesSeen = true; emptySince = 0; } return json(res, 200, { ok: true }); }
    if (url.split('?')[0] === '/api/bye') { pages.delete(q.get('id') || ''); res.writeHead(204); return res.end(); }   /* a page was closed (sendBeacon) */
    if (url === '/api/books') return json(res, 200, { books: listBooks().map(b => Object.assign(b, { games: hasGames(b.id) })), dir: BOOKS });
    if (url === '/api/books/games') {   /* game records (PGN) for the linker: books\<id>\games\*.pgn plus books\_games\*.pgn, as one text; 404 when there are none */
      const t = gamesText(q.get('id')); if (!t) { res.writeHead(404); return res.end('no game records'); }
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(t);
    }
    if (url === '/api/games/stats') { const s = shippedGames.stats(); return s ? json(res, 200, Object.assign(s, { online: onlineGames.enabled(), token: !!process.env.CHESSAPP_LICHESS_TOKEN })) : json(res, 404, { error: 'no shipped games' }); }   /* counts per tier (famous = shipped, full = next to the app), and whether the online lookup is on and the server holds a Lichess token */
    if (url === '/api/games/find') {   /* the games whose two surnames both appear in ?names= (year within 1 when ?year=): tier 1 (books/_games/famous.pgn.gz) then tier 2 (books/_games/full/, when present), best-ranked first, at most 10000; gzip when the browser accepts it */
      let b = {}; if (req.method === 'POST') { try { b = await jbody(req, 8e6); } catch (e) { res.writeHead(400); return res.end('bad body'); } }   // POST { names, groups: [window key strings] } for a whole book; GET ?names= for a few names
      const groups = Array.isArray(b.groups) ? b.groups.slice(0, 20000).map(g => String(g).slice(0, 2000)) : null;
      /* Nov 18: the lookup runs on another thread and the answer is packed off this thread too. Before, this one request stopped the whole program for seconds (15 s for one book on the laptop): no page, picture or other book was answered while a converted book opened. */
      const r = await shippedGames.findAsync(String(b.names || q.get('names') || '').slice(0, 100000), +(b.year || q.get('year')) || 0, 0, groups); if (!r || !r.text) { res.writeHead(404); return res.end('no games'); }
      const h = { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Games-Total': String(r.total), 'X-Games-Returned': String(r.returned), 'X-Games-Tier1': String(r.tier1), 'X-Games-Tier2': String(r.tier2) };
      if (/\bgzip\b/.test(req.headers['accept-encoding'] || '')) { const z = await new Promise(ok => require('zlib').gzip(r.text, (e, out) => ok(e ? null : out))); if (z) { h['Content-Encoding'] = 'gzip'; res.writeHead(200, h); return res.end(z); } }
      res.writeHead(200, h); return res.end(r.text);
    }
    if (url === '/api/games/online') {   /* master games that reached the position ?fen= (Lichess masters explorer; ?white= ?black= ?names= ?year= pick among them), cached in books\_games\online\; 503 = switched off (CHESSAPP_ONLINE_GAMES=0), 404 = none found */
      if (!onlineGames.enabled()) { res.writeHead(503); return res.end('online lookup is off'); }
      const r = await onlineGames.lookup({ fen: q.get('fen'), white: q.get('white'), black: q.get('black'), names: String(q.get('names') || '').slice(0, 20000), year: +q.get('year') || 0, token: req.headers['x-lichess-token'] });
      if (!r.text) { res.writeHead(r.status === 401 || r.status === 403 ? 503 : 404); return res.end('no games'); }
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Games-Requests': String(r.requests) }); return res.end(r.text);
    }
    if (url.split('?')[0] === '/api/books/add' && req.method === 'POST') {   /* "Add books" in the Library: a file picked on the page is saved into books\ */
      try {
        const q = new URL(req.url, 'http://x').searchParams; let name = path.basename(String(q.get('name') || '')).replace(/[^A-Za-z0-9._ \-()]/g, '_').replace(/^\.+/, '');
        const ext = path.extname(name).toLowerCase(); if (!name || !BOOK_EXT.includes(ext)) return json(res, 400, { error: 'Only PDF, EPUB, HTML and text files can be added.' });
        let f = path.join(BOOKS, name), n = 1; while (fs.existsSync(f)) { f = path.join(BOOKS, path.basename(name, ext) + ' (' + (++n) + ')' + ext); }
        fs.mkdirSync(BOOKS, { recursive: true }); let size = 0, bad = false; const out = fs.createWriteStream(f);
        req.on('data', c => { size += c.length; if (size > 400e6 && !bad) { bad = true; out.destroy(); req.destroy(); try { fs.unlinkSync(f); } catch (e) { } } });
        req.pipe(out); out.on('finish', () => { if (!bad) json(res, 200, { ok: true, file: path.basename(f), size }); }); out.on('error', e => { try { json(res, 500, { error: String(e.message) }); } catch (e2) { } });
        return;
      } catch (e) { return json(res, 400, { error: String(e.message || e) }); }
    }
    if ((url === '/api/books/rename' || url === '/api/books/remove') && req.method === 'POST') {   /* Library: rename a book's title, or take a book off the shelf (moved to books\_removed\, never deleted) */
      try {
        const r = await jbody(req, 2e4), b = listBooks().find(x => x.id === r.id); if (!b) return json(res, 400, { error: 'unknown book' });
        const nf = path.join(BOOKS, 'names.json'); let names = {}; try { names = JSON.parse(fs.readFileSync(nf, 'utf8')) || {}; } catch (e) { }
        if (url === '/api/books/rename') { const t = String(r.title || '').replace(/\s+/g, ' ').trim().slice(0, 140); if (!t) return json(res, 400, { error: 'Type a name first.' }); names[b.id] = t; fs.writeFileSync(nf, JSON.stringify(names, null, 1)); return json(res, 200, { ok: true, title: t }); }
        const first = b.path.split('/')[0], isDir = b.path.includes('/'), src = path.join(BOOKS, first); if (!src.startsWith(BOOKS) || !fs.existsSync(src)) return json(res, 400, { error: 'file not found' });
        const dir = path.join(BOOKS, '_removed'); fs.mkdirSync(dir, { recursive: true }); let dst = path.join(dir, first), n = 1; while (fs.existsSync(dst)) dst = path.join(dir, path.basename(first, isDir ? '' : path.extname(first)) + ' (' + (++n) + ')' + (isDir ? '' : path.extname(first)));
        fs.renameSync(src, dst); delete names[b.id]; try { fs.writeFileSync(nf, JSON.stringify(names, null, 1)); } catch (e) { }
        return json(res, 200, { ok: true, movedTo: path.relative(BOOKS, dst) });
      } catch (e) { return json(res, 400, { error: String(e.message || e) }); }
    }
    if (url === '/api/books/space') {   /* Library "Space". GET: the size of every book folder and of what sits in books\_removed\, and the running job. POST {shrink:[shelf folder names], gone:[removed folder names]}: only in the books the user ticked, or {auto:1} from the app's own switch (Leif, Nov 15: "seamlessly ... autocompressing" is good): every book not done yet (books\_space.json remembers the done ones). Every picture that is grey but saved as colour is saved again as a grey PNG (lib/png-grey.js: the same pixels, read back before the old file is replaced), one picture at a time; {stop:1} ends it; {restore:name} moves a removed book back onto the shelf. Nothing is deleted. */
      try {
        const RM = path.join(BOOKS, '_removed'), kids = d => { try { return fs.readdirSync(d, { withFileTypes: true }).filter(e => !e.name.startsWith('.')); } catch (e) { return []; } };
        const size = f => { let n = 0; try { const s = fs.lstatSync(f); if (s.isFile()) n = s.size; else if (s.isDirectory()) for (const e of kids(f)) n += size(path.join(f, e.name)); } catch (e) { } return n; };   // shortcut: walks the folder on each open (about a second for 5 GB), cache it if the shelf grows past that
        const shelfDirs = () => kids(BOOKS).filter(e => e.isDirectory() && !e.name.startsWith('_')).map(e => e.name), gone = () => kids(RM).filter(e => (e.isDirectory() || e.isFile()) && !/\.book\.zip$/i.test(e.name));
        if (req.method === 'POST') {
          const r = await jbody(req, 2e4);
          if (r.stop) { if (spaceJob && spaceJob.run) spaceJob.stop = true; return json(res, 200, { ok: true }); }
          if (r.restore != null) {
            const e = typeof r.restore === 'string' && gone().find(x => x.name === r.restore); if (!e) return json(res, 400, { error: 'That book is not in the removed folder any more.' });   // only a name read from the folder itself: no path can be typed in
            if (spaceJob && spaceJob.run) return json(res, 400, { error: 'Books are being made smaller right now. Put it back when that is done.' });
            const dst = path.join(BOOKS, e.name); if (fs.existsSync(dst)) return json(res, 400, { error: 'A book with that name is already on the shelf.' });
            fs.renameSync(path.join(RM, e.name), dst); return json(res, 200, { ok: true });
          }
          if ((r.shrink || r.gone || r.auto) && spaceJob && spaceJob.run) { if (r.auto !== 1) return json(res, 400, { error: 'Books are being made smaller right now. Press it again when that is done.' }); spaceJob.again = true; return json(res, 200, { ok: true, job: spaceJob }); }   // nothing is dropped without a word: a ticked run is refused in plain words, the automatic pass runs once more after this run
          if (r.shrink || r.gone || r.auto) {
            if (BOOKS != BOOKS_REAL) return json(res, 400, { error: 'The books folder points somewhere else. Nothing was changed.' });
            const want = a => Array.isArray(a) ? a.filter(x => typeof x === 'string') : [], ws = want(r.shrink), wg = want(r.gone), all = r.auto === 1;   // a ticked name counts only when the folder itself lists it: no path can be typed in. auto (Leif, Nov 15: the app's own switch, on by default): every book not done yet
            const pick = a => shelfDirs().filter(n => a || ws.includes(n)).map(n => path.join(BOOKS, n)).concat(gone().filter(e => e.isDirectory() && (a || wg.includes(e.name))).map(e => path.join(RM, e.name))), dirs = pick(all);
            if (!dirs.length) return all ? json(res, 200, { ok: true, job: spaceJob }) : json(res, 400, { error: 'Tick a book first.' });
            const SF = path.join(BOOKS, '_space.json'), seen = () => { try { return JSON.parse(fs.readFileSync(SF, 'utf8')) || {}; } catch (e) { return {}; } };   // books already made smaller: folder -> its pictures as "count:bytes" (a name with _ in front is never a book on the shelf)
            const mark = d => { let n = 0, b = 0; const w = f => { for (const e of kids(f)) { const p = path.join(f, e.name); if (e.isDirectory()) w(p); else if (/\.png$/i.test(e.name)) { n++; try { b += fs.statSync(p).size; } catch (x) { } } } }; w(d); return n + ':' + b; };
            const last = spaceJob, j = spaceJob = { run: true, auto: all, name: '', left: dirs.length, done: 0, files: 0, before: 0, after: 0, changed: 0, stop: false };
            (async () => { try { const P = require('./lib/png-grey.js');
              for (let list = dirs, auto = all; ; auto = true, list = pick(true), j.left = list.length) {   // an automatic pass asked for meanwhile (a new book) runs right after this one
              for (const d of list) { if (j.stop) break; const k = path.relative(BOOKS, d).split(path.sep).join('/'), b0 = j.before, a0 = j.after, c0 = j.changed;
                if (auto && (fs.existsSync(path.join(d, '.converting')) || seen()[k] === mark(d))) { j.left--; await new Promise(ok => setImmediate(ok)); continue; }   // being converted right now, or the same pictures as after its last run: nothing is read
                j.name = path.basename(d); let s = null;
                try { s = await P.shrinkBook(d, { stop: () => j.stop, step: s => { j.done = s.done; j.files = s.files; j.before = b0 + s.before; j.after = a0 + s.after; j.changed = c0 + s.changed; } }); } catch (e) { }
                if (s && !j.stop && !s.fail && s.done === s.files) try { const m = seen(); m[k] = mark(d); fs.writeFileSync(SF, JSON.stringify(m)); } catch (e) { }   // done as a whole: the automatic pass skips it from now on (a picture that could not be read or swapped = it is tried again). shortcut: a picture that fails every time makes its book be read again on each app start, give up after a few tries if that ever shows
                j.left--; }
              if (!j.again || j.stop) break; j.again = false; }
              } finally { j.run = false; if (all && !j.changed && spaceJob === j) spaceJob = last; } })().catch(() => { });   // whatever goes wrong, the run ends: a stuck run would block every later one. An automatic pass that found nothing leaves no trace
          }
          return json(res, 200, { ok: true, job: spaceJob });
        }
        if (q.get('job')) return json(res, 200, { ok: true, job: spaceJob });   // the light question while a run is on: no folder is measured
        return json(res, 200, { ok: true, books: shelfDirs().map(n => ({ name: n, bytes: size(path.join(BOOKS, n)) })), loose: kids(BOOKS).filter(e => e.isFile()).reduce((s, e) => s + size(path.join(BOOKS, e.name)), 0), removed: gone().map(e => ({ name: e.name, dir: e.isDirectory(), bytes: size(path.join(RM, e.name)) })), job: spaceJob });
      } catch (e) { console.log('books/space: ' + (e.message || e)); return json(res, 400, { error: 'That did not work. If a book is open in another program, close it and try again.' }); }
    }
    if (url.split('?')[0] === '/api/books/convsave' && req.method === 'POST') {   /* In-app "Convert to HTML": the finished book is written into a NEW folder under books\ (nothing existing is touched): start=1 makes the folder, then each file, index.html last (done=1) */
      try {
        const q = new URL(req.url, 'http://x').searchParams;
        if (q.get('start')) { const kind = q.get('kind') === 'text' ? 'text' : 'ocr', base = slug(q.get('name') || 'book') + '-' + kind; let id = base, n = 1; if (kind !== 'text') while (fs.existsSync(path.join(BOOKS, id))) id = base + '-' + (++n);   /* text-layer books (exact, no scans to protect) are written again into the same folder */ fs.mkdirSync(path.join(BOOKS, id, 'images'), { recursive: true }); fs.writeFileSync(path.join(BOOKS, id, '.converting'), ''); return json(res, 200, { ok: true, id }); }
        const id = String(q.get('id') || '').replace(/[^A-Za-z0-9._\-]/g, ''), dir = path.join(BOOKS, id), file = String(q.get('file') || '');
        if (!id || !fs.existsSync(path.join(dir, '.converting'))) return json(res, 400, { error: 'unknown conversion' });
        if (!/^(index\.html|positions\.json|images\/[A-Za-z0-9._\-]+\.(png|svg)|images\/cover\.jpg)$/.test(file)) return json(res, 400, { error: 'bad file name' });
        const chunks = []; let size = 0, bad = false;
        req.on('data', c => { size += c.length; if (size > 60e6) { bad = true; req.destroy(); } else chunks.push(c); });
        req.on('end', () => {
          if (bad) return;
          try {
            fs.writeFileSync(path.join(dir, file), Buffer.concat(chunks));
            if (q.get('done')) { fs.unlinkSync(path.join(dir, '.converting')); const t = (String(q.get('title') || '').replace(/\s+/g, ' ').trim() + (/-text$/.test(id) && !/\(text\)\s*$/i.test(q.get('title') || '') ? ' (text)' : '')).slice(0, 140); if (t) { const nf = path.join(BOOKS, 'names.json'); let names = {}; try { names = JSON.parse(fs.readFileSync(nf, 'utf8')) || {}; } catch (e) { } names[id] = t; fs.writeFileSync(nf, JSON.stringify(names, null, 1)); } }
            json(res, 200, { ok: true });
          } catch (e) { json(res, 500, { error: String(e.message || e) }); }
        });
        return;
      } catch (e) { return json(res, 400, { error: String(e.message || e) }); }
    }
    if (url === '/api/books/cover' && req.method === 'POST') {   /* a cover picture for a book that has none (Library > a book > Make a cover picture): adds imagescover.jpg to an EXISTING folder, never replaces one, touches nothing else */
      try {
        const id = String(q.get('id') || '').replace(/[^A-Za-z0-9._-]/g, ''), dir = path.join(BOOKS, id);
        if (!id || id.startsWith('_') || id.startsWith('.') || !fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return json(res, 400, { error: 'unknown book' });
        const chunks = []; let size = 0, bad = false;
        req.on('data', c => { size += c.length; if (size > 3e6) { bad = true; req.destroy(); } else chunks.push(c); });
        req.on('end', () => {
          if (bad) return;
          try {
            const buf = Buffer.concat(chunks), f = path.join(dir, 'images', 'cover.jpg');
            if (buf.length < 200 || buf[0] !== 0xFF || buf[1] !== 0xD8 || buf[2] !== 0xFF) return json(res, 400, { error: 'not a JPEG picture' });
            if (fs.existsSync(f)) return json(res, 200, { ok: true, had: true });
            fs.mkdirSync(path.join(dir, 'images'), { recursive: true }); fs.writeFileSync(f, buf); json(res, 200, { ok: true });
          } catch (e) { json(res, 500, { error: String(e.message || e) }); }
        });
        return;
      } catch (e) { return json(res, 400, { error: String(e.message || e) }); }
    }
    if (url === '/api/books/report' && req.method === 'POST') {   /* "Report a mistake" in the book reader: kept in books\<id>\reports.json */
      try { const r = await jbody(req, 2e4), id = String(r.book || '').replace(/[^A-Za-z0-9._\-]/g, ''); if (!id || !fs.existsSync(path.join(BOOKS, id))) return json(res, 400, { error: 'unknown book' }); const f = path.join(BOOKS, id, 'reports.json'); let a = []; try { a = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { } a.push(r); fs.writeFileSync(f, JSON.stringify(a.slice(-2000), null, 1)); return json(res, 200, { ok: true }); } catch (e) { return json(res, 400, { error: String(e.message || e) }); }
    }
    if (url === '/api/translate/packs') {   /* Translate: offline language packs (Firefox Translations models, downloaded when asked for, into data\translate-models\) */
      const T = require('./lib/translate-offline');
      try {
        if (req.method === 'POST') { const r = await jbody(req); if (r.action === 'remove') return json(res, 200, { ok: T.remove(r.from) }); return json(res, 200, T.get(r.from)); }
        if (q.get('from')) return json(res, 200, Object.assign({ ok: true }, await T.status(q.get('from'), q.get('ask') === '1')));
        return json(res, 200, { ok: true, installed: T.installed() });
      } catch (e) { return json(res, 200, { ok: false, error: String(e.message || e) }); }
    }
    if (url === '/api/translate/offline' && req.method === 'POST') { try { const r = await jbody(req, 4e6); return json(res, 200, { ok: true, out: await require('./lib/translate-offline').translate(r.from, r.texts) }); } catch (e) { return json(res, 200, { ok: false, error: String(e.message || e) }); } }
    if (url === '/api/books/translation') {   /* Translate in the reader: each translated paragraph saved once, in books\_translations\<book>\<pair>.json */
      const clean = s => String(s || '').replace(/[^A-Za-z0-9._\-]/g, ''), dir = id => path.join(BOOKS, '_translations', id);
      if (req.method === 'POST') {
        try {
          const r = await jbody(req, 8e6), id = clean(r.book), pair = clean(r.pair); if (!id || !/^[a-z]{2,3}-en$/.test(pair)) return json(res, 400, { error: 'bad book or language' });
          const f = path.join(dir(id), pair + '.json'); let cur = {}; try { cur = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { }
          const add = r.items && typeof r.items === 'object' ? r.items : {}; for (const k of Object.keys(add).slice(0, 5000)) if (add[k] && typeof add[k].r === 'string' && add[k].r.length < 20000) cur[k] = { r: add[k].r, e: String(add[k].e || '').slice(0, 20) };
          fs.mkdirSync(dir(id), { recursive: true }); fs.writeFileSync(f, JSON.stringify(cur)); return json(res, 200, { ok: true, count: Object.keys(cur).length });
        } catch (e) { return json(res, 400, { error: String(e.message || e) }); }
      }
      const id = clean(q.get('book')), pair = clean(q.get('pair')); let items = {}; try { items = JSON.parse(fs.readFileSync(path.join(dir(id), pair + '.json'), 'utf8')); } catch (e) { }
      return json(res, 200, { items });
    }
    if (url === '/api/books/positions' && req.method === 'POST') {   /* "Scan diagrams": the positions read from a book's pictures and the scanner's templates, kept in books\<id>\positions.json and scanmodel.json */
      try {
        const r = await jbody(req, 4e6), id = String(r.book || '').replace(/[^A-Za-z0-9._\-]/g, ''); if (!id || !fs.existsSync(path.join(BOOKS, id))) return json(res, 400, { error: 'unknown book' });
        const f = path.join(BOOKS, id, 'positions.json'); let cur = {}; try { cur = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { }
        const add = r.positions && typeof r.positions === 'object' ? r.positions : {};
        for (const k of Object.keys(add)) { if (!cur[k] || cur[k].by === 'scan' || (add[k] && add[k].by === 'user')) cur[k] = add[k]; }          // positions typed in by hand are never overwritten by a scan
        fs.writeFileSync(f, JSON.stringify(cur, null, 1));
        if (r.model) fs.writeFileSync(path.join(BOOKS, id, 'scanmodel.json'), JSON.stringify(r.model));
        return json(res, 200, { ok: true, count: Object.keys(cur).length });
      } catch (e) { return json(res, 400, { error: String(e.message || e) }); }
    }
    if (url === '/api/getbooks/catalog') return json(res, 200, { items: require('./lib/getbooks').catalog(), sites: require('./lib/getbooks').siteNames() });
    if (url === '/api/getbooks/more') { try { return json(res, 200, await require('./lib/getbooks').moreList(q.get('force') === '1')); } catch (e) { return json(res, 200, { items: [], notes: [String(e.message || e)] }); } }
    if (url === '/api/getbooks/search') { try { return json(res, 200, Object.assign({ ok: true }, await require('./lib/getbooks').searchArchive(q.get('q'), q.get('page'), { freeOnly: q.get('free') === '1' }))); } catch (e) { return json(res, 200, { ok: false, items: [], total: 0, error: 'Could not search the Internet Archive (no internet?). ' + String(e.message || e) }); } }
    if (url === '/api/getbooks/all') {   // &stream=1: one JSON line per site as it answers ({ part }), then the full result line
      const st = q.get('stream') === '1', o = { freeOnly: q.get('free') === '1', tr: q.get('tr') === '1', list: q.getAll('l').slice(0, 50), sites: q.getAll('s').slice(0, 20), only: q.getAll('only').slice(0, 40), page: q.get('page') };
      if (st) { res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' }); o.onPart = p => res.write(JSON.stringify({ part: p }) + '\n'); }
      let r; try { r = Object.assign({ ok: true }, await require('./lib/getbooks').searchAll(q.get('q'), o)); } catch (e) { r = { ok: false, items: [], notes: [], error: 'Could not search (no internet?). ' + String(e.message || e) }; }
      if (st) { res.end(JSON.stringify(r) + '\n'); return; } return json(res, 200, r);
    }
    if (url === '/api/getbooks/free') { try { return json(res, 200, { ok: true, copy: await require('./lib/getbooks').findFree(q.get('title'), q.get('author')) }); } catch (e) { return json(res, 200, { ok: false, copy: null }); } }   /* "Find free copy" for a borrow-only book */
    if (url === '/api/getbooks/external') return json(res, 200, { items: require('./lib/getbooks').externalLinks(q.get('q'), q.getAll('s').slice(0, 20).map(s => (s.match(/^(?:https?:\/\/)?(?:www\.)?([^\/]+)/i) || [])[1]).filter(Boolean)) });   /* "Search in your browser": each site's own search page */
    if (url === '/api/getbooks/files') { try { return json(res, 200, Object.assign({ ok: true }, await require('./lib/getbooks').listBooks({ archive: q.get('archive'), web: q.get('web') }))); } catch (e) { return json(res, 200, { ok: false, books: [], error: String(e.message || e) }); } }   /* books inside one result */
    if (url === '/api/getbooks/status') return json(res, 200, require('./lib/getbooks').status());
    if (url === '/api/getbooks/cancel' && req.method === 'POST') return json(res, 200, { ok: require('./lib/getbooks').cancel() });
    if (url === '/api/getbooks/download' && req.method === 'POST') { try { const r = await require('./lib/getbooks').download(await jbody(req)); return json(res, 200, Object.assign({ ok: true }, r)); } catch (e) { return json(res, 200, { ok: false, error: String(e.message || e) }); } }
    if (url.startsWith('/api/sf/') || url.startsWith('/api/study/')) return require('./lib/chess-sf').handle(url, q, req, res, { json, jbody });
    if (url.startsWith('/api/getengines/')) return require('./lib/getengines').handle(url, q, req, res, { json, jbody });
    if (url.startsWith('/api/match/')) return require('./lib/matchlab').handle(url, q, req, res, { json, jbody });
    /* optional: the AI coach and bot chat talk to Ollama if it is running */
    if (url === '/api/tags') return http.get({ ...OLLAMA, path: '/api/tags' }, r => { let b = ''; r.on('data', c => b += c); r.on('end', () => { try { const j = JSON.parse(b); json(res, 200, { ollama: true, models: (j.models || []).map(m => ({ name: m.name, size: m.size })) }); } catch (e) { json(res, 200, { ollama: true, models: [] }); } }); }).on('error', () => json(res, 200, { ollama: false, models: [] }));
    if (url === '/api/chat' && req.method === 'POST') {
      const payload = await body(req);
      const pr = http.request({ ...OLLAMA, path: '/api/chat', method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } }, r => { res.writeHead(r.statusCode, { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store' }); r.pipe(res); });
      pr.on('error', e => { if (!res.headersSent) json(res, 503, { error: 'Ollama is not running (' + e.message + ')' }); else res.end(); });
      res.on('close', () => pr.destroy()); return pr.end(payload);
    }
    notFound(req, res);
  } catch (e) { if (!res.headersSent) json(res, 500, { error: String(e.message || e) }); else res.end(); }
});

try { require('./lib/chess-sf').setActive(() => !process.env.CHESSAPP_NOSTUDY && Date.now() - lastPing < 90000); } catch (e) { console.log('chess-sf not loaded:', e.message); }   // CHESSAPP_NOSTUDY=1: a tool's own server (a convert or scan queue) never starts the background study: its page pings like a reader's, and the engine cost every step about 370 MB and a thread (Nov 19, the laptop has no memory to spare)
const stop = () => process.exit(0);                       // chess-sf.js kills Stockfish on exit
/* Close the black window when the last ChessApp page is closed. Each page pings with its own id every 20 s and says "bye" when it closes.
   No pages for 10 s (covers Ctrl+F5) => exit. A page that crashed without saying bye is dropped after 5 minutes without a ping.
   Nothing happens until the first page has pinged. Set CHESSAPP_KEEP=1 to keep the server running always. */
if (!process.env.CHESSAPP_KEEP) setInterval(() => {
  const now = Date.now(); pages.forEach((t, id) => { if (now - t > 300000) pages.delete(id); });
  if (!pagesSeen || pages.size) { emptySince = 0; return; }
  if (!emptySince) emptySince = now; else if (now - emptySince > 10000) { console.log('All Fianchetto pages are closed. Stopping.'); stop(); }
}, 2000);
process.on('SIGINT', stop); process.on('SIGTERM', stop);
/* try PORT0, then the next ports up, if something else is already using it; then open the browser */
let tries = 30;
server.on('error', e => { if (e.code === 'EADDRINUSE' && tries-- > 0) { port++; server.listen(port, '127.0.0.1'); } else { console.error('Could not start:', e.message); process.exit(1); } });
server.on('listening', () => {
  const url = 'http://127.0.0.1:' + server.address().port; console.log('Fianchetto running at ' + url + '  (Ctrl+C to stop)');
  if (!process.env.CHESSAPP_NOOPEN && process.platform === 'win32') { try { require('child_process').exec('start "" ' + url); } catch (e) { } }
});
let port = PORT0; server.listen(port, '127.0.0.1');
