// Learn by Playing: the bundled Game-Anything learning games (web/games/learn, MIT, see scripts/import-learn-games.js)
// and the games the local AI makes from a topic (data/learn-games/<slug>/index.html + meta.json).
//
// Both kinds are served only from the offline library's separate address (port + 9, or app://moundshroud-lib), under
// /learn/<id>/... and /learn-made/<slug>/..., so a game's scripts can never call Moundshroud's own API.
//
//   create({ web, data }) -> { catalog(), list(), check(html), save(game), remove(slug), serve(url, res, headers) -> handled }
const fs = require('fs'), path = require('path'), vm = require('vm');

const MAX_HTML = 600 * 1024;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.gif': 'image/gif', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.ink': 'text/plain; charset=utf-8' };

/* a slug from a title: lowercase letters, digits and dashes, at most 40 characters */
function slugify(s) { return String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '') || 'game'; }

/* What is wrong with a generated page, as plain sentences the model can act on. Nothing is run: inline scripts are
   only compiled to find syntax errors. */
function check(html) {
  const p = [];
  html = String(html || '');
  if (!html.trim()) return ['The page is empty.'];
  if (Buffer.byteLength(html) > MAX_HTML) p.push('The page is larger than ' + (MAX_HTML / 1024) + ' KB.');
  if (!/<html[\s>]/i.test(html) || !/<\/html>/i.test(html)) p.push('The page must be one complete HTML document from <!doctype html> to </html>.');
  if (!/<script[\s>]/i.test(html)) p.push('The page has no <script>, so nothing can be played.');
  /* everything must be inside the page: no outside addresses for scripts, styles, images, fonts or data */
  const ext = html.match(/(?:\b(?:src|href)\s*=\s*["']?|\burl\(\s*["']?|\bimport\s*\(?\s*["']|\bfetch\s*\(\s*["'`])\s*(?:https?:)?\/\/[^\s"'`)]+/gi);
  if (ext) p.push('The page loads things from the internet (' + ext.slice(0, 3).map(s => s.replace(/^[^/]*\/\//, '//')).join(', ') + '). Draw everything with code, CSS or inline SVG instead.');
  if (/<script[^>]*\bsrc\s*=/i.test(html)) p.push('Every script must be written inside the page; do not use <script src=...>.');
  if (/<link[^>]*rel\s*=\s*["']?stylesheet/i.test(html)) p.push('Every style must be inside a <style> tag; do not link stylesheets.');
  let i = 0;
  for (const m of html.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi)) {
    i++;
    const attrs = m[1] || '', code = m[2] || '';
    if (/type\s*=\s*["']?(?!text\/javascript|module|application\/javascript)[^"'\s>]+/i.test(attrs)) continue;      // data blocks such as JSON
    if (/type\s*=\s*["']?module/i.test(attrs)) { p.push('Script ' + i + ' is a module; use a plain <script> instead.'); continue; }
    try { new vm.Script(code, { filename: 'script-' + i + '.js' }); }
    catch (e) {
      const at = (e.stack || '').match(/script-\d+\.js:(\d+)/);
      p.push('Script ' + i + ' has a syntax error' + (at ? ' on its line ' + at[1] : '') + ': ' + e.message + '.');
    }
  }
  return p;
}

function create({ web, data }) {
  const BUNDLED = path.join(web, 'games', 'learn'), MADE = path.join(data, 'learn-games');
  let cat = null, catAt = 0;
  function catalog() {
    const f = path.join(BUNDLED, 'catalog.json');
    try { const st = fs.statSync(f); if (!cat || st.mtimeMs !== catAt) { cat = JSON.parse(fs.readFileSync(f, 'utf8')); catAt = st.mtimeMs; } } catch (e) { cat = { games: [] }; }
    return cat;
  }
  function list() {
    let made = [];
    try {
      for (const slug of fs.readdirSync(MADE)) {
        if (!/^[a-z0-9-]+$/.test(slug)) continue;
        try { const m = JSON.parse(fs.readFileSync(path.join(MADE, slug, 'meta.json'), 'utf8')); if (fs.existsSync(path.join(MADE, slug, 'index.html'))) made.push(Object.assign({}, m, { slug })); } catch (e) { }
      }
    } catch (e) { }
    made.sort((a, b) => String(b.made || '').localeCompare(String(a.made || '')));
    const c = catalog();
    return { bundled: c.games || [], source: c.source || '', license: c.license || '', made };
  }
  function save(g) {
    const html = String((g && g.html) || ''), title = String((g && g.title) || '').trim().slice(0, 80) || 'Untitled game';
    const problems = check(html); if (problems.length) return { ok: false, problems };
    fs.mkdirSync(MADE, { recursive: true });
    let slug = g && /^[a-z0-9-]+$/.test(String(g.slug || '')) && fs.existsSync(path.join(MADE, g.slug)) ? g.slug : null;      // a revision replaces its own game
    if (!slug) { const base = slugify(title); slug = base; for (let n = 2; fs.existsSync(path.join(MADE, slug)); n++) slug = base + '-' + n; }
    const dir = path.join(MADE, slug); fs.mkdirSync(dir, { recursive: true });
    let old = {}; try { old = JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'), 'utf8')); } catch (e) { }
    const meta = {
      title, topic: String(g.topic || old.topic || '').slice(0, 300), blurb: String(g.blurb || old.blurb || '').slice(0, 300),
      design: String(g.design || old.design || '').slice(0, 6000), model: String(g.model || '').slice(0, 120),
      made: old.made || new Date().toISOString(), revised: old.made ? new Date().toISOString() : undefined, revisions: (old.revisions || 0) + (old.made ? 1 : 0)
    };
    fs.writeFileSync(path.join(dir, 'index.html'), html);
    fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify(meta, null, 1));
    return { ok: true, slug, meta };
  }
  function read(slug) {
    if (!/^[a-z0-9-]+$/.test(String(slug || ''))) return null;
    try { return { html: fs.readFileSync(path.join(MADE, slug, 'index.html'), 'utf8'), meta: JSON.parse(fs.readFileSync(path.join(MADE, slug, 'meta.json'), 'utf8')) }; } catch (e) { return null; }
  }
  function remove(slug) {
    if (!/^[a-z0-9-]+$/.test(String(slug || ''))) return false;
    const dir = path.join(MADE, slug); if (!fs.existsSync(dir)) return false;
    fs.rmSync(dir, { recursive: true, force: true }); return true;
  }
  /* static files for the library address; returns false when the address is not one of ours */
  function serve(url, res, headers) {
    let root, rest;
    if (url.startsWith('/learn/')) { root = BUNDLED; rest = url.slice(7); }
    else if (url.startsWith('/learn-made/')) { root = MADE; rest = url.slice(12); }
    else return false;
    let rel; try { rel = decodeURIComponent(rest.split('?')[0]); } catch (e) { rel = ''; }
    if (!rel || rel.endsWith('/')) rel += 'index.html';
    const f = path.resolve(root, rel);
    const bad = !f.startsWith(root + path.sep) || rel.includes('\0') || /(^|[\\/])\./.test(rel) || (root === MADE && path.basename(f) === 'meta.json');
    const type = TYPES[path.extname(f).toLowerCase()];
    if (bad || !type) { res.writeHead(404, headers); res.end(); return true; }
    fs.stat(f, (e, st) => {
      if (e || !st.isFile()) { res.writeHead(404, headers); return res.end(); }
      res.writeHead(200, Object.assign({}, headers, { 'Content-Type': type, 'Content-Length': st.size }));
      fs.createReadStream(f).pipe(res);
    });
    return true;
  }
  return { catalog, list, check, save, read, remove, serve, slugify, dirs: { bundled: BUNDLED, made: MADE } };
}

module.exports = { create, check, slugify };
