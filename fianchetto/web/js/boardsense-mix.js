// Board Sense B6: interleaving mixer. Builds the round list of a Daily card. Pure.
// BoardSense.mix({ warmup: gameId, games: [gameIdA, gameIdB], rounds, due: [{ gameId, itemId, theme? }], rnd? }) -> [{ gameId, itemId?, slot (1 warm-up, 2 A, 3 B), warmup? }]
// Warm-up block first, then A and B in bursts of burstMin-burstMax with at least minSwitches switches; due items spread evenly through their game's rounds, never the same itemId twice in a row; tactic games never more than maxThemeRun of one theme in a row.
// Same rnd (e.g. BoardSense.rng(seed)) = same card. Self-check: tools/mix-test.js.
(function (root) {
  const BS = root.BoardSense; if (!BS) return;
  BS.addConfig('mix', { warmupRounds: 3, burstMin: 4, burstMax: 6, minSwitches: 2, maxThemeRun: 2, tacticGames: ['tactic', 'smart-tactics', 'spaced-tactics'] });
  BS.mix = function (o) {
    const C = BS.config.mix, rnd = o.rnd || Math.random, R = Math.max(0, o.rounds | 0), warm = Math.min(C.warmupRounds, R), N = R - warm;
    const games = (o.games || []).filter((g, i, a) => g && a.indexOf(g) === i).slice(0, 2), slotOf = g => (o.games || []).indexOf(g) + 2;
    const seq = []; for (let i = 0; i < warm; i++) seq.push({ gameId: o.warmup, slot: 1, warmup: true });
    if (N && games.length) {
      // k bursts: as many as keeps sizes in burstMin..burstMax, at least minSwitches+1 (sizes then shrink) when two games
      let k = 1;
      if (games.length > 1) { const lo = Math.ceil(N / C.burstMax), hi = Math.max(lo, Math.floor(N / C.burstMin)); k = Math.min(N, Math.max(C.minSwitches + 1, lo + Math.floor(rnd() * (hi - lo + 1)))); }
      const base = Math.floor(N / k), extra = N - base * k, bump = new Set(); while (bump.size < extra) bump.add(Math.floor(rnd() * k));
      for (let b = 0; b < k; b++) for (let n = base + (bump.has(b) ? 1 : 0); n > 0; n--) { const g = games[b % games.length]; seq.push({ gameId: g, slot: slotOf(g) }); }
    }
    // shortcut: if one theme is more than ~2/3 of the due items the cap cannot hold and it is broken last, fine for real mixes.
    // due items: ordered so no theme runs past maxThemeRun (most frequent theme first, so the rare ones break the runs), then spaced evenly over the game's rounds (warm-up game's warm-up rounds count too)
    const themed = new Set(C.tacticGames), seen = new Set(), want = {};
    (o.due || []).forEach(d => { if (!d || !d.itemId || seen.has(d.itemId)) return; seen.add(d.itemId); (want[d.gameId] = want[d.gameId] || []).push(d); });
    Object.keys(want).forEach(g => {
      const pos = seq.map((x, i) => x.gameId === g ? i : -1).filter(i => i >= 0), pool = want[g].map(d => ({ d, r: rnd() })).sort((a, b) => a.r - b.r).map(x => x.d).slice(0, pos.length), items = [], m = pool.length;
      while (pool.length) {
        const cnt = t => pool.filter(x => x.theme === t).length, last = items[items.length - 1], prev = items[items.length - 2], run = themed.has(g) && last && last.theme ? (prev && prev.theme === last.theme ? 2 : 1) : 0;
        const ok = pool.filter(x => !(run && x.theme === last.theme && run >= C.maxThemeRun));
        items.push(pool.splice(pool.indexOf((ok.length ? ok : pool).reduce((a, b) => themed.has(g) && b.theme && cnt(b.theme) > cnt(a.theme) ? b : a)), 1)[0]);
      }
      items.forEach((it, j) => { seq[pos[Math.floor((j + 0.5) * pos.length / m)]].itemId = it.itemId; });
    });
    return seq;
  };
})(typeof window !== 'undefined' ? window : globalThis);
