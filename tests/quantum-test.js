// Checks the Quantum tab: the in-browser simulator (web/js/quantum-sim.js) must agree with real Qiskit Aer
// amplitude for amplitude, the text format must parse, and the Qiskit worker (lib/quantum.js) must answer and refuse
// bad circuits. Run alone with  node tests\quantum-test.js  or through tests\run.js.
// Without Qiskit installed only the simulator checks run.
const path = require('path');
module.exports = async function (ok) {
  const Q = require(path.join(__dirname, '..', 'web', 'js', 'quantum-sim.js'));
  const near = (a, b, t) => Math.abs(a - b) <= (t || 1e-9);

  /* text format */
  {
    const r = Q.parse('qubits 3\nh 0; cx 0 1\nrx(pi/2) 2 // comment\nmeasure all');
    ok('quantum: text parses', !r.errors.length && r.n === 3 && r.ops.length === 6, JSON.stringify(r.errors));
    ok('quantum: angles read pi/2', near(r.ops[2].p[0], Math.PI / 2));
    ok('quantum: measure all expands to every qubit', r.ops.filter(o => o.g === 'measure').length === 3);
    ok('quantum: OpenQASM style is accepted', Q.parse('h q[0];\ncx q[0],q[1];').ops.length === 2);
    ok('quantum: 2pi/3 and -pi/4 read right', near(Q.angle('2pi/3'), 2 * Math.PI / 3) && near(Q.angle('-pi/4'), -Math.PI / 4) && near(Q.angle('0.5*π'), Math.PI / 2));
    ok('quantum: unknown gate is reported', /Unknown gate/.test(Q.parse('foo 0').errors[0] || ''));
    ok('quantum: missing angle is reported', /needs 1 angle/.test(Q.parse('rx 0').errors[0] || ''));
    ok('quantum: wrong qubit count is reported', /needs 2 qubits/.test(Q.parse('cx 0').errors[0] || ''));
    ok('quantum: format round trip', JSON.stringify(Q.parse(Q.format(r.n, r.ops)).ops) === JSON.stringify(r.ops));
  }
  /* simulator basics */
  {
    const bell = Q.parse('h 0; cx 0 1').ops, P = Q.probs(Q.state(2, bell));
    ok('quantum: Bell state is 50/50 on 00 and 11', near(P[0], .5) && near(P[3], .5) && near(P[1] + P[2], 0));
    const c = Q.sample(2, bell, 4000, Q.rng(1));
    ok('quantum: Bell samples only give 00 and 11', Object.keys(c).sort().join() === '00,11' && Math.abs(c['00'] - 2000) < 200, JSON.stringify(c));
    ok('quantum: qubit 0 is the rightmost bit', Object.keys(Q.sample(2, Q.parse('x 0').ops, 10, Q.rng(2)))[0] === '01');
    const b = Q.bloch(Q.state(1, Q.parse('h 0').ops), 0);
    ok('quantum: H puts the Bloch vector on +x', near(b[0], 1) && near(b[2], 0));
    const e = Q.bloch(Q.state(2, bell), 0);
    ok('quantum: an entangled qubit has a zero Bloch vector', near(Math.hypot(...e), 0));
    const kept = Q.sample(1, Q.parse('x 0; measure 0; x 0').ops, 200, Q.rng(3));
    ok('quantum: a gate after the last measure does not change the stored bit', Object.keys(kept).join() === '1', JSON.stringify(kept));
    const again = Q.sample(1, Q.parse('x 0; measure 0; x 0; measure 0').ops, 200, Q.rng(3));
    ok('quantum: a second measure overwrites the bit', Object.keys(again).join() === '0', JSON.stringify(again));
    const rs = Q.sample(1, Q.parse('h 0; measure 0; reset 0; measure 0').ops, 500, Q.rng(4));
    ok('quantum: reset returns the qubit to 0', Object.keys(rs).join() === '0', JSON.stringify(rs));
    ok('quantum: fidelity of a state with itself is 1', near(Q.fidelity(Q.state(2, bell), Q.state(2, bell)), 1));
  }

  /* the course: every "Try it" circuit parses, and every claim the lessons make about a circuit is true */
  {
    global.window = global.window || global;
    delete require.cache[require.resolve(path.join(__dirname, '..', 'web', 'js', 'quantum-course-data.js'))];
    require(path.join(__dirname, '..', 'web', 'js', 'quantum-course-data.js'));
    const C = global.window.QUANTUM_COURSE, lessons = C.modules.flatMap(m => m.lessons), tries = lessons.flatMap(l => l.tryit);
    const bad = tries.filter(t => { const p = Q.parse(t.circuit); return p.errors.length || p.n > 8; });
    ok('quantum course: 8 modules, 24 lessons, 72 quiz questions', C.modules.length === 8 && lessons.length === 24 && lessons.reduce((a, l) => a + l.quiz.length, 0) === 72);
    ok('quantum course: every Try it circuit opens in the Composer', !bad.length, bad.map(t => t.label).join(', '));
    ok('quantum course: every quiz answer index is valid', lessons.every(l => l.quiz.every(q => q.c >= 0 && q.c < q.a.length && q.e)));
    ok('quantum course: lesson ids are unique', new Set(lessons.map(l => l.id)).size === lessons.length);
    /* exact outcome distribution over measured bits (unmeasured bits read 0, as in Qiskit) */
    const dist = text => { const p = Q.parse(text), P = Q.probs(Q.state(p.n, p.ops)), ms = p.ops.filter(o => o.g === 'measure'), m = ms.length ? ms.reduce((a, o) => a | (1 << o.q[0]), 0) : (1 << p.n) - 1, d = {}; P.forEach((v, i) => { if (v > 1e-9) { const k = Q.key(i & m, p.n); d[k] = (d[k] || 0) + v; } }); return d; };
    const find = label => { const t = tries.find(x => x.label === label); if (!t) throw new Error('no Try it named ' + label); return t.circuit; };
    const only = (label, key) => { const d = dist(find(label)); ok('quantum course: "' + label + '" always gives ' + key, Object.keys(d).length === 1 && near(d[key] || 0, 1, 1e-9), JSON.stringify(d)); };
    const just = (label, keys) => { const d = dist(find(label)), ks = Object.keys(d).sort(); ok('quantum course: "' + label + '" gives only ' + keys.join(' or '), ks.join() === keys.slice().sort().join() && keys.every(k => near(d[k], 1 / keys.length, 1e-9)), JSON.stringify(d)); };
    only('Two H: back to 0', '0'); only('H Z H always gives 1', '1'); only('H T T T T H also gives 1', '1'); only('RY(π): always 1', '1');
    only('X on qubit 0 reads as 01', '01'); only('Control is 1: the target flips', '11'); only('Toffoli: 1 AND 1', '111');
    only('Balanced oracle: inputs read 111', '0111'); only('Constant oracle: inputs read 000', '0000'); only('Secret 101 in one query', '0101');
    only('Grover finds 11', '11'); only('Grover finds 01', '01'); only('Superdense coding sends 11', '11');
    just('Bell pair: always agree', ['00', '11']); just('Bell pair: always disagree', ['01', '10']); just('GHZ: three qubits that agree', ['000', '111']);
    { const d = dist(find('RY(π/3): 1 a quarter of the time')); ok('quantum course: RY(π/3) gives 1 a quarter of the time', near(d['1'], .25, 1e-9), JSON.stringify(d)); }
    { const p = Q.parse(find('Phase kickback: q0 ends as 1')), st = Q.state(p.n, p.ops); ok('quantum course: phase kickback leaves q0 as 1', near(Q.bloch(st, 0)[2], -1, 1e-9)); }
    { const d = dist(find('QFT of 5')); ok('quantum course: the QFT of 5 is uniform over 8 results', Object.keys(d).length === 8 && Object.values(d).every(v => near(v, 1 / 8, 1e-9))); }
    { const p = Q.parse(find('Teleport RY(1.2)|0⟩ to q2')), b = Q.bloch(Q.state(p.n, p.ops), 2); ok('quantum course: teleportation moves RY(1.2)|0⟩ to q2', near(b[0], Math.sin(1.2), 1e-9) && near(b[1], 0, 1e-9) && near(b[2], Math.cos(1.2), 1e-9), JSON.stringify(b)); }
  }

  /* the games: puzzles solvable at par, tic-tac-toe rules hold up */
  {
    global.window = global.window || global; global.QSim = Q;
    const keep = { A: global.A, ls: global.ls };
    global.A = { play: null }; global.ls = { get: (k, d) => d, set() { } };
    try {
      delete require.cache[require.resolve(path.join(__dirname, '..', 'web', 'js', 'quantum-games.js'))];
      require(path.join(__dirname, '..', 'web', 'js', 'quantum-games.js'));
      const G = global.A.qGames, QT = G.QT;
      ok('quantum games: four games register', Object.keys(G.games).length === 4 && Object.values(G.games).every(g => g.name && g.mount));
      /* breadth-first search over the allowed gates proves each level can be solved in par moves */
      const LEVELS = G.LEVELS;
      const unsolved = [];
      for (const lv of LEVELS) {
        const start = Q.parse(lv.start || '', lv.n).ops, goal = Q.state(lv.n, Q.parse(lv.goal, lv.n).ops), moves = [];
        for (const g of lv.g) { const k = Q.GATES[g][0], perms = []; const rec = (pre) => { if (pre.length === k) { perms.push(pre); return; } for (let q = 0; q < lv.n; q++) if (!pre.includes(q)) rec(pre.concat(q)); }; rec([]); perms.forEach(q => moves.push({ g, q, p: [] })); }
        let found = Q.fidelity(Q.state(lv.n, start), goal) > 0.9999 ? 'start' : null, frontier = [[]];
        if (found) { unsolved.push(lv.t + ' (already solved at the start)'); continue; }
        for (let d = 1; d <= lv.par && !found; d++) { const next = []; for (const seq of frontier) for (const m of moves) { const s2 = seq.concat(m); if (Q.fidelity(Q.state(lv.n, start.concat(s2)), goal) > 0.9999) { found = s2; break; } next.push(s2); } if (found) break; frontier = next.length > 200000 ? next.slice(0, 200000) : next; }
        if (!found) unsolved.push(lv.t);
      }
      ok('quantum games: all ' + LEVELS.length + ' puzzle levels can be solved in par', !unsolved.length, unsolved.join(', '));
      /* tic-tac-toe: a known cycle */
      const g = QT.fresh(); QT.play(g, 0, 1); QT.play(g, 1, 2); const r = QT.play(g, 2, 0);
      ok('quantum tic-tac-toe: closing a loop asks the other player to choose', r === 'cycle' && g.pending && g.pending.chooser === 'O' && g.pending.t === 3);
      QT.choose(g, 0);
      ok('quantum tic-tac-toe: the collapse settles every mark in the loop', g.cl[0] && g.cl[0].p === 'X' && g.cl[0].t === 3 && g.cl[1].t === 1 && g.cl[2].t === 2 && !g.moves.some(m => !m.done));
      /* 500 random games end properly */
      let bad = '';
      for (let k = 0; k < 500 && !bad; k++) {
        const h = QT.fresh(); let steps = 0;
        while (!h.over && steps++ < 40) { if (h.pending) QT.choose(h, Math.random() < .5 ? h.pending.a : h.pending.b); else { const ms = QT.moves(h); if (!ms.length) { bad = 'no legal move'; break; } const m = ms[Math.floor(Math.random() * ms.length)]; if (!QT.play(h, m[0], m[1])) { bad = 'a legal move was refused'; break; } } }
        if (!h.over) bad = bad || 'game ' + k + ' never ended';
        if (h.turn > 10) bad = 'more than 9 moves';
        if (h.over && !h.over.winner && h.cl.some(c => !c)) bad = 'draw declared with empty squares';
      }
      ok('quantum tic-tac-toe: 500 random games all finish legally', !bad, bad);
    } finally { global.A = keep.A; global.ls = keep.ls; }
  }

  /* the Qiskit worker */
  let qm = null; try { qm = require(path.join(__dirname, '..', 'lib', 'quantum.js')); } catch (e) { }
  if (!qm || !qm.available()) { ok('quantum: Qiskit not installed, worker checks skipped', true); return; }
  try {
    const ping = await qm.ping();
    ok('quantum: Qiskit worker starts', ping.ok && /^\d/.test(ping.qiskit || ''), JSON.stringify(ping));
    const r = await qm.run({ n: 2, ops: Q.parse('h 0; cx 0 1').ops, shots: 2000, seed: 5 });
    ok('quantum: Qiskit Bell counts', r.ok && Object.keys(r.counts).sort().join() === '00,11' && r.counts['00'] + r.counts['11'] === 2000, JSON.stringify(r).slice(0, 200));
    ok('quantum: Qiskit returns Python, QASM and a drawing', /QuantumCircuit\(2, 2\)/.test(r.python) && /OPENQASM 2\.0/.test(r.qasm) && /q_0/.test(r.drawing));
    ok('quantum: hardware compile uses only rz, sx, x, cx', r.hardware && Object.keys(r.hardware.ops).every(k => ['rz', 'sx', 'x', 'cx', 'measure', 'barrier'].includes(k)), JSON.stringify(r.hardware));
    const bad = await qm.run({ n: 2, ops: [{ g: 'cx', q: [0, 5] }] });
    ok('quantum: Qiskit refuses a qubit out of range', !bad.ok && /qubit numbers/.test(bad.error), JSON.stringify(bad));
    const noisy = await qm.run({ n: 1, ops: Q.parse('x 0').ops, shots: 4000, noise: { ro: 0.1 }, seed: 9 });
    ok('quantum: readout noise flips about 10%', noisy.ok && noisy.counts['0'] > 250 && noisy.counts['0'] < 550, JSON.stringify(noisy.counts));

    /* the big one: random circuits, every amplitude must match Qiskit */
    const R = Q.rng(2026), pick = a => a[Math.floor(R() * a.length)];
    const names = Object.keys(Q.GATES).filter(g => !['measure', 'reset', 'barrier'].includes(g));
    let worst = 0, failed = '', runs = 0;
    for (let k = 0; k < 150; k++) {
      const n = 1 + Math.floor(R() * 5), ops = [];
      for (let j = 0; j < 4 + Math.floor(R() * 14); j++) {
        const g = pick(names.filter(x => Q.GATES[x][0] <= n)), G = Q.GATES[g], qs = [...Array(n).keys()].sort(() => R() - .5).slice(0, G[0]);
        ops.push({ g, q: qs, p: Array.from({ length: G[1] }, () => (R() * 4 - 2) * Math.PI) });
      }
      const res = await qm.run({ n, ops, shots: 1 }); runs++;
      if (!res.ok || !res.amps) { failed = JSON.stringify(res).slice(0, 200); break; }
      const st = Q.state(n, ops);
      for (let i = 0; i < res.amps.length; i++) { worst = Math.max(worst, Math.abs(res.amps[i][0] - st.re[i]), Math.abs(res.amps[i][1] - st.im[i])); }
      if (worst > 1e-7 && !failed) failed = 'circuit ' + k + ': ' + Q.format(n, ops).replace(/\n/g, '; ');
    }
    ok('quantum: 150 random circuits match Qiskit amplitude for amplitude', !failed && runs === 150, failed + ' (largest difference ' + worst + ')');
  } finally { qm.stop(); }
};
if (require.main === module) {
  let pass = 0, fail = 0;
  module.exports((name, cond, detail) => { if (cond) { pass++; console.log('  ok   ' + name); } else { fail++; console.log('  FAIL ' + name + (detail ? '  ->  ' + detail : '')); } })
    .then(() => { console.log(pass + ' passed, ' + fail + ' failed'); process.exit(fail ? 1 : 0); });
}
