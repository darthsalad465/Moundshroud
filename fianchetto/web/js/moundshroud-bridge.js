// Moundshroud bridge: lets Fianchetto run inside Moundshroud's chess section (an iframe opened with ?ms=<Moundshroud origin>).
// Loaded FIRST in index.html, before looks-data.js. Does nothing at all without ?ms= (Fianchetto on its own is unchanged).
// At load: picks the Moundshroud layout on the very first start (so the first-start picker is skipped) and turns the automatic
// book-picture shrinking off unless the user already chose (the books folder is shared with Moundshroud's own shelf).
// Then, once the page is built, it listens to its parent, and only to the origin named in ?ms=:
//   { ms: 'open-book', id }   open that book in the Library reader          { ms: 'tab', id }        show that page (A.showPage)
//   { ms: 'import', data }    copy saved data in (keys without the oa_ prefix; ChessApp.store.importAll), answers { ms: 'imported', n }
//   { ms: 'theme', vars }     CSS variables to set on <html> (Moundshroud's colours)
//   { ms: 'low-power', on }   low-power mode on or off
// and posts { ms: 'ready' } to the parent. Inside Moundshroud nothing may open another window, so the "Play on a real chess site"
// and Lichess cards say so instead of offering buttons that would open one.
(function () {
  var q = new URLSearchParams(location.search), parentOrigin = q.get('ms') || sessionStorage.getItem('ms-origin');
  if (!parentOrigin || window.parent === window) return;
  try { var u = new URL(parentOrigin); parentOrigin = u.origin !== 'null' ? u.origin : u.protocol + '//' + u.host; } catch (e) { return; }   // app://moundshroud (the desktop app) is a custom scheme
  sessionStorage.setItem('ms-origin', parentOrigin);
  window.MS_EMBED = { origin: parentOrigin };
  try {
    if (localStorage.getItem('oa_look') === null) localStorage.setItem('oa_look', JSON.stringify({ layout: 'moundshroud', theme: 'midnight' }));
    if (localStorage.getItem('oa_books:autosmall') === null) localStorage.setItem('oa_books:autosmall', 'false');
  } catch (e) { }

  var NOTE = '<div class="card" style="padding:12px"><b>Not inside Moundshroud</b><p class="mute small" style="margin:6px 0 0">Playing on real chess sites opens another window, and Moundshroud keeps everything in its own window. Use the Online tab or the bots here instead.</p></div>';
  var post = function (m) { try { window.parent.postMessage(m, parentOrigin); } catch (e) { } };
  window.MS_EMBED.chooseAIAgent = function () { post({ ms: 'my-ai-agents' }); };
  var hasA = function () { return typeof A !== 'undefined'; };

  function onMessage(e) {
    if (e.origin !== parentOrigin || e.source !== window.parent) return;
    var m = e.data || {};
    try {
      if (m.ms === 'open-book' && hasA() && A.chessbooks && A.chessbooks.openById) A.chessbooks.openById(String(m.id || '')).then(function (ok) { post({ ms: 'book-opened', id: m.id, ok: !!ok }); });
      else if (m.ms === 'tab' && hasA() && A.showPage) A.showPage(String(m.id || 'chess'));
      else if (m.ms === 'import' && window.ChessApp && ChessApp.store) post({ ms: 'imported', n: ChessApp.store.importAll({ app: 'Fianchetto', version: 1, data: m.data || {} }) });
      else if (m.ms === 'theme' && m.vars) Object.keys(m.vars).forEach(function (k) { if (/^--[\w-]+$/.test(k)) document.documentElement.style.setProperty(k, String(m.vars[k])); });
      else if (m.ms === 'low-power' && hasA() && A.power) { if (m.on && A.power.enable) A.power.enable(); else if (!m.on && A.power.disable) A.power.disable(); }
    } catch (err) { post({ ms: 'error', what: m.ms, error: String(err && err.message || err) }); }
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (window.PlaySites) PlaySites.card = function () { return NOTE; };
    if (window.LichessPlay) { LichessPlay.card = function () { return NOTE; }; LichessPlay.login = null; }
    window.addEventListener('message', onMessage);
    post({ ms: 'ready' });
  });
})();
