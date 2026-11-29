// Ranks what to fix in a linked book by the red lines each fix could turn green. Pure: reads the link result, changes nothing, links nothing.
// Every gain is an UPPER bound (the header says "at least"; the card says "About N", Leif's wording, Nov 13). Used by the book reader (Next to check, the header chip).
(function (root) {
  // target: share of lines that counts as done; order: 'size' (biggest first) or 'page', the default of the reader's order button; half: true puts "(often about half)" into the card sentence (set from the calibration, docs/BOOK-PIPELINE.md); ownerKinds: context kinds that belong to the diagram before them
  const CFG = { target: 0.9, order: 'size', half: false, ownerKinds: ['start', 'example'] };
  const bound = (n, cfg) => 'About ' + n + ' line' + (n === 1 ? '' : 's') + ((cfg || CFG).half ? ' (often about half)' : '') + (n === 1 ? ' hangs' : ' hang') + ' on it.';
  // one rule for the percent: a line counts when it is ok, or when it is not a bare square, a mentioned move or a lone move (ctx null included)
  const counted = r => r.ok || !(r.square || r.mention || r.lone);
  // res = BookCompile.compile result; pos = { src: { unsureSq, fixes } } (the reader's posFile); cfg overrides CFG; cfg.rok = { "block:offset": 1 } runs the user marked "Looks right" (not counted)
  // shortcut: ctx ids follow page order only when no diagram was read ahead (aheadAt gives it an early id), so owner[] can be unset for a copy and its runs fall into a stretch; upgrade when a bench shows it matters.
  // shortcut: gains overcount: a fixed board still leaves lines that fail on a misread move, lines under a wrongly paired solution, side lines that break a stretch, and a fix can turn a green line red (not subtracted). "N fixes" is therefore a lower bound; the ceiling in toTarget.best is real.
  function rank(res, pos, cfg) {
    cfg = Object.assign({}, CFG, cfg); pos = pos || {}; const rok = cfg.rok || {};
    const owner = [], okN = {}, red = {}, men = {}, items = []; let denom = 0, ok = 0, cur = null;
    res.ctxs.forEach((c, i) => { const ow = c.kind === 'fig' ? (c.of == null ? (c.fig ? i : null) : owner[c.of]) : cfg.ownerKinds.includes(c.kind) && i > 0 && (c.fen0 || c.prev) ? owner[i - 1] : null; owner[i] = ow == null ? null : ow; });
    // a context with no board and no previous line (a key entry, a solutions header) belongs to no diagram: its lines are a stretch, not the diagram before it
    const close = () => { if (cur && cur.gain) items.push(cur); cur = null; };
    res.blocks.forEach((rb, bi) => rb.runs.forEach(r => {
      // calibration: a single numbered move with no board (mention.noBoard) is not a line, but it was an ok line before its diagram was hidden: it hangs on the diagram (shown in the gain, kept out of the percent)
      if (!counted(r)) { const o0 = r.ctx == null ? null : owner[r.ctx]; if (o0 != null && r.mention && r.mention.noBoard && !rok[bi + ':' + r.items[0].ms]) (men[o0] = men[o0] || []).push([bi, r.items[0].ms]); return; }
      denom++; if (r.ok) ok++;
      const o = r.ctx == null ? null : owner[r.ctx], numbered = r.items[0].num != null, said = rok[bi + ':' + r.items[0].ms];
      // a red line counts only when it died on its first move (or has no board at all): a later failure is a misread move, not a board. Unnumbered continuations count here (calibration: they were ok lines under the diagram); in a stretch only numbered lines count
      if (o != null) { close(); if (r.ok) { if (!r.userFig) okN[o] = (okN[o] || 0) + 1; } else if (!r.threat && !said && (r.needsFig || !r.bad || r.bad.i == null || r.bad.i === 0)) (red[o] = red[o] || []).push([bi, r.items[0].ms]); return; }
      if (r.ok) { close(); return; }
      if (!numbered || r.threat || said || !(r.needsFig || !r.bad || r.bad.i == null || r.bad.i === 0)) return;
      if (cur && cur.ctx !== r.ctx) close();   // a new context ends the stretch (the linker chains a run only inside one)
      if (!cur) cur = { kind: 'stretch', gain: 0, bi, ms: r.items[0].ms, ctx: r.ctx };
      cur.gain++;
    }));
    close();
    res.ctxs.forEach((c, i) => {
      if (owner[i] !== i) return;
      const p = pos[c.fig] || {}, fx = p.fixes || {}, unsure = (p.unsureSq || []).filter(s => fx[s] === undefined).length, lost = red[i] || [], mn = men[i] || [], dead = !okN[i];
      const gain = dead || unsure ? lost.length + mn.length : 0, nm = gain ? mn.length : 0;
      if (!gain && !unsure) return;
      const at = lost[0] || mn[0] || [c.bi != null ? c.bi : c.bi0 || 0, 0], why = !c.fen0 ? 'none' : unsure ? 'unsure' : 'move';
      items.push({ kind: 'fig', fig: c.fig, ctx: i, gain, men: nm, why, unsure, bi: at[0], ms: at[1] });
    });
    items.sort((a, b) => b.gain - a.gain || a.bi - b.bi || a.ms - b.ms);
    // a fixed item adds its gain to the lines linked and its converted mentions to the lines counted: it is worth gain - target * men
    const need = cfg.target * denom - ok; let sum = 0, g = 0, m = 0, fixes = 0;
    if (need > 0) for (const it of items) { if (sum >= need - 1e-9) break; sum += it.gain - cfg.target * (it.men || 0); g += it.gain; m += it.men || 0; fixes++; }
    return { items, denom, ok, pct: Math.round(100 * ok / Math.max(1, denom)), toTarget: need <= 1e-9 ? { reached: true, fixes: 0 } : sum >= need - 1e-9 ? { reached: true, fixes } : { reached: false, fixes, best: (ok + g) / Math.max(1, denom + m) } };
  }
  // Does a run flagged main really lie on its context's main line? The linker can rewrite a main line after a run linked to it (anchor()),
  // and the flag stays. True only when every board of the run is the main line's board at the same half-move (pieces and side to move).
  // The reader steps the main line for such a run and the run's own boards for any other (a click must never show another position than its text).
  const two = f => String(f).split(' ').slice(0, 2).join(' ');
  function onMain(run, ctx) {
    const m = ctx && ctx.main; if (!run || !run.main || !m || !m.fens || run.start == null) return false;
    const own = run.fens || [], n = own.length || (run.moves ? run.moves.length + 1 : 1);
    for (let j = 0; j < n; j++) { const f = m.fens[run.start + j]; if (f == null || (own[j] != null && two(f) !== two(own[j]))) return false; }
    return true;
  }
  root.BookRank = { rank, bound, CFG, onMain };
  if (typeof module !== 'undefined') module.exports = root.BookRank;
})(typeof window !== 'undefined' ? window : globalThis);
