// Quantum > Course: the self-paced quantum computing course (content in quantum-course-data.js). Lessons open their
// circuits in the Composer, each lesson has a quiz, and a 20-question final exam earns a printable certificate.
// Progress lives in localStorage key oa_qcourse.
(() => {
  const rd = (k, d) => { try { return JSON.parse(ls.get(k, JSON.stringify(d))); } catch (e) { return d; } };
  const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const COURSE = () => window.QUANTUM_COURSE || { title: 'Quantum course', modules: [] };
  const all = () => COURSE().modules.flatMap(m => m.lessons.map(l => ({ m, l })));
  const fresh = () => ({ done: {}, exam: { best: 0, passed: false, date: '', tries: 0 }, name: '', last: '' });
  const load = () => Object.assign(fresh(), rd('qcourse', {}));
  const save = s => ls.set('qcourse', JSON.stringify(s));
  const stats = s => { const L = all(), d = L.filter(x => s.done[x.l.id]).length; return { n: L.length, d, pct: L.length ? d / L.length : 0 }; };
  const ring = (p, size) => { const r = size / 2 - 5, c = 2 * Math.PI * r; return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '"><circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="var(--panel2)" stroke-width="6"/><circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="var(--acc)" stroke-width="6" stroke-linecap="round" stroke-dasharray="' + (c * p) + ' ' + c + '" transform="rotate(-90 ' + size / 2 + ' ' + size / 2 + ')"/><text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle" font-size="' + size / 4.5 + '" font-weight="700" fill="currentColor">' + Math.round(p * 100) + '%</text></svg>'; };
  const EXAM_N = 20, PASS = 80;

  function render(host) {
    let S = load(), view = { t: 'home' }, exam = null;
    host.innerHTML = '<div class="scroll pad" style="flex:1"><div style="max-width:900px" id="qcc"></div></div>';
    const box = () => host.querySelector('#qcc'), scr = () => { const s = host.querySelector('.scroll'); if (s) s.scrollTop = 0; };
    const go = (t, a) => { view = { t, a }; draw(); scr(); };
    const quizHtml = (qs, pre) => qs.map((q, i) => { q._order = q._order || shuf(q.a.map((_, k) => k)); return '<div style="margin:12px 0 4px"><div style="font-weight:600;margin-bottom:6px">' + (i + 1) + '. ' + esc(q.q) + '</div>' + q._order.map(k => '<label style="display:flex;gap:8px;align-items:flex-start;padding:4px 0;cursor:pointer"><input type="radio" name="' + pre + i + '" value="' + k + '" style="margin-top:4px"> <span>' + esc(q.a[k]) + '</span></label>').join('') + '<div class="small" data-fb="' + i + '"></div></div>'; }).join('');
    const grade = (qs, pre, el) => { let right = 0; qs.forEach((q, i) => { const s = el.querySelector('input[name="' + pre + i + '"]:checked'), fb = el.querySelector('[data-fb="' + i + '"]'), ok = s && +s.value === q.c; if (ok) right++; if (fb) fb.innerHTML = s ? (ok ? '<span style="color:var(--ok)">✓ Correct.</span> ' : '<span style="color:var(--bad)">✗ Not quite.</span> ') + '<span class="mute">' + esc(q.e) + '</span>' : '<span style="color:var(--warn)">Pick an answer.</span>'; }); return right; };

    function home() {
      const st = stats(S), next = all().find(x => !S.done[x.l.id]);
      let h = '<div class="row" style="gap:18px;align-items:center;flex-wrap:wrap;margin-bottom:12px"><div>' + ring(st.pct, 84) + '</div><div style="flex:1;min-width:240px"><h2 style="margin:0 0 4px">🎓 ' + esc(COURSE().title) + '</h2><div class="mute small" style="line-height:1.5">From "what is a qubit" to Grover, Shor, teleportation and real hardware: ' + COURSE().modules.length + ' modules, ' + st.n + ' short lessons. Every lesson has circuits you open in the Composer and run on Qiskit, plus a quiz. Finish with a ' + EXAM_N + '-question exam and a certificate. No maths beyond squaring a number is needed.</div></div></div>';
      h += '<div class="card" style="margin:0 0 12px;display:flex;gap:12px;align-items:center;flex-wrap:wrap"><div style="flex:1;min-width:220px"><b>' + (st.d === st.n ? 'All lessons complete!' : st.d ? 'Welcome back' : 'Start here') + '</b><div class="small mute">' + (st.d === st.n ? 'Take the final exam to earn your certificate.' : st.d ? st.d + ' of ' + st.n + ' lessons done.' : 'Each lesson takes about ten minutes.') + '</div></div>' + (next ? '<button class="pri" data-lesson="' + next.l.id + '">' + (st.d ? 'Continue: ' : 'Begin: ') + esc(next.l.title) + '</button>' : '') + '</div>';
      h += '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px">' + COURSE().modules.map((m, i) => { const d = m.lessons.filter(l => S.done[l.id]).length; return '<div class="card" data-mod="' + m.id + '" style="cursor:pointer;margin:0"><div style="display:flex;gap:10px;align-items:center"><span style="font-size:26px">' + m.icon + '</span><div style="flex:1;min-width:0"><div class="small mute">Module ' + (i + 1) + '</div><b>' + esc(m.title) + '</b></div>' + (d === m.lessons.length ? '<span style="color:var(--ok);font-size:20px">✓</span>' : '') + '</div><div class="small mute" style="margin:6px 0">' + esc(m.blurb) + '</div><div class="small">' + d + ' / ' + m.lessons.length + ' lessons</div></div>'; }).join('') + '</div>';
      h += '<div class="card" style="margin:14px 0 0;display:flex;gap:12px;align-items:center;flex-wrap:wrap"><span style="font-size:30px">📝</span><div style="flex:1;min-width:220px"><b>Final exam</b><div class="small mute">' + EXAM_N + ' random questions from the whole course. Score ' + PASS + '% or more for the certificate. ' + (S.exam.best ? 'Best so far: <b>' + S.exam.best + '%</b>' + (S.exam.passed ? ' (passed)' : '') + '.' : 'Take it any time, as often as you like.') + '</div></div><button class="pri" id="qcexam">' + (S.exam.tries ? 'Retake the exam' : 'Take the exam') + '</button>' + (S.exam.passed ? '<button class="ib" id="qccert">🏅 Certificate</button>' : '') + '</div>';
      h += '<div class="small mute" style="margin-top:12px;display:flex;gap:10px;flex-wrap:wrap;align-items:center"><span>Practice:</span><button class="ib" data-go="comp">🧪 Composer</button><button class="ib" data-go="games">🎮 Quantum games</button><button class="ib" data-go="gates">📖 Gate guide</button><span class="sp" style="flex:1"></span>' + (st.d || S.exam.tries ? '<a id="qcreset" style="cursor:pointer;text-decoration:underline">Reset my progress</a>' : '') + '</div>';
      return h;
    }
    function mod(id) {
      const m = COURSE().modules.find(x => x.id === id); if (!m) return home(); const i = COURSE().modules.indexOf(m);
      return '<button class="ib" data-home="1">← Course</button><div style="display:flex;gap:12px;align-items:center;margin:10px 0"><span style="font-size:38px">' + m.icon + '</span><div><div class="small mute">Module ' + (i + 1) + ' of ' + COURSE().modules.length + '</div><h2 style="margin:0">' + esc(m.title) + '</h2></div></div><div class="mute small" style="margin-bottom:12px">' + esc(m.blurb) + '</div>' +
        m.lessons.map((l, j) => '<div class="card" data-lesson="' + l.id + '" style="cursor:pointer;margin:0 0 8px;display:flex;gap:12px;align-items:center"><span style="font-size:20px;width:28px;text-align:center">' + (S.done[l.id] ? '<span style="color:var(--ok)">✓</span>' : j + 1) + '</span><div style="flex:1"><b>' + esc(l.title) + '</b><div class="small mute">about ' + l.min + ' minutes</div></div><span class="mute">›</span></div>').join('');
    }
    function lesson(id) {
      const L = all(), ix = L.findIndex(x => x.l.id === id); if (ix < 0) return home();
      const { m, l } = L[ix], prev = L[ix - 1], next = L[ix + 1], d = S.done[id]; S.last = id; save(S);
      return '<div class="row" style="gap:8px;flex-wrap:wrap"><button class="ib" data-home="1">← Course</button><button class="ib" data-mod="' + m.id + '">' + m.icon + ' ' + esc(m.title) + '</button></div>' +
        '<div class="small mute" style="margin:12px 0 2px">Lesson ' + (m.lessons.indexOf(l) + 1) + ' of ' + m.lessons.length + ' · about ' + l.min + ' minutes' + (d ? ' · <span style="color:var(--ok)">completed</span>' : '') + '</div><h2 style="margin:0 0 10px">' + esc(l.title) + '</h2>' +
        '<div style="line-height:1.65;font-size:15px">' + l.html + '</div>' +
        (l.tryit.length ? '<div class="card" style="margin:14px 0"><b>🧪 Try it in the Composer</b><div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap">' + l.tryit.map((t, k) => '<button class="pri" data-try="' + k + '">' + esc(t.label) + '</button>').join('') + '</div><div class="small mute" style="margin-top:6px">Opens the circuit; press <b>Run on Qiskit Aer</b> there, then come back with the Course tab.</div></div>' : '') +
        '<div class="card" style="margin:14px 0;border-color:color-mix(in srgb,var(--acc) 40%,var(--line))"><b>Key takeaways</b><ul style="margin:6px 0 0 20px">' + l.take.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul></div>' +
        '<div class="card" id="qcquiz" style="margin:0 0 14px"><b>Check your understanding</b>' + quizHtml(l.quiz, 'q') + '<div class="row" style="gap:8px;margin-top:10px;align-items:center"><button class="pri" id="qcsub">Check answers</button><span class="small mute" id="qcres"></span></div></div>' +
        '<div class="row" style="gap:8px">' + (prev ? '<button class="ib" data-lesson="' + prev.l.id + '">← ' + esc(prev.l.title) + '</button>' : '') + '<span class="sp" style="flex:1"></span>' + (next ? '<button class="' + (d ? 'pri' : 'ib') + '" data-lesson="' + next.l.id + '">' + esc(next.l.title) + ' →</button>' : '<button class="pri" data-home="1">Back to the course</button>') + '</div>';
    }
    function startExam() {
      const seen = new Set();
      exam = shuf(all().flatMap(x => x.l.quiz.map(q => Object.assign({}, q, { _order: null })))).filter(q => !seen.has(q.q) && seen.add(q.q)).slice(0, EXAM_N);
      go('exam');
    }
    const examView = () => '<button class="ib" data-home="1">← Course</button><h2 style="margin:10px 0 4px">📝 Final exam</h2><div class="mute small">' + exam.length + ' questions. Score ' + PASS + '% or more for the certificate.</div><div class="card" id="qcexbox" style="margin:12px 0">' + quizHtml(exam, 'x') + '</div><div class="row" style="gap:8px;align-items:center"><button class="pri" id="qcexsub">Submit exam</button><span class="small" id="qcexres"></span></div>';
    function cert() {
      const d = S.exam.date || new Date().toLocaleDateString([], { year: 'numeric', month: 'long', day: 'numeric' });
      return '<button class="ib" data-home="1">← Course</button><div class="card" id="qccertbox" style="margin:14px 0;padding:36px 28px;text-align:center;border:3px double var(--acc)"><div style="font-size:48px">⚛️</div><div class="small mute" style="letter-spacing:.2em;text-transform:uppercase">Certificate of completion</div><h1 style="margin:10px 0 4px">' + esc(COURSE().title) + '</h1><div class="mute">is awarded to</div><div style="margin:8px 0"><input id="qcname" placeholder="Your name" value="' + esc(S.name) + '" style="font-size:24px;text-align:center;max-width:420px;width:100%"></div><div class="mute">for completing ' + stats(S).n + ' lessons and passing the final exam with <b>' + S.exam.best + '%</b></div><div class="small mute" style="margin-top:14px">' + esc(d) + '</div></div><button class="pri" id="qcprint">🖨 Print</button>';
    }
    function draw() { box().innerHTML = view.t === 'mod' ? mod(view.a) : view.t === 'lesson' ? lesson(view.a) : view.t === 'exam' ? examView() : view.t === 'cert' ? cert() : home(); }

    host.onclick = async e => {
      const c = s => e.target.closest(s); let el;
      if (c('[data-home]')) return go('home');
      if ((el = c('[data-lesson]'))) return go('lesson', el.dataset.lesson);
      if ((el = c('[data-mod]'))) return go('mod', el.dataset.mod);
      if ((el = c('[data-go]'))) return A.quantum.go(el.dataset.go);
      if ((el = c('[data-try]'))) { const l = all().find(x => x.l.id === view.a); if (l) A.quantum.open(l.l.tryit[+el.dataset.try].circuit); return; }
      if (c('#qcexam')) return startExam();
      if (c('#qccert')) return go('cert');
      if (c('#qcreset')) { if (await A.confirm('Reset all quantum course progress and your exam result?')) { S = fresh(); save(S); go('home'); } return; }
      if (c('#qcsub')) {
        const l = all().find(x => x.l.id === view.a).l, right = grade(l.quiz, 'q', host.querySelector('#qcquiz')), need = Math.ceil(l.quiz.length * 0.67), pass = right >= need;
        host.querySelector('#qcres').innerHTML = right + ' of ' + l.quiz.length + (pass ? ' <b style="color:var(--ok)">: lesson complete!</b>' : ': read the explanations and try again (you need ' + need + ').');
        if (pass) { if (!S.done[l.id] || right > S.done[l.id].s) S.done[l.id] = { s: right, t: Date.now() }; save(S); try { A.sfx && A.sfx.play && A.sfx.play('good'); } catch (x) { } }
        return;
      }
      if (c('#qcexsub')) {
        const right = grade(exam, 'x', host.querySelector('#qcexbox')), pct = Math.round(right / exam.length * 100), pass = pct >= PASS;
        S.exam.tries++; if (pct > S.exam.best) S.exam.best = pct;
        if (pass && !S.exam.passed) { S.exam.passed = true; S.exam.date = new Date().toLocaleDateString([], { year: 'numeric', month: 'long', day: 'numeric' }); }
        save(S);
        host.querySelector('#qcexres').innerHTML = '<b style="color:' + (pass ? 'var(--ok)' : 'var(--bad)') + '">' + pct + '% (' + right + ' of ' + exam.length + ')</b> ' + (pass ? 'You passed! <button class="pri" id="qccert">🏅 See your certificate</button>' : 'You need ' + PASS + '%. Read the explanations above, then retake it from the course page.');
        return;
      }
      if (c('#qcprint')) {
        const nm = (host.querySelector('#qcname') || {}).value || ''; S.name = nm; save(S);
        const b = host.querySelector('#qccertbox').cloneNode(true), inp = b.querySelector('#qcname');
        if (inp) { const d = document.createElement('div'); d.style.cssText = 'font-size:30px;font-weight:700;margin:10px 0'; d.textContent = nm || ' '; inp.replaceWith(d); }
        /* print inside the app window (an iframe), so nothing opens outside Moundshroud */
        const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0;left:-9999px'; document.body.appendChild(f);
        f.contentDocument.write('<!doctype html><title>Certificate</title><body style="font-family:Segoe UI,Arial,sans-serif;padding:40px;color:#111">' + b.outerHTML.replace(/var\(--[a-z0-9]+\)/g, '#555') + '</body>'); f.contentDocument.close();
        setTimeout(() => { try { f.contentWindow.print(); } catch (x) { A.toast('Printing is not available here.'); } setTimeout(() => f.remove(), 2000); }, 200);
      }
    };
    host.oninput = e => { if (e.target.id === 'qcname') { S.name = e.target.value; save(S); } };
    if (S.last && all().some(x => x.l.id === S.last) && !stats(S).d) S.last = '';
    draw();
    return () => { host.onclick = null; host.oninput = null; };
  }
  A.qCourse = { render, stats: () => stats(load()) };
})();
