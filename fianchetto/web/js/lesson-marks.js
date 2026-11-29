// Saved lessons (Nov 3): save a book lesson, rate it (helped 1-5, see again 1-5), keep notes, notes on how prints differ, a preferred copy, and your own lines.
// A lesson is known by its board positions, not its text: a PDF, EPUB or text-layer copy of one book (and most other prints) give the same positions,
// so a saved lesson, its notes and lines are found again in any copy. Later a server can share marks (never the book's text) among owners; nothing here needs one.
// Store 'lessonmarks' = { marks: { id: mark }, lines: { posKey: [{ uci, san, at }] } }; mark = { id, keys, course, lesson, title, helped, again, notes: [{ text, diff, at }], prefer: { title, why, pd } | null, at }.
// Saved lessons come back: sched game 'lmk', item 'lm:<id>' (re-read), and their puzzles go to Puzzles > Puzzle sets > "Saved lessons".
// LessonMarks (pure part runs in node; self-check tools/lesson-marks-test.js): posKey, keysOf, sig, similar, find, copies, gradeFor, plan, puzzlesOf, parseLine, addLine, linesAt.
// In the app also: panel(host, course, lesson, ctx) (the Save lesson button for Courses), card() + open(host, back) (due list in Academy > Courses).
(function (root) {
  const GAME = 'lmk', SET = 'saved-lessons', MIN = 0.6, C = () => root.Chess;
  /* board + side to move: move counters and castling notation differ between copies, the position does not */
  const posKey = fen => String(fen || '').split(' ').slice(0, 2).join(' ');
  const keysOf = l => { const s = new Set(); ((l && l.steps) || []).forEach(st => { if (st.f) s.add(posKey(st.f)); }); return [...s].filter(Boolean).sort(); };
  const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
  const sig = l => { const keys = keysOf(l); return { id: keys.length ? hash(keys.join('|')) : null, keys }; };
  /* share of positions in common, over the smaller lesson; a print with an added line or a dropped diagram still matches */
  const similar = (a, b) => { if (!a.length || !b.length) return 0; const B = new Set(b); let n = 0; a.forEach(k => { if (B.has(k)) n++; }); return n / Math.min(a.length, b.length); };
  /* the saved mark of a lesson in any copy: same id, else the most similar one at or above MIN */
  const find = (st, l) => {
    const s = sig(l), M = (st && st.marks) || {}; if (!s.id) return null; if (M[s.id]) return M[s.id];
    let best = null, bs = MIN; Object.values(M).forEach(m => { const v = similar(s.keys, m.keys || []); if (v >= bs) { bs = v; best = m; } }); return best;
  };
  /* the same lesson in the other book courses on this device: [{ course, lesson, index, score }] */
  const copies = (courses, course, l) => {
    const k = keysOf(l), out = []; if (!k.length) return out;
    (courses || []).forEach(c => { if (!c || !c.fromBook || c.id === (course && course.id)) return; let best = null; (c.lessons || []).forEach((x, i) => { const v = similar(k, keysOf(x)); if (v >= MIN && (!best || v > best.score)) best = { course: c.id, title: c.title, lesson: x.id, index: i, score: v }; }); if (best) out.push(best); });
    return out.sort((a, b) => b.score - a.score);
  };
  /* see again 1 = never, 2 = rarely ... 5 = often: the first grade given to the scheduler */
  const gradeFor = again => ({ 2: 'easy', 3: 'good', 4: 'good', 5: 'hard' })[again] || null;
  /* how it comes back: helped a lot and has puzzles = the puzzles only; else read it again (and its puzzles, if any) */
  const plan = (m, nPuzzles) => !gradeFor(m && m.again) ? 'none' : (nPuzzles && m.helped >= 4 ? 'puzzles' : 'reread');
  /* the lesson's quiz puzzles as Puzzle set items */
  const puzzlesOf = (l, title) => ((l && l.steps) || []).filter(s => s.quiz && s.f && Array.isArray(s.quiz.ok) && s.quiz.ok.length)
    .map(s => ({ itemId: 'ps:' + SET + ':' + hash(posKey(s.f)), data: { fen: s.f, ok: s.quiz.ok.slice(), title: 'Saved lesson · ' + String(title || '').slice(0, 50) } }));
  /* your own line from a position, typed as SAN ("Nf3 d5 c4" or "1.Nf3 d5 2.c4"): { uci, san } or null if a move does not play */
  const parseLine = (fen, text) => {
    const Ch = C(), p = new Ch.Pos().setFen(fen), uci = [], san = [];
    const toks = String(text || '').replace(/\d+\.(\.\.)?/g, ' ').split(/\s+/).filter(Boolean);
    for (const t of toks) { const m = p.fromSan(t); if (!m) return null; uci.push(p.uci(m)); san.push(p.san(m)); p.make(m); }
    return uci.length ? { uci, san } : null;
  };
  /* lines live by position, so they show in every copy and every lesson with that board */
  const addLine = (st, fen, line) => { const k = posKey(fen), L = (st.lines = st.lines || {}), a = (L[k] = L[k] || []); if (!a.some(x => x.uci.join() === line.uci.join())) a.push(Object.assign({ at: Date.now() }, line)); return st; };
  const linesAt = (st, fen) => ((st && st.lines) || {})[posKey(fen)] || [];
  const R = root.LessonMarks = { GAME, SET, posKey, keysOf, sig, similar, find, copies, gradeFor, plan, puzzlesOf, parseLine, addLine, linesAt };
  if (typeof document === 'undefined' || !root.ChessApp) return;

  /* ---------- app ---------- */
  const CA = root.ChessApp, BS = root.BoardSense, KEY = 'lessonmarks', G = () => (typeof A !== 'undefined' ? A : null);   // core.js A is a global const, not window.A
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const load = () => { try { const o = CA.store.get(KEY, null) || {}; o.marks = o.marks || {}; o.lines = o.lines || {}; return o; } catch (e) { return { marks: {}, lines: {} }; } };
  const save = o => { try { CA.store.set(KEY, o); } catch (e) { } };
  const courses = () => root.CHESS_COURSES || [];
  const lessonOf = m => { for (const c of courses()) { if (c.id !== m.course) continue; const i = (c.lessons || []).findIndex(x => x.id === m.lesson); if (i >= 0) return { c, l: c.lessons[i], i }; } return null; };
  /* scheduler + puzzle set after a save */
  const feed = (m, l) => {
    const S = BS && BS.sched, pz = puzzlesOf(l, m.title), how = plan(m, pz.length), g = gradeFor(m.again); if (!S) return how;
    if (how === 'reread' && !S.get('lm:' + m.id)) { S.add(GAME, 'lm:' + m.id, { id: m.id }); S.record('lm:' + m.id, g); }
    const PS = root.PuzzleSets; if (how !== 'none' && pz.length && PS && PS.addSet) PS.addSet({ set: { id: SET, name: 'Saved lessons', src: 'book', n: Object.keys(load().marks).length }, items: pz });
    return how;
  };
  R.load = load;

  /* the Save lesson button under a Courses lesson made from a book. ctx = { fen(): the board now, go(courseId, index): open another copy } */
  R.panel = (host, course, l, ctx) => {
    if (!host || !course || !course.fromBook || !keysOf(l).length) return;
    const b = document.createElement('div'); b.className = 'row'; b.style.cssText = 'gap:6px;margin-top:8px;flex-wrap:wrap';
    const draw = () => { const o = load(), m = find(o, l), n = keysOf(l).reduce((a, k) => a + ((o.lines[k] || []).length), 0);   // your lines at any board of this lesson
    b.innerHTML = '<button class="ib" data-lm="open">' + (m ? '&#9733; Saved lesson' : '&#9734; Save lesson') + '</button>' + (n ? '<span class="small mute">' + n + ' line' + (n > 1 ? 's' : '') + ' of yours in this lesson</span>' : ''); };
    b.onclick = e => { if (e.target.closest('[data-lm]')) dialog(course, l, ctx, draw); };
    draw(); host.appendChild(b);
  };
  const stars = (name, v) => [1, 2, 3, 4, 5].map(k => '<button class="ib" data-st="' + name + ':' + k + '" style="padding:2px 7px' + (k <= v ? ';background:var(--acc);color:var(--onacc)' : '') + '">' + k + '</button>').join('');
  const dialog = (course, l, ctx, after) => {
    const A = G(); if (!A || !A.dlg) return; after = after || (() => { });
    ctx = Object.assign({ fen: () => l.steps.find(x => x.f).f, go: (cid, k) => { const c = courses().find(x => x.id === cid); if (c && root.ChessUI) { root.ChessUI.pendingCourse = { course: cid, lesson: c.lessons[k].id }; root.ChessUI.show('courses'); } } }, ctx || {});
    const st = load(), s = sig(l), old = find(st, l), m = old || { id: s.id, keys: s.keys, course: course.id, lesson: l.id, title: course.title + ' / ' + l.title, helped: 0, again: 3, notes: [], prefer: null, at: Date.now() };
    const cps = copies(courses(), course, l), fen = ctx.fen();
    const paint = () => {
      const lines = linesAt(load(), fen), pf = m.prefer;
      A.dlg('<div style="max-width:520px"><h3 style="margin-top:0">' + esc(l.title) + '</h3><div class="small mute">' + esc(course.title) + '</div>' +
        '<div style="margin-top:10px"><b>How much did it help?</b><div class="row" style="gap:4px">' + stars('helped', m.helped) + '</div></div>' +
        '<div style="margin-top:8px"><b>Want to see it again?</b> <span class="small mute">1 = never, 5 = often</span><div class="row" style="gap:4px">' + stars('again', m.again) + '</div></div>' +
        '<div style="margin-top:10px"><b>Notes</b>' + m.notes.map((n, i) => '<div class="small" style="margin:3px 0">' + (n.diff ? '<b>[differs between prints]</b> ' : '') + esc(n.text) + ' <button class="ib" data-nd="' + i + '" style="padding:0 6px">&times;</button></div>').join('') +
        '<textarea id="lmn" rows="2" style="width:100%;box-sizing:border-box" placeholder="A note on this lesson"></textarea><label class="small"><input type="checkbox" id="lmd"> This note is about how prints differ</label> <button class="ib" id="lmna">Add note</button></div>' +
        '<div style="margin-top:10px"><b>Preferred copy</b>' + (pf ? '<div class="small">' + esc(pf.title) + (pf.why ? ': ' + esc(pf.why) : '') + (pf.pd ? ' (public domain)' : '') + ' <button class="ib" id="lmpx" style="padding:0 6px">&times;</button></div>' : '') +
        '<div class="row" style="gap:4px;flex-wrap:wrap"><input id="lmpt" placeholder="Which copy or print" style="flex:1;min-width:140px" list="lmpl"><datalist id="lmpl"><option value="' + esc(course.title) + '">' + cps.map(c => '<option value="' + esc(c.title) + '">').join('') + '</datalist><input id="lmpw" placeholder="Why (optional)" style="flex:1;min-width:120px"><label class="small"><input type="checkbox" id="lmpd"> public domain</label><button class="ib" id="lmps">Set</button></div>' +
        (cps.length ? '<div class="small" style="margin-top:4px">Also in your Library: ' + cps.map((c, i) => '<button class="ib" data-cp="' + i + '" style="padding:1px 7px">' + esc(c.title) + '</button>').join(' ') + '</div>' : '') +
        (pf && pf.pd && !cps.some(c => c.title === pf.title) && pf.title !== course.title ? '<div class="small" style="margin-top:4px"><button class="ib" id="lmget">Get "' + esc(pf.title) + '"</button> <span class="mute">opens the Library; search for it in Get books</span></div>' : '') + '</div>' +
        '<div style="margin-top:10px"><b>Your lines from the board now</b>' + lines.map(x => '<div class="small">' + esc(x.san.join(' ')) + '</div>').join('') +
        '<div class="row" style="gap:4px"><input id="lml" placeholder="Moves, like Nf3 d5 c4" style="flex:1"><button class="ib" id="lmla">Add line</button></div><div class="small mute">Kept by position: it shows in every copy and lesson with this board.</div><div class="small" id="lmerr" style="color:#c62828"></div></div>' +
        '<div class="row" style="margin-top:12px;justify-content:flex-end;gap:6px">' + (old ? '<button class="ib" id="lmdel">Remove</button>' : '') + '<button class="ib" id="lmc">Cancel</button><button class="pri" id="lms">Save</button></div></div>');
    };
    paint();
    const $d = id => document.getElementById(id);
    document.getElementById('dlg').onclick = e => {
      const t = e.target, q = t.closest('[data-st]'), close = () => { document.getElementById('dlg').onclick = null; A.closeDlg(); after(); };
      if (q) { const [k, v] = q.dataset.st.split(':'); m[k] = +v; return paint(); }
      const nd = t.closest('[data-nd]'); if (nd) { m.notes.splice(+nd.dataset.nd, 1); return paint(); }
      const cp = t.closest('[data-cp]'); if (cp) { const c = cps[+cp.dataset.cp]; close(); return ctx.go(c.course, c.index); }
      if (t.id === 'lmna') { const x = $d('lmn').value.trim(); if (x) m.notes.push({ text: x.slice(0, 1000), diff: $d('lmd').checked, at: Date.now() }); return paint(); }
      if (t.id === 'lmps') { const x = $d('lmpt').value.trim(); if (x) m.prefer = { title: x.slice(0, 120), why: $d('lmpw').value.trim().slice(0, 300), pd: $d('lmpd').checked }; return paint(); }
      if (t.id === 'lmpx') { m.prefer = null; return paint(); }
      if (t.id === 'lmget') { close(); try { A.showPage('library'); A.toast('Click Get books and search for "' + m.prefer.title + '".', 5000); } catch (e2) { } return; }
      if (t.id === 'lmla') { const ln = parseLine(fen, $d('lml').value); if (!ln) { $d('lmerr').textContent = 'A move in that line does not play from this board.'; return; } const o = load(); addLine(o, fen, ln); save(o); return paint(); }
      if (t.id === 'lmdel') { const o = load(); delete o.marks[m.id]; save(o); return close(); }
      if (t.id === 'lmc') return close();
      if (t.id === 'lms') { const o = load(); m.at = Date.now(); o.marks[m.id] = m; save(o); const how = feed(m, l); close(); try { A.toast(how === 'reread' ? 'Saved. It comes back to read again in Academy > Courses.' : how === 'puzzles' ? 'Saved. Its puzzles come back in Puzzles > Puzzle sets > Saved lessons.' : 'Saved.', 3500); } catch (e2) { } }
    };
  };

  /* for the book reader: the lesson of book `bookId` that has this position (made with Make lessons), or null; then dialog(course, lesson) opens Save lesson */
  R.forFen = (bookId, fen) => { const c = courses().find(x => x.id === 'book-' + bookId), k = posKey(fen); const l = c && c.lessons.find(x => keysOf(x).includes(k)); return l ? { course: c, lesson: l } : null; };
  R.dialog = (course, l, ctx, after) => dialog(course, l, ctx, after);
  /* due list at the top of Academy > Courses */
  R.due = () => { const S = BS && BS.sched, M = load().marks; return S ? S.due(GAME, 50).map(x => M[(x.data && x.data.id) || String(x.itemId).slice(3)]).filter(Boolean) : []; };
  R.card = () => { const d = R.due(), n = Object.keys(load().marks).length; if (!n) return ''; return '<div class="card" data-lmk="" style="cursor:pointer;margin-bottom:12px"><b>' + (root.ChessApp && root.ChessApp.sym ? root.ChessApp.sym.html('saved') : '&#9733;') + ' Saved lessons</b><div class="small mute">' + (d.length ? '<b>' + d.length + ' to read again now.</b> ' : '') + n + ' saved. They come back on a spaced schedule, by how often you want to see them.</div></div>'; };
  /* host = the Courses page; open(courseId, index) opens a lesson there */
  R.open = (host, back, openLesson) => {
    const S = BS && BS.sched, M = load().marks, d = R.due(), all = Object.values(M).sort((a, b) => b.at - a.at);
    const row = (m, due) => '<div class="card" style="margin-bottom:6px"><b>' + esc(m.title) + '</b><div class="small mute">helped ' + (m.helped || '-') + '/5 &middot; see again ' + m.again + '/5' + (m.notes.length ? ' &middot; ' + m.notes.length + ' note' + (m.notes.length > 1 ? 's' : '') : '') + (m.prefer ? ' &middot; preferred: ' + esc(m.prefer.title) : '') + '</div><div class="row" style="gap:6px;margin-top:4px">' + (lessonOf(m) ? '<button class="ib" data-lo="' + esc(m.id) + '">Read it</button>' : '<span class="small mute">Not in this Library now (make lessons from a copy of the book to read it).</span>') + (due ? '<button class="pri" data-ld="' + esc(m.id) + '">Done reading</button>' : '') + '</div></div>';
    host.innerHTML = '<div class="row" style="margin-bottom:8px"><button class="ib" id="lmb">&larr; Courses</button><b style="flex:1;margin-left:6px">Saved lessons</b></div>' + (d.length ? '<h4 style="margin:6px 0">To read again now</h4>' + d.map(m => row(m, true)).join('') : '<p class="small mute">Nothing to read again right now.</p>') + '<h4 style="margin:10px 0 6px">All saved</h4>' + all.map(m => row(m, false)).join('');
    host.onclick = e => {
      const t = e.target; if (t.closest('#lmb')) { host.onclick = null; return back(); }
      const lo = t.closest('[data-lo]'); if (lo) { const x = lessonOf(M[lo.dataset.lo]); host.onclick = null; if (x) openLesson(x.c.id, x.i); return; }
      const ld = t.closest('[data-ld]'); if (ld && S) { const m = M[ld.dataset.ld]; S.record('lm:' + m.id, gradeFor(m.again) || 'easy'); try { root.ProgSources && root.ProgSources.give('book', { difficulty: 0.3, score: 1, itemId: 'lm:' + m.id + ':' + new Date().toISOString().slice(0, 10) }); } catch (e2) { } R.open(host, back, openLesson); }
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
