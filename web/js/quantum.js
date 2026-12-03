// Quantum tab (Education group): build quantum circuits and run them on Qiskit Aer on this PC, take the quantum
// computing course, and play quantum games. This file only registers the tab and its sub-tabs; the pages load on
// first visit (lazy.js 'quantum'): quantum-sim.js, quantum-composer.js, quantum-course-data.js, quantum-course.js,
// quantum-games.js. Server side: lib/quantum.js + py/quantumworker.py, routes /api/quantum/run and /status.
(() => {
  const root = document.getElementById('p-quantum'); if (!root) return;
  A.NAVIC.quantum = '⚛️';
  const grp = (A.NAVGROUPS || []).find(x => x.id === 'learn'); if (grp && !grp.tabs.includes('quantum')) grp.tabs.push('quantum');
  const SUBS = [['comp', '🧪 Composer'], ['course', '🎓 Course'], ['games', '🎮 Games'], ['gates', '📖 Gate guide']];
  let sub = ls.get('q_sub', 'comp'), cleanup = null, pendingText = null;
  if (!SUBS.some(s => s[0] === sub)) sub = 'comp';
  const ensure = () => A.lazy && A.lazy.load ? A.lazy.load('quantum') : Promise.resolve(true);

  function shell() {
    if (root.querySelector('#qbody')) return;
    root.innerHTML = '<div class="row qsubs" id="qsub" style="gap:6px;flex-wrap:wrap;padding:10px 14px 6px;align-items:center"><b style="margin-right:8px;font-size:16px">⚛️ Quantum</b><span id="qsubb" class="row" style="gap:6px;flex-wrap:wrap"></span><span class="sp" style="flex:1"></span><span class="small mute" id="qstat" title="The quantum simulator on this PC"></span></div><div id="qbody" style="flex:1;min-height:0;display:flex;flex-direction:column;position:relative"></div>';
    root.querySelector('#qsub').addEventListener('click', e => { const b = e.target.closest('[data-qs]'); if (b) show(b.dataset.qs); });
    status();
  }
  async function status() {
    const el = root.querySelector('#qstat'); if (!el) return;
    try { const s = await A.api('/api/quantum/status'); el.textContent = s.available ? '● Qiskit ready' + (s.versions ? ' (' + s.versions.qiskit + ')' : '') : '○ Qiskit not installed: browser simulator only'; el.style.color = s.available ? 'var(--ok)' : 'var(--warn)'; A.quantum.qiskit = !!s.available; }
    catch (e) { el.textContent = ''; }
  }
  async function show(s) {
    shell(); sub = SUBS.some(x => x[0] === s) ? s : 'comp'; ls.set('q_sub', sub);
    root.querySelector('#qsubb').innerHTML = SUBS.map(x => '<button class="ib' + (x[0] === sub ? ' on' : '') + '" data-qs="' + x[0] + '">' + x[1] + '</button>').join('');
    if (cleanup) { try { cleanup(); } catch (e) { } cleanup = null; }
    const body = root.querySelector('#qbody'); body.innerHTML = '<div class="pad mute">Loading…</div>';
    await ensure();
    if (sub !== s && SUBS.some(x => x[0] === s)) return;   // another sub-tab was clicked while loading
    body.innerHTML = '';
    try {
      if (sub === 'comp') { cleanup = A.qComposer.render(body, { text: pendingText }); pendingText = null; }
      else if (sub === 'course') cleanup = A.qCourse.render(body);
      else if (sub === 'games') cleanup = A.qGames.render(body);
      else cleanup = A.qComposer.guide(body);
    } catch (e) { body.innerHTML = '<div class="pad" style="color:var(--bad)">This page could not open: ' + esc(e.message) + '</div>'; }
  }

  A.quantum = {
    qiskit: null,
    /* open a sub-tab: 'comp' | 'course' | 'games' | 'gates' */
    go(s) { sub = s || sub; if (A.cur === 'quantum') show(sub); else { ls.set('q_sub', sub); A.showTab('quantum'); } },
    /* open the Composer with a circuit in the text format ("h 0; cx 0 1") */
    open(text) { pendingText = String(text || ''); A.quantum.go('comp'); },
    /* run a circuit for the chat tool: parses the text format, uses Qiskit when it is installed, otherwise the browser simulator */
    async run(text, shots, noisy) {
      await ensure();
      const p = QSim.parse(text); if (p.errors.length) return { ok: false, error: p.errors.join(' ') };
      if (p.n > 16) return { ok: false, error: 'At most 16 qubits.' };
      shots = Math.max(1, Math.min(100000, shots | 0 || 1024));
      const noise = noisy ? { p1: 0.001, p2: 0.01, ro: 0.02 } : null;
      let r = null;
      try { r = await A.api('/api/quantum/run', { n: p.n, ops: p.ops, shots, noise }); } catch (e) { r = null; }
      if (r && r.ok) return Object.assign(r, { engine: 'Qiskit Aer', text: QSim.format(p.n, p.ops) });
      if (r && !r.missing && r.error) return { ok: false, error: r.error };
      if (p.n > 12) return { ok: false, error: 'Qiskit is not installed and the browser simulator stops at 12 qubits.' };
      return { ok: true, n: p.n, shots, counts: QSim.sample(p.n, p.ops, shots), engine: 'browser simulator', text: QSim.format(p.n, p.ops) };
    },
  };
  A.registerTab('quantum', 'Quantum', () => show(sub));
})();
