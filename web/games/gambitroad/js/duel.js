/* Gambit Road — duels: one game of ordinary 8x8 chess (check, checkmate, castling, en passant, promotion)
 * against window.Chess (web/js/chess-engine.js) at a set elo. The computer thinks in a Web Worker.
 * GR.Duel.start(duelId) resolves 'win' | 'lose' | 'draw'. GR.Duel.outcome(pos, seen) is pure and testable. */
(function (root) {
  /* game state from the side to move: null while play goes on */
  function outcome(pos, seen) {
    const legal = pos.legal();
    if (!legal.length) return pos.inCheck() ? { winner: -pos.side, txt: 'Checkmate' } : { draw: true, txt: 'Stalemate' };
    if (pos.half >= 100) return { draw: true, txt: 'Fifty moves without a capture or pawn move' };
    if (pos.insufficient()) return { draw: true, txt: 'Neither side can checkmate' };
    if (seen && (seen[pos.key()] || 0) >= 3) return { draw: true, txt: 'The same position three times' };
    return null;
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function start(duelId) {
    const GR = root.GR, C = root.Chess, d = GR.DATA.duels[duelId], Board = GR.Board;
    return new Promise(resolve => {
      const el = Board.open('Duel: ' + d.name), side = el.querySelector('.gb-side'), msg = el.querySelector('.gb-msg'), cv = el.querySelector('.gb-board');
      const pos = new C.Pos().setFen(C.START), seen = {};
      let sel = -1, targets = [], last = null, worker = null, wid = 0, thinking = false, armed = false, done = false, res = null, pendingPromo = null;
      const bump = () => { const k = pos.key(); seen[k] = (seen[k] || 0) + 1; }; bump();
      try { GR.Music.play(d.boss ? 'boss' : 'battle'); } catch (e) { }
      const stopWorker = () => { if (worker) { try { worker.terminate(); } catch (e) { } worker = null; } thinking = false; wid++; };
      const finish = r => { if (done) return; done = true; stopWorker(); window.removeEventListener('resize', redraw); el.remove(); resolve(r); };
      el._finish = finish;
      /* chess-engine squares: 0 = a8 at the top left, same as the drawing order */
      function redraw() {
        const ck = pos.inCheck() ? pos.ksq[pos.side > 0 ? 0 : 1] : -1;
        Board.draw(cv, { w: 8, h: 8, sq: i => pos.b[i], sel, targets, last, check: ck });
      }
      window.addEventListener('resize', redraw);
      function sideHtml() {
        if (res) {
          const win = res.winner === 1, draw = !!res.draw;
          return '<p class="gb-info">' + esc(win ? d.win : draw ? 'A draw. ' + (d.drawText || 'Try again to win outright.') : d.lose) + '</p><div class="gb-btns"><button type="button" class="opt" data-a="done">Continue ›</button></div>';
        }
        if (pendingPromo) return '<p class="gb-info">Promote your pawn to:</p><div class="gb-btns gb-promo">' + [[5, '♕ Queen'], [4, '♖ Rook'], [3, '♗ Bishop'], [2, '♘ Knight']].map(([t, l]) => '<button type="button" class="opt" data-promo="' + t + '">' + l + '</button>').join('') + '</div>';
        return '<p class="gb-info">' + esc(d.intro || '') + '</p><p class="gb-info">You play white. Ordinary chess rules: checkmate wins.</p><div class="gb-btns"><button type="button" class="opt" data-a="resign">🏳 Resign</button></div>';
      }
      function status() {
        side.innerHTML = sideHtml();
        msg.textContent = res ? (res.winner === 1 ? 'You win! ' : res.draw ? 'Draw. ' : 'You lose. ') + res.txt + '.' : thinking ? d.name + ' is thinking…' : pos.inCheck() ? 'Check! Your move.' : 'Your move.';
      }
      function end(r) { res = r; stopWorker(); try { GR.Audio.sfx(r.winner === 1 ? 'level' : 'hurt'); } catch (e) { } status(); redraw(); }
      function play(m) {
        const cap = !!pos.b[(m >> 6) & 63];
        pos.make(m); last = [m & 63, (m >> 6) & 63]; bump();
        try { GR.Audio.sfx(cap ? 'hit' : 'move'); } catch (e) { }
        const o = outcome(pos, seen); if (o) { end(o); return; }
        status(); redraw();
        if (pos.side < 0) think();
      }
      function think() {
        thinking = true; status();
        const my = ++wid, fen = pos.fen();
        const got = r => {
          if (done || my !== wid) return; thinking = false;
          const legal = pos.legal(); let m = r && r.move != null ? r.move : null;
          if (typeof m === 'string') m = pos.fromUci(m, legal);
          if (!legal.includes(m)) m = legal[0];
          if (m == null) { end(outcome(pos, seen) || { draw: true, txt: 'No move' }); return; }
          play(m);
        };
        const local = () => setTimeout(() => got(C.think(new C.Pos().setFen(fen), d.elo, d.ms || 600)), 20);
        try {
          if (!worker) { worker = new Worker('/web/js/chess-engine.js'); worker.onerror = () => { worker = null; if (my === wid) local(); }; }
          worker.onmessage = e => { if (e.data && e.data.id === my) got(e.data); };
          worker.postMessage({ id: my, fen, elo: d.elo, ms: d.ms || 600 });
        } catch (e) { local(); }
      }
      cv.addEventListener('click', ev => {
        if (res || thinking || pos.side < 0 || pendingPromo) return;
        const i = Board.squareAt(cv, ev); if (i < 0) return;
        const legal = pos.legal();
        if (sel >= 0 && targets.includes(i)) {
          const ms = legal.filter(m => (m & 63) === sel && ((m >> 6) & 63) === i);
          sel = -1; targets = [];
          if (ms.length > 1) { pendingPromo = ms; status(); redraw(); return; }
          if (ms.length) play(ms[0]);
          return;
        }
        if (pos.b[i] > 0) { sel = i; targets = [...new Set(legal.filter(m => (m & 63) === i).map(m => (m >> 6) & 63))]; }
        else { sel = -1; targets = []; }
        redraw();
      });
      side.addEventListener('click', ev => {
        const pr = ev.target.closest('button[data-promo]');
        if (pr && pendingPromo) { const t = +pr.dataset.promo, m = pendingPromo.find(x => ((x >> 12) & 7) === t) || pendingPromo[0]; pendingPromo = null; play(m); return; }
        const b = ev.target.closest('button[data-a]'); if (!b) return;
        if (b.dataset.a === 'done') { finish(res.winner === 1 ? 'win' : res.draw ? 'draw' : 'lose'); return; }
        if (b.dataset.a === 'resign') {
          if (!armed) { armed = true; b.textContent = '🏳 Click again to resign'; setTimeout(() => { armed = false; if (b.isConnected) b.textContent = '🏳 Resign'; }, 4000); return; }
          end({ winner: -1, txt: 'You resigned' });
        }
      });
      status(); redraw();
    });
  }

  const API = { outcome, start };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (root && root.GR) root.GR.Duel = API;
})(typeof window !== 'undefined' ? window : null);
