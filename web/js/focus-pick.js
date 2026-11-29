// Focus mode's chooser: which element is "the page" (focus.js shows only that element). No page code here, so
// tests/focus-pick-test.js runs it in Node.
//   cands: [{ mark: 'read'|'full'|'', visible, area, scrolls }] measured by focus.js inside the front page.
//   1. A visible marked element (data-focus) wins; of several, the largest.
//   2. Otherwise the largest visible element that scrolls, if it covers at least 35% of the screen.
//   3. Otherwise null: focus.js uses the front page itself.
const FocusPick = (() => {
  const MIN_SHARE = 0.35;
  const BLOCKERS = ['pfocus', 'page-fs-on', 'term-fs-on', 'cd-fs-on', 'cs-max'];
  const best = list => list.reduce((b, c) => (!b || c.c.area > b.c.area ? c : b), null);
  function choose(cands, vw, vh) {
    const all = (cands || []).map((c, i) => ({ c, i })).filter(x => x.c && x.c.visible && x.c.area > 0);
    const marked = best(all.filter(x => x.c.mark === 'read' || x.c.mark === 'full'));
    if (marked) return { i: marked.i, layout: marked.c.mark };
    const scroller = best(all.filter(x => x.c.scrolls && x.c.area >= MIN_SHARE * vw * vh));
    return scroller ? { i: scroller.i, layout: 'auto' } : null;
  }
  /* a page with its own full screen or focus on: focus mode stays out of its way (one exit control at a time) */
  const blocked = classList => BLOCKERS.some(c => Array.from(classList || []).includes(c));
  return { choose, blocked, BLOCKERS };
})();
if (typeof module !== 'undefined') module.exports = FocusPick;
