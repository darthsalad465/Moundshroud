// B8a Offline weekly leagues (Clubs > League). Each Monday (UTC) you join a group of generated players near your rating; your points are the XP you earn
// (prog:xp events); the others get seeded plausible points (stable across reloads). Week end: top move up a division, bottom move down. Store 'league' = { week, div, pts, group, last }.
// Pure parts (self-check tools/league-test.js): window.League = { config, weekKey, weekStart, makeGroup, botPoints, standings, roll, add }.
(function (root) {
  const DEF = { groupSize: 12, promote: 3, demote: 3, divisions: ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond'], botBase: 350, divScale: 0.5, spread: [0.3, 1.5], ratingJitter: 150, curve: [0.7, 1.3] };   // botBase = typical week of points in Bronze; spread = low/high multiple of it
  const BS = root.BoardSense, config = BS && BS.addConfig ? BS.addConfig('league', DEF) : DEF, DAY = 864e5;
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const unit = s => hash(s) / 4294967296;
  const weekKey = t => Math.floor((Math.floor(t / DAY) - 4) / 7), weekStart = w => (w * 7 + 4) * DAY;   // epoch day 0 was a Thursday, so day 4 is a Monday
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* groupSize-1 generated players nearest your rating (with a seeded wobble so the group differs week to week) */
  const makeGroup = (people, wk, rating, c) => {
    c = c || config;
    return people.map(p => ({ id: p.id, name: p.name, flag: p.flag, r: p.rating, k: Math.abs(p.rating - rating) + unit('j' + wk + p.id) * c.ratingJitter }))
      .sort((a, b) => a.k - b.k || (a.id < b.id ? -1 : 1)).slice(0, c.groupSize - 1).map(({ k, ...x }) => x);
  };
  /* a bot's points at frac (0-1) of the week: final total from week+id+division, reached on a seeded curve, so it only ever goes up */
  const botPoints = (b, wk, div, frac, c) => {
    c = c || config; const fin = c.botBase * (1 + div * c.divScale) * (c.spread[0] + (c.spread[1] - c.spread[0]) * unit('f' + wk + b.id)) * (0.6 + 0.8 * Math.min(1, b.r / 2200));
    return Math.round(fin * Math.pow(Math.max(0, Math.min(1, frac)), c.curve[0] + (c.curve[1] - c.curve[0]) * unit('c' + wk + b.id)));
  };
  const standings = (group, wk, div, pts, frac, c) =>
    group.map(b => ({ id: b.id, name: b.name, flag: b.flag, pts: botPoints(b, wk, div, frac, c) })).concat([{ id: 'me', name: 'You', flag: '', pts, me: true }])
      .sort((a, b) => b.pts - a.pts || (a.me ? 1 : b.me ? -1 : 0) || (a.name < b.name ? -1 : 1));
  /* start a new week if the stored one is old; judges the old week from its stored group (never seen = no change) */
  const roll = (st, wk, c) => {
    c = c || config; if (!st) return { week: wk, div: 0, pts: 0, group: null, last: null }; if (st.week === wk) return st;
    let div = st.div, last = st.last; const top = c.divisions.length - 1;
    if (st.group) {
      const s = standings(st.group, st.week, st.div, st.pts, 1, c), rank = s.findIndex(x => x.me) + 1;
      const out = st.pts > 0 && rank <= c.promote && div < top ? 'up' : rank > s.length - c.demote && div > 0 ? 'down' : 'stay';
      div += out === 'up' ? 1 : out === 'down' ? -1 : 0; last = { week: st.week, div: st.div, rank, of: s.length, outcome: out };
    }
    return { week: wk, div, pts: 0, group: null, last };
  };
  const add = (st, wk, xp) => (xp > 0 && st && st.week === wk ? Object.assign({}, st, { pts: st.pts + Math.round(xp) }) : st);
  root.League = { config, weekKey, weekStart, makeGroup, botPoints, standings, roll, add };

  const CA = root.ChessApp; if (!CA || !CA.store || !CA.bus) return;
  const state = () => { const wk = weekKey(Date.now()), s = CA.store.get('league', null), n = roll(s, wk); if (n !== s) CA.store.set('league', n); return n; };
  try { CA.bus.on('prog:xp', e => { const st = state(), x = ((e && e.gains) || []).reduce((t, g) => t + (g.xp || 0), 0); if (x > 0) CA.store.set('league', add(st, st.week, x)); }); } catch (e) { }

  /* Clubs > League view: html = the Clubs nav bar, people = generated players, rating = yours */
  root.League.render = (host, html, people, rating, name) => {
    let st = state(); if (!st.group) { st = Object.assign({}, st, { group: makeGroup(people, st.week, rating) }); CA.store.set('league', st); }
    const frac = (Date.now() - weekStart(st.week)) / (7 * DAY), left = Math.max(1, Math.ceil((1 - frac) * 7)), c = config, s = standings(st.group, st.week, st.div, st.pts, frac), L = st.last;
    host.innerHTML = html + '<div class="card" style="margin:0;max-width:640px"><h3 style="margin:0 0 4px">' + esc(c.divisions[st.div]) + ' league</h3><div class="small mute" style="margin-bottom:8px">Points = the XP you earn anywhere in the app. Ends in ' + left + ' day' + (left > 1 ? 's' : '') + '. Top ' + c.promote + ' move up, bottom ' + c.demote + ' move down. Simulated players, nothing goes online.</div>' +
      (L ? '<div class="small" style="margin-bottom:8px">Last week (' + esc(c.divisions[L.div]) + '): finished ' + L.rank + ' of ' + L.of + ' - ' + (L.outcome === 'up' ? '▲ moved up' : L.outcome === 'down' ? '▼ moved down' : 'stayed') + '.</div>' : '') +
      s.map((x, i) => '<div class="row" style="gap:10px;padding:6px 4px;border-bottom:1px solid var(--line);align-items:center' + (x.me ? ';font-weight:700;background:color-mix(in srgb,var(--acc) 15%,transparent)' : '') + '"><span style="width:28px">' + (i + 1) + '</span><span style="width:26px">' + (i < c.promote ? '<span style="color:var(--ok)">▲</span>' : i >= s.length - c.demote && st.div > 0 ? '<span style="color:var(--bad,#e53b44)">▼</span>' : '') + '</span><span style="flex:1;min-width:0">' + esc(x.flag) + ' ' + esc(x.me ? name || 'You' : x.name) + '</span><span>' + x.pts + ' XP</span></div>').join('') + '</div>';
  };
})(typeof window !== 'undefined' ? window : globalThis);
