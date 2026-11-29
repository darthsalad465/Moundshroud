// Start here, Advanced: the instructor game (no AI): you are Black, three stages (a Scholar's Mate trick, a 1000 player, an 1800 player), placement by how far you get.
//   window.StartInstructor = { open(el, onDone(result), opts) -> stop, lastResult(), save, game: { pure parts }, coach, coachAvatar, replay, config, KEY }
//   result = { level: 'beginner'|'rules'|'intermediate'|'advanced', score 0-1, rating, stage, result, accuracy, review, game, ... }, saved in ChessApp.store 'startinstructor'.
(function (root) {
  const KEY = 'startinstructor';
  const DEF = {
    game: { elo: [275, 1000, 1800], tricks: { scholar: { name: "Scholar's Mate", script: ['e2e4', 'f1c4', 'd1h5'], alt: 'd1f3' }, napoleon: { name: 'the Napoleon attack', script: ['e2e4', 'd1f3', 'f1c4'] } }, trickPlies: 12, pieceLead: 3, maxMoves: 40, winAbove: 2, scores: [0.1, 0.35, 0.6, 0.9], ratings: [400, 800, 1300, 1800], thinkMs: 900, delayMs: 450, evalDepth: 3, evalMs: 800, plyEvalMs: 300, paintMs: 40, lossCap: 3, aclZero: 1.5, bookPlies: 16, reviewMin: 0.8, bands: [[200, 600], [600, 1000], [1000, 1600], [1600, 2300]], reactEvery: 4 }   // the instructor game: strength per stage; the trick's moves; the tricks (name, white's scripted moves, alt = Qf3 when h5 is guarded); plies after which the trick is over; piece points that start stage 3; full-move cap and the pawns that decide it; per-move grading: ms to think per ply, ms to let the board paint first, biggest loss one move counts (pawns), average loss that is 0% accuracy, smallest loss (pawns) that counts as a turning point in the review, rating band per level; plies between two bot reactions
  };
  const BS = root.BoardSense, C = BS && BS.addConfig ? BS.addConfig('startinstructor', DEF) : DEF;
  const Chess = () => root.Chess;
  const store = () => root.ChessApp && root.ChessApp.store;
  const save = r => { try { store().set(KEY, r); } catch (e) { } return r; };
  const lastResult = () => { try { return store().get(KEY, null); } catch (e) { return null; } };

  /* ----- the instructor game (Leif, Nov 9): the Advanced test is one game, graded by how far you get -----
     You are Black. Stage 1: the instructor goes for Scholar's Mate (e4, Bc4, Qh5 / Qf3, then the mate if it is there) and tries nothing extra. Hold it and stage 2 starts: he plays at 1000.
     Win a piece (not a pawn) and stage 3 starts: he plays at 1800. Placement: mated by the trick = beginner, skipping only the board-setup lessons; held but lost = rules;
     won a piece but lost = intermediate; won = advanced. */
  const PTS = [0, 0, 3, 3, 5, 9, 0];
  const mateIn1 = pos => { for (const m of pos.legal()) { pos.make(m); const mate = !pos.legal().length && pos.inCheck(); pos.unmake(); if (mate) return m; } return null; };
  const threat = pos => { if (pos.inCheck()) return false; pos.nullMake(); const m = mateIn1(pos); pos.nullUnmake(); return !!m; };   // would the side that just moved mate if it could move again?
  const lead = pos => { let n = 0; for (let k = 0; k < 64; k++) { const v = pos.b[k]; n += v < 0 ? PTS[-v] : -PTS[v]; } return n; };   // Black's pieces minus White's, pawns not counted
  const trick = (pos, n, id) => { const m = mateIn1(pos); if (m) return pos.uci(m); const T = C.game.tricks[id] || C.game.tricks.scholar; let u = T.script[n]; if (!u) return null; if (u === 'd1h5' && T.alt && pos.attacked(31, -1)) u = T.alt; return pos.fromUci(u) ? u : null; };   // 31 = h5
  // after(state, pos): the state after a ply. pos.side < 0 = the instructor just moved.
  const after = (st, pos) => {
    const o = { stage: st.stage, seen: st.seen, ply: st.ply };
    if (pos.side < 0) { o.seen = o.seen || threat(pos); if (o.stage < 3 && lead(pos) >= C.game.pieceLead) o.stage = 3; }
    else if (o.stage === 1 && ((o.seen && !mateIn1(pos)) || o.ply >= C.game.trickPlies)) o.stage = 2;
    return o;
  };
  const LEVELS = ['beginner', 'rules', 'intermediate', 'advanced'];
  const grade = (stage, res) => { const k = Math.max(0, Math.min(3, stage - 1 + (res === 'win' ? 1 : 0))); return { level: LEVELS[k], score: C.game.scores[k], rating: C.game.ratings[k], skipSetup: k === 0 }; };
  // move grading: loss in pawns of one Black move (eval before - after, Black's side), floored at 0, capped, null when an eval is missing (that move is not graded); accuracy of a list of losses; rating guess inside a level's band
  // book moves (Leif, Nov 17): the shallow check read normal opening moves as losses. A Black move that follows one of these common lines (SAN, both sides) in the first bookPlies plies counts as no loss. shortcut: a short list, add lines as needed.
  const BOOK = ['e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6', 'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4', 'e4 e5 Nc3 Nf6 Bc4 Nxe4 Qh5 Nd6', 'e4 e5 d4 exd4 Qxd4 Nc6 Qe3 Nf6', 'e4 e5 f4 exf4 Nf3 g5 h4 g4',
    'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6', 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5', 'e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6', 'e4 e6 d4 d5 Nc3 Nf6 e5 Nfd7', 'e4 e6 d4 d5 e5 c5 c3 Nc6', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5', 'e4 c6 d4 d5 e5 Bf5 Nf3 e6', 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6', 'e4 d5 exd5 Nf6 d4 Nxd5', 'e4 d6 d4 Nf6 Nc3 g6 f4 Bg7', 'e4 g6 d4 Bg7 Nc3 d6 f4 Nf6', 'e4 Nf6 e5 Nd5 d4 d6 Nf3 Bg4',
    'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7', 'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4', 'd4 d5 c4 dxc4 Nf3 Nf6 e3 e6', 'd4 d5 Nf3 Nf6 c4 e6 Nc3 Be7', 'd4 d5 Bf4 Nf6 e3 e6 Nf3 Bd6', 'd4 Nf6 c4 e6 Nc3 Bb4 e3 O-O', 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6', 'd4 Nf6 Nf3 g6 g3 Bg7 Bg2 O-O', 'd4 Nf6 Nf3 e6 c4 b6 g3 Ba6', 'd4 e6 c4 f5', 'd4 f5 g3 Nf6 Bg2 e6',
    'c4 e5 Nc3 Nf6 Nf3 Nc6 g3 d5', 'c4 Nf6 Nc3 e6 e4 d5 e5 d4', 'Nf3 d5 g3 Nf6 Bg2 e6 O-O Be7', 'Nf3 Nf6 c4 g6 Nc3 Bg7 e4 d6'].map(s => s.split(' '));
  const inBook = (hist, uci) => { if (!Array.isArray(hist) || hist.length >= C.game.bookPlies) return false; const Ps = Chess().Pos;
    for (const t of BOOK) { if (t.length <= hist.length) continue; const r = new Ps().setFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'); let ok = true;
      for (let i = 0; i < hist.length && ok; i++) { const m = r.fromSan(t[i]); ok = m != null && r.uci(m) === hist[i]; if (ok) r.make(m); }
      if (!ok) continue; const m = r.fromSan(t[hist.length]); if (m != null && r.uci(m) === uci) return true; }
    return false; };
  const graded = (pend, e) => pend.book ? 0 : loss(pend.b, e);
  const loss = (before, after) => before == null || after == null ? null : Math.max(0, Math.min(C.game.lossCap, before - after));
  // the engine's view of a position in pawns from Black's side (as in the kit's playout) and its best move; mate = +-99, no moves left and no check = 0.
  // It looks one ply deeper at a time until the depth or the time is used up and keeps the deepest finished look (a slow PC gets a shallower answer); e = null when no look finished, never a made-up 0
  const evalOf = (p, depth, ms) => { if (!p.legal().length) return { e: p.inCheck() ? (p.side < 0 ? -99 : 99) : 0 }; let r = { e: null }; const end = Date.now() + ms;
    try { for (let d = 1; d <= depth; d++) { const left = end - Date.now(); if (left <= 0) break; const a = Chess().analyze(p, d, left); if (!a || !a.length) break; r = { e: a[0][1] / 100 * (p.side < 0 ? 1 : -1), best: p.uci(a[0][0]) }; } } catch (x) { }
    return r; };
  const accuracy = ls => { if (!ls.length) return { acl: 0, pct: null }; const acl = ls.reduce((a, b) => a + b, 0) / ls.length; return { acl, pct: Math.max(0, Math.min(100, 100 * (1 - acl / C.game.aclZero))) }; };
  const ratingIn = (k, pct) => { const b = C.game.bands[Math.max(0, Math.min(3, k))]; return Math.round(b[0] + (b[1] - b[0]) * (pct == null ? 50 : pct) / 100); };
  const elo = stage => C.game.elo[stage - 1];
  // review: the Black move with the biggest loss (first on a tie), if it is at least reviewMin pawns; else -1 (a clean game)
  const turningPoint = ms => { let k = -1; (ms || []).forEach((x, i) => { if (x.loss >= C.game.reviewMin && (k < 0 || x.loss > ms[k].loss)) k = i; }); return k; };
  // what is kept in the saved result: null = no moves, { clean } or the turning point with both moves in plain notation
  const reviewOf = ms => { if (!ms || !ms.length) return null; const k = turningPoint(ms); if (k < 0) return { clean: true }; const x = ms[k]; let played = x.uci, best = '';
    try { const p = new (Chess().Pos)().setFen(x.fen), s = u => { const m = u && p.fromUci(u); return m ? p.san(m) : ''; }; played = s(x.uci) || x.uci; best = s(x.best); } catch (e) { }
    return { i: k, fen: x.fen, uci: x.uci, bestUci: x.best || '', played, best, loss: x.loss, no: +String(x.fen).split(' ')[5] || k + 1 }; };
  const reviewSay = (rv, voice) => { const d = voice === 'dragon';
    if (!rv || rv.clean) return d ? 'I found no wound in you. A clean fight.' : 'No big slips. A clean game. Well played.';
    const n = rv.loss.toFixed(1); return d ? 'Here the fire went out: ' + rv.played + ' cost you ' + n + ' pawns.' + (rv.best ? ' ' + rv.best + ' would have kept it burning.' : '') : 'This is where it turned: ' + rv.played + ' gave away about ' + n + ' pawns.' + (rv.best ? ' Look for ' + rv.best + ' next time.' : ''); };
  const verdict = e => e >= C.game.winAbove ? 'win' : e <= -C.game.winAbove ? 'loss' : 'draw';   // the engine's view (pawns, Black's side) when the move cap is reached
  /* resume: replay the saved uci moves from the start with after() at every ply, as the live game does. null = an illegal move or a game that was already over (start fresh) */
  const GK = 'startinstructor-game';
  const replay = moves => { if (!Array.isArray(moves)) return null; const pos = new (Chess().Pos)().setFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'); let s = { stage: 1, seen: false, ply: 0 }, w = 0;
    for (const u of moves) { if (typeof u !== 'string' || !pos.legal().length) return null; const m = pos.fromUci(u); if (!m) return null; if (pos.side > 0) w++; pos.make(m); s.ply++; s = after(s, pos); }
    return pos.legal().length ? { fen: pos.fen(), state: s, whiteMoves: w } : null; };
  // what Home offers after the placement: [label, tab]
  const SUGGEST = {
    beginner: [['Start here lessons', 'basics'], ['Board basics games', 'minis']],
    rules: [['Chess Fundamentals (Capablanca)', 'courses'], ['Easy puzzles', 'puzzles'], ['Board Sense', 'boardsense']],
    intermediate: [['Puzzles', 'puzzles'], ['Play a 1000-level bot', 'play'], ['Chess Fundamentals (Capablanca)', 'courses'], ['Review your games', 'mygames'], ['Study a classic game', 'games']],
    advanced: [['Smart puzzles', 'smart'], ['Analyze your games', 'analysis'], ['Study a classic game', 'games'], ['Play a strong bot', 'play']]
  };
  /* The coach and his three players (Leif, Nov 9). The coach does not play: he sends in one bot per stage. Fianchetto look (and every other look): Coach Fianchetto, a bishop with a face, and the mythic bots nearest each stage's strength. Dragon look: the strongest dragon coaches and sends the other dragons.
     cast(look, bots) -> { coach: { name, pic | svg }, subs: [{ name, pic }] x3 }; bots = BotRoster.bots ([{ cat, name, elo, pic }]); no roster = plain names. */
  const FACE = '<svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="13" fill="#2b2b30"/><path d="M0 64L64 0V51Q64 64 51 64Z" fill="#35353b"/><circle cx="32" cy="8.5" r="3.6" fill="#f3ead8"/><path d="M32 11C22 20 16.5 27 16.5 35.5C16.5 43.5 23 49 32 49C41 49 47.5 43.5 47.5 35.5C47.5 27 42 20 32 11Z" fill="#f3ead8"/><path d="M37.5 17.5L30 26.5" stroke="#2b2b30" stroke-width="2.8" stroke-linecap="round"/><rect x="21" y="48.5" width="22" height="4.5" rx="2.2" fill="#d4a017"/><path d="M12 64C12 57 21 53 32 53C43 53 52 57 52 64Z" fill="#f3ead8"/><circle cx="25.5" cy="36" r="5.6" fill="#fff" fill-opacity=".55" stroke="#d4a017" stroke-width="1.8"/><circle cx="38.5" cy="36" r="5.6" fill="#fff" fill-opacity=".55" stroke="#d4a017" stroke-width="1.8"/><path d="M31.1 35.5h1.8M19.9 35l-3-1.2M44.1 35l3-1.2" stroke="#d4a017" stroke-width="1.6" stroke-linecap="round"/><circle cx="26.2" cy="36.4" r="2" fill="#2b2b30"/><circle cx="39.2" cy="36.4" r="2" fill="#2b2b30"/><circle cx="26.9" cy="35.6" r=".6" fill="#fff"/><circle cx="39.9" cy="35.6" r=".6" fill="#fff"/><path d="M27.5 44Q32 46.8 36.5 44" fill="none" stroke="#2b2b30" stroke-width="1.6" stroke-linecap="round"/></svg>';
  const cast = (look, bots) => {
    const all = Array.isArray(bots) ? bots : [], dr = all.filter(b => b.cat === 'dragons').sort((a, b) => b.elo - a.elo), dragon = look === 'dragon' && dr.length > 3;
    const pool = dragon ? dr.slice(1) : all.filter(b => b.cat === 'mythic'), near = e => pool.slice().sort((a, b) => Math.abs(a.elo - e) - Math.abs(b.elo - e))[0];
    const used = [], subs = C.game.elo.map((e, k) => { let b = k === 0 && !dragon ? (pool.filter(x => x.trick === 'scholar' || x.style === 'scholar').sort((a, c) => Math.abs(a.elo - e) - Math.abs(c.elo - e))[0] || near(e)) : near(e); if (b && used.includes(b)) b = pool.filter(x => !used.includes(x)).sort((a, c) => Math.abs(a.elo - e) - Math.abs(c.elo - e))[0]; if (b) used.push(b); return b ? { name: b.name, pic: b.pic || '', id: b.id, bio: b.bio || '', type: b.style || '' } : { name: ['The trickster', 'The club player', 'The expert'][k], pic: '' }; });
    return { trick: dragon ? 'napoleon' : 'scholar', coach: dragon ? { name: dr[0].name, pic: dr[0].pic || '', voice: 'dragon' } : { name: 'Coach Fianchetto', svg: FACE }, subs };
  };
  const say = (stage, sub, voice, trick) => (voice === 'dragon'
    ? ['', sub + '. Singe our guest with ' + (trick === 'napoleon' ? 'the Napoleon attack, queen first.' : 'the oldest trick there is.'), 'So you did not burn. ' + sub + ', out of the cave. A real game now.', 'You took one of mine. ' + sub + ', wake up. Leave nothing but ash.']
    : ['', sub + ', show our guest ' + (trick === 'napoleon' ? 'the Napoleon attack.' : "Scholar's Mate, the oldest trick in the book."), 'Good, you saw it. ' + sub + ', you are in. A real game now.', 'You won a piece. No more gifts. ' + sub + ', finish this.'])[stage];
  // the coach's closing words: 'win' / 'end' when the game stops, then one line per level on the result; the dragon coach has his own
  const CLOSE = { '': { win: 'Enough. Come here.', end: 'That will do. Come here.', advanced: 'Well played. You may skip my classes.', intermediate: 'You can play. A few gaps, nothing practice will not fix.', rules: 'You know the trick. Now we build the rest.', beginner: 'That trick catches everyone once. We start from the pieces.' },
    dragon: { win: 'Enough. Come to the fire.', end: 'That will do. Come to the fire.', advanced: 'You burned bright. You may skip my cave.', intermediate: 'There is fire in you. A few cold spots, nothing practice will not warm.', rules: 'You saw through the trick. Now we forge the rest.', beginner: 'That trick singes everyone once. We start from the pieces.' } };
  const closeSay = (k, voice) => CLOSE[voice === 'dragon' ? 'dragon' : ''][k] || '';
  // what a player says: its opponent type's own lines (opponents.js lines { hi, win, lose }); when = 'hi' | 'win' (the bot won) | 'lose'
  const subSay = (sub, when) => { try { const t = sub.type && root.Opponents && root.Opponents.get(sub.type); return (t && t.lines && t.lines[when]) || ''; } catch (e) { return ''; } };
  /* the bots talk during the game (Leif, Nov 10). Events of one ply, as the bot (botSide, White = 1) sees them: cap = it took one of your pieces, lost = you took one of its pieces (pawns do not count),
     chk = it gives check, chkd = it is in check. A cast character (ChessBots.R, same name) uses its own lines; the dragons have theirs below; any other bot gets the plain set. */
  const nonPawn = (pos, side) => { let n = 0; for (let k = 0; k < 64; k++) { const v = pos.b[k]; if (v * side > 0 && Math.abs(v) !== 1 && Math.abs(v) !== 6) n++; } return n; };   // 1 = pawn, 6 = king
  const eventsOf = (before, after, botSide) => { const bs = botSide || 1, mover = before.side, o = [], took = nonPawn(before, -mover) > nonPawn(after, -mover), chk = after.inCheck();
    if (took) o.push(mover === bs ? 'cap' : 'lost'); if (chk) o.push(mover === bs ? 'chk' : 'chkd'); return o; };
  const DRAGON = {
    Cinder: { cap: ['Mine. Loose pieces are always mine.', 'A scrap for the ember.', 'Snap!'], lost: ['You singe me. I will take it back.', 'Hot hands. Bold.', 'Fine. I still have fire.'], chk: ['Smoke, king. Smoke.', 'Burn!', 'Run from the ember.'], chkd: ['A spark at my throat. Cute.', 'You poked the fire.', 'Check? I have been hit harder.'] },
    Glacier: { cap: ['Frozen where it stood.', 'The ice keeps it now.', 'Taken. Quietly.'], lost: ['A crack in the ice. It will freeze over.', 'Take it. The wall still stands.', 'You chip my glacier. Slowly.'], chk: ['Cold comes for your king.', 'Check. Do not slip.', 'The frost closes in.'], chkd: ['A thaw. It will pass.', 'You rattle the ice. Little more.', 'Check. I do not move.'] },
    Verdant: { cap: ['The vines took it.', 'Quiet. Then it was gone.', 'Coiled and struck.'], lost: ['You cut a vine. Another will grow.', 'A bite. I will remember.', 'I felt that, in the roots.'], chk: ['From the shadows, king.', 'Check. The forest is awake.', 'Strike!'], chkd: ['You found me in the leaves.', 'Check. I will coil tighter.', 'A thorn in my side.'] },
    Stormcall: { cap: ['Thunder takes what it wants.', 'Lightning found it.', 'The sky keeps its due.'], lost: ['A raindrop on the storm. Nothing more.', 'You catch a bolt. Brave.', 'The clouds gather again.'], chk: ['Check. The sky breaks.', 'Hear the thunder, king?', 'The storm is on you.'], chkd: ['A flash. The storm shrugs.', 'Check? I was building.', 'Wind against wind.'] },
    Obsidian: { cap: ['As prepared. It was always going there.', 'Written in the lines. Yours is gone.', 'Exactly as I knew.'], lost: ['You took it? I saw that coming too.', 'A planned cost.', 'Part of the line. Not the end.'], chk: ['Check. Page forty of my notes.', 'Your king meets my homework.', 'Prepared. Check.'], chkd: ['Check. Also in the notes.', 'You found a good one. Noted.', 'Check. I know the answer.'] },
    Aurelian: { cap: ['Counted and collected.', 'Gold takes it. A fair trade, on paper.', 'That was in the numbers.'], lost: ['A fair trade. I checked.', 'The sums still favour me.', 'You calculate too. Interesting.'], chk: ['Check. The line is forced.', 'Gold on your king.', 'Check. Count your moves.'], chkd: ['Check. I counted it.', 'Hm. A real move.', 'Check. Not a worry.'] }
  };
  const PLAIN = { cap: ['I took one of your pieces.', 'That one is mine now.', 'Thank you for the piece.'], lost: ['You took a piece. Well done.', 'Good capture.', 'I will get that back.'], chk: ['Check!', 'Your king is in check.', 'Watch your king.'], chkd: ['That is a check.', 'You put me in check.', 'Check. I will deal with it.'] };
  const own = (sub, ev) => { try { const b = root.ChessBots && root.ChessBots.R.find(x => x.n === sub.name), l = b && b.L && b.L[ev]; if (l) return [l]; } catch (e) { } return (DRAGON[sub.name] || PLAIN)[ev] || null; };
  // a line or '': never the same as the last one, at most one every C.game.reactEvery plies; the memory sits on the sub (one per game)
  const react = (sub, ev, turn) => { const pool = sub && own(sub, ev), m = sub && sub.__said; if (!pool || (m && turn - m.at < C.game.reactEvery)) return '';
    const opts = pool.filter(x => !m || x !== m.line); if (!opts.length) return ''; const line = opts[Math.floor(Math.random() * opts.length)]; sub.__said = { line, at: turn }; return line; };
  const NAME = { beginner: 'Beginner', rules: 'Knows the rules', intermediate: 'Intermediate', advanced: 'Advanced' };

  /* ----- screen ----- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const RVCSS = '<style>.si-rv{margin-top:12px;border-top:1px solid var(--line);padding-top:10px}.si-rv p{margin:4px 0}.si .si-rv .acb{--sz:max(24px,min(72px,calc((100vh - 330px)/8),calc((100vw - 60px)/8)))!important}</style>';
  // the review block: the position before the move, both moves told apart by a symbol and words, the coach's line; canOpen adds the Analysis button.
  // One big board (DESIGN.md): live = the game board is on screen, so a button puts the position there; the stored review has no game board and draws a still one
  const reviewHtml = (rv, canOpen, voice, live) => { if (!rv) return ''; const kit = root.BoardSense && root.BoardSense.kit;
    return '<div class="si-rv"><b>' + (rv.clean ? 'A clean game' : 'The moment it turned') + '</b>' + (!live && !rv.clean && kit && kit.grid ? '<div class="bs-fb">' + kit.grid(kit.cellsFromFen(rv.fen), { flip: true }) + '</div>' : '') +
      (rv.clean ? '' : '<p>✗ You played <b>' + esc(rv.played) + '</b> (move ' + rv.no + ').</p>' + (rv.best ? '<p>✓ Better was <b>' + esc(rv.best) + '</b>.</p>' : '')) + '<p><i>' + esc(reviewSay(rv, voice)) + '</i></p>' + (live && !rv.clean ? '<button class="ib" data-si="show">Show it on the board</button> ' : '') + (canOpen ? '<button class="ib" data-si="whole">Look at the whole game</button>' : '') + '</div>'; };
  // coach quote, level line and accuracy line of a finished result (the live result screen and the stored one share it)
  const report = (r, K) => '<p><b>' + esc(K.coach.name) + ':</b> &ldquo;' + esc(closeSay(r.level, K.coach.voice) || closeSay('beginner', K.coach.voice)) + '&rdquo;</p>' +
    '<p>Your level: <b>' + esc(NAME[r.level]) + '</b> &middot; you reached stage ' + r.stage + ' of 3 and ' + (r.result === 'win' ? 'won' : r.result === 'draw' ? 'drew' : 'lost') + '.</p>' + (r.accuracy != null ? '<p class="si-acc">Accuracy ' + Math.round(r.accuracy) + '%: about ' + r.acl.toFixed(1) + ' pawns lost per move.</p>' : '');
  const castNow = () => { try { return cast(root.document && root.document.documentElement.dataset.look, root.BotRoster && root.BotRoster.bots); } catch (e) { return { coach: { name: 'Instructor' }, subs: [] }; } };
  const open = (el, onDone, opts) => {
    const kit = root.BoardSense && root.BoardSense.kit, UI = root.ChessUI, G = C.game;
    if (!UI || !UI.Board || !Chess()) { el.innerHTML = '<p>The test board is not available here.</p>'; return () => { }; }
    let ms = [], pend = null, cur = null, later = null, st = { stage: 1, seen: false, ply: 0 }, wn = 0, timer = null, alive = true, over = false, eng = null, moves = [], next = null, prevFen = '', tid = null, startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'; const reps = {};
    try { const g = store().get(GK, null), R = g && g.moves && g.moves.length && replay(g.moves); if (R) { st = R.state; wn = R.whiteMoves; moves = g.moves.slice(); startFen = R.fen; tid = g.trick; ms = Array.isArray(g.ms) ? g.ms : []; pend = g.pend && g.pend.n === moves.length ? g.pend : null; } } catch (e) { }   // a saved game goes on where it stopped
    const putGame = v => { try { store().set(GK, v); } catch (e) { } };
    const look = p => evalOf(p, G.evalDepth, G.plyEvalMs);
    const snap = () => putGame({ moves, at: Date.now(), ms, pend, trick: tid });
    // grade the Black move waiting in pend once the position after it is known (forced = a result that decides it, such as a draw)
    const settle = forced => { clearTimeout(later); if (!cur) cur = forced != null ? { e: forced } : look(board.pos); if (pend) { const l = graded(pend, cur.e); if (l != null) ms.push({ fen: pend.fen, uci: pend.uci, best: pend.best || '', loss: l }); pend = null; } if (!over) snap(); };
    const K = castNow(); if (!C.game.tricks[tid]) tid = K.trick;   // a resumed game keeps the trick it began with
    const av = (o, cls) => '<span class="si-av ' + cls + '">' + (o.svg || (o.pic ? '<img src="' + esc(o.pic) + '" alt="">' : '<b>' + esc((o.name || '?').slice(0, 2)) + '</b>')) + '</span>';
    el.innerHTML = RVCSS + '<style>.si-top{display:flex;gap:12px;align-items:flex-start;margin:0 0 10px}.si-av{flex:none;width:56px;height:56px;border-radius:14px;border:2px solid var(--acc);background:var(--panel2);display:flex;align-items:center;justify-content:center;overflow:hidden}.si-av svg,.si-av img{width:100%;height:100%}.si-av:has(img){background:var(--sqL,#e8e2d6)}.si-av.sub{width:40px;height:40px;border-radius:10px;border-width:1px}' +
      '.si-say{flex:1;min-width:0;background:var(--panel2);border:1px solid var(--line);border-radius:4px 14px 14px 14px;padding:8px 12px;color:var(--text)}.si-say b{display:block;font-size:12px;color:var(--mute);font-weight:600}.si-sub{display:flex;gap:10px;align-items:center;margin:0 0 8px}.si-dots{display:flex;gap:6px;flex:none;align-self:flex-start}.si-dots i{font-style:normal;width:24px;height:24px;border-radius:50%;border:1px solid var(--line);display:flex;align-items:center;justify-content:center;font-size:12px;color:var(--mute)}.si-dots i.on{border:2px solid var(--acc);color:var(--text);font-weight:700}.si-dots i.ok{background:var(--acc);color:var(--onacc,#111);border-color:var(--acc)}#dlg .si .acb{--sz:min(56px,calc((80vh - 300px)/8))!important}.si.pg{display:grid;gap:8px;justify-items:center}.si.pg>div{width:100%;max-width:640px}.si.pg>.si-b{width:auto}.si.pg .si-R{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.si.pg .si-R>div{flex:1 0 100%}.si.pg .si-R>button{order:-1}.si.pg .acb{--sz:max(24px,min(calc((100vh - 400px)/8),calc((100vw - 40px)/8)))!important}.si-pgb{display:flex;flex-direction:column;gap:8px;align-items:flex-start}.si-pgb>.si{width:100%}@media (min-width:1200px){.si.pg{grid-template-columns:minmax(240px,1fr) auto minmax(240px,1fr);align-items:start;justify-items:stretch;gap:20px}.si.pg>div{max-width:none}.si.pg .si-R>button{order:0}.si.pg>.si-L{display:contents}.si.pg .si-top{grid-column:1;grid-row:1/3}.si.pg .si-sub{grid-column:2;grid-row:1;margin:0;width:0;min-width:100%}.si.pg>.si-b{grid-column:2;grid-row:2}.si.pg>.si-R{grid-column:3;grid-row:1/3}.si.pg .acb{--sz:max(24px,min(calc((100vh - 300px)/8),calc((100vw - 700px)/8)))!important}}</style>' +
      '<div class="si' + (opts && opts.page ? ' pg' : '') + '"><div class="si-L"><div class="si-top">' + av(K.coach, 'coach') + '<div class="si-say"><b>' + esc(K.coach.name) + '</b><span class="si-q"></span></div></div><div class="si-sub"><span class="si-o"></span><div style="min-width:0;flex:1"><b class="si-n"></b><div class="small mute si-s"></div><div class="small si-l" style="font-style:italic"></div></div><span class="si-dots" title="Stage 1: the trick. Stage 2: a 1000 player. Stage 3: an 1800 player."></span></div></div><div class="si-b bs-fb"></div><div class="si-R"><div class="si-m small" style="margin:6px 0">You are Black. Win the game, or get as far as you can.</div><button class="ib" data-si="give">Resign</button>' + (moves.length ? ' <button class="ib" data-si="again">Start over</button>' : '') + '</div></div>';
    const host = el.querySelector('.si-b'); if (kit && kit.fit) kit.fit(host);
    const board = new UI.Board(host); board.set(startFen, { who: 0, flipped: true, anim: false }); prevFen = startFen;
    // a player's bio shows only once you have played it (Leif, Nov 10: Fennel's bio gave the trick away before move one): the per-bot record of opponents.js (hidden bot info), the same one the Bots list reads. No record to ask = no bio.
    const OP = root.Opponents && root.Opponents.keyOf && root.Opponents.record ? root.Opponents : null, subKey = k => { const s = K.subs[k - 1], b = OP && s && s.id && root.BotRoster && root.BotRoster.get ? root.BotRoster.get(s.id) : null; return b ? OP.keyOf(b) : null; };
    const recSubs = (stage, res, trick, fresh) => { if (!OP) return; for (let k = 1; k <= stage; k++) { const key = subKey(k); if (key != null && !(fresh && OP.level(key))) OP.record(key, { result: k === stage ? res : '', name: K.subs[k - 1].name, saw: k === 1 && trick ? { trick: 1 } : undefined }); } };   // every player sent in was played; the result belongs to the last one; the first one showed the trick if it was on the board
    { const r = lastResult(); if (r && r.stage) recSubs(r.stage, r.result, false, true); }   // a game played before the record existed: its players count as played (only those with no record yet)
    const bioOk = k => { const key = subKey(k); return key != null && OP.can(key, 'bio'); };
    const head = () => { const sub = K.subs[st.stage - 1] || { name: 'The opponent' }, a = el.querySelector('.si-s'), b = el.querySelector('.si-q'), o = el.querySelector('.si-o'), n = el.querySelector('.si-n'), d = el.querySelector('.si-dots');
      if (a) a.textContent = 'Stage ' + st.stage + ' of 3 · plays at about ' + elo(st.stage) + (sub.bio && bioOk(st.stage) ? ' · ' + sub.bio : ''); if (b) b.textContent = say(st.stage, sub.name, K.coach.voice, tid); const l = el.querySelector('.si-l'), hi = subSay(sub, 'hi'); if (l && o && o.dataset.s !== String(st.stage)) l.textContent = hi ? sub.name + ': "' + hi + '"' : ''; if (n) n.textContent = 'You (Black) against ' + sub.name; if (o && o.dataset.s !== String(st.stage)) { o.dataset.s = st.stage; o.innerHTML = av(sub, 'sub'); }
      if (d) d.innerHTML = [1, 2, 3].map(k => '<i class="' + (k < st.stage ? 'ok' : k === st.stage ? 'on' : '') + '">' + (k < st.stage ? '✓' : k) + '</i>').join(''); };
    const finish = res => {
      if (over) return; settle(res === 'draw' ? 0 : null); over = true; clearTimeout(timer); board.who = 0; putGame(null);
      const ac = accuracy(ms.map(x => x.loss)), r = save(Object.assign(grade(st.stage, res), { stage: st.stage, result: res, details: [], acl: ac.acl, accuracy: ac.pct, moves: ms, game: moves.slice(), review: reviewOf(ms), at: Date.now() })); if (ac.pct != null) r.rating = ratingIn(LEVELS.indexOf(r.level), ac.pct); save(r);
      try { if (OP && moves.length >= OP.config.rec.minPlies) recSubs(st.stage, res, st.seen); } catch (e) { }   // a game given up at once does not count as played (same rule as chess-play.js scout; Leif, Nov 10)
      try { if (r.skipSetup && root.StartLessons && root.StartLessons.skip) root.StartLessons.skip(['orient', 'sides', 'setup']); } catch (e) { }
      { const q2 = el.querySelector('.si-q'); if (q2) q2.textContent = closeSay(res === 'win' ? 'win' : 'end', K.coach.voice); const sb = K.subs[st.stage - 1], l2 = el.querySelector('.si-l'), w = sb && subSay(sb, res === 'win' ? 'lose' : res === 'loss' ? 'win' : ''); if (l2) l2.textContent = w ? sb.name + ': "' + w + '"' : ''; } el.querySelector('.si-m').innerHTML = report(r, K) + '<button class="pri" data-si="end">Done</button>' + reviewHtml(r.review, !!(opts && opts.analysis && r.game.length), K.coach.voice, true);
      const g = el.querySelector('[data-si="give"]'); if (g) g.style.display = 'none'; const ag = el.querySelector('[data-si="again"]'); if (ag) ag.style.display = 'none'; el._r = r;
    };
    const afterPly = () => {
      if (!alive || over) return; const p = board.pos, legal = p.legal(); st.ply++;
      if (!legal.length) return finish(p.inCheck() ? (p.side > 0 ? 'win' : 'loss') : 'draw');
      const key = p.key(); reps[key] = (reps[key] || 0) + 1; if (reps[key] >= 3 || p.half >= 100 || (p.insufficient && p.insufficient())) return finish('draw');
      const ev = eventsOf(new (Chess().Pos)().setFen(prevFen), p, 1); prevFen = p.fen(); st = after(st, p); head(); { const sb = K.subs[st.stage - 1], l = el.querySelector('.si-l'), t = ev.length && react(sb, ev[0], st.ply); if (t && l) l.textContent = sb.name + ': "' + t + '"'; } cur = null; snap(); clearTimeout(later); later = setTimeout(settle, G.paintMs);
      if (st.ply >= G.maxMoves * 2) return finish(verdict(evalOf(p, G.evalDepth, G.evalMs).e || 0));
      if (p.side > 0) { board.who = 0; timer = setTimeout(reply, G.delayMs); } else { board.who = -1; board.draw(); }
    };
    const reply = () => {
      if (!alive || over) return; const p = board.pos; let m = null;
      if (st.stage === 1) { const u = trick(p, wn, tid); if (u) m = p.fromUci(u); }
      const go = mv => { if (!alive || over) return; if (!mv) { try { const r = Chess().think(p, elo(st.stage), G.thinkMs); mv = r && r.move; } catch (e) { } } if (!mv) return finish('draw'); wn++; moves.push(p.uci(mv)); board.play(mv); afterPly(); };
      if (m) return go(m);
      // the player sent in plays as its own character (style, opening, weak spot) at the stage's strength, through BotMove like every other character game; anything missing = the plain engine
      const sub = K.subs[st.stage - 1], sp = sub && sub.id && root.BotRoster && root.BotRoster.spec ? root.BotRoster.spec(sub.id) : null;
      if (sp && root.BotMove && UI.Eng) { let e = null; try { e = eng || (eng = UI.Eng()); } catch (x) { } if (e) return root.BotMove.moveFor(e, p, { elo: elo(st.stage), char: Object.assign({}, sp.char, { e: elo(st.stage), k: elo(st.stage) }), engine: sp.engine, ms: G.thinkMs }).then(r => go(r && r.move ? p.legal().find(x => x === r.move) || p.fromUci(p.uci(r.move)) : null)).catch(() => go(null)); }
      go(null);
    };
    board.onmove = m => { if (over || board.pos.side > 0) return; { const b = cur || look(board.pos); pend = { fen: board.pos.fen(), uci: board.pos.uci(m), best: b.best, b: b.e, n: moves.length + 1, book: inBook(moves, board.pos.uci(m)) }; cur = null; } moves.push(board.pos.uci(m)); board.play(m); board.who = 0; afterPly(); };
    el.onclick = e => { const b = e.target.closest('[data-si]'); if (!b) return; if (b.dataset.si === 'give') finish('loss'); else if (b.dataset.si === 'again') { halt(); putGame(null); next = open(el, onDone, opts); } else if (b.dataset.si === 'whole') { if (opts && opts.analysis) opts.analysis(el._r || lastResult()); }
      else if (b.dataset.si === 'show') { const rv = el._r && el._r.review, end = b.dataset.end; if (!rv || !rv.fen) return;   // the turning point on the game board, and back: the end position waits on the button
        if (end) delete b.dataset.end; else b.dataset.end = board.pos.fen(); board.set(end || rv.fen, { who: 0, flipped: true, anim: false }); b.textContent = end ? 'Show it on the board' : 'Back to the end of the game'; }
      else if (b.dataset.si === 'end') { alive = false; if (onDone) onDone(el._r || lastResult()); } };
    const halt = () => { alive = false; clearTimeout(timer); clearTimeout(later); el.onclick = null; try { board.destroy && board.destroy(); } catch (e) { } };
    head(); later = setTimeout(settle, G.paintMs); if (board.pos.side > 0) timer = setTimeout(reply, G.delayMs); else { board.who = -1; board.draw(); }
    return () => { halt(); if (next) next(); };
  };

  /* the page (Home: Advanced and Not sure?): ChessUI.show('instructor'). Done saves 'startlevel' like Home's lvSet and goes back to Home. */
  if (root.ChessUI && root.ChessUI.sections) root.ChessUI.sections.instructor = (host, api, ctx) => {
    host.innerHTML = '<div class="si-pgb"><button class="ib" data-si-home>&larr; Home</button><div class="si-pg" style="width:100%"></div></div>';
    const home = () => (ctx && ctx.show ? ctx.show('home') : root.ChessUI.show && root.ChessUI.show('home')), pg = host.querySelector('.si-pg');
    const level = r => { try { root.ChessApp.store.set('startlevel', { pick: 'advanced', at: Date.now(), result: r || null }); } catch (e) { } };
    // Analysis: save the game to My games, hand it over (the level is saved first, as Done would)
    const analysis = r => { try { level(r); const g = root.ChessAna.GS.add({ white: 'Instructor', black: 'You', result: r.result === 'win' ? '0-1' : r.result === 'loss' ? '1-0' : '1/2-1/2', moves: r.game, human: -1, src: 'instructor', event: 'Instructor game' }); root.ChessUI.pending = { id: g.id }; ctx.show('analysis'); } catch (e) { } };
    const opts = { page: true }; if (ctx && ctx.show && root.ChessAna && root.ChessAna.GS) opts.analysis = analysis;
    let stop = () => { };
    const play = () => { stop(); stop = open(pg, r => { level(r); home(); }, opts); };
    // Home's "See the review": the stored result, when no game is in progress
    const want = root.StartInstructor && root.StartInstructor.want === 'review', last = lastResult(); if (root.StartInstructor) root.StartInstructor.want = null;
    let going = false; try { const g = store().get(GK, null); going = !!(g && g.moves && g.moves.length); } catch (e) { }
    host.onclick = e => { if (e.target.closest('[data-si-home]')) home(); };
    if (want && last && last.level && !going) {
      const K = castNow(); pg.innerHTML = RVCSS + '<div class="si" style="max-width:640px">' + report(last, K) + '<button class="pri" data-si="play">Play again</button>' + reviewHtml(last.review, !!(opts.analysis && last.game && last.game.length), K.coach.voice) + '</div>';
      pg.onclick = e => { const b = e.target.closest('[data-si]'); if (!b) return; if (b.dataset.si === 'play') play(); else if (b.dataset.si === 'whole') analysis(last); };
    } else play();
    return () => { if (pg._r) level(pg._r); host.onclick = null; pg.onclick = null; stop(); };   // a finished game left by the Home button or a menu tab keeps its placement, as Done would
  };
  // the app's one guide: his identity and a small avatar (svg face, or the dragon's picture) for any screen
  const coach = look => { const c = cast(look === undefined ? root.document && root.document.documentElement.dataset.look : look, root.BotRoster && root.BotRoster.bots).coach; return { name: c.name, svg: c.svg || '', pic: c.pic || '', voice: c.voice || '' }; };
  const coachAvatar = (look, size) => { try { const c = coach(look), z = size | 0 || 24; return '<span class="si-coach" title="' + esc(c.name) + '" style="display:inline-block;width:' + z + 'px;height:' + z + 'px;vertical-align:middle;border-radius:20%;overflow:hidden' + (c.svg ? '' : ';background:var(--sqL,#e8e2d6);box-shadow:0 0 0 1px var(--line)') + '">' + (c.svg ? c.svg.replace('<svg ', '<svg width="' + z + '" height="' + z + '" ') : c.pic ? '<img src="' + esc(c.pic) + '" alt="" style="width:100%;height:100%;object-fit:cover">' : '') + '</span>'; } catch (e) { return ''; } };
  root.StartInstructor = { coach, coachAvatar, replay, GAMEKEY: GK, game: { mateIn1, threat, lead, trick, after, grade, loss, graded, inBook, evalOf, accuracy, ratingIn, elo, verdict, turningPoint, reviewOf, reviewSay, reviewHtml, replay, SUGGEST, NAME, cast, say, closeSay, subSay, eventsOf, react }, open, lastResult, save, config: C, KEY };
})(typeof window !== 'undefined' ? window : globalThis);
