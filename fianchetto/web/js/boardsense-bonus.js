// Board Sense B7: bonus rounds for the Daily card. Pure, no store.
// BoardSense.bonus: state() -> fresh per-card state; roll(state, i, total, rnd) -> bool (i = 0-based round index; mutates state); bonusXp (x1.25 XP on a bonus round), scoreMult (x2, shown score only).
// 10% per round, never two in a row, at most config max per card, one guaranteed by the start of the last third. Self-check: tools/bonus-test.js.
(function (root) {
  const BS = root.BoardSense; if (!BS) return;
  BS.addConfig('bonus', { chance: 0.1, max: 4 });
  const C = () => BS.config.bonus;
  BS.bonus = {
    bonusXp: 1.25, scoreMult: 2,
    state: () => ({ count: 0, last: -2 }),
    roll(s, i, total, rnd) {
      if (s.count >= C().max || s.last === i - 1) return false;
      const hit = (s.count === 0 && i >= Math.floor(total * 2 / 3)) || (rnd || Math.random)() < C().chance;
      if (hit) { s.count++; s.last = i; }
      return hit;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
