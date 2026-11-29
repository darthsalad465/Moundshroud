// Share a position: copy FEN, copy a #fen= link, save the board as a PNG; and open a #fen= link on load. Plain script, window.ChessShare.
(() => {
  const A = window.ChessApp;
  const validFen = fen => {
    const f = String(fen || '').trim().split(/\s+/), rows = (f[0] || '').split('/'); if (rows.length !== 8 || !/^[wb]$/.test(f[1] || 'w')) return false;
    let k = 0, K = 0; for (let r = 0; r < 8; r++) { let n = 0; for (const ch of rows[r]) { if (/[1-8]/.test(ch)) n += +ch; else if (/[pnbrqkPNBRQK]/.test(ch)) { n++; if (ch === 'k') k++; if (ch === 'K') K++; if (/[pP]/.test(ch) && (r === 0 || r === 7)) return false; } else return false; } if (n !== 8) return false; }
    return k === 1 && K === 1;
  };
  const link = fen => location.href.split('#')[0] + '#fen=' + encodeURIComponent(fen);
  const fenOf = hash => { const m = /^#fen=(.+)$/.exec(hash || ''); let f = null; try { f = m && decodeURIComponent(m[1]); } catch (e) { } return f && validFen(f) ? f.trim() : null; };
  const toImg = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
  async function pieceImg(pc) {
    const im = pc.querySelector('img'); if (im) return im.complete && im.naturalWidth ? im : toImg(im.src);
    const sv = pc.querySelector('svg'); if (!sv) return null;
    const cl = sv.cloneNode(true), src = [sv, ...sv.querySelectorAll('*')], dst = [cl, ...cl.querySelectorAll('*')];
    src.forEach((s, i) => { const cs = getComputedStyle(s); dst[i].setAttribute('style', 'fill:' + cs.fill + ';stroke:' + cs.stroke + ';stroke-width:' + cs.strokeWidth + ';stroke-linejoin:round;font:' + cs.font); });
    cl.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); cl.setAttribute('width', 90); cl.setAttribute('height', 90);
    return toImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(cl)));
  }
  // Draws what the board shows right now (same colours, piece set, side up). shortcut: no arrows/coordinates, add if wanted.
  async function png(board) {
    const sq = [...board.el.querySelectorAll('.chs')], S = 90, cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = cv.height = S * 8;
    for (let i = 0; i < sq.length && i < 64; i++) {
      const x = (i & 7) * S, y = (i >> 3) * S, cs = getComputedStyle(sq[i]); g.fillStyle = cs.backgroundColor; g.fillRect(x, y, S, S);
      const pc = sq[i].querySelector('.pc'); if (!pc) continue;
      const im = await pieceImg(pc); if (im) g.drawImage(im, x, y, S, S);
      else { g.font = (S * 0.8) + 'px "Segoe UI Symbol",serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = getComputedStyle(pc).color; g.fillText(pc.textContent, x + S / 2, y + S / 2); }
    }
    cv.toBlob(b => { if (!b) return A.toast('Could not save the picture'); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'fianchetto-position.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); });
  }
  // Frames of a game for the GIF: each is { b: 64 piece letters (a8 first, '' = empty), mv: [from,to] or null }. Pure, no board needed.
  const GLY = { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙', k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
  function frames(startFen, ucis) {
    const b = []; for (const ch of String(startFen).split(' ')[0]) { if (ch === '/') continue; if (/\d/.test(ch)) for (let k = 0; k < +ch; k++) b.push(''); else b.push(ch); }
    const sq = u => (8 - +u[1]) * 8 + (u.charCodeAt(0) - 97), out = [{ b: b.slice(), mv: null }];
    for (const u of ucis || []) {
      if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(u)) break; const f = sq(u.slice(0, 2)), t = sq(u.slice(2, 4)), p = b[f]; if (!p) break;
      if (/^[pP]$/.test(p) && f % 8 !== t % 8 && !b[t]) b[f > t ? t + 8 : t - 8] = ''; // en passant
      if (/^[kK]$/.test(p) && Math.abs(t - f) === 2) { const rf = t > f ? f + 3 : f - 4, rt = t > f ? f + 1 : f - 1; b[rt] = b[rf]; b[rf] = ''; }
      b[t] = u[4] ? (p === p.toUpperCase() ? u[4].toUpperCase() : u[4]) : p; b[f] = ''; out.push({ b: b.slice(), mv: [f, t] });
    }
    return out;
  }
  // The QR text: a #fen= link when the app runs from a real address a phone could open, else the plain FEN.
  const qrText = fen => { const l = link(fen); return /^https?:\/\/(?!localhost|127\.|\[)/.test(l) && l.length <= 400 ? l : fen; };
  // A canvas with the QR code for any text. Other features (join codes) can call ChessApp.share.qr(text).
  function qr(text, px) {
    const q = window.qrcode(0, 'L'); q.addData(String(text)); q.make(); const n = q.getModuleCount(), m = Math.max(2, Math.floor((px || 260) / (n + 8))), cv = document.createElement('canvas'), g = cv.getContext('2d');
    cv.width = cv.height = (n + 8) * m; g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = '#000';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) g.fillRect((c + 4) * m, (r + 4) * m, m, m);
    return cv;
  }
  // The whole game in a link: #g=<moves>, one base64 character per square (from, to; a promotion adds ~q) -- 2 characters a move. Trimmed: #g=<moves>&fen=<start>.
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', LIM = 400;
  const sqc = u => B64[(+u[1] - 1) * 8 + u.charCodeAt(0) - 97];
  const encMoves = ucis => ucis.map(u => sqc(u.slice(0, 2)) + sqc(u.slice(2, 4)) + (u[4] ? '~' + u[4] : '')).join('');
  function decMoves(str) {
    const out = []; for (let i = 0; i < str.length; i += 2) {
      const a = B64.indexOf(str[i]), b = B64.indexOf(str[i + 1]); if (a < 0 || b < 0) return null; let u = 'abcdefgh'[a % 8] + (1 + (a >> 3)) + 'abcdefgh'[b % 8] + (1 + (b >> 3));
      if (str[i + 2] === '~') { if (!/[qrbn]/.test(str[i + 3] || '')) return null; u += str[i + 3]; i += 2; } out.push(u);
    } return out;
  }
  const gameOf = hash => {
    const m = /^#g=([A-Za-z0-9_~-]+)(?:&fen=(.+))?$/.exec(hash || ''); if (!m) return null; let fen = START; try { if (m[2]) fen = decodeURIComponent(m[2]); } catch (e) { return null; }
    const moves = decMoves(m[1]); return moves && moves.length && validFen(fen) ? { startFen: fen.trim(), moves } : null;
  };
  // { text, note } for the QR: the whole game as a link, else its last moves (with the position before them), else the position (see qrText). The game must end at fen.
  function qrFor(fen, game) {
    const t = qrText(fen), base = location.href.split('#')[0] + '#g=', C = window.Chess, mv = game && game.moves || [];
    if (t === fen || !mv.length || !C || (game.startFen && game.startFen.split(' ')[0] !== START.split(' ')[0])) return { text: t, note: t === fen ? 'Scan to read the FEN' : 'Scan to open this position' };
    try {
      const p = new C.Pos().setFen(START), fens = [p.fen()]; for (const u of mv) { const m = p.fromUci(u); if (!m && m !== 0) return { text: t, note: 'Scan to open this position' }; p.make(m); fens.push(p.fen()); }
      if (fens[mv.length].split(' ')[0] !== fen.split(' ')[0]) return { text: t, note: 'Scan to open this position' };
      let n = mv.length; if ((base + encMoves(mv)).length <= LIM) return { text: base + encMoves(mv), note: 'Scan to open the whole game' };
      for (n = mv.length - 1; n > 0; n--) { const l = base + encMoves(mv.slice(-n)) + '&fen=' + encodeURIComponent(fens[mv.length - n]); if (l.length <= LIM) return { text: l, note: 'Too long for one code: it holds the last ' + n + ' moves' }; }
    } catch (e) { }
    return { text: t, note: 'Scan to open this position' };
  }
  function showQr(fen, game) {
    if (!window.qrcode) return A.toast('QR code is not available'); const q = qrFor(fen, game), t = q.text, d = document.createElement('div');
    d.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center'; const box = document.createElement('div'); box.style.cssText = 'background:#fff;color:#000;padding:14px;border-radius:10px;text-align:center;max-width:90vw';
    box.appendChild(qr(t)); box.insertAdjacentHTML('beforeend', '<div style="font:12px sans-serif;margin:8px 0">' + q.note + '</div><button class="ib">Close</button>'); d.appendChild(box); d.onclick = e => { if (e.target === d || e.target.tagName === 'BUTTON') d.remove(); }; document.body.appendChild(d);
  }
  // Animated GIF of the game, with the board's own piece set and light/dark square colours (text glyphs only when the set is glyphs). shortcut: white at the bottom.
  // The board's own piece set as one image per piece letter (null = the set is text glyphs, so the GIF draws those).
  async function setImgs(board) {
    const CS = window.ChessSet, out = {}; if (!CS || !CS.html) return out;
    for (const l of 'pnbrqkPNBRQK') {
      const h = document.createElement('div'); h.className = 'chs'; h.style.cssText = 'position:absolute;visibility:hidden;width:90px;height:90px'; h.innerHTML = CS.html((l === l.toUpperCase() ? 1 : -1) * ('pnbrqk'.indexOf(l.toLowerCase()) + 1));
      board.el.appendChild(h); try { const pc = h.querySelector('.pc'); out[l] = pc ? await pieceImg(pc) : null; } catch (e) { out[l] = null; } h.remove();
    }
    return out;
  }
  async function gif(board, game) {
    const G = window.gifenc; if (!G) return A.toast('GIF maker is not available'); const sq = board.el.querySelectorAll('.chs'); if (sq.length < 2) return;
    const imgs = await setImgs(board), lt = getComputedStyle(sq[0]).backgroundColor, dk = getComputedStyle(sq[1]).backgroundColor, S = 40, fr = frames(game.startFen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', game.moves).slice(0, 400), cv = document.createElement('canvas'), g = cv.getContext('2d'), enc = G.GIFEncoder();
    cv.width = cv.height = S * 8; g.font = (S * 0.85) + 'px "Segoe UI Symbol",serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    fr.forEach((f, k) => {
      for (let i = 0; i < 64; i++) { const x = (i & 7) * S, y = (i >> 3) * S; g.fillStyle = ((i & 7) + (i >> 3)) % 2 ? dk : lt; g.fillRect(x, y, S, S); if (f.mv && f.mv.includes(i)) { g.fillStyle = 'rgba(255,220,0,.35)'; g.fillRect(x, y, S, S); } if (f.b[i] && imgs[f.b[i]]) g.drawImage(imgs[f.b[i]], x, y, S, S); else if (f.b[i]) { g.fillStyle = f.b[i] === f.b[i].toUpperCase() ? '#fff' : '#000'; g.strokeStyle = f.b[i] === f.b[i].toUpperCase() ? '#000' : '#fff'; g.lineWidth = 1.5; g.strokeText(GLY[f.b[i]], x + S / 2, y + S / 2); g.fillText(GLY[f.b[i]], x + S / 2, y + S / 2); } }
      const px = g.getImageData(0, 0, cv.width, cv.height).data, pal = G.quantize(px, 32); enc.writeFrame(G.applyPalette(px, pal), cv.width, cv.height, { palette: pal, delay: k === fr.length - 1 ? 2000 : 700 });
    });
    enc.finish(); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([enc.bytes()], { type: 'image/gif' })); a.download = 'fianchetto-game.gif'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  // Adds the share buttons to a toolbar row. getBoard returns the ChessUI.Board that shows the position; getGame (optional) returns { startFen?, moves: [uci] } for the GIF button.
  function bar(row, getBoard, getGame) {
    row.insertAdjacentHTML('beforeend', '<button class="ib" data-sh="fen" title="Copy the position as a FEN">Copy FEN</button><button class="ib" data-sh="link" title="Copy a link that opens this position in Fianchetto">Copy link</button><button class="ib" data-sh="png" title="Save the board as a picture">Save PNG</button><button class="ib" data-sh="qr" title="Show the position as a QR code">QR</button>' + (getGame ? '<button class="ib" data-sh="gif" title="Save the game as an animated GIF">Save GIF</button>' : ''));
    row.addEventListener('click', e => {
      const b = e.target.closest('[data-sh]'); if (!b) return; const bd = getBoard(); if (!bd) return; const k = b.dataset.sh;
      if (k === 'png') png(bd); else if (k === 'qr') showQr(bd.pos.fen(), getGame && getGame()); else if (k === 'gif') { const gm = getGame(); if (gm && gm.moves.length) gif(bd, gm); else A.toast('No moves to save yet'); } else window.A.copy(k === 'fen' ? bd.pos.fen() : link(bd.pos.fen()));
    });
  }
  window.ChessShare = { validFen, link, fenOf, png, bar, frames, qrText, qr, gif, encMoves, decMoves, gameOf, qrFor };
  A.share = { qr };
  // open a #fen= link: the Analysis tab with that position
  addEventListener('load', () => setTimeout(() => {
    const fen = fenOf(location.hash), gm = fen ? null : gameOf(location.hash), UI = window.ChessUI; if (!(fen || gm) || !UI || !UI.show) return;
    UI.pending = { game: { white: 'White', black: 'Black', result: '*', event: 'Analysis board', moves: gm ? gm.moves : [], startFen: fen || gm.startFen, src: 'board', free: !gm } }; UI.show('analysis');
  }, 0));
})();
