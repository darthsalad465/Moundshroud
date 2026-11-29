// Engine terminal: a short dark box with the engine's top lines in plain words (score, depth, the line in SAN, one sentence why), arrows on the board,
// a command box (a move like Nf3, "lines 3", "depth 10", "back"). Uses the app's own engine (chess-engine.js in a worker) and ChessReview.why for the sentence.
// API: const t = EngineTerm.mount(host, { board, storeKey, onPlayLine(fen, ucis), onPosition(fen, { kind: 'turn'|'back' }) (full mode: the host shows the what-if / undoes), onToggle(open), onLines(fen, lines), compact, full }) -> { setFen, open, close, toggle, isOpen, destroy }
//      full: true = always open, all lines shown, bigger text, no close button (the Analysis Engine tab); typed moves go to onPlayLine. The small eval bar (toggle in the header, off by default) sits left of the board.
//      EngineTerm.evalBar({w,h}) -> { el, set(cpForWhite|null, flipped, label) } (the one bar drawn in Analysis and beside the board), barPct(cp), lineRow(...) (the one row look, also used by Review), COL (arrow colours).
//      EngineTerm.icon (robot svg string), EngineTerm.button(t) -> a robot button bound to t. Pure helpers: scoreWords, lineSan, parseCmd, moveFromSan, why, whyPos(fen, cpForSideToMove, bestUci) -> one plain line (mate, material, piece under attack, best move idea; no AI).
// No raw (UCI) view: the browser has no route to an installed engine (server.js only downloads engines, /api/getengines), and the app ships no Stockfish.
(() => {
  const C = window.Chess; if (!C) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const mk = fen => new C.Pos().setFen(fen), ok = m => !!m || m === 0;

  /* ---------- pure helpers ---------- */
  /* cp is for the side to move (+1 white, -1 black); mate = signed moves to mate for the side to move (optional, else read from cp) */
  function scoreWords(cp, side, mate) {
    const s = side < 0 ? -1 : 1; let m = mate; if (m == null && Math.abs(cp) >= C.MATE - 200) m = Math.sign(cp) * Math.ceil((C.MATE - Math.abs(cp)) / 2);
    if (m) return ((m > 0 ? s : -s) > 0 ? 'White' : 'Black') + ' mates in ' + Math.abs(m);
    const w = cp * s || 0, a = Math.abs(w);
    if (a < 30) { const s = (w / 100).toFixed(1); return 'The position is equal, ' + (s === '0.0' || s === '-0.0' ? '0.0' : (w > 0 ? '+' : '') + s); }
    return (w > 0 ? 'White' : 'Black') + ' is ' + (a < 80 ? 'slightly better' : a < 300 ? 'better' : 'clearly winning') + ', ' + (w > 0 ? '+' : '-') + (a / 100).toFixed(1);   // number follows White: + White better, - Black better
  }
  function lineSan(fen, ucis, startMoveNo) {
    const p = mk(fen), out = []; let n = startMoveNo || p.full || 1, first = true;
    const bare = !startMoveNo && p.full === 1 && fen.split(' ')[0] !== C.START.split(' ')[0];   // book positions carry fullmove 1: the real number is unknown
    for (const u of ucis) { const m = p.fromUci(u); if (!ok(m)) break; const w = p.side > 0; out.push((bare ? '' : w ? n + '.' : first ? n + '...' : '') + p.san(m, p.legal())); if (!w) n++; p.make(m); first = false; }
    return out.join(' ');
  }
  const SAN = /^(O-O(-O)?|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](=[QRBN])?)[+#]?$/;
  const HELP = 'Type a move like Nf3, or: lines 3, depth 10, turn, back.';
  /* the same position with the other side to move ("what would Black do here?"); en passant cleared; null when the side to move is in check (then the flip is illegal) */
  const flipTurn = fen => { try { if (mk(fen).inCheck()) return null; const p = String(fen).split(' '); p[1] = p[1] === 'w' ? 'b' : 'w'; if (p.length > 3) p[3] = '-'; return p.join(' '); } catch (e) { return null; } };
  function parseCmd(text) {
    const t = String(text == null ? '' : text).trim().replace(/^0-0-0/, 'O-O-O').replace(/^0-0/, 'O-O'); if (!t) return { kind: 'bad', msg: HELP };
    let m = /^(lines|depth)\s+(\S+)$/i.exec(t);
    if (m) { const n = parseInt(m[2], 10), lines = m[1].toLowerCase() === 'lines'; if (!/^\d+$/.test(m[2]) || isNaN(n)) return { kind: 'bad', msg: (lines ? 'lines' : 'depth') + ' needs a number.' }; return lines ? { kind: 'lines', n: Math.min(5, Math.max(1, n)) } : { kind: 'depth', n: Math.min(20, Math.max(4, n)) }; }
    if (/^back$/i.test(t)) return { kind: 'back' };
    if (/^(turn|flip)$/i.test(t)) return { kind: 'turn' };
    if (SAN.test(t)) return { kind: 'move', san: t };
    return { kind: 'bad', msg: 'Not understood: "' + t.slice(0, 20) + '". ' + HELP };
  }
  function moveFromSan(fen, san) {
    const p = mk(fen), L = p.legal(), want = String(san).replace(/[+#!?]/g, '');
    for (const m of L) if (p.san(m, L).replace(/[+#]/g, '') === want) return p.uci(m); return null;
  }
  const barPct = cp => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-1000, Math.min(1000, cp)))) - 1);   // White's win chance in percent
  function evalBar(o) {
    o = o || {}; const el = document.createElement('div'); el.className = 'etbar'; el.setAttribute('role', 'img'); el.title = 'Evaluation: not ready yet'; el.style.cssText = 'width:' + (o.w || 12) + 'px;height:' + (o.h || '100%') + ';flex:none;border-radius:8px;overflow:hidden;background:#1b1d24;position:relative;border:1px solid var(--line,#8884)';
    el.innerHTML = '<div style="position:absolute;left:0;right:0;background:#f1f1f1;height:50%;transition:' + (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches ? 'none' : 'height .25s') + '"></div><span style="position:absolute;left:0;right:0;font:600 9px/1 Segoe UI;text-align:center;mix-blend-mode:difference;color:#fff"></span>';
    const w = el.firstChild, t = el.lastChild;
    return { el, set(cp, flipped, label) {
      const pct = cp == null ? 50 : barPct(cp), bottom = !flipped; w.style.height = pct + '%'; w.style[bottom ? 'bottom' : 'top'] = '0'; w.style[bottom ? 'top' : 'bottom'] = 'auto';
      t.textContent = cp == null || !label ? '' : label; el.title = cp == null ? 'Evaluation: not ready yet' : 'Evaluation ' + (label || '') + ': ' + scoreWords(cp, 1); el.setAttribute('aria-label', el.title); const atBottom = (pct >= 50) === bottom; t.style.top = atBottom ? 'auto' : '2px'; t.style.bottom = atBottom ? '2px' : 'auto';
    } };
  }
  /* one line row: number, score words, the line in SAN, the one-sentence why; o = { mute, mno, cls, attrs, extra } */
  function lineRow(fen, cp, pv, whyText, i, o) {
    o = o || {}; const mute = o.mute || 'var(--mute,#888)', sd = mk(fen).side;
    return '<div class="' + (o.cls || 'etln') + '" ' + (o.attrs || '') + ' style="cursor:pointer;padding:1px 0"><b style="color:' + (i ? mute : 'var(--acc,#2a6fd0)') + '">' + (i + 1) + '</b> ' + esc(scoreWords(cp, sd)) + (o.extra || '') + '<div>' + esc(lineSan(fen, pv.slice(0, 10), o.mno)) + (pv.length > 10 ? ' …' : '') + '</div>' + (whyText ? '<div style="color:' + mute + '">' + esc(whyText) + '</div>' : '') + '</div>';
  }
  const why = (fen, uci) => { try { return window.ChessReview && ChessReview.why ? ChessReview.why(fen, uci) : ''; } catch (e) { return ''; } };
  /* one plain line about the position, no AI: mate, material, a piece under attack, the best move's idea; cp is for the side to move, uci the engine's best move (optional) */
  function whyPos(fen, cp, uci) {
    try {
      const p = mk(fen), s = p.side, out = [], R = window.ChessReact, L = window.ChessLive, N = ['', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'], who = x => x > 0 ? 'White' : 'Black';
      if (Math.abs(cp) >= C.MATE - 200) out.push(scoreWords(cp, s) + '.');
      const mt = R && R.geo && R.geo.material(p), d = mt ? mt.w - mt.b : 0; if (mt) out.push(d ? who(d) + ' is up ' + Math.abs(d) + ' point' + (Math.abs(d) > 1 ? 's' : '') + ' of material.' : 'Material is equal.');
      for (const x of [s, -s]) { const t = L && L.threats(p, x).mine[0]; if (t) { out.push(who(x) + "'s " + N[t.t] + ' on ' + 'abcdefgh'[t.s & 7] + (8 - (t.s >> 3)) + (t.undefended ? ' is attacked and unprotected.' : ' can be won by a cheaper piece.')); break; } }
      const w = uci && why(fen, uci); if (w) out.push('Best ' + lineSan(fen, [uci], 1).replace(/^\d+\.+/, '') + ': ' + w.charAt(0).toLowerCase() + w.slice(1));
      return out.join(' ');
    } catch (e) { return ''; }
  }

  /* ---------- the terminal ---------- */
  const ICON = '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" style="vertical-align:-2px"><path d="M7 1.6v2" stroke="currentColor" fill="none"/><circle cx="7" cy="1.4" r=".9" fill="currentColor"/><rect x="2" y="3.6" width="10" height="8" rx="2" fill="none" stroke="currentColor"/><circle cx="5" cy="7.2" r="1.1" fill="currentColor"/><circle cx="9" cy="7.2" r="1.1" fill="currentColor"/><path d="M5 9.8h4" stroke="currentColor" fill="none"/><path d="M.8 6.6v2.2M13.2 6.6v2.2" stroke="currentColor" stroke-width="1.3" fill="none"/></svg>';
  const COL = ['#0d3b7a', '#2f6fc4', '#6c9be0', '#9db9e6', '#bccdea'], WID = [.2, .16, .13, .11, .1];
  const store = () => (window.ChessApp && ChessApp.store) || null;
  const aiOn = () => { try { return !!(window.ChessApp && ChessApp.ai && ChessApp.ai.available() && window.A && A.ai); } catch (e) { return false; } };

  function mount(host, o) {
    o = o || {}; const B = o.board || null, full = !!o.full, eb = evalBar({ w: 7 }); let barOn = !full && !!(store() && store().get('etm:bar', false));
    let fen = null, base = null, mno = null, stack = [], isOpen = false, hs = null, ename = '', rawL = null, rawOpen = false, sid = 0, running = false, cap = 14, nLines = 3, lines = [], depth = 0, t0 = 0, tm = 0, pvc = {}, wc = {}, moreOpen = full || !!(store() && store().get((o.storeKey || 'engineterm') + ':more', false)), tEnd = 0, BUDGET = 30000, note = '';
    const V = (n, d) => 'var(--etm-' + n + ',' + d + ')';   // the host can set --etm-bg/-fg/-mute/-line (the book reader copies the book page's colours); else the app theme
    const el = document.createElement('div'); el.className = 'etm'; el.style.cssText = 'display:none;margin-top:4px;background:' + V('bg', 'var(--panel,var(--card,transparent))') + ';color:' + V('fg', 'var(--text,inherit)') + ';border:1px solid ' + V('line', 'var(--line,#8884)') + ';border-radius:6px;padding:3px 6px;text-align:left;font:' + (full ? 14 : 12) + 'px/1.35 Consolas,"Courier New",monospace';
    const mute = V('mute', 'var(--mute,#888)'), bt = 'padding:0 6px;font-size:11px;line-height:1.5';
    el.innerHTML = '<div style="display:flex;gap:6px;align-items:center"><span class="etst" style="flex:1;color:' + mute + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis"></span><a href="#" class="etex ai-ui" style="display:none;color:var(--acc,#2a6fd0)">Explain</a><button class="ib etturn" style="' + bt + '" type="button" title="Switch whose turn it is: see what the other side would do here (a what-if; Back returns)"></button><button class="ib etkb" style="' + bt + '" type="button" aria-label="Type a command" title="Type a move (Nf3), lines 3, depth 10, turn, back">&gt;_</button><button class="ib etgo" style="' + bt + '" type="button">Stop</button><button class="ib etbarb" style="' + bt + (full ? ';display:none' : '') + '" type="button" aria-label="Eval bar" title="Show or hide a thin eval bar beside the board">&#9646;</button><button class="ib etx" style="' + bt + (full ? ';display:none' : '') + '" type="button" aria-label="Close engine analysis">&#215;</button></div><div class="etl"></div><div class="etai ai-ui" style="display:none;white-space:pre-wrap;margin:3px 0;font-family:inherit"></div><div class="etmsg" style="color:var(--warn,#b8860b)"></div><input class="etin" type="text" placeholder="Nf3 &middot; lines 3 &middot; depth 10 &middot; back" aria-label="Engine command" spellcheck="false" autocomplete="off" style="display:none;width:100%;box-sizing:border-box;margin-top:3px;background:transparent;color:inherit;border:1px solid ' + V('line', 'var(--line,#8884)') + ';border-radius:4px;padding:1px 5px;font:inherit">';
    host.appendChild(el); const q = c => el.querySelector(c);

    const kill = () => { if (hs) hs.stop(); hs = null; EngineHub.release(); };
    const stopRun = () => { sid++; running = false; clearInterval(tm); kill(); };

    function clearArrows() { eb.el.remove(); const e = B && B.el && B.el.querySelector('.etarr'); if (e) e.remove(); }
    function arrows() {
      clearArrows(); if (!isOpen || !B || !B.el || !B.arrowSvg || !lines.length) return;
      const draw = () => { if (B.el.querySelector('.etarr')) return; let h = ''; for (let i = lines.length - 1; i >= 0; i--) { const u = lines[i].u; h += B.arrowSvg({ f: C.sqIndex(u.slice(0, 2)), t: C.sqIndex(u.slice(2, 4)), c: COL[i], w: WID[i] }); }
        const sv = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); sv.setAttribute('class', 'etarr'); sv.setAttribute('viewBox', '0 0 8 8'); sv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3'; sv.innerHTML = h; if (getComputedStyle(B.el).position === 'static') B.el.style.position = 'relative'; B.el.appendChild(sv); };
      draw(); setTimeout(() => { if (isOpen) draw(); }, 350);   // the board may redraw after its own move animation
    }
    function drawBar() {
      if (!barOn || !isOpen || !B || !B.el || !lines.length || !fen) { eb.el.remove(); return; }
      if (eb.el.parentNode !== B.el) { eb.el.style.cssText += ';position:absolute;left:-10px;top:0;height:100%;z-index:3'; if (getComputedStyle(B.el).position === 'static') B.el.style.position = 'relative'; B.el.appendChild(eb.el); }   // shortcut: sits just outside the board edge; a host that clips it hides it
      eb.set(lines[0].cp * mk(fen).side, B.flipped);
    }
    function paint() {
      const secs = running || t0 ? (((tEnd || Date.now()) - t0) / 1000).toFixed(1) + 's' : '';
      q('.etst').textContent = !fen ? '' : (ename && lines.length ? ename + ' \u00b7 ' : '') + (running ? 'thinking... depth ' + depth + ' ' + secs : lines.length ? 'depth ' + depth + ' ' + secs + (depth >= cap ? ' (reached the depth cap)' : ' (stopped at depth ' + depth + ', press Go for more)') : '');
      const go = q('.etgo'); go.textContent = running ? 'Stop' : 'Go';
      const tb = q('.etturn'); tb.style.display = fen ? '' : 'none'; if (fen) tb.innerHTML = (mk(fen).side > 0 ? 'White' : 'Black') + ' to move &#8644;';
      q('.etex').style.display = aiOn() && lines.length ? '' : 'none';
      const sd = fen ? mk(fen).side : 1;
      const row = (l, i) => lineRow(fen, l.cp, l.pv, l.why, i, { mute, mno, attrs: 'data-i="' + i + '" title="Click to play this line on the board"' });
      q('.etl').innerHTML = (rawL && rawL.length ? '<div class="etrawb" style="float:right;cursor:pointer;color:' + mute + ';font-size:11px">raw</div>' : '') + (lines.length ? row(lines[0], 0) : '') + (lines.length > 1 ? (full ? '' : '<div class="etmoreb" style="cursor:pointer;color:' + mute + ';font-size:11px;padding:1px 0">' + (lines.length - 1) + ' more line' + (lines.length > 2 ? 's' : '') + (moreOpen ? ' &#9652;' : ' &#9662;') + '</div>') + (moreOpen ? lines.slice(1).map((l, k) => row(l, k + 1)).join('') : '') : '');
      q('.etl').innerHTML += rawL && rawL.length && rawOpen ? '<pre class="etraw" style="max-height:120px;overflow:auto;margin:2px 0;font-size:10px;font-family:monospace;white-space:pre">' + esc(rawL.join('\n')) + '</pre>' : '';
      q('.etmsg').textContent = note;
    }
    async function run(more) {
      if (!isOpen || !fen) return; stopRun(); const my = sid, f = fen; if (!more) { lines = []; depth = 0; } t0 = Date.now(); tEnd = 0; note = ''; q('.etai').style.display = 'none'; clearArrows();
      const p = mk(f); if (!p.legal().length) { note = p.inCheck() ? 'Checkmate. No moves.' : 'Stalemate. No moves.'; running = false; t0 = 0; paint(); return; }
      running = true; tm = setInterval(paint, 500); paint();
      try {
        const show = r => { depth = r.depth; ename = r.engine; rawL = r.raw || null; lines = r.lines.map(l => ({ u: l.uci, cp: l.cp, pv: l.pv, why: wc[f + l.uci] != null ? wc[f + l.uci] : (wc[f + l.uci] = why(f, l.uci)) })); paint(); arrows(); drawBar(); if (o.onLines) try { o.onLines(f, lines); } catch (e) { } };
        await EngineHub.ready(); if (my !== sid) return;
        if (EngineHub.current() !== 'builtin') {   // an installed engine: ask again with more time, show each answer
          for (const ms of [1000, 3000, 8000, 20000]) { const left = BUDGET - (Date.now() - t0); if (left < 400 || my !== sid) break; hs = EngineHub.search(f, { multipv: nLines, ms: Math.min(left, ms) }); const r = await hs.promise; if (my !== sid) return; show(r); }
        } else for (let d = more ? Math.max(4, depth + 1) : 4, mult = 1; my === sid && d <= cap;) {
          const left = BUDGET - (Date.now() - t0); if (left < 400) break;
          hs = EngineHub.search(f, { multipv: nLines, depth: d, ms: Math.min(left, (500 + 350 * (d - 3)) * mult) }); const r = await hs.promise; if (my !== sid) return;
          if (r.depth < d) { mult *= 2; if (r.depth <= depth) continue; } else { d++; mult = 1; }   // out of time at d: same depth again with double time (a shallower answer is not shown)
          show(r);
        }
      } catch (e) { if (my === sid) note = 'Engine not available here.'; }
      if (my === sid) { running = false; tEnd = Date.now(); clearInterval(tm); kill(); paint(); }
    }
    const pushBoard = () => { if (B && B.set) try { B.set(fen, { flipped: B.flipped, who: B.who || 0 }); } catch (e) { } };
    const posCb = (f, i) => { try { return o.onPosition(f, i); } catch (e) { return true; } };   // optional host hook: onPosition(fen, { kind: 'turn'|'back' }); return false from 'back' = nothing to undo
    function stepTo(u) { const p = mk(fen); const bm = p.side < 0; p.make(p.fromUci(u)); stack.push([fen, mno]); fen = p.fen(); if (mno != null && bm) mno++; pushBoard(); pvc = {}; wc = {}; run(); }
    function command(text) {
      const c = parseCmd(text); note = '';
      if (c.kind === 'bad') note = c.msg;
      else if (c.kind === 'lines') { nLines = c.n; note = 'Showing ' + c.n + ' line' + (c.n > 1 ? 's' : '') + '.'; pvc = {}; run(); }
      else if (c.kind === 'depth') { cap = c.n; note = 'Depth cap ' + c.n + '.'; run(); }
      else if (c.kind === 'turn') { const nf = fen && flipTurn(fen); if (!nf) note = 'Cannot switch: the side to move is in check.'; else { stack.push([fen, mno]); fen = nf; if (o.onPosition) posCb(fen, { kind: 'turn' }); else pushBoard(); pvc = {}; wc = {}; run(); note = 'Now ' + (mk(fen).side > 0 ? 'White' : 'Black') + ' to move (a what-if position). back returns.'; } }
      else if (c.kind === 'back') { if (o.onPosition) { if (stack.length) { [fen, mno] = stack.pop(); pvc = {}; wc = {}; run(); } if (posCb(fen, { kind: 'back' }) === false && !stack.length) note = 'Nothing to undo.'; } else if (!stack.length) note = 'Nothing to undo.'; else { [fen, mno] = stack.pop(); pushBoard(); pvc = {}; wc = {}; run(); } }
      else { const u = fen && moveFromSan(fen, c.san); if (!u) note = 'Not a legal move here: ' + c.san; else if (full && o.onPlayLine) { o.onPlayLine(fen, [u]); note = 'Played ' + lineSan(fen, [u], mno) + '.'; } else { const s = lineSan(fen, [u], mno); stepTo(u); note = 'Played ' + s + '. The engine reply is line 1.'; } }
      paint();
    }
    function explain() {
      const out = q('.etai'); if (!aiOn() || !fen || !lines.length) return; out.style.display = ''; out.innerHTML = '<span class="skel" style="width:70%"></span>';
      const facts = 'Side to move: ' + (mk(fen).side > 0 ? 'White' : 'Black') + '. Engine depth ' + depth + '. Top lines: ' + lines.map(l => scoreWords(l.cp, mk(fen).side) + ': ' + lineSan(fen, l.pv, mno) + (l.why ? ' (' + l.why + ')' : '')).join(' | ') + '.';
      A.ai.stream([{ role: 'system', content: 'You are a warm chess coach. Using ONLY the facts given, write 3 to 5 plain sentences: what the position is about and why the engine prefers its first line. Use SAN moves, no markdown, do not invent variations beyond the lines given.' }, { role: 'user', content: 'Position FEN: ' + fen + '\n' + facts }], t => { out.textContent = t; }, null, { temp: .4 }).catch(() => { out.textContent = 'The AI did not answer. Press Explain again to retry.'; });
    }
    const save = () => { const S = store(); if (S && o.storeKey) try { S.set(o.storeKey, isOpen); } catch (e) { } if (o.onToggle) try { o.onToggle(isOpen); } catch (e) { } };
    const api = {
      setFen(f, so) { if (!f) { fen = base = null; stack = []; stopRun(); lines = []; t0 = 0; note = ''; clearArrows(); paint(); return; } if (f === fen && (running || lines.length)) { arrows(); return; } mno = so && so.moveNo || null; fen = base = f; stack = []; pvc = {}; wc = {}; note = ''; stopRun(); lines = []; t0 = 0; clearArrows(); paint(); if (isOpen) run(); },
      open() { if (isOpen) return; isOpen = true; el.style.display = ''; save(); paint(); run(); },
      close() { if (!isOpen) return; isOpen = false; stopRun(); lines = []; t0 = 0; el.style.display = 'none'; clearArrows(); save(); },
      toggle() { isOpen ? api.close() : api.open(); },
      isOpen: () => isOpen,
      destroy() { stopRun(); clearArrows(); el.remove(); }
    };
    q('.etgo').onclick = () => { if (running) { stopRun(); tEnd = Date.now(); paint(); } else run(lines.length && depth < cap); };
    q('.etx').onclick = () => api.close();
    q('.etbarb').onclick = () => { barOn = !barOn; const S = store(); if (S) try { S.set('etm:bar', barOn); } catch (e) { } drawBar(); };
    q('.etex').onclick = e => { e.preventDefault(); explain(); };
    q('.etl').onclick = e => { if (e.target.closest('.etrawb')) { rawOpen = !rawOpen; paint(); return; } if (e.target.closest('.etmoreb')) { moreOpen = !moreOpen; const S = store(); if (S) try { S.set((o.storeKey || 'engineterm') + ':more', moreOpen); } catch (x) { } paint(); return; } const r = e.target.closest('.etln'); if (!r || !fen) return; const l = lines[+r.dataset.i]; if (!l) return; if (o.onPlayLine) o.onPlayLine(fen, l.pv); else stepTo(l.u); };
    q('.etturn').onclick = () => command('turn'); q('.etkb').onclick = () => { const i = q('.etin'); i.style.display = ''; i.focus(); };
    q('.etin').onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') { e.target.style.display = 'none'; e.target.blur(); } if (e.key === 'Enter') { const v = e.target.value; e.target.value = ''; command(v); } };
    q('.etin').onkeyup = q('.etin').onkeypress = e => e.stopPropagation();   // typing here must not trigger the page's key shortcuts
    if (full) el.style.marginTop = '0';
    try { const S = store(); if (!full && o.storeKey && S && S.get(o.storeKey, false)) { isOpen = true; el.style.display = ''; } } catch (e) { }
    return api;
  }
  /* a robot button bound to a mounted terminal; pressed while it is open */
  function button(t) {
    const b = document.createElement('button'); b.className = 'ib'; b.type = 'button'; b.setAttribute('aria-label', 'Engine analysis'); b.title = 'Engine analysis: best lines, score and why'; b.innerHTML = ICON;
    const sync = () => { const on = t.isOpen(); b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.style.background = on ? 'var(--acc)' : ''; b.style.color = on ? 'var(--onacc)' : ''; };
    b.onclick = () => { t.toggle(); sync(); }; sync(); return b;
  }
  window.EngineTerm = { whyPos, COL, barPct, evalBar, lineRow, mount, button, icon: ICON, scoreWords, lineSan, parseCmd, moveFromSan, why, flipTurn };
})();
