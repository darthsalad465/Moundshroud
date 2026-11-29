// You vs players at your rating (Me > Training plan). Peer numbers come from web/data/peer-stats.json, made once by tools/peer-stats.js from public Lichess and chess.com games.
// The two sites are separate rating scales: your Lichess rating is only compared with Lichess players, your chess.com rating only with chess.com players. No rating is carried across, no bands are mixed.
// Pure parts (also run in Node by tools/peer-compare-test.js): window.PeerCompare = { load, bandFor, mine, ratings, compare, gaps, report }. site is 'lichess' or 'chesscom'.
//   load(json) -> bool      keep the bands that have enough accounts; false (and nothing kept) when the file is not usable
//   bandFor(site, rating) -> band record or null     nearest band, 200 wide (1200 = 1100-1299)
//   mine(store?) -> { n, acc, blunder, mistake } | null     per-game averages of your analysed games ('chgames' with .ana.summary), null when too few
//   ratings(store?) -> { lichess: { r, user } | null, chesscom: { r, user } | null }     only for connected accounts (rating cached in 'peer.lrating' / 'peer.crating'). No account, no rating: there is no fallback.
//   compare(site, mine, band) -> [{ key, label, you, them, better, verdict, gapText, ratio }]     Lichess: accuracy, big errors, smaller slips. chess.com: accuracy only (it has no error counts).
//   gaps(n, opts?) -> [{ key, label, text, goal }]   the n biggest weaknesses over both sites (same key on both: the bigger gap stays); goal is one of tactics, openings, endgames, vision, play, calculation, clock
//   report(store?) -> { ok, why?, text?, games?, sites: [{ site, name, band, rating, rows }] }   everything the card needs; never throws
// Counting: the app calls a move a blunder at a 20+ point win-chance drop and a mistake at 10-20; Lichess calls 10-20 an inaccuracy, 20-30 a mistake, 30+ a blunder.
// So "big errors" = your blunders vs their mistakes + blunders, and "smaller slips" = your mistakes vs their inaccuracies. Accuracy is averaged differently by each engine: read it as rough.
(function (root) {
  const DEF = { url: 'web/data/peer-stats.json', minGames: 5, maxGames: 30, minMoves: 8, minAccounts: 20, weakRatio: 0.15, sameRatio: 0.07, ratingDays: 7 };
  const cfg = () => { try { if (root.BoardSense && root.BoardSense.addConfig) return root.BoardSense.addConfig('peer', DEF); } catch (e) { } return DEF; };
  const SITES = ['lichess', 'chesscom'], NAMES = { lichess: 'Lichess', chesscom: 'chess.com' }, KEYS = { lichess: 'peer.lrating', chesscom: 'peer.crating' };
  const GOALS = { accuracy: 'play', blunder: 'tactics', mistake: 'calculation' };   // which goal helps with which gap
  const N = x => typeof x === 'number' && isFinite(x);
  const r1 = x => Math.round(x * 10) / 10;
  let bands = { lichess: [], chesscom: [] };

  function load(j) {
    bands = { lichess: [], chesscom: [] }; if (!j || typeof j !== 'object') return false;
    SITES.forEach(site => {
      const a = j[site] && j[site].bands; if (!Array.isArray(a)) return;
      bands[site] = a.filter(b => b && N(b.band) && b.accounts >= cfg().minAccounts && b.accuracy && N(b.accuracy.mean) && (site === 'chesscom' || (b.perGame && N(b.perGame.blunder) && N(b.perGame.mistake) && N(b.perGame.inaccuracy)))).sort((x, y) => x.band - y.band);
    });
    return SITES.some(s => bands[s].length > 0);
  }
  function bandFor(site, r) {
    const a = bands[site] || []; if (!a.length || !N(r)) return null;
    return a.reduce((best, b) => Math.abs(b.band - r) < Math.abs(best.band - r) ? b : best, a[0]);
  }

  const st = s => { try { return s || root.ChessApp.store; } catch (e) { return null; } };
  const rd = (s, k, d) => { try { let v = s.get(k, d); if (typeof v === 'string') { try { v = JSON.parse(v); } catch (e) { } } return v == null ? d : v; } catch (e) { return d; } };

  /* newest games first (GS.list() order); each counts its own side only */
  function mine(store) {
    const s = st(store); if (!s) return null; const all = rd(s, 'chgames', []), c = cfg(), out = { n: 0, acc: 0, blunder: 0, mistake: 0 };
    (Array.isArray(all) ? all : []).forEach(g => {
      if (out.n >= c.maxGames || !g || !g.human || !g.ana || !g.ana.summary) return;
      const side = g.human > 0 ? g.ana.summary.w : g.ana.summary.b; if (!side || !N(+side.acc) || !(side.n >= c.minMoves)) return;
      out.n++; out.acc += +side.acc; out.blunder += (side.c && side.c.blunder) || 0; out.mistake += (side.c && side.c.mistake) || 0;
    });
    if (out.n < c.minGames) return null;
    return { n: out.n, acc: r1(out.acc / out.n), blunder: r1(out.blunder / out.n), mistake: r1(out.mistake / out.n) };
  }

  /* the connected username for a site: its login / link in Settings, else the first linked game account */
  function userOf(s, site) {
    const u = rd(s, site + '.user', ''); if (u) return String(u);
    const l = rd(s, 'imp_accounts', []), a = Array.isArray(l) && l.find(x => x && x.site === site && x.user); return a ? String(a.user) : '';
  }
  function ratings(store) {
    const s = st(store), out = { lichess: null, chesscom: null }; if (!s) return out;
    SITES.forEach(site => { const user = userOf(s, site), c = rd(s, KEYS[site], null); if (user && c && c.r > 0 && String(c.user).toLowerCase() === user.toLowerCase()) out[site] = { r: Math.round(c.r), user }; });
    return out;
  }

  /* rows: lower is better for the two error counts, higher for accuracy */
  function compare(site, m, band) {
    if (!m || !band || !SITES.includes(site)) return [];
    const t = band.band, c = cfg(), pg = band.perGame, at = ' players at ' + t + ' on ' + NAMES[site] + ' average ';
    const defs = [{ key: 'accuracy', label: 'Accuracy', you: m.acc, them: band.accuracy.mean, low: false, say: (y, th) => 'Your accuracy is ' + y + '%;' + at + th + '%.' }];
    if (site === 'lichess' && pg) defs.push(
      { key: 'blunder', label: 'Big errors per game', you: m.blunder, them: r1(pg.mistake + pg.blunder), low: true, say: (y, th) => 'You make ' + y + ' big errors (blunders) a game;' + at + th + '.' },
      { key: 'mistake', label: 'Smaller slips per game', you: m.mistake, them: pg.inaccuracy, low: true, say: (y, th) => 'You make ' + y + ' smaller mistakes a game;' + at + th + '.' });
    return defs.map(d => {
      const ratio = (d.low ? d.you - d.them : d.them - d.you) / Math.max(d.them, 0.1);   // above 0 = worse than the band
      return { key: d.key, label: d.label, you: d.you, them: d.them, better: ratio < 0, verdict: ratio > c.sameRatio ? 'Worse' : ratio < -c.sameRatio ? 'Better' : 'About the same', gapText: d.say(d.you, d.them), ratio: Math.round(ratio * 100) / 100 };
    });
  }

  /* one block per site you have a rating on and peer numbers for (over = test override: the only band records to use, per site) */
  function blocks(m, rt, over) {
    return SITES.map(site => {
      const band = over ? over[site] : rt[site] && bandFor(site, rt[site].r); if (!band) return null;
      return { site, name: NAMES[site], band: band.band, rating: rt[site] ? rt[site].r : null, rows: compare(site, m, band) };
    }).filter(Boolean);
  }
  function gaps(n, o) {
    o = o || {}; const m = o.mine || mine(), best = {};
    blocks(m, o.ratings || ratings(), o.bands).forEach(b => b.rows.forEach(r => { if (r.ratio >= cfg().weakRatio && (!best[r.key] || r.ratio > best[r.key].ratio)) best[r.key] = r; }));
    return Object.keys(best).map(k => best[k]).sort((a, b) => b.ratio - a.ratio).slice(0, n == null ? 3 : n).map(r => ({ key: r.key, label: r.label, text: r.gapText, goal: GOALS[r.key] }));
  }

  function report(store) {
    try {
      if (!SITES.some(s => bands[s].length)) return { ok: false, why: 'nodata', text: 'No peer data yet. Run tools/peer-stats.js once to make it.', sites: [] };
      const rt = ratings(store); if (!rt.lichess && !rt.chesscom) return { ok: false, why: 'norating', text: 'Connect a Lichess or chess.com account to compare.', sites: [] };
      const m = mine(store); if (!m) return { ok: false, why: 'fewgames', text: 'Analyse at least ' + cfg().minGames + ' of your own games to compare.', sites: [] };
      const sites = blocks(m, rt); if (!sites.length) return { ok: false, why: 'nodata', text: 'No peer numbers for your site yet.', sites: [] };
      return { ok: true, games: m.n, sites };
    } catch (e) { return { ok: false, why: 'error', text: 'Could not compare right now.', sites: [] }; }
  }

  root.PeerCompare = { load, bandFor, mine, ratings, compare, gaps, report };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.PeerCompare;

  /* ---------- the card (browser only) ---------- */
  const UI = root.ChessUI, CA = root.ChessApp; if (!UI || !CA || !root.document) return;
  const R = s => String(s == null ? '' : s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  let loading = null;
  const fetchData = () => loading || (loading = (async () => { try { const r = await fetch(cfg().url); return r.ok && load(await r.json()); } catch (e) { return false; } })());
  /* connected accounts: read the public rating once a week (blitz + rapid), keep it in 'peer.lrating' / 'peer.crating' */
  const URLS = { lichess: u => 'https://lichess.org/api/user/' + encodeURIComponent(u), chesscom: u => 'https://api.chess.com/pub/player/' + encodeURIComponent(u.toLowerCase()) + '/stats' };
  const PICK = {
    lichess: j => ['blitz', 'rapid'].map(k => j && j.perfs && j.perfs[k]).filter(x => x && x.games >= 10 && !x.prov && x.rating > 0).map(x => x.rating),
    chesscom: j => ['chess_blitz', 'chess_rapid'].map(k => j && j[k]).filter(x => x && x.last && x.last.rating > 0 && x.record && (x.record.win + x.record.loss + x.record.draw) >= 10).map(x => x.last.rating)
  };
  async function fetchRating(site) {
    try {
      const user = userOf(CA.store, site), c = rd(CA.store, KEYS[site], null); if (!user || (CA.env && CA.env.online === false)) return;
      if (c && String(c.user).toLowerCase() === user.toLowerCase() && Date.now() - c.t < cfg().ratingDays * 864e5) return;
      const rs = PICK[site](await (await fetch(URLS[site](user))).json());
      if (rs.length) CA.store.set(KEYS[site], { user, r: rs.reduce((a, b) => a + b, 0) / rs.length, t: Date.now() });
    } catch (e) { }
  }
  async function mount(el) {
    if (!el || !(await fetchData())) return;   // no file: the card does not exist
    await Promise.all(SITES.map(fetchRating)); const rep = report(); el.className = 'mgw';
    if (!rep.ok) { el.innerHTML = '<h2 class="pbh">You vs players at your rating</h2><div class="small mute">' + R(rep.text) + '</div>'; return; }
    const pct = (r, v) => v + (r.key === 'accuracy' ? '%' : '');
    el.innerHTML = '<h2 class="pbh">You vs players at your rating</h2><div class="small mute">Your last ' + rep.games + ' analysed games against players of your rating on each site. Rough: the sites count errors a little differently.</div>' +
      rep.sites.map(b => '<h3 class="small" style="margin:10px 0 2px">' + R(b.name) + ': players at ' + b.band + (b.rating ? ' (your rating is about ' + b.rating + ')' : '') + '</h3>' +
        '<table class="small" style="width:100%;border-collapse:collapse"><tr class="mute"><td></td><td>You</td><td>Them</td><td></td></tr>' + b.rows.map(r => '<tr title="' + R(r.gapText) + '"><td style="padding:3px 6px 3px 0">' + R(r.label) + '</td><td>' + pct(r, r.you) + '</td><td class="mute">' + pct(r, r.them) + '</td><td style="font-weight:600;color:var(' + (r.verdict === 'Worse' ? '--bad' : r.verdict === 'Better' ? '--ok' : '--text') + ')">' + r.verdict + '</td></tr>').join('') + '</table>').join('');
  }
  root.PeerCompare.mount = mount;

  /* sits under the Training plan: wrap its section instead of editing ai-coach.js */
  const prev = UI.sections && UI.sections.trainer;
  if (prev) UI.sections.trainer = (host, api, ctx) => { const r = prev(host, api, ctx), d = document.createElement('div'); host.appendChild(d); mount(d); return r; };
})(typeof window !== 'undefined' ? window : globalThis);
