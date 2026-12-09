// Games > Learn by Playing (lib/learn-games.js, web/js/play-learn.js, web/games/learn): the bundled catalogue and its
// files, the page checker, saving/revising/deleting made games, and the static server's path and type rules.
const fs = require('fs'), os = require('os'), path = require('path'), { Writable } = require('stream');
const ROOT = path.join(__dirname, '..');
const LG = require(path.join(ROOT, 'lib', 'learn-games.js'));

/* a response stand-in that records what serve() writes */
function fakeRes() {
  const chunks = []; let done; const p = new Promise(r => { done = r; });
  const w = new Writable({ write(c, e, cb) { chunks.push(c); cb(); } });
  w.writeHead = (code, h) => { w.code = code; w.h = h || {}; }; const end = w.end.bind(w);
  w.end = (...a) => { end(...a); }; w.on('finish', () => done({ code: w.code, h: w.h, body: Buffer.concat(chunks) }));
  return { res: w, done: p };
}

module.exports = async ok => {
  const web = path.join(ROOT, 'web');
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'lgtest-'));
  const G = LG.create({ web, data });

  /* the bundled catalogue */
  const cat = G.catalog();
  ok('learn games: 16 bundled games in the catalogue', (cat.games || []).length === 16, String((cat.games || []).length));
  const missing = (cat.games || []).filter(g => !fs.existsSync(path.join(web, 'games', 'learn', g.id, 'index.html')) || (g.cover && !fs.existsSync(path.join(web, 'games', 'learn', 'covers', g.cover))));
  ok('learn games: every bundled game has its page and cover', !missing.length, missing.map(g => g.id).join(', '));
  ok('learn games: every bundled game has an English title and blurb', (cat.games || []).every(g => g.title && g.blurb && !/[一-鿿]/.test(g.title)));
  ok('learn games: the MIT licence and notices are kept', fs.existsSync(path.join(web, 'games', 'learn', 'LICENSE.txt')) && fs.existsSync(path.join(web, 'games', 'learn', 'THIRD_PARTY_NOTICES.md')));
  /* nothing in the bundled games loads from the internet */
  let ext = [];
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (/\.(html|css)$/.test(e.name)) { const t = fs.readFileSync(f, 'utf8'); if (/(?:src|href)\s*=\s*["']https?:\/\/|url\(\s*["']?https?:\/\//i.test(t)) ext.push(path.relative(web, f)); } } };
  walk(path.join(web, 'games', 'learn'));
  ok('learn games: no bundled page or stylesheet loads from the internet', !ext.length, ext.join(', '));

  /* the checker */
  const good = '<!doctype html><html><head><style>body{margin:0}</style></head><body><button>Start</button><script>let s=0;document.querySelector("button").onclick=()=>s++;</script></body></html>';
  ok('learn games: a complete one-page game passes the check', LG.check(good).length === 0, LG.check(good).join(' '));
  ok('learn games: a syntax error is found', LG.check(good.replace('s++;', 's++;}')).some(p => /syntax error/.test(p)));
  ok('learn games: an outside script is refused', LG.check(good.replace('<head>', '<head><script src="https://cdn.example.com/x.js"></script>')).some(p => /internet/.test(p)));
  ok('learn games: an outside fetch is refused', LG.check(good.replace('let s=0;', 'fetch("https://evil.example/x");let s=0;')).some(p => /internet/.test(p)));
  ok('learn games: a half-written page is refused', LG.check('<!doctype html><html><body><script>let a=1').length > 0);
  ok('learn games: a JSON data block is not compiled as code', LG.check(good.replace('<body>', '<body><script type="application/json">{"a":1}</script>')).length === 0);

  /* save, read, revise, list, remove */
  const r1 = G.save({ title: 'Compound Interest Farm!', topic: 'compound interest', html: good, design: '{}' });
  ok('learn games: a made game is saved under a slug from its title', r1.ok && r1.slug === 'compound-interest-farm', JSON.stringify(r1));
  const r2 = G.save({ title: 'Compound Interest Farm!', html: good });
  ok('learn games: a second game with the same title gets its own slug', r2.ok && r2.slug === 'compound-interest-farm-2', r2.slug);
  const r3 = G.save({ slug: r1.slug, title: 'Compound Interest Farm!', html: good.replace('Start', 'Begin') });
  ok('learn games: a revision replaces its own game and counts', r3.ok && r3.slug === r1.slug && r3.meta.revisions === 1 && r3.meta.topic === 'compound interest', JSON.stringify(r3.meta));
  ok('learn games: a broken page is not saved', G.save({ title: 'x', html: '<html>' }).ok === false);
  ok('learn games: read returns the revised page', /Begin/.test((G.read(r1.slug) || {}).html || ''));
  ok('learn games: read refuses a path outside the folder', G.read('../x') === null);
  ok('learn games: list shows bundled and made games', G.list().made.length === 2 && G.list().bundled.length === 16);
  ok('learn games: remove refuses a bad slug', G.remove('..') === false && G.remove('a/b') === false);
  ok('learn games: remove deletes a made game', G.remove(r2.slug) === true && G.list().made.length === 1);

  /* the static server on the library address */
  const get = async u => { const f = fakeRes(); const handled = G.serve(u, f.res, { 'X-Test': '1' }); if (!handled) return null; return f.done; };
  const a = await get('/learn/sorter/index.html');
  ok('learn games: a bundled page is served as HTML', a && a.code === 200 && /text\/html/.test(a.h['Content-Type']) && a.h['X-Test'] === '1');
  const q = await get('/learn/objection/index.html?lang=en');
  ok('learn games: a query string is ignored when finding the file', q && q.code === 200);
  const m = await get('/learn-made/' + r1.slug + '/');
  ok('learn games: a made game is served from its folder', m && m.code === 200 && /Begin/.test(m.body.toString()));
  const meta = await get('/learn-made/' + r1.slug + '/meta.json');
  ok('learn games: a made game\'s meta.json is not served', meta && meta.code === 404);
  for (const bad of ['/learn/../../server.js', '/learn/%2e%2e/%2e%2e/server.js', '/learn/..%5c..%5cserver.js', '/learn-made/../../data/settings.json']) {
    const r = await get(bad); ok('learn games: ' + bad + ' is refused', r && r.code === 404, r && String(r.code));
  }
  ok('learn games: other addresses are left to the caller', G.serve('/wiki/A', fakeRes().res, {}) === false);

  /* the app side is wired */
  const srv = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8'), html = fs.readFileSync(path.join(web, 'index.html'), 'utf8'), play = fs.readFileSync(path.join(web, 'js', 'play.js'), 'utf8'), ui = fs.readFileSync(path.join(web, 'js', 'play-learn.js'), 'utf8');
  ok('learn games: games are served only on the library address', /learnGames\.serve\(url, res, sec\)/.test(srv) && !/url\.startsWith\('\/learn\//.test(srv));
  ok('learn games: the changing routes need POST', /\/api\/learn\/save' && req\.method === 'POST'/.test(srv) && /\/api\/learn\/delete' && req\.method === 'POST'/.test(srv));
  ok('learn games: the page script is loaded and the section is listed', html.includes('/web/js/play-learn.js') && /\['learn', '🎓 Learn by Playing'\]/.test(play) && /P\.sec = SEC/.test(play));
  ok('learn games: the smoke run uses a sandbox without same-origin', /fr\.setAttribute\('sandbox', 'allow-scripts'\)/.test(ui) && !/fr\.setAttribute\('sandbox', '[^']*allow-same-origin/.test(ui));
  fs.rmSync(data, { recursive: true, force: true });
};
