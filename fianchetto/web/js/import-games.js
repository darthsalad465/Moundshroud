// Game import: link a chess.com and/or Lichess account by username (public games, no login). New games are fetched on app start and every CFG.syncMin minutes,
// saved into ChessApp.games (deduped by extId), and analysed one at a time in the background with the app's own engine. Exposed as ChessApp.importer.
// Both sites allow browser fetches (CORS checked 2026-10-31), so no server is needed. Offline mode (ChessApp.env.online false) stops all fetching; analysis still runs.
// Imported game record: games-lib fields + extId ('li:<id>' | 'cc:<id>'), human (1 = you were White, -1 = Black), ana { rows, summary, mode, at } once analysed (same shape as ChessAna.analyzeGame).
//
// ChessApp.importer: CFG, link(site, user, first) / unlink(site, user) / sync() / analyze() / stopAnalysis() / status() / accounts()
//   pure helpers: plan(acct, first, now) / months(archiveUrls, sinceMs) / parseLichess(pgn, user) / parseChesscom(monthJson, user) / queue(games, failedSet)
(() => {
  const CA = window.ChessApp, AN = window.ChessAna; if (!CA || !AN || !CA.games) return;
  const CFG = { syncMin: 20, firstMonths: 3, firstMax: 300, gapMs: 1200, backoffMs: 60000, retries: 2, analyzeMode: 'quick', analyzeGapMs: 3000, pauseMs: 15000, memOk: () => { const m = typeof performance !== 'undefined' && performance.memory; return !m || !m.jsHeapSizeLimit || m.usedJSHeapSize / m.jsHeapSizeLimit < 0.8; }, playing: () => !!(CA.playActive), now: () => Date.now(), canRun: () => typeof document === 'undefined' || !document.hidden };
  const sleep = ms => new Promise(r => setTimeout(r, ms)), L = CA.games, KEY = 'imp_accounts';
  const SITES = { lichess: 'Lichess', chesscom: 'chess.com' };
  const AUTO = 'auto_analyse', auto = () => CA.store.get(AUTO, true) !== false, setAuto = on => { CA.store.set(AUTO, !!on); if (!on) stopAnalysis(); else if (typeof document !== 'undefined') (running || Promise.resolve()).then(() => analyze()).catch(() => { }); emit(); };
  const accounts = () => CA.store.get(KEY, []), save = a => CA.store.set(KEY, a);
  const same = (a, s, u) => a.site === s && a.user.toLowerCase() === String(u).toLowerCase();
  let syncing = null, running = null, stop = false, handle = null, q = { done: 0, total: 0 }, busyMsg = '';
  const emit = () => CA.bus.emit('importer', status());

  /* ---------- pure helpers ---------- */
  /* what to ask for: first download = the account's `first` choice ({all} | {months} | {max}; none = last 3 months, 300 games); after that only games newer than the last one */
  const plan = (a, first, now) => {
    if (a && a.since != null) return { since: a.since + 1, max: Infinity };
    const f = first || {}, back = m => { const d = new Date(now); d.setUTCMonth(d.getUTCMonth() - m); return d.getTime(); };
    if (f.all) return { since: 0, max: Infinity };
    if (f.months) return { since: back(+f.months), max: f.max ? +f.max : Infinity };
    if (f.max) return { since: 0, max: +f.max };
    return { since: back(CFG.firstMonths), max: CFG.firstMax };
  };
  /* chess.com archive URLs (.../YYYY/MM) that can hold games after sinceMs, newest first */
  const months = (urls, since) => (urls || []).filter(u => { const m = /(\d{4})\/(\d{2})$/.exec(u); return m && Date.UTC(+m[1], +m[2], 1) > (since || 0); }).sort().reverse();
  const side = (w, b, user) => { const u = String(user).toLowerCase(); return String(w).toLowerCase() === u ? 1 : String(b).toLowerCase() === u ? -1 : 0; };
  const one = text => { try { const g = AN.parsePGN(text).games[0]; return g && g.moves && g.moves.length && !g.error ? g : null; } catch (e) { return null; } };
  const parseLichess = (text, user) => String(text || '').replace(/\r/g, '').split(/\n(?=\[Event\s+")/).map(p => {
    const g = one(p); if (!g) return null; const t = g.tags, id = t.GameId || (/lichess\.org\/(?:game\/)?(\w+)/.exec(t.Site || '') || [])[1]; if (!id || (t.Variant && t.Variant !== 'Standard')) return null;
    const d = (t.UTCDate || t.Date || '').replace(/\./g, '-'), date = /^\d{4}-\d\d-\d\d$/.test(d) ? new Date(d + 'T' + (t.UTCTime || '00:00:00') + 'Z').toISOString() : '';
    return { source: 'lichess', extId: 'li:' + id, white: t.White, black: t.Black, whiteElo: +t.WhiteElo || 0, blackElo: +t.BlackElo || 0, result: g.result, date, event: t.Event || '', site: t.Site, moves: g.moves, startFen: g.startFen || null, tags: t, human: side(t.White, t.Black, user) };
  }).filter(Boolean);
  const parseChesscom = (j, user) => ((j && j.games) || []).map(c => {
    if (c.rules && c.rules !== 'chess') return null; const g = one(c.pgn); const id = (/(\d+)\/?$/.exec(c.url || '') || [])[1]; if (!g || !id) return null;
    const w = c.white || {}, b = c.black || {}, t = g.tags;
    return { source: 'chesscom', extId: 'cc:' + id, white: w.username || t.White, black: b.username || t.Black, whiteElo: +w.rating || +t.WhiteElo || 0, blackElo: +b.rating || +t.BlackElo || 0, result: g.result, date: c.end_time ? new Date(c.end_time * 1000).toISOString() : '', event: t.Event || '', site: c.url, moves: g.moves, startFen: g.startFen || null, tags: t, human: side(w.username || t.White, b.username || t.Black, user) };
  }).filter(Boolean);
  /* imported games still to analyse, newest first (the data is the state, so it resumes by itself) */
  const BOTCAP = 30;   /* only the newest bot games are auto-analysed */
  const newBots = games => new Set(games.filter(g => g.source === 'bot').sort((x, y) => y.ts - x.ts).slice(0, BOTCAP));
  const queue = (games, failed, bots) => { const nb = bots ? newBots(games) : null; return games.filter(g => (g.source === 'lichess' || g.source === 'chesscom' || (bots && nb.has(g))) && !g.ana && g.moves && g.moves.length && !(failed && failed.has(g.id))).sort((x, y) => y.ts - x.ts); };

  /* ---------- fetching: sequential, polite, back off on 429 ---------- */
  /* errors with a message written for the user; anything else shows a plain fallback and the real text goes to the console */
  const PE = m => Object.assign(new Error(m), { plain: true }), nice = (e, d) => { if (e && e.plain) return e.message; try { console.warn(e); } catch (x) { } return d; };
  async function get(url, kind, accept) {
    if (!CA.env.online) throw PE('Online features are switched off.');
    for (let i = 0; ; i++) {
      let r; try { r = await fetch(url, accept ? { headers: { Accept: accept } } : undefined); } catch (e) { throw PE('Could not reach the site (offline, or the site is blocking this browser).'); }
      if (r.status === 429 && i < CFG.retries) { busyMsg = 'Rate limit hit, waiting...'; emit(); await sleep(CFG.backoffMs * (i + 1)); continue; }
      if (r.status === 404) throw PE('Account not found.'); if (!r.ok) throw PE('The site had a problem (code ' + r.status + '). Try again later.');
      return kind === 'json' ? r.json() : r.text();
    }
  }
  async function fetchRecs(a) {
    const p = plan(a, a.first, CFG.now()), cut = p.since; let recs = [];
    if (a.site === 'lichess') recs = parseLichess(await get('https://lichess.org/api/games/user/' + encodeURIComponent(a.user) + '?since=' + p.since + (isFinite(p.max) ? '&max=' + p.max : '') + '&moves=true&tags=true&clocks=false&evals=false&opening=false', 'text', 'application/x-chess-pgn'), a.user);
    else {
      const ar = await get('https://api.chess.com/pub/player/' + encodeURIComponent(a.user) + '/games/archives', 'json');
      for (const u of months((ar.archives || []).filter(x => /^https:\/\/api\.chess\.com\//.test(x)), cut)) { await sleep(CFG.gapMs); recs.push(...parseChesscom(await get(u, 'json'), a.user)); if (recs.length >= p.max) break; }
    }
    recs = recs.filter(r => Date.parse(r.date) >= cut).sort((x, y) => Date.parse(y.date) - Date.parse(x.date)); return isFinite(p.max) ? recs.slice(0, p.max) : recs;
  }
  async function syncOne(a, start) {
    busyMsg = 'Fetching ' + SITES[a.site] + ' games for ' + a.user + '...'; emit();
    try {
      const recs = await fetchRecs(a), r = recs.length ? await L.addMany(recs, a.site) : { added: 0 }, newest = recs.reduce((m, x) => Math.max(m, Date.parse(x.date) || 0), 0);
      a.n = (a.n || 0) + r.added; a.since = newest ? Math.max(a.since || 0, newest) : (a.since != null ? a.since : start); a.err = ''; a.last = CFG.now();
    } catch (e) { a.err = nice(e, "Could not reach the site. Check your connection and try again."); }
  }
  /* fetches new games for every linked account, one after the other */
  const sync = () => syncing || (syncing = (async () => {
    await null;   /* so the lock below is set before any early return clears it */
    try {
      if (!CA.env.online) return; const start = CFG.now();
      for (const a0 of accounts()) {
        await syncOne(a0, start); const all = accounts(), i = all.findIndex(x => same(x, a0.site, a0.user));   /* re-read: the user may have unlinked meanwhile */
        if (i >= 0) { all[i] = a0; save(all); } emit(); await sleep(CFG.gapMs);
      }
    } finally { syncing = null; busyMsg = ''; emit(); }
    return analyze();
  })());
  const link = (site, user, first) => {
    user = String(user || '').trim(); if (!SITES[site] || !/^[A-Za-z0-9_-]{2,30}$/.test(user)) return false; const a = accounts(); if (a.some(x => same(x, site, user))) return false;
    a.push({ site, user, since: null, last: 0, n: 0, err: '', first: first || {} }); save(a); emit(); return true;
  };
  const unlink = (site, user) => { save(accounts().filter(x => !same(x, site, user))); emit(); };

  /* ---------- background analysis (imported and bot games; switch: store auto_analyse): one game at a time, newest first, own engine on one worker ---------- */
  const failed = new Set(); let why = '';   /* games the engine could not analyse this session, and the last reason (shown in Me > My games) */
  const fail = (g, r) => { failed.add(g.id); why = r; try { console.warn('Game analysis failed:', g.id, r); } catch (e) { } };
  const isImp = g => g.source === 'lichess' || g.source === 'chesscom';
  /* true when every imported game with a known time control is rapid or classical (Lichess rule: base + 40 x increment, 480 s or more; daily counts as slow): the My games hint to add Lichess for faster games */
  const slowOnly = games => { let n = 0; for (const g of games || []) { if (!isImp(g)) continue; const tc = String((g.tags || {}).TimeControl || ''), m = /^(\d+)(?:\+(\d+))?$/.exec(tc); if (!m) { if (/^\d+\/\d+$/.test(tc)) n++; continue; } if (+m[1] + 40 * (+m[2] || 0) < 480) return false; n++; } return n > 0; };
  const count = all => { const nb = newBots(all), imp = all.filter(g => isImp(g) || nb.has(g)); q = { done: imp.filter(g => g.ana).length, total: imp.length }; };
  const stopAnalysis = () => { stop = true; if (handle && handle.cancel) handle.cancel(); };
  const analyze = () => running || (running = (async () => {
    await null;
    stop = false;
    try {
      while (!stop && auto() && CFG.canRun()) {
        while (!stop && (!CFG.memOk() || CFG.playing())) await sleep(CFG.pauseMs);   /* memory tight or a game in progress: wait, keep the queue */
        if (stop) break; const all = await L.all(); count(all); emit(); const g = queue(all, failed, true)[0]; if (!g) break;
        busyMsg = 'Analysing game ' + (q.done + 1) + ' of ' + q.total + '...'; emit(); handle = {}; let res = null;
        try { res = await AN.analyzeGame(g, { mode: CFG.analyzeMode, size: 1, handle }); } catch (e) { fail(g, nice(e, 'the engine stopped. Try again.')); continue; } finally { handle = null; }
        if (stop) break; if (!res) { fail(g, 'the engine gave no result'); continue; }
        if (!res.rows.some(r => r && !r.unk)) { fail(g, 'the engine gave no move scores'); continue; }   /* engine gave nothing: do not store an empty analysis */
        await L.setAna(g.id, res); await sleep(CFG.analyzeGapMs);
      }
    } finally { running = null; busyMsg = ''; try { count(await L.all()); } catch (e) { } emit(); }
  })());

  const status = () => ({ accounts: accounts(), queue: q, syncing: !!syncing, analysing: !!running, msg: busyMsg, online: CA.env.online, failed: failed.size, why, auto: auto() });
  const retry = () => { failed.clear(); why = ''; return analyze(); };
  CA.importer = { slowOnly, CFG, SITES, plan, months, parseLichess, parseChesscom, queue, link, unlink, sync, analyze, retry, stopAnalysis, auto, setAuto, status, accounts };

  /* ---------- automatic: on start, then every CFG.syncMin minutes; analysis also wakes when the tab comes back ---------- */
  if (typeof document !== 'undefined') {
    const tick = () => { if (accounts().length) sync().catch(() => { }); else analyze().catch(() => { }); };
    setTimeout(tick, 4000); setInterval(tick, CFG.syncMin * 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && !running) analyze().catch(() => { }); });
    CA.bus.on('games', () => { if (!running && !stop) setTimeout(() => analyze().catch(() => { }), 3000); });
  }
})();
