// BotGame: per-game bot state (F4 shape) and one bot-vs-bot game loop (F5), docs/bots/BOT-BUILD-PLAN.md. Pure (no DOM), tested in node by tools/bot-game-test.js. Plays through the existing BotMove.moveFor and its pure rule functions.
//   BotGame.config: every number (the neutral state, the move limit).
//   BotGame.create({ elo, side, char?, key?, session? }) -> plain data (structuredClone / JSON safe, so the worker can copy it), neutral by default:
//       { v, key, elo, side, ply, scores, open: { line, outAt }, mem, plan, form, tilt, streak, draw: { lastOffer, offers, declined }, react: { lastPly, mood }, end }
//       key = Opponents.keyFor(char) (null: no record). mem = true when this bot remembered the player's openings at game start (Opponents.memOf(key)); the memory itself stays in the opp-rec record, never copied here.
//   BotGame.update(st, { ply, u, from, score }) -> st after each of its own moves: ply = plies played, scores = its own view (search score), open.line = its book moves (UCI) until it leaves, open.outAt = the ply index it left.
//   BotGame.close(st, result, how, keep?) -> st with end = { result, how }; a result also moves st.streak (P6) and saves it for the bot (keep false: not, as play() does).
//   P6 (Nov 17): update sets st.tilt = tiltOf(st.scores) (config.tiltRule); create reads the streak (opp-rec record, else this session) and sets st.form from it (config.formCap). tiltOf(scores) -> own moves left in the window.
//   BotGame.revive(saved, { elo, side, char?, key? }) -> saved when it is a state of this version for that side (resume), else create(...) (an old save has none; a damaged one starts again, neutral).
//   Every route makes the state at game start, passes it to BotMove.moveFor (st: it reaches the brain as style.game), updates it after each of the bot's moves and closes it at the end: chess-play.js (roster, cast, My bots), chess-online.js (Bot players), bot-labs.js (Watch a match, through play below).
//   Reactions (Settings > Bots "Bot chat", Leif Nov 15; works with AI off, the lines are built in): chat() -> 'chatty' | 'less' | 'off' (ChessApp.store 'botchat', default 'less' = ChessReact's old Normal; no store = 'less').
//       react(st, { ply, sig, level?, score?, rnd? }) -> true = the bot says a line about this move now (then st.react.lastPly = ply). sig = how big the moment is (ChessReact.facts().sig, 1 small .. 9 a queen, a mate, a blunder).
//       The rule of ChessReact.worth (config.react): 'chatty' = its Chatty, 'less' = its Normal, 'off' = never; spaced by st.react.lastPly (plies, -1 = none yet; saved with the game). score = its own view: st.react.mood -1 / 0 / 1; a turn of mood skips the gap (config.react.turn).
//       line(L, kind, rnd?) -> one line of L[kind] (a string or a list), '' for none: the character's hi / win / lose / draw (a roster bot's are its type's own lines: chess-botsplay.js regSpecial). Used by chess-bots.js (the chat and the strip) and chess-online.js (No chat).
//   BotGame.play({ w, b, fen?, seed?, maxPlies?, pressure?, onPly?, clock? }) -> Promise<{ result, how, start, plies: [{ u, san, from, score, why, ln, t?, k? }], st: { w, b }, clock? }>
//       clock = { base, inc } seconds (Phase 4 part 3): a simulated clock, no real waiting. Each side's moveFor gets left / leftMs / oppLow as chess-play.js passes them, each move costs BotMove.waitFor (kind, the brain's loss, the side's cfg speed and
//       'time' trait; no engine time), ply t = seconds used, k = its clock after (increment added); a wait past the clock = flag before the move: how 'time' (a draw when the winner has a bare king). No clock = as before (no extra random draws).
//       w / b = { elo (what moveFor plays at), shown? (the rating people see: resign / draw rules, as chess-play.js shown()), char?, type?, base?, engine?, ms?, cfg? (its 'fight' trait, its Plays to the score aim), eng, moveFor? }.
//       eng = the engine shim moveFor asks where there is no EngineHub: { ask({ fen, elo, ms, style }) -> { move, score, why?, ln? } }; ln = the bot's own lines [[uci, cp]], saved per ply (moveFor's lines, else the shim's ln).
//       moveFor = the side's own mover with BotMove.moveFor's signature and answer (Watch a match: MyBots.pickFor, so a My bot plays as in its games). onPly(pos, ply) after each move (awaited; false = stop: '*', how 'stopped').
//       The real rules, in the order of chess-play.js check(): mate, stalemate, insufficient material, 50 moves, threefold (the start position counts). Repetition steering (style.rep with BotMove.repTake), resign before its move (resignNow),
//       a draw offer after its move (drawOffer) answered by the other bot (drawAccept, on its own last score). Settings switches (BotMove.on) act inside those functions. A game cut at maxPlies is '*' with how 'limit', never a draw.
//       how = 'mate' | 'stalemate' | 'material' | 'fifty' | 'threefold' | 'resign' | 'agreed' | 'limit' | 'stopped' | 'time' (clock only). No clock unless o.clock (moveFor gets none). Pressure off unless pressure: true (moveFor gets off: { press: true }: style.off.press; a side's own moveFor passes o.off on to BotMove.gameStyle). seed = Math.random seeded for the game (the mulberry of tools/bot-ladder-stats.js; it swaps the shared Math.random, so for tools, not a page that does other things meanwhile).
(() => {
  const root = typeof window !== 'undefined' ? window : globalThis;
  const config = { v: 1, maxPlies: 600, lastOffer: -99, form: 0, tilt: 0, streak: 0, mood: 0 };   // maxPlies: a safety cut only (300 moves; the 50-move rule ends real games first). lastOffer -99 = never offered (chess-play.js). form / tilt / streak / mood 0 = neutral until Parts 6 and reactions
  /* react: the numbers of ChessReact.worth (chess-react.js, its Normal and Chatty levels): p = the chance to speak by sig 2..9, gaps = [plies since its last line, under this sig it waits], narrate = Chatty (from gap plies and sig up it always speaks, else p x x).
     moodCp = ChessReact.standing's "slightly better" cut (its own score); turn = a turn of mood lets it speak before the gap is up (false = ChessReact.worth exactly). Source: chess-react.js; turn is new, not fitted (a guess: a real turn in the game is worth a word). */
  config.react = { p: [.22, .38, .5, .62, .7, .88, .95, 1], gaps: [[2, 8], [4, 6]], narrate: { gap: 1, sig: 3, x: 1.25 }, moodCp: 90, turn: true };
  /* P6 form and streaks (the brain reads st.tilt and st.form through BRAIN.form, rows at 1 until Phase 4). tilt = its own scored moves left in the window after its own score fell by >= drop between two of its moves (tiltOf):
     drop 300 = tools/ladder-stats.js TH.blu (a blunder; the human counter tl: uses the same drop), cap 1000 = TH.evalCap (scores clamped as the human evals are), moves = the window: 10 = tools/form-fit.js on tools/data/human-games.jsonl (rapid, Nov 17): the human error rate there stays more than 2 SE above its phase x standing rate at every own move 1..10 counted (x 1.25 at the 1st, 1.08 at the 10th)
     (shortcut: the excess had not ended at 10 and part of it may be the player's strength within the band, not tilt; count further than TH.tiltN and fit a decay in Phase 4).
     streak = its run against this player (+n wins, -n losses, a draw 0), changed in close(); kept in the bot's opp-rec record when it has one (record() keeps unknown fields), else for the session (generated Bot players; a bot before its first record). create({ session: true }) (st.session): this session only, the record never read or written (Bot players, also one named after a character).
     form = the streak clipped to +-formCap at game start, the same all game (formCap 3: a design number; the human file has no names, so no streak data). */
  config.tiltRule = { drop: 300, cap: 1000, moves: 10 }; config.formCap = 3;
  const tiltOf = sc => { const R = config.tiltRule, c = v => Math.max(-R.cap, Math.min(R.cap, v)); for (let i = sc.length - 1, n = 0; i > 0 && n < R.moves; i--, n++) if (c(sc[i - 1]) - c(sc[i]) >= R.drop) return R.moves - n; return 0; };   // sc = its own scores, oldest first
  /* voice: ChessVoice (chess-voice.js) speaks its line 0.9 s late, so with ann / blind / hands on the reply move waits minMs at least (chess-play.js reads minThink). 1200 = a little over the 900 ms speech delay.
     score: the end-of-game score counts a player move as right when the bot's own score (st.scores) rose by less than `loss` cp after it (200 = two pawns; scores clamped to tiltRule.cap). Not the engine's top line: the game does not count that. */
  config.voice = { minMs: 1200 }; config.score = { loss: 200 };
  const minThink = v => v && (v.ann || v.blind || v.hands) ? config.voice.minMs : 0;   // v = ChessVoice.cfg
  const gameScore = sc => { const R = config.tiltRule, c = x => Math.max(-R.cap, Math.min(R.cap, x)); let right = 0, total = 0; for (let i = 1; i < (sc || []).length; i++) { total++; if (c(sc[i]) - c(sc[i - 1]) < config.score.loss) right++; } return { right, total }; };   // sc = the bot's scores, oldest first: one pair per player move between two bot moves
  const runs = {}, recIO = (key, v) => { try { const S = root.ChessApp.store; let o = S.get('opp-rec', null); if (typeof o === 'string') o = JSON.parse(o); const r = o && o[key]; if (!r || typeof r !== 'object') return undefined; if (v !== undefined) { r.streak = v; S.set('opp-rec', o); } return r; } catch (e) { return undefined; } };   // the bot's opp-rec record (Opponents' store key); a write only into a record that exists, so hidden bot info never changes
  const runOf = (key, ses) => { if (key == null) return config.streak; const r = ses ? undefined : recIO(key); return r && typeof r.streak === 'number' ? r.streak : typeof runs[key] === 'number' ? runs[key] : r && r.result === 'win' ? -1 : r && r.result === 'loss' ? 1 : config.streak; };   // a record with no streak yet (its first game, an old record): its last result (the player's) is a run of one
  const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const create = o => {
    const O = root.Opponents, key = o.key !== undefined ? o.key : O && O.keyFor && o.char ? O.keyFor(o.char) : null, run = runOf(key, o.session), F = config.formCap;
    return { v: config.v, key: key == null ? null : key, elo: o.elo, side: o.side, ply: 0, scores: [], open: { line: [], outAt: null }, mem: !!(key != null && O && O.memOf && O.memOf(key)), plan: null, form: run ? Math.max(-F, Math.min(F, run)) : config.form, tilt: config.tilt, streak: run,
      draw: { lastOffer: config.lastOffer, offers: 0, declined: 0 }, react: { lastPly: -1, mood: config.mood }, end: null, ...(o.session && { session: true }) };
  };
  /* P3 plans: aim(st, pos, style) -> st; at the bot's first move in the middlegame (Chess.errPhase 'mid', the one phase rule) st.plan = Chess.planAim(pos, style) + { at: its ply, n: Chess.BRAIN.plan.moves } (no aim: { aim: null, at, n: 0 }), picked once a game; update counts n down after each own move.
     BotMove.moveFor calls it before the brain (MyBots.pickFor: the game lane's line); st.plan is plain data in the game's state (saved with the game, never in the opp-rec record). The brain reads it only while BRAIN.plan.on. */
  const aim = (st, pos, style) => { const C = root.Chess, PL = C && C.BRAIN && C.BRAIN.plan; if (!st || st.plan != null || !PL || !C.planAim || !pos || C.errPhase(pos) !== 'mid') return st; const a = C.planAim(pos, style); st.plan = Object.assign(a || { aim: null }, { at: st.ply, n: a ? PL.moves : 0 }); return st; };
  const update = (st, x) => { st.ply = x.ply + 1; if (typeof x.score === 'number') st.scores.push(x.score); st.tilt = tiltOf(st.scores); if (st.plan && st.plan.n > 0) st.plan.n--; if (st.open.outAt === null) { if (x.from === 'book') st.open.line.push(x.u); else st.open.outAt = x.ply; } return st; };   // shortcut: tilt counts scored moves (a move with no score does not count down) and the drop includes the other side's move between; pass the brain's own loss if a route ever gives it
  const close = (st, result, how, keep) => { const first = !st.end; st.end = { result, how };   // keep false = a bot-vs-bot game (play): the streak against the player stays as it was
    if (first && keep !== false && st.key != null && (result === '1-0' || result === '0-1' || result === '1/2-1/2')) { const s = +st.streak || 0, w = result === '1/2-1/2' ? 0 : (result === '1-0') === (st.side > 0) ? 1 : -1; st.streak = w > 0 ? Math.max(0, s) + 1 : w < 0 ? Math.min(0, s) - 1 : 0; runs[st.key] = st.streak; if (!st.session) recIO(st.key, st.streak); }
    return st; };
  const revive = (x, o) => x && typeof x === 'object' && x.v === config.v && x.side === o.side && Array.isArray(x.scores) && x.open && Array.isArray(x.open.line) && x.draw && typeof x.draw.lastOffer === 'number' && x.react ? x : create(o);
  const LEVELS = ['chatty', 'less', 'off'], chat = () => { try { const S = root.ChessApp && root.ChessApp.store, v = S && S.get('botchat', 'less'); return LEVELS.includes(v) ? v : 'less'; } catch (e) { return 'less'; } };
  const react = (st, o) => {
    const R = config.react, lv = LEVELS.includes(o.level) ? o.level : chat(), rs = st.react || (st.react = { lastPly: -1, mood: 0 }); let turned = false;
    if (typeof o.score === 'number') { const m = o.score >= R.moodCp ? 1 : o.score <= -R.moodCp ? -1 : 0; turned = m !== rs.mood; rs.mood = m; }
    const need = +o.sig || 0; if (lv === 'off' || !need) return false;
    const gap = rs.lastPly < 0 || (turned && R.turn) ? Infinity : o.ply - rs.lastPly, chatty = lv === 'chatty', N = R.narrate;
    const say = chatty && gap >= N.gap && need >= N.sig ? true : R.gaps.some(g => gap < g[0] && need < g[1]) ? false : (o.rnd || Math.random)() < Math.min(1, R.p[Math.min(9, Math.max(2, Math.round(need))) - 2] * (chatty ? N.x : 1));
    if (say) rs.lastPly = o.ply; return say;
  };
  const line = (L, kind, rnd) => { const v = L && L[kind]; return Array.isArray(v) ? (v.length ? v[Math.floor((rnd || Math.random)() * v.length)] : '') : typeof v === 'string' ? v : ''; };
  const VAL = [0, 1, 3, 3, 5, 9, 0], matOf = p => { let t = 0; for (let i = 0; i < 64; i++) t += VAL[Math.abs(p.b[i])]; return t; };   // both sides, as chess-play.js matOf
  const aimOf = c => c && c.eq && +c.eq.pts ? -(+c.eq.target || 0) : 0;   // Plays to the score: its target, as chess-play.js fightAim
  async function play(o) {
    const C = root.Chess, B = root.BotMove, pos = new C.Pos().setFen(o.fen || C.START), start = pos.fen(), max = o.maxPlies || config.maxPlies, seen = {}, plies = [], side = { 1: o.w, '-1': o.b };
    const st = { 1: create({ elo: o.w.elo, side: 1, char: o.w.char }), '-1': create({ elo: o.b.elo, side: -1, char: o.b.char }) }; for (const s of [1, -1]) st[s].form = st[s].streak = config.form;   // a bot-vs-bot game: no form from its games against the player
    seen[pos.key()] = 1; let result = '*', how = 'limit';
    const end = () => { const l = pos.legal(); if (!l.length) return pos.inCheck() ? [pos.side > 0 ? '0-1' : '1-0', 'mate'] : ['1/2-1/2', 'stalemate']; if (pos.insufficient()) return ['1/2-1/2', 'material']; if (pos.half >= 100) return ['1/2-1/2', 'fifty']; return seen[pos.key()] >= 3 ? ['1/2-1/2', 'threefold'] : null; };
    const repOf = (elo, fight) => { const u = []; for (const m of pos.legal()) { pos.make(m); const k = pos.key(); pos.unmake(); if (seen[k] >= 2) u.push(pos.uci(m)); } return u.length ? { u, take: B.repTake(elo, fight) } : undefined; };   // a move into a position seen twice (chess-play.js repOf)
    const CK = o.clock && o.clock.base > 0 ? { base: o.clock.base, inc: o.clock.inc || 0, 1: o.clock.base, '-1': o.clock.base } : null;   // a simulated clock (seconds; no real waiting): each move costs BotMove.waitFor
    const bare = s => { for (let i = 0; i < 64; i++) if (Math.sign(pos.b[i]) === s && Math.abs(pos.b[i]) !== 6) return false; return true; };   // side s has its king only
    const R0 = Math.random, off = o.pressure ? null : { press: true }; if (o.seed !== undefined) Math.random = mulberry(o.seed);   // pressure off: style.off.press in each move's style (BotMove.gameStyle), so the worker gets it too
    try {
      for (let e = end(); !e; e = end()) {
        if (plies.length >= max) break;
        const s = pos.side, me = side[s], my = st[s], elo = me.shown || me.elo, fight = B.fightOf(me.cfg), legal = pos.legal(); let got = null;
        const eng = { ask: async q => (got = await me.eng.ask(q)) };   // the shim's own answer, for its lines
        const ck = CK && { left: CK[s] / CK.base, leftMs: Math.round(CK[s] * 1000), oppLow: B.lowOf(CK[-s], CK.base) };   // the clock as chess-play.js passes it (share, ms, the other side short of time)
        const r = await (me.moveFor || B.moveFor)(eng, pos, Object.assign({ elo: me.elo, char: me.char, type: me.type, base: me.base, engine: me.engine, ms: me.ms, last: plies.length ? plies[plies.length - 1].u : undefined, rep: repOf(elo, fight), st: my, off }, ck));
        const m = legal.find(x => x === (r && r.move)); if (m === undefined) throw new Error('BotGame: no legal move from the ' + (s > 0 ? 'white' : 'black') + ' bot at ply ' + plies.length);
        const sc = typeof r.score === 'number' ? r.score + 0 : undefined;   // + 0: the engine's -0 becomes 0, so a JSON copy of the state is exact
        if (sc !== undefined && B.resignNow({ elo, score: sc, prev: my.scores, end: C.errPhase(pos) === 'end', edge: B.edgeOf(pos, s), helpless: B.helpless(pos), pos, fight, oppLow: ck && ck.oppLow })) { result = s > 0 ? '0-1' : '1-0'; how = 'resign'; break; }   // as chess-play.js done(): before the move, prev = its earlier scores
        let tk; if (CK) { const lp = plies[plies.length - 1], w = B.waitFor({ on: true, elo: me.elo, left: CK[s], inc: CK.inc, start: CK.base, ply: plies.length, kind: B.kindOf(pos, m, lp && lp.u, lp && /x/.test(lp.san)), speed: me.cfg && me.cfg.speed, spent: 0, oppLeft: CK[-s], time: +((me.cfg || {}).trait || {}).time || 0, loss: r.loss });
          if (w > CK[s]) { result = bare(-s) ? '1/2-1/2' : s > 0 ? '0-1' : '1-0'; how = 'time'; break; }   // its flag falls before the move (a winner with a bare king draws, as Lichess)
          CK[s] += CK.inc - w; tk = [Math.round(w * 1000) / 1000, Math.round(CK[s] * 1000) / 1000]; }
        const san = pos.san(m, legal), u = pos.uci(m); pos.make(m); const k = pos.key(); seen[k] = (seen[k] || 0) + 1;
        plies.push(Object.assign({ u, san, from: r.from, score: sc === undefined ? null : sc, why: r.why || got && got.why || null, ln: r.from === 'engine' && (r.lines || got && got.ln) || null }, tk && { t: tk[0], k: tk[1] })); update(my, { ply: plies.length - 1, u, from: r.from, score: sc });
        if (o.onPly && (await o.onPly(pos, plies[plies.length - 1])) === false) { how = 'stopped'; break; }
        if (end() || sc === undefined || !B.drawOffer({ elo, score: sc, move: pos.full, mat: matOf(pos), since: pos.full - my.draw.lastOffer, fight })) continue;
        my.draw.lastOffer = pos.full; my.draw.offers++;
        const op = side[-s], os = st[-s], osc = os.scores.length ? os.scores[os.scores.length - 1] : -sc;   // the other bot answers on its own last score (none yet: the offer's, turned round)
        if (B.drawAccept({ elo: op.shown || op.elo, score: osc, move: pos.full, aim: aimOf(op.cfg), fight: B.fightOf(op.cfg) })) { result = '1/2-1/2'; how = 'agreed'; break; }
        os.draw.declined++;
      }
      const e = how === 'limit' && end(); if (e) [result, how] = e;
    } finally { Math.random = R0; }
    return Object.assign({ result, how, start, plies, st: { w: close(st[1], result, how, false), b: close(st[-1], result, how, false) } }, CK && { clock: { w: CK[1], b: CK[-1] } });
  }
  root.BotGame = { config, create, update, close, revive, play, chat, react, line, tiltOf, aim, minThink, gameScore };
})();
