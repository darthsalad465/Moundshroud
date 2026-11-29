/* Endgame tree, part 1: a map of endgame families and the beginner track as playable positions.
   Pure logic on window.EndgameTree (goal check, reply, progress, tests in tools/endgame-tree-test.js); screen = ChessUI.sections.egtree.
   Needs the built-in engine only (Chess.analyze). No server, no AI. Progress: ChessApp.store 'egtree'. */
(function (root) {
  const FAMILIES = [
    { id: 'mates', name: 'Basic mates' },
    { id: 'pawn', name: 'Pawn endings' },
    { id: 'rook', name: 'Rook endings' },
    { id: 'minor', name: 'Minor piece endings' },
    { id: 'queen', name: 'Queen endings' },
    { id: 'mixed', name: 'Mixed endings' },
    { id: 'drill', name: 'Prove a won position' }
  ];
  /* goal: mate = you give checkmate; promote = you promote and keep the new piece; hold = survive n of your moves, no mate against you, no enemy promotion, your piece kept (keep = piece type, default rook 4);
     win = mate, or the enemy has a bare king and you keep a queen or rook, within n moves; a draw (stalemate, too little material) or running out of moves fails.
     n = how many of your moves you get. No fen = a later node (shown on the map, not playable yet). */
  const NODES = [
    { id: 'kq1', fam: 'mates', name: 'Queen mate in one', pre: [], text: 'Checkmate with the queen in one move.', fen: '7k/8/6K1/8/8/8/8/3Q4 w - - 0 1', goal: 'mate', n: 1 },
    { id: 'kq', fam: 'mates', name: 'King and queen against king', pre: ['kq1'], text: 'Use queen and king together to give checkmate. Do not stalemate.', fen: '8/8/8/8/8/5k2/8/Q3K3 w - - 0 1', goal: 'mate', n: 12 },
    { id: 'kr1', fam: 'mates', name: 'Rook mate in one', pre: [], text: 'Checkmate with the rook in one move.', fen: '7k/8/6K1/8/8/8/8/R7 w - - 0 1', goal: 'mate', n: 1 },
    { id: 'kr', fam: 'mates', name: 'King and rook against king', pre: ['kr1'], text: 'Cut the king off, push it to the edge, checkmate.', fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1', goal: 'mate', n: 22 },
    { id: 'kbb', fam: 'mates', name: 'Two bishops mate', pre: ['kq'], text: 'Later.' },
    { id: 'kbn', fam: 'mates', name: 'Bishop and knight mate', pre: ['kbb'], text: 'Later.' },
    { id: 'kpk1', fam: 'pawn', name: 'Pawn run', pre: [], text: 'Push the pawn home while your king guards it.', fen: 'k7/8/8/8/4P3/4K3/8/8 w - - 0 1', goal: 'promote', n: 12 },
    { id: 'kpk', fam: 'pawn', name: 'Opposition and key squares', pre: ['kpk1'], text: 'Win the king and pawn ending: take the key squares in front of the pawn.', fen: '3k4/8/3K4/4P3/8/8/8/8 w - - 0 1', goal: 'promote', n: 14 },
    { id: 'kpkx', fam: 'pawn', name: 'Outside passed pawn', pre: ['kpk'], text: 'Later.' },
    { id: 'rl', fam: 'rook', name: 'Lucena position', pre: ['kr', 'kpk'], text: 'Win with the pawn on the 7th: build the bridge with your rook.', fen: '1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1', goal: 'promote', n: 12 },
    { id: 'rp', fam: 'rook', name: 'Philidor position', pre: ['kr', 'kpk'], text: 'Defend: keep your rook on the 6th rank and hold the draw.', fen: '8/4k3/r7/4PK2/8/8/8/R7 b - - 0 1', goal: 'hold', n: 8 },
    { id: 'rx', fam: 'rook', name: 'Rook and pawn against rook', pre: ['rl', 'rp'], text: 'Later.' },
    { id: 'rb', fam: 'rook', name: 'Rook behind the passed pawn', pre: ['rl'], text: 'Keep the rook behind the pawn and walk it to the 8th rank.', fen: '6k1/8/8/8/4K3/8/P7/R7 w - - 0 1', goal: 'promote', n: 14 },
    { id: 'rv', fam: 'rook', name: 'Lucena, the other side', pre: ['rp'], text: 'Defend: the pawn is on the 7th. Check from behind and stay close.', fen: '1K6/1P1k4/8/8/8/8/r7/2R5 b - - 0 1', goal: 'hold', n: 6 },
    { id: 'mb', fam: 'minor', name: 'Bishop against knight', pre: ['rp'], text: 'Later.' },
    { id: 'ob', fam: 'minor', name: 'Opposite-coloured bishops', pre: ['kpk'], text: 'Defend a pawn down: keep your bishop and put your king in front of the pawn.', fen: '5b2/8/6k1/8/5KP1/8/4B3/8 b - - 0 1', goal: 'hold', keep: 3, n: 10 },
    { id: 'kn', fam: 'minor', name: 'Knight against pawn', pre: ['kpk'], text: 'Stop the pawn with your knight and king. Keep the knight.', fen: '8/8/8/8/8/7k/4p3/N1K5 w - - 0 1', goal: 'hold', keep: 2, n: 8 },
    { id: 'mw', fam: 'minor', name: 'Wrong-coloured bishop', pre: ['kpk'], text: 'Later.' },
    { id: 'qp', fam: 'queen', name: 'Queen against pawn on the 7th', pre: ['kq', 'kpk'], text: 'Win the pawn with checks, bring your king, then finish the win.', fen: '8/8/8/8/6Q1/8/3p4/4k1K1 w - - 0 1', goal: 'win', n: 30 },
    { id: 'qr', fam: 'queen', name: 'Queen against rook', pre: ['qp', 'rl'], text: 'Later.' },
    { id: 'xm', fam: 'mixed', name: 'Rook against minor piece', pre: ['mb', 'rp'], text: 'Later.' },
    { id: 'pw1', fam: 'drill', name: 'Prove it: queen up', pre: ['kq'], text: 'You are winning. Win the last pawn and finish the job. A draw fails.', fen: '8/5k2/8/5p2/8/8/3Q4/K7 w - - 0 1', goal: 'win', n: 30 },
    { id: 'pw2', fam: 'drill', name: 'Prove it: rook against pawn', pre: ['kr'], text: 'You are winning. Take the pawn, keep the rook, finish the job.', fen: '8/8/8/8/1k6/8/p7/R3K3 w - - 0 1', goal: 'win', n: 30 }
  ];
  const byId = id => NODES.find(n => n.id === id);
  const playable = n => !!(n && n.fen);
  const STORE = 'egtree';
  const store = () => (root.ChessApp && root.ChessApp.store) || null;
  const load = () => { const s = store(); const v = s ? s.get(STORE, {}) : {}; return v && typeof v === 'object' ? v : {}; };
  /* state: 'new' | 'learning' | 'done' | 'later' (no position yet) */
  const state = (id, prog) => { const n = byId(id); if (!n || !playable(n)) return 'later'; const p = (prog || load())[id]; return p && p.s ? p.s : 'new'; };
  const SIGN = { new: ['o', 'Not started'], learning: ['~', 'Learning'], done: ['x', 'Done'], later: ['-', 'Later'] };
  const mark = (id, s) => { const st = store(), p = load(); const c = p[id] || { tries: 0 }; if (p[id] && p[id].s === 'done' && s !== 'done') return p; c.s = s; if (s === 'learning') c.tries = (c.tries || 0) + 1; p[id] = c; if (st) st.set(STORE, p); return p; };
  const todo = prog => NODES.filter(n => playable(n) && state(n.id, prog) !== 'done' && n.pre.every(q => state(q, prog) === 'done' || !playable(byId(q))))[0] || null;   // first open node whose playable prerequisites are done

  const count = (pos, side, t) => { let c = 0; for (let i = 0; i < 64; i++) if (pos.b[i] === side * t) c++; return c; };
  /* the goal for the side the player has; run after every move pair. st = { moves } (the player's moves so far) */
  function check(pos, node, me, st) {
    const mated = () => pos.inCheck() && pos.legal().length === 0;
    if (node.goal === 'mate') {
      if (mated() && pos.side === -me) return 'won';
      if (!pos.legal().length) return 'lost';   // stalemate or being mated
      return st.moves >= node.n ? 'lost' : 'on';
    }
    if (node.goal === 'promote') {
      if (mated() && pos.side === -me) return 'won';   // mate beats promoting
      if (count(pos, me, 5) > 0 && (pos.side === me || !pos.legal().length)) return 'won';   // the new queen survived the reply
      if (count(pos, me, 1) + count(pos, me, 5) === 0) return 'lost';   // pawn lost
      if (!pos.legal().length) return 'lost';
      return st.moves >= node.n ? 'lost' : 'on';
    }
    if (node.goal === 'win') {
      if (mated() && pos.side === -me) return 'won';
      if (!pos.legal().length) return 'lost';   // stalemate or being mated
      let foe = 0, mine = 0; for (let i = 0; i < 64; i++) { const p = pos.b[i]; if (p && p * me < 0 && Math.abs(p) !== 6) foe++; if (p && p * me > 0 && (Math.abs(p) === 4 || Math.abs(p) === 5)) mine++; }
      if (!foe && mine) return 'won';
      if (!mine && count(pos, me, 1) === 0) return 'lost';   // too little left to win
      return st.moves >= node.n ? 'lost' : 'on';
    }
    if (node.goal === 'hold') {
      if (mated() && pos.side === me) return 'lost';
      if (count(pos, -me, 5) > 0 && pos.side === -me) return 'lost';   // a new queen may still be taken on my move
      if (count(pos, me, node.keep || 4) === 0) return 'lost';
      return st.moves >= node.n ? 'won' : 'on';
    }
    return 'on';
  }
  /* the opponent's reply: the engine's best move, short search */
  function reply(pos, ms) {
    const C = root.Chess, legal = pos.legal(); if (!legal.length) return null;
    let r = null; try { r = C.analyze(pos, 3, ms || 400); } catch (e) { r = null; }
    return r && r.length && legal.indexOf(r[0][0]) >= 0 ? r[0][0] : legal[0];
  }
  /* legal-position check for a node fen: one king each, side not to move is not in check, no pawns on the back ranks */
  function fenOk(fen) {
    const C = root.Chess; let pos; try { pos = new C.Pos().setFen(fen); } catch (e) { return 'bad fen'; }
    let wk = 0, bk = 0; for (let i = 0; i < 64; i++) { if (pos.b[i] === 6) wk++; if (pos.b[i] === -6) bk++; if (Math.abs(pos.b[i]) === 1 && (i < 8 || i > 55)) return 'pawn on back rank'; }
    if (wk !== 1 || bk !== 1) return 'king count';
    pos.side = -pos.side; const bad = pos.inCheck(); pos.side = -pos.side; if (bad) return 'side not to move is in check';
    return pos.legal().length ? '' : 'no legal move';
  }

  root.EndgameTree = { FAMILIES, NODES, byId, playable, state, SIGN, mark, load, todo, check, reply, fenOk };

  /* ---------- screen ---------- */
  if (!root.ChessUI || !root.ChessUI.sections) return;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const css = '.egt{max-width:900px;--csz:clamp(44px,calc((100vw - 360px)/8),64px)}.egt h3{margin:14px 0 6px}.egt .egn{display:flex;gap:8px;align-items:center;width:100%;text-align:left;min-height:48px;margin:0 0 6px;padding:8px 12px;background:var(--panel2);border:1px solid var(--line);border-radius:10px;color:var(--text)}.egt .egn:hover{border-color:var(--acc)}.egt .egn[disabled]{opacity:.7;cursor:default}.egt .egs{font-weight:700;min-width:1.4em;text-align:center}.egt .egn.next{border-color:var(--acc);border-width:2px}.egt .acw{display:flex;gap:16px;align-items:flex-start;flex-wrap:nowrap}.egt .acside{flex:1 1 220px;min-width:180px}@media(max-width:599px){.egt{--csz:calc((100vw - 32px)/8)}.egt .acw{flex-wrap:wrap}.egt .acside{flex:1 1 100%}}';
  root.ChessUI.sections.egtree = function (host, api, ctx) {
    const UI = root.ChessUI, C = root.Chess; let board = null, tok = 0, dead = false;
    const sty = '<style>' + css + '</style>';
    const stop = () => { tok++; if (board) { board.destroy(); board = null; } };
    function map() {
      stop(); const prog = load(), nx = todo(prog);
      const fam = f => '<h3>' + esc(f.name) + '</h3>' + NODES.filter(n => n.fam === f.id).map(n => {
        const s = state(n.id, prog), g = SIGN[s], pre = n.pre.length ? '<span class="small mute">After: ' + n.pre.map(q => esc(byId(q).name)).join(', ') + '</span>' : '';
        return '<button class="egn' + (nx && nx.id === n.id ? ' next' : '') + '" data-id="' + n.id + '"' + (playable(n) ? '' : ' disabled') + ' aria-label="' + esc(n.name + ', ' + g[1]) + '"><span class="egs" aria-hidden="true">[' + g[0] + ']</span><span style="flex:1"><b>' + esc(n.name) + '</b> <span class="small mute">' + g[1] + '</span><br><span class="small">' + esc(playable(n) ? n.text : 'Not built yet.') + '</span> ' + pre + '</span></button>';
      }).join('');
      const done = NODES.filter(n => state(n.id, prog) === 'done').length, tot = NODES.filter(playable).length;
      host.innerHTML = sty + '<div class="egt"><h2 style="margin:0">Endgame tree</h2><p class="small mute">' + done + ' of ' + tot + ' positions done. Start anywhere; the framed one is next. Played against the built-in engine.</p>' + FAMILIES.map(fam).join('') + '</div>';
      host.querySelector('.egt').onclick = e => { const b = e.target.closest('.egn'); if (b && !b.disabled) play(byId(b.dataset.id)); };
    }
    function play(node) {
      stop(); const my = tok; const pos = new C.Pos().setFen(node.fen), me = pos.side; const st = { moves: 0 }; let over = false, busy = false;
      mark(node.id, 'learning');
      host.innerHTML = sty + '<div class="egt"><div class="acw"><div id="egb"></div><div class="acside"><div class="acmsg"><b>' + esc(node.name) + '</b><div class="small" style="margin-top:4px">' + esc(node.text) + '</div></div><div class="acmsg" id="egm" role="status" aria-live="polite"></div><div class="row" style="gap:6px;flex-wrap:wrap"><button class="ib" id="egr" style="min-height:44px">Try again</button><button class="ib" id="egx" style="min-height:44px">Back to the map</button></div></div></div></div>';
      const msg = t => { const el = host.querySelector('#egm'); if (el) el.textContent = t; };
      const left = () => node.goal === 'hold' ? 'Survive ' + (node.n - st.moves) + ' more moves.' : (node.n - st.moves) + ' moves left.';
      const draw = last => board.set(pos.fen(), { who: !over && !busy && pos.side === me ? me : 0, last, flipped: me < 0 });
      board = new UI.Board(host.querySelector('#egb')); board.flipped = me < 0;
      const end = r => { over = true; if (r === 'won') { mark(node.id, 'done'); msg('Done. ' + (node.goal === 'mate' ? 'Checkmate.' : node.goal === 'hold' ? 'You held the draw.' : node.goal === 'win' ? 'You proved the win.' : 'You promoted.')); } else msg(pos.legal().length === 0 && !pos.inCheck() ? 'Stalemate. Try again.' : node.goal === 'win' ? 'The win slipped away. Try again.' : 'Not this time. Try again.'); draw(); };
      board.onmove = m => {
        if (over || busy || pos.side !== me) return; const f = m & 63, t = (m >> 6) & 63; pos.make(m); st.moves++;
        let r = check(pos, node, me, st); if (pos.side !== me && r === 'on' && pos.legal().length) { busy = true; draw([f, t]); msg('Thinking...'); setTimeout(() => { if (my !== tok || dead) return; const rm = reply(pos); const f2 = rm & 63, t2 = (rm >> 6) & 63; pos.make(rm); busy = false; r = check(pos, node, me, st); if (r !== 'on') return end(r); msg(left()); draw([f2, t2]); }, 30); return; }
        if (r === 'on') r = check(pos, node, me, st); if (r !== 'on') return end(r); msg(left()); draw([f, t]);
      };
      host.querySelector('#egr').onclick = () => play(node); host.querySelector('#egx').onclick = map;
      msg((node.goal === 'mate' ? 'Checkmate in ' + node.n + ' moves or fewer. ' : node.goal === 'promote' ? 'Promote the pawn in ' + node.n + ' moves or fewer. ' : node.goal === 'win' ? 'Win in ' + node.n + ' moves or fewer: checkmate, or take everything but the king. ' : 'You defend. ') + (me > 0 ? 'You play White.' : 'You play Black.')); draw();
    }
    map();
    return () => { dead = true; stop(); };
  };
})(typeof window !== 'undefined' ? window : globalThis);
