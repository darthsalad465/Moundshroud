// Board Sense kit: helpers shared by every Board Sense game. Each game lives in its own file, boardsense-<id>.js, and registers itself.
// The rating, difficulty, repeats, streak and daily card all come from boardsense.js.
//   Flash & Rebuild        see a position for a few seconds, it disappears, put the pieces back
//   Visualization Ladder   see a position, then the board is hidden and you read a list of moves; say what is on a square afterwards
//   Spaced Tactic Sets     a Lichess puzzle (web/data/puzzles.json, built-in puzzles as fallback); a miss comes back later (the core handles the repeats)
//   Square Vision          questions with no board: square colour, same diagonal, bishop path, line of sight, knight distance; sprint or run (Coordinate Sniper in Mini-games is about square NAMES)
//   Threat Spotter         tap the enemy pieces the side to move can win for free (attacked, not defended)
// Positions come from the built-in puzzle positions (odd ones filtered out), so they look like real games.
(function () {
  const BS = window.BoardSense; if (!BS) return;
  const CS = () => window.ChessSet, C = () => window.Chess;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const LET = { p: 1, n: 2, b: 3, r: 4, q: 5, k: 6 }, GLYPH = { 1: '♙', 2: '♘', 3: '♗', 4: '♖', 5: '♕', 6: '♔', '-1': '♟', '-2': '♞', '-3': '♝', '-4': '♜', '-5': '♛', '-6': '♚' };
  const NAME = { 1: 'pawn', 2: 'knight', 3: 'bishop', 4: 'rook', 5: 'queen', 6: 'king' };
  const sqName = i => 'abcdefgh'[i & 7] + (8 - (i >> 3));
  /* the glyph set leans on fonts that draw some black and white pieces alike (Windows), so Board Sense draws the outlined SVG set instead */
  const piece = p => CS() ? CS().html(p, CS().cfg().pieces === 'glyph' ? 'classic' : undefined) : '<span class="pc ' + (p > 0 ? 'w' : 'b') + '">' + GLYPH[p] + '</span>';
  const cellsFromFen = f => { const a = new Array(64).fill(0); let i = 0; for (const ch of f.split(' ')[0]) { if (ch === '/') continue; if (/\d/.test(ch)) { i += +ch; continue; } a[i++] = (ch === ch.toUpperCase() ? 1 : -1) * LET[ch.toLowerCase()]; } return a; };
  const shuffle = (a, rnd) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  /* positions that look like real games: the built-in puzzle positions, minus the odd ones */
  const pool = () => (window.CHESS_PUZZLES || []).map((p, i) => ({ p, i })).filter(x => !window.PzFilter || PzFilter.cls(x.p.f) <= 1);
  const START_FEN = () => C().START;
  const fit = el => { const w = Math.min((el.parentElement || el).clientWidth || 360, Math.round(innerHeight * 0.8)); const base = Math.floor(w / 8 - 1), m = +((el.parentElement || el).dataset || {}).min; el.style.setProperty('--csz', Math.max(m ? Math.min(m, base) : 26, base) + 'px'); };   // data-min: a floor that gives way to the width, so a phone gets the full width
  /* a board drawn with the same markup and styles as the real one, so pieces and colours follow the player's settings */
  /* colour marks also get a sign (Leif is colourblind, Nov 8): green ✓, red ✗, orange !, purple ◆, yellow ▲, blue • */
  const MARKSIGN = { '#3a3': '✓', '#d33': '✗', '#f90': '!', '#a5f': '◆', '#cc3': '▲', '#38f': '•' };
  const grid = (cells, o) => {   // o.mark = { square: colour }; o.flip = drawn from Black's side (data-s stays the real square)
    o = o || {};
    const S = globalThis.ChessSet, co0 = S && S.cfg ? S.cfg().coords : 'off', co = co0 === 'out' || co0 === 'in' ? co0 : 'off', lb = co === 'out' && S.labels ? S.labels(!!o.flip) : null, sp = a => a.map(x => '<span>' + x + '</span>').join('');
    let h = '<div class="acbw"' + (co !== 'off' ? ' data-co="' + co + '"' : '') + '><div class="ranks">' + (lb ? sp(lb.r) : '') + '</div><div class="acb">';
    for (let j = 0; j < 64; j++) { const i = o.flip ? 63 - j : j, r = i >> 3, c = i & 7, flag = o.mark && o.mark[i], lab = co === 'in' ? (!(j & 7) ? '<span class="co r">' + (8 - r) + '</span>' : '') + (j >= 56 ? '<span class="co f">' + 'abcdefgh'[c] + '</span>' : '') : ''; h += '<div class="chs ' + ((r + c) & 1 ? 'd' : 'l') + '" data-s="' + i + '"' + (flag ? ' style="box-shadow:inset 0 0 0 4px ' + flag + '"' : '') + '>' + lab + (flag && MARKSIGN[String(flag).toLowerCase()] ? '<span class="mk-sign" aria-hidden="true">' + MARKSIGN[String(flag).toLowerCase()] + '</span>' : '') + (cells[i] ? piece(cells[i]) : '') + '</div>'; }
    return h + '</div><div class="files">' + (lb ? sp(lb.f) : '') + '</div></div>';
  };
  const sideName = s => s > 0 ? 'White' : 'Black';

  /* ================= shared by the games below ================= */
  const pick = (a, rnd) => a[Math.floor(rnd() * a.length)];
  const BLANK = () => new Array(64).fill(0);
  const KJ = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
  const inb = (y, x) => y >= 0 && y < 8 && x >= 0 && x < 8;
  const who = p => (p > 0 ? 'white ' : 'black ') + NAME[Math.abs(p)];
  const view = (host, cells, msg, o) => { host.innerHTML = '<div class="small" style="margin-bottom:6px">' + msg + '</div><div class="bs-fb">' + grid(cells, o) + '</div>'; fit(host.querySelector('.bs-fb')); };
  /* a real position with at least 5 pieces */
  const randPos = rnd => { const src = pool(); let f = START_FEN(); for (let t = 0; t < 10 && src.length; t++) { f = pick(src, rnd).p.f; if (cellsFromFen(f).filter(Boolean).length >= 5) break; } return f; };
  /* the same position with only n pieces left (both kings always stay) */
  const thin = (cells, n, rnd) => { const out = cells.map(p => Math.abs(p) === 6 ? p : 0); shuffle(cells.map((p, i) => i).filter(i => cells[i] && Math.abs(cells[i]) !== 6), rnd).slice(0, Math.max(0, n - 2)).forEach(i => { out[i] = cells[i]; }); return out; };
  /* tap squares to mark them, press Check; right when the marked squares are exactly `want`. base = squares drawn marked that cannot be tapped. */
  const picker = (host, cells, msg, want, done, base) => {
    const sel = new Set(), w = new Set(want), t0 = Date.now(); let over = false;
    const draw = () => { const mark = Object.assign({}, base); sel.forEach(i => { mark[i] = '#38f'; }); view(host, cells, msg, { mark }); host.insertAdjacentHTML('beforeend', '<button class="pri" data-c="1" style="margin-top:8px">Check</button>'); };
    const check = () => {
      over = true; const mark = {}; let bad = 0;
      new Set([...sel, ...w]).forEach(i => { const hit = sel.has(i) && w.has(i); if (!hit) bad++; mark[i] = hit ? '#3a3' : sel.has(i) ? '#f90' : '#d33'; });
      view(host, cells, bad ? 'Green was right, <span style="color:#d33">red</span> was missed, <span style="color:#f90">orange</span> was not one.' : 'All of them.', { mark });
      done({ ok: !bad, ms: Date.now() - t0, sel: [...sel] });
    };
    host.onclick = e => { if (over) return; if (e.target.closest('[data-c]')) return check(); const s = e.target.closest('.chs[data-s]'); if (!s) return; const i = +s.dataset.s; if (base[i]) return; if (sel.has(i)) sel.delete(i); else sel.add(i); draw(); };
    draw();
    return () => { over = true; host.onclick = null; };
  };
  /* show a position for ms, then call next (the button skips the wait) */
  const flashIt = (host, cells, msg, ms, next) => {
    view(host, cells, msg, null); host.insertAdjacentHTML('beforeend', '<button class="pri" data-g="go" style="margin-top:8px">I\'m ready</button>');
    let t = setTimeout(go, ms); function go() { clearTimeout(t); host.onclick = null; next(); }
    host.onclick = e => { if (e.target.closest('[data-g]')) go(); };
    return () => { clearTimeout(t); host.onclick = null; };
  };

  /* ================= memory kit (BS.kit.mem): shared by the memory games; numbers in BoardSense.config.kit ================= */
  const kc = () => BS.config.kit;
  /* attack map (row 0 is rank 8, so white pawns move toward row 0) */
  const attacks = (cells, from, to) => {
    const p = cells[from], t = Math.abs(p), dy = (to >> 3) - (from >> 3), dx = (to & 7) - (from & 7);
    if (!p || from === to) return false;
    if (t === 1) return dy === (p > 0 ? -1 : 1) && Math.abs(dx) === 1;
    if (t === 2) return Math.abs(dy * dx) === 2;
    if (t === 6) return Math.max(Math.abs(dy), Math.abs(dx)) <= 1;
    const diag = Math.abs(dy) === Math.abs(dx), line = !dy || !dx;
    if (!(t === 3 ? diag : t === 4 ? line : diag || line)) return false;
    const sy = Math.sign(dy), sx = Math.sign(dx);
    for (let y = (from >> 3) + sy, x = (from & 7) + sx; y !== (to >> 3) || x !== (to & 7); y += sy, x += sx) if (cells[y * 8 + x]) return false;
    return true;
  };
  const SQS = [...Array(64).keys()];
  const attackers = (cells, sq, side) => SQS.filter(i => cells[i] && Math.sign(cells[i]) === side && attacks(cells, i, sq));
  const reach = (cells, from) => SQS.filter(i => attacks(cells, from, i));
  /* every attack on an enemy piece and every defence of an own piece; pawn defending pawn only with pawnDefence */
  const relations = (cells, o) => {
    const out = [], pd = o && o.pawnDefence;
    cells.forEach((p, f) => { if (p) reach(cells, f).forEach(t => { const q = cells[t]; if (!q) return; const own = Math.sign(q) === Math.sign(p); if (own && !pd && Math.abs(p) === 1 && Math.abs(q) === 1) return; out.push({ from: f, to: t, kind: own ? 'defend' : 'attack' }); }); });
    return out;
  };
  const inCheck = (cells, side) => { const k = cells.indexOf(6 * side); return k >= 0 && attackers(cells, k, -side).length > 0; };

  /* real lines: a stretch of a famous game (CHESS_GAMES), or random legal moves from a puzzle position */
  const replay = (pos, sans) => { for (const s of sans) { const m = pos.fromSan(s); if (m == null) return false; pos.make(m); } return true; };
  const realLine = (plies, rnd, o) => {
    const start = o && o.startMin != null ? o.startMin : kc().startMin, Ch = C(), games = (window.CHESS_GAMES || []).map(g => ({ g, sans: (g.m || '').split(' ').filter(x => x && !/^\d+\.+$|^\d+\.\.\.|^[01]-[01]$|^1\/2/.test(x)) })).filter(x => x.sans.length >= start + plies);
    for (let t = 0; t < kc().lineTries && games.length; t++) {
      const { g, sans } = pick(games, rnd), ply0 = start + Math.floor(rnd() * (sans.length - plies - start + 1)), pos = new Ch.Pos().setFen(Ch.START);
      if (!replay(pos, sans.slice(0, ply0))) continue;
      const fen = pos.fen(), line = sans.slice(ply0, ply0 + plies); if (!replay(pos, line)) continue;
      return { fen, sans: line, endFen: pos.fen(), real: true, ply0, src: g.name || '', who: (g.who || '').split(',')[0] };
    }
    return null;
  };
  const randomLine = (plies, rnd) => {
    const src = pool(), fen = src.length ? pick(src, rnd).p.f : START_FEN(), pos = new (C().Pos)().setFen(fen), sans = [];
    for (let k = 0; k < plies; k++) { const legal = pos.legal(); if (!legal.length) break; const m = pick(legal, rnd); sans.push(pos.san(m)); pos.make(m); }
    return { fen, sans, endFen: pos.fen(), real: false, ply0: 0, src: '', who: '' };
  };
  const movesText = (sans, side0, num0) => { let s = '', side = side0, n = num0; sans.forEach((m, i) => { if (side > 0) s += (i ? ' ' : '') + n + '. ' + m; else { s += (i === 0 ? n + '... ' : ' ') + m; n++; } side = -side; }); return s; };
  const diff = (a, b) => SQS.filter(i => a[i] !== b[i]);
  /* facts about side's pieces (still on their square) and king: which answers the line changed, and as many that it did not */
  const factDiff = (before, after, side, rnd) => {
    const facts = [];
    SQS.forEach(i => { const p = after[i]; if (!p || Math.sign(p) !== side || before[i] !== p || Math.abs(p) === 6) return;
      facts.push({ kind: 'defended', sq: i, piece: Math.abs(p), before: attackers(before, i, side).length > 0, after: attackers(after, i, side).length > 0 });
      if ([3, 4, 5].includes(Math.abs(p))) facts.push({ kind: 'reach', sq: i, piece: Math.abs(p), before: reach(before, i).length, after: reach(after, i).length });
    });
    const k = after.indexOf(6 * side); if (k >= 0) facts.push({ kind: 'check', sq: k, piece: 6, before: inCheck(before, side), after: inCheck(after, side) });
    const changed = facts.filter(f => f.before !== f.after), same = facts.filter(f => f.before === f.after);
    return { changed, same: (rnd ? shuffle(same, rnd) : same).slice(0, changed.length) };
  };
  /* compare a rebuilt board with the true one (placed: 64-array or { sq: piece }) */
  const compareCells = (tru, placed, only) => {
    const r = { right: 0, total: 0, missing: [], wrong: [], extra: [] };
    (only || SQS).forEach(i => { const t = tru[i] || 0, p = placed[i] || 0; if (t) r.total++; if (t && p === t) r.right++; else if (t && !p) r.missing.push(i); else if (t) r.wrong.push(i); else if (p) r.extra.push(i); });
    return r;
  };

  /* screens: own styles, added once */
  const css = () => {
    if (document.getElementById('bsm-css')) return;
    const s = document.createElement('style'); s.id = 'bsm-css';
    s.textContent = '.bsm-two{display:flex;gap:12px;align-items:flex-start}.bsm-two>div{flex:1 1 0;min-width:0;max-width:420px}@media(max-width:' + kc().stackBelow + 'px){.bsm-two{flex-direction:column}.bsm-two>div{width:100%}}' +
      '.acb .chs.bsm-miss{outline:3px dashed #d33;outline-offset:-5px}.acb .chs.bsm-miss>*{opacity:.6}.acb .chs.bsm-x::after{content:"\\2715";position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#f90;font-weight:700;font-size:calc(var(--csz,40px)*.75);text-shadow:0 0 3px #000;pointer-events:none;z-index:2}' +
      '.bsm-nm{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin:8px 0}.bsm-ring circle{transition:stroke-dashoffset .6s}.bsm-nm.bs-celebrate .bsm-ring{animation:bsmPop .6s}@keyframes bsmPop{0%{transform:scale(.6)}60%{transform:scale(1.15)}100%{transform:scale(1)}}.bsm-next{font-size:18px;padding:10px 30px}' +
      '@media(prefers-reduced-motion:reduce){.bsm-nm *,.bsm-nm{animation:none!important;transition:none!important}}';
    document.head.appendChild(s);
  };
  const PIECES = [6, 5, 4, 3, 2, 1, -6, -5, -4, -3, -2, -1];
  /* piece buttons in the player's piece set; attr="value" on each; sel = the picked one; none = label of the 0 button (Erase, Empty square) */
  const pbtn = (p, attr, on) => '<button class="ib" ' + attr + '="' + p + '" style="padding:0;width:44px;height:44px' + (on ? ';outline:3px solid #38f' : '') + '">' + (CS() ? '<div class="acb" style="display:flex;grid-template:none;box-shadow:none!important;border-radius:0;overflow:visible;width:44px;height:44px;--sz:44px;align-items:center;justify-content:center;background:' + (p > 0 ? 'var(--sqL)' : 'var(--sqD)') + '"><div class="chs" style="position:relative;width:44px;height:44px">' + piece(p) + '</div></div>' : GLYPH[p]) + '</button>';
  const palette = (attr, sel, none, list) => { const l = list || PIECES; return '<div class="row" style="gap:4px;flex-wrap:wrap;max-width:460px">' + l.filter(p => p > 0).map(p => pbtn(p, attr, sel === p)).join('') + '</div><div class="row" style="gap:4px;flex-wrap:wrap;max-width:460px;margin-top:4px">' + l.filter(p => p < 0).map(p => pbtn(p, attr, sel === p)).join('') + '</div><div style="margin-top:6px"><button class="ib" ' + attr + '="0"' + (sel === 0 ? ' style="outline:3px solid #38f"' : '') + '>' + none + '</button></div>'; };
  /* rebuild board: pick a piece, tap a square to place it, tap again to clear; Check calls onDone(placed 64-array). only = the squares that may change */
  const rebuildBoard = (host, o) => {
    const cells = (o.start || BLANK()).slice(), ok = new Set(o.only || SQS); let sel = null, over = false;
    const draw = () => { host.innerHTML = '<div style="margin:6px 0">' + (o.msg || 'Pick a piece, then tap a square. Tap it again to clear it.') + '</div><div class="bs-fb bsm-rb">' + grid(cells) + '</div><div style="margin-top:8px">' + palette('data-p', sel, 'Erase', o.palette) + '</div><button class="pri" data-c="1" style="margin-top:8px">Check</button>'; fit(host.querySelector('.bsm-rb')); };
    host.onclick = e => {
      if (over) return; const p = e.target.closest('[data-p]'), s = e.target.closest('.bsm-rb .chs[data-s]');
      if (p) { sel = +p.dataset.p; draw(); }
      else if (s && ok.has(+s.dataset.s) && sel != null) { const i = +s.dataset.s; cells[i] = cells[i] === sel ? 0 : sel; draw(); }
      else if (e.target.closest('[data-c]')) { over = true; host.onclick = null; o.onDone(cells.slice()); }
    };
    draw();
    return () => { over = true; host.onclick = null; };
  };
  /* SVG arrows over one board: [{ from, to, color, style:'solid'|'dashed'|'cross' }] */
  const arrowsSvg = arrows => '<svg viewBox="0 0 8 8" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3">' + arrows.map(a => {
    const x1 = (a.from & 7) + .5, y1 = (a.from >> 3) + .5, x2 = (a.to & 7) + .5, y2 = (a.to >> 3) + .5, L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L, tx = x2 - ux * .25, ty = y2 - uy * .25, bx = tx - ux * .35, by = ty - uy * .35, c = a.color || '#3a3';
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, X = a.style === 'cross' ? '<path d="M' + (mx - .2) + ' ' + (my - .2) + 'L' + (mx + .2) + ' ' + (my + .2) + 'M' + (mx + .2) + ' ' + (my - .2) + 'L' + (mx - .2) + ' ' + (my + .2) + '" stroke="#f90" stroke-width=".12"/>' : '';
    return '<g opacity=".85"><line x1="' + x1 + '" y1="' + y1 + '" x2="' + bx + '" y2="' + by + '" stroke="' + c + '" stroke-width=".14" stroke-linecap="round"' + (a.style === 'dashed' ? ' stroke-dasharray=".25 .18"' : '') + '/><polygon points="' + tx + ',' + ty + ' ' + (bx - uy * .2) + ',' + (by + ux * .2) + ' ' + (bx + uy * .2) + ',' + (by - ux * .2) + '" fill="' + c + '"/>' + X + '</g>';
  }).join('') + '</svg>';
  /* side-by-side reveal (spec U5): true board with what was missed dashed, player board with wrong or extra pieces crossed; a toggle puts both on one board */
  const compareView = (container, tru, player, o) => {
    o = o || {}; css(); const lab = Object.assign({ true: 'Real position', player: 'Your board', overlay: 'Both on one board', split: 'Side by side' }, o.labels), cmp = compareCells(tru, player);
    const miss = cmp.missing.concat(cmp.wrong), cross = cmp.wrong.concat(cmp.extra); let one = !!o.overlay;
    const paint = (el, cls, sqs) => sqs.forEach(i => { const c = el.querySelector('.chs[data-s="' + i + '"]'); if (c) c.classList.add(cls); });
    const board = (key, cells, title) => '<div><div class="small" style="margin-bottom:4px"><b>' + esc(title) + '</b></div><div class="bs-fb bsm-' + key + '">' + grid(cells) + '</div></div>';
    const draw = () => {
      container.innerHTML = '<div class="bsm-two">' + board('t', tru, one ? lab.true + ' + ' + lab.player.toLowerCase() : lab.true) + (one ? '' : board('p', player, lab.player)) + '</div><button class="ib" data-cv="1" style="margin-top:6px">' + esc(one ? lab.split : lab.overlay) + '</button>';
      const t = container.querySelector('.bsm-t'), p = container.querySelector('.bsm-p');
      paint(t, 'bsm-miss', miss); if (one) paint(t, 'bsm-x', cmp.extra); else paint(p, 'bsm-x', cross);
      [t, p].forEach(b => { if (b) fit(b); });
      if (o.arrows && o.arrows.length) { const acb = t.querySelector('.acb'); acb.style.position = 'relative'; acb.insertAdjacentHTML('beforeend', arrowsSvg(o.arrows)); }
    };
    container.onclick = e => { if (e.target.closest('[data-cv]')) { one = !one; draw(); } };
    draw();
    return Object.assign(cmp, { stop: () => { container.onclick = null; } });
  };
  /* near-miss result (spec U3): "23 / 25" in a ring, never pass/fail; one big Next, goes on by itself unless the player taps */
  const nearMiss = (container, o) => {
    css(); const k = kc(), share = o.total ? o.right / o.total : 1, perfect = o.right >= o.total, R = 26, C2 = 2 * Math.PI * R; let gone = false, t = null;
    const head = perfect ? 'Perfect' : share >= k.soCloseFrom ? 'So close' : '';
    container.innerHTML = '<div class="bsm-nm' + (perfect ? ' bs-celebrate' : '') + '"><svg class="bsm-ring" width="64" height="64" viewBox="0 0 64 64" style="transform:rotate(-90deg)"><circle cx="32" cy="32" r="' + R + '" fill="none" stroke="var(--line,#555)" stroke-width="6"/><circle cx="32" cy="32" r="' + R + '" fill="none" stroke="' + (perfect ? '#3a3' : share >= k.soCloseFrom ? '#f90' : '#38f') + '" stroke-width="6" stroke-linecap="round" stroke-dasharray="' + C2 + '" stroke-dashoffset="' + C2 * (1 - share) + '"/></svg>' +
      '<div><div style="font-size:24px;font-weight:700">' + o.right + ' / ' + o.total + '</div>' + (head ? '<div style="font-size:16px">' + head + '</div>' : '') + '</div><button class="pri bsm-next">Next</button><div class="small mute bsm-wait" style="flex-basis:100%"></div></div>';
    const btn = container.querySelector('.bsm-next'), wait = container.querySelector('.bsm-wait');
    const go = () => { if (gone) return; stop(); if (o.onNext) o.onNext(); };
    const hold = e => { if (t && !btn.contains(e.target)) { clearTimeout(t); t = null; wait.textContent = 'Take your time. Press Next when you are ready.'; } };
    function stop() { gone = true; clearTimeout(t); document.removeEventListener('pointerdown', hold, true); document.removeEventListener('keydown', hold, true); }
    btn.onclick = go;
    if (k.autoNextMs > 0 && (perfect || k.autoNextOnMiss)) { t = setTimeout(go, k.autoNextMs); wait.textContent = 'Next round in ' + Math.round(k.autoNextMs / 1000) + ' s. Tap anywhere to stay.'; document.addEventListener('pointerdown', hold, true); document.addEventListener('keydown', hold, true); }
    else if (!perfect) wait.textContent = 'Look over what you missed. Press Next when you are ready.';
    try { btn.focus({ preventScroll: true }); } catch (e) { }
    return stop;
  };
  /* move types, static (no engine): kind(fen, uci, lastUci?) -> { check, capture, pawnBreak, recapture, trade, queenTrade, simplify, threat, label } or null for an illegal move.
     recapture = a capture on the target square of lastUci (the caller passes lastUci only when that move was a capture; no lastUci = false). Pins are ignored in trade/threat. */
  BS.addConfig('kit', { pawns: { holeRanks: [3, 4], outpostRanks: [4, 6] }, wrongHoldMs: 4000, autoNextOnMiss: false, lookBoost: { perMiss: 0.2, maxMisses: 5 },   // lookBoost: each miss in a row adds 20% view time to the look-then-rebuild games, up to 5 misses (x2)   // after a wrong answer: ms a sprint keeps the answer up (its clock waits); a round that was not perfect waits for Next instead of going on by itself
    moves: { simplifyPieces: 2, values: [0, 1, 3, 3, 5, 9, 0] }, arrows: { max: 5, color: '#f90' },
    playout: { hold: { failBelow: -3.0, maxMoves: 30, drawOk: true }, convert: { winAbove: 6.0, floor: 1.0, maxMoves: 40, drawOk: false }, thinkMs: 300, evalMs: 400, evalDepth: 3, delayMs: 350, graphClamp: 6 } });   // values by piece type 1..6 (p n b r q k)
  const kind = (fen, uci, lastUci) => {
    const Ch = C(); let pos, m; try { pos = new Ch.Pos().setFen(fen); m = typeof uci === 'string' && typeof fen === 'string' && pos.fromUci(uci); } catch (e) { return null; }
    if (!m) return null;
    const mc = kc().moves, val = t => mc.values[t], me = pos.side, before = cellsFromFen(fen), from = m & 63, to = (m >> 6) & 63, pawn = Math.abs(before[from]) === 1;
    pos.make(m); const cap = Math.abs(pos.stack[pos.stack.length - 1].cap), after = cellsFromFen(pos.fen()), capture = cap > 0;
    const trade = capture && attackers(after, to, -me).length > 0, queenTrade = trade && cap === 5 && Math.abs(after[to]) === 5;
    const left = s => after.filter(p => Math.sign(p) === s && Math.abs(p) > 1 && Math.abs(p) < 6).length;
    const simplify = queenTrade || (trade && left(1) <= mc.simplifyPieces && left(-1) <= mc.simplifyPieces);
    const hit = (c, i) => { const q = c[i]; if (!q || Math.sign(q) !== -me || Math.abs(q) === 6) return false; const a = attackers(c, i, me); return a.length > 0 && (!attackers(c, i, -me).length || a.some(x => val(Math.abs(c[x])) < val(Math.abs(q)))); };
    const threat = after.some((q, i) => hit(after, i) && !hit(before, i));   // new threats only: a piece already hanging before the move is no threat
    const pawnBreak = pawn && (cap === 1 || (Math.abs(after[to]) === 1 && after.some((q, i) => q === -me && attacks(after, to, i))));
    const check = pos.inCheck(), recapture = capture && typeof lastUci === 'string' && lastUci.slice(2, 4) === uci.slice(2, 4);
    return { check, capture, pawnBreak, recapture, trade, queenTrade, simplify, threat, label: simplify ? 'simplify' : trade ? 'trade' : check || threat || capture ? 'forcing' : 'quiet' };
  };
  /* arrow input, pure: arrowToggle(list, fen, from, to, max) -> { list (a new array), msg (null, or why nothing changed) }. The same from/to again removes it; a new one must be legal (any promotion) and fit under max. */
  const arrowToggle = (list, fen, from, to, max) => {
    list = list || []; const i = list.findIndex(a => a.from === from && a.to === to);
    if (i >= 0) return { list: list.filter((a, j) => j !== i), msg: null };
    let legal = false; try { legal = new (C().Pos)().setFen(fen).legal().some(m => (m & 63) === from && ((m >> 6) & 63) === to); } catch (e) { }
    if (!legal) return { list: list.slice(), msg: 'That is not a legal move.' };
    if (list.length >= max) return { list: list.slice(), msg: 'Only ' + max + ' arrows. Tap one again to remove it.' };
    return { list: list.concat([{ from, to }]), msg: null };
  };
  /* arrow input UI: drag a piece to a square, or tap the piece then the square; nothing is played. Returns { list(), clear(), stop } */
  const arrowInput = (host, o) => {
    css(); const k = kc().arrows, max = o.max || k.max, color = o.color || k.color; let list = [], sel = null, down = null, timer = null;
    host.innerHTML = '<div class="small bsm-am" style="min-height:1.4em;margin:4px 0"></div><div class="bs-fb bsm-ai" style="touch-action:none">' + grid(cellsFromFen(o.fen), { flip: !!o.flip }) + '</div>';
    const bd = host.querySelector('.bsm-ai'), acb = bd.querySelector('.acb'), msg = host.querySelector('.bsm-am'); fit(bd); acb.style.position = 'relative';
    const paint = () => { const old = acb.querySelector(':scope > svg'); if (old) old.remove(); acb.insertAdjacentHTML('beforeend', arrowsSvg(list.map(a => ({ from: o.flip ? 63 - a.from : a.from, to: o.flip ? 63 - a.to : a.to, color })))); /* o.flip: drawn from Black's side; squares in the list stay real */ bd.querySelectorAll('.chs').forEach(c => { c.style.outline = +c.dataset.s === sel ? '3px solid #38f' : ''; c.style.outlineOffset = '-3px'; }); };
    const say = t => { msg.textContent = t || ''; clearTimeout(timer); if (t) timer = setTimeout(() => { msg.textContent = ''; }, 2500); };
    const add = (f, t) => { const r = arrowToggle(list, o.fen, f, t, max); say(r.msg); if (r.list.length !== list.length || r.list.some((a, i) => a !== list[i])) { list = r.list; if (o.onChange) o.onChange(list.map(a => ({ from: a.from, to: a.to }))); } };
    const at = e => { const c = document.elementFromPoint(e.clientX, e.clientY), s = c && c.closest('.bsm-ai .chs[data-s]'); return s ? +s.dataset.s : null; };
    const onDown = e => { const s = at(e); if (s != null) { down = s; e.preventDefault(); } };
    const onUp = e => {
      const d = down, s = d == null ? null : at(e); down = null; if (s == null) return;
      if (s !== d) { add(d, s); sel = null; } else if (sel != null && sel !== s) { add(sel, s); sel = null; } else sel = sel === s ? null : s;
      paint();
    };
    bd.addEventListener('pointerdown', onDown); document.addEventListener('pointerup', onUp, true);
    paint();
    return { list: () => list.map(a => ({ from: a.from, to: a.to })), clear: () => { list = []; sel = null; paint(); if (o.onChange) o.onChange([]); }, stop: () => { clearTimeout(timer); bd.removeEventListener('pointerdown', onDown); document.removeEventListener('pointerup', onUp, true); host.innerHTML = ''; } };
  };
  const mem = { arrowToggle, arrowInput, attacks, attackers, reach, relations, inCheck, realLine, randomLine, movesText, diff, factDiff, compareCells, PIECES, palette, rebuildBoard, compareView, nearMiss, arrowsSvg };
  /* ---- play-out kit: engine reply, judge, losingPly, svgLine, evalGraph, start (runner) ---- */
  // the shared engine-play call (Fog uses it too): { move, score } or null when there is no move or the engine throws
  const reply = (pos, elo, ms) => { try { return C().think(pos, elo, ms); } catch (e) { return null; } };
  /* judge(evals, rules, drawn?): evals = the player's-side eval in pawns after EACH PLY played (not per player move); maxMoves counts full moves = 2*maxMoves plies; drawn = the game ended drawn.
     Hold (rules.failBelow set)         | Convert (no failBelow)
     drawn: drawOk ? 'draw' : 'fail'     | same
     last < failBelow -> 'fail'          | last >= winAbove -> 'win'; last < floor -> 'fail'
     plies >= 2*maxMoves -> 'win'        | plies >= 2*maxMoves -> 'limit'
     else 'going' (no evals = 'going'). A value exactly on failBelow / floor is not a fail; exactly on winAbove is a win. */
  const judge = (evals, rules, drawn) => {
    if (drawn) return rules.drawOk ? 'draw' : 'fail';
    if (!evals.length) return 'going';
    const e = evals[evals.length - 1], over = evals.length >= 2 * rules.maxMoves, st = rules.stop && rules.stop(evals);   // rules.stop(evals) -> 'win' | 'draw' | 'limit' | 'fail' | null: a game's own end rule (Hold & Convert)
    if (st && !(rules.failBelow != null ? e < rules.failBelow : e < rules.floor)) return st;   // below the line is always a fail, never a stall win/limit
    if (rules.failBelow != null) return e < rules.failBelow ? 'fail' : over ? 'win' : 'going';
    return e >= rules.winAbove ? 'win' : e < rules.floor ? 'fail' : over ? 'limit' : 'going';
  };
  // first ply index below the rule line (failBelow, else floor); none crossed = the ply with the biggest single drop; null if nothing dropped
  const losingPly = (evals, rules) => {
    const line = rules.failBelow != null ? rules.failBelow : rules.floor;
    if (line != null) { const i = evals.findIndex(e => e < line); if (i >= 0) return i; }
    let best = null, bd = 0; for (let i = 1; i < evals.length; i++) if (evals[i - 1] - evals[i] > bd) { bd = evals[i - 1] - evals[i]; best = i; }
    return best;
  };
  // tiny line chart for numbers only: svgLine(values, { w, h, min, max, mark (index), zero (value for a guide line) }) -> svg string
  const svgLine = (values, o) => {
    const w = o.w || 300, h = o.h || 100, lo = o.min, hi = o.max, X = i => values.length > 1 ? 4 + i * (w - 8) / (values.length - 1) : w / 2, Y = v => 4 + (hi - Math.min(hi, Math.max(lo, v))) * (h - 8) / ((hi - lo) || 1);
    const pts = values.map((v, i) => [X(i).toFixed(1), Y(v).toFixed(1)]);
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" width="100%" style="max-width:' + w + 'px">' +
      (o.zero != null ? '<line class="zero" x1="0" x2="' + w + '" y1="' + Y(o.zero).toFixed(1) + '" y2="' + Y(o.zero).toFixed(1) + '" stroke="#888" stroke-dasharray="3 3"/>' : '') +
      (o.mark != null && pts[o.mark] ? '<line class="mark" x1="' + pts[o.mark][0] + '" x2="' + pts[o.mark][0] + '" y1="0" y2="' + h + '" stroke="#d33" stroke-width="2"/>' : '') +
      (pts.length > 1 ? '<polyline fill="none" stroke="#38f" stroke-width="2" points="' + pts.map(p => p.join(',')).join(' ') + '"/>' : '') +
      pts.map(p => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3" fill="#38f"/>').join('') + '</svg>';
  };
  const evalGraph = (evals, o) => { const c = kc().playout.graphClamp; return svgLine(evals.map(v => Math.max(-c, Math.min(c, v))), { w: 300, h: 100, min: -c, max: c, zero: 0, mark: o && o.markPly }); };
  /* runner: start(host, { fen, side (1 white / -1 black), elo, thinkMs, evalMs, rules, onEnd({ result, evals, moves (uci), losingPly }) }) -> stop. The player moves by tapping; the engine replies; every ply is evaluated and judged. */
  const start = (host, o) => {
    css(); const Cc = C(), UI = window.ChessUI, pc = kc().playout, side = o.side, rules = o.rules, evals = [], moves = [], reps = {}; let dead = false, board = null, sel = -1, busy = false, timer = null;
    host.innerHTML = '<div class="bs-fb po-b"></div>'; const bd = host.querySelector('.po-b'); fit(bd); board = new UI.Board(bd); board.set(o.fen, { who: 0, flipped: side < 0, anim: false });
    const finish = (result, drawn) => { if (dead) return; dead = true; clearTimeout(timer); if (o.onEnd) o.onEnd({ result, evals, moves, losingPly: losingPly(evals, rules) }); };
    const afterPly = () => {
      const p = board.pos, legal = p.legal(); let drawn = false, e;
      if (!legal.length) { if (p.inCheck()) e = p.side === side ? -99 : 99; else drawn = true; }
      else { const key = p.key(); reps[key] = (reps[key] || 0) + 1; drawn = reps[key] >= 3 || p.half >= 100; }
      if (e == null) { let a = null; if (!drawn) { try { a = Cc.analyze(p, pc.evalDepth, o.evalMs || pc.evalMs); } catch (x) { } } e = a && a.length ? a[0][1] / 100 * (p.side === side ? 1 : -1) : evals.length ? evals[evals.length - 1] : 0; }
      evals.push(e); const r = judge(evals, rules, drawn);
      if (r !== 'going') return finish(r);
      if (p.side === side) { busy = false; board.draw(); } else { busy = true; timer = setTimeout(engine, pc.delayMs); }
    };
    const play = m => { moves.push(board.pos.uci(m)); board.play(m); afterPly(); };
    const engine = () => { if (dead) return; const r = reply(board.pos, o.elo, o.thinkMs || pc.thinkMs); if (!r || !r.move) return finish('draw'); play(r.move); };
    const click = sq => {
      if (dead || busy || board.pos.side !== side) return; const b = board.pos.b;
      if (sel < 0 || b[sq] * side > 0) { if (b[sq] * side > 0) sel = sq; return; }
      const c = board.pos.legal().filter(m => (m & 63) === sel && ((m >> 6) & 63) === sq); sel = -1;
      if (c.length) play(c.find(x => ((x >> 12) & 7) === 5) || c[0]); else board.shake();
    };
    const onDown = ev => { const s = ev.target.closest && ev.target.closest('.chs'); if (s) click(+s.dataset.s); };
    board.el.addEventListener('pointerdown', onDown, true);
    if (board.pos.side !== side) { busy = true; timer = setTimeout(engine, pc.delayMs); }
    return () => { dead = true; clearTimeout(timer); try { board.el.removeEventListener('pointerdown', onDown, true); board.destroy(); } catch (e) { } };
  };
  const playout = { reply, judge, losingPly, svgLine, evalGraph, start };

  /* per-theme stats from the round log (rounds with knobs.theme): { theme: { n, rate (last statsRate rounds), medianMs (last statsMedian solved rounds, null if none) } } */
  BS.themeStats = rounds => {
    const K = BS.config.tactic, by = {}, out = {};
    (rounds || BS.rounds('tactic')).forEach(r => { const t = r.knobs && r.knobs.theme; if (t) (by[t] = by[t] || []).push(r); });
    Object.keys(by).forEach(t => {
      const a = by[t], last = a.slice(-K.statsRate), ms = a.filter(r => r.ok && r.ms != null).slice(-K.statsMedian).map(r => r.ms).sort((x, y) => x - y), h = ms.length >> 1;
      out[t] = { n: a.length, rate: last.reduce((s, r) => s + r.ok, 0) / last.length, medianMs: ms.length ? (ms.length % 2 ? ms[h] : (ms[h - 1] + ms[h]) / 2) : null };
    });
    return out;
  };
  /* view time after a run of misses in this game (Leif: the lower you drop, the longer you get to look) */
  const lookMs = (id, ms) => { const b = kc().lookBoost, r = BS.rounds(id); let n = 0; for (let i = r.length - 1; i >= 0 && !r[i].ok && n < b.maxMisses; i--) n++; return Math.round(ms * (1 + b.perMiss * n)); };
  /* B9 simultaneous boards (1 to 3, Ladder / Square Vision / Threat Spotter): the "boards" select, a wrapper whose sections sit side by side (wrap on a narrow window), each board's own contrast (a filter, so every board colour and theme still works), squares never under 44 px */
  const multi = {
    select: (n, max) => '<select data-bd="1" aria-label="Boards at once">' + [1, 2, 3].filter(k => k <= max).map(k => '<option value="' + k + '"' + (k === n ? ' selected' : '') + '>' + k + (k === 1 ? ' board' : ' boards') + '</option>').join('') + '</select>',
    wrap: inner => '<div style="display:flex;flex-wrap:wrap;gap:14px">' + inner + '</div>',
    section: (k, inner) => '<section data-k="' + k + '" style="flex:1 1 min(100%,360px);min-width:0">' + inner + '</section>',
    filter: (k, cs) => 'filter:contrast(' + (cs[k % cs.length] || 1) + ')',
    min44: root => root.querySelectorAll('.bs-fb').forEach(b => { const pw = (b.parentElement && b.parentElement.clientWidth) || 360, f = Math.min(44, Math.floor(pw / 8 - 1)); if (parseInt(b.style.getPropertyValue('--csz'), 10) < f) b.style.setProperty('--csz', f + 'px'); })
  };
  BS.kit = { multi, lookMs,CS, esc, LET, NAME, sqName, piece, cellsFromFen, shuffle, pool, START_FEN, fit, grid, sideName, pick, BLANK, KJ, inb, who, view, randPos, thin, picker, flashIt, C, GLYPH, mem, moves: { kind }, playout };

  /* ----- U1 feedback, U2 combo, U4 rung: the play loop in boardsense.js calls these, so every game gets them ----- */
  const UI = BS.addConfig('ui', {
    combo: [[0, 1], [3, 1.5], [6, 2], [10, 3]],                 // [right in a row from, session points multiplier]
    points: 10,                                                 // session points for a fully right round, before the multiplier (session only: never XP or ratings)
    revealGap: 80, pulseMs: 450, celebrateMs: 1200,             // ms between revealed items; length of the green / amber pulse; celebrate burst
    burst: { small: 8, medium: 16, big: 32 },                   // dots in a celebrate burst
    sounds: { correct: 'tile', wrong: 'sniff', small: 'good', medium: 'levelup', big: 'win' },   // sfx.js voices (Web Audio, follow the app's sound on/off and volume)
    celebrateOn: { 'bs:rankUp': 'medium', 'bs:motifTierUp': 'small', 'bs:streakMilestone': 'big', 'bs:ghostBeaten': 'small' },
    rungLabel: 'Level {level}',                                 // rung text: default and per game id; {level} or any item field, {a.b} reads deeper, {x:s} shows ms as seconds. A missing field stays as written. A game may also give register({ rungLabel(level, item) })
    rungLabels: { sight: 'Level {level} / {type}', threat: '{pieces} pieces / {kind}', vis: '{plies} plies', tactic: 'Puzzle level {level}', flash: '{viewMs:s} / {n} pieces',
      ghost: '{plies} plies', lines: '{viewMs:s} / {pieces} pieces', fog: 'Fog: {size}, moves every {moveEvery}' }
  });
  const sfx = n => { try { if (typeof A !== 'undefined' && A.sfx && n) A.sfx.play(n); } catch (e) { } };
  const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  const fxCss = () => {
    if (typeof document === 'undefined' || document.getElementById('bs-fx-css')) return; const s = document.createElement('style'); s.id = 'bs-fx-css';
    s.textContent = '@keyframes bsOk{0%{box-shadow:0 0 0 0 rgba(60,180,90,.7)}100%{box-shadow:0 0 0 14px rgba(60,180,90,0)}}@keyframes bsShake{25%{transform:translateX(-4px)}75%{transform:translateX(4px)}}@keyframes bsGlow{50%{box-shadow:0 0 10px 2px gold}}@keyframes bsDot{to{transform:translate(var(--x),var(--y));opacity:0}}' +
      '.bs-fx-ok{animation:bsOk var(--bsfx) ease-out}.bs-fx-bad{outline:2px solid #e0a030;outline-offset:2px;border-radius:6px}.bs-fx-miss{opacity:0;transition:opacity .3s}.bs-fx-miss.on{opacity:1}.bs-shake{animation:bsShake .3s 2}.bs-glow{animation:bsGlow .6s}' +
      '.bs-combo{display:inline-flex;gap:4px;align-items:center;font-size:12px;padding:1px 6px;border-radius:9px;background:var(--card2,rgba(128,128,128,.15))}.bs-combo.hot{background:rgba(60,180,90,.22);color:var(--ok,#3b5);font-weight:700}.bs-up{color:var(--ok,#3b5)}' +
      '@keyframes bsCombo{0%{box-shadow:0 0 0 0 rgba(60,180,90,.9)}100%{box-shadow:0 0 0 26px rgba(60,180,90,0)}}.bs-fx-combo{animation:bsCombo var(--bsfx) ease-out 2;border-radius:8px}' +
      '@keyframes bsNote{0%{opacity:0;transform:translate(-50%,8px)}15%,80%{opacity:1;transform:translate(-50%,0)}100%{opacity:0}}.bs-combo-note{position:fixed;left:50%;top:18%;transform:translateX(-50%);z-index:9999;pointer-events:none;padding:8px 16px;border-radius:999px;background:#2f9a4f;color:#fff;font-weight:700;font-size:18px;box-shadow:0 4px 14px rgba(0,0,0,.3);animation:bsNote 1.6s ease-out forwards}' +
      '.bs-burst{position:fixed;left:50%;top:40%;pointer-events:none;z-index:9999}.bs-burst i{position:absolute;width:8px;height:8px;border-radius:50%;animation:bsDot var(--bsfx) ease-out forwards}' +
      '@media (prefers-reduced-motion:reduce){.bs-fx-ok,.bs-shake,.bs-glow{animation:none}.bs-fx-miss{transition:none}}';
    document.head.appendChild(s);
  };
  const flash = (el, cls) => { if (!el || !el.classList) return; fxCss(); el.style.setProperty('--bsfx', UI.pulseMs + 'ms'); el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), UI.pulseMs + 50); };
  const fx = {
    correct: el => { sfx(UI.sounds.correct); flash(el, 'bs-fx-ok'); },
    wrong: el => { sfx(UI.sounds.wrong); if (!el || !el.classList) return; fxCss(); el.classList.add('bs-fx-bad'); setTimeout(() => el.classList.remove('bs-fx-bad'), UI.pulseMs * 3); },
    /* missed items fade in one after another */
    reveal: missed => { fxCss(); const gap = reduced() ? 0 : UI.revealGap; Array.from(missed || []).forEach((el, i) => { el.classList.add('bs-fx-miss'); setTimeout(() => el.classList.add('on'), 20 + i * gap); }); },
    celebrate: size => {
      const k = UI.burst[size] ? size : 'small'; sfx(UI.sounds[k]); if (reduced() || typeof document === 'undefined' || !document.body) return; fxCss();
      const b = document.createElement('div'); b.className = 'bs-burst'; b.style.setProperty('--bsfx', UI.celebrateMs + 'ms');
      for (let i = 0, n = UI.burst[k]; i < n; i++) { const a = 2 * Math.PI * i / n, r = 60 + 40 * Math.random(), d = document.createElement('i'); d.style.cssText = '--x:' + Math.round(Math.cos(a) * r * (k === 'big' ? 2 : 1)) + 'px;--y:' + Math.round(Math.sin(a) * r * (k === 'big' ? 2 : 1)) + 'px;background:hsl(' + (i * 47 % 360) + ',80%,55%)'; b.appendChild(d); }
      document.body.appendChild(b); setTimeout(() => b.remove(), UI.celebrateMs + 100);
    },
    /* the multiplier went up (3, 6, 10 right in a row): a strong green pulse on the round and a short note; the note shows with reduced motion too */
    combo: (el, c) => {
      if (!c || !c.step) return; sfx(UI.sounds.small); fxCss();
      if (el && el.classList && !reduced()) { el.style.setProperty('--bsfx', UI.pulseMs * 2 + 'ms'); el.classList.remove('bs-fx-combo'); void el.offsetWidth; el.classList.add('bs-fx-combo'); setTimeout(() => el.classList.remove('bs-fx-combo'), UI.pulseMs * 4 + 50); }
      if (typeof document === 'undefined' || !document.body) return;
      const t = document.createElement('div'); t.className = 'bs-combo-note'; t.textContent = c.n + ' in a row · points x' + c.mult; document.body.appendChild(t); setTimeout(() => t.remove(), UI.celebrateMs + 400);
    }
  };
  const onBus = () => { try { const bus = window.ChessApp && ChessApp.bus; if (!bus || !bus.on) return false; Object.keys(UI.celebrateOn).forEach(n => bus.on(n, () => fx.celebrate(UI.celebrateOn[n]))); return true; } catch (e) { return false; } };
  if (!onBus() && window.addEventListener) window.addEventListener('load', onBus);

  /* U2: right rounds in a row build a multiplier for session points; a miss resets it. Kept for the page session only (so it runs across Daily card rounds), never saved. */
  const combo = { n: 0, pts: 0 };
  const mult = n => UI.combo.reduce((m, s) => n >= s[0] ? s[1] : m, 1);
  /* one round: returns { n, mult, add, pts, step (multiplier went up), broke (a run of 1+ ended) } */
  const comboRound = (ok, score) => {
    const before = mult(combo.n), broke = !ok && combo.n > 0; combo.n = ok ? combo.n + 1 : 0;
    const m = mult(combo.n), add = ok ? Math.round(UI.points * (score == null ? 1 : score) * m) : 0; combo.pts += add;
    return { n: combo.n, mult: m, add, pts: combo.pts, step: m > before, broke };
  };
  const comboHtml = () => '<span class="bs-combo' + (mult(combo.n) > 1 ? ' hot' : '') + '" title="Session points (not XP)">' + (combo.n >= 2 ? '&#128293; ' + combo.n + ' in a row &middot; ' : '') + combo.pts + ' pts &middot; ' + mult(combo.n) + 'x</span>';

  /* U4: the rung = one label for the current difficulty. Best and last rung per game are saved in ChessApp.store 'bs-rung'. */
  const rungMem = {};
  const rungs = () => { try { return window.ChessApp.store.get('bs-rung', rungMem) || {}; } catch (e) { return rungMem; } };
  const rungLabel = (id, level, item) => {
    const g = BS.list().find(x => x.id === id);
    if (g && typeof g.rungLabel === 'function') { try { const t = g.rungLabel(level, item); if (t) return String(t); } catch (e) { } }
    const v = Object.assign({}, item && typeof item === 'object' ? item : {}, { level });
    return String(UI.rungLabels[id] || UI.rungLabel).replace(/\{([\w.]+)(:s)?\}/g, (m, k, sec) => { const x = k.split('.').reduce((o, p) => o == null ? o : o[p], v); return x == null || typeof x === 'object' ? m : sec ? Math.round(x / 100) / 10 + ' s' : x; });
  };
  /* note the rung a round is played at: returns { label, up (higher than the last one played), best } */
  const rungNote = (id, level, item) => {
    const all = rungs(), was = all[id], label = rungLabel(id, level, item), up = !!(was && level > was.cur);
    const best = !was || level >= was.best ? { best: level, bestLabel: label } : { best: was.best, bestLabel: was.bestLabel };
    all[id] = Object.assign({ cur: level, label }, best);
    try { window.ChessApp.store.set('bs-rung', all); } catch (e) { Object.assign(rungMem, all); }
    return { label, up, best: best.bestLabel };
  };
  const rungTile = id => { const r = rungs()[id]; return r ? 'Rung ' + esc(r.label) + (r.best > r.cur ? ' &middot; best ' + esc(r.bestLabel) : '') : ''; };

  /* ================= K1 pawn kit (BS.kit.pawns) =================
     Works on a 64-cell board like cellsFromFen gives (index 0 = a8, 63 = h1; white pawn 1, black pawn -1, other pieces are ignored).
     side: 1 = white, -1 = black. Every list function returns square indices (sorted); islands returns a number.
       isolated(cells, side)   pawns with no friendly pawn on a neighbouring file
       doubled(cells, side)    every pawn on a file that holds two or more of the side's pawns
       passed(cells, side)     no enemy pawn ahead of it on its file or a neighbouring file
       backward(cells, side)   not isolated, no friendly pawn beside or behind it on a neighbouring file, and the square in front is attacked by an enemy pawn
       islands(cells, side)    number of groups of neighbouring files that hold a pawn
       holes(cells, side)      squares (no own pawn on them) on the side's ranks 3-4 (its own half) that no pawn of the side can ever attack
       outposts(cells, side)   squares on the side's ranks 4-6 that no enemy pawn can ever attack (ranks counted from the enemy: 3-5) and are guarded by one of the side's pawns
       names(cells)            [{ name, side }] common structures found (pawns only); side = the side that owns the first pattern of the structure (0 for 'Open centre' / 'Closed centre')
       NAMES                   all structure names the detector knows
       rank(sq, side)          rank counted from the side's own back rank (1-8);  sqOf(file 0-7, rank, side) is the inverse
     The numbers (hole ranks) live in BoardSense.config.kit.pawns. */
  const pawns = (() => {
    const cfg = () => (BS.config && BS.config.kit && BS.config.kit.pawns) || { holeRanks: [3, 4], outpostRanks: [4, 6] };
    const rank = (i, s) => s > 0 ? 8 - (i >> 3) : (i >> 3) + 1;
    const sqOf = (f, k, s) => (s > 0 ? 8 - k : k - 1) * 8 + f;
    const mine = (cells, s) => { const o = []; for (let i = 0; i < 64; i++) if (cells[i] === s) o.push(i); return o; };
    const count = (cells, s) => { const n = new Array(8).fill(0); mine(cells, s).forEach(i => n[i & 7]++); return n; };
    const isolated = (cells, s) => { const n = count(cells, s); return mine(cells, s).filter(i => !(n[(i & 7) - 1] || n[(i & 7) + 1])); };
    const doubled = (cells, s) => { const n = count(cells, s); return mine(cells, s).filter(i => n[i & 7] > 1); };
    const passed = (cells, s) => { const en = mine(cells, -s); return mine(cells, s).filter(p => !en.some(q => Math.abs((q & 7) - (p & 7)) <= 1 && rank(q, s) > rank(p, s))); };
    const backward = (cells, s) => { const my = mine(cells, s), en = mine(cells, -s); return my.filter(p => {
      const f = p & 7, k = rank(p, s), sup = my.some(q => Math.abs((q & 7) - f) === 1);
      return k < 7 && sup && !my.some(q => Math.abs((q & 7) - f) === 1 && rank(q, s) <= k) && en.some(q => Math.abs((q & 7) - f) === 1 && rank(q, s) === k + 2); }); };
    const islands = (cells, s) => { const n = count(cells, s); let c = 0; for (let f = 0; f < 8; f++) if (n[f] && !(f && n[f - 1])) c++; return c; };
    const holesIn = (cells, s, lo, hi) => { const my = mine(cells, s), out = []; for (let k = lo; k <= hi; k++) for (let f = 0; f < 8; f++) {
      const i = sqOf(f, k, s); if (cells[i] === s) continue;
      if (!my.some(q => Math.abs((q & 7) - f) === 1 && rank(q, s) <= k - 1)) out.push(i); } return out.sort((a, b) => a - b); };
    const holes = (cells, s) => { const r = cfg().holeRanks; return holesIn(cells, s, r[0], r[1]); };
    const outposts = (cells, s) => { const r = cfg().outpostRanks, my = mine(cells, s);
      return holesIn(cells, -s, 9 - r[1], 9 - r[0]).filter(i => my.some(q => Math.abs((q & 7) - (i & 7)) === 1 && rank(q, s) === rank(i, s) - 1)); };
    /* a pattern says, per file letter: a number = a pawn of that relative rank must stand there, '*' = at least one pawn, 0 = no pawn on the file.  a = the side's pawns, b = the other side's pawns */
    const PATTERNS = [
      { name: 'IQP', a: { d: '*', c: 0, e: 0 } },
      { name: 'Hanging pawns', a: { c: '*', d: '*', b: 0, e: 0 }, b: { c: 0, d: 0 } },
      { name: 'Carlsbad', a: { d: 4, e: 3, c: 0 }, b: { d: 4, c: 3, e: 0 } },
      { name: 'Maroczy bind', a: { c: 4, e: 4, d: 0 }, b: { d: 3, c: 0 } },
      { name: 'Stonewall', a: { c: 3, d: 4, e: 3, f: 4 } },
      { name: 'Hedgehog', a: { a: 3, b: 3, d: 3, e: 3, c: 0 } },
      { name: 'French chain', a: { d: 4, e: 5 }, b: { d: 4, e: 3 } },
      { name: "King's Indian chain", a: { c: 4, d: 5, e: 4 }, b: { d: 3, e: 4 } },
      { name: 'Benoni', a: { c: 4, d: 5, e: 4 }, b: { c: 4, d: 3, e: 0 } }
    ];
    const fits = (cells, s, spec) => Object.keys(spec).every(l => { const f = 'abcdefgh'.indexOf(l), v = spec[l], n = count(cells, s)[f];
      return v === 0 ? n === 0 : v === '*' ? n > 0 : cells[sqOf(f, v, s)] === s; });
    /* centre files d and e: open = no pawn of either side; closed = on both files a white and a black pawn stand head to head (black pawn directly in front of the white one) */
    const blocked = (cells, f) => mine(cells, 1).some(q => (q & 7) === f && cells[q - 8] === -1);
    PATTERNS.push({ name: 'Open centre', test: c => !count(c, 1)[3] && !count(c, 1)[4] && !count(c, -1)[3] && !count(c, -1)[4] },
      { name: 'Closed centre', test: c => blocked(c, 3) && blocked(c, 4) });
    const names = cells => { const out = []; PATTERNS.forEach(p => p.test ? p.test(cells) && out.push({ name: p.name, side: 0 }) : [1, -1].forEach(s => { if (fits(cells, s, p.a) && (!p.b || fits(cells, -s, p.b))) out.push({ name: p.name, side: s }); })); return out; };
    return { isolated, doubled, passed, backward, islands, holes, outposts, names, rank, sqOf, PATTERNS, NAMES: PATTERNS.map(p => p.name) };
  })();
  /* ================= custom games (B15): "Create custom game" for every game that says register({ custom: { needs: ['fen'] | ['fen','line'], make(pos, ctx) } }) =================
     pos = { fen, i, set, line?, best? }; ctx = { level, seed, rnd, base } where base is the game's own random item for that level, so its knobs (mode, boards, time) stay; make returns the item built on pos.
     'line' = the engine's best line (uci list, cached in the set): EngineHub when it answers, else the built-in engine, so it works with no server and AI off.
     Sets: ChessApp.store 'bs-custom' { sets: [{ id, game, name, t, items: [{ fen, src, cache? }] }] }, one game each; items are scheduled with BS.sched under itemId 'custom:<set>:<i>'. Numbers: BoardSense.config.custom. */
  BS.addConfig('custom', { maxItems: 40, maxSets: 20, lineLen: 8, engineMs: 400, engineDepth: 10, fallbackDepth: 3, fallbackMs: 800, pickMax: 40, nameMax: 40 });
  const custom = (() => {
    const KEY = 'bs-custom', cc = () => BS.config.custom, A = () => window.ChessApp, game = id => BS.list().find(g => g.id === id);
    const load = () => { let s = null; try { s = A().store.get(KEY, null); } catch (e) { } return s && Array.isArray(s.sets) ? s : { sets: [] }; };
    const save = s => { try { A().store.set(KEY, s); } catch (e) { } };
    /* a full, legal-looking FEN (missing fields filled in), or null: both kings once, no pawns on the end ranks, a move to play, the side that just moved not in check */
    const validFen = f => {
      const p = String(f == null ? '' : f).trim().split(/\s+/), rows = (p[0] || '').split('/'), Ch = C(); if (!Ch || rows.length !== 8) return null;
      if (!rows.every(r => /^[1-8pnbrqkPNBRQK]+$/.test(r) && r.replace(/[1-8]/g, d => '1'.repeat(+d)).length === 8)) return null;
      const b = p[0]; if ((b.match(/K/g) || []).length !== 1 || (b.match(/k/g) || []).length !== 1 || /[pP]/.test(rows[0] + rows[7])) return null;
      const side = p[1] || 'w', fen = [b, side, /^(-|[KQkq]+)$/.test(p[2] || '') ? p[2] : '-', /^(-|[a-h][36])$/.test(p[3] || '') ? p[3] : '-', /^\d+$/.test(p[4] || '') ? p[4] : '0', /^\d+$/.test(p[5] || '') ? p[5] : '1'].join(' ');
      if (side !== 'w' && side !== 'b') return null;
      try { const pos = new Ch.Pos().setFen(fen); if (!pos.legal().length || pos.attacked(pos.ksq[pos.side > 0 ? 1 : 0], pos.side)) return null; } catch (e) { return null; }
      return fen;
    };
    const idOf = (set, i) => 'custom:' + set.id + ':' + i;
    const sets = id => load().sets.filter(s => !id || s.game === id);
    const get = id => load().sets.find(s => s.id === id) || null;
    const slug = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'set';
    /* items = fen strings or { fen, src }; bad ones are left out and handed back. Returns { set, bad, error? } (set null = nothing saved) */
    const create = (gameId, name, items) => {
      const g = game(gameId), bad = [], seen = new Set(), keep = [];
      if (!g || !g.custom) return { set: null, bad, error: 'This game has no custom games.' };
      const st = load(); if (st.sets.length >= cc().maxSets) return { set: null, bad, error: 'Too many custom games. Delete one first.' };
      (items || []).forEach(x => { const raw = typeof x === 'string' ? x : x && x.fen, f = validFen(raw), k = f && f.split(' ').slice(0, 4).join(' '); if (!f) { bad.push(String(raw == null ? '' : raw)); return; } if (seen.has(k) || keep.length >= cc().maxItems) return; seen.add(k); keep.push({ fen: f, src: (x && x.src) || 'fen' }); });
      if (!keep.length) return { set: null, bad, error: 'No usable position. A position needs both kings and a side to move.' };
      const nm = String(name || '').trim().slice(0, cc().nameMax) || 'Custom ' + (sets(gameId).length + 1); let id = gameId + '-' + slug(nm), n = 1; while (st.sets.some(s => s.id === id)) id = gameId + '-' + slug(nm) + '-' + (++n);
      const set = { id, game: gameId, name: nm, t: BS._clock.now(), items: keep }; st.sets.push(set); save(st);
      if (BS.sched) keep.forEach((x, i) => BS.sched.add(gameId, idOf(set, i), { set: id, i, fen: x.fen }));
      return { set, bad };
    };
    const remove = id => { const st = load(), n = st.sets.length; st.sets = st.sets.filter(s => s.id !== id); save(st); return st.sets.length < n; };
    /* the engine's best line from fen: EngineHub first, the built-in engine for whatever it did not give */
    const engineLine = async (fen, n) => {
      const Ch = C(), p = new Ch.Pos().setFen(fen), out = []; let pv = [];
      try { const H = window.EngineHub; if (H && H.search) { const r = await H.search(fen, { multipv: 1, ms: cc().engineMs, depth: cc().engineDepth }).promise; pv = (r && r.lines && r.lines[0] && r.lines[0].pv) || []; } } catch (e) { pv = []; }
      for (const u of pv) { if (out.length >= n) break; const m = p.fromUci(u); if (m == null) break; p.make(m); out.push(u); }
      while (out.length < n) { let a = null; try { await new Promise(r => setTimeout(r, 0)); a = p.legal().length ? Ch.analyze(p, cc().fallbackDepth, cc().fallbackMs) || Ch.analyze(p, 2, cc().fallbackMs * 3) : null; } catch (e) { a = null; } if (!a || !a.length) break; const u = p.uci(a[0][0]); p.make(a[0][0]); out.push(u); }
      return out;
    };
    /* the pos of item i with what the game needs; an engine answer is cached in the set (saved once) */
    const resolve = async (set, i, needs) => {
      const it = set.items[i], pos = { fen: it.fen, i, set: set.id };
      if (needs && needs.some(x => x === 'line' || x === 'best')) {
        if (!it.cache || !it.cache.line) { const line = await engineLine(it.fen, cc().lineLen); it.cache = { line }; const st = load(), s = st.sets.find(x => x.id === set.id); if (s && s.items[i] && s.items[i].fen === it.fen) { s.items[i].cache = it.cache; save(st); } }
        pos.line = it.cache.line.slice(); pos.best = pos.line[0] || null;
      }
      return pos;
    };
    /* the item to play next: the earliest due on BS.sched (new ones are due at once, so reviews and new items mix by due time) */
    const nextIndex = (set, ok, skip) => { const S = BS.sched; let best = -1, bd = Infinity; if (!S) return 0; const many = set.items.filter((x, i) => !ok || ok(i)).length > 1; set.items.forEach((it, i) => { if (ok && !ok(i)) return; if (many && i === skip) return; S.add(set.game, idOf(set, i), { set: set.id, i, fen: it.fen }); const d = S.get(idOf(set, i)).due; if (d < bd) { bd = d; best = i; } }); return best < 0 ? 0 : best; };
    /* the core item for position i at the player's level; null when the game cannot make one from it */
    const itemFor = (g, set, pos, level, seed, base) => { let it = null; try { it = g.custom.make(pos, { level, seed, rnd: BS.rng(seed ^ 0x5bd1e995), base }); } catch (e) { it = null; } return it ? { game: g.id, level, seed, srsId: null, item: it, par: g.par ? g.par(level) : 0, custom: idOf(set, pos.i) } : null; };
    /* play a set: the core session with the game's own knobs; pick() hands out the next position */
    const play = (id, host, set, onExit) => {
      const g = game(id); let dead = false, inner = null; if (!g || !g.custom || !set) return () => { };
      host.innerHTML = '<div class="small mute" role="status">Getting your positions ready</div><div class="skel" style="display:block;height:56px;margin-top:8px"></div>';
      (async () => {
        const ps = []; let last = -1, n = 0; /* first item starts the round; the rest resolve in the background */
        const fill = async () => { for (let i = 0; i < set.items.length && !dead; i++) { try { ps[i] = await resolve(set, i, g.custom.needs); n++; } catch (e) { } await new Promise(r => setTimeout(r, 0)); } };
        try { ps[0] = await resolve(set, 0, g.custom.needs); n = 1; } catch (e) { }
        if (dead) return;
        if (!n) { host.innerHTML = '<div class="card" style="padding:10px">These positions could not be prepared. <button class="ib" data-cu="back" style="min-height:44px">Back</button></div>'; host.onclick = () => onExit && onExit(); return; }
        const pick = () => { const i = last = nextIndex(set, k => !!ps[k], last), b = BS.next(id, { noRepeat: true }); return itemFor(g, set, ps[i], b.level, b.seed, b.item); };
        inner = BS.play(id, host, { pick, knobs: { custom: set.id }, onExit }); fill();
      })();
      return () => { dead = true; if (inner) inner(); };
    };
    /* the screen: your sets for this game, and a form to make one from My games, puzzle sets (book sets too), pasted FENs or the position editor */
    const ui = (host, id, onExit) => {
      const g = game(id); if (!g || !g.custom || !host) return () => { };
      let draft = [], name = '', note = '', src = '', psel = '', stop = null, sure = '';
      const mine = () => sets(id), mg = () => BS.sched ? BS.sched.all('mygames').filter(i => i.data && i.data.fen) : [], PS = () => window.PuzzleSets, psets = () => { try { return PS() ? PS().load().sets : []; } catch (e) { return []; } };
      const psItems = sid => BS.sched ? BS.sched.all('pset').filter(i => i.data && i.data.set === sid && i.data.fen) : [];
      const btn = (k, t, c) => '<button class="' + (c || 'ib') + '" data-cu="' + k + '" style="min-height:44px">' + t + '</button>';
      const list = (items, label) => '<div style="max-height:260px;overflow:auto;margin:6px 0">' + items.slice(0, cc().pickMax).map((x, j) => '<label class="row" style="gap:8px;min-height:44px;align-items:center"><input type="checkbox" data-cj="' + j + '" style="width:22px;height:22px"> <span class="small">' + esc(label(x)) + '</span></label>').join('') + '</div>' + btn('addp', 'Add ticked', 'ib');
      const draw = () => {
        const ss = mine(), srcs = [mg().length ? btn('mg', 'My games (' + mg().length + ')', src === 'mg' ? 'pri' : 'ib') : '', psets().length ? btn('ps', 'Puzzle and book sets', src === 'ps' ? 'pri' : 'ib') : '', btn('paste', 'Paste FEN', src === 'paste' ? 'pri' : 'ib'), window.SetupEditor ? btn('edit', 'Set one up', 'ib') : ''].join('');
        let panel = '';
        if (src === 'mg') panel = list(mg(), x => x.data.title || x.data.kind || x.data.fen);
        else if (src === 'ps') { const sl = psets(), cur = psel || (sl[0] && sl[0].id); panel = '<select data-cs="1" aria-label="Puzzle set" style="min-height:44px;max-width:100%">' + sl.map(s => '<option value="' + esc(s.id) + '"' + (s.id === cur ? ' selected' : '') + '>' + esc(s.name) + '</option>').join('') + '</select>' + list(psItems(cur), x => x.data.title || x.data.fen); }
        else if (src === 'paste') panel = '<textarea data-ct="1" rows="4" placeholder="One FEN per line" aria-label="FEN positions" style="width:100%;box-sizing:border-box"></textarea>' + btn('addt', 'Add', 'ib');
        host.innerHTML = '<div class="row" style="gap:8px;align-items:center;margin-bottom:8px">' + btn('back', '&larr; Back') + '<b style="flex:1">' + esc(g.name) + ': custom games</b></div>' +
          (ss.length ? '<div class="card" style="padding:10px;margin:0 0 10px">' + ss.map(s => '<div class="row" style="gap:6px;align-items:center;flex-wrap:wrap;margin:4px 0"><b style="flex:1;min-width:120px">' + esc(s.name) + '</b><span class="small mute">' + s.items.length + ' positions</span><button class="pri" data-cp="' + esc(s.id) + '" style="min-height:44px">Play</button><button class="ib" data-cd="' + esc(s.id) + '" style="min-height:44px">' + (sure === s.id ? 'Delete for sure?' : 'Delete') + '</button></div>').join('') + '</div>' : '') +
          '<div class="card" style="padding:10px;margin:0"><b>Create custom game</b><div class="small mute">Pick the positions, or set one up yourself. The game plays them with its usual settings.</div>' +
          '<input data-cn="1" value="' + esc(name) + '" maxlength="' + cc().nameMax + '" placeholder="Name" aria-label="Name" style="width:100%;box-sizing:border-box;min-height:44px;margin:8px 0"><div class="row" style="gap:6px;flex-wrap:wrap">' + srcs + '</div>' + panel +
          '<div class="small" style="margin:8px 0">' + (draft.length ? '<b>' + draft.length + '</b> positions chosen ' + btn('clear', 'Clear', 'ib') : 'No positions chosen yet.') + '</div>' + (note ? '<div class="small" role="status" style="margin-bottom:8px">' + esc(note) + '</div>' : '') +
          '<button class="pri" data-cu="make" style="min-height:44px"' + (draft.length ? '' : ' disabled') + '>Create and play</button></div>';
      };
      const add = (fen, s) => { const f = validFen(fen); if (!f) return false; if (draft.length >= cc().maxItems) note = 'Only ' + cc().maxItems + ' positions fit in one set. The rest were left out.'; else if (!draft.some(x => x.fen === f)) draft.push({ fen: f, src: s }); return true; };
      const pickedFrom = items => Array.from(host.querySelectorAll('[data-cj]')).filter(c => c.checked).map(c => items[+c.dataset.cj]).filter(Boolean);
      host.onclick = e => {
        const t = e.target.closest('[data-cu],[data-cp],[data-cd]'); if (!t) return;
        if (t.dataset.cp) { const s = get(t.dataset.cp); if (s) stop = play(id, host, s, () => ui(host, id, onExit)); return; }
        if (t.dataset.cd) { if (sure !== t.dataset.cd) { sure = t.dataset.cd; return draw(); } sure = ''; remove(t.dataset.cd); return draw(); }
        const k = t.dataset.cu, nm = host.querySelector('[data-cn]'); if (nm) name = nm.value;
        if (k === 'back') { if (onExit) onExit(); return; }
        if (k === 'mg' || k === 'ps' || k === 'paste') { src = src === k ? '' : k; note = ''; return draw(); }
        if (k === 'edit') { window.SetupEditor.open({ title: 'Set up a position', onSave: fen => { note = add(fen, 'setup') ? '' : 'That position is not usable. It needs both kings and a side to move.'; draw(); }, onCancel: draw }); return; }
        if (k === 'addp') { const items = src === 'mg' ? mg() : psItems(psel || (psets()[0] || {}).id); note = ''; pickedFrom(items).forEach(x => add(x.data.fen, src === 'mg' ? 'mygames' : 'pset')); return draw(); }
        if (k === 'addt') { const ta = host.querySelector('[data-ct]'), lines = ta ? ta.value.split(/\r?\n/).map(x => x.trim()).filter(Boolean) : [], bad = lines.filter(x => !add(x, 'fen')).length; note = bad ? bad + (bad === 1 ? ' line is' : ' lines are') + ' not a usable position and was left out.' : ''; return draw(); }
        if (k === 'clear') { draft = []; return draw(); }
        if (k === 'make') { const r = create(id, name, draft); if (!r.set) { note = r.error || 'Nothing saved.'; return draw(); } stop = play(id, host, r.set, () => ui(host, id, onExit)); }
      };
      host.onchange = e => { if (e.target.dataset.cs) { const nm = host.querySelector('[data-cn]'); if (nm) name = nm.value; psel = e.target.value; draw(); } };
      draw();
      return () => { if (stop) stop(); host.onclick = null; host.onchange = null; };
    };
    /* a kit line { fen, sans, endFen, ... } from a custom position and its engine line, at most n plies (null when there is none) */
    const lineOf = (pos, n) => { const p = new (C().Pos)().setFen(pos.fen), sans = []; for (const u of (pos.line || []).slice(0, n)) { const m = p.fromUci(u); if (m == null) break; sans.push(p.san(m)); p.make(m); } return sans.length ? { fen: pos.fen, sans, endFen: p.fen(), real: false, ply0: 0, src: 'Your position', who: '' } : null; };
    return { lineOf, validFen, create, remove, sets, get, resolve, engineLine, nextIndex, itemFor, play, ui, idOf, load };
  })();
  BS.kit.custom = custom;
  /* the entry: a button in every game's top bar (not in the Daily card or a custom session), and its click */
  BS.hooks.topBar.push((id, o) => { const g = BS.list().find(x => x.id === id); return g && g.custom && !(o && (o.daily || o.pick || o.maxRounds || o.knobs || o.onRound)) ? '<button class="ib" data-bs="custom" style="min-height:44px">Create custom game</button>' : ''; });
  BS.hooks.click.push((name, id, host, opts, stopRun) => { if (name !== 'custom') return; stopRun(); custom.ui(host, id, opts && opts.onExit); });
  BS.kit.pawns = pawns;
  BS.kit.fx = fx;
  BS.kit.ui = { mult, comboRound, comboHtml, combo, rungLabel, rungNote, rungTile };
})();
