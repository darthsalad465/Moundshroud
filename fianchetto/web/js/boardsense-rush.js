// Board Sense Rush (Leif, Nov 17): a timed run on Square Vision, Threat Spotter, Flash & Rebuild and Ghost Piece. Ends at the time limit or at the strike limit; score and bests are saved on this device.
// Wraps BoardSense.play (each round is a normal round and emits roundEnd with knobs.rush = 1). Numbers: BoardSense.config.rush. No server, no AI.
(function () {
  const BS = window.BoardSense; if (!BS || !BS.play) return;
  const cfg = BS.addConfig('rush', { secs: 180, strikes: 3, top: 5, games: ['sight', 'threat', 'flash', 'ghost'], key: 'bs-rush' });
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const mem = {};
  const load = () => { try { const v = window.ChessApp.store.get(cfg.key, null); return v && typeof v === 'object' ? v : {}; } catch (e) { return mem.v || {}; } };
  const save = v => { mem.v = v; try { window.ChessApp.store.set(cfg.key, v); } catch (e) { } };
  const has = id => cfg.games.indexOf(id) >= 0;
  const best = id => (load()[id] || []).slice();   // [{ s, n, t }] best first
  /* add one run to a list: keep the top `n`, best score first (ties: newer first). Returns the new list and the place (0-based) or -1. */
  const addRun = (list, run, n) => { const l = list.concat([run]).sort((a, b) => b.s - a.s || b.t - a.t), i = l.indexOf(run); return { list: l.slice(0, n), place: i < n ? i : -1 }; };
  const record = (id, run) => { const all = load(), r = addRun(all[id] || [], run, cfg.top); all[id] = r.list; save(all); return r.place; };

  const start = (id, host, opts) => {
    const o = opts || {}, g = BS.list().find(x => x.id === id); if (!g || !has(id)) return null;
    host.innerHTML = '<div class="bs-rush"><div class="row" style="gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px"><b>Rush</b><span class="small" data-r="stat" aria-live="off"></span><span class="small mute" data-r="strikes"></span></div><div data-r="game"></div></div>';
    const stat = host.querySelector('[data-r="stat"]'), stk = host.querySelector('[data-r="strikes"]'), gh = host.querySelector('[data-r="game"]');
    const t0 = Date.now(), endAt = t0 + cfg.secs * 1000; let inner = null, child = null, timer = null, over = false, pts = 0, n = 0, bad = 0;
    const show = () => { const left = Math.max(0, Math.ceil((endAt - Date.now()) / 1000)); stat.textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') + ' left \u00b7 ' + Math.round(pts * 100) + ' points'; stk.textContent = 'Strikes ' + bad + ' of ' + cfg.strikes; if (!left) finish('Time!'); };
    const finish = why => {
      if (over) return; over = true; clearInterval(timer); if (inner) { inner(); inner = null; }
      const s = Math.round(pts * 100), prev = best(id), place = n ? record(id, { s, n, t: Date.now() }) : -1, top = prev.length ? prev[0].s : null;
      host.innerHTML = '<div class="card" style="padding:14px"><b>' + esc(why) + '</b><div style="margin:8px 0">' + esc(g.name) + ' Rush: <b>' + s + ' points</b> in ' + n + ' round' + (n === 1 ? '' : 's') + '.' + (place === 0 && n ? ' <b>New best.</b>' : place > 0 ? ' Top ' + (place + 1) + '.' : '') + (top != null && place !== 0 ? ' Your best is ' + top + '.' : '') + '</div><div class="row" style="gap:8px"><button class="pri" data-r="again">Rush again</button><button class="ib" data-r="exit">Done</button></div></div>';
      host.onclick = e => { const b = e.target.closest('[data-r]'); if (!b) return; if (b.dataset.r === 'again') { host.onclick = null; child = start(id, host, o); } else if (b.dataset.r === 'exit') { host.onclick = null; host.innerHTML = ''; if (o.onExit) o.onExit(); } };
    };
    inner = BS.play(id, gh, { knobs: { rush: 1 }, onExit: () => { if (!over) finish('Stopped'); }, onRound: out => { if (over) return ''; n++; pts += out.score || 0; if (!out.ok) bad++; show(); if (bad >= cfg.strikes) setTimeout(() => finish('Out of strikes'), 900); return ''; } });
    timer = setInterval(show, 500); show();
    return () => { over = true; clearInterval(timer); if (inner) { inner(); inner = null; } if (child) child(); host.onclick = null; };
  };
  BS.rush = { start, best, has, addRun, config: cfg };
})();
