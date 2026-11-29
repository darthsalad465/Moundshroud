// Board Sense: the Daily run (Nov 18: the old Monthly Trial and the roguelike run are one) + U7 Board Sense part of the Progress screen.
// The Daily run mounts the games' own round code (quick puzzles from PuzzleSource, Flash & Rebuild, Visualization Ladder) with items near a rising rating, never calls BoardSense.record, so practice ratings, levels and repeats are not touched. Rules and numbers: home-journey.js. Record 'hrun1'.
// The old Monthly Trial history ('bs-trial', and an unfinished 'bs-trial-cur') is kept and read, never written by the UI: the fixed set (web/data/trial.json) and plan / score / finish / setReal remain for it.
// window.BSTrial: status(now?) -> { open, nextAt, due, inProgress } (old Trial data; lockDays 0 = never locked), history(), start(host, { onExit }) = the Daily run, item(kind, rating, seed, usedSet), plan(), score(results), finish(results, now?), setReal(i, rating), progressHtml(), mountProgress(el). Numbers: BoardSense.config.trial. Self-check: tools/trial-test.js
(function (root) {
  const BS = root.BoardSense; if (!BS) return;
  const C = BS.addConfig('trial', { everyDays: 28, lockDays: 0, url: '/web/data/trial.json', flashMs: 5000, plies: 4, counts: { flash: 20, tactic: 15, vis: 10 }, names: { flash: 'Flash & Rebuild', tactic: 'Puzzles', vis: 'Visualization Ladder' }, chartPoints: 60 });
  const KEY = 'bs-trial', CUR = 'bs-trial-cur', DAY = 864e5, mem = {}, A = () => root.ChessApp, PARTS = ['flash', 'tactic', 'vis'];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const get = (k, d) => { const v = A() && A().store ? A().store.get(k, null) : (k in mem ? JSON.parse(mem[k]) : null); return v == null ? d : v; };
  const put = (k, v) => { if (A() && A().store) { if (v == null) A().store.remove(k); else A().store.set(k, v); } else if (v == null) delete mem[k]; else mem[k] = JSON.stringify(v); };

  /* ----- pure parts ----- */
  const history = () => get(KEY, []);
  const status = now => { now = now == null ? BS._clock.now() : now; const h = history(), last = h[h.length - 1], nextAt = last ? last.t + C.everyDays * DAY : now, cur = get(CUR, null); return { open: !!cur || !C.lockDays || !last || now >= last.t + C.lockDays * DAY, nextAt, due: now >= nextAt, inProgress: !!cur }; };
  const plan = () => PARTS.reduce((a, p) => a.concat(Array.from({ length: C.counts[p] }, (x, i) => ({ part: p, i }))), []);
  const score = res => {
    const o = {}, sum = p => res.filter(r => r.part === p).reduce((t, r) => t + (r.score || 0), 0), all = PARTS.reduce((t, p) => t + C.counts[p], 0);
    PARTS.forEach(p => { o[p] = Math.round(100 * sum(p) / C.counts[p]); }); o.total = Math.round(100 * PARTS.reduce((t, p) => t + sum(p), 0) / all); return o;
  };
  const finish = (res, now) => { const e = Object.assign({ t: now == null ? BS._clock.now() : now, real: null }, score(res)), h = history(); h.push(e); put(KEY, h); put(CUR, null); try { A() && A().bus && A().bus.emit('bs:trialDone', e); } catch (x) { } return e; };
  const setReal = (i, r) => { const h = history(); if (!h[i]) return; const n = parseInt(r, 10); h[i].real = n > 0 ? n : null; put(KEY, h); };

  /* ----- the runner: the Daily run (Leif Nov 18: the Trial and the roguelike are one run). Numbers and rules: home-journey.js; the record is 'hrun1' (written here, read by Home) ----- */
  const RUN = 'hrun1', HJ = () => root.HomeJourney, today = () => BS.dayKey(BS._clock.now());
  const gameOf = id => BS.list().find(g => g.id === id);
  // the games read a few of the player's own settings; hold them at the run's values for one round, then put them back
  const hold = vals => { const old = {}; Object.keys(vals).forEach(k => { old[k] = get(k, null); put(k, vals[k]); }); return () => Object.keys(old).forEach(k => put(k, old[k])); };
  const baseRating = () => { try { const o = root.SkillRatings && root.SkillRatings.overall(); if (o) return o; } catch (e) { } try { return Math.round(root.ChessLearn.rate().r) || 1000; } catch (e) { return 1000; } };
  // one item of a kind near a rating, built the way the game builds its own (no record is written): { game, item, keys } or null when this kind has nothing
  const item = (kind, rating, seed, used) => {
    if (kind === 'tactic') { const S = root.PuzzleSource, p = gameOf('tactic') && S && S.pick({ rating, range: 100, seed, maxMoves: 3, skip: used }); if (!p) return null; used.add(p.id); return { game: 'tactic', item: { idx: -1, p }, keys: { 'bs-tactic': Object.assign({}, get('bs-tactic', {}), { limit: 0, hide: false }) } }; }
    const g = gameOf(kind); if (!g) return null;
    const n = BS.next(kind, { level: BS.clampLevel(g, Math.round((rating - 600) / 150) + 1), seed, noRepeat: true });
    return { game: kind, item: n.item, keys: kind === 'vis' ? { 'bs:vis:ladder': { plies: n.item.plies || C.plies, up: 0, miss: 0 } } : {} };
  };
  const start = (host, o) => {
    o = o || {}; const H = HJ(); if (!H) { if (o.onExit) o.onExit(); return () => { }; }
    let alive = true, stopG = null, back = null, run, used, tries, day, nr, t0;
    const clean = () => { if (stopG) { try { stopG(); } catch (e) { } stopG = null; } if (back) { back(); back = null; } };
    const out = () => { alive = false; clean(); host.onclick = null; host.innerHTML = ''; if (o.onExit) o.onExit(); };
    const btn = (k, t, p) => '<button class="' + (p ? 'pri' : 'ib') + '" data-tr="' + k + '" style="width:100%;min-height:52px;font-size:1.1em;margin-top:8px">' + t + '</button>';
    const shell = h => { clean(); host.innerHTML = '<div class="wpw bs-trial">' + h + '</div>'; };
    const begin = () => { day = today(); nr = H.runs(get(RUN, H.empty()), day); run = H.runNew(baseRating(), BS.hash(day + ':' + nr)); used = new Set(); tries = 0; t0 = BS._clock.now(); step(); };
    const step = () => {
      if (!alive) return; const it = H.runItem(run, tries), x = item(it.kind, it.rating, BS.hash(day + ':' + nr + ':' + it.i + ':' + tries), used);
      if (!x) { if (++tries > H.cfg.kinds.length) return end(); return step(); } tries = 0;
      const g = gameOf(x.game), wins = run.res.length;
      shell('<div class="row" style="gap:8px;align-items:center;margin-bottom:6px"><button class="ib" data-tr="stop">End run</button><b style="flex:1">Daily run &middot; ' + wins + (wins === 1 ? ' win' : ' wins') + ' &middot; ' + esc(C.names[x.game]) + '</b></div><div id="trg"></div><div id="trn"></div>');
      back = hold(x.keys); const gh = host.querySelector('#trg'); let answered = false;
      stopG = g.mount(gh, x.item, res => {
        if (answered || !alive) return; answered = true; if (back) { back(); back = null; }
        run = H.runAnswer(run, !!(res && (res.ok != null ? res.ok : res.score >= 0.5)));
        if (!(res && res.ownNext)) host.querySelector('#trn').innerHTML = btn('next', run.over ? 'See result' : 'Next', 1);
        return nx;
      });
      gh.querySelectorAll('.fl-bar, #bs-ts, details, #bs-mp, select[data-md]').forEach(e => { e.style.display = 'none'; });   // the games' own mode and settings controls are off in the run
    };
    const end = () => {
      if (!alive) return; const r = H.finish(get(RUN, H.empty()), day, run.res), w = r.solved; put(RUN, r.rec);
      if (run.res.length) {
        if (r.xp > 0) { try { A().bus.emit('bs:roundEnd', { gameId: 'dailyrun', correct: w > 0, score: w / (w + 1), timeMs: BS._clock.now() - t0, itemId: 'dailyrun:' + day + ':' + (nr + 1), knobs: { run: true, start: run.start, wins: w, free: true } }); } catch (e) { } }   // only runs HomeJourney pays (not the first counted run, none past maxBonus): free-play pay
        if (r.filled) { try { const SC = root.Staircase; if (SC && SC.credit) SC.save(SC.credit(SC.load())); } catch (e) { } }   // the run fills today's journey step
      }
      shell('<h2 class="pbh">Daily run done</h2><div class="card" style="padding:12px;text-align:center"><div style="font-size:2em;font-weight:700">' + esc(H.runScore(w)) + '</div><div class="small">' + w + (w === 1 ? ' win' : ' wins') + ' in a row. ' + (r.retry ? 'No wins, so today\'s run is not counted. Try again.' : r.filled ? 'Today\'s journey step is filled.' : r.xp ? '+' + r.xp + ' XP for this free run.' : 'No more bonus XP today.') + '</div></div>' + runChart() + btn('again', r.filled || r.retry ? 'Play again' : 'Play again (bonus XP)', 1) + btn('leave', 'Done'));
    };
    host.onclick = ev => {
      const b = ev.target.closest('[data-tr]'); if (!b) return; const k = b.dataset.tr;
      if (k === 'next') return nx(); if (k === 'stop') return end(); if (k === 'again') return begin(); if (k === 'leave') return out();
    };
    const nx = () => { if (alive) run.over ? end() : step(); };
    begin();
    return () => { alive = false; clean(); host.onclick = null; };
  };

  /* ----- U7: the Board Sense part of the Progress screen ----- */
  const chart = (vals, lo, hi) => BS.kit && BS.kit.playout && vals.length ? '<div style="margin-top:6px">' + BS.kit.playout.svgLine(vals, { w: 320, h: 90, min: lo, max: hi }) + '<div class="small mute row" style="justify-content:space-between;max-width:320px"><span>' + Math.round(lo) + '</span><span>' + Math.round(hi) + '</span></div></div>' : '<div class="small mute" style="margin-top:6px">No data yet.</div>';
  const trialChart = () => { const h = history(); return h.length ? '<div class="card" style="padding:10px;margin:6px 0"><b>Earlier Monthly Trials</b>' + chart(h.map(x => x.total), 0, 100) + '<div class="small mute">' + h.map(x => new Date(x.t).toLocaleDateString() + ': ' + x.total + (x.real ? ' (rating ' + x.real + ')' : '')).slice(-4).join(' &middot; ') + '</div></div>' : ''; };   // the old Trial history stays readable
  const runChart = () => { const d = (get(RUN, null) || {}).days || {}, k = Object.keys(d).sort().slice(-30), v = k.map(x => d[x].best | 0); return '<div class="card" style="padding:10px;margin:6px 0"><b>Daily run</b> <span class="small mute">best run each day</span>' + (v.length ? chart(v, 0, Math.max(5, ...v)) + '<div class="small mute">Today: ' + (d[today()] ? d[today()].best + ' in a row' : 'not run yet') + '</div>' : '<div class="small mute" style="margin-top:6px">No run yet.</div>') + '</div>'; };
  const ratingChart = id => { const v = BS.rounds(id).map(x => x.r).filter(x => x != null).slice(-C.chartPoints); return v.length ? chart(v, Math.min(...v) - 20, Math.max(...v) + 20) : chart([]); };
  const calendar = st => {
    const now = BS._clock.now(), days = [], has = new Set(st.history), fz = new Set(st.frozen); for (let i = 34; i >= 0; i--) { const d = new Date(now); d.setDate(d.getDate() - i); days.push(BS.dayKey(d.getTime())); }   // last 5 weeks, oldest first
    return '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:3px;max-width:260px;margin-top:6px">' + days.map(k => '<i title="' + k + (has.has(k) ? ': card done' : fz.has(k) ? ': freeze' : '') + '" style="display:block;aspect-ratio:1;border-radius:3px;background:' + (has.has(k) ? 'var(--ok,#3a9)' : fz.has(k) ? '#5b8def' : 'rgba(128,128,128,.2)') + '"></i>').join('') + '</div>';
  };
  let pickId = null;
  const progressHtml = () => {
    const games = BS.list(), id = pickId && games.some(g => g.id === pickId) ? pickId : games[0] && games[0].id, s = status();
    let st = null; try { st = BS.cardStreak.state(); } catch (e) { }
    const mc = root.BSMotif && root.BSMotif.counts ? (() => { try { return root.BSMotif.counts(); } catch (e) { return null; } })() : null;
    return '<div class="card" style="margin:0"><b>Board Sense</b>' +
      (id ? '<div class="card" style="padding:10px;margin:6px 0"><label class="small">Practice rating: <select data-trp="1">' + games.map(g => '<option value="' + g.id + '"' + (g.id === id ? ' selected' : '') + '>' + esc(g.name) + '</option>').join('') + '</select></label> <b>' + BS.rating(id) + '</b>' + ratingChart(id) + '</div>' : '') +
      '<div class="small" style="margin:6px 2px">Practice ratings can dip when training gets harder. The Daily run line is your real progress.</div>' + runChart() + trialChart() +
      '<div class="small" style="margin:4px 2px">' + (s.open ? '<button class="pri" data-trs="1" style="width:100%;min-height:48px">Start the Daily run</button>' : '') + '</div>' +
      (st ? '<div class="card" style="padding:10px;margin:6px 0"><b>Card streak</b> <span class="small">now ' + st.count + ', longest ' + st.best + '</span>' + calendar(st) + '</div>' : '') +
      (mc ? '<div class="card" style="padding:10px;margin:6px 0"><b>Motif collection</b><div class="row small" style="gap:6px;flex-wrap:wrap;margin-top:6px">' + ['Learning', 'Solid', 'Automatic', 'Unshakeable', 'unseen'].map(k => '<span class="card" style="margin:0;padding:4px 10px">' + (k === 'unseen' ? 'Not seen yet' : k) + ' <b>' + (mc[k] || 0) + '</b></span>').join('') + '</div></div>' : '') + '</div>';
  };
  const mountProgress = el => {
    if (!el) return; const draw = () => { el.innerHTML = progressHtml(); el.onclick = ev => { if (ev.target.closest('[data-trs]')) { el.onclick = null; start(el, { onExit: draw }); } }; el.onchange = ev => { if (ev.target.dataset.trp) { pickId = ev.target.value; draw(); } }; };
    draw();
  };

  root.BSTrial = { status, history, start, item, plan, score, finish, setReal, progressHtml, mountProgress };
})(typeof window !== 'undefined' ? window : globalThis);
