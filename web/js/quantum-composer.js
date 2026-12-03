// Quantum > Composer: put gates on qubit wires (click or drag), watch the probabilities, Bloch spheres and amplitudes
// change live (QSim in the browser), step through the circuit column by column, then run it on Qiskit Aer for real
// shots with optional chip-like noise. Results show the histogram, Qiskit's own circuit drawing, the Python code,
// OpenQASM, and what a real chip would have to run. Also Quantum > Gate guide (A.qComposer.guide).
(() => {
  const Q = window.QSim;
  const GROUP_COL = { sup: '#e05d8a', pauli: '#4f8cff', phase: '#9b6bff', rot: '#e8962c', multi: '#22a88f', meas: '#6f7b90', other: '#6f7b90' };
  const PALETTE = [['h', 'x', 'y', 'z', 'sx'], ['s', 'sdg', 't', 'tdg', 'p'], ['rx', 'ry', 'rz', 'u'], ['cx', 'cz', 'cy', 'ch', 'swap'], ['cp', 'crx', 'cry', 'crz', 'rzz', 'rxx'], ['ccx', 'cswap'], ['measure', 'reset', 'barrier']];
  const NOISE = { none: null, light: { p1: 0.001, p2: 0.01, ro: 0.02 }, heavy: { p1: 0.005, p2: 0.04, ro: 0.06 } };
  const EXAMPLES = [
    ['Coin flip (superposition)', 'qubits 1\nh 0\nmeasure 0', 'One Hadamard gives a perfectly fair 50/50 coin.'],
    ['Interference (H Z H)', 'qubits 1\nh 0\nz 0\nh 0', 'The two paths cancel: the result is always 1. Remove the Z and it is always 0.'],
    ['Bell pair (entanglement)', 'qubits 2\nh 0\ncx 0 1', 'Two qubits that always agree: 00 or 11, never 01 or 10.'],
    ['GHZ state (3 qubits)', 'qubits 3\nh 0\ncx 0 1\ncx 1 2', 'Three qubits that all agree: 000 or 111.'],
    ['Quantum random byte', 'qubits 8\nh 0\nh 1\nh 2\nh 3\nh 4\nh 5\nh 6\nh 7', 'Eight fair coins at once: 256 equally likely results.'],
    ['Deutsch-Jozsa (balanced)', 'qubits 4\nx 3\nh 0\nh 1\nh 2\nh 3\ncx 0 3\ncx 1 3\ncx 2 3\nh 0\nh 1\nh 2\nmeasure 0\nmeasure 1\nmeasure 2', 'One query tells a balanced function from a constant one: inputs read 111 (never 000).'],
    ['Bernstein-Vazirani (secret 101)', 'qubits 4\nx 3\nh 0\nh 1\nh 2\nh 3\ncx 0 3\ncx 2 3\nh 0\nh 1\nh 2\nmeasure 0\nmeasure 1\nmeasure 2', 'One query reveals the whole secret string 101 (shown as 0101; qubit 3 is the helper).'],
    ['Grover search (2 qubits, finds 11)', 'qubits 2\nh 0\nh 1\ncz 0 1\nh 0\nh 1\nx 0\nx 1\ncz 0 1\nx 0\nx 1\nh 0\nh 1', 'One Grover step finds the marked item 11 out of 4 with certainty.'],
    ['Teleportation (deferred measurement)', 'qubits 3\nry(1.2) 0\nbarrier\nh 1\ncx 1 2\nbarrier\ncx 0 1\nh 0\nbarrier\ncx 1 2\ncz 0 2', 'Qubit 0\'s state moves to qubit 2. Compare the Bloch sphere of qubit 2 with qubit 0 at step 1.'],
    ['Superdense coding (sends 11)', 'qubits 2\nh 0\ncx 0 1\nbarrier\nz 0\nx 0\nbarrier\ncx 0 1\nh 0', 'Two classical bits travel inside one qubit of a shared Bell pair.'],
    ['Quantum Fourier transform of 5', 'qubits 3\nx 0\nx 2\nbarrier\nh 2\ncp(pi/2) 1 2\ncp(pi/4) 0 2\nh 1\ncp(pi/2) 0 1\nh 0\nswap 0 2', 'All 8 results are equally likely; the answer is hidden in the phases (see the amplitudes).'],
    ['Half adder (1 + 1)', 'qubits 4\nx 0\nx 1\nbarrier\nccx 0 1 3\ncx 0 2\ncx 1 2', 'Qubit 2 is the sum bit (0), qubit 3 the carry (1): 1 + 1 = binary 10.'],
  ];
  const css = `
.qc-wrap{display:flex;gap:12px;flex:1;min-height:0;padding:8px 14px 14px;overflow:auto;flex-wrap:wrap;align-content:flex-start}
.qc-main{flex:3 1 560px;min-width:0;display:flex;flex-direction:column;gap:10px}
.qc-side{flex:2 1 340px;min-width:300px;display:flex;flex-direction:column;gap:10px}
.qc-card{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:10px 12px}
.qc-pal{display:flex;flex-wrap:wrap;gap:5px;align-items:center}
.qc-g{min-width:38px;height:32px;border-radius:7px;border:2px solid transparent;color:#fff;font-weight:700;font-size:12px;cursor:grab;padding:0 6px}
.qc-g.on{border-color:var(--text,#fff);box-shadow:0 0 0 2px var(--acc)}
.qc-grid{overflow:auto;border-radius:10px;background:color-mix(in srgb,var(--panel2) 70%,transparent);border:1px solid var(--line)}
.qc-grid svg{display:block}
.qc-cell{fill:transparent;cursor:pointer}.qc-cell:hover{fill:color-mix(in srgb,var(--acc) 18%,transparent)}
.qc-cell.pend{fill:color-mix(in srgb,var(--acc) 35%,transparent)}
.qc-cell.drop{fill:color-mix(in srgb,var(--acc) 30%,transparent)}
.qc-bars{display:flex;flex-direction:column;gap:3px;max-height:290px;overflow:auto}
.qc-bar{display:grid;grid-template-columns:auto 1fr 54px;gap:8px;align-items:center;font-size:12px;font-variant-numeric:tabular-nums}
.qc-bar code{font-size:12px}
.qc-track{height:14px;border-radius:4px;background:var(--panel2);position:relative;overflow:hidden}
.qc-fill{position:absolute;inset:0 auto 0 0;background:linear-gradient(90deg,var(--acc),#5a8bff);border-radius:4px}
.qc-ideal{position:absolute;top:-2px;bottom:-2px;width:2px;background:var(--warn)}
.qc-blochs{display:flex;flex-wrap:wrap;gap:6px}
.qc-blochs figure{margin:0;text-align:center;font-size:11px}
.qc-pre{max-height:320px;overflow:auto;font:12px/1.35 Consolas,ui-monospace,monospace;background:var(--panel2);padding:8px 10px;border-radius:8px;white-space:pre;margin:6px 0 0}
.qc-tabs{display:flex;gap:4px;flex-wrap:wrap}
.qc-amp{width:100%;border-collapse:collapse;font-size:12px;font-variant-numeric:tabular-nums}.qc-amp td,.qc-amp th{padding:2px 6px;text-align:right}.qc-amp th{color:var(--mute);font-weight:600}
.qc-sw{display:inline-block;width:12px;height:12px;border-radius:50%;vertical-align:middle}
.qc-insp{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:13px}
.qc-err{color:var(--bad);font-size:12px;margin-top:4px}
.qc-ta{width:100%;min-height:150px;font:13px/1.4 Consolas,ui-monospace,monospace;box-sizing:border-box}
.qg-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:10px}`;
  if (!document.getElementById('qccss')) { const s = document.createElement('style'); s.id = 'qccss'; s.textContent = css; document.head.appendChild(s); }

  const pct = v => (v * 100 >= 99.95 || v * 100 < .05) ? Math.round(v * 100) + '%' : (v * 100).toFixed(1) + '%';
  const basis = (i, n) => '|' + Q.key(i, n) + '⟩';
  const label = o => { const G = Q.GATES[o.g]; return G ? G[2] : o.g; };
  const span = o => o.g === 'barrier' ? [0, Infinity] : [Math.min(...o.q), Math.max(...o.q)];

  /* ---------- circuit model: columns of non-overlapping operations ---------- */
  function layout(n, ops) {
    const last = Array(n).fill(-1), cols = [];
    for (const o of ops) {
      const [a, b0] = span(o), b = Math.min(b0, n - 1); let c = -1;
      for (let q = a; q <= b; q++) c = Math.max(c, last[q]); c++;
      (cols[c] = cols[c] || []).push(o); for (let q = a; q <= b; q++) last[q] = c;
    }
    for (let i = 0; i < cols.length; i++) cols[i] = cols[i] || [];
    return cols;
  }
  const flat = cols => cols.flat();
  const at = (cols, c, q) => (cols[c] || []).find(o => { const [a, b] = span(o); return q >= a && q <= b; });

  /* ---------- Bloch sphere on a canvas ---------- */
  function drawBloch(cv, v, title) {
    const dpr = window.devicePixelRatio || 1, S = 104; cv.width = S * dpr; cv.height = S * dpr; cv.style.width = S + 'px'; cv.style.height = S + 'px';
    const g = cv.getContext('2d'); g.scale(dpr, dpr); const cx = S / 2, cy = S / 2 + 2, R = 38, az = -0.6, el = 0.35;
    const P = (x, y, z) => { const X = x * Math.cos(az) - y * Math.sin(az), Y = x * Math.sin(az) + y * Math.cos(az); return [cx + R * Y, cy - R * (z * Math.cos(el) - X * Math.sin(el))]; };
    const css = getComputedStyle(document.documentElement), line = css.getPropertyValue('--line').trim() || '#445', mute = css.getPropertyValue('--mute').trim() || '#99a', acc = css.getPropertyValue('--acc').trim() || '#8b7cff';
    g.strokeStyle = line; g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, R, 0, 2 * Math.PI); g.stroke();
    g.beginPath(); for (let k = 0; k <= 48; k++) { const t = k / 48 * 2 * Math.PI, [x, y] = P(Math.cos(t), Math.sin(t), 0); k ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    g.setLineDash([2, 3]); [[0, 0, 1], [1, 0, 0], [0, 1, 0]].forEach(a => { const [x1, y1] = P(-a[0], -a[1], -a[2]), [x2, y2] = P(a[0], a[1], a[2]); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }); g.setLineDash([]);
    g.fillStyle = mute; g.font = '10px system-ui'; g.textAlign = 'center';
    let [x, y] = P(0, 0, 1.22); g.fillText('|0⟩', x, y + 3); [x, y] = P(0, 0, -1.25); g.fillText('|1⟩', x, y + 4); [x, y] = P(1.3, 0, 0); g.fillText('+', x, y + 3); [x, y] = P(0, 1.3, 0); g.fillText('+i', x, y + 3);
    const len = Math.hypot(v[0], v[1], v[2]), [ex, ey] = P(v[0], v[1], v[2]);
    g.strokeStyle = acc; g.lineWidth = 2.5; g.beginPath(); g.moveTo(cx, cy); g.lineTo(ex, ey); g.stroke();
    g.fillStyle = acc; g.beginPath(); g.arc(ex, ey, 3.5, 0, 2 * Math.PI); g.fill();
    cv.title = (title || '') + '\nx = ' + v[0].toFixed(3) + ', y = ' + v[1].toFixed(3) + ', z = ' + v[2].toFixed(3) + (len < .99 ? '\nThe arrow is shorter than the sphere: this qubit is entangled with others (or mixed).' : '');
  }

  /* ---------- the Composer ---------- */
  function render(host, opts) {
    opts = opts || {};
    const saved = () => { try { return JSON.parse(ls.get('q_saved', '{}')) || {}; } catch (e) { return {}; } };
    let start = opts.text != null ? opts.text : ls.get('q_cur', EXAMPLES[2][1]);
    let P0 = Q.parse(start); if (P0.errors.length || P0.n > 8) P0 = Q.parse(EXAMPLES[2][1]);
    if (opts.text != null && !P0.errors.length) ls.set('q_cur', Q.format(P0.n, P0.ops));   // an opened circuit is the current one from now on
    let n = Math.min(Math.max(P0.n, 1), 8), cols = layout(n, P0.ops), tool = 'h', angleText = 'pi/2', pending = null, sel = null, step = null, undo = [], redo = [], resView = 'hist', lastRun = null, running = false, showText = false;

    host.innerHTML = '<div class="qc-wrap" tabindex="-1">' +
      '<div class="qc-main">' +
      '<div class="qc-card"><div class="row" style="gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px">' +
      '<b>Qubits</b><button class="ib" data-a="qminus" title="Remove the last qubit">−</button><b id="qcn"></b><button class="ib" data-a="qplus" title="Add a qubit (up to 8 here; the text editor and chat accept up to 16)">+</button>' +
      '<span class="sp" style="flex:1"></span>' +
      '<select id="qcex" title="Load an example circuit"><option value="">📚 Examples…</option>' + EXAMPLES.map((e, i) => '<option value="' + i + '">' + esc(e[0]) + '</option>').join('') + '</select>' +
      '<select id="qcsv" title="Your saved circuits"></select>' +
      '<button class="ib" data-a="save" title="Save this circuit by name">💾 Save</button>' +
      '<button class="ib" data-a="undo" title="Undo (Ctrl+Z)">↶</button><button class="ib" data-a="redo" title="Redo (Ctrl+Y)">↷</button>' +
      '<button class="ib" data-a="text" title="Edit the circuit as text (paste OpenQASM too)">✎ Text</button>' +
      '<button class="ib" data-a="clear" title="Remove every gate">🗑 Clear</button></div>' +
      '<div class="qc-pal" id="qcpal"></div>' +
      '<div class="row small" style="gap:8px;align-items:center;margin-top:6px;flex-wrap:wrap"><span id="qchint" class="mute"></span><span class="sp" style="flex:1"></span><label id="qcangl" style="display:none;gap:6px;align-items:center">Angle <input id="qcang" style="width:110px" value="pi/2" title="Angles in radians: pi/2, pi/4, 2pi/3, 0.7… For U give three: θ, φ, λ"></label></div></div>' +
      '<div class="qc-grid" id="qcgrid"></div>' +
      '<div class="qc-card" id="qcinsp" style="display:none"></div>' +
      '<div class="qc-card" id="qctext" style="display:none"><div class="small mute" style="margin-bottom:6px">One instruction per line (or separate with ;). Examples: <code>h 0</code>, <code>cx 0 1</code>, <code>rx(pi/2) 2</code>, <code>ccx 0 1 2</code>, <code>measure all</code>, <code>qubits 5</code>. OpenQASM 2 lines such as <code>cx q[0],q[1];</code> also work.</div><textarea class="qc-ta" id="qcta" spellcheck="false"></textarea><div class="qc-err" id="qcterr"></div><div class="row" style="gap:8px;margin-top:6px"><button class="pri" data-a="tapply">Apply</button><button class="ib" data-a="text">Close</button></div></div>' +
      '<div class="qc-card"><div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><b>▶ Run</b>' +
      '<select id="qcshots" title="How many times to run the circuit">' + [100, 1024, 4096, 8192, 20000].map(s => '<option' + (s === 1024 ? ' selected' : '') + '>' + s + '</option>').join('') + '</select><span class="small mute">shots</span>' +
      '<select id="qcnoise" title="Make the simulator behave like a real, imperfect chip"><option value="none">Ideal (no noise)</option><option value="light">Light noise (a good modern chip)</option><option value="heavy">Heavy noise (an older chip)</option></select>' +
      '<button class="pri" data-a="run" id="qcrun">Run on Qiskit Aer</button><span class="small mute" id="qcrunst"></span></div><div id="qcres"></div></div>' +
      '</div>' +
      '<div class="qc-side">' +
      '<div class="qc-card"><div class="row" style="gap:8px;align-items:center"><b>Live state</b><span class="small mute" id="qcstepl"></span></div><input type="range" id="qcstep" min="0" max="0" value="0" style="width:100%" title="Step through the circuit one column at a time"><div class="small mute" id="qcexpl" style="margin:2px 0 6px"></div><div class="qc-bars" id="qcprob"></div></div>' +
      '<div class="qc-card"><b>Bloch spheres</b> <span class="small mute">one per qubit; a short arrow means entangled</span><div class="qc-blochs" id="qcbloch" style="margin-top:6px"></div></div>' +
      '<div class="qc-card" id="qcampc"><b>Amplitudes</b> <span class="small mute">colour = phase</span><div id="qcamp"></div></div>' +
      '</div></div>';
    const $h = s => host.querySelector(s), wrap = $h('.qc-wrap');

    function snapshot() { undo.push(JSON.stringify({ n, ops: flat(cols) })); if (undo.length > 100) undo.shift(); redo = []; }
    function restore(js) { const o = JSON.parse(js); n = o.n; cols = layout(n, o.ops); sel = null; pending = null; step = null; changed(); }
    function changed() { ls.set('q_cur', Q.format(n, flat(cols))); lastRun = null; draw(); }
    const needQ = g => Q.GATES[g][0], needP = g => Q.GATES[g][1];

    function palette() {
      $h('#qcpal').innerHTML = PALETTE.map(row => row.map(g => { const G = Q.GATES[g]; return '<button class="qc-g' + (tool === g ? ' on' : '') + '" draggable="true" data-g="' + g + '" style="background:' + GROUP_COL[G[3]] + '" title="' + esc(G[4]) + '">' + esc(G[2]) + '</button>'; }).join('')).join('<span style="width:8px"></span>') +
        '<span style="width:8px"></span><button class="qc-g' + (tool === 'erase' ? ' on' : '') + '" data-g="erase" style="background:#a33" title="Eraser: click a gate to delete it">✖</button>';
      const G = Q.GATES[tool];
      $h('#qcangl').style.display = G && G[1] ? 'flex' : 'none';
      $h('#qchint').innerHTML = tool === 'erase' ? 'Click a gate to delete it.' : pending ? 'Now click qubit ' + (pending.q.length + 1) + ' of ' + needQ(tool) + ' in the same column' + (needQ(tool) === 2 && /^c/.test(tool) ? ' (the target)' : '') + '. Esc cancels.' : '<b>' + esc(G[2]) + '</b>: ' + esc(G[4]) + (G[0] > 1 ? ' Click the control qubit first, then the target.' : ' Click a spot on a wire.');
    }

    /* ---------- the grid as SVG ---------- */
    const CW = 50, RH = 48, LW = 58, TOP = 22;
    function grid() {
      const used = cols.length, ncol = Math.max(used + 4, 12), W = LW + ncol * CW + 10, H = TOP + n * RH + 6;
      const css = getComputedStyle(document.documentElement), line = css.getPropertyValue('--mute').trim() || '#99a';
      let s = '<svg width="' + W + '" height="' + H + '" xmlns="http://www.w3.org/2000/svg" style="font-family:system-ui">';
      const cy = q => TOP + q * RH + RH / 2, cx = c => LW + c * CW + CW / 2;
      const showStep = step == null ? used : step;
      if (showStep < used) s += '<rect x="' + (LW + showStep * CW) + '" y="' + (TOP - 4) + '" width="' + ((used - showStep) * CW) + '" height="' + (n * RH + 4) + '" fill="' + line + '" opacity=".08"/>';
      if (used) s += '<line x1="' + (LW + showStep * CW) + '" x2="' + (LW + showStep * CW) + '" y1="' + (TOP - 6) + '" y2="' + (TOP + n * RH) + '" stroke="var(--acc)" stroke-width="2" stroke-dasharray="4 3"/>';
      for (let c = 0; c < ncol; c++) s += '<text x="' + cx(c) + '" y="14" text-anchor="middle" font-size="9" fill="' + line + '">' + (c + 1) + '</text>';
      for (let q = 0; q < n; q++) s += '<text x="8" y="' + (cy(q) + 4) + '" font-size="13" fill="' + line + '">q' + q + ' <tspan font-size="10">|0⟩</tspan></text><line x1="' + (LW - 4) + '" x2="' + (W - 6) + '" y1="' + cy(q) + '" y2="' + cy(q) + '" stroke="' + line + '" stroke-width="1.2"/>';
      cols.forEach((col, c) => col.forEach(o => {
        const isSel = sel === o, col0 = GROUP_COL[(Q.GATES[o.g] || [0, 0, 0, 'other'])[3]], x = cx(c), stroke = isSel ? ' stroke="var(--acc)" stroke-width="3"' : '';
        const box = (q, txt, sub) => '<rect x="' + (x - 19) + '" y="' + (cy(q) - 17) + '" width="38" height="34" rx="6" fill="' + col0 + '"' + stroke + '/><text x="' + x + '" y="' + (cy(q) + (sub ? 1 : 5)) + '" text-anchor="middle" font-size="' + (txt.length > 3 ? 10 : 13) + '" font-weight="700" fill="#fff">' + esc(txt) + '</text>' + (sub ? '<text x="' + x + '" y="' + (cy(q) + 12) + '" text-anchor="middle" font-size="8.5" fill="#fff">' + esc(sub) + '</text>' : '');
        const dot = q => '<circle cx="' + x + '" cy="' + cy(q) + '" r="6" fill="' + col0 + '"' + stroke + '/>';
        const vline = (a, b) => '<line x1="' + x + '" x2="' + x + '" y1="' + cy(a) + '" y2="' + cy(b) + '" stroke="' + col0 + '" stroke-width="2.5"/>';
        const plus = q => '<circle cx="' + x + '" cy="' + cy(q) + '" r="12" fill="' + col0 + '"' + stroke + '/><line x1="' + (x - 7) + '" x2="' + (x + 7) + '" y1="' + cy(q) + '" y2="' + cy(q) + '" stroke="#fff" stroke-width="2"/><line x1="' + x + '" x2="' + x + '" y1="' + (cy(q) - 7) + '" y2="' + (cy(q) + 7) + '" stroke="#fff" stroke-width="2"/>';
        const cross = q => '<g stroke="' + col0 + '" stroke-width="3"><line x1="' + (x - 7) + '" x2="' + (x + 7) + '" y1="' + (cy(q) - 7) + '" y2="' + (cy(q) + 7) + '"/><line x1="' + (x - 7) + '" x2="' + (x + 7) + '" y1="' + (cy(q) + 7) + '" y2="' + (cy(q) - 7) + '"/></g>';
        const ang = o.p && o.p.length ? o.p.map(Q.fmtAngle).join(',').replace(/pi/g, 'π').replace(/\*/g, '') : '';
        const q = o.q, g = o.g;
        if (g === 'barrier') { s += '<line x1="' + x + '" x2="' + x + '" y1="' + (TOP - 2) + '" y2="' + (TOP + n * RH) + '" stroke="' + line + '" stroke-width="' + (isSel ? 4 : 2) + '" stroke-dasharray="5 4"/>'; return; }
        if (g === 'measure') { s += '<rect x="' + (x - 19) + '" y="' + (cy(q[0]) - 17) + '" width="38" height="34" rx="6" fill="' + col0 + '"' + stroke + '/><path d="M' + (x - 11) + ' ' + (cy(q[0]) + 7) + ' A 11 11 0 0 1 ' + (x + 11) + ' ' + (cy(q[0]) + 7) + '" fill="none" stroke="#fff" stroke-width="2"/><line x1="' + x + '" y1="' + (cy(q[0]) + 7) + '" x2="' + (x + 8) + '" y2="' + (cy(q[0]) - 8) + '" stroke="#fff" stroke-width="2"/>'; return; }
        if (q.length === 1) { s += box(q[0], label(o), ang); return; }
        const lo = Math.min(...q), hi = Math.max(...q); s += vline(lo, hi);
        if (g === 'cx') s += dot(q[0]) + plus(q[1]);
        else if (g === 'ccx') s += dot(q[0]) + dot(q[1]) + plus(q[2]);
        else if (g === 'cz' || g === 'cp') { s += dot(q[0]) + dot(q[1]); if (ang) s += '<text x="' + (x + 9) + '" y="' + (cy(q[1]) - 9) + '" font-size="9" fill="' + col0 + '" font-weight="700">' + esc(ang) + '</text>'; }
        else if (g === 'swap') s += cross(q[0]) + cross(q[1]);
        else if (g === 'cswap') s += dot(q[0]) + cross(q[1]) + cross(q[2]);
        else if (g === 'rzz' || g === 'rxx') s += box(q[0], label(o), ang) + box(q[1], label(o), ang);
        else s += dot(q[0]) + box(q[1], Q.GATES[g.slice(1)][2], ang);
      }));
      for (let c = 0; c < ncol; c++) for (let q = 0; q < n; q++) {
        const pend = pending && pending.c === c && pending.q.includes(q);
        s += '<rect class="qc-cell' + (pend ? ' pend' : '') + '" data-c="' + c + '" data-q="' + q + '" x="' + (LW + c * CW + 2) + '" y="' + (TOP + q * RH + 2) + '" width="' + (CW - 4) + '" height="' + (RH - 4) + '" rx="6" role="button" aria-label="column ' + (c + 1) + ', qubit ' + q + (at(cols, c, q) ? ', ' + label(at(cols, c, q)) + ' gate' : ', empty') + '"><title>column ' + (c + 1) + ', qubit ' + q + '</title></rect>';
      }
      $h('#qcgrid').innerHTML = s + '</svg>';
    }

    function inspector() {
      const box = $h('#qcinsp'); if (!sel) { box.style.display = 'none'; return; }
      const G = Q.GATES[sel.g]; box.style.display = '';
      box.innerHTML = '<div class="qc-insp"><b>' + esc(G[2]) + '</b><span class="mute">on qubit' + (sel.q.length > 1 ? 's ' : ' ') + sel.q.join(', ') + '</span>' + (G[1] ? '<label>Angle' + (G[1] > 1 ? 's θ, φ, λ' : '') + ' <input id="qciang" style="width:150px" value="' + esc(sel.p.map(Q.fmtAngle).join(', ')) + '"></label><button class="ib" data-a="setang">Set</button>' : '') + '<span class="sp" style="flex:1"></span><button class="ib" data-a="del">🗑 Delete</button><button class="ib" data-a="desel">Done</button></div><div class="small mute" style="margin-top:4px">' + esc(G[4]) + '</div><div class="qc-err" id="qcierr"></div>';
    }

    /* ---------- live state ---------- */
    function live() {
      const used = cols.length, k = step == null ? used : Math.min(step, used), ops = flat(cols.slice(0, k));
      const sl = $h('#qcstep'); sl.max = used; sl.value = k;
      $h('#qcstepl').textContent = used ? (k === used ? 'after the whole circuit' : 'after column ' + k + ' of ' + used) : '';
      const st = Q.state(n, ops), P = Q.probs(st), hasM = flat(cols).some(o => o.g === 'measure' || o.g === 'reset');
      const lastCol = k ? cols[k - 1] : [];
      $h('#qcexpl').textContent = (k && k < used + 1 && lastCol.length ? 'Column ' + k + ': ' + lastCol.map(o => label(o) + ' on q' + o.q.join(',q')).join(', ') + '. ' : '') + (hasM ? 'Measurements and resets are skipped in this preview; Run shows their effect.' : '');
      const idx = [...P.keys()].filter(i => n <= 5 || P[i] > 1e-9).sort((a, b) => n <= 5 ? a - b : P[b] - P[a]).slice(0, 64);
      $h('#qcprob').innerHTML = idx.map(i => '<div class="qc-bar"><code>' + basis(i, n) + '</code><div class="qc-track"><div class="qc-fill" style="width:' + (P[i] * 100).toFixed(2) + '%"></div></div><span>' + pct(P[i]) + '</span></div>').join('') + (n > 5 && idx.length === 64 ? '<div class="small mute">Showing the 64 most likely of ' + (1 << n) + '.</div>' : '');
      const bl = $h('#qcbloch'); bl.innerHTML = '';
      for (let q = 0; q < n; q++) { const f = document.createElement('figure'), cv = document.createElement('canvas'); f.appendChild(cv); const v = Q.bloch(st, q), r = Math.hypot(...v); f.insertAdjacentHTML('beforeend', '<figcaption>q' + q + (r < .99 ? ' <span title="entangled or mixed">🔗</span>' : '') + '</figcaption>'); bl.appendChild(f); drawBloch(cv, v, 'Qubit ' + q); }
      const ac = $h('#qcampc'); ac.style.display = n <= 4 ? '' : 'none';
      if (n <= 4) $h('#qcamp').innerHTML = '<table class="qc-amp"><tr><th style="text-align:left">State</th><th>Amplitude</th><th>Probability</th><th>Phase</th></tr>' + [...P.keys()].map(i => { const re = st.re[i], im = st.im[i], ph = Math.atan2(im, re) * 180 / Math.PI, show = P[i] > 1e-9; return '<tr' + (show ? '' : ' class="mute"') + '><td style="text-align:left"><code>' + basis(i, n) + '</code></td><td>' + (Math.abs(re) < 5e-5 ? '0' : re.toFixed(3)) + (Math.abs(im) < 5e-5 ? '' : (im < 0 ? ' − ' : ' + ') + Math.abs(im).toFixed(3) + 'i') + '</td><td>' + pct(P[i]) + '</td><td>' + (show ? '<span class="qc-sw" style="background:hsl(' + ((ph + 360) % 360) + ',75%,55%)"></span> ' + Math.round(ph) + '°' : '') + '</td></tr>'; }).join('') + '</table>';
    }

    /* ---------- run on Qiskit ---------- */
    function results() {
      const box = $h('#qcres'); if (!lastRun) { box.innerHTML = '<div class="small mute" style="margin-top:6px">' + (A.quantum.qiskit === false ? 'Qiskit is not installed, so runs use the browser simulator.' : 'Runs on Qiskit Aer on this PC. The first run starts Qiskit and takes a few seconds.') + '</div>'; return; }
      const r = lastRun;
      if (!r.ok) { box.innerHTML = '<div class="qc-err">' + esc(r.error) + '</div>'; return; }
      const views = [['hist', '📊 Results']].concat(r.drawing ? [['draw', '✏️ Qiskit drawing'], ['py', '🐍 Python'], ['qasm', '📄 OpenQASM'], ['hw', '🔧 Real chip']] : []);
      let h = '<div class="qc-tabs" style="margin-top:8px">' + views.map(v => '<button class="ib' + (resView === v[0] ? ' on' : '') + '" data-rv="' + v[0] + '">' + v[1] + '</button>').join('') + '</div>';
      if (resView === 'hist' || !r.drawing) {
        const tot = Object.values(r.counts).reduce((a, b) => a + b, 0), keys = Object.keys(Object.assign({}, r.counts, r.probs || {})).sort();
        const show = keys.length > 64 ? keys.sort((a, b) => (r.counts[b] || 0) - (r.counts[a] || 0)).slice(0, 64) : keys;
        h += '<div class="small mute" style="margin:6px 0">' + esc(r.engine || 'Qiskit Aer') + ' · ' + tot + ' shots' + (r.noise ? ' · with noise' : '') + (r.ms ? ' · ' + r.ms + ' ms' : '') + '. Bars are measured results; the yellow tick is the exact ideal probability. Qubit 0 is the rightmost bit.</div><div class="qc-bars">' +
          show.map(k => { const v = (r.counts[k] || 0) / tot, id = r.probs ? (r.probs[k] || 0) : null; return '<div class="qc-bar"><code>' + esc(k) + '</code><div class="qc-track"><div class="qc-fill" style="width:' + (v * 100).toFixed(2) + '%"></div>' + (id != null ? '<div class="qc-ideal" style="left:calc(' + (id * 100).toFixed(2) + '% - 1px)" title="ideal ' + pct(id) + '"></div>' : '') + '</div><span title="' + (r.counts[k] || 0) + ' shots">' + pct(v) + '</span></div>'; }).join('') + '</div>' + (keys.length > 64 ? '<div class="small mute">Showing the 64 most frequent of ' + keys.length + ' results.</div>' : '');
      } else if (resView === 'hw') {
        const w = r.hardware || {};
        h += w.error ? '<div class="qc-err">' + esc(w.error) + '</div>' : '<div class="small" style="margin-top:6px;line-height:1.6">Real chips only have a few native gates. Compiled for IBM-style hardware (<b>rz, sx, x, cx</b>, each qubit wired only to its neighbours), your circuit becomes <b>' + w.size + ' operations</b> with <b>depth ' + w.depth + '</b> (your version: depth ' + w.logical_depth + '). Every extra gate adds noise, which is why compilers work hard to keep this small.</div><pre class="qc-pre">' + esc(Object.entries(w.ops || {}).map(([k, v]) => k.padEnd(10) + v).join('\n')) + '</pre>';
      } else {
        const txt = resView === 'draw' ? r.drawing : resView === 'py' ? r.python : r.qasm;
        h += '<div class="row" style="gap:6px;margin-top:6px"><button class="ib" data-a="copy">📋 Copy</button>' + (resView === 'py' ? '<span class="small mute">Runs as is in any Python with qiskit and qiskit-aer installed.</span>' : '') + '</div><pre class="qc-pre" id="qcpre">' + esc(txt) + '</pre>';
      }
      box.innerHTML = h;
    }
    async function run() {
      if (running) return; const ops = flat(cols);
      if (!ops.some(o => o.g !== 'barrier')) { A.toast('Add a gate first.'); return; }
      running = true; const st = $h('#qcrunst'), btn = $h('#qcrun'); btn.disabled = true; st.textContent = A.quantum.qiskit === false ? 'Simulating…' : 'Running on Qiskit…';
      const shots = +$h('#qcshots').value, noise = NOISE[$h('#qcnoise').value];
      try {
        let r = null; try { r = await A.api('/api/quantum/run', { n, ops, shots, noise }); } catch (e) { r = null; }
        if (r && r.ok) r.engine = 'Qiskit Aer';
        else if (!r || r.missing) { r = { ok: true, n, shots, counts: Q.sample(n, ops, shots), engine: 'Browser simulator (Qiskit is not available' + (noise ? ', so no noise' : '') + ')' }; if (!Q.needsShots(ops)) { const P = Q.probs(Q.state(n, ops)), m = ops.some(o => o.g === 'measure') ? ops.filter(o => o.g === 'measure').reduce((a, o) => a | (1 << o.q[0]), 0) : (1 << n) - 1, pr = {}; P.forEach((v, i) => { if (v > 1e-10) { const k = Q.key(i & m, n); pr[k] = (pr[k] || 0) + v; } }); r.probs = pr; } }
        else if (r.probs && ops.some(o => o.g === 'measure') && ops.filter(o => o.g === 'measure').length < n) {
          /* Qiskit's exact probabilities are for every qubit; fold away the ones that are never measured */
          const m = ops.filter(o => o.g === 'measure').reduce((a, o) => a | (1 << o.q[0]), 0), pr = {};
          Object.entries(r.probs).forEach(([k, v]) => { const kk = Q.key(parseInt(k, 2) & m, n); pr[kk] = (pr[kk] || 0) + v; }); r.probs = pr;
        }
        lastRun = r; if (r.ok && resView !== 'hist' && !r.drawing) resView = 'hist';
        if (r.ok) try { A.sfx && A.sfx.play && A.sfx.play('good'); } catch (e) { }
      } finally { running = false; btn.disabled = false; st.textContent = ''; results(); }
    }

    function savedList() { const s = saved(); $h('#qcsv').innerHTML = '<option value="">📁 My circuits…</option>' + A.az(Object.keys(s), x => x).map(k => '<option>' + esc(k) + '</option>').join('') + (Object.keys(s).length ? '<option value="__del">🗑 Delete a saved circuit…</option>' : ''); }
    function draw() { $h('#qcn').textContent = n; palette(); grid(); inspector(); live(); results(); if (showText) { $h('#qcta').value = Q.format(n, flat(cols)); } }

    /* ---------- placing gates ---------- */
    function parseAngles(txt, k) {
      const parts = String(txt).split(',').map(s => s.trim()).filter(Boolean);
      if (parts.length !== k) throw new Error(k === 1 ? 'Give one angle, for example pi/2.' : 'Give three angles separated by commas, for example pi/2, 0, pi.');
      return parts.map(Q.angle);
    }
    function place(c, q) {
      const ex = at(cols, c, q);
      if (tool === 'erase') { if (ex) { snapshot(); remove(ex); } return; }
      if (ex && !pending) { sel = ex; pending = null; draw(); return; }
      if (ex && pending) { A.toast('That spot is taken. Pick an empty spot in column ' + (pending.c + 1) + '.'); return; }
      const G = Q.GATES[tool]; let p = [];
      if (G[1]) { try { p = parseAngles($h('#qcang').value, G[1]); } catch (e) { A.toast(e.message); return; } }
      if (tool === 'barrier') { snapshot(); insertAt(c, { g: 'barrier', q: [...Array(n).keys()], p: [] }); return; }
      if (G[0] > n) { A.toast(G[2] + ' needs ' + G[0] + ' qubits. Add more qubits first.'); return; }
      if (G[0] === 1) { snapshot(); insertAt(c, { g: tool, q: [q], p }); return; }
      if (!pending || pending.c !== c) pending = { c, q: [] };
      if (pending.q.includes(q)) return;
      pending.q.push(q);
      if (pending.q.length < G[0]) { draw(); return; }
      const o = { g: tool, q: pending.q.slice(), p }; pending = null; snapshot(); insertAt(c, o);
    }
    /* put o into column c; if anything in that column overlaps its span, shift that column and everything after it right */
    function insertAt(c, o) {
      while (cols.length <= c) cols.push([]);
      const [a, b0] = span(o), b = Math.min(b0, n - 1), clash = cols[c].some(x => { const [x0, x1] = span(x); return !(Math.min(x1, n - 1) < a || x0 > b); });
      if (clash) cols.splice(c, 0, [o]); else cols[c].push(o);
      sel = null; tidy(); changed();
    }
    function remove(o) { cols = cols.map(col => col.filter(x => x !== o)); if (sel === o) sel = null; tidy(); changed(); }
    /* drop empty columns at the end only, so gaps the user made in the middle stay where they are */
    function tidy() { while (cols.length && !cols[cols.length - 1].length) cols.pop(); }
    function setQubits(k) {
      k = Math.max(1, Math.min(8, k)); if (k === n) return;
      if (k < n && flat(cols).some(o => o.g !== 'barrier' && o.q.some(x => x >= k))) { A.toast('Remove the gates on qubit ' + (n - 1) + ' first.'); return; }
      snapshot(); n = k; cols = cols.map(col => col.map(o => o.g === 'barrier' ? Object.assign(o, { q: [...Array(n).keys()] }) : o)); pending = null; changed();
    }
    function loadText(t, name) {
      const p = Q.parse(t); if (p.errors.length) { A.toast(p.errors[0]); return false; }
      if (p.n > 8) { A.toast('The Composer shows up to 8 qubits. Run bigger circuits from the chat.'); return false; }
      snapshot(); n = p.n; cols = layout(n, p.ops); sel = null; pending = null; step = null; changed(); if (name) A.toast('Loaded ' + name + '.'); return true;
    }

    /* ---------- events ---------- */
    host.addEventListener('click', async e => {
      const t = e.target, g = t.closest('[data-g]'), cell = t.closest('.qc-cell'), a = t.closest('[data-a]'), rv = t.closest('[data-rv]');
      if (g) { tool = g.dataset.g; pending = null; draw(); return; }
      if (cell) { place(+cell.dataset.c, +cell.dataset.q); return; }
      if (rv) { resView = rv.dataset.rv; results(); return; }
      if (!a) return;
      const act = a.dataset.a;
      if (act === 'qplus') setQubits(n + 1); else if (act === 'qminus') setQubits(n - 1);
      else if (act === 'undo') { if (undo.length) { redo.push(JSON.stringify({ n, ops: flat(cols) })); restore(undo.pop()); } }
      else if (act === 'redo') { if (redo.length) { undo.push(JSON.stringify({ n, ops: flat(cols) })); restore(redo.pop()); } }
      else if (act === 'clear') { if (flat(cols).length) { snapshot(); cols = []; sel = null; step = null; changed(); } }
      else if (act === 'run') run();
      else if (act === 'del' && sel) { snapshot(); remove(sel); }
      else if (act === 'desel') { sel = null; draw(); }
      else if (act === 'setang' && sel) { try { const p = parseAngles($h('#qciang').value, Q.GATES[sel.g][1]); snapshot(); sel.p = p; changed(); } catch (x) { $h('#qcierr').textContent = x.message; } }
      else if (act === 'text') { showText = !showText; $h('#qctext').style.display = showText ? '' : 'none'; if (showText) { $h('#qcta').value = Q.format(n, flat(cols)); $h('#qcterr').textContent = ''; $h('#qcta').focus(); } }
      else if (act === 'tapply') { const p = Q.parse($h('#qcta').value); if (p.errors.length) { $h('#qcterr').innerHTML = p.errors.map(esc).join('<br>'); return; } if (loadText($h('#qcta').value)) $h('#qcterr').textContent = ''; }
      else if (act === 'copy') { const pre = $h('#qcpre'); if (pre) A.copy(pre.textContent); }
      else if (act === 'save') {
        const name = await A.prompt('Name for this circuit');
        if (!name || !String(name).trim()) return; const s = saved(); s[String(name).trim().slice(0, 60)] = Q.format(n, flat(cols)); ls.set('q_saved', JSON.stringify(s)); savedList(); A.toast('Saved.');
      }
    });
    host.addEventListener('change', async e => {
      if (e.target.id === 'qcex' && e.target.value !== '') { const ex = EXAMPLES[+e.target.value]; if (loadText(ex[1])) A.toast(ex[0] + ': ' + ex[2], 7000); e.target.value = ''; }
      else if (e.target.id === 'qcsv' && e.target.value) {
        const s = saved(), v = e.target.value; e.target.value = '';
        if (v === '__del') { const k = await A.prompt('Name of the saved circuit to delete'); if (k && s[k]) { delete s[k]; ls.set('q_saved', JSON.stringify(s)); savedList(); A.toast('Deleted.'); } return; }
        if (s[v]) loadText(s[v], v);
      }
    });
    host.addEventListener('input', e => { if (e.target.id === 'qcstep') { step = +e.target.value >= cols.length ? null : +e.target.value; grid(); live(); } });
    host.addEventListener('keydown', e => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) { e.stopPropagation(); return; }
      if (e.key === 'Escape' && (pending || sel)) { pending = null; sel = null; draw(); e.stopPropagation(); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { snapshot(); remove(sel); e.preventDefault(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { host.querySelector('[data-a="undo"]').click(); e.preventDefault(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { host.querySelector('[data-a="redo"]').click(); e.preventDefault(); }
    });
    /* drag a gate from the palette onto the wires */
    host.addEventListener('dragstart', e => { const g = e.target.closest && e.target.closest('[data-g]'); if (g) { e.dataTransfer.setData('text/plain', 'qgate:' + g.dataset.g); e.dataTransfer.effectAllowed = 'copy'; } });
    host.addEventListener('dragover', e => { const c = e.target.closest && e.target.closest('.qc-cell'); if (c) { e.preventDefault(); host.querySelectorAll('.qc-cell.drop').forEach(x => x.classList.remove('drop')); c.classList.add('drop'); } });
    host.addEventListener('drop', e => { const c = e.target.closest && e.target.closest('.qc-cell'), d = e.dataTransfer.getData('text/plain'); if (!c || !/^qgate:/.test(d)) return; e.preventDefault(); const g = d.slice(6); if (tool !== g) { tool = g; pending = null; } place(+c.dataset.c, +c.dataset.q); });
    $h('#qcang').addEventListener('input', e => { angleText = e.target.value; });
    $h('#qcang').value = angleText;
    savedList(); draw();
    if (A.quantum.qiskit === null) A.api('/api/quantum/status').then(s => { A.quantum.qiskit = !!s.available; if (!lastRun) results(); }).catch(() => { });
    return () => { };
  }

  /* ---------- Gate guide ---------- */
  function guide(host) {
    const num = (r, i) => { const R = Math.abs(r) < 1e-9 ? 0 : r, I = Math.abs(i) < 1e-9 ? 0 : i; if (!I) return fmt(R); if (!R) return fmt(I) + 'i'; return fmt(R) + (I < 0 ? '−' : '+') + fmt(Math.abs(I)) + 'i'; };
    const fmt = v => { const k = [[Math.SQRT1_2, '1/√2'], [.5, '½']].find(x => Math.abs(Math.abs(v) - x[0]) < 1e-9); return (v < 0 ? '−' : '') + (k ? k[1] : String(+Math.abs(v).toFixed(3))); };
    const groups = [['Superposition', ['h']], ['Bit and phase flips', ['x', 'y', 'z', 'sx', 'id']], ['Phase gates', ['s', 'sdg', 't', 'tdg', 'p']], ['Rotations', ['rx', 'ry', 'rz', 'u']], ['Two-qubit gates', ['cx', 'cz', 'cy', 'ch', 'swap', 'cp', 'crx', 'cry', 'crz', 'rzz', 'rxx']], ['Three-qubit gates', ['ccx', 'cswap']], ['Measuring and housekeeping', ['measure', 'reset', 'barrier']]];
    const demo = { h: 'h 0', x: 'x 0', y: 'y 0', z: 'h 0\nz 0\nh 0', sx: 'sx 0', id: 'id 0', s: 'h 0\ns 0', sdg: 'h 0\nsdg 0', t: 'h 0\nt 0', tdg: 'h 0\ntdg 0', p: 'h 0\np(pi/3) 0', rx: 'rx(pi/3) 0', ry: 'ry(pi/3) 0', rz: 'h 0\nrz(pi/2) 0', u: 'u(pi/2, 0, pi) 0', cx: 'h 0\ncx 0 1', cz: 'h 0\nh 1\ncz 0 1', cy: 'h 0\ncy 0 1', ch: 'x 0\nch 0 1', swap: 'x 0\nswap 0 1', cp: 'h 0\nh 1\ncp(pi/2) 0 1', crx: 'x 0\ncrx(pi/2) 0 1', cry: 'x 0\ncry(pi/2) 0 1', crz: 'x 0\nh 1\ncrz(pi/2) 0 1', rzz: 'h 0\nh 1\nrzz(pi/2) 0 1', rxx: 'rxx(pi/2) 0 1', ccx: 'x 0\nx 1\nccx 0 1 2', cswap: 'x 0\nx 1\ncswap 0 1 2', measure: 'h 0\nmeasure 0', reset: 'x 0\nreset 0', barrier: 'h 0\nbarrier\nh 0' };
    host.innerHTML = '<div class="scroll pad" style="flex:1"><div style="max-width:1000px"><div class="mute small" style="margin-bottom:10px">Every gate the Composer offers, with what it does and its matrix for one-qubit gates. <b>Try it</b> opens a small circuit in the Composer.</div>' +
      groups.map(([title, gs]) => '<h3 style="margin:14px 0 8px">' + title + '</h3><div class="qg-list">' + gs.map(g => { const G = Q.GATES[g], m = G[0] === 1 && !G[1] ? Q.mat(g, []) : null; return '<div class="card" style="margin:0"><div class="row" style="gap:10px;align-items:center"><span class="qc-g" style="background:' + GROUP_COL[G[3]] + ';display:inline-flex;align-items:center;justify-content:center;cursor:default">' + esc(G[2]) + '</span><b>' + esc(g) + '</b><span class="sp" style="flex:1"></span><button class="ib" data-try="' + g + '">Try it</button></div><div class="small" style="margin:6px 0">' + esc(G[4]) + '</div>' + (m ? '<table class="qc-amp" style="width:auto"><tr><td>[</td><td>' + num(m[0], m[1]) + '</td><td>' + num(m[2], m[3]) + '</td><td>]</td></tr><tr><td>[</td><td>' + num(m[4], m[5]) + '</td><td>' + num(m[6], m[7]) + '</td><td>]</td></tr></table>' : '') + '<div class="small mute">Text: <code>' + esc(g + (G[1] === 1 ? '(pi/2)' : G[1] === 3 ? '(pi/2, 0, pi)' : '') + (G[0] ? ' ' + [...Array(G[0]).keys()].join(' ') : '')) + '</code></div></div>'; }).join('') + '</div>').join('') + '</div></div>';
    host.onclick = e => { const b = e.target.closest('[data-try]'); if (b) A.quantum.open(demo[b.dataset.try] || b.dataset.try + ' 0'); };
    return () => { host.onclick = null; };
  }

  A.qComposer = { render, guide, examples: EXAMPLES, layout, drawBloch };
})();
