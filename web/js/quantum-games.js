// Quantum > Games (also listed in Entertainment): four games built on real quantum rules.
//   Qubit Puzzles   - reach a target quantum state with a limited set of gates (state checked with QSim, global phase ignored)
//   Quantum Tic-Tac-Toe - Allan Goff's rules: spooky marks in two squares, cycles collapse, the other player picks
//   Mystery State   - measure a hidden qubit in the X, Y and Z bases with a shot budget, then point to it on the Bloch sphere
//   Quantum Penny Flip - David Meyer's game: a quantum player against a classical one, and why the quantum player wins
// Each game is { name, icon, desc, mount(el, api) -> stop } like A.play.games; best scores in localStorage oa_q_hs_<id>.
(() => {
  const Q = () => window.QSim;
  const rnd = n => Math.random() * n | 0;
  const pct = v => Math.round(v * 100) + '%';
  const css = `.qgm{max-width:900px;margin:0 auto}.qgm .card{margin:0 0 10px}
.qg-btn{min-width:44px;height:36px;border-radius:8px;border:0;color:#fff;font-weight:700;cursor:pointer;padding:0 8px}.qg-btn:disabled{opacity:.35;cursor:default}
.qg-btn.on{outline:3px solid var(--acc);outline-offset:1px}
.qg-row{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.qg-seq{display:flex;gap:4px;flex-wrap:wrap;min-height:30px;align-items:center}.qg-seq span{background:var(--panel2);border-radius:6px;padding:3px 7px;font-size:12px;font-family:Consolas,monospace}
.qg-two{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media(max-width:640px){.qg-two{grid-template-columns:1fr}}
.qt-board{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;max-width:420px;aspect-ratio:1;margin:0 auto}
.qt-sq{background:var(--panel2);border:2px solid var(--line);border-radius:10px;cursor:pointer;display:flex;flex-wrap:wrap;align-content:flex-start;gap:2px;padding:4px;position:relative;font-family:Consolas,monospace}
.qt-sq:hover{border-color:var(--acc)}.qt-sq.sel{border-color:var(--acc);box-shadow:0 0 0 3px color-mix(in srgb,var(--acc) 40%,transparent)}
.qt-sq.choice{border-color:var(--warn);box-shadow:0 0 0 3px color-mix(in srgb,var(--warn) 45%,transparent)}
.qt-sq.cl{cursor:default;align-content:center;justify-content:center;font-size:clamp(34px,8vw,64px);font-weight:800}
.qt-sq.win{background:color-mix(in srgb,var(--ok) 25%,var(--panel2))}
.qt-m{font-size:13px;font-weight:700;padding:1px 4px;border-radius:4px;background:var(--panel)}
.qt-x{color:#ff6b6b}.qt-o{color:#4fa3ff}.qt-sq.cl sub{font-size:16px;opacity:.7}.qt-m.hl{outline:2px solid var(--warn)}`;
  const addCss = () => { if (!document.getElementById('qgcss')) { const s = document.createElement('style'); s.id = 'qgcss'; s.textContent = css; document.head.appendChild(s); } };
  const GCOL = g => ({ h: '#e05d8a', x: '#4f8cff', y: '#4f8cff', z: '#4f8cff', s: '#9b6bff', sdg: '#9b6bff', t: '#9b6bff', tdg: '#9b6bff', cx: '#22a88f', cz: '#22a88f', ccx: '#22a88f', swap: '#22a88f' }[g] || '#6f7b90');
  const bloch = (cv, v, t) => { if (A.qComposer && A.qComposer.drawBloch) A.qComposer.drawBloch(cv, v, t); };
  const probsHtml = (P, n, ref) => [...P.keys()].map(i => '<div class="qc-bar"><code>|' + Q().key(i, n) + '⟩</code><div class="qc-track"><div class="qc-fill" style="width:' + (P[i] * 100).toFixed(1) + '%"></div>' + (ref ? '<div class="qc-ideal" style="left:calc(' + (ref[i] * 100).toFixed(1) + '% - 1px)" title="target ' + pct(ref[i]) + '"></div>' : '') + '</div><span>' + pct(P[i]) + '</span></div>').join('');

  /* =================== Qubit Puzzles =================== */
  const LEVELS = [
    { t: 'Flip it', n: 1, goal: 'x 0', g: ['x', 'h'], par: 1, hint: 'X flips 0 into 1.' },
    { t: 'A fair coin', n: 1, goal: 'h 0', g: ['x', 'h'], par: 1, hint: 'H makes an even superposition.' },
    { t: 'The minus state', n: 1, goal: 'x 0; h 0', g: ['x', 'h', 'z'], par: 2, hint: 'Same odds as a fair coin, but the arrow points the other way (−x). Check the Bloch spheres.' },
    { t: 'Plus i', n: 1, goal: 'h 0; s 0', g: ['h', 's', 'z'], par: 2, hint: 'The target arrow points along +y: a quarter turn of phase from +x.' },
    { t: 'Eighth turn', n: 1, goal: 'h 0; t 0', g: ['h', 't', 's', 'z'], par: 2, hint: 'T turns the phase by 45°.' },
    { t: 'Phase from quarters', n: 1, start: 'h 0', goal: 'h 0; z 0', g: ['s', 't'], par: 2, hint: 'You have no Z gate. Two quarter turns make a half turn.' },
    { t: 'NOT without X', n: 1, goal: 'x 0', g: ['h', 'z'], par: 3, hint: 'H Z H equals X.' },
    { t: 'Two coins', n: 2, goal: 'h 0; h 1', g: ['h', 'x'], par: 2, hint: 'Every result should be equally likely.' },
    { t: 'Bell pair', n: 2, goal: 'h 0; cx 0 1', g: ['h', 'x', 'cx'], par: 2, hint: 'Superpose one qubit, then use it to control the other.' },
    { t: 'Always disagree', n: 2, goal: 'h 0; x 1; cx 0 1', g: ['h', 'x', 'cx'], par: 3, hint: 'Like a Bell pair, but the results must be 01 or 10.' },
    { t: 'The singlet', n: 2, goal: 'x 0; h 0; x 1; cx 0 1', g: ['h', 'x', 'z', 'cx'], par: 4, hint: 'Disagreeing results with a minus sign between them. Start from |−⟩ on qubit 0.' },
    { t: 'Swap with two CNOTs', n: 2, start: 'x 0', goal: 'x 1', g: ['cx'], par: 2, hint: 'Move the 1 from qubit 0 to qubit 1 using only CX gates.' },
    { t: 'CZ from CX', n: 2, start: 'h 0; h 1', goal: 'h 0; h 1; cz 0 1', g: ['h', 'cx'], par: 3, hint: 'A CX surrounded by H gates on its target is a CZ.' },
    { t: 'GHZ', n: 3, goal: 'h 0; cx 0 1; cx 1 2', g: ['h', 'cx'], par: 3, hint: 'Three qubits that all agree: 000 or 111.' },
    { t: 'Quantum AND', n: 3, goal: 'h 0; h 1; ccx 0 1 2', g: ['h', 'x', 'ccx'], par: 3, hint: 'Qubit 2 must be the AND of two fair coins.' },
    { t: 'Big GHZ', n: 4, goal: 'h 0; cx 0 1; cx 1 2; cx 2 3', g: ['h', 'cx'], par: 4, hint: 'Chain the CX gates.' },
  ];
  const puzzles = {
    name: 'Qubit Puzzles', icon: '🧩', desc: 'Reach the target quantum state with a limited set of gates. 16 levels, from flipping a qubit to entangling four.',
    mount(el, api) {
      addCss(); const key = 'q_puz', save = s => ls.set(key, JSON.stringify(s));
      let S; try { S = JSON.parse(ls.get(key, '{}')); } catch (e) { S = {}; } S.stars = S.stars || {};
      let lv = Math.min(S.at || 0, LEVELS.length - 1), seq = [], tool = null, pick = [], solved = false;
      const L = () => LEVELS[lv], parse = t => Q().parse(t || '', L().n).ops;
      const starsTotal = () => Object.values(S.stars).reduce((a, b) => a + b, 0);
      function stateOf(ops) { return Q().state(L().n, parse(L().start).concat(ops)); }
      function draw() {
        const lev = L(), cur = stateOf(seq), goal = stateOf(parse(lev.goal)), fid = Q().fidelity(cur, goal), Pc = Q().probs(cur), Pg = Q().probs(goal);
        solved = fid > 0.9999;
        const stars = solved ? (seq.length <= lev.par ? 3 : seq.length <= lev.par + 2 ? 2 : 1) : 0;
        if (solved && (S.stars[lv] || 0) < stars) { S.stars[lv] = stars; save(S); api.submit(starsTotal()); try { A.sfx && A.sfx.play && A.sfx.play('good'); } catch (e) { } }
        api.hud('Level ' + (lv + 1) + ' of ' + LEVELS.length + ' · ⭐ ' + starsTotal() + ' / ' + LEVELS.length * 3);
        const need = tool ? Q().GATES[tool][0] : 0;
        el.innerHTML = '<div class="qgm"><div class="card"><div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><b style="font-size:17px">' + (lv + 1) + '. ' + esc(lev.t) + '</b><span class="mute small">' + lev.n + ' qubit' + (lev.n > 1 ? 's' : '') + ' · par ' + lev.par + ' gate' + (lev.par > 1 ? 's' : '') + (lev.start ? ' · starts from: <code>' + esc(lev.start) + '</code>' : ' · starts from |' + '0'.repeat(lev.n) + '⟩') + '</span><span class="sp" style="flex:1"></span><select id="qplv">' + LEVELS.map((x, i) => '<option value="' + i + '"' + (i === lv ? ' selected' : '') + '>' + (i + 1) + '. ' + esc(x.t) + ' ' + '★'.repeat(S.stars[i] || 0) + '</option>').join('') + '</select></div>' +
          '<div class="small mute" style="margin-top:6px">Match the target state exactly (the overall phase does not matter). <a id="qphint" style="cursor:pointer;text-decoration:underline">Hint</a> <span id="qphintt"></span></div></div>' +
          '<div class="card"><div class="qg-row">' + lev.g.map(g => '<button class="qg-btn' + (tool === g ? ' on' : '') + '" data-pg="' + g + '" style="background:' + GCOL(g) + '" title="' + esc(Q().GATES[g][4]) + '">' + esc(Q().GATES[g][2]) + '</button>').join('') + '<span style="width:12px"></span>' +
          (tool ? [...Array(lev.n).keys()].map(q => '<button class="ib" data-pq="' + q + '"' + (pick.includes(q) ? ' disabled' : '') + '>q' + q + '</button>').join('') + '<span class="small mute">' + (need > 1 ? 'pick ' + (pick.length ? (pick.length === need - 1 ? 'the target' : 'control ' + (pick.length + 1)) : 'the control') : 'pick a qubit') + '</span>' : '<span class="small mute">Pick a gate.</span>') +
          '<span class="sp" style="flex:1"></span><button class="ib" id="qpundo">↶ Undo</button><button class="ib" id="qpreset">Reset</button></div>' +
          '<div class="qg-seq" style="margin-top:8px"><span class="mute" style="background:none">Your gates:</span>' + (seq.length ? seq.map(o => '<span>' + o.g + ' ' + o.q.join(' ') + '</span>').join('') : '<span class="mute" style="background:none">none yet</span>') + '</div></div>' +
          '<div class="qg-two"><div class="card"><b>Your state</b> <span class="small mute">match ' + pct(fid) + '</span><div class="qc-bars" style="margin-top:6px">' + probsHtml(Pc, lev.n, Pg) + '</div><div class="qc-blochs" id="qpb1" style="margin-top:6px"></div></div>' +
          '<div class="card"><b>Target</b><div class="qc-bars" style="margin-top:6px">' + probsHtml(Pg, lev.n) + '</div><div class="qc-blochs" id="qpb2" style="margin-top:6px"></div></div></div>' +
          (solved ? '<div class="card" style="border-color:var(--ok)"><b style="color:var(--ok)">Solved with ' + seq.length + ' gate' + (seq.length > 1 ? 's' : '') + ' ' + '⭐'.repeat(stars) + '</b> ' + (seq.length > lev.par ? '<span class="small mute">Par is ' + lev.par + '. Try for three stars.</span>' : '') + ' ' + (lv < LEVELS.length - 1 ? '<button class="pri" id="qpnext">Next level →</button>' : '<b>All levels done!</b>') + ' <button class="ib" id="qpcomp">Open in Composer</button></div>' : '') + '</div>';
        [['#qpb1', cur], ['#qpb2', goal]].forEach(([id, st]) => { const b = el.querySelector(id); for (let q = 0; q < lev.n; q++) { const f = document.createElement('figure'), cv = document.createElement('canvas'); f.appendChild(cv); f.insertAdjacentHTML('beforeend', '<figcaption>q' + q + '</figcaption>'); b.appendChild(f); bloch(cv, Q().bloch(st, q), 'q' + q); } });
      }
      el.onclick = e => {
        const t = e.target; let b;
        if ((b = t.closest('[data-pg]'))) { tool = b.dataset.pg; pick = []; draw(); return; }
        if ((b = t.closest('[data-pq]')) && tool && !solved) {
          pick.push(+b.dataset.pq);
          if (pick.length >= Q().GATES[tool][0]) { seq.push({ g: tool, q: pick.slice(), p: [] }); pick = []; }
          draw(); return;
        }
        if (t.closest('#qpundo')) { seq.pop(); pick = []; draw(); return; }
        if (t.closest('#qpreset')) { seq = []; pick = []; draw(); return; }
        if (t.closest('#qpnext')) { lv++; S.at = Math.max(S.at || 0, lv); save(S); seq = []; tool = null; pick = []; draw(); return; }
        if (t.closest('#qphint')) { el.querySelector('#qphintt').textContent = L().hint; return; }
        if (t.closest('#qpcomp')) { const all = (L().start ? L().start + '\n' : '') + seq.map(o => o.g + ' ' + o.q.join(' ')).join('\n'); A.quantum.open('qubits ' + L().n + '\n' + all); }
      };
      el.onchange = e => { if (e.target.id === 'qplv') { lv = +e.target.value; seq = []; tool = null; pick = []; draw(); } };
      draw();
      return () => { el.onclick = null; el.onchange = null; };
    },
  };

  /* =================== Quantum Tic-Tac-Toe (Goff's rules) =================== */
  const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  const QT = {
    fresh: () => ({ moves: [], cl: Array(9).fill(null), turn: 1, pending: null, over: null }),
    clone: g => JSON.parse(JSON.stringify(g)),
    who: t => t % 2 ? 'X' : 'O',
    open: g => [...Array(9).keys()].filter(i => !g.cl[i]),
    /* spooky marks still waiting in a square */
    spooky: (g, s) => g.moves.filter(m => !m.done && (m.a === s || m.b === s)),
    connected(g, a, b) {   // is there already a path of spooky marks from a to b?
      const seen = new Set([a]), st = [a];
      while (st.length) { const s = st.pop(); if (s === b) return true; for (const m of QT.spooky(g, s)) { const o = m.a === s ? m.b : m.a; if (!seen.has(o)) { seen.add(o); st.push(o); } } }
      return false;
    },
    /* put mark m into square s for good; the other spooky marks in s must move to their other square */
    collapse(g, m, s) {
      const queue = [[m.t, s]];
      while (queue.length) {
        const [t, sq] = queue.shift(), mk = g.moves.find(x => x.t === t); if (mk.done) continue;
        mk.done = true; mk.at = sq; g.cl[sq] = { p: QT.who(t), t };
        for (const o of g.moves) if (!o.done && (o.a === sq || o.b === sq)) queue.push([o.t, o.a === sq ? o.b : o.a]);
      }
    },
    play(g, a, b) {   // returns 'cycle' when the other player must choose how the cycle collapses
      if (g.over || g.pending) return null;
      if (a === b) { if (QT.open(g).length !== 1) return null; const m = { t: g.turn, a, b: a, done: false }; g.moves.push(m); QT.collapse(g, m, a); g.turn++; QT.score(g); return 'last'; }
      if (g.cl[a] || g.cl[b]) return null;
      const cyc = QT.connected(g, a, b), m = { t: g.turn, a, b, done: false }; g.moves.push(m); g.turn++;
      if (cyc) { g.pending = { t: m.t, a, b, chooser: QT.who(m.t + 1) }; return 'cycle'; }
      QT.score(g); return 'ok';
    },
    choose(g, s) { const p = g.pending; if (!p || (s !== p.a && s !== p.b)) return false; g.pending = null; QT.collapse(g, g.moves.find(x => x.t === p.t), s); QT.score(g); return true; },
    score(g) {
      const lines = LINES.filter(L => L.every(i => g.cl[i]) && L.every(i => g.cl[i].p === g.cl[L[0]].p)).map(L => ({ L, p: g.cl[L[0]].p, max: Math.max(...L.map(i => g.cl[i].t)) }));
      if (lines.length) {
        lines.sort((x, y) => x.max - y.max); const w = lines[0].p, both = lines.some(l => l.p !== w);
        g.over = { winner: w, line: lines[0].L, note: both ? 'Both players made a line in the same collapse; ' + w + '\'s line was finished earlier (lower numbers), so ' + w + ' wins.' : '' };
      } else if (QT.open(g).length === 0) g.over = { winner: null };
    },
    /* all legal moves for the side to play */
    moves(g) { const o = QT.open(g); if (o.length === 1) return [[o[0], o[0]]]; const r = []; for (let i = 0; i < o.length; i++) for (let j = i + 1; j < o.length; j++) r.push([o[i], o[j]]); return r; },
  };
  /* computer (plays O): tries each move; if it starts a collapse X chooses, so assume X picks the worse branch for O */
  function aiChoose(g, me) {
    const p = g.pending, val = s => { const h = QT.clone(g); QT.choose(h, s); return h.over ? (h.over.winner === me ? 10 : h.over.winner ? -10 : 0) : heur(h, me); };
    return val(p.a) >= val(p.b) ? p.a : p.b;
  }
  function heur(g, me) { let v = 0; for (const L of LINES) { const c = L.map(i => g.cl[i]); const mine = c.filter(x => x && x.p === me).length, theirs = c.filter(x => x && x.p !== me).length; if (!theirs) v += mine * mine; if (!mine) v -= theirs * theirs; } for (const m of g.moves) if (!m.done) { const w = s => s === 4 ? 2 : [0, 2, 6, 8].includes(s) ? 1 : 0; v += (QT.who(m.t) === me ? 1 : -1) * (w(m.a) + w(m.b)) * 0.3; } return v; }
  function aiMove(g, me) {
    let best = null, bv = -Infinity;
    for (const [a, b] of QT.moves(g)) {
      const h = QT.clone(g), r = QT.play(h, a, b); let v;
      if (r === 'cycle') { const va = (() => { const k = QT.clone(h); QT.choose(k, a); return k.over ? (k.over.winner === me ? 10 : k.over.winner ? -10 : 0) : heur(k, me); })(), vb = (() => { const k = QT.clone(h); QT.choose(k, b); return k.over ? (k.over.winner === me ? 10 : k.over.winner ? -10 : 0) : heur(k, me); })(); v = Math.min(va, vb); }
      else v = h.over ? (h.over.winner === me ? 10 : h.over.winner ? -10 : 0) : heur(h, me);
      v += Math.random() * 0.4; if (v > bv) { bv = v; best = [a, b]; }
    }
    return best;
  }
  const ttt = {
    name: 'Quantum Tic-Tac-Toe', icon: '⭕', desc: 'Every move puts a "spooky" mark in two squares at once. When the marks form a loop they collapse into ordinary X and O, and your opponent decides how.',
    mount(el, api) {
      addCss(); let g = QT.fresh(), mode = ls.get('qttt_mode', 'ai'), sel = null, wins = +ls.get('qttt_w', '0'), busy = false;
      const MARK = m => '<span class="qt-m qt-' + QT.who(m.t).toLowerCase() + (g.pending && g.pending.t === m.t ? ' hl' : '') + '">' + QT.who(m.t) + '<sub>' + m.t + '</sub></span>';
      function status() {
        if (g.over) return g.over.winner ? '<b>' + g.over.winner + ' wins!</b> ' + esc(g.over.note || '') : '<b>A draw.</b>';
        if (g.pending) return '<b>Loop!</b> The entangled marks now form a cycle, so they collapse. <b>' + g.pending.chooser + '</b> chooses where ' + QT.who(g.pending.t) + '<sub>' + g.pending.t + '</sub> lands: click one of the two highlighted squares.';
        const who = QT.who(g.turn);
        if (QT.open(g).length === 1) return '<b>' + who + '</b>: only one square is left, so this mark is placed normally there. Click it.';
        return '<b>' + who + '</b> to play move ' + g.turn + ': click <b>two</b> empty squares' + (sel != null ? ' (one chosen, pick the second)' : '') + '.';
      }
      function draw() {
        api.hud(mode === 'ai' ? 'You are X · wins ' + wins : 'Two players on one screen');
        const winSq = g.over && g.over.line ? g.over.line : [];
        el.innerHTML = '<div class="qgm"><div class="card"><div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><select id="qtmode"><option value="ai"' + (mode === 'ai' ? ' selected' : '') + '>You (X) vs computer (O)</option><option value="hot"' + (mode === 'hot' ? ' selected' : '') + '>Two players</option></select><button class="ib" id="qtnew">New game</button><span class="sp" style="flex:1"></span><a id="qtrules" class="small" style="cursor:pointer;text-decoration:underline">Rules</a></div><div class="small" id="qtrulest" style="display:none;margin-top:8px;line-height:1.55">Each move is a <b>spooky mark</b> (like X<sub>3</sub>) placed in <b>two</b> squares: the mark is in a superposition of both. Marks that share squares become entangled. When a move closes a <b>loop</b> of entangled squares, the loop collapses: the <b>other</b> player picks which of the two squares the newest mark lands in, and every mark in the loop then settles into an ordinary X or O. Three ordinary marks in a row win. If one collapse makes lines for both players, the line whose highest move number is lower wins. Rules by Allan Goff (2002).</div></div>' +
          '<div class="card" style="text-align:center"><div style="margin-bottom:10px" id="qtst">' + status() + '</div><div class="qt-board">' +
          [...Array(9).keys()].map(i => { const c = g.cl[i]; if (c) return '<div class="qt-sq cl' + (winSq.includes(i) ? ' win' : '') + '"><span class="qt-' + c.p.toLowerCase() + '">' + c.p + '<sub>' + c.t + '</sub></span></div>'; const choice = g.pending && (g.pending.a === i || g.pending.b === i); return '<div class="qt-sq' + (sel === i ? ' sel' : '') + (choice ? ' choice' : '') + '" data-sq="' + i + '">' + QT.spooky(g, i).map(MARK).join('') + '</div>'; }).join('') +
          '</div>' + (g.over ? '<div style="margin-top:12px"><button class="pri" id="qtnew2">Play again</button></div>' : '') + '</div></div>';
      }
      function finish() {
        if (g.over && mode === 'ai' && g.over.winner === 'X') { wins++; ls.set('qttt_w', String(wins)); api.submit(wins); try { A.sfx && A.sfx.play && A.sfx.play('good'); } catch (e) { } }
      }
      function computer() {
        if (mode !== 'ai' || g.over || busy) return;
        if (g.pending && g.pending.chooser === 'O') { busy = true; setTimeout(() => { busy = false; QT.choose(g, aiChoose(g, 'O')); draw(); finish(); computer(); }, 700); return; }
        if (!g.pending && QT.who(g.turn) === 'O') { busy = true; setTimeout(() => { busy = false; const mv = aiMove(g, 'O'); if (mv) QT.play(g, mv[0], mv[1]); draw(); finish(); computer(); }, 600); }
      }
      el.onclick = e => {
        const t = e.target;
        if (t.closest('#qtnew') || t.closest('#qtnew2')) { g = QT.fresh(); sel = null; draw(); return; }
        if (t.closest('#qtrules')) { const r = el.querySelector('#qtrulest'); r.style.display = r.style.display === 'none' ? '' : 'none'; return; }
        const sq = t.closest('[data-sq]'); if (!sq || g.over || busy) return; const i = +sq.dataset.sq;
        if (g.pending) { if (mode === 'ai' && g.pending.chooser === 'O') return; if (QT.choose(g, i)) { draw(); finish(); computer(); } return; }
        if (mode === 'ai' && QT.who(g.turn) !== 'X') return;
        if (QT.open(g).length === 1) { QT.play(g, i, i); draw(); finish(); computer(); return; }
        if (sel == null) { sel = i; draw(); return; }
        if (sel === i) { sel = null; draw(); return; }
        const a = sel; sel = null; QT.play(g, a, i); draw(); finish(); computer();
      };
      el.onchange = e => { if (e.target.id === 'qtmode') { mode = e.target.value; ls.set('qttt_mode', mode); g = QT.fresh(); sel = null; draw(); } };
      draw();
      return () => { el.onclick = null; el.onchange = null; busy = true; };
    },
  };

  /* =================== Mystery State =================== */
  const mystery = {
    name: 'Mystery State', icon: '🕵️', desc: 'A qubit is hiding somewhere on the Bloch sphere. Spend your measurement budget in the X, Y and Z directions, then point to where you think it is. 5 rounds.',
    mount(el, api) {
      addCss(); const ROUNDS = 5, BUDGET = 300;
      let round, total, hidden, used, tally, guess, reveal, rng = Q().rng(Date.now() & 0xffffffff);
      function newGame() { round = 1; total = 0; newRound(); }
      function newRound() {
        const z = rng() * 2 - 1, phi = rng() * 2 * Math.PI; hidden = { th: Math.acos(z), ph: phi }; used = 0; reveal = null;
        tally = { X: [0, 0], Y: [0, 0], Z: [0, 0] }; guess = { th: 90, ph: 0 }; draw();
      }
      const vec = (th, ph) => [Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)];
      function measure(b, k) {
        k = Math.min(k, BUDGET - used); if (k <= 0) return;
        /* prepare the hidden state with U(θ, φ, 0), rotate the chosen axis onto Z, measure k shots */
        const ops = [{ g: 'u', q: [0], p: [hidden.th, hidden.ph, 0] }].concat(b === 'X' ? [{ g: 'h', q: [0], p: [] }] : b === 'Y' ? [{ g: 'sdg', q: [0], p: [] }, { g: 'h', q: [0], p: [] }] : []);
        const c = Q().sample(1, ops, k, rng); tally[b][0] += c['0'] || 0; tally[b][1] += c['1'] || 0; used += k; draw();
      }
      const est = b => { const [a, c] = tally[b], n = a + c; return n ? (a - c) / n : null; };
      function draw() {
        api.hud('Round ' + Math.min(round, ROUNDS) + ' of ' + ROUNDS + ' · score ' + total);
        const done = round > ROUNDS, row = b => { const [a, c] = tally[b], e = est(b); return '<tr><td><b>' + b + '</b></td><td>' + a + '</td><td>' + c + '</td><td>' + (e == null ? '—' : (e >= 0 ? '+' : '') + e.toFixed(2)) + '</td><td>' + ['10', '50'].map(k => '<button class="ib" data-mb="' + b + '" data-k="' + k + '"' + (used >= BUDGET || reveal ? ' disabled' : '') + '>+' + k + '</button>').join(' ') + '</td></tr>'; };
        el.innerHTML = '<div class="qgm">' + (done ? '<div class="card" style="text-align:center"><h2 style="margin:6px 0">Final score: ' + total + ' / ' + ROUNDS * 100 + '</h2><div class="mute">' + (total >= 450 ? 'Quantum detective!' : total >= 350 ? 'Sharp work.' : 'Tip: spread your shots over all three axes.') + '</div><button class="pri" id="qmnew" style="margin-top:10px">Play again</button></div>' :
          '<div class="card"><b>Measure the hidden qubit</b> <span class="small mute">' + (BUDGET - used) + ' of ' + BUDGET + ' shots left. Each axis tells you one coordinate: (count of 0 − count of 1) / shots.</span><table class="qc-amp" style="margin-top:8px"><tr><th style="text-align:left">Axis</th><th>0s</th><th>1s</th><th>estimate</th><th></th></tr>' + row('X') + row('Y') + row('Z') + '</table></div>' +
          '<div class="qg-two"><div class="card"><b>Your guess</b><div class="lb-sl" style="display:flex;gap:8px;align-items:center;margin:8px 0"><label style="min-width:130px">Tilt from |0⟩ <b>' + guess.th + '°</b></label><input type="range" id="qmth" min="0" max="180" value="' + guess.th + '" style="flex:1"' + (reveal ? ' disabled' : '') + '></div><div style="display:flex;gap:8px;align-items:center"><label style="min-width:130px">Turn around <b>' + guess.ph + '°</b></label><input type="range" id="qmph" min="0" max="359" value="' + guess.ph + '" style="flex:1"' + (reveal ? ' disabled' : '') + '></div><div class="row" style="gap:8px;margin-top:8px"><button class="ib" id="qmauto"' + (reveal ? ' disabled' : '') + ' title="Set the sliders from your three estimates">Use my estimates</button><span class="sp" style="flex:1"></span>' + (reveal ? '<button class="pri" id="qmnext">' + (round < ROUNDS ? 'Next round →' : 'See final score') + '</button>' : '<button class="pri" id="qmgo">Lock in guess</button>') + '</div>' + (reveal ? '<div style="margin-top:8px"><b>' + reveal.score + ' points</b> <span class="small mute">(overlap ' + pct(reveal.f) + ' between your guess and the hidden state)</span></div>' : '') + '</div>' +
          '<div class="card" style="text-align:center"><div class="row" style="gap:16px;justify-content:center"><figure style="margin:0"><canvas id="qmcg"></canvas><figcaption class="small">your guess</figcaption></figure>' + (reveal ? '<figure style="margin:0"><canvas id="qmch"></canvas><figcaption class="small">the hidden state</figcaption></figure>' : '') + '</div></div></div>') + '</div>';
        const cg = el.querySelector('#qmcg'); if (cg) bloch(cg, vec(guess.th * Math.PI / 180, guess.ph * Math.PI / 180), 'guess');
        const ch = el.querySelector('#qmch'); if (ch) bloch(ch, vec(hidden.th, hidden.ph), 'hidden');
      }
      el.onclick = e => {
        const t = e.target; let b;
        if ((b = t.closest('[data-mb]'))) return measure(b.dataset.mb, +b.dataset.k);
        if (t.closest('#qmauto')) { const x = est('X') || 0, y = est('Y') || 0, z = est('Z') || 0, r = Math.hypot(x, y, z) || 1; guess.th = Math.round(Math.acos(Math.max(-1, Math.min(1, z / r))) * 180 / Math.PI); guess.ph = Math.round(((Math.atan2(y, x) * 180 / Math.PI) + 360) % 360); draw(); return; }
        if (t.closest('#qmgo')) { const g = vec(guess.th * Math.PI / 180, guess.ph * Math.PI / 180), h = vec(hidden.th, hidden.ph), f = (1 + g[0] * h[0] + g[1] * h[1] + g[2] * h[2]) / 2, score = Math.round(Math.pow(Math.max(0, 2 * f - 1), 8) * 100);   /* 2f-1 is the cosine of the angle between guess and truth; the 8th power makes 10° cost about 12 points */ reveal = { f, score }; total += score; draw(); return; }
        if (t.closest('#qmnext')) { round++; if (round > ROUNDS) { api.submit(total); draw(); } else newRound(); return; }
        if (t.closest('#qmnew')) newGame();
      };
      el.oninput = e => {
        if (e.target.id === 'qmth' || e.target.id === 'qmph') {
          guess[e.target.id === 'qmth' ? 'th' : 'ph'] = +e.target.value;
          e.target.previousElementSibling.querySelector('b').textContent = e.target.value + '°';
          const cg = el.querySelector('#qmcg'); if (cg) bloch(cg, vec(guess.th * Math.PI / 180, guess.ph * Math.PI / 180), 'guess');
        }
      };
      newGame();
      return () => { el.onclick = null; el.oninput = null; };
    },
  };

  /* =================== Quantum Penny Flip (Meyer, 1999) =================== */
  const penny = {
    name: 'Quantum Penny Flip', icon: '🪙', desc: 'A penny starts heads up inside a box. Two players take turns: may flip, may not. A quantum player against a classical one never loses. Find out why, then play the quantum side yourself.',
    mount(el, api) {
      addCss(); let mode = 'classic', log = [], wins = +ls.get('qpenny_w', '0'), stage = 0, moves = [], cpu = null;
      const name = g => ({ h: 'H (superpose)', x: 'X (flip)', id: 'nothing', z: 'Z (phase flip)', s: 'S (quarter phase)' }[g]);
      const result = ops => { const P = Q().probs(Q().state(1, ops)); return P[0]; };   // chance of heads (0)
      function draw() {
        api.hud(mode === 'classic' ? 'You are the classical player' : 'You are the quantum player · wins ' + wins);
        let h = '<div class="qgm"><div class="card"><div class="row" style="gap:8px;flex-wrap:wrap;align-items:center"><button class="ib' + (mode === 'classic' ? ' on' : '') + '" data-pm="classic">1. Play the classical side</button><button class="ib' + (mode === 'quantum' ? ' on' : '') + '" data-pm="quantum">2. Play the quantum side</button></div><div class="small mute" style="margin-top:8px;line-height:1.5">Heads = |0⟩, tails = |1⟩. The quantum player moves first and last; the classical player moves in the middle and can only flip (X) or leave it. Whoever is "heads" (the quantum player) wins if the penny shows heads at the end.</div></div>';
        if (mode === 'classic') {
          h += '<div class="card"><b>Round</b><div class="small" style="margin:6px 0">' + (stage === 0 ? 'The quantum computer has made its first move inside the box. Your choice:' : '') + '</div>' +
            (stage === 0 ? '<div class="row" style="gap:8px"><button class="pri" data-pc="x">Flip it</button><button class="pri" data-pc="id">Leave it</button></div>' :
              '<div style="line-height:1.7">' + log.map(esc).join('<br>') + '</div><button class="pri" data-pc="again" style="margin-top:8px">Play again</button>') + '</div>';
          h += '<div class="card small" style="line-height:1.55"><b>Why does the quantum player always win?</b> Its first move is H, which puts the penny in |+⟩, an equal mix of heads and tails. A flip (X) turns |+⟩ into itself, so your move changes nothing. Its last move, H again, turns |+⟩ straight back to heads. <button class="ib" id="qpcomp">Open in Composer</button></div>';
        } else {
          const opts = ['h', 'x', 'id', 'z', 's'];
          h += '<div class="card"><b>' + (stage < 2 ? 'Your move ' + (stage + 1) + ' of 2' : 'Result') + '</b><div class="small mute" style="margin:6px 0">' + (stage === 1 ? 'The computer (classical) chose secretly in between. Now your last move.' : stage === 0 ? 'Pick a gate for your first move.' : '') + '</div>' +
            (stage < 2 ? '<div class="row" style="gap:8px;flex-wrap:wrap">' + opts.map(g => '<button class="ib" data-pq="' + g + '">' + name(g) + '</button>').join('') + '</div>' : '<div style="line-height:1.7">' + log.map(esc).join('<br>') + '</div><button class="pri" data-pq="again" style="margin-top:8px">Play again</button>') + '</div>';
        }
        el.innerHTML = h + '</div>';
      }
      el.onclick = e => {
        const t = e.target; let b;
        if ((b = t.closest('[data-pm]'))) { mode = b.dataset.pm; stage = 0; moves = []; log = []; draw(); return; }
        if (t.closest('#qpcomp')) { A.quantum.open('qubits 1\nh 0\nx 0\nh 0'); return; }
        if ((b = t.closest('[data-pc]'))) {
          if (b.dataset.pc === 'again') { stage = 0; log = []; draw(); return; }
          const ops = [{ g: 'h', q: [0], p: [] }, { g: b.dataset.pc, q: [0], p: [] }, { g: 'h', q: [0], p: [] }], heads = Q().sample(1, ops, 1)['0'] === 1;
          log = ['Quantum player: H (penny now in an equal superposition of heads and tails)', 'You: ' + (b.dataset.pc === 'x' ? 'flip' : 'leave it'), 'Quantum player: H', 'Box opened: ' + (heads ? '🪙 HEADS. The quantum player wins (it always does: chance of heads ' + pct(result(ops)) + ').' : 'tails?! That should be impossible.')];
          stage = 1; draw(); return;
        }
        if ((b = t.closest('[data-pq]'))) {
          if (b.dataset.pq === 'again') { stage = 0; moves = []; log = []; draw(); return; }
          moves.push(b.dataset.pq);
          if (stage === 0) { cpu = Math.random() < .5 ? 'x' : 'id'; stage = 1; draw(); return; }
          const ops = [moves[0], cpu, moves[1]].map(g => ({ g, q: [0], p: [] })), ph = result(ops), heads = Q().sample(1, ops, 1)['0'] === 1;
          if (heads) { wins++; ls.set('qpenny_w', String(wins)); api.submit(wins); }
          log = ['You: ' + name(moves[0]), 'Computer: ' + (cpu === 'x' ? 'flip' : 'leave it') + ' (revealed now)', 'You: ' + name(moves[1]), 'Chance of heads with these moves: ' + pct(ph), 'Box opened: ' + (heads ? '🪙 HEADS, you win!' : 'tails, you lose.') + (moves[0] === 'h' && moves[1] === 'h' ? ' H then H is the unbeatable strategy.' : ' Hint: is there a move pair that wins whatever the computer does?')];
          stage = 2; draw();
        }
      };
      draw();
      return () => { el.onclick = null; };
    },
  };

  const GAMES = { qpuzzle: puzzles, qttt: ttt, qmystery: mystery, qpenny: penny };
  const HELP = {
    qpuzzle: ['Reach the target quantum state using only the gates offered.', ['Pick a gate, then the qubit (for CX: control first, then target).', 'Compare your probabilities and Bloch spheres with the target.', 'Match exactly (overall phase ignored) to solve; at or under par earns three stars.'], 'Two states with the same probabilities can still differ in phase: watch the Bloch arrows.'],
    qttt: ['Get three ordinary marks in a row.', ['Each move: click two empty squares to place a spooky mark in both.', 'When marks form a loop, the other player picks where the newest mark lands and the loop collapses.', 'Collapsed marks become ordinary X and O.'], 'Avoid closing a loop that lets your opponent choose a collapse in their favour.'],
    qmystery: ['Locate a hidden qubit on the Bloch sphere.', ['Spend shots measuring along X, Y and Z.', 'Each estimate is (0s − 1s) / shots, one coordinate of the arrow.', 'Set the sliders (or press Use my estimates) and lock in.'], 'Spread shots across all three axes: one axis alone cannot tell you the phase.'],
    qpenny: ['Win the penny game: heads at the end.', ['First play the classical side and see why you always lose.', 'Then play the quantum side: choose two gates around the computer\'s secret flip.'], 'H then H wins against any classical move.'],
  };
  /* show these games in Entertainment too, once its page has loaded */
  let tries = 0;
  (function reg() {
    if (typeof A === 'undefined' || !A) return;
    const P = A.play;
    if (P && P.games) { for (const [id, g] of Object.entries(GAMES)) if (!P.games[id]) P.games[id] = g; if (P.help) Object.assign(P.help, HELP); if (!P.help && tries++ < 60) setTimeout(reg, 500); return; }
    if (tries++ < 60) setTimeout(reg, 500);
  })();

  /* Quantum > Games page */
  function render(host) {
    addCss(); let stop = null;
    const best = id => +ls.get('q_hs_' + id, '0');
    function list() {
      if (stop) { try { stop(); } catch (e) { } stop = null; }
      host.innerHTML = '<div class="scroll pad" style="flex:1"><div style="max-width:960px;margin:0 auto"><div class="mute small" style="margin-bottom:10px">Games that run on real quantum rules (the same simulator as the Composer). They are also in Entertainment.</div><div class="qg-list">' +
        Object.entries(GAMES).map(([id, g]) => '<div class="card" data-gm="' + id + '" style="cursor:pointer;margin:0"><div style="font-size:30px">' + g.icon + '</div><b>' + esc(g.name) + '</b><div class="small mute" style="margin:6px 0">' + esc(g.desc) + '</div>' + (best(id) ? '<div class="small">Best: <b>' + best(id) + '</b></div>' : '') + '</div>').join('') + '</div></div></div>';
    }
    function open(id) {
      const g = GAMES[id];
      host.innerHTML = '<div class="row" style="gap:8px;align-items:center;padding:8px 14px"><button class="ib" id="qgback">← Games</button><b>' + g.icon + ' ' + esc(g.name) + '</b><span class="sp" style="flex:1"></span><span class="small mute" id="qghud"></span></div><div class="scroll pad" style="flex:1" id="qgstage"></div>';
      const api = { hud: t => { const h = host.querySelector('#qghud'); if (h) h.textContent = t; }, submit: s => { if (s > best(id)) { ls.set('q_hs_' + id, String(s)); return true; } return false; }, id, level: 1 };
      stop = g.mount(host.querySelector('#qgstage'), api);
    }
    host.onclick = e => { const c = e.target.closest('[data-gm]'); if (c) return open(c.dataset.gm); if (e.target.closest('#qgback')) list(); };
    list();
    return () => { if (stop) try { stop(); } catch (e) { } host.onclick = null; };
  }
  A.qGames = { render, games: GAMES, QT, LEVELS };
})();
