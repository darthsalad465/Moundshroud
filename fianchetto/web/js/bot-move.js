// BotMove: the ONE place a bot character's playing settings are resolved and its move is made. Pure (no DOM, tested in node by tools/bot-move-test.js).
// Every game against a character goes through it: the game screen (chess-play.js engineMove) and the simulated players (chess-online.js oppTurn: Story, Worlds, Café, School, Express, Career, tournaments).
//   BotMove.charFor(name, rating) -> the ChessBots.R character with that name and rating, else null (a generated player has none)
//   BotMove.resolve(elo, { char?, type?, trick? }) -> { ch, ov, lvl, ty, trick }   override first (ChessBots.over(char.e): a saved bot stands in for the character: its level and type), else the character's own type.
//       lvl = the rating the engine plays at; ty = the opponent type (null from the no-handicap rating up); trick = the scripted trap (none under an override).
//       A roster bot's char carries its cfg (BotRoster.spec): ty = its type with the cfg's traits as knobs.trait in place of the knobs they copy (BotMove.config.roster / copy).
//   BotMove.styleFor(r, { base, last, left }, gp) -> the style the engine gets (Chess.typeStyle of the type, else the base style name)
//   BotMove.charType(char) -> the type id of a CHARACTER (a roster bot in the Mythic or Dragons category, Leif Nov 19; found by name and rating as Opponents.keyFor), else null. moveFor puts it in the style as style.char (no override): its plan (BRAIN.plan.chars / types).
//   BotMove.moveFor(eng, gp, { elo, char?, type?, trick?, base?, last?, left?, ms, pre?, memKey?, rnd?, st?, rep?, oppLow?, off? }) -> Promise<{ move, score?, from: 'book' | 'pre' | 'engine', why?, lines?, engine? }>
//       st = the game's per-bot state (BotGame.create), into the style as style.game (gameStyle). Back: the brain's extras: why (its label), lines = the engine's top lines [[uci, cp]] where the engine gives them (Stockfish, a node shim's ln), score.
//       openStep / openStyle = its opening step and the style extras it gives, shared with MyBots.pickFor.
//       Chess.openMove first (trick, traps, its memory of this player's openings, the book; per game on gp; the table web/data/openings.json is loaded here once), then pre(r) (optional: a learning bot's choice, { move } or null), else play() on the bot's engine (engineFor; eng.ask only where there is no EngineHub, as in node tests).
//   BotMove.engineFor(o, r) -> engine id ('auto' | 'builtin' | 'sf-wasm' | a server engine). BotMove.play(pos, { elo, ms, style, engine }) -> { move, score, engine }: any engine's lines through Chess.brain.
(() => {
  const root = typeof window !== 'undefined' ? window : globalThis;
  const charFor = (name, rating) => { const R = root.ChessBots && root.ChessBots.R; return Array.isArray(R) ? R.find(b => b.n === name && b.e === rating) || null : null; };
  /* config: roster = a roster bot (BotRoster.spec: char.cfg) plays its traits (style.trait, as a My bot does) in place of the type knobs they copy (Decision 2, Leif Nov 15; false = the type's own knobs, as before Nov 16).
     copy = those knobs: phase (MyBots.newCfg made the traits from it) and bl (the old overall mistake ratio: the listed rating is the overall strength and the base is solved under the traits; MyBots.cfgType drops it too).
     mineOpen = a My bot with no lines of its own for that side opens like every bot (openStep: trick, traps, memory, the book of its rating group; MyBots.pickFor); false = Chess.typeMove only, as before Nov 16.
     hist = play() sends the game's history facts (Chess.histOf) in the style, so the brain in the worker (FEN only) sees what the page sees (plan F2 / Category E, Nov 17); false = lastOf's last move and pressure only, as before. */
  const config = { roster: true, copy: ['phase', 'bl', 'sit', 'skill'], mineOpen: true, hist: true };   // sit / skill (Nov 20): the type knobs MyBots.newCfg also turns into traits (viper quiet, timetrouble time), so a roster bot counts them once
  const rosterType = (t, cfg) => { const kn = {}, tr = {}; for (const k in t.knobs || {}) if (!config.copy.includes(k)) kn[k] = t.knobs[k]; for (const k in cfg.trait || {}) if (+cfg.trait[k]) tr[k] = +cfg.trait[k]; if (Object.keys(tr).length) kn.trait = tr; return Object.assign({}, t, { knobs: kn }); };   // the type's slip leans, style, book, trick and shape stay
  const kingTo = (t, elo) => t && t.knobs && t.knobs.kingTo && elo >= t.knobs.kingTo && t.knobs.slip && t.knobs.slip.king ? Object.assign({}, t, { knobs: Object.assign({}, t.knobs, { slip: Object.assign({}, t.knobs.slip, { king: 0 }) }) }) : t;   // knobs.kingTo (the attacker, Nov 20): no castling-less king lean from that rating (people of 1200+ castle as usual)
  function resolve(elo, o) {
    o = o || {}; const ch = o.char || {}, B = root.ChessBots, O = root.Opponents, type = o.type || ch.type;
    const ov = o.char && !ch.special && B && B.over ? B.over(B.key ? B.key(ch) : ch.e) : null;   // overrides are saved by the frozen key
    const t = !ov && type && O && elo < root.Chess.PERSONA.noHandicap ? O.get(type) : null;
    const ty = ov ? kingTo(ov.ty, ov.level) : kingTo(t && ch.cfg && config.roster ? rosterType(t, ch.cfg) : t, elo);   // an override from the attacker type keeps knobs.kingTo too (MyBots.cfgType)
    return { ch, ov, lvl: ov ? ov.level : elo, ty, trick: ov ? undefined : o.trick !== undefined ? o.trick : ch.trick };
  }
  const charType = ch => { const R = root.BotRoster, b = ch && ch.n && R && R.bots ? R.bots.find(x => x.name === ch.n && x.elo === ch.e) : null; return b && (b.cat === 'mythic' || b.cat === 'dragons') ? b.style : null; };   // the same rule as BotVoices.isCharacter (by id)
  const styleFor = (r, o, gp) => r.ty ? root.Chess.typeStyle(r.ty, o.base, { last: o.last, left: o.left, shape: root.Opponents && root.Opponents.shapeOf && root.Opponents.shapeOf(r.ty) }, gp) : o.base;
  let bookLoad = null;   // the opening table, fetched once (a page with no file or no fetch plays with the bots' own lines only: Chess.openMove's fallback)
  const loadBook = () => bookLoad || (bookLoad = (async () => { try { const C = root.Chess; if (!C || !C.openBook || C.openBook() || typeof fetch !== 'function' || typeof location === 'undefined') return; const r = await Promise.race([fetch('/web/data/openings.json'), new Promise(res => setTimeout(res, 4000))]); if (r && r.ok) C.openBook(await r.json()); } catch (e) { } })());
  async function moveFor(eng, gp, o) {
    if (!on('clock')) o = Object.assign({}, o, { left: undefined, leftMs: undefined, oppLow: false });   // Settings "Human-like clock" off: the brain sees no clock (no scramble gate, no 'time' trait, no clock tactics)
    const r = resolve(o.elo, o), om = await openStep(gp, { elo: r.lvl, ty: r.ty, trick: r.trick, memKey: o.memKey, char: o.char, rnd: o.rnd }); if (om && om.move != null) return { move: om.move, from: 'book', why: om.why };   // the opening like people (Chess.openMove): trick, traps, memory, book; then the brain
    if (o.pre) { let x = null; try { x = await o.pre(r); } catch (e) { x = null; } if (x && x.move) return Object.assign({ from: 'pre' }, x); }
    let style = openStyle(styleFor(r, o, gp), om);
    if (o.leftMs !== undefined) style = Object.assign({}, typeof style === 'string' ? { base: style } : style, { leftMs: o.leftMs });   // the bot's clock in ms (style.left is the share, leftMs the real time): the scramble gate (BRAIN.clock.scr.m)
    const ct = !r.ov && charType(o.char); if (ct) style = Object.assign({}, typeof style === 'string' ? { base: style } : style, { char: ct });   // a character: its type's plan (the brain reads style.char; plain data, so the worker sees it from the FEN route too)
    if (o.st && root.BotGame && root.BotGame.aim) root.BotGame.aim(o.st, gp, style);   // P3: the game's one aim, picked at its first middlegame move (into st.plan, which the brain reads as style.game.plan)
    style = gameStyle(style, o);   // oppLow, rep, the game's state, the switches that are off
    const x = root.EngineHub ? await play(gp, { elo: r.lvl, ms: o.ms, style, engine: engineFor(o, r) }) : await eng.ask({ fen: gp.fen(), elo: r.lvl, ms: o.ms, style });   // no EngineHub (node tests): the caller's engine
    return { move: x && x.move, score: x && x.score, from: 'engine', engine: x && x.engine, why: x && x.why, lines: x && (x.lines || x.ln), loss: x && x.loss };   // loss: the brain's (cp under its line 1), for waitFor (BRAIN.clock.fit.loss)
  }
  /* openStep(gp, { elo, ty, trick, memKey?, char?, rnd? }) -> Chess.openMove's answer, with this bot's memory of the player's openings (Opponents.memOf: memKey = the record key where there is no cast character, a generated Bot player's netId or a My bot's 'mine:<id>'; else its character's key); the table loaded once first. moveFor; MyBots.pickFor */
  const openStep = async (gp, o) => { await loadBook(); const C = root.Chess, O = root.Opponents, mem = on('memory') && O && O.memOf && O.keyFor ? O.memOf(o.memKey != null ? o.memKey : O.keyFor(o.char)) : null;
    return C.openMove ? C.openMove(gp, { elo: o.elo, ty: o.ty, trick: o.trick, g: C.openGame(gp), mem, rnd: o.rnd }) : null; };
  /* openStyle(style, om) -> the style with openMove's extras: avoid (traps it does not fall for, a book it has left), no book pull once out; nothing to add = the style as it was */
  const openStyle = (style, om) => { if (!om || !om.style) return style; const x = typeof style === 'string' ? { base: style } : style || {}, add = {}; if (om.style.avoid) add.avoid = om.style.avoid; if ('pref' in om.style && x.pref !== undefined) add.pref = undefined; return Object.keys(add).length ? Object.assign({}, x, add) : style; };
  /* gameStyle(style, { oppLow?, rep?, st?, off? }) -> the style with what the game knows and the FEN does not (moveFor; MyBots.pickFor for My bots and Watch a match); nothing to add = the style as it was.
     oppLow: the player is short of time (lowOf): the brain keeps pieces on (BRAIN.clock.opp). rep: moves that repeat into a draw (BRAIN.draw.rep). game = st, the per-game state (BotGame; plain data the worker copies; neutral = no move changes).
     off = the Settings switches that are off (style.off, F3: the keys of on() below, true = off), plus the game's own o.off (BotGame.play: { press: true } when pressure is off). The old field deletion in moveFor stays as well, so it holds before and after the brain reads style.off. */
  const OFFS = ['clock', 'press', 'resign', 'draw', 'memory'];
  const gameStyle = (style, o) => { o = o || {}; const add = {}, off = OFFS.filter(k => !on(k) || (o.off && o.off[k])); if (off.length) add.off = Object.assign({}, style && typeof style === 'object' ? style.off : null, Object.fromEntries(off.map(k => [k, true]))); if (o.oppLow) add.oppLow = true; if (o.rep) add.rep = o.rep; if (o.st) add.game = o.st;
    return Object.keys(add).length ? Object.assign({}, typeof style === 'string' ? { base: style } : style, add) : style; };
  /* the engine a bot plays on: the game's own choice, else the saved override's, else the character's (eng), else 'auto' */
  const engineFor = (o, r) => (o && o.engine) || (r && r.ov && r.ov.cfg && r.ov.cfg.engine) || (r && r.ch && r.ch.eng) || 'auto';
  /* play(pos, { elo, ms, style, engine }) -> { move, score, engine }: the chosen engine's top lines (EngineHub, Chess.BRAIN.eng.sf.K of them, 1 - BRAIN.cap.slip of the rating's time cap) through Chess.brain, so every setting plays the same on every engine.
     The built-in engine = Chess.thinkOff (the same brain on its own lines, all scores reused). From the no-handicap rating up: the engine's best move at full time; 1900+ may play the server's studied book.
     'auto' with the Stockfish switch off or low power = built-in. Any failure = the built-in engine. The style gets the history facts first (histStyle). */
  /* histStyle(pos, style) -> the style with Chess.histOf(pos) (press, forced, last, lastThreat) under its own keys: the brain runs in a worker that rebuilds the position from its FEN (config.hist); no move stack = the style as it was */
  const histStyle = (pos, style) => { const C = root.Chess; return !config.hist || !C.histOf || !pos.stack || !pos.stack.length ? style : Object.assign({}, C.histOf(pos), typeof style === 'string' ? { base: style } : style); };
  async function play(pos, o) {
    o = Object.assign({}, o, { style: histStyle(pos, o.style) });
    const C = root.Chess, H = root.EngineHub, SF = root.ChessSF, full = o.elo >= C.PERSONA.noHandicap, own = () => C.thinkOff ? C.thinkOff(pos, o.elo, o.ms, o.style) : C.think(pos, o.elo, o.ms, o.style);
    let id = o.engine || 'auto'; if (id === 'auto' && SF && (!SF.use() || SF.lowPower())) id = 'builtin';
    try {
      if (!H) return await own(); await H.ready(); id = H.resolve(id); if (id === 'builtin') return await own();
      if (o.elo >= 1900 && SF && SF.bookMove) { const b = await SF.bookMove(pos.fen(), o.elo); if (b) return b; }
      const t0 = Date.now(), cap = C.capMs(o.elo), ask = (ms, depth) => H.search(pos.fen(), { engine: id, multipv: full ? 1 : C.BRAIN.eng.sf.K, ms, depth, nopv: 1, bot: 1 }).promise, of = L => L.lines.map(l => ({ m: pos.fromUci(l.uci), cp: l.cp })).filter(l => l.m != null && l.m !== false);
      const pq = !full && C.BRAIN.human && C.BRAIN.human.src === 'net' && H.humanPolicy ? Promise.resolve().then(() => H.humanPolicy(pos.fen(), { elo: o.elo, hist: (pos.stack || []).filter(t => t.m !== undefined).map(t => pos.uci(t.m)) })).catch(() => null) : null;   // P4 net slot (docs/bots/archive/P4-DESIGN.md): a move-probability list { p: { uci: prob }, full }, asked alongside the search; no hook by default
      const L = await ask(full ? o.ms : Math.min(o.ms || 1000, Math.round(cap * (1 - C.BRAIN.cap.slip))));   // cap.slip of the cap stays for the brain's error search
      let ls = of(L); if (!ls.length) throw new Error('no lines');
      const g = C.BRAIN.trait.eq.deep, xd = !full && o.elo >= g.sfFrom && L.depth && C.eqDeep ? C.eqDeep(pos, o.style, ls[0].cp) : 0;   // "Plays to the score" behind its aim from sfFrom up: the same lines this many plies deeper, in part of the slip share (take)
      if (xd) try { const L2 = await ask(Math.round(cap * C.BRAIN.cap.slip * g.take), L.depth + xd), l2 = of(L2); if (l2.length && L2.depth > L.depth) ls = l2; } catch (e) { }
      const pol = pq && await (typeof setTimeout === 'function' ? Promise.race([pq, new Promise(r => setTimeout(() => r(null), Math.max(0, t0 + Math.min(o.ms || 1000, Math.round(cap * (1 - C.BRAIN.cap.slip))) - Date.now())))]) : pq);   // the search's own ms is the deadline: late or missing = the kinds
      const bo = { elo: o.elo, style: pol ? Object.assign({}, typeof o.style === 'string' ? { base: o.style } : o.style, { policy: pol }) : o.style, eng: 'sf', scores: ls.map(l => [l.m, l.cp]), until: xd ? t0 + cap : undefined }, x = full ? { move: ls[0].m, score: ls[0].cp } : C.brainOff ? await C.brainOff(pos, ls, bo) : C.brain(pos, ls, bo);
      if (!x || x.move == null) throw new Error('no move'); return Object.assign({ engine: L.engine, lines: ls.map(l => [pos.uci(l.m), l.cp]) }, x);
    } catch (e) { return own(); }
  }
  /* Human-like time use (Chess.BRAIN.clock holds every number). useHuman(game, cfg, hasClock): the game's choice ('on' | 'off'), else the bot's cfg.humanTime, else auto = on with a clock. 'auto' in the game = follow the bot.
     kindOf(gp, m, lastU, lastCap) -> 'forced' | 'recap' | 'check' (a reply to a check) | 'crit' (pressure at least critP) | 'norm' (gp = the position before m, with its history for the pressure).
     waitFor({ on, watch, elo, left, inc, start, ply, kind, speed (a K.speed name or a factor: Bot players pass their own), spent, oppLeft, time, loss (cp the chosen move gives up under the best line: the brain's result loss; none = x 1), off (off.clockfit: the formula before BRAIN.clock.fit), rnd }) -> seconds still to wait: the target (a share of the clock left x the kind's factor, less in the opening, by the clock bin (scr.t), faster when the player is short of time (opp.fast), never over cap x the clock left)
     less the time already spent thinking; or, in a scramble, sometimes more than the clock left (it flags: flagNow). left / inc / start / oppLeft in seconds; left undefined = no clock (a short capped pause). watch (bot against bot viewing) = 0. time = its 'time' trait points (BRAIN.clock.safe / burn: 0 or more keeps a reserve; -300 spends twice the time in moves 1-30, no reserve).
     lowOf(oppLeft, start) -> the player is short of time (under opp.low of the start clock). flagNow({ elo, left, start, inc, time, rnd }) -> true = it loses on time on this move (only under flag.under seconds; chance flag.h by time class and rating). */
  /* on(k): the Settings switches (looks.js, Bots tab), ChessApp.store 'botresign' | 'botdraw' | 'botclock' | 'botmemory', all on by default; no store (node, worker) = on. Off disables that behaviour on every bot path here (memory: Opponents.memOf / memLine / record) */
  const on = k => { try { const S = root.ChessApp && root.ChessApp.store; return !S || S.get('bot' + k, true) !== false; } catch (e) { return true; } };
  const useHuman = (game, cfg, hasClock) => { const v = ['on', 'off'].includes(game) ? game : cfg && ['on', 'off'].includes(cfg.humanTime) ? cfg.humanTime : 'auto'; return v === 'auto' ? !!hasClock : v === 'on'; };
  const kindOf = (gp, m, lastU, lastCap) => { const C = root.Chess; if (gp.legal().length <= 1) return 'forced'; if (lastCap && lastU && gp.b[(m >> 6) & 63] && gp.uci(m).slice(2, 4) === lastU.slice(2, 4)) return 'recap'; if (gp.inCheck()) return 'check'; return C.pressure && C.pressure(gp) >= C.BRAIN.clock.critP ? 'crit' : 'norm'; };   // the same order as tools/ladder-stats.js tk:
  const clsOf = (start, inc) => { const e = (start || 0) + 40 * (inc || 0); return e < 180 ? 'bullet' : e < 480 ? 'blitz' : e < 1500 ? 'rapid' : 'classical'; };
  const lowOf = (oppLeft, start) => on('clock') && typeof oppLeft === 'number' && start > 0 && oppLeft < root.Chess.BRAIN.clock.opp.low * start;
  const flagNow = o => { const C = root.Chess, F = C.BRAIN.clock.flag; if (!on('clock') || typeof o.left !== 'number' || !(o.start > 0) || o.left >= F.under || o.elo >= C.PERSONA.noHandicap) return false; return (o.rnd || Math.random)() < Math.min(1, C.lerp(F.h[clsOf(o.start, o.inc)], o.elo) * fMul(Math.max(0, +o.time || 0), C.BRAIN.clock.timePer)); };   // h = the human rate once in a scramble; a 'time' strength flags less, a weakness as h (it reaches the scramble more often: waitFor)
  const waitFor = o => {
    const C = root.Chess, K = C.BRAIN.clock; if (o.watch || !o.on || !on('clock')) return 0;
    const F = K.fit && K.fit.on && !(o.off && o.off.clockfit) && !(+o.time < 0) ? K.fit : null, lx = F && typeof o.loss === 'number' ? C.lerp(F.loss.x.map(r => [r[0], r[1 + F.loss.cp.filter(c => o.loss >= c).length]]), o.elo) : 1;   // BRAIN.clock.fit: rows by rating, x by the move's loss. shortcut: a 'time' weakness (time < 0) keeps the formula before (its burn, flags and MyBots price were fitted on it), refit burn.spend / low on the fit rows to give it them
    let t = (typeof o.speed === 'number' ? o.speed : K.speed[o.speed] || 1) * (K.kind[o.kind] ? C.lerp(K.kind[o.kind], o.elo) : 1) * (F ? (o.ply < F.openPly ? C.lerp(F.open, o.elo) : 1) * lx : o.ply < K.openPly ? K.open : 1) * (1 + K.jitter * (2 * (o.rnd || Math.random)() - 1));
    if (o.left === undefined) t = Math.min(K.noClock.max, t * K.noClock.base);
    else { const f = Math.max(0, Math.min(1, (o.elo - K.lo) / (K.hi - K.lo))), b = C.secBin(o.left); t *= o.left * (F ? C.lerp(F.share, o.elo) : K.shareLo + (K.shareHi - K.shareLo) * f) + (o.inc || 0) * K.incShare; t *= C.lerp(K.scr.t.map(r => [r[0], r[b + 1]]), o.elo);
      const tp = +o.time || 0; if (tp > 0) t *= Math.pow(2, -tp / K.timePer); else if (tp < 0 && o.ply < 2 * K.burn.moves) t *= Math.pow(K.burn.spend, -tp / K.timePer);   // the 'time' trait: a weakness spends more in moves 1..burn.moves (and plays better there: Chess TRAIT_IN.time), a strength less all game
      if (lowOf(o.oppLeft, o.start) && o.left > o.oppLeft) t *= C.lerp(K.opp.fast, o.elo);   // the player is short of time: play faster, keep the pressure on
      if (flagNow(o)) return o.left + K.flag.over;   // a scramble: it lets the clock run out (the game's clock does the rest)
      if (tp >= 0 || K.burn.mtg > 0) { const R = tp >= 0 ? Math.max(K.safe.sec, K.safe.share * (o.start || 0)) : 0; t = Math.min(t, Math.max((o.left - R) / (tp >= 0 ? K.safe.mtg : K.burn.mtg * K.burn.mtgAt / (o.start || K.burn.mtgAt)), o.left * K.safe.low) + (o.inc || 0) * K.incShare); }   // plain or strong: keeps a reserve, speeds up before the clock gets dangerous (BRAIN.clock.safe); a 'time' weakness keeps no reserve, only a looser budget (left / mtg, mtg = burn.mtg at a mtgAt-second clock, fewer on a longer one: it flags at about the human rate of each time control)
      t = Math.min(t, o.left * K.cap); }
    return Math.max(0, t - (o.spent || 0));
  };
  /* Resign and draws (Chess.BRAIN.resign / BRAIN.draw hold every number and say the rules). Scores are the bot's own view (its search score), mates as Chess.MATE - plies.
     mateIn(score) -> moves to mate (> 0 the bot mates, < 0 it is mated, 0 none). edgeOf(pos, side) -> material of side minus the other (P1 N3 B3 R5 Q9). fightOf(cfg) -> its 'fight' trait points (0 = normal).
     resignNow({ elo, score, prev (its earlier scores, oldest first), end (errPhase 'end'), edge (its own material edge), helpless (helpless(pos)), pos, side, fight, rnd }) -> true = resign now.
     drawOffer({ elo, score, move, mat, since (moves since its last offer), fight, rnd }) -> true = offer a draw. drawAccept({ elo, score, move, aim, fight, talk? }) -> true = accept the player's offer. repTake(elo, fight) -> chance it steers into a repetition when worse. */
  const VAL = [0, 1, 3, 3, 5, 9, 0], fMul = (f, per) => Math.pow(2, -(+f || 0) / per);
  const mateIn = s => { const M = root.Chess.MATE, a = Math.abs(s); return a > M - 1000 ? Math.sign(s) * Math.ceil((M - a) / 2) : 0; };
  const edgeOf = (pos, side) => { let s = 0; for (let i = 0; i < 64; i++) { const p = pos.b[i]; if (p) s += (p * side > 0 ? 1 : -1) * VAL[Math.abs(p)]; } return s; };
  /* helpless(pos): the side to move has at most mate.pieces pieces besides king and pawns, and every pawn is stuck (no legal move) or, with mate.loose, falls (attacked and not defended) */
  const helpless = pos => { const H = root.Chess.BRAIN.resign.mate, s = pos.side, lg = pos.legal(); let k = 0; for (let i = 0; i < 64; i++) { const p = pos.b[i] * s; if (p > 1 && p < 6) k++; else if (p === 1 && lg.some(m => (m & 63) === i) && !(H.loose && pos.attacked(i, -s) && !pos.attacked(i, s))) return false; } return k <= H.pieces; };
  const fightOf = cfg => (cfg && cfg.trait && +cfg.trait.fight) || 0;
  /* mateNear(pos, side, n, budget) -> true = the other side forces mate on `side` in n moves or fewer (either side to move), false = it does not, null = over budget (nodes): a small full-width mate solver, so a shallow bot cannot miss the player's short mate */
  const mateNear = (pos0, side, n, budget) => {
    const p = new root.Chess.Pos().setFen(pos0.fen()); let k = 0; const over = () => { if (++k > budget) throw mateNear; };
    const mates = (n) => { for (const m of p.legal()) { over(); p.make(m); const ok = p.inCheck() && !p.legal().length || n > 1 && none(n - 1); p.unmake(); if (ok) return true; } return false; };   // attacker to move
    const none = (n) => { const lg = p.legal(); if (!lg.length) return p.inCheck(); for (const m of lg) { over(); p.make(m); const r = mates(n); p.unmake(); if (!r) return false; } return true; };   // defender to move: every reply loses
    try { return p.side === side ? none(n) : mates(n); } catch (e) { if (e === mateNear) return null; throw e; }
  };
  /* canResign(o) -> the hard limits alone (no chance): resignNow and a typed "you should resign" (chess-neg.js) both need it. o.pos (+ o.side = the bot's side, default the side to move): also proves with mateNear that the player has no mate in mateShort or fewer */
  const limits = o => {
    const R = root.Chess.BRAIN.resign; if (!on('resign') || !o.end || typeof o.score !== 'number') return false;   // hard: never outside an ending, however lost
    const sc = (o.prev || []).concat(o.score), n = mateIn(o.score);
    if (n < 0) return -n > R.mateShort && !!o.helpless;   // a mate against it: never a short one; a long one only when it has nothing left that can do anything (helpless)
    const t = sc.slice(-R.hold); return !(o.edge > -R.edge || t.length < R.hold || t.some(v => v > -R.cp));
  };
  const deepOk = o => { const R = root.Chess.BRAIN.resign; return !o.pos || mateNear(o.pos, o.side || o.pos.side, R.mateShort, R.deepNodes) === false; };   // unknown (over budget) = plays on
  /* tipLost(o) -> behind by more than its tipping point + pad in its last BRAIN.tip.hold scores (BRAIN.tip says the rule), in any phase; never a short mate against it, never while the player is short of time (o.oppLow), never when the player cannot mate or it has mate in 1 itself (o.pos) */
  const tipLost = o => {
    const C = root.Chess, TP = C.BRAIN.tip; if (!TP || !TP.on || !TP.resign || !on('resign') || typeof o.score !== 'number' || !C.tipOf || o.oppLow) return false;   // oppLow (the player short of time): plays on for the flag
    const n = mateIn(o.score); if (n < 0 && -n <= C.BRAIN.resign.mateShort) return false;   // a short mate: the player plays it out
    const tip = C.tipOf(o.elo), sc = (o.prev || []).concat(o.score).slice(-TP.hold); if (sc.length < TP.hold || sc.some(v => v >= -(tip + TP.pad[0] / 2))) return false;   // first without a roll (the pad is never under pad[0] / 2), so a game that is not that lost draws no random number
    const pad = Math.max(TP.pad[0] / 2, (TP.pad[0] + (o.rnd || Math.random)() * (TP.pad[1] - TP.pad[0])) * Math.pow(2, (+o.fight || 0) / TP.fightPer)); if (sc.some(v => v >= -(tip + pad))) return false;   // a fighter pads more; never at the tip itself
    if (!o.pos) return true; const p = o.pos, side = o.side || p.side; if (!C.canMate(p, -side)) return false;   // the player cannot win: plays on
    return p.side !== side || !p.legal().some(m => { p.make(m); const x = p.inCheck() && !p.legal().length; p.unmake(); return x; });   // its own mate in 1: plays on
  };
  const canResign = o => (tipLost(o) || limits(o)) && deepOk(o);
  /* stubborn(o) -> this game plays on past tip + pad (BRAIN.tip.stub), rolled once a game. shortcut: the game is known by its scores array (BotGame st.scores, chess-play bsc); a caller that passes a new array each move rolls each move (resigns more), give it a game key if one shows up */
  const stubs = new WeakMap(), stubborn = o => { const C = root.Chess, S = C.BRAIN.tip.stub; if (!S) return false; const k = Array.isArray(o.prev) ? o.prev : null; if (k && stubs.has(k)) return stubs.get(k); const v = (o.rnd || Math.random)() < Math.min(1, C.lerp(S, o.elo) / fMul(o.fight, C.BRAIN.tip.fightPer)); if (k) stubs.set(k, v); return v; };
  const resignNow = o => { const C = root.Chess, R = C.BRAIN.resign, tl = tipLost(o), st = tl ? stubborn(o) : stubs.get(o.prev) === true; if (tl && !st && deepOk(o)) return true; return !tl && !st && limits(o) && (o.rnd || Math.random)() < C.lerp(R.p, o.elo) * fMul(o.fight, R.fightPer) * (o.oppLow ? Math.min(1, C.lerp(R.oppLow, o.elo)) : 1) && deepOk(o); };   // the roll before the solver: it runs only on the rare move that would resign. oppLow (lowOf: the player short of time): x R.oppLow, never over 1 (it plays on for the flag; the hard limits stay)
  const drawOffer = o => { const D = root.Chess.BRAIN.draw, F = D.offer; if (!on('draw') || o.move < F.move || Math.abs(o.score) > F.cp || o.mat > F.mat || o.since < F.gap) return false; return (o.rnd || Math.random)() < root.Chess.lerp(F.p, o.elo) * fMul(o.fight, D.fightPer); };
  const drawAccept = o => { const A = root.Chess.BRAIN.draw.accept; return on('draw') && o.move >= A.move && o.score - (o.aim || 0) - (+o.talk || 0) <= root.Chess.lerp(A.cp, o.elo) - (+o.fight || 0) * A.fightCp; };   // the ONE answer to the player's offer, Draw button and typed (ChessNeg.drawAsk / drawAnswer, Decision 11); talk = cp the player's words and the bot's trust are worth (ChessNeg.talkCp; 0 = none, as before)
  const repTake = (elo, fight) => { const D = root.Chess.BRAIN.draw; return !on('draw') ? 0 : Math.min(1, root.Chess.lerp(D.rep.take, elo) * fMul(fight, D.fightPer)); };
  root.BotMove = { config, on, charFor, charType, resolve, kingTo, styleFor, moveFor, openStep, openStyle, gameStyle, engineFor, play, histStyle, useHuman, kindOf, waitFor, lowOf, flagNow, clsOf, mateIn, edgeOf, helpless, fightOf, mateNear, tipLost, canResign, resignNow, drawOffer, drawAccept, repTake };
})();
