// The lines side window of the book reader: every line the linker read, grouped by diagram, with its state (ok / unsure / failed) so a bad link can be found, and the move viewer (MovePanel) for the chosen diagram.
// Needs web/js/move-tree.js. The DOM part also uses web/js/move-panel.js. No AI, no server. Two parts: BookLines.groups / summary / filter / locate are pure (node test: tools/book-lines-test.js); BookLines.mount is the thin DOM part.
// BookLines.groups(res, { blocks }) -> [ { ctxId, bi, label, moveNo, side: 'w'|'b'|null, lines: [ { id, text, plies, state: 'ok'|'unsure'|'failed', why, ref: { bi, ms }, fen0, start, uci0 } ], counts: { ok, unsure, failed } } ]
//   res = BookCompile.compile result. blocks (optional) = the blocks that were compiled: gives a diagram its caption text. A last group { ctxId: null, label: 'No diagram' } holds lines that belong to no diagram.
// BookLines.mount(host, { res, blocks, board, onJump(ref), onOpen(group, line), engine, compact, keys }) -> { setRes(res, blocks), show(ctxId, lineId), filter(kind), destroy() }
(function (root) {
  const MT = () => root.MoveTree;
  const NO = 'No diagram';
  const clip = (s, n) => { s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
  const sideOf = c => { const f = c && ((c.main && c.main.fens && c.main.fens[0]) || c.fen0); return f ? (f.split(' ')[1] === 'b' ? 'b' : 'w') : (c && c.side0) || null; };

  // "1. Kd2 Kd7 2. Kc3" / "1... Kd8 2. Kd3" for one linked run
  function textOf(run, c) {
    const it0 = run.items[0]; let no, black;
    if (!run.bridged && it0.num != null) { no = it0.num; black = !!it0.black; }
    else if (c && c.n0 != null && run.start != null) { const q = run.start + (c.side0 === 'b' ? 1 : 0); no = c.n0 + Math.floor(q / 2); black = q % 2 === 1; }
    else if (it0.num != null) { no = it0.num; black = !!it0.black; }
    else { no = null; black = false; }
    const out = [];
    run.moves.forEach((m, j) => {
      const bl = black !== (j % 2 === 1), n = no == null ? null : no + Math.floor((j + (black ? 1 : 0)) / 2);
      out.push((n != null && (!bl || j === 0) ? n + (bl ? '... ' : '. ') : '') + m.san);
    });
    return out.join(' ');
  }

  function groups(res, opt) {
    opt = opt || {}; const B = opt.blocks || null;
    if (!res || !Array.isArray(res.ctxs) || !Array.isArray(res.blocks)) return [];
    const owner = MT().owners(res), rootOf = i => owner[i] == null ? i : owner[i], byRoot = new Map();
    const mk = i => {
      const c = res.ctxs[i]; if (!byRoot.has(i)) byRoot.set(i, { ctxId: i, bi: c.bi != null ? c.bi : c.bi0 != null ? c.bi0 : null, label: '', moveNo: c.n0 != null ? c.n0 : null, side: sideOf(c), lines: [], counts: { ok: 0, unsure: 0, failed: 0 }, kind: c.kind });
      return byRoot.get(i);
    };
    res.ctxs.forEach((c, i) => { if (rootOf(i) === i && c.kind === 'fig') mk(i); });
    const none = { ctxId: null, bi: Infinity, label: NO, moveNo: null, side: null, lines: [], counts: { ok: 0, unsure: 0, failed: 0 }, kind: null };
    res.blocks.forEach((rb, bi) => (rb.runs || []).forEach(run => {
      if (!MT().counted(run) || !run.items || !run.items.length) return;
      const rc = run.ctx == null || !res.ctxs[run.ctx] ? null : run.ctx, g = rc == null ? none : mk(rootOf(rc)), c = rc == null ? null : res.ctxs[rc];
      const ref = { bi, ms: run.items[0].ms };
      let line;
      if (run.ok) {
        if (!run.moves || !run.moves.length) return;
        const amber = !!(run.unsure || run.rew || (c && c.capConflict) || (rc != null && res.ctxs[rootOf(rc)].capConflict));
        line = { id: bi + ':' + ref.ms, text: textOf(run, c), plies: run.moves.length, state: amber ? 'unsure' : 'ok', why: amber ? (run.rew ? 'read by the rewind rule' : run.unsure ? 'the linker is not sure of this line' : 'the caption and the first line disagree') : '', ref, fen0: run.fens && run.fens[0] || null, start: run.start != null ? run.start : null, uci0: run.moves[0].uci };
      } else {
        line = { id: bi + ':' + ref.ms, text: run.items.map(it => it.raw).join(' '), plies: 0, state: 'failed', why: run.needsFig ? 'no board' : (run.bad && run.bad.why) || (run.bad ? 'move does not fit' : 'no board'), ref, fen0: null, start: null, uci0: null };
      }
      g.lines.push(line); g.counts[line.state]++;
    }));
    const out = Array.from(byRoot.values()).map(g => { if (g.bi == null) g.bi = g.lines.length ? g.lines[0].ref.bi : 0; return g; }).filter(g => g.kind === 'fig' || g.lines.length)
      .sort((a, b) => a.bi - b.bi || a.ctxId - b.ctxId);
    let n = 0;
    out.forEach(g => {
      const c = res.ctxs[g.ctxId]; let cap = '';
      if (g.kind === 'fig') { n++; const fb = B && B[g.bi] && B[g.bi].kind === 'fig' ? B[g.bi].text : '', cb = c.capNum && B && B[c.capNum.j] ? B[c.capNum.j].text : ''; cap = clip(fb || cb, 80); }
      g.label = cap || (g.kind === 'fig' ? 'Diagram ' + n : g.kind === 'example' ? 'Example' : 'Start position'); delete g.kind;
    });
    if (none.lines.length) { delete none.kind; out.push(none); }
    out.forEach(g => { if (g.bi === Infinity) g.bi = null; });
    return out;
  }

  const total = gs => gs.reduce((s, g) => { s.ok += g.counts.ok; s.unsure += g.counts.unsure; s.failed += g.counts.failed; return s; }, { ok: 0, unsure: 0, failed: 0 });
  function summary(gs) {
    gs = gs || []; const s = total(gs), lines = s.ok + s.unsure + s.failed, need = s.unsure + s.failed;
    const dg = gs.filter(g => g.ctxId != null && g.lines.length).length;   // a diagram with no line is not counted
    const text = !lines ? 'No lines' : lines + (lines === 1 ? ' line' : ' lines') + (dg ? ' under ' + dg + (dg === 1 ? ' diagram' : ' diagrams') : '') + ', ' + (need ? need + (need === 1 ? ' needs a look' : ' need a look') : 'none need a look');
    return { lines, ok: s.ok, unsure: s.unsure, failed: s.failed, need, groups: gs.length, diagrams: dg, text };
  }
  // kind: 'all' | 'unsure' | 'failed' | 'look' (unsure and failed). Returns new groups (the input is not changed); groups left with no line are dropped.
  function filter(gs, kind) {
    gs = gs || []; if (!kind || kind === 'all') return gs;
    const keep = l => kind === 'look' ? l.state !== 'ok' : l.state === kind, out = [];
    gs.forEach(g => { const lines = g.lines.filter(keep); if (!lines.length) return; const counts = { ok: 0, unsure: 0, failed: 0 }; lines.forEach(l => counts[l.state]++); out.push(Object.assign({}, g, { lines, counts })); });
    return out;
  }
  // where a line starts: { tree, at } from MoveTree.fromBook's result fb ({ tree, parts }); at = the line's first move, or the start (0) when it is not in a tree (a failed line)
  function locate(fb, line) {
    if (!fb || !fb.tree) return { tree: null, at: 0 };
    const first = (tree, at) => { if (at == null) return 0; const k = tree.children(at).find(id => { const n = tree.node(id); return n && n.uci === line.uci0; }); return k != null ? k : at; };
    if (!line || line.uci0 == null || !line.fen0) return { tree: fb.tree, at: 0 };
    for (const p of fb.parts || []) if (p.ref && line.ref && p.ref.bi === line.ref.bi && p.ref.ms === line.ref.ms) return { tree: p.tree, at: first(p.tree, 0) };
    const a = line.start != null ? fb.tree.find(line.fen0, line.start) : null;
    if (a != null) return { tree: fb.tree, at: first(fb.tree, a) };
    if (line.start != null) for (const p of fb.parts || []) { const b = p.tree.find(line.fen0, line.start - p.start); if (b != null) return { tree: p.tree, at: first(p.tree, b) }; }
    return { tree: fb.tree, at: 0 };
  }

  /* ---------- the DOM part ---------- */
  const BADGE = { unsure: 'Unsure', failed: 'Failed' };
  const FILTERS = [['all', 'All'], ['unsure', 'Unsure'], ['failed', 'Failed']];
  function mount(host, o) {
    o = o || {}; const doc = host.ownerDocument || document, compact = !!o.compact;
    let res = o.res || null, blocks = o.blocks || null, gs = [], kind = 'all', sel = null, panel = null, panelKey = null, dead = false;
    const shut = new Set(), cache = new Map();
    const el = doc.createElement('div'); el.className = 'bkl' + (compact ? ' bkl-c' : '');
    el.innerHTML = '<div class="bkl-head"><div class="bkl-sum" aria-live="polite"></div><div class="bkl-flt" role="group" aria-label="Show lines"></div></div><div class="bkl-list" aria-label="Lines by diagram"></div><div class="bkl-view" hidden></div>';
    host.appendChild(el); const q = c => el.querySelector(c), list = q('.bkl-list'), view = q('.bkl-view'), flt = q('.bkl-flt'), sum = q('.bkl-sum');
    FILTERS.forEach(f => { const b = doc.createElement('button'); b.type = 'button'; b.className = 'bkl-f'; b.dataset.f = f[0]; b.textContent = f[1]; flt.appendChild(b); });
    const find = (cid, lid) => { const g = gs.find(x => x.ctxId === cid) || null; return { g, l: g && lid != null ? g.lines.find(x => x.id === lid) || null : null }; };
    const key = (cid, lid) => (cid == null ? 'n' : cid) + (lid != null ? '|' + lid : '');

    function draw(focusKey) {
      const all = groups(res, { blocks }), s = summary(all); gs = filter(all, kind);
      sum.textContent = s.text; sum.title = s.text;
      flt.querySelectorAll('.bkl-f').forEach(b => { const on = b.dataset.f === kind, n = b.dataset.f === 'all' ? s.lines : s[b.dataset.f]; b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.textContent = (FILTERS.find(f => f[0] === b.dataset.f) || [0, ''])[1] + ' (' + n + ')'; });
      list.innerHTML = ''; if (compact) list.appendChild(sum);   // narrow window: the summary is the first row of the list (it scrolls away) so the chips keep the room
      if (!gs.length) { const e = doc.createElement('div'); e.className = 'bkl-empty'; e.textContent = !s.lines ? 'No lines were found in this book yet.' : 'No lines match this filter.'; list.appendChild(e); return; }
      gs.filter(g => g.lines.length).forEach(g => {   // a diagram with no line is not listed (groups() still holds it)
        const k = key(g.ctxId), open = !shut.has(k), box = doc.createElement('div'); box.className = 'bkl-grp'; box.dataset.g = k;
        const head = doc.createElement('div'); head.className = 'bkl-gh';
        const tg = doc.createElement('button'); tg.type = 'button'; tg.className = 'bkl-g'; tg.dataset.k = k; tg.setAttribute('aria-expanded', open ? 'true' : 'false');
        const car = doc.createElement('span'); car.className = 'bkl-car'; car.setAttribute('aria-hidden', 'true'); car.textContent = open ? '-' : '+';
        const lb = doc.createElement('span'); lb.className = 'bkl-lb'; lb.textContent = g.label + (g.moveNo != null && g.ctxId != null ? ' (move ' + g.moveNo + (g.side === 'b' ? ', Black' : g.side === 'w' ? ', White' : '') + ')' : '');
        tg.appendChild(car); tg.appendChild(lb);
        const cn = doc.createElement('span'); cn.className = 'bkl-cn'; cn.textContent = g.counts.ok + g.counts.unsure + g.counts.failed + (g.counts.unsure ? ', ' + g.counts.unsure + ' unsure' : '') + (g.counts.failed ? ', ' + g.counts.failed + ' failed' : '');
        head.appendChild(tg); head.appendChild(cn);
        if (g.ctxId != null) { const ob = doc.createElement('button'); ob.type = 'button'; ob.className = 'bkl-o'; ob.dataset.k = k; ob.textContent = 'Board'; ob.title = 'Show this diagram in the move viewer'; ob.setAttribute('aria-label', 'Show ' + g.label + ' in the move viewer'); head.appendChild(ob); }
        box.appendChild(head);
        if (open) {
          const ls = doc.createElement('div'); ls.className = 'bkl-ls';
          g.lines.forEach(l => {
            const b = doc.createElement('button'); b.type = 'button'; b.className = 'bkl-l'; b.dataset.state = l.state; b.dataset.k = key(g.ctxId, l.id); b.dataset.g = g.ctxId == null ? '' : g.ctxId; b.dataset.l = l.id;
            b.title = (l.why ? l.why + ': ' : '') + l.text;
            if (BADGE[l.state]) { const st = doc.createElement('span'); st.className = 'bkl-st'; st.textContent = BADGE[l.state]; b.appendChild(st); }
            const tx = doc.createElement('span'); tx.className = 'bkl-tx'; tx.textContent = l.text; b.appendChild(tx);
            if (l.state === 'failed' && l.why) { const w = doc.createElement('span'); w.className = 'bkl-why'; w.textContent = l.why; b.appendChild(w); }
            ls.appendChild(b);
          });
          box.appendChild(ls);
        }
        list.appendChild(box);
      });
      paintSel();
      if (focusKey) { const f = Array.from(list.querySelectorAll('[data-k]')).find(x => x.dataset.k === focusKey && x.classList.contains(focusKey.indexOf('|') < 0 ? 'bkl-g' : 'bkl-l')); if (f) f.focus(); }
    }
    function paintSel() {
      list.querySelectorAll('.bkl-l').forEach(b => { const on = !!sel && sel.lid != null && b.dataset.k === key(sel.cid, sel.lid); b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
      list.querySelectorAll('.bkl-grp').forEach(g => g.classList.toggle('on', !!sel && sel.cid != null && g.dataset.g === key(sel.cid)));
    }
    function closePanel() { if (panel) { try { panel.destroy(); } catch (e) { } panel = null; } panelKey = null; view.hidden = true; view.innerHTML = ''; }
    function open(cid, lid, quiet) {
      if (dead) return false; const f = find(cid, lid), g = f.g, line = f.l;
      if (!g && cid != null) { const all = groups(res, { blocks }).find(x => x.ctxId === cid); if (!all) return false; }
      sel = { cid, lid: line ? line.id : null }; paintSel();
      if (cid == null || !root.MovePanel || !MT()) { closePanel(); return true; }
      let fb = cache.get(cid); if (!fb) { try { fb = MT().fromBook(res, cid); } catch (e) { fb = null; } if (fb) cache.set(cid, fb); }
      if (!fb) { closePanel(); return false; }
      const at = line ? locate(fb, line) : { tree: fb.tree, at: 0 }, tree = at.tree || fb.tree;
      view.hidden = false;
      if (panel && panelKey === cid && panel.tree === tree) panel.go(at.at); else {
        closePanel(); view.hidden = false;
        try { panel = root.MovePanel.mount(view, { board: o.board || null, tree, at: at.at, play: !!o.board, engine: o.engine, keys: !!o.keys, compact }); panel.tree = tree; panelKey = cid; } catch (e) { panel = null; }
      }
      if (!quiet && o.onOpen) try { o.onOpen(g || null, line || null); } catch (e) { }
      return true;
    }
    list.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || !list.contains(b)) return;
      if (b.classList.contains('bkl-g')) { const k = b.dataset.k; if (shut.has(k)) shut.delete(k); else shut.add(k); draw(k); return; }
      if (b.classList.contains('bkl-o')) { const cid = +b.dataset.k; open(cid, null); return; }
      if (b.classList.contains('bkl-l')) { const cid = b.dataset.g === '' ? null : +b.dataset.g, f = find(cid, b.dataset.l); open(cid, b.dataset.l); if (f.l && o.onJump) try { o.onJump(f.l.ref); } catch (er) { } }
    });
    // keyboard: the list buttons are in the tab order; Up and Down also move between them
    list.addEventListener('keydown', e => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; const bs = Array.from(list.querySelectorAll('.bkl-g,.bkl-o,.bkl-l')).filter(x => !x.classList.contains('bkl-o')), i = bs.indexOf(doc.activeElement); if (i < 0) return;
      const n = bs[i + (e.key === 'ArrowDown' ? 1 : -1)]; if (n) { e.preventDefault(); n.focus(); }
    });
    flt.addEventListener('click', e => { const b = e.target.closest('.bkl-f'); if (b) api.filter(b.dataset.f); });
    const api = {
      el,
      setRes(r, b) { res = r || null; if (b !== undefined) blocks = b; cache.clear(); closePanel(); sel = null; draw(); },
      show(cid, lid) { return open(cid == null ? null : cid, lid == null ? null : lid, true); },
      filter(k) { kind = k === 'unsure' || k === 'failed' || k === 'look' ? k : 'all'; draw(); },
      groups: () => gs,
      destroy() { dead = true; closePanel(); el.remove(); }
    };
    draw();
    return api;
  }
  root.BookLines = { groups, summary, filter, locate, mount };
  if (typeof module !== 'undefined') module.exports = root.BookLines;
})(typeof window !== 'undefined' ? window : globalThis);
