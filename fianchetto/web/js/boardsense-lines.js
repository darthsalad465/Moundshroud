// Board Sense game: Lines of Force. A real position flashes, then the board is empty; draw the attack (red) and defence (green) arrows from memory.
// Shared helpers come from boardsense-kit.js; the rating, repeats and daily card from boardsense.js; every tunable number from BoardSense.config.lines.
(function () {
  const BS = window.BoardSense; if (!BS || !BS.kit || !BS.kit.mem) return;
  const { esc, sqName, cellsFromFen, fit, grid, pool, thin, START_FEN, pick, BLANK } = BS.kit;
  const { relations, attackers, realLine, arrowsSvg, compareView, nearMiss } = BS.kit.mem;
  /* levels: view time 8 s -> 3 s, key relations only at L1-4, 8 -> 20 pieces */
  BS.addConfig('lines', {
    viewScale: 1.5,                                               // every level's view time x this (Leif: Lines needs a longer look than the table below)
    okF1: 0.85, pawnDefence: false, minKey: 1, maxKey: 40, posTries: 14, thinTries: 10, realShare: 0.5,
    stars: [0.5, 0.85, 0.95],                       // F1 for 1, 2, 3 stars
    colors: { attack: '#d33', defend: '#3a3', weak: '#e90', hole: '#38f' },   // weak / hole: Weakness mode marks
    focusKey: 'focus', squareFrom: 5,                // store bs:lines:focus = all | attack | defend | target (starts next round); target asks for the attackers of one piece, of any square from this level
    keyWide: true, val: { 1: 1, 2: 3, 3: 3, 4: 5, 5: 9, 6: 100 },   // key lines are not only the weak piece's: also an attack on a more valuable piece or on a loose one
    weakKey: 'weak',                                 // store bs:lines:weak = Weakness mode on (pawns and kings only; mark weak pawns and outpost holes instead of arrows)
    tapPx: 0.35,                                    // how close (in squares) a tap must be to an arrow to delete it
    levels: [
      { viewMs: 8000, keyOnly: true, pieces: 8 }, { viewMs: 7400, keyOnly: true, pieces: 9 }, { viewMs: 6800, keyOnly: true, pieces: 11 }, { viewMs: 6200, keyOnly: true, pieces: 12 },
      { viewMs: 5600, keyOnly: false, pieces: 14 }, { viewMs: 5000, keyOnly: false, pieces: 15 }, { viewMs: 4400, keyOnly: false, pieces: 17 }, { viewMs: 3800, keyOnly: false, pieces: 18 },
      { viewMs: 3300, keyOnly: false, pieces: 19 }, { viewMs: 3000, keyOnly: false, pieces: 20 }
    ]
  });
  const cfg = () => BS.config.lines;
  const mem = {};
  const store = (k, d) => { try { const v = window.ChessApp.store.get('bs:lines:' + k, d); return v == null ? d : v; } catch (e) { return mem[k] != null ? mem[k] : d; } };
  const put = (k, v) => { mem[k] = v; try { window.ChessApp.store.set('bs:lines:' + k, v); } catch (e) { } };

  /* ----- pure: the answer key and the score ----- */
  const id = a => a.from + '-' + a.to + '-' + a.kind;
  const uniq = list => { const seen = new Set(), out = []; (list || []).forEach(a => { const k = id(a); if (!seen.has(k)) { seen.add(k); out.push({ from: a.from, to: a.to, kind: a.kind }); } }); return out; };
  /* a piece with more enemy attackers than defenders */
  const weak = (cells, i) => { const p = cells[i]; return !!p && attackers(cells, i, -Math.sign(p)).length > attackers(cells, i, Math.sign(p)).length; };
  const key = (cells, o) => {
    o = o || {}; let rel = uniq(relations(cells, { pawnDefence: !!o.pawnDefence }));
    if (o.target) return uniq(attackers(cells, o.target.sq, o.target.side).map(i => ({ from: i, to: o.target.sq, kind: 'attack' })));
    if (o.only) rel = rel.filter(a => a.kind === o.only);
    if (o.keyOnly) rel = rel.filter(a => weak(cells, a.from) || weak(cells, a.to) || (o.wide && keyHit(cells, a)));
    return rel;
  };
  const keyHit = (cells, a) => { const v = cfg().val; return a.kind === 'attack' && (v[Math.abs(cells[a.to])] > v[Math.abs(cells[a.from])] || !attackers(cells, a.to, Math.sign(cells[a.to])).length); };
  /* what to ask for "draw every attacker of ...": a piece (enemy attackers) first, any square (one side's attackers) from squareFrom */
  const pickTarget = (cells, rnd, squares) => {
    const list = [];
    cells.forEach((p, i) => {
      if (p && Math.abs(p) !== 6 && attackers(cells, i, -Math.sign(p)).length) list.push({ sq: i, side: -Math.sign(p) });
      if (squares) [1, -1].forEach(side => { if (Math.sign(p) !== -side && attackers(cells, i, side).length) list.push({ sq: i, side }); });
    });
    return list.length ? pick(list, rnd) : null;
  };
  const keyOf = (it, pd) => it.weak ? weakKey(it.cells) : key(it.cells, { keyOnly: it.keyOnly, pawnDefence: pd, wide: cfg().keyWide, only: it.focus === 'attack' || it.focus === 'defend' ? it.focus : null, target: it.focus === 'target' ? it.target : null });
  const tName = (cells, t) => (t.side > 0 ? 'white' : 'black') + ' pieces that attack ' + (cells[t.sq] ? 'the ' + BS.kit.NAME[Math.abs(cells[t.sq])] + ' on ' : '') + sqName(t.sq);
  const score = (k, drawn) => {
    const K = uniq(k), D = uniq(drawn), ks = new Set(K.map(id)), ds = new Set(D.map(id)), right = D.filter(a => ks.has(id(a))).length;
    const precision = D.length ? right / D.length : (K.length ? 0 : 1), recall = K.length ? right / K.length : 1;
    const f1 = precision + recall ? 2 * precision * recall / (precision + recall) : 0;
    return { precision, recall, f1, right, missed: K.filter(a => !ds.has(id(a))).length, wrong: D.length - right, drawn: D.length, total: K.length };
  };
  /* Weakness mode key: marks (from == to) on isolated / doubled / backward pawns (kind 'weak') and outpost holes (kind 'hole'), both sides, from the pawn kit */
  const isMark = k => k === 'weak' || k === 'hole';
  const weakKey = cells => {
    const P = BS.kit.pawns, out = [];
    [1, -1].forEach(s => {
      new Set([].concat(P.isolated(cells, s), P.doubled(cells, s), P.backward(cells, s))).forEach(i => out.push({ from: i, to: i, kind: 'weak' }));
      P.outposts(cells, s).forEach(i => out.push({ from: i, to: i, kind: 'hole' }));
    });
    return uniq(out);
  };
  const pawnsOnly = cells => cells.map(p => (Math.abs(p) === 1 || Math.abs(p) === 6) ? p : 0);
  const starsFor = f1 => cfg().stars.filter(t => f1 >= t).length;
  const knobsFor = L => cfg().levels[Math.max(1, Math.min(cfg().levels.length, L)) - 1];

  /* ----- a position: a real game position or a puzzle one, thinned to the level (both kings kept) ----- */
  const position = (rnd, want) => {
    const c = cfg(), src = pool(), tries = [];
    for (let t = 0; t < c.posTries; t++) {
      let f = null;
      if (rnd() < c.realShare) { const l = realLine(1, rnd); f = l && l.fen; }
      if (!f) f = src.length ? pick(src, rnd).p.f : START_FEN();
      const cells = cellsFromFen(f); if (cells.includes(6) && cells.includes(-6)) tries.push(cells);
    }
    if (!tries.length) tries.push(cellsFromFen(START_FEN()));
    const n = x => x.filter(Boolean).length;
    return tries.find(x => n(x) >= want) || tries.sort((a, b) => n(b) - n(a))[0];
  };

  /* circles over squares: [{ at, color, style }] ('dashed' = missed, 'cross' = not there) */
  const marksSvg = list => '<svg viewBox="0 0 8 8" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3">' + list.map(m => '<circle cx="' + ((m.at & 7) + .5) + '" cy="' + ((m.at >> 3) + .5) + '" r=".38" fill="none" stroke="' + (m.style === 'cross' ? '#f90' : m.color) + '" stroke-width=".12"' + (m.style === 'dashed' ? ' stroke-dasharray=".2 .15"' : '') + '/>').join('') + '</svg>';
  const lines = {
    id: 'lines', name: 'Lines of Force', icon: '➶', skill: 'visualization', levels: 10, step: 100, ownNext: true, systems: ['recognition', 'image'],
    desc: 'A position flashes up, then the board goes empty. Draw the arrows from memory: red for a piece attacking an enemy piece, green for a piece defending a friend. Weakness mode (tick the box in the drawing screen, it starts next round): only pawns and kings show; tap the weak pawns (orange) and the outpost holes (blue).',
    custom: { needs: ['fen'], make: (pos, c) => { const cells = cellsFromFen(pos.fen), b = c.base; return Object.assign({}, b, { cells, focus: 'all', target: null, weak: false, key: keyOf({ cells, keyOnly: b.keyOnly, focus: 'all', target: null }, !!cfg().pawnDefence), pieces: cells.filter(Boolean).length }); } },   // B15: your own position, every arrow
    make(L, rnd, seed) {
      const k = knobsFor(L), c = cfg(), pd = !!c.pawnDefence, weak = !!store(c.weakKey, false); let cells = null, kk = [], focus = 'all', target = null;
      for (let t = 0; t < c.thinTries; t++) {
        const base = position(rnd, k.pieces);
        if (weak) { cells = pawnsOnly(base); kk = weakKey(cells); }
        else {
          cells = base.filter(Boolean).length > k.pieces ? thin(base, k.pieces, rnd) : base.slice(); focus = store(c.focusKey, 'all'); target = focus === 'target' ? pickTarget(cells, rnd, L >= c.squareFrom) : null;
          if (focus === 'target' && !target) focus = 'all';
          kk = keyOf({ cells, keyOnly: k.keyOnly, focus, target }, pd);
        }
        if (kk.length >= c.minKey) break;
      }
      return { level: L, seed, cells, key: kk, focus, target, weak, viewMs: Math.round(k.viewMs * c.viewScale), keyOnly: k.keyOnly, pieces: cells.filter(Boolean).length };
    },
    mount(host, it, done) {
      let alive = true, over = false, stops = [], timer = null, tick = null, t0 = Date.now(), mode = it.weak ? 'weak' : it.focus === 'defend' ? 'defend' : 'attack', drag = null; const arrows = [], c = cfg(), col = c.colors, viewMs = BS.kit.lookMs('lines', it.viewMs);
      const pawnOn = () => !!store('pawn', c.pawnDefence);
      const clearT = () => { clearTimeout(timer); clearInterval(tick); };
      const paint = (extra) => {
        const acb = host.querySelector('.ln-b .acb'); if (!acb) return;
        acb.querySelectorAll(':scope > svg').forEach(x => x.remove());   // arrows and marks are two layers: remove both, or old arrows stay drawn
        const list = arrows.filter(a => !isMark(a.kind)).map(a => ({ from: a.from, to: a.to, color: col[a.kind] })); if (extra && !isMark(mode)) list.push({ from: extra.from, to: extra.to, color: col[mode], style: 'dashed' });
        acb.insertAdjacentHTML('beforeend', arrowsSvg(list) + marksSvg(arrows.filter(a => isMark(a.kind)).map(a => ({ at: a.from, color: col[a.kind] }))));
        host.querySelector('.ln-n').textContent = arrows.length + ' arrow' + (arrows.length === 1 ? '' : 's');
      };
      const view = () => {
        host.innerHTML = '<div class="small mute" style="margin-bottom:6px">Remember it. ' + (it.weak ? 'Look for weak pawns (isolated, doubled, backward) and holes an enemy piece could sit in.' : 'Look for pieces that attack or defend each other.') + (it.focus === 'target' ? ' You will be asked for the attackers of one piece or square.' : '') + (it.keyOnly && !it.weak && it.focus === 'all' ? ' Pay most attention to pieces that are weak (more attackers than defenders).' : '') + '</div><div class="bs-fb">' + grid(it.cells) + '</div>' +
          '<div style="height:6px;background:var(--line,#444);border-radius:3px;margin:8px 0;max-width:420px"><div class="ln-bar" style="height:100%;width:100%;background:var(--acc,#6a6);border-radius:3px"></div></div><button class="pri" data-l="go">I\'m ready</button>' + wbtn() + fsel();
        fit(host.querySelector('.bs-fb')); const bar = host.querySelector('.ln-bar'), s0 = Date.now();
        tick = setInterval(() => { bar.style.width = Math.max(0, 100 - 100 * (Date.now() - s0) / viewMs) + '%'; }, 100);
        timer = setTimeout(build, viewMs);
      };
      const wbtn = () => { const on = !!store(c.weakKey, false); return '<button class="ib" data-l="weak" style="margin-left:10px;min-height:40px;border:2px solid ' + col.weak + (on ? ';background:' + col.weak + ';color:#fff' : '') + '">Weakness mode: ' + (on ? 'on' : 'off') + (on !== !!it.weak ? ' (from next round)' : '') + '</button>'; };
      const FOC = { all: 'Attacks and defence', attack: 'Attacks only', defend: 'Defence only', target: 'Attackers of one square' };
      const fsel = () => { const cur = store(c.focusKey, 'all'); return '<select data-l="focus" aria-label="What to draw" style="margin-left:10px;min-height:40px">' + Object.keys(FOC).map(f => '<option value="' + f + '"' + (f === cur ? ' selected' : '') + '>' + FOC[f] + '</option>').join('') + '</select>' + (cur !== it.focus && !it.weak ? ' <span class="small mute">(from next round)</span>' : ''); };
      const btn = (m, label) => '<button class="ib ln-m' + (mode === m ? ' on' : '') + '" data-l="mode" data-m="' + m + '" style="min-width:150px;min-height:40px;border:2px solid ' + col[m] + (mode === m ? ';background:' + col[m] + ';color:#fff' : '') + '">' + label + '</button>';
      const build = () => {
        clearT(); if (!alive) return; t0 = Date.now();
        host.innerHTML = '<div class="small mute" style="margin-bottom:6px">' + (it.weak ? 'Tap a weak pawn or an outpost hole to mark it. Tap a mark to delete it.' : it.focus === 'target' ? 'Draw every one of the ' + tName(it.cells, it.target) + '. Drag from the attacker to the square. Tap an arrow to delete it.' : 'Drag from a piece\'s square to the square it ' + (it.focus === 'attack' ? 'attacks' : it.focus === 'defend' ? 'defends' : 'attacks or defends') + '. Tap an arrow to delete it.') + ' <span class="ln-n"></span></div>' +
          '<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:6px">' + (it.weak ? btn('weak', 'Orange: weak pawn') + btn('hole', 'Blue: hole') : (it.focus !== 'defend' ? btn('attack', 'Red: attacks') : '') + (it.focus === 'all' || it.focus === 'defend' ? btn('defend', 'Green: defends') : '')) + '</div>' +
          '<div class="bs-fb ln-b">' + grid(BLANK()) + '</div>' +
          '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px;align-items:center"><button class="pri" data-l="done">Done</button><button class="ib" data-l="undo">Undo</button><button class="ib" data-l="clear">Clear</button>' +
          (it.weak ? '' : '<label class="small" style="margin-left:auto"><input type="checkbox" data-l="pawn"' + (pawnOn() ? ' checked' : '') + '> pawn defends pawn counts</label>') + wbtn() + fsel() + '</div>' +
          '<div class="small mute" style="margin-top:6px">' + (it.weak ? 'Isolated, doubled and backward pawns count, and holes next to your own pawn where an enemy piece could sit. Extra marks count against you.' : it.focus === 'target' ? 'Only the attackers of that one piece or square count. Extra arrows count against you.' : it.keyOnly ? 'Only the key lines count: a weak piece, an attack on a more valuable piece, or on a piece nobody guards. Extra arrows count against you.' : 'Every line counts. Extra arrows count against you.') + '</div>';
        fit(host.querySelector('.ln-b')); host.querySelector('.ln-b .acb').style.cssText += ';position:relative;touch-action:none';
        paint();
      };
      const pos = e => { const r = host.querySelector('.ln-b .acb').getBoundingClientRect(); return { x: Math.max(0, Math.min(7.999, (e.clientX - r.left) / r.width * 8)), y: Math.max(0, Math.min(7.999, (e.clientY - r.top) / r.height * 8)) }; };
      const sqOf = p => Math.floor(p.y) * 8 + Math.floor(p.x);
      const segDist = (p, a) => { const x1 = (a.from & 7) + .5, y1 = (a.from >> 3) + .5, x2 = (a.to & 7) + .5, y2 = (a.to >> 3) + .5, dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p.x - x1) * dx + (p.y - y1) * dy) / l2)); return Math.hypot(p.x - (x1 + t * dx), p.y - (y1 + t * dy)); };
      const add = (from, to) => { if (from === to || arrows.some(a => a.from === from && a.to === to && a.kind === mode)) return; arrows.push({ from, to, kind: mode }); };
      const onDown = e => {
        const b = e.target.closest('.ln-b .acb'); if (!b || over || !t0 || !host.querySelector('.ln-b')) return;
        e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) { }
        const p = pos(e); drag = { id: e.pointerId, p, from: sqOf(p), to: sqOf(p) };
      };
      const onMove = e => { if (!drag || e.pointerId !== drag.id) return; const p = pos(e); drag.p = p; drag.to = sqOf(p); paint(drag.to !== drag.from ? drag : null); };
      const onUp = e => {
        if (!drag || e.pointerId !== drag.id) return; const p = pos(e), d = drag; drag = null;
        if (sqOf(p) !== d.from) { if (!isMark(mode)) add(d.from, sqOf(p)); }
        else { /* a tap: delete the nearest arrow within reach */
          let best = -1, bd = c.tapPx; arrows.forEach((a, i) => { const dd = segDist(p, a); if (dd <= bd) { bd = dd; best = i; } }); if (best >= 0) arrows.splice(best, 1); else if (isMark(mode)) arrows.push({ from: d.from, to: d.from, kind: mode });
        }
        paint();
      };
      const onCancel = () => { drag = null; paint(); };
      const finish = () => {
        over = true; clearT(); const pd = pawnOn(), k = keyOf(it, pd), s = score(k, arrows), ms = Date.now() - t0;
        const ks = new Set(k.map(id)), ds = new Set(uniq(arrows).map(id)), list = [];
        const mk = [];
        k.forEach(a => (isMark(a.kind) ? mk : list).push({ from: a.from, to: a.to, at: a.from, color: col[a.kind], style: ds.has(id(a)) ? 'solid' : 'dashed' }));
        uniq(arrows).forEach(a => { if (!ks.has(id(a))) (isMark(a.kind) ? mk : list).push({ from: a.from, to: a.to, at: a.from, color: col[a.kind], style: 'cross' }); });
        const st = starsFor(s.f1), pct = x => Math.round(x * 100);
        host.innerHTML = '<div class="small" style="line-height:1.6;margin-bottom:6px"><b>' + '★'.repeat(st) + '☆'.repeat(3 - st) + '</b> &nbsp; Precision <b>' + s.right + '/' + s.drawn + '</b>, Recall <b>' + s.right + '/' + s.total + '</b> (F1 ' + pct(s.f1) + '%)<br>' +
          'Solid arrow: you got it. Dashed: you missed it. Crossed: it is not there (or wrong colour). <span style="color:' + col.attack + '">Red = attack</span>, <span style="color:' + col.defend + '">green = defend</span>.</div><div class="ln-nm"></div><div class="ln-cv"></div>';
        stops.push(compareView(host.querySelector('.ln-cv'), it.cells, it.cells, { overlay: true, arrows: list, labels: { true: 'The position', player: 'arrows' } }).stop);
        const b = host.querySelector('.ln-cv [data-cv]'); if (b) b.remove();
        const ac = host.querySelector('.ln-cv .bsm-t .acb'); if (ac && mk.length) ac.insertAdjacentHTML("beforeend", marksSvg(mk));
        const next = done({ ok: s.f1 >= c.okF1, ms, score: s.f1, ownNext: true, note: it.weak ? 'Weakness mode.' : pd ? 'Pawn defence counted.' : 'Pawn-defends-pawn lines were not counted.', knobs: { viewMs, focus: it.focus, weak: !!it.weak, keyOnly: it.keyOnly, pieces: it.pieces, precision: s.precision, recall: s.recall } });
        stops.push(nearMiss(host.querySelector('.ln-nm'), { right: s.right, total: s.total, onNext: next }));
      };
      host.onclick = e => {
        const b = e.target.closest('[data-l]'); if (!b || over) return; const a = b.dataset.l;
        if (a === 'go') return build();
        if (a === 'mode') { mode = b.dataset.m; host.querySelectorAll('.ln-m').forEach(x => { const on = x.dataset.m === mode; x.classList.toggle('on', on); x.style.background = on ? col[x.dataset.m] : ''; x.style.color = on ? '#fff' : ''; }); return; }
        if (a === 'undo') { arrows.pop(); return paint(); }
        if (a === 'clear') { arrows.length = 0; return paint(); }
        if (a === 'done') return finish();
        if (a === 'weak') { put(c.weakKey, !store(c.weakKey, false)); b.outerHTML = wbtn(); return; }
      };
      host.onchange = e => { const l = e.target.dataset && e.target.dataset.l; if (l === 'pawn') put('pawn', !!e.target.checked); if (l === 'focus') put(c.focusKey, e.target.value); };
      host.addEventListener('pointerdown', onDown); host.addEventListener('pointermove', onMove); host.addEventListener('pointerup', onUp); host.addEventListener('pointercancel', onCancel);
      view();
      return () => { alive = false; clearT(); stops.forEach(f => f && f()); stops = []; host.onclick = null; host.onchange = null; host.removeEventListener('pointerdown', onDown); host.removeEventListener('pointermove', onMove); host.removeEventListener('pointerup', onUp); host.removeEventListener('pointercancel', onCancel); };
    }
  };

  BS.register(lines);
  BS.lines = { pickTarget, keyOf, weakKey, pawnsOnly, key, score, weak, uniq, starsFor, knobsFor, position };
})();
