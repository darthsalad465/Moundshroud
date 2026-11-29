// Board Sense P8: Ghost race for the sprint modes (Square Vision, Threat Spotter). Numbers: BoardSense.config.race. Self-check: tools/race-test.js.
// BoardSense.race: runs(gameId), save(gameId, run), pick(runs, v, now) -> best run of variant v from 28-35 days ago, else first ever, else null;
//   at(log, t) -> ghost points at t ms; result(mine, ghost) -> { win, margin }; end(gameId, v, log, ghost, now) saves the run, fires bs:ghostBeaten on a win;
//   live(gameId, v, el) -> { mark(points), draw(), finish() -> html } draws a see-through ghost bar beside the live bar. A run = { at, v, final, log: [[ms, points]] }.
(function (root) {
  const BS = root.BoardSense; if (!BS) return;
  const C = BS.addConfig('race', { fromDays: 28, toDays: 35, keep: 80, tickMs: 250 });
  const A = () => root.ChessApp, mem = {}, D = 864e5, r2 = x => Math.round(x * 100) / 100;
  const runs = id => { try { return A().store.get('bs-race:' + id, []); } catch (e) { return mem[id] || []; } };
  const save = (id, run) => {
    let l = runs(id).concat([run]); if (l.length > C.keep) l = [l[0]].concat(l.slice(l.length - C.keep + 1));   // the first ever run stays: it is the fallback ghost
    try { A().store.set('bs-race:' + id, l); } catch (e) { mem[id] = l; } return l;
  };
  const pick = (all, v, now) => {
    const mine = all.filter(r => r.v === v), win = mine.filter(r => now - r.at >= C.fromDays * D && now - r.at <= C.toDays * D);
    if (win.length) return win.reduce((b, r) => r.final > b.final ? r : b);
    return mine.length ? mine.reduce((b, r) => r.at < b.at ? r : b) : null;
  };
  const at = (log, t) => { let p = 0; for (const [ms, v] of log) { if (ms > t) break; p = v; } return p; };
  const result = (mine, ghost) => ({ win: mine > ghost, margin: r2(mine - ghost) });
  const end = (id, v, log, ghost, now) => {
    const final = log.length ? log[log.length - 1][1] : 0; save(id, { at: now, v, final, log });
    if (!ghost) return null;
    const r = result(final, ghost.final);
    if (r.win) try { A() && A().bus && A().bus.emit('bs:ghostBeaten', { gameId: id, v, final, ghost: ghost.final, margin: r.margin }); } catch (e) { }
    return r;
  };
  const live = (id, v, el) => {
    const ghost = pick(runs(id), v, Date.now()), t0 = Date.now(), log = []; let pts = 0;
    const bar = (p, top, op) => '<div style="height:8px;margin:2px 0;border-radius:4px;background:#38f;opacity:' + op + ';width:' + Math.max(0, p / top * 100) + '%"></div>';
    const draw = () => {
      if (!el) return; if (!ghost) { el.innerHTML = '<div class="small mute">First try here: it becomes your ghost.</div>'; return; }
      const g = at(ghost.log, Date.now() - t0), top = Math.max(ghost.final, pts, 1);
      el.innerHTML = '<div class="small mute" title="Ghost: your sprint from ' + new Date(ghost.at).toLocaleDateString() + '">You ' + r2(pts) + ' · ghost ' + r2(g) + '</div>' + bar(pts, top, 1) + bar(g, top, 0.35);
    };
    const tk = setInterval(() => { if (el && !el.isConnected) clearInterval(tk); else draw(); }, C.tickMs);
    draw();
    return {
      mark(p) { pts = p; log.push([Date.now() - t0, p]); draw(); },
      draw,
      finish() {
        clearInterval(tk); const r = end(id, v, log, ghost, Date.now()); if (el) el.innerHTML = '';
        return r ? ' <b>' + (r.win ? 'You beat your ghost by ' + r.margin : r.margin ? 'Your ghost won by ' + -r.margin : 'A tie with your ghost') + '.</b>' : ' <span class="mute">Saved as your ghost.</span>';
      }
    };
  };
  BS.race = { runs, save, pick, at, result, end, live };
})(typeof window !== 'undefined' ? window : globalThis);
