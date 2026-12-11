// Fianchetto mode: Leif's chess app (fianchetto/) copied in, patched to share Moundshroud's books and Stockfish, run as a hidden child server and shown in the chess section behind the Classic | Fianchetto switch.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), F = path.join(root, 'fianchetto');
const read = p => { try { return fs.readFileSync(p, 'utf8'); } catch (e) { return ''; } };
function sizeOf(d) { let n = 0; const st = [d]; while (st.length) { const x = st.pop(); let es = []; try { es = fs.readdirSync(x, { withFileTypes: true }); } catch (e) { } for (const e of es) { const p = path.join(x, e.name); if (e.isDirectory()) st.push(p); else try { n += fs.statSync(p).size; } catch (e2) { } } } return n; }

const main = async ok => {
  /* Task 1: the copy */
  ok('fianchetto: the app is copied in (fianchetto/server.js)', fs.existsSync(path.join(F, 'server.js')));
  ok('fianchetto: his 600 MB tools folder is left out', !fs.existsSync(path.join(F, 'tools')));
  ok('fianchetto: his books, data and engines folders are left out', ['books', 'data', 'engines'].every(d => !fs.existsSync(path.join(F, d))));
  ok('fianchetto: SOURCE.txt names the repo and a commit', /github\.com\/Sneak3\/Fianchetto/.test(read(path.join(F, 'SOURCE.txt'))) && /[0-9a-f]{40}/.test(read(path.join(F, 'SOURCE.txt'))));
  const mb = sizeOf(F) / 1e6; ok('fianchetto: the copy is under 80 MB (code, OCR, piece sets, browser Stockfish)', mb > 5 && mb < 80, mb.toFixed(1) + ' MB');

  /* Task 2: patches and the bridge */
  ok('fianchetto patch: Stockfish and data folders can point at Moundshroud', /process\.env\.CHESSAPP_DATA/.test(read(path.join(F, 'lib', 'chess-sf.js'))) && /process\.env\.CHESSAPP_ENGINES/.test(read(path.join(F, 'lib', 'chess-sf.js'))));
  ok('fianchetto patch: every data cache follows CHESSAPP_DATA', ['getbooks.js', 'news.js', 'translate-offline.js'].every(f => /CHESSAPP_DATA/.test(read(path.join(F, 'lib', f)))) && /CHESSAPP_ENGINES/.test(read(path.join(F, 'lib', 'getengines.js'))));
  const html = read(path.join(F, 'web', 'index.html')), br = read(path.join(F, 'web', 'js', 'moundshroud-bridge.js'));
  ok('fianchetto bridge: loaded before looks-data.js', html.indexOf('moundshroud-bridge.js') > 0 && html.indexOf('moundshroud-bridge.js') < html.indexOf('looks-data.js'));
  ok('fianchetto bridge: only listens to the Moundshroud origin', /e\.origin !== parentOrigin/.test(br) && /e\.source !== window\.parent/.test(br));
  ok('fianchetto bridge: does nothing without ?ms=', /if \(!parentOrigin \|\| window\.parent === window\) return;/.test(br));
  ok('fianchetto bridge: the real-site and Lichess cards open no window', /PlaySites\.card = function/.test(br) && /LichessPlay\.card = function/.test(br));
  ok('fianchetto: every patched file is listed in PATCHES.md', ['lib/chess-sf.js', 'lib/getengines.js', 'lib/getbooks.js', 'lib/news.js', 'lib/translate-offline.js', 'web/index.html'].every(p => read(path.join(F, 'PATCHES.md')).includes('`' + p + '`')));
  {   /* the bridge in a fake page: first start gets the Moundshroud look, messages from other origins are ignored */
    const vm = require('vm'), store = {}, posted = [], handlers = {}, parent = { postMessage: (m, o) => posted.push([m, o]) };
    const win = { parent, location: { search: '?ms=http%3A%2F%2Flocalhost%3A47231' }, addEventListener: (t, f) => { handlers[t] = f; } };
    const ctx = { window: win, URLSearchParams, URL, location: win.location, sessionStorage: { getItem: () => null, setItem: () => { } }, localStorage: { getItem: k => k in store ? store[k] : null, setItem: (k, v) => { store[k] = v; } }, document: { addEventListener: (t, f) => { handlers['doc:' + t] = f; }, documentElement: { style: { setProperty: (k, v) => { store['css' + k] = v; } } } } };
    vm.runInNewContext(br, ctx);
    ok('fianchetto bridge: first start picks the Moundshroud layout', /moundshroud/.test(store.oa_look || ''));
    ok('fianchetto bridge: picture shrinking starts off', store['oa_books:autosmall'] === 'false');
    handlers['doc:DOMContentLoaded'](); ok('fianchetto bridge: says ready to Moundshroud only', posted.length === 1 && posted[0][0].ms === 'ready' && posted[0][1] === 'http://localhost:47231');
    handlers.message({ origin: 'http://evil.test', source: parent, data: { ms: 'theme', vars: { '--bg': 'red' } } });
    handlers.message({ origin: 'http://localhost:47231', source: parent, data: { ms: 'theme', vars: { '--bg': '#111', 'x;y': 'z' } } });
    ok('fianchetto bridge: theme from Moundshroud is applied, from elsewhere ignored', store['css--bg'] === '#111' && !('cssx;y' in store));
  }
};

