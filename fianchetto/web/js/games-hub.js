// games-hub.js: the Games screen. One card per Board Sense game, with this device's top 5 rounds (read from BoardSense.rounds(), no second store).
// Tab id 'gameshub' ('games' is Famous games).
(() => {
  /* top n rounds of one game: best score first, newer first on a tie */
  const top = (rounds, id, n) => rounds.filter(r => r.g === id && typeof r.s === 'number').sort((a, b) => b.s - a.s || b.t - a.t).slice(0, n || 5);
  const day = t => new Date(t).toISOString().slice(0, 10);
  window.GamesHub = { top, day };
  const UI = window.ChessUI; if (!UI) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  UI.sections.gameshub = host => {
    const BS = window.BoardSense; let inner = null;
    const draw = () => {
      if (inner && inner.stop) { try { inner.stop(); } catch (e) { } } inner = null;
      if (!BS) { host.innerHTML = '<p class="mute">Games are not loaded.</p>'; return; }
      const rs = BS.rounds();
      host.innerHTML = '<div class="wpw"><h2 class="pbh">Games</h2><div class="small mute">Short training games. Your top 5 scores on this device are shown on each card.</div><div class="wcards">' +
        BS.list().map(g => { const t = top(rs, g.id); return '<div class="wcard"><b>' + esc(g.icon || '') + ' ' + esc(g.name) + '</b><span>' + esc(g.desc) + '</span>' +
          (t.length ? '<ol class="small" style="margin:6px 0;padding-left:20px">' + t.map(r => '<li>' + Math.round(r.s * 100) + '% <span class="mute">' + day(r.t) + '</span></li>').join('') + '</ol>' : '<span class="small mute">No scores yet.</span>') +
          '<i class="wgo" data-g="' + esc(g.id) + '">Open</i></div>'; }).join('') + '</div>' +
        '</div>';
    };
    host.onclick = e => { const b = e.target.closest('[data-g]'); if (b && BS) { inner = BS.play(b.dataset.g, host, { onExit: draw }); } };
    draw();
    return () => { host.onclick = null; if (inner && inner.stop) { try { inner.stop(); } catch (e) { } } };
  };
})();
