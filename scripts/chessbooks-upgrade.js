// Upgrades the Chess books shelf (nomad/chessbooks) so every kept book shows its board pictures.
//   node scripts/chessbooks-upgrade.js plan          asks the Internet Archive which books have a scanned PDF; prints keep / replace / delete, writes data/chessbooks-plan.json
//   node scripts/chessbooks-upgrade.js add           adds the 12 public-domain books from Leif's Fianchetto catalog that the shelf lacks
//   node scripts/chessbooks-upgrade.js scan          swaps each text-only Internet Archive book for its scanned PDF (the _bw.pdf when there is one)
//   node scripts/chessbooks-upgrade.js fix           fetches the pictures the old downloader left out (it stopped at 150 per book)
//   node scripts/chessbooks-upgrade.js fen           draws a board for every FEN line in a book (Checkmates for Three / Four Pieces)
//   node scripts/chessbooks-upgrade.js delete --yes  deletes the books the plan lists for deletion (run only after the user approved the list)
// Safety: downloads go to <file>.part and are renamed only when complete; index.json changes only after that, written whole (tmp + rename);
// nothing is downloaded when C: would drop below 50 GB free; only books published in 1930 or earlier are fetched from the Internet Archive.
'use strict';
const fs = require('fs'), path = require('path'), https = require('https'), http = require('http');
const ROOT = path.join(__dirname, '..'), DIR = process.env.CHESSBOOKS_DIR || path.join(ROOT, 'nomad', 'chessbooks'), IDX = path.join(DIR, 'index.json');
const DATA = process.env.MOUNDSHROUD_DATA ? path.resolve(process.env.MOUNDSHROUD_DATA) : path.join(ROOT, 'data'), PLAN = path.join(DATA, 'chessbooks-plan.json');
const MIN_FREE = 50e9, GUT = 'https://gutenberg.pglaf.org', UA = 'Moundshroud-chessbooks/1.0';
const OFF_TOPIC = ['ia-japanesechesssho00suzurich', 'ia-chancellorchess00fost', 'ia-warchessorgameof00rich', 'ia-chessplayingcard00culi', 'ia-gamesancientorie00falkuoft'];
const DUPLICATE = { 'pg-55278': 'ia-chessgeneralship00younrich' };   // the Gutenberg text of Chess Generalship; the shelf keeps the scan
const NEW_TITLES = ['My System', "Lasker's Manual of Chess", 'Modern Ideas in Chess', 'My Chess Career', 'My Best Games of Chess 1908-1923', 'Chess Studies (Endings)', '1414 Fins de Partie (French)', '500 Endspielstudien (German)', 'Theorie und Praxis der Endspiele (German)', 'Dreihundert Schachpartien (German)', 'Die Meister des Schachbretts (German)'];
const GUT_NEW = [{ num: '4656', title: 'Checkmates for Four Pieces', author: 'William Brett Fishburne', level: 'Beginner', topic: 'Problems', desc: 'Short checkmate problems using four pieces, a step up from the three-piece set. Every position is drawn as a board.' }];

/* ---------- small pure helpers (tests/chessbooks-upgrade-test.js) ---------- */
const freeBytes = (dir = DIR) => { const s = fs.statfsSync(dir); return s.bavail * s.bsize; };
function guard(need, free = freeBytes) { const f = free(); if (f - need < MIN_FREE) throw new Error('Stopped: C: would have ' + ((f - need) / 1e9).toFixed(1) + ' GB free, under the 50 GB line.'); }
const publicDomain = date => { const y = +String(date || '').slice(0, 4); return y > 1400 && y <= 1930; };
/* a library scan (a scanning centre's book), never a personal upload: an uploader types the date, so an upload of a modern edition can claim 1925 */
const libraryScan = meta => { const sc = String(meta.scanner || ''), col = [].concat(meta.collection || []).join(' '); return !!sc && !/uploader/i.test(sc) && !/folkscanomy|opensource/i.test(col); };

