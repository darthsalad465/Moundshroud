// RetryKit: after a wrong move, every puzzle-like screen offers the same three choices: Retry, Show the move, Try other moves (with a way back).
// Use: RetryKit.offer(board, el, { best: 'e2e4' | null, onRetry, onShow, onBack }) after a wrong answer. It never touches scoring: the screen counts the miss itself.
(() => {
  const FILES = 'abcdefgh', sq = n => (8 - +n[1]) * 8 + FILES.indexOf(n[0]);
  const squares = u => (typeof u === 'string' && /^[a-h][1-8][a-h][1-8]/.test(u)) ? [sq(u.slice(0, 2)), sq(u.slice(2, 4))] : null;   // board squares of a uci move, or null
  function offer(board, el, o) {
    o = o || {}; if (!board || !el) return { clear() { } };
    const fen = board.pos.fen(), who = o.who !== undefined ? o.who : board.who, flipped = board.flipped, onmove = board.onmove, sqs = squares(o.best);
    const reset = () => { board.set(fen, { who, flipped }); board.marks = {}; board.onmove = onmove; board.draw && board.draw(); };
    const clear = () => { el.innerHTML = ''; el.onclick = null; board.onmove = onmove; };   // always hands the board back to the screen
    let exploring = false; const buttons = () => {
      el.innerHTML = '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px"><button class="pri" data-rk="retry">Retry</button>' + (sqs ? '<button class="ib" data-rk="show">Show the move</button>' : '') + (o.practice === false ? '' : '<button class="ib" data-rk="other">Try other moves</button>') + '</div>';
      el.onclick = e => { const b = e.target.closest && e.target.closest('[data-rk]'); if (!b) return; const k = b.dataset.rk; if (!exploring && board.pos.fen() !== fen) return clear();   // stale buttons from an earlier position
        if (k === 'retry') { reset(); clear(); o.onRetry && o.onRetry(); }
        else if (k === 'show') { board.marks = {}; board.marks[sqs[0]] = 'hint'; board.marks[sqs[1]] = 'hint'; board.draw && board.draw(); o.onShow && o.onShow(); }
        else if (k === 'other') { exploring = true; reset(); board.who = 2; board.onmove = m => board.play(m); el.innerHTML = '<div class="small mute" style="margin-top:6px">Free board: move any piece, either side. It does not count.</div><div class="row" style="gap:6px;margin-top:6px"><button class="ib" data-rk="undo">Undo</button><button class="ib" data-rk="back">Back to the puzzle</button><button class="pri" data-rk="ready">Ready to solve</button></div>'; }
        else if (k === 'undo') board.undo && board.undo();
        else if (k === 'ready') { exploring = false; reset(); clear(); o.onRetry && o.onRetry(); }
        else if (k === 'back') { exploring = false; reset(); buttons(); o.onBack && o.onBack(); } };
    };
    buttons(); return { clear, restore: () => { reset(); clear(); } };
  }
  // Practice on the MAIN board (no small second board): saves the board exactly, frees it for both sides, and puts it back on Back or Ready to solve.
  // o: { fen (start the practice here; default the current position), engine() -> note text | null (adds an Engine move button), onPause(true|false) (stop / restart a clock), onBack(), onReady() }
  function practice(board, el, o) {
    o = o || {}; if (!board || !el) return { end() { } };
    const s = { fen: board.pos.fen(), who: board.who, flipped: board.flipped, onmove: board.onmove, marks: board.marks, last: board.last }; let on = true;
    const put = () => { board.set(o.fen || s.fen, { who: 2, flipped: s.flipped, anim: false }); board.marks = {}; board.onmove = m => board.play(m); board.draw && board.draw(); };
    const end = ready => { if (!on) return; on = false; board.set(s.fen, { who: s.who, flipped: s.flipped, anim: false }); board.marks = s.marks; board.last = s.last; board.onmove = s.onmove; board.draw && board.draw(); el.innerHTML = ''; el.onclick = null; o.onPause && o.onPause(false); const f = ready ? o.onReady : o.onBack; f && f(); };
    o.onPause && o.onPause(true); put();
    el.innerHTML = '<div class="small mute" style="margin-top:6px">Practice on the board: move any piece, either side. It does not count.</div><div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px"><button class="ib" data-rk="undo">Undo</button><button class="ib" data-rk="reset">Reset</button>' + (o.engine ? '<button class="ib" data-rk="eng">Engine move</button>' : '') + '<button class="ib" data-rk="back">Back</button><button class="pri" data-rk="ready">Ready to solve</button></div><div class="small mute" data-rk-note style="margin-top:4px"></div>';
    el.onclick = e => { const b = e.target.closest && e.target.closest('[data-rk]'); if (!b || !on) return; const k = b.dataset.rk;
      if (k === 'undo') board.undo && board.undo(); else if (k === 'reset') put(); else if (k === 'eng') { const t = o.engine(board), n = el.querySelector('[data-rk-note]'); if (n && t) n.textContent = t; } else end(k === 'ready'); };
    return { end: () => end(false) };
  }
  const slot = after => { let d = after.nextElementSibling; if (!d || !d.classList.contains('rkslot')) { d = document.createElement('div'); d.className = 'rkslot'; after.parentNode.insertBefore(d, after.nextSibling); } return d; };   // a spot right under a message box
  const wipe = after => { const d = after && after.nextElementSibling; if (d && d.classList.contains('rkslot')) d.innerHTML = ''; };
  // One shared 'Practice on the main board' setting for every screen (was pzset and bs-tactic each). Default on; falls back to a plain variable with no store.
  let mem = true;
  const pref = () => { try { const v = window.ChessApp.store.get('practice-main', null); return v == null ? mem : v !== false; } catch (e) { return mem; } };
  const setPref = v => { mem = v !== false; try { window.ChessApp.store.set('practice-main', mem); } catch (e) { } };
  window.RetryKit = { offer, practice, squares, slot, wipe, pref, setPref };
})();
