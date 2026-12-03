// QSim: a small statevector simulator that uses Qiskit's gate definitions and bit order, so the Quantum tab can
// show live probabilities and Bloch spheres while you build, and the quantum games run instantly without Python.
// "Run on Qiskit" in the Composer sends the same circuit to real Qiskit Aer (lib/quantum.js).
// Bit order: basis index i has qubit k = bit k of i, written with qubit 0 on the RIGHT ("01" = qubit 0 is 1).
(function (root) {
  const PI = Math.PI;
  /* name: [qubits, angles, label, colour group, plain description] */
  const GATES = {
    h: [1, 0, 'H', 'sup', 'Hadamard: turns 0 into an even mix of 0 and 1 (and back).'],
    x: [1, 0, 'X', 'pauli', 'NOT: flips 0 and 1.'],
    y: [1, 0, 'Y', 'pauli', 'Pauli-Y: flips 0 and 1 and adds a phase.'],
    z: [1, 0, 'Z', 'pauli', 'Pauli-Z: flips the sign of the 1 part (a phase flip).'],
    s: [1, 0, 'S', 'phase', 'S: a quarter turn of phase (90°) on the 1 part.'],
    sdg: [1, 0, 'S†', 'phase', 'S-dagger: undoes S (−90° phase).'],
    t: [1, 0, 'T', 'phase', 'T: an eighth turn of phase (45°) on the 1 part.'],
    tdg: [1, 0, 'T†', 'phase', 'T-dagger: undoes T (−45° phase).'],
    sx: [1, 0, '√X', 'pauli', 'Square root of NOT: two in a row make an X.'],
    id: [1, 0, 'I', 'other', 'Identity: does nothing (a wait).'],
    rx: [1, 1, 'RX', 'rot', 'Rotate around the X axis of the Bloch sphere by an angle.'],
    ry: [1, 1, 'RY', 'rot', 'Rotate around the Y axis by an angle (sets the 0/1 balance with no phase).'],
    rz: [1, 1, 'RZ', 'rot', 'Rotate around the Z axis by an angle (phase only).'],
    p: [1, 1, 'P', 'phase', 'Phase: adds the angle as phase on the 1 part.'],
    u: [1, 3, 'U', 'rot', 'General one-qubit gate U(θ, φ, λ).'],
    cx: [2, 0, 'CX', 'multi', 'Controlled-NOT: flips the target when the control is 1. Makes entanglement.'],
    cy: [2, 0, 'CY', 'multi', 'Controlled-Y.'],
    cz: [2, 0, 'CZ', 'multi', 'Controlled-Z: flips the sign when both qubits are 1.'],
    ch: [2, 0, 'CH', 'multi', 'Controlled-Hadamard.'],
    swap: [2, 0, 'SWAP', 'multi', 'Swaps two qubits.'],
    crx: [2, 1, 'CRX', 'multi', 'Controlled RX rotation.'],
    cry: [2, 1, 'CRY', 'multi', 'Controlled RY rotation.'],
    crz: [2, 1, 'CRZ', 'multi', 'Controlled RZ rotation.'],
    cp: [2, 1, 'CP', 'multi', 'Controlled phase: adds the angle as phase when both qubits are 1 (used in the QFT).'],
    rzz: [2, 1, 'RZZ', 'multi', 'Two-qubit ZZ rotation (used in optimisation algorithms such as QAOA).'],
    rxx: [2, 1, 'RXX', 'multi', 'Two-qubit XX rotation.'],
    ccx: [3, 0, 'CCX', 'multi', 'Toffoli: flips the target when both controls are 1. A quantum AND.'],
    cswap: [3, 0, 'CSWAP', 'multi', 'Fredkin: swaps the last two qubits when the control is 1.'],
    measure: [1, 0, 'M', 'meas', 'Measure: reads the qubit as 0 or 1 and collapses it.'],
    reset: [1, 0, '|0⟩', 'meas', 'Reset: forces the qubit back to 0.'],
    barrier: [0, 0, '┆', 'other', 'Barrier: a visual divider; also stops the compiler merging gates across it.'],
  };

  /* ---------- complex 2x2 matrices as [re00, im00, re01, im01, re10, im10, re11, im11] ---------- */
  const c = Math.cos, s = Math.sin, R2 = Math.SQRT1_2;
  function mat(g, p) {
    const a = p[0] || 0;
    switch (g) {
      case 'h': return [R2, 0, R2, 0, R2, 0, -R2, 0];
      case 'x': return [0, 0, 1, 0, 1, 0, 0, 0];
      case 'y': return [0, 0, 0, -1, 0, 1, 0, 0];
      case 'z': return [1, 0, 0, 0, 0, 0, -1, 0];
      case 's': return [1, 0, 0, 0, 0, 0, 0, 1];
      case 'sdg': return [1, 0, 0, 0, 0, 0, 0, -1];
      case 't': return [1, 0, 0, 0, 0, 0, R2, R2];
      case 'tdg': return [1, 0, 0, 0, 0, 0, R2, -R2];
      case 'sx': return [.5, .5, .5, -.5, .5, -.5, .5, .5];
      case 'id': return [1, 0, 0, 0, 0, 0, 1, 0];
      case 'rx': return [c(a / 2), 0, 0, -s(a / 2), 0, -s(a / 2), c(a / 2), 0];
      case 'ry': return [c(a / 2), 0, -s(a / 2), 0, s(a / 2), 0, c(a / 2), 0];
      case 'rz': return [c(a / 2), -s(a / 2), 0, 0, 0, 0, c(a / 2), s(a / 2)];
      case 'p': return [1, 0, 0, 0, 0, 0, c(a), s(a)];
      case 'u': { const [t, f, l] = p, ct = c(t / 2), st = s(t / 2); return [ct, 0, -c(l) * st, -s(l) * st, c(f) * st, s(f) * st, c(f + l) * ct, s(f + l) * ct]; }
    }
    return null;
  }
  const CTRL = { cx: 'x', cy: 'y', cz: 'z', ch: 'h', crx: 'rx', cry: 'ry', crz: 'rz', cp: 'p' };

  /* apply a 2x2 matrix to qubit t, only on basis states where every control bit is 1 */
  function apply1(re, im, m, t, cmask) {
    const N = re.length, bt = 1 << t;
    for (let i = 0; i < N; i++) {
      if (i & bt || (i & cmask) !== cmask) continue;
      const j = i | bt, ar = re[i], ai = im[i], br = re[j], bi = im[j];
      re[i] = m[0] * ar - m[1] * ai + m[2] * br - m[3] * bi; im[i] = m[0] * ai + m[1] * ar + m[2] * bi + m[3] * br;
      re[j] = m[4] * ar - m[5] * ai + m[6] * br - m[7] * bi; im[j] = m[4] * ai + m[5] * ar + m[6] * bi + m[7] * br;
    }
  }
  function swap(re, im, a, b, cmask) {
    const ba = 1 << a, bb = 1 << b;
    for (let i = 0; i < re.length; i++) {
      if ((i & cmask) !== cmask || !(i & ba) || (i & bb)) continue;
      const j = (i & ~ba) | bb; let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t;
    }
  }
  function gate(st, o) {
    const { re, im } = st, g = o.g, q = o.q, p = o.p || [];
    if (g === 'barrier' || g === 'measure' || g === 'reset') return;
    const m1 = mat(g, p); if (m1) return apply1(re, im, m1, q[0], 0);
    if (CTRL[g]) return apply1(re, im, mat(CTRL[g], p), q[1], 1 << q[0]);
    if (g === 'swap') return swap(re, im, q[0], q[1], 0);
    if (g === 'ccx') return apply1(re, im, mat('x', []), q[2], (1 << q[0]) | (1 << q[1]));
    if (g === 'cswap') return swap(re, im, q[1], q[2], 1 << q[0]);
    if (g === 'rzz') { const a = p[0] / 2, ba = 1 << q[0], bb = 1 << q[1]; for (let i = 0; i < re.length; i++) { const odd = !!(i & ba) !== !!(i & bb), ph = odd ? a : -a, r = re[i], m = im[i]; re[i] = r * c(ph) - m * s(ph); im[i] = r * s(ph) + m * c(ph); } return; }
    if (g === 'rxx') {   // cos(a/2) I - i sin(a/2) X⊗X
      const ca = c(p[0] / 2), sa = s(p[0] / 2), fl = (1 << q[0]) | (1 << q[1]), r0 = re.slice(), i0 = im.slice();
      for (let i = 0; i < re.length; i++) { const j = i ^ fl; re[i] = ca * r0[i] + sa * i0[j]; im[i] = ca * i0[i] - sa * r0[j]; }
      return;
    }
    throw new Error('Unknown gate ' + g);
  }
  function fresh(n) { const N = 1 << n, re = new Float64Array(N), im = new Float64Array(N); re[0] = 1; return { n, re, im }; }
  /* collapse qubit k to a random outcome; returns 0 or 1 */
  function measureQ(st, k, rnd) {
    const { re, im } = st, b = 1 << k; let p1 = 0;
    for (let i = 0; i < re.length; i++) if (i & b) p1 += re[i] * re[i] + im[i] * im[i];
    const out = rnd() < p1 ? 1 : 0, norm = Math.sqrt(out ? p1 : 1 - p1) || 1;
    for (let i = 0; i < re.length; i++) { if (!!(i & b) !== !!out) { re[i] = 0; im[i] = 0; } else { re[i] /= norm; im[i] /= norm; } }
    return out;
  }

  /* the state just before measurement: gates only (measure, reset and barrier are skipped) */
  function state(n, ops) { const st = fresh(n); for (const o of ops) gate(st, o); return st; }
  function probs(st) { const P = new Float64Array(st.re.length); for (let i = 0; i < P.length; i++) P[i] = st.re[i] * st.re[i] + st.im[i] * st.im[i]; return P; }
  const key = (i, n) => i.toString(2).padStart(n, '0');
  /* does any gate act on a qubit after it was measured or reset? then every shot must be simulated on its own */
  function needsShots(ops) {
    const done = new Set();
    for (const o of ops) {
      if (o.g === 'reset') return true;
      if (o.g === 'barrier') continue;
      if (o.g === 'measure') { done.add(o.q[0]); continue; }
      if (o.q.some(x => done.has(x))) return true;
    }
    return false;
  }
  /* seeded random numbers (mulberry32) so games and tests can repeat */
  function rng(seed) { let a = (seed >>> 0) || 0x9e3779b9; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  /* shots, like Qiskit: classical bit k holds the last measurement of qubit k (0 if never measured);
     a circuit with no measure at all measures every qubit at the end */
  function sample(n, ops, shots, rnd) {
    rnd = rnd || Math.random; shots = shots || 1024;
    const hasM = ops.some(o => o.g === 'measure'), counts = {};
    if (!needsShots(ops)) {
      const P = probs(state(n, ops)), measured = hasM ? ops.filter(o => o.g === 'measure').reduce((m, o) => m | (1 << o.q[0]), 0) : (1 << n) - 1;
      const cum = []; let acc = 0; for (let i = 0; i < P.length; i++) { acc += P[i]; cum.push(acc); }
      for (let k = 0; k < shots; k++) { const r = rnd() * acc; let lo = 0, hi = cum.length - 1; while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] < r) lo = mid + 1; else hi = mid; } const kk = key(lo & measured, n); counts[kk] = (counts[kk] || 0) + 1; }
      return counts;
    }
    for (let k = 0; k < shots; k++) {
      const st = fresh(n); let cbits = 0;
      for (const o of ops) {
        if (o.g === 'measure') { const b = measureQ(st, o.q[0], rnd); cbits = b ? cbits | (1 << o.q[0]) : cbits & ~(1 << o.q[0]); }
        else if (o.g === 'reset') { if (measureQ(st, o.q[0], rnd)) apply1(st.re, st.im, mat('x', []), o.q[0], 0); }
        else gate(st, o);
      }
      if (!hasM) for (let q = 0; q < n; q++) if (measureQ(st, q, rnd)) cbits |= 1 << q;
      const kk = key(cbits, n); counts[kk] = (counts[kk] || 0) + 1;
    }
    return counts;
  }
  /* Bloch vector [x, y, z] of one qubit from the reduced density matrix (length < 1 means it is entangled) */
  function bloch(st, k) {
    const { re, im } = st, b = 1 << k; let x = 0, y = 0, z = 0;
    for (let i = 0; i < re.length; i++) {
      const pr = re[i] * re[i] + im[i] * im[i]; z += i & b ? -pr : pr;
      if (!(i & b)) { const j = i | b; x += 2 * (re[i] * re[j] + im[i] * im[j]); y += 2 * (re[i] * im[j] - im[i] * re[j]); }
    }
    return [x, y, z];
  }
  /* overlap |<a|b>|^2 (1 = the same state, ignoring global phase) */
  function fidelity(a, b) { let r = 0, i = 0; for (let k = 0; k < a.re.length; k++) { r += a.re[k] * b.re[k] + a.im[k] * b.im[k]; i += a.re[k] * b.im[k] - a.im[k] * b.re[k]; } return r * r + i * i; }

  /* ---------- text format: "h 0; cx 0 1; rx(pi/2) 2; measure all" (OpenQASM-style q[0] also accepted) ---------- */
  function angle(src) {
    const t = String(src).replace(/\s+/g, '').replace(/π/g, 'pi'); let i = 0;
    const num = () => { if (t.startsWith('pi', i)) { i += 2; return PI; } const m = /^\d*\.?\d+(e[-+]?\d+)?/i.exec(t.slice(i)); if (!m) throw new Error('cannot read the angle "' + src + '"'); i += m[0].length; return +m[0]; };
    const atom = () => { if (t[i] === '-') { i++; return -atom(); } if (t[i] === '+') { i++; return atom(); } if (t[i] === '(') { i++; const v = sum(); if (t[i] !== ')') throw new Error('missing ) in "' + src + '"'); i++; return v; } let v = num(); if (/[\dp(]/.test(t[i] || '')) v *= atom(); return v; };
    const prod = () => { let v = atom(); while (t[i] === '*' || t[i] === '/') { const o = t[i++], w = atom(); v = o === '*' ? v * w : v / w; } return v; };
    const sum = () => { let v = prod(); while (t[i] === '+' || t[i] === '-') { const o = t[i++], w = prod(); v = o === '+' ? v + w : v - w; } return v; };
    const v = sum(); if (i !== t.length || !isFinite(v)) throw new Error('cannot read the angle "' + src + '"'); return v;
  }
  const ALIAS = { cnot: 'cx', toffoli: 'ccx', fredkin: 'cswap', not: 'x', hadamard: 'h', m: 'measure', measure_all: 'measure', phase: 'p', u1: 'p', cphase: 'cp', i: 'id', sdag: 'sdg', tdag: 'tdg', 'cu1': 'cp' };
  function parse(text, minQubits) {
    const ops = [], errs = []; let n = 0, maxQ = -1, all = false;
    const lines = String(text || '').replace(/\/\/[^\n]*|#[^\n]*/g, '').split(/[;\n]+/);
    lines.forEach((raw, li) => {
      let line = raw.trim(); if (!line || /^(openqasm|include|creg)\b/i.test(line)) return;
      let m = /^(?:qubits?|qreg\s+\w+)\s*\[?\s*(\d+)\s*\]?$/i.exec(line); if (m) { n = +m[1]; return; }
      m = /^([a-z_][a-z0-9_]*)\s*(?:\(([^)]*)\))?\s*(.*)$/i.exec(line); if (!m) { errs.push('Cannot read "' + line + '".'); return; }
      let g = m[1].toLowerCase(); g = ALIAS[g] || g; const G = GATES[g];
      if (!G) { errs.push('Unknown gate "' + m[1] + '" in "' + line + '".'); return; }
      let p = [];
      try { p = m[2] != null && m[2].trim() ? m[2].split(',').map(angle) : []; } catch (e) { errs.push(e.message + '.'); return; }
      const rest = m[3].replace(/->.*$/, '').trim();
      if (g === 'measure' && (/^all$/i.test(rest) || m[1].toLowerCase() === 'measure_all' || rest === '')) { all = true; ops.push({ g: 'measure', q: ['all'], p: [] }); return; }
      const q = rest ? rest.replace(/\w+\[(\d+)\]/g, '$1').split(/[\s,]+/).filter(Boolean).map(x => /^\d+$/.test(x) ? +x : NaN) : [];
      if (q.some(isNaN)) { errs.push('Qubits must be numbers in "' + line + '".'); return; }
      if (g === 'barrier') { ops.push({ g, q, p: [] }); q.forEach(x => { maxQ = Math.max(maxQ, x); }); return; }
      if (q.length !== G[0]) { errs.push(g + ' needs ' + G[0] + ' qubit' + (G[0] > 1 ? 's' : '') + ' in "' + line + '".'); return; }
      if (new Set(q).size !== q.length) { errs.push('The same qubit is used twice in "' + line + '".'); return; }
      if (p.length !== G[1]) { errs.push(g + ' needs ' + G[1] + ' angle' + (G[1] !== 1 ? 's' : '') + ' in "' + line + '", for example ' + g + (G[1] ? '(pi/2)' : '') + ' 0.'); return; }
      q.forEach(x => { maxQ = Math.max(maxQ, x); }); ops.push({ g, q, p });
    });
    n = Math.max(n || maxQ + 1, minQubits || 1, 1);
    if (maxQ >= n) errs.push('Qubit ' + maxQ + ' is used but the circuit only has ' + n + ' qubits.');
    const out = [];
    for (const o of ops) {
      if (o.g === 'measure' && o.q[0] === 'all') { for (let k = 0; k < n; k++) out.push({ g: 'measure', q: [k], p: [] }); continue; }
      if (o.g === 'barrier' && !o.q.length) { out.push({ g: 'barrier', q: [...Array(n).keys()], p: [] }); continue; }
      out.push(o);
    }
    return { n, ops: out, errors: errs, measuredAll: all };
  }
  function fmtAngle(v) {
    for (const d of [1, 2, 3, 4, 6, 8, 16]) { const k = v * d / PI; if (Math.abs(k - Math.round(k)) < 1e-9 && Math.round(k) !== 0) { const r = Math.round(k), nu = r === 1 ? 'pi' : r === -1 ? '-pi' : r + '*pi'; return d === 1 ? nu : nu + '/' + d; } }
    return String(+v.toFixed(6));
  }
  function format(n, ops) {
    const L = ['qubits ' + n];
    for (const o of ops) L.push(o.g + (o.p && o.p.length ? '(' + o.p.map(fmtAngle).join(', ') + ')' : '') + (o.q.length ? ' ' + o.q.join(' ') : ''));
    return L.join('\n');
  }

  root.QSim = { GATES, mat, state, probs, sample, bloch, fidelity, key, parse, format, angle, fmtAngle, rng, needsShots, fresh, gate, measureQ };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.QSim;
})(typeof window !== 'undefined' ? window : globalThis);