const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
/* one FEN line -> an SVG board (light #f0d9b5, dark #b58863), or null when the line is not a FEN */
function fenSvg(line) {
  const m = /^\s*([KQRBNPkqrbnp1-8]{1,8}(?:\/[KQRBNPkqrbnp1-8]{1,8}){7})\s+([wb])\b/.exec(String(line)); if (!m) return null;
  const rows = m[1].split('/'); let out = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8" width="200" height="200" role="img" aria-label="' + m[1] + ', ' + (m[2] === 'w' ? 'White' : 'Black') + ' to move">';
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) out += '<rect x="' + c + '" y="' + r + '" width="1" height="1" fill="' + ((r + c) % 2 ? '#b58863' : '#f0d9b5') + '"/>';
  for (let r = 0; r < 8; r++) { let c = 0; for (const ch of rows[r]) { if (/\d/.test(ch)) { c += +ch; continue; } const w = ch === ch.toUpperCase(); out += '<text x="' + (c + 0.5) + '" y="' + (r + 0.8) + '" font-size="0.9" text-anchor="middle" fill="' + (w ? '#fff' : '#000') + '" stroke="' + (w ? '#000' : 'none') + '" stroke-width="0.03">' + GLYPH[ch.toLowerCase()] + '</text>'; c++; } }
  return out + '</svg>';
}
/* every FEN line inside <pre> blocks -> a figure with the board picture and the FEN as caption. name(n) = the picture's path */
const MAX_BOARDS = 2000;   /* a book of more positions is a database, not a book to read (Checkmates for Four Pieces lists about 200,000): it gets no pictures */
function fenBoards(html, name, onBoard) {
  let n = 0; const total = (html.match(/^ *[KQRBNPkqrbnp1-8]{1,8}(?:[/][KQRBNPkqrbnp1-8]{1,8}){7} +[wb](?![A-Za-z])/gm) || []).length;   // counts FEN lines (written without backslashes on purpose)
  if (total > MAX_BOARDS) return { html, count: 0, tooMany: total };
  const out = html.replace(/<pre>([\s\S]*?)<\/pre>/g, (all, body) => {
    const lines = body.split(/\r?\n/); if (!lines.some(l => fenSvg(l))) return all;
    return lines.map(l => { const s = fenSvg(l); if (!s) return l.trim() ? '<pre>' + l + '</pre>' : ''; n++; if (onBoard) onBoard(n, s); return '<figure style="display:inline-block;margin:8px;text-align:center"><img src="' + name(n) + '" width="200" height="200" alt="' + l.trim() + '"><figcaption style="font:12px monospace">' + l.trim() + '</figcaption></figure>'; }).join('\n');
  });
  return { html: out, count: n };
}
/* keep / replace / delete for the shelf. ia = { 'ia-<id>': { pdf: '<file>'|null, bytes } } from the Internet Archive */
function planOf(index, ia) {
  const p = { keep: [], replace: [], delete: [] };
  for (const b of index) {
    if (OFF_TOPIC.includes(b.id)) p.delete.push({ id: b.id, title: b.title, why: 'not about playing chess (' + (b.topic || 'other') + ')' });
    else if (DUPLICATE[b.id]) p.delete.push({ id: b.id, title: b.title, why: 'text copy of a book the shelf keeps as a scan (' + DUPLICATE[b.id] + ')' });
    else if (b.id.startsWith('ia-') && !/\.pdf$/i.test(b.file || '')) { const x = ia[b.id]; if (x && x.pdf) p.replace.push({ id: b.id, title: b.title, pdf: x.pdf, bytes: x.bytes || 0 }); else p.delete.push({ id: b.id, title: b.title, why: 'no scanned copy exists, so its boards cannot be shown' }); }
    else p.keep.push({ id: b.id, title: b.title });
  }
  return p;
}

/* ---------- index.json: read, and write whole ---------- */
const readIdx = (f = IDX) => JSON.parse(fs.readFileSync(f, 'utf8'));
function writeIdx(list, f = IDX) { const t = f + '.tmp'; fs.writeFileSync(t, JSON.stringify(list)); fs.renameSync(t, f); }
function setFile(f, id, file, extra) { const l = readIdx(f), b = l.find(x => x.id === id); if (!b) throw new Error('not on the shelf: ' + id); b.file = file; Object.assign(b, extra || {}); writeIdx(l, f); }
function backupIdx() { const b = IDX + '.before-upgrade.json'; if (!fs.existsSync(b)) fs.copyFileSync(IDX, b); }

