// The one move viewer: a move list (side lines indented), Start / Back / Forward / End / Flip, your own moves as a marked branch, "Back to the book", and an optional analysis switch (the app's EngineTerm on EngineHub).
// Needs web/js/move-tree.js (the model). Two parts: MovePanel.view(...) and keyAction(...) are pure (node tests: tools/move-panel-test.js); MovePanel.mount(...) is the thin DOM part.
// MovePanel.mount(host, { board, tree, at, play, engine: { storeKey, mount(el, fen), unmount() } | false, keys, compact, onGo(node), mark(node) }) -> { go(id), step(+-1), setTree(tree, at), at(), destroy() }
//   board: the app's board (set, play, pos, flipped, who, onmove, el). play: a legal move made on the board is added as by:'you'. keys: true = arrow keys, Home, End work (while no text box has the focus).
//   engine: omitted = the app's EngineTerm if it is loaded; false = no switch; { mount, unmount } = the host draws the analysis itself. mark(node) = a short extra text after a move.
(function (root) {
  const KEYS = { ArrowLeft: 'back', ArrowRight: 'fwd', ArrowUp: 'start', ArrowDown: 'end', Home: 'start', End: 'end' };
  const HK = [['back', 'Move list: back one move', 'ArrowLeft'], ['fwd', 'Move list: forward one move', 'ArrowRight'], ['start', 'Move list: go to the start', 'ArrowUp|Home'], ['end', 'Move list: go to the end', 'ArrowDown|End']];
  // the keys are in the app's shared key list from the start, like every other screen's (the '?' list, and the user can change them)
  if (root.Hotkeys && root.Hotkeys.def) HK.forEach(h => root.Hotkeys.def('moves', h[0], h[1], h[2]));
  const WORDS = { you: 'your line', engine: 'engine line' };

  // the last node when you keep taking the main continuation
  function endOf(tree, id) { let c = id; for (let n = tree.next(c); n != null; n = tree.next(c)) c = n; return c; }
  // key event -> 'back' | 'fwd' | 'start' | 'end' | null (uses the shared Hotkeys list when it is loaded)
  function keyAction(e) {
    if (!e || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return null;
    const H = root.Hotkeys; if (H && H.which) { const w = H.which(e, 'moves'); if (w) return w; }
    return KEYS[e.key] || null;
  }
  // everything the screen shows, from the tree and the current move. o: { play, engine (is analysis available), flipped }
  function view(tree, at, o) {
    o = o || {}; const cur = tree.node(at) ? at : 0, mine = new Map(); mine.set(0, false);
    const isMine = id => { if (mine.has(id)) return mine.get(id); const n = tree.node(id), v = !!n && (n.by !== 'book' || (n.parent != null && isMine(n.parent))); mine.set(id, v); return v; };
    const rows = tree.rows().map(r => {
      const n = tree.node(r.id), m = isMine(r.id), pm = n.parent != null && isMine(n.parent);
      return { id: r.id, depth: r.depth, label: r.label, san: n.san, cur: r.id === cur, by: n.by, mine: m, tag: m && !pm ? (WORDS[n.by] || 'your line') : '' };
    });
    const nxt = tree.next(cur), prv = tree.prev(cur), end = endOf(tree, cur), onMine = isMine(cur);
    const btn = (enabled, on, off) => ({ enabled: !!enabled, title: enabled ? on : off });
    const noMore = !o.play ? 'No more moves here.' : onMine ? 'This is the end of your line. Play another move on the board.' : 'No more book moves here. You can play your own move.';
    // the last book position on the way to here
    let book = 0; tree.path(cur).forEach(id => { if (!isMine(id)) book = id; });
    const lab = tree.label(cur);
    return {
      cur, rows, start: { id: 0, cur: cur === 0 },
      buttons: {
        start: btn(cur !== 0, 'Go to the start', 'You are at the start.'),
        back: btn(prv != null, 'Back one move', 'You are at the start.'),
        fwd: btn(nxt != null, 'Forward one move', noMore),
        end: btn(end !== cur, 'Go to the end of this line', 'You are at the end of this line.'),
        flip: btn(true, 'Turn the board around', '')
      },
      next: nxt, prev: prv, end,
      mine: onMine,
      backToBook: onMine ? { id: book, title: 'Leave your own moves and go back to the last book position' } : null,
      caption: (lab || 'Start position') + (onMine ? ' (' + (WORDS[tree.node(cur).by] || 'your line') + ')' : ''),
      hint: nxt == null ? noMore : '',
      engine: !!o.engine
    };
  }

  /* ---------- the DOM part ---------- */
  function mount(host, o) {
    o = o || {}; const doc = host.ownerDocument || document, B = o.board || null, compact = !!o.compact, play = !!o.play;
    let tree = o.tree, at = tree && tree.node(o.at) ? o.at : 0, term = null, engOn = false, dead = false, flipped = !!(B && B.flipped);
    const E = o.engine, custom = E && typeof E === 'object' && typeof E.mount === 'function', engAvail = E === false ? false : custom ? true : !!(root.EngineTerm && root.EngineHub);
    const eKey = (E && E.storeKey) || 'movepanel:engine', S = () => (root.ChessApp && root.ChessApp.store) || null;
    const el = doc.createElement('div'); el.className = 'mvp' + (compact ? ' mvp-c' : '');
    el.innerHTML = '<div class="mvp-bar"><button type="button" class="mvp-b" data-a="start">&#9198;<span class="mvp-w">Start</span></button><button type="button" class="mvp-b" data-a="back">&#9664;<span class="mvp-w">Back</span></button><button type="button" class="mvp-b" data-a="fwd"><span class="mvp-w">Forward</span>&#9654;</button><button type="button" class="mvp-b" data-a="end"><span class="mvp-w">End</span>&#9197;</button><button type="button" class="mvp-b" data-a="flip"><span class="mvp-w">Flip</span>&#8645;</button><button type="button" class="mvp-b mvp-eng" data-a="eng" aria-pressed="false" title="Show the engine\'s best moves for this position">Analysis</button></div>' +
      '<div class="mvp-cap" aria-live="polite"></div><div class="mvp-hint"></div><button type="button" class="mvp-book" data-a="book"></button>' +
      (compact ? '<details class="mvp-fold"><summary>Moves</summary><div class="mvp-list" role="list"></div></details>' : '<div class="mvp-list" role="list"></div>') + '<div class="mvp-eh"></div>';
    host.appendChild(el); const q = c => el.querySelector(c), list = q('.mvp-list'), eh = q('.mvp-eh');
    q('[data-a=eng]').hidden = !engAvail;
    [['start', 'Start'], ['back', 'Back'], ['fwd', 'Forward'], ['end', 'End'], ['flip', 'Flip']].forEach(x => q('[data-a=' + x[0] + ']').setAttribute('aria-label', x[1] === 'Flip' ? 'Flip the board' : x[1] === 'Start' ? 'Go to the start' : x[1] === 'End' ? 'Go to the end of the line' : x[1]));

    const sq = u => (root.Chess && root.Chess.sqIndex) ? [root.Chess.sqIndex(u.slice(0, 2)), root.Chess.sqIndex(u.slice(2, 4))] : null;
    const moveNo = n => tree.moveNo + Math.floor((n.ply + (tree.black ? 1 : 0)) / 2);
    function sync(id, anim) {   // put the board on this node
      if (!B || !B.set) return; const n = tree.node(id); if (!n) return;
      B.set(n.fen, { flipped, who: B.who || 0, last: n.uci ? sq(n.uci) : null, anim: !!anim });
    }
    function engineFen() { const n = tree.node(at); if (!n) return; if (custom) { try { E.mount(eh, n.fen); } catch (e) { } return; } if (term) term.setFen(n.fen, { moveNo: moveNo(n) }); }
    function setEngine(on, nosave) {
      if (on && !engAvail) on = false; if (on === engOn) return; engOn = on; const sv = S(); if (sv && !nosave) try { sv.set(eKey, on); } catch (e) { }
      q('[data-a=eng]').setAttribute('aria-pressed', on ? 'true' : 'false'); eh.style.display = on ? '' : 'none';
      if (on) {
        if (custom) { engineFen(); return; }
        try { term = root.EngineTerm.mount(eh, { board: B, compact: true, storeKey: eKey + ':term', onPlayLine: (f, pv) => { const n = tree.node(at); if (!n || n.fen !== f) return; const ids = tree.addLine(at, pv, { by: 'engine' }); if (ids.length) go(ids[0]); } }); term.open(); engineFen(); } catch (e) { term = null; engOn = false; q('[data-a=eng]').setAttribute('aria-pressed', 'false'); eh.style.display = 'none'; }
      } else { if (custom) { try { E.unmount && E.unmount(); } catch (e) { } } else if (term) { try { term.close(); term.destroy(); } catch (e) { } term = null; } eh.innerHTML = ''; }
    }
    function drawList(v) {
      list.innerHTML = '';
      const add = (r, start) => {
        const b = doc.createElement('button'); b.type = 'button'; b.className = 'mvp-m' + (r.cur ? ' on' : '') + (r.mine ? ' mine' : ''); b.dataset.id = r.id; b.setAttribute('role', 'listitem');
        if (r.cur) b.setAttribute('aria-current', 'true'); if (r.depth) b.style.paddingLeft = (8 + r.depth * 14) + 'px';
        b.textContent = start ? 'Start position' : r.label; if (!start) { b.title = r.by === 'book' ? '' : r.by === 'engine' ? "The engine's move: not from the book" : 'Your own move: not from the book'; }
        if (r.tag) { const t = doc.createElement('span'); t.className = 'mvp-tag'; t.textContent = r.tag; b.appendChild(t); }
        if (!start && o.mark) { let m = ''; try { m = o.mark(tree.node(r.id)); } catch (e) { } if (m) { const t = doc.createElement('span'); t.className = 'mvp-mk'; t.textContent = m; b.appendChild(t); } }
        list.appendChild(b);
      };
      add({ id: 0, cur: v.start.cur, depth: 0, mine: false }, true); v.rows.forEach(r => add(r));
    }
    function paint(redraw) {
      const v = view(tree, at, { play, engine: engAvail, flipped });
      if (redraw || !list.firstChild) drawList(v); else list.querySelectorAll('.mvp-m').forEach(b => { const on = +b.dataset.id === v.cur; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
      ['start', 'back', 'fwd', 'end', 'flip'].forEach(k => { const b = q('[data-a=' + k + ']'); b.disabled = !v.buttons[k].enabled; b.title = v.buttons[k].title; });
      q('.mvp-cap').textContent = v.caption; q('.mvp-cap').title = v.hint || v.caption; q('.mvp-hint').textContent = !compact && play ? v.hint : ''; q('.mvp-hint').hidden = compact || !play || !v.hint;
      const bk = q('[data-a=book]'); bk.hidden = !v.backToBook; if (v.backToBook) { bk.textContent = 'Back to the book'; bk.title = v.backToBook.title; bk.dataset.id = v.backToBook.id; }
      const cb = list.querySelector('.mvp-m.on'); if (cb && list.scrollHeight > list.clientHeight) { const t = cb.offsetTop - list.offsetTop; if (t < list.scrollTop || t + cb.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = Math.max(0, t - list.clientHeight / 2); }
    }
    function go(id, so) {
      so = so || {}; if (dead || !tree.node(id)) return null; const old = at; at = id;
      if (!so.noBoard) sync(id, id !== old && tree.prev(id) === old);
      paint(false); engineFen(); if (!so.silent && o.onGo) try { o.onGo(tree.node(id)); } catch (e) { } return id;
    }
    function step(d) { const t = d > 0 ? tree.next(at) : tree.prev(at); return t == null ? null : go(t); }
    function act(a) {
      if (a === 'start') return go(0); if (a === 'end') return go(endOf(tree, at)); if (a === 'back') return step(-1); if (a === 'fwd') return step(1);
      if (a === 'flip') { flipped = !flipped; sync(at, false); if (term) engineFen(); paint(false); return at; }
      if (a === 'book') { const v = view(tree, at, { play }); return v.backToBook ? go(v.backToBook.id) : null; }
      return null;
    }
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      if (b.dataset.a === 'eng') { setEngine(!engOn); return; }
      if (b.dataset.a) { act(b.dataset.a); return; } if (b.classList.contains('mvp-m')) go(+b.dataset.id);
    });
    // keys: only when asked for, and never while a text box has the focus
    const onKey = e => {
      const t = e.target; if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || '')) return; if (!host.isConnected) return;
      const a = keyAction(e); if (!a) return; e.preventDefault(); act(a);
    };
    if (o.keys) doc.addEventListener('keydown', onKey);
    // your own move on the board: add it to the tree and follow it
    const oldMove = B ? B.onmove : null;
    if (B && play) B.onmove = m => {
      if (dead) return; const u = B.pos.uci(m), id = tree.add(at, u, { by: 'you' });
      if (id == null) { if (B.shake) B.shake(); return; }
      B.play(m); at = id; paint(true); engineFen(); if (o.onGo) try { o.onGo(tree.node(id)); } catch (e) { }
    };
    if (B) sync(at, false);
    paint(true);
    { const sv = S(); eh.style.display = 'none'; if (engAvail && sv && sv.get(eKey, false)) setEngine(true); }
    return {
      go, step, at: () => at, el,
      setTree(t, a) { tree = t; at = tree.node(a) ? a : 0; sync(at, false); paint(true); engineFen(); },
      destroy() { dead = true; setEngine(false, true); if (o.keys) doc.removeEventListener('keydown', onKey); if (B && play && B.onmove) B.onmove = oldMove; el.remove(); }
    };
  }
  root.MovePanel = { view, keyAction, endOf, mount, KEYS };
  if (typeof module !== 'undefined') module.exports = root.MovePanel;
})(typeof window !== 'undefined' ? window : globalThis);
