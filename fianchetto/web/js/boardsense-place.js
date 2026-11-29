// Board Sense B3 placement: the first time a game opens it offers an optional "entrance trial" (about 10 rounds, step 400 points halving each round).
// The result sets the player's rating (high rd) and the B1 level. Skippable, retake from the game's header. No XP, no round log.
//   BoardSense.place: eligible(id), shouldOffer(id), offered(id), status(id), start(id) -> state, answer(state, ok), finish(state) -> { rating, rd, level, label }, skip(id), label(id), run(id, host, opts, done)
(function (root) {
  const BS = root.BoardSense; if (!BS) return;
  const C = BS.addConfig('place', {
    auto: false,                                              // Leif Nov 6: no trial pop-up on first open; new players start low (core.start) and swing fast (high rd)
    rounds: 10, step: 400, rd: 200,                          // trial rounds; first rating step (halves each round); rating deviation after the trial (high = still learning)
    exclude: ['vis', 'tactic'],                               // games that skip placement (own rung / puzzle ratings); games without B1 level state skip as well
    labels: ['Beginner', 'Novice', 'Club', 'Strong', 'Expert']   // plain level label, lowest to highest, used while no rank system exists
  });
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const game = id => BS.list().find(g => g.id === id);
  const place = d => d.place || (d.place = {});
  const eligible = id => { const g = game(id); return !!g && BS.b1On(g) && C.exclude.indexOf(id) < 0; };
  const status = id => (BS._load().place || {})[id] || null;
  const offered = id => !!status(id);
  const shouldOffer = id => { if (!eligible(id) || offered(id)) return false; const a = BS._load().ratings[id]; return !(a && a.n > 0); };   // a player with rounds already has a rating worth keeping
  const bounds = g => [BS.diff(g, 1), BS.diff(g, g.levels)];
  const start = id => { const g = game(id), r = BS.diff(g, Math.round(g.levels / 2)); return { id, r, step: C.step, n: 0, done: false, level: BS.startLevel(g, r), finished: false }; };
  /* up on right, down on wrong; the step halves; stays inside the game's easiest and hardest level */
  const answer = (s, ok) => {
    if (s.done) return s; const g = game(s.id), b = bounds(g);
    s.r = Math.max(b[0], Math.min(b[1], s.r + (ok ? s.step : -s.step))); s.step /= 2; s.n++; s.level = BS.startLevel(g, s.r); s.done = s.n >= C.rounds; return s;
  };
  const label = id => { const g = game(id), l = C.labels, lv = BS.getKnobs(id).level || 1; return l[Math.min(l.length - 1, Math.floor((lv - 1) / g.levels * l.length))]; };
  const finish = s => {
    BS.seed(s.id, s.r, C.rd, s.level);
    const d = BS._load(); place(d)[s.id] = { t: BS._clock.now(), skipped: false, r: Math.round(s.r), level: s.level }; BS._save(d);
    if (!s.finished) { s.finished = true; try { root.Progression && root.Progression.collect && root.Progression.collect('placement', s.id); } catch (e) { } }
    return { rating: BS.rating(s.id), rd: C.rd, level: s.level, label: label(s.id) };
  };
  const skip = id => { const d = BS._load(); place(d)[id] = { t: BS._clock.now(), skipped: true }; BS._save(d); };

  /* ----- screens ----- */
  const card = h => '<div class="card" style="margin:10px 0;padding:12px">' + h + '</div>';
  const head = (g, back) => '<div class="bs-top row" style="gap:8px;align-items:center;margin-bottom:8px">' + (back ? '<button class="ib" data-pl="exit">&larr; Back</button>' : '') + '<b style="flex:1">' + esc(g.icon) + ' ' + esc(g.name) + ' &middot; entrance trial</b></div>';
  /* the offer, the trial and the result in host; done() is called by "Start playing" (or Skip) */
  const run = (id, host, opts, done) => {
    const g = game(id); let cleanup = null, alive = true, s = null;
    const back = !!(opts && opts.onExit);                     // Back only where the caller has somewhere to go (classroom / school frames have none)
    const stop = () => { if (cleanup) { try { cleanup(); } catch (e) { } cleanup = null; } };
    const offer = () => { host.innerHTML = head(g, back) + card('<b>Find your starting level</b><div class="small mute" style="margin:4px 0 8px">About ' + C.rounds + ' rounds. The first ones are medium; each answer moves the next round up or down. You can skip it and start at the default.</div><button class="pri" data-pl="go">Start the trial</button> <button class="ib" data-pl="skip">Skip</button>'); };
    const round = () => {
      stop(); if (!alive) return;
      const seed = Math.floor(Math.random() * 4294967296), it = g.make(s.level, BS.rng(seed), seed);
      host.innerHTML = head(g, back) + '<div class="small mute">Round ' + (s.n + 1) + ' of ' + C.rounds + '</div><div class="bs-body"></div><div class="bs-res"></div>';
      let answered = false;
      cleanup = g.mount(host.querySelector('.bs-body'), it, r => {
        if (answered || !alive) return; answered = true; const ok = !!(r && r.ok); answer(s, ok);
        if (s.done) return result();
        host.querySelector('.bs-res').innerHTML = card('<b>' + (ok ? 'Correct' : 'Not this time') + '</b> <button class="pri" data-pl="next" style="margin-left:8px">Next</button>');
      });
    };
    const result = () => {
      stop(); const o = finish(s);
      host.innerHTML = head(g, back) + card('<b>Your starting point: ' + esc(o.label) + '</b><div class="small mute" style="margin:4px 0 8px">Rating ' + o.rating + ' &middot; level ' + o.level + ' of ' + g.levels + '. The game keeps adjusting as you play.</div><button class="pri" data-pl="play">Start playing</button>');
    };
    host.onclick = e => {
      const b = e.target.closest('[data-pl]'); if (!b) return; const k = b.dataset.pl;
      if (k === 'go') { s = start(id); round(); } else if (k === 'next') round();
      else if (k === 'skip') { skip(id); alive = false; done(); } else if (k === 'play') { alive = false; host.onclick = null; done(); }
      else if (k === 'exit') { alive = false; stop(); host.onclick = null; host.innerHTML = ''; opts.onExit(); }
    };
    if (opts && opts.retake) { s = start(id); round(); } else offer();
    return () => { alive = false; stop(); host.onclick = null; };
  };

  BS.hooks.beforeStart.push((id, host, opts, go) => C.auto && shouldOffer(id) ? run(id, host, opts, go) : null);
  BS.hooks.topBar.push(id => eligible(id) ? '<button class="ib" data-bs="retake">Retake placement</button>' : '');
  BS.hooks.click.push((name, id, host, opts, stopRun) => { if (name === 'retake' && eligible(id)) { stopRun(); const back = () => BS.play(id, host, opts); run(id, host, { retake: true, onExit: back }, back); } });
  BS.place = { eligible, shouldOffer, offered, status, start, answer, finish, skip, label, run };
})(typeof window !== 'undefined' ? window : globalThis);
