// Board Sense B5: automaticity tracker per theme, for every game that reports knobs.theme in bs:roundEnd (curveball rounds excluded). Lifted from Curveball's rule.
// Automatic = median of the last minSolves correct solves under fastMs AND success over the last window attempts >= minSuccess. Once automatic it is dropped only after dropAfter attempts outside the rule.
// Fires bs:themeAutomatic / bs:themeNotAutomatic { theme, gameId } once per flip, except for games in quietGames (Curveball already fires those for 'tactic'). Own key bs-auto. Self-check: tools/auto-test.js.
// BoardSense.auto: isAuto(theme), stats(theme) { n, rate, medianMs, auto, outside }, outside(theme), list(), track(theme, ok, ms, gameId).
(function (root) {
  const BS = root.BoardSense; if (!BS) return;
  BS.addConfig('auto', { fastMs: 6000, minSuccess: 0.9, minSolves: 10, window: 20, dropAfter: 10, quietGames: ['tactic'] });
  const KEY = 'bs-auto', C = () => BS.config.auto; let st = null;
  const A = () => root.ChessApp, load = () => { if (!st) { try { st = A() && A().store && A().store.get(KEY, null); } catch (e) { } if (!st || typeof st !== 'object') st = {}; } return st; };
  const save = () => { try { A() && A().store && A().store.set(KEY, st); } catch (e) { } };
  const med = a => { const s = a.slice().sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
  const T = t => load()[t] || (st[t] = { r: [], c: [], auto: false, out: 0 });   // r: last window attempts (1/0), c: ms of the last minSolves correct solves
  const meets = t => { const K = C(); return t.c.length >= K.minSolves && med(t.c) < K.fastMs && t.r.reduce((s, x) => s + x, 0) / t.r.length >= K.minSuccess; };
  const track = (theme, ok, ms, gameId) => {
    const K = C(), t = T(theme); t.r.push(ok ? 1 : 0); if (t.r.length > K.window) t.r.shift();
    if (ok && ms != null) { t.c.push(ms); if (t.c.length > K.minSolves) t.c.shift(); }
    const m = meets(t), was = t.auto; t.out = m ? 0 : t.out + 1;
    if (!was && m) t.auto = true; else if (was && t.out >= K.dropAfter) { t.auto = false; t.out = 0; }
    save();
    if (t.auto !== was && !K.quietGames.includes(gameId)) { try { A() && A().bus && A().bus.emit(t.auto ? 'bs:themeAutomatic' : 'bs:themeNotAutomatic', { theme, gameId }); } catch (e) { } }
    return t.auto;
  };
  const onRound = e => { if (e && e.knobs && e.knobs.theme && !e.knobs.curveball) track(e.knobs.theme, !!e.correct, e.timeMs, e.gameId); };
  try { const bus = root.ChessApp && root.ChessApp.bus; if (bus && bus.on) bus.on('bs:roundEnd', onRound); else if (root.addEventListener) root.addEventListener('load', () => { try { root.ChessApp.bus.on('bs:roundEnd', onRound); } catch (e) { } }); } catch (e) { }
  BS.auto = {
    track, isAuto: t => !!(load()[t] && st[t].auto), outside: t => load()[t] ? st[t].out : 0, list: () => Object.keys(load()),
    stats: t => { const x = load()[t]; return x ? { n: x.r.length, rate: x.r.reduce((s, v) => s + v, 0) / x.r.length, medianMs: x.c.length ? med(x.c) : null, auto: x.auto, outside: x.out } : { n: 0, rate: 0, medianMs: null, auto: false, outside: 0 }; },
    _reset: () => { st = {}; save(); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
