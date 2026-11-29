// Stand-in for Moundshroud's Entertainment hub (play.js). The chess files expect A.play.games.chess to exist and call chess.mount(el, api);
// this file provides just that, plus the two-tab page (Chess / Library).
(() => {
  const P = A.play = {
    games: {}, diffs: {}, cur: null,
    active: () => !!P.cur, exit() { }, open() { A.showPage('chess'); },
    level: id => { const v = +ls.get('pd_' + id, '1'); return v === 0 || v === 2 ? v : 1; },
    best: id => { const v = ls.get('hs_' + id, ''); return v === '' ? null : +v; },
    submit(id, score, lower) { const b = P.best(id), better = b === null || (lower ? score < b : score > b); if (better) ls.set('hs_' + id, String(score)); return better; },
    fit() { }, focus() { }
  };

  /* ---- pages ---- */
  A.pages = { chess: { label: 'Chess' }, library: { label: 'Library', onShow: () => A.chessbooks && A.chessbooks.shown() } };
  A.showPage = name => {
    if (!A.pages[name]) return; A.cur = name; ls.set('page', name);
    for (const n in A.pages) { $('p-' + n).classList.toggle('on', n === name); }
    document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.page === name));
    if (A.pages[name].onShow) A.pages[name].onShow();
  };
  const nav = $('nav'); nav.innerHTML = Object.keys(A.pages).map(n => '<button data-page="' + n + '">' + A.pages[n].label + '</button>').join('');
  nav.onclick = e => { const b = e.target.closest('[data-page]'); if (b) A.showPage(b.dataset.page); };

  /* ---- start chess ---- */
  function mountChess() {
    const g = P.games.chess, root = $('p-chess');
    if (!g) { root.innerHTML = '<div class="card" style="margin:20px">The chess module did not load. Check the browser console (F12) for the first red error.</div>'; return; }
    root.innerHTML = '<span id="plhud" hidden></span>' +   // api.hud text goes here; the old game-name + speaker row is gone (sound effects switch: Settings > Data)
      '<div id="plstage" class="scroll" style="flex:1;display:flex;flex-direction:column;align-items:center;padding:12px;outline:none" tabindex="0"></div>';
    const api = { hud: t => { const h = $('plhud'); if (h) h.textContent = t; }, submit: (s, lower) => P.submit('chess', s, lower), id: 'chess', level: P.level('chess') };
    P.cur = { id: 'chess' };
    try { if (A.sfx && A.sfx.attach) P.cur.off = A.sfx.attach('chess', $('plstage'), api); } catch (e) { console.warn('sfx attach', e); }
    try { P.cur.stop = g.mount($('plstage'), api) || null; } catch (e) { console.error(e); A.toast('Chess could not start. Reload the page and try again.', 5000); }
  }

  /* ---- keep-alive ping (lets the Stockfish study loop know the page is open) and model list for the AI coach ---- */
  const ping = () => fetch('/api/ping').catch(() => { });
  ping(); setInterval(ping, 30000);
  /* the model list is filled by ChessApp.ai.loadModels() (app-core.js) */

  addEventListener('load', () => { mountChess(); A.showPage(ls.get('page', 'chess') === 'library' ? 'library' : 'chess'); });
})();
