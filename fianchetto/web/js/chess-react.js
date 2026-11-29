// Game-aware reactions for chess opponents: reads the real position after every move (what was captured, forks, hanging pieces, trades,
// castling, promotion, blunders and great moves from the engine's score, who is winning) and turns it into facts the opponent can react to.
// ChessBots uses the facts to prompt the AI model; the templates here are the offline fallback. Pure logic, no UI.
(() => {
  const C = window.Chess; if (!C) return;
  const V = [0, 1, 3, 3, 5, 9, 0], NAME = ['', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'], FILES = 'abcdefgh';
  const sq = s => FILES[s & 7] + (8 - (s >> 3)), pick = a => a[Math.floor(Math.random() * a.length)];
  const KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]], KG = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const fresh = () => ({ scores: [], last: null, plies: 0, me: { caps: 0, val: 0, checks: 0 }, bot: { caps: 0, val: 0, checks: 0 }, uBlunders: 0, uGreat: 0, uHangs: 0, spoke: -9, said: [], opening: '', lastKind: '', streak: 0, kindAt: {}, planSaid: false });   // said = every line said this game (never twice); kindAt = the ply each kind of remark was last made
  let S = fresh();

  /* squares a piece attacks (blocked by pieces), and the pieces of a colour that attack a square */
  function attSq(p, s) {
    const b = p.b, v = b[s], t = Math.abs(v), r = s >> 3, c = s & 7, out = []; if (!v) return out;
    const add = (rr, cc) => { if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) out.push(rr * 8 + cc); };
    if (t === 1) { const d = v > 0 ? -1 : 1; add(r + d, c - 1); add(r + d, c + 1); } else if (t === 2) KN.forEach(([a, z]) => add(r + a, c + z)); else if (t === 6) KG.forEach(([a, z]) => add(r + a, c + z));
    else { const dirs = []; if (t !== 3) dirs.push([1, 0], [-1, 0], [0, 1], [0, -1]); if (t !== 4) dirs.push([1, 1], [1, -1], [-1, 1], [-1, -1]); for (const [a, z] of dirs) { for (let k = 1; k < 8; k++) { const rr = r + a * k, cc = c + z * k; if (rr < 0 || rr > 7 || cc < 0 || cc > 7) break; out.push(rr * 8 + cc); if (b[rr * 8 + cc]) break; } } }
    return out;
  }
  function attackers(p, s, by) { const list = []; for (let i = 0; i < 64; i++) { const v = p.b[i]; if (v && (v > 0) === (by > 0) && attSq(p, i).includes(s)) list.push(Math.abs(v)); } return list.sort((a, b) => V[a] - V[b]); }
  const material = p => { let w = 0, b = 0, nw = 0, nb = 0, q = [0, 0]; for (let i = 0; i < 64; i++) { const v = p.b[i], t = Math.abs(v); if (!v || t === 6) continue; if (v > 0) { w += V[t]; if (t > 1) nw += V[t]; if (t === 5) q[0]++; } else { b += V[t]; if (t > 1) nb += V[t]; if (t === 5) q[1]++; } } return { w, b, nw, nb, q }; };
  const nm = (t) => NAME[t];
  const sideName = s => s > 0 ? 'White' : 'Black';

  /* facts about one move. d = { before (fen), u (uci), mine (the human played it), score (engine score for the bot after this move, optional) } */
  function facts(d) {
    let p; try { p = new C.Pos().setFen(d.before); } catch (e) { return null; } const m = p.fromUci(d.u); if (!m) return null;
    const f = m & 63, t = (m >> 6) & 63, side = p.side, mv = p.b[f], pt = Math.abs(mv), promo = (m >> 12) & 7, ep = pt === 1 && !p.b[t] && (f & 7) !== (t & 7), capT = ep ? 1 : Math.abs(p.b[t]), mat0 = material(p);
    const tags = [], desc = []; let sig = 0;
    const o = { mine: !!d.mine, piece: nm(pt), from: sq(f), to: sq(t), cap: capT ? nm(capT) : '', capV: V[capT], pv: V[pt], tags, desc, sig: 0, ply: d.ply || S.plies + 1, side, diff0: mat0.w - mat0.b, capSig: capT === 1 ? 3 : capT === 5 ? 9 : capT === 4 ? 7 : 6 };   // side = the mover; diff0 = material from White's view before the move (gate: did the reply cash a slip)
    const castle = pt === 6 && Math.abs((t & 7) - (f & 7)) === 2; p.make(m);
    const mat1 = material(p), chk = p.inCheck(), opp = p.side, ownSide = -opp;
    const att = attackers(p, t, opp), def = attackers(p, t, ownSide), cheapest = att.length ? V[att[0]] : 99;
    // what happened
    if (castle) { tags.push('castle'); desc.push((t & 7) > 4 ? 'castled kingside' : 'castled queenside'); sig = Math.max(sig, 2); }
    if (promo) { tags.push('promo'); desc.push('promoted a pawn to a ' + nm(promo) + ' on ' + sq(t)); sig = Math.max(sig, 9); }
    if (capT) {
      tags.push('cap'); desc.push(pt === 1 && !ep ? 'captured a ' + nm(capT) + ' with a pawn on ' + sq(t) : (ep ? 'captured a pawn en passant' : 'captured a ' + nm(capT) + ' on ' + sq(t) + ' with the ' + nm(pt)));
      sig = Math.max(sig, capT === 1 ? 3 : capT === 5 ? 9 : capT === 4 ? 7 : 6);
      const prev = S.last; if (prev && prev.cap && prev.to === sq(t)) { tags.push('recapture'); desc.push('a recapture, so this is a trade'); sig = Math.max(sig, 4); }
      if (V[capT] < V[pt] && att.length && (cheapest < V[pt] || !def.length)) { tags.push('sac'); desc.push('the ' + nm(pt) + ' can now be taken, so this may be a sacrifice or an exchange'); sig = Math.max(sig, 7); }
      if (!S.me.caps && !S.bot.caps) { tags.push('firstblood'); desc.push('the first capture of the game'); sig += 1; }
    }
    if (chk) { tags.push('check'); desc.push('gave check'); sig = Math.max(sig, 5); }
    // the moved piece in danger, or a fork
    if (pt > 1 && pt < 6 && att.length && (!def.length || cheapest < V[pt]) && !(capT && V[capT] >= V[pt])) tags.push('hangs');   // counted only: no line and no AI fact about a loose piece (that would be a hint)
    const hits = []; for (const s2 of attSq(p, t)) { const v = p.b[s2]; if (!v || (v > 0) === (mv > 0)) continue; const tt = Math.abs(v); if (tt === 6) hits.push({ t: 6, s: s2 }); else if (tt > 1 && (V[tt] > V[pt] || !attackers(p, s2, opp).length)) hits.push({ t: tt, s: s2 }); }
    if (!capT && hits.length >= 2 && pt !== 1 && !(pt >= 3 && att.length && cheapest < V[pt])) { tags.push('fork'); desc.push('the ' + nm(pt) + ' now attacks ' + hits.map(h => 'the ' + nm(h.t) + ' on ' + sq(h.s)).join(' and ')); sig = Math.max(sig, 8); }
    else if (!capT && hits.length === 1 && hits[0].t !== 6 && V[hits[0].t] >= 3 && !tags.includes('hangs')) { tags.push('threat'); desc.push('now threatens the ' + nm(hits[0].t) + ' on ' + sq(hits[0].s)); sig = Math.max(sig, 4); }
    if (pt === 5 && !capT && (d.ply || S.plies + 1) <= 9) { tags.push('earlyQueen'); desc.push('brought the queen out very early'); sig = Math.max(sig, 3); }
    if (pt === 1 && !capT && ((side > 0 && (t >> 3) === 1) || (side < 0 && (t >> 3) === 6))) { tags.push('push7'); desc.push('pushed a pawn to the ' + (side > 0 ? '7th' : '2nd') + ' rank, one step from promotion'); sig = Math.max(sig, 5); }
    if (mat0.q[0] + mat0.q[1] === 2 && mat1.q[0] + mat1.q[1] === 1 && capT === 5) { /* queen captured; trade detected via recapture next */ }
    if (mat1.q[0] + mat1.q[1] === 0 && mat0.q[0] + mat0.q[1] > 0) { tags.push('queensOff'); desc.push('the queens are now off the board'); sig = Math.max(sig, 5); }
    const mine = d.mine; o.sideDiff = mat1.w - mat1.b; // material from White's view after the move
    o.phase = (d.ply || S.plies + 1) <= 16 ? 'opening' : (mat1.nw <= 13 && mat1.nb <= 13 ? 'endgame' : 'middlegame');
    // engine verdict (bot's view of the position after this move)
    if (typeof d.score === 'number' && d.score !== 0) {
      const s = d.score, prev = S.scores.length ? S.scores[S.scores.length - 1] : null; o.score = s;
      if (Math.abs(s) >= 20000) { tags.push(s > 0 ? 'botMates' : 'botMated'); desc.push(s > 0 ? 'the engine sees a forced checkmate for you (the bot)' : 'the engine sees a forced checkmate against you (the bot)'); sig = Math.max(sig, 9); }
      else if (mine && prev !== null && Math.abs(prev) < 20000) {
        const sw = s - prev; o.swing = sw;
        if (sw >= 450) { tags.push('blunder'); desc.push('the human just blundered badly (the position swung hard in the bot\'s favour)'); sig = Math.max(sig, 9); }
        else if (sw >= 220) { tags.push('mistake'); desc.push('the human\'s move looks like a mistake'); sig = Math.max(sig, 7); }
        else if (sw <= -170) { tags.push('great'); desc.push('the human found a strong move that hurt the bot'); sig = Math.max(sig, 8); }
        const cat = x => (x >= 300 ? 2 : x >= 90 ? 1 : x > -90 ? 0 : x > -300 ? -1 : -2), cp = cat(prev), cn = cat(s);
        if (Math.abs(cn - cp) >= 2 && !tags.includes('blunder') && !tags.includes('great')) { tags.push('momentum'); o.shift = cn - cp; desc.push(cn < cp ? 'momentum has shifted toward the human: the bot was doing better a moment ago' : 'momentum has shifted toward the bot: the human was doing better a moment ago'); sig = Math.max(sig, 6); }
      }
    }
    o.sig = sig; return o;
  }

  /* running state across the game */
  function note(o, score) {
    S.plies++; const side = o.mine ? S.me : S.bot; if (o.cap) { side.caps++; side.val += o.capV; } if (o.tags.includes('check')) side.checks++;
    if (o.mine) { if (o.tags.includes('blunder') || o.tags.includes('mistake')) S.uBlunders++; if (o.tags.includes('great')) S.uGreat++; if (o.tags.includes('hangs')) S.uHangs++; }
    if (typeof score === 'number' && score !== 0) S.scores.push(score); S.last = o;
  }
  const trend = () => { const a = S.scores.slice(-4); if (a.length < 3) return ''; const d = a[a.length - 1] - a[0]; return d > 150 ? 'getting better for the bot lately' : d < -150 ? 'slipping away from the bot lately' : ''; };
  const standing = () => { const s = S.scores.length ? S.scores[S.scores.length - 1] : null; if (s === null) return ''; if (s >= 20000) return 'the bot sees a forced win'; if (s <= -20000) return 'the bot is in serious danger of being mated'; if (s >= 900) return 'the bot is winning easily'; if (s >= 300) return 'the bot is clearly better'; if (s >= 90) return 'the bot is slightly better'; if (s > -90) return 'the position is about equal'; if (s > -300) return 'the user is slightly better'; if (s > -900) return 'the user is clearly better'; return 'the user is winning easily'; };

  /* should the opponent say something about this move? */
  function worth(o, freq) {
    const narrate = freq === 2, gap = S.plies - S.spoke; let need = o.sig; if (!need) return false; if (freq === 0 && need < 7) return false; if (narrate && gap >= 1 && need >= 3) return true;
    const base = { 2: .22, 3: .38, 4: .5, 5: .62, 6: .7, 7: .88, 8: .95, 9: 1 }[Math.min(9, Math.max(2, Math.round(need)))] || .5;
    if (gap < 2 && need < 8) return false; if (gap < 4 && need < 6) return false;
    return Math.random() < Math.min(1, base * (narrate ? 1.25 : 1));
  }

  /* what the model should react to */
  function brief(o, bot) {
    const who = o.mine ? 'The user (human) just played' : 'You (the bot) just played', lines = [who + ' ' + o.piece + ' ' + o.from + ' to ' + o.to + (o.desc.length ? ': ' + o.desc.join('; ') : '') + '.'];
    const st = standing(); if (st) lines.push('Engine view: ' + st + (trend() ? ', ' + trend() : '') + '.');
    lines.push('Phase: ' + o.phase + '. Captures so far: user ' + S.me.caps + ', you ' + S.bot.caps + '.' + (S.opening ? ' Opening: ' + S.opening + '.' : ''));
    if (S.uBlunders >= 2) lines.push('The user has made ' + S.uBlunders + ' mistakes so far.'); if (S.uGreat >= 2) lines.push('The user has played ' + S.uGreat + ' strong moves so far.');
    return lines.join(' ');
  }
  const instruction = (o) => 'REACT to the move just played, in character, in ONE short sentence (max 22 words). Mention the actual piece or what happened so it is clearly about THIS move, not generic. Never point out a threat or a loose piece. ' + (o.mine ? (o.tags.includes('blunder') || o.tags.includes('mistake') ? 'You think it was a mistake: tease kindly or pretend not to notice, but do not tell them the better move. ' : o.tags.includes('great') ? 'It was a good move: show surprise or respect in your own style. ' : '') : 'Be pleased, smug or nervous as suits your personality and how the game stands. ') + 'Do not give the best move or analysis.';

  /* the talk gate (review Nov 19: gift check, no hints). gate(o, r, st) -> o, after facts() of a move:
     the player's move (o.mine) with r = facts() of the bot's reply: a blunder / mistake stays only if the reply cashed it (the bot's material from before the slip to after its reply: + 2 for a blunder, + 1 for a mistake;
     people cash a blunder only 63-77% of the time, so a bot that says "thank you" and then misses it would be fake); momentum toward the bot only after the same cash, toward the player only after a capture or check (after the fact); a mate only when the reply gives check.
     the bot's own move: no fork / threat facts (they point at the player's danger); oops = st.tilt just set (BotGame: its own score fell by tiltRule.drop between two of its moves); plan = its P3 aim (st.plan) until it has said it once.
     Both: no 'the bot is in danger of mate' fact. A dropped tag drops its AI fact too, and sig is recounted. */
  const SIG = { castle: 2, promo: 9, recapture: 4, sac: 7, check: 5, fork: 8, threat: 4, earlyQueen: 3, push7: 5, queensOff: 5, botMates: 9, blunder: 9, mistake: 7, great: 8, momentum: 6, opening: 4, oops: 6, plan: 3 };
  const DESC = { blunder: /just blundered/, mistake: /looks like a mistake/, momentum: /^momentum/, botMates: /checkmate for you/, botMated: /checkmate against you/, fork: /now attacks/, threat: /now threatens/ };
  function gate(o, r, st) {
    if (!o) return o; const has = t => o.tags.includes(t), drop = t => { if (!has(t)) return; o.tags = o.tags.filter(x => x !== t); if (DESC[t]) o.desc = o.desc.filter(s => !DESC[t].test(s)); o.cut = 1; };
    if (o.mine) {
      const gain = r ? (r.sideDiff - o.diff0) * -o.side : 0; o.gain = gain; o.got = (r && r.cap) || '';
      if (!(has('blunder') && gain >= 2 || has('mistake') && gain >= 1)) { drop('blunder'); drop('mistake'); }
      if (has('momentum') && (o.shift > 0 ? gain < 2 : !(has('cap') || has('check')))) drop('momentum');
      if (!(r && r.tags.includes('check'))) drop('botMates');
    } else {
      drop('fork'); drop('threat'); const TR = window.BotGame && window.BotGame.config && window.BotGame.config.tiltRule;
      if (st && TR && st.tilt === TR.moves && !has('oops')) { o.tags.push('oops'); o.sig = Math.max(o.sig, SIG.oops); }
      if (st && st.plan && st.plan.aim && st.plan.n > 0 && !S.planSaid && !has('plan')) { o.tags.push('plan'); o.plan = st.plan; o.sig = Math.max(o.sig, SIG.plan); }
    }
    drop('botMated'); if (o.cut) o.sig = o.tags.reduce((m, t) => Math.max(m, t === 'cap' ? o.capSig : SIG[t] || 0), 0);
    return o;
  }

  /* built-in lines (AI off, or the AI's fallback): the event this move is (gift / great / up / down / lost / chkd ... for the player's move, oops / cap / chk / plan ... for the bot's), in the bot's voice (BotVoices) and mood.
     x = { voice (BotVoices.of), mood ('w' / 'e' / 'l', else from its last score), fen + side (the board now and the bot's colour, for a plan line), gap (plies between two remarks of one kind, 6) }.
     Never a line twice in a game (S.said), never one kind again within gap plies (S.kindAt); {cap} / {piece} name the real pieces; no squares. '' = nothing to say. */
  function line(o, bot, x) {
    const V = window.BotVoices; if (!V || !o) return ''; x = x || {};
    const v = x.voice || V.of(bot || {}), T = o.tags, has = k => T.includes(k), md = x.mood || V.mood(S.scores.length ? S.scores[S.scores.length - 1] : null, v.elo), sl = { piece: o.piece, cap: o.cap };
    let ev = '', aim = '';
    if (o.mine) ev = has('blunder') || has('mistake') ? (sl.cap = o.got, 'gift') : has('botMates') ? 'up' : has('great') ? 'great' : has('momentum') ? (o.shift > 0 ? 'up' : 'down') : has('promo') ? 'promoU' : has('fork') ? 'forkU' : has('sac') ? 'sacU' : has('recapture') ? 'trade' : has('cap') ? 'lost' : has('check') ? 'chkd' : has('push7') ? 'push7U' : has('queensOff') ? 'queensOff' : has('earlyQueen') ? 'earlyQ' : has('castle') ? 'castleU' : '';
    else ev = has('oops') ? 'oops' : has('promo') ? 'promoB' : has('sac') ? 'sacB' : has('recapture') ? 'trade' : has('cap') ? 'cap' : has('check') ? 'chk' : has('queensOff') ? 'queensOff' : has('plan') ? 'plan' : has('castle') ? 'castleB' : '';
    if (ev === 'plan' && !(aim = V.planKind(o.plan, x.fen, x.side))) ev = '';
    if (!ev || S.plies - (S.kindAt[ev] ?? -99) < (x.gap || 6)) return '';
    const s = V.pick(v, ev, { mood: md, said: S.said, slots: sl, aim }); if (s) { S.kindAt[ev] = S.plies; S.lastKind = ev; if (ev === 'plan') S.planSaid = true; }
    return s;
  }

  /* a few lines of live game context for any chat reply, so talk is about the game being played */
  function chatContext() { const o = S.last, st = standing(), bits = []; if (o) bits.push('The last move (' + (o.mine ? 'by the user' : 'by you') + ') was the ' + o.piece + ' ' + o.from + ' to ' + o.to + (o.desc.length ? ', which ' + o.desc.join('; ') : '')); if (st) bits.push('Engine view: ' + st + (trend() ? ', ' + trend() : '') + '.'); bits.push('Captures: user ' + S.me.caps + ', you ' + S.bot.caps + '. Phase: ' + (o ? o.phase : 'opening') + '.' + (S.opening ? ' Opening: ' + S.opening + '.' : '')); if (S.uBlunders) bits.push('The user has made ' + S.uBlunders + ' dubious move(s).'); if (S.uGreat) bits.push('The user has played ' + S.uGreat + ' strong move(s).'); return 'Live game facts you can talk about naturally: ' + bits.join(' ') + ' When the user asks about the game, answer using these facts, in character, without exact engine numbers.'; }
  window.ChessReact = { geo: { attackers, attSq, material }, chatContext, facts, note, worth, brief, instruction, line, gate, standing, trend, reset() { S = fresh(); }, state: () => S, setOpening(n) { S.opening = n || ''; }, markSpoke() { S.spoke = S.plies; }, lastScore: () => (S.scores.length ? S.scores[S.scores.length - 1] : null), pushScore(s) { if (typeof s === 'number' && s !== 0) S.scores.push(s); }, sideName };
})();
