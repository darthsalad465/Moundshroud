// The Great Books shelf: 40 public-domain books bundled with the app (Caesar and Cicero complete, the great histories
// of Rome, the decisive battles and wars, and lives of the composers). Each book is stored once, gzipped, in
// web/data/greatbooks; the reading page is built from the text when it is opened and kept in memory for a while.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const DIR = path.join(__dirname, '..', 'web', 'data', 'greatbooks');
const ID = /^(gb-\d{1,6})$/;
const ESC = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const PAGES = new Map(); let PAGE_BYTES = 0; const PAGE_MAX = 12 * 1024 * 1024;

let cache = null, cacheAt = 0;
function catalogue() {
  let st = null; try { st = fs.statSync(path.join(DIR, 'index.json')); } catch (e) { return []; }
  if (cache && cacheAt === st.mtimeMs) return cache;
  try { const list = JSON.parse(fs.readFileSync(path.join(DIR, 'index.json'), 'utf8')); cache = Array.isArray(list) ? list : []; }
  catch (e) { cache = []; }
  cacheAt = st.mtimeMs;
  return cache;
}

/* the shelf entries the Library's Classics list understands */
function items() {
  return catalogue().map(b => ({
    t: b.t, a: b.a || '', id: b.id, b: 'local', s: 'Great books', u: '/api/lib/greatbook/' + b.id + '.html',
    cat: b.cat || 'History', local: 1, r: 0, words: b.words || 0
  }));
}

function text(slug) {
  const hit = catalogue().find(b => b.id === slug);
  if (!hit || !/^[a-z0-9-]{1,80}\.txt\.gz$/.test(hit.f)) return null;
  const file = path.join(DIR, hit.f);
  try { return { book: hit, text: zlib.gunzipSync(fs.readFileSync(file)).toString('utf8') }; } catch (e) { return null; }
}

/* paragraphs from the plain text: CHAPTER and act lines become headings, capitalised banners become subheadings */
function page(slug) {
  const got = text(slug); if (!got) return null;
  const hit = PAGES.get(slug); if (hit) return hit;
  /* the Project Gutenberg sign-off line ("End of the Project Gutenberg EBook of ...") is not part of the book */
  let src = got.text.replace(/\r/g, '');
  const end = /\n[ \t]*(\*{3}[ \t]*)?end of (the |this )?project gutenberg[^\n]*\n?[\s\S]*$/i.exec(src);
  if (end && end.index > src.length - 4000) src = src.slice(0, end.index);
  let n = 0; const toc = [];
  const body = src.split(/\n{2,}/).map(raw => {
    const block = raw.trim(); if (!block) return '';
    const one = block.replace(/\n/g, ' ');
    if ((one.length <= 90 && /^(chapter|book|part|canto|act|scene|letter|section|volume)\b/i.test(one)) || (one.length <= 70 && /^[IVXLC\d]+\.?$/.test(one))) {
      const id = 'c' + (++n); toc.push([id, one]); return '<h2 id="' + id + '">' + ESC(one) + '</h2>';
    }
    if (one.length <= 70 && /^[A-Z0-9 ,.'"’\-:;!?()&]+$/.test(one) && /[A-Z]{4}/.test(one)) return '<h3>' + ESC(one) + '</h3>';
    return '<p>' + ESC(block).replace(/\n/g, '<br>') + '</p>';
  }).join('\n');
  /* a contents list at the top of a long book, so a 100,000-word history can be opened at any chapter */
  const contents = toc.length >= 4 ? '<details class="toc"><summary>Contents: ' + toc.length + ' chapters and parts</summary><ol>' + toc.map(([id, t]) => '<li><a href="#' + id + '">' + ESC(t.length > 80 ? t.slice(0, 78) + '…' : t) + '</a></li>').join('') + '</ol></details>' : '';
  const html = '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>' + ESC(got.book.t) + '</title><style>body{max-width:760px;margin:0 auto;padding:30px 22px 90px;' +
    'font:18px/1.72 Georgia,"Iowan Old Style",serif;color:#1c2230;background:#fbf9f4}' +
    'h1{font-size:30px;line-height:1.2;margin:0 0 4px}h1+p{color:#6b7385;font-style:italic;margin-top:0}' +
    'h2{font-size:20px;margin:2em 0 .6em;letter-spacing:.02em}' +
    'h3{font-size:16px;text-transform:uppercase;letter-spacing:.06em;color:#5b6478;margin:1.6em 0 .4em}' +
    'p{margin:0 0 1.05em;text-align:justify;hyphens:auto}' +
    /* neutral colours: the Library reader lays its own dark theme over the page */
    '.toc{margin:0 0 2em;padding:10px 14px;border:1px solid rgba(128,128,128,.35);border-radius:10px;background:rgba(128,128,128,.08);font-size:15px;line-height:1.5}' +
    '.toc summary{cursor:pointer;font-weight:600}.toc ol{margin:8px 0 0;padding-left:1.6em;columns:2 280px;column-gap:28px}.toc a{color:#2b4a7a;text-decoration:none}.toc a:hover{text-decoration:underline}</style></head><body>' +
    '<h1>' + ESC(got.book.t) + '</h1><p>' + ESC(got.book.a || '') + '</p>' + contents + body + '</body></html>\n';
  const buf = Buffer.from(html, 'utf8');
  PAGES.set(slug, buf); PAGE_BYTES += buf.length;
  for (const [k, v] of PAGES) { if (PAGE_BYTES <= PAGE_MAX || PAGES.size <= 2) break; PAGES.delete(k); PAGE_BYTES -= v.length; }
  return buf;
}

function serve(res, slug) {
  if (!ID.test(String(slug || ''))) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('That book is not in the library.'); }
  const buf = page(slug);
  if (!buf) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('That book is not in the library.'); }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': buf.length, 'Cache-Control': 'private, max-age=86400' });
  res.end(res.req && res.req.method === 'HEAD' ? undefined : buf);
}

module.exports = { catalogue, items, page, serve, text, count: () => catalogue().length };
