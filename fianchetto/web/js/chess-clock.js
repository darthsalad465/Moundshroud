// Chess clock panel shared by every chess page with a game on it (Play, Online, and through Online the Tournament, Career and Clubs games, and Daily).
// The panel (class ckp) sits to the left of the board column inside a .ckw row that centres it on the board; ChessClock.paint(panel, blocks) draws the clocks.
(() => {
  const css = '.ckw{display:flex;gap:16px;align-items:center}.ckp{width:178px;flex:none;padding:12px;border-radius:14px;background:var(--panel);border:1px solid var(--line)}.ckp .ckh{font-size:12px;color:var(--mute);margin-bottom:8px;letter-spacing:.04em}' +
    '.ckb{padding:10px 12px;border-radius:12px;margin-bottom:10px;background:var(--panel2);color:var(--text);transition:background .2s}.ckb:last-child{margin-bottom:0}.ckb.on{background:var(--acc);color:var(--onacc)}.ckb .w{font-size:13px;opacity:.9;line-height:1.25;max-height:2.5em;overflow:hidden}' +
    '.ckb .t{font:700 34px/1.15 "Cascadia Mono",Consolas,monospace;letter-spacing:.02em}.ckb.low:not(.on) .t{color:var(--bad)}.ckb.low.on .t{animation:ckpulse 1s ease-in-out infinite}.ckb .s{font-size:12.5px;opacity:.9;margin-top:2px}@keyframes ckpulse{50%{opacity:.55}}' +
    '@media(max-width:1100px){.ckp{width:160px}.ckb .t{font-size:30px}}' +
    '@media(max-width:820px){.ckw{flex-direction:column;align-items:stretch;gap:8px}.ckw>.ckp{order:2;width:auto;display:flex;gap:8px;padding:6px}.ckp .ckh{display:none}.ckp .ckb{flex:1 1 0;min-width:0;margin:0;padding:6px 10px}.ckp .ckb .t{font-size:24px}}';   // phone (Leif, Nov 10): the clocks were beside the board and pushed it off the screen; now one row of two under the board
  if (!document.getElementById('ckcss')) { const s = document.createElement('style'); s.id = 'ckcss'; s.textContent = css; document.head.appendChild(s); }
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  window.ChessClock = {
    /* blocks, top of the board first: { who, t (the time as text), on (this side is to move), low (running out), sub (a small line under the time) } */
    paint(el, blocks) {
      if (!el) return; if (!blocks || !blocks.length) { el.style.display = 'none'; return; }
      el.style.display = ''; el.innerHTML = '<div class="ckh">CLOCKS</div>' + blocks.map(b => '<div class="ckb' + (b.on ? ' on' : '') + (b.low ? ' low' : '') + '"><div class="w">' + esc(b.who) + '</div><div class="t">' + esc(b.t) + '</div>' + (b.sub ? '<div class="s">' + esc(b.sub) + '</div>' : '') + '</div>').join('');
    }
  };
})();
