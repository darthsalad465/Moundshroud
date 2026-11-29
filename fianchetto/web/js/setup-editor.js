// Position setup editor, shared by the PDF reader and the HTML book reader.
//   SetupEditor.open({ title, hint, fen, current, ref, skipChoose, saveLabel, onSave(fen), onCancel() })
//     - Unless skipChoose is set, it first asks: Clear / Start / Current (Current = o.current, the position on the reader's board).
//     - fen: the position to start from when skipChoose is set.  ref: a picture (URL) of the book's diagram, shown above the board.
//     - onSave(fen, { truth }) gets a full FEN. The editor has already closed itself by then.
//     - truthLabel: shows a tick box with this text ("this is the true position of the book's diagram"); truth says whether it was ticked. truthDefault: ticked from the start.
//   into: an element to draw the editor in (inline, no dialog; the lesson uses it). noKeep: true skips the automatic 'Saved position' / 'Cancelled edit' entries.
//   Keys: Shift+letter picks a white piece, Ctrl+letter a black one (a plain letter keeps the colour already picked, white at first), x = eraser, h or Esc = hand (drag only), f = flip.
//   Click or drag over squares to place the picked piece. Drag a piece to move it, drop it off the board to delete it. Right-click removes.
//   My positions: a list inside the editor (ChessApp.store key 'setuppos'). Named saves stay until deleted. Every Save and every cancelled edit is also kept as an 'auto' entry (newest 30).
//   Also exported: SetupEditor.parse(fen), toFen(state), issues(state), saved.keep(fen, name, auto), saved.list()
(() => {
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const LET = 'pnbrqk', FILES = 'abcdefgh';
  const GL = { 1: '♙', 2: '♘', 3: '♗', 4: '♖', 5: '♕', 6: '♔', '-1': '♟', '-2': '♞', '-3': '♝', '-4': '♜', '-5': '♛', '-6': '♚' };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- FEN <-> state.  state = { sq: 64 numbers (0 = a8, 63 = h1; + white, - black; 1..6 = p n b r q k), side: 'w'|'b', castle: 'KQkq' subset, ep: file 0..7 or -1 } ---------- */
  function parse(fen) {
    const f = String(fen || '').trim().split(/\s+/), rows = (f[0] || '').split('/'); if (rows.length !== 8) return null;
    const sq = [];
    for (const row of rows) {
      let n = 0;
      for (const ch of row) {
        if (/[1-8]/.test(ch)) { for (let k = 0; k < +ch; k++) sq.push(0); n += +ch; }
        else { const t = LET.indexOf(ch.toLowerCase()) + 1; if (!t) return null; sq.push(ch === ch.toUpperCase() ? t : -t); n++; }
      }
      if (n !== 8) return null;
    }
    return { sq, side: f[1] === 'b' ? 'b' : 'w', castle: f[2] && f[2] !== '-' ? f[2].replace(/[^KQkq]/g, '') : '', ep: f[3] && /^[a-h][36]$/.test(f[3]) ? FILES.indexOf(f[3][0]) : -1 };
  }
  function toFen(st) {
    const rows = [];
    for (let r = 0; r < 8; r++) { let t = '', n = 0; for (let c = 0; c < 8; c++) { const p = st.sq[r * 8 + c]; if (!p) { n++; continue; } if (n) { t += n; n = 0; } const l = LET[Math.abs(p) - 1]; t += p > 0 ? l.toUpperCase() : l; } if (n) t += n; rows.push(t); }
    return rows.join('/') + ' ' + st.side + ' ' + (st.castle || '-') + ' ' + (st.ep >= 0 ? FILES[st.ep] + (st.side === 'w' ? '6' : '3') : '-') + ' 0 1';
  }
  /* which castling rights make sense (king and rook on their home squares) and which en passant files are possible */
  const castleOk = (sq, c) => c === 'K' ? sq[60] === 6 && sq[63] === 4 : c === 'Q' ? sq[60] === 6 && sq[56] === 4 : c === 'k' ? sq[4] === -6 && sq[7] === -4 : sq[4] === -6 && sq[0] === -4;
  const epOk = (sq, side, f) => side === 'w' ? sq[24 + f] === -1 && !sq[16 + f] && !sq[8 + f] : sq[32 + f] === 1 && !sq[40 + f] && !sq[48 + f];
  const tidy = st => { st.castle = 'KQkq'.split('').filter(c => st.castle.includes(c) && castleOk(st.sq, c)).join(''); if (st.ep >= 0 && !epOk(st.sq, st.side, st.ep)) st.ep = -1; };

  /* ---------- legality checks: [{ t: 'err' | 'warn', m }] ---------- */
  function issues(st) {
    const out = [], sq = st.sq, cnt = p => sq.filter(x => x === p).length;
    for (const [s, name] of [[1, 'White'], [-1, 'Black']]) {
      const k = cnt(6 * s), p = cnt(s), n = cnt(2 * s), b = cnt(3 * s), r = cnt(4 * s), q = cnt(5 * s), tot = k + p + n + b + r + q;
      if (k > 1) out.push({ t: 'err', m: name + ' has ' + k + ' kings.' });
      else if (!k) out.push({ t: 'warn', m: name + ' has no king (fine for a book example).' });
      if (p > 8) out.push({ t: 'err', m: name + ' has ' + p + ' pawns (the most is 8).' });
      if (tot > 16) out.push({ t: 'err', m: name + ' has ' + tot + ' pieces (the most is 16).' });
      else if (p <= 8 && Math.max(0, q - 1) + Math.max(0, r - 2) + Math.max(0, b - 2) + Math.max(0, n - 2) > 8 - p) out.push({ t: 'err', m: name + ' has more pieces than the missing pawns could have become.' });
    }
    if (sq.slice(0, 8).concat(sq.slice(56)).some(p => Math.abs(p) === 1)) out.push({ t: 'err', m: 'A pawn is on the first or last rank.' });
    const wk = sq.indexOf(6), bk = sq.indexOf(-6);
    if (wk >= 0 && bk >= 0 && cnt(6) === 1 && cnt(-6) === 1) {
      if (Math.max(Math.abs((wk >> 3) - (bk >> 3)), Math.abs((wk & 7) - (bk & 7))) <= 1) out.push({ t: 'err', m: 'The two kings touch.' });
      else try {
        const P = new Chess.Pos().setFen(toFen(st)), mover = st.side === 'w' ? 1 : -1, other = -mover;
        if (P.attacked(other > 0 ? wk : bk, mover)) out.push({ t: 'err', m: (other > 0 ? 'White' : 'Black') + ' is in check, but it is ' + (mover > 0 ? 'White' : 'Black') + '\'s move.' });
      } catch (e) { }
    }
    return out;
  }

  /* ---------- my positions: saved in ChessApp.store (browser storage; it is part of the app's backup file) ---------- */
  const SV_KEY = 'setuppos', SV_AUTO = 30, SV_ALL = 200;
  const svRead = () => { try { const S = window.ChessApp && ChessApp.store, v = S ? S.get(SV_KEY, []) : JSON.parse(localStorage.getItem(SV_KEY) || '[]'); return Array.isArray(v) ? v.filter(x => x && x.fen && parse(x.fen)) : []; } catch (e) { return []; } };
  const svWrite = a => { try { const S = window.ChessApp && ChessApp.store; if (S) return S.set(SV_KEY, a) !== false; localStorage.setItem(SV_KEY, JSON.stringify(a)); return true; } catch (e) { return false; } };
  const hasPieces = fen => { const p = parse(fen); return !!p && p.sq.some(x => x); };
  /* keep a position. auto = the editor kept it by itself (a Save or a cancelled edit); a named save never gets pushed out by auto ones */
  function svKeep(fen, name, auto) {
    if (!hasPieces(fen)) return false;
    let a = svRead();
    if (auto && a.some(x => x.fen === fen)) return true;                         // already there
    a = a.filter(x => !(x.fen === fen && x.auto) && !(!auto && x.name === name && !x.auto));
    a.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: String(name || 'Position').slice(0, 60), fen, t: Date.now(), auto: !!auto });
    const autos = a.filter(x => x.auto); if (autos.length > SV_AUTO) { const drop = new Set(autos.sort((x, y) => x.t - y.t).slice(0, autos.length - SV_AUTO).map(x => x.id)); a = a.filter(x => !drop.has(x.id)); }
    if (a.length > SV_ALL) a = a.sort((x, y) => x.t - y.t).slice(a.length - SV_ALL);
    return svWrite(a);
  }
  /* pure helpers (tested in tools/setup-editor-test.js) */
  // piece key: Shift+letter = white, Ctrl+letter = black, plain letter = the colour of the picked piece (white if none). 0 = not a piece key.
  const keyTool = (k, ctrl, shift, cur) => { const i = k && k.length === 1 ? LET.indexOf(k.toLowerCase()) : -1; if (i < 0) return 0; return (ctrl ? -1 : shift ? 1 : typeof cur === 'number' && cur < 0 ? -1 : 1) * (i + 1); };
  // a click with a piece picked: put it down; the same piece again takes it off
  const placed = (here, tool) => here === tool ? 0 : tool;
  const NAMES = { 1: 'pawn', 2: 'knight', 3: 'bishop', 4: 'rook', 5: 'queen', 6: 'king' };
  const pname = p => p ? (p > 0 ? 'White ' : 'Black ') + NAMES[Math.abs(p)] : '';
  /* keys: shared list (hotkeys.js). Without it only the old keys in onKey work. */
  const H = window.Hotkeys;
  if (H) [['undo', 'Undo', 'Ctrl+Z'], ['redo', 'Redo', 'Ctrl+Y|Ctrl+Shift+Z'], ['up', 'Cursor up', 'ArrowUp'], ['down', 'Cursor down', 'ArrowDown'], ['left', 'Cursor left', 'ArrowLeft'], ['right', 'Cursor right', 'ArrowRight'], ['place', 'Place the tool piece on the cursor square (or take it)', 'Space|Enter'], ['del', 'Clear the cursor square', 'Delete|Backspace'],
    ...[1, 2, 3, 4, 5, 6].map(i => ['w' + i, 'Tool: white ' + NAMES[i], 'Digit' + i]), ...[1, 2, 3, 4, 5, 6].map(i => ['b' + i, 'Tool: black ' + NAMES[i], 'Shift+Digit' + i]),
    ['clear', 'Clear the board', 'C'], ['start', 'Start position', 'S'], ['copy', 'Copy FEN', 'Ctrl+C'], ['paste', 'Paste FEN', 'Ctrl+V'], ['save', 'Save into My positions', 'Ctrl+S'], ['next', 'Next tool', 'Tab'], ['prev', 'Previous tool', 'Shift+Tab']].forEach(d => H.def('editor', d[0], d[1], d[2]));

  /* ---------- the window ---------- */
  const pc = (p, px) => {            // a piece picture in the player's chosen piece set (plain letters if the set is not there)
    try {
      const CS = window.ChessSet;
      if (CS && CS.SETD && CS.html) { const c = CS.cfg(), S = c.pieces === 'glyph' ? 'classic' : c.pieces, D = CS.SETD[S] || CS.SETD.glyph; return '<span class="acb" style="display:flex;grid-template:none;box-shadow:none!important;border-radius:0;overflow:visible;background:none;width:' + px + 'px;height:' + px + 'px;--sz:' + px + 'px;--pw:' + (c.pw || D.pw) + ';--pb:' + (c.pb || D.pb) + ';align-items:center;justify-content:center">' + CS.html(p, S) + '</span>'; }   // glyph symbols turn into dark blobs at button size: the palette uses the drawn classic set instead
    } catch (e) { }
    return '<span style="font-size:' + Math.round(px * 0.75) + 'px;line-height:1;color:' + (p > 0 ? '#fff' : '#111') + ';text-shadow:' + (p > 0 ? '0 0 2px #000,0 0 2px #000' : 'none') + '">' + GL[p] + '</span>';
  };
  const ok = () => typeof A !== 'undefined' && A.dlg && window.ChessUI && ChessUI.Board && window.Chess;

  /* square size in px: at least 44 on a wide window, the full width on a phone (under 720 wide), at most 80 */
  const cellPx = (W, innerH, hasRef) => { const side = W >= 720 ? W - 32 - 354 - (hasRef ? 274 : 0) : W - 40, base = Math.floor(Math.min(innerH - 200, side) / 8); return W < 720 && side < 352 ? Math.max(24, Math.floor(side / 8)) : Math.max(44, Math.min(80, base)); };

  function open(o) {
    o = o || {};
    if (!ok()) { if (typeof A !== 'undefined' && A.toast) A.toast('The position editor could not start.'); return false; }
    if (o.skipChoose) edit(o, o.fen || START); else choose(o);
    return true;
  }

  function choose(o) {
    A.dlg('<div id="sue" style="padding:14px 16px;box-sizing:border-box"><h3 style="margin:0 0 6px">' + esc(o.title || 'Set up a position') + '</h3><div class="small mute" style="margin-bottom:10px">Start from:</div>' +
      '<div class="row" style="gap:8px;flex-wrap:wrap"><button class="pri" data-c="clear">Empty board</button><button class="ib" data-c="start">Start position</button><button class="ib" data-c="cur"' + (o.current ? '' : ' disabled') + '>Current position</button><button class="ib" data-c="x">Cancel</button></div></div>', false);
    document.getElementById('sue').onclick = e => {
      const b = e.target.closest('[data-c]'); if (!b || b.disabled) return; const c = b.dataset.c;
      if (c === 'x') { A.closeDlg(); o.onCancel && o.onCancel(); return; }
      edit(o, c === 'clear' ? '8/8/8/8/8/8/8/8 w - - 0 1' : c === 'start' ? START : o.current);
    };
  }

  function edit(o, fen) {
    const st = parse(fen) || parse(START); tidy(st);
    let tool = null, flipped = false, drag = null, paint = null, ghost = null, board = null, cur = -1;     // tool: a piece number, 'x' (eraser) or null (hand)
    const initFen = toFen(st), hist = [initFen]; let hi = 0;     // board states for undo / redo (newest 100)
    const pal = (r, white) => '<div class="small" style="display:flex;gap:6px;align-items:center;font-weight:600;margin-top:2px"><span style="width:11px;height:11px;border-radius:2px;border:1px solid #999;background:' + (white ? '#f4f4f4' : '#141414') + '"></span>' + (white ? 'White pieces' : 'Black pieces') + '</div><div class="row" style="gap:3px;flex-wrap:nowrap">' + r.map(p => '<button class="ib" data-p="' + p + '" title="' + pname(p) + '" style="flex:1 1 0;min-width:30px;max-width:44px;height:36px;padding:0;display:flex;align-items:center;justify-content:center">' + pc(p, 30) + '</button>').join('') + '</div>';
    const show = h => { if (o.into) o.into.innerHTML = h; else A.dlg(h, true); }, hide = () => { if (o.into) o.into.innerHTML = ''; else A.closeDlg(); };
    show('<div id="sue" style="padding:14px 16px;box-sizing:border-box;display:flex;flex-direction:column;min-height:0"><h3 style="margin:0 0 4px;flex:none">' + esc(o.title || 'Set up a position') + '</h3><div id="sue-body" style="overflow:auto;flex:1;min-height:0">' +
      (o.hint ? '<div class="small mute" style="margin-bottom:6px">' + esc(o.hint) + '</div>' : '') +
'<div class="row" style="gap:14px;flex-wrap:wrap;align-items:flex-start;justify-content:center">' +
      (o.ref ? '<div style="flex:1 1 260px;max-width:420px"><div class="small mute" style="margin-bottom:4px">Picture from the book (click to zoom)</div><img id="sue-ref" src="' + esc(o.ref) + '" alt="Picture from the book" title="Click to zoom" style="display:block;width:100%;height:auto;max-height:calc(100vh - 300px);object-fit:contain;border:1px solid var(--line);background:#fff;cursor:zoom-in"></div>' : '') + '<div><div id="sue-bd" style="touch-action:none;user-select:none"></div></div>' +
      '<div style="flex:1;min-width:230px;max-width:340px;display:flex;flex-direction:column;gap:8px">' +
      '<div class="small mute">Pick a piece, then click squares to put it down as often as you like. Click another piece to swap. Drag pieces around or off the board. Right-click removes. Middle-click copies a piece.</div>' +
      '<div class="small mute" style="font-size:11px">Keys: P N B R Q K pick a piece (Shift + letter = white, Ctrl + letter = black), X eraser, H or Esc hand, F flip, M mirror, T side to move, Ctrl+Enter save. Press ? for all keys.</div>' +
      '<div id="sue-pal" style="display:flex;flex-direction:column;gap:3px">' + pal([6, 5, 4, 3, 2, 1], true) + pal([-6, -5, -4, -3, -2, -1], false) +
      '<div class="row" style="gap:3px;margin-top:2px"><button class="ib" data-p="x" title="Eraser (x)" style="height:36px">Eraser</button><button class="ib" data-p="h" title="Hand: only drag pieces (h or Esc)" style="height:36px">Hand</button><span id="sue-tool" class="small" style="margin-left:6px;font-weight:600"></span></div></div>' +
      '<div class="row" style="gap:6px;flex-wrap:wrap"><button class="ib" data-a="flip">Flip</button><button class="ib" data-a="mirror" title="Swap left and right">Mirror</button><button class="ib" data-a="clear">Clear</button><button class="ib" data-a="start">Start</button></div>' +
      '<div class="row" style="gap:6px;align-items:center"><span class="small">Side to move</span><button class="ib" data-s="w">White</button><button class="ib" data-s="b">Black</button></div>' +
      '<div class="row" style="gap:10px;align-items:center;flex-wrap:wrap"><span class="small">Castling</span>' + 'KQkq'.split('').map(c => '<label class="small"><input type="checkbox" data-k="' + c + '"> ' + ({ K: 'White short', Q: 'White long', k: 'Black short', q: 'Black long' })[c] + '</label>').join('') + '</div>' +
      '<div class="row" style="gap:6px;align-items:center"><span class="small">En passant</span><select id="sue-ep"></select></div>' +
      '<div class="row" style="gap:6px"><input id="sue-fen" spellcheck="false" style="flex:1;min-width:0;font-family:monospace;font-size:12px" placeholder="Paste a FEN here"><button class="ib" data-a="load">Load</button><button class="ib" data-a="copy">Copy</button></div>' +
      '<details id="sue-sv" style="border:1px solid var(--line);border-radius:6px;padding:4px 8px"><summary class="small" style="cursor:pointer;font-weight:600" id="sue-svh">My positions</summary>' +
      '<div class="row" style="gap:6px;margin:6px 0"><input id="sue-svname" maxlength="60" placeholder="Name (optional)" style="flex:1;min-width:0"><button class="ib" data-sv="save" title="Save the board as it is now">Save as</button></div>' +
      '<div id="sue-svl" style="max-height:150px;overflow:auto"></div></details>' +
      '<div id="sue-msg" class="small" style="min-height:16px"></div></div></div>' +
      '<div id="sue-iss" class="small" style="margin-top:6px"></div></div>' +
      '<div style="flex:none;border-top:1px solid var(--line);margin-top:8px">' +
      (o.truthLabel ? '<label class="small" style="display:flex;gap:6px;align-items:center;justify-content:center;margin-top:8px;padding:6px 8px;border:1px solid var(--line);border-radius:6px;font-weight:600"><input type="checkbox" id="sue-truth"' + (o.truthDefault ? ' checked' : '') + '> ' + esc(o.truthLabel) + '</label>' : '') +
      '<div class="row" style="gap:8px;justify-content:center;margin-top:8px"><button class="pri" id="sue-save">' + esc(o.saveLabel || 'Use this position') + '</button><button class="ib" id="sue-x">Cancel</button></div></div></div>');
    const root = document.getElementById('sue'), q = s => root.querySelector(s), host = q('#sue-bd');
    { const dl = o.into || document.getElementById('dlg'); if (!o.into) dl.style.width = 'min(' + (o.ref ? 1400 : 1100) + 'px,96vw)'; host.style.setProperty('--csz', cellPx(dl.clientWidth, innerHeight, !!o.ref) + 'px'); }   // board beside the palette, as big as fits
    board = new ChessUI.Board(host); board.set(toFen(st), { anim: false, sound: false, flipped });
    root.tabIndex = -1; root.style.outline = 'none'; try { root.focus({ preventScroll: true }); } catch (e) { }   // opened from a book page (an iframe): pull the keyboard out of it, or the piece keys never reach us

    const msg = (t, bad) => { const m = q('#sue-msg'); m.textContent = t || ''; m.style.color = bad ? 'var(--bad,#e55)' : ''; };
    const svDraw = () => {
      const a = svRead().sort((x, y) => y.t - x.t), L = q('#sue-svl'); q('#sue-svh').textContent = 'My positions (' + a.length + ')';
      L.innerHTML = a.length ? a.map(x => '<div class="row" style="gap:6px;align-items:center;padding:2px 0;border-top:1px solid var(--line)"><button class="ib" data-sv="load" data-id="' + esc(x.id) + '" title="' + esc(x.fen) + '">Load</button><span class="small" style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="' + esc(x.name) + '">' + esc(x.name) + (x.auto ? ' <span class="mute">(kept automatically)</span>' : '') + '<br><span class="mute">' + esc(new Date(x.t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })) + '</span></span><button class="ib" data-sv="del" data-id="' + esc(x.id) + '" title="Delete">&#10005;</button></div>').join('') : '<div class="small mute">Nothing saved yet. Every Save and every cancelled edit is kept here too.</div>';
    };
    const refresh = () => {
      tidy(st); const hf = toFen(st); if (hf !== hist[hi]) { hist.splice(hi + 1); hist.push(hf); if (hist.length > 100) hist.shift(); hi = hist.length - 1; }
      board.pos.b.set(st.sq); board.pos.side = st.side === 'w' ? 1 : -1;
      const wk = st.sq.indexOf(6), bk = st.sq.indexOf(-6); board.pos.ksq[0] = wk < 0 ? 0 : wk; board.pos.ksq[1] = bk < 0 ? 0 : bk;     // the engine needs a square even when a king is missing
      board.flipped = flipped; board.draw();
      const cs = cur >= 0 && host.querySelector('.chs[data-s="' + cur + '"]'); if (cs) { cs.style.outline = '3px solid var(--acc,#4ad)'; cs.style.outlineOffset = '-3px'; }
      if ((st.side === 'w' ? wk : bk) < 0) host.querySelectorAll('.chk').forEach(x => x.classList.remove('chk'));
      q('#sue-pal').querySelectorAll('[data-p]').forEach(b => { const v = b.dataset.p, on = v === 'x' ? tool === 'x' : v === 'h' ? tool === null : tool === +v; b.style.outline = on ? '2px solid var(--acc,#4ad)' : ''; });
      q('#sue-tool').textContent = typeof tool === 'number' ? 'Placing: ' + pname(tool) : tool === 'x' ? 'Eraser' : 'Hand (drag only)';
      root.querySelectorAll('[data-s]').forEach(b => b.classList.toggle('on', b.dataset.s === st.side));
      root.querySelectorAll('[data-s]').forEach(b => { b.style.outline = b.dataset.s === st.side ? '2px solid var(--acc,#4ad)' : ''; });
      root.querySelectorAll('[data-k]').forEach(b => { b.checked = st.castle.includes(b.dataset.k); b.disabled = !castleOk(st.sq, b.dataset.k); });
      const ep = q('#sue-ep'); let h = '<option value="-1">none</option>'; for (let f = 0; f < 8; f++) if (epOk(st.sq, st.side, f)) h += '<option value="' + f + '"' + (st.ep === f ? ' selected' : '') + '>' + FILES[f] + (st.side === 'w' ? '6' : '3') + '</option>'; ep.innerHTML = h;
      const fi = q('#sue-fen'); if (document.activeElement !== fi) fi.value = toFen(st);
      const is = issues(st);
      q('#sue-iss').innerHTML = is.length ? is.map(i => '<div style="color:' + (i.t === 'err' ? 'var(--bad,#e55)' : 'var(--warn,#e0a030)') + '">' + (i.t === 'err' ? '&#10007; ' : 'Warning: ') + esc(i.m) + '</div>').join('') : '<div style="color:var(--ok,#4c4)">&#10003; No problems found.</div>';
      q('#sue-save').textContent = is.some(i => i.t === 'err') ? 'Save anyway' : (o.saveLabel || 'Use this position');
    };
    const setSq = (s, p) => { if (st.sq[s] !== p) { st.sq[s] = p; refresh(); } };
    const sqOf = e => { const t = document.elementFromPoint(e.clientX, e.clientY), s = t && t.closest && t.closest('#sue-bd .chs'); return s ? +s.dataset.s : -1; };

    /* the board: our handlers run first (capture) so the board's own move-making never sees these clicks */
    host.addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); }, true);   // no auto-scroll circle on a middle-click
    host.addEventListener('auxclick', e => e.preventDefault(), true);
    host.addEventListener('contextmenu', e => { e.preventDefault(); e.stopPropagation(); }, true);
    host.addEventListener('pointerdown', e => {
      const s = sqOf(e); if (s < 0) return; e.preventDefault(); e.stopPropagation();
      if (e.button === 2) { paint = { mode: 'x', btn: 2, last: s }; setSq(s, 0); return; }
      if (e.button === 1) { tool = st.sq[s] || null; refresh(); return; }               // middle-click: copy this piece (an empty square = the hand), then click squares to put it down
      if (e.button !== 0) return;
      if (tool === 'x') { paint = { mode: 'x', btn: 1, last: s }; setSq(s, 0); }
      else if (st.sq[s]) drag = { from: s, p: st.sq[s], x: e.clientX, y: e.clientY, moved: false };
      else if (typeof tool === 'number') { paint = { mode: tool, btn: 1, last: s }; setSq(s, placed(0, tool)); }
    }, true);
    const onMove = e => {
      if (drag) {
        if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
        if (!drag.moved) {
          drag.moved = true; const sqEl = host.querySelector('.chs'), w = sqEl ? sqEl.getBoundingClientRect().width : 48;
          ghost = document.createElement('div'); ghost.innerHTML = pc(drag.p, Math.round(w)); ghost.style.cssText = 'position:fixed;z-index:99999;pointer-events:none;width:' + w + 'px;height:' + w + 'px;display:flex;align-items:center;justify-content:center'; document.body.appendChild(ghost); ghost._w = w;
          const src = host.querySelector('.chs[data-s="' + drag.from + '"]'); if (src) Array.from(src.children).forEach(c => { c.style.opacity = '.25'; });
        }
        ghost.style.left = (e.clientX - ghost._w / 2) + 'px'; ghost.style.top = (e.clientY - ghost._w / 2) + 'px'; return;
      }
      if (paint) {
        if (!(e.buttons & paint.btn)) { paint = null; return; }
        const s = sqOf(e); if (s >= 0 && s !== paint.last) { paint.last = s; setSq(s, paint.mode === 'x' ? 0 : paint.mode); }
      }
    };
    const onUp = e => {
      paint = null; if (!drag) return; const d = drag; drag = null; if (ghost) { ghost.remove(); ghost = null; }
      if (!d.moved) { if (typeof tool === 'number') st.sq[d.from] = placed(st.sq[d.from], tool); }          // a plain click with a piece picked: put it here (same piece again takes it off)
      else { const s = sqOf(e); if (s < 0) { if (!e.shiftKey) st.sq[d.from] = 0; } else if (s !== d.from) { st.sq[s] = d.p; if (!e.shiftKey) st.sq[d.from] = 0; } }       // Shift+drag copies: the source stays
      refresh();
    };
    const onKey = e => {
      if (!document.getElementById('sue')) { dispose(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); q('#sue-save').click(); return; }
      if (H && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName)) { const fn = hk[H.which(e, 'editor')]; if (fn) { e.preventDefault(); fn(); return; } }
      if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName) || e.metaKey || e.altKey || (e.ctrlKey && !keyTool(e.key, 1))) return;
      const k = e.key, pk = keyTool(k, e.ctrlKey, e.shiftKey, tool);
      if (pk) tool = pk;
      else if (k === 'x' || k === 'X') tool = 'x';
      else if (k === 'h' || k === 'H' || k === 'Escape') tool = null;
      else if (k === 'f' || k === 'F') flipped = !flipped;
      else if (k === 'm' || k === 'M') mirror();
      else if (k === 't' || k === 'T') st.side = st.side === 'w' ? 'b' : 'w';
      else return;
      e.preventDefault(); refresh();
    };
    const dispose = () => { document.removeEventListener('pointermove', onMove); document.removeEventListener('pointerup', onUp); document.removeEventListener('keydown', onKey); if (ghost) { ghost.remove(); ghost = null; } };
    document.addEventListener('pointermove', onMove); document.addEventListener('pointerup', onUp); document.addEventListener('keydown', onKey);

    /* drag a piece from the palette onto the board (a plain click still just picks the piece) */
    q('#sue-pal').addEventListener('pointerdown', e => {
      const b = e.target.closest('[data-p]'); if (!b || e.button !== 0 || !/^-?\d$/.test(b.dataset.p)) return; const p = +b.dataset.p, x0 = e.clientX, y0 = e.clientY; let g = null;
      const mv = ev => { if (!g && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return; if (!g) { const w = (host.querySelector('.chs') || b).getBoundingClientRect().width; g = document.createElement('div'); g.innerHTML = pc(p, Math.round(w)); g.style.cssText = 'position:fixed;z-index:99999;pointer-events:none;width:' + w + 'px;height:' + w + 'px;display:flex;align-items:center;justify-content:center'; g._w = w; document.body.appendChild(g); }
        g.style.left = (ev.clientX - g._w / 2) + 'px'; g.style.top = (ev.clientY - g._w / 2) + 'px'; };
      const up = ev => { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); if (!g) return; g.remove(); b._noclick = true; setTimeout(() => { b._noclick = false; }, 0); const s = sqOf(ev); if (s >= 0) setSq(s, p); };
      document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up);
    });

    /* the buttons */
    const mirror = () => { for (let r = 0; r < 8; r++) st.sq.splice(r * 8, 8, ...st.sq.slice(r * 8, r * 8 + 8).reverse()); if (st.ep >= 0) st.ep = 7 - st.ep; };
    const load = t => { const p = parse(t); if (!p) { msg('That is not a FEN. It needs 8 rows separated by /.', true); return; } st.sq = p.sq; st.side = p.side; st.castle = p.castle; st.ep = p.ep; msg(''); q('#sue-fen').blur(); refresh(); };
    root.onclick = e => {
      const pb = e.target.closest('[data-p]'), ab = e.target.closest('[data-a]'), sb = e.target.closest('[data-s]'), vb = e.target.closest('[data-sv]');
      if (pb && pb._noclick) return;
      if (pb) { const v = pb.dataset.p; tool = v === 'x' ? 'x' : v === 'h' ? null : +v; refresh(); return; }
      if (sb) { st.side = sb.dataset.s; refresh(); return; }
      if (vb) {
        const k = vb.dataset.sv, id = vb.dataset.id;
        if (k === 'save') {
          const nm = q('#sue-svname'), fen = toFen(st), name = nm.value.trim() || ('Position ' + new Date().toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }));
          if (!hasPieces(fen)) msg('The board is empty. Nothing to save.', true); else if (svKeep(fen, name, false)) { msg('Saved "' + name + '".'); nm.value = ''; } else msg('Could not save (browser storage is full or blocked).', true);
        } else if (k === 'load') { const x = svRead().find(v => v.id === id); if (x) { load(x.fen); msg('Loaded "' + x.name + '".'); } }
        else if (k === 'del') { svWrite(svRead().filter(v => v.id !== id)); }
        svDraw(); return;
      }
      if (e.target.id === 'sue-ref') { const z = document.createElement('div'); z.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.85);display:flex;align-items:center;justify-content:center;cursor:zoom-out;overflow:auto'; z.innerHTML = '<img src="' + esc(e.target.src) + '" style="max-width:96vw;max-height:96vh;min-width:min(96vw,900px);object-fit:contain;background:#fff">'; z.onclick = () => z.remove(); document.body.appendChild(z); return; }
      if (e.target.id === 'sue-x') { const f = toFen(st); if (f !== initFen && !o.noKeep) svKeep(f, 'Cancelled edit', true); dispose(); hide(); o.onCancel && o.onCancel(); return; }
      if (e.target.id === 'sue-save') { const out = toFen(st), tr = q('#sue-truth'), truth = !!(tr && tr.checked); if (!o.noKeep) svKeep(out, o.title || 'Saved position', true); dispose(); hide(); o.onSave && o.onSave(out, { truth }); return; }
      if (!ab) return; const a = ab.dataset.a;
      if (a === 'flip') flipped = !flipped;
      else if (a === 'mirror') mirror();
      else if (a === 'clear') { st.sq.fill(0); st.castle = ''; st.ep = -1; }
      else if (a === 'start') load(START);
      else if (a === 'load') { load(q('#sue-fen').value); return; }
      else if (a === 'copy') { const t = toFen(st); if (A.copy) A.copy(t); else if (navigator.clipboard) navigator.clipboard.writeText(t); return; }
      refresh();
    };
    root.addEventListener('change', e => {
      const k = e.target.dataset && e.target.dataset.k;
      if (k) { st.castle = st.castle.replace(k, ''); if (e.target.checked) st.castle += k; refresh(); }
      else if (e.target.id === 'sue-ep') { st.ep = +e.target.value; refresh(); }
    });
    /* key actions by id (the list at the top); tools cycle white pieces, black pieces, eraser, hand */
    const go = n => { if (hi + n < 0 || hi + n >= hist.length) return; hi += n; const p = parse(hist[hi]); st.sq = p.sq; st.side = p.side; st.castle = p.castle; st.ep = p.ep; refresh(); };
    const mv = (dr, dc) => { const r = cur < 0 ? 4 : cur >> 3, c = cur < 0 ? 4 : cur & 7, f = flipped ? -1 : 1; cur = Math.max(0, Math.min(7, r + dr * f)) * 8 + Math.max(0, Math.min(7, c + dc * f)); refresh(); };
    const cyc = n => { const T = [1, 2, 3, 4, 5, 6, -1, -2, -3, -4, -5, -6, 'x', null], i = T.indexOf(tool); tool = T[(i + n + T.length) % T.length]; refresh(); };
    const hk = { undo: () => go(-1), redo: () => go(1), up: () => mv(-1, 0), down: () => mv(1, 0), left: () => mv(0, -1), right: () => mv(0, 1), next: () => cyc(1), prev: () => cyc(-1),
      place: () => { if (cur < 0) msg('Move the cursor first (arrow keys).', true); else if (typeof tool === 'number') setSq(cur, st.sq[cur] === tool ? 0 : tool); else if (tool === 'x') setSq(cur, 0); else msg('Pick a piece first (1-6 or Shift+1-6, or Shift / Ctrl + P N B R Q K).', true); },
      del: () => { if (cur >= 0) setSq(cur, 0); }, clear: () => q('[data-a="clear"]').click(), start: () => q('[data-a="start"]').click(), copy: () => q('[data-a="copy"]').click(), save: () => q('[data-sv="save"]').click(),
      paste: () => { if (!navigator.clipboard || !navigator.clipboard.readText) return msg('Paste is not allowed here. Click the FEN box and paste there.', true); navigator.clipboard.readText().then(t => { if (parse(t)) { load(t); msg('Pasted.'); } else { msg('That is not a FEN.', true); A.toast('That is not a FEN.'); } }, () => msg('Could not read the clipboard.', true)); } };
    for (let i = 1; i <= 6; i++) { hk['w' + i] = () => { tool = i; refresh(); }; hk['b' + i] = () => { tool = -i; refresh(); }; }
    const fi = q('#sue-fen');
    fi.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); load(fi.value); } };
    fi.onpaste = () => setTimeout(() => load(fi.value), 0);
    refresh(); svDraw();
  }

  window.SetupEditor = { _: { keyTool, placed, cellPx }, open, parse, toFen, issues, saved: { keep: svKeep, list: svRead } };
})();
