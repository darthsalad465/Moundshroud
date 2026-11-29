// Board Sense B4: shared SM-2 spaced-repetition scheduler. Any game (or a non-Board-Sense source, e.g. own-games problem sets) registers reviewable items by plain string ids.
// BoardSense.sched: add(gameId, itemId, data?, update?), record(itemId, grade 'again'|'hard'|'good'|'easy'), due(gameId, limit), dueCount(gameId), gradeOf(ok, ms, gameId), median(gameId), get(itemId).
// Listens to bs:roundEnd for registered items: wrong = again, slower than slowMs = hard, under half the game's median solve time = easy, else good. The core Leitner queue (BoardSense.due) is separate.
// Own store key bs-sched; no store = in memory. Self-check: tools/sched-test.js.
(function (root) {
  const BS = root.BoardSense; if (!BS) return;
  BS.addConfig('sched', { startEf: 2.5, minEf: 1.3, againMs: 600000, slowMs: 15000, easyFactor: 0.5, minTimes: 5, keepTimes: 50 });   // again = due again in 10 min; median needs minTimes solves of that game
  const KEY = 'bs-sched', C = () => BS.config.sched, GR = { again: 1, hard: 3, good: 4, easy: 5 }, DAY = 864e5;
  let st = null;
  const A = () => root.ChessApp, load = () => { if (!st) { try { st = A() && A().store && A().store.get(KEY, null); } catch (e) { } if (!st || !st.items || !st.times) st = { items: {}, times: {} }; } return st; };
  const save = () => { try { A() && A().store && A().store.set(KEY, st); } catch (e) { } };
  const now = () => BS._clock.now();
  const median = g => { const a = (load().times[g] || []); if (a.length < C().minTimes) return null; const s = a.slice().sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
  const gradeOf = (ok, ms, g) => { if (!ok) return 'again'; const K = C(), m = median(g); return ms > K.slowMs ? 'hard' : m != null && ms < m * K.easyFactor ? 'easy' : 'good'; };
  const add = (g, id, data, upd) => { const s = load(); if (!g || !id) throw new Error('sched.add needs gameId and itemId'); if (!s.items[id]) { s.items[id] = { gameId: String(g), itemId: String(id), data: data == null ? null : data, n: 0, ef: C().startEf, ivl: 0, due: now(), last: null }; save(); } else if (upd && data != null) { s.items[id].data = data; save(); } return s.items[id]; };   // upd: an existing item gets the new data, its progress stays
  /* SM-2: again resets the run (EF untouched, back in againMs); else EF += 0.1 - (5-q)(0.08+(5-q)0.02), floor minEf; interval 1, 6, then previous x EF (days) */
  const record = (id, grade) => {
    const q = GR[grade]; if (!q) throw new Error('grade must be again, hard, good or easy'); const it = load().items[id]; if (!it) return null;
    if (q === 1) { it.n = 0; it.ivl = 0; it.due = now() + C().againMs; } else {
      it.ef = Math.max(C().minEf, it.ef + 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)); it.n++;
      it.ivl = it.n === 1 ? 1 : it.n === 2 ? 6 : Math.round(it.ivl * it.ef); it.due = now() + it.ivl * DAY;
    }
    it.last = grade; save(); return it;
  };
  const due = (g, limit) => { const t = now(), a = Object.values(load().items).filter(i => i.gameId === g && i.due <= t).sort((x, y) => x.due - y.due); return limit > 0 ? a.slice(0, limit) : a; };
  const dueCount = g => due(g).length;
  const onRound = e => {
    if (!e || !e.gameId) return; const s = load(), ok = !!e.correct, ms = e.timeMs, it = s.items[e.itemId];
    const gr = it && it.gameId === e.gameId ? gradeOf(ok, ms, e.gameId) : null;   // graded against the median from before this round
    if (ok && ms != null) { const a = s.times[e.gameId] = (s.times[e.gameId] || []).concat(ms); if (a.length > C().keepTimes) a.splice(0, a.length - C().keepTimes); save(); }
    if (gr) record(e.itemId, gr);
  };
  try { const bus = root.ChessApp && root.ChessApp.bus; if (bus && bus.on) bus.on('bs:roundEnd', onRound); else if (root.addEventListener) root.addEventListener('load', () => { try { root.ChessApp.bus.on('bs:roundEnd', onRound); } catch (e) { } }); } catch (e) { }
  const all = g => Object.values(load().items).filter(i => i.gameId === g);   // every item of a game, due or not (read-only)
  BS.sched = { add, record, due, dueCount, all, gradeOf, median, get: id => load().items[id], _reset: () => { st = { items: {}, times: {} }; save(); } };
})(typeof window !== 'undefined' ? window : globalThis);
