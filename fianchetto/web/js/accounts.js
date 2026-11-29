// Accounts: linked Lichess / chess.com in one place. Linking and game sync are import-games.js (ChessApp.importer); this adds ratings (cached, offline-safe) and a small API.
// window.Accounts: linked() -> [{site,user}] | ratings() -> { lichess|chesscom: { user, at, perfs: { bullet, blitz, rapid, classical, daily, puzzle: { r, n } } } } (cached)
//   refresh(force) -> Promise (fetches ratings, max once per 30 min unless force) | recentGames(n) -> Promise of your newest synced games | onSync(cb) -> off (cb after each sync) | card(el) -> draws the Profile card
//   rows() -> [{ site, name, user, perf, r, n }] cached ratings of linked accounts (for Trends) | goal({ site, perf, target, from? }) -> { have, target, pct, done, left } | null (rating goals)
//   pure: parseLichess(json) / parseChesscom(json)
(() => {
  const CA = window.ChessApp; if (!CA || !CA.store) return;
  const KEY = 'acc_ratings', MIN_GAP = 30 * 60000, PERFS = ['bullet', 'blitz', 'rapid', 'classical', 'daily'];
  const imp = () => CA.importer, linked = () => (imp() ? imp().accounts() : []).map(a => ({ site: a.site, user: a.user }));
  const ratings = () => CA.store.get(KEY, {});
  const parseLichess = j => { const o = {}, p = (j && j.perfs) || {}; for (const k of PERFS) { const q = p[k === 'daily' ? 'correspondence' : k]; if (q && q.games) o[k] = { r: q.rating, n: q.games }; } if (p.puzzle && p.puzzle.games) o.puzzle = { r: p.puzzle.rating, n: p.puzzle.games }; return o; };
  const parseChesscom = j => { const o = {}; j = j || {}; for (const k of ['bullet', 'blitz', 'rapid', 'daily']) { const s = j['chess_' + k]; if (s && s.last) { const rec = s.record || {}; o[k] = { r: s.last.rating, n: (rec.win || 0) + (rec.loss || 0) + (rec.draw || 0) }; } } if (j.tactics && j.tactics.highest) o.puzzle = { r: j.tactics.highest.rating, n: 0 }; return o; };
  const URL = { lichess: u => 'https://lichess.org/api/user/' + encodeURIComponent(u), chesscom: u => 'https://api.chess.com/pub/player/' + encodeURIComponent(u.toLowerCase()) + '/stats' };
  let busy = null;
  const refresh = force => busy ? (force ? busy.then(() => refresh(true)) : busy) : (busy = (async () => {
    await null; try {
      if (!CA.env.online) return ratings(); const all = ratings(), keep = {}, now = Date.now();
      for (const a of linked()) {
        const old = all[a.site]; if (old && old.user.toLowerCase() === a.user.toLowerCase()) keep[a.site] = old; else delete keep[a.site];
        if (!force && keep[a.site] && now - keep[a.site].at < MIN_GAP) continue;
        try { const r = await fetch(URL[a.site](a.user)); if (!r.ok) throw new Error(r.status); const j = await r.json(); keep[a.site] = { user: a.user, at: now, perfs: (a.site === 'lichess' ? parseLichess : parseChesscom)(j) }; } catch (e) { /* offline or blocked: keep the cached value, note the failure */ keep[a.site] = Object.assign({ user: a.user, at: 0, perfs: {} }, keep[a.site], { err: 1 }); }
      }
      for (const s of Object.keys(keep)) if (!linked().some(a => a.site === s)) delete keep[s];
      CA.store.set(KEY, keep); return keep;
    } finally { busy = null; }
  })());
  const recentGames = async n => { if (!CA.games) return []; const g = (await CA.games.all()) || []; return g.filter(x => x && (x.source === 'lichess' || x.source === 'chesscom') && x.extId).sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).slice(0, n || 20); };
  const onSync = cb => { let was = false; return CA.bus.on('importer', s => { const now = !!(s && s.syncing); if (was && !now) cb(s); was = now; }); };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const NAME = { lichess: 'Lichess', chesscom: 'chess.com' };
  function card(el) {
    if (!el) return () => { }; let dead = false;
    const draw = () => {
      if (dead) return; const L = linked(), R = ratings(), st = imp() ? imp().status() : {};
      const q = s => el.querySelector(s), keep = { u: (q('#acu') || {}).value || '', s: (q('#acs') || {}).value, f: !!q('#acu') && el.ownerDocument.activeElement === q('#acu') }; // keep a half-typed username across redraws
      const rows = L.map(a => { const r = R[a.site], pf = r ? Object.entries(r.perfs).map(([k, v]) => '<span style="margin-right:12px">' + esc(k) + ' <b>' + v.r + '</b></span>').join('') : '<span class="mute">no ratings yet</span>'; if (r && r.err) pf += ' <span class="mute">(Could not load ratings' + (Object.keys(r.perfs).length ? ', showing saved ones' : '') + ')</span>'; return '<div style="padding:6px 0;border-top:1px solid var(--line)"><b>' + NAME[a.site] + '</b> ' + esc(a.user) + ' <button class="ib" aria-label="Unlink ' + NAME[a.site] + ' ' + esc(a.user) + '" data-un="' + a.site + '|' + esc(a.user) + '" style="min-height:44px">Unlink</button><div class="small">' + pf + '</div></div>'; }).join('');
      el.innerHTML = '<div class="card" style="margin:0"><b>Accounts</b><div class="small mute" style="margin:2px 0 6px">' + (L.length ? 'New games are added to My games by themselves.' : 'Link Lichess or chess.com (username only) to bring your games and ratings in.') + (st.syncing ? ' Syncing...' : '') + '</div>' + (imp() ? rows + '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px"><select id="acs" style="min-height:44px"><option value="lichess">Lichess</option><option value="chesscom">chess.com</option></select><input id="acu" placeholder="username" maxlength="30" style="min-height:44px;flex:1;min-width:120px"><button class="ib" id="acl" style="min-height:44px">Link</button></div><div class="small" id="acm" role="status"></div>' : '<div class="small mute">Account linking is not available here.</div>') + '</div>';
      const b = el.querySelector('#acl'); if (!b) return;
      if (keep.s) q('#acs').value = keep.s; q('#acu').value = keep.u; if (keep.f) q('#acu').focus();
      b.onclick = () => { const ok = imp().link(el.querySelector('#acs').value, el.querySelector('#acu').value); if (!ok) el.querySelector('#acm').textContent = 'Could not link: check the username (or it is already linked).'; else { el.querySelector('#acu').value = ''; imp().sync().catch(() => { }); refresh(true).then(draw); draw(); } };
      el.onclick = e => { const u = e.target.closest('[data-un]'); if (u) { const [s, n] = u.dataset.un.split('|'); imp().unlink(s, n); refresh().then(draw); draw(); } };
    };
    draw(); refresh().then(draw); const off = CA.bus.on('importer', draw);
    return () => { dead = true; off && off(); };
  }
  // rows() -> flat list for Trends: [{ site, name, user, perf, r, n, stale, at }] (stale = last fetch failed, saved values) from the cached ratings of linked accounts only
  const rows = () => { const R = ratings(), out = []; for (const a of linked()) { const c = R[a.site]; if (!c || !c.perfs) continue; for (const k of PERFS.concat('puzzle')) if (c.perfs[k]) out.push({ site: a.site, name: NAME[a.site], user: a.user, perf: k, r: c.perfs[k].r, n: c.perfs[k].n, stale: !!c.err, at: c.at || 0 }); } return out; };
  // goal({ site, perf, target, from? }) -> { have, target, pct 0-1, done, left } | null when not linked / no such rating yet. `from` = the rating when the goal was set (progress starts there).
  const goal = g => { const t = g && +g.target, c = g && ratings()[g.site], p = c && c.perfs && c.perfs[g.perf]; if (!(t > 0) || !p || !linked().some(a => a.site === g.site)) return null; const from = g.from != null ? +g.from : 0, span = t - from;
    return { have: p.r, target: t, pct: p.r >= t ? 1 : span > 0 ? Math.max(0, Math.min(1, (p.r - from) / span)) : 0, done: p.r >= t, left: Math.max(0, t - p.r), stale: !!c.err }; };
  window.Accounts = { linked, ratings, refresh, recentGames, onSync, card, parseLichess, parseChesscom, rows, goal };
})();
