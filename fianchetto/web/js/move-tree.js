// A tree of chess moves: one start position, a main line and the side lines that leave it. Pure data, no DOM, needs Chess.Pos (chess-engine.js) loaded first.
// Used by the move viewer (one viewer for lines, books and analysis; the UI comes later). Book lines come from the linker's result (fromBook), your own moves and the engine's are added with by: 'you' / 'engine'.
(function (root) {
  const two = f => String(f).split(' ').slice(0, 2).join(' ');
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const Pos = () => root.Chess.Pos;
  // fen: the start position; moveNo: full-move number of the first move (default: the FEN's own number)
  function make(o) {
    o = o || {}; const fen = o.fen || START, f = fen.split(' '), black = f[1] === 'b';
    const moveNo = o.moveNo != null ? o.moveNo : (+f[5] || 1);
    const nodes = [{ id: 0, parent: null, fen, uci: null, san: null, ply: 0, by: 'book', refs: [], kids: [] }], at = new Map(), pos = new (Pos())();
    const key = (fen, ply) => two(fen) + '|' + ply;
    at.set(key(fen, 0), 0);
    const live = id => nodes[id] && !nodes[id].gone ? nodes[id] : null;
    const copy = n => ({ id: n.id, parent: n.parent, fen: n.fen, uci: n.uci, san: n.san, ply: n.ply, by: n.by, refs: n.refs.slice(), kids: n.kids.slice() });
    // The engine writes a castling move king-takes-rook (e1h1); the linker and books write the king's two squares (e1g1). Both are taken; the node keeps the king's two squares, so lines from either source join.
    const cast = (p, legal, uci) => legal.find(m => (m >> 15) & 2 && p.uci(m).slice(0, 2) === uci.slice(0, 2) && ((((m >> 6) & 63) > (m & 63)) === (uci[2] > uci[0])));
    const std = (p, m) => { if (!((m >> 15) & 2)) return p.uci(m); const u = p.uci(m); return u.slice(0, 2) + (((m >> 6) & 63) > (m & 63) ? 'g' : 'c') + u[1]; };
    // a legal move from a position, or null: { uci, san, fen } (plays it on p)
    function step(p, uci) { const legal = p.legal(), m = p.fromUci(uci, legal) || (uci.length === 4 ? cast(p, legal, uci) : null); if (!m) return null; const san = p.san(m, legal), u = std(p, m); p.make(m); return { san, fen: p.fen(), uci: u }; }
    function put(parent, uci, by, ref, p) {
      const pn = live(parent); if (!pn || typeof uci !== 'string') return null;
      by = by || 'you';
      if (!p) p = pos.setFen(pn.fen);
      let r = step(p, uci);
      // a board read from a diagram often has no castling rights; a book that castles there is trusted: grant the right (the engine still needs the king and the rook at home). Only for the book's own moves: your move and the engine's keep to the rights the position has.
      if (!r && by === 'book' && /^(e1[gc]1|e8[gc]8)$/.test(uci)) { const f = pn.fen.split(' '), w = uci[1] === '1', ch = (uci[2] === 'g' ? 'K' : 'Q')[w ? 'toUpperCase' : 'toLowerCase'](); f[2] = (f[2] === '-' ? '' : f[2]).replace(ch, '') + ch; r = step(pos.setFen(f.join(' ')), uci); }
      if (!r) return null;
      const old = pn.kids.map(k => nodes[k]).find(k => k.uci === r.uci);
      if (old) { if (by === 'book') old.by = 'book'; if (ref !== undefined) old.refs.push(ref); return old.id; }
      const n = { id: nodes.length, parent: parent, fen: r.fen, uci: r.uci, san: r.san, ply: pn.ply + 1, by, refs: ref !== undefined ? [ref] : [], kids: [] };
      nodes.push(n); pn.kids.push(n.id); if (!at.has(key(n.fen, n.ply))) at.set(key(n.fen, n.ply), n.id);
      return n.id;
    }
    const tree = {
      moveNo, black,
      get size() { return nodes.filter(n => !n.gone).length; },
      add: (id, uci, o2) => put(id, uci, o2 && o2.by, o2 && o2.ref),
      addLine(id, list, o2) {
        const out = []; o2 = o2 || {}; let cur = id;
        for (let i = 0; i < list.length; i++) { const n = put(cur, list[i], o2.by, o2.refs ? o2.refs[i] : undefined); if (n == null) break; out.push(n); cur = n; }
        return out;
      },
      node: id => live(id) ? copy(nodes[id]) : null,
      path(id) { const out = []; for (let n = live(id); n; n = n.parent == null ? null : nodes[n.parent]) out.unshift(n.id); return out; },
      next: id => { const n = live(id); return n && n.kids.length ? n.kids[0] : null; },
      prev: id => { const n = live(id); return n && n.parent != null ? n.parent : null; },
      children: id => { const n = live(id); return n ? n.kids.slice() : []; },
      find(fen, ply) { const id = at.get(key(fen, ply)); return id == null || !live(id) ? null : id; },
      // a node and everything under it go, only when none of it is the book's; false when kept
      remove(id) {
        const n = live(id); if (!n || n.parent == null) return false; const all = []; const st = [id];
        while (st.length) { const x = nodes[st.pop()]; all.push(x); x.kids.forEach(k => st.push(k)); }
        if (all.some(x => x.by === 'book')) return false;
        const p = nodes[n.parent]; p.kids = p.kids.filter(k => k !== id);
        all.forEach(x => { x.gone = true; if (at.get(key(x.fen, x.ply)) === x.id) { at.delete(key(x.fen, x.ply)); } });
        // another live node with the same board and ply takes the place in the index
        all.forEach(x => { const k = key(x.fen, x.ply); if (!at.has(k)) { const o = nodes.find(y => !y.gone && key(y.fen, y.ply) === k); if (o) at.set(k, o.id); } });
        return true;
      },
      // "12. Nf3" / "12... Nf6" for a node (the number of the half-move it plays)
      label(id) { const n = live(id); if (!n || n.parent == null) return ''; const q = n.ply - 1 + (black ? 1 : 0), no = moveNo + Math.floor(q / 2); return no + (q % 2 ? '... ' : '. ') + n.san; },
      // flat list in reading order: main line first; the side lines that leave a move follow that move (indented one more), then the main line goes on
      rows() {
        const out = [];
        const walk = (first, depth) => {
          let cur = first;
          while (cur != null) {
            const n = nodes[cur]; out.push({ id: cur, depth, label: tree.label(cur) });
            const par = nodes[n.parent];
            // the alternatives to this move are the parent's other children; listed after the main one
            if (par.kids[0] === cur) par.kids.slice(1).forEach(k => walk(k, depth + 1));
            cur = n.kids.length ? n.kids[0] : null;
          }
        };
        if (nodes[0].kids.length) walk(nodes[0].kids[0], 0);
        return out;
      }
    };
    return tree;
  }
  function fromGame(g) {
    g = g || {}; const t = make({ fen: g.startFen }); t.addLine(0, g.moves || [], { by: 'book' }); return t;
  }
  // the owner rule, copied from web/js/book-rank.js (rank, line 15): which diagram a context belongs to (owner[i] = its diagram's context, null = none)
  function owners(res, ownerKinds) {
    ownerKinds = ownerKinds || ['start', 'example']; const owner = [];
    res.ctxs.forEach((c, i) => { const ow = c.kind === 'fig' ? (c.of == null ? (c.fig ? i : null) : owner[c.of]) : ownerKinds.includes(c.kind) && i > 0 && (c.fen0 || c.prev) ? owner[i - 1] : null; owner[i] = ow == null ? null : ow; });
    return owner;
  }
  // a run that is not a bare square, a mentioned move or a lone move counts (same rule as book-rank.js counted)
  const counted = r => r.ok || !(r.square || r.mention || r.lone);
  // one context of a BookCompile.compile result: the tree of its diagram (the context and the ones that belong to the same diagram); ctxId null = the lines with no context at all
  function fromBook(res, ctxId) {
    const owner = owners(res), rootOf = i => owner[i] == null ? i : owner[i], group = ctxId == null ? null : rootOf(ctxId);
    const c0 = group == null ? null : res.ctxs[group];
    const fen0 = c0 && ((c0.main && c0.main.fens && c0.main.fens[0]) || c0.fen0) || START;   // main.fens[0] has the side to move the text says
    const tree = make({ fen: fen0, moveNo: c0 && c0.n0 != null ? c0.n0 : undefined });
    const parts = [], failed = [];
    const refOf = (run, bi, k) => { const it = run.items[Math.min(Math.max(k, 0), run.items.length - 1)]; return it ? { bi, ms: it.ms } : undefined; };
    const refsFor = (run, bi) => {
      const at = run.at, out = []; (run.moves || []).forEach((m, j) => { let k = at ? at.indexOf(j) : j; if (k < 0) { k = 0; at.forEach((x, q) => { if (x < j) k = q; }); } out.push(refOf(run, bi, k)); }); return out;
    };
    if (c0 && c0.main && c0.main.moves && c0.main.moves.length) {
      // the main line (a run of the context that plays it adds its text ref when it joins)
      tree.addLine(0, c0.main.moves.map(m => m.uci), { by: 'book' });
    }
    res.blocks.forEach((rb, bi) => rb.runs.forEach(run => {
      const rc = run.ctx == null ? null : run.ctx, rg = rc == null ? null : rootOf(rc);
      if (rg !== group || !counted(run)) return;
      if (!run.ok) { if (run.square || run.mention || run.lone) return; failed.push({ bi, ms: run.items[0].ms, text: run.items.map(it => it.raw).join(' '), why: run.needsFig ? 'no board' : (run.bad && run.bad.why) || (run.bad ? 'move does not fit' : 'no board') }); return; }
      if (!run.moves || !run.moves.length || !run.fens) return;
      const f0 = run.fens[0], ucis = run.moves.map(m => m.uci), refs = refsFor(run, bi);
      let at = run.start != null ? tree.find(f0, run.start) : null;
      if (at != null) { tree.addLine(at, ucis, { by: 'book', refs }); return; }
      // earlier lines that hung nowhere: this one may hang on them
      if (run.start != null) for (const p of parts) { const a = p.tree.find(f0, run.start - p.start); if (a != null) { p.tree.addLine(a, ucis, { by: 'book', refs }); return; } }
      const first = run.items[0], tr = make({ fen: f0, moveNo: first.num != null ? first.num : undefined });
      tr.addLine(0, ucis, { by: 'book', refs });
      parts.push({ fen: f0, moveNo: tr.moveNo, black: f0.split(' ')[1] === 'b', tree: tr, ref: { bi, ms: first.ms }, start: run.start });
    }));
    return { tree, parts, failed };
  }
  root.MoveTree = { make, fromGame, fromBook, owners, counted };
  if (typeof module !== 'undefined') module.exports = root.MoveTree;
})(typeof window !== 'undefined' ? window : globalThis);
