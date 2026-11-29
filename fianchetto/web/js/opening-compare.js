// Compare lines (TODO B8b): 2-4 boards side by side, each one line of the same opening, stepped together. Opened from the Openings tab.
// Lines come from the built-in openings (CHESS_STUDY.openings) and your repertoire (Repertoire.lines). No server, no AI.
// Pure parts (self-check tools/opening-compare-test.js): shared, related, upto, longest.
(function (root) {
  const K = { maxBoards: 4, minShared: 4, maxCellPx: 56, narrowPx: 640 };   // boards at most, plies two lines must share to count as the same opening, biggest square, width below which at most 2 boards per row
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  /* a line = { id, name, sans: [san...] } */
  const shared = (a, b) => { let i = 0; while (i < a.sans.length && i < b.sans.length && a.sans[i] === b.sans[i]) i++; return i; };
  /* base first, then the lines sharing most moves with it (at least K.minShared), at most n boards in all */
  const related = (base, all, n, min) => {
    n = n == null ? K.maxBoards : n; min = min == null ? K.minShared : min;
    const o = all.filter(l => l.id !== base.id && shared(base, l) >= min && l.sans.join(' ') !== base.sans.join(' '))
      .sort((a, b) => shared(base, b) - shared(base, a) || (a.name < b.name ? -1 : 1));
    return [base].concat(o.slice(0, Math.max(0, n - 1)));
  };
  const upto = (line, idx) => line.sans.slice(0, Math.min(Math.max(idx, 0), line.sans.length));   // a short line just stays at its end
  const longest = lines => lines.reduce((m, l) => Math.max(m, l.sans.length), 0);
  const O = root.OpeningCompare = { K, shared, related, upto, longest };
  /* Prep vs a player (Scout.tree: { nodes: { key: { fen, moves: { uci: { san, n } } } } }) -> puzzle-set items: the position after their most played move at each node (you to move), most played first; moves seen under min times are left out */
  O.prepItems = (tree, who, max, min) => {
    max = max || 30; min = min || 2; const rows = [];
    Object.values((tree && tree.nodes) || {}).forEach(nd => {
      const mv = Object.values(nd.moves || {}).sort((a, b) => b.n - a.n)[0]; if (!mv || mv.n < min) return;
      try { const p = new (C().Pos)().setFen(nd.fen), m = p.fromUci(mv.uci); if (!m && m !== 0) return; const s = p.san(m), lbl = p.side > 0 ? p.full + '.' : p.full + '...'; p.make(m); rows.push({ fen: p.fen(), n: mv.n, title: 'Prep vs ' + who + ': after ' + lbl + s + ' (' + mv.n + ' games)' }); } catch (e) { }
    });
    return rows.sort((a, b) => b.n - a.n).slice(0, max);
  };

  const C = () => root.Chess, A = root.ChessApp, Board = () => root.ChessUI && root.ChessUI.Board;
  const uciToSans = ucis => { const p = new (C().Pos)().setFen(C().START), out = []; for (const u of ucis) { const m = p.fromUci(u); if (!m) break; out.push(p.san(m)); p.make(m); } return out; };
  O.sources = () => {
    const out = [], S = root.CHESS_STUDY;
    ((S && S.openings) || []).forEach(o => out.push({ id: 'o:' + o.id, name: o.name, sans: o.m.split(' ') }));
    try {
      const R = root.Repertoire, t = R && A && R.clean(A.store.get('repertoire', null));
      if (t) ['w', 'b'].forEach(s => R.lines(t, s).forEach((l, i) => out.push({ id: 'r:' + s + i, name: 'Mine (' + (s === 'w' ? 'White' : 'Black') + ') ' + (i + 1), sans: uciToSans(l) })));
    } catch (e) { }
    return out;
  };
  const fmt = (sans, idx) => sans.map((s, i) => (i % 2 === 0 ? '<b class="mute">' + (i / 2 + 1) + '.</b> ' : '') + '<span style="' + (i < idx ? '' : 'color:var(--mute)') + (i === idx - 1 ? ';background:var(--acc);color:var(--onacc);border-radius:4px;padding:0 3px' : '') + '">' + esc(s) + '</span>').join(' ');

  /* O.open(host, back) draws into the Openings tab; returns a cleanup */
  O.open = (host, back) => {
    const all = O.sources(), boards = []; let picked = [], idx = 0, dead = false;
    const kill = () => { boards.splice(0).forEach(b => b.destroy()); };
    const fit = () => { const g = host.querySelector('#ocg'); if (!g || !picked.length) return; const w = g.clientWidth || 320, cols = w >= K.narrowPx ? picked.length : Math.min(picked.length, 2); g.style.gridTemplateColumns = 'repeat(' + cols + ',1fr)'; g.style.setProperty('--csz', Math.max(20, Math.min(K.maxCellPx, Math.floor((w / cols - 24) / 8))) + 'px'); };
    const draw = () => {
      kill(); const base = picked[0];
      host.innerHTML = '<div class="row" style="margin-bottom:8px"><button class="ib" id="ocb">&larr; Openings</button><b style="flex:1;margin-left:6px">Compare lines</b></div>' +
        (all.length < 2 ? '<p class="mute small">Not enough lines to compare yet.</p>' :
          '<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:8px"><select id="ocs" aria-label="Opening">' + all.map(l => '<option value="' + l.id + '"' + (l.id === base.id ? ' selected' : '') + '>' + esc(l.name) + '</option>').join('') + '</select></div>' +
          '<div class="small" id="occ" style="margin-bottom:8px">' + O.related(base, all, 99).slice(1).map(l => '<label style="white-space:nowrap;margin-right:10px"><input type="checkbox" data-l="' + l.id + '"' + (picked.some(p => p.id === l.id) ? ' checked' : '') + '> ' + esc(l.name) + '</label>').join('') + '</div>' +
          '<div class="row" style="gap:6px;margin-bottom:8px"><button class="ib" id="oc0" aria-label="Start">|◀</button><button class="ib" id="oc1" aria-label="Back">◀</button><button class="pri" id="oc2" aria-label="Forward">▶</button><button class="ib" id="oc3" aria-label="End">▶|</button><span class="small mute" id="ocn"></span></div>' +
          '<div id="ocg" style="display:grid;gap:10px">' + picked.map((l, i) => '<div class="card" style="margin:0;min-width:0"><b>' + esc(l.name) + '</b><div id="ocb' + i + '" style="margin:6px 0"></div><div class="small" id="ocm' + i + '" style="line-height:1.8"></div></div>').join('') + '</div>');
      const B = Board(); if (!B || all.length < 2) return;
      picked.forEach((l, i) => { boards.push(new B(host.querySelector('#ocb' + i))); });
      fit(); show();
    };
    const show = () => {
      const max = O.longest(picked); idx = Math.max(0, Math.min(idx, max));
      picked.forEach((l, i) => { const s = O.upto(l, idx), p = new (C().Pos)().setFen(C().START); s.forEach(x => p.make(p.fromSan(x))); boards[i].set(p.fen(), { who: 2, anim: false, sound: false }); host.querySelector('#ocm' + i).innerHTML = fmt(l.sans, s.length); });
      const n = host.querySelector('#ocn'); if (n) n.textContent = 'Move ' + idx + ' of ' + max;
    };
    const go = d => { idx = d === 'start' ? 0 : d === 'end' ? 1e9 : idx + d; if (boards.length) show(); };
    const keys = e => { if (/INPUT|SELECT|TEXTAREA/.test((e.target || {}).tagName || '')) return; const k = { ArrowLeft: -1, ArrowRight: 1, Home: 'start', End: 'end' }[e.key]; if (k != null) { e.preventDefault(); go(k); } };
    const cleanup = () => { dead = true; kill(); root.removeEventListener('keydown', keys); root.removeEventListener('resize', onResize); host.onclick = host.onchange = null; };
    const onResize = () => { if (!dead) fit(); };
    host.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.id === 'ocb') { cleanup(); return back(); }
      const d = { oc0: 'start', oc1: -1, oc2: 1, oc3: 'end' }[b.id]; if (d != null) go(d);
    };
    host.onchange = e => {
      if (e.target.id === 'ocs') { picked = O.related(all.find(l => l.id === e.target.value), all); idx = 0; draw(); }
      else if (e.target.dataset.l) {   // tick/untick a related line; keep within the board limit
        const l = all.find(x => x.id === e.target.dataset.l);
        if (e.target.checked) { if (picked.length >= K.maxBoards) { e.target.checked = false; A && A.toast && A.toast('At most ' + K.maxBoards + ' boards'); return; } picked.push(l); } else picked = picked.filter(x => x.id !== l.id);
        draw();
      }
    };
    root.addEventListener('keydown', keys); root.addEventListener('resize', onResize);
    if (all.length) { const pref = all.find(l => O.related(l, all).length > 1) || all[0]; picked = O.related(pref, all); } else picked = [{ id: '', name: '', sans: [] }];
    draw();
    return cleanup;
  };
})(typeof window !== 'undefined' ? window : globalThis);