module.exports = async ok => { await main(ok); await module.exports.client(ok); await module.exports.docs(ok); };

/* Task 6: the guide, the tour and the release carry Fianchetto mode */
module.exports.docs = async ok => {
  const rd = p => fs.readFileSync(path.join(root, p), 'utf8'), g = rd('web/js/guide.js'), t = rd('web/js/tutorial.js'), mr = rd('make-release.ps1'), dp = JSON.parse(rd('desktop/package.json'));
  ok('guide: What\'s new names Fianchetto and credits Leif (Sneak3)', /\['2026-11-28', \[[\s\S]{0,400}Fianchetto[\s\S]{0,300}Sneak3/.test(g) && /GUIDE_UPDATED = '2026-1[12]-[0-3][0-9]'/.test(g));
  ok('tour: a step explains the Classic | Fianchetto switch', /S\('♞ Chess app: Classic or Fianchetto'/.test(t));
  ok('release: the zip copies fianchetto without its sync originals or personal folders', /'web', 'fianchetto'\)/.test(mr) && /'\.upstream', 'data', 'books', 'engines'/.test(mr) && /part3-fianchetto\.zip/.test(mr));
  const filt = ((dp.build.extraResources || [])[0] || {}).filter || [];
  ok('installer: the desktop app ships fianchetto', filt.includes('fianchetto/**/*') && filt.includes('!fianchetto/.upstream/**'));
};

/* Task 4: the switch, the frame and the shelf (source checks; the clicks are checked live) */
module.exports.client = async ok => {
  const root = require('path').join(__dirname, '..'), rd = p => require('fs').readFileSync(require('path').join(root, p), 'utf8');
  const cm = rd('web/js/chess-mode.js'), cb = rd('web/js/chessbooks.js'), html = rd('web/index.html'), st = rd('web/js/settings.js');
  const sb = (/const SANDBOX = '([^']+)'/.exec(cm) || [])[1] || '';
  ok('chess mode: the frame is sandboxed and cannot open windows', /allow-scripts/.test(sb) && !/allow-popups|allow-top-navigation/.test(sb));
  ok('chess mode: a Classic chess button of our own sits over the frame', /id="cmback"/.test(cm) && /cmback'\)\.onclick = \(\) => set\('classic'\)/.test(cm));
  ok('chess mode: classic chess keys are only read, never written', !/localStorage\.(setItem|removeItem|clear)/.test(cm) && !/ls\.set\((?!KEY|COPIED)/.test(cm));
  ok('chess mode: Fianchetto is the default, Classic one click away', /ls\.get\(KEY, 'fianchetto'\)/.test(cm));
  ok('chess mode: messages from the frame are checked for source and origin', /e\.source !== f\.contentWindow \|\| e\.origin !== origin/.test(cm));
  ok('chess mode: a start that fails says why and offers Retry', /Fianchetto could not start/.test(cm) && /data-cmretry/.test(cm));
  ok('chess mode: switching to Classic stops the Fianchetto server', /m === 'classic'[\s\S]{0,300}\/api\/fianchetto\/stop/.test(cm));
  ok('chess mode: loaded after the chess hub it wraps', html.indexOf('chess-mode.js') > html.indexOf('play-chess-study.js') && html.indexOf('play-chess-study.js') > 0);
  ok('chess books: opens in Fianchetto\'s reader in Fianchetto mode', /A\.chessMode\.get\(\) === 'fianchetto'\) return A\.chessMode\.openBook\(b\.id, b\.title\)/.test(cb));
  ok('chess books: a PDF book opens inside the app in Classic mode', /if \(\/\\.pdf\$\/i\.test\(b\.file \|\| ''\) && A\.chessMode\) return A\.chessMode\.openPdf/.test(cb));
  ok('chess books: the shelf has the switch and drops books that are gone', /A\.chessMode\.switchHtml\(\)/.test(cb) && /\/api\/chessbooks\/missing/.test(cb));
  ok('settings: Chess has the Classic | Fianchetto switch', /row\('Chess app'[\s\S]{0,600}A\.chessMode\.switchHtml\(\)/.test(st) && /data-cm-copy/.test(st));
  {   /* the progress copy takes chess keys only, without the oa_ prefix, and never the switch's own keys */
    const store = { oa_chgames: '[1]', oa_chset: '{}', oa_actab: '"play"', oa_cbfav: '[]', oa_notes: 'x', oa_chess_mode: 'fianchetto', oa_chess_mode_copied: '1', other: 'y', oa_sf_use: '1', oa_theme: 'dark', oa_model: 'qwen3.5:9b' };
    const keys = Object.keys(store), lsx = { get length() { return keys.length; }, key: i => keys[i], getItem: k => store[k] };
    const fn = new Function('localStorage', /function classicData\(\) \{[\s\S]*?\r?\n    return out;\r?\n  \}/.exec(cm)[0] + '; return classicData();');
    const got = fn(lsx);
    ok('chess mode: progress copy takes the chess keys only', JSON.stringify(Object.keys(got).sort()) === JSON.stringify(['actab', 'cbfav', 'chgames', 'chset', 'model', 'sf_use']), JSON.stringify(Object.keys(got)));
  }
};
