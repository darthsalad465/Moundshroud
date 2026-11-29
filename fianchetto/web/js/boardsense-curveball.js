// Board Sense: Curveball (job 6), a mode on Spaced Tactics. When a theme has become automatic (fast and nearly always right), 1 puzzle in 5 of that
// theme is swapped for a curveball: the familiar motif move is still good, but another move is clearly better (or mates). Never labelled, never warned.
// The positions come from web/data/curveballs.json, made once by: node tools/engine-scan.js tools/scan-filters/curveball.js web/data/curveballs.json
// No JSON (no server, file missing) = the mode is never eligible and nothing else changes. Self-check: tools/curveball-test.js.
(function (root) {
  const BS = root.BoardSense; if (!BS) return;
  BS.addConfig('curveball', {
    fastMs: 6000, minSuccess: 0.9, minSolves: 10, window: 20,       // automatic: median of the last 10 correct solves under fastMs AND success over the last 20 above minSuccess
    goodCp: 200, marginCp: 150,                                     // scan: the familiar move is still +200, another move is 150 cp better (or mates / mates faster)
    scanDepth: 12, scanMs: 1500, multipv: 3,                        // scan: engine settings
    variants: false,                                                // scan: also try positions with one enemy piece removed (Leif decides after the scan)
    noRepeatDays: 30, comeBackMs: 600000, familiarScore: 0.5,      // a curveball is not served twice inside noRepeatDays; a familiar-move round comes back in 10 min
    dataUrl: '/web/data/curveballs.json', minServed: 1               // stats panel: themes with at least this many curveballs are listed
  });
  BS.addConfig('tactic', { modes: { curveball: { rate: 0.2 } } });
  const CF = () => BS.config.curveball;
  if (!BS.tacticModes || !BS.kit) return;
  const TM = BS.tacticModes, esc = BS.kit.esc;

  /* ---------- small state: which themes are automatic (to fire the flip events once), which curveballs were served ---------- */
  const KEY = 'bs-curveball', memSt = { auto: {}, served: {} };
  const getSt = () => { try { const s = root.ChessApp && root.ChessApp.store && root.ChessApp.store.get(KEY, null); if (s && s.auto && s.served) return s; } catch (e) { } return memSt; };
  const putSt = s => { try { if (root.ChessApp && root.ChessApp.store) root.ChessApp.store.set(KEY, s); else if (s !== memSt) { memSt.auto = s.auto; memSt.served = s.served; } } catch (e) { } };
  const emit = (n, d) => { try { root.ChessApp && root.ChessApp.bus && root.ChessApp.bus.emit(n, d); } catch (e) { } };
  let bank = null, forced = {}, seq = 0, startAt = null, nowFn = () => Date.now();
  const clock = () => BS._clock.now();

  /* ---------- the automatic rule (pure) ---------- */
  const med = a => { const s = a.slice().sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
  const automatic = (theme, rounds) => {
    const K = CF(), rs = (rounds || BS.rounds('tactic')).filter(r => r.knobs && r.knobs.theme === theme && !r.knobs.curveball);   // curveball rounds do not count either way
    const solves = rs.filter(r => r.ok && r.ms != null).slice(-K.minSolves); if (solves.length < K.minSolves) return false;
    const last = rs.slice(-K.window);
    return med(solves.map(r => r.ms)) < K.fastMs && last.reduce((s, r) => s + (r.ok ? 1 : 0), 0) / last.length > K.minSuccess;
  };
  const isAuto = theme => theme in forced ? !!forced[theme] : automatic(theme);
  /* call after a round: fires bs:themeAutomatic / bs:themeNotAutomatic once per flip; returns 'on' | 'off' | null */
  const track = (theme, rounds) => {
    const st = getSt(), now = automatic(theme, rounds), was = !!st.auto[theme]; if (now === was) return null;
    st.auto[theme] = now; putSt(st); emit(now ? 'bs:themeAutomatic' : 'bs:themeNotAutomatic', { theme }); return now ? 'on' : 'off';
  };
  const noteRound = e => { if (e && e.gameId === 'tactic' && e.knobs && e.knobs.theme) track(e.knobs.theme); };
  try { const bus = root.ChessApp && root.ChessApp.bus; if (bus && bus.on) bus.on('bs:roundEnd', noteRound); else if (root.addEventListener) root.addEventListener('load', () => { try { root.ChessApp.bus.on('bs:roundEnd', noteRound); } catch (e) { } }); } catch (e) { }

  /* ---------- the bank (web/data/curveballs.json); missing = no curveballs ---------- */
  const okItem = x => x && x.theme && x.fen && x.best && x.familiar && x.best !== x.familiar;
  try { fetch(CF().dataUrl).then(r => r.ok ? r.json() : null).then(j => { const a = j && (Array.isArray(j) ? j : j.items); if (Array.isArray(a)) bank = a.filter(okItem); }).catch(() => { }); } catch (e) { }
  const itemKey = x => x.base + '|' + x.fen + '|' + x.familiar;
  const fresh = (theme) => { const st = getSt(), lim = CF().noRepeatDays * 864e5, t = clock(); return (bank || []).filter(x => x.theme === theme && !(st.served[itemKey(x)] > t - lim)); };

  /* ---------- the tactic mode ---------- */
  const mode = {
    id: 'curveball', comeBackMs: CF().comeBackMs,
    eligible: (ts, puzzle) => !!(bank && bank.length && puzzle && puzzle.t && bank.some(x => x.theme === puzzle.t) && isAuto(puzzle.t)),
    swap(puzzle, rnd) {
      const c = fresh(puzzle.t); if (!c.length) return null;
      const x = c[Math.floor(rnd() * c.length) % c.length], st = getSt(); st.served[itemKey(x)] = clock(); putSt(st);
      return Object.assign({}, puzzle, { id: x.base || puzzle.id, t: x.theme, f: x.fen, s: [x.best], v: x.bestLine && x.bestLine.length ? x.bestLine.slice() : [x.best], x: x.best, g: [], cb: x });
    },
    score(item, uci, ply) {
      if (ply !== 0) return null;                                    // after the first move: the normal line check
      const cb = item && item.p && item.p.cb; if (!cb) return null;
      const hit = uci === cb.best ? 'best' : uci === cb.familiar ? 'familiar' : 'miss';
      item.cbHit = { hit, ms: startAt == null ? null : nowFn() - startAt, seq };
      return hit === 'best' ? 1 : hit === 'familiar' ? CF().familiarScore : 0;
    }
  };
  TM.register(mode);
  /* the kit's knobs give { mode, theme, base }; Curveball adds { curveball, hit, firstMoveMs } (chained, so other modes keep theirs) */
  const knobs0 = TM.knobs;
  TM.knobs = (item, base) => {
    const k = knobs0(item, base); if (!item || item.mode !== 'curveball') return k;
    const h = item.cbHit && item.cbHit.seq === seq ? item.cbHit : null;
    return Object.assign(k, { curveball: true, hit: h ? h.hit : 'miss', firstMoveMs: h ? h.ms : null });
  };

  /* ---------- stats panel: per theme, curveball hit rate (best / served) and median time before the first move ---------- */
  const stats = rounds => {
    const by = {}; (rounds || BS.rounds('tactic')).forEach(r => { const k = r.knobs; if (!k || !k.curveball || !k.theme) return; const o = by[k.theme] || (by[k.theme] = { n: 0, best: 0, familiar: 0, ms: [] }); o.n++; if (k.hit === 'best') o.best++; else if (k.hit === 'familiar') o.familiar++; if (k.firstMoveMs != null) o.ms.push(k.firstMoveMs); });
    const out = {}; Object.keys(by).forEach(t => { const o = by[t]; out[t] = { n: o.n, best: o.best, familiar: o.familiar, rate: o.best / o.n, medianMs: o.ms.length ? med(o.ms) : null }; }); return out;
  };
  TM.addPanel('curveball', el => {
    seq++; startAt = nowFn();                                         // a new puzzle was just mounted: the clock for "time before the first move" starts here
    const st = stats(), ts = Object.keys(st).filter(t => st[t].n >= CF().minServed).sort(); if (!ts.length) { el.style.display = 'none'; return; }
    el.innerHTML = '<div class="small mute" style="margin-bottom:2px">Curveballs</div><table class="small" style="border-collapse:collapse">' + ts.map(t => '<tr><td style="padding:0 10px 0 0">' + esc(t) + '</td><td style="padding:0 10px 0 0">' + Math.round(st[t].rate * 100) + '% best (' + st[t].best + '/' + st[t].n + ')</td><td>' + (st[t].medianMs != null ? 'first move after ' + (st[t].medianMs / 1000).toFixed(1) + ' s' : '') + '</td></tr>').join('') + '</table>';
  });

  BS.curveball = {
    automatic, track, isAuto, stats, mode, itemKey,
    _setBank: a => { bank = a ? a.filter(okItem) : null; }, _force: (t, v) => { if (v == null) delete forced[t]; else forced[t] = !!v; },
    _start: () => { seq++; startAt = nowFn(); }, set _now(f) { nowFn = f; },
    _reset: () => { forced = {}; bank = null; memSt.auto = {}; memSt.served = {}; seq = 0; startAt = null; TM._reset(); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