/* ---------- network ---------- */
function get(url, hops = 5) {
  return new Promise((ok, no) => {
    const lib = url.startsWith('https:') ? https : http;
    const rq = lib.get(url, { headers: { 'User-Agent': UA }, timeout: 60000 }, r => {
      if ([301, 302, 303, 307, 308].includes(r.statusCode) && r.headers.location && hops > 0) { r.resume(); return ok(get(new URL(r.headers.location, url).href, hops - 1)); }
      if (r.statusCode !== 200) { r.resume(); return no(new Error('HTTP ' + r.statusCode + ' for ' + url)); }
      ok(r);
    });
    rq.on('timeout', () => rq.destroy(new Error('timed out: ' + url))); rq.on('error', no);
  });
}
const getJson = async url => { const r = await get(url); let t = ''; for await (const c of r) t += c; return JSON.parse(t); };
const getText = async url => { const r = await get(url); let t = ''; r.setEncoding('utf8'); for await (const c of r) t += c; return t; };
/* url -> dest via dest.part; renamed only when every byte arrived. opts.free = free-space reader (tests) */
async function download(url, dest, opts = {}) {
  const part = dest + '.part'; let r;
  try {
    r = await get(url); const len = +r.headers['content-length'] || 0; guard(len, opts.free || freeBytes);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    const out = fs.createWriteStream(part); let n = 0;
    await new Promise((ok, no) => { r.on('data', c => { n += c.length; }); r.on('error', no); r.on('aborted', () => no(new Error('the connection dropped'))); r.on('close', () => { if (len && n < len) no(new Error('the connection dropped at ' + n + ' of ' + len + ' bytes')); }); out.on('error', no); out.on('finish', ok); r.pipe(out); });
    if (len && n !== len) throw new Error('got ' + n + ' of ' + len + ' bytes');
    fs.renameSync(part, dest); return n;
  } catch (e) { try { if (r) r.destroy(); } catch (x) { } await new Promise(res => setTimeout(res, 50)); try { fs.unlinkSync(part); } catch (x) { } throw e; }
}

/* the Internet Archive: the scanned PDF of an item (_bw.pdf first, else the smallest PDF that is not the _text one) */
async function iaPdf(id) {
  const j = await getJson('https://archive.org/metadata/' + encodeURIComponent(id)), f = (j.files || []).filter(x => /\.pdf$/i.test(x.name) && !/_text\.pdf$/i.test(x.name));
  const pick = f.find(x => /_bw\.pdf$/i.test(x.name)) || f.sort((a, b) => (+a.size) - (+b.size))[0];
  return { pdf: pick ? pick.name : null, bytes: pick ? +pick.size : 0, date: (j.metadata && (j.metadata.date || j.metadata.year)) || '', title: j.metadata && j.metadata.title, library: libraryScan(j.metadata || {}), restricted: !!(j.metadata && /inlibrary|printdisabled/.test(String(j.metadata.collection))) };
}

