// Repertoire trainer (TODO B2a): your own White and Black opening tree, drilled one position at a time with the SM-2 scheduler (BoardSense.sched, game id 'rep'),
// and a gap finder for your saved games ("you left your repertoire here, add this move?"). Opened from the Openings tab ("My repertoire").
// Tree (store 'repertoire') = { w: { key: [uci] }, b: { key: [uci] } }: side = the colour you play; key = position (FEN board, side, castling, en passant only when a capture
// is possible), so transpositions meet in one place. A key holds your move(s) when it is your turn and the replies you prepared when it is not.
// Repertoire (pure, runs in node; self-check tools/repertoire-test.js): key, empty, clean, add, addPgn, fromPgn, movesAt, stats, items, check, remove, lines, gap, dueItems. In the app also: sync() (puts every drill position into the scheduler), due() (due 'rep' items rebuilt from the tree, for Smart Tactics and the Daily card), open(host, back).
(function (root) {
  const C = () => root.Chess, UCI = /^[a-h][1-8][a-h][1-8][nbrq]?$/;
  const key = fen => {
    const f = String(fen).split(' '); let ep = f[3] || '-';
    if (ep !== '-') { const p = new (C().Pos)().setFen(fen); if (!p.legal().some(m => p.uci(m).slice(2, 4) === ep && Math.abs(p.b[m & 63]) === 1)) ep = '-'; }
    return [f[0], f[1], f[2], ep].join(' ');
  };
  const empty = () => ({ w: {}, b: {} });
  const clean = raw => { const t = empty(); if (!raw || typeof raw !== 'object') return t; ['w', 'b'].forEach(s => { const o = raw[s]; if (!o || typeof o !== 'object' || Array.isArray(o)) return; for (const k in o) if (Array.isArray(o[k])) { const a = o[k].filter(u => typeof u === 'string' && UCI.test(u)); if (a.length) t[s][k] = [...new Set(a)]; } }); return t; };
  const start = () => new (C().Pos)().setFen(C().START);
  const mineAt = (side, k) => k.split(' ')[1] === side;
  /* adds one line (uci moves from the start); returns how many moves were new. Stops at the first illegal move. */
  const add = (t, side, ucis) => { const p = start(), T = t[side]; let n = 0; for (const u of ucis) { const m = p.fromUci(u); if (!m) break; const k = key(p.fen()), a = T[k] = T[k] || []; if (!a.includes(u)) { a.push(u); n++; } p.make(m); } return n; };
  const movesAt = (t, side, k) => (t[side][k.split(' ').length > 4 ? key(k) : k] || []).slice();
  const stats = (t, side) => { const ks = Object.keys(t[side]).filter(k => t[side][k].length); return { positions: ks.length, mine: ks.filter(k => mineAt(side, k)).length }; };
  /* walks the tree from the start (shortest path first): calls fn(key, path, pos) once per position that has moves */
  const walk = (t, side, fn) => { const T = t[side], seen = new Set(), q = [[]]; while (q.length) { const path = q.shift(), p = start(); path.forEach(u => p.make(p.fromUci(u))); const k = key(p.fen()); if (seen.has(k) || !T[k] || !T[k].length) continue; seen.add(k); fn(k, path, p); T[k].forEach(u => { if (p.fromUci(u)) q.push(path.concat(u)); }); } return seen; };
  /* drill items: every position where it is your turn and you have a move. { key, fen, path, moves } */
  const items = (t, side) => { const out = []; walk(t, side, (k, path, p) => { if (mineAt(side, k)) out.push({ key: k, fen: p.fen(), path, moves: t[side][k].slice() }); }); return out; };
  const check = (t, side, k, uci) => movesAt(t, side, k).includes(uci);
  /* removes one move, then every position that can no longer be reached from the start */
  const remove = (t, side, k, uci) => { const T = t[side]; if (T[k]) { T[k] = T[k].filter(u => u !== uci); if (!T[k].length) delete T[k]; } const live = walk(t, side, () => { }); Object.keys(T).forEach(x => { if (!live.has(x)) delete T[x]; }); };
  /* every line from the start to a leaf (for the list view) */
  const lines = (t, side) => { const T = t[side], out = []; const go = (p, path, seen) => { const k = key(p.fen()), a = T[k]; if (!a || !a.length || seen.has(k)) { if (path.length) out.push(path); return; } seen.add(k); a.forEach(u => { const m = p.fromUci(u); if (!m) return; p.make(m); go(p, path.concat(u), seen); p.unmake(); }); seen.delete(k); }; go(start(), [], new Set()); return out; };
  /* PGN (one or more games, side lines in brackets, comments, NAGs) -> every line as uci moves from the start. A bad move ends that line. */
  const fromPgn = text => {
    const s = String(text || '').replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' ').replace(/^\s*\[[^\]]*\]\s*$/gm, ' ').replace(/\$\d+/g, ' ').replace(/([()])/g, ' $1 ');
    const out = []; let st = { path: [], dead: false }; const stack = [];
    const pos = path => { const p = start(); path.forEach(u => p.make(p.fromUci(u))); return p; };
    const emit = () => { if (st.path.length) out.push(st.path.slice()); };
    for (let tok of s.split(/\s+/)) {
      if (!tok) continue;
      if (tok === '(') { stack.push(st); st = { path: st.path.slice(0, -1), dead: false, sub: 1 }; continue; }
      if (tok === ')') { if (!stack.length) continue; emit(); st = stack.pop(); st.branched = true; continue; }
      if (/^(1-0|0-1|1\/2-1\/2|\*)$/.test(tok)) { emit(); st = { path: [], dead: false }; stack.length = 0; continue; }
      tok = tok.replace(/^\d+\.+/, '').replace(/[!?]+$/, ''); if (!tok || st.dead) continue;
      const p = pos(st.path), m = p.fromSan(tok); if (!m) { st.dead = true; continue; } st.path.push(p.uci(m));
    }
    while (stack.length) { emit(); st = stack.pop(); }
    emit(); return out;
  };
  const addPgn = (t, side, text) => fromPgn(text).reduce((n, l) => n + add(t, side, l), 0);
  /* the first move in a game (uci list) that leaves a known position: { ply, key, uci, mine, known } or null (stayed in book until the prep ended) */
  const gap = (t, side, ucis) => { const p = start(); for (let i = 0; i < ucis.length; i++) { const k = key(p.fen()), a = t[side][k]; if (!a || !a.length) return null; if (!a.includes(ucis[i])) return { ply: i, key: k, uci: ucis[i], mine: mineAt(side, k), known: a.slice().sort() }; const m = p.fromUci(ucis[i]); if (!m) return null; p.make(m); } return null; };
  const sanOf = (path, upto) => { const p = start(), out = []; path.slice(0, upto == null ? path.length : upto).forEach((u, i) => { const m = p.fromUci(u); if (!m) return; out.push((i % 2 === 0 ? (i / 2 + 1) + '. ' : '') + p.san(m)); p.make(m); }); return out.join(' '); };
  /* scheduler records of game 'rep' (id 'rep:<side>:<key>') rebuilt from the tree into the item shape Smart Tactics mounts: data { side, fen, ok [uci], title }. Positions no longer in the tree are skipped. */
  const dueItems = (t, recs) => {
    const by = {}; return (recs || []).map(r => {
      const side = String(r.itemId).split(':')[1]; if (side !== 'w' && side !== 'b') return null;
      const m = by[side] || (by[side] = Object.fromEntries(items(t, side).map(i => [i.key, i]))), i = m[String(r.itemId).slice(6)]; if (!i) return null;
      return Object.assign({}, r, { data: { side, fen: i.fen, ok: i.moves, title: 'My repertoire: ' + (i.path.length ? sanOf(i.path) : 'start position') } });
    }).filter(Boolean);
  };
  /* your games -> your usual repertoire (auto repertoire): per side, at each position within the first `plies` plies, the move you played most (needs `min` games), your score there;
     the opponent replies seen `min` times are kept so the tree is reachable. Returns { tree, scores: { side: { key: { uci: { n, w, d, l } } } } } (scores for your moves only). Games from a set-up position are skipped. */
  const fromGames = (games, o) => {
    o = Object.assign({ plies: 24, min: 2 }, o); const cnt = { w: {}, b: {} }, tree = empty(), scores = { w: {}, b: {} };
    (games || []).forEach(g => {
      if (!g || !g.human || g.startFen || !g.moves) return;
      const side = g.human > 0 ? 'w' : 'b', r = g.result === '1/2-1/2' ? 'd' : g.result === '1-0' ? (g.human > 0 ? 'w' : 'l') : g.result === '0-1' ? (g.human > 0 ? 'l' : 'w') : null, p = start();
      for (let i = 0; i < Math.min(g.moves.length, o.plies); i++) {
        const m = p.fromUci(g.moves[i]); if (!m) break;
        const k = key(p.fen()), s = cnt[side][k] = cnt[side][k] || {}, e = s[g.moves[i]] = s[g.moves[i]] || { n: 0, w: 0, d: 0, l: 0 }; e.n++; if (r) e[r]++; p.make(m);
      }
    });
    ['w', 'b'].forEach(side => {
      const seen = new Set(), q = [[]];
      while (q.length) {
        const path = q.shift(), p = start(); path.forEach(u => p.make(p.fromUci(u))); const k = key(p.fen()); if (seen.has(k)) continue; seen.add(k);
        const e = cnt[side][k]; if (!e) continue; const mine = mineAt(side, k), sc = x => (x.w + x.d / 2) / x.n;
        let list = Object.keys(e).filter(u => e[u].n >= o.min).sort((a, b) => e[b].n - e[a].n || sc(e[b]) - sc(e[a])); if (mine) list = list.slice(0, 1);
        list.forEach(u => { add(tree, side, path.concat(u)); if (mine) (scores[side][k] = scores[side][k] || {})[u] = e[u]; q.push(path.concat(u)); });
      }
    });
    return { tree, scores };
  };
  /* quiz items for PuzzleSets.addSet: each position where it is your turn, your usual move as the answer */
  const quiz = res => ['w', 'b'].reduce((out, side) => out.concat(items(res.tree, side).filter(i => res.scores[side][i.key]).map(i => ({ fen: i.fen, line: i.moves.slice(0, 1), title: 'My usual line: ' + (i.path.length ? sanOf(i.path) : 'start position') }))), []);
  const R = root.Repertoire = { key, empty, clean, add, addPgn, fromPgn, movesAt, stats, items, check, remove, lines, gap, dueItems, fromGames, quiz };
  if (typeof document === 'undefined' || !root.ChessApp) return;

  /* ---------- screens: Repertoire.open(host, back) draws into the Openings tab; returns a cleanup ---------- */
  const A = root.ChessApp, K = { drillMax: 20, replyMs: 450, showLines: 40 };   // drill round size, delay before the app's reply, lines listed on the home screen
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const load = () => clean(A.store.get('repertoire', null)), save = t => A.store.set('repertoire', t);
  const sched = () => root.BoardSense && root.BoardSense.sched;
  const sanAt = (fen, u) => { const p = new (C().Pos)().setFen(fen), m = p.fromUci(u); return m ? p.san(m) : u; };
  R.sync = () => { const S = sched(), t = load(); if (S) ['w', 'b'].forEach(side => items(t, side).forEach(i => S.add('rep', 'rep:' + side + ':' + i.key, { side }))); };
  R.due = () => { const S = sched(); if (!S) return []; R.sync(); return dueItems(load(), S.due('rep')); };
  R.open = (host, back) => {
    let side = A.store.get('repertoire-side', 'w'), board = null, timer = 0, dead = false;
    const t = load(), q = id => host.querySelector('#' + id), Board = root.ChessUI && root.ChessUI.Board;
    const kill = () => { clearTimeout(timer); if (board) { board.destroy(); board = null; } };
    const head = title => '<div class="row" style="margin-bottom:8px"><button class="ib" id="rpb">&larr; ' + title + '</button><b style="flex:1;margin-left:6px">My repertoire: ' + (side === 'w' ? 'White' : 'Black') + '</b></div>';
    /* home: side switch, counts, the lines, buttons */
    const home = () => {
      kill(); const st = stats(t, side), its = items(t, side), S = sched(), due = S ? its.filter(i => { const x = S.get('rep:' + side + ':' + i.key); return !x || x.due <= Date.now(); }).length : 0, L = lines(t, side);
      host.innerHTML = head('Openings') +
        '<div class="row" style="gap:6px;margin-bottom:8px"><button class="' + (side === 'w' ? 'pri' : 'ib') + '" data-side="w">I play White</button><button class="' + (side === 'b' ? 'pri' : 'ib') + '" data-side="b">I play Black</button></div>' +
        '<p class="small mute" style="margin:0 0 8px">' + (st.positions ? st.positions + ' positions, ' + st.mine + ' with your move. ' + (due ? '<b>' + due + ' to practice now.</b>' : 'Nothing due right now.') : 'Empty. Add moves by playing them on the board, or paste a PGN. Same positions from other move orders count once.') + '</p>' +
        '<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:10px"><button class="pri" id="rpd"' + (its.length ? '' : ' disabled') + '>▶ Practice' + (due ? ' (' + due + ')' : '') + '</button><button class="ib" id="rpa">Add moves</button><button class="ib" id="rpp">Paste PGN</button><button class="ib" id="rpg"' + (st.positions ? '' : ' disabled') + '>Check my games</button><button class="ib" id="rpf">Build from my games</button></div>' +
        '<div id="rpx"></div>' +
        (L.length ? '<h3>Your lines (' + L.length + ')</h3><div class="small" style="line-height:1.9">' + L.slice(0, K.showLines).map((l, i) => '<div class="row" style="gap:6px;border-bottom:1px solid var(--line)"><span style="flex:1">' + esc(sanOf(l)) + '</span><button class="ib" data-ed="' + i + '" title="Open this line to add or remove moves">Edit</button></div>').join('') + (L.length > K.showLines ? '<div class="mute">+ ' + (L.length - K.showLines) + ' more</div>' : '') + '</div>' : '');
      host.onclick = e => {
        const b = e.target.closest('button'); if (!b || b.disabled) return;
        if (b.dataset.side) { side = b.dataset.side; A.store.set('repertoire-side', side); return home(); }
        if (b.dataset.ed) return build(L[+b.dataset.ed]);
        if (b.id === 'rpb') { kill(); return back(); }
        if (b.id === 'rpa') return build([]);
        if (b.id === 'rpd') return drill();
        if (b.id === 'rpg') return gaps();
        if (b.id === 'rpf') return mine();
        if (b.id === 'rpp') { q('rpx').innerHTML = '<textarea id="rpt" rows="6" style="width:100%" placeholder="1. e4 e5 2. Nf3 (2. Bc4 Nf6) Nc6 3. Bb5 ..."></textarea><div class="row" style="gap:6px;margin:6px 0 10px"><button class="pri" id="rpi">Add to my ' + (side === 'w' ? 'White' : 'Black') + ' repertoire</button></div>'; return; }
        if (b.id === 'rpi') { const n = addPgn(t, side, q('rpt').value); save(t); A.toast && A.toast(n ? n + ' moves added.' : 'No new moves found in that text.'); return home(); }
      };
    };
    /* build: play both sides; every move is saved at once. Known moves here are buttons; ✕ removes a move and what hangs off it */
    const build = path0 => {
      kill(); host.onclick = null; let path = path0.slice();
      host.innerHTML = head('My repertoire') + '<div class="acw"><div id="rpbd"></div><div class="acside"><div class="acmsg" id="rpm"></div><div class="small" id="rpk"></div><div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px"><button class="ib" id="rpu">◀ Back one move</button><button class="ib" id="rp0">|◀ Start</button></div></div></div>';
      board = new Board(q('rpbd'));
      const show = () => {
        const p = start(); path.forEach(u => p.make(p.fromUci(u))); board.set(p.fen(), { who: 2, flipped: side === 'b' });
        const k = key(p.fen()), mine = mineAt(side, k), known = t[side][k] || [];
        q('rpm').innerHTML = (path.length ? '<b>' + esc(sanOf(path)) + '</b><br>' : '') + (mine ? 'Your move: play what you want to play here.' : 'Their move: play each reply you want to prepare.') + '<div class="small mute" style="margin-top:4px">Moves are saved as you play them.</div>';
        q('rpk').innerHTML = known.length ? '<div class="mute" style="margin:6px 0 2px">In your repertoire here:</div>' + known.map(u => '<span style="white-space:nowrap;margin-right:8px"><button class="ib" data-go="' + u + '">' + esc(sanAt(p.fen(), u)) + '</button><button class="ib" data-rm="' + u + '" title="Remove this move and the moves after it">✕</button></span>').join('') + (mine && known.length > 1 ? '<div class="small" style="color:var(--bad);margin-top:4px">You have ' + known.length + ' moves here. Both are drilled; most players keep one.</div>' : '') : '';
        q('rpk').onclick = e => { const g = e.target.closest('[data-go]'), r = e.target.closest('[data-rm]'); if (g) { path.push(g.dataset.go); show(); } else if (r) { remove(t, side, k, r.dataset.rm); save(t); show(); } };
      };
      board.onmove = mv => { const u = board.pos.uci(mv); path.push(u); add(t, side, path); save(t); show(); };
      q('rpu').onclick = () => { if (path.length) { path.pop(); show(); } }; q('rp0').onclick = () => { path = []; show(); };
      host.onclick = e => { if (e.target.closest('#rpb')) home(); };
      show();
    };
    /* drill: due positions first (SM-2), else every position in a shuffled round */
    const drill = () => {
      kill(); host.onclick = null; const S = sched(), all = items(t, side);
      if (S) all.forEach(i => S.add('rep', 'rep:' + side + ':' + i.key, { side })); const now = Date.now();   // after add: new items are due from the moment they are added
      let round = S ? all.filter(i => { const x = S.get('rep:' + side + ':' + i.key); return !x || x.due <= now; }) : [];
      const extra = !round.length; if (extra) round = all.slice().sort(() => Math.random() - .5);
      round = round.slice(0, K.drillMax); let n = 0, good = 0, t0 = 0, tried = false;
      host.innerHTML = head('My repertoire') + '<div class="acw"><div id="rpbd"></div><div class="acside"><div class="acmsg" id="rpm"></div><div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px" id="rpc"></div></div></div>';
      board = new Board(q('rpbd')); host.onclick = e => { if (e.target.closest('#rpb')) home(); };
      const next = () => {
        if (dead) return; if (n >= round.length) { board.who = 0; q('rpm').className = 'acmsg ok'; q('rpm').innerHTML = '✓ <b>Round done: ' + good + ' of ' + round.length + ' right first time.</b>' + (extra ? '<div class="small mute">Nothing was due, so this was extra practice.</div>' : ''); q('rpc').innerHTML = '<button class="pri" id="rpr">Again</button>'; q('rpr').onclick = drill; try { root.ProgSources && root.ProgSources.give('openings', { difficulty: 0.4, score: round.length ? good / round.length : 0, itemId: 'rep:' + side }); } catch (e) { } return; }
        const it = round[n], last = it.path.length ? it.path[it.path.length - 1] : null; tried = false;
        const p = start(); it.path.slice(0, -1).forEach(u => p.make(p.fromUci(u)));
        board.set(p.fen(), { who: 0, flipped: side === 'b' });
        q('rpm').className = 'acmsg'; q('rpm').innerHTML = '<span class="small mute">' + (n + 1) + ' of ' + round.length + '</span><br>' + (it.path.length ? esc(sanOf(it.path)) : 'Start position') + '<br><b>Your move.</b>'; q('rpc').innerHTML = '<button class="ib" id="rph">Show me</button>';
        const go = () => { board.who = side === 'w' ? 1 : -1; t0 = Date.now(); };
        if (last) { const m = p.fromUci(last); timer = setTimeout(() => { if (dead || !board) return; board.play(m); go(); }, K.replyMs); } else go();
        const miss = () => { tried = true; board.who = 0; const ok = it.moves.map(u => sanAt(it.fen, u)).join(' or '); q('rpm').className = 'acmsg no'; q('rpm').innerHTML = '✗ Your repertoire plays <b>' + esc(ok) + '</b> here.'; board.marks = {}; it.moves.forEach(u => { board.marks[C().sqIndex(u.slice(0, 2))] = 'hint'; board.marks[C().sqIndex(u.slice(2, 4))] = 'hint'; }); board.draw(); if (S) S.record('rep:' + side + ':' + it.key, 'again'); q('rpc').innerHTML = '<button class="pri" id="rpn">Next</button>'; q('rpn').onclick = () => { n++; next(); }; };
        q('rph').onclick = miss;
        board.onmove = mv => { if (tried) return; const u = board.pos.uci(mv); if (it.moves.includes(u)) { board.play(mv); board.who = 0; good++; if (S) S.record('rep:' + side + ':' + it.key, S.gradeOf(true, Date.now() - t0, 'rep')); q('rpm').className = 'acmsg ok'; q('rpm').innerHTML = '✓ ' + esc(sanAt(it.fen, u)); timer = setTimeout(() => { n++; next(); }, 700); } else { board.shake(); board.sel = -1; board.targets = []; board.draw(); miss(); } };
      };
      next();
    };
    /* gap finder: saved games where you or the opponent left your repertoire */
    const gaps = async () => {
      kill(); host.innerHTML = head('My repertoire') + '<div id="rpgl" class="small mute">Looking through your saved games...</div>'; host.onclick = e => { if (e.target.closest('#rpb')) home(); };
      let games = []; try { games = A.games && A.games.all ? await A.games.all() : []; } catch (e) { }
      const want = side === 'w' ? 1 : -1, found = [];
      games.forEach(g => { if (g.human !== want || g.startFen || !g.moves || !g.moves.length) return; const r = gap(t, side, g.moves); if (r) found.push({ g, r }); });
      const el = q('rpgl'); if (!el) return;
      if (!found.length) { el.innerHTML = 'No gaps found in ' + games.filter(g => g.human === want).length + ' saved games where you played ' + (side === 'w' ? 'White' : 'Black') + '. Import games in My games to check more.'; return; }
      el.className = 'small'; el.innerHTML = '<p class="mute">' + found.length + ' games left your repertoire. Add the move to prepare it next time.</p>' + found.slice(0, 50).map((x, i) => { const g = x.g, r = x.r, pre = g.moves.slice(0, r.ply), mv = sanOf(g.moves, r.ply + 1).split(' ').slice(-1)[0], fen = (() => { const p = start(); pre.forEach(u => p.make(p.fromUci(u))); return p.fen(); })();
        return '<div style="border-bottom:1px solid var(--line);padding:6px 0"><b>' + esc((g.white || 'White') + ' vs ' + (g.black || 'Black')) + '</b> <span class="mute">' + esc(String(g.date || '').slice(0, 10)) + '</span><br>Move ' + (Math.floor(r.ply / 2) + 1) + ': ' + (r.mine ? 'you played <b>' + esc(sanAt(fen, r.uci)) + '</b>, your repertoire says <b>' + esc(r.known.map(u => sanAt(fen, u)).join(' or ')) + '</b>.' : 'the opponent played <b>' + esc(sanAt(fen, r.uci)) + '</b>, which you have not prepared.') + ' <button class="ib" data-gadd="' + i + '">' + (r.mine ? 'Add ' + esc(mv) + ' too' : 'Add it and prepare a reply') + '</button></div>'; }).join('');
      el.onclick = e => { const b = e.target.closest('[data-gadd]'); if (!b) return; const x = found[+b.dataset.gadd], line = x.g.moves.slice(0, x.r.ply + 1); add(t, side, line); save(t); A.toast && A.toast('Added.'); if (x.r.mine) b.replaceWith('✓ added'); else build(line); };
    };
    /* auto repertoire: your usual moves from saved games, merge into the tree, quiz set */
    const mine = async () => {
      kill(); host.innerHTML = head('My repertoire') + '<div id="rpgl"><div class="skel" style="height:18px;margin-bottom:6px"></div><div class="skel" style="height:18px;width:70%"></div></div>'; host.onclick = e => { if (e.target.closest('#rpb')) home(); };
      let games = []; try { games = A.games && A.games.all ? await A.games.all() : []; } catch (e) { }
      const el = q('rpgl'); if (!el) return; const res = fromGames(games), rows = {}; let n = 0;
      ['w', 'b'].forEach(s => { rows[s] = items(res.tree, s).filter(i => res.scores[s][i.key]).map(i => { const u = i.moves[0], e = res.scores[s][i.key][u]; n++; return { fen: i.fen, san: sanAt(i.fen, u), n: e.n, pct: Math.round(100 * (e.w + e.d / 2) / e.n) }; }).sort((a, b) => b.n - a.n).slice(0, 5); });
      if (!n) { el.innerHTML = '<p class="small">Play a few more games. A move shows here once you have played it at least twice in the same position.</p>'; return; }
      const list = s => '<b>As ' + (s === 'w' ? 'White' : 'Black') + '</b>' + (rows[s].length ? rows[s].map(r => '<div style="border-bottom:1px solid var(--line);padding:4px 0">' + esc(r.san) + ' <span class="mute">' + r.n + ' games, score ' + r.pct + '%</span></div>').join('') : '<div class="mute">Nothing yet.</div>');
      el.innerHTML = '<div class="small">' + list('w') + '<br>' + list('b') + '</div><div class="row" style="gap:6px;margin-top:10px"><button class="pri" id="rpfa">Add to my repertoire</button><button class="ib" id="rpfq"' + (root.PuzzleSets && root.PuzzleSets.addSet ? '' : ' disabled') + '>Make a quiz</button></div>';
      el.onclick = e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.id === 'rpfa') { ['w', 'b'].forEach(s => Object.keys(res.tree[s]).forEach(k => { const a = t[s][k] = t[s][k] || []; res.tree[s][k].forEach(u => { if (!a.includes(u)) a.push(u); }); })); save(t); A.toast && A.toast('Added.'); b.disabled = true; }
        if (b.id === 'rpfq') { const id = root.PuzzleSets.addSet({ name: 'My usual lines', src: 'mine', items: quiz(res) }); A.toast && A.toast(id ? 'Quiz saved: My usual lines (Puzzles > Puzzle sets).' : 'Nothing to quiz yet.'); }
      };
    };
    home();
    return () => { dead = true; kill(); };
  };
})(typeof window !== 'undefined' ? window : globalThis);
