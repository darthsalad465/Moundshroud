// Start here: beginner lessons from scratch, on a small training board.
//   StartLessons.list()                 -> [{ id, name, level, desc }] in lesson order
//   StartLessons.open(id, el, onDone)   draws the lesson into el; onDone({ gameId, id, itemId, correct, score 0-1, timeMs, knobs }) when finished
//   StartLessons.done(id) -> bool, progress() -> { done, total }, next() -> first unfinished id or null
//   Saved in ChessApp.store key 'startlessons' = { <id>: { score, t } }. Numbers in BoardSense.config.startlessons (if BoardSense is loaded).
//   StartLessons._ = pure logic (no DOM), used by tools/start-lessons-test.js: orientOk, orientSay, setupCheck, trayCounts, fenOf, reachTargets, fewest, moveOk, nameOk, LESSONS
//   Moves are checked with window.Chess (chess-engine.js). Lesson 0.3 uses the real SetupEditor inline (into: the lesson board area, noKeep) beside the text on wide screens, with its own tray and board as the fallback; its text doubles as the setup-editor tutorial. open() adds a Beginner tutorial label, an intro on the first lesson and Skip all (in-page confirm).
(() => {
  const root = typeof window !== 'undefined' ? window : globalThis;
  const C = () => root.Chess;
  const FILES = 'abcdefgh', START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const GLYPH = { 1: '♙', 2: '♘', 3: '♗', 4: '♖', 5: '♕', 6: '♔', '-1': '♟', '-2': '♞', '-3': '♝', '-4': '♜', '-5': '♛', '-6': '♚' };
  const sqi = n => FILES.indexOf(n[0]) + (8 - +n[1]) * 8, sqn = i => FILES[i & 7] + (8 - (i >> 3));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const DEF = { orientRounds: 1, passScore: 0.5, maxBoardPx: 420 };
  const cfg = () => root.BoardSense && root.BoardSense.addConfig ? root.BoardSense.addConfig('startlessons', DEF) : DEF;

  /* ---------- pure logic ---------- */
  const cellsOf = fen => { const a = new Array(64).fill(0); let i = 0; for (const ch of String(fen).split(' ')[0]) { if (ch === '/') continue; if (/\d/.test(ch)) { i += +ch; continue; } const t = 'pnbrqk'.indexOf(ch.toLowerCase()) + 1; if (i < 64) a[i] = ch === ch.toUpperCase() ? t : -t; i++; } return a; };
  /* an empty board looks right when a light square is at the bottom-right: a = eighths of a turn (45 degrees each), so straight (0) or turned all the way round (4) */
  const orientOk = a => (a & 7) === 0 || (a & 7) === 4;
  const orientSay = a => (a &= 7, orientOk(a) ? { ok: true, text: 'Right. The light (white) square is in the bottom-right corner, by your right hand. An empty board is right two ways, this way and turned all the way round, because both have a light square there. With pieces on, White sits on the side nearest the white player.' } :
    a & 1 ? { ok: false, text: 'The board is on a slant. Turn it until its edges are straight, then look at the bottom-right corner: it must be a light (white) square. Rule: light square on the right.' } :
      { ok: false, text: 'The bottom-right corner is dark. Rule: light square on the right. The white square goes in the bottom-right corner, by your right hand. Turn it a quarter (two clicks).' });
  const nameOk = (k, i) => { const f = i & 7, rk = 8 - (i >> 3); return k === 'a' ? f === 0 : k === 'h' ? f === 7 : k === 'r1' ? rk === 1 : k === 'r8' ? rk === 8 : k === 'white' ? rk <= 2 : k === 'black' ? rk >= 7 : sqn(i) === k; };
  /* the player's board against the start position: wrong = square names that differ, notes = plain hints */
  const setupCheck = fen => {
    const a = cellsOf(fen), s = cellsOf(START), wrong = [], notes = [];
    for (let i = 0; i < 64; i++) if (a[i] !== s[i]) wrong.push(sqn(i));
    const n = p => a.filter(x => x === p).length;
    if (n(5) > 1 || n(-5) > 1) notes.push('Only one queen per side. The spare queen stays in the box (it is for promotion).');
    if (a[59] !== 5 || a[3] !== -5) notes.push('Each queen starts on her own colour: the white queen on light d1, the black queen on dark d8.');
    if (!notes.length && wrong.length && (a[56] !== 4 || a[63] !== 4 || a[0] !== -4 || a[7] !== -4)) notes.push('Rooks go in the corners.');
    return { ok: !wrong.length, wrong, notes };
  };
  const PN = { 1: 'pawn', 2: 'knight', 3: 'bishop', 4: 'rook', 5: 'queen', 6: 'king' };
  const SET = { 6: 1, 5: 2, 4: 2, 3: 2, 2: 2, 1: 8 };     // one tournament set per side: king, 2 queens (one is the spare), 2 rooks, 2 bishops, 2 knights, 8 pawns
  /* pieces still in the tray: a full set per side minus what stands on the board */
  const trayCounts = cells => { const t = {}; for (const p in SET) { t[p] = SET[p]; t[-p] = SET[p]; } cells.forEach(c => { if (c) t[c]--; }); return t; };
  const fenOf = a => { let s = ''; for (let r = 0; r < 8; r++) { let e = 0; for (let f = 0; f < 8; f++) { const c = a[r * 8 + f]; if (!c) { e++; continue; } if (e) s += e; e = 0; const l = 'pnbrqk'[Math.abs(c) - 1]; s += c > 0 ? l.toUpperCase() : l; } if (e) s += e; if (r < 7) s += '/'; } return s + ' w - - 0 1'; };
  const pos = fen => new (C().Pos)().setFen(fen);
  const asWhite = p => { const f = p.fen().split(' '); f[1] = 'w'; f[3] = '-'; return f.join(' '); };     // keep White to move in piece drills
  /* every square the piece on `from` can legally move to, sorted names */
  const reachTargets = (fen, from) => { const p = pos(fen), f = typeof from === 'string' ? sqi(from) : from; return [...new Set(p.legal().filter(m => (m & 63) === f).map(m => sqn((m >> 6) & 63)))].sort(); };
  /* fewest moves for the piece on `from` to reach `to` (other pieces stand still, White always to move); -1 if it cannot */
  const fewest = (fen, from, to) => {
    const t = sqi(to); let front = [[fen, sqi(from)]]; const seen = new Set([sqi(from)]);
    for (let d = 0; front.length && d < 64; d++) {
      const nx = [];
      for (const [f, s] of front) { if (s === t) return d; const p = pos(f); for (const m of p.legal().filter(m => (m & 63) === s)) { const q = (m >> 6) & 63; if (seen.has(q)) continue; seen.add(q); p.make(m); nx.push([asWhite(p), q]); p.unmake(); } }
      front = nx;
    }
    return -1;
  };
  /* nobody can ever mate: no pawn, rook or queen on the board and at most one knight or bishop in all (K v K, K+B v K, K+N v K) */
  const deadDraw = b => { let minor = 0; for (let i = 0; i < 64; i++) { const t = Math.abs(b[i]); if (t === 1 || t === 4 || t === 5) return false; if (t === 2 || t === 3) minor++; } return minor <= 1; };
  /* does the move (uci) do what the task asks? goal: cap | check | mate | stalemate | dead (only kings, or one minor piece left: nobody can mate) | castle | ep | promote | safe (the other side then has no checkmate in one) | any (only task.to counts); task.to = must land there */
  const moveOk = (task, uci) => {
    const p = pos(task.fen), m = p.fromUci(uci); if (m == null) return false;
    const from = m & 63, to = (m >> 6) & 63, pc = Math.abs(p.b[from]), took = p.b[to] !== 0, df = Math.abs((to & 7) - (from & 7)), promo = (m >> 12) & 7;
    if (task.to && sqn(to) !== task.to) return false;
    const ep = pc === 1 && df === 1 && !took; p.make(m); const chk = p.inCheck(), none = !p.legal().length, dead = deadDraw(p.b), safe = task.goal === 'safe' && !p.legal().some(r => { p.make(r); const mt = p.inCheck() && !p.legal().length; p.unmake(); return mt; }); p.unmake();
    return ({ cap: took || ep, check: chk, mate: chk && none, stalemate: !chk && none, dead, castle: pc === 6 && df === 2, ep, promote: !!promo, safe, any: true })[task.goal] || false;
  };

  /* ---------- lessons (text written for Fianchetto) ---------- */
  const R = (fen, from, say) => ({ t: 'reach', fen, from, say: say || 'Click every square this piece can move to, then press Check.' });
  const G = (fen, from, to, say) => ({ t: 'goto', fen, from, to, say: say || 'Move the piece to the marked square in as few moves as you can.' });
  const M = (fen, goal, sol, say, to) => ({ t: 'move', fen, goal, sol, say, to });
  const LESSONS = [
    { id: 'orient', level: '0.1', name: 'Orient the board', desc: 'Turn the board the right way round.', kind: 'orient',
      text: 'Before a game, check the board. The rule: light square on the right. The square in the corner nearest your right hand must be light (for White that is h1). The board below is empty and turned on a slant. Turn it in 45-degree steps with the arrow buttons or the left and right arrow keys, then press Check (or Enter). An empty board is right two ways: straight, or turned all the way round, because both have a light square on the right.' },
    { id: 'sides', level: '0.2', name: 'Name the sides', desc: 'Files a to h, ranks 1 to 8, where each side starts.', kind: 'sides',
      text: 'The columns are called files and are named a to h, from White\'s left to White\'s right. The rows are called ranks, numbered 1 to 8 starting from White\'s side. White starts on ranks 1 and 2, Black on ranks 7 and 8. A square is named by its file and then its rank, like e4.' },
    { id: 'setup', level: '0.3', name: 'Set up the pieces', desc: 'Put every piece on its starting square.', kind: 'setup',
      text: 'Rooks go in the corners, then knights, then bishops. The queen goes on her own colour: the white queen on the light square d1, the black queen on the dark square d8. The king goes next to her. All eight pawns fill the row in front. Black mirrors White across the board. A real set has a spare queen of each colour; it stays in the box. This is also the tutorial for the Set up position editor, which has a similar tray and board: click a piece in the tray (each has its name and a letter: K king, Q queen, R rook, B bishop, N knight, P pawn), then a square, or drag it there. Click or drag a placed piece to move it, or drag it back to the tray. Clear empties the board.' },
    { id: 'pawn', level: '1.1', name: 'The pawn', desc: 'Forward one, two from the start, takes diagonally.', kind: 'tasks',
      text: 'A pawn moves straight forward one square. From its starting square it may move two. It never moves backward. It captures one square diagonally forward, and it cannot move forward into a piece. It cannot move diagonally unless there is an enemy piece to capture there: an empty diagonal square is not open to it.',
      tasks: [R('8/8/8/8/8/8/4P3/8 w - - 0 1', 'e2'), R('8/8/8/8/8/4P3/8/8 w - - 0 1', 'e3', 'This pawn has moved already. Where can it go now?'),
        R('k7/8/8/2ppp3/3P4/8/8/7K w - - 0 1', 'd4', 'The pawn in front blocks the way. Which squares can the white pawn reach?'),
        R('k7/8/8/8/3P4/8/8/7K w - - 0 1', 'd4', 'Nothing to capture on c5 or e5, so the pawn cannot go diagonal. Which square can it reach?'), G('8/8/8/8/8/8/4P3/8 w - - 0 1', 'e2', 'e5')] },
    { id: 'knight', level: '1.2', name: 'The knight', desc: 'The L-shaped jump.', kind: 'tasks',
      text: 'The knight jumps in an L: two squares one way, then one square to the side. It is the only piece that jumps over others. It lands on a square of the other colour each time.',
      tasks: [R('8/8/8/8/3N4/8/8/8 w - - 0 1', 'd4'), R('8/8/8/8/8/8/8/1N6 w - - 0 1', 'b1', 'Near the edge a knight has fewer squares.'),
        R('7k/8/3P1p2/8/4N3/8/8/K7 w - - 0 1', 'e4', 'It cannot land on its own piece, but it can take an enemy piece.'), G('8/8/8/8/8/8/8/6N1 w - - 0 1', 'g1', 'f5')] },
    { id: 'bishop', level: '1.3', name: 'The bishop', desc: 'Diagonals, as far as it likes.', kind: 'tasks',
      text: 'The bishop moves diagonally, any number of squares, until something is in the way. It can take the first enemy piece it meets. A bishop stays on its own colour all game.',
      tasks: [R('8/8/8/8/8/8/8/2B5 w - - 0 1', 'c1'), R('7k/8/1n3P2/8/3B4/8/8/K7 w - - 0 1', 'd4'), G('8/8/8/8/8/8/8/2B5 w - - 0 1', 'c1', 'a5')] },
    { id: 'rook', level: '1.4', name: 'The rook', desc: 'Straight lines, files and ranks.', kind: 'tasks',
      text: 'The rook moves in straight lines along a file or a rank, any number of squares, until something is in the way. It can take the first enemy piece it meets.',
      tasks: [R('8/8/8/8/8/8/8/R7 w - - 0 1', 'a1'), R('7k/8/3P4/8/3R2p1/8/8/K7 w - - 0 1', 'd4'), G('8/8/8/8/8/8/8/R7 w - - 0 1', 'a1', 'h8')] },
    { id: 'queen', level: '1.5', name: 'The queen', desc: 'Rook and bishop in one.', kind: 'tasks',
      text: 'The queen moves like a rook and a bishop together: any number of squares in a straight line or a diagonal. She is the strongest piece, but she is still blocked by pieces in the way.',
      tasks: [R('7k/8/8/8/8/8/2PPP3/3QK3 w - - 0 1', 'd1', 'At the start the queen is boxed in. Where can she go?'), R('6k1/8/8/8/P2b4/8/8/Q6K w - - 0 1', 'a1'), G('8/8/8/8/8/8/8/3Q4 w - - 0 1', 'd1', 'h5')] },
    { id: 'king', level: '1.6', name: 'The king', desc: 'One square, never into check.', kind: 'tasks',
      text: 'The king moves one square in any direction. He may never move to a square an enemy piece attacks. Keeping him safe is the whole game.',
      tasks: [R('8/8/8/8/4K3/8/8/8 w - - 0 1', 'e4'), R('7k/8/8/8/8/8/r7/4K3 w - - 0 1', 'e1', 'The black rook guards the whole second rank. Where can the king go?'), G('8/8/8/8/8/8/8/4K3 w - - 0 1', 'e1', 'e4')] },
    { id: 'capture', level: '2.1', name: 'Capture', desc: 'Take an enemy piece.', kind: 'tasks',
      text: 'To capture, move your piece onto a square with an enemy piece. The enemy piece leaves the board. You can never capture your own pieces.',
      tasks: [M('6k1/8/8/3n4/8/8/6B1/6K1 w - - 0 1', 'cap', 'g2d5', 'Take the black knight.', 'd5'), M('6k1/8/8/3p4/4P3/8/8/6K1 w - - 0 1', 'cap', 'e4d5', 'Take the black pawn with your pawn.')] },
    { id: 'check', level: '2.2', name: 'Check', desc: 'Attack the king.', kind: 'tasks',
      text: 'When a king is attacked, it is in check. The side in check must get out of it at once: move the king, block, or take the attacker.',
      tasks: [M('4k3/8/8/8/8/8/8/R5K1 w - - 0 1', 'check', 'a1a8', 'Give check with the rook.'), M('4k3/8/8/8/4N3/8/8/6K1 w - - 0 1', 'check', 'e4f6', 'Give check with the knight.')] },
    { id: 'mate', level: '2.3', name: 'Checkmate', desc: 'Check with no way out wins.', kind: 'tasks',
      text: 'Checkmate is a check the king cannot escape: no safe square, no block, no capture. Checkmate ends the game and the side that gives it wins.',
      tasks: [M('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', 'mate', 'a1a8', 'The black king is shut in by his own pawns. Checkmate in one move.'), M('7k/8/6K1/8/8/8/8/1Q6 w - - 0 1', 'mate', 'b1b8', 'Your king helps. Checkmate in one move.')] },
    { id: 'scholar', level: '2.3b', name: 'Scholar\'s Mate', desc: 'The four-move trap on f7, and how to stop it.', kind: 'tasks',
      text: 'Scholar\'s Mate is a four-move trap: 1.e4 e5 2.Bc4 Nc6 3.Qh5, and then Qxf7 is checkmate. The queen and the bishop both aim at f7, the weakest square in Black\'s camp, because only the king guards it. The same trap works against White on f2 (queen to h4, bishop to c5). Spot it: a bishop aiming at f7 (or f2) and a queen coming out to h5 (or h4). Stop it: guard the square, block the queen\'s way, or push the queen back. Attacking the queen is not always enough, so check that the mate is really gone.',
      tasks: [M('r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/8/PPPP1PPP/RNBQK1NR w KQkq - 2 3', 'any', 'd1h5', 'You are White. The bishop on c4 already aims at f7. Bring the queen out to h5 so she aims there too.', 'h5'),
        M('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', 'mate', 'h5f7', 'Black missed the threat and attacked your queen instead. Checkmate in one move.', 'f7'),
        M('rnb1k1nr/pppp1ppp/8/2b1p3/4P2q/P1N5/1PPP1PPP/R1BQKBNR w KQkq - 1 4', 'safe', 'g2g3', 'Now it is aimed at you. Black\'s queen and bishop both hit f2, and Qxf2 would be checkmate. Find a move that stops it.'),
        M('r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', 'safe', 'g7g6', 'You are Black (the dark pieces at the top). White threatens Qxf7, checkmate. Find a move that stops it.')] },
    { id: 'stalemate', level: '2.4', name: 'Stalemate', desc: 'No legal move, not in check: a draw.', kind: 'tasks',
      text: 'If the side to move is not in check but has no legal move, it is stalemate and the game is a draw. When you are winning, watch out for it.',
      tasks: [M('7k/5K2/8/8/8/8/8/6Q1 w - - 0 1', 'stalemate', 'g1g6', 'First see the trap: find the queen move that leaves Black no move at all (stalemate).'), M('7k/5K2/8/8/8/8/8/6Q1 w - - 0 1', 'mate', 'g1g7', 'Now find the move that checkmates instead.')] },
    { id: 'draws', level: '2.5', name: 'Other draws', desc: 'Repetition, 50 moves, too few pieces, agreement.', kind: 'tasks',
      text: 'Stalemate is not the only draw. (1) Threefold repetition: the same position comes up three times, and either player may claim a draw. (2) The 50-move rule: 50 moves by each side with no pawn move and no capture, and either player may claim a draw. (3) Not enough pieces to checkmate: king against king, king and bishop against king, or king and knight against king. The game is a draw at once. (4) Agreement: both players say yes to a draw offer. Try the third one: take the last piece so that nobody can ever checkmate.',
      tasks: [M('7k/8/8/8/8/8/6r1/5K2 w - - 0 1', 'dead', 'f1g2', 'Take the rook. Only two kings are left, so nobody can checkmate: a draw.', 'g2'), M('7k/8/8/8/8/8/p7/1B2K3 w - - 0 1', 'dead', 'b1a2', 'Take the last pawn with the bishop. King and bishop against king cannot checkmate: a draw.', 'a2')] },
    { id: 'castle', level: '2.6', name: 'Castling', desc: 'King two squares, rook jumps over.', kind: 'tasks',
      text: 'Castling is a special king move: the king goes two squares toward a rook and the rook jumps to the square on its other side. Allowed only if neither has moved, the squares between are empty, and the king is not in check, does not pass through check and does not land in check. Click the king, then the square two to the side.',
      tasks: [M('4k3/8/8/8/8/8/8/4K2R w K - 0 1', 'castle', 'e1g1', 'Castle on the king side.'), M('4k3/8/8/8/8/8/8/R3K3 w Q - 0 1', 'castle', 'e1c1', 'Castle on the queen side.')] },
    { id: 'enpassant', level: '2.7', name: 'En passant', desc: 'The pawn capture in passing.', kind: 'tasks',
      text: 'If an enemy pawn jumps two squares and lands right beside your pawn, your pawn may take it as if it had moved only one square. You must do it at once, on the very next move, or the chance is gone.',
      tasks: [M('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', 'ep', 'e5d6', 'Black just played d7 to d5. Take that pawn en passant.')] },
    { id: 'promote', level: '2.8', name: 'Promotion', desc: 'A pawn that reaches the end becomes a new piece.', kind: 'tasks',
      text: 'A pawn that reaches the last rank turns into a queen, rook, bishop or knight of your choice. Almost always you pick a queen (this board picks a queen for you).',
      tasks: [M('4k3/1P6/8/8/8/8/8/4K3 w - - 0 1', 'promote', 'b7b8q', 'Push the pawn to the last rank.')] }
  ];
  const SIDES = [['a', 'Click any square on the a-file.'], ['h', 'Click any square on the h-file.'], ['r1', 'Click any square on rank 1.'], ['r8', 'Click any square on rank 8.'],
    ['white', 'Click a square where White\'s pieces start.'], ['black', 'Click a square where Black\'s pieces start.'], ['e4', 'Click the square e4.'], ['c6', 'Click the square c6.']];
  const byId = id => LESSONS.find(l => l.id === id);

  /* ---------- saved progress ---------- */
  let mem = {};
  const st = () => root.ChessApp && root.ChessApp.store;
  const load = () => (st() ? st().get('startlessons', {}) : mem) || {};
  const save = v => { if (st()) st().set('startlessons', v); else mem = v; };
  const done = id => !!load()[id];
  const mark = (id, score) => { const v = load(); v[id] = { score, t: Date.now() }; save(v); };
  const progress = () => ({ done: LESSONS.filter(l => done(l.id)).length, total: LESSONS.length });
  const next = () => { const l = LESSONS.find(x => !done(x.id)); return l ? l.id : null; };
  const list = () => LESSONS.map(l => ({ id: l.id, name: l.name, level: l.level, desc: l.desc }));

  /* ---------- drawing (same board markup as the app, so pieces and colours follow the player's settings) ---------- */
  const OK = '#2a2', BAD = '#d33', MISS = '#e90', SEL = '#38f';
  const piece = p => root.ChessSet ? root.ChessSet.html(p, root.ChessSet.cfg().pieces === 'glyph' ? 'classic' : undefined) : '<span class="pc ' + (p > 0 ? 'w' : 'b') + '">' + GLYPH[p] + '</span>';
  /* o: mark {sq: colour} outline, dot {sq: colour}, order (display slot -> square), tf (CSS transform of the board), upright (CSS transform for pieces), labels */
  const board = (cells, o) => {
    o = o || {}; let h = '<div class="acbw" style="display:inline-block' + (o.tf ? ';transform:' + o.tf + ';transition:transform .3s' : '') + '"><div class="acb">';
    for (let d = 0; d < 64; d++) {
      const i = o.order ? o.order[d] : d, mk = o.mark && o.mark[i], dt = o.dot && o.dot[i];
      h += '<div class="chs ' + (((i >> 3) + (i & 7)) & 1 ? 'd' : 'l') + '" data-s="' + i + '" style="position:relative;cursor:pointer' + (mk ? ';box-shadow:inset 0 0 0 4px ' + mk : '') + '">' +
        (cells[i] ? (o.upright ? '<div style="transform:' + o.upright + ';transition:transform .3s">' + piece(cells[i]) + '</div>' : piece(cells[i])) : '') +
        (dt ? '<span style="position:absolute;left:35%;top:35%;width:30%;height:30%;border-radius:50%;background:' + dt + ';pointer-events:none;z-index:2"></span>' : '') + '</div>';
    }
    h += '</div></div>';
    if (!o.labels) return h;
    const lab = 'class="small mute" style="display:flex;align-items:center;justify-content:center;font-weight:600"';
    return '<div style="display:inline-grid;grid-template-columns:18px auto;gap:2px"><div style="display:grid;grid-template-rows:repeat(8,var(--csz))">' + [8, 7, 6, 5, 4, 3, 2, 1].map(n => '<span ' + lab + '>' + n + '</span>').join('') + '</div>' + h +
      '<span></span><div style="display:grid;grid-template-columns:repeat(8,var(--csz))">' + FILES.split('').map(f => '<span ' + lab + '>' + f + '</span>').join('') + '</div></div>';
  };

  /* ---------- task handlers: (task, ui, finish(firstTry)) ---------- */
  const H = {};
  H.orient = (task, ui, finish) => {
    const cells = new Array(64).fill(0), avail = ui.bd.clientWidth || 360; let n = [1, 3, 5, 7][Math.floor(Math.random() * 4)], tries = 0, over = false, sz = Math.min(48, Math.floor(avail / 11.6));     // n = 45-degree steps clockwise
    const bw = () => ui.bd.querySelector('.acbw');
    const draw = () => { ui.bd.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;margin:0 auto">' + board(cells, { tf: 'rotate(' + n * 45 + 'deg)' }) + '</div><div class="small mute" style="text-align:center">You sit here</div>'; const w = Math.ceil(bw().offsetWidth * 1.42) + 4; ui.bd.firstChild.style.width = ui.bd.firstChild.style.height = w + 'px'; return w; };
    for (let k = 0, w; k < 3; k++) { ui.bd.style.setProperty('--csz', sz + 'px'); w = draw(); if (w <= avail || sz <= 18) break; sz = Math.max(18, Math.floor(sz * avail / w) - 1); }     // the diamond must fit the width, so it never covers the text or buttons
    const turn = d => { if (!over) { n += d; bw().style.transform = 'rotate(' + n * 45 + 'deg)'; ui.msg(''); } };
    const check = () => { if (over) return; const r = orientSay(n); ui.msg(r.text, r.ok ? OK : BAD); if (r.ok) { over = true; off(); ui.btns('<button class="pri" data-b="n">Next</button>', () => finish(tries === 0)); } else tries++; };
    const act = { l: () => turn(-1), r: () => turn(1), c: check };
    const kh = e => { if (!ui.alive()) return off(); const k = { ArrowLeft: 'l', ArrowRight: 'r', Enter: 'c' }[e.key]; if (k) { e.preventDefault(); act[k](); } };
    const off = () => document.removeEventListener('keydown', kh);
    document.addEventListener('keydown', kh); ui.onEnd(off);
    ui.btns('<button class="ib" data-b="l">↶ 45°</button><button class="ib" data-b="r">45° ↷</button><button class="pri" data-b="c">Check</button>', b => act[b]());
    ui.msg(task.say);
  };
  H.name = (task, ui, finish) => {
    let tries = 0; ui.bd.innerHTML = board(new Array(64).fill(0), { labels: true }); ui.msg(task.say); ui.btns('');
    ui.click(i => { if (nameOk(task.k, i)) { ui.bd.innerHTML = board(new Array(64).fill(0), { labels: true, mark: { [i]: OK } }); ui.msg('Yes, ' + sqn(i) + '.', OK); ui.click(null); setTimeout(() => finish(tries === 0), 600); } else { tries++; ui.msg('That is ' + sqn(i) + '. ' + task.say, BAD); } });
  };
  H.setupTray = (task, ui, finish) => {
    const cells = new Array(64).fill(0); let sel = null, tries = 0, over = false, marks = {}, g = null, ghost = null;     // sel: { p, i }, i = -1 for a tray piece
    const flat = 'display:flex;grid-template:none;box-shadow:none!important;border-radius:0;overflow:visible;background:none;width:auto;';     // .acb carries the piece colours; strip its board look
    const draw = () => {
      const t = trayCounts(cells), mark = Object.assign({}, marks); if (sel && sel.i >= 0) mark[sel.i] = SEL;
      const row = s => '<div style="display:flex;gap:3px">' + [6, 5, 4, 3, 2, 1].map(k => { const p = s * k, c = t[p]; return '<div data-t="' + p + '" title="' + (s > 0 ? 'White ' : 'Black ') + PN[k] + '" style="position:relative;width:var(--csz);height:var(--csz);display:flex;align-items:center;justify-content:center;border-radius:6px;background:rgba(128,128,128,.18)' + (c ? ';cursor:grab;touch-action:none' : ';opacity:.25;pointer-events:none') + (sel && sel.i < 0 && sel.p === p ? ';box-shadow:inset 0 0 0 3px ' + SEL : '') + '">' + piece(p) + '<span class="small" style="position:absolute;left:3px;top:0;font-weight:700">' + 'KQRBNP'['654321'.indexOf(k)] + '</span><span class="small" style="position:absolute;right:3px;bottom:0;font-weight:700">' + c + '</span></div>'; }).join('') + '</div>';
      ui.bd.innerHTML = board(cells, { labels: true, mark }) + '<div class="acb sl-tray" style="' + flat + 'flex-direction:column;align-items:flex-start;gap:3px;margin-top:6px;padding:4px 0 4px 20px">' + row(1) + row(-1) + '</div>';
      ui.bd.querySelectorAll('.chs').forEach(e => { if (cells[+e.dataset.s]) e.style.touchAction = 'none'; });     // a placed piece can be dragged on a phone; empty squares still scroll
    };
    const reset = () => { marks = {}; ui.msg(''); draw(); };
    const drop = () => { if (ghost) { ghost.remove(); ghost = null; } g = null; };
    const down = e => {
      if (over || e.button) return; const s = e.target.closest('[data-s]'), t = e.target.closest('.sl-tray'), d = e.target.closest('[data-t]');
      if (s) g = { p: cells[+s.dataset.s], from: +s.dataset.s, tray: false, x: e.clientX, y: e.clientY }; else if (t) g = { p: d ? +d.dataset.t : 0, from: -1, tray: true, x: e.clientX, y: e.clientY };
    };
    const move = e => {
      if (!ui.alive()) return off(); if (!g) return;
      if (!g.moved && g.p && Math.hypot(e.clientX - g.x, e.clientY - g.y) >= 6) {
        g.moved = true; const w = (ui.bd.querySelector('.chs') || ui.bd).getBoundingClientRect().width; ghost = document.createElement('div'); ghost._w = w; ghost.className = 'acb';
        ghost.style.cssText = flat + 'position:fixed;z-index:99999;pointer-events:none;align-items:center;justify-content:center;--sz:' + w + 'px;width:' + w + 'px;height:' + w + 'px'; ghost.innerHTML = piece(g.p); document.body.appendChild(ghost);
      }
      if (ghost) { ghost.style.left = (e.clientX - ghost._w / 2) + 'px'; ghost.style.top = (e.clientY - ghost._w / 2) + 'px'; }
    };
    const put = (p, from, to) => { if (from === to) return; if (from >= 0) cells[from] = 0; cells[to] = p; };     // a piece already on `to` just goes back to the tray
    const up = e => {
      if (!g) return; const d = g, tg = e.type === 'pointerup' ? document.elementFromPoint(e.clientX, e.clientY) : null, s = tg && tg.closest('[data-s]'), tr = tg && tg.closest('.sl-tray'); drop();
      if (d.moved) { if (s && ui.bd.contains(s)) put(d.p, d.from, +s.dataset.s); else if (tr && ui.bd.contains(tr) && d.from >= 0) cells[d.from] = 0; sel = null; }
      else if (d.tray) { if (sel && sel.i >= 0) { cells[sel.i] = 0; sel = null; } else sel = d.p && !(sel && sel.p === d.p) ? { p: d.p, i: -1 } : null; }
      else if (sel) { put(sel.p, sel.i, d.from); sel = null; } else if (cells[d.from]) sel = { p: cells[d.from], i: d.from };
      reset(); if (sel) ui.msg('Picked up the ' + (sel.p > 0 ? 'white ' : 'black ') + PN[Math.abs(sel.p)] + '. Click a square to put it there.');
    };
    const off =() => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up); drop(); };
    ui.bd.onpointerdown = down; document.addEventListener('pointermove', move); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up); ui.onEnd(off);
    ui.btns('<button class="pri" data-b="c">Check</button><button class="ib" data-b="x">Clear</button>', b => {
      if (over) return;
      if (b === 'x') { cells.fill(0); sel = null; reset(); return; }
      tries++; sel = null; const r = setupCheck(fenOf(cells)); marks = {}; r.wrong.forEach(m => { marks[sqi(m)] = BAD; }); draw();
      if (r.ok) { over = true; off(); ui.msg('Perfect. That is the starting position. The spare queens stay in the box.', OK); ui.btns('<button class="pri" data-b="n">Next</button>', () => finish(tries === 1)); }
      else ui.msg(r.wrong.length + ' square' + (r.wrong.length > 1 ? 's are' : ' is') + ' wrong (red): ' + r.wrong.join(', ') + '. ' + r.notes.join(' '), BAD);
    });
    draw(); ui.msg(task.say || 'Click a piece in the tray, then a square, or drag it there. Press Check when every piece is placed.');
  };
  // Lesson 0.3 with the real Set up position editor (Nov 18). Without the editor (or no dialog support) the old tray above still works.
  H.setup = (task, ui, finish) => {
    const SE = root.SetupEditor; if (!SE || !SE.open || !root.A || !root.A.dlg) return H.setupTray(task, ui, finish);
    let tries = 0, cur = '8/8/8/8/8/8/8/8 w - - 0 1', gone = false; ui.onEnd(() => { gone = true; });
    const go = () => { ui.bd.innerHTML = ''; ui.btns('<button class="pri" data-b="o">' + (tries ? 'Open the editor again' : 'Open the editor') + '</button>', launch); };
    const launch = () => { ui.btns(''); const okOpen = SE.open({ title: 'Set up the starting position', hint: 'Click a piece in the palette, then a square. Put every piece where it starts, then press Check.', fen: cur, skipChoose: true, saveLabel: 'Check', noKeep: true, into: ui.bd,
      onCancel: () => { if (!gone) { ui.msg('Press the button when you are ready.'); go(); } },
      onSave: fen => { if (gone) return; tries++; cur = fen; const r = setupCheck(fen);
        if (r.ok) { ui.msg('Perfect. That is the starting position. The spare queens stay in the box.', OK); ui.btns('<button class="pri" data-b="n">Next</button>', () => finish(tries === 1)); }
        else { ui.msg(r.wrong.length + ' square' + (r.wrong.length > 1 ? 's are' : ' is') + ' wrong: ' + r.wrong.join(', ') + '. ' + r.notes.join(' '), BAD); go(); } } });
      if (!okOpen) H.setupTray(task, ui, finish); };
    ui.msg(task.say || 'Open the editor, put every piece on its starting square, then press Check. It is the same editor you use for your own positions.'); go();
  };
  H.reach = (task, ui, finish) => {
    const cells = cellsOf(task.fen), from = sqi(task.from), want = reachTargets(task.fen, from).map(sqi), pick = new Set(); let tries = 0, lock = false;
    const draw = extra => { const dot = {}; pick.forEach(i => { dot[i] = SEL; }); ui.bd.innerHTML = board(cells, Object.assign({ labels: true, mark: { [from]: SEL }, dot }, extra)); };
    const check = () => {
      if (lock) return; const miss = want.filter(i => !pick.has(i)), extra = [...pick].filter(i => !want.includes(i));
      if (!miss.length && !extra.length) { lock = true; const dot = {}; want.forEach(i => { dot[i] = OK; }); draw({ dot }); ui.msg('Right, all ' + want.length + ' squares.', OK); ui.btns('<button class="pri" data-b="n">Next</button>', () => finish(tries === 0)); return; }
      tries++; const dot = {}, mark = { [from]: SEL }; pick.forEach(i => { dot[i] = SEL; }); miss.forEach(i => { dot[i] = MISS; }); extra.forEach(i => { mark[i] = BAD; }); draw({ dot, mark });
      ui.msg((miss.length ? 'Missed (orange): ' + miss.map(sqn).join(', ') + '. ' : '') + (extra.length ? 'Not possible (red): ' + extra.map(sqn).join(', ') + '.' : '') + ' Click to fix, then Check again.', BAD);
    };
    ui.click(i => { if (lock || i === from) return; if (pick.has(i)) pick.delete(i); else pick.add(i); draw(); });
    ui.btns('<button class="pri" data-b="c">Check</button><button class="ib" data-b="x">Clear</button>', b => { if (b === 'c') check(); else if (!lock) { pick.clear(); draw(); } });
    draw(); ui.msg(task.say);
  };
  /* click a piece, then a square; goto keeps moving one piece to a target, move checks one move against the goal */
  const mover = (task, ui, onMove) => {
    let fen = task.fen, sel = -1, cur = task.t === 'goto' ? sqi(task.from) : -1; const sd = task.fen.split(' ')[1] === 'b' ? -1 : 1;     // sd: the side that moves (a task may be Black to move)
    const draw = mk => { const mark = Object.assign({}, mk || {}); if (task.t === 'goto') mark[sqi(task.to)] = OK; if (sel >= 0) mark[sel] = SEL; ui.bd.innerHTML = board(cellsOf(fen), { labels: true, mark }); };
    ui.click(i => {
      const p = pos(fen), c = cellsOf(fen);
      if (sel < 0 || (c[i] * sd > 0 && i !== sel && task.t !== 'goto')) { if (c[i] * sd > 0 && (cur < 0 || i === cur)) { sel = i; draw(); } return; }
      if (i === sel) { sel = -1; draw(); return; }
      const ms = p.legal().filter(m => (m & 63) === sel && ((m >> 6) & 63) === i), m = ms.find(x => ((x >> 12) & 7) === 5) || ms[0]; const from = sel; sel = -1;
      if (m == null) { draw(); ui.msg('That move is not allowed. ' + task.say, BAD); return; }
      const uci = p.uci(m); p.make(m); const after = asWhite(p);
      onMove({ uci, from, to: i, after, set: f => { fen = f; if (cur >= 0) cur = i; }, draw });
    });
    draw(); ui.msg(task.say);
  };
  H.goto = (task, ui, finish) => {
    const best = fewest(task.fen, task.from, task.to); let n = 0; ui.btns('<button class="ib" data-b="r">Start again</button>', () => { n = 0; H.goto(task, ui, finish); });
    mover(task, ui, mv => { n++; mv.set(mv.after); mv.draw(); if (sqn(mv.to) === task.to) { ui.click(null); ui.msg('There in ' + n + ' move' + (n > 1 ? 's' : '') + (n <= best ? '. That is the fewest possible.' : '. It can be done in ' + best + '.'), OK); ui.btns('<button class="pri" data-b="n">Next</button>', () => finish(n <= best)); } else ui.msg('Move ' + n + '. Keep going.'); });
  };
  H.move = (task, ui, finish) => {
    let tries = 0; ui.btns('');
    mover(task, ui, mv => {
      if (moveOk(task, mv.uci)) { mv.set(mv.after); mv.draw({ [mv.from]: OK, [mv.to]: OK }); ui.click(null); ui.msg('Yes, well done.', OK); ui.btns('<button class="pri" data-b="n">Next</button>', () => finish(tries === 0)); return; }
      tries++; mv.draw({ [mv.from]: BAD, [mv.to]: BAD }); ui.msg('That move is allowed, but it does not do the job. ' + task.say, BAD);
      ui.btns('<button class="ib" data-b="s">Show me</button>', () => { const s = task.sol; mv.draw({ [sqi(s.slice(0, 2))]: MISS, [sqi(s.slice(2, 4))]: MISS }); ui.msg('Try the piece on ' + s.slice(0, 2) + ' to ' + s.slice(2, 4) + '.'); });
    });
  };

  /* ---------- running a lesson ---------- */
  const tasksOf = L => L.kind === 'orient' ? Array.from({ length: cfg().orientRounds }, () => ({ t: 'orient', say: 'Turn the board so it is ready for White (you).' })) :
    L.kind === 'sides' ? SIDES.map(([k, say]) => ({ t: 'name', k, say })) : L.kind === 'setup' ? [{ t: 'setup' }] : L.tasks;
  function open(id, el, onDone) {
    const L = byId(id); if (!L || !el) return false;
    const tok = {}, t0 = Date.now(), tasks = tasksOf(L); let k = 0, first = 0, ends = [];
    el._slTok = tok;
    el.innerHTML = '<div class="sl' + (L.kind === 'setup' ? ' sl-wide' : '') + '" style="max-width:' + (L.kind === 'setup' ? '1180' : '640') + 'px"><div class="row sl-top" style="gap:8px;align-items:center"><span class="small mute"><b>Beginner tutorial</b>, lesson ' + (LESSONS.indexOf(L) + 1) + ' of ' + LESSONS.length + '</span><button class="ib sl-all" style="margin-left:auto">Skip all</button></div>' +
      '<div class="small sl-ask" hidden style="margin:6px 0;padding:8px;border:1px solid var(--line);border-radius:8px">Mark all ' + LESSONS.length + ' beginner lessons as done? <div class="row" style="gap:6px;margin-top:6px"><button class="pri sl-yes">Yes, skip all</button><button class="ib sl-no">Keep going</button></div></div>' +
      (L === LESSONS[0] ? '<div class="small mute" style="margin:6px 0">A short course for people new to chess: the board, each piece, then the special rules. Each lesson is a few small tasks and takes a minute or two. Already know the game? You can skip the course.</div>' : '') +
      '<h3 style="margin:0 0 4px">' + esc(L.level + ' ' + L.name) + '</h3><div class="small" style="margin-bottom:8px">' + esc(L.text) + '</div>' +
      '<div class="row" style="gap:8px;align-items:center"><span class="small mute sl-step"></span><button class="ib sl-skip" style="margin-left:auto">Skip this task</button><button class="ib sl-skipl" title="Mark this lesson done and go on">Skip lesson</button></div><div class="sl-bd" style="margin:6px 0;touch-action:manipulation;user-select:none"></div><div class="small sl-msg" style="min-height:2.6em"></div><div class="row sl-btns" style="gap:6px;flex-wrap:wrap;margin-top:6px"></div></div>';
    const q = s => el.querySelector(s), bd = q('.sl-bd');
    bd.style.setProperty('--csz', Math.max(26, Math.floor(Math.min(el.clientWidth || 360, cfg().maxBoardPx) / 8 - 4)) + 'px');
    let clickFn = null, btnFn = null;
    bd.onclick = e => { const s = e.target.closest('[data-s]'); if (s && clickFn) clickFn(+s.dataset.s); };
    q('.sl-all').onclick = () => { q('.sl-ask').hidden = false; q('.sl-all').hidden = true; };
    q('.sl-no').onclick = () => { q('.sl-ask').hidden = true; q('.sl-all').hidden = false; };
    q('.sl-yes').onclick = () => { LESSONS.forEach(l => { if (!done(l.id)) mark(l.id, 1); }); ends.forEach(f => f()); ends = []; clickFn = null; btnFn = null; el._slTok = null;
      ['.sl-top', '.sl-ask', '.sl-skip', '.sl-skipl', '.sl-step'].forEach(s => q(s).remove()); bd.innerHTML = ''; q('.sl-btns').innerHTML = ''; const m = q('.sl-msg'); m.textContent = 'Beginner tutorial skipped. All lessons are marked done.';
      if (onDone) onDone({ gameId: 'startlessons', id, itemId: id, correct: false, score: 0, skipped: true, timeMs: Date.now() - t0, knobs: {} }); };
    q('.sl-skip').onclick =() => { if (k < tasks.length) { k++; step(); } };   // Leif Nov 6: lessons can be skipped (a skipped task is not right on the first try)
    q('.sl-skipl').onclick = () => { if (!done(id)) mark(id, 1); ends.forEach(f => f()); ends = []; clickFn = null; btnFn = null; el._slTok = null;   // one lesson, same as Skip all does for every lesson
      ['.sl-skip', '.sl-skipl', '.sl-step'].forEach(s => q(s).remove()); bd.innerHTML = ''; q('.sl-btns').innerHTML = ''; q('.sl-msg').textContent = 'Lesson skipped. It is marked done.';
      if (onDone) onDone({ gameId: 'startlessons', id, itemId: id, correct: false, score: 0, skipped: true, timeMs: Date.now() - t0, knobs: {} }); };
    q('.sl-btns').onclick = e => { const b = e.target.closest('[data-b]'); if (b && btnFn) btnFn(b.dataset.b); };
    const ui = { bd, alive: () => el.isConnected && el._slTok === tok, click: f => { clickFn = f; }, onEnd: f => ends.push(f),
      msg: (t, col) => { const m = q('.sl-msg'); m.textContent = t || ''; m.style.color = col === OK ? 'var(--ok,#2a2)' : col === BAD ? 'var(--bad,#d33)' : ''; },
      btns: (h, f) => { q('.sl-btns').innerHTML = h; btnFn = f || null; } };
    const step = () => {
      ends.forEach(f => f()); ends = []; clickFn = null;
      if (!ui.alive()) return;
      if (k >= tasks.length) {
        const score = tasks.length ? first / tasks.length : 1; mark(id, score);
        bd.innerHTML = ''; ui.btns(''); q('.sl-step').textContent = ''; q('.sl-skip').remove(); q('.sl-skipl').remove(); ui.msg('Lesson done. ' + Math.round(score * 100) + '% right on the first try.' + (root.PuzzleScore && tasks.length ? ' Score: ' + root.PuzzleScore.show({ right: first, total: tasks.length, avgMs: (Date.now() - t0) / tasks.length }) : ''), OK);
        if (onDone) onDone({ gameId: 'startlessons', id, itemId: id, correct: score >= cfg().passScore, score, timeMs: Date.now() - t0, knobs: {} });
        return;
      }
      q('.sl-step').textContent = tasks.length > 1 ? 'Task ' + (k + 1) + ' of ' + tasks.length : '';
      const t = tasks[k]; H[t.t](t, ui, ok => { if (ok) first++; k++; step(); });
    };
    step(); return true;
  }

  root.StartLessons = { skip: ids => ids.forEach(id => { if (!done(id)) mark(id, 1); }), list, open, done, progress, next, _: { orientOk, orientSay, setupCheck, trayCounts, fenOf, reachTargets, fewest, moveOk, nameOk, cellsOf, LESSONS, START, mark } };
})();