/* ---------- commands ---------- */
async function cmdPlan() {
  const idx = readIdx(), ia = {}, ids = idx.filter(b => b.id.startsWith('ia-') && !/\.pdf$/i.test(b.file || '')).map(b => b.id);
  for (const id of ids) { try { const x = await iaPdf(id.slice(3)); ia[id] = x.restricted ? { pdf: null } : x; } catch (e) { ia[id] = { pdf: null, error: e.message }; } }
  const p = planOf(idx, ia); fs.mkdirSync(DATA, { recursive: true }); fs.writeFileSync(PLAN, JSON.stringify(p, null, 1));
  const mb = p.replace.reduce((a, r) => a + r.bytes, 0) / 1e6;
  console.log('Keep as they are: ' + p.keep.length + '\nSwap for scans: ' + p.replace.length + ' (' + mb.toFixed(0) + ' MB)\nDelete: ' + p.delete.length);
  p.delete.forEach(d => console.log('  - ' + d.title + '  [' + d.id + ']: ' + d.why));
  console.log('Plan saved: ' + PLAN);
}
async function cmdScan() {
  const p = JSON.parse(fs.readFileSync(PLAN, 'utf8')); backupIdx(); let done = 0, bytes = 0;
  for (const r of p.replace) {
    const b = readIdx().find(x => x.id === r.id); if (!b || /\.pdf$/i.test(b.file || '')) continue;
    const dest = path.join(DIR, r.id, 'book.pdf');
    try {
      const n = await download('https://archive.org/download/' + encodeURIComponent(r.id.slice(3)) + '/' + encodeURIComponent(r.pdf), dest);
      if (fs.readFileSync(dest).slice(0, 5).toString() !== '%PDF-') { fs.unlinkSync(dest); throw new Error('the file is not a PDF'); }
      const old = b.file; setFile(IDX, r.id, 'book.pdf', { kb: Math.round(n / 1024), scan: r.pdf });
      if (old && old !== 'book.pdf') try { fs.unlinkSync(path.join(DIR, r.id, old)); } catch (e) { }
      done++; bytes += n; console.log('ok ' + done + '/' + p.replace.length + '  ' + r.title.slice(0, 60) + '  ' + (n / 1e6).toFixed(1) + ' MB');
    } catch (e) { console.log('FAILED ' + r.id + ': ' + e.message); if (/50 GB/.test(e.message)) break; }
  }
  console.log('Scans swapped in: ' + done + ', ' + (bytes / 1e6).toFixed(0) + ' MB. C: free: ' + (freeBytes() / 1e9).toFixed(1) + ' GB.');
}
async function cmdAdd() {
  backupIdx(); const { CATALOG } = require(path.join(ROOT, 'fianchetto', 'lib', 'getbooks.js')); let added = 0;
  for (const t of NEW_TITLES) {
    const c = CATALOG.find(x => x.title === t); if (!c) { console.log('not in the catalog: ' + t); continue; }
    if (!publicDomain(c.year)) { console.log('skipped (published after 1930): ' + t); continue; }
    try {
      const s = await getJson('https://archive.org/advancedsearch.php?q=' + encodeURIComponent(c.q + ' AND mediatype:texts') + '&fl[]=identifier&fl[]=date&fl[]=year&fl[]=downloads&sort[]=downloads+desc&rows=15&output=json');
      let chosen = null;
      for (const d of (s.response && s.response.docs) || []) { const x = await iaPdf(d.identifier); if (x.pdf && !x.restricted && x.library && publicDomain(x.date || d.date || d.year)) { chosen = Object.assign({ id: d.identifier }, x); break; } }
      if (!chosen) { console.log('no public-domain scan found: ' + t); continue; }
      const id = 'ia-' + chosen.id; if (readIdx().some(b => b.id === id)) { console.log('already on the shelf: ' + t); continue; }
      const n = await download('https://archive.org/download/' + encodeURIComponent(chosen.id) + '/' + encodeURIComponent(chosen.pdf), path.join(DIR, id, 'book.pdf'));
      const l = readIdx(); l.push({ id, title: c.title, author: c.author, year: +c.year, level: c.level, topic: c.topic, desc: c.desc, src: 'Internet Archive ' + chosen.id + ' (from Leif\'s Fianchetto catalog)', file: 'book.pdf', kb: Math.round(n / 1024), scan: chosen.pdf }); writeIdx(l);
      added++; console.log('ok ' + t + '  (' + chosen.id + ', ' + String(chosen.date).slice(0, 4) + ', ' + (n / 1e6).toFixed(1) + ' MB)');
    } catch (e) { console.log('FAILED ' + t + ': ' + e.message); if (/50 GB/.test(e.message)) break; }
  }
  for (const g of GUT_NEW) {
    const id = 'pg-' + g.num; if (readIdx().some(b => b.id === id)) { console.log('already on the shelf: ' + g.title); continue; }
    try {
      const base = GUT + '/' + g.num.slice(0, -1).split('').join('/') + '/' + g.num + '/' + g.num + '-h/';
      fs.mkdirSync(path.join(DIR, id), { recursive: true }); await download(base + g.num + '-h.htm', path.join(DIR, id, 'book.html'));
      const l = readIdx(); l.push(Object.assign({ id, year: '', src: 'Project Gutenberg #' + g.num + ' (from Leif\'s Fianchetto catalog)', file: 'book.html' }, g)); delete l[l.length - 1].num; writeIdx(l);
      added++; console.log('ok ' + g.title + ' (Gutenberg #' + g.num + ')');
    } catch (e) { console.log('FAILED ' + g.title + ': ' + e.message); }
  }
  console.log('Added ' + added + ' books. C: free: ' + (freeBytes() / 1e9).toFixed(1) + ' GB.');
}
async function cmdFix() {
  let got = 0;
  for (const b of readIdx().filter(x => x.id.startsWith('pg-') && /\.html?$/i.test(x.file || ''))) {
    const main = path.join(DIR, b.id, b.file), t = fs.readFileSync(main, 'utf8'), num = b.id.slice(3);
    const miss = [...new Set([...t.matchAll(/<img[^>]+src=["']([^"']+)["']/gi)].map(m => m[1]).filter(s => !/^(data:|https?:)/.test(s) && !fs.existsSync(path.join(path.dirname(main), decodeURIComponent(s.split(/[?#]/)[0])))))];
    for (const s of miss) {
      const base = GUT + '/' + num.slice(0, -1).split('').join('/') + '/' + num + '/' + num + '-h/';
      try { await download(base + s.split(/[?#]/)[0], path.join(path.dirname(main), decodeURIComponent(s.split(/[?#]/)[0]))); got++; } catch (e) { console.log('FAILED ' + b.id + ' ' + s + ': ' + e.message); }
    }
    if (miss.length) { const l = readIdx(), e = l.find(x => x.id === b.id), n = (t.match(/<img/gi) || []).length; if (e && e.diagrams) { e.diagrams = Math.max(e.diagrams, n - 1); writeIdx(l); } console.log(b.id + ': ' + miss.length + ' missing pictures, fetched what the mirror has'); }
  }
  console.log('Pictures fetched: ' + got);
}
function cmdFen() {
  for (const b of readIdx().filter(x => /\.html?$/i.test(x.file || ''))) {
    const main = path.join(DIR, b.id, b.file), t = fs.readFileSync(main, 'utf8'); if (t.includes('boards/1.svg')) continue;
    const bd = path.join(DIR, b.id, 'boards'), r = fenBoards(t, n => 'boards/' + n + '.svg', (n, svg) => { fs.mkdirSync(bd, { recursive: true }); fs.writeFileSync(path.join(bd, n + '.svg'), svg); });
    if (r.tooMany) { console.log(b.id + ' (' + b.title + '): ' + r.tooMany + ' positions, over the ' + MAX_BOARDS + ' limit, so no pictures'); continue; }
    if (!r.count) continue;
    fs.writeFileSync(main + '.tmp', r.html); fs.renameSync(main + '.tmp', main);
    const l = readIdx(), e = l.find(x => x.id === b.id); e.diagrams = r.count; writeIdx(l);
    console.log(b.id + ' (' + b.title + '): ' + r.count + ' boards drawn');
  }
}
function cmdDelete(yes) {
  const p = JSON.parse(fs.readFileSync(PLAN, 'utf8'));
  if (!yes) { console.log('Not deleted. These ' + p.delete.length + ' would go (run with --yes after the user agrees):'); p.delete.forEach(d => console.log('  - ' + d.title + ' [' + d.id + ']')); return; }
  backupIdx(); const gone = new Set(p.delete.map(d => d.id));
  for (const id of gone) { const d = path.join(DIR, id); if (path.dirname(d) === DIR && fs.existsSync(d)) fs.rmSync(d, { recursive: true, force: true }); }
  writeIdx(readIdx().filter(b => !gone.has(b.id))); console.log('Deleted ' + gone.size + ' books. Shelf now: ' + readIdx().length + ' books.');
}

if (require.main === module) {
  const [cmd, flag] = process.argv.slice(2);
  const run = { plan: cmdPlan, scan: cmdScan, add: cmdAdd, fix: cmdFix, fen: cmdFen, delete: () => cmdDelete(flag === '--yes') }[cmd];
  if (!run) { console.log('Use: plan | add | scan | fix | fen | delete [--yes]'); process.exit(2); }
  Promise.resolve(run()).catch(e => { console.log('Stopped: ' + e.message); process.exit(1); });
}
module.exports = { MAX_BOARDS, guard, publicDomain, libraryScan, fenSvg, fenBoards, planOf, download, setFile, readIdx, OFF_TOPIC, DUPLICATE, MIN_FREE };
