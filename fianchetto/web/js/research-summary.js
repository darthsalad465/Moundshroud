// Player research: a plain summary written from the numbers of AICoach.research() and nothing else. Works with AI off; the AI, when on, gets the same text as its facts so it cannot invent more.
// window.ResearchSummary.text(s, user) -> string ('' when there are no games). Self-check: node tools/research-summary-test.js
(function (root) {
  const pl = (k, w) => k + ' ' + w + (k === 1 ? '' : 's');
  const how = { time: 'on time', mate: 'by checkmate', resign: 'by resigning', abandon: 'by leaving the game', other: 'in another way' };
  function text(s, user) {
    if (!s || !s.n) return '';
    const cnt = c => c.win + c.draw + c.loss, sc = c => cnt(c) ? (c.win + c.draw / 2) / cnt(c) : null;
    const W = { win: s.col.w.win + s.col.b.win, draw: s.col.w.draw + s.col.b.draw, loss: s.col.w.loss + s.col.b.loss };
    const out = ['In ' + pl(s.n, 'game') + ' we could read, ' + (user || 'this player') + ' won ' + W.win + ', drew ' + W.draw + ' and lost ' + W.loss + ' (' + Math.round(100 * (W.win + W.draw / 2) / s.n) + '% score).'];
    if (cnt(s.col.w) >= 10 && cnt(s.col.b) >= 10) { const a = sc(s.col.w), b = sc(s.col.b); if (Math.abs(a - b) >= 0.1) out.push('They score better with ' + (a > b ? 'White' : 'Black') + ' (' + Math.round(100 * Math.max(a, b)) + '% against ' + Math.round(100 * Math.min(a, b)) + '%).'); }
    if (s.top && s.top[0]) out.push('Most played: ' + s.top[0].name + ' (' + pl(s.top[0].n, 'game') + ', ' + s.top[0].score + '% score).');
    if (s.worst && s.worst[0]) out.push('Weakest opening with 3 or more games: ' + s.worst[0].name + ' (' + s.worst[0].score + '% in ' + s.worst[0].n + ').');
    const ks = Object.keys(s.lostBy || {}).sort((a, b) => s.lostBy[b] - s.lostBy[a]);
    if (W.loss && ks.length) out.push('Their most common way to lose: ' + how[ks[0]] + ' (' + s.lostBy[ks[0]] + ' of ' + W.loss + ' losses).');
    if (s.quick) out.push(s.quick + (s.quick === 1 ? ' loss' : ' losses') + ' came in under 25 moves.');
    if (s.n < 20) out.push('This is a rough picture: only ' + pl(s.n, 'game') + '.');
    return out.join(' ');
  }
  root.ResearchSummary = { text };
})(typeof window !== 'undefined' ? window : globalThis);
