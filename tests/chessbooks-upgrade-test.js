// Chess books upgrade (scripts/chessbooks-upgrade.js): the free-space guard, safe downloads (a .part file that is renamed only when complete,
// the shelf index touched only after that), boards drawn from FEN lines, the keep / replace / delete plan, and the public-domain date rule.
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');

module.exports = async ok => {
  const U = require(path.join(__dirname, '..', 'scripts', 'chessbooks-upgrade.js'));

  ok('chess books upgrade: stops when free space would fall below 50 GB', (() => { try { U.guard(2e9, () => 51e9); return false; } catch (e) { return /50 GB/.test(e.message); } })());
  ok('chess books upgrade: goes ahead with room to spare', (() => { try { U.guard(2e9, () => 60e9); return true; } catch (e) { return false; } })());

  ok('chess books upgrade: only books from 1930 or earlier count as public domain', U.publicDomain('1929') && U.publicDomain('1851-01-01') && !U.publicDomain('1931') && !U.publicDomain('1978') && !U.publicDomain(''));

  ok('chess books upgrade: a personal upload never counts, whatever date it claims', !U.libraryScan({ scanner: 'Internet Archive HTML5 Uploader 1.6.4', collection: ['folkscanomy_chess', 'folkscanomy'], date: '1925' }) && !U.libraryScan({ scanner: 'x', collection: 'opensource' }) && !U.libraryScan({}));
  ok('chess books upgrade: a library scan counts', U.libraryScan({ scanner: 'scribe3.toronto.archive.org', collection: ['toronto', 'americana'] }));
  const svg = U.fenSvg('3k4/3Q4/3K4/8/8/8/8/8 b - - 0 0');
  ok('chess books upgrade: a FEN line becomes a board with its 3 pieces', /^<svg[^>]+viewBox="0 0 8 8"/.test(svg) && (svg.match(/<text /g) || []).length === 3 && (svg.match(/<rect /g) || []).length >= 32);
  ok('chess books upgrade: a line that is not a FEN is left alone', U.fenSvg('Delete this line and all previous lines.') === null);
  const html = '<p>x</p><pre>\n--Delete this line\n3k4/3Q4/3K4/8/8/8/8/8 b - - 0 0\n8/8/8/8/8/8/8/K6k w - - 0 0\n</pre>';
  const conv = U.fenBoards(html, n => 'boards/' + n + '.svg');
  ok('chess books upgrade: every FEN line in a book gets its picture, the FEN stays as the caption', conv.count === 2 && (conv.html.match(/<img src="boards\/\d+\.svg"/g) || []).length === 2 && conv.html.includes('3k4/3Q4/3K4/8/8/8/8/8 b - - 0 0'));

  {   /* a list of more positions than MAX_BOARDS draws nothing and writes nothing */
    let wrote = 0; const big = '<pre>\n' + Array.from({ length: U.MAX_BOARDS + 1 }, () => '3k4/3Q4/3K4/8/8/8/8/8 b - - 0 0').join('\n') + '\n</pre>';
    const r = U.fenBoards(big, n => 'boards/' + n + '.svg', () => { wrote++; });
    ok('chess books upgrade: a database of positions (over ' + U.MAX_BOARDS + ') gets no pictures', r.count === 0 && r.tooMany === U.MAX_BOARDS + 1 && wrote === 0 && r.html === big);
  }
  /* the plan from the real shelf and the Internet Archive answers of 2026-11-28 */
  /* the shelf lives only on the PC that downloaded it (nomad/ is not in the repository), so a fresh copy skips this part */
  const idxFile = path.join(__dirname, '..', 'nomad', 'chessbooks', 'index.json');
  const idx = fs.existsSync(idxFile) ? JSON.parse(fs.readFileSync(idxFile, 'utf8')) : null;
  const NOPDF = ['ia-bub-gb-nbacaaaayaaj', 'ia-bub-gb-ccycaaaayaaj', 'ia-bub-gb-n7kuaaaayaaj', 'ia-chessplayerstext00stau-0', 'ia-bub-gb-d-4uaaaayaaj', 'ia-bub-gb-ycucaaaayaaj'];
  const ia = {}; (idx || []).filter(b => b.id.startsWith('ia-')).forEach(b => { ia[b.id] = NOPDF.includes(b.id) ? { pdf: null } : { pdf: b.id.slice(3) + '_bw.pdf', bytes: 5e6 }; });
  if (!idx) ok('chess books upgrade: plan (skipped: no chess shelf on this PC)', true);
  else if (idx.some(b => b.id.startsWith('ia-') && /\.pdf$/i.test(b.file))) ok('chess books upgrade: plan (skipped: the shelf is already upgraded)', true);
  else {
    const p = U.planOf(idx, ia), del = p.delete.map(d => d.id).sort();
    ok('chess books upgrade: the plan deletes the 12 agreed books', del.length === 12 && NOPDF.every(i => del.includes(i)) && U.OFF_TOPIC.every(i => del.includes(i)) && del.includes('pg-55278'), del.join(' '));
    ok('chess books upgrade: the plan swaps 65 books for their scans', p.replace.length === 65, String(p.replace.length));
    ok('chess books upgrade: every deletion says why', p.delete.every(d => d.why && d.title));
  }

  /* a download that breaks halfway leaves no file and an unchanged index */
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cbup-')), dest = path.join(tmp, 'book.pdf'), ix = path.join(tmp, 'index.json');
  fs.writeFileSync(ix, '[{"id":"x","file":"book.html"}]');
  const srv = http.createServer((q, s) => { if (q.url === '/good') { s.writeHead(200, { 'Content-Length': 9 }); s.end('%PDF-1.4\n'); } else { s.writeHead(200, { 'Content-Length': 100000 }); s.write('%PDF-1.4 partial'); setTimeout(() => s.destroy(), 50); } });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + srv.address().port;
  try {
    let err = null; try { await U.download(base + '/broken', dest, { free: () => 1e12 }); U.setFile(ix, 'x', 'book.pdf'); } catch (e) { err = e; }
    ok('chess books upgrade: a broken download fails, leaves no file and an unchanged index', !!err && !fs.existsSync(dest) && !fs.existsSync(dest + '.part') && fs.readFileSync(ix, 'utf8').includes('book.html'));
    const n = await U.download(base + '/good', dest, { free: () => 1e12 });
    ok('chess books upgrade: a whole download lands under its own name', n === 9 && fs.readFileSync(dest, 'utf8').startsWith('%PDF') && !fs.existsSync(dest + '.part'));
  } finally { srv.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
};
