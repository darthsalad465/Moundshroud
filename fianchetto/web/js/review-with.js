// Review with (Leif, Nov 18): who comments when you review a game: the opponent, the coach, both or neither. One setting, saved in ChessApp.store 'review_with' (default coach).
// ReviewWith.get() / set(v) / OPTIONS; pick(game) -> { mode, voices: ['coach'|'opponent'...], note } (Opponent needs a bot game, else the coach speaks and note says why);
// oppName(game); oppLine(game, c) -> one short line in the bot's voice (ChessReact lines when loaded, plain templates otherwise; no AI needed); select(game) -> html of the small control; bind(root, fn).
(() => {
  const W = typeof window !== 'undefined' ? window : globalThis;
  const OPTIONS = [['coach', 'Coach'], ['opponent', 'Opponent'], ['both', 'Both'], ['neither', 'Neither']], KEY = 'review_with';
  const store = () => (W.ChessApp && ChessApp.store) || null;
  const get = () => { try { const v = store().get(KEY, 'coach'); return OPTIONS.some(o => o[0] === v) ? v : 'coach'; } catch (e) { return 'coach'; } };
  const set = v => { if (!OPTIONS.some(o => o[0] === v)) return false; try { store().set(KEY, v); return true; } catch (e) { return false; } };
  const isBot = g => !!(g && g.human && (g.src === 'moundshroud' || /^Game vs /.test(g.event || '')));
  const oppName = g => { if (!isBot(g)) return ''; const n = g.human > 0 ? g.black : g.white; return n && n !== 'You' ? String(n) : 'Opponent'; };
  const pick = (g, mode) => {
    mode = mode || get(); const bot = isBot(g);
    if (mode === 'neither') return { mode, voices: [], note: '' };
    if (mode === 'coach') return { mode, voices: ['coach'], note: '' };
    if (!bot) return { mode, voices: ['coach'], note: 'This game had no bot opponent to ask, so the coach speaks.' };
    return { mode, voices: mode === 'both' ? ['coach', 'opponent'] : ['opponent'], note: '' };
  };
  const BAD = ['inaccuracy', 'mistake', 'blunder'], GOOD = ['best', 'great', 'brilliant'];
  /* c = { mine: the move was the human's, cls: engine class, parts: what the move does, bestSan, fen (before), u, ply } */
  const oppLine = (g, c) => {
    const bad = BAD.includes(c.cls), good = GOOD.includes(c.cls), alt = bad && c.bestSan ? ' I was afraid you would find ' + c.bestSan + '.' : '';
    let said = '';
    try {
      const R = W.ChessReact, o = R && c.fen && c.u ? R.facts({ before: c.fen, u: c.u, mine: !!c.mine, ply: c.ply }) : null;
      if (o && c.mine) { if (bad) o.tags.push(c.cls === 'blunder' ? 'blunder' : 'mistake'); else if (good && c.cls !== 'best') o.tags.push('great'); }
      if (o && (c.mine ? bad || good : o.tags.length)) said = R.line(o, null) || '';
    } catch (e) { said = ''; }
    if (c.mine) return (said || (bad ? 'I think you slipped here.' : good ? 'I did not like that move. It was a good one.' : 'I expected that.')) + alt;
    const idea = c.parts && c.parts.length ? 'I was thinking: ' + c.parts[0] + '.' : 'I was just improving my position.';
    return (said ? said + ' ' : '') + idea;
  };
  /* Story, Retry and Report lines (plain; no AI needed). oppStory d = { won: 1 human won | -1 human lost | 0 draw/unknown, slip: san of the human's worst move or '' } */
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const oppStory = (g, d) => ((d.won > 0 ? 'You beat me. I want a rematch.' : d.won < 0 ? 'I won this one.' : 'A fair game.') + (d.slip ? ' Your ' + d.slip + ' gave me the chance.' : ''));
  const oppRetry = (state, bestSan) => ({ try: 'Go on, find it. I hoped you would not.', check: 'Let me see what you chose.', wrong: 'No. That does not worry me.', right: 'Hm. That one would have worried me.', shown: 'That is the move I feared' + (bestSan ? ': ' + bestSan : '') + '.' }[state] || '');
  const oppBox = (g, text) => text ? '<div class="rvs" style="margin-top:8px"><b>' + esc(oppName(g)) + ' says</b><div class="rwo">' + esc(text) + '</div></div>' : '';
  /* With AI on: say the plain line in the bot's voice, same facts, short. AI off or any failure: the plain line stays. */
  const polish = (el, g) => {
    const ai = W.A && W.A.ai, plain = el && el.textContent;   // available() lives on ChessApp.ai, stream() on A.ai
    if (!plain || !ai || !ai.stream || !(W.ChessApp && ChessApp.ai && ChessApp.ai.available && ChessApp.ai.available())) return Promise.resolve();
    return Promise.resolve().then(() => ai.stream([{ role: 'system', content: 'You are ' + oppName(g) + ', a chess opponent talking to the player about the game. Say the given line again in your own voice, one or two short sentences, first person, no markdown. Keep every fact; add none.' }, { role: 'user', content: plain }], t => { if (t && el.isConnected !== false) el.textContent = String(t).slice(0, 300); }, null, { temp: .6 })).catch(() => { el.textContent = plain; });
  };
  const select = g => {
    const r = pick(g), cur = get();
    return '<label class="small mute rwchip" style="display:inline-flex;gap:6px;align-items:center">Review with <select class="rwsel" aria-label="Review with">' + OPTIONS.map(o => '<option value="' + o[0] + '"' + (o[0] === cur ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></label>' + (r.note ? ' <span class="small mute">' + r.note + '</span>' : '');
  };
  const bind = (root, fn) => { const s = root && root.querySelector('.rwsel'); if (s) s.onchange = () => { set(s.value); if (fn) fn(s.value); }; };
  if (typeof document !== 'undefined' && document.head) { const st = document.createElement('style'); st.textContent = '@media (max-width:700px){.rwsel{min-height:44px}}'; document.head.appendChild(st); }
  W.ReviewWith = { OPTIONS, get, set, isBot, oppName, pick, oppLine, oppStory, oppRetry, oppBox, polish, select, bind };
})();
