// Chess > Opponents > Learning bots > Trainer: plays at your rating like Rival, but reads your saved games first. It finds the opening you score worst in,
// steers into it (by playing the other side's moves from your most recent game with that opening, whenever they are sound), tells you its focus before the game
// and reminds you after. Version 1: no comments during the game.
(() => {
  const C = window.Chess, E = window.ChessSpecial; if (!C || !E) return;
  let cache = null;
  const analyse = () => {
    if (cache && Date.now() - cache.t < 30000) return cache;
    const out = { t: Date.now(), n: 0, rec: { w: 0, d: 0, l: 0 }, focus: null };
    try {
      const P = window.ChessProfile, by = {};
      for (const g of window.ChessAna.GS.list()) {
        if (!g.human || !g.moves || g.moves.length < 8) continue; const r = P.resOf(g.result, g.human); if (!r) continue;
        out.n++; out.rec[r.toLowerCase()]++; const name = P.openingOf(g.moves); if (!name) continue;
        const col = g.human > 0 ? 'w' : 'b', k = col + ':' + name, o = by[k] || (by[k] = { name, col, n: 0, pts: 0, moves: g.moves });
        o.n++; o.pts += r === 'W' ? 1 : r === 'D' ? .5 : 0;
      }
      const weak = Object.values(by).filter(o => o.n >= 2 && o.pts / o.n < .6).sort((a, b) => a.pts / a.n - b.pts / b.n || b.n - a.n);
      out.focus = weak[0] || null;
    } catch (e) { }
    return cache = out;
  };
  // the move that follows your most recent game with the focus opening, when the position so far is still that game's line and the trainer is the other side
  const nudge = (pos, ply) => {
    const f = analyse().focus; if (!f || ply >= 16 || (pos.side > 0 ? 'w' : 'b') === f.col) return null;
    try {
      const p = new C.Pos().setFen(C.START); for (let i = 0; i < ply; i++) { const m = p.fromUci(f.moves[i]); if (!m) return null; p.make(m); }
      const key = x => x.fen().split(' ').slice(0, 3).join(' '); if (key(p) !== key(pos)) return null;
      return f.moves[ply] ? p.fromUci(f.moves[ply]) || null : null;
    } catch (e) { return null; }
  };
  const rec = a => a.rec.w + '-' + a.rec.d + '-' + a.rec.l;
  const focusText = f => f.name + ' as ' + (f.col === 'w' ? 'White' : 'Black') + ' (you scored ' + f.pts + ' out of ' + f.n + ')';
  const brief = () => { const a = analyse(); return a.focus ? 'Trainer here. Today\'s focus: ' + focusText(a.focus) + '. Play ' + (a.focus.col === 'w' ? 'White' : 'Black') + ' and I will steer into it.' : a.n < 5 ? 'Trainer here. I have only seen ' + a.n + ' of your saved games, so no weak spot yet. Play a few more and I will find one.' : 'Trainer here. No opening is clearly hurting you (record ' + rec(a) + '). Let us just play.'; };
  const debrief = k => { const a = analyse(), tail = a.focus ? ' Focus was ' + focusText(a.focus) + '. Open the game in Analysis and look at the moves after you left the usual line.' : ' Open the game in Analysis to see where it was decided.'; return (k === 'win' ? 'I won this one.' : k === 'lose' ? 'You got me.' : 'A draw.') + tail; };
  E.trainer = { n: 'Trainer', i: '🎯', t: 'The Trainer: finds your weak spots', special: 'trainer', bio: 'Reads the games you have played, finds the opening that costs you the most points, and steers the game into it so you can practice. Plays at your rating, tells you its focus before the game and reminds you after.', st: 'a patient, friendly coach-sparring partner who knows the user\'s past games; encouraging, specific, never harsh, points out the one thing to work on',
    L: { get hi() { return brief(); }, get win() { return debrief('win'); }, get lose() { return debrief('lose'); }, get draw() { return debrief('draw'); }, cap: 'A capture. Keep an eye on what it opens up.', lost: 'Good capture. Notice why it worked.', chk: 'Check. Count your safe squares.', chkd: 'A check. Think before you answer it.', chat: ['Take your time. Slow is fine.', 'What is the plan here?'] } };
  window.ChessTrainer = { analyse, nudge, brief, reset: () => { cache = null; } };
})();
